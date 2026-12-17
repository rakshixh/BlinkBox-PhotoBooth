'use client';

import styles from './CaptureControls.module.scss';
import { boothCopy, getRequiredPhotoCount } from '@/data/data';
import Icon from '@/components/Icon/Icon';
import ExportActions from '@/components/ExportActions/ExportActions';
import { useEffect, useRef, useState } from 'react';
import { renderLiveLook } from '@/lib/booth/looks/renderLook';

export default function CaptureControls({
  mode,
  setMode,
  format,
  storyFormat,
  videoRef,
  cameraReady,
  busy,
  countdown,
  countdownDuration,
  setCountdownDuration,
  onUpload,
  onDropFiles,
  uploadError,
  onStartCapture,
  onDownload,
  onShare,
  downloadLabel,
  canDownload,
  cameraError,
  cameraCount,
  mirrorCamera,
  setMirrorCamera,
  switchCamera,
  flashActive,
  soundEnabled,
  setShutterSound,
  filter,
  lookIntensity = 1,
  isPanelActive = true,
}) {
  const liveCanvasRef = useRef(null);
  const [liveLookReady, setLiveLookReady] = useState(false);
  const photoCount = getRequiredPhotoCount(format, storyFormat);
  const countLabel = photoCount === 1 ? 'one photo' : `${photoCount} photos`;

  useEffect(() => {
    if (mode !== 'camera' || !cameraReady || !isPanelActive) {
      setLiveLookReady(false);
      return undefined;
    }
    let active = true;
    let drawing = false;
    let lastDraw = 0;
    let frameRequest;
    const draw = async (time) => {
      if (!active) return;
      frameRequest = window.requestAnimationFrame(draw);
      if (drawing || time - lastDraw < 120 || !videoRef.current || videoRef.current.readyState < 2)
        return;
      drawing = true;
      lastDraw = time;
      let bitmap;
      try {
        bitmap = await renderLiveLook({
          video: videoRef.current,
          look: filter,
          width: 480,
          height: 360,
          intensity: lookIntensity,
          mirror: mirrorCamera,
        });
        if (!active || !bitmap || !liveCanvasRef.current) return;
        const canvas = liveCanvasRef.current;
        if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
          canvas.width = bitmap.width;
          canvas.height = bitmap.height;
        }
        canvas.getContext('2d', { alpha: false, colorSpace: 'srgb' }).drawImage(bitmap, 0, 0);
        setLiveLookReady(true);
      } catch {
        // The unfiltered camera remains visible if a device cannot render live looks.
      } finally {
        bitmap?.close?.();
        drawing = false;
      }
    };
    frameRequest = window.requestAnimationFrame(draw);
    return () => {
      active = false;
      window.cancelAnimationFrame(frameRequest);
    };
  }, [cameraReady, filter, isPanelActive, lookIntensity, mirrorCamera, mode, videoRef]);

  const handleDrop = (event) => {
    event.preventDefault();
    onDropFiles?.(event.dataTransfer.files);
  };

  return (
    <section className={styles.controls} aria-label={boothCopy.controlsLabel}>
      <div className={styles.sourceTabs} role="tablist" aria-label={boothCopy.sourceTabsLabel}>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'upload'}
          className={mode === 'upload' ? styles.activeTab : ''}
          onClick={() => setMode('upload')}
        >
          <span>
            <Icon name="upload" />
          </span>
          {photoCount === 1 ? boothCopy.uploadTabLabel : `UPLOAD ${photoCount} PHOTOS`}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'camera'}
          className={mode === 'camera' ? styles.activeTab : ''}
          onClick={() => setMode('camera')}
        >
          <span>
            <Icon name="camera" />
          </span>
          {photoCount === 1 ? boothCopy.cameraSinglePhotoLabel : `TAKE ${photoCount} PHOTOS`}
        </button>
      </div>

      {mode === 'upload' ? (
        <label
          className={styles.uploadBox}
          onDragOver={(event) => event.preventDefault()}
          onDrop={handleDrop}
        >
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp,.heic,.heif"
            multiple={photoCount > 1}
            onChange={onUpload}
            aria-describedby="upload-help upload-formats"
          />
          <span className={styles.uploadIcon}>
            <Icon name="upload" size={23} />
          </span>
          <span className={styles.uploadTitle}>
            {photoCount === 1 ? boothCopy.uploadSingleLabel : `Choose up to ${photoCount} photos`}
          </span>
          <span className={styles.uploadHint} id="upload-help">
            {photoCount === 1
              ? boothCopy.uploadHintSingle
              : `Add any number of photos up to ${photoCount}. They fill the next empty frames, and you can replace one at any time.`}
          </span>
          <span className={styles.fileTypes} id="upload-formats">
            JPG, PNG OR WEBP · {countLabel.toUpperCase()} MAX · DROP HERE
          </span>
          {uploadError && (
            <span className={styles.uploadError} id="upload-error" role="alert">
              {uploadError}
            </span>
          )}
        </label>
      ) : (
        <div className={styles.cameraBox}>
          <div className={styles.cameraView}>
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              aria-label={boothCopy.cameraPreviewLabel}
              style={{ transform: mirrorCamera ? 'scaleX(-1)' : 'none' }}
            />
            <canvas
              ref={liveCanvasRef}
              className={styles.liveLookCanvas}
              aria-hidden={!liveLookReady}
              role={liveLookReady ? 'img' : undefined}
              aria-label={
                liveLookReady
                  ? `${boothCopy.cameraPreviewLabel} with ${filter?.name ?? 'Booth Sepia'}`
                  : undefined
              }
              style={{ opacity: liveLookReady ? 1 : 0 }}
            />
            {!cameraReady && (
              <div className={styles.cameraPlaceholder}>
                <span>
                  <Icon name="camera" size={34} />
                </span>
                <b>{boothCopy.cameraPreviewTitle}</b>
                <small>{boothCopy.cameraPermissionHint}</small>
              </div>
            )}
            {countdown !== null && (
              <div className={styles.countdown} aria-live="assertive" aria-atomic="true">
                {countdown === 'pose' ? 'POSE!' : countdown}
              </div>
            )}
            {cameraError && (
              <div className={styles.cameraError} role="alert">
                {cameraError}
              </div>
            )}
          </div>
          <div className={styles.cameraOptions}>
            <label>
              <span>Countdown</span>
              <select
                value={countdownDuration}
                disabled={busy}
                onChange={(event) => setCountdownDuration(Number(event.target.value))}
              >
                <option value="3">3 seconds</option>
                <option value="5">5 seconds</option>
                <option value="10">10 seconds</option>
              </select>
            </label>
            <label className={styles.toggleOption}>
              <input
                type="checkbox"
                checked={mirrorCamera}
                onChange={(event) => setMirrorCamera(event.target.checked)}
              />
              <span>{boothCopy.mirrorCameraLabel}</span>
            </label>
            {cameraCount > 1 && (
              <button
                type="button"
                className={styles.cameraOptionButton}
                onClick={switchCamera}
                disabled={busy}
              >
                <Icon name="camera" size={16} /> {boothCopy.switchCameraLabel}
              </button>
            )}
            <label className={styles.toggleOption}>
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(event) => setShutterSound(event.target.checked)}
              />
              <span>{boothCopy.flashPreferenceLabel}</span>
            </label>
          </div>
          <p>
            {photoCount === 1
              ? boothCopy.cameraSingleHint
              : `We’ll take ${photoCount} photos in sequence. You can keep the frames if the session is interrupted.`}
          </p>
          <button
            className={styles.captureButton}
            type="button"
            disabled={!cameraReady || busy}
            onClick={onStartCapture}
          >
            <span className={styles.shutter} />
            {busy
              ? boothCopy.cameraBusyLabel
              : canDownload
                ? boothCopy.retakeLabel
                : photoCount === 1
                  ? boothCopy.captureSingleLabel
                  : `Start ${photoCount}-photo session`}
          </button>
        </div>
      )}

      {flashActive && <div className={styles.screenFlash} aria-hidden="true" />}

      <ExportActions
        onDownload={onDownload}
        onShare={onShare}
        downloadLabel={downloadLabel}
        canDownload={canDownload}
        busy={busy}
      />
    </section>
  );
}
