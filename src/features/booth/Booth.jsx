'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AboutDialog from '@/features/pwa/AboutDialog';
import { useServiceWorker } from '@/features/pwa/useServiceWorker';
import { backgrounds } from '@/config/backgrounds';
import { captionStyles } from '@/config/captionStyles';
import { getPhotoCount, prints } from '@/config/prints';
import { warmUp } from '@/engine/looks/client';
import { DEFAULT_LOOK_ID, looks } from '@/engine/looks/catalog';
import styles from './Booth.module.scss';
import CameraStage from './components/CameraStage';
import LayoutPanel from './components/LayoutPanel';
import LooksPanel from './components/LooksPanel';
import PhotosPanel from './components/PhotosPanel';
import PrintPanel from './components/PrintPanel';
import PrintPreview from './components/PrintPreview';
import TabBar from './components/TabBar';
import Toast from './components/Toast';
import TopBar from './components/TopBar';
import { formatPrintDate } from './dates';
import { useIsHydrated, useStoredFlag } from './hooks/useBrowserState';
import { useCamera } from './hooks/useCamera';
import { useCaptureSession } from './hooks/useCaptureSession';
import { usePhotos } from './hooks/usePhotos';
import { useSavePrint } from './hooks/useSavePrint';

const initialDesign = {
  printId: 'strip',
  storyPrint: 'instant',
  lookId: DEFAULT_LOOK_ID,
  intensity: 1,
  seed: 1,
  backgroundId: backgrounds[0].id,
  caption: '',
  hasDate: true,
  date: '',
  captionStyleId: captionStyles[0].id,
  showMark: true,
};

const byId = (items, id) => items.find((item) => item.id === id);

