// Newest version when online, last seen version when offline.
const CACHE = 'rearbound-2';
const FILES = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'licenses.txt',
  ...['abroad', 'actors', 'arena', 'atlas', 'atlas-worker', 'audio', 'auto', 'beacons', 'bee', 'season', 'wild', 'grow', 'school', 'split', 'live', 'battle', 'bike', 'bodies', 'city', 'clip', 'coast', 'config', 'crew', 'dash', 'demo', 'drive', 'dyno', 'extras', 'figure', 'finery', 'folk', 'foot', 'frame', 'friends', 'games', 'garage', 'glide', 'globe', 'hair', 'house', 'kit', 'land', 'limbs', 'links', 'livery', 'locals', 'main', 'make', 'maps', 'mates', 'mesher', 'missions', 'movie', 'mods', 'moped', 'nature', 'night', 'online', 'pad', 'parts', 'passport', 'people', 'phone', 'physics', 'places', 'police', 'post', 'powers', 'radio', 'rails', 'ramps', 'rider', 'rigs', 'roadside', 'rooms', 'ryder', 'score', 'sights', 'signs', 'stage', 'stick', 'story', 'streets', 'studio', 'surron', 'tape', 'thrills', 'tokens', 'town', 'track', 'traffic', 'trophies', 'units', 'vehicles', 'verge', 'verlet', 'wardrobe', 'when', 'world'].map(f => `js/${f}.js`),
  ...['asphalt-n.jpg', 'asphalt.jpg', 'facades.webp', 'foliage.webp', 'frond.webp', 'grass-n.jpg', 'grass.jpg', 'green.jpg', 'hoodie.webp', 'jeans.webp', 'knit-n.jpg', 'logo.svg', 'looks.jpg', 'menu.jpg', 'palmbark-n.jpg', 'palmbark.jpg', 'panes.png', 'pavers.jpg', 'pbr-metal.jpg', 'pbr-plastic.jpg', 'pbr-road.jpg', 'pbr-rubber.jpg', 'people.js', 'planks.jpg', 'print.png', 'rider.js', 'riders.jpg', 'roboto-condensed-italic.woff2', 'roboto-condensed.woff2', 'rock.jpg', 'sand-n.jpg', 'sand.jpg', 'shoes.webp', 'skin.webp', 'sky.jpg', 'slabs.jpg', 'sunset.jpg', 'twill-n.jpg', 'sound/backroad.mp3', 'sound/bell.mp3', 'sound/block.mp3', 'sound/blockwork.mp3', 'sound/boost.mp3', 'sound/cash.mp3', 'sound/cheer.mp3', 'sound/city.mp3', 'sound/click.mp3', 'sound/country.mp3', 'sound/crash.mp3', 'sound/crowd.mp3', 'sound/dirt.mp3', 'sound/djs.mp3', 'sound/escapada.mp3', 'sound/honey.mp3', 'sound/horn.mp3', 'sound/kicks.mp3', 'sound/kickstand1.mp3', 'sound/kickstand2.mp3', 'sound/motor-high.mp3', 'sound/motor-low.mp3', 'sound/nightcall.mp3', 'sound/northside.mp3', 'sound/palm.mp3', 'sound/pass.mp3', 'sound/phonk.mp3', 'sound/road.mp3', 'sound/scrape.mp3', 'sound/sea.mp3', 'sound/skid.mp3', 'sound/slowburn.mp3', 'sound/sunset.mp3', 'sound/tap.mp3', 'sound/thump.mp3', 'sound/trap.mp3', 'sound/twomiles.mp3', 'sound/velvet.mp3', 'sound/whoosh.mp3', 'sound/wind.mp3', 'sound/woo.mp3'].map(f => `assets/${f}`),
  ...['three.module.min', 'addons/utils/BufferGeometryUtils'].map(f => `vendor/three/${f}.js`), 'vendor/earcut.js'];
self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(cache => Promise.allSettled(FILES.map(f => cache.add(f)))));
});
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => /^(rearbound|wheelie)-/.test(k) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return; // the real maps are kept by the browser itself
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
