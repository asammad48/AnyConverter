'use strict';

const scope = new URL(self.registration.scope);
const cacheName = 'ac-studio-shell-v1:' + scope.pathname;

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || request.headers.has('X-Studio-Shell-Refresh') || new URL(request.url).origin !== scope.origin) return;
  event.respondWith(fetch(request).catch(async error => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(request);
    if (saved) return saved;
    throw error;
  }));
});
