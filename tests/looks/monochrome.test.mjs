import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { DEFAULT_LOOK_ID, looks } from '../../lib/booth/looks.js';
import {
  buildLookLut,
  hashLookSeed,
  getLookPhotoRotation,
  getStoryRotation,
  levelLuminance,
  renderLookImageData,
} from '../../lib/booth/looks/monochrome.js';
import { createRenderKey, releaseImageSource, renderPhotoLook } from '../../lib/booth/looks/renderLook.js';
import { getLookProcessingSize, shouldUseLookWorker } from '../../lib/booth/looks/renderPolicy.js';
import { computeLayout, TEMPLATE_IDS } from '../../lib/booth/layout.js';

function withoutEffects(look) {
  return {
    ...look,
    params: {
      ...look.params,
      diffusion: { amount: 0, radius: 0, glow: 0 },
      grain: { amount: 0, size: 1 },
      vignette: { amount: 0, midpoint: 0.5, feather: 1 },
      edgeBurn: 0,
      defects: { dust: 0, hairs: 0, scratches: 0 },
      sharpen: { amount: 0, radius: 0 },
      frameEdge: 0,
    },
  };
}

function makeRamp() {
  const data = new Uint8ClampedArray(256 * 4);
  for (let value = 0; value < 256; value += 1) {
    const index = value * 4;
    data[index] = value;
    data[index + 1] = value;
    data[index + 2] = value;
    data[index + 3] = 255;
  }
  return { width: 256, height: 1, data };
}

function colorFromHex(hex) {
  return hex.match(/[\da-f]{2}/gi).map((part) => Number.parseInt(part, 16));
}

function assertColorNear(actual, expected, tolerance = 6) {
  for (let channel = 0; channel < 3; channel += 1) {
    assert.ok(
      Math.abs(actual[channel] - expected[channel]) <= tolerance,
      `channel ${channel}: expected ${expected[channel]} ± ${tolerance}, got ${actual[channel]}`,
    );
  }
}

function getPixel(data, index) {
  const offset = index * 4;
  return [data[offset], data[offset + 1], data[offset + 2]];
}

async function readSourceTree(directoryUrl) {
  const entries = await readdir(directoryUrl, { withFileTypes: true });
  const files = await Promise.all(entries.map(async (entry) => {
    const entryUrl = new URL(`${entry.name}${entry.isDirectory() ? '/' : ''}`, directoryUrl);
    if (entry.isDirectory()) return readSourceTree(entryUrl);
    return /\.(?:js|jsx|scss|css)$/.test(entry.name) ? [await readFile(entryUrl, 'utf8')] : [];
  }));
  return files.flat();
}

const expectedLookParams = {
  'booth-sepia': {
    channelMix: [0.30, 0.59, 0.11], blackPoint: 0.08, whitePoint: 0.975, contrast: 0.35,
    gradientStops: ['#171514', '#857d74', '#f6f0e8'],
    diffusion: { amount: 0.18, radius: 0.008, glow: 0.035 }, grain: { amount: 0.12, size: 1.2 },
    vignette: { amount: 0.25, midpoint: 0.60, feather: 0.50 }, edgeBurn: 0.05,
    defects: { dust: 0.25, hairs: 1, scratches: 0.3 }, sharpen: { amount: 0, radius: 0 }, frameEdge: 0,
  },
  'aged-strip': {
    channelMix: [0.30, 0.59, 0.11], blackPoint: 0.055, whitePoint: 0.97, contrast: 0.15,
    gradientStops: ['#0e0e0d', '#8d8c88', '#f4f3ec'],
    diffusion: { amount: 0.12, radius: 0.006, glow: 0.015 }, grain: { amount: 0.30, size: 1.6 },
    vignette: { amount: 0.15, midpoint: 0.65, feather: 0.60 }, edgeBurn: 0.10,
    defects: { dust: 0.50, hairs: 2, scratches: 0.30 }, sharpen: { amount: 0, radius: 0 }, frameEdge: 0.12, paperRotation: 0.6,
  },
  'smoky-vignette': {
    channelMix: [0.32, 0.58, 0.10], blackPoint: 0.09, whitePoint: 0.95, contrast: 0.45,
    gradientStops: ['#1f1918', '#8b7b71', '#f2ebe3'],
    diffusion: { amount: 0.30, radius: 0.012, glow: 0.05 }, grain: { amount: 0.22, size: 1.4 },
    vignette: { amount: 0.60, midpoint: 0.45, feather: 0.55 }, edgeBurn: 0.15,
    defects: { dust: 0.30, hairs: 1, scratches: 0.15 }, sharpen: { amount: 0, radius: 0 }, frameEdge: 0,
  },
  'clean-mono': {
    channelMix: [0.28, 0.60, 0.12], blackPoint: 0.03, whitePoint: 0.92, contrast: 0.50,
    gradientStops: ['#080807', '#7f7e7b', '#ebeae6'],
    diffusion: { amount: 0, radius: 0, glow: 0 }, grain: { amount: 0.06, size: 1.0 },
    vignette: { amount: 0.05, midpoint: 0.70, feather: 0.60 }, edgeBurn: 0,
    defects: { dust: 0, hairs: 0, scratches: 0 }, sharpen: { amount: 0.35, radius: 0.003 }, frameEdge: 0,
  },
};

