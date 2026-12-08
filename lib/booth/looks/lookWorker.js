import { renderPhotoLookInWorker } from './renderCore.js';

self.addEventListener('message', async ({ data }) => {
  const { id, options } = data;
  let canvas;
  try {
    canvas = await renderPhotoLookInWorker(options);
    const bitmap = await createImageBitmap(canvas);
    self.postMessage({ id, bitmap }, [bitmap]);
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : 'Film render failed' });
  } finally {
    options.sourceBitmap?.close?.();
    if (typeof canvas?.close === 'function') canvas.close();
    else if (canvas) {
      canvas.width = 1;
      canvas.height = 1;
    }
  }
});
