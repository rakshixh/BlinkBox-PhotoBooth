import styles from './FilterGallery.module.scss';

export default function LookThumbnail({ look }) {
  return <span className={styles.thumbnail} data-look={look.id} aria-hidden="true" />;
}