test('the gallery data contains only the four classic photobooth looks', () => {
  assert.deepEqual(looks.map(({ id }) => id), [
    'booth-sepia',
    'aged-strip',
    'smoky-vignette',
    'clean-mono',
  ]);
  assert.deepEqual(looks.map(({ name }) => name), [
    'Booth Sepia',
    'Aged Strip',
    'Smoky Vignette',
    'Clean Mono',
  ]);
  assert.equal(DEFAULT_LOOK_ID, 'booth-sepia');
  assert.deepEqual(looks.map(({ coverLabel }) => coverLabel), [
    'SEPIA · 1962',
    'AGED PAPER',
    'SOFT FOCUS',
    'CLEAN MONO',
  ]);
  assert.equal(looks.find(({ id }) => id === 'aged-strip').defaultBackdropId, 'aged-paper');
  for (const look of looks) {
    assert.deepEqual(look.params, expectedLookParams[look.id]);
    assert.ok(Object.isFrozen(look.params));
    assert.ok(Object.isFrozen(look.params.gradientStops));
  }
});

for (const sourceLook of looks) {
  test(`${sourceLook.name} preserves its print endpoints and a monotone tonal ramp`, async () => {
    const look = withoutEffects(sourceLook);
    const rendered = await renderLookImageData(makeRamp(), { look, intensity: 1, seed: 8, designWidth: 1000 });
    const table = buildLookLut(look);
    const firstStop = colorFromHex(look.params.gradientStops[0]);
    const middleStop = colorFromHex(look.params.gradientStops[1]);
    const lastStop = colorFromHex(look.params.gradientStops[2]);
    let midpointIndex = 0;
    let midpointDistance = Infinity;
    for (let value = 0; value < 256; value += 1) {
      const distance = Math.abs(levelLuminance(value / 255, look.params) - 0.5);
      if (distance < midpointDistance) {
        midpointDistance = distance;
        midpointIndex = value;
      }
    }

    assert.ok(Math.abs(levelLuminance(0, look.params) - look.params.blackPoint) < 1e-12);
    assert.ok(Math.abs(levelLuminance(1, look.params) - look.params.whitePoint) < 1e-12);
    assertColorNear(getPixel(rendered.data, 0), firstStop, 1);
    assertColorNear(getPixel(rendered.data, 255), lastStop, 1);
    assertColorNear(getPixel(rendered.data, midpointIndex), middleStop, 6);
    assertColorNear([table[0], table[1], table[2]], firstStop, 1);
    assert.equal(buildLookLut(look), table);

    for (let value = 1; value < 256; value += 1) {
      const previous = getPixel(rendered.data, value - 1);
      const current = getPixel(rendered.data, value);
      for (let channel = 0; channel < 3; channel += 1) {
        assert.ok(current[channel] >= previous[channel], `${sourceLook.name} channel ${channel} fell at ramp value ${value}`);
      }
    }
  });
}

