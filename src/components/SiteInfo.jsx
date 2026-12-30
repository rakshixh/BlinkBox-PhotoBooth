import { site } from '@/config/site';
import styles from './SiteInfo.module.scss';

const steps = [
  ['Pick a print', 'Strips of three or four, instant prints, mini prints, and stories.'],
  ['Add your photos', 'Choose them from your device or strike a pose for the camera.'],
  ['Develop a look', 'Twenty-four film, glow and darkroom looks, shown on your own photo.'],
];

/** Rendered on the server. Hidden on phones and in the installed app, where the booth fills the screen. */
export default function SiteInfo() {
  return (
    <footer className={styles.info}>
      <h2>A photobooth that fits in a browser tab</h2>
      <ol>
        {steps.map(([title, text]) => (
          <li key={title}>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
      <p className={styles.legal}>
        Photos are developed on your device and never uploaded. BlinkBox is free and{' '}
        <a href={site.repository}>open source</a>.
      </p>
    </footer>
  );
}
