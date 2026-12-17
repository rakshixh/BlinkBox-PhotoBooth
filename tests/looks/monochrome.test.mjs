import assert from 'node:assert/strict';
import test from 'node:test';
import { looks } from '../../lib/booth/looks.js';
import { buildLookLut, levelLuminance, renderLookImageData } from '../../lib/booth/looks/monochrome.js';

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

test('the gallery data contains only the four classic photobooth looks', () => {
  assert.deepEqual(looks.map(({ id }) => id), [
    'booth-sepia',
    'aged-strip',
    'smoky-vignette',
    'clean-mono',
  ]);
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

  const stableLook = withoutEffects(look);
  const stableFirst = await renderLookImageData(imageData, { look: stableLook, seed: 3, designWidth: 1000 });
  const stableSecond = await renderLookImageData(imageData, { look: stableLook, seed: 4, designWidth: 1000 });
  assert.deepEqual(stableSecond.data, stableFirst.data);
});
