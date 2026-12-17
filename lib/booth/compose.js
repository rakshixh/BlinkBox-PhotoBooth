import { boothCopy } from '@/data/data';
import { computeLayout } from '@/lib/booth/layout';
import { getImageSize, renderPhotoLook } from '@/lib/booth/looks/renderLook';
import { getLookPhotoRotation, getStoryRotation, mulberry32 } from '@/lib/booth/looks/monochrome';
import { formatPhotoDate } from '@/lib/formatPhotoDate';

const rgba = ([red = 0, green = 0, blue = 0, alpha = 1]) =>
  `rgba(${red}, ${green}, ${blue}, ${alpha})`;
const makeCanvas = (width, height) => {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  throw new Error('Canvas rendering is unavailable in this browser.');
};
const get2dContext = (canvas) => {
  try {
    return canvas.getContext('2d', { alpha: false, colorSpace: 'srgb' }) ?? canvas.getContext('2d');
  } catch {
    return canvas.getContext('2d');
  }
};

export function drawBackdropSample(canvas, backdrop, seed = null) {
  const context = get2dContext(canvas);
  drawBackdrop(
    context,
    { width: canvas.width, height: canvas.height },
    backdrop,
    1,
    seed ?? backdropSeed(backdrop),
  );
}

function seededRandom(seed) {
  return mulberry32(seed);
}

function stableSeed(value) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1)
    hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  return hash >>> 0;
}

function backdropSeed(backdrop) {
  return stableSeed(backdrop?.id ?? 'classic-paper');
}

export async function composeKeepsake({
  templateId = 'strip',
  images = [],
  look,
  backdrop,
  caption = '',
  includeDate = false,
  captionStyle,
  date = null,
  scale = 1,
  crops = {},
  seed = 1,
  intensity = 1,
  mirror = false,
  printFormat = 'polaroid',
  showMark = true,
  dateStampOverrides = {},
}) {
  if (templateId === 'story') {
    return composeStory({
      images,
      look,
      backdrop,
      caption,
      includeDate,
      captionStyle,
      date,
      scale,
      crops,
      seed,
      intensity,
      mirror,
      printFormat,
      showMark,
      dateStampOverrides,
    });
  }

  const sourceSize = images[0] ? await getImageSize(images[0]) : { width: 4, height: 3 };
  const layoutId = templateId === 'photo' ? 'single' : templateId;
  const layout = computeLayout(layoutId, {
    imageWidth: sourceSize.width,
    imageHeight: sourceSize.height,
    frameCount: templateId === 'strip-4' ? 4 : images.length === 4 ? 4 : 3,
    includeDate,
  });
  const width = Math.max(1, Math.round(layout.width * scale));
  const height = Math.max(1, Math.round(layout.height * scale));
  const canvas = makeCanvas(width, height);
  const context = get2dContext(canvas);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';

  if (layoutId === 'single') {
    if (images[0]) {
      const photo = await renderPhotoLook({
        source: images[0],
        look,
        width,
        height,
        crop: crops[0],
        seed,
        intensity,
        mirror,
        designWidth: layout.width,
        maxEdge: 4096,
      });
      context.drawImage(photo, 0, 0);
      const dateStampOn = dateStampOverrides[0] ?? Boolean(look?.dateStamp?.enabledByDefault);
      if (dateStampOn) drawDateStamp(context, layout.photos[0], scale, look?.dateStamp);
    }
    return canvas;
  }

  drawBackdrop(context, layout, backdrop, scale, backdropSeed(backdrop));
  const photoRotation = getLookPhotoRotation(look);
  if (photoRotation !== 0 && layout.photos.length > 1) {
    const first = layout.photos[0];
    const last = layout.photos.at(-1);
    const centerX = (first.x + first.width / 2) * scale;
    const centerY = ((first.y + last.y + last.height) / 2) * scale;
    context.save();
    context.translate(centerX, centerY);
    context.rotate((photoRotation * Math.PI) / 180);
    context.translate(-centerX, -centerY);
  }
  for (let index = 0; index < layout.photos.length; index += 1) {
    const rect = layout.photos[index];
    const x = Math.round(rect.x * scale);
    const y = Math.round(rect.y * scale);
    const photoWidth = Math.round(rect.width * scale);
    const photoHeight = Math.round(rect.height * scale);
    if (images[index]) {
      const photo = await renderPhotoLook({
        source: images[index],
        look,
        width: photoWidth,
        height: photoHeight,
        crop: crops[index],
        seed: seed + index * 7919,
        intensity,
        mirror,
        designWidth: rect.width,
        maxEdge: 2400,
      });
      context.drawImage(photo, x, y, photoWidth, photoHeight);
      const dateStampOn = dateStampOverrides[index] ?? Boolean(look?.dateStamp?.enabledByDefault);
      if (dateStampOn) drawDateStamp(context, rect, scale, look?.dateStamp);
    } else {
      drawPlaceholder(context, x, y, photoWidth, photoHeight, index + 1, scale);
    }
    drawFrameBadge(context, rect, index + 1, scale);
  }
  if (photoRotation !== 0 && layout.photos.length > 1) context.restore();

  await drawFooter(context, layout, {
    caption,
    includeDate,
    captionStyle,
    date,
    backdrop,
    scale,
    showMark,
  });
  return canvas;
}

