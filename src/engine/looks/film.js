import { hashLookSeed, mulberry32 } from './monochrome.js';

/*
 * Colour-capable film renderer.
 *
 * Order: exposure and dye mix > soften, sharpen, halation > curves and toning > grain > print wear.
 * Blurred layers are built on a small copy of the photo, so memory stays low on large exports.
 * Grain and dust are placed in print units, so the preview and the JPEG show the same pattern.
 */

const CURVE_STEPS = 1024;
const ENCODE_STEPS = 4096;
const MAX_LINEAR = 4;
const MAX_LAYER_EDGE = 320;
const GRAIN_TILE = 1024;
const GRAIN_UNITS = 1280;
const DESIGN_WIDTH = 640;
const TABLE_CACHE = new WeakMap();
let grainTile;

const clamp = (value, min = 0, max = 1) => (value < min ? min : value > max ? max : value);
const screen = (base, light) => 1 - (1 - clamp(base)) * (1 - clamp(light));
const yieldToBrowser = () => new Promise((resolve) => setTimeout(resolve, 0));

const toLinear = Float32Array.from({ length: 256 }, (_, value) => (value / 255) ** 2.2);
// Indexed by square root, which keeps shadow precision without a power call for every pixel.
const encodeTable = Float32Array.from(
  { length: ENCODE_STEPS },
  (_, index) => ((index / (ENCODE_STEPS - 1)) ** 2 * MAX_LINEAR) ** (1 / 2.2),
);
const encodeScale = (ENCODE_STEPS - 1) / Math.sqrt(MAX_LINEAR);
const encode = (linear) =>
  encodeTable[(Math.sqrt(clamp(linear, 0, MAX_LINEAR)) * encodeScale + 0.5) | 0];

function parseColor(color) {
  return [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16) / 255);
}

