// Past the highway's outer edge: the promenade, the beach, the sea, the pier, the headland with the tunnel in it, downtown and the towers
// behind it, and the grass out to the hills. How high it all is, and what in it is solid. No graphics in here, so tests/ can run it.
// World units, x and z as in the world.
import { HALF, TUNNEL, locate, place } from './ramps.js';
import * as town from './town.js';
import { KIOSKS } from './units.js';
import * as lands from './outlands.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const SEA = -7, WALL = 357; // sea level, and x of the promenade's edge
export const shore = z => 455 + 12 * Math.sin(z * 0.007) + 6 * Math.sin(z * 0.021 + 1) + 150 * Math.exp(-(((z + 1730) / 150) ** 2)); // x of the waterline: it bulges out round the headland
// The sand: it is banked up against the promenade, so that a bike gets down to it and back again.
export function sand(x, z) {
  const s = x - shore(z);
  if (s > 0) return SEA - s * 0.06;
  const h = Math.min(-3.4, SEA - s * 0.036) + 0.28 * Math.sin(x * 0.11 + z * 0.05) * Math.sin(z * 0.037) * Math.min(1, -s / 30);
  return h + (-0.1 - h) * (1 - smooth(WALL + 1, WALL + 22, x));
}
// The headland. Heights are worked out along the road (d) and away from it (x), and it drops into the sea in cliffs.
const { from: T0, to: T1, high: HIGH, inward: IN } = TUNNEL, dome = t => t < 1 ? (1 - t * t) ** 2 : 0;
export const CAPE = { from: 3040, to: 4070, wide: 480 };
export function rise(d, x) {
  const long = smooth(3070, 3360, d) * (1 - smooth(3760, 4050, d)) * (1 - smooth(340, CAPE.wide - 10, x));
  const rough = 5 * Math.sin(x * 0.07 + d * 0.031) * Math.sin(d * 0.043) + 2.5 * Math.sin(x * 0.19 - d * 0.11);
  return long * ((20 + 66 * dome(Math.abs(x - 126) / 235)) * smooth(35, 58, x) + rough * smooth(44, 80, x));
}
export function cliffs(d, x) {
  const p = place(d), X = p.x + x * Math.cos(p.yaw), Z = p.z - x * Math.sin(p.yaw), jag = 13 * Math.sin(Z * 0.061 + 1) + 9 * Math.sin(Z * 0.143) + 7 * Math.sin(X * 0.11 + Z * 0.05);
  const ends_ = smooth(CAPE.from, CAPE.from + 32, d) * (1 - smooth(CAPE.to - 32, CAPE.to, d)), land = rise(d, x) - 0.45 - 9 * (1 - ends_), out = smooth(-46, 6, X - shore(Z) + jag);
  return land + (SEA - 9 - land) * out ** 1.6;
}
// What lies over the tunnel.
export const cover = (d, x) => { const s = (d - (T0 + T1) / 2) / (T1 - T0) * 2, top = HIGH + 9 + 13 * (1 - s * s); return top + (Math.max(top, rise(d, 62)) - top) * smooth(IN, 62, x); };
export const inTunnel = d => d > T0 && d < T1;

const PIER = town.CROSS[0], TOP = town.CROSS[0] + 4 * town.PITCH; // where the pier runs out, and where downtown begins
export const onPier = (x, z) => x > WALL - 1 && (Math.abs(z - PIER) < 12 && x < 641 || Math.abs(z - PIER) < 62 && x > 639.9 && x < 760);
const paving = (x, z) => { // downtown's pavements
  if (x > -336 || x < -580 || z > TOP || z < TOP - town.OUT_ROWS * town.PITCH) return 0;
  const row = ((TOP - z) % town.PITCH + town.PITCH) % town.PITCH;
  return town.KERB * Math.min(smooth(0, 3, -336 - x), smooth(0, 3, x + 580), smooth(0, 3, row - town.HALF_STREET), smooth(0, 3, town.PITCH - town.HALF_STREET - row));
};
const DROP = 0.35;
// What he rides on there: 'paved', 'grass', 'rock', 'sand' or 'sea'. at: that place on the loop, if it is known.
export function kind(x, z, at = locate(x, z)) {
  if (onPier(x, z) || x > 331 && x <= WALL + 0.6 && Math.abs(z) < HALF + 30) return 'paved';
  if (at.x > 38 && at.x < CAPE.wide && at.d > CAPE.from && at.d < CAPE.to && cliffs(at.d, at.x) > (x > WALL ? Math.max(SEA, sand(x, z)) : -DROP) + 0.1) return 'rock';
  if (x > WALL) { if (x < shore(z)) return 'sand'; const i = lands.isle(x, z); return i < SEA + 0.1 ? 'sea' : i < SEA + 6 ? 'sand' : 'grass'; }
  return x < -331 && x > -582 && z < TOP && z > TOP - town.OUT_ROWS * town.PITCH ? 'paved' : lands.worn(x, z) > 0.5 ? 'dirt' : 'grass';
}
export function height(x, z, at = locate(x, z)) {
  let h = -DROP * smooth(32, 38, at.x);
  if (onPier(x, z)) return 0.1;
  if (x > WALL + 0.6) h = Math.max(SEA + 0.1 + (x > 500 ? lands.swell(x, z) : 0), sand(x, z), x > 1300 ? lands.isle(x, z) : -99); // he rides on top of the sea
  else if (x > 331 && Math.abs(z) < HALF + 30) h = 0.02;
  else if (x < -331 && x > -582 && z < TOP + 2 && z > TOP - town.OUT_ROWS * town.PITCH) h = paving(x, z);
  else if (x < -1000 || z > 1790) h += lands.wild(x, z);
  if (at.d > CAPE.from && at.d < CAPE.to && at.x > 38 && at.x < CAPE.wide) h = Math.max(h, cliffs(at.d, at.x));
  return h;
}

