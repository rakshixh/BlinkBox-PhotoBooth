import { get2dContext, makeCanvas } from '../canvas.js';
import { renderFilmImageData } from './film.js';
import { renderLookImageData } from './monochrome.js';

const PREVIEW_EDGE = 1600;
const EXPORT_EDGE = 4096;
const MAX_PREVIEWS = 6;
const previews = new Map();
let lastExport = null;

async function decode(source) {
  const blob = await (await fetch(source)).blob();
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch (error) {
    if (typeof Image === 'undefined') throw error;
    const image = new Image();
    image.src = source;
    await image.decode();
    return image;
  }
}

/** Decodes a photo and shrinks it, so a 48-megapixel original is never kept in memory. */
async function loadAtEdge(source, edge) {
  const image = await decode(source);
  const sourceWidth = image.naturalWidth || image.width;
  const sourceHeight = image.naturalHeight || image.height;
  const scale = Math.min(1, edge / Math.max(sourceWidth, sourceHeight));
  if (scale === 1) return image;
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = makeCanvas(width, height);
  get2dContext(canvas).drawImage(image, 0, 0, width, height);
  image.close?.();
  return canvas;
}

function loadPhoto(source, quality) {
  if (quality === 'export') {
    if (lastExport?.source !== source) {
      releaseExport();
      lastExport = { source, image: loadAtEdge(source, EXPORT_EDGE) };
    }
    return lastExport.image;
  }
  const known = previews.get(source);
  const image = known ?? loadAtEdge(source, PREVIEW_EDGE);
  previews.delete(source);
  previews.set(source, image);
  if (!known) image.catch(() => previews.delete(source));
  if (previews.size > MAX_PREVIEWS) releasePhoto(previews.keys().next().value);
  return image;
}

const close = (image) => image.then((bitmap) => bitmap.close?.()).catch(() => {});

function releaseExport() {
  if (lastExport) close(lastExport.image);
  lastExport = null;
}

export function releasePhoto(source) {
  const preview = previews.get(source);
  previews.delete(source);
  if (preview) close(preview);
  if (lastExport?.source === source) releaseExport();
}

/** The part of the photo that fills a frame after zooming and repositioning. */
export function getCropRect(sourceWidth, sourceHeight, width, height, crop = {}) {
  const zoom = Math.max(1, crop.zoom ?? 1);
  const cover = Math.min(sourceWidth / width, sourceHeight / height) / zoom;
  const cropWidth = width * cover;
  const cropHeight = height * cover;
  const place = (free, offset = 0) => (free / 2) * (1 - Math.min(1, Math.max(-1, offset)));
  return {
    x: place(sourceWidth - cropWidth, crop.offsetX),
    y: place(sourceHeight - cropHeight, crop.offsetY),
    width: cropWidth,
    height: cropHeight,
  };
}

/** Crops a photo, develops its look, and returns a canvas of the requested size. */
export async function developPhoto({
  source,
  bitmap,
  look,
  width,
  height,
  crop,
  seed = 1,
  intensity = 1,
  mirror = false,
  designWidth = width,
  quality = 'preview',
}) {
  const image = bitmap ?? (await loadPhoto(source, quality));
  const canvas = makeCanvas(width, height);
  const context = get2dContext(canvas);
  const rect = getCropRect(
    image.naturalWidth || image.width,
    image.naturalHeight || image.height,
    width,
    height,
    crop,
  );
  if (mirror) {
    context.translate(width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(image, rect.x, rect.y, rect.width, rect.height, 0, 0, width, height);
  if (look?.params && intensity > 0) {
    const pixels = context.getImageData(0, 0, width, height);
    const render = look.renderer === 'film' ? renderFilmImageData : renderLookImageData;
    const developed = await render(pixels, { look, intensity, seed, designWidth });
    pixels.data.set(developed.data);
    context.putImageData(pixels, 0, 0);
  }
  return canvas;
}