test('grey tone stops produce monochrome pixels from a color source', async () => {
  const source = new Uint8ClampedArray([
    255, 15, 40, 255,
    12, 180, 90, 255,
    24, 38, 250, 255,
    170, 170, 160, 255,
  ]);
  const look = withoutEffects(looks[0]);
  look.params.gradientStops = ['#101010', '#808080', '#eeeeee'];
  const rendered = await renderLookImageData({ width: 4, height: 1, data: source }, { look, intensity: 1 });

  for (let offset = 0; offset < rendered.data.length; offset += 4) {
    assert.equal(rendered.data[offset], rendered.data[offset + 1]);
    assert.equal(rendered.data[offset + 1], rendered.data[offset + 2]);
  }
});

test('the same seed repeats exactly; seed changes only matter when grain or defects are enabled', async () => {
  const data = new Uint8ClampedArray(80 * 64 * 4);
  for (let pixel = 0; pixel < data.length / 4; pixel += 1) {
    const value = 90 + (pixel % 90);
    data.set([value, value, value, 255], pixel * 4);
  }
  const imageData = { width: 80, height: 64, data };
  const look = looks.find(({ id }) => id === 'booth-sepia');
  const first = await renderLookImageData(imageData, { look, seed: 3, designWidth: 1000 });
  const repeated = await renderLookImageData(imageData, { look, seed: 3, designWidth: 1000 });
  const rerolled = await renderLookImageData(imageData, { look, seed: 4, designWidth: 1000 });

  assert.deepEqual(repeated.data, first.data);
  assert.notDeepEqual(rerolled.data, first.data);

  const stableLook = makePlainLook({ vignette: { amount: 0.45, midpoint: 0.6, feather: 0.5 } });
  const stableFirst = await renderLookImageData(imageData, { look: stableLook, seed: 3, designWidth: 1000 });
  const stableSecond = await renderLookImageData(imageData, { look: stableLook, seed: 4, designWidth: 1000 });
  assert.deepEqual(stableSecond.data, stableFirst.data);
  const firstFrameSeed = hashLookSeed(3, 1, look.id);
  assert.equal(firstFrameSeed, hashLookSeed(3, 1, look.id));
  assert.notEqual(firstFrameSeed, hashLookSeed(3, 2, look.id));
  assert.notEqual(firstFrameSeed, hashLookSeed(4, 1, look.id));
});

function makeImageData(width, height, pixelAt) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const [red, green, blue] = pixelAt(x, y);
      data.set([red, green, blue, 255], offset);
    }
  }
  return { width, height, data };
}

function makePlainLook(params = {}) {
  const base = withoutEffects(looks.find(({ id }) => id === 'clean-mono'));
  return {
    ...base,
    params: {
      ...base.params,
      ...params,
      diffusion: { ...base.params.diffusion, ...params.diffusion },
      grain: { ...base.params.grain, ...params.grain },
      vignette: { ...base.params.vignette, ...params.vignette },
      defects: { ...base.params.defects, ...params.defects },
      sharpen: { ...base.params.sharpen, ...params.sharpen },
    },
  };
}

test('intensity 0 preserves the source and partial intensity blends predictably', async () => {
  const imageData = makeImageData(2, 1, (x) => (x ? [20, 110, 210] : [80, 120, 160]));
  const original = new Uint8ClampedArray(imageData.data);
  const look = makePlainLook();
  const untouched = await renderLookImageData(imageData, { look, intensity: 0 });
  const full = await renderLookImageData(imageData, { look, intensity: 1 });
  const half = await renderLookImageData(imageData, { look, intensity: 0.5 });

  assert.deepEqual(untouched.data, original);
  assert.deepEqual(imageData.data, original);
  for (let offset = 0; offset < half.data.length; offset += 4) {
    for (let channel = 0; channel < 3; channel += 1) {
      assert.equal(half.data[offset + channel], Math.round((original[offset + channel] + full.data[offset + channel]) / 2));
    }
    assert.equal(half.data[offset + 3], original[offset + 3]);
  }
});