export default function Booth() {
  const [design, setDesign] = useState(initialDesign);
  const [tab, setTab] = useState('photos');
  const [selected, setSelected] = useState(null);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [seconds, setSeconds] = useState(3);
  const [hasSound, setHasSound] = useStoredFlag('blinkbox-shutter-sound');
  const [toast, setToast] = useState(null);
  const isHydrated = useIsHydrated();
  const aboutRef = useRef(null);
  const pickerRef = useRef(null);
  const pickerSlotRef = useRef(null);
  const hasSeenLooksRef = useRef(false);

  const updateDesign = useCallback(
    (changes) => setDesign((current) => ({ ...current, ...changes })),
    [],
  );
  const showMessage = useCallback((text) => setToast({ text, id: Date.now() }), []);
  const closeToast = useCallback(() => setToast(null), []);

  useServiceWorker();
  useEffect(() => warmUp(), []);

  const photoCount = getPhotoCount(design.printId, design.storyPrint);
  const { slots, addFiles, setPhoto, setCrop, remove, swap } = usePhotos(photoCount, showMessage);
  const photos = useMemo(() => slots.slice(0, photoCount), [slots, photoCount]);
  const missing = photos.filter((photo) => !photo).length;
  const hasPhotos = missing < photoCount;

  // Warn before a refresh or closed tab throws away photos that only exist on this page.
  useEffect(() => {
    if (!hasPhotos) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasPhotos]);

  const look = byId(looks, design.lookId);
  const print = useMemo(
    () => ({
      template: byId(prints, design.printId).template,
      storyPrint: design.storyPrint,
      photos,
      look: byId(looks, design.lookId),
      intensity: design.intensity,
      seed: design.seed,
      background: byId(backgrounds, design.backgroundId),
      caption: design.caption,
      captionStyle: byId(captionStyles, design.captionStyleId),
      dateText: design.hasDate && isHydrated ? formatPrintDate(design.date) : '',
      showMark: design.showMark,
    }),
    [design, isHydrated, photos],
  );

  const { busyAction, save, share } = useSavePrint({
    print,
    printId: design.printId,
    onMessage: showMessage,
  });
  const whenComplete = (action) => () => {
    if (missing === 0) {
      void action();
      return;
    }
    setTab('photos');
    showMessage(`Add ${missing} more ${missing === 1 ? 'photo' : 'photos'} first.`);
  };

  const goToLooks = useCallback(() => {
    if (hasSeenLooksRef.current) return;
    hasSeenLooksRef.current = true;
    setTab('looks');
  }, []);

  const { videoRef, ...camera } = useCamera(isCameraOn);
  const capture = useCaptureSession({
    takePhoto: camera.takePhoto,
    onPhoto: setPhoto,
    onFinish: () => {
      setIsCameraOn(false);
      goToLooks();
    },
    onError: showMessage,
  });
  const isCapturing = Boolean(capture.session);

  const handleFiles = useCallback(
    async (files, slot = null) => {
      const added = await addFiles(files, slot);
      if (!added) return;
      setIsCameraOn(false);
      setSelected(null);
      // The first complete print moves on to the looks, which is the natural next step.
      if (files.length >= missing) goToLooks();
    },
    [addFiles, goToLooks, missing],
  );

  const handlePicked = (event) => {
    const files = Array.from(event.target.files);
    event.target.value = '';
    void handleFiles(files, pickerSlotRef.current);
  };
  const pickPhotos = useCallback((slot = null) => {
    pickerSlotRef.current = slot;
    pickerRef.current.multiple = slot === null;
    pickerRef.current.click();
  }, []);

  useEffect(() => {
    const paste = (event) => {
      const files = event.clipboardData?.files;
      if (files?.length) void handleFiles(files);
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, [handleFiles]);

  const startCapture = () => {
    const slotIds = photos.map((_, index) => index);
    const empty = slotIds.filter((index) => !photos[index]);
    const wanted = selected !== null ? [selected] : empty.length > 0 ? empty : slotIds;
    setSelected(null);
    void capture.start(wanted, { seconds, hasSound });
  };
  const toggleCamera = (next) => {
    capture.stop();
    setIsCameraOn(next);
  };
  const changePrint = (changes) => {
    capture.stop();
    setSelected(null);
    updateDesign(changes);
  };
  const changeTab = (next) => {
    if (next !== 'photos' && isCameraOn) toggleCamera(false);
    if (next === 'looks') hasSeenLooksRef.current = true;
    setTab(next);
  };

  const panels = {
    layout: <LayoutPanel design={design} onChange={changePrint} />,
    photos: (
      <PhotosPanel
        photos={photos}
        selected={selected}
        onSelect={setSelected}
        onPick={pickPhotos}
        isCameraOn={isCameraOn}
        onToggleCamera={toggleCamera}
        camera={camera}
        isCapturing={isCapturing}
        onCapture={startCapture}
        onStop={capture.stop}
        seconds={seconds}
        onSecondsChange={setSeconds}
        hasSound={hasSound}
        onSoundChange={setHasSound}
      />
    ),
    looks: (
      <LooksPanel
        photo={photos[selected] ?? photos.find(Boolean)}
        lookId={design.lookId}
        intensity={design.intensity}
        onChange={updateDesign}
        onShuffle={() => updateDesign({ seed: design.seed + 1 })}
      />
    ),
    print: (
      <PrintPanel
        design={design}
        onChange={updateDesign}
        onChooseLayout={() => changeTab('layout')}
      />
    ),
  };

  return (
    <section
      className={styles.booth}
      aria-label="Photobooth"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        if (!isCapturing) void handleFiles(event.dataTransfer.files);
      }}
    >
      <TopBar
        onAbout={() => aboutRef.current.showModal()}
        onSave={whenComplete(save)}
        onShare={whenComplete(share)}
        busyAction={busyAction}
        isReady={missing === 0}
      />
      <div className={styles.stage}>
        {isCameraOn ? (
          <CameraStage
            camera={camera}
            videoRef={videoRef}
            session={capture.session}
            print={print}
            slot={capture.session?.slot ?? photos.findIndex((photo) => !photo)}
          />
        ) : (
          <PrintPreview
            print={print}
            selected={selected}
            onSelect={setSelected}
            onPick={pickPhotos}
            onCrop={setCrop}
            onSwap={swap}
            onRemove={remove}
            onError={showMessage}
          />
        )}
        <Toast toast={toast} onClose={closeToast} />
      </div>
      <TabBar tab={tab} onChange={changeTab} isDisabled={isCapturing} />
      <div
        className={styles.panel}
        key={tab}
        id="booth-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        tabIndex={-1}
      >
        {panels[tab]}
      </div>
      <input
        ref={pickerRef}
        type="file"
        multiple
        hidden
        accept="image/*,.heic,.heif"
        onChange={handlePicked}
        aria-label="Choose photos"
      />
      <AboutDialog ref={aboutRef} />
      <span className="visually-hidden" aria-live="polite">
        {isCapturing && capture.session.count ? capture.session.count : ''}
        {look.name} look selected
      </span>
    </section>
  );
}
