'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BoothHeader from '@/components/BoothHeader/BoothHeader';
import BoothArtifact from '@/components/BoothArtifact/BoothArtifact';
import StripPreview from '@/components/StripPreview/StripPreview';
import CaptureControls from '@/components/CaptureControls/CaptureControls';
import FilterGallery from '@/components/FilterGallery/FilterGallery';
import FormatPicker from '@/components/FormatPicker/FormatPicker';
import DownloadToast from '@/components/DownloadToast/DownloadToast';
import ExportActions from '@/components/ExportActions/ExportActions';
import Icon from '@/components/Icon/Icon';
import { usePhotoBoothSession } from '@/hooks/usePhotoBoothSession';
import { useOfflineAppCache } from '@/hooks/useOfflineAppCache';
import styles from './PhotoBooth.module.scss';
import { backgrounds, boothCopy, captionStyles, filters } from '@/data/data';
import { DEFAULT_LOOKS } from '@/lib/booth/looks';
import { exportKeepsake } from '@/lib/booth/export';
import { canShareKeepsake, createKeepsakeFile, saveKeepsake, shareKeepsake } from '@/lib/downloadCanvas';
import { boothStampFont, classicCaptionFont, handwrittenFont, typewriterFont, vhsDisplayFont } from '@/app/fonts';

const BackdropPicker = dynamic(() => import('@/components/BackdropPicker/BackdropPicker'));
const StripCustomization = dynamic(() => import('@/components/StripCustomization/StripCustomization'));

const formatLookDefault = (format, storyFormat) => {
  if (format === 'story') return storyFormat === 'strip' ? DEFAULT_LOOKS.strip : DEFAULT_LOOKS.polaroid;
  if (format === 'polaroid' || format === 'mini') return DEFAULT_LOOKS.polaroid;
  if (format === 'photo') return 'original';
  return DEFAULT_LOOKS.strip;
};
const captionFontFamilies = {
  typewriter: typewriterFont.style.fontFamily,
  handwritten: handwrittenFont.style.fontFamily,
  'classic-serif': classicCaptionFont.style.fontFamily,
  'booth-stamp': boothStampFont.style.fontFamily,
};

