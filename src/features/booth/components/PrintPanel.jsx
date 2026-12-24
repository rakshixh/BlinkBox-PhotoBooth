import { backgrounds } from '@/config/backgrounds';
import { CAPTION_LIMIT, captionStyles } from '@/config/captionStyles';
import { getToday } from '../dates';
import BackgroundSwatch from './BackgroundSwatch';
import styles from './Panels.module.scss';
import Switch from './Switch';

export default function PrintPanel({ design, onChange, onChooseLayout }) {
  if (design.printId === 'photo')
    return (
      <div className={styles.blank}>
        <p>This layout is just the photo, so there is no paper to decorate.</p>
        <button type="button" className={styles.primary} onClick={onChooseLayout}>
          Pick a framed layout
        </button>
      </div>
    );

  return (
    <>
      <section className={styles.group}>
        <h2 id="caption-heading">Caption</h2>
        <input
          className={styles.text}
          type="text"
          aria-labelledby="caption-heading"
          placeholder="Names, a date, an inside joke…"
          maxLength={CAPTION_LIMIT}
          value={design.caption}
          onChange={(event) => onChange({ caption: event.target.value })}
        />
        <div className={styles.choices} role="group" aria-label="Lettering">
          {captionStyles.map(({ id, name, fontFamily, fontStyle, weight }) => (
            <button
              key={id}
              type="button"
              aria-pressed={design.captionStyleId === id}
              style={{ fontFamily, fontStyle, fontWeight: weight }}
              onClick={() => onChange({ captionStyleId: id })}
            >
              {name}
            </button>
          ))}
        </div>
        <div className={styles.switches}>
          <Switch
            isOn={design.hasDate}
            onChange={(hasDate) => onChange({ hasDate })}
            label="Date"
          />
          {design.hasDate && (
            <input
              className={styles.date}
              type="date"
              aria-label="Date on print"
              value={design.date || getToday()}
              onChange={(event) => onChange({ date: event.target.value })}
            />
          )}
          <Switch
            isOn={design.showMark}
            onChange={(showMark) => onChange({ showMark })}
            label="BlinkBox mark"
          />
        </div>
      </section>
      <section className={styles.group}>
        <h2>Paper</h2>
        <div className={styles.papers}>
          {backgrounds.map((background) => (
            <button
              key={background.id}
              type="button"
              aria-pressed={design.backgroundId === background.id}
              onClick={() => onChange({ backgroundId: background.id })}
            >
              <BackgroundSwatch background={background} />
              {background.name}
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
