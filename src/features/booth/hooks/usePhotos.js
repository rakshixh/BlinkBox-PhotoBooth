'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { boothCopy, getRequiredPhotoCount } from '@/data/data';

const wait = (milliseconds) => new Promise((resolve) => window.setTimeout(resolve, milliseconds));

function isHeic(file) {
  return /\.(heic|heif)$/i.test(file.name) || /image\/(heic|heif)/i.test(file.type);
}

function isImageFile(file) {
  return (
    /^image\/(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.type) ||
    /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name)
  );
}

async function canDecodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
      image.close?.();
      return true;
    } catch {
      // Some browsers expose createImageBitmap without supporting orientation options.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    if (image.decode) await image.decode();
    else
      await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
      });
    return true;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function usePhotoBoothSession({ format, onFormatChange, storyFormat = 'polaroid' }) {
  const [mode, setMode] = useState('upload');
  const [images, setImages] = useState([]);
  const [activeIndex, setActiveIndex] = useState(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [countdown, setCountdown] = useState(null);
  const [countdownDuration, setCountdownDuration] = useState(3);
  const [busy, setBusy] = useState(false);
  const [cameraFacing, setCameraFacing] = useState('user');
  const [cameraCount, setCameraCount] = useState(1);
  const [mirrorCamera, setMirrorCamera] = useState(true);
  const [flashActive, setFlashActive] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const cameraRequestRef = useRef(0);
  const imageUrlsRef = useRef(new Set());
  const imagesRef = useRef(images);
  imagesRef.current = images;

  const createImageUrl = useCallback((blob) => {
    const url = URL.createObjectURL(blob);
    imageUrlsRef.current.add(url);
    return url;
  }, []);

  const releaseUnusedImages = useCallback((nextImages) => {
    const inUse = new Set(nextImages);
    imageUrlsRef.current.forEach((url) => {
      if (!inUse.has(url)) {
        URL.revokeObjectURL(url);
        imageUrlsRef.current.delete(url);
      }
    });
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraReady(false);
  }, []);

  const changeFormat = useCallback(
    (nextFormat) => {
      if (nextFormat === format) return;
      const required = getRequiredPhotoCount(nextFormat, storyFormat);
      const retained = imagesRef.current.slice(0, required);
      setImages(retained);
      releaseUnusedImages(retained);
      setActiveIndex(null);
      setUploadError('');
      setCameraError('');
      onFormatChange(nextFormat);
    },
    [format, onFormatChange, releaseUnusedImages, storyFormat],
  );

  const changeStoryFormat = useCallback(
    (nextStoryFormat) => {
      const required = getRequiredPhotoCount('story', nextStoryFormat);
      const retained = imagesRef.current.slice(0, required);
      setImages(retained);
      imagesRef.current = retained;
      releaseUnusedImages(retained);
      setActiveIndex(null);
      setUploadError('');
    },
    [releaseUnusedImages],
  );

  const startCamera = useCallback(
    async (facing = cameraFacing) => {
      const requestId = ++cameraRequestRef.current;
      setCameraError('');
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(boothCopy.cameraUnavailable);
        return;
      }

      stopCamera();
      const resolutions = [
        { width: { ideal: 1920 }, height: { ideal: 1080 } },
        { width: { ideal: 1440 }, height: { ideal: 1080 } },
      ];
      let stream;
      let lastError;
      for (const resolution of resolutions) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facing }, ...resolution },
            audio: false,
          });
          break;
        } catch (error) {
          lastError = error;
        }
      }
      if (!stream) {
        if (requestId === cameraRequestRef.current) setCameraError(boothCopy.cameraDenied);
        return;
      }
      if (requestId !== cameraRequestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const settings = stream.getVideoTracks()[0]?.getSettings?.();
      if (process.env.NODE_ENV !== 'production' && settings)
        console.debug('BlinkBox camera settings', settings);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        try {
          await videoRef.current.play();
        } catch {
          if (requestId === cameraRequestRef.current) setCameraError(boothCopy.cameraDenied);
          return;
        }
      }
      setCameraFacing(facing);
      setCameraReady(true);
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        setCameraCount(devices.filter((device) => device.kind === 'videoinput').length);
      } catch {
        setCameraCount(1);
      }
      void lastError;
    },
    [cameraFacing, stopCamera],
  );

  const changeMode = useCallback(
    (nextMode) => {
      setMode(nextMode);
      setCameraError('');
      setUploadError('');
      if (nextMode === 'upload') {
        cameraRequestRef.current += 1;
        stopCamera();
        return;
      }
      void startCamera(cameraFacing);
    },
    [cameraFacing, startCamera, stopCamera],
  );

  const switchCamera = useCallback(() => {
    const nextFacing = cameraFacing === 'user' ? 'environment' : 'user';
    setMirrorCamera(nextFacing === 'user');
    void startCamera(nextFacing);
  }, [cameraFacing, startCamera]);

  useEffect(() => {
    try {
      setSoundEnabled(window.localStorage.getItem('blinkbox-shutter-sound') === 'on');
    } catch {
      setSoundEnabled(false);
    }
  }, []);

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      imageUrlsRef.current.forEach(URL.revokeObjectURL);
      imageUrlsRef.current.clear();
      cameraRequestRef.current += 1;
    },
    [],
  );

  const placeFiles = useCallback(
    async (files, targetIndex = null) => {
      setUploadError('');
      const required = getRequiredPhotoCount(format, storyFormat);
      const acceptedFiles = Array.from(files).slice(0, required);
      if (acceptedFiles.length === 0) return;
      if (acceptedFiles.some((file) => !isImageFile(file))) {
        setUploadError(boothCopy.uploadTypeError);
        return;
      }

      const urls = [];
      for (const file of acceptedFiles) {
        try {
          await canDecodeImage(file);
          urls.push(createImageUrl(file));
        } catch {
          urls.forEach((url) => {
            URL.revokeObjectURL(url);
            imageUrlsRef.current.delete(url);
          });
          if (isHeic(file)) {
            setUploadError(boothCopy.heicUnsupportedLabel);
            return;
          }
          setUploadError(boothCopy.uploadDecodeError);
          return;
        }
      }

      const nextImages = [...imagesRef.current].slice(0, required);
      let slot =
        targetIndex ??
        (activeIndex !== null ? activeIndex : nextImages.findIndex((image) => !image));
      if (slot < 0) slot = nextImages.length;
      urls.forEach((url) => {
        while (nextImages.length < required) nextImages.push(null);
        if (slot < required) nextImages[slot] = url;
        slot += 1;
      });
      while (nextImages.length > 0 && !nextImages.at(-1)) nextImages.pop();
      setImages(nextImages);
      imagesRef.current = nextImages;
      releaseUnusedImages(nextImages);
      setActiveIndex(null);
    },
    [activeIndex, createImageUrl, format, releaseUnusedImages, storyFormat],
  );

  const handleUpload = (event) => {
    const files = Array.from(event.currentTarget.files ?? []);
    event.currentTarget.value = '';
    void placeFiles(files);
  };

  const handleDropFiles = (files, index = null) => placeFiles(files, index);

  const moveImage = useCallback((from, to) => {
    const next = [...imagesRef.current];
    if (to < 0 || to >= next.length || from < 0 || from >= next.length) return;
    [next[from], next[to]] = [next[to], next[from]];
    setImages(next);
    imagesRef.current = next;
    setActiveIndex(to);
  }, []);

  const setShutterSound = (enabled) => {
    setSoundEnabled(enabled);
    try {
      window.localStorage.setItem('blinkbox-shutter-sound', enabled ? 'on' : 'off');
    } catch {
      // The control remains available for this session when storage is disabled.
    }
  };

  const playShutter = () => {
    if (!soundEnabled) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      const audio = new AudioContextClass();
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = 'square';
      oscillator.frequency.value = 1200;
      gain.gain.setValueAtTime(0.08, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.045);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + 0.05);
      oscillator.onended = () => void audio.close();
    } catch {
      // Shutter sound is an optional enhancement.
    }
  };

  const captureFrame = () =>
    new Promise((resolve, reject) => {
      const video = videoRef.current;
      if (!video?.videoWidth || !video?.videoHeight) {
        reject(new Error('Camera is not ready'));
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d', { colorSpace: 'srgb' });
      if (mirrorCamera) {
        context.translate(canvas.width, 0);
        context.scale(-1, 1);
      }
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob) reject(new Error('Could not capture photo'));
          else resolve(createImageUrl(blob));
        },
        'image/jpeg',
        0.94,
      );
    });

  const startCapture = async () => {
    if (!cameraReady || busy) return;
    setBusy(true);
    setCameraError('');
    const required = getRequiredPhotoCount(format, storyFormat);
    const nextImages = [...imagesRef.current].slice(0, required);
    let slot = activeIndex ?? nextImages.findIndex((image) => !image);
    if (slot < 0) slot = 0;
    try {
      while (slot < required) {
        for (let number = countdownDuration; number > 0; number -= 1) {
          setCountdown(number);
          await wait(1000);
        }
        setCountdown('pose');
        await wait(300);
        setFlashActive(true);
        await wait(35);
        playShutter();
        const captured = await captureFrame();
        setFlashActive(false);
        nextImages[slot] = captured;
        const visibleImages = [...nextImages];
        while (visibleImages.length > 0 && !visibleImages.at(-1)) visibleImages.pop();
        setImages(visibleImages);
        imagesRef.current = visibleImages;
        releaseUnusedImages(visibleImages);
        setCountdown(null);
        slot += 1;
        if (slot < required) await wait(550);
      }
      setActiveIndex(null);
    } catch {
      setFlashActive(false);
      setCameraError(boothCopy.captureFailed);
    } finally {
      setCountdown(null);
      setBusy(false);
    }
  };

  const requiredPhotoCount = getRequiredPhotoCount(format, storyFormat);

  return {
    mode,
    images,
    setImages,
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
    cameraFacing,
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
  };
}
