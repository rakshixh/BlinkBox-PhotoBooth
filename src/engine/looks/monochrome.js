const LUT_CACHE = new WeakMap();
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashLookSeed(sessionSeed, frameSeed, lookId) {
  let hash = (sessionSeed ^ Math.imul(frameSeed + 1, 0x9e3779b1)) >>> 0;
  for (let index = 0; index < lookId.length; index += 1) {
    hash = Math.imul(hash ^ lookId.charCodeAt(index), 16777619) >>> 0;
  }
  return hash >>> 0;
}

export function getLookPhotoRotation(look) {
  const rotation = Number(look?.params?.paperRotation) || 0;
  if (rotation <= 0) return 0;
  return (mulberry32(hashLookSeed(0, 0, look.id))() * 2 - 1) * rotation;
}

export function getStoryRotation(lookId = 'booth-sepia', backdropId = 'paper-classic') {
  const stableSeed = hashLookSeed(1, 0, `${lookId}|${backdropId}`);
  return mulberry32(stableSeed)() * 8 - 4;
}

function hashAt(seed, x, y) {
  let value = (seed ^ Math.imul(x + 1, 0x1f123bb5) ^ Math.imul(y + 1, 0x5f356495)) >>> 0;
  value = (value + 0x6d2b79f5) >>> 0;
  let mixed = value;
  mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
  mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
}

function parseColor(color) {
  const value = color.replace('#', '');
  const hex =
    value.length === 3
      ? value
          .split('')
          .map((part) => part + part)
          .join('')
      : value;
  return [
    Number.parseInt(hex.slice(0, 2), 16),
    Number.parseInt(hex.slice(2, 4), 16),
    Number.parseInt(hex.slice(4, 6), 16),
  ];
}

function smoothstep(value) {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
}

export function levelLuminance(value, params) {
  const blackPoint = clamp(params.blackPoint ?? 0);
  const whitePoint = clamp(params.whitePoint ?? 1, blackPoint + 0.001, 1);
  const levelled = blackPoint + clamp(value) * (whitePoint - blackPoint);
  const normalized = (levelled - blackPoint) / (whitePoint - blackPoint);
  const curved = blackPoint + smoothstep(normalized) * (whitePoint - blackPoint);
  return levelled + (curved - levelled) * clamp(params.contrast ?? 0);
}

function gradientColor(luminance, stops) {
  const scaled = clamp(luminance) * 2;
  const segment = Math.min(1, Math.floor(scaled));
  const amount = segment === 1 ? scaled - 1 : scaled;
  return [0, 1, 2].map(
    (channel) =>
      stops[segment][channel] + (stops[segment + 1][channel] - stops[segment][channel]) * amount,
  );
}

export function buildLookLut(lookOrParams) {
  const params = lookOrParams.params ?? lookOrParams;
  if (params && typeof params === 'object' && LUT_CACHE.has(params)) return LUT_CACHE.get(params);

  const stops = (params.gradientStops ?? ['#000000', '#808080', '#ffffff']).map(parseColor);
  const blackPoint = clamp(params.blackPoint ?? 0);
  const whitePoint = clamp(params.whitePoint ?? 1, blackPoint + 0.001, 1);
  const table = new Uint8Array(256 * 3);
  for (let index = 0; index < 256; index += 1) {
    const levelled = levelLuminance(index / 255, params);
    const normalized = clamp((levelled - blackPoint) / (whitePoint - blackPoint));
    const color = gradientColor(normalized, stops);
    table[index * 3] = Math.round(color[0]);
    table[index * 3 + 1] = Math.round(color[1]);
    table[index * 3 + 2] = Math.round(color[2]);
  }
  if (params && typeof params === 'object') LUT_CACHE.set(params, table);
  return table;
}

async function yieldToBrowser() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

