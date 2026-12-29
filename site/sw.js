const CACHE_NAME = 'cvp-site-v16';
const APP_SHELL = [
  './',
  './index.html',
  './counter.html',
  './resources.html',
  './register.html',
  './manifest.json',
  './assets/css/style.css',
  './assets/js/site.js',
  './data/content.js',
  './data/india-locations.js',
  './assets/pdf/lalita-sahasranama.pdf',
  './assets/pdf/durga-saptashloki.pdf',
  './assets/pdf/mahamantra.pdf',
  './assets/audio/mahamantra.mp3',
  './favicon-32x32.png',
  './icon-192.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.all(APP_SHELL.map(function (url) {
        return cache.add(url).catch(function () {});
      }));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.map(function (k) {
          return k === CACHE_NAME ? Promise.resolve() : caches.delete(k);
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (event) {
  if (!event.request || event.request.method !== 'GET') return;
  let url;
  try { url = new URL(event.request.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  // Network-first so content & code updates appear immediately (bypass stale HTTP cache for code/HTML).
  const isCode = /\.(css|js|html)$/.test(url.pathname) || event.request.mode === 'navigate';
  event.respondWith(
    fetch(event.request, isCode ? { cache: 'no-cache' } : undefined)
      .then(function (resp) {
        if (resp && resp.status === 200) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(event.request, copy);
          }).catch(function () {});
        }
        return resp;
      })
      .catch(function () {
        return caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
          if (cached) return cached;
          if (event.request.mode === 'navigate') return caches.match('./counter.html');
          return new Response('', { status: 504, statusText: 'Offline' });
        });
      })
  );
});
