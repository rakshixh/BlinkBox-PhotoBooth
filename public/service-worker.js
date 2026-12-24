/*
 * Lets BlinkBox open without a connection. Only the app's own files are stored. Photos are never
 * requested over the network, so they never pass through here.
 */
const CACHE = 'blinkbox-v5';
const SHELL = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];
const STATIC_PATH = '/_next/static/';
const MAX_ENTRIES = 160;
const NAVIGATION_TIMEOUT_MS = 4000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('blinkbox-') && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

const isStatic = (url) =>
  url.origin === self.location.origin && url.pathname.startsWith(STATIC_PATH);

/** Oldest files go first. Entries are stored in the order they were added. */
async function trim(cache) {
  const files = (await cache.keys()).filter((request) => isStatic(new URL(request.url)));
  await Promise.all(
    files.slice(0, Math.max(0, files.length - MAX_ENTRIES)).map((file) => cache.delete(file)),
  );
}

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'CACHE_ASSETS' || !Array.isArray(event.data.assets)) return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const urls = event.data.assets.filter((asset) => isStatic(new URL(asset)));
      await Promise.allSettled(urls.map(async (url) => (await cache.match(url)) ?? cache.add(url)));
      await trim(cache);
    })(),
  );
});

/** The newest page when online, and the stored one when offline or on a stalled connection. */
async function openPage(request) {
  const cache = await caches.open(CACHE);
  const controller = new AbortController();
  const stored = await cache.match('/');
  const timer = stored && setTimeout(() => controller.abort(), NAVIGATION_TIMEOUT_MS);
  try {
    const response = await fetch(request.url, { signal: controller.signal });
    if (response.ok && new URL(request.url).pathname === '/')
      await cache.put('/', response.clone());
    return response;
  } catch {
    return stored ?? Response.error();
  } finally {
    clearTimeout(timer);
  }
}

/** Build files have a unique name for every version, so a stored copy is always correct. */
async function openStatic(request) {
  const cache = await caches.open(CACHE);
  const stored = await cache.match(request, { ignoreVary: true });
  if (stored) return stored;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') event.respondWith(openPage(request));
  else if (isStatic(url)) event.respondWith(openStatic(request));
  else if (SHELL.includes(url.pathname))
    event.respondWith(fetch(request).catch(() => caches.match(url.pathname)));
});
