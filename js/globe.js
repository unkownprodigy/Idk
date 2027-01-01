// The ground he rides on in a real place: heights, bridges, walls, water, ramps and whatever stands in the way, asked for in the same way as in land.js.
// No graphics in here, so tests/ can run it. atlas.js makes the squares it is put together from.
import { KINDS, RAMP_HALF, profile } from './ramps.js';
import { rise } from './atlas.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Far from the highway and the coast city, whose places these must never be mistaken for.
export const MIDDLE = 20000, FAR = 9000; // z of where he starts, and how far from it he may get before everything is moved back
const CELL = 48;

export class Globe {
  constructor() { this.tiles = new Map(); this.size = 1; this.ox = this.oz = this.base = 0; this.level = 0; this.wild = false; this.last = 0; }
  // Where in the world the middle is: x and y counted in squares.
  centre(x, y, size, base = 0) { this.size = size; this.ox = x * size; this.oz = y * size - MIDDLE; this.base = base; }
  key(tx, ty) { return tx * 65536 + ty; }
  spot(x, z) { return [(x + this.ox) / this.size, (z + this.oz) / this.size]; }
  corner(t) { return [t.tx * this.size - this.ox, t.ty * this.size - this.oz]; }
  at(x, z) { const px = (x + this.ox) / this.size, pz = (z + this.oz) / this.size; return this.tiles.get(this.key(Math.floor(px), Math.floor(pz))); }

