'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import styles from './StripPreview.module.scss';
import { boothCopy } from '@/data/data';
import { computeLayout } from '@/lib/booth/layout';
import { composeKeepsake } from '@/lib/booth/compose';
import { getImageSize } from '@/lib/booth/looks/renderLook';
import { getLookPhotoRotation, getStoryRotation } from '@/lib/booth/looks/monochrome';
import Icon from '@/components/Icon/Icon';
import { getRequiredPhotoCount } from '@/data/data';

const formatTemplate = (format) => {
  if (format === 'photo') return 'single';
  if (format === 'polaroid') return 'instant';
  if (format === 'mini') return 'mini';
  if (format === 'strip4') return 'strip-4';
  return format === 'story' ? 'story' : 'strip';
};
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export default function StripPreview({
  images,
  format,
  filter,
  activeIndex,
  onSelectImage,
  onDropFiles,
  onMoveImage,
  dateStampOverrides = {},
  onDateStampChange,
  background,
  caption,
  includeDate,
  date,
  captionStyle,
  intensity = 1,
  crops = {},
  onCropChange,
  onCycleLook,
  storyFormat = 'polaroid',
  seed = 1,
  showMark = true,
  mirror = false,
}) {
  const stageRef = useRef(null);
  const canvasRef = useRef(null);
  const renderQueueRef = useRef({ active: false, latest: null, running: false, version: 0 });
  const pointerMapRef = useRef(new Map());
  const pinchRef = useRef(null);
  const swipeRef = useRef(null);
  const suppressClickRef = useRef(false);
  const [layout, setLayout] = useState(null);
  const [displayWidth, setDisplayWidth] = useState(352);
  const [previewNotice, setPreviewNotice] = useState('');

  const templateId = formatTemplate(format);
  const effectivePrintFormat = format === 'story' ? storyFormat : format;
  const stageLabel =
    format === 'photo'
      ? boothCopy.photoLabel
      : format === 'polaroid'
        ? boothCopy.polaroidLabel
        : format === 'mini'
          ? boothCopy.miniFormatLabel.toUpperCase()
          : format === 'story'
            ? boothCopy.storyFormatLabel.toUpperCase()
            : boothCopy.stripLabel;
  const stageSequence =
    format === 'strip'
      ? boothCopy.stripSequence
      : format === 'strip4'
        ? '01 — 04'
        : format === 'story' && storyFormat === 'strip'
          ? boothCopy.stripSequence
          : '01 — 01';

  const previewText =
    format === 'photo'
      ? images.length
        ? boothCopy.barePhotoHint
        : boothCopy.choosePhotoHint
      : images.length
        ? boothCopy.frameSelectHint
        : format === 'polaroid'
          ? boothCopy.polaroidPreviewHint
          : boothCopy.stripPreviewHint;

  const makeLayout = useCallback(async () => {
    const sourceSize = images[0] ? await getImageSize(images[0]) : { width: 4, height: 3 };
    return computeLayout(templateId, {
      imageWidth: sourceSize.width,
      imageHeight: sourceSize.height,
      frameCount: format === 'strip4' ? 4 : format === 'strip' ? 3 : images.length,
      includeDate,
      printFormat: effectivePrintFormat,
    });
  }, [effectivePrintFormat, format, images, includeDate, templateId]);

  useEffect(() => {
    const element = stageRef.current;
    if (!element) return undefined;
    const measure = () => setDisplayWidth(Math.min(352, Math.max(200, element.clientWidth)));
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const queue = renderQueueRef.current;
    queue.active = true;
    return () => {
      queue.active = false;
      queue.latest = null;
      queue.version += 1;
    };
  }, []);

  useEffect(() => {
    const queue = renderQueueRef.current;
    const request = {
      version: queue.version + 1,
      makeLayout,
      displayWidth,
      templateId,
      images,
      filter,
      background,
      caption,
      includeDate,
      date,
      captionStyle,
      crops,
      seed,
      intensity,
      mirror,
      effectivePrintFormat,
      showMark,
      dateStampOverrides,
    };
    queue.version = request.version;
    queue.latest = request;
    setPreviewNotice('');

    if (queue.running) return;
    queue.running = true;

    const renderLatest = async () => {
      try {
        while (queue.active && queue.latest) {
          const current = queue.latest;
          queue.latest = null;
          try {
            const nextLayout = await current.makeLayout();
            if (!queue.active) return;
            if (current.version === queue.version) setLayout(nextLayout);

            const ratio = current.displayWidth / nextLayout.width;
            const pixelRatio = Math.min(2, window.devicePixelRatio || 1);
            const scale = Math.max(0.2, ratio * pixelRatio);
            const options = {
              templateId: current.templateId,
              images: current.images,
              look: current.filter,
              backdrop: current.background,
              caption: current.caption,
              includeDate: current.includeDate,
              date: current.date,
              captionStyle: current.captionStyle,
              scale,
              crops: current.crops,
              seed: current.seed,
              intensity: current.intensity,
              mirror: current.mirror,
              printFormat: current.effectivePrintFormat,
              showMark: current.showMark,
              dateStampOverrides: current.dateStampOverrides,
            };
            let preview;
            let usedOriginalFallback = false;
            try {
              preview = await composeKeepsake(options);
            } catch {
              preview = await composeKeepsake({ ...options, look: null, intensity: 0 });
              usedOriginalFallback = true;
            }

            if (!queue.active || current.version !== queue.version || queue.latest) continue;
            const canvas = canvasRef.current;
            if (!canvas) continue;
            canvas.width = preview.width;
            canvas.height = preview.height;
            const context = canvas.getContext('2d', { alpha: false, colorSpace: 'srgb' });
            if (!context) throw new Error('Canvas rendering is unavailable.');
            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = 'high';
            context.drawImage(preview, 0, 0);
            setPreviewNotice(usedOriginalFallback ? boothCopy.lookPreviewFallback : '');
          } catch {
            if (queue.active && current.version === queue.version && !queue.latest) {
              setPreviewNotice(boothCopy.previewRenderError);
            }
          }
        }
      } finally {
        queue.running = false;
        if (queue.active && queue.latest) {
          queue.running = true;
          void renderLatest();
        }
      }
    };

    void renderLatest();
  }, [
    background,
    caption,
    captionStyle,
    crops,
    dateStampOverrides,
    displayWidth,
    date,
    effectivePrintFormat,
    filter,
    images,
    includeDate,
    intensity,
    makeLayout,
    mirror,
    seed,
    showMark,
    templateId,
  ]);

  const handlePointerDown = (event, index) => {
    if (!images[index] || format === 'photo' || !onCropChange) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const pointer = { x: event.clientX, y: event.clientY, index, element: event.currentTarget };
    pointerMapRef.current.set(event.pointerId, pointer);
    if (pointerMapRef.current.size === 2) {
      const [first, second] = [...pointerMapRef.current.values()];
      const crop = crops[index] ?? {};
      pinchRef.current = {
        index,
        distance: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
        zoom: crop.zoom ?? 1,
        offsetX: crop.offsetX ?? 0,
        offsetY: crop.offsetY ?? 0,
        centerX: (first.x + second.x) / 2,
        centerY: (first.y + second.y) / 2,
      };
    }
  };

  const handlePointerMove = (event) => {
    if (swipeRef.current?.consumed) return;
    const pointer = pointerMapRef.current.get(event.pointerId);
    if (!pointer || !onCropChange) return;
    const current = { x: event.clientX, y: event.clientY };
    const crop = crops[pointer.index] ?? { offsetX: 0, offsetY: 0, zoom: 1 };
    if (pinchRef.current && pointerMapRef.current.size > 1) {
      const points = [...pointerMapRef.current.entries()].map(([id, point]) =>
        id === event.pointerId ? current : point,
      );
      const [first, second] = points;
      const distance = Math.max(1, Math.hypot(first.x - second.x, first.y - second.y));
      const centerX = (first.x + second.x) / 2;
      const centerY = (first.y + second.y) / 2;
      const initial = pinchRef.current;
      onCropChange(initial.index, {
        zoom: clamp((initial.zoom * distance) / initial.distance, 1, 4),
        offsetX: clamp(
          initial.offsetX + ((centerX - initial.centerX) / pointer.element.clientWidth) * 2,
          -1,
          1,
        ),
        offsetY: clamp(
          initial.offsetY + ((centerY - initial.centerY) / pointer.element.clientHeight) * 2,
          -1,
          1,
        ),
      });
    } else {
      const width = Math.max(1, pointer.element.clientWidth);
      const height = Math.max(1, pointer.element.clientHeight);
      const deltaX = ((event.clientX - pointer.x) / width) * 2;
      const deltaY = ((event.clientY - pointer.y) / height) * 2;
      onCropChange(pointer.index, {
        ...crop,
        offsetX: clamp((crop.offsetX ?? 0) + deltaX, -1, 1),
        offsetY: clamp((crop.offsetY ?? 0) + deltaY, -1, 1),
      });
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    }
    event.preventDefault();
  };

  const handlePointerUp = (event) => {
    pointerMapRef.current.delete(event.pointerId);
    if (pointerMapRef.current.size < 2) pinchRef.current = null;
  };

  const handleSwipeStart = (event) => {
    if (event.pointerType !== 'touch') return;
    if (pointerMapRef.current.size > 0) {
      swipeRef.current = null;
      return;
    }
    swipeRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      consumed: false,
      startedOnFrame: Boolean(event.target.closest?.(`.${styles.frameHitArea}`)),
    };
  };

  const handleSwipeMove = (event) => {
    if (pointerMapRef.current.size > 1) {
      swipeRef.current = null;
      return;
    }
    const gesture = swipeRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - gesture.startX;
    const deltaY = event.clientY - gesture.startY;
    if (Math.abs(deltaX) >= 52 && Math.abs(deltaX) > Math.abs(deltaY) * 1.4) {
      gesture.consumed = true;
      event.preventDefault();
    }
  };

  const handleSwipeEnd = (event) => {
    const gesture = swipeRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    if (gesture.consumed) {
      suppressClickRef.current = gesture.startedOnFrame;
      onCycleLook?.(event.clientX < gesture.startX ? 1 : -1);
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);
    }
    swipeRef.current = null;
  };

  const handleFrameClick = (index) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    onSelectImage(index);
  };

  const handleStageDrop = (event) => {
    event.preventDefault();
    onDropFiles?.(event.dataTransfer.files);
  };

  const handleFrameDrop = (event, targetIndex) => {
    event.preventDefault();
    event.stopPropagation();
    const from = Number(event.dataTransfer.getData('text/blinkbox-frame'));
    if (Number.isInteger(from) && from !== targetIndex) onMoveImage?.(from, targetIndex);
    else onDropFiles?.(event.dataTransfer.files, targetIndex);
  };

  const handleFrameDragStart = (event, index) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/blinkbox-frame', String(index));
  };

  const handleWheel = (event, index) => {
    if (!images[index] || !onCropChange) return;
    event.preventDefault();
    const crop = crops[index] ?? { offsetX: 0, offsetY: 0, zoom: 1 };
    onCropChange(index, { ...crop, zoom: clamp((crop.zoom ?? 1) - event.deltaY * 0.001, 1, 4) });
  };

  const overlayLayout = useMemo(() => {
    if (!layout) return null;
    if (format !== 'story') return layout;
    return computeLayout(storyFormat === 'strip' ? 'strip' : 'polaroid', {
      frameCount: 3,
      includeDate,
    });
  }, [format, includeDate, layout, storyFormat]);
  const overlayRects = useMemo(() => {
    if (!overlayLayout || format === 'photo') return [];
    return overlayLayout.photos.map((rect, index) => ({ ...rect, index }));
  }, [format, overlayLayout]);
  const storyPrintRect = format === 'story' ? layout?.printRect : null;
  const storyRotation = format === 'story' ? getStoryRotation(filter?.id, background?.id) : 0;
  const frameCount = getRequiredPhotoCount(format, storyFormat);
  const photoColumnRotation =
    filter?.id === 'aged-strip' && overlayRects.length > 1 ? getLookPhotoRotation(filter) : 0;

  const renderFrameHitArea = (rect, coordinateLayout, origin = null) => (
    <button
      key={rect.index}
      type="button"
      className={`${styles.frameHitArea} ${activeIndex === rect.index ? styles.activeFrame : ''}`}
      style={{
        left: `${((rect.x - (origin?.x ?? 0)) / (origin?.width ?? coordinateLayout.width)) * 100}%`,
        top: `${((rect.y - (origin?.y ?? 0)) / (origin?.height ?? coordinateLayout.height)) * 100}%`,
        width: `${(rect.width / (origin?.width ?? coordinateLayout.width)) * 100}%`,
        height: `${(rect.height / (origin?.height ?? coordinateLayout.height)) * 100}%`,
        touchAction: 'none',
      }}
      aria-label={`${boothCopy.selectPhotoLabel} ${rect.index + 1}`}
      draggable={Boolean(images[rect.index])}
      onDragStart={(event) => handleFrameDragStart(event, rect.index)}
      onDrop={(event) => handleFrameDrop(event, rect.index)}
      onClick={() => handleFrameClick(rect.index)}
      onPointerDown={(event) => handlePointerDown(event, rect.index)}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={(event) => handleWheel(event, rect.index)}
    />
  );

  const renderAgedFrameGroup = (coordinateLayout) => {
    const bounds = overlayRects.reduce(
      (current, rect) => ({
        left: Math.min(current.left, rect.x),
        top: Math.min(current.top, rect.y),
        right: Math.max(current.right, rect.x + rect.width),
        bottom: Math.max(current.bottom, rect.y + rect.height),
      }),
      { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity },
    );
    const origin = {
      x: bounds.left,
      y: bounds.top,
      width: bounds.right - bounds.left,
      height: bounds.bottom - bounds.top,
    };
    return (
      <div
        className={styles.agedFrameOverlay}
        style={{
          left: `${(origin.x / coordinateLayout.width) * 100}%`,
          top: `${(origin.y / coordinateLayout.height) * 100}%`,
          width: `${(origin.width / coordinateLayout.width) * 100}%`,
          height: `${(origin.height / coordinateLayout.height) * 100}%`,
          transform: `rotate(${photoColumnRotation}deg)`,
        }}
      >
        {overlayRects.map((rect) => renderFrameHitArea(rect, coordinateLayout, origin))}
      </div>
    );
  };

  return (
    <div className={styles.previewArea} ref={stageRef}>
      <div className={styles.stageLabel}>
        <span>{stageLabel}</span>
        <span>{stageSequence}</span>
      </div>
      {previewNotice && (
        <p className={styles.previewNotice} role="status">
          {previewNotice}
        </p>
      )}
      <div
        className={styles.canvasStage}
        style={
          layout
            ? {
                aspectRatio: `${layout.width} / ${layout.height}`,
                width: `min(100%, calc(70vh * ${layout.width / layout.height}))`,
              }
            : undefined
        }
        onDragOver={(event) => event.preventDefault()}
        onDrop={handleStageDrop}
        onPointerDownCapture={handleSwipeStart}
        onPointerMoveCapture={handleSwipeMove}
        onPointerUpCapture={handleSwipeEnd}
        onPointerCancelCapture={() => {
          swipeRef.current = null;
        }}
      >
        <canvas
          ref={canvasRef}
          className={styles.compositionCanvas}
          role="img"
          aria-label={`${format} preview using ${filter.name}${caption ? ` with caption ${caption}` : ''}`}
        />
        {format === 'story' && storyPrintRect && overlayLayout ? (
          <div
            className={styles.storyFrameOverlay}
            style={{
              left: `${(storyPrintRect.x / layout.width) * 100}%`,
              top: `${(storyPrintRect.y / layout.height) * 100}%`,
              width: `${(storyPrintRect.width / layout.width) * 100}%`,
              height: `${(storyPrintRect.height / layout.height) * 100}%`,
              transform: `rotate(${storyRotation}deg)`,
            }}
          >
            {photoColumnRotation !== 0
              ? renderAgedFrameGroup(overlayLayout)
              : overlayRects.map((rect) => renderFrameHitArea(rect, overlayLayout))}
          </div>
        ) : photoColumnRotation !== 0 ? (
          renderAgedFrameGroup(layout)
        ) : (
          overlayRects.map((rect) => renderFrameHitArea(rect, layout))
        )}
      </div>
      {overlayRects.length > 1 && (
        <div className={styles.reorderControls} aria-label="Reorder photos">
          {overlayRects.map(({ index }) => (
            <span className={styles.reorderItem} key={index}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              <button
                type="button"
                disabled={index === 0}
                aria-label={`${boothCopy.frameMoveUpLabel} ${index + 1}`}
                onClick={() => onMoveImage?.(index, index - 1)}
              >
                <Icon name="arrowUp" size={14} />
              </button>
              <button
                type="button"
                disabled={index === overlayRects.length - 1}
                aria-label={`${boothCopy.frameMoveDownLabel} ${index + 1}`}
                onClick={() => onMoveImage?.(index, index + 1)}
              >
                <Icon name="arrowDown" size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
      {filter.dateStamp && (
        <fieldset className={styles.dateStampOptions}>
          <legend>{boothCopy.filmDateStampLabel}</legend>
          {Array.from({ length: frameCount }, (_, index) => (
            <label key={index}>
              <input
                type="checkbox"
                checked={dateStampOverrides[index] ?? Boolean(filter.dateStamp.enabledByDefault)}
                onChange={(event) => onDateStampChange?.(index, event.target.checked)}
              />
              <span>
                {frameCount === 1
                  ? boothCopy.photoLabel
                  : `${boothCopy.frameLabelPrefix} ${String(index + 1).padStart(2, '0')}`}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <p className={styles.previewHint}>{previewText}</p>
    </div>
  );
}
