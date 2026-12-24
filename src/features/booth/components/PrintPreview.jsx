import { useCallback, useEffect, useMemo, useRef } from 'react';
import Icon from '@/components/Icon';
import { getPrintLayout } from '@/engine/compose';
import { getLookPhotoRotation, getStoryRotation } from '@/engine/random';
import { useFrameGestures } from '../hooks/useFrameGestures';
import { usePrintPreview } from '../hooks/usePrintPreview';
import styles from './Stage.module.scss';

const TALL_RATIO = 0.5;

const percent = (value, whole) => `${(value / whole) * 100}%`;

const place = (rect, whole) => ({
  left: percent(rect.x, whole.width),
  top: percent(rect.y, whole.height),
  width: percent(rect.width, whole.width),
  height: percent(rect.height, whole.height),
});

export default function PrintPreview({
  print,
  selected,
  onSelect,
  onPick,
  onCrop,
  onSwap,
  onRemove,
  onError,
}) {
  const canvasRef = useRef(null);
  const framesRef = useRef(null);
  const { photos } = print;
  const layout = useMemo(() => getPrintLayout(print), [print]);
  const isBare = print.template === 'single';
  const isStory = print.template === 'story';
  const card = useMemo(
    () => (isStory ? getPrintLayout({ ...print, template: print.storyPrint }) : layout),
    [isStory, layout, print],
  );
  const handleError = useCallback(
    () => onError('The preview could not be drawn. Try choosing the photo again.'),
    [onError],
  );
  usePrintPreview({ canvasRef, print, layoutWidth: layout.width, onError: handleError });

  const gestures = useFrameGestures({ framesRef, photos, layout: card, selected, onCrop });
  const photo = selected === null ? null : photos[selected];
  const crop = photo?.crop ?? {};
  const zoomBy = (amount) =>
    onCrop(selected, { ...crop, zoom: Math.min(4, Math.max(1, (crop.zoom ?? 1) + amount)) });

  useEffect(() => {
    if (selected === null) return undefined;
    const close = (event) => event.key === 'Escape' && onSelect(null);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [onSelect, selected]);

  const ratio = layout.width / layout.height;
  const tilt = card.photos.length > 1 ? getLookPhotoRotation(print.look) : 0;
  const storyTilt = isStory ? getStoryRotation(print.look.id, print.background.id) : 0;

  return (
    <>
      {ratio < TALL_RATIO && photos.every((item) => !item) && (
        <p className={styles.hello} style={{ '--ratio': ratio }} aria-hidden="true">
          <span>Say</span>
          <span>cheese!</span>
        </p>
      )}
      <div className={styles.print} style={{ '--ratio': ratio }}>
        <canvas ref={canvasRef} width="1" height="1" role="img" aria-label="Your print" />
        <div
          className={styles.frames}
          ref={framesRef}
          style={
            isStory
              ? { ...place(layout.printRect, layout), rotate: `${storyTilt}deg` }
              : { rotate: `${tilt}deg` }
          }
        >
          {card.photos.map((rect, index) => (
            <button
              key={index}
              type="button"
              className={styles.frame}
              style={place(rect, card)}
              aria-pressed={selected === index}
              aria-label={
                photos[index]
                  ? `Photo ${index + 1}. Select to reposition or replace`
                  : `Add photo ${index + 1}`
              }
              {...(photos[index] && !isBare ? gestures.getFrameProps(index) : {})}
              onClick={() => {
                if (gestures.wasDragged()) return;
                if (photos[index]) onSelect(selected === index ? null : index);
                else onPick(index);
              }}
            />
          ))}
        </div>
      </div>
      {photo && (
        <div
          className={styles.tools}
          data-side={ratio < TALL_RATIO}
          style={{ '--ratio': ratio }}
          role="toolbar"
          aria-label={`Photo ${selected + 1}`}
        >
          <button type="button" onClick={() => onPick(selected)} aria-label="Replace photo">
            <Icon name="replace" />
          </button>
          {!isBare && (
            <>
              <button type="button" onClick={() => zoomBy(-0.25)} aria-label="Zoom out">
                <Icon name="minus" />
              </button>
              <button type="button" onClick={() => zoomBy(0.25)} aria-label="Zoom in">
                <Icon name="plus" />
              </button>
            </>
          )}
          {photos.length > 1 && (
            <>
              <button
                type="button"
                disabled={selected === 0}
                aria-label="Move photo up"
                onClick={() => {
                  onSwap(selected, selected - 1);
                  onSelect(selected - 1);
                }}
              >
                <Icon name="up" />
              </button>
              <button
                type="button"
                disabled={selected === photos.length - 1}
                aria-label="Move photo down"
                onClick={() => {
                  onSwap(selected, selected + 1);
                  onSelect(selected + 1);
                }}
              >
                <Icon name="down" />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label="Remove photo"
            onClick={() => {
              onRemove(selected);
              onSelect(null);
            }}
          >
            <Icon name="trash" />
          </button>
        </div>
      )}
    </>
  );
}