export default function PhotoBooth() {
  const [format, setFormat] = useState('strip');
  const [mobilePanel, setMobilePanel] = useState('capture');
  const mobileEditorContentRef = useRef(null);
  const [storyFormat, setStoryFormat] = useState('polaroid');
  const [selectedFilter, setSelectedFilter] = useState(() => filters.find((look) => look.id === DEFAULT_LOOKS.strip) ?? filters[0]);
  const [selectedBackdrop, setSelectedBackdrop] = useState(backgrounds[0]);
  const [caption, setCaption] = useState(boothCopy.defaultCaption);
  const [includeDate, setIncludeDate] = useState(true);
  const [selectedCaptionStyle, setSelectedCaptionStyle] = useState(captionStyles[0]);
  const [lookIntensity, setLookIntensity] = useState(1);
  const [sessionSeed, setSessionSeed] = useState(1);
  const [crops, setCrops] = useState({});
  const [dateStampOverrides, setDateStampOverrides] = useState({});
  const [showMark, setShowMark] = useState(true);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastDismissed, setToastDismissed] = useState(false);
  const [exportError, setExportError] = useState('');
  const exportCacheRef = useRef(null);
  const dismissToast = useCallback(() => {
    setToastVisible(false);
    setToastDismissed(true);
  }, []);
  const session = usePhotoBoothSession({ format, onFormatChange: setFormat, storyFormat });
  const {
    mode,
    images,
    activeIndex,
    setActiveIndex,
    cameraReady,
    cameraError,
    uploadError,
    countdown,
    countdownDuration,
    setCountdownDuration,
    busy,
    videoRef,
    cameraCount,
    mirrorCamera,
    setMirrorCamera,
    flashActive,
    soundEnabled,
    setShutterSound,
    requiredPhotoCount,
    changeFormat,
    changeStoryFormat,
    changeMode,
    switchCamera,
    handleUpload,
    handleDropFiles,
    moveImage,
    startCapture,
  } = session;

  useOfflineAppCache();

  useEffect(() => {
    if (mobileEditorContentRef.current) mobileEditorContentRef.current.scrollTop = 0;
  }, [mobilePanel]);

  useEffect(() => {
    const nextId = formatLookDefault(format, storyFormat);
    const nextLook = filters.find((look) => look.id === nextId);
    if (nextLook) setSelectedFilter(nextLook);
    setCrops({});
    setDateStampOverrides({});
  }, [format, storyFormat]);

  useEffect(() => {
    setDateStampOverrides({});
  }, [selectedFilter.id]);

  useEffect(() => {
    try {
      const savedLookId = window.localStorage.getItem('blinkbox-last-look');
      const savedLook = filters.find((look) => look.id === savedLookId);
      if (savedLook) setSelectedFilter(savedLook);
    } catch {
      // Keep the format-specific default when storage is unavailable.
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('blinkbox-last-look', selectedFilter.id);
    } catch {
      // The current selection still works for this session.
    }
  }, [selectedFilter]);

  const resolvedCaptionStyle = useMemo(() => ({
    ...selectedCaptionStyle,
    fontFamily: captionFontFamilies[selectedCaptionStyle.id] ?? 'Georgia, serif',
  }), [selectedCaptionStyle]);

  const resolvedLook = useMemo(() => selectedFilter.screenOverlay?.type === 'vhs'
    ? { ...selectedFilter, screenOverlay: { ...selectedFilter.screenOverlay, fontFamily: vhsDisplayFont.style.fontFamily } }
    : selectedFilter, [selectedFilter]);

  const exportOptions = useMemo(() => ({
    templateId: format === 'strip4' ? 'strip-4' : format,
    images,
    look: resolvedLook,
    backdrop: selectedBackdrop,
    caption,
    includeDate,
    captionStyle: resolvedCaptionStyle,
    crops,
    seed: sessionSeed,
    intensity: lookIntensity,
    mirror: false,
    printFormat: storyFormat,
    showMark,
    dateStampOverrides,
  }), [caption, crops, dateStampOverrides, format, images, includeDate, lookIntensity, resolvedCaptionStyle, resolvedLook, selectedBackdrop, sessionSeed, showMark, storyFormat]);

  const getExportFile = async () => {
    const signature = JSON.stringify({
      format,
      images,
      look: selectedFilter.id,
      backdrop: selectedBackdrop.id,
      caption,
      includeDate,
      captionStyle: selectedCaptionStyle.id,
      crops,
      dateStampOverrides,
      sessionSeed,
      lookIntensity,
      storyFormat,
      showMark,
    });
    if (exportCacheRef.current?.signature === signature) return exportCacheRef.current.file;
    const blob = await exportKeepsake(exportOptions);
    const file = createKeepsakeFile(blob, format);
    exportCacheRef.current = { signature, file };
    return file;
  };

  const handleSave = async () => {
    setExportError('');
    try {
      const file = await getExportFile();
      saveKeepsake(file, format);
      if (!toastDismissed) setToastVisible(true);
    } catch {
      setExportError('We couldn’t make that JPEG. Please try again.');
    }
  };

  const handleShare = async () => {
    setExportError('');
    try {
      const file = await getExportFile();
      if (canShareKeepsake(file)) {
        await shareKeepsake(file);
        if (!toastDismissed) setToastVisible(true);
      } else {
        saveKeepsake(file, format);
        setExportError(boothCopy.shareFallbackLabel);
        if (!toastDismissed) setToastVisible(true);
      }
    } catch (error) {
      if (error?.name !== 'AbortError') setExportError('Sharing was interrupted. Your photos remain on this device.');
    }
  };

  const onCropChange = (index, crop) => setCrops((current) => ({ ...current, [index]: crop }));
  const onDateStampChange = (index, enabled) => setDateStampOverrides((current) => ({ ...current, [index]: enabled }));
  const handleMoveImage = (from, to) => {
    moveImage(from, to);
    const swapEntries = (current) => {
      const next = { ...current };
      [next[from], next[to]] = [next[to], next[from]];
      return next;
    };
    setCrops(swapEntries);
    setDateStampOverrides(swapEntries);
  };
  const surpriseMe = () => {
    const choices = filters.filter((look) => look.tier === 'hero' && look.id !== selectedFilter.id);
    if (choices.length) setSelectedFilter(choices[Math.floor(Math.random() * choices.length)]);
    const otherBackgrounds = backgrounds.filter((item) => item.id !== selectedBackdrop.id);
    if (otherBackgrounds.length) setSelectedBackdrop(otherBackgrounds[Math.floor(Math.random() * otherBackgrounds.length)]);
    setSessionSeed((seed) => seed + 1);
  };

  const cycleLook = (direction) => {
    const choices = filters.filter((look) => look.tier === selectedFilter.tier);
    if (choices.length < 2) return;
    const currentIndex = choices.findIndex((look) => look.id === selectedFilter.id);
    const nextIndex = (currentIndex + direction + choices.length) % choices.length;
    setSelectedFilter(choices[nextIndex]);
  };

  const handleFormatChange = (nextFormat) => {
    changeFormat(nextFormat);
    setMobilePanel('capture');
  };

  const handleStoryFormatChange = (nextStoryFormat) => {
    changeStoryFormat(nextStoryFormat);
    setStoryFormat(nextStoryFormat);
    setMobilePanel('capture');
  };

  const downloadLabel = format === 'photo'
    ? boothCopy.downloadPhotoLabel
    : format === 'polaroid'
      ? boothCopy.downloadPolaroidLabel
      : format === 'mini'
        ? boothCopy.downloadMiniLabel
        : format === 'story'
          ? boothCopy.downloadStoryLabel
          : format === 'strip4'
            ? 'Download my 4-photo strip'
            : boothCopy.downloadStripLabel;

  return (
    <main className={styles.page} id="top">
      <div className={styles.shell}>
        <BoothHeader />
        <section className={styles.intro}>
          <div className={styles.introCopy}>
            <span className={styles.eyebrow}><i />{boothCopy.eyebrow}</span>
            <div className={styles.artifactSlot}><BoothArtifact /></div>
            <h1>
              {boothCopy.title.split('\n').map((line) => <span key={line}>{line}</span>)}
            </h1>
            <p>{boothCopy.intro}</p>
          </div>
        </section>

        <section className={styles.booth} aria-label={boothCopy.boothSectionLabel}>
          <div className={styles.previewColumn}>
            <StripPreview
              format={format}
              images={images}
              filter={resolvedLook}
              activeIndex={activeIndex}
              onSelectImage={setActiveIndex}
              onDropFiles={handleDropFiles}
              onMoveImage={handleMoveImage}
              background={selectedBackdrop}
              caption={caption}
              includeDate={includeDate}
              captionStyle={resolvedCaptionStyle}
              intensity={lookIntensity}
              crops={crops}
              onCropChange={onCropChange}
              onCycleLook={cycleLook}
              storyFormat={storyFormat}
              seed={sessionSeed}
              showMark={showMark}
              dateStampOverrides={dateStampOverrides}
              onDateStampChange={onDateStampChange}
            />
          </div>
          <div className={styles.editorColumn}>
            <div className={styles.editorIntro}>
              <h2>{boothCopy.editorHeading}</h2>
              <p>{boothCopy.editorHint}</p>
            </div>
            <FormatPicker
              format={format}
              busy={busy}
              onChange={handleFormatChange}
              storyFormat={storyFormat}
              onStoryFormatChange={handleStoryFormatChange}
            />
            <div className={styles.mobileEditorNav} role="tablist" aria-label={boothCopy.mobileEditorLabel}>
              {[
                { id: 'capture', label: boothCopy.mobilePhotoTabLabel, icon: 'camera' },
                { id: 'look', label: boothCopy.mobileLooksTabLabel, icon: 'photo' },
                { id: 'print', label: boothCopy.mobilePrintTabLabel, icon: 'polaroid' },
              ].map((tab) => (
                <button
                  id={`mobile-tab-${tab.id}`}
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={mobilePanel === tab.id}
                  aria-controls="mobileEditorPanel"
                  disabled={tab.id === 'print' && format === 'photo'}
                  className={mobilePanel === tab.id ? styles.mobileEditorTabActive : ''}
                  onClick={() => setMobilePanel(tab.id)}
                >
                  <Icon name={tab.icon} size={17} />
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
            <div
              id="mobileEditorPanel"
              ref={mobileEditorContentRef}
              className={styles.mobileEditorContent}
              data-mobile-panel={mobilePanel}
              role="tabpanel"
              aria-labelledby={`mobile-tab-${mobilePanel}`}
            >
              <div className={styles.sourceEditor}>
                <CaptureControls
                  mode={mode}
                  setMode={changeMode}
                  format={format}
                  storyFormat={storyFormat}
                  videoRef={videoRef}
                  cameraReady={cameraReady}
                  busy={busy}
                  countdown={countdown}
                  countdownDuration={countdownDuration}
                  setCountdownDuration={setCountdownDuration}
                  onUpload={handleUpload}
                  onDropFiles={handleDropFiles}
                  uploadError={uploadError}
                  onStartCapture={startCapture}
                  onDownload={handleSave}
                  onShare={handleShare}
                  downloadLabel={downloadLabel}
                  canDownload={images.filter(Boolean).length === requiredPhotoCount}
                  cameraError={cameraError}
                  cameraCount={cameraCount}
                  mirrorCamera={mirrorCamera}
                  setMirrorCamera={setMirrorCamera}
                  switchCamera={switchCamera}
                  flashActive={flashActive}
                  soundEnabled={soundEnabled}
                  setShutterSound={setShutterSound}
                  filter={resolvedLook}
                  lookIntensity={lookIntensity}
                  isPanelActive={mobilePanel === 'capture'}
                />
                {exportError && <p className={styles.exportError} role="alert">{exportError}</p>}
              </div>
              <div className={styles.liveEditor}>
                <div className={styles.lookControls}>
                  <FilterGallery
                    selected={selectedFilter}
                    onSelect={setSelectedFilter}
                    source={images[activeIndex ?? 0]}
                    intensity={lookIntensity}
                    onIntensityChange={setLookIntensity}
                    onSurpriseMe={surpriseMe}
                  />
                </div>
                {format !== 'photo' && (
                  <div className={styles.printControls}>
                    <BackdropPicker selected={selectedBackdrop} onSelect={setSelectedBackdrop} />
                    <StripCustomization
                      caption={caption}
                      onCaptionChange={setCaption}
                      includeDate={includeDate}
                      onIncludeDateChange={setIncludeDate}
                      captionStyle={selectedCaptionStyle}
                      onCaptionStyleChange={setSelectedCaptionStyle}
                      showMark={showMark}
                      onShowMarkChange={setShowMark}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className={styles.mobileExportActions}>
            <ExportActions
              variant="mobile"
              onDownload={handleSave}
              onShare={handleShare}
              downloadLabel={downloadLabel}
              canDownload={images.filter(Boolean).length === requiredPhotoCount}
              busy={busy}
            />
          </div>
        </section>

        <footer className={styles.footer}>
          <span>{boothCopy.footerNote}</span>
          <span>{boothCopy.footerMeta}</span>
        </footer>
      </div>
      {toastVisible && (
        <DownloadToast
          message={boothCopy.downloadToastMessage}
          githubLabel={boothCopy.downloadContributionLabel}
          githubHref={boothCopy.githubRepositoryUrl}
          duration={boothCopy.downloadToastDuration}
          onClose={dismissToast}
        />
      )}
    </main>
  );
}
