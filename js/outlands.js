// The country round Coast City: a mountain with a trail over it and a forest at its foot, a motocross park, an island out at sea with floating
// ramps on the way, and the swell. How high it all is. js/outlook.js draws it from the same numbers. No graphics in here, so tests/ can run it.
import { HALF, RADIUS, KINDS, RAMP_HALF } from './ramps.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const bell = t => t < 1 ? (1 + Math.cos(Math.PI * t)) / 2 : 0;
const SEA = -7, TAU = Math.PI * 2;
const spline = (points, n, closed) => { // a curve through all of them
  const P = i => points[closed ? (i + points.length) % points.length : clamp(i, 0, points.length - 1)], f = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), out = [];
  for (let i = 0; i < points.length - (closed ? 0 : 1); i++) for (let j = 0; j < n; j++) out.push([0, 1].map(k => f(P(i - 1)[k], P(i)[k], P(i + 1)[k], P(i + 2)[k], j / n)));
  if (!closed) out.push(points.at(-1)); return out;
};

// ---- The mountain: a ridge that climbs to its top from the south and falls away to a ramp in the north.
export const SUMMIT = { x: -1560, z: 150, tall: 150 };
const SPINE = 750, spine = z => SUMMIT.x + 150 * ((z - SUMMIT.z) / SPINE) ** 2;
const PATH = spline([[-1100, 1370], [-1180, 1210], [-1120, 1070], [-1230, 960], [-1400, 870], [spine(700), 700], [spine(430), 430], [SUMMIT.x, SUMMIT.z], [spine(-130), -130], [spine(-400), -400], [spine(-610), -610]], 24);
export const CLIMB = PATH;
export const DROP = { x: -1393, z: -655, yaw: -0.38 }; // the ramp at the bottom, pointing on down the valley

// ---- The motocross park. Its track is a closed curve; what is built on it is set by how far round it is.
const TURNS = [[120, 1940], [-60, 1935], [-260, 1935], [-430, 1950], [-520, 2030], [-460, 2110], [-330, 2066], [-226, 2130], [-330, 2206], [-200, 2258], [-60, 2222], [-40, 2110], [60, 2064], [130, 2160], [104, 2264], [200, 2280], [262, 2170], [236, 2020]];
export const TRACK = spline(TURNS, 24, true);
const N = TRACK.length, FAR = [0]; // FAR: how far round each point is
for (let i = 0; i < N; i++) { const [a, b] = TRACK[i], [c, d] = TRACK[(i + 1) % N]; FAR.push(FAR[i] + Math.hypot(c - a, d - b)); }
export const ROUND = FAR[N];
const BEND = TRACK.map((_, i) => { const way = k => { const [a, b] = TRACK[(k + N) % N], [c, d] = TRACK[(k + 1 + N) % N]; return Math.atan2(d - b, c - a); }, t = way(i + 4) - way(i - 4), l = FAR[Math.min(N, i + 4)] - FAR[Math.max(0, i - 4)] || 1; return Math.atan2(Math.sin(t), Math.cos(t)) / l; });
const table = (at, up, flat, down, tall) => ({ at, long: up + flat + down, h: s => tall * (s < up ? smooth(0, up, s) : s < up + flat ? 1 : 1 - smooth(up + flat, up + flat + down, s)) });
const whoops = (at, n) => ({ at, long: n * 26, h: s => 2.3 * (1 - Math.cos(s / 26 * TAU)) / 2 });
export const BUILT = [table(70, 34, 34, 44, 9), table(250, 30, 16, 40, 8), whoops(408, 5), table(890, 26, 20, 34, 7), table(1290, 28, 12, 36, 7), table(1620, 26, 14, 34, 6), whoops(2130, 3)];
const built = s => { let h = 0; for (const b of BUILT) if (s > b.at && s < b.at + b.long) h = Math.max(h, b.h(s - b.at)); return h; };
// The nearest place on the track: o.i its point, o.s how far round, o.w how far to its right.
export function onTrack(x, z, o = {}) {
  let best = 1e9; for (let i = 0; i < N; i++) { const q = (TRACK[i][0] - x) ** 2 + (TRACK[i][1] - z) ** 2; if (q < best) { best = q; o.i = i; } }
  const [ax, az] = TRACK[(o.i - 1 + N) % N], [bx, bz] = TRACK[(o.i + 1) % N], l = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / l, dz = (bz - az) / l, px = x - TRACK[o.i][0], pz = z - TRACK[o.i][1];
  o.s = (FAR[o.i] + px * dx + pz * dz + ROUND) % ROUND; o.w = pz * dx - px * dz; o.away = Math.sqrt(best); o.yaw = Math.atan2(-dx, -dz); return o;
}

