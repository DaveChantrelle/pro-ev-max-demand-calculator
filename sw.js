// Max Demand Calculator — service worker
// Bump CACHE_VERSION whenever the app shell changes so old caches get cleared.
const CACHE_VERSION = 'v1';
const CACHE_NAME = `max-demand-${CACHE_VERSION}`;

const APP_SHELL = [
  './max-demand-calculator.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-192.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names =>
      Promise.all(
        names.filter(name => name !== CACHE_NAME).map(name => caches.delete(name))
      )
    ).then(() => self.clients.claim())
  );
});

// Cache-first for everything, falling back to network, then caching whatever
// the network returns. Covers the app shell AND cross-origin runtime assets
// (Google Fonts, the Tesseract.js library + its WASM/language data fetched
// from a CDN) — the first successful load caches them for offline use after.
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;

      return fetch(event.request).then(response => {
        // Only cache successful, cacheable responses (opaque cross-origin
        // responses have status 0 but are still valid to store).
        if (!response || (response.status !== 200 && response.type !== 'opaque')) {
          return response;
        }
        const responseClone = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseClone));
        return response;
      }).catch(() => {
        // Offline and not cached — for a navigation request, fall back to
        // the app shell itself so the app still opens.
        if (event.request.mode === 'navigate') {
          return caches.match('./max-demand-calculator.html');
        }
      });
    })
  );
});
