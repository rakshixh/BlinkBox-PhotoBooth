import { getImageSize, releaseDecodedImage, renderPhotoLookInWorker } from './renderCore.js';
import { shouldUseLookWorker } from './renderPolicy.js';

export { getImageSize };

const renderedPhotos = new Map();
const MAX_RENDERED_PHOTOS = 8;
let renderWorker;
let nextWorkerRequestId = 1;
const workerRequests = new Map();

export function releaseImageSource(source) {
  releaseDecodedImage(source);
  for (const [key, canvas] of renderedPhotos) {
    if (key.startsWith(`${source}|`)) {
      renderedPhotos.delete(key);
      disposeRendered(canvas);
    }
  }
}
export function createRenderKey(
  source,
  look,
  width,
  height,
  crop,
  seed,
  intensity,
  mirror,
  designWidth,
  maxEdge,
) {
  return [
    source,
    look?.id ?? 'original',
    width,
    height,
    designWidth,
    maxEdge,
    crop?.offsetX ?? 0,
    crop?.offsetY ?? 0,
    crop?.zoom ?? 1,
    seed,
    intensity,
    mirror ? 'mirror' : 'normal',
  ].join('|');
}

export async function renderPhotoLook(options) {
  const {
    source,
    look,
    width,
    height,
    crop,
    seed = 1,
    intensity = 1,
    mirror = false,
    designWidth = width,
    maxEdge = 4096,
  } = options;
  const safeWidth = Math.max(1, Math.round(width));
  const safeHeight = Math.max(1, Math.round(height));
  const key = createRenderKey(
    source,
    look,
    safeWidth,
    safeHeight,
    crop,
    seed,
    intensity,
    mirror,
    designWidth,
    maxEdge,
  );
  const shouldUseWorker = shouldUseLookWorker(safeWidth, safeHeight);
  if (renderedPhotos.has(key)) {
    const cached = renderedPhotos.get(key);
    renderedPhotos.delete(key);
    renderedPhotos.set(key, cached);
    return cached;
  }
  if (
    shouldUseWorker &&
    typeof window !== 'undefined' &&
    typeof Worker === 'function' &&
    typeof OffscreenCanvas !== 'undefined'
  ) {
    try {
      return cacheRenderedPhoto(key, await renderInWorker(options));
    } catch {
      // Older Safari builds may expose OffscreenCanvas without worker WebGL support.
    }
  }
  return cacheRenderedPhoto(key, await renderPhotoLookInWorker(options));
}

export async function renderLiveLook({
  video,
  look,
  width = 640,
  height = 480,
  intensity = 1,
  mirror = true,
}) {
  if (!video?.videoWidth || !video?.videoHeight || typeof createImageBitmap !== 'function')
    return null;
  let sourceBitmap = await createImageBitmap(video);
  const options = {
    source: 'live-camera',
    sourceBitmap,
    look,
    width,
    height,
    intensity,
    mirror,
    seed: 1,
    designWidth: width,
  };
  if (
    shouldUseLookWorker(width, height) &&
    typeof window !== 'undefined' &&
    typeof Worker === 'function' &&
    typeof OffscreenCanvas !== 'undefined'
  ) {
    try {
      return await renderInWorker(options);
    } catch {
      // A fresh frame is needed if the previous one was transferred to a worker.
      sourceBitmap.close?.();
      sourceBitmap = await createImageBitmap(video);
      options.sourceBitmap = sourceBitmap;
    }
  }
  try {
    const canvas = await renderPhotoLookInWorker(options);
    return await createImageBitmap(canvas);
  } finally {
    sourceBitmap.close?.();
  }
}

function cacheRenderedPhoto(key, canvas) {
  renderedPhotos.set(key, canvas);
  while (renderedPhotos.size > MAX_RENDERED_PHOTOS) {
    const [oldestKey, oldestCanvas] = renderedPhotos.entries().next().value;
    renderedPhotos.delete(oldestKey);
    disposeRendered(oldestCanvas);
  }
  return canvas;
}

function disposeRendered(canvas) {
  if (typeof canvas.close === 'function') canvas.close();
  else if ('width' in canvas && 'height' in canvas) {
    canvas.width = 1;
    canvas.height = 1;
  }
}

function renderInWorker(options) {
  if (!renderWorker) {
    renderWorker = new Worker(new URL('./lookWorker.js', import.meta.url), { type: 'module' });
    renderWorker.addEventListener('message', ({ data }) => {
      const request = workerRequests.get(data.id);
      if (!request) {
        data.bitmap?.close?.();
        return;
      }
      workerRequests.delete(data.id);
      if (data.error) request.reject(new Error(data.error));
      else request.resolve(data.bitmap);
    });
    renderWorker.addEventListener('error', (event) => {
      renderWorker?.terminate();
      renderWorker = undefined;
      workerRequests.forEach(({ reject }) =>
        reject(event.error ?? new Error('Film renderer worker failed')),
      );
      workerRequests.clear();
    });
  }
  const id = nextWorkerRequestId++;
  return new Promise((resolve, reject) => {
    workerRequests.set(id, { resolve, reject });
    try {
      const transfer = options.sourceBitmap ? [options.sourceBitmap] : [];
      renderWorker.postMessage({ id, options }, transfer);
    } catch (error) {
      workerRequests.delete(id);
      reject(error);
    }
  });
}
