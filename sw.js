// Newest version when online, last seen version when offline.
const CACHE = 'rearbound-2';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'licenses.txt',
  ...['audio', 'bike', 'bodies', 'city', 'coast', 'config', 'crew', 'figure', 'friends', 'garage', 'kit', 'land', 'livery', 'main', 'mates', 'mesher', 'night', 'online', 'parts', 'people', 'physics', 'ramps', 'rider', 'score', 'signs', 'studio', 'surron', 'town', 'track', 'traffic', 'vehicles', 'wardrobe', 'world'].map(f => `js/${f}.js`),
  ...['asphalt-n.jpg', 'asphalt.jpg', 'bark-n.jpg', 'bark.jpg', 'facades.jpg', 'grass-n.jpg', 'grass.jpg', 'green.jpg', 'hoodie.jpg', 'jeans.jpg', 'knit-n.jpg', 'logo.svg', 'menu.jpg', 'panes.png', 'pavers.jpg', 'people.js', 'planks.jpg', 'print.png', 'rider.js', 'roboto-condensed-italic.woff2', 'roboto-condensed.woff2', 'rock.jpg', 'sand-n.jpg', 'sand.jpg', 'shoes.jpg', 'skin.jpg', 'sky.jpg', 'slabs.jpg', 'twill-n.jpg'].map(f => `assets/${f}`),
  ...['three.module.min', 'addons/utils/BufferGeometryUtils'].map(f => `vendor/three/${f}.js`)];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(cache => Promise.allSettled(FILES.map(f => cache.add(f)))));
});
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => /^(rearbound|wheelie)-/.test(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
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
