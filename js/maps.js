// The maps page: places to ride, and a real map of the world to tap anywhere on.
import { across, down, latOf, lonOf } from './atlas.js';

const turn = deg => -deg * Math.PI / 180; // a compass bearing, as the game counts its turns
// Each city or country with the spots it is known for: name, latitude, longitude, which way he sets off, and what he faces.
export const PLACES = [
  { id: 'ny', name: 'New York', small: 'All of Manhattan, block by block', spots: [['Times Square', 40.7571, -73.9860, 29], ['Brooklyn Bridge', 40.70905, -74.00065, 141], ['Wall Street', 40.7069, -74.0106, 120], ['Fifth Avenue', 40.7484, -73.9847, 209], ['Central Park', 40.7641, -73.9730, 29], ['Harlem', 40.8080, -73.9470, 299], ['Statue of Liberty', 40.6902, -74.0457, 140, 'Statue of Liberty', 1]] },
  { id: 'paris', name: 'Paris', small: 'Every street, the Seine and the tower', spots: [['Eiffel Tower', 48.8609, 2.2908, 144, 'Eiffel Tower'], ['Arc de Triomphe', 48.8712, 2.3022, 296], ['Champs-Élysées', 48.8698, 2.3075, 296], ['Louvre', 48.8622, 2.3328, 118, 'Louvre Pyramid'], ['Montmartre', 48.8841, 2.3388, 0], ['Notre-Dame', 48.8542, 2.3470, 60], ['Bastille', 48.8530, 2.3692, 90]] },
  { id: 'tokyo', name: 'Tokyo', small: 'Neon, side streets, left-hand traffic', spots: [['Shibuya', 35.6604, 139.7005, 320], ['Shinjuku', 35.6938, 139.7012, 90], ['Tokyo Tower', 35.6561, 139.7477, 330, 'Tokyo Tower'], ['Akihabara', 35.6997, 139.7714, 180], ['Ginza', 35.6717, 139.7650, 40], ['Asakusa', 35.7108, 139.7967, 90], ['Skytree', 35.7079, 139.8093, 20, 'Tokyo Skytree']] },
  { id: 'usa', name: 'United States', small: 'The whole country. Tap anywhere on the map', view: [39.5, -98.35, 3.1], spots: [['Las Vegas', 36.1130, -115.1730, 20], ['Golden Gate', 37.8085, -122.4755, 340, 'Golden Gate Bridge'], ['San Francisco', 37.8008, -122.4186, 90], ['Hollywood', 34.1016, -118.3340, 90], ['Miami Beach', 25.7820, -80.1310, 10], ['Chicago', 41.8850, -87.6245, 180], ['Grand Canyon', 36.0738, -112.1537, 20, 'way'], ['Monument Valley', 36.9790, -110.1035, 40, 'way'], ['Yosemite', 37.7156, -119.6771, 62, 'way'], ['Zion', 37.2590, -112.9510, 10], ['Detroit', 42.3314, -83.0458, 330], ['Houston', 29.7604, -95.3698, 60], ['Atlanta', 33.7580, -84.3870, 20], ['New Orleans', 29.9584, -90.0650, 40]] },
  { id: 'france', name: 'France', small: 'Cities, coast, vineyards and the Alps', view: [46.6, 2.6, 5.1], spots: [['Marseille', 43.2961, 5.3750, 60], ['Nice', 43.6950, 7.2650, 240], ['Lyon', 45.7600, 4.8357, 180], ['Chamonix', 45.9237, 6.8694, 40], ['Mont Saint-Michel', 48.6305, -1.5075, 335, 'way'], ['Bordeaux', 44.8410, -0.5740, 200], ['Saint-Tropez', 43.2690, 6.6390, 120]] },
].map(p => ({ ...p, spots: p.spots.map(([name, lat, lon, way, face, exact]) => ({ name, lat, lon, yaw: turn(way), face, exact: !!exact })) }));

