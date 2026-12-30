import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_PHOTOS } from '@/config/prints';
import { forgetPhoto } from '@/engine/looks/client';

const IMAGE_NAME = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;
const HEIC = /hei[cf]/i;
const EMPTY = Array.from({ length: MAX_PHOTOS }, () => null);

/** Reads a photo's size without keeping the decoded image. */
function openPhoto(blob) {
  const url = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const image = new Image();
    const fail = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This photo could not be opened.'));
    };
    image.onload = () => {
      const { naturalWidth: width, naturalHeight: height } = image;
      if (width > 0 && height > 0) resolve({ url, width, height, crop: {} });
      else fail();
    };
    image.onerror = fail;
    image.src = url;
  });
}

function release(photo) {
  if (!photo) return;
  forgetPhoto(photo.url);
  URL.revokeObjectURL(photo.url);
}

/**
 * Holds the photos for the current print. All four slots are kept when a smaller print is chosen,
 * so switching back never loses a photo.
 */
export function usePhotos(count, onMessage) {
  const [slots, setSlots] = useState(EMPTY);
  const slotsRef = useRef(EMPTY);

  const commit = useCallback((next) => {
    slotsRef.current.forEach((photo) => {
      if (photo && !next.some((other) => other?.url === photo.url)) release(photo);
    });
    slotsRef.current = next;
    setSlots(next);
  }, []);

  useEffect(
    () => () => {
      slotsRef.current.forEach(release);
      slotsRef.current = EMPTY;
    },
    [],
  );

  const setPhoto = useCallback(
    async (index, blob) => {
      const photo = await openPhoto(blob);
      commit(slotsRef.current.map((current, slot) => (slot === index ? photo : current)));
    },
    [commit],
  );

  /**
   * Fills the chosen slot first, then empty slots, then starts over from the first photo.
   * Returns how many photos were added.
   */
  const addFiles = useCallback(
    async (fileList, start = null) => {
      const files = Array.from(fileList);
      const images = files.filter(
        (file) => file.type.startsWith('image/') || IMAGE_NAME.test(file.name),
      );
      if (images.length === 0) {
        if (files.length > 0) onMessage('That file is not a photo. Try a JPEG, PNG, or WebP.');
        return 0;
      }
      const wanted = images.slice(0, count);
      const opened = await Promise.allSettled(wanted.map(openPhoto));
      const photos = opened.flatMap(({ value }) => (value ? [value] : []));
      const failed = wanted.find((_, index) => opened[index].status === 'rejected');

      const next = [...slotsRef.current];
      const all = Array.from({ length: count }, (_, index) => index);
      const order = [
        ...(start === null ? [] : [start]),
        ...all.filter((index) => index !== start && !next[index]),
        ...all.filter((index) => index !== start && next[index]),
      ];
      photos.forEach((photo, index) => {
        next[order[index]] = photo;
      });
      if (photos.length > 0) commit(next);

      if (failed)
        onMessage(
          HEIC.test(failed.type + failed.name)
            ? 'This browser can’t open HEIC photos. Export it as a JPEG and try again.'
            : `${failed.name} could not be opened. Try a JPEG, PNG, or WebP.`,
        );
      else if (images.length > count)
        onMessage(`This print holds ${count}, so the first ${count} were used.`);
      return photos.length;
    },
    [commit, count, onMessage],
  );

  const setCrop = useCallback(
    (index, crop) =>
      commit(
        slotsRef.current.map((photo, slot) =>
          photo && slot === index ? { ...photo, crop } : photo,
        ),
      ),
    [commit],
  );

  const remove = useCallback(
    (index) => commit(slotsRef.current.map((photo, slot) => (slot === index ? null : photo))),
    [commit],
  );

  const swap = useCallback(
    (from, to) => {
      const next = [...slotsRef.current];
      [next[from], next[to]] = [next[to], next[from]];
      commit(next);
    },
    [commit],
  );

  return { slots, addFiles, setPhoto, setCrop, remove, swap };
}
