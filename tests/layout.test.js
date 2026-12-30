import assert from 'node:assert/strict';
import test from 'node:test';
import { getPhotoCount, prints, storyPrints } from '../src/config/prints.js';
import { getPrintLayout } from '../src/engine/compose.js';
import { getCropRect } from '../src/engine/looks/photo.js';

const isInside = (inner, outer) =>
  inner.x >= 0 &&
  inner.y >= 0 &&
  inner.x + inner.width <= outer.width &&
  inner.y + inner.height <= outer.height;

for (const { id, template, photoCount } of prints.filter((print) => print.id !== 'story')) {
  test(`${id} has a frame for each photo and keeps everything on the paper`, () => {
    for (const dateText of ['', 'DEC 24, 2026']) {
      const layout = getPrintLayout({ template, photos: [], dateText });
      assert.equal(layout.photos.length, photoCount);
      layout.photos.forEach((photo) => assert.ok(isInside(photo, layout)));
      if (layout.captionBox) {
        assert.ok(isInside(layout.captionBox, layout));
        // The caption block sits in the middle of the paper below the last photo.
        const lastPhoto = layout.photos.at(-1);
        const lastLine = layout.dateBox ?? layout.captionBox;
        const above = layout.captionBox.y - (lastPhoto.y + lastPhoto.height);
        const below = layout.height - (lastLine.y + lastLine.height);
        assert.ok(Math.abs(above - below) <= 2, `${above} above, ${below} below`);
      }
      assert.equal(Boolean(layout.dateBox), Boolean(dateText) && template !== 'single');
      layout.photos.slice(1).forEach((photo, index) => {
        const previous = layout.photos[index];
        assert.ok(photo.y >= previous.y + previous.height);
      });
    }
  });
}

test('story cards hold the chosen print', () => {
  for (const { id, photoCount } of storyPrints) {
    const layout = getPrintLayout({ template: 'story', storyPrint: id, photos: [] });
    assert.ok(isInside(layout.printRect, layout));
    assert.equal(getPhotoCount('story', id), photoCount);
  }
});

test('crops fill the frame and never leave the photo', () => {
  for (const [width, height] of [
    [4000, 3000],
    [900, 2400],
    [500, 500],
  ])
    for (const crop of [
      {},
      { zoom: 4, offsetX: 1, offsetY: -1 },
      { zoom: 0.2, offsetX: 9, offsetY: -9 },
    ]) {
      const rect = getCropRect(width, height, 300, 200, crop);
      assert.ok(Math.abs(rect.width / rect.height - 1.5) < 1e-9);
      assert.ok(rect.x >= -1e-9 && rect.x + rect.width <= width + 1e-6);
      assert.ok(rect.y >= -1e-9 && rect.y + rect.height <= height + 1e-6);
    }
});
