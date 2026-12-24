import assert from 'node:assert/strict';
import test from 'node:test';
import { createPreviewQueue } from '../src/engine/previewQueue.js';

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

test('edits made during a render are skipped except for the newest', async () => {
  const rendered = [];
  const drawn = [];
  const queue = createPreviewQueue({
    render: async (value) => {
      rendered.push(value);
      await wait(20);
      return value;
    },
    draw: (value) => drawn.push(value),
  });
  for (let value = 1; value <= 10; value += 1) queue.update(value);
  await wait(120);
  assert.deepEqual(drawn, [10]);
  assert.ok(rendered.length <= 2);
});

test('slow renders show a draft first and then the full version', async () => {
  const factors = [];
  const queue = createPreviewQueue({
    render: async (value, { factor }) => {
      factors.push(factor);
      await wait(100);
    },
    draw: () => {},
  });
  queue.update('first');
  await wait(160);
  queue.update('second');
  await wait(560);
  assert.deepEqual(factors, [1, 0.5, 1]);
});

test('an error is reported once and later edits still draw', async () => {
  const errors = [];
  const drawn = [];
  const queue = createPreviewQueue({
    render: async (value) => {
      if (value === 'bad') throw new Error('broken');
      return value;
    },
    draw: (value) => drawn.push(value),
    onError: (error) => errors.push(error.message),
  });
  queue.update('bad');
  await wait(10);
  queue.update('good');
  await wait(10);
  assert.deepEqual(errors, ['broken']);
  assert.deepEqual(drawn, ['good']);
});

test('nothing is drawn after closing', async () => {
  const drawn = [];
  const queue = createPreviewQueue({
    render: async (value) => {
      await wait(10);
      return value;
    },
    draw: (value) => drawn.push(value),
  });
  queue.update('late');
  queue.close();
  await wait(40);
  assert.deepEqual(drawn, []);
});
