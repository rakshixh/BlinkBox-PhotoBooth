import { useEffect, useRef } from 'react';
import { renderThumbnail } from '@/engine/looks/client';

const WIDTH = 192;
const HEIGHT = 168;

/** A small copy of a photo in a given look. It is developed only once it scrolls into view. */
export default function PhotoThumbnail({ look, source }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    let isActive = true;
    const canvas = canvasRef.current;
    const observer = new IntersectionObserver(
      async ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        try {
          const url = new URL(source, location.href).href;
          const image = await renderThumbnail({ source: url, look, width: WIDTH, height: HEIGHT });
          if (isActive) canvas.getContext('2d').drawImage(image, 0, 0);
          image.close?.();
        } catch {
          // The button around the thumbnail still works.
        }
      },
      { rootMargin: '120px' },
    );
    observer.observe(canvas);
    return () => {
      isActive = false;
      observer.disconnect();
    };
  }, [look, source]);

  return <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} aria-hidden="true" />;
}
