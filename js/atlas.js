// Turns a square of the real map (OpenStreetMap, as OpenFreeMap's vector tiles) and the lie of the land (terrain tiles) into
// ground, streets, pavements, bridges, buildings, trees and lamps. No graphics in here: atlas-worker.js runs it beside the
// game, and tests/ can run it too. Everything it gives back is in units (3 to a metre) from the square's north-west corner,
// x to the east and z to the south; heights are above the sea.
import earcut from '../vendor/earcut.js';

export const Z = 14, E = 4096, EARTH = 40075016.686; // which squares, how finely they are drawn, and once round the world in metres
const M = 3, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const across = lon => (lon + 180) / 360, down = lat => (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2; // 0..1 over the map of the world
export const lonOf = x => x * 360 - 180, latOf = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI;
export const sizeOf = (lat, z = Z) => EARTH * Math.cos(lat * Math.PI / 180) / 2 ** z * M; // of a square, in units
const chance = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483629); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- reading a tile
const WANTED = new Set(['transportation', 'transportation_name', 'building', 'water', 'landcover', 'landuse', 'park', 'boundary', 'place']);
export function read(bytes, wanted = WANTED) {
  let p = 0;
  const text = new TextDecoder(), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), layers = {};
  const int = () => { let r = 0, s = 1, c; do { c = bytes[p++]; r += (c & 127) * s; s *= 128; } while (c & 128); return r; };
  const each = (end, f) => { while (p < end) { const t = int(), w = t & 7; let stop; if (w === 2) { const l = int(); stop = p + l; } else if (w === 5) stop = p + 4; else if (w === 1) stop = p + 8; else { const q = p; int(); stop = p; p = q; } f(t / 8 | 0, stop); p = stop; } };
  each(bytes.length, (n, end) => {
    if (n !== 3) return;
    const start = p, keys = [], vals = [], raw = []; let name = '';
    each(end, (k, e) => { if (k === 1) name = text.decode(bytes.subarray(p, e)); });
    if (!wanted.has(name)) return;
    p = start;
    each(end, (k, e) => {
      if (k === 3) keys.push(text.decode(bytes.subarray(p, e)));
      else if (k === 4) { let v; each(e, (t, q) => { if (t === 1) v = text.decode(bytes.subarray(p, q)); else if (t === 2) v = view.getFloat32(p, true); else if (t === 3) v = view.getFloat64(p, true); else { v = int(); if (t === 6) v = v % 2 ? -(v + 1) / 2 : v / 2; else if (t === 7) v = !!v; } }); vals.push(v); }
      else if (k === 2) raw.push([p, e]);
    });
    layers[name] = raw.map(([from, to]) => {
      const f = { type: 0, lines: [] }, tags = []; let x = 0, y = 0, line = null;
      p = from;
      each(to, (t, q) => {
        if (t === 2) while (p < q) tags.push(int());
        else if (t === 3) f.type = int();
        else if (t === 4) while (p < q) {
          const c = int(); let many = c >> 3;
          if ((c & 7) === 7) continue;
          while (many--) { const a = int(), b = int(); x += (a >> 1) ^ -(a & 1); y += (b >> 1) ^ -(b & 1); if ((c & 7) === 1) f.lines.push(line = []); line.push(x, y); }
        }
      });
      for (let i = 0; i < tags.length; i += 2) if (!(keys[tags[i]] in f)) f[keys[tags[i]]] = vals[tags[i + 1]];
      return f;
    });
  });
  return layers;
}

// ---------------------------------------------------------------- the lie of the land
// Heights on a grid of 64 to a square, with three more beyond every edge, joined by a smooth surface that has no creases to ride over.
export const N = 64, WIDE = N + 7;
export function rise(grid, fx, fz) { // fx, fz: 0..1 over the square
  const gx = clamp(fx * N + 2.5, 1, WIDE - 3.001), gz = clamp(fz * N + 2.5, 1, WIDE - 3.001), i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j;
  const a0 = (1 - u) ** 3 / 6, a1 = (3 * u * u * u - 6 * u * u + 4) / 6, a3 = u * u * u / 6, a2 = 1 - a0 - a1 - a3, b0 = (1 - v) ** 3 / 6, b1 = (3 * v * v * v - 6 * v * v + 4) / 6, b3 = v * v * v / 6, b2 = 1 - b0 - b1 - b3;
  const row = k => { const o = (j + k) * WIDE + i; return grid[o - 1] * a0 + grid[o] * a1 + grid[o + 1] * a2 + grid[o + 2] * a3; };
  return row(-1) * b0 + row(0) * b1 + row(1) * b2 + row(2) * b3;
}

// ---------------------------------------------------------------- how each country builds
const NEW_YORK = { name: 'New York', wide: { primary: 17, secondary: 16, tertiary: 12, minor: 10 }, middle: 1, left: false, trees: 0.45, style: 0 };
// What the walls of an American city are made of: [share of brick, low houses, towers]
const WALLS = {
  west: [0.04, ['#f4ead6', '#f2d9bd', '#e8c9a8', '#f6f2ea', '#d9b694', '#f0c9b4'], [6, 7, 2, 3, 6]], beach: [0, ['#ffd9c9', '#cdeae2', '#fff3cf', '#ffffff', '#f7c9d4', '#cfe3f4'], [6, 7, 6, 2, 7]], bay: [0.15, ['#dfe6e8', '#efe2c8', '#c9d6cf', '#e7cdb9', '#d4cfe0', '#f4f0e6'], [2, 5, 7, 3, 6]],
  glass: [0.2, ['#e5dccb', '#cdbfa8', '#d8d4cc', '#bfae98'], [2, 3, 2, 3, 2]], creole: [0.3, ['#f0c27a', '#d98e6a', '#a9c7b6', '#e9dfc8', '#c9788a', '#8fb0c6'], [6, 7, 5, 2, 7]], south: [0.72, ['#efe6d8', '#d9cdbd', '#e4d8c4'], [2, 5, 3, 2, 6]], lakes: [0.66, ['#cfc5b6', '#b9ac9a', '#d9cdbd', '#a89f92'], [5, 2, 5, 3, 7]],
};
const PARIS = { name: 'Paris', wide: { primary: 15, secondary: 13, tertiary: 10.5, minor: 8 }, middle: 0, left: false, trees: 0.6, style: 1, scooters: 0.5 };
const TOKYO = { name: 'Tokyo', wide: { primary: 16, secondary: 13, tertiary: 9, minor: 6 }, middle: 0, left: true, trees: 0.3, style: 2, parking: 0.18, scooters: 0.12 };
const AMERICA = { name: 'America', wide: { primary: 15, secondary: 13, tertiary: 11, minor: 9.5 }, middle: 1, left: false, trees: 0.3, style: 3 };
const EUROPE = { name: 'Europe', wide: { primary: 11, secondary: 9.5, tertiary: 8, minor: 7 }, middle: 0, left: false, trees: 0.35, style: 1 };
export function country(lat, lon) {
  if (Math.hypot(lat - 40.75, (lon + 73.95) * 0.76) < 0.3) return NEW_YORK;
  if (Math.hypot(lat - 48.857, (lon - 2.345) * 0.66) < 0.13) return PARIS;
  if (lon > 122 && lon < 154 && lat > 24 && lat < 46) return TOKYO;
  if (lon < -30) return { ...AMERICA, ...[
    [34.0, -118.3, 0.9, 'west'], [32.8, -117.1, 0.6, 'west'], [37.6, -122.2, 0.7, 'bay'], [25.9, -80.2, 0.8, 'beach'], [27.0, -81.5, 2.5, 'beach'], [36.1, -115.2, 0.5, 'west'], [33.45, -112.0, 0.7, 'west'], [29.76, -95.4, 0.7, 'glass'], [32.8, -96.8, 0.7, 'glass'], [30.0, -90.1, 0.5, 'creole'],
    [33.75, -84.4, 0.8, 'south'], [41.9, -87.7, 0.8, 'lakes'], [42.35, -83.1, 0.8, 'lakes'], [42.36, -71.06, 0.5, 'lakes'], [39.95, -75.16, 0.5, 'lakes'],
  ].filter(([a, b, r]) => Math.hypot(lat - a, (lon - b) * 0.82) < r).slice(0, 1).map(([, , , look]) => ({ look, trees: { west: 0.3, beach: 0.4, glass: 0.4, creole: 0.35, south: 0.75, lakes: 0.35, bay: 0.25 }[look], palm: { west: 0.8, beach: 0.85, creole: 0.25, glass: 0.12 }[look] || 0 }))[0] };
  return { ...EUROPE, left: lon < 1.8 && lat > 49.9 && lon > -11 };
}
// How dry the open country is there, 0 green to 1 desert.
export function dry(lat, lon, high) { // high: metres
  if (lon < -30) return smooth(-97.5, -104, lon) * (1 - smooth(-118.5, -122, lon) * smooth(36, 41, lat)) * (1 - 0.75 * smooth(43, 47, lat) * smooth(-112, -116, lon)) * (1 - 0.6 * smooth(1900, 2600, high)) * smooth(50, 46, lat);
  if (lon < 60 && lat < 36 && lat > 12) return 1;
  return 0;
}

