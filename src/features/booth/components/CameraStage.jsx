import { useRef } from 'react';
import { getPrintLayout } from '@/engine/compose';
import { useLiveLook } from '../hooks/useLiveLook';
import styles from './Stage.module.scss';

function getFrameRatio(print, slot) {
  if (print.template === 'single') return 4 / 5;
  const layout = getPrintLayout(
    print.template === 'story' ? { ...print, template: print.storyPrint } : print,
  );
  const { width, height } = layout.photos[Math.max(0, slot)] ?? layout.photos[0];
  return width / height;
}

/** The live camera, cropped to the frame being filled and shown through the chosen look. */
export default function CameraStage({ camera, videoRef, session, print, slot }) {
  const canvasRef = useRef(null);
  const ratio = getFrameRatio(print, slot);
  const isLive = useLiveLook({
    videoRef,
    canvasRef,
    look: print.look,
    intensity: print.intensity,
    isMirrored: camera.isMirrored,
    ratio,
    isReady: camera.status === 'ready',
  });

  return (
    <div className={styles.camera} style={{ '--ratio': ratio }}>
      <video
        ref={videoRef}
        muted
        playsInline
        aria-label="Live camera"
        data-mirrored={camera.isMirrored}
      />
      <canvas ref={canvasRef} data-live={isLive} aria-hidden="true" />
      {session && (
        <span className={styles.shot}>
          Photo {session.slot + 1} of {print.photos.length}
        </span>
      )}
      {session?.count && (
        <span className={styles.count} key={session.count} aria-hidden="true">
          {session.count}
        </span>
      )}
      {camera.status === 'starting' && <p className={styles.cameraNote}>Starting the camera…</p>}
      {camera.status === 'error' && (
        <div className={styles.cameraNote} role="alert">
          <p>{camera.error}</p>
          <button type="button" onClick={camera.retry}>
            Try again
          </button>
        </div>
      )}
      {session?.isFlashing && <div className={styles.flash} aria-hidden="true" />}
    </div>
  );
}
