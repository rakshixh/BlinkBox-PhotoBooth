import { toRgba } from './color.js';
import { hashText, mulberry32 } from './random.js';

const FIBER_COUNT = 850;

function fillGradient({ context, width, height }, from, to, stops) {
  const gradient = context.createLinearGradient(...from, ...to);
  stops.forEach(([position, color]) => gradient.addColorStop(position, color));
  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
}

function paintDots({ context, width, height, unit, accent }) {
  const step = 28 * unit;
  context.fillStyle = accent;
  for (let y = step / 2; y < height; y += step) {
    for (let x = step / 2; x < width; x += step) {
      context.beginPath();
      context.arc(x, y, 2.2 * unit, 0, Math.PI * 2);
      context.fill();
    }
  }
}

function paintStars({ context, width, height, unit, accent }) {
  const step = 36 * unit;
  context.strokeStyle = accent;
  context.lineWidth = 1.8 * unit;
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
}

const paintFolds =
  (foldWidth) =>
  ({ context, width, height, unit, accent }) => {
    const step = foldWidth * unit;
    for (let x = 0; x < width; x += step) {
      const fold = context.createLinearGradient(x, 0, x + step, 0);
      fold.addColorStop(0, 'rgba(0,0,0,0)');
      fold.addColorStop(0.35, accent);
      fold.addColorStop(0.56, 'rgba(255,255,255,0.06)');
      fold.addColorStop(1, 'rgba(0,0,0,0)');
      context.fillStyle = fold;
      context.fillRect(x, 0, step, height);
    }
  };

function paintFibers({ context, width, height, unit, seed, accent }) {
  const random = mulberry32(seed + 333);
  context.lineWidth = Math.max(0.5, 0.55 * unit);
  for (let line = 0; line < FIBER_COUNT; line += 1) {
    const x = random() * width;
    const y = random() * height;
    context.strokeStyle = line % 2 ? accent : 'rgba(255,255,255,0.18)';
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + (random() - 0.5) * 30 * unit, y + random() * 5 * unit);
    context.stroke();
  }
}

const paintSquares =
  (size) =>
  ({ context, width, height, unit, accent }) => {
    const step = size * unit;
    context.fillStyle = accent;
    for (let y = 0, row = 0; y < height; y += step, row += 1)
      for (let x = 0, column = 0; x < width; x += step, column += 1)
        if ((row + column) % 2 === 0) context.fillRect(x, y, step, step);
  };

function paintGloss(paper) {
  fillGradient(
    paper,
    [0, 0],
    [paper.width, paper.height],
    [
      [0, 'rgba(255,255,255,0)'],
      [0.38, paper.accent],
      [0.52, 'rgba(255,255,255,0.03)'],
      [1, 'rgba(255,255,255,0)'],
    ],
  );
}

function paintHolographic(paper) {
  fillGradient(
    paper,
    [0, paper.height],
    [paper.width, 0],
    [
      [0, 'rgba(120,190,195,0.08)'],
      [0.3, paper.accent],
      [0.55, 'rgba(243,196,213,0.18)'],
      [0.78, 'rgba(244,225,160,0.16)'],
      [1, 'rgba(120,190,195,0.08)'],
    ],
  );
}

function paintAgedPaper({ context, width, height, seed, scale }) {
  const random = mulberry32(seed);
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
  // Counted in design units so the preview and the JPEG share the same creases.
  const fiberCount = Math.round((width * height) / (scale * scale) / 1650);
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

function paintNegativeEdge({ context, width, height, unit, scale, accent, ink }) {
  const edgeWidth = 46 * unit;
  const holeSize = 17 * unit;
  const gap = 24 * unit;
  context.fillStyle = accent;
  context.fillRect(0, 0, edgeWidth, height);
  context.fillRect(width - edgeWidth, 0, edgeWidth, height);
  context.fillStyle = ink;
  for (let y = gap; y + holeSize <= height - gap; y += holeSize + gap) {
    context.fillRect(edgeWidth * 0.28, y, edgeWidth * 0.44, holeSize);
    context.fillRect(width - edgeWidth * 0.72, y, edgeWidth * 0.44, holeSize);
  }
  context.fillStyle = 'rgba(249,220,183,0.82)';
  context.font = `${13 * scale}px monospace`;
  context.textAlign = 'center';
  context.fillText('BLINK 400  ▸  12', width / 2, height - gap * 0.45);
}

const painters = {
  dots: paintDots,
  stars: paintStars,
  velvet: paintFolds(135),
  curtain: paintFolds(105),
  'paper-fiber': paintFibers,
  'aged-paper': paintAgedPaper,
  gloss: paintGloss,
  gingham: paintSquares(84),
  checkerboard: paintSquares(74),
  'negative-edge': paintNegativeEdge,
  holographic: paintHolographic,
};

export const backdropPatterns = Object.freeze(['solid', ...Object.keys(painters)]);

/**
 * Paints a print background. `scale` converts design units to canvas pixels. Every size follows the
 * width of the paper, so a small preview shows the same pattern as the JPEG.
 */
export function drawBackdrop(context, layout, background, scale) {
  const width = layout.width * scale;
  const height = layout.height * scale;
  context.fillStyle = toRgba(background.baseColor);
  context.fillRect(0, 0, width, height);
  painters[background.pattern]?.({
    context,
    width,
    height,
    scale,
    unit: width / 1000,
    seed: hashText(background.id),
    accent: toRgba(background.accentColor),
    ink: toRgba(background.inkColor),
  });
}
