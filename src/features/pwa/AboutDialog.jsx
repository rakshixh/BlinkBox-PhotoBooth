import BrandMark from '@/components/BrandMark';
import Icon from '@/components/Icon';
import { site } from '@/config/site';
import styles from './AboutDialog.module.scss';
import { useInstall } from './useInstall';

const help = {
  apple: 'In Safari, tap Share, then Add to Home Screen.',
  manual: 'Open your browser menu and choose Install app or Add to Home screen.',
  installed: 'BlinkBox is installed and works without a connection.',
};

export default function AboutDialog({ ref }) {
  const { status, install } = useInstall();
  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby="about-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
    >
      <form method="dialog" className={styles.body}>
        <button className={styles.close} aria-label="Close">
          <Icon name="close" />
        </button>
        <BrandMark size={64} />
        <h2 id="about-title">Your pocket photobooth</h2>
        <p>
          Every photo is developed right here on your device. There is no upload, no account, and no
          tracking.
        </p>
        <h3>Keep it on your home screen</h3>
        {status === 'ready' ? (
          <button type="button" className={styles.install} onClick={install}>
            <Icon name="install" />
            Install BlinkBox
          </button>
        ) : (
          <p>{help[status]}</p>
        )}
        <a href={site.repository} target="_blank" rel="noopener noreferrer">
          See the code on GitHub
        </a>
      </form>
    </dialog>
  );
}
