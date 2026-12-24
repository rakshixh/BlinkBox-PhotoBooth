import { useEffect, useState } from 'react';
import { renderCameraFrame } from '@/engine/looks/client';

const SIZES = [480, 360, 256];
const SLOW_FRAME_MS = 90;

/**
 * Develops the camera picture live. Slow phones step down to a smaller frame, and Original shows
 * the camera directly at full speed.
 */
export function useLiveLook({ videoRef, canvasRef, look, intensity, isMirrored, ratio, isReady }) {
  const [isShowing, setIsShowing] = useState(false);
  const isNeeded = isReady && Boolean(look.params) && intensity > 0;

  useEffect(() => {
    if (!isNeeded) return undefined;
    let isActive = true;
    let isDrawing = false;
    let request;
    let size = 0;
    let slowFrames = 0;
    const draw = async () => {
      if (!isActive) return;
      request = requestAnimationFrame(draw);
      const video = videoRef.current;
      if (isDrawing || !video?.videoWidth) return;
      isDrawing = true;
      let frame;
      try {
        const startedAt = performance.now();
        const width = ratio >= 1 ? SIZES[size] : Math.round(SIZES[size] * ratio);
        frame = await renderCameraFrame({
          bitmap: await createImageBitmap(video),
          look,
          intensity,
          mirror: isMirrored,
          width,
          height: Math.round(width / ratio),
        });
        if (!isActive) return;
        const canvas = canvasRef.current;
        canvas.width = frame.width;
        canvas.height = frame.height;
        canvas.getContext('2d').drawImage(frame, 0, 0);
        setIsShowing(true);
        slowFrames = performance.now() - startedAt > SLOW_FRAME_MS ? slowFrames + 1 : 0;
        if (slowFrames > 4 && size < SIZES.length - 1) {
          size += 1;
          slowFrames = 0;
        }
      } catch {
        // The plain camera picture stays visible underneath.
      } finally {
        frame?.close?.();
        isDrawing = false;
      }
    };
    request = requestAnimationFrame(draw);
    return () => {
      isActive = false;
      cancelAnimationFrame(request);
      setIsShowing(false);
    };
  }, [canvasRef, intensity, isMirrored, isNeeded, look, ratio, videoRef]);

  return isNeeded && isShowing;
}
