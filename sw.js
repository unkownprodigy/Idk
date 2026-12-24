// Newest version when online, last seen version when offline.
const CACHE = 'wheelie-13';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', ...['main', 'config', 'physics', 'track', 'ramps', 'mesher', 'bike', 'world', 'audio', 'bodies', 'rider', 'score', 'traffic', 'vehicles'].map(f => `js/${f}.js`),
  ...['sky', 'asphalt', 'asphalt-n', 'grass', 'grass-n', 'green', 'bark', 'bark-n'].map(f => `assets/${f}.jpg`),
  'assets/rider.glb', 'assets/load.jpg', 'assets/load-tall.jpg', 'assets/saira.woff2', 'assets/saira-italic.woff2', ...['build/three.module.min.js', 'examples/jsm/loaders/GLTFLoader.js', 'examples/jsm/utils/BufferGeometryUtils.js'].map(f => `https://cdn.jsdelivr.net/npm/three@0.170.0/${f}`)];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(cache => Promise.allSettled(FILES.map(f => cache.add(f)))));
});
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('wheelie-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // Library and font URLs are versioned, so a saved copy is always right.
    const pinned = new URL(e.request.url).origin !== location.origin;
    const saved = await cache.match(e.request);
    if (pinned && saved) return saved;
    try {
      const fresh = await fetch(e.request);
      if (fresh.ok || fresh.type === 'opaque') cache.put(e.request, fresh.clone());
      return fresh;
    } catch (error) {
      if (saved) return saved;
      throw error;
    }
  })());
});