const WATER = '#1d2a36', LAND = '#0d0e10', PARK = '#15201a';
export class Chart {
  // ask: gets a piece of the map from the worker. pick(lat, lon): he has tapped somewhere.
  constructor(canvas, ask, pick) {
    Object.assign(this, { canvas, ask, pick, g: canvas.getContext('2d'), x: 0.3, y: 0.38, zoom: 3, pieces: new Map(), pin: null, busy: 0 });
    const held = new Map(); let moved = 0, apart = 0, was = null;
    const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => { held.set(e.pointerId, at(e)); if (held.size === 1) moved = 0; else moved = 99; apart = 0; try { canvas.setPointerCapture(e.pointerId); } catch {} });
    canvas.addEventListener('pointermove', e => {
      const p = held.get(e.pointerId); if (!p) return; const q = at(e);
      if (held.size === 1) { const s = 256 * 2 ** this.zoom; moved += Math.hypot(q[0] - p[0], q[1] - p[1]); if (moved > 7) this.go(this.x - (q[0] - p[0]) / s, this.y - (q[1] - p[1]) / s); }
      held.set(e.pointerId, q);
      if (held.size === 2) { const [a, b] = [...held.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (apart) { const s = 256 * 2 ** this.zoom; this.go(this.x - (mid[0] - was[0]) / s, this.y - (mid[1] - was[1]) / s); this.scale(Math.log2(d / apart), mid); } apart = d; was = mid; }
    });
    const up = e => { const p = held.get(e.pointerId); held.delete(e.pointerId); apart = 0; if (!p || e.type !== 'pointerup' || held.size || moved > 7) return; const [x, y] = this.under(...p); this.mark(latOf(y), lonOf(x)); this.pick(latOf(y), lonOf(x)); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.scale(-e.deltaY * 0.0022, at(e)); }, { passive: false });
    canvas.addEventListener('keydown', e => { const s = 60 / (256 * 2 ** this.zoom), d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (d) { e.preventDefault(); this.go(this.x + d[0], this.y + d[1]); } else if (e.key === '+' || e.key === '=') this.scale(0.5); else if (e.key === '-') this.scale(-0.5); else if (e.key === 'Enter') { this.mark(latOf(this.y), lonOf(this.x)); this.pick(latOf(this.y), lonOf(this.x)); } });
  }
  under(px, py) { const s = 256 * 2 ** this.zoom, { clientWidth: w, clientHeight: h } = this.canvas; return [((this.x + (px - w / 2) / s) % 1 + 1) % 1, this.y + (py - h / 2) / s]; }
  go(x, y) { this.x = (x % 1 + 1) % 1; this.y = Math.min(0.9, Math.max(0.1, y)); this.draw(); }
  scale(by, at) { const { clientWidth: w, clientHeight: h } = this.canvas, [px, py] = at || [w / 2, h / 2], a = 256 * 2 ** this.zoom, x = this.x + (px - w / 2) / a, y = this.y + (py - h / 2) / a; this.zoom = Math.min(16.5, Math.max(1.6, this.zoom + by)); const b = 256 * 2 ** this.zoom; this.go(x - (px - w / 2) / b, y - (py - h / 2) / b); }
  show(lat, lon, zoom) { this.zoom = zoom; this.go(across(lon), down(lat)); }
  mark(lat, lon) { this.pin = [across(lon), down(lat)]; this.draw(); }
  get(z, x, y) {
    const k = `${z}/${x}/${y}`; let p = this.pieces.get(k);
    if (!p && this.busy < 4) { this.busy++; this.pieces.set(k, p = {}); this.ask({ kind: 'map', x, y, z }).then(o => { p.layers = o.layers; }, () => { this.pieces.delete(k); this.lost?.(); }).finally(() => { this.busy--; this.draw(); }); if (this.pieces.size > 90) this.pieces.delete(this.pieces.keys().next().value); }
    return p?.layers ? p : null;
  }
  draw() { if (!this.due) { this.due = 1; requestAnimationFrame(() => { this.due = 0; this.paint(); }); } }
  paint() {
    const { canvas, g } = this, w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return;
    const d = Math.min(2, devicePixelRatio || 1); if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) { canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = LAND; g.fillRect(0, 0, w, h);
    const z = Math.min(14, Math.max(0, Math.floor(this.zoom - 0.6))), n = 2 ** z, s = 256 * 2 ** (this.zoom - z), x0 = this.x * n - w / 2 / s, y0 = this.y * n - h / 2 / s, all = [];
    for (let j = Math.floor(y0); j < y0 + h / s; j++) for (let i = Math.floor(x0); i < x0 + w / s; i++) {
      if (j < 0 || j >= n) continue; const wrap = v => (v % (1 << 30) + (1 << 30)) % (1 << 30); let p = this.get(z, ((i % n) + n) % n, j), k = s / 4096, ox = (i - x0) * s, oy = (j - y0) * s;
      let box = null; if (!p) for (let up = 1; up < 5 && z - up >= 0 && !p; up++) { const q = this.pieces.get(`${z - up}/${(((i >> up) % (n >> up)) + (n >> up)) % (n >> up)}/${j >> up}`); if (q?.layers) { p = q; k = s * 2 ** up / 4096; ox = ((i >> up << up) - x0) * s; oy = ((j >> up << up) - y0) * s; box = 1; } }
      if (p) all.push([p.layers, k, ox, oy, (i - x0) * s, (j - y0) * s, box]);
    }
    const trace = (f, k, ox, oy) => { for (const l of f.lines) for (let q = 0; q < l.length; q += 2) g[q ? 'lineTo' : 'moveTo'](l[q] * k + ox, l[q + 1] * k + oy); };
    for (const [L, k, ox, oy, bx, by] of all) {
      g.save(); g.beginPath(); g.rect(bx - 0.4, by - 0.4, s + 0.8, s + 0.8); g.clip();
      g.fillStyle = PARK; g.beginPath(); for (const f of [...(L.landcover || []), ...(L.park || [])]) if (f.type === 3 && /wood|grass|park|reserve|protected/.test(f.class || '')) trace(f, k, ox, oy); g.fill('evenodd');
      g.fillStyle = WATER; g.beginPath(); for (const f of L.water || []) if (f.type === 3) trace(f, k, ox, oy); g.fill('evenodd');
      const roads = L.transportation || [], put = (test, colour, wide) => { g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); for (const f of roads) if (f.type === 2 && test(f.class)) trace(f, k, ox, oy); g.stroke(); }; g.lineJoin = 'round';
      const u = Math.max(0.5, 2 ** (this.zoom - 14));
      if (z > 11) put(c => /minor|service|tertiary/.test(c), '#4b4e53', Math.max(0.6, 3.5 * u)); if (z > 7) put(c => /primary|secondary/.test(c), '#85898f', Math.max(0.8, 5 * u)); put(c => /motorway|trunk/.test(c), '#d4d7db', Math.max(z > 6 ? 1.3 : 0.7, 6 * u));
      g.strokeStyle = '#9ba0a6'; for (const f of L.boundary || []) if (f.type === 2 && f.maritime !== 1 && (f.admin_level <= 2 || f.admin_level <= 4 && z > 2)) { g.lineWidth = f.admin_level <= 2 ? 1.3 : 0.6; g.setLineDash(f.admin_level <= 2 ? [] : [3, 3]); g.beginPath(); trace(f, k, ox, oy); g.stroke(); } g.setLineDash([]); g.restore();
    }
    g.textAlign = 'center'; g.textBaseline = 'middle'; const taken = [];
    const names = []; for (const [L, k, ox, oy, bx, by, box] of all) if (!box) for (const f of L.place || []) { const x = f.lines[0]?.[0] * k + ox, y = f.lines[0]?.[1] * k + oy; if (x >= bx && y >= by && x < bx + s && y < by + s) names.push([({ continent: 90, country: 0, state: 20, province: 20, city: 10, town: 40, village: 60, suburb: 50, neighbourhood: 70 }[f.class] ?? 80) + (f.rank || 0), f['name:en'] || f['name:latin'] || f.name, x, y, f.class]); }
    for (const [o, name, x, y, kind] of names.sort((a, b) => a[0] - b[0])) {
      if (!name || o >= 90 || taken.length > 34) continue; const big = kind === 'country', size = big ? 15 : kind === 'city' ? 14 : 12; g.font = `${big ? 800 : 600} ${size}px "Roboto Condensed", "Arial Narrow", sans-serif`; const half = g.measureText(name).width / 2 + 5;
      if (x < half || x > w - half || y < 9 || y > h - 9 || taken.some(([a, b, c]) => Math.abs(a - x) < half + c && Math.abs(b - y) < 19)) continue; taken.push([x, y, half]);
      g.lineWidth = 3.5; g.strokeStyle = '#0b0c0ee0'; g.strokeText(name, x, y); g.fillStyle = big ? '#fff' : kind === 'city' || kind === 'town' ? '#e2e5e8' : '#a5abb1'; g.fillText(name, x, y);
    }
    if (this.pin) { const S = s * n, x = (((this.pin[0] - this.x + 0.5) % 1 + 1) % 1 - 0.5) * S + w / 2, y = (this.pin[1] - this.y) * S + h / 2; g.fillStyle = '#e3122b'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x - 4, y - 10, x - 10, y - 13, x - 10, y - 21); g.arc(x, y - 21, 10, Math.PI, 0); g.bezierCurveTo(x + 10, y - 13, x + 4, y - 10, x, y); g.fill(); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y - 21, 3.4, 0, 7); g.fill(); }
  }
}