/** Bakes a smooth curve that never overshoots its [input, output] points. */
export function buildCurve(points) {
  const last = points.length - 1;
  const slopes = points
    .slice(1)
    .map(([x, y], index) => (y - points[index][1]) / (x - points[index][0]));
  const tangents = points.map((_, index) => {
    if (index === 0) return slopes[0];
    if (index === last) return slopes[last - 1];
    const before = slopes[index - 1];
    const after = slopes[index];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const table = new Float32Array(CURVE_STEPS);
  let segment = 0;
  for (let step = 0; step < CURVE_STEPS; step += 1) {
    const x = step / (CURVE_STEPS - 1);
    while (segment < last - 1 && x > points[segment + 1][0]) segment += 1;
    const [x0, y0] = points[segment];
    const [x1, y1] = points[segment + 1];
    const span = x1 - x0;
    const t = clamp((x - x0) / span);
    const t2 = t * t;
    const t3 = t2 * t;
    table[step] = clamp(
      (2 * t3 - 3 * t2 + 1) * y0 +
        (t3 - 2 * t2 + t) * span * tangents[segment] +
        (3 * t2 - 2 * t3) * y1 +
        (t3 - t2) * span * tangents[segment + 1],
    );
  }
  return table;
}

function getTables(params) {
  if (TABLE_CACHE.has(params)) return TABLE_CACHE.get(params);
  const base = buildCurve(
    params.curve ?? [
      [0, 0],
      [1, 1],
    ],
  );
  const tones = params.tones?.map(([position, color]) => [position, parseColor(color)]);
  const channels = [0, 1, 2].map((channel) => {
    const finish = tones
      ? buildCurve(tones.map(([position, color]) => [position, color[channel]]))
      : params.rgbCurves
        ? buildCurve(params.rgbCurves[channel])
        : null;
    return finish ? base.map((value) => finish[(value * (CURVE_STEPS - 1)) | 0]) : base;
  });
  const wash = params.handColor
    ? base.map((value) => params.handColor.amount * (0.35 + 0.65 * Math.sin(Math.PI * value)))
    : null;
  const tables = { channels, wash };
  TABLE_CACHE.set(params, tables);
  return tables;
}

/** A reusable tile of softly clumped noise with a standard deviation of one. */
function getGrainTile() {
  if (grainTile) return grainTile;
  const random = mulberry32(0x5eed);
  const mask = GRAIN_TILE - 1;
  const noise = Float32Array.from(
    { length: GRAIN_TILE * GRAIN_TILE },
    () => random() + random() - 1,
  );
  const tile = new Float32Array(noise.length);
  let sumOfSquares = 0;
  for (let y = 0; y < GRAIN_TILE; y += 1) {
    const row = y * GRAIN_TILE;
    const above = ((y - 1) & mask) * GRAIN_TILE;
    const below = ((y + 1) & mask) * GRAIN_TILE;
    for (let x = 0; x < GRAIN_TILE; x += 1) {
      const left = (x - 1) & mask;
      const right = (x + 1) & mask;
      const value =
        noise[row + x] * 1.2 +
        noise[row + left] +
        noise[row + right] +
        noise[above + x] +
        noise[below + x] +
        (noise[above + left] + noise[above + right] + noise[below + left] + noise[below + right]) *
          0.6;
      tile[row + x] = value;
      sumOfSquares += value * value;
    }
  }
  const scale = 1 / Math.sqrt(sumOfSquares / tile.length);
  for (let index = 0; index < tile.length; index += 1) tile[index] *= scale;
  grainTile = tile;
  return tile;
}

function blurPlane(source, width, height, radius) {
  let input = source;
  const divisor = radius * 2 + 1;
  for (let pass = 0; pass < 2; pass += 1) {
    const horizontal = new Float32Array(source.length);
    const output = new Float32Array(source.length);
    for (let y = 0; y < height; y += 1) {
      const row = y * width;
      let sum = 0;
      for (let offset = -radius; offset <= radius; offset += 1)
        sum += input[row + clamp(offset, 0, width - 1)];
      for (let x = 0; x < width; x += 1) {
        horizontal[row + x] = sum / divisor;
        sum += input[row + Math.min(width - 1, x + radius + 1)];
        sum -= input[row + Math.max(0, x - radius)];
      }
    }
    for (let x = 0; x < width; x += 1) {
      let sum = 0;
      for (let offset = -radius; offset <= radius; offset += 1)
        sum += horizontal[clamp(offset, 0, height - 1) * width + x];
      for (let y = 0; y < height; y += 1) {
        output[y * width + x] = sum / divisor;
        sum += horizontal[Math.min(height - 1, y + radius + 1) * width + x];
        sum -= horizontal[Math.max(0, y - radius) * width + x];
      }
    }
    input = output;
  }
  return input;
}

/** Applies exposure, colour cast, and either a black-and-white mix or a dye matrix. */
function makeExposure(params) {
  const gain = 2 ** (params.exposure ?? 0);
  const [castR, castG, castB] = (params.cast ?? [1, 1, 1]).map((value) => value * gain);
  const mix = params.channelMix;
  const m = params.matrix ?? [1, 0, 0, 0, 1, 0, 0, 0, 1];
  return (red, green, blue, target) => {
    const r = toLinear[red] * castR;
    const g = toLinear[green] * castG;
    const b = toLinear[blue] * castB;
    if (mix) {
      const tone = encode(r * mix[0] + g * mix[1] + b * mix[2]);
      target[0] = tone;
      target[1] = tone;
      target[2] = tone;
      return;
    }
    target[0] = encode(r * m[0] + g * m[1] + b * m[2]);
    target[1] = encode(r * m[3] + g * m[4] + b * m[5]);
    target[2] = encode(r * m[6] + g * m[7] + b * m[8]);
  };
}

/** Builds the blurred layers on a reduced copy: soft RGB, halation, and hand-colour washes. */
function buildLayers(source, width, height, params, expose) {
  const { soften, sharpen, halation, handColor } = params;
  if (!soften && !sharpen && !halation && !handColor) return null;
  const step = Math.max(1, Math.ceil(Math.max(width, height) / MAX_LAYER_EDGE));
  const layerWidth = Math.ceil(width / step);
  const layerHeight = Math.ceil(height / step);
  const count = layerWidth * layerHeight;
  const plane = () => new Float32Array(count);
  const isMono = Boolean(params.channelMix);
  const needsSoft = Boolean(soften || sharpen);
  const colour = isMono ? [plane()] : [plane(), plane(), plane()];
  const hot = halation && plane();
  const washes = handColor && [plane(), plane(), plane()];
  const pixel = [0, 0, 0];

  for (let ly = 0; ly < layerHeight; ly += 1) {
    const endY = Math.min(height, (ly + 1) * step);
    for (let lx = 0; lx < layerWidth; lx += 1) {
      const endX = Math.min(width, (lx + 1) * step);
      let red = 0;
      let green = 0;
      let blue = 0;
      let samples = 0;
      for (let y = ly * step; y < endY; y += 1) {
        for (let x = lx * step; x < endX; x += 1) {
          const index = (y * width + x) * 4;
          red += source[index];
          green += source[index + 1];
          blue += source[index + 2];
          samples += 1;
        }
      }
      red /= samples;
      green /= samples;
      blue /= samples;
      const at = ly * layerWidth + lx;
      expose(Math.round(red), Math.round(green), Math.round(blue), pixel);
      for (let channel = 0; channel < colour.length; channel += 1)
        colour[channel][at] = pixel[channel];
      if (hot) {
        const light = clamp(
          (Math.min(pixel[0], pixel[1]) - halation.threshold) / (1 - halation.threshold),
        );
        hot[at] = light * Math.sqrt(light);
      }
      if (washes) {
        const tone = red * 0.3 + green * 0.59 + blue * 0.11;
        washes[0][at] = (red - tone) / 255;
        washes[1][at] = (green - tone) / 255;
        washes[2][at] = (blue - tone) / 255;
      }
    }
  }

  const blur = (input, radius) =>
    blurPlane(input, layerWidth, layerHeight, Math.max(1, Math.round(radius * layerWidth)));
  const planes = [];
  if (needsSoft) planes.push(...colour.map((input) => blur(input, soften?.radius ?? 0.0035)));
  const halationAt = planes.length;
  if (hot) {
    const tight = blur(hot, halation.radius);
    const wide = blur(hot, halation.radius * 3.2);
    planes.push(tight.map((value, index) => (value + wide[index]) * 0.7 * halation.amount));
  }
  const washAt = planes.length;
  if (washes) planes.push(...washes.map((input) => blur(input, handColor.bleed)));

  return { planes, step, width: layerWidth, height: layerHeight, isMono, halationAt, washAt };
}

/** Prints dust and short fibres over the finished photo at fixed print positions. */
function addDust(data, width, height, amount, strength, seed) {
  const random = mulberry32(seed);
  const scale = width / DESIGN_WIDTH;
  const mark = (centerX, centerY, radius, light) => {
    const startX = Math.max(0, Math.floor(centerX - radius));
    const endX = Math.min(width - 1, Math.ceil(centerX + radius));
    const startY = Math.max(0, Math.floor(centerY - radius));
    const endY = Math.min(height - 1, Math.ceil(centerY + radius));
    for (let y = startY; y <= endY; y += 1) {
      for (let x = startX; x <= endX; x += 1) {
        const coverage = clamp(radius + 0.5 - Math.hypot(x - centerX, y - centerY));
        const index = (y * width + x) * 4;
        const target = light ? 255 : 0;
        const blend = coverage * strength * (light ? 0.5 : 0.35);
        data[index] += (target - data[index]) * blend;
        data[index + 1] += (target - data[index + 1]) * blend;
        data[index + 2] += (target - data[index + 2]) * blend;
      }
    }
  };
  for (let speck = 0; speck < amount; speck += 1) {
    const x = random() * width;
    const y = random() * height;
    const radius = (0.5 + random() * 0.8) * scale;
    const light = random() > 0.35;
    const isFibre = random() > 0.88;
    const angle = random() * Math.PI * 2;
    if (!isFibre) {
      mark(x, y, radius, light);
      continue;
    }
    for (let distance = 0; distance < 15; distance += 0.9) {
      const bend = angle + distance * 0.02;
      mark(
        x + Math.cos(bend) * distance * scale,
        y + Math.sin(bend) * distance * scale,
        0.45 * scale,
        light,
      );
    }
  }
}

export async function renderFilmImageData(imageData, { look, intensity = 1, seed = 1 }) {
  const { width, height, data: source } = imageData;
  const params = look?.params;
  const strength = clamp(intensity);
  if (!params || width <= 0 || height <= 0 || strength === 0)
    return { width, height, data: new Uint8ClampedArray(source) };

  const expose = makeExposure(params);
  const { channels, wash } = getTables(params);
  let lastPause = performance.now();
  const layers = buildLayers(source, width, height, params, expose);

  const { soften, sharpen, halation, grain, vignette, leak } = params;
  const halationColor = halation && parseColor(halation.color);
  const leakColor = leak && parseColor(leak.color);
  const uneven = params.uneven ?? 0;
  const random = mulberry32(hashLookSeed(seed, 0, look.id));
  const grainOffsetX = Math.floor(random() * GRAIN_TILE);
  const grainOffsetY = Math.floor(random() * GRAIN_TILE);
  const phase = random() * Math.PI * 2;
  const tile = grain && getGrainTile();
  const grainStep = GRAIN_UNITS / width;
  // Small renders average many grains into each pixel, so the texture is gentler there.
  const grainAmount = grain ? grain.amount * clamp(Math.sqrt(1 / grainStep), 0.5, 1) : 0;
  const chromaAmount = grain?.chroma ?? 0;

  const planeCount = layers?.planes.length ?? 0;
  const layerRow = layers && new Float32Array((layers.width + 1) * planeCount);
  const layerColumn = layers && new Int32Array(width);
  const layerBlend = layers && new Float32Array(width);
  const sample = new Float32Array(planeCount);
  if (layers) {
    for (let x = 0; x < width; x += 1) {
      const position = clamp((x + 0.5) / layers.step - 0.5, 0, layers.width - 1);
      layerColumn[x] = Math.floor(position);
      layerBlend[x] = position - layerColumn[x];
    }
  }

  const output = new Uint8ClampedArray(source.length);
  const pixel = [0, 0, 0];
  const top = CURVE_STEPS - 1;
  const [redTable, greenTable, blueTable] = channels;

  for (let y = 0; y < height; y += 1) {
    if (layers) {
      const position = clamp((y + 0.5) / layers.step - 0.5, 0, layers.height - 1);
      const rowAbove = Math.floor(position);
      const rowBelow = Math.min(layers.height - 1, rowAbove + 1);
      const blend = position - rowAbove;
      for (let plane = 0; plane < planeCount; plane += 1) {
        const values = layers.planes[plane];
        for (let lx = 0; lx <= layers.width; lx += 1) {
          const column = Math.min(layers.width - 1, lx);
          const above = values[rowAbove * layers.width + column];
          const below = values[rowBelow * layers.width + column];
          layerRow[lx * planeCount + plane] = above + (below - above) * blend;
        }
      }
    }
    const v = ((y + 0.5) / height - 0.5) * 2;
    const grainRow = ((Math.floor(y * grainStep) + grainOffsetY) & (GRAIN_TILE - 1)) * GRAIN_TILE;

    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      expose(source[index], source[index + 1], source[index + 2], pixel);
      let [red, green, blue] = pixel;

      if (layers) {
        const from = layerColumn[x] * planeCount;
        for (let plane = 0; plane < planeCount; plane += 1) {
          const left = layerRow[from + plane];
          sample[plane] = left + (layerRow[from + planeCount + plane] - left) * layerBlend[x];
        }
        if (soften || sharpen) {
          const softRed = sample[0];
          const softGreen = layers.isMono ? softRed : sample[1];
          const softBlue = layers.isMono ? softRed : sample[2];
          if (sharpen) {
            const detail = (green - softGreen) * sharpen;
            red += detail;
            green += detail;
            blue += detail;
          }
          if (soften) {
            const { amount, glow = 0 } = soften;
            red = screen(red + (softRed - red) * amount, softRed * softRed * glow);
            green = screen(green + (softGreen - green) * amount, softGreen * softGreen * glow);
            blue = screen(blue + (softBlue - blue) * amount, softBlue * softBlue * glow);
          }
        }
        if (halation) {
          const light = sample[layers.halationAt];
          red = screen(red, light * halationColor[0]);
          green = screen(green, light * halationColor[1]);
          blue = screen(blue, light * halationColor[2]);
        }
      }

      const toneIndex = (clamp(red) * top) | 0;
      red = redTable[toneIndex];
      green = greenTable[(clamp(green) * top) | 0];
      blue = blueTable[(clamp(blue) * top) | 0];
      if (wash) {
        const amount = wash[toneIndex];
        red += sample[layers.washAt] * amount;
        green += sample[layers.washAt + 1] * amount;
        blue += sample[layers.washAt + 2] * amount;
      }

      if (grainAmount > 0) {
        const column = (Math.floor(x * grainStep) + grainOffsetX) & (GRAIN_TILE - 1);
        const tone = clamp(red * 0.3 + green * 0.59 + blue * 0.11);
        const weight = grainAmount * (0.3 + 3.2 * tone * (1 - tone));
        const noise = tile[grainRow + column] * weight * 0.55;
        // Reading the tile elsewhere gives unrelated noise for the faint colour speckle.
        const speckle = chromaAmount
          ? tile[(grainRow + column + 524799) % tile.length] * weight * chromaAmount * 0.3
          : 0;
        red += noise + speckle;
        green += noise;
        blue += noise - speckle;
      }

      const u = ((x + 0.5) / width - 0.5) * 2;
      if (vignette) {
        const reach = clamp(
          (Math.sqrt((u * u + v * v) / 2) - vignette.start) / (1 - vignette.start),
        );
        const light = clamp(green);
        // Lamps and other bright points stay bright instead of turning grey at the edges.
        const hold = 1 - 0.8 * light * light * light * light;
        const shade = 1 - vignette.amount * reach * reach * (3 - 2 * reach) * hold;
        red *= shade;
        green *= shade;
        blue *= shade;
      }
      if (uneven) {
        const wave = Math.sin(u * 2.5 + phase + Math.sin(v * 2 + phase) * 1.5);
        const pour = 1 + uneven * wave * (0.3 + Math.abs(v));
        red *= pour;
        green *= pour;
        blue *= pour;
      }
      if (leak) {
        const light = leak.amount * Math.exp((u - 1) * 3.2) * (0.65 + 0.35 * Math.sin(v * 2 + 1));
        red = screen(red, light * leakColor[0]);
        green = screen(green, light * leakColor[1]);
        blue = screen(blue, light * leakColor[2]);
      }

      output[index] = source[index] + (red * 255 - source[index]) * strength;
      output[index + 1] = source[index + 1] + (green * 255 - source[index + 1]) * strength;
      output[index + 2] = source[index + 2] + (blue * 255 - source[index + 2]) * strength;
      output[index + 3] = source[index + 3];
    }
    // Pause only after real work, since every timer adds delay to small live frames.
    if (y % 16 === 0 && performance.now() - lastPause > 24) {
      await yieldToBrowser();
      lastPause = performance.now();
    }
  }

  if (params.dust)
    addDust(output, width, height, params.dust, strength, hashLookSeed(seed, 2, look.id));
  return { width, height, data: output };
}
