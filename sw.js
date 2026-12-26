const CACHE = 'katarina-v2';
const base = self.registration.scope;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(cache => cache.addAll([
    base,
    new URL('index.html', base).href,
    new URL('manifest.json', base).href,
    new URL('katarina-avatar.jpg', base).href
  ])));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k === 'katarina-v1').map(k => caches.delete(k))
  )));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(base)) return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
});
