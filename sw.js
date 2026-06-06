/**
 * sw.js
 * Service Worker for offline PWA operations on Chetak EV Tracker.
 */

const CACHE_NAME = 'chetak-ev-tracker-v1.6';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './css/style.css',
  './js/app.js',
  './js/calculations.js',
  './js/analytics.js',
  './js/storage.js',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

// Install Lifecycle
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Opened Cache: Precaching local app shell');
        return cache.addAll(ASSETS_TO_CACHE);
      })
      .then(() => self.skipWaiting())
  );
});

// Activation Lifecycle - Purge older caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME) {
            console.log('Purging old service worker cache:', cache);
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Intercept Network Fetches
self.addEventListener('fetch', (event) => {
  // Avoid intercepting browser-extension protocols or non-HTTP calls
  if (!event.request.url.startsWith('http')) return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        // Return resource from cache
        return cachedResponse;
      }

      return fetch(event.request)
        .then((networkResponse) => {
          // If response is invalid or failed, return it directly
          if (!networkResponse || (networkResponse.status !== 200 && networkResponse.status !== 0)) {
            return networkResponse;
          }

          // Cache newly loaded cross-origin or same-origin assets (e.g. CDNs)
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });

          return networkResponse;
        })
        .catch((err) => {
          console.warn('Network request failed, offline resource unavailable:', event.request.url);
          // Return nothing if resource is not found in cache and offline
        });
    })
  );
});