test('diffusion softens a high-contrast point while sharpen restores edge contrast', async () => {
  const impulse = makeImageData(9, 9, (x, y) => (x === 4 && y === 4 ? [0, 0, 0] : [180, 180, 180]));
  const plain = makePlainLook();
  const diffuse = makePlainLook({ diffusion: { amount: 1, radius: 0.2, glow: 0 } });
  const plainImpulse = await renderLookImageData(impulse, { look: plain, designWidth: 9 });
  const softImpulse = await renderLookImageData(impulse, { look: diffuse, designWidth: 9 });
  assert.ok(getPixel(softImpulse.data, 4 * 9 + 4)[0] > getPixel(plainImpulse.data, 4 * 9 + 4)[0]);

  const edge = makeImageData(9, 5, (x) => (x < 4 ? [45, 45, 45] : [205, 205, 205]));
  const sharpened = makePlainLook({ sharpen: { amount: 0.8, radius: 0.16 } });
  const plainEdge = await renderLookImageData(edge, { look: plain, designWidth: 9 });
  const sharpEdge = await renderLookImageData(edge, { look: sharpened, designWidth: 9 });
  assert.ok(getPixel(sharpEdge.data, 2 * 9 + 3)[0] < getPixel(plainEdge.data, 2 * 9 + 3)[0]);
  assert.ok(getPixel(sharpEdge.data, 2 * 9 + 4)[0] > getPixel(plainEdge.data, 2 * 9 + 4)[0]);
});

test('vignette and photo-frame edge darken only the expected regions', async () => {
  const imageData = makeImageData(9, 9, () => [160, 160, 160]);
  const plain = makePlainLook();
  const vignette = makePlainLook({ vignette: { amount: 0.85, midpoint: 0.2, feather: 0.3 } });
  const edgeBurn = makePlainLook({ edgeBurn: 0.85, vignette: { amount: 0, midpoint: 0.2, feather: 0.3 } });
  const framed = makePlainLook({ frameEdge: 0.6 });
  const plainPixels = await renderLookImageData(imageData, { look: plain, designWidth: 9 });
  const vignettePixels = await renderLookImageData(imageData, { look: vignette, designWidth: 9 });
  const burnedPixels = await renderLookImageData(imageData, { look: edgeBurn, designWidth: 9 });
  const framedPixels = await renderLookImageData(imageData, { look: framed, designWidth: 9 });

  assert.ok(getPixel(vignettePixels.data, 0)[0] < getPixel(vignettePixels.data, 4 * 9 + 4)[0]);
  assert.ok(getPixel(burnedPixels.data, 0)[0] < getPixel(burnedPixels.data, 4 * 9 + 4)[0]);
  assert.ok(getPixel(framedPixels.data, 0)[0] < getPixel(plainPixels.data, 0)[0]);
  assert.deepEqual(getPixel(framedPixels.data, 4 * 9 + 4), getPixel(plainPixels.data, 4 * 9 + 4));
});

test('grain and defects reroll independently from the stable tonal image', async () => {
  const imageData = makeImageData(80, 64, () => [128, 128, 128]);
  const grainOnly = makePlainLook({ grain: { amount: 0.5, size: 1 }, defects: { dust: 0, hairs: 0, scratches: 0 } });
  const defectsOnly = makePlainLook({ grain: { amount: 0, size: 1 }, defects: { dust: 0.8, hairs: 2, scratches: 1 } });
  for (const look of [grainOnly, defectsOnly]) {
    const first = await renderLookImageData(imageData, { look, seed: 11, designWidth: 1000 });
    const second = await renderLookImageData(imageData, { look, seed: 12, designWidth: 1000 });
    assert.notDeepEqual(second.data, first.data);
  }
});

test('print rotations are stable and stay within their configured ranges', () => {
  const agedLook = looks.find(({ id }) => id === 'aged-strip');
  const firstRotation = getLookPhotoRotation(agedLook);
  assert.equal(getLookPhotoRotation(agedLook), firstRotation);
  assert.ok(Math.abs(firstRotation) <= 0.6);
  assert.equal(getLookPhotoRotation(looks[0]), 0);

  const storyRotation = getStoryRotation('aged-strip', 'aged-paper');
  assert.equal(getStoryRotation('aged-strip', 'aged-paper'), storyRotation);
  assert.ok(storyRotation >= -4 && storyRotation <= 4);
});

test('processing size caps and worker threshold match the renderer policy', () => {
  assert.deepEqual(getLookProcessingSize(6000, 4000, 4096), {
    outputWidth: 6000,
    outputHeight: 4000,
    width: 4096,
    height: 2731,
  });
  assert.deepEqual(getLookProcessingSize(4800, 2000, 2400), {
    outputWidth: 4800,
    outputHeight: 2000,
    width: 2400,
    height: 1000,
  });
  assert.equal(shouldUseLookWorker(1400, 1400), false);
  assert.equal(shouldUseLookWorker(1500, 1500), true);
});

