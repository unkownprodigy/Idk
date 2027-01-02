// What there is to find round Coast City, the clock at the motocross park, and the map of it all. Everything but the drawing runs in tests/.
import * as land from './land.js';
import * as L from './outlands.js';
import { shore } from './beyond.js';
import { HALF, RADIUS, TUNNEL, place } from './ramps.js';
import * as town from './town.js';
import { clockOf } from './extras.js';

const off = (d, x) => { const p = place(d); return [p.x + x * Math.cos(p.yaw), p.z - x * Math.sin(p.yaw), p.yaw]; }, [CX, CZ] = off(3300, 126), [EX, EZ, EYAW] = off(3090, 126);
// id, name, where it is, how near counts, and where the map sets him down: x, z, which way. high: how far up he has to be.
export const PLACES_ = [
  { id: 'summit', name: 'The summit', x: L.SUMMIT.x, z: L.SUMMIT.z, near: 34, go: [L.CLIMB[150][0], L.CLIMB[150][1], Math.atan2(L.CLIMB[150][0] - L.CLIMB[156][0], L.CLIMB[150][1] - L.CLIMB[156][1])] },
  { id: 'drop', name: 'The Big Drop', x: L.DROP.x, z: L.DROP.z, near: 26, go: [L.SUMMIT.x + 4, L.SUMMIT.z - 30, -0.05] },
  { id: 'wood', name: 'Cabin woods', x: L.CABIN.x, z: L.CABIN.z, near: 46, go: [L.CLIMB[30][0], L.CLIMB[30][1], Math.atan2(L.CLIMB[30][0] - L.CLIMB[36][0], L.CLIMB[30][1] - L.CLIMB[36][1])] },
  { id: 'park', name: 'Motocross park', x: L.TRACK[6][0], z: L.TRACK[6][1], near: 40, go: [L.TRACK[0][0] + 24, L.TRACK[0][1] + 2, Math.PI / 2] },
  { id: 'isle', name: 'Lighthouse island', x: L.ISLE.x, z: L.ISLE.z, near: 110, go: [L.ISLE.x - 130, L.ISLE.z, -Math.PI / 2] },
  { id: 'floats', name: 'Sea ramps', x: 760, z: 600, near: 90, go: [590, 600, -Math.PI / 2] },
  { id: 'pier', name: 'End of the pier', x: 704, z: town.CROSS[0], near: 50, go: [372, town.CROSS[0], -Math.PI / 2] },
  { id: 'head', name: 'The headland', x: CX, z: CZ, near: 90, go: [EX, EZ, EYAW] },
  { id: 'beach', name: 'The beach', x: 420, z: 700, near: 60, go: [400, 800, 0] },
  { id: 'down', name: 'Downtown', x: -345, z: -300, near: 70, go: [-341, 200, 0] },
  { id: 'bowl', name: 'The crater', x: 0, z: 620, near: 60, go: [70, 760, 0.6] },
  { id: 'city', name: 'Coast City', x: 0, z: -720, near: 130, go: [town.AVENUES[0] + 7, -260, 0] },
];
export const FIND = 250, ALL_ = 5000;
export class Explore {
  // save.spots: the ids he has found. He finds one by riding there, not by being set down beside it.
  constructor(save) { this.save = save; save.spots ||= []; save.mx ||= { best: 0, laps: 0, medal: 0 }; this.sent = ''; this.wait = 0; this.lap = null; }
  get left() { return PLACES_.length - this.save.spots.length; }
  send(id) { this.sent = id; this.lap = null; }
  // Looks every quarter of a second. Gives back a place he has just found.
  look(dt, x, z) {
    if ((this.wait -= dt) > 0) return null; this.wait = 0.25;
    if (this.sent) { const p = PLACES_.find(p => p.id === this.sent); if (!p || Math.hypot(x - p.x, z - p.z) > p.near + 30) this.sent = ''; }
    const p = PLACES_.find(p => p.id !== this.sent && !this.save.spots.includes(p.id) && Math.hypot(x - p.x, z - p.z) < p.near); if (p) this.save.spots.push(p.id); return p || null;
  }
  // The park: the clock starts at the arch, and a lap counts once he has been round all of it. Gives back { lap, best, medal } as he finishes one.
  race(dt, x, z) {
    if (z < 1800 || x < -640 || x > 356) { this.lap = null; return null; }
    const o = L.onTrack(x, z, this.at_ ||= {}), s = (o.s - LINE_ + L.ROUND) % L.ROUND, part = Math.floor(s / L.ROUND * 8); let done = null;
    if (this.lap) { this.lap.t += dt; if (o.away > 60) { if ((this.lap.lost += dt) > 6) this.lap = null; } else this.lap.lost = 0; }
    if (o.away > 24) return null;
    if (this.lap && part === this.lap.part + 1) this.lap.part = part;
    if (part === 0 && s < 60 && this.was > L.ROUND - 80) {
      if (this.lap?.part === 7) { const m = this.save.mx, t = this.lap.t, medal = MEDALS.findIndex(k => t <= k.time), rank = medal < 0 ? 0 : 3 - medal; done = { lap: t, best: !m.best || t < m.best, was: m.best, medal: rank > m.medal ? MEDALS[medal] : null }; if (done.best) m.best = t; m.medal = Math.max(m.medal, rank); m.laps++; }
      this.lap = { t: 0, part: 0, lost: 0 };
    }
    this.was = s; return done;
  }
  get line() { return this.lap ? `Lap ${clockOf(this.lap.t)}${this.save.mx.best ? `  Best ${clockOf(this.save.mx.best)}` : ''}` : ''; }
}
export const LINE_ = L.onTrack(...L.TRACK[6]).s;
export const MEDALS = [{ name: 'Gold', time: 52, cash: 2500 }, { name: 'Silver', time: 62, cash: 1200 }, { name: 'Bronze', time: 80, cash: 600 }];

