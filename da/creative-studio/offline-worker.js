'use strict';
// This page moved to /story-desk/. Remove the old offline copy and this worker.
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (event) {
  var scope = new URL(self.registration.scope).pathname;
  event.waitUntil(caches.delete('ac-studio-shell-v1:' + scope).then(function () {
    return self.registration.unregister();
  }));
});
