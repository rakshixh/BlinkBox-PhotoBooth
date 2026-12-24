import { useEffect, useRef } from 'react';
import styles from './FilterGallery.module.scss';
import { renderPhotoLookInWorker } from '@/lib/booth/looks/renderCore';

export default function LookThumbnail({ look, source }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!source) return undefined;
    let active = true;
    renderPhotoLookInWorker({
      sourceBitmap: source,
      look,
      width: source.width,
      height: source.height,
    })
      .then((rendered) => {
        const canvas = canvasRef.current;
        if (!active || !canvas) return;
        canvas.width = rendered.width;
        canvas.height = rendered.height;
        canvas.getContext('2d').drawImage(rendered, 0, 0);
      })
      .catch(() => {
        // The look name remains usable if its thumbnail cannot be drawn.
      });
    return () => {
      active = false;
    };
  }, [look, source]);

  return <canvas ref={canvasRef} className={styles.thumbnail} aria-hidden="true" />;
}