async function blurLuminance(source, width, height, radius) {
  const count = width * height;
  const horizontal = new Float32Array(count);
  const output = new Float32Array(count);
  const divisor = radius * 2 + 1;

  for (let y = 0; y < height; y += 1) {
    const row = y * width;
    let sum = 0;
    for (let offset = -radius; offset <= radius; offset += 1) {
      sum += source[row + clamp(offset, 0, width - 1)];
    }
    for (let x = 0; x < width; x += 1) {
      horizontal[row + x] = sum / divisor;
      const removeX = Math.max(0, x - radius);
      const addX = Math.min(width - 1, x + radius + 1);
      sum += source[row + addX] - source[row + removeX];
    }
    if (y > 0 && y % 24 === 0) await yieldToBrowser();
  }

  for (let x = 0; x < width; x += 1) {
    let sum = 0;
    for (let offset = -radius; offset <= radius; offset += 1) {
      sum += horizontal[clamp(offset, 0, height - 1) * width + x];
    }
    for (let y = 0; y < height; y += 1) {
      output[y * width + x] = sum / divisor;
      const removeY = Math.max(0, y - radius);
      const addY = Math.min(height - 1, y + radius + 1);
      sum += horizontal[addY * width + x] - horizontal[removeY * width + x];
    }
    if (x > 0 && x % 48 === 0) await yieldToBrowser();
  }
  return output;
}

function drawLuminanceSegment(luminance, width, height, start, end, radius, strength, light) {
  const minX = Math.max(0, Math.floor(Math.min(start.x, end.x) - radius - 1));
  const maxX = Math.min(width - 1, Math.ceil(Math.max(start.x, end.x) + radius + 1));
  const minY = Math.max(0, Math.floor(Math.min(start.y, end.y) - radius - 1));
  const maxY = Math.min(height - 1, Math.ceil(Math.max(start.y, end.y) + radius + 1));
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = Math.max(0.0001, dx * dx + dy * dy);

  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const position = clamp(((x - start.x) * dx + (y - start.y) * dy) / lengthSquared);
      const nearX = start.x + dx * position;
      const nearY = start.y + dy * position;
      const distance = Math.hypot(x - nearX, y - nearY);
      const coverage = clamp(radius + 0.5 - distance);
      if (coverage <= 0) continue;
      const index = y * width + x;
      const luminanceValue = luminance[index];
      luminance[index] = light
        ? luminanceValue + (1 - luminanceValue) * strength * coverage
        : luminanceValue * (1 - strength * coverage);
    }
  }
}

function addPhotoDefects(
  luminance,
  width,
  height,
  params,
  sizeScale,
  designWidth,
  pixelScale,
  seed,
) {
  const defects = params.defects ?? {};
  if (!(defects.dust || defects.hairs || defects.scratches)) return;
  const random = mulberry32(seed);
  const designHeight = height / Math.max(0.001, pixelScale);
  const imageAreaScale = (designWidth * designHeight) / 1000000;
  const dustCount = Math.round((defects.dust ?? 0) * 36 * imageAreaScale);

  for (let index = 0; index < dustCount; index += 1) {
    const x = random() * width;
    const y = random() * height;
    const radius = Math.max(0.55, (0.45 + random() * 0.8) * sizeScale);
    const strength = 0.16 + random() * 0.22;
    const light = random() > 0.56;
    const minX = Math.max(0, Math.floor(x - radius - 1));
    const maxX = Math.min(width - 1, Math.ceil(x + radius + 1));
    const minY = Math.max(0, Math.floor(y - radius - 1));
    const maxY = Math.min(height - 1, Math.ceil(y + radius + 1));
    for (let py = minY; py <= maxY; py += 1) {
      for (let px = minX; px <= maxX; px += 1) {
        const distance = Math.hypot(px - x, py - y);
        const coverage = clamp(radius + 0.5 - distance);
        if (coverage <= 0) continue;
        const at = py * width + px;
        const current = luminance[at];
        luminance[at] = light
          ? current + (1 - current) * strength * coverage
          : current * (1 - strength * coverage);
      }
    }
  }

  const hairCount = Math.max(0, Math.round(defects.hairs ?? 0));
  for (let hair = 0; hair < hairCount; hair += 1) {
    const baseX = random() * width;
    const startY = random() * height * 0.72;
    const endY = Math.min(height - 1, startY + height * (0.2 + random() * 0.45));
    const segments = 5;
    let previous = { x: baseX, y: startY };
    for (let segment = 1; segment <= segments; segment += 1) {
      const amount = segment / segments;
      const next = {
        x: clamp(baseX + (random() - 0.5) * width * 0.025, 0, width - 1),
        y: startY + (endY - startY) * amount,
      };
      drawLuminanceSegment(
        luminance,
        width,
        height,
        previous,
        next,
        Math.max(0.45, sizeScale * 0.65),
        0.14,
        false,
      );
      previous = next;
    }
  }

  if (defects.scratches > 0) {
    const scratchWidth = width * (0.6 + random() * 0.4);
    const startX = random() * (width - scratchWidth);
    const startY = height * (0.1 + random() * 0.8);
    const endX = startX + scratchWidth;
    const endY = clamp(startY + (random() - 0.5) * height * 0.018, 0, height - 1);
    drawLuminanceSegment(
      luminance,
      width,
      height,
      { x: startX, y: startY },
      { x: endX, y: endY },
      Math.max(0.5, sizeScale * 0.75),
      0.12 + random() * 0.06,
      random() > 0.35,
    );
  }
}