const WIDTH = { motorway: 13, trunk: 13, primary: 14, secondary: 12, tertiary: 10, minor: 8.5, busway: 7, service: 4.6, raceway: 12, track: 3, pedestrian: 6, path: 2.2 };
const DRIVES = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service', 'raceway', 'busway']), RANK = { motorway: 6, trunk: 5, primary: 4, secondary: 3, tertiary: 2, minor: 1, raceway: 2, busway: 1, service: 0 };

// Four numbers for every point of the grid: its height, and two more.
const lie = (grid, more) => { const out = new Float32Array(WIDE * WIDE * 4); for (let j = 0, k = 0; j < WIDE; j++) for (let i = 0; i < WIDE; i++, k++) { out[k * 4] = grid[k]; const [a, b] = more(i, j, grid[k]); out[k * 4 + 1] = a; out[k * 4 + 2] = b; } return out; };
const LIGHTER = Uint8Array.from({ length: 256 }, (_, v) => Math.round(255 * (v / 255) ** 2.2)), soften = list => { for (let i = 0; i < list.n; i++) if (i % 4 < 3) list.a[i] = LIGHTER[list.a[i]]; }; // colours as light, not as a screen's numbers

// Growing lists of numbers, that end up as typed arrays.
class List { constructor(kind = Float32Array, size = 4096) { this.a = new kind(size); this.n = 0; } push(...v) { this.add(v); } add(v) { while (this.n + v.length > this.a.length) { const b = new this.a.constructor(this.a.length * 2); b.set(this.a); this.a = b; } for (let i = 0; i < v.length; i++) this.a[this.n++] = v[i]; } done() { return this.a.slice(0, this.n); } }

// A line cut to the square, as pieces.
function cut(line, lo = 0, hi = E) {
  const out = []; let now = null;
  for (let i = 0; i + 3 < line.length; i += 2) {
    const ax = line[i], ay = line[i + 1], bx = line[i + 2], by = line[i + 3], dx = bx - ax, dy = by - ay; let t0 = 0, t1 = 1, in_ = true;
    for (const [p, q] of [[-dx, ax - lo], [dx, hi - ax], [-dy, ay - lo], [dy, hi - ay]]) { if (p === 0) { if (q < 0) in_ = false; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } }
    if (!in_ || t0 >= t1) { now = null; continue; }
    if (!now || t0 > 0) out.push(now = [ax + dx * t0, ay + dy * t0]);
    now.push(ax + dx * t1, ay + dy * t1);
    if (t1 < 1) now = null;
  }
  return out;
}
// A closed shape cut to the square.
function crop(ring, lo = 0, hi = E) {
  let r = ring;
  for (const [k, at, sign] of [[0, lo, 1], [0, hi, -1], [1, lo, 1], [1, hi, -1]]) {
    const o = [], n = r.length;
    for (let i = 0; i < n; i += 2) {
      const a = [r[i], r[i + 1]], b = [r[(i + 2) % n], r[(i + 3) % n]], ina = (a[k] - at) * sign >= 0, inb = (b[k] - at) * sign >= 0;
      if (ina) o.push(a[0], a[1]);
      if (ina !== inb) { const t = (at - a[k]) / (b[k] - a[k]), q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; q[k] = at; o.push(q[0], q[1]); }
    }
    r = o; if (r.length < 6) return null;
  }
  return r;
}
const area = r => { let s = 0; for (let i = 0, n = r.length; i < n; i += 2) s += r[i] * r[(i + 3) % n] - r[(i + 2) % n] * r[i + 1]; return s / 2; };
// The rings of a shape as [outside, ...holes] each.
function shapes(f) { const out = []; for (const r of f.lines) { const a = area(r); if (Math.abs(a) < 1) continue; if (a > 0 || !out.length) out.push([r]); else out.at(-1).push(r); } return out; }
// Fills shapes into a picture, by the even-odd rule.
function paint(map, size, rings, f) {
  const k = size / E, rows = new Map();
  for (const r of rings) for (let i = 0, n = r.length; i < n; i += 2) {
    let x0 = r[i] * k, y0 = r[i + 1] * k, x1 = r[(i + 2) % n] * k, y1 = r[(i + 3) % n] * k;
    if (y0 === y1) continue; if (y0 > y1) [x0, y0, x1, y1] = [x1, y1, x0, y0];
    for (let y = Math.max(0, Math.ceil(y0 - 0.5)), to = Math.min(size - 1, Math.ceil(y1 - 0.5) - 1); y <= to; y++) { let row = rows.get(y); if (!row) rows.set(y, row = []); row.push(x0 + (y + 0.5 - y0) / (y1 - y0) * (x1 - x0)); }
  }
  for (const [y, xs] of rows) { xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - 0.5)), to = Math.min(size - 1, Math.ceil(xs[i + 1] - 0.5) - 1); x <= to; x++) f(map, y * size + x); }
}

// ---------------------------------------------------------------- bridges
// How high each point of a bridge is: level from end to end, and up over whatever it crosses. Worked out over this square and its neighbours together.
const known = new Map(); // so that both sides of an edge agree
export const forget = () => known.clear();
function decks(list, u, height, wet) { // list: [{ line, layer, tx, ty }] with `fixed`: a test for where a point meets the ground
  const nodes = [], find = new Map(), id = (x, y) => {
    const gx = Math.round(x / 4), gy = Math.round(y / 4);
    for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const n = find.get((gx + i) + ',' + (gy + j)); if (n !== undefined && Math.hypot(nodes[n].x - x, nodes[n].y - y) < 5) return n; }
    nodes.push({ x, y, to: [], d: 1e9, ground: height(x, y), wet: wet(x, y), layer: 1 }); find.set(gx + ',' + gy, nodes.length - 1); return nodes.length - 1;
  };
  const far = 60 / u; // a point at least every 20 metres
  for (const b of list) {
    let last = -1; b.ids = []; const line = [b.line[0], b.line[1]];
    for (let i = 2; i < b.line.length; i += 2) { const ax = b.line[i - 2], ay = b.line[i - 1], bx = b.line[i], by = b.line[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) / far); for (let k = 1; k <= n; k++) line.push(ax + (bx - ax) * k / n, ay + (by - ay) * k / n); }
    b.line = line;
    for (let i = 0; i < line.length; i += 2) {
      const n = id(line[i], line[i + 1]); b.ids.push(n); nodes[n].layer = Math.max(nodes[n].layer, b.layer || 1);
      if (last >= 0 && last !== n) { const l = Math.max(1, Math.hypot(nodes[n].x - nodes[last].x, nodes[n].y - nodes[last].y) * u); nodes[n].to.push([last, l]); nodes[last].to.push([n, l]); }
      last = n;
    }
  }
  const heap = [];
  for (const n of nodes) if (n.fixed = list.fixed(n.x, n.y)) { n.d = 0; heap.push(n); }
  while (heap.length) { let k = 0; for (let i = 1; i < heap.length; i++) if (heap[i].d < heap[k].d) k = i; const n = heap.splice(k, 1)[0]; if (n.seen) continue; n.seen = true; for (const [m, l] of n.to) if (n.d + l < nodes[m].d) { nodes[m].d = n.d + l; heap.push(nodes[m]); } }
  // Pieces that hang together share how high they may go.
  for (const n of nodes) if (!n.part) { const part = n.part = { most: 0, wet: 0, n: 0, ends: 0 }, todo = [n]; while (todo.length) { const m = todo.pop(); part.n++; if (m.wet) part.wet++; if (m.d < 1e9) part.most = Math.max(part.most, m.d); if (m.fixed) { part.ends++; part.low = (part.low || 0) + m.ground; } for (const [k] of m.to) if (!nodes[k].part) { nodes[k].part = part; todo.push(nodes[k]); } } }
  for (const n of nodes) n.base = n.fixed || !n.part.ends ? n.ground : n.part.low / n.part.ends;
  for (let k = 0; k < 260; k++) for (const n of nodes) if (!n.fixed && n.to.length) { let s = 0, w = 0; for (const [m, l] of n.to) { s += nodes[m].base / l; w += 1 / l; } n.base = s / w; }
  for (const n of nodes) {
    const over = n.part.wet > n.part.n * 0.25, d = n.d > 1e8 ? 3000 : n.d, cap = (over ? n.part.most > 1000 ? 114 : 24 : n.layer > 1 ? 30 : 19), slope = over ? 0.045 : 0.075;
    n.h = Math.max(n.base + cap * (1 - Math.exp(-slope * d * d / (d + 45) / cap)), n.fixed ? n.ground : n.ground + (n.d > 60 ? 1 : 0));
  }
  return nodes;
}