// ---- The sea. tide.t: its clock.
export const tide = { t: 0 };
export const ISLE = { x: 1560, z: 640, r: 190 };
export const FLOATS = [[700, 600, -Math.PI / 2, 'big'], [905, 650, -Math.PI / 2, 'mega'], [1330, 700, Math.PI / 2, 'big'], [1010, 750, Math.PI / 2, 'mega'], [1000, -900, 0, 'mega'], [560, 1060, 0, 'big'], [560, -60, Math.PI, 'table']]
  .map(([x, z, yaw, name]) => ({ x, z, yaw, name, kind: KINDS[name], base: SEA + 0.35 }));
const shoreline = z => 455 + 12 * Math.sin(z * 0.007) + 6 * Math.sin(z * 0.021 + 1) + 150 * Math.exp(-(((z + 1730) / 150) ** 2)); // as in beyond.js
// How much the swell is felt there: not by the beach, the pier, the island or a ramp.
export function roll(x, z) {
  let k = smooth(60, 230, x - shoreline(z)) * smooth(70, 150, Math.abs(z + 437) + Math.max(0, x - 760)) * smooth(ISLE.r, ISLE.r + 130, Math.hypot(x - ISLE.x, z - ISLE.z));
  for (const r of FLOATS) if (k && Math.abs(r.x - x) < 130 && Math.abs(r.z - z) < 130) { const u = -(x - r.x) * Math.sin(r.yaw) - (z - r.z) * Math.cos(r.yaw), w = (x - r.x) * Math.cos(r.yaw) - (z - r.z) * Math.sin(r.yaw); k *= smooth(0, 60, Math.hypot(Math.max(0, -50 - u, u - r.kind.whole * 3 - 4), Math.max(0, Math.abs(w) - 9))); }
  return k;
}
export const swell = (x, z) => { const k = roll(x, z); return k ? k * (1.5 * Math.sin(x * 0.041 + z * 0.012 + tide.t * 0.95) + 0.95 * Math.sin(x * 0.02 - z * 0.037 + tide.t * 0.8) + 0.35 * Math.sin(x * 0.09 + z * 0.07 - tide.t * 1.5)) : 0; };
export function isle(x, z) { // how high the island is there, or far below the sea
  const dx = x - ISLE.x, dz = z - ISLE.z, a = Math.atan2(dz, dx), t = Math.hypot(dx, dz) / (ISLE.r * (1 + 0.07 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 7)));
  return t < 1 ? SEA - 5 + 32 * (1 - t * t) ** 1.25 + 2.2 * Math.sin(dx * 0.05) * Math.sin(dz * 0.043) * (1 - t) : -99;
}

