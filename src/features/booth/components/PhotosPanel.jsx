import Icon from '@/components/Icon';
import { DEFAULT_LOOK_ID, looks } from '@/engine/looks/catalog';
import PhotoThumbnail from './PhotoThumbnail';
import styles from './Panels.module.scss';
import Switch from './Switch';

const originalLook = looks.find(({ id }) => id === DEFAULT_LOOK_ID);
const TIMERS = [3, 5, 10];

export default function PhotosPanel({
  photos,
  selected,
  onSelect,
  onPick,
  isCameraOn,
  onToggleCamera,
  camera,
  isCapturing,
  onCapture,
  onStop,
  seconds,
  onSecondsChange,
  hasSound,
  onSoundChange,
}) {
  const empty = photos.filter((photo) => !photo).length;
  const shots = selected !== null ? 1 : empty || photos.length;

  if (isCameraOn)
    return (
      <>
        <div className={styles.actions}>
          {isCapturing ? (
            <button type="button" className={styles.primary} onClick={onStop}>
              <Icon name="close" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              className={styles.primary}
              disabled={camera.status !== 'ready'}
              onClick={onCapture}
            >
              <Icon name="camera" />
              {shots === 1 ? 'Take photo' : `Take ${shots} photos`}
            </button>
          )}
          <button type="button" onClick={() => onToggleCamera(false)} disabled={isCapturing}>
            Close camera
          </button>
        </div>
        <fieldset className={styles.choices} disabled={isCapturing}>
          <legend>Countdown</legend>
          {TIMERS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={seconds === value}
              onClick={() => onSecondsChange(value)}
            >
              {value} sec
            </button>
          ))}
        </fieldset>
        <div className={styles.switches}>
          <Switch isOn={camera.isMirrored} onChange={camera.setIsMirrored} label="Mirror" />
          <Switch isOn={hasSound} onChange={onSoundChange} label="Shutter sound" />
          {camera.canSwitch && (
            <button type="button" onClick={camera.switchCamera} disabled={isCapturing}>
              <Icon name="replace" size={18} />
              Flip camera
            </button>
          )}
        </div>
      </>
    );

  return (
    <>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => onPick()}>
          <Icon name="upload" />
          {photos.length === 1 ? 'Choose a photo' : 'Choose photos'}
        </button>
        <button type="button" className={styles.secondary} onClick={() => onToggleCamera(true)}>
          <Icon name="camera" />
          Use camera
        </button>
      </div>
      <div className={styles.slots}>
        {photos.map((photo, index) => (
          <button
            key={index}
            type="button"
            aria-pressed={Boolean(photo) && selected === index}
            aria-label={photo ? `Edit photo ${index + 1}` : `Add photo ${index + 1}`}
            onClick={() => (photo ? onSelect(selected === index ? null : index) : onPick(index))}
          >
            {photo ? (
              <PhotoThumbnail look={originalLook} source={photo.url} />
            ) : (
              <Icon name="plus" size={26} />
            )}
          </button>
        ))}
      </div>
      <p className={styles.note}>
        Your photos stay on this device. Nothing is uploaded.
        <span className={styles.desktopOnly}>
          {' '}
          You can also drop or paste photos anywhere here.
        </span>
      </p>
    </>
  );
}