async function composeStory(options) {
  const storyLayout = computeLayout('story', { printFormat: options.printFormat });
  const printCanvas = await composeKeepsake({
    ...options,
    templateId: options.printFormat,
    scale: 1,
  });
  const canvas = makeCanvas(
    Math.round(storyLayout.width * options.scale),
    Math.round(storyLayout.height * options.scale),
  );
  const context = get2dContext(canvas);
  const scale = options.scale;
  drawBackdrop(context, storyLayout, options.backdrop, scale, backdropSeed(options.backdrop));
  const rect = storyLayout.printRect;
  const printWidth = rect.width * scale;
  const printHeight = rect.height * scale;
  const centerX = rect.x * scale + printWidth / 2;
  const centerY = rect.y * scale + printHeight / 2;
  const angle = (getStoryRotation(options.look?.id, options.backdrop?.id) * Math.PI) / 180;
  context.save();
  context.translate(centerX, centerY);
  context.rotate(angle);
  context.shadowColor = 'rgba(38, 36, 31, 0.28)';
  context.shadowBlur = 30 * scale;
  context.shadowOffsetY = 18 * scale;
  context.drawImage(printCanvas, -printWidth / 2, -printHeight / 2, printWidth, printHeight);
  context.restore();
  if (options.showMark) drawStoryMark(context, storyLayout, scale, options.backdrop);
  return canvas;
}

function drawBackdrop(context, layout, backdrop, scale, seed) {
  const background = backdrop ?? {
    pattern: 'solid',
    baseColor: [255, 253, 248],
    inkColor: [80, 74, 64],
    accentColor: [0, 0, 0, 0],
  };
  const width = layout.width * scale;
  const height = layout.height * scale;
  context.fillStyle = rgba(background.baseColor);
  context.fillRect(0, 0, width, height);
  const accent = rgba(background.accentColor ?? [0, 0, 0, 0]);
  const spacing = 28 * (width / 1000);

  if (background.pattern === 'dots') {
    context.fillStyle = accent;
    for (let y = spacing / 2; y < height; y += spacing) {
      for (let x = spacing / 2; x < width; x += spacing) {
        context.beginPath();
        context.arc(x, y, Math.max(1.5, (2.2 * width) / 1000), 0, Math.PI * 2);
        context.fill();
      }
    }
  } else if (background.pattern === 'stars') {
    context.strokeStyle = accent;
    context.lineWidth = Math.max(1, (1.8 * width) / 1000);
    const step = (36 * width) / 1000;
    for (let y = step / 2; y < height; y += step) {
      for (let x = step / 2; x < width; x += step) {
        for (let ray = 0; ray < 3; ray += 1) {
          const angle = (ray * Math.PI) / 3;
          const dx = Math.cos(angle) * step * 0.28;
          const dy = Math.sin(angle) * step * 0.28;
          context.beginPath();
          context.moveTo(x - dx, y - dy);
          context.lineTo(x + dx, y + dy);
          context.stroke();
        }
      }
    }
  } else if (background.pattern === 'velvet' || background.pattern === 'curtain') {
    const step = ((background.pattern === 'velvet' ? 135 : 105) * width) / 1000;
    for (let x = 0; x < width; x += step) {
      const fold = context.createLinearGradient(x, 0, x + step, 0);
      fold.addColorStop(0, 'rgba(0,0,0,0)');
      fold.addColorStop(0.35, accent);
      fold.addColorStop(0.56, 'rgba(255,255,255,0.06)');
      fold.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = fold;
      context.fillRect(x, 0, step, height);
    }
  } else if (background.pattern === 'paper-fiber') {
    const random = seededRandom(seed + 333);
    context.lineWidth = Math.max(0.5, width / 1800);
    for (let line = 0; line < 850; line += 1) {
      const x = random() * width;
      const y = random() * height;
      context.strokeStyle = line % 2 ? accent : 'rgba(255,255,255,0.18)';
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x + ((random() - 0.5) * 30 * width) / 1000, y + (random() * 5 * width) / 1000);
      context.stroke();
    }
  } else if (background.pattern === 'aged-paper') {
    drawAgedPaper(context, width, height, seed);
  } else if (background.pattern === 'gloss') {
    const shine = context.createLinearGradient(0, 0, width, height);
    shine.addColorStop(0, 'rgba(255,255,255,0)');
    shine.addColorStop(0.38, accent);
    shine.addColorStop(0.52, 'rgba(255,255,255,0.03)');
    shine.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = shine;
    context.fillRect(0, 0, width, height);
  } else if (background.pattern === 'gingham' || background.pattern === 'checkerboard') {
    const step = ((background.pattern === 'gingham' ? 84 : 74) * width) / 1000;
    context.fillStyle = accent;
    for (let y = 0, row = 0; y < height; y += step, row += 1) {
      for (let x = 0, column = 0; x < width; x += step, column += 1) {
        if (
          background.pattern === 'checkerboard' ? (row + column) % 2 === 0 : row % 2 === column % 2
        ) {
          context.fillRect(x, y, step, step);
        }
      }
    }
  } else if (background.pattern === 'negative-edge') {
    drawNegativeEdge(context, width, height, scale, accent, rgba(background.inkColor));
  } else if (background.pattern === 'holographic') {
    const sheen = context.createLinearGradient(0, height, width, 0);
    sheen.addColorStop(0, 'rgba(120,190,195,0.08)');
    sheen.addColorStop(0.3, accent);
    sheen.addColorStop(0.55, 'rgba(243,196,213,0.18)');
    sheen.addColorStop(0.78, 'rgba(244,225,160,0.16)');
    sheen.addColorStop(1, 'rgba(120,190,195,0.08)');
    context.fillStyle = sheen;
    context.fillRect(0, 0, width, height);
  }
}

