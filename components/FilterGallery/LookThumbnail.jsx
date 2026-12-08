'use client';

import { useEffect, useRef } from 'react';
import { renderPhotoLook } from '@/lib/booth/looks/renderLook';
import styles from './FilterGallery.module.scss';

export default function LookThumbnail({ look, source }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let active = true;
    let observer;
    const render = async () => {
      try {
        const output = await renderPhotoLook({
          source: source || '/look-placeholder.svg',
          look,
          width: 176,
          height: 112,
          designWidth: 1000,
          seed: 1,
        });
        if (active) {
          const context = canvas.getContext('2d');
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.drawImage(output, 0, 0, canvas.width, canvas.height);
        }
      } catch {
        // The neutral placeholder remains visible if this browser cannot decode the sample.
      }
    };

    if (typeof IntersectionObserver === 'undefined') {
      void render();
    } else {
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          void render();
        }
      }, { rootMargin: '80px' });
      observer.observe(canvas);
    }

    return () => {
      active = false;
      observer?.disconnect();
    };
  }, [look, source]);

  return <canvas ref={canvasRef} className={styles.thumbnail} width="176" height="112" aria-hidden="true" />;
}
