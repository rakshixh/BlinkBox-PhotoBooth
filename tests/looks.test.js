import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_LOOK_ID, lookGroups, looks } from '../src/engine/looks/catalog.js';
import { renderFilmImageData } from '../src/engine/looks/film.js';
import { renderMonochromeImageData } from '../src/engine/looks/monochrome.js';

const SIZE = 48;
const developed = looks.filter((look) => look.params);

function makePixels(paint) {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y += 1)
    for (let x = 0; x < SIZE; x += 1) data.set([...paint(x, y), 255], (y * SIZE + x) * 4);
  return { data, width: SIZE, height: SIZE };
}
const gradient = () => makePixels((x, y) => [x * 5, y * 5, 255 - x * 5]);
const develop = (look, pixels, options = {}) =>
  (look.renderer === 'film' ? renderFilmImageData : renderMonochromeImageData)(pixels, {
    look,
    intensity: 1,
    seed: 7,
    designWidth: SIZE,
    ...options,
  });

function brightness({ data }) {
  let total = 0;
  for (let index = 0; index < data.length; index += 4)
    total += data[index] + data[index + 1] + data[index + 2];
  return total / (data.length / 4) / 3;
}

test('every look has a unique id and appears once in the picker', () => {
  const ids = looks.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(lookGroups.flatMap((group) => group.ids).sort(), [...ids].sort());
  assert.ok(ids.includes(DEFAULT_LOOK_ID));
});

for (const look of developed) {
  test(`${look.name} is repeatable, opaque, and keeps light and dark apart`, async () => {
    const first = await develop(look, gradient());
    const second = await develop(look, gradient());
    assert.deepEqual(first.data, second.data);
    for (let index = 3; index < first.data.length; index += 4) assert.equal(first.data[index], 255);

    const black = brightness(
      await develop(
        look,
        makePixels(() => [0, 0, 0]),
      ),
    );
    const white = brightness(
      await develop(
        look,
        makePixels(() => [255, 255, 255]),
      ),
    );
    assert.ok(white - black > 90, `white ${white} is too close to black ${black}`);
  });
}

test('new grain changes the result', async () => {
  const look = looks.find(({ id }) => id === 'silver-booth');
  const first = await develop(look, gradient(), { seed: 1 });
  const second = await develop(look, gradient(), { seed: 2 });
  assert.notDeepEqual(first.data, second.data);
});

const skinTones = [
  [246, 215, 196],
  [226, 184, 154],
  [198, 146, 110],
  [160, 106, 74],
  [112, 70, 48],
];
const glowLooks = lookGroups.find(({ name }) => name === 'Colour glow').ids;

for (const id of glowLooks) {
  test(`${id} keeps skin warm, from light to deep`, async () => {
    const look = looks.find((item) => item.id === id);
    for (const tone of skinTones) {
      const { data } = await develop(
        look,
        makePixels(() => tone),
      );
      const [red, green, blue] = [0, 1, 2].map((channel) => {
        let total = 0;
        for (let index = channel; index < data.length; index += 4) total += data[index];
        return total / (SIZE * SIZE);
      });
      assert.ok(red > blue && red > green, `${tone} became ${[red, green, blue]}`);
      // Blue well above green would read as purple skin.
      assert.ok(blue - green < red * 0.12, `${tone} turned purple: ${[red, green, blue]}`);
    }
  });
}
