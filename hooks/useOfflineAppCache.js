'use client';

import { useEffect } from 'react';

export function useOfflineAppCache() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return undefined;

    if (process.env.NODE_ENV !== 'production') {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        const workerUrl = new URL('/service-worker.js', location.origin).href;
        registrations
          .filter((registration) =>
            [registration.active, registration.waiting, registration.installing].some(
              (worker) => worker?.scriptURL === workerUrl,
            ),
          )
          .forEach((registration) => registration.unregister());
      });
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => key.startsWith('blinkbox-shell-'))
              .map((key) => caches.delete(key)),
          ),
        );
      return undefined;
    }

    let disposed = false;
    let hasSeenController = Boolean(navigator.serviceWorker.controller);
    const handleControllerChange = () => {
      if (hasSeenController && !disposed) window.location.reload();
      hasSeenController = true;
    };
    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    const prepareOfflineApp = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/service-worker.js', {
          updateViaCache: 'none',
        });
        await navigator.serviceWorker.ready;
        await registration.update();

        await Promise.allSettled([
          import('@/components/BackdropPicker/BackdropPicker'),
          import('@/components/StripCustomization/StripCustomization'),
          import('@/lib/booth/compose'),
          import('@/lib/booth/export'),
          import('@/lib/booth/looks'),
          import('@/lib/booth/looks/renderLook'),
          import('@/lib/downloadCanvas'),
        ]);

        if (disposed) return;
        const assets = Array.from(
          new Set(
            performance
              .getEntriesByType('resource')
              .map((entry) => {
                try {
                  return new URL(entry.name);
                } catch {
                  return null;
                }
              })
              .filter(
                (url) =>
                  url &&
                  url.origin === location.origin &&
                  url.pathname.startsWith('/_next/static/'),
              )
              .map((url) => url.href),
          ),
        );
        const worker = registration.active ?? registration.waiting ?? registration.installing;
        worker?.postMessage({ type: 'CACHE_APP_ASSETS', assets });
      } catch {
        // The app stays usable online even if offline caching is unavailable.
      }
    };

    void prepareOfflineApp();
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        navigator.serviceWorker
          .getRegistration()
          .then((registration) => registration?.update())
          .catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', refreshWhenVisible);

    return () => {
      disposed = true;
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);
}