// What is solid there: boxes that may be turned, { x, z, c, s, w, l } (w and l are half as wide and as long), and how tall. world.js adds the towers in the haze.
const SOLID = [], block = (x0, x1, z0, z1, tall, what) => SOLID.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, c: 1, s: 0, w: (x1 - x0) / 2, l: (z1 - z0) / 2, tall, what });
for (const b of town.BUILDINGS) if (b.out) block(b.x0, b.x1, b.z0, b.z1, 1e9, 'Into a building');
for (const [x, z, w, h, l] of [[662, PIER + 44, 26, 13, 22], [664, PIER - 44, 28, 11, 24], [735, PIER + 46, 22, 10, 18]]) block(x - w / 2, x + w / 2, z - l / 2, z + l / 2, h + 7, 'Into the pier shops');
for (const e of [1, -1]) block(704 + e * 23 - 2, 704 + e * 23 + 2, PIER - 10, PIER + 10, 30, 'Into the big wheel');
for (const z of [1000, 180, -980]) block(402, 414, z - 6, z + 6, 20, 'Into the lifeguard tower');
export const tower = (x, z, yaw, w, l) => SOLID.push({ x, z, c: Math.cos(yaw), s: Math.sin(yaw), w: w / 2, l: l / 2, tall: 1e9, what: 'Into a building' });
let stalls = 0;
// The one within `reach` of a point, if there is one; high: how far above the ground that is. Sets o.x, o.z to the way out and o.deep to how far.
export function box(x, z, reach, high, o) {
  if (stalls < KIOSKS.length) for (; stalls < KIOSKS.length; stalls++) { const k = KIOSKS[stalls]; block(k.x - 4.3, k.x + 4.3, k.z - 8.5, k.z + 8.5, 10.6, 'Into a stall'); }
  for (const b of SOLID) {
    const dx = x - b.x, dz = z - b.z; if (high > b.tall || Math.abs(dx) > b.w + b.l + reach || Math.abs(dz) > b.w + b.l + reach) continue;
    const u = dx * b.c - dz * b.s, v = dx * b.s + dz * b.c, du = b.w + reach - Math.abs(u), dv = b.l + reach - Math.abs(v); if (du <= 0 || dv <= 0) continue;
    const a = du < dv ? Math.sign(u) || 1 : 0, e = du < dv ? 0 : Math.sign(v) || 1;
    o.x = a * b.c + e * b.s; o.z = -a * b.s + e * b.c; o.deep = Math.min(du, dv); return b;
  }
  return null;
}
// Too steep to ride up: sets o.x, o.z to the way down. foot: how high his wheels are, in units.
export function steep(x, z, foot, o, most = 1.15) {
  const at = locate(x, z); if (at.d < CAPE.from || at.d > CAPE.to || at.x < 33 || at.x > CAPE.wide + 4) return false;
  const h = height(x, z, at); if (foot > h + 1.2) return false;
  const gx = (height(x + 1.5, z) - height(x - 1.5, z)) / 3, gz = (height(x, z + 1.5) - height(x, z - 1.5)) / 3, g = Math.hypot(gx, gz);
  if (g < most) return false;
  o.x = -gx / g; o.z = -gz / g; return true;
}
// Where the world ends: the foot of the far hills, and a long way out to sea.
export const ends = (x, z) => x < 0 ? Math.hypot(x / 0.8, z / 1.12) > 2100 : x > 2400 || Math.abs(z) > 2352;
