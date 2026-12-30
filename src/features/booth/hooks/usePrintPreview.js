import { useEffect, useRef } from 'react';
import { releaseImage } from '@/engine/canvas';
import { composePrint } from '@/engine/compose';
import { createPreviewQueue } from '@/engine/previewQueue';

const MAX_PIXEL_RATIO = 2;

/** Draws the print on a canvas, sized for the screen, and redraws it after every edit. */
export function usePrintPreview({ canvasRef, print, layoutWidth, onError }) {
  const queueRef = useRef(null);
  const latestRef = useRef(null);
  const widthRef = useRef(0);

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
        releaseImage(rendered);
      },
      onError,
    });
    queueRef.current = queue;

    const observer = new ResizeObserver(([entry]) => {
      const pixels = entry.contentRect.width * Math.min(MAX_PIXEL_RATIO, devicePixelRatio);
      const width = Math.round(pixels / 8) * 8;
      if (width === widthRef.current || width === 0) return;
      widthRef.current = width;
      queue.update({ ...latestRef.current, width });
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      queue.close();
      widthRef.current = 0;
    };
  }, [canvasRef, onError]);

  useEffect(() => {
    latestRef.current = { print, designWidth: layoutWidth };
    if (widthRef.current > 0)
      queueRef.current.update({ ...latestRef.current, width: widthRef.current });
  }, [print, layoutWidth]);
}