  add(t) {
    const near = t.near = new Map(), put = (x, z, r, o) => { for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) { const k = a * 4096 + b; let c = near.get(k); if (!c) near.set(k, c = { walls: [], decks: [], posts: [] }); (o.length ? o.length === 5 ? c.walls : c.decks : c.posts).push(o); } };
    const line = (o, ax, az, bx, bz, r) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / CELL) || 1, done = new Set(); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) { const k = a * 4096 + b; if (done.has(k)) continue; done.add(k); let c = near.get(k); if (!c) near.set(k, c = { walls: [], decks: [], posts: [] }); (o.length === 5 ? c.walls : c.decks).push(o); } } };
    for (let i = 0; i < t.hits.length; i += 5) line(t.hits.subarray(i, i + 5), t.hits[i], t.hits[i + 1], t.hits[i + 2], t.hits[i + 3], 4);
    for (let i = 0; i < t.decks.length; i += 8) line(t.decks.subarray(i, i + 8), t.decks[i], t.decks[i + 1], t.decks[i + 3], t.decks[i + 4], t.decks[i + 6] + 2);
    const post = (x, z, r, tall, what) => put(x, z, r + 3, { x, z, r, tall, what });
    for (let i = 0; i < t.trees.length; i += 4) post(t.trees[i], t.trees[i + 2], 0.85 * t.trees[i + 3], 20, 'Hit a tree');
    for (let i = 0; i < t.lamps.length; i += 4) post(t.lamps[i], t.lamps[i + 2], 0.5, 23, 'Hit a lamp post');
    for (let i = 0; i < t.cars.length; i += 5) { const s = Math.sin(t.cars[i + 3]), c = Math.cos(t.cars[i + 3]); for (const k of [-4, 0, 4]) post(t.cars[i] - s * k, t.cars[i + 2] - c * k, 2.7, 4.6, 'Into a parked car'); }
    for (let i = 0; i < (t.scooters?.length || 0); i += 5) post(t.scooters[i], t.scooters[i + 2], 1.1, 3.6, 'Into a scooter');
    for (let i = 0; i < (t.palms?.length || 0); i += 4) post(t.palms[i], t.palms[i + 2], 0.95, 30, 'Hit a palm');
    for (let i = 0; i < (t.rocks?.length || 0); i += 5) post(t.rocks[i], t.rocks[i + 2], t.rocks[i + 3] * 0.92, t.rocks[i + 3], 'Hit a rock');
    for (const p of t.posts || []) post(p[0], p[1], p[2], p[3] || 90, p[4] || 'Into a pillar');
    t.jumps = t.ramps.map(r => { const name = r.run > 700 ? r.pick < 0.3 ? 'mega' : r.pick < 0.6 ? 'big' : r.pick < 0.8 ? 'table' : 'kicker' : r.pick < 0.4 ? 'big' : 'kicker'; return { ...r, name, kind: KINDS[name], sin: Math.sin(r.yaw), cos: Math.cos(r.yaw) }; });
    this.tiles.set(this.key(t.tx, t.ty), t);
  }
  drop(t) { this.tiles.delete(this.key(t.tx, t.ty)); }
  cell(t, lx, lz) { return t.near.get(Math.floor(lx / CELL) * 4096 + Math.floor(lz / CELL)); }
  mask(t, lx, lz, k) { const n = t.maskSize; return t.mask[(clamp(lz / this.size * n | 0, 0, n - 1) * n + clamp(lx / this.size * n | 0, 0, n - 1)) * 4 + k]; }

  // The bare land.
  land(x, z) { const px = (x + this.ox) / this.size, pz = (z + this.oz) / this.size, tx = Math.floor(px), tz = Math.floor(pz), t = this.tiles.get(this.key(tx, tz)); return t ? this.last = rise(t.grid, px - tx, pz - tz) - this.base : this.last; }
  // The bridge under a place, for somebody `level` high: the highest that isn't over his head. Gives back its height, or nothing.
  deck(x, z, level = this.level) {
    const t = this.at(x, z); if (!t?.decks.length) return null;
    const [cx, cz] = this.corner(t), lx = x - cx, lz = z - cz, c = this.cell(t, lx, lz); if (!c) return null;
    let best = null; this.on = null;
    for (const s of c.decks) {
      const dx = s[3] - s[0], dz = s[4] - s[1], l2 = dx * dx + dz * dz || 1, q = ((lx - s[0]) * dx + (lz - s[1]) * dz) / l2; if (q < -0.04 || q > 1.04) continue;
      if (Math.abs((lx - s[0]) * dz - (lz - s[1]) * dx) / Math.sqrt(l2) > s[6]) continue;
      const h = s[2] + (s[5] - s[2]) * q - this.base; if (h > level + 7 || best !== null && h <= best) continue;
      best = h; this.on = s;
    }
    return best;
  }
  height(x, z) { const h = this.land(x, z), d = this.deck(x, z); return (d !== null && d > h ? d : h) + 0.06; }
  survey() {}
  *jumps(x, z, reach) { for (const t of this.tiles.values()) { const [cx, cz] = this.corner(t); if (x < cx - reach || z < cz - reach || x > cx + this.size + reach || z > cz + this.size + reach) continue; for (const r of t.jumps) { r.wx = cx + r.x; r.wz = cz + r.z; if (Math.abs(x - r.wx) < reach && Math.abs(z - r.wz) < reach) yield r; } } }
  part(r, x, z, o) { const dx = x - r.wx, dz = z - r.wz; o.u = -dx * r.sin - dz * r.cos; o.w = dx * r.cos - dz * r.sin; return o; }
  rampAt(x, z, o) {
    for (const r of this.jumps(x, z, 60)) {
      this.part(r, x, z, o2);
      if (Math.abs(o2.w) > RAMP_HALF || o2.u <= 0 || o2.u >= r.kind.whole * 3) continue;
      profile(r.kind, o2.u / 3, o); o.yaw = r.yaw;
      const h = this.land(x, z), e = 3; o.h += h / 3; o.k += (this.land(x - r.sin * e, z - r.cos * e) - this.land(x + r.sin * e, z + r.cos * e)) / (2 * e);
      return r;
    }
    return null;
  }
  blocked(ax, az, bx, bz, foot, o) {
    for (const r of this.jumps(bx, bz, 60)) {
      this.part(r, bx, bz, o4);
      if (Math.abs(o4.w) > RAMP_HALF + 1.1 || o4.u <= 0 || o4.u >= r.kind.whole * 3) continue;
      const high = profile(r.kind, o4.u / 3, o5).h + this.land(bx, bz) / 3; if (high < foot + 0.4) continue;
      if (this.rampAt(ax, az, o5) === r && o5.h > high - 0.3) return false;
      this.part(r, ax, az, o5);
      const side = o5.u > 0 && o5.u < r.kind.whole * 3 ? Math.sign(o5.w) : 0;
      o.x = side ? side * r.cos : -r.sin; o.z = side ? -side * r.sin : -r.cos;
      return true;
    }
    return false;
  }
  ahead(x, z, yaw, o, reach = 125) {
    for (const r of this.jumps(x, z, 190)) {
      this.part(r, x, z, o); o.a = Math.atan2(Math.sin(r.yaw - yaw), Math.cos(r.yaw - yaw));
      if (o.u > -reach && o.u < r.kind.whole * 3 && Math.abs(o.a) < 0.45 && Math.abs(o.w) < 5 + Math.max(0, -o.u) * 0.12) return r;
    }
    return null;
  }
  ground(x, z, yaw, o) {
    const E = 1.6, h = this.height(x, z), fx = -Math.sin(yaw) * E, fz = -Math.cos(yaw) * E, up = this.height(x + fx, z + fz), low = this.height(x - fx, z - fz);
    o.h = h / 3; o.k = clamp((up - low) / (2 * E), -1.2, 1.2); o.b = clamp((up + low - 2 * h) / (E * E) * 3, -0.6, 0.6); o.soft = 1;
    const firm = this.firm(x, z); if (firm < 1) { o.grip = 0.68 + 0.2 * firm; o.rough = 2.1 - 1.5 * firm; }
    if (this.rampAt(x, z, o3) && o3.h > o.h) { const c = Math.cos(yaw - o3.yaw); o.h = o3.h; o.k = o3.k * c; o.b = o3.b * c * c; o.soft = 0; o.grip = 1; o.rough = 0.5; }
    return o;
  }
  // How hard the ground is: 1 for streets and pavements, 0 for sand.
  firm(x, z) { const t = this.at(x, z); if (!t) return 1; if (t.maskSize < 2) return 0; const [cx, cz] = this.corner(t); if (this.on && this.deck(x, z) !== null) return 1; const lx = x - cx, lz = z - cz, paved = this.mask(t, lx, lz, 1) / 255; return paved > 0.5 ? 1 : this.mask(t, lx, lz, 0) < 60 ? 0 : 0.5; }
  wet(x, z) { const t = this.at(x, z); if (!t || t.maskSize < 2) return false; const [cx, cz] = this.corner(t); return this.mask(t, x - cx, z - cz, 2) > 150; }
  // Whatever solid thing is within `reach` of a place; `high` is how far above the ground it is.
  bump(x, z, reach, high = 0) {
    const t = this.at(x, z); if (!t) return undefined;
    const [cx, cz] = this.corner(t), lx = x - cx, lz = z - cz, c = this.cell(t, lx, lz); if (!c) return undefined;
    const s = c.posts.find(s => high < s.tall && Math.hypot(s.x - lx, s.z - lz) < s.r + reach);
    return s && { x: s.x + cx, z: s.z + cz, r: s.r, tall: s.tall, what: s.what };
  }
  // The wall within `reach` of a place, that goes higher than `y`. Sets o.x, o.z to the way out of it, and o.far.
  wall(x, z, reach, y, o, ax = x, az = z) {
    const t = this.at(x, z); if (!t) return false;
    const [cx, cz] = this.corner(t), lx = x - cx, lz = z - cz, mx = ax - cx, mz = az - cz, c = this.cell(t, lx, lz); let best = reach, hit = false;
    if (c) for (const s of c.walls) {
      if (s[4] - this.base < y + 0.4) continue;
      const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz; if (!l2) continue;
      const q = clamp(((lx - s[0]) * dx + (lz - s[1]) * dz) / l2, 0, 1), px = lx - s[0] - dx * q, pz = lz - s[1] - dz * q; let far = Math.hypot(px, pz);
      const l = Math.sqrt(l2), nx = dz / l, nz = -dx / l, was = (mx - s[0]) * nx + (mz - s[1]) * nz, now = (lx - s[0]) * nx + (lz - s[1]) * nz;
      if (was > 0 && now <= 0 && q > 0 && q < 1) far = 0;
      if (far < best) { best = far; hit = true; const out = was >= 0 ? 1 : -1; if (q > 0 && q < 1) { o.x = nx * out; o.z = nz * out; } else { const f = Math.hypot(px, pz) || 1; o.x = px / f; o.z = pz / f; } }
    }
    o.far = best;
    return hit;
  }
  // Somebody on foot is pushed out of whatever is solid. Gives back how high the lowest thing in his way is, or 0.
  clear(p, y, floor, room) {
    let over = 0;
    const post = this.bump(p.x, p.z, room * 0.7, Math.max(0, y - floor));
    if (post) { const dx = p.x - post.x, dz = p.z - post.z, far = Math.hypot(dx, dz) || 1; p.x = post.x + dx / far * (post.r + room * 0.7); p.z = post.z + dz / far * (post.r + room * 0.7); if (post.tall < 5) over = floor + post.tall; }
    for (let i = 0; i < 3; i++) if (this.wall(p.x, p.z, room, y, o6)) { const k = room - o6.far + 1e-3; p.x += o6.x * k; p.z += o6.z * k; }
    if (this.wet(p.x, p.z) && this.deck(p.x, p.z, y) === null && this.shore) { p.x = this.shore[0]; p.z = this.shore[1]; } else this.shore = [p.x, p.z];
    return over;
  }
  meets(ax, az, bx, bz, foot, above, o) {
    if (this.blocked(ax, az, bx, bz, foot, o)) return 'Into a ramp';
    const s = this.bump(bx, bz, 0.5, above);
    if (s) { const l = Math.hypot(bx - s.x, bz - s.z) || 1; o.x = (bx - s.x) / l; o.z = (bz - s.z) / l; return s.what; }
    const y = this.height(ax, az) + above;
    if (this.wall(bx, bz, 0.8, y, o, ax, az)) return 'Into a building';
    const back = () => { const l = Math.hypot(ax - bx, az - bz) || 1; o.x = (ax - bx) / l; o.z = (az - bz) / l; };
    const from = this.deck(ax, az, y), on = this.on;
    if (above < 2.6 && from !== null && on && on[7] > 3 && from > this.land(ax, az) + 3 && this.deck(bx, bz, y) === null) { // the railing of a bridge
      const dx = on[3] - on[0], dz = on[4] - on[1], l = Math.hypot(dx, dz) || 1, [cx, cz] = this.corner(this.at(ax, az)), side = Math.sign((ax - cx - on[0]) * dz - (az - cz - on[1]) * dx) || 1;
      o.x = -side * dz / l; o.z = side * dx / l; return 'Into the railing';
    }
    if (!this.at(bx, bz)) { back(); return 'The map ends here for now'; }
    if (above < 1 && from === null && this.wet(bx, bz) && this.deck(bx, bz, y) === null) { if (this.wet(ax, az)) return ''; back(); return 'Into the water'; }
    return '';
  }
  beyond(x, z) { return !this.at(x, z); }
  roomy(x, z) { const t = this.at(x, z); if (!t || this.bump(x, z, 3) || this.rampAt(x, z, spare)) return false; if (this.deck(x, z) !== null && this.on[7] > 1) return true; if (this.wall(x, z, 3, this.land(x, z), spare) || this.wet(x, z)) return false; const [cx, cz] = this.corner(t); return t.maskSize < 2 || this.mask(t, x - cx, z - cz, 3) < 140; }

  // The nearest place on a street, and which way it runs there. most: how small a street will do (see RANK in atlas.js).
  street(x, z, least = 1, reach = 1e9) {
    let best = null, far = reach;
    for (const t of this.tiles.values()) { const [cx, cz] = this.corner(t); for (const e of t.edges) { if (e.rank < least) continue; const p = e.pts; for (let i = 0; i + 5 < p.length; i += 3) { const ax = p[i] + cx, az = p[i + 2] + cz, dx = p[i + 3] - p[i], dz = p[i + 5] - p[i + 2], l2 = dx * dx + dz * dz || 1, q = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1), gx = ax + dx * q, gz = az + dz * q, f = Math.hypot(gx - x, gz - z); if (f < far) { far = f; best = { x: gx, z: gz, y: p[i + 1] + (p[i + 4] - p[i + 1]) * q - this.base, yaw: Math.atan2(-dx, -dz), e, left: t.left }; } } } }
    return best;
  }
  // What the street he is on is called.
  called(x, z) {
    const t = this.at(x, z); if (!t) return ''; const [cx, cz] = this.corner(t), lx = x - cx, lz = z - cz; let best = '', far = 45;
    for (const { name, line } of t.names) for (let i = 0; i + 3 < line.length; i += 2) { const dx = line[i + 2] - line[i], dz = line[i + 3] - line[i + 1], l2 = dx * dx + dz * dz || 1, q = clamp(((lx - line[i]) * dx + (lz - line[i + 1]) * dz) / l2, 0, 1), f = Math.hypot(lx - line[i] - dx * q, lz - line[i + 1] - dz * q); if (f < far) { far = f; best = name; } }
    return best;
  }
}
const o2 = {}, o3 = {}, o4 = {}, o5 = {}, o6 = {}, spare = {};
