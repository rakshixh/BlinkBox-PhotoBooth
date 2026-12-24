import { useCallback, useEffect, useRef } from 'react';

const DRAG_START_PX = 6;
const KEY_STEP = 0.1;
const keyMoves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** How far the photo can slide inside its frame, as a multiple of the frame's size. */
export function getSlack(photo, frame, zoom) {
  const cover = Math.max(frame.width / photo.width, frame.height / photo.height) * zoom;
  return {
    x: ((photo.width * cover) / frame.width - 1) / 2,
    y: ((photo.height * cover) / frame.height - 1) / 2,
  };
}

/** Drag to reposition, pinch to zoom, scroll to zoom the selected photo, arrow keys to nudge. */
export function useFrameGestures({ framesRef, photos, layout, selected, onCrop }) {
  const pointersRef = useRef(new Map());
  const gestureRef = useRef(null);
  const wasDraggedRef = useRef(false);
  const latestRef = useRef({ photos, layout, onCrop });
  useEffect(() => {
    latestRef.current = { photos, layout, onCrop };
  });

  const applyCrop = useCallback((index, { zoom, moveX = 0, moveY = 0, from }) => {
    const { photos: current, layout: card, onCrop: commit } = latestRef.current;
    const photo = current[index];
    if (!photo) return;
    const nextZoom = clamp(zoom ?? from.zoom ?? 1, 1, 4);
    const slack = getSlack(photo, card.photos[index], nextZoom);
    // Moves are in frame sizes, so the photo stays under the finger at any zoom.
    const slide = (offset = 0, move, room) =>
      room > 0.001 ? clamp(offset + move / room, -1, 1) : 0;
    commit(index, {
      zoom: nextZoom,
      offsetX: slide(from.offsetX, moveX, slack.x),
      offsetY: slide(from.offsetY, moveY, slack.y),
    });
  }, []);

  const begin = (index, element) => {
    const points = [...pointersRef.current.values()];
    const [first, second] = points;
    gestureRef.current = {
      index,
      bounds: element.getBoundingClientRect(),
      crop: photos[index]?.crop ?? {},
      startX: points.reduce((sum, point) => sum + point.x, 0) / points.length,
      startY: points.reduce((sum, point) => sum + point.y, 0) / points.length,
      spread: second ? Math.hypot(first.x - second.x, first.y - second.y) : 0,
    };
  };

  const handleMove = (event) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const gesture = gestureRef.current;
    const points = [...pointersRef.current.values()];
    const [first, second] = points;
    const x = points.reduce((sum, point) => sum + point.x, 0) / points.length - gesture.startX;
    const y = points.reduce((sum, point) => sum + point.y, 0) / points.length - gesture.startY;
    if (!second && !wasDraggedRef.current && Math.hypot(x, y) < DRAG_START_PX) return;
    wasDraggedRef.current = true;
    const spread = second ? Math.hypot(first.x - second.x, first.y - second.y) : 0;
    applyCrop(gesture.index, {
      from: gesture.crop,
      zoom: second ? (gesture.crop.zoom ?? 1) * (spread / Math.max(1, gesture.spread)) : undefined,
      moveX: x / gesture.bounds.width,
      moveY: y / gesture.bounds.height,
    });
  };

  const handleEnd = (index) => (event) => {
    if (!pointersRef.current.delete(event.pointerId)) return;
    if (pointersRef.current.size > 0) begin(index, event.currentTarget);
  };

  // React listens for wheel events passively, so zooming needs its own listener.
  useEffect(() => {
    const frames = framesRef.current;
    if (selected === null || !frames) return undefined;
    const zoom = (event) => {
      event.preventDefault();
      const crop = latestRef.current.photos[selected]?.crop ?? {};
      applyCrop(selected, { from: crop, zoom: (crop.zoom ?? 1) - event.deltaY * 0.0015 });
    };
    frames.addEventListener('wheel', zoom, { passive: false });
    return () => frames.removeEventListener('wheel', zoom);
  }, [applyCrop, framesRef, selected]);

  return {
    /** True for the click that ends a drag, which should not change the selection. */
    wasDragged: () => {
      const value = wasDraggedRef.current;
      wasDraggedRef.current = false;
      return value;
    },
    getFrameProps: (index) => ({
      onPointerDown: (event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        if (pointersRef.current.size === 0) wasDraggedRef.current = false;
        pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        begin(index, event.currentTarget);
      },
      onPointerMove: handleMove,
      onPointerUp: handleEnd(index),
      onPointerCancel: handleEnd(index),
      onKeyDown: (event) => {
        const move = keyMoves[event.key];
        const crop = photos[index].crop;
        if (move) {
          event.preventDefault();
          applyCrop(index, { from: crop, moveX: move[0] * KEY_STEP, moveY: move[1] * KEY_STEP });
        } else if (event.key === '+' || event.key === '=')
          applyCrop(index, { from: crop, zoom: (crop.zoom ?? 1) + 0.25 });
        else if (event.key === '-') applyCrop(index, { from: crop, zoom: (crop.zoom ?? 1) - 0.25 });
      },
    }),
  };
}
