import { useCallback, useEffect, useRef, useState } from 'react';

const wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function playShutter() {
  try {
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'square';
    oscillator.frequency.value = 1200;
    gain.gain.setValueAtTime(0.08, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.045);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.05);
    oscillator.onended = () => void audio.close();
  } catch {
    // The shutter sound is optional.
  }
}

/** Counts down and takes one photo for each slot in turn. It can be stopped at any point. */
export function useCaptureSession({ takePhoto, onPhoto, onFinish, onError }) {
  const [session, setSession] = useState(null);
  const runRef = useRef(0);

  useEffect(
    () => () => {
      runRef.current += 1;
    },
    [],
  );

  const stop = useCallback(() => {
    runRef.current += 1;
    setSession(null);
  }, []);

  const start = async (slots, { seconds, hasSound }) => {
    runRef.current += 1;
    const run = runRef.current;
    const isStopped = () => runRef.current !== run;
    try {
      for (const slot of slots) {
        for (let count = seconds; count > 0; count -= 1) {
          setSession({ slot, count, isFlashing: false });
          await wait(1000);
          if (isStopped()) return;
        }
        setSession({ slot, count: null, isFlashing: true });
        if (hasSound) playShutter();
        // One frame of white screen lights the face before the photo is taken.
        await wait(90);
        const blob = await takePhoto();
        if (isStopped()) return;
        await onPhoto(slot, blob);
        await wait(260);
        if (isStopped()) return;
      }
      setSession(null);
      onFinish();
    } catch {
      if (isStopped()) return;
      setSession(null);
      onError('That photo didn’t come out. Check the camera and try again.');
    }
  };

  return { session, start, stop };
}
