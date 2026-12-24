import { useEffect, useRef } from 'react';
import { drawBackdrop } from '@/engine/backdrops';

const SIZE = 120;

export default function BackgroundSwatch({ background }) {
  const canvasRef = useRef(null);
  useEffect(() => {
    const layout = { width: SIZE * 4, height: SIZE * 4 };
    const context = canvasRef.current.getContext('2d');
    context.save();
    context.scale(2, 2);
    drawBackdrop(context, layout, background, 0.25);
    context.restore();
  }, [background]);
  return <canvas ref={canvasRef} width={SIZE} height={SIZE} aria-hidden="true" />;
}
