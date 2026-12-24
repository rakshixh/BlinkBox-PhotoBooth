import { useSyncExternalStore } from 'react';

let prompt = null;
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    prompt = event;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    prompt = null;
    notify();
  });
}

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function getStatus() {
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone)
    return 'installed';
  if (prompt) return 'ready';
  const isApple =
    /iphone|ipad/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return isApple ? 'apple' : 'manual';
}

export function useInstall() {
  const status = useSyncExternalStore(subscribe, getStatus, () => 'manual');
  const install = async () => {
    const event = prompt;
    prompt = null;
    await event?.prompt();
    notify();
  };
  return { status, install };
}
