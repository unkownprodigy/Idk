// Inside the loop: open country with hills, a dirt trail with ramps, palms and rocks, and then the city (town.js).
// No graphics in here, so tests/ can run it. World units; slopes are per unit.
import { KINDS, RAMPS, RAMP_HALF, EDGE, TUNNEL, profile, gap, locate, place } from './ramps.js';
import * as town from './town.js';
import * as out from './beyond.js';
import * as lands from './outlands.js';

// In a real place far away (globe.js) all of these ask the ground there instead.
let there = null;
export const abroad = w => { there = w; }, away = () => there;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dome = t => t < 1 ? (1 - t * t) ** 3 : 0;
export const DROP = 0.35; // the grass lies this much below the road
const INSIDE = r => 1 - smooth(-78, -42, r); // 1 well inside the loop, 0 beside the road

// x, z, half width across and along, height
const HILLS = [[0, -40, 98, 150, 30], [18, 1105, 92, 78, 17], [-160, 280, 64, 78, 11], [160, 655, 58, 66, 9], [190, -210, 44, 70, 8], [160, 130, 56, 70, 10], [-157, 845, 56, 80, 11], [60, 1390, 84, 64, 13], [-70, 1560, 80, 60, 12], [4, -1560, 120, 70, 12], [-150, -1520, 60, 60, 9]];
const BOWLS = [[0, 620, 62, 54, 13]]; // x, z, radius of the rim, half its width, height
const WHOOPS = [[-62, 330, 5], [150, 1010, 5]].flatMap(([x, z, n]) => Array.from({ length: n }, (_, i) => [x, z - i * 62, 48, 31, 4]));

// The trail: a closed curve up one side and back down the other.
const POINTS = [[150, 1290], [214, 1010], [118, 780], [204, 520], [112, 250], [208, 10], [122, -250], [20, -345], [-118, -300], [-212, -120], [-112, 150], [-204, 420], [-104, 730], [-212, 960], [-118, 1260], [-36, 1590], [92, 1530]];
const curve = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export const TRAIL = POINTS.flatMap((_, i) => {
  const [a, b, c, d] = [-1, 0, 1, 2].map(k => POINTS[(i + k + POINTS.length) % POINTS.length]);
  return Array.from({ length: 28 }, (_, j) => [0, 1].map(k => curve(a[k], b[k], c[k], d[k], j / 28)));
});
const heading = ([ax, az], [bx, bz]) => Math.atan2(ax - bx, az - bz);
// Ramps on the trail, [how far along it, kind], and out in the open, [x, z, heading, kind]. Those on the trail
// stand where it heads inland: they throw him 100 metres and more, and the other way lies the highway.
export const JUMPS = [
  ...[[1.5, 'kicker'], [3.5, 'table'], [9.5, 'big'], [11.5, 'table'], [13.5, 'kicker']].map(([at, kind]) => {
    const i = Math.round(at * 28);
    return { x: TRAIL[i][0], z: TRAIL[i][1], yaw: heading(TRAIL[i], TRAIL[(i + 5) % TRAIL.length]), name: kind, kind: KINDS[kind] };
  }),
  ...[[-53, 924, 0, 'mega'], [42, 212, 0, 'big'], [-49, -232, Math.PI, 'big'], [59, 321, Math.PI, 'mega'], [-25, 1329, 0, 'table'], ...town.STREET_JUMPS, [lands.DROP.x, lands.DROP.z, lands.DROP.yaw, 'mega']].map(([x, z, yaw, kind]) => ({ x, z, yaw, name: kind, kind: KINDS[kind] })),
  ...lands.FLOATS, // base: how high up it stands, if not on the grass
].map(r => ({ ...r, sin: Math.sin(r.yaw), cos: Math.cos(r.yaw) }));
const FLIGHT = k => k.whole * 3 + 470 + k.tall * 25; // from the foot of a ramp to where the fastest bike comes down, and a bit more
// Where a point is in a ramp's own terms: u along it, w to its right.
const from = (r, x, z, o) => { const dx = x - r.x, dz = z - r.z; o.u = -dx * r.sin - dz * r.cos; o.w = dx * r.cos - dz * r.sin; return o; };

