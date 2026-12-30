import assert from 'node:assert/strict';
import test from 'node:test';
import { backgrounds } from '../src/config/backgrounds.js';
import { backdropPatterns, drawBackdrop } from '../src/engine/backdrops.js';

/** Records every filled rectangle in design units. */
function recordRects(background, scale) {
  const rects = [];
  const gradient = { addColorStop: () => {} };
  const context = new Proxy(
    {
      fillRect: (...rect) => rects.push(rect.map((value) => value / scale)),
      createLinearGradient: () => gradient,
      createRadialGradient: () => gradient,
    },
    { get: (target, key) => target[key] ?? (() => {}), set: () => true },
  );
  drawBackdrop(context, { width: 1200, height: 3600 }, background, scale);
  return rects;
}

for (const background of backgrounds) {
  test(`${background.name} is complete and looks the same at preview size`, () => {
    assert.ok(backdropPatterns.includes(background.pattern));
    for (const key of ['baseColor', 'inkColor', 'accentColor'])
      assert.ok(background[key].length >= 3 && background[key].every(Number.isFinite), key);
    const preview = recordRects(background, 0.2);
    const full = recordRects(background, 1);
    // Aged paper keeps a thin worn edge even on tiny previews, so only its shape count is compared.
    assert.equal(preview.length, full.length);
    if (background.pattern === 'aged-paper') return;
    const previewValues = preview.flat();
    full.flat().forEach((value, index) => {
      assert.ok(Math.abs(value - previewValues[index]) < 0.01);
    });
  });
}
