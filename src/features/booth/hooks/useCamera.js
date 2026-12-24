import { useCallback, useEffect, useRef, useState } from 'react';

const messages = {
  NotAllowedError: 'Camera access is blocked. Allow it in your browser settings, then try again.',
  NotFoundError: 'No camera was found on this device.',
  NotReadableError: 'Another app is using the camera. Close it, then try again.',
};
const fallbackMessage = 'The camera could not start. Try again.';

/** Runs the camera only while `isOn`, and pauses it whenever the app is in the background. */
export function useCamera(isOn) {
  const videoRef = useRef(null);
  const [facing, setFacing] = useState('user');
  const [isMirrored, setIsMirrored] = useState(true);
  const [canSwitch, setCanSwitch] = useState(false);
  const [state, setState] = useState({ status: 'idle', error: '' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!isOn) return undefined;
    const video = videoRef.current;
    let stream;
    let isActive = true;

    const stop = () => {
      stream?.getTracks().forEach((track) => track.stop());
      stream = undefined;
      if (video) video.srcObject = null;
    };
    const start = async () => {
      setState({ status: 'starting', error: '' });
      let opened;
      try {
        if (!navigator.mediaDevices?.getUserMedia)
          throw new DOMException('Unavailable', 'NotFoundError');
        opened = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (!isActive || document.hidden) {
          opened.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = opened;
        stream.getVideoTracks()[0].addEventListener('ended', () => {
          if (isActive) setState({ status: 'error', error: 'The camera was disconnected.' });
        });
        video.srcObject = stream;
        await video.play();
        const devices = await navigator.mediaDevices.enumerateDevices();
        if (!isActive) return;
        setCanSwitch(devices.filter(({ kind }) => kind === 'videoinput').length > 1);
        setState({ status: 'ready', error: '' });
      } catch (error) {
        opened?.getTracks().forEach((track) => track.stop());
        if (isActive && error.name !== 'AbortError')
          setState({ status: 'error', error: messages[error.name] ?? fallbackMessage });
      }
    };
    const handleVisibility = () => {
      stop();
      if (!document.hidden) void start();
    };

    void start();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      isActive = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      stop();
      setState({ status: 'idle', error: '' });
    };
  }, [isOn, facing, attempt]);

  const switchCamera = useCallback(() => {
    const next = facing === 'user' ? 'environment' : 'user';
    setFacing(next);
    setIsMirrored(next === 'user');
  }, [facing]);

  const takePhoto = useCallback(() => {
    const video = videoRef.current;
    if (!video?.videoWidth) return Promise.reject(new Error('The camera is not ready.'));
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (isMirrored) {
      context.translate(canvas.width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(video, 0, 0);
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('The photo was not captured.'))),
        'image/jpeg',
        0.95,
      );
    });
  }, [isMirrored]);

  return {
    ...state,
    videoRef,
    canSwitch,
    isMirrored,
    setIsMirrored,
    switchCamera,
    takePhoto,
    retry: () => setAttempt((value) => value + 1),
  };
}
