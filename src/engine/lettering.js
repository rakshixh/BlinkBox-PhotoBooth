import { toRgba } from './color.js';

function fitCaption(context, text, font, baseSize, minSize, maxWidth) {
  let size = baseSize;
  context.font = font(size);
  while (size > minSize && context.measureText(text).width > maxWidth) {
    size = Math.max(minSize, size - 1);
    context.font = font(size);
  }
  if (context.measureText(text).width <= maxWidth) return { text, size };

  const glyphs = Array.from(text);
  while (glyphs.length > 1 && context.measureText(`${glyphs.join('')}…`).width > maxWidth)
    glyphs.pop();
  return { text: `${glyphs.join('')}…`, size };
}

function drawCenteredText(context, text, box, font, color, size, scale) {
  if (!text || !box) return;
  context.font = font(size);
  const metrics = context.measureText(text);
  const ascent = metrics.actualBoundingBoxAscent || size * 0.72;
  const descent = metrics.actualBoundingBoxDescent || size * 0.22;
  const baseline = (box.y + box.height / 2) * scale + (ascent - descent) / 2;
  context.fillStyle = color;
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.fillText(text, (box.x + box.width / 2) * scale, baseline);
}

export async function drawFooter(
  context,
  layout,
  { caption, dateText, captionStyle, background, scale, showMark },
) {
  const color = toRgba(background.inkColor);
  const fontStack = captionStyle?.fontFamily ?? 'Georgia, serif';
  const fontStyle = captionStyle?.fontStyle ?? 'italic';
  const weight = captionStyle?.weight ?? 500;
  const baseSize =
    layout.width *
    (layout.id.startsWith('strip') ? 0.042 : layout.id === 'mini' ? 0.046 : 0.055) *
    scale;
  const baseFont = (size) => `${fontStyle} ${weight} ${size}px ${fontStack}`;
  try {
    await globalThis.document?.fonts?.load(`${fontStyle} ${weight} ${baseSize}px ${fontStack}`);
  } catch {
    // The canvas keeps the CSS fallback if a local font cannot load.
  }
  context.fillStyle = color;

  if (dateText && layout.dateBox) {
    const dateSize = baseSize * 0.65;
    const captionBoxWidth = layout.captionBox.width * scale;
    const captionFit = fitCaption(
      context,
      caption.trim(),
      baseFont,
      baseSize,
      baseSize * 0.7,
      captionBoxWidth,
    );
    drawCenteredText(
      context,
      captionFit.text,
      layout.captionBox,
      baseFont,
      color,
      captionFit.size,
      scale,
    );
    drawCenteredText(context, dateText, layout.dateBox, baseFont, color, dateSize, scale);
  } else {
    const boxWidth = (layout.captionBox?.width ?? layout.footer.width) * scale;
    const fit = fitCaption(context, caption.trim(), baseFont, baseSize, baseSize * 0.7, boxWidth);
    drawCenteredText(context, fit.text, layout.captionBox, baseFont, color, fit.size, scale);
  }

  if (showMark) {
    context.save();
    context.globalAlpha = 0.3;
    context.fillStyle = color;
    context.font = `${14 * scale}px Arial, sans-serif`;
    context.textAlign = 'right';
    context.textBaseline = 'bottom';
    context.fillText(
      'BlinkBox',
      layout.width * scale - 64 * scale,
      layout.height * scale - 24 * scale,
    );
    context.restore();
  }
}

export function drawStoryMark(context, layout, scale, background) {
  context.save();
  context.globalAlpha = 0.3;
  context.fillStyle = toRgba(background.inkColor);
  context.textAlign = 'center';
  context.font = `${14 * scale}px Arial, sans-serif`;
  context.fillText('BlinkBox', (layout.width * scale) / 2, (layout.height - 38) * scale);
  context.restore();
}