// ---- The map. North is up. to: turns a place in the world into one on the picture.
const LEFT = -1850, TOP = -2400, WIDE = 3800, LONG = 4800;
let base = null;
const to = (c, x, z) => [(x - LEFT) / WIDE * c.width, (z - TOP) / LONG * c.height];
export const fromMap = (u, v) => [LEFT + u * WIDE, TOP + v * LONG];
function paint(w, h) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h; land.survey();
  const step = 2, img = g.createImageData(w, h), put = (i, j, r, gg, b) => { for (let a = 0; a < step; a++) for (let e = 0; e < step; e++) { const k = ((j + a) * w + i + e) * 4; img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = 255; } };
  for (let j = 0; j < h - 1; j += step) for (let i = 0; i < w - 1; i += step) {
    const x = LEFT + i / w * WIDE, z = TOP + j / h * LONG, y = land.height(x, z), lit = Math.max(0.55, Math.min(1.5, 1 + (land.height(x - 8, z - 8) - y) * -0.07 * 1)), s = shore(z), deep = L.isle(x, z);
    if (x < 0 && land.ends(x, z)) { const k = 0.8 + 0.2 * Math.sin(x * 0.03 + z * 0.02); put(i, j, 46 * k, 46 * k, 42 * k); continue; }
    if (x > s && deep < -6.9 && y < -4) { const k = Math.min(1, (x - s) / 500); put(i, j, 34 - 14 * k, 74 - 30 * k, 92 - 32 * k); continue; }
    if (x > 357 && y < 0) { put(i, j, 196, 178, 140); continue; }
    const dirt = L.worn(x, z) > 0.5, k = lit * (0.92 + Math.min(0.5, Math.max(0, y) / 260)); put(i, j, (dirt ? 176 : 84) * k, (dirt ? 138 : 98) * k, (dirt ? 96 : 62) * k);
  }
  g.putImageData(img, 0, 0);
  const at = (x, z) => to(c, x, z), k = w / WIDE, line = (pts, wide, color, closed) => { g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...at(p[0], p[1]))); if (closed) g.closePath(); g.lineWidth = Math.max(1, wide * k); g.strokeStyle = color; g.lineJoin = g.lineCap = 'round'; g.stroke(); };
  const rect = (b, color) => { const [x, y] = at(b.x0, b.z0); g.fillStyle = color; g.fillRect(x, y, (b.x1 - b.x0) * k, (b.z1 - b.z0) * h / LONG); };
  rect({ x0: -270, x1: 270, z0: town.NORTH, z1: town.SOUTH }, '#4b4e52'); rect({ x0: -582, x1: -330, z0: -1430, z1: 307 }, '#4b4e52'); rect({ x0: 357, x1: 641, z0: town.CROSS[0] - 12, z1: town.CROSS[0] + 12 }, '#a98a63'); rect({ x0: 640, x1: 760, z0: town.CROSS[0] - 62, z1: town.CROSS[0] + 62 }, '#a98a63');
  for (const b of town.BUILDINGS) rect(b, '#9da1a6');
  line(land.TRAIL, 16, '#b08a5f', true);
  const loop = Array.from({ length: 160 }, (_, i) => { const p = place(i / 160 * (4 * HALF + 2 * Math.PI * RADIUS)); return [p.x, p.z]; }); line(loop, 74, '#1b1d20', true); line(loop, 8, '#e8d27a', true);
  line(Array.from({ length: 12 }, (_, i) => { const p = place(TUNNEL.from + (TUNNEL.to - TUNNEL.from) * i / 11); return [p.x, p.z]; }), 74, '#5d5a50');
  for (const r of land.JUMPS) { const [x, y] = at(r.x, r.z); g.fillStyle = '#ff7b3d'; g.fillRect(x - 1.5, y - 1.5, 3, 3); }
  return c;
}
// him: { x, z, yaw } or null.
export function drawMap(c, save, him) {
  const w = c.width, h = c.height, g = c.getContext('2d'); if (!base || base.width !== w) base = paint(w, h);
  g.drawImage(base, 0, 0); const u = w / 380;
  for (const p of PLACES_) { const [x, y] = to(c, p.x, p.z), got = save.spots?.includes(p.id); g.beginPath(); g.arc(x, y, 7 * u, 0, 7); g.fillStyle = got ? '#ffffff' : '#101214'; g.fill(); g.lineWidth = 2 * u; g.strokeStyle = got ? '#101214' : '#ffffff'; g.stroke(); if (!got) { g.fillStyle = '#fff'; g.font = `800 ${10 * u}px "Roboto Condensed",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', x, y + 0.5 * u); } }
  if (him) { const [x, y] = to(c, him.x, him.z); g.save(); g.translate(x, y); g.rotate(-him.yaw); g.beginPath(); g.moveTo(0, -12 * u); g.lineTo(8 * u, 9 * u); g.lineTo(0, 4 * u); g.lineTo(-8 * u, 9 * u); g.closePath(); g.fillStyle = '#ff4a2a'; g.strokeStyle = '#fff'; g.lineWidth = 2 * u; g.fill(); g.stroke(); g.restore(); }
}
// The place nearest a tap, if there is one close by.
export function tapped(u, v) { const [x, z] = fromMap(u, v); let best = 260, hit = null; for (const p of PLACES_) { const q = Math.hypot(x - p.x, z - p.z); if (q < best) { best = q; hit = p; } } return hit; }
