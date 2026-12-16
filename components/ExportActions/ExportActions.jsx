'use client';

import Icon from '@/components/Icon/Icon';
import { boothCopy } from '@/data/data';
import styles from './ExportActions.module.scss';

export default function ExportActions({
  onDownload,
  onShare,
  downloadLabel,
  canDownload,
  busy,
  variant = 'standard',
}) {
  return (
    <div className={`${styles.row} ${styles[variant] ?? ''}`}>
      <div className={styles.buttons}>
        <button className={`${styles.button} ${styles.save}`} type="button" disabled={!canDownload || busy} onClick={onDownload}>
          <span className={styles.icon}><Icon name="download" /></span>
          <span>{downloadLabel || boothCopy.downloadLabel}</span>
        </button>
        <button className={`${styles.button} ${styles.share}`} type="button" disabled={!canDownload || busy} onClick={onShare}>
          <span className={styles.icon}><Icon name="share" /></span>
          <span>{boothCopy.shareLabel}</span>
        </button>
      </div>
      <span className={styles.privacy}>
        <span className={styles.privacyIcon} aria-hidden="true"><Icon name="lock" size={14} /></span>
        <span>{boothCopy.privacyNote}</span>
      </span>
    </div>
  );
}
