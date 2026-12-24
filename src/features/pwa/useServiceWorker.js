import { useEffect } from 'react';

const WORKER_URL = '/service-worker.js';

async function removeDevelopmentWorker() {
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(registrations.map((registration) => registration.unregister()));
}

async function register() {
  await navigator.serviceWorker.register(WORKER_URL, { updateViaCache: 'none' });
  const { active } = await navigator.serviceWorker.ready;
  // Files fetched before the worker took over are stored now, so the first visit works offline.
  const assets = performance
    .getEntriesByType('resource')
    .map(({ name }) => name)
    .filter((name) => name.startsWith(`${location.origin}/_next/static/`));
  active.postMessage({ type: 'CACHE_ASSETS', assets });
}

/**
 * Makes the app work offline. New versions take over the next time the app is opened. The page is
 * never reloaded underneath someone, because their photos exist only on this page.
 */
export function useServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;
    if (process.env.NODE_ENV !== 'production') {
      removeDevelopmentWorker().catch(() => {});
      return undefined;
    }
    const timer = setTimeout(() => {
      // The app still works online when offline storage is unavailable.
      register().catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
  }, []);
}