const outside = z => Math.max(z - town.SOUTH, town.NORTH - z); // how far off the city is, up or down the map

// The hills, worked out once on a grid that the picture and the physics share.
export const CELL = 5, NX = 107, NZ = 707, X0 = -(NX - 1) / 2 * CELL, Z0 = -(NZ - 1) / 2 * CELL;
let grid = null, dirt = null;
// Whether it is loose underfoot there, off the streets.
export const loose = (x, z) => { if (there) return there.firm(x, z) < 0.6; const at = locate(x, z); return at.x > EDGE ? at.x > 33 && out.kind(x, z, at) !== 'paved' : at.x < -EDGE && height(x, z) < -0.05; };
// Is he out on the sea?
export const sea = (x, z) => !there && x > out.WALL && out.kind(x, z) === 'sea';
// How high he is: over the tunnel the ground is its roof to somebody up there, and the road to somebody in it.
let up_ = 0;
export const level = y => { up_ = y; };
const o1 = {};
export function survey() {
  if (there) return there.survey();
  if (grid) return { grid, dirt };
  lands.survey(JUMPS);
  grid = new Float32Array(NX * NZ); dirt = new Float32Array(NX * NZ);
  // Bare earth along the trail and up to the ramps.
  const mark = (x, z, reach) => {
    const n = Math.ceil(reach / CELL), ci = Math.round((x - X0) / CELL), cj = Math.round((z - Z0) / CELL);
    for (let j = Math.max(0, cj - n); j <= Math.min(NZ - 1, cj + n); j++) for (let i = Math.max(0, ci - n); i <= Math.min(NX - 1, ci + n); i++) {
      const d = Math.hypot(X0 + i * CELL - x, Z0 + j * CELL - z), k = j * NX + i;
      dirt[k] = Math.max(dirt[k], 1 - smooth(reach * 0.45, reach, d));
    }
  };
  for (const [x, z] of TRAIL) mark(x, z, 15);
  for (const r of JUMPS) for (let u = -50; u < r.kind.whole * 3 + 24; u += 8) mark(r.x - r.sin * u, r.z - r.cos * u, 13);
  for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
    const x = X0 + i * CELL, z = Z0 + j * CELL, inside = INSIDE(locate(x, z).x);
    const off = outside(z), wild = smooth(6, 75, off); // the city is level
    if (off < 9) dirt[k] = 0;
    if (!inside || !wild) continue;
    let h = 2.6 * (1 + Math.sin(x * 0.031 + 1.3) * Math.sin(z * 0.023) + 0.35 * Math.sin(x * 0.017 - z * 0.041)); // gentle swells everywhere
    for (const [cx, cz, rx, rz, tall] of HILLS) h += tall * dome(Math.hypot((x - cx) / rx, (z - cz) / rz));
    for (const [cx, cz, rx, rz, tall] of WHOOPS) h += tall * dome(Math.hypot((x - cx) / rx, (z - cz) / rz));
    for (const [cx, cz, r, w, tall] of BOWLS) h += tall * dome(Math.abs(Math.hypot(x - cx, z - cz) - r) / w);
    // Level ground under a ramp and its run-up.
    let level = 1;
    for (const r of JUMPS) {
      from(r, x, z, o1);
      const long = r.kind.whole * 3, off = Math.hypot(Math.max(0, -44 - o1.u, o1.u - long), Math.max(0, Math.abs(o1.w) - RAMP_HALF - 2));
      if (off < 42) level = Math.min(level, smooth(4, 42, off));
    }
    grid[k] = Math.max(0, h) * inside * level * wild;
  }
  return { grid, dirt };
}

