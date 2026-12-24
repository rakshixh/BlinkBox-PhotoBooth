import { useEffect, useRef } from 'react';
import { composePrint } from '@/engine/compose';
import { createPreviewQueue } from '@/engine/previewQueue';

const MAX_PIXEL_RATIO = 2;

/** Draws the print on a canvas, sized for the screen, and redraws it after every edit. */
export function usePrintPreview({ canvasRef, print, layoutWidth, onError }) {
  const queueRef = useRef(null);
  const printRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const queue = createPreviewQueue({
      render: ({ print: current, width, designWidth }, { factor, isStale }) =>
        composePrint({
          ...current,
          quality: 'preview',
          scale: (width * factor) / designWidth,
          isStale,
        }),
      draw: (rendered) => {
        canvas.width = rendered.width;
        canvas.height = rendered.height;
        canvas.getContext('2d').drawImage(rendered, 0, 0);
      },
      onError,
    });
    queueRef.current = queue;

    let lastWidth = 0;
    const observer = new ResizeObserver(([entry]) => {
      const pixels = entry.contentRect.width * Math.min(MAX_PIXEL_RATIO, devicePixelRatio);
      const width = Math.round(pixels / 8) * 8;
      if (width === lastWidth || width === 0) return;
      lastWidth = width;
      queue.width = width;
      if (printRef.current) queue.update({ ...printRef.current, width });
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      queue.close();
    };
  }, [canvasRef, onError]);

  useEffect(() => {
    printRef.current = { print, designWidth: layoutWidth };
    const queue = queueRef.current;
    if (queue?.width) queue.update({ ...printRef.current, width: queue.width });
  }, [print, layoutWidth]);
}
