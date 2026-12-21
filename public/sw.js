// Offline support. Online, the newest version always wins; the saved copy is
// used when there is no network or it is too slow.
// Every file in public/ must be listed here (npm test checks).
const CACHE = 'game-v2';
const SLOW_MS = 3000;
const FILES = [
  './',
  './style.css',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './src/main.js',
  './src/art.js',
  './src/game.js',
  './src/weather.js',
  './src/sound.js',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then((cache) =>
    cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;

  const fromNetwork = fetch(request, { cache: 'no-cache' }).then(async (response) => {
    if (response.ok) {
      const copy = response.clone();
      const cache = await caches.open(CACHE);
      await cache.put(request, copy);
    }
    return response;
  });
  event.waitUntil(fromNetwork.catch(() => {}));

  event.respondWith((async () => {
    const saved = await caches.match(request, { ignoreSearch: true });
    if (!saved) return fromNetwork;
    const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS, saved));
    return Promise.race([fromNetwork.catch(() => saved), slow]);
  })());
});
