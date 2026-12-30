import { useEffect, useRef } from 'react';
import { drawBackdrop } from '@/engine/backdrops';

const SIZE = 120;
const PAPER = { width: 1000, height: 1000 };
const SCALE = 0.4;

/** The top corner of a paper, close enough to see its pattern. */
export default function BackgroundSwatch({ background }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    drawBackdrop(canvasRef.current.getContext('2d'), PAPER, background, SCALE);
  }, [background]);
  return <canvas ref={canvasRef} width={SIZE} height={SIZE} aria-hidden="true" />;
}
