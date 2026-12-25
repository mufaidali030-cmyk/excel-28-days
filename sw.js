/* Keeps a copy of the app on the phone, so it also opens without internet. New files on GitHub are used as soon as the phone is online. */
const NAME = 'excel28';
const FILES = ['./', 'index.html', 'crystal.css', 'crystal-form.css', 'crystal-keys.js', 'engine.js', 'lessons.js', 'book.js', 'book-excel.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(NAME).then(c => c.put(e.request, copy))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