test('single-photo, Polaroid, three-frame, four-frame, mini, and story layouts remain available', () => {
  assert.deepEqual(TEMPLATE_IDS, ['single', 'instant', 'mini', 'strip-3', 'strip-4', 'story']);
  assert.equal(computeLayout('single', { imageWidth: 5000, imageHeight: 3000 }).photos.length, 1);
  assert.equal(computeLayout('polaroid').photos.length, 1);
  assert.equal(computeLayout('mini').photos.length, 1);
  assert.equal(computeLayout('strip', { frameCount: 3 }).photos.length, 3);
  assert.equal(computeLayout('strip-4', { frameCount: 4 }).photos.length, 4);
  assert.equal(computeLayout('story', { printFormat: 'strip' }).printFormat, 'strip');
});

test('render caching distinguishes look inputs but shares identical render keys', () => {
  const options = {
    source: 'blob:photo-1',
    look: looks[0],
    width: 600,
    height: 400,
    crop: { offsetX: 0, offsetY: 0, zoom: 1 },
    seed: 1,
    intensity: 1,
    mirror: false,
    designWidth: 600,
    maxEdge: 2400,
  };
  const key = createRenderKey(
    options.source,
    options.look,
    options.width,
    options.height,
    options.crop,
    options.seed,
    options.intensity,
    options.mirror,
    options.designWidth,
    options.maxEdge,
  );
  assert.equal(key, createRenderKey(...Object.values(options)));
  assert.notEqual(key, createRenderKey(options.source, options.look, 601, 400, options.crop, 1, 1, false, 600, 2400));
  assert.notEqual(key, createRenderKey(options.source, options.look, 600, 400, options.crop, 2, 1, false, 600, 2400));
  assert.notEqual(key, createRenderKey(options.source, options.look, 600, 400, options.crop, 1, 0.5, false, 600, 2400));
  assert.notEqual(key, createRenderKey(options.source, options.look, 600, 400, { ...options.crop, zoom: 1.1 }, 1, 1, false, 600, 2400));
  assert.notEqual(key, createRenderKey(options.source, options.look, 600, 400, options.crop, 1, 1, true, 600, 2400));
  assert.notEqual(key, createRenderKey(options.source, looks[1], 600, 400, options.crop, 1, 1, false, 600, 2400));
  assert.notEqual(key, createRenderKey('blob:photo-2', options.look, 600, 400, options.crop, 1, 1, false, 600, 2400));
});

test('the Canvas2D fallback renders once and reuses the filtered result from cache', async () => {
  const globalNames = ['OffscreenCanvas', 'fetch', 'createImageBitmap'];
  const previousDescriptors = new Map(globalNames.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const source = 'mock://look-render-cache-test';

  class MockOffscreenCanvas {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.pixels = null;
    }

    getContext() {
      return {
        save() {},
        restore() {},
        translate() {},
        scale() {},
        drawImage() {},
        getImageData: () => {
          const data = new Uint8ClampedArray(this.width * this.height * 4);
          for (let pixel = 0; pixel < data.length / 4; pixel += 1) {
            const value = 60 + (pixel % 150);
            data.set([value, value - 8, value - 16, 255], pixel * 4);
          }
          return { width: this.width, height: this.height, data };
        },
        putImageData: (imageData) => { this.pixels = new Uint8ClampedArray(imageData.data); },
      };
    }

    close() {}
  }

  Object.defineProperty(globalThis, 'OffscreenCanvas', { configurable: true, value: MockOffscreenCanvas });
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    value: async () => ({ ok: true, blob: async () => ({}) }),
  });
  Object.defineProperty(globalThis, 'createImageBitmap', {
    configurable: true,
    value: async () => ({ width: 9, height: 9, close() {} }),
  });

  try {
    const options = { source, look: looks[0], width: 9, height: 9, designWidth: 9, seed: 2 };
    const first = await renderPhotoLook(options);
    const second = await renderPhotoLook(options);
    const expectedPixels = new Uint8ClampedArray(first.pixels);
    assert.equal(first, second);
    assert.equal(first.pixels.length, 9 * 9 * 4);
    assert.ok(first.pixels.some((value, index) => index % 4 !== 3 && value !== 0));
    releaseImageSource(source);
    const rerendered = await renderPhotoLook(options);
    assert.deepEqual(rerendered.pixels, expectedPixels);
  } finally {
    releaseImageSource(source);
    for (const [name, descriptor] of previousDescriptors) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});

