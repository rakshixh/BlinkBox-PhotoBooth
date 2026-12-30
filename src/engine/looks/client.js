import { releaseImage } from '../canvas.js';
import { developPhoto, releasePhoto } from './photo.js';

/*
 * Develops photos in a background worker so the interface stays smooth. Browsers without worker
 * canvas support use the same code on the main thread.
 */

const MAX_CACHED = 12;
const cache = new Map();
const pending = new Map();
let worker;
let workerFailed = false;
let nextId = 1;

function dropCached(key) {
  const image = cache.get(key);
  cache.delete(key);
  // Anything drawing this image now finishes first.
  setTimeout(() => releaseImage(image), 0);
}

function failWorker() {
  workerFailed = true;
  worker?.terminate();
  worker = undefined;
  pending.forEach(({ reject }) => reject(new Error('The photo worker stopped.')));
  pending.clear();
}

function getWorker() {
  if (workerFailed || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined')
    return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  } catch {
    workerFailed = true;
    return null;
  }
  worker.addEventListener('message', ({ data }) => {
    const request = pending.get(data.id);
    pending.delete(data.id);
    if (!request) data.bitmap?.close();
    else if (data.error) request.reject(new Error(data.error));
    else request.resolve(data.bitmap);
  });
  worker.addEventListener('error', failWorker);
  return worker;
}

/** Starts the worker early so the first photo appears sooner and its file is cached offline. */
export const warmUp = () => void getWorker();

function send({ look, isBackground = false, ...options }) {
  const target = getWorker();
  const id = nextId;
  nextId += 1;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    target.postMessage(
      { id, isBackground, options: { ...options, lookId: look.id } },
      options.bitmap ? [options.bitmap] : [],
    );
  });
}

async function develop(options) {
  if (getWorker()) {
    try {
      return await send(options);
    } catch (error) {
      // A camera frame was handed to the worker, so only stored photos can be retried here.
      if (options.bitmap) throw error;
    }
  }
  return developPhoto(options);
}

/** Develops a stored photo, reusing recent results so caption edits do not repeat the work. */
export async function renderPhoto(options) {
  const { source, look, crop = {}, quality = 'preview' } = options;
  if (quality === 'export') return develop(options);
  const key = [
    source,
    look.id,
    look.params ? options.intensity : '',
    look.params ? options.seed : '',
    options.width,
    options.height,
    crop.offsetX ?? 0,
    crop.offsetY ?? 0,
    crop.zoom ?? 1,
  ].join('|');
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    cache.set(key, cached);
    return cached;
  }
  const image = await develop(options);
  cache.set(key, image);
  if (cache.size > MAX_CACHED) dropCached(cache.keys().next().value);
  return image;
}

export const renderThumbnail = (options) => develop({ ...options, isBackground: true });

/** Develops one camera frame. The bitmap is consumed. */
export const renderCameraFrame = (options) => develop({ ...options, source: null });

export function forgetPhoto(source) {
  releasePhoto(source);
  worker?.postMessage({ release: source });
  for (const key of cache.keys()) if (key.startsWith(`${source}|`)) dropCached(key);
}