function makeVignetteNoise(seed) {
  const size = 12;
  const random = mulberry32(seed);
  return Float32Array.from({ length: size * size }, () => random());
}

function sampleVignetteNoise(grid, x, y) {
  const size = 12;
  const gx = clamp(x) * (size - 1);
  const gy = clamp(y) * (size - 1);
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const x1 = Math.min(size - 1, x0 + 1);
  const y1 = Math.min(size - 1, y0 + 1);
  const tx = gx - x0;
  const ty = gy - y0;
  const top = grid[y0 * size + x0] * (1 - tx) + grid[y0 * size + x1] * tx;
  const bottom = grid[y1 * size + x0] * (1 - tx) + grid[y1 * size + x1] * tx;
  return top * (1 - ty) + bottom * ty;
}

export async function renderLookImageData(
  imageData,
  { look, intensity = 1, seed = 1, designWidth = imageData.width },
) {
  const width = imageData.width;
  const height = imageData.height;
  const source = imageData.data;
  const params = look?.params;
  const strength = clamp(intensity);
  if (!params || width <= 0 || height <= 0 || strength === 0) {
    return { width, height, data: new Uint8ClampedArray(source) };
  }

  const count = width * height;
  const [mixR, mixG, mixB] = params.channelMix ?? [0.3, 0.59, 0.11];
  const channelTotal = Math.max(0.001, mixR + mixG + mixB);
  const redWeight = mixR / channelTotal;
  const greenWeight = mixG / channelTotal;
  const blueWeight = mixB / channelTotal;
  let luminance = new Float32Array(count);
  for (let index = 0, pixel = 0; pixel < count; pixel += 1, index += 4) {
    luminance[pixel] =
      (source[index] * redWeight +
        source[index + 1] * greenWeight +
        source[index + 2] * blueWeight) /
      255;
    if (pixel > 0 && pixel % (width * 32) === 0) await yieldToBrowser();
  }

  const pixelScale = width / Math.max(1, designWidth);
  const sizeScale = width / 1000;
  const diffusion = params.diffusion ?? {};
  if ((diffusion.amount ?? 0) > 0) {
    const radius = Math.max(1, Math.round((diffusion.radius ?? 0) * designWidth * pixelScale));
    const blurred = await blurLuminance(luminance, width, height, radius);
    const amount = clamp(diffusion.amount);
    const glow = clamp(diffusion.glow ?? 0);
    for (let index = 0; index < count; index += 1) {
      const sourceTone = luminance[index];
      const softTone = sourceTone * (1 - amount) + blurred[index] * amount;
      luminance[index] = 1 - (1 - softTone) * (1 - blurred[index] * glow * amount);
      if (index > 0 && index % (width * 32) === 0) await yieldToBrowser();
    }
  }

  const sharpen = params.sharpen ?? {};
  if ((sharpen.amount ?? 0) > 0) {
    const radius = Math.max(1, Math.round((sharpen.radius ?? 0) * designWidth * pixelScale));
    const blurred = await blurLuminance(luminance, width, height, radius);
    const amount = clamp(sharpen.amount, 0, 1);
    for (let index = 0; index < count; index += 1) {
      luminance[index] = clamp(luminance[index] + (luminance[index] - blurred[index]) * amount);
      if (index > 0 && index % (width * 32) === 0) await yieldToBrowser();
    }
  }

  const lookSeed = hashLookSeed(seed, 0, look.id);
  addPhotoDefects(luminance, width, height, params, sizeScale, designWidth, pixelScale, lookSeed);
  const table = buildLookLut(params);
  const vignette = params.vignette ?? {};
  const vignetteGrid = makeVignetteNoise(hashLookSeed(1, 0, look.id));
  const grain = params.grain ?? {};
  const grainBlock = Math.max(1, Math.round((grain.size ?? 1) * sizeScale));
  const grainSeed = hashLookSeed(seed, 1, look.id);
  const output = new Uint8ClampedArray(source.length);
  const frameEdge = clamp(params.frameEdge ?? 0);
  const vignetteAmount = clamp(vignette.amount ?? 0);
  const edgeBurn = clamp(params.edgeBurn ?? 0);
  const midPoint = clamp(vignette.midpoint ?? 0.62);
  const feather = Math.max(0.01, clamp(vignette.feather ?? 0.65));
  const grainAmount = clamp(grain.amount ?? 0) * 0.18;

  for (let y = 0; y < height; y += 1) {
    const normalizedY = (y + 0.5) / height;
    for (let x = 0; x < width; x += 1) {
      const pixel = y * width + x;
      const index = pixel * 4;
      let tone = luminance[pixel];
      const normalizedX = (x + 0.5) / width;
      const radius = Math.hypot((normalizedX - 0.5) * 2, (normalizedY - 0.5) * 2) / Math.SQRT2;
      const vignetteWeight = smoothstep((radius - midPoint) / feather);
      const irregularity = sampleVignetteNoise(vignetteGrid, normalizedX, normalizedY);
      const burn = vignetteAmount * vignetteWeight * (0.925 + irregularity * 0.15);
      const edge = edgeBurn * vignetteWeight * (0.85 + irregularity * 0.3);
      tone *= Math.max(0, 1 - burn - edge);

      if (frameEdge > 0) {
        const distanceToFrame =
          Math.min(x, y, width - 1 - x, height - 1 - y) / Math.max(0.001, pixelScale);
        const edgeWeight = 1 - smoothstep(distanceToFrame / 1.4);
        tone *= 1 - frameEdge * edgeWeight;
      }

      if (grainAmount > 0) {
        const noise =
          hashAt(grainSeed, Math.floor(x / grainBlock), Math.floor(y / grainBlock)) * 2 - 1;
        const midtoneWeight = clamp(1 - Math.abs(2 * tone - 1));
        tone += noise * grainAmount * midtoneWeight;
      }

      const tableIndex = Math.round(clamp(tone) * 255) * 3;
      output[index] = Math.round(source[index] * (1 - strength) + table[tableIndex] * strength);
      output[index + 1] = Math.round(
        source[index + 1] * (1 - strength) + table[tableIndex + 1] * strength,
      );
      output[index + 2] = Math.round(
        source[index + 2] * (1 - strength) + table[tableIndex + 2] * strength,
      );
      output[index + 3] = source[index + 3];
    }
    if (y > 0 && y % 24 === 0) await yieldToBrowser();
  }
  return { width, height, data: output };
}
