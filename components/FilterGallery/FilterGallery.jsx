'use client';

import { useEffect, useState } from 'react';
import styles from './FilterGallery.module.scss';
import { boothCopy, looks } from '@/data/data';
import HorizontalPicker from '@/components/HorizontalPicker/HorizontalPicker';
import LookThumbnail from '@/components/FilterGallery/LookThumbnail';
import Icon from '@/components/Icon/Icon';
import { renderPhotoLookInWorker } from '@/lib/booth/looks/renderCore';
import lookSample from './look-sample.jpg';

const THUMBNAIL_WIDTH = 216;
const THUMBNAIL_HEIGHT = 144;

export default function FilterGallery({
  selected,
  photo,
  onSelect,
  intensity,
  onIntensityChange,
  onReroll,
}) {
  const [thumbnailSource, setThumbnailSource] = useState(null);

  // Shrink the photo once, then let every thumbnail develop its look from that small copy.
  useEffect(() => {
    let active = true;
    renderPhotoLookInWorker({
      source: photo ?? lookSample.src,
      width: THUMBNAIL_WIDTH,
      height: THUMBNAIL_HEIGHT,
    })
      .then((canvas) => {
        if (active) setThumbnailSource(canvas);
      })
      .catch(() => {
        // Keep the previous thumbnails if a photo is replaced while it is loading.
      });
    return () => {
      active = false;
    };
  }, [photo]);

  return (
    <>
      <HorizontalPicker
        ariaLabel={boothCopy.lookPickerLabel}
        title={boothCopy.filterHeading}
        count={`${String(looks.length).padStart(2, '0')} ${boothCopy.filterCountSuffix}`}
        items={looks}
        selectedId={selected.id}
        onSelect={onSelect}
        className={styles.filterPicker}
        headingAction={
          <button
            type="button"
            className={styles.rerollButton}
            onClick={onReroll}
            aria-label={boothCopy.rerollGrainHint}
            title={boothCopy.rerollGrainHint}
          >
            <Icon name="dice" size={15} />
            <span>{boothCopy.rerollGrainLabel}</span>
          </button>
        }
        renderSwatch={(look, className) => (
          <span className={className} aria-hidden="true">
            <LookThumbnail look={look} source={thumbnailSource} />
          </span>
        )}
      />

      <label className={styles.intensityControl}>
        <span>{boothCopy.lookIntensityLabel}</span>
        <input
          type="range"
          min="0"
          max="100"
          value={Math.round(intensity * 100)}
          onChange={(event) => onIntensityChange(Number(event.target.value) / 100)}
        />
        <span className={styles.intensityValue}>{Math.round(intensity * 100)}%</span>
      </label>
    </>
  );
}
