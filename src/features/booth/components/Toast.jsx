import { useEffect } from 'react';
import Icon from '@/components/Icon';
import styles from './Toast.module.scss';

const VISIBLE_MS = 6000;

export default function Toast({ toast, onClose }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(onClose, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast, onClose]);

  return (
    <div className={styles.region} role="status">
      {toast && (
        <p className={styles.toast} key={toast.id}>
          {toast.text}
          <button type="button" onClick={onClose} aria-label="Dismiss message">
            <Icon name="close" size={18} />
          </button>
        </p>
      )}
    </div>
  );
}
