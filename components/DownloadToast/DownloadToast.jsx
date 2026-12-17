'use client';

import { useEffect } from 'react';
import Icon from '@/components/Icon/Icon';
import styles from './DownloadToast.module.scss';

export default function DownloadToast({ message, githubLabel, githubHref, duration, onClose }) {
  useEffect(() => {
    const timeout = window.setTimeout(onClose, duration);
    return () => window.clearTimeout(timeout);
  }, [duration, onClose]);

  return (
    <aside className={styles.toast} role="status" aria-live="polite">
      <span className={styles.lock}>
        <Icon name="check" size={16} />
      </span>
      <p>{message}</p>
      <a href={githubHref} target="_blank" rel="noreferrer">
        {githubLabel}
      </a>
      <button type="button" onClick={onClose} aria-label="Dismiss message">
        <Icon name="close" size={15} />
      </button>
    </aside>
  );
}