test('preview/export share the renderer and look cards use one static cover', async () => {
  const source = async (path) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8');
  const [preview, exporter, photoBooth, gallery, thumbnail, compose, css, renderer, renderLook, worker, data, cover, readme] = await Promise.all([
    source('components/StripPreview/StripPreview.jsx'),
    source('lib/booth/export.js'),
    source('components/PhotoBooth/PhotoBooth.jsx'),
    source('components/FilterGallery/FilterGallery.jsx'),
    source('components/FilterGallery/LookThumbnail.jsx'),
    source('lib/booth/compose.js'),
    source('components/StripPreview/StripPreview.module.scss'),
    source('lib/booth/looks/renderCore.js'),
    source('lib/booth/looks/renderLook.js'),
    source('lib/booth/looks/lookWorker.js'),
    source('data/data.js'),
    readFile(new URL('../../public/look-cover.svg', import.meta.url), 'utf8'),
    source('README.md'),
  ]);

  assert.match(preview, /composeKeepsake\(/);
  assert.match(exporter, /composeKeepsake\(/);
  assert.match(compose, /renderPhotoLook\(/);
  assert.match(photoBooth, /onSelect=\{handleSelectLook\}/);
  assert.match(photoBooth, /filter=\{selectedFilter\}/);
  assert.match(photoBooth, /localStorage\.getItem\('blinkbox-last-look'\)/);
  assert.match(photoBooth, /savedLook\.defaultBackdropId/);
  assert.match(photoBooth, /look\.defaultBackdropId/);
  assert.match(photoBooth, /useState\(\(\) => looks\.find\(\(look\) => look\.id === DEFAULT_LOOK_ID\)/);
  assert.match(photoBooth, /onReroll=\{rerollGrainDust\}/);
  assert.match(photoBooth, /setSessionSeed\(\(seed\) => seed \+ 1\)/);
  assert.match(thumbnail, /src="\/look-cover\.svg"/);
  assert.match(thumbnail, /look\.coverLabel/);
  assert.match(thumbnail, /<Image/);
  assert.match(data, /id: 'aged-paper'/);
  assert.match(data, /pattern: 'aged-paper'/);
  assert.match(data, /baseColor: \[246, 243, 234\]/);
  assert.match(data, /inkColor: \[74, 67, 56\]/);
  assert.doesNotMatch(data, /export const filters\s*=/);
  assert.match(readme, /optional two-column by three-row print layout remains a future TODO/i);
  assert.match(cover, /<svg/);
  assert.doesNotMatch(thumbnail, /renderPhotoLook|source/);
  assert.doesNotMatch(renderer, /\b(?:ctx|context)\.filter\s*=/);
  assert.doesNotMatch(css, /\bfilter\s*:\s*(?:grayscale|sepia|contrast|brightness|saturate)\s*\(/i);
  assert.match(gallery, /<LookThumbnail look=\{look\} \/>/);
  assert.match(renderLook, /shouldUseLookWorker\(/);
  assert.match(renderLook, /renderInWorker\(options\)/);
  assert.match(renderLook, /renderPhotoLookInWorker\(options\)/);
  assert.match(worker, /renderPhotoLookInWorker\(options\)/);
  assert.match(renderLook, /renderedPhotos\.has\(key\)/);
  assert.match(gallery, /min="0"/);
  assert.match(gallery, /max="100"/);
  assert.match(gallery, /onClick=\{onReroll\}/);
});

test('the app has no CSS or Canvas filter effects left', async () => {
  const root = new URL('../../', import.meta.url);
  const directories = ['app/', 'components/', 'data/', 'lib/', 'styles/'];
  const source = (await Promise.all(directories.map((directory) => readSourceTree(new URL(directory, root)))))
    .flat()
    .join('\n');

  assert.doesNotMatch(source, /\b(?:ctx|context)\.filter\s*=/);
  assert.doesNotMatch(source, /(?:^|[;{}\s])filter\s*:/m);
  assert.doesNotMatch(source, /gradeOverlay|fxn-r|classic-u|s67-fc100|applyFilmEffects|addVignette/);
});
