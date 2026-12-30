import { get2dContext, makeCanvas, releaseImage } from '../canvas.js';
import { renderFilmImageData } from './film.js';
import { renderMonochromeImageData } from './monochrome.js';

const PREVIEW_EDGE = 1600;
const EXPORT_EDGE = 4096;
const MAX_PREVIEWS = 6;
const previews = new Map();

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
  releaseImage(image);
  return canvas;
}

/** The small copy used by previews and thumbnails. */
function loadPreview(source) {
  const known = previews.get(source);
  const image = known ?? loadAtEdge(source, PREVIEW_EDGE);
  previews.delete(source);
  previews.set(source, image);
  if (!known) image.catch(() => previews.delete(source));
  if (previews.size > MAX_PREVIEWS) releasePhoto(previews.keys().next().value);
  return image;
}

export function releasePhoto(source) {
  const preview = previews.get(source);
  previews.delete(source);
  preview?.then(releaseImage, () => {});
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
  const isExport = quality === 'export';
  const image =
    bitmap ?? (await (isExport ? loadAtEdge(source, EXPORT_EDGE) : loadPreview(source)));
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
  // Full-size photos are large, so they are dropped before the look is developed.
  if (isExport) releaseImage(image);
  if (look?.params && intensity > 0) {
    const pixels = context.getImageData(0, 0, width, height);
    const render = look.renderer === 'film' ? renderFilmImageData : renderMonochromeImageData;
    const developed = await render(pixels, { look, intensity, seed, designWidth });
    pixels.data.set(developed.data);
    context.putImageData(pixels, 0, 0);
  }
  return canvas;
}
