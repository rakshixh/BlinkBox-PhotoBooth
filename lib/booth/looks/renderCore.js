const decodedImages = new Map();
const MAX_DECODED_IMAGES = 8;
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

const yieldToBrowser = () => new Promise((resolve) => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(resolve);
  else setTimeout(resolve, 0);
});

function makeCanvas(width, height) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

async function decodeImage(source) {
  if (decodedImages.has(source)) {
    const cached = decodedImages.get(source);
    decodedImages.delete(source);
    decodedImages.set(source, cached);
    return cached;
  }

  let image;
  if (typeof createImageBitmap === 'function') {
    try {
      const response = await fetch(source);
      image = await createImageBitmap(await response.blob(), { imageOrientation: 'from-image' });
    } catch {
      image = undefined;
    }
  }

  if (!image) {
    image = new Image();
    image.decoding = 'async';
    image.src = source;
    if (typeof image.decode === 'function') await image.decode();
    else await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
    });
  }

  decodedImages.set(source, image);
  while (decodedImages.size > MAX_DECODED_IMAGES) {
    const [oldestSource, oldestImage] = decodedImages.entries().next().value;
    decodedImages.delete(oldestSource);
    oldestImage.close?.();
  }
  return image;
}


export async function getImageSize(source) {
  const image = await decodeImage(source);
  return { width: image.width ?? image.naturalWidth, height: image.height ?? image.naturalHeight };
}


export function releaseDecodedImage(source) {
  decodedImages.get(source)?.close?.();
  decodedImages.delete(source);
}

function sourceRect(image, width, height, crop = {}) {
  const sourceWidth = image.width ?? image.naturalWidth;
  const sourceHeight = image.height ?? image.naturalHeight;
  const targetRatio = width / height;
  const sourceRatio = sourceWidth / sourceHeight;
  const zoom = Math.max(1, Number(crop.zoom) || 1);
  let rectWidth = sourceWidth;
  let rectHeight = sourceHeight;

  if (sourceRatio > targetRatio) rectWidth = sourceHeight * targetRatio;
  else rectHeight = sourceWidth / targetRatio;
  rectWidth /= zoom;
  rectHeight /= zoom;

  const availableX = Math.max(0, sourceWidth - rectWidth);
  const availableY = Math.max(0, sourceHeight - rectHeight);
  const offsetX = clamp(Number(crop.offsetX) || 0, -1, 1);
  const offsetY = clamp(Number(crop.offsetY) || 0, -1, 1);
  const x = clamp(sourceWidth / 2 - availableX * offsetX / 2, rectWidth / 2, sourceWidth - rectWidth / 2);
  const y = clamp(sourceHeight / 2 - availableY * offsetY / 2, rectHeight / 2, sourceHeight - rectHeight / 2);

  return { x: x - rectWidth / 2, y: y - rectHeight / 2, width: rectWidth, height: rectHeight };
}


export async function renderPhotoLookInWorker({
  source,
  sourceBitmap,
  look,
  width,
  height,
  crop,
  seed = 1,
  intensity = 1,
  mirror = false,
  designWidth = width,
}) {
  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));
  const params = look?.params;

  const image = sourceBitmap ?? await decodeImage(source);
  const canvas = makeCanvas(safeWidth, safeHeight);
  const context = canvas.getContext('2d', { alpha: false, colorSpace: 'srgb' });
  const rect = sourceRect(image, safeWidth, safeHeight, crop);
  context.save();
  if (mirror) {
    context.translate(safeWidth, 0);
    context.scale(-1, 1);
  }
  context.drawImage(image, rect.x, rect.y, rect.width, rect.height, 0, 0, safeWidth, safeHeight);
  context.restore();
  if (params && intensity > 0) {
    const glCanvas = renderWithWebGL2(canvas, look, {
      seed,
      intensity: clamp(intensity),
      designWidth: Math.max(1, designWidth),
    });
    if (glCanvas) {
      const combinedCanvas = makeCanvas(safeWidth, safeHeight);
      const combinedContext = combinedCanvas.getContext('2d', { alpha: false, colorSpace: 'srgb' });
      combinedContext.drawImage(glCanvas, 0, 0);
      await applyGlow(combinedContext, safeWidth, safeHeight, params, intensity);
      drawPostOverlays(combinedContext, safeWidth, safeHeight, look, { seed, intensity, designWidth });
      return combinedCanvas;
    }
    await applyLookPixels(context, safeWidth, safeHeight, params, {
      seed,
      lookId: look.id,
      intensity: clamp(intensity),
      designWidth: Math.max(1, designWidth),
    });
    await applyGlow(context, safeWidth, safeHeight, params, intensity);
    drawPostOverlays(context, safeWidth, safeHeight, look, { seed, intensity, designWidth });
  }

  return canvas;
}


