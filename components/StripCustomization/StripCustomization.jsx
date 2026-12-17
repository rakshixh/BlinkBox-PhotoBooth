'use client';

import styles from './StripCustomization.module.scss';
import { boothCopy, captionStyles } from '@/data/data';

export default function StripCustomization({
  caption,
  onCaptionChange,
  includeDate,
  onIncludeDateChange,
  customDate,
  onCustomDateChange,
  captionStyle,
  onCaptionStyleChange,
  showMark = true,
  onShowMarkChange,
}) {
  const captionLimit = includeDate
    ? boothCopy.captionMaxLength
    : boothCopy.captionMaxLengthWithoutDate;
  const handleDateChange = (checked) => {
    if (checked && caption.length > boothCopy.captionMaxLength) {
      onCaptionChange(caption.slice(0, boothCopy.captionMaxLength));
    }
    onIncludeDateChange(checked);
  };

  return (
    <section className={styles.section} aria-label={boothCopy.customizationLabel}>
      <div className={styles.heading}>
        <h2 id="custom-caption-heading">{boothCopy.customizationHeading}</h2>
      </div>

      <div className={styles.captionField}>
        <input
          id="strip-caption"
          type="text"
          aria-labelledby="custom-caption-heading"
          maxLength={captionLimit}
          value={caption}
          placeholder={boothCopy.captionPlaceholder}
          onChange={(event) => onCaptionChange(event.target.value)}
        />
        <div className={styles.captionMeta}>
          <span>{boothCopy.captionHelper}</span>
          <span>
            {caption.length}/{captionLimit}
          </span>
        </div>
      </div>

      <div className={styles.optionRow}>
        <h3 className={styles.captionHeading} id="caption-style-heading">
          {boothCopy.captionStyleHeading}
        </h3>
        <label className={`${styles.dateToggle} ${styles.addDate}`}>
          <input
            type="checkbox"
            checked={includeDate}
            onChange={(event) => handleDateChange(event.target.checked)}
          />
          <span className={styles.checkmark} aria-hidden="true" />
          <span>{boothCopy.includeDateLabel}</span>
        </label>
        <fieldset className={styles.captionStyle} aria-labelledby="caption-style-heading">
          <div>
            {captionStyles.map((option) => (
              <button
                className={captionStyle.id === option.id ? styles.active : ''}
                type="button"
                key={option.id}
                onClick={() => onCaptionStyleChange(option)}
                aria-pressed={captionStyle.id === option.id}
                style={{ fontFamily: `var(${option.fontToken})`, fontStyle: option.fontStyle }}
              >
                {option.name}
              </button>
            ))}
          </div>
        </fieldset>
        <div className={styles.dateExtras}>
          {includeDate && (
            <label className={styles.customDate}>
              <span>{boothCopy.customDateLabel}</span>
              <input
                type="date"
                value={customDate}
                onChange={(event) => onCustomDateChange(event.target.value)}
              />
            </label>
          )}
          <label className={styles.dateToggle}>
            <input
              type="checkbox"
              checked={!showMark}
              onChange={(event) => onShowMarkChange?.(!event.target.checked)}
            />
            <span className={styles.checkmark} aria-hidden="true" />
            <span>{boothCopy.hideBrandMarkLabel}</span>
          </label>
        </div>
      </div>
    </section>
  );
}
