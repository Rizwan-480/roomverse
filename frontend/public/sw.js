const CACHE_NAME = 'roomverse-shell-v1';
const OFFLINE_URL = '/offline.html';
const PRECACHE_ASSETS = ['/', '/offline.html', '/favicon.svg', '/icon-192.svg', '/icon-512.svg', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // Never cache API calls, SignalR WebSockets, or non-GET requests
  if (req.method !== 'GET' || req.url.includes('/api/') || req.url.includes('/hubs/')) {
    return;
  }
  event.respondWith(
    fetch(req).catch(() =>
      caches.match(req).then((cached) => cached || (req.mode === 'navigate' ? caches.match(OFFLINE_URL) : undefined))
    )
  );
});
