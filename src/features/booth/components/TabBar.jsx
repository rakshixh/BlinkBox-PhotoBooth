import Icon from '@/components/Icon';
import styles from './TabBar.module.scss';

const tabs = [
  { id: 'layout', name: 'Layout' },
  { id: 'photos', name: 'Photos' },
  { id: 'looks', name: 'Looks' },
  { id: 'print', name: 'Print' },
];

export default function TabBar({ tab, onChange, isDisabled }) {
  const handleKeyDown = (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const index = tabs.findIndex(({ id }) => id === tab);
    const next = tabs[(index + step + tabs.length) % tabs.length].id;
    onChange(next);
    document.getElementById(`tab-${next}`).focus();
  };

  return (
    <div
      className={styles.tabs}
      role="tablist"
      aria-label="Editing steps"
      onKeyDown={handleKeyDown}
    >
      {tabs.map(({ id, name }) => (
        <button
          key={id}
          id={`tab-${id}`}
          type="button"
          role="tab"
          aria-selected={tab === id}
          aria-controls="booth-panel"
          tabIndex={tab === id ? 0 : -1}
          disabled={isDisabled}
          onClick={() => onChange(id)}
        >
          <Icon name={id} size={22} />
          {name}
        </button>
      ))}
    </div>
  );
}
