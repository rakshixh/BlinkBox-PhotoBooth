import { prints, storyPrints } from '@/config/prints';
import styles from './Panels.module.scss';

const frames = { strip: 3, strip4: 4, polaroid: 1, mini: 1, story: 1, photo: 1 };

export default function LayoutPanel({ design, onChange }) {
  return (
    <>
      <div className={styles.layouts}>
        {prints.map(({ id, name, detail }) => (
          <button
            key={id}
            type="button"
            className={styles.layout}
            aria-pressed={design.printId === id}
            onClick={() => onChange({ printId: id })}
          >
            <span className={styles.sketch} data-print={id} aria-hidden="true">
              {Array.from({ length: frames[id] }, (_, index) => (
                <i key={index} />
              ))}
            </span>
            <b>{name}</b>
            <small>{detail}</small>
          </button>
        ))}
      </div>
      {design.printId === 'story' && (
        <fieldset className={styles.choices}>
          <legend>Print on the story</legend>
          {storyPrints.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              aria-pressed={design.storyPrint === id}
              onClick={() => onChange({ storyPrint: id })}
            >
              {name}
            </button>
          ))}
        </fieldset>
      )}
    </>
  );
}