function drawAgedPaper(context, width, height, seed) {
  const random = seededRandom(seed);
  const unit = width / 1000;
  const cornerRadius = Math.max(width, height) * 0.2;
  const corners = [
    [0, 0],
    [width, 0],
    [0, height],
    [width, height],
    [width * 0.5, 0],
    [width * 0.5, height],
  ];
  for (const [cornerX, cornerY] of corners) {
    const x = cornerX + (random() - 0.5) * width * 0.08;
    const y = cornerY + (random() - 0.5) * height * 0.08;
    const radius = cornerRadius * (0.65 + random() * 0.65);
    const opacity = 0.1 + random() * 0.08;
    const blotch = context.createRadialGradient(x, y, 0, x, y, radius);
    blotch.addColorStop(0, `rgba(190,160,90,${opacity})`);
    blotch.addColorStop(0.52, `rgba(190,160,90,${opacity * 0.48})`);
    blotch.addColorStop(1, 'rgba(190,160,90,0)');
    context.fillStyle = blotch;
    context.fillRect(0, 0, width, height);
  }

  const edgeSize = Math.max(2, width * 0.018);
  const edges = [
    [context.createLinearGradient(0, 0, edgeSize, 0), 0, 0, edgeSize, height],
    [
      context.createLinearGradient(width, 0, width - edgeSize, 0),
      width - edgeSize,
      0,
      edgeSize,
      height,
    ],
    [context.createLinearGradient(0, 0, 0, edgeSize), 0, 0, width, edgeSize],
    [
      context.createLinearGradient(0, height, 0, height - edgeSize),
      0,
      height - edgeSize,
      width,
      edgeSize,
    ],
  ];
  edges.forEach(([gradient, x, y, edgeWidth, edgeHeight]) => {
    gradient.addColorStop(0, 'rgba(93,72,39,0.15)');
    gradient.addColorStop(1, 'rgba(93,72,39,0)');
    context.fillStyle = gradient;
    context.fillRect(x, y, edgeWidth, edgeHeight);
  });

  context.save();
  const fiberCount = Math.max(90, Math.round((width * height) / 1650));
  for (let index = 0; index < fiberCount; index += 1) {
    const x = random() * width;
    const y = random() * height;
    context.strokeStyle =
      index % 3 === 0 ? 'rgba(255,255,255,0.22)' : `rgba(125,102,63,${0.035 + random() * 0.055})`;
    context.lineWidth = Math.max(0.35, 0.55 * unit);
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + (random() - 0.5) * 10 * unit, y + random() * 2 * unit);
    context.stroke();
  }

  const creaseCount = 1 + Math.floor(random() * 2);
  for (let index = 0; index < creaseCount; index += 1) {
    const horizontal = random() > 0.5;
    const position = random() * (horizontal ? height : width);
    const offset = (random() - 0.5) * 0.012 * (horizontal ? width : height);
    context.lineCap = 'round';
    context.strokeStyle = 'rgba(255,255,255,0.26)';
    context.lineWidth = Math.max(1, 2.4 * unit);
    context.beginPath();
    if (horizontal) {
      context.moveTo(0, position);
      context.lineTo(width, position + offset);
    } else {
      context.moveTo(position, 0);
      context.lineTo(position + offset, height);
    }
    context.stroke();
    context.strokeStyle = 'rgba(112,88,48,0.12)';
    context.lineWidth = Math.max(0.6, unit);
    context.beginPath();
    if (horizontal) {
      context.moveTo(0, position + 2 * unit);
      context.lineTo(width, position + offset + 2 * unit);
    } else {
      context.moveTo(position + 2 * unit, 0);
      context.lineTo(position + offset + 2 * unit, height);
    }
    context.stroke();
  }
  context.restore();
}

