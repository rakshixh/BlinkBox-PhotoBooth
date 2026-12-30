import { drawBackdrop } from './backdrops.js';
import { get2dContext, makeCanvas, releaseImage } from './canvas.js';
import { computeLayout } from './layout.js';
import { drawFooter, drawStoryMark } from './lettering.js';
import { renderPhoto } from './looks/client.js';
import { getLookPhotoRotation, getStoryRotation } from './random.js';

const FRAME_SEED_STEP = 7919;

export class StaleRenderError extends Error {}

/**
 * Draws a finished print. The preview and the JPEG both come from here.
 *
 * `scale` converts design units to pixels, `quality` is 'preview' or 'export', and `isStale`
 * lets the caller drop a render as soon as a newer edit arrives.
 */
export async function composePrint(print) {
  if (print.template === 'story') return composeStory(print);

  const { template, photos, look, background, scale = 1, seed = 1, isStale } = print;
  const layout = getPrintLayout(print);
  const canvas = makeCanvas(
    Math.max(1, Math.round(layout.width * scale)),
    Math.max(1, Math.round(layout.height * scale)),
  );
  const context = get2dContext(canvas);
  const isBare = template === 'single';
  if (isBare) {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
  } else drawBackdrop(context, layout, background, scale);

  context.save();
  tiltPhotos(context, layout, getLookPhotoRotation(look), scale);
  for (let index = 0; index < layout.photos.length; index += 1) {
    const rect = layout.photos[index];
    const x = Math.round(rect.x * scale);
    const y = Math.round(rect.y * scale);
    const width = Math.max(1, Math.round(rect.width * scale));
    const height = Math.max(1, Math.round(rect.height * scale));
    const photo = photos[index];
    if (!photo) {
      drawEmptyFrame(context, x, y, width, height);
      continue;
    }
    const rendered = await renderPhoto({
      source: photo.url,
      crop: isBare ? undefined : photo.crop,
      look,
      intensity: print.intensity,
      width,
      height,
      seed: seed + index * FRAME_SEED_STEP,
      designWidth: rect.width,
      quality: print.quality,
    });
    if (isStale?.()) throw new StaleRenderError();
    context.drawImage(rendered, x, y, width, height);
    // Previews are kept for the next edit. Full-size photos are used once.
    if (print.quality === 'export') releaseImage(rendered);
  }
  context.restore();

  if (!isBare) await drawFooter(context, layout, { ...print, scale });
  return canvas;
}

/** The layout for a print, given its template, photos, and date setting. */
export function getPrintLayout({ template, photos, storyPrint, dateText }) {
  return computeLayout(template, {
    imageWidth: photos[0]?.width ?? 4,
    imageHeight: photos[0]?.height ?? 5,
    includeDate: Boolean(dateText),
    storyPrint,
  });
}

async function composeStory(print) {
  const { scale = 1, background, look } = print;
  const layout = getPrintLayout(print);
  const { printRect } = layout;
  const inner = { ...print, template: print.storyPrint };
  const card = await composePrint({
    ...inner,
    scale: (printRect.width / getPrintLayout(inner).width) * scale,
  });
  const canvas = makeCanvas(Math.round(layout.width * scale), Math.round(layout.height * scale));
  const context = get2dContext(canvas);
  drawBackdrop(context, layout, background, scale);
  const width = printRect.width * scale;
  const height = printRect.height * scale;
  context.save();
  context.translate(printRect.x * scale + width / 2, printRect.y * scale + height / 2);
  context.rotate((getStoryRotation(look.id, background.id) * Math.PI) / 180);
  context.shadowColor = 'rgba(28, 16, 38, 0.3)';
  context.shadowBlur = 30 * scale;
  context.shadowOffsetY = 18 * scale;
  context.drawImage(card, -width / 2, -height / 2, width, height);
  context.restore();
  releaseImage(card);
  if (print.showMark) drawStoryMark(context, layout, scale, background);
  return canvas;
}

function tiltPhotos(context, layout, degrees, scale) {
  if (!degrees || layout.photos.length < 2) return;
  const first = layout.photos[0];
  const last = layout.photos.at(-1);
  const x = (first.x + first.width / 2) * scale;
  const y = ((first.y + last.y + last.height) / 2) * scale;
  context.translate(x, y);
  context.rotate((degrees * Math.PI) / 180);
  context.translate(-x, -y);
}

function drawEmptyFrame(context, x, y, width, height) {
  const size = Math.min(width, height);
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  context.fillStyle = '#f6e6f0';
  context.fillRect(x, y, width, height);
  context.strokeStyle = '#1c1026';
  context.lineWidth = size * 0.022;
  context.lineCap = 'round';
  context.beginPath();
  context.arc(centerX, centerY, size * 0.15, 0, Math.PI * 2);
  context.fillStyle = '#ffd92e';
  context.fill();
  context.stroke();
  context.beginPath();
  context.moveTo(centerX - size * 0.06, centerY);
  context.lineTo(centerX + size * 0.06, centerY);
  context.moveTo(centerX, centerY - size * 0.06);
  context.lineTo(centerX, centerY + size * 0.06);
  context.stroke();
}
