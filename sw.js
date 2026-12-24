// Newest version when online, last seen version when offline.
const CACHE = 'wheelie-15';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', ...['main', 'config', 'physics', 'track', 'ramps', 'mesher', 'bike', 'world', 'audio', 'bodies', 'rider', 'score', 'traffic', 'vehicles'].map(f => `js/${f}.js`),
  ...['sky', 'asphalt', 'asphalt-n', 'grass', 'grass-n', 'green', 'bark', 'bark-n'].map(f => `assets/${f}.jpg`),
  'assets/rider.glb', 'assets/load.jpg', 'assets/load-tall.jpg', 'assets/saira.woff2', 'assets/saira-italic.woff2', 'licenses.txt', ...['three.module.min', 'addons/loaders/GLTFLoader', 'addons/utils/BufferGeometryUtils'].map(f => `vendor/three/${f}.js`)];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(cache => Promise.allSettled(FILES.map(f => cache.add(f)))));
});
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('wheelie-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(e.request);
    try {
      const fresh = await fetch(e.request);
      if (fresh.ok) cache.put(e.request, fresh.clone());
      return fresh;
    } catch (error) {
      if (saved) return saved;
      throw error;
    }
  })());
});
