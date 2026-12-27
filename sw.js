const CACHE = 'katarina-v33';
const base = self.registration.scope;
const CORE_ASSETS = [
  base,
  new URL('index.html', base).href,
  new URL('manifest.json', base).href,
  new URL('katarina-memory.js?v=3', base).href
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('katarina-') && key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function cacheSuccessfulResponse(request, response) {
  if (!response || !response.ok) return;
  try {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  } catch (error) {
    // A cache write failure must not turn a successful network response into an app failure.
    console.warn('Katarina cache update failed:', error);
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(base)) return;

  // Для HTML всегда сначала проверяем опубликованную версию, чтобы не держать старый чат.
  if (request.mode === 'navigate' || new URL(request.url).pathname.endsWith('/index.html')) {
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(async response => {
          if (response.status >= 500) {
            const cached = await caches.match(request) || await caches.match(new URL('index.html', base).href);
            if (cached) return cached;
          }
          await cacheSuccessfulResponse(request, response);
          return response;
        })
        .catch(() => caches.match(request).then(cached => cached || caches.match(new URL('index.html', base).href)))
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then(async response => {
        if (response.status >= 500) {
          const cached = await caches.match(request);
          if (cached) return cached;
        }
        await cacheSuccessfulResponse(request, response);
        return response;
      })
      .catch(() => caches.match(request))
  );
});
