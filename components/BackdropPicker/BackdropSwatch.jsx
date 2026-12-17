'use client';

import { useEffect, useRef } from 'react';
import { drawBackdropSample } from '@/lib/booth/compose';
import styles from './BackdropPicker.module.scss';

export default function BackdropSwatch({ background }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    if (canvasRef.current) drawBackdropSample(canvasRef.current, background);
  }, [background]);
  return (
    <canvas ref={canvasRef} width="176" height="112" className={styles.canvas} aria-hidden="true" />
  );
}