function drawNegativeEdge(context, width, height, scale, accent, ink) {
  const edgeWidth = Math.max(24, (46 * width) / 1000);
  context.fillStyle = accent;
  context.fillRect(0, 0, edgeWidth, height);
  context.fillRect(width - edgeWidth, 0, edgeWidth, height);
  const holeSize = Math.max(9, (17 * width) / 1000);
  const gap = Math.max(12, (24 * width) / 1000);
  context.fillStyle = ink;
  for (let y = gap; y < height - gap; y += holeSize + gap) {
    context.fillRect(edgeWidth * 0.28, y, edgeWidth * 0.44, holeSize);
    context.fillRect(width - edgeWidth * 0.72, y, edgeWidth * 0.44, holeSize);
  }
  context.fillStyle = 'rgba(249,220,183,0.82)';
  context.font = `${Math.max(8, 13 * scale)}px monospace`;
  context.textAlign = 'center';
  context.fillText('BLINK 400  ▸  12', width / 2, height - gap * 0.45);
}

function drawPlaceholder(context, x, y, width, height, index, scale) {
  context.save();
  context.beginPath();
  context.rect(x, y, width, height);
  context.clip();
  context.fillStyle = '#e7e0d4';
  context.fillRect(x, y, width, height);
  const step = 24 * scale;
  context.strokeStyle = 'rgba(255,255,255,0.28)';
  context.lineWidth = 5 * scale;
  for (let offset = -height; offset < width; offset += step) {
    context.beginPath();
    context.moveTo(x + offset, y + height);
    context.lineTo(x + offset + height, y);
    context.stroke();
  }
  context.fillStyle = 'rgba(80,74,64,0.34)';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `italic ${Math.max(14, 34 * scale)}px Georgia, serif`;
  context.fillText(String(index).padStart(2, '0'), x + width / 2, y + height / 2 - 16 * scale);
  context.font = `${Math.max(8, 11 * scale)}px monospace`;
  context.fillText(
    boothCopy.emptyCaption.toUpperCase(),
    x + width / 2,
    y + height / 2 + 27 * scale,
  );
  context.restore();
}

function drawFrameBadge(context, rect, index, scale) {
  const size = Math.max(22, 34 * scale);
  const x = (rect.x + rect.width - 48) * scale;
  const y = (rect.y + 24) * scale;
  context.fillStyle = 'rgba(38, 36, 31, 0.42)';
  context.fillRect(x, y, size, size * 0.74);
  context.fillStyle = 'rgba(255, 250, 242, 0.94)';
  context.font = `${Math.max(10, 14 * scale)}px monospace`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(String(index).padStart(2, '0'), x + size / 2, y + size * 0.37);
}

