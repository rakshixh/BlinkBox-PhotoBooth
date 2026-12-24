const STRIP_CANVAS = { width: 1200, height: 3600, inset: 60, gap: 36, footerHeight: 336 };

const templates = {
  instant: {
    width: 1080,
    height: 1313,
    photo: { x: 64, y: 64, width: 952, height: 952 },
    footer: { x: 0, y: 1016, width: 1080, height: 297 },
  },
  mini: {
    width: 1080,
    height: 1720,
    photo: { x: 80, y: 80, width: 920, height: 1240 },
    footer: { x: 0, y: 1320, width: 1080, height: 320 },
  },
  story: { width: 1080, height: 1920, inset: 72 },
};

const integerRect = ({ x, y, width, height }) => ({
  x: Math.round(x),
  y: Math.round(y),
  width: Math.round(width),
  height: Math.round(height),
});

function getFooterTextBoxes(footer, includeDate, padding = 32) {
  const x = footer.x + padding;
  const width = footer.width - padding * 2;
  if (!includeDate) {
    return {
      captionBox: integerRect({ x, y: footer.y + (footer.height - 84) / 2, width, height: 84 }),
      dateBox: null,
    };
  }

  const captionHeight = 84;
  const gutter = 18;
  const dateHeight = 48;
  const groupHeight = captionHeight + gutter + dateHeight;
  const groupTop = footer.y + (footer.height - groupHeight) / 2;
  return {
    captionBox: integerRect({ x, y: groupTop, width, height: captionHeight }),
    dateBox: integerRect({ x, y: groupTop + captionHeight + gutter, width, height: dateHeight }),
  };
}

function makeStripLayout(frameCount, includeDate) {
  const { width, height, inset, gap, footerHeight } = STRIP_CANVAS;
  const photoWidth = width - inset * 2;
  const photoHeight = Math.floor(
    (height - inset * 2 - footerHeight - gap * (frameCount - 1)) / frameCount,
  );
  const photos = Array.from({ length: frameCount }, (_, index) =>
    integerRect({
      x: inset,
      y: inset + index * (photoHeight + gap),
      width: photoWidth,
      height: photoHeight,
    }),
  );
  const footerY = photos.at(-1).y + photos.at(-1).height;
  const footer = integerRect({ x: 0, y: footerY, width, height: footerHeight });
  const textBoxes = getFooterTextBoxes(footer, includeDate, inset);

  return {
    id: frameCount === 4 ? 'strip-4' : 'strip-3',
    width,
    height,
    photos,
    footer,
    ...textBoxes,
    frameGap: gap,
    scale: 1,
  };
}

export function computeLayout(templateId, options = {}) {
  const { includeDate = true } = options;
  if (templateId === 'strip' || templateId === 'strip-3' || templateId === 'strip-4') {
    const frameCount = templateId === 'strip-4' ? 4 : options.frameCount === 4 ? 4 : 3;
    return makeStripLayout(frameCount, includeDate);
  }

  if (templateId === 'polaroid') templateId = 'instant';
  if (templateId === 'photo' || templateId === 'single') {
    const sourceWidth = Math.max(1, Number(options.imageWidth) || 1);
    const sourceHeight = Math.max(1, Number(options.imageHeight) || 1);
    const longEdge = Math.min(4096, Math.max(sourceWidth, sourceHeight));
    const scale = longEdge / Math.max(sourceWidth, sourceHeight);
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    return {
      id: 'single',
      width,
      height,
      photos: [integerRect({ x: 0, y: 0, width, height })],
      footer: null,
      captionBox: null,
      dateBox: null,
      scale,
    };
  }

  if (templateId === 'story') {
    const { width, height, inset } = templates.story;
    const printFormat = options.printFormat === 'strip' ? 'strip' : 'polaroid';
    const printRatio = printFormat === 'strip' ? 1 / 3 : 1080 / 1313;
    const printWidth = Math.min(width - inset * 2, Math.floor((height - inset * 2) * printRatio));
    const printHeight = Math.round(printWidth / printRatio);
    return {
      id: 'story',
      width,
      height,
      photos: [],
      footer: null,
      captionBox: null,
      dateBox: null,
      printRect: integerRect({
        x: (width - printWidth) / 2,
        y: (height - printHeight) / 2,
        width: printWidth,
        height: printHeight,
      }),
      printFormat,
      scale: 1,
    };
  }

  const template = templates[templateId];
  if (!template) throw new Error(`Unknown BlinkBox template: ${templateId}`);

  const photo = integerRect(template.photo);
  const footer = integerRect(template.footer);
  const textBoxes = getFooterTextBoxes(footer, includeDate, 96);
  return {
    id: templateId,
    width: template.width,
    height: template.height,
    photos: [photo],
    footer,
    ...textBoxes,
    scale: 1,
  };
}

export const TEMPLATE_IDS = Object.freeze([
  'single',
  'instant',
  'mini',
  'strip-3',
  'strip-4',
  'story',
]);