const cubic = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
function hills(x, z) {
  const gx = (x - X0) / CELL, gz = (z - Z0) / CELL, i = Math.floor(gx), j = Math.floor(gz);
  if (i < 1 || j < 1 || i > NX - 3 || j > NZ - 3) return 0;
  const u = gx - i, v = gz - j, row = k => { const a = (j + k) * NX + i; return cubic(grid[a - 1], grid[a], grid[a + 1], grid[a + 2], u); };
  return Math.max(0, cubic(row(-1), row(0), row(1), row(2), v));
}
// Height of the bare land, in units: the road, the small step down from it, then the hills. Or the city's paving.
export function height(x, z) {
  if (there) return there.height(x, z);
  const at = locate(x, z), r = at.x, off = outside(z);
  if (up_ > 26 && out.inTunnel(at.d) && r > TUNNEL.inward && r < 62) return out.cover(at.d, r);
  if (r > EDGE) return out.height(x, z, at);
  if (off < 11 && r < -32) { const t = smooth(1, 10, off); return town.level(x, z) * (1 - t) - DROP * t * smooth(32, 38, -r); }
  return hills(x, z) - DROP * smooth(32, 38, Math.abs(r));
}
// Every ramp, the highway's included, in the same terms.
const ALL = [...JUMPS, ...RAMPS.map(r => { const p = place(r.d); return { road: r, x: p.x + r.x * Math.cos(p.yaw), z: p.z - r.x * Math.sin(p.yaw), yaw: p.yaw, sin: Math.sin(p.yaw), cos: Math.cos(p.yaw), kind: r.kind }; })];
const part = (r, x, z, o) => {
  if (!r.road) return from(r, x, z, o);
  const at = locate(x, z); // the highway's follow its bends
  o.u = gap(r.road.d, at.d); o.w = at.x - r.road.x;
  return o;
};
// The ramp under a point, if there is one: sets o.h, o.k, o.b like profile(), and o.yaw, the way it faces.
const o2 = {};
export function rampAt(x, z, o) {
  if (there) return there.rampAt(x, z, o);
  for (const r of ALL) {
    if (Math.abs(x - r.x) > 60 || Math.abs(z - r.z) > 60) continue;
    part(r, x, z, o2);
    if (Math.abs(o2.w) > RAMP_HALF || o2.u <= 0 || o2.u >= r.kind.whole * 3) continue;
    profile(r.kind, o2.u / 3, o);
    o.yaw = r.road ? place(r.road.d + o2.u).yaw : r.yaw;
    if (!r.road) o.h += (r.base ?? -DROP) / 3;
    return r;
  }
  return null;
}
// Riding from a to b with the wheels `foot` metres up: is that into the side or the back of a ramp?
// Sets o.x, o.z to the way out.
const o4 = {}, o5 = {}, BARS = 1.1; // half the width of the handlebars
export function blocked(ax, az, bx, bz, foot, o) {
  if (there) return there.blocked(ax, az, bx, bz, foot, o);
  for (const r of ALL) {
    if (Math.abs(bx - r.x) > 60 || Math.abs(bz - r.z) > 60) continue;
    part(r, bx, bz, o4);
    if (Math.abs(o4.w) > RAMP_HALF + BARS || o4.u <= 0 || o4.u >= r.kind.whole * 3) continue;
    const high = profile(r.kind, o4.u / 3, o5).h + (r.road ? 0 : (r.base ?? -DROP) / 3), yaw = r.road ? place(r.road.d + o4.u).yaw : r.yaw;
    if (high < foot + 0.4) continue;
    if (rampAt(ax, az, o5) === r && o5.h > high - 0.3) return false; // already up on it
    part(r, ax, az, o5);
    const side = o5.u > 0 && o5.u < r.kind.whole * 3 ? Math.sign(o5.w) : 0;
    o.x = side ? side * Math.cos(yaw) : -Math.sin(yaw); o.z = side ? -side * Math.sin(yaw) : -Math.cos(yaw);
    return true;
  }
  return false;
}
// A ramp he is about to ride up: o.w, how far right of its middle he is, and o.a, how far right of it he points.
export function ahead(x, z, yaw, o, reach = 125) {
  if (there) return there.ahead(x, z, yaw, o, reach);
  for (const r of ALL) {
    if (Math.abs(x - r.x) > 180 || Math.abs(z - r.z) > 180) continue;
    part(r, x, z, o);
    o.a = Math.atan2(Math.sin(r.yaw - yaw), Math.cos(r.yaw - yaw));
    if (o.u > -reach && o.u < r.kind.whole * 3 && Math.abs(o.a) < 0.45 && Math.abs(o.w) < 5 + Math.max(0, -o.u) * 0.12) return r;
  }
  return null;
}
// What a wheel rolling along `yaw` meets, in metres, for stepRide. Bare earth is loose and bumpy, grass more so.
const o3 = {}, E = 1.6;
export function ground(x, z, yaw, o) {
  if (there) return there.ground(x, z, yaw, o);
  const h = height(x, z), fx = -Math.sin(yaw) * E, fz = -Math.cos(yaw) * E, up = height(x + fx, z + fz), down = height(x - fx, z - fz);
  o.h = h / 3;
  o.k = (up - down) / (2 * E);
  o.b = (up + down - 2 * h) / (E * E) * 3;
  o.soft = 1;
  const at = locate(x, z);
  if (at.x > EDGE) { const k = out.kind(x, z, at); if (k !== 'paved' && at.x > 33) { o.grip = { grass: 0.62, dirt: 0.8, rock: 0.78, sand: 0.58, sea: 0.5 }[k]; o.rough = { grass: 2.2, dirt: 1.6, rock: 2, sand: 1.8, sea: 1 }[k]; } }
  else if (at.x < -EDGE && outside(z) > 2) {
    const worn = dirt[Math.round((z - Z0) / CELL) * NX + Math.round((x - X0) / CELL)] || 0;
    o.grip = 0.62 + 0.14 * worn; o.rough = 2.6 - 0.8 * worn;
  }
  if (rampAt(x, z, o3) && o3.h > o.h) { const c = Math.cos(yaw - o3.yaw); o.h = o3.h; o.k = o3.k * c; o.b = o3.b * c * c; o.soft = 0; o.grip = 1; o.rough = 0.5; }
  return o;
}