// ---- Two stretches of land, worked out on a grid once: the back country under the hills, and the park.
const edge = (v, a, b, by) => smooth(a, a + by, v) * (1 - smooth(b - by, b, v));
const nearest = (path, x, z) => { let q = 1e9; for (let i = 0; i < path.length; i += 2) q = Math.min(q, (path[i][0] - x) ** 2 + (path[i][1] - z) ** 2); return Math.sqrt(q); };
export const LANDS = [
  { id: 'back', x0: -1824, z0: -1500, cell: 12, nx: 63, nz: 251, high(x, z, o) {
    const all = (1 - smooth(-1130, -1085, x)) * edge(z, -1500, 1500, 110), u = Math.abs(z - SUMMIT.z) / SPINE, off = Math.abs(x - spine(z)), path = nearest(PATH, x, z);
    o.dirt = 1 - smooth(7, 17, path);
    const rolls = 7 * (1 + Math.sin(x * 0.019 + 0.6) * Math.sin(z * 0.0145 + 1) + 0.4 * Math.sin(x * 0.033 - z * 0.027)) * (0.45 + 0.55 * smooth(10, 70, path));
    return all * (rolls + SUMMIT.tall * bell(u) * bell(off / 410) + 3 * Math.sin(x * 0.05 + z * 0.031) * Math.sin(z * 0.047) * bell(u) * smooth(20, 90, path));
  } },
  { id: 'park', x0: -640, z0: 1800, cell: 6, nx: 167, nz: 94, high(x, z, o) {
    onTrack(x, z, o); const w = Math.abs(o.w), off = Math.hypot(x, z - HALF) - RADIUS, all = smooth(74, 104, off) * smooth(1808, 1860, z) * edge(x, -640, 356, 60) * (1 - smooth(2290, 2352, z));
    const on = o.away < 40 ? 1 - smooth(13, 30, w) : 0, turn = BEND[o.i], bank = Math.abs(turn) > 0.006 ? 5.5 * smooth(0.006, 0.02, Math.abs(turn)) * smooth(4, 15, -o.w * Math.sign(turn)) * (1 - smooth(17, 27, w)) : 0; // berms round the outside of the turns
    o.dirt = (1 - smooth(13, 20, o.away)) * all;
    return all * (built(o.s) * on + bank + 4.5 * smooth(24, 60, o.away) * (1 + Math.sin(x * 0.031) * Math.sin(z * 0.043 + 2)));
  } },
];
// jumps: every ramp in the open country, which has level ground under it.
export function survey(jumps) {
  for (const L of LANDS) {
    if (L.grid) continue;
    L.grid = new Float32Array(L.nx * L.nz); L.dirt = new Float32Array(L.nx * L.nz); const o = {}, near = jumps.filter(r => r.base === undefined && r.x > L.x0 - 200 && r.x < L.x0 + L.nx * L.cell + 200 && r.z > L.z0 - 200 && r.z < L.z0 + L.nz * L.cell + 200);
    for (let j = 0, k = 0; j < L.nz; j++) for (let i = 0; i < L.nx; i++, k++) {
      const x = L.x0 + i * L.cell, z = L.z0 + j * L.cell; let h = L.high(x, z, o);
      for (const r of near) {
        const dx = x - r.x, dz = z - r.z, u = -dx * Math.sin(r.yaw) - dz * Math.cos(r.yaw), w = dx * Math.cos(r.yaw) - dz * Math.sin(r.yaw), off = Math.hypot(Math.max(0, -40 - u, u - r.kind.whole * 3), Math.max(0, Math.abs(w) - RAMP_HALF - 2));
        h *= smooth(10, 90, off); if (Math.abs(w) < 9 && u > -60 && u < r.kind.whole * 3 + 30) o.dirt = 1;
      }
      L.grid[k] = Math.max(0, h); L.dirt[k] = o.dirt;
    }
  }
}
const cubic = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
const inside = (L, x, z) => x > L.x0 + L.cell && z > L.z0 + L.cell && x < L.x0 + (L.nx - 2) * L.cell && z < L.z0 + (L.nz - 2) * L.cell;
export const landAt = (x, z) => { for (const L of LANDS) if (L.grid && inside(L, x, z)) return L; return null; };
// How far that land stands above the plain.
export function wild(x, z) {
  const L = landAt(x, z); if (!L) return 0;
  const gx = (x - L.x0) / L.cell, gz = (z - L.z0) / L.cell, i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, g = L.grid, row = k => { const a = (j + k) * L.nx + i; return cubic(g[a - 1], g[a], g[a + 1], g[a + 2], u); };
  return Math.max(0, cubic(row(-1), row(0), row(1), row(2), v));
}
export function worn(x, z) { const L = landAt(x, z); return L ? L.dirt[Math.round((z - L.z0) / L.cell) * L.nx + Math.round((x - L.x0) / L.cell)] : 0; }

// ---- The trees: thick at the foot of the mountain, thin elsewhere, and none on a trail or where he comes down.
let seed = 4242; const random = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);
export const WOOD = { x: -1260, z: 760 }, TREES = [], STONES = [], CABIN = { x: -1165, z: 905, yaw: 0.5 };
const open_ = (x, z, room) => { const dx = x - DROP.x, dz = z - DROP.z, u = -dx * Math.sin(DROP.yaw) - dz * Math.cos(DROP.yaw), w = dx * Math.cos(DROP.yaw) - dz * Math.sin(DROP.yaw); return nearest(PATH, x, z) > room && !(u > -120 && u < 900 && Math.abs(w) < 26 + u * 0.03) && Math.hypot(x - CABIN.x, z - CABIN.z) > 42 && Math.hypot(x / 0.8, z / 1.12) < 2120; };
for (let n = 0; TREES.length < 230 && n < 9000; n++) {
  const thick = TREES.length < 165, x = thick ? WOOD.x + random(-190, 150) : random(-1560, -1110), z = thick ? WOOD.z + random(-330, 330) : random(-1380, 1400);
  if (open_(x, z, 15) && TREES.every(t => Math.hypot(t.x - x, t.z - z) > (thick ? 13 : 24))) TREES.push({ x, z, r: 1.1, tall: 26, size: random(0.85, 1.6), turn: random(0, 6.28), what: 'Hit a tree' });
}
for (let n = 0; STONES.length < 46 && n < 3000; n++) { const x = random(-1620, -1110), z = random(-1300, 1300), size = random(1.6, 5); if (open_(x, z, 14) && TREES.every(t => Math.hypot(t.x - x, t.z - z) > 9)) STONES.push({ x, z, r: size * 0.92, tall: size * 1.1, size, turn: random(0, 6.28), what: 'Hit a rock' }); }
export const LIGHTHOUSE = { x: ISLE.x + 62, z: ISLE.z + 30 };
