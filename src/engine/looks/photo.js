import { renderFilmImageData } from './film.js';
import { renderLookImageData } from './monochrome.js';
import { getLookProcessingSize, MAX_LOOK_PROCESSING_EDGE } from './renderPolicy.js';

const decodedImages = new Map();
const MAX_DECODED_IMAGES = 8;

function makeCanvas(width, height) {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  throw new Error('Canvas rendering is unavailable in this browser.');
}
const get2dContext = (canvas) => {
  try {
    return canvas.getContext('2d', { alpha: false, colorSpace: 'srgb' }) ?? canvas.getContext('2d');
  } catch {
    return canvas.getContext('2d');
  }
};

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
      if (!response.ok) throw new Error('The photo could not be loaded.');
      image = await createImageBitmap(await response.blob(), { imageOrientation: 'from-image' });
    } catch {
      image = undefined;
    }
  }

  if (!image && typeof Image !== 'undefined') {
    image = new Image();
    image.decoding = 'async';
    image.src = source;
    if (typeof image.decode === 'function') await image.decode();
    else
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
      });
  }
  if (!image) throw new Error('This browser could not decode the photo.');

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
  const offsetX = Math.min(1, Math.max(-1, Number(crop.offsetX) || 0));
  const offsetY = Math.min(1, Math.max(-1, Number(crop.offsetY) || 0));
  const x = Math.min(
    sourceWidth - rectWidth / 2,
    Math.max(rectWidth / 2, sourceWidth / 2 - (availableX * offsetX) / 2),
  );
  const y = Math.min(
    sourceHeight - rectHeight / 2,
    Math.max(rectHeight / 2, sourceHeight / 2 - (availableY * offsetY) / 2),
  );
  return { x: x - rectWidth / 2, y: y - rectHeight / 2, width: rectWidth, height: rectHeight };
}

function releaseCanvas(canvas) {
  if (typeof canvas.close === 'function') canvas.close();
  else {
    canvas.width = 1;
    canvas.height = 1;
  }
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
  maxEdge = MAX_LOOK_PROCESSING_EDGE,
}) {
  const {
    outputWidth,
    outputHeight,
    width: processingWidth,
    height: processingHeight,
  } = getLookProcessingSize(width, height, maxEdge);
  const image = sourceBitmap ?? (await decodeImage(source));
  const workingCanvas = makeCanvas(processingWidth, processingHeight);
  const context = get2dContext(workingCanvas);
  if (!context) throw new Error('This browser could not prepare the photo canvas.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  const rect = sourceRect(image, processingWidth, processingHeight, crop);
  context.save();
  if (mirror) {
    context.translate(processingWidth, 0);
    context.scale(-1, 1);
  }
  context.drawImage(
    image,
    rect.x,
    rect.y,
    rect.width,
    rect.height,
    0,
    0,
    processingWidth,
    processingHeight,
  );
  context.restore();

  if (look?.params && intensity > 0) {
    const pixels = context.getImageData(0, 0, processingWidth, processingHeight);
    const renderPixels = look.renderer === 'film' ? renderFilmImageData : renderLookImageData;
    const rendered = await renderPixels(pixels, {
      look,
      intensity,
      seed,
      designWidth: Math.max(1, designWidth),
    });
    pixels.data.set(rendered.data);
    context.putImageData(pixels, 0, 0);
  }

  if (processingWidth === outputWidth && processingHeight === outputHeight) return workingCanvas;
  const outputCanvas = makeCanvas(outputWidth, outputHeight);
  const outputContext = get2dContext(outputCanvas);
  if (!outputContext) {
    releaseCanvas(workingCanvas);
    throw new Error('This browser could not finish resizing the photo.');
  }
  outputContext.imageSmoothingEnabled = true;
  outputContext.imageSmoothingQuality = 'high';
  outputContext.drawImage(workingCanvas, 0, 0, outputWidth, outputHeight);
  releaseCanvas(workingCanvas);
  return outputCanvas;
}
