import BrandMark from '@/components/BrandMark';
import Icon from '@/components/Icon';
import styles from './TopBar.module.scss';

export default function TopBar({ onAbout, onSave, onShare, busyAction, isReady }) {
  return (
    <header className={styles.bar}>
      <h1 className={styles.brand}>
        <BrandMark />
        BlinkBox
      </h1>
      <button
        type="button"
        className={styles.icon}
        onClick={onAbout}
        aria-label="About and install"
      >
        <Icon name="info" />
      </button>
      <button
        type="button"
        className={styles.icon}
        onClick={onShare}
        disabled={Boolean(busyAction)}
        aria-label="Share print"
      >
        <Icon name="share" />
      </button>
      <button
        type="button"
        className={styles.save}
        onClick={onSave}
        disabled={Boolean(busyAction)}
        data-ready={isReady}
      >
        <Icon name="save" />
        {busyAction ? 'Making…' : 'Save'}
      </button>
    </header>
  );
}
