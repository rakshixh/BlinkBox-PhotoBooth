import Icon from '@/components/Icon';
import { lookGroups, looks } from '@/engine/looks/catalog';
import PhotoThumbnail from './PhotoThumbnail';
import styles from './Panels.module.scss';
import sample from './look-sample.jpg';

const looksById = new Map(looks.map((look) => [look.id, look]));

export default function LooksPanel({ photo, lookId, intensity, onChange, onShuffle }) {
  const hasEffect = Boolean(looksById.get(lookId).params);
  return (
    <>
      <div className={styles.strength}>
        <label>
          Strength
          <input
            type="range"
            min="0"
            max="100"
            value={Math.round(intensity * 100)}
            disabled={!hasEffect}
            onChange={(event) => onChange({ intensity: Number(event.target.value) / 100 })}
          />
        </label>
        <button type="button" onClick={onShuffle} disabled={!hasEffect}>
          <Icon name="dice" size={18} />
          New grain
        </button>
      </div>
      {lookGroups.map(({ name, ids }) => (
        <section key={name} className={styles.group}>
          <h2>{name}</h2>
          <div className={styles.looks}>
            {ids.map((id) => {
              const look = looksById.get(id);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={lookId === id}
                  title={look.note}
                  onClick={() => onChange({ lookId: id })}
                >
                  <PhotoThumbnail look={look} source={photo?.url ?? sample.src} />
                  {look.name}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
