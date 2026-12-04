/* Офлайн-режим: страница и её файлы сохраняются в телефоне после первого открытия. */
const CACHE = 'kopilka-v2';
const CORE = ['./', 'index.html', 'parse.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png'];
const CDN = /(^|\.)cdn\.jsdelivr\.net$|^fonts\.googleapis\.com$|^fonts\.gstatic\.com$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const same = u.origin === self.location.origin;
  if (!same && !CDN.test(u.hostname)) return;
  const put = res => { if (res && (res.ok || res.type === 'opaque')) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); } return res; };
  if (same) {
    // свои файлы: сразу из памяти телефона, а в фоне обновляем
    e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => {
      const net = fetch(r).then(put).catch(() => hit || caches.match('index.html'));
      return hit || net;
    }));
  } else {
    // библиотеки и шрифты: один раз скачать и хранить
    e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(put)));
  }
});