const vertexShader = `#version 300 es
in vec2 a_position;
out vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

const fragmentShader = `#version 300 es
precision highp float;
uniform sampler2D u_image;
uniform vec2 u_size;
uniform vec2 u_designSize;
uniform float u_intensity;
uniform float u_seed;
uniform float u_exposure;
uniform float u_temperature;
uniform float u_tint;
uniform float u_contrast;
uniform float u_saturation;
uniform float u_vibrance;
uniform float u_skinProtection;
uniform float u_fade;
uniform float u_shoulder;
uniform vec3 u_lift;
uniform vec3 u_gamma;
uniform vec3 u_gain;
uniform mat3 u_matrix;
uniform vec3 u_shadowTone;
uniform vec3 u_highlightTone;
uniform float u_splitAmount;
uniform vec4 u_grain;
uniform vec4 u_vignette;
uniform float u_lightLeak;
uniform float u_edgeBurn;
uniform float u_scanlines;
uniform float u_aberration;
uniform float u_softness;
in vec2 v_uv;
out vec4 outColor;
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21) + u_seed);
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
vec3 toLinear(vec3 c) {
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}
vec3 toSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
void main() {
  vec2 centered = v_uv - 0.5;
  float edge = length(centered * vec2(1.0 + u_vignette.z, 1.0 - u_vignette.z)) * 2.0;
  vec2 direction = normalize(centered + vec2(0.00001));
  vec2 aberrationOffset = direction * u_aberration * edge * 0.0015;
  vec3 original = texture(u_image, v_uv).rgb;
  vec4 shifted = texture(u_image, clamp(v_uv + aberrationOffset, 0.0, 1.0));
  original.r = mix(original.r, shifted.r, min(1.0, u_aberration * u_intensity * 0.45));
  original.b = mix(original.b, texture(u_image, clamp(v_uv - aberrationOffset, 0.0, 1.0)).b, min(1.0, u_aberration * u_intensity * 0.45));
  vec3 linear = toLinear(original);
  linear *= exp2(u_exposure * u_intensity);
  linear += vec3(u_temperature * 0.06 + u_tint * 0.018, u_tint * 0.032, -u_temperature * 0.065 + u_tint * 0.024) * u_intensity;
  linear = mix(linear, u_matrix * linear, u_intensity);
  float luma = dot(linear, vec3(0.2126, 0.7152, 0.0722));
  float shadowWeight = 1.0 - clamp(luma * 1.25, 0.0, 1.0);
  float highlightWeight = clamp((luma - 0.35) / 0.65, 0.0, 1.0);
  float contrast = 1.0 + (u_contrast - 1.0) * u_intensity;
  linear = (linear - 0.18) * contrast + 0.18;
  vec3 gray = vec3(dot(linear, vec3(0.2126, 0.7152, 0.0722)));
  float saturation = 1.0 + (u_saturation - 1.0) * u_intensity;
  float orangeHue = clamp(1.0 - abs(linear.r - linear.g) / max(0.04, linear.r + linear.g), 0.0, 1.0);
  float skinMask = clamp(orangeHue * (1.0 - abs(luma - 0.48) * 1.5), 0.0, 1.0);
  float vibrance = u_vibrance * u_intensity * (1.0 - clamp(max(max(linear.r, linear.g), linear.b) - min(min(linear.r, linear.g), linear.b), 0.0, 1.0)) * (1.0 - u_skinProtection * skinMask);
  linear = gray + (linear - gray) * (saturation + vibrance);
  linear += u_shadowTone * (u_splitAmount * u_intensity * shadowWeight);
  linear += u_highlightTone * (u_splitAmount * u_intensity * highlightWeight);
  linear += u_lift * u_intensity;
  linear = pow(max(linear, vec3(0.0)), 1.0 / max(vec3(0.1), mix(vec3(1.0), u_gamma, u_intensity)));
  linear *= mix(vec3(1.0), u_gain, u_intensity);
  linear = mix(linear, vec3(0.18), u_fade * u_intensity);
  linear /= 1.0 + max(vec3(0.0), linear - 0.72) * u_shoulder * u_intensity * 2.2;
  float vignetteWeight = smoothstep(u_vignette.x, u_vignette.x + u_vignette.y, edge);
  linear *= 1.0 - u_vignette.w * u_intensity * vignetteWeight - u_edgeBurn * u_intensity * vignetteWeight;
  float leakSide = mod(floor(u_seed), 2.0) < 1.0 ? v_uv.x : 1.0 - v_uv.x;
  float leak = clamp((0.48 - leakSide) * 3.2, 0.0, 1.0) * clamp(1.0 - abs(centered.y) * 2.9, 0.0, 1.0) * u_lightLeak * u_intensity;
  linear += vec3(leak * 0.2, leak * 0.075, -leak * 0.06);
  vec3 color = toSrgb(linear);
  float grain = (hash(floor(v_uv * u_designSize / max(0.5, u_grain.y))) - 0.5) * u_grain.x * u_intensity * 0.22;
  float midtone = clamp(1.0 - abs(luma - 0.5) * 1.7, 0.0, 1.0);
  color += grain * midtone;
  color += vec3(hash(gl_FragCoord.xy + u_seed) - 0.5, hash(gl_FragCoord.xy + u_seed + 97.0) - 0.5, hash(gl_FragCoord.xy + u_seed + 194.0) - 0.5) * u_grain.x * u_grain.z * u_intensity * 0.12;
  if (u_scanlines > 0.0 && mod(gl_FragCoord.y, 3.0) < 1.0) color *= 1.0 - u_scanlines * u_intensity * 0.09;
  if (u_softness > 0.0) {
    vec3 neighbor = texture(u_image, v_uv + vec2(-1.0 / u_size.x, 0.0)).rgb;
    color = mix(color, neighbor, u_softness * u_intensity * 0.22);
  }
  outColor = vec4(color, 1.0);
}`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    throw new Error(gl.getShaderInfoLog(shader) || 'Film shader compilation failed');
  }
  return shader;
}

function renderWithWebGL2(sourceCanvas, look, { seed, intensity, designWidth }) {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  const params = look.params;
  const output = makeCanvas(width, height);
  const gl = output.getContext('webgl2', {
    alpha: false,
    antialias: false,
    colorSpace: 'srgb',
    preserveDrawingBuffer: true,
    premultipliedAlpha: false,
  });
  if (!gl) return null;

  try {
    const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexShader);
    const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentShader);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, width, height);

    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
    gl.uniform1i(gl.getUniformLocation(program, 'u_image'), 0);

    const uniform1f = (name, value) => gl.uniform1f(gl.getUniformLocation(program, name), value);
    const uniform2f = (name, x, y) => gl.uniform2f(gl.getUniformLocation(program, name), x, y);
    const uniform3fv = (name, value) => gl.uniform3fv(gl.getUniformLocation(program, name), value);
    uniform2f('u_size', width, height);
    uniform2f('u_designSize', designWidth, designWidth * height / width);
    uniform1f('u_intensity', intensity);
    uniform1f('u_seed', seed + lookSeed(look.id));
    uniform1f('u_exposure', params.exposure ?? 0);
    uniform1f('u_temperature', params.temperature ?? 0);
    uniform1f('u_tint', params.tint ?? 0);
    uniform1f('u_contrast', params.contrast ?? 1);
    uniform1f('u_saturation', params.saturation ?? 1);
    uniform1f('u_vibrance', params.vibrance ?? 0);
    uniform1f('u_skinProtection', params.skinProtection ?? 0);
    uniform1f('u_fade', params.fade ?? 0);
    uniform1f('u_shoulder', params.shoulder ?? 0);
    uniform3fv('u_lift', params.lift ?? [0, 0, 0]);
    uniform3fv('u_gamma', params.gamma ?? [1, 1, 1]);
    uniform3fv('u_gain', params.gain ?? [1, 1, 1]);
    const matrix = params.matrix ?? [1, 0, 0, 0, 1, 0, 0, 0, 1];
    gl.uniformMatrix3fv(
      gl.getUniformLocation(program, 'u_matrix'),
      false,
      new Float32Array([matrix[0], matrix[3], matrix[6], matrix[1], matrix[4], matrix[7], matrix[2], matrix[5], matrix[8]]),
    );
    uniform3fv('u_shadowTone', params.split?.shadows ?? [0, 0, 0]);
    uniform3fv('u_highlightTone', params.split?.highlights ?? [0, 0, 0]);
    uniform1f('u_splitAmount', params.split?.amount ?? 0);
    const grain = params.grain ?? {};
    gl.uniform4f(gl.getUniformLocation(program, 'u_grain'), grain.amount ?? 0, grain.size ?? 1, grain.chroma ?? 0, 0);
    const vignette = params.vignette ?? {};
    gl.uniform4f(gl.getUniformLocation(program, 'u_vignette'), vignette.midpoint ?? 0.62, vignette.feather ?? 0.65, vignette.roundness ?? 0, vignette.amount ?? 0);
    uniform1f('u_lightLeak', params.overlays?.lightLeak ?? 0);
    uniform1f('u_edgeBurn', params.overlays?.edgeBurn ?? 0);
    uniform1f('u_scanlines', params.overlays?.scanlines ?? 0);
    uniform1f('u_aberration', params.aberration ?? 0);
    uniform1f('u_softness', params.softness ?? 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.deleteTexture(texture);
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    return output;
  } catch {
    return null;
  }
}

const linearized = Float32Array.from({ length: 256 }, (_, index) => {
  const value = index / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
});

function linearToByte(value) {
  const srgb = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055;
  return Math.round(clamp(srgb) * 255);
}

function randomAt(x, y, seed) {
  let value = Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263) + Math.imul(seed + 1, 1442695041);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}

function applyMatrix(color, matrix) {
  return [
    color[0] * matrix[0] + color[1] * matrix[1] + color[2] * matrix[2],
    color[0] * matrix[3] + color[1] * matrix[4] + color[2] * matrix[5],
    color[0] * matrix[6] + color[1] * matrix[7] + color[2] * matrix[8],
  ];
}

async function applyLookPixels(context, width, height, params, { seed, lookId, intensity, designWidth }) {
  const pixels = context.getImageData(0, 0, width, height);
  const source = pixels.data;
  const needsOriginalNeighbours = (params.aberration ?? 0) > 0 || (params.softness ?? 0) > 0;
  const working = needsOriginalNeighbours ? new Uint8ClampedArray(source) : source;
  const scale = width / designWidth;
  const grainSize = Math.max(0.5, params.grain?.size ?? 1);
  const grainBlock = Math.max(1, Math.round(grainSize * scale));
  const baseMatrix = params.matrix ?? [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const identity = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const matrix = baseMatrix.map((value, index) => identity[index] + (value - identity[index]) * intensity);
  const lift = params.lift ?? [0, 0, 0];
  const gamma = params.gamma ?? [1, 1, 1];
  const gain = params.gain ?? [1, 1, 1];
  const split = params.split ?? {};
  const shadows = split.shadows ?? [0, 0, 0];
  const highlights = split.highlights ?? [0, 0, 0];
  const splitAmount = (split.amount ?? 0) * intensity;
  const grainAmount = (params.grain?.amount ?? 0) * intensity;
  const chromaGrain = params.grain?.chroma ?? 0;
  const softness = (params.softness ?? 0) * intensity;
  const aberration = (params.aberration ?? 0) * intensity;
  const midpoint = params.vignette?.midpoint ?? 0.62;
  const roundness = params.vignette?.roundness ?? 0;
  const feather = Math.max(0.08, params.vignette?.feather ?? 0.65);
  const noiseSeed = Math.trunc(seed * 104729 + (lookSeed(lookId ?? 'look') % 65521));
  const yieldEvery = Math.max(24, Math.floor(320000 / width));

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const original = [linearized[source[index]], linearized[source[index + 1]], linearized[source[index + 2]]];
      const exposure = 2 ** ((params.exposure ?? 0) * intensity);
      let color = [
        original[0] * exposure + (params.temperature ?? 0) * 0.06 * intensity + (params.tint ?? 0) * 0.018 * intensity,
        original[1] * exposure + (params.tint ?? 0) * 0.032 * intensity,
        original[2] * exposure - (params.temperature ?? 0) * 0.065 * intensity + (params.tint ?? 0) * 0.024 * intensity,
      ];

      color = applyMatrix(color, matrix);
      const mappedLuma = Math.max(0, color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722);
      const shadowWeight = 1 - clamp(mappedLuma * 1.25);
      const highlightWeight = clamp((mappedLuma - 0.35) / 0.65);
      const contrast = 1 + ((params.contrast ?? 1) - 1) * intensity;
      color = color.map((channel) => (channel - 0.18) * contrast + 0.18);
      const orangeHue = clamp(1 - Math.abs(color[0] - color[1]) / Math.max(0.04, color[0] + color[1]));
      const skinMask = clamp(orangeHue * (1 - Math.abs(mappedLuma - 0.48) * 1.5));
      const skinProtection = (params.skinProtection ?? 0) * skinMask;
      const saturation = 1 + ((params.saturation ?? 1) - 1) * intensity;
      const vibrance = (params.vibrance ?? 0) * intensity * (1 - clamp(Math.max(...color) - Math.min(...color))) * (1 - skinProtection);
      const currentLuma = color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722;

      color = color.map((channel, channelIndex) => {
        const chroma = (channel - currentLuma) * (saturation + vibrance);
        let toned = currentLuma + chroma;
        toned += shadows[channelIndex] * splitAmount * shadowWeight;
        toned += highlights[channelIndex] * splitAmount * highlightWeight;
        toned += (lift[channelIndex] ?? 0) * intensity;
        toned = Math.max(0, toned);
        const channelGamma = 1 + ((gamma[channelIndex] ?? 1) - 1) * intensity;
        toned = toned ** (1 / Math.max(0.1, channelGamma));
        toned *= 1 + ((gain[channelIndex] ?? 1) - 1) * intensity;
        const fade = (params.fade ?? 0) * intensity;
        toned = toned * (1 - fade) + 0.18 * fade;
        const shoulder = (params.shoulder ?? 0) * intensity;
        if (shoulder > 0) toned = toned / (1 + Math.max(0, toned - 0.72) * shoulder * 2.2);
        return toned;
      });

      if (softness > 0.001 || aberration > 0.001) {
        const radialX = x / Math.max(1, width - 1) - 0.5;
        const radialY = y / Math.max(1, height - 1) - 0.5;
        const radial = Math.hypot(radialX, radialY) * 2;
        const offset = Math.max(0, Math.round(aberration * radial * width * 0.0015));
        if (offset > 0) {
          const left = Math.max(0, (y * width + Math.max(0, x - offset)) * 4);
          const right = Math.min(working.length - 4, (y * width + Math.min(width - 1, x + offset)) * 4);
          color[0] = linearized[working[left]] * (1 - aberration * 0.4) + color[0] * aberration * 0.4;
          color[2] = linearized[working[right + 2]] * (1 - aberration * 0.4) + color[2] * aberration * 0.4;
        }
        if (softness > 0) {
          const neighbour = (y * width + Math.max(0, x - 1)) * 4;
          const blend = softness * 0.22;
          color[0] = color[0] * (1 - blend) + linearized[working[neighbour]] * blend;
          color[1] = color[1] * (1 - blend) + linearized[working[neighbour + 1]] * blend;
          color[2] = color[2] * (1 - blend) + linearized[working[neighbour + 2]] * blend;
        }
      }

      const nx = (x + 0.5) / width - 0.5;
      const ny = (y + 0.5) / height - 0.5;
      const ellipse = Math.sqrt(nx * nx * (1 + roundness) + ny * ny * (1 - roundness)) * 2;
      const vignetteStart = midpoint;
      const vignetteWeight = clamp((ellipse - vignetteStart) / feather);
      const vignette = (params.vignette?.amount ?? 0) * intensity * vignetteWeight;
      const leakSide = (noiseSeed & 1) === 0 ? nx + 0.5 : 0.5 - nx;
      const leakFalloff = clamp((0.48 - leakSide) * 3.2) * clamp(1 - Math.abs(ny) * 1.45);
      const leak = (params.overlays?.lightLeak ?? 0) * intensity * leakFalloff;
      const edgeBurn = (params.overlays?.edgeBurn ?? 0) * intensity * vignetteWeight;
      let noise = 0;
      if (grainAmount > 0) {
        noise = (randomAt(Math.floor(x / grainBlock), Math.floor(y / grainBlock), noiseSeed) - 0.5) * grainAmount * 0.22;
        const midtoneWeight = clamp(1 - Math.abs(currentLuma - 0.5) * 1.7);
        noise *= midtoneWeight;
      }

      let output = color.map((channel, channelIndex) => {
        const chromaNoise = (randomAt(x, y, noiseSeed + channelIndex * 97) - 0.5) * grainAmount * chromaGrain * 0.12;
        let toned = channel * (1 - vignette - edgeBurn) + noise + chromaNoise;
        if (channelIndex === 0) toned += leak * 0.2;
        if (channelIndex === 1) toned += leak * 0.075;
        if (channelIndex === 2) toned -= leak * 0.06;
        return linearToByte(toned);
      });

      if ((params.overlays?.scanlines ?? 0) > 0 && y % 3 === 0) {
        const lineAmount = params.overlays.scanlines * intensity * 0.09;
        output = output.map((channel) => Math.round(channel * (1 - lineAmount)));
      }

      source[index] = output[0];
      source[index + 1] = output[1];
      source[index + 2] = output[2];
    }
    if (y > 0 && y % yieldEvery === 0) await yieldToBrowser();
  }
  context.putImageData(pixels, 0, 0);
}

async function applyGlow(context, width, height, params, intensity) {
  const glowAmount = Math.max(params.bloom ?? 0, params.halation?.amount ?? 0) * intensity;
  if (glowAmount <= 0.01) return;
  const source = context.getImageData(0, 0, width, height).data;
  const reducedWidth = Math.max(1, Math.ceil(width / 16));
  const reducedHeight = Math.max(1, Math.ceil(height / 16));
  const glowCanvas = makeCanvas(reducedWidth, reducedHeight);
  const glowContext = glowCanvas.getContext('2d', { alpha: true, colorSpace: 'srgb' });
  const mask = glowContext.createImageData(reducedWidth, reducedHeight);
  const threshold = params.halation?.threshold ?? 0.82;
  const color = params.halation?.color ?? [1, 0.18, 0.06];
  const blockWidth = Math.ceil(width / reducedWidth);
  const blockHeight = Math.ceil(height / reducedHeight);
  for (let y = 0; y < reducedHeight; y += 1) {
    for (let x = 0; x < reducedWidth; x += 1) {
      let lumaSum = 0;
      let samples = 0;
      for (let sourceY = y * blockHeight; sourceY < Math.min(height, (y + 1) * blockHeight); sourceY += 1) {
        for (let sourceX = x * blockWidth; sourceX < Math.min(width, (x + 1) * blockWidth); sourceX += 1) {
          const sourceIndex = (sourceY * width + sourceX) * 4;
          lumaSum += (source[sourceIndex] * 0.2126 + source[sourceIndex + 1] * 0.7152 + source[sourceIndex + 2] * 0.0722) / 255;
          samples += 1;
        }
      }
      const amount = clamp((lumaSum / Math.max(1, samples) - threshold) / Math.max(0.01, 1 - threshold)) * 255;
      const index = (y * reducedWidth + x) * 4;
      mask.data[index] = Math.round(255 * (color[0] ?? 1));
      mask.data[index + 1] = Math.round(255 * (color[1] ?? 0.18));
      mask.data[index + 2] = Math.round(255 * (color[2] ?? 0.06));
      mask.data[index + 3] = Math.round(amount);
    }
  }
  glowContext.putImageData(mask, 0, 0);
  context.save();
  context.globalCompositeOperation = 'screen';
  context.globalAlpha = Math.min(0.48, glowAmount * 0.58);
  context.imageSmoothingQuality = 'high';
  context.drawImage(glowCanvas, 0, 0, width, height);
  context.restore();
}

function lookSeed(value) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  return hash >>> 0;
}

function seededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function drawPostOverlays(context, width, height, look, { seed, intensity, designWidth }) {
  const overlays = look?.params?.overlays ?? {};
  const scale = width / Math.max(1, designWidth);
  const random = seededRandom(seed + lookSeed(look?.id ?? 'look'));
  const areaScale = width * height / Math.max(1, designWidth * designWidth);

  const dustCount = Math.round((overlays.dust ?? 0) * intensity * 90 * areaScale);
  if (dustCount > 0) {
    context.save();
    for (let index = 0; index < dustCount; index += 1) {
      const radius = (0.45 + random() * 1.25) * scale;
      context.globalAlpha = 0.22 + random() * 0.55;
      context.fillStyle = random() > 0.5 ? '#fff8e8' : '#282621';
      context.beginPath();
      context.arc(random() * width, random() * height, radius, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  const scratchCount = Math.round((overlays.scratches ?? 0) * intensity * 24 * areaScale);
  if (scratchCount > 0) {
    context.save();
    context.lineWidth = Math.max(0.5, scale * 0.7);
    for (let index = 0; index < scratchCount; index += 1) {
      const x = random() * width;
      const y = random() * height;
      context.globalAlpha = 0.18 + random() * 0.32;
      context.strokeStyle = random() > 0.45 ? '#fff8e8' : '#282621';
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + (random() - 0.5) * 2.5 * scale, y + (12 + random() * height * 0.12));
      context.stroke();
    }
    context.restore();
  }

  const halftone = (overlays.halftone ?? 0) * intensity;
  if (halftone > 0.01) {
    const spacing = Math.max(4, 9 * scale);
    const radius = Math.max(0.45, spacing * (0.12 + halftone * 0.11));
    const offset = (seed % 17) / 17 * spacing;
    context.save();
    context.globalCompositeOperation = 'multiply';
    context.globalAlpha = Math.min(0.28, halftone * 0.8);
    context.fillStyle = '#242d63';
    for (let y = offset; y < height; y += spacing) {
      for (let x = offset; x < width; x += spacing) {
        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fill();
      }
    }
    const registration = (overlays.risoMisregister ?? 0) * intensity * scale;
    if (registration > 0) {
      context.globalAlpha = Math.min(0.22, halftone * 0.58);
      context.fillStyle = '#d24671';
      for (let y = offset + registration; y < height; y += spacing) {
        for (let x = offset + registration; x < width; x += spacing) {
          context.beginPath();
          context.arc(x, y, radius * 0.78, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
    context.restore();
  }

  if (look?.screenOverlay?.type === 'vhs') {
    const now = new Date();
    const hours = now.getHours() % 12 || 12;
    const time = `${String(hours).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const month = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][now.getMonth()];
    context.save();
    context.globalAlpha = 0.86;
    context.fillStyle = '#f7f4e8';
    context.strokeStyle = 'rgba(20,19,18,0.65)';
    context.lineWidth = Math.max(1, 2 * scale);
    context.font = `${Math.max(13, 26 * scale)}px ${look.screenOverlay.fontFamily ?? 'monospace'}`;
    context.textBaseline = 'top';
    context.textAlign = 'left';
    context.strokeText('PLAY > SP', 14 * scale, 14 * scale);
    context.fillText('PLAY > SP', 14 * scale, 14 * scale);
    context.textAlign = 'right';
    context.textBaseline = 'bottom';
    const dateTime = `${time}  ${month} ${String(now.getDate()).padStart(2, '0')} ${now.getFullYear()}`;
    context.strokeText(dateTime, width - 14 * scale, height - 12 * scale);
    context.fillText(dateTime, width - 14 * scale, height - 12 * scale);
    context.restore();
  }
}