// Trees and rocks: x, z, how wide they are to run into, and how tall.
let seed = 77;
const random = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);
export const START = { x: -93, z: 335, yaw: 0 }; // a clear run of 200 metres to a ramp, and over it into the city
const clear = (x, z, room) => {
  if (locate(x, z).x > -46 || outside(z) < room + 14) return false;
  if (z < START.z + 20 && z > town.SOUTH && Math.abs(START.x - x) < room + 5) return false;
  for (let i = 0; i < TRAIL.length; i += 2) if (Math.hypot(x - TRAIL[i][0], z - TRAIL[i][1]) < room + 9) return false;
  for (const r of JUMPS) { from(r, x, z, o1); if (Math.abs(o1.w) < room + 6 + Math.max(0, o1.u) * 0.02 && o1.u > -90 && o1.u < FLIGHT(r.kind)) return false; }
  for (const [cx, cz, r, w] of BOWLS) if (Math.hypot(x - cx, z - cz) < r + w) return false;
  return true;
};
export const PALMS = [], ROCKS = [];
for (let tries = 0; PALMS.length < 92 && tries < 4000; tries++) {
  const x = random(-250, 250), z = random(-1720, 1720);
  for (let i = 0, n = 1 + random(0, 3.6) | 0; i < n; i++) { // small groves
    const px = x + (i && random(-22, 22)), pz = z + (i && random(-22, 22));
    if (clear(px, pz, 9) && PALMS.every(p => Math.hypot(p.x - px, p.z - pz) > 11)) PALMS.push({ x: px, z: pz, r: 0.95, tall: 30, turn: random(0, 6.28), size: random(0.8, 1.25), what: 'Hit a palm' });
  }
}
for (let tries = 0; ROCKS.length < 34 && tries < 4000; tries++) {
  const x = random(-250, 250), z = random(-1720, 1720), size = random(1.5, 4.2);
  if (clear(x, z, 12) && PALMS.every(p => Math.hypot(p.x - x, p.z - z) > 9)) ROCKS.push({ x, z, r: size * 0.92, tall: size * 1.1, turn: random(0, 6.28), size, what: 'Hit a rock' });
}
// Everything round and solid, sorted into squares so that there can be a lot of it.
const PLOT = 64, plots = new Map(), plot = (x, z) => Math.floor(x / PLOT) * 4096 + Math.floor(z / PLOT), put = s => { const k = plot(s.x, s.z), l = plots.get(k); if (l) l.push(s); else plots.set(k, [s]); };
for (const s of [...PALMS, ...ROCKS, ...town.POSTS, ...lands.TREES, ...lands.STONES, { ...lands.LIGHTHOUSE, r: 7, tall: 1e9, what: 'Into the lighthouse' }]) put(s);
const solidAt = (x, z, reach, high) => {
  const r = reach + 8; for (let i = Math.floor((x - r) / PLOT); i <= Math.floor((x + r) / PLOT); i++) for (let j = Math.floor((z - r) / PLOT); j <= Math.floor((z + r) / PLOT); j++) {
    const l = plots.get(i * 4096 + j); if (l) for (const s of l) if (high < s.tall && Math.abs(s.x - x) < s.r + reach && Math.abs(s.z - z) < s.r + reach && Math.hypot(s.x - x, s.z - z) < s.r + reach) return s;
  }
};
// Whatever solid thing is within `reach` of a point; `high` is how far above the ground it is.
export const bump = (x, z, reach, high = 0) => there ? there.bump(x, z, reach, high) : solidAt(x, z, reach, high);
// Something round that was put up in the world: m is where.
export const plant = ({ elements: e }, r, tall, what) => { put({ x: e[12], z: e[14], r, tall, what }); };
const { inTunnel } = out;
// Whether he would run into something on the way from a to b, and what: sets o.x, o.z to the way out of it.
// foot: how high his wheels are, in metres. above: how far off the ground he is, in units.
export function meets(ax, az, bx, bz, foot, above, o) {
  if (there) return there.meets(ax, az, bx, bz, foot, above, o);
  if (blocked(ax, az, bx, bz, foot, o)) return 'Into a ramp';
  const s = bump(bx, bz, 0.5, above);
  if (s) { const l = Math.hypot(bx - s.x, bz - s.z) || 1; o.x = (bx - s.x) / l; o.z = (bz - s.z) / l; return s.what; }
  const b = town.box(bx, bz, 0.8, above, o);
  if (b) return b.what;
  const at = locate(bx, bz);
  if (at.x > EDGE) {
    const s = out.box(bx, bz, 0.8, above, o); if (s) return s.what;
    if (out.onPier(bx, bz) && !out.onPier(ax, az) && foot * 3 < -1) { o.x = ax < bx && ax < 358 ? -1 : 0; o.z = o.x ? 0 : Math.sign(az - bz) || 1; if (ax > 760) { o.x = 1; o.z = 0; } return 'Into the pier'; }
    if (out.steep(bx, bz, foot * 3, o)) return 'Into the rocks';
  }
  const wall = !inTunnel(at.d) || up_ > 26 ? 0 : at.x < -EDGE && at.x > TUNNEL.inward - 3 ? (at.x < -34 ? -1 : 1) : at.x > EDGE && at.x < 62 ? (at.x < 46 ? -1 : 1) : 0;
  if (!wall) return '';
  const yaw = place(at.d).yaw, side = wall;
  o.x = side * Math.cos(yaw); o.z = -side * Math.sin(yaw);
  return 'Into the wall';
}
// No place for a flight to end: past the end of the world, or on top of the tunnel.
export const beyond = (x, z) => { if (there) return there.beyond(x, z); if (out.ends(x, z)) return true; const at = locate(x, z); return at.x > -48 && at.x < 64 && inTunnel(at.d); };
export const { ends } = out;
const spare = {};
// Whether there is room to set off here.
export const roomy = (x, z) => there ? there.roomy(x, z) : !bump(x, z, 3) && !rampAt(x, z, spare) && !town.box(x, z, 3, 0, spare) && !beyond(x, z) && !out.box(x, z, 3, 0, spare) && !out.steep(x, z, -99, spare, 0.55);