// ---------------------------------------------------------------- putting it all together
// raw: what read() gave for the square. o: { tx, ty, grid, near(dx, dy): a neighbour's, phone, clear: [[x, y, r]] in px where a landmark stands instead }
export function build(raw, o) {
  const palms = new List(), { tx, ty, grid } = o, side = 2 ** Z, lat = latOf((ty + 0.5) / side), lon = lonOf((tx + 0.5) / side), T = o.size, u = T / E, land = country(lat, lon);
  const H = (px, py) => rise(grid, px / E, py / E);
  const BINS = 3, bins = Array.from({ length: BINS * BINS }, () => ({ walls: null, roofs: null, roads: null, paths: null })), binOf = (px, py) => bins[clamp(py / E * BINS | 0, 0, BINS - 1) * BINS + clamp(px / E * BINS | 0, 0, BINS - 1)];
  const size = o.phone ? 512 : 1024, green = new Uint8Array(size * size).fill(128), water = new Uint8Array(size * size), house = new Uint8Array(size * size), foot = new Uint8Array(size * size);
  const at = (map, px, py) => map[clamp(py / E * size | 0, 0, size - 1) * size + clamp(px / E * size | 0, 0, size - 1)];

  // The ground: what grows on it, water, and where people walk.
  const SAND = new Set(['sand', 'beach', 'dune']);
  for (const f of raw.landcover || []) if (f.type === 3) { const v = SAND.has(f.class) || SAND.has(f.subclass) ? 0 : f.class === 'rock' || f.class === 'ice' ? 128 : f.class === 'wood' ? 255 : f.class === 'farmland' ? 205 : 235; paint(green, size, f.lines, (m, i) => { m[i] = v; }); }
  for (const f of raw.landuse || []) if (f.type === 3 && ['pitch', 'cemetery', 'stadium', 'playground'].includes(f.class)) paint(green, size, f.lines, (m, i) => { m[i] = 225; });
  for (const f of raw.water || []) if (f.type === 3 && f.brunnel !== 'tunnel' && f.class !== 'swimming_pool') paint(water, size, f.lines, (m, i) => { m[i] = 255; });
  for (const f of raw.transportation || []) if (f.type === 3 && f.class !== 'bridge' && f.brunnel !== 'bridge') paint(water, size, f.lines, (m, i) => { m[i] = 0; foot[i] = 255; });
  const homes = (raw.building || []).filter(f => f.type === 3 && !f.hide_3d);
  for (const f of homes) if (!(f.render_min_height > 3)) paint(house, size, f.lines, (m, i) => { m[i] = 255; });

  // ---- The railway, where it runs in the open: over the streets on legs, or on the ground.
  const rails = [], overhead = new Uint8Array(size * size), legs = []; let track = null;
  { const all = []; for (const f of raw.transportation || []) { if (f.type !== 2 || f.brunnel === 'tunnel' || f.service || f.subclass === 'tram' || !['rail', 'transit'].includes(f.class)) continue; for (const l of f.lines) for (const piece of cut(l)) all.push({ line: piece, high: f.brunnel === 'bridge' }); }
    const ends = all.filter(r => r.high).flatMap(r => [[r.line[0], r.line[1]], r.line.slice(-2)]), HIGH = 25, lift = (r, x, y) => { if (r.high) return HIGH; let d = 1e9; for (const [a, b] of ends) d = Math.min(d, Math.hypot(a - x, b - y) * u); return Math.max(0.5, HIGH - d * 0.055); };
    for (const r of all) { const out = []; for (let i = 0; i + 3 < r.line.length; i += 2) { const [ax, ay, bx, by] = r.line.slice(i, i + 4), n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * u / 48)); for (let k = i ? 1 : 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n; out.push([x, y, H(x, y) + lift(r, x, y)]); }
        const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l * 7 / u, ny = (bx - ax) / l * 7 / u; if (r.high) paint(overhead, size, [[ax + nx, ay + ny, bx + nx, by + ny, bx - nx, by - ny, ax - nx, ay - ny]], (m, j) => { m[j] = 255; }); }
      r.P = out; if (out.length > 1) rails.push(Float32Array.from(out.flatMap(([x, y, h]) => [x * u, h, y * u]))); }
    track = all; }

  // ---- Streets
  const ways = [], arms = new Map(), key = (x, y) => Math.round(x) * 8192 + Math.round(y);
  for (const f of raw.transportation || []) {
    if (f.type !== 2 || f.brunnel === 'tunnel' || /construction/.test(f.class)) continue;
    let kind = f.class;
    if (kind === 'path') { if (f.brunnel === 'bridge' || f.subclass === 'platform' || f.subclass === 'corridor' || f.subclass === 'steps') continue; kind = f.subclass === 'pedestrian' ? 'pedestrian' : 'path'; }
    else if (kind !== 'track' && !DRIVES.has(kind)) continue;
    const metres = (f.ramp ? 6 : land.wide[kind] || WIDTH[kind]) * (kind === 'service' && f.service === 'parking_aisle' ? 1.2 : 1);
    for (const line of f.lines) for (const piece of cut(line)) ways.push({ line: piece, kind, half: metres * M / 2, bridge: f.brunnel === 'bridge', layer: f.layer || 0, drives: DRIVES.has(kind), rank: RANK[kind] ?? -1, one: f.oneway === 1 || f.oneway === true || kind === 'motorway' || !!f.ramp, ramp: !!f.ramp, back: f.oneway === -1 });
  }
  for (const w of ways) if (w.drives) for (let i = 0, n = w.line.length; i < n; i += 2) { const k = key(w.line[i], w.line[i + 1]); let a = arms.get(k); if (!a) arms.set(k, a = []); a.push(w, i > 0 && i < n - 2 ? 2 : 1); }
  const armsAt = (x, y) => { const a = arms.get(key(x, y)); let n = 0; if (a) for (let i = 1; i < a.length; i += 2) n += a[i]; return n; };

  // Bridges, with what the neighbours know of them if they run on over the edge.
  const overs = ways.filter(w => w.bridge && w.drives);
  let deckNodes = [];
  if (overs.length) {
    const list = overs.map(w => ({ line: w.line, layer: w.layer, w })), grounded = new Set();
    for (const w of ways) if (!w.bridge && w.drives) for (let i = 0; i < w.line.length; i += 2) grounded.add(key(w.line[i], w.line[i + 1]));
    const shift = [];
    const edge = [0, 0, 0, 0]; for (const w of overs) for (let i = 0; i < w.line.length; i += 2) { const x = w.line[i], y = w.line[i + 1]; if (x < 1) edge[0] = 1; if (x > E - 1) edge[1] = 1; if (y < 1) edge[2] = 1; if (y > E - 1) edge[3] = 1; }
    const sides = [[-1, 0, edge[0]], [1, 0, edge[1]], [0, -1, edge[2]], [0, 1, edge[3]], [-1, -1, edge[0] && edge[2]], [1, -1, edge[1] && edge[2]], [-1, 1, edge[0] && edge[3]], [1, 1, edge[1] && edge[3]]];
    for (const [dx, dy, on] of sides) {
      const other = on && o.near?.(dx, dy); if (!other) continue;
      for (const f of other.transportation || []) if (f.type === 2 && f.brunnel !== 'tunnel' && DRIVES.has(f.class)) for (const line of f.lines) for (const piece of cut(line)) {
        const moved = piece.map((v, i) => v + (i % 2 ? dy : dx) * E);
        if (f.brunnel === 'bridge') shift.push({ line: moved, layer: f.layer || 0 }); else for (let i = 0; i < moved.length; i += 2) grounded.add(key(moved[i], moved[i + 1]));
      }
    }
    const all = [...list, ...shift];
    all.fixed = (x, y) => grounded.has(key(x, y)) && !(Math.min(Math.abs(x), Math.abs(x - E), Math.abs(y), Math.abs(y - E)) < 0.6 && !armsAt(x, y));
    deckNodes = decks(all, u, (x, y) => (o.height || H)(x, y), (x, y) => x >= 0 && y >= 0 && x < E && y < E ? at(water, x, y) > 0 : false);
    for (const n of deckNodes) { const k = `${Math.round((tx * E + n.x) / 6)},${Math.round((ty * E + n.y) / 6)}`; if (known.has(k)) n.h = known.get(k); else if (n.x > -40 && n.y > -40 && n.x < E + 40 && n.y < E + 40) known.set(k, n.h); }
    for (const b of list) { b.w.line = b.line; b.w.high = b.ids.map(i => deckNodes[i].h); }
  }

  // Which streets are near a place: [ax, ay, bx, by, half in px, way]
  const CELL = 128, near = new Map(), touch = (x, y, f) => { const c = near.get((x / CELL | 0) * 64 + (y / CELL | 0)); if (c) for (const s of c) f(s); };
  for (const w of ways) if (w.drives) for (let i = 0; i + 3 < w.line.length; i += 2) {
    const s = [w.line[i], w.line[i + 1], w.line[i + 2], w.line[i + 3], w.half / u, w], r = s[4] + 30;
    for (let a = Math.max(0, (Math.min(s[0], s[2]) - r) / CELL | 0); a <= Math.min(31, (Math.max(s[0], s[2]) + r) / CELL | 0); a++) for (let b = Math.max(0, (Math.min(s[1], s[3]) - r) / CELL | 0); b <= Math.min(31, (Math.max(s[1], s[3]) + r) / CELL | 0); b++) { const k = a * 64 + b; let c = near.get(k); if (!c) near.set(k, c = []); c.push(s); }
  }
  const off = (s, x, y) => { const dx = s[2] - s[0], dy = s[3] - s[1], t = clamp(((x - s[0]) * dx + (y - s[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(x - s[0] - dx * t, y - s[1] - dy * t); };
  // How far a place is from the edge of the nearest street but `not`, in px: less than 0 on it.
  const fromStreets = (x, y, not, bridges = true) => { let best = 30; touch(x, y, s => { if (s[5] !== not && (bridges || !s[5].bridge)) best = Math.min(best, off(s, x, y) - s[4]); }); return best; };

  // How built up it is, over some 50 metres: paving between the houses, or grass.
  const COARSE = 64, step = size / COARSE, town = new Float32Array(COARSE * COARSE);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (house[y * size + x]) town[(y / step | 0) * COARSE + (x / step | 0)] += 1 / (step * step);
  const built = (px, py) => { const cx = px / E * COARSE, cy = py / E * COARSE, i = cx | 0, j = cy | 0; let s = 0, n = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const x = clamp(i + a, 0, COARSE - 1), y = clamp(j + b, 0, COARSE - 1); s += town[y * COARSE + x]; n++; } return smooth(0.1, 0.26, s / n); };
  const urban = new Uint8Array(size * size); { const small = new Float32Array(COARSE * COARSE); for (let j = 0; j < COARSE; j++) for (let i = 0; i < COARSE; i++) small[j * COARSE + i] = built((i + 0.5) / COARSE * E, (j + 0.5) / COARSE * E);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const gx = clamp(x / step - 0.5, 0, COARSE - 1.001), gy = clamp(y / step - 0.5, 0, COARSE - 1.001), i = gx | 0, j = gy | 0, a = gx - i, b = gy - j; urban[y * size + x] = Math.max(foot[y * size + x], 255 * ((small[j * COARSE + i] * (1 - a) + small[j * COARSE + i + 1] * a) * (1 - b) + (small[(j + 1) * COARSE + i] * (1 - a) + small[(j + 1) * COARSE + i + 1] * a) * b)); } }

  // ---- A strip along every street. Paths and pavements go under the asphalt, so that crossings come out clean by themselves.
  const strip = () => ({ pos: new List(), road: new List(), look: new List(), idx: new List(Uint32Array) });
  const edges = [], deckList = new List(), sideList = { pos: new List(), col: new List(), idx: new List(Uint32Array) };
  let steep = 0; for (let j = 3; j < N + 3; j += 2) for (let i = 3; i < N + 3; i += 2) { const k = j * WIDE + i; steep = Math.max(steep, Math.abs(grid[k - 1] + grid[k + 1] - 2 * grid[k]), Math.abs(grid[k - WIDE] + grid[k + WIDE] - 2 * grid[k])); }
  const every = clamp(200 / Math.sqrt(steep * 3 + 1), 15, 90) / u; // px between points along a street: closer where it is hilly
  const trees = new List(), lamps = new List(), cars = new List(Float32Array), folk = new List(), ramps = [];
  ways.sort((a, b) => a.rank - b.rank);
  for (const w of ways) {
    // Points along it: every bend, every crossing, halfway between crossings, and enough in between.
    const n0 = w.line.length / 2, s = [0]; for (let i = 1; i < n0; i++) s.push(s[i - 1] + Math.hypot(w.line[i * 2] - w.line[i * 2 - 2], w.line[i * 2 + 1] - w.line[i * 2 - 1]));
    const long = s[n0 - 1]; if (long < 0.5) continue;
    const marks = []; // crossings: how far along, how wide the other street is, and whether people cross there
    if (w.drives) for (let i = 0; i < n0; i++) { const a = arms.get(key(w.line[i * 2], w.line[i * 2 + 1])); if (!a) continue; let count = 0, widest = 0, real = false; for (let k = 0; k < a.length; k += 2) { if (a[k].rank > 0) count += a[k + 1]; if (a[k] !== w && a[k].rank > 0) { widest = Math.max(widest, a[k].half); real = true; } } if (count > 2 && real && w.rank > 0) marks.push([s[i], widest / u]); }
    const cuts = new Set([0, long]); for (let i = 1; i < n0 - 1; i++) cuts.add(s[i]);
    for (let i = 0; i < marks.length; i++) { cuts.add(marks[i][0]); if (i) cuts.add((marks[i][0] + marks[i - 1][0] + marks[i - 1][1] - marks[i][1]) / 2); }
    const base = [...cuts].filter(v => v >= 0 && v <= long).sort((a, b) => a - b), at_ = [base[0]];
    for (let i = 1; i < base.length; i++) { if (base[i] - at_.at(-1) < 0.4 && i < base.length - 1) continue; const a = at_.at(-1), n = Math.ceil((base[i] - a) / every); for (let k = 1; k <= n; k++) at_.push(a + (base[i] - a) * k / n); }
    const P = []; let seg = 0;
    for (const v of at_) { while (seg < n0 - 2 && s[seg + 1] < v) seg++; const t = clamp((v - s[seg]) / (s[seg + 1] - s[seg] || 1), 0, 1), x = w.line[seg * 2] + (w.line[seg * 2 + 2] - w.line[seg * 2]) * t, y = w.line[seg * 2 + 1] + (w.line[seg * 2 + 3] - w.line[seg * 2 + 1]) * t; let gap = 60 / u; for (const [m, r] of marks) gap = Math.min(gap, Math.abs(v - m) - r); P.push({ x, y, s: v, gap, h: w.high ? w.high[seg] + (w.high[seg + 1] - w.high[seg]) * t : H(x, y) }); }
    for (let i = 0; i < P.length; i++) { // the way out to the right of it, a little longer at a bend
      const a = P[Math.max(0, i - 1)], b = P[i], c = P[Math.min(P.length - 1, i + 1)]; let ax = b.x - a.x, ay = b.y - a.y, bx = c.x - b.x, by = c.y - b.y; const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      if (la < 1e-6) { ax = bx / lb; ay = by / lb; bx = ax; by = ay; } else if (lb < 1e-6) { ax /= la; ay /= la; bx = ax; by = ay; } else { ax /= la; ay /= la; bx /= lb; by /= lb; }
      let mx = ax + bx, my = ay + by; const l = Math.hypot(mx, my) || 1; mx /= l; my /= l; const k = 1 / Math.max(0.55, mx * ax + my * ay); b.nx = -my * k; b.ny = mx * k; b.dx = mx; b.dy = my;
    }
    const dense = built(P[P.length >> 1].x, P[P.length >> 1].y), foot_ = w.kind === 'path' || w.kind === 'pedestrian' || w.kind === 'track';
    if (w.kind === 'path' && dense > 0.5 && at(green, P[P.length >> 1].x, P[P.length >> 1].y) < 200) continue; // the pavement is there already
    const walk = w.drives && w.rank > 0 && w.kind !== 'motorway' && !w.ramp && dense > 0.25 ? (land.style === 2 && w.rank < 2 ? 3 : 10.5) : 0; // how wide the pavement either side is, in units
    // look: how the paint goes. 0 none, 1 two ways, 2 one way, 3 motorway; + 10 where people cross
    const look = foot_ ? w.kind === 'track' ? 21 : 20 : w.rank < 1 || w.half < 9.5 ? 0 : w.kind === 'motorway' ? 3 : (w.one ? 2 : 1) + (dense > 0.4 ? 10 : 0);
    const lay = (list, half, y, start) => {
      let bin = null, S = null, first = 0;
      for (let i = 0; i < P.length; i++) {
        const p = P[i], b = binOf(p.x, p.y), put = () => { for (const k of [-1, 1]) { const x = p.x + p.nx * k * half / u, z = p.y + p.ny * k * half / u; S.pos.push(x * u, (w.high ? p.h : H(x, z)) + y, z * u); S.road.push(k * half, p.s * u + start, w.half, p.gap * u); S.look.push(look, dense); } };
        if (b !== bin) { if (S) put(); if (S && i) S.idx.push(first, first + 1, first + 2, first + 1, first + 3, first + 2); bin = b; S = b[list] ||= strip(); first = S.pos.n / 3; put(); if (i === P.length - 1) break; continue; }
        put(); const q = S.pos.n / 3 - 4; if (i && q >= first) S.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); first = S.pos.n / 3 - 2;
      }
    };
    const start = 0; // lamps stand at 40, 136, 232... along it, and the paint knows
    if (walk || foot_) lay('paths', foot_ ? w.half : w.half + walk, foot_ ? 0.02 : 0.04, start);
    if (!foot_) lay('roads', w.half, 0.07, start);
    // A bridge's railings, sides and legs, and what to ride on.
    if (w.high) for (let i = 1; i < P.length; i++) {
      const a = P[i - 1], b = P[i], lift = Math.min(a.h - H(a.x, a.y), b.h - H(b.x, b.y));
      deckList.push(a.x * u, a.y * u, a.h, b.x * u, b.y * u, b.h, w.half, lift);
      if (lift < 2) continue;
      const S = sideList, f = S.pos.n / 3, tone = [0.42, 0.42, 0.41];
      for (const k of [-1, 1]) {
        const o0 = S.pos.n / 3, ax = a.x + a.nx * k * w.half / u, ay = a.y + a.ny * k * w.half / u, bx = b.x + b.nx * k * w.half / u, by = b.y + b.ny * k * w.half / u;
        const open = fromStreets((ax + bx) / 2 + (a.nx * k) * 2, (ay + by) / 2 + (a.ny * k) * 2, w) < 0 ? 0 : 3.2; // no railing where another carriageway joins on
        for (const [p, x, y] of [[a, ax, ay], [b, bx, by]]) for (const h of [-4, open]) { S.pos.push(x * u, p.h + h, y * u); S.col.push(...tone); }
        S.idx.push(o0, o0 + 1, o0 + 2, o0 + 1, o0 + 3, o0 + 2);
      }
      S.idx.push(f, f + 2, f + 4, f + 2, f + 6, f + 4); // from below
      if (lift > 9 && i % 2 === 0) { const g = H(a.x, a.y), wet = at(water, a.x, a.y); if (!wet && fromStreets(a.x, a.y, w, false) > 2 && !at(house, a.x, a.y)) for (const k of w.half > 14 ? [-0.6, 0.6] : [0]) { const x = (a.x + a.nx * k * w.half / u) * u, z = (a.y + a.ny * k * w.half / u) * u, r = 1.8, q = S.pos.n / 3; for (const [i_, j_] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (const y of [g - 2, a.h - 3]) { S.pos.push(x + i_ * r, y, z + j_ * r); S.col.push(...tone); } for (let e = 0; e < 4; e++) { const p = q + e * 2, m = q + (e + 1) % 4 * 2; S.idx.push(p, p + 1, m, m, p + 1, m + 1); } } }
    }
    // What lines a street: trees, lamps, parked cars and people, clear of crossings and of whatever else is there.
    if (w.drives && w.rank > 0 && !w.high && !w.ramp && w.kind !== 'motorway') {
      const along = (gap, from, f) => { let k = 1; for (let d = from; d < long * u; d += gap) { while (k < P.length - 1 && P[k].s * u < d) k++; const a = P[k - 1], b = P[k], t = clamp((d / u - a.s) / (b.s - a.s || 1), 0, 1); f({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, nx: -b.dy, ny: b.dx, dx: b.dx, dy: b.dy, gap: (a.gap + (b.gap - a.gap) * t) * u }); } };
      const open = (x, y) => !at(overhead, x, y), free = (x, y, room) => x > 0 && y > 0 && x < E && y < E && fromStreets(x, y, w) * u > room && !at(house, x, y) && !at(water, x, y) && open(x, y);
      const seed = key(w.line[0], w.line[1]), wild = 1 - dense; let i = 0;
      if (walk > 8 || wild > 0.6 && land.style !== 3) along(27, 14, q => { for (const k of [-1, 1]) { i++; if (q.gap < 24 || chance(seed, i, 1) > land.trees * (w.rank > 1 ? 1.35 : 0.8)) continue; const r = (w.half + (wild > 0.6 ? 14 : 3.2)) / u * k, x = q.x + q.nx * r, y = q.y + q.ny * r; if (free(x, y, 2)) (land.palm && chance(seed, i, 12) < land.palm ? palms : trees).push(x * u, H(x, y), y * u, 0.62 + 0.3 * chance(seed, i, 2)); } });
      if (dense > 0.25 || w.rank > 3) { let m = 0; along(96, 40, q => { const k = m++ % 2 ? -1 : 1; if (q.gap < 9) return; const r = (w.half + 1.7) / u * k, x = q.x + q.nx * r, y = q.y + q.ny * r; if (free(x, y, 0.5)) lamps.push(x * u, H(x, y), y * u, Math.atan2(-q.nx * k, -q.ny * k)); }); }
      if (walk && w.half > 11) along(19.5, 20, q => { for (const k of [-1, 1]) { i++; if (q.gap < 26 || chance(seed, i, 3) > (w.rank < 3 ? 0.62 : 0.2) * (land.parking ?? 1)) continue; const r = (w.half - 3.4) / u * k, x = q.x + q.nx * r, y = q.y + q.ny * r; if (fromStreets(x, y, w) * u < 8) continue; const forward = w.one || (k > 0) !== land.left ? 1 : -1; cars.push(x * u, H(x, y), y * u, Math.atan2(-q.dx * forward, -q.dy * forward), Math.floor(chance(seed, i, 4) * 997)); } });
      if (walk > 8) along(46, 23, q => { i++; if (q.gap < 12 || chance(seed, i, 5) > 0.55) return; const k = chance(seed, i, 6) < 0.5 ? 1 : -1, r = (w.half + 5 + 3.5 * chance(seed, i, 7)) / u * k, x = q.x + q.nx * r, y = q.y + q.ny * r; if (free(x, y, 1.5)) folk.push(x * u, H(x, y), y * u, Math.atan2(-q.dx, -q.dy)); });
      // Ramps, on long straight level stretches.
      if (w.half > 9.5) { let from = 0; for (let j = 1; j < P.length; j++) { const a = P[from], b = P[j], bend = Math.abs(a.dx * b.dy - a.dy * b.dx) > 0.05; if (bend || j === P.length - 1) { const e = P[bend ? j - 1 : j], run = (e.s - a.s) * u; if (run > 420 && chance(seed, j, 8) < 0.5) { const t = 0.32 + 0.2 * chance(seed, j, 9), x = a.x + (e.x - a.x) * t, y = a.y + (e.y - a.y) * t, sx = a.dx, sy = a.dy; let flat = 0, gap = 1e9; for (let d = -120; d < 420; d += 20) { flat = Math.max(flat, Math.abs(H(x + sx * d / u, y + sy * d / u) - H(x, y))); } for (const q of P) if (Math.abs(q.s - (a.s + (e.s - a.s) * t)) * u < 60) gap = Math.min(gap, q.gap * u);
        if (flat < 9 && gap > 3) { const flip = w.one || chance(seed, j, 10) < 0.5 ? 1 : -1, side_ = w.one ? 0 : (land.left ? -1 : 1) * Math.max(0, w.half / 2 - 1); ramps.push({ x: (x - sy * flip * side_ / u) * u, z: (y + sx * flip * side_ / u) * u, yaw: Math.atan2(-sx * flip, -sy * flip), pick: chance(seed, j, 11), run }); } } from = j; } } }
    }
    // For the traffic: the stretches between crossings.
    if (w.drives && (w.rank > 0 || dense < 0.4)) {
      let from = 0; const flip = w.back;
      for (let i = 1; i < P.length; i++) { const p = P[i], end = i === P.length - 1; if (!end && !(p.gap < 0 && P[i].gap <= P[i - 1].gap && P[i].gap <= P[i + 1].gap && armsAt(p.x, p.y) > 2)) continue; const pts = P.slice(from, i + 1); if (flip) pts.reverse(); if ((P[i].s - P[from].s) * u > 12) edges.push({ pts: Float32Array.from(pts.flatMap(q => [q.x * u, q.h, q.y * u])), half: w.half, one: w.one, rank: w.rank, a: key(pts[0].x, pts[0].y), b: key(pts.at(-1).x, pts.at(-1).y) }); from = i; }
    }
  }

  // ---- Woods and parks: trees here and there, more of them in a wood.
  { const most = o.phone ? 900 : 2600, gap = E / 88; let made = 0;
    for (let j = 0; j < 88; j++) for (let i = 0; i < 88 && made < most; i++) { const x = (i + chance(tx * 88 + i, ty * 88 + j, 1)) * gap, y = (j + chance(tx * 88 + i, ty * 88 + j, 2)) * gap, g = at(green, x, y); if (chance(tx * 88 + i, ty * 88 + j, 3) > (g > 250 ? 0.95 : g > 230 ? 0.2 : 0) || at(water, x, y) || at(house, x, y) || fromStreets(x, y) * u < 9) continue; made++; trees.push(x * u, H(x, y), y * u, 0.75 + 0.55 * chance(i, j, 4)); } }

  // ---- Buildings
  const wall = () => ({ pos: new List(), nor: new List(Int8Array), uv: new List(), look: new List(), tint: new List(Uint8Array), idx: new List(Uint32Array) }), hits = new List(), shops = new List();
  const looks = o.looks; // [[across, up, bay, floor], ...] as in town.js
  const BRICK = [0, 1, 0, 1, 4], STONE = ['#efe6d8', '#e4d8c4', '#d9cdbd', '#cfc5b6', '#e8dfd0'], CREAM = ['#f0e4cb', '#eadcc0', '#f4ead6', '#e6dac6', '#efe2d0'], PALE = ['#f2f0ec', '#dcd9d2', '#cfccc6', '#e9e2d6', '#c4beb4', '#b9a999'];
  const hex = c => { const m = /^#([0-9a-f]{6})$/i.exec(c || '') || (/^#([0-9a-f]{3})$/i.exec(c || '') || [])[1]?.replace(/./g, '$&$&').match(/(.*)/); if (!m) return null; const v = parseInt(m[1], 16); return [v >> 16, v >> 8 & 255, v & 255]; };
  let blocks = 0;
  for (const f of homes) {
    const top = Math.max(2.6, f.render_height || 6), low = f.render_min_height || 0, said = hex(f.colour);
    if (top - low < 0.8) continue;
    for (const rings of shapes(f)) {
      const outer = rings[0]; let cx = 0, cy = 0; for (let i = 0; i < outer.length; i += 2) { cx += outer[i]; cy += outer[i + 1]; } cx /= outer.length / 2; cy /= outer.length / 2;
      if (cx < -20 || cy < -20 || cx > E + 20 || cy > E + 20 && false) continue;
      if (o.clear?.some(([x, y, r]) => Math.hypot(cx - x, cy - y) < r)) continue;
      const kept = rings.map(r => crop(r)).filter(Boolean); if (!kept.length) continue;
      const big = Math.abs(area(outer)) * u * u / 9; if (big < 7) continue;
      const seed = (Math.round(cx) + tx * E) * 7 + (Math.round(cy) + ty * E) * 13, r1 = chance(seed, 1), r2 = chance(seed, 2);
      let ground = 1e9, up_ = -1e9; for (let i = 0; i < kept[0].length; i += 2) { const h = H(kept[0][i], kept[0][i + 1]); ground = Math.min(ground, h); up_ = Math.max(up_, h); }
      if (up_ - ground > 60) up_ = ground + 60;
      // Its front.
      let look, tint, roof;
      const metres = top - low, blue = said && said[2] > said[0] + 14, red = said && said[0] > said[2] + 45 && said[0] < 215, darkish = said && Math.max(...said) < 105;
      if (land.style === 1) { const old = top < 34; look = old && looks.length > 8 ? 8 : top > 45 ? [2, 3, 5][r1 * 3 | 0] : 6; tint = said && !blue ? said.map(v => 140 + v * 0.45) : hex(CREAM[r2 * 5 | 0]); roof = old ? [118, 126, 136] : [120, 118, 114]; }
      else if (land.style === 2) { look = top > 60 ? [2, 3, 5, 3][r1 * 4 | 0] : looks.length > 9 && r1 < 0.62 ? 9 : [6, 7, 5, 0][r1 * 4 | 0]; tint = said ? said.map(v => 90 + v * 0.65) : hex(PALE[r2 * 6 | 0]); roof = [150, 148, 144]; }
      else {
        if (blue || darkish) { look = r1 < 0.7 ? 2 : 3; tint = said.map(v => 120 + v * 0.6); } else if (red) { look = r1 < 0.6 ? 0 : 1; tint = said.map(v => 150 + v * 0.45); }
        else if (said) { look = top > 70 ? r1 < 0.35 ? 5 : r1 < 0.6 ? 7 : 6 : r1 < 0.5 ? 6 : 7; tint = said.map(v => Math.min(255, 40 + v * 0.9)); }
        else if (land.look) { const [brick, low_, high_] = WALLS[land.look]; if (top > 45) { look = high_[r1 * 5 | 0]; tint = look === 2 || look === 3 ? [255, 255, 255] : hex(low_[r2 * low_.length | 0]); } else if (r1 < brick) { look = BRICK[r2 * 5 | 0]; tint = [255, 255, 255]; } else { look = chance(seed, 6) < 0.5 ? 6 : 7; tint = hex(low_[r2 * low_.length | 0]); } }
        else if (top > 85) { look = [2, 3, 2, 5, 6][r1 * 5 | 0]; tint = [255, 255, 255]; } else if (r1 < 0.62) { look = BRICK[r2 * 5 | 0]; tint = [255, 255, 255]; } else { look = r2 < 0.5 ? 6 : 7; tint = hex(STONE[r2 * 5 | 0]); }
        roof = r2 < 0.5 ? [78, 74, 70] : r2 < 0.8 ? [128, 124, 118] : [168, 164, 156];
      }
      if (top < 4.5 && land.style !== 1) look = 6;
      const floor = looks[look][3], bay = look === 9 ? 7.6 : looks[look][2] * (top < 20 ? 0.84 : 1), S = binOf(cx, cy).walls ||= wall(), R = binOf(cx, cy).roofs ||= { pos: new List(), col: new List(Uint8Array), idx: new List(Uint32Array) };
      const slant = land.style === 1 && top > 9 && top < 34 && big > 40 ? 9.5 : 0; // Paris: the top floor is a steep grey roof
      const y0 = low > 0.5 ? up_ + low * M : ground - 1.5, y1 = up_ + top * M - slant, rise_ = y1 - (low > 0.5 ? y0 : up_), storey = rise_ < 60 ? Math.min(floor, 8.7) : floor, floors = Math.max(1, Math.round(rise_ / storey)), below = low > 0.5 ? 0 : (up_ - ground + 1.5) / storey, v0 = low > 0.5 ? Math.round((y0 - up_) / storey) : 0; // low houses have low rooms
      const tall = y1 - up_ > 75 ? 1 : 0, first = S.pos.n / 3; blocks++;
      const inner = [];
      for (const ring of kept) {
        const n = ring.length / 2; let run = Math.floor(chance(seed, 3) * 6); const out = [];
        for (let i = 0; i < n; i++) {
          const ax = ring[i * 2], ay = ring[i * 2 + 1], j = (i + 1) % n, bx = ring[j * 2], by = ring[j * 2 + 1], l = Math.hypot(bx - ax, by - ay), rim = ax === bx && (ax === 0 || ax === E) || ay === by && (ay === 0 || ay === E);
          out.push(l > 0 ? [(by - ay) / l, -(bx - ax) / l, rim] : [0, 0, true]);
          if (l < 0.3 || rim) continue;
          const nx = (by - ay) / l, ny = -(bx - ax) / l, wide = l * u, bays = wide > bay * 0.8 ? Math.max(1, Math.round(wide / bay)) : wide / bay, u0 = wide > bay * 0.8 ? Math.ceil(run) : run, u1 = u0 + bays, q = S.pos.n / 3; run = u1;
          for (const [x, y, uu, h, vv] of [[bx, by, u0, y0, v0 - below], [ax, ay, u1, y0, v0 - below], [ax, ay, u1, y1, v0 + floors], [bx, by, u0, y1, v0 + floors]]) { S.pos.push(x * u, h, y * u); S.nor.push(nx * 127, 0, ny * 127, 0); S.uv.push(uu, vv); S.look.push(look, looks[look][0], looks[look][1], seed % 997); S.tint.push(...tint, 255); }
          S.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
          if (low < 3.2) hits.push(ax * u, ay * u, bx * u, by * u, y1 + slant);
          // A shop on the ground floor, if it looks on to a street.
          if (low < 0.5 && wide > 13 && metres > 5 && up_ - ground < 6 && shops.n < 60000) { const mx = (ax + bx) / 2, my = (ay + by) / 2; let best = 40 / u, rank = 0; touch(mx + nx * 6, my + ny * 6, s => { if (s[5].rank < 1 || s[5].bridge) return; const d = off(s, mx + nx * 3, my + ny * 3) - s[4]; if (d < best) { best = d; rank = s[5].rank; } }); if (best < 26 / u && best > -1 && chance(seed, i, 5) < (rank > 2 ? 0.95 : rank > 1 ? 0.8 : land.style === 0 ? 0.45 : land.style === 3 ? 0.35 : 0.6) && (land.style !== 3 || metres > 5 && big > 150)) shops.push(bx * u, by * u, ax * u, ay * u, H(mx, my), nx, ny, Math.floor(chance(seed, i, 6) * 997)); }
        }
        if (slant) { // drawn in at the top
          const q = R.pos.n / 3, a = area(ring); const ins = [];
          for (let i = 0; i < n; i++) { const p = out[(i + n - 1) % n], c = out[i]; let mx = p[0] * !p[2] + c[0] * !c[2], my = p[1] * !p[2] + c[1] * !c[2]; const l = Math.hypot(mx, my) || 1; const k = Math.min(1.5, 1 / Math.max(0.5, l / 2)) * (4.2 / u); ins.push(ring[i * 2] - mx / l * k, ring[i * 2 + 1] - my / l * k); }
          const safe = area(ins) * a > 0 && Math.abs(area(ins)) > Math.abs(a) * 0.25 ? ins : ring;
          for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (out[i][2]) continue; const o0 = R.pos.n / 3; for (const [r, h, k] of [[ring, y1, 0], [ring, y1, 1], [safe, y1 + slant, 1], [safe, y1 + slant, 0]]) { const m = k ? i : j; R.pos.push(r[m * 2] * u, h, r[m * 2 + 1] * u); R.col.push(roof[0] * 0.82, roof[1] * 0.82, roof[2] * 0.85, 255); } R.idx.push(o0, o0 + 1, o0 + 2, o0, o0 + 2, o0 + 3); }
          inner.push(safe);
        } else inner.push(ring);
      }
      // Its roof, a little below the top of the walls.
      const flat = [], holes = []; for (const r of inner) { if (flat.length) holes.push(flat.length / 2); for (const v of r) flat.push(v); }
      const tri = earcut(flat, holes), q = R.pos.n / 3, h = y1 + slant - (slant ? 0 : Math.min(2, (y1 - y0) * 0.1));
      for (let i = 0; i < flat.length; i += 2) { R.pos.push(flat[i] * u, h, flat[i + 1] * u); R.col.push(roof[0], roof[1], roof[2], 255); }
      for (let i = 0; i < tri.length; i += 3) { const [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]], up = (flat[b * 2] - flat[a * 2]) * (flat[c * 2 + 1] - flat[a * 2 + 1]) - (flat[c * 2] - flat[a * 2]) * (flat[b * 2 + 1] - flat[a * 2 + 1]); up < 0 ? R.idx.push(q + a, q + b, q + c) : R.idx.push(q + a, q + c, q + b); }
      // Boxes and, in New York, water tanks up there.
      const box = (x, z, y, w, h_, l, c, sides = 4) => { const q = R.pos.n / 3; for (let i = 0; i < sides; i++) { const a = (i + 0.5) / sides * Math.PI * 2, k = sides === 4 ? Math.SQRT1_2 * 2 : 1; for (const t of [0, 1]) { R.pos.push(x + Math.cos(a) * w * k / 2, y + t * h_, z + Math.sin(a) * l * k / 2); R.col.push(...c, 255); } } for (let i = 0; i < sides; i++) { const a = q + i * 2, b = q + (i + 1) % sides * 2; R.idx.push(a, a + 1, b, b, a + 1, b + 1); if (i > 1) R.idx.push(q + 1, q + i * 2 + 1, q + i * 2 - 1); } };
      if (big > 160 && !slant && top > 11 && kept.length === 1) for (let k = 0; k < 3; k++) { const x = cx + (chance(seed, k, 7) - 0.5) * Math.sqrt(big) * 0.6 * M / u, y = cy + (chance(seed, k, 8) - 0.5) * Math.sqrt(big) * 0.6 * M / u; let in_ = false; for (let i = 0, j = outer.length / 2 - 1; i < outer.length / 2; j = i++) { const yi = outer[i * 2 + 1], yj = outer[j * 2 + 1]; if (yi > y !== yj > y && x < (outer[j * 2] - outer[i * 2]) * (y - yi) / (yj - yi) + outer[i * 2]) in_ = !in_; } if (!in_ || x < 0 || y < 0 || x > E || y > E) continue;
        if (k === 0 && land.style === 0 && top < 110 && r2 < 0.6) { for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) box(x * u + a * 3, y * u + b * 3, h, 0.6, 9, 0.6, [60, 54, 48]); box(x * u, y * u, h + 9, 9.5, 10, 9.5, [92, 62, 42], 10); box(x * u, y * u, h + 19, 6, 2.6, 6, [66, 54, 46], 10); }
        else box(x * u, y * u, h, 5 + 9 * chance(seed, k, 9), 4 + 6 * chance(seed, k, 10), 5 + 8 * chance(seed, k, 11), [140, 137, 131]); }
    }
  }

  // The track: a bed with two rails, a wall under it where it climbs, legs where it runs over the streets.
  { const S = sideList, quad = (p, c) => { const q = S.pos.n / 3; for (const v of p) { S.pos.push(...v); S.col.push(...c); } S.idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }, stood = new Set();
    for (const r of track) { const P = r.P; let since = 40; for (let i = 1; i < P.length; i++) { const [ax, ay, ah] = P[i - 1], [bx, by, bh] = P[i], l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l, low = Math.min(ah - H(ax, ay), bh - H(bx, by));
        const e = (k, h, end) => end ? [bx * u + nx * k, bh + h, by * u + ny * k] : [ax * u + nx * k, ah + h, ay * u + ny * k], strip = (k0, h0, k1, h1, c) => quad([e(k0, h0), e(k1, h1), e(k0, h0, 1), e(k1, h1, 1)], c);
        strip(-6.3, 0, 6.3, 0, [0.3, 0.28, 0.26]); for (const k of [-2.2, 2.2]) strip(k - 0.28, 0.34, k + 0.28, 0.34, [0.5, 0.46, 0.43]);
        if (r.high) { strip(-6.3, -3.6, 6.3, -3.6, [0.17, 0.17, 0.165]); for (const k of [-6.3, 6.3]) strip(k, -3.6, k, 1.2, [0.47, 0.47, 0.45]); } else if (low > 1.2) for (const k of [-6.3, 6.3]) { const a = e(k, 0), b = e(k, 0, 1); quad([a, [a[0], H(ax, ay) - 1, a[2]], b, [b[0], H(bx, by) - 1, b[2]]], [0.44, 0.43, 0.4]); if (low > 3 && fromStreets(ax, ay, null, false) * u > 8 && fromStreets(bx, by, null, false) * u > 8) hits.push(a[0], a[2], b[0], b[2], Math.max(ah, bh)); }
        if (!r.high || (since += l * u) < 62) continue; const g = H(bx, by); if (fromStreets(bx, by, null, false) * u < 7 || at(house, bx, by)) continue; const spot = key(bx * u / 15, by * u / 15); since = 0; if (stood.has(spot)) continue; stood.add(spot);
        const X = bx * u, Z_ = by * u, t = [0.45, 0.45, 0.43]; for (const [w0, d0, lo, hi] of [[1.9, 1.9, g - 2, bh - 3.6], [6.2, 2.1, bh - 5.8, bh - 3.6]]) { const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i_, j_]) => [X + nx * i_ * w0 - ny * j_ * d0, Z_ + ny * i_ * w0 + nx * j_ * d0]); for (let q = 0; q < 4; q++) { const a = c[q], b = c[(q + 1) % 4]; quad([[a[0], hi, a[1]], [a[0], lo, a[1]], [b[0], hi, b[1]], [b[0], lo, b[1]]], t); } quad([c[0], c[1], c[3], c[2]].map(([x, z]) => [x, lo, z]), t); }
        legs.push([X, Z_, 2.4, bh - g, 'Into a pillar']); } } }
  // Scooters along the kerb, a few side by side.
  const scooters = new List(); if (land.scooters) for (const w of ways) { if (!w.drives || w.rank < 1 || w.high || w.ramp || w.kind === 'motorway') continue; const seed = key(w.line[0], w.line[1]) + 7; for (let i = 0, n = 0; i + 3 < w.line.length; i += 2) { const [ax, ay, bx, by] = w.line.slice(i, i + 4), l = Math.hypot(bx - ax, by - ay) * u; for (let d = 45; d < l - 45; d += 62, n++) { if (chance(seed, n, 21) > land.scooters) continue; const k = chance(seed, n, 22) < 0.5 ? -1 : 1, dx = (bx - ax) / l * u, dy = (by - ay) / l * u, many = 2 + (chance(seed, n, 23) * 4 | 0);
      for (let q = 0; q < many; q++) { const s = (d + q * 3.1) / l, r = (w.half + 3) / u * k, x = ax + (bx - ax) * s - dy * r, y = ay + (by - ay) * s + dx * r; if (x < 2 || y < 2 || x > E - 2 || y > E - 2 || fromStreets(x, y, w) * u < 3 || at(house, x, y) || at(water, x, y) || at(overhead, x, y)) continue; scooters.push(x * u, H(x, y), y * u, Math.atan2(dy * k, -dx * k) + 0.25 * (chance(seed, n * 9 + q, 24) - 0.5), chance(seed, n * 9 + q, 25) * 97 | 0); } } } }
  // ---- The ground itself: heights, and how dry and how snowy it is there. The graphics chip makes hills of them.
  const heights = lie(grid, (i, j, h) => { const la = latOf((ty + (j - 2.5) / N) / side), m = h / M; return [dry(la, lonOf((tx + (i - 2.5) / N) / side), m), smooth(3000 - Math.abs(la) * 22, 3500 - Math.abs(la) * 22, m)]; });
  for (const w of ways) if (w.drives && !w.bridge) for (let i = 0; i + 3 < w.line.length; i += 2) { const ax = w.line[i], ay = w.line[i + 1], bx = w.line[i + 2], by = w.line[i + 3], l = Math.hypot(bx - ax, by - ay) || 1, k = (w.half + 1) / u, nx = -(by - ay) / l * k, ny = (bx - ax) / l * k; paint(urban, size, [[ax + nx, ay + ny, bx + nx, by + ny, bx - nx, by - ny, ax - nx, ay - ny]], (m, j) => { if (m[j] < 200) m[j] = 200; }); }
  // One picture for all of it: what grows (0 sand, 128 nothing, 255 trees), paving, water, houses. Softened a little.
  const mask = new Uint8Array(size * size * 4), soft = (m, i, x, y) => { const l = x ? -1 : 0, r = x < size - 1 ? 1 : 0, a = y ? -size : 0, b = y < size - 1 ? size : 0; return (m[i] * 4 + (m[i + l] + m[i + r] + m[i + a] + m[i + b]) * 2 + m[i + l + a] + m[i + r + a] + m[i + l + b] + m[i + r + b]) >> 4; };
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) { mask[i * 4] = soft(green, i, x, y); mask[i * 4 + 1] = urban[i]; mask[i * 4 + 2] = soft(water, i, x, y); mask[i * 4 + 3] = soft(house, i, x, y); }

  // Street names, with where they run.
  const names = []; for (const f of raw.transportation_name || []) if (f.type === 2 && (f.name || f.ref)) for (const l of f.lines) names.push({ name: f['name:latin'] && /[^\u0000-\u024f]/.test(f.name || '') ? f['name:latin'] : f.name || f.ref, line: Float32Array.from(l, v => v * u) });
  for (const b of bins) { if (b.walls) soften(b.walls.tint); if (b.roofs) soften(b.roofs.col); }
  const done = b => b && Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.done()]));
  return {
    tx, ty, size: T, grid, style: land.style, left: land.left, middle: land.middle, blocks,
    heights, mask, maskSize: size,
    bins: bins.map(b => ({ walls: done(b.walls), roofs: done(b.roofs), roads: done(b.roads), paths: done(b.paths) })), sides: done(sideList),
    decks: deckList.done(), hits: hits.done(), shops: shops.done(), trees: trees.done(), palms: palms.done(), lamps: lamps.done(), cars: cars.done(), folk: folk.done(), ramps, edges, names, rails, posts: legs, scooters: scooters.done(),
  };
}

