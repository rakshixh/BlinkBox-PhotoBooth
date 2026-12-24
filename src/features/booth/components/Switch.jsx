import styles from './Panels.module.scss';

export default function Switch({ isOn, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      className={styles.switch}
      onClick={() => onChange(!isOn)}
    >
      <i aria-hidden="true" />
      {label}
    </button>
  );
}
