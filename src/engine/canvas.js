export function makeCanvas(width, height) {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  return new OffscreenCanvas(width, height);
}

export function get2dContext(canvas) {
  const context = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');
  if (!context) throw new Error('Canvas rendering is unavailable in this browser.');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  return context;
}

/** Frees pixels right away. Browsers can otherwise hold on to them long after they are needed. */
export function releaseImage(image) {
  if (image.close) image.close();
  else if (image.getContext) {
    image.width = 1;
    image.height = 1;
  }
}