// ---------------------------------------------------------------- the Dunes: nothing but desert, for ever
export const DUNE = 1536; // the side of a square of it, in units
const swell = (x, z, seed) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * u * (u * (u * 6 - 15) + 10), b = v * v * v * (v * (v * 6 - 15) + 10); return (chance(i, j, seed) * (1 - a) + chance(i + 1, j, seed) * a) * (1 - b) + (chance(i, j + 1, seed) * (1 - a) + chance(i + 1, j + 1, seed) * a) * b; };
// Height of the sand, x and z in units: long ridges across the wind, gentle on one side and steep on the other, over broad swells.
export function dune(x, z) {
  const broad = swell(x / 2600, z / 2600, 1), warp = swell(x / 900, z / 900, 2) * 2.4 + swell(x / 360, z / 360, 3) * 0.5;
  const ridge = (p, k) => { const t = p - Math.floor(p), up = t < k ? t / k : (1 - t) / (1 - k); return up * up * (3 - 2 * up); };
  const big = ridge(z / 820 + x / 5200 + warp, 0.66), small = ridge(z / 270 - x / 1900 + warp * 1.7, 0.64), tall = 0.25 + 0.75 * smooth(0.25, 0.75, swell(x / 1700 + 9, z / 1700, 4));
  return broad * 70 + big * 66 * tall + small * 9 * (0.4 + swell(x / 700, z / 700, 5)) * (1 - 0.5 * big);
}
export function dunes({ tx, ty, phone }) {
  const T = DUNE, grid = new Float32Array(WIDE * WIDE); for (let j = 0; j < WIDE; j++) for (let i = 0; i < WIDE; i++) grid[j * WIDE + i] = dune((tx + (i - 2.5) / N) * T, (ty + (j - 2.5) / N) * T);
  const H = (x, z) => rise(grid, x / T, z / T), rocks = [], palms = [], ramps = [];
  // Ramps stand where the ground is level enough, and point up the wind, over the ridges.
  for (let k = 0; k < 7; k++) { const x = (0.1 + 0.8 * chance(tx, ty, 20 + k)) * T, z = (0.2 + 0.7 * chance(tx, ty, 30 + k)) * T; let most = 0; for (const [a, b] of [[0, 60], [0, -45], [9, 0], [-9, 0], [0, 25], [0, -20]]) most = Math.max(most, Math.abs(H(x + a, z + b) - H(x, z))); if (most < 6 && ramps.every(r => Math.hypot(r.x - x, r.z - z) > 260) && ramps.length < 3) ramps.push({ x, z, yaw: 0, pick: chance(tx, ty, 40 + k), run: 900 }); }
  const clear = (x, z) => ramps.every(r => Math.abs(r.x - x) > 24 || Math.abs(r.z - z) > 260);
  for (let k = 0; k < (phone ? 5 : 9); k++) { const x = chance(tx, ty, 50 + k) * T, z = chance(tx, ty, 70 + k) * T; if (clear(x, z)) rocks.push(x, H(x, z), z, 1.4 + 4.5 * chance(tx, ty, 90 + k) ** 2, chance(tx, ty, 95 + k) * 6.28); }
  if (chance(tx, ty, 9) < 0.14) { let x = 0, z = 0, low = 1e9; for (let k = 0; k < 40; k++) { const a = (0.15 + 0.7 * chance(tx, ty, 100 + k)) * T, b = (0.15 + 0.7 * chance(tx, ty, 200 + k)) * T, h = H(a, b); if (h < low) { low = h; x = a; z = b; } } for (let k = 0; k < 11; k++) { const a = x + (chance(tx, k, 7) - 0.5) * 110, b = z + (chance(ty, k, 8) - 0.5) * 110; if (clear(a, b)) palms.push(a, H(a, b), b, 0.8 + 0.5 * chance(tx, k, 9)); } }
  const none = new Float32Array(0), mask = new Uint8Array(4);
  return { tx, ty, size: T, grid, style: 9, blocks: 0, heights: lie(grid, () => [1, 0]), mask, maskSize: 1, bins: [], sides: null, decks: none, hits: none, shops: none, trees: none, lamps: none, cars: none, folk: none, ramps, rocks: Float32Array.from(rocks), palms: Float32Array.from(palms), edges: [], names: [] };
}
// Everything in it that can be handed over instead of copied.
export function parts(t) { const out = new Set(), go = v => { if (ArrayBuffer.isView(v)) out.add(v.buffer); else if (v && typeof v === 'object') Object.values(v).forEach(go); }; go(t); return [...out]; }

