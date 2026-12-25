'use strict';

const CACHE_NAME = 'gbc-pwa-shell-v1';
const OFFLINE_URL = '/offline.html';
const CORE_ASSETS = [OFFLINE_URL, '/icons/gbc-app.svg'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('gbc-pwa-shell-') && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  // Only provide an offline document for navigations. Never cache API,
  // authentication, Firebase, MT5, account, or other private responses.
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.mode !== 'navigate') return;

  event.respondWith(
    fetch(request).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match(OFFLINE_URL)) || Response.error();
    })
  );
});