function drawDateStamp(context, rect, scale, style = {}) {
  const now = new Date();
  const stampText = `${String(now.getFullYear()).slice(-2)} ${String(now.getMonth() + 1).padStart(2, '0')} ${String(now.getDate()).padStart(2, '0')}`;
  const digitMap = {
    0: ['top', 'upperRight', 'lowerRight', 'bottom', 'lowerLeft', 'upperLeft'],
    1: ['upperRight', 'lowerRight'],
    2: ['top', 'upperRight', 'middle', 'lowerLeft', 'bottom'],
    3: ['top', 'upperRight', 'middle', 'lowerRight', 'bottom'],
    4: ['upperLeft', 'middle', 'upperRight', 'lowerRight'],
    5: ['top', 'upperLeft', 'middle', 'lowerRight', 'bottom'],
    6: ['top', 'upperLeft', 'middle', 'lowerLeft', 'lowerRight', 'bottom'],
    7: ['top', 'upperRight', 'lowerRight'],
    8: ['top', 'upperRight', 'lowerRight', 'bottom', 'lowerLeft', 'upperLeft', 'middle'],
    9: ['top', 'upperRight', 'lowerRight', 'bottom', 'upperLeft', 'middle'],
  };
  const color = style.style === 'digital-white' ? 'rgba(255,250,238,0.96)' : 'rgba(255,81,38,0.98)';
  const digitWidth = 15 * scale;
  const digitHeight = 25 * scale;
  const thickness = Math.max(1.2, 2.8 * scale);
  const halfHeight = digitHeight / 2;
  const gap = 5 * scale;
  const space = 6 * scale;
  const digits = stampText.replaceAll(' ', '');
  const width = digits.length * (digitWidth + gap) - gap + space * 2;
  let x = (rect.x + rect.width) * scale - 20 * scale - width;
  const y = (rect.y + rect.height) * scale - 22 * scale - digitHeight;
  context.save();
  context.fillStyle = color;
  context.shadowColor =
    style.style === 'digital-white' ? 'rgba(255,255,255,0.72)' : 'rgba(255,54,24,0.85)';
  context.shadowBlur = 5 * scale;
  for (let index = 0; index < stampText.length; index += 1) {
    const character = stampText[index];
    if (character === ' ') {
      x += space;
      continue;
    }
    const segments = digitMap[character] ?? [];
    const horizontal = {
      top: [x + thickness, y, digitWidth - thickness * 2, thickness],
      middle: [
        x + thickness,
        y + halfHeight - thickness / 2,
        digitWidth - thickness * 2,
        thickness,
      ],
      bottom: [x + thickness, y + digitHeight - thickness, digitWidth - thickness * 2, thickness],
    };
    const vertical = {
      upperLeft: [x, y + thickness, thickness, halfHeight - thickness],
      upperRight: [x + digitWidth - thickness, y + thickness, thickness, halfHeight - thickness],
      lowerLeft: [x, y + halfHeight, thickness, halfHeight - thickness],
      lowerRight: [x + digitWidth - thickness, y + halfHeight, thickness, halfHeight - thickness],
    };
    segments.forEach((segment) => context.fillRect(...(horizontal[segment] ?? vertical[segment])));
    x += digitWidth + gap;
  }
  context.restore();
}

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

async function drawFooter(
  context,
  layout,
  { caption, includeDate, captionStyle, date, backdrop, scale, showMark },
) {
  const color = rgba(backdrop?.inkColor ?? [80, 74, 64]);
  const fontStack = captionStyle?.fontFamily ?? 'Georgia, serif';
  const fontStyle = captionStyle?.fontStyle ?? 'italic';
  const weight = captionStyle?.weight ?? 500;
  const baseSize =
    layout.width *
    (layout.id.startsWith('strip') ? 0.042 : layout.id === 'mini' ? 0.046 : 0.055) *
    scale;
  const baseFont = (size) => `${fontStyle} ${weight} ${size}px ${fontStack}`;
  try {
    if (globalThis.document?.fonts?.load)
      await document.fonts.load(`${fontStyle} ${weight} ${baseSize}px ${fontStack}`);
    if (globalThis.document?.fonts?.ready) await document.fonts.ready;
  } catch {
    // The canvas keeps the CSS fallback if a local font cannot load.
  }
  context.fillStyle = color;

  if (includeDate && layout.dateBox) {
    const dateText = date ?? formatPhotoDate();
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
    context.font = `${Math.max(10, 14 * scale)}px Arial, sans-serif`;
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

function drawStoryMark(context, layout, scale, backdrop) {
  context.save();
  context.globalAlpha = 0.3;
  context.fillStyle = rgba(backdrop?.inkColor ?? [80, 74, 64]);
  context.textAlign = 'center';
  context.font = `${14 * scale}px Arial, sans-serif`;
  context.fillText('BlinkBox', (layout.width * scale) / 2, (layout.height - 38) * scale);
  context.restore();
}
