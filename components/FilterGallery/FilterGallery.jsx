'use client';

import styles from './FilterGallery.module.scss';
import { boothCopy, looks } from '@/data/data';
import HorizontalPicker from '@/components/HorizontalPicker/HorizontalPicker';
import LookThumbnail from '@/components/FilterGallery/LookThumbnail';
import Icon from '@/components/Icon/Icon';

export default function FilterGallery({
  selected,
  onSelect,
  intensity,
  onIntensityChange,
  onReroll,
}) {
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
            <LookThumbnail look={look} />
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
