import BrandMark from './BrandMark';
import styles from './Notice.module.scss';

/** A full-page message, used by the error and not-found pages. */
export default function Notice({ title, text, children }) {
  return (
    <main className={styles.notice}>
      <BrandMark size={72} />
      <h1>{title}</h1>
      <p>{text}</p>
      {children}
    </main>
  );
}
