import Image from 'next/image';
import styles from './FilterGallery.module.scss';

export default function LookThumbnail({ look }) {
  return (
    <>
      <Image
        src="/look-cover.svg"
        alt=""
        width={200}
        height={128}
        className={styles.thumbnail}
      />
      <span className={styles.coverLabel}>{look.coverLabel}</span>
    </>
  );
}