// Joins what belongs together: lines of [x, y, z, ...] whose ends meet and run on in the same direction. Gives back { at: [x, y, z, ...], s: [how far along], long }.
export function chains(lines, near = 7) {
  const left = lines.map(l => [...l]).filter(l => l.length > 5), out = [];
  const dir = (l, end) => { const n = l.length, [a, b] = end ? [n - 6, n - 3] : [3, 0], x = l[b] - l[a], z = l[b + 2] - l[a + 2], d = Math.hypot(x, z) || 1; return [x / d, z / d]; }; // outwards
  const flip = l => { const r = []; for (let i = l.length - 3; i >= 0; i -= 3) r.push(l[i], l[i + 1], l[i + 2]); return r; };
  while (left.length) {
    let c = left.pop();
    for (const turn of [0, 1]) { if (turn) c = flip(c); for (let go = true; go;) { go = false; const n = c.length, [dx, dz] = dir(c, true); let best = -1, most = 0.86, over = false;
      for (let i = 0; i < left.length; i++) { const l = left[i], m = l.length; for (const end of [false, true]) { const k = end ? m - 3 : 0; if (Math.abs(l[k] - c[n - 3]) > near || Math.abs(l[k + 2] - c[n - 1]) > near) continue; const [x, z] = dir(l, end), same = -(x * dx + z * dz); if (same > most) { most = same; best = i; over = end; } } }
      if (best >= 0) { const l = left.splice(best, 1)[0]; c.push(...(over ? flip(l) : l).slice(3)); go = true; } } }
    const s = [0]; for (let i = 3; i < c.length; i += 3) s.push(s.at(-1) + Math.hypot(c[i] - c[i - 3], c[i + 2] - c[i - 1])); out.push({ at: c, s, long: s.at(-1) });
  }
  return out;
}
export function along(c, d, out) { // the spot d units along
  let a = 0, b = c.s.length - 1; d = Math.min(c.long, Math.max(0, d)); while (b - a > 1) { const m = (a + b) >> 1; if (c.s[m] <= d) a = m; else b = m; } const t = (d - c.s[a]) / (c.s[b] - c.s[a] || 1); return out.set(c.at[a * 3] + (c.at[b * 3] - c.at[a * 3]) * t, c.at[a * 3 + 1] + (c.at[b * 3 + 1] - c.at[a * 3 + 1]) * t, c.at[a * 3 + 2] + (c.at[b * 3 + 2] - c.at[a * 3 + 2]) * t); }
