'use client';

import { useEffect, useMemo, useState } from 'react';
import styles from './FilterGallery.module.scss';
import { boothCopy, filters } from '@/data/data';
import HorizontalPicker from '@/components/HorizontalPicker/HorizontalPicker';
import LookThumbnail from '@/components/FilterGallery/LookThumbnail';
import Icon from '@/components/Icon/Icon';

export default function FilterGallery({
  selected,
  onSelect,
  source,
  intensity,
  onIntensityChange,
  onSurpriseMe,
}) {
  const [activeTab, setActiveTab] = useState(selected.tier ?? 'hero');
  const visibleLooks = useMemo(() => filters.filter((look) => look.tier === activeTab), [activeTab]);

  useEffect(() => {
    setActiveTab(selected.tier ?? 'hero');
  }, [selected.id, selected.tier]);

  return (
    <>
      <div className={styles.lookToolbar}>
        <div className={styles.lookTabs} role="tablist" aria-label={boothCopy.lookPickerLabel}>
          {[
            ['hero', boothCopy.lookHeroLabel],
            ['more', boothCopy.lookMoreLabel],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              className={`${styles.lookTab} ${activeTab === id ? styles.active : ''}`}
              onClick={() => setActiveTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" className={styles.surpriseButton} onClick={onSurpriseMe}>
          <Icon name="dice" size={15} />
          {boothCopy.surpriseMeLabel}
        </button>
      </div>

      <HorizontalPicker
        ariaLabel={boothCopy.filmPickerLabel}
        title={boothCopy.filterHeading}
        count={`${String(filters.length).padStart(2, '0')} ${boothCopy.filterCountSuffix}`}
        items={visibleLooks}
        selectedId={selected.id}
        onSelect={onSelect}
        className={styles.filterPicker}
        renderSwatch={(look, className) => (
          <span className={className} aria-hidden="true">
            <LookThumbnail look={look} source={source} />
          </span>
        )}
        renderBadge={(look) =>
          look.trending ? <span className={styles.trending}>TRENDING</span> : null
        }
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
