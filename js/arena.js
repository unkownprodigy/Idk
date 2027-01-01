// The ground of a place that was built for the game: a skatepark, rooftops, the moon. It answers the same questions as globe.js does for the real world.
// A place is a list of pieces standing on a floor. No graphics in here, so tests/ can run it; stage.js draws them.
import { Globe, MIDDLE } from './globe.js';
import { KINDS, RAMP_HALF, profile } from './ramps.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), CELL = 30, STEPUP = 2.2; // STEPUP: how much higher than the wheels something may be and still be ridden on to
// How each kind of piece rises, u units in from its low end: [height, slope, bend]. All but the box are low in front and high at the back.
const RISE = {
  box: p => [p.H, 0, 0],
  bank: (p, u) => [p.H * u / p.L, p.H / p.L, 0],
  stairs: (p, u) => [p.H * u / p.L, p.H / p.L, 0],
  curve: (p, u) => { const R = p.R, c = Math.sqrt(Math.max(1e-3, R * R - u * u)); return [R - c, u / c, 1 / c]; },
  hump: (p, u) => { const a = u / p.L * Math.PI * 2; return [p.H * (1 - Math.cos(a)) / 2, p.H * Math.sin(a) * Math.PI / p.L, p.H * Math.cos(a) * 2 * (Math.PI / p.L) ** 2]; },
  ramp: (p, u) => { profile(p.kind, u / 3, tmp); return [tmp.h * 3, tmp.k, tmp.b / 3]; },
};
const tmp = {};
// x, z: its middle. yaw: which way is up it. W: wide, L: long, H: high, y: what it stands on, all in units. thick: a slab that one can ride under.
export function piece(t, x, z, o = {}) {
  const p = { t, x, z, yaw: 0, y: 0, W: 24, L: 24, H: 3, ...o };
  if (t === 'ramp') { p.kind = KINDS[p.name]; p.L = p.kind.whole * 3; p.W = RAMP_HALF * 2; p.H = p.kind.tall * 3; }
  if (t === 'curve') p.R = (p.L * p.L + p.H * p.H) / (2 * p.H);
  p.sin = Math.sin(p.yaw); p.cos = Math.cos(p.yaw);
  return p;
}
export const rise = (p, u) => RISE[p.t](p, clamp(u, 0, p.L));
// A rail or an edge to grind: from one end to the other.
export const rail = (x0, y0, z0, x1, y1, z1, o = {}) => ({ a: [x0, y0, z0], b: [x1, y1, z1], r: 0.16, ...o });

const o2 = {}, o3 = {}, spare = {};
export class Arena extends Globe {
  // spec: { half: [x, z], land, firm, pieces, posts, rails, start, deadly, edge }. See places.js. deadly(x, y, z): what ends the ride there.
  constructor(spec) {
    super();
    Object.assign(this, { spec, arena: true, size: 1e6, oz: -MIDDLE, pieces: spec.pieces || [], posts: spec.posts || [], rails: spec.rails || [], movers: [], grid: new Map(), time: 0 });
    this.level = spec.start.y || 0;
    this.lay();
  }
  lay() {
    this.grid.clear(); this.movers = this.pieces.filter(p => p.move);
    for (const p of this.movers) p.home = [p.x, p.y, p.z];
    const put = (x0, x1, z0, z1, k, v) => { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const n = i * 4096 + j; let c = this.grid.get(n); if (!c) this.grid.set(n, c = { pieces: [], posts: [] }); c[k].push(v); } };
    for (const p of this.pieces) if (!p.move) { const a = (Math.abs(p.sin) * p.L + Math.abs(p.cos) * p.W) / 2 + 3, b = (Math.abs(p.cos) * p.L + Math.abs(p.sin) * p.W) / 2 + 3; put(p.x - a, p.x + a, p.z - b, p.z + b, 'pieces', p); }
    for (const s of this.posts) put(s.x - s.r - 3, s.x + s.r + 3, s.z - s.r - 3, s.z + s.r + 3, 'posts', s);
  }
  *about(x, z) { const c = this.grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)); if (c) yield* c.pieces; yield* this.movers; }
  at() { return HERE; }
  spot(x, z) { return [x, z - MIDDLE]; }
  corner() { return [0, MIDDLE]; }
  deck() { return null; }
  land(x, z) { return this.spec.land ? this.spec.land(x, z - MIDDLE) : 0; }
  local(p, x, z, o) { const dx = x - p.x, dz = z - MIDDLE - p.z; o.u = p.L / 2 - dx * p.sin - dz * p.cos; o.w = dx * p.cos - dz * p.sin; return o; }
  // What is underfoot there: the highest thing that isn't over his head. Sets this.on to the piece, or nothing for the floor.
  height(x, z) {
    let best = this.land(x, z); this.on = null;
    for (const p of this.about(x, z - MIDDLE)) {
      this.local(p, x, z, o2);
      if (o2.u < 0 || o2.u > p.L || Math.abs(o2.w) > p.W / 2) continue;
      const h = p.y + rise(p, o2.u)[0], foot = p.t === 'box' ? h : p.y;
      if (h <= best || foot > this.level + STEPUP && !p.sure) continue;
      if (p.thick && h - p.thick > this.level + STEPUP) continue;
      best = h; this.on = p; this.onU = o2.u;
    }
    return best;
  }
  rampAt(x, z, o) {
    this.height(x, z); const p = this.on; if (p?.t !== 'ramp') return null;
    const [h, k, b] = rise(p, this.onU); o.h = (p.y + h) / 3; o.k = k; o.b = b * 3; o.yaw = p.yaw; return p;
  }
  blocked() { return false; }
  ahead(x, z, yaw, o, reach = 125) {
    for (const p of this.pieces) {
      if (p.t !== 'ramp' || Math.abs(x - p.x) > 190 || Math.abs(z - MIDDLE - p.z) > 190 || p.y > this.level + STEPUP) continue;
      this.local(p, x, z, o); o.a = Math.atan2(Math.sin(p.yaw - yaw), Math.cos(p.yaw - yaw));
      if (o.u > -reach && o.u < p.L && Math.abs(o.a) < 0.45 && Math.abs(o.w) < 5 + Math.max(0, -o.u) * 0.12) return p;
    }
    return null;
  }
  ground(x, z, yaw, o) {
    const h = this.height(x, z), p = this.on;
    o.h = h / 3; o.soft = 1; o.k = o.b = 0;
    if (p) {
      const [, k, b] = rise(p, this.onU), c = Math.cos(yaw - p.yaw);
      o.k = k * c; o.b = b * c * c * 3; o.soft = p.t === 'ramp' ? 0 : 1; o.grip = p.slick || 1; o.rough = p.t === 'stairs' ? 3.4 : p.rough || 0.6;
      return o;
    }
    const E = 1.6, fx = -Math.sin(yaw) * E, fz = -Math.cos(yaw) * E, up = this.land(x + fx, z + fz), low = this.land(x - fx, z - fz), firm = this.firm(x, z);
    o.k = clamp((up - low) / (2 * E), -1.2, 1.2); o.b = clamp((up + low - 2 * h) / (E * E) * 3, -0.6, 0.6);
    if (firm < 1) { o.grip = 0.62 + 0.3 * firm; o.rough = 2.1 - 1.5 * firm; }
    return o;
  }
  firm(x, z) { const f = this.spec.firm; return typeof f === 'function' ? f(x, z - MIDDLE) : f ?? 1; }
  wet() { return false; }
  bump(x, z, reach, high = 0) {
    const c = this.grid.get(Math.floor(x / CELL) * 4096 + Math.floor((z - MIDDLE) / CELL)); if (!c) return undefined;
    const s = c.posts.find(s => (s.y === undefined ? high < s.tall : this.level < s.y + s.tall && this.level > s.y - 5) && Math.hypot(s.x - x, s.z + MIDDLE - z) < s.r + reach);
    return s && { x: s.x, z: s.z + MIDDLE, r: s.r, tall: s.tall, what: s.what || 'Into a pillar' };
  }
  // The side of a piece that goes higher than y. ax, az: where he was a moment ago.
  wall(x, z, reach, y, o, ax = x, az = z) {
    let best = reach, hit = false;
    for (const p of this.about(x, z - MIDDLE)) {
      this.local(p, x, z, o2); const u = o2.u, w = o2.w, half = p.W / 2;
      if (u < -reach || u > p.L + reach || Math.abs(w) > half + reach) continue;
      const top = p.y + rise(p, u)[0];
      if (top < y + 1.2 || (p.thick ? top - p.thick : p.y) > y + 5.4) continue;
      const cu = clamp(u, 0, p.L), cw = clamp(w, -half, half); let du = u - cu, dw = w - cw, far = Math.hypot(du, dw);
      if (far < 1e-6) { // inside it: was he already, a moment ago?
        this.local(p, ax, az, o3); const in_ = o3.u >= 0 && o3.u <= p.L && Math.abs(o3.w) <= half;
        if (in_ && (p.t !== 'box' || top < y + 5)) continue;
        if (in_) { const ways = [[u, -1, 0], [p.L - u, 1, 0], [half + w, 0, -1], [half - w, 0, 1]].sort((a, b) => a[0] - b[0])[0]; du = ways[1]; dw = ways[2]; }
        else { du = o3.u < 0 ? -1 : o3.u > p.L ? 1 : 0; dw = du ? 0 : Math.sign(o3.w); }
        far = 0;
      }
      if (far >= best) continue;
      best = far; hit = true; this.hitting = p; const l = Math.hypot(du, dw) || 1; du /= l; dw /= l;
      o.x = -du * p.sin + dw * p.cos; o.z = -du * p.cos - dw * p.sin;
    }
    o.far = best;
    return hit;
  }
  clear(p, y, floor, room) {
    let over = 0; this.level = y;
    const post = this.bump(p.x, p.z, room * 0.7, Math.max(0, y - floor));
    if (post) { const dx = p.x - post.x, dz = p.z - post.z, far = Math.hypot(dx, dz) || 1; p.x = post.x + dx / far * (post.r + room * 0.7); p.z = post.z + dz / far * (post.r + room * 0.7); if (post.tall < 5) over = floor + post.tall; }
    for (let i = 0; i < 3; i++) if (this.wall(p.x, p.z, room, y, o6)) { const k = room - o6.far + 1e-3; p.x += o6.x * k; p.z += o6.z * k; const h = this.hitting; if (h.t === 'box' && h.y + h.H < y + 6) over = h.y + h.H; }
    const [hx, hz] = this.spec.half; p.x = clamp(p.x, -hx + 2, hx - 2); p.z = clamp(p.z, MIDDLE - hz + 2, MIDDLE + hz - 2);
    return over;
  }
  meets(ax, az, bx, bz, foot, above, o) {
    const s = this.bump(bx, bz, 0.5, above);
    if (s) { const l = Math.hypot(bx - s.x, bz - s.z) || 1; o.x = (bx - s.x) / l; o.z = (bz - s.z) / l; return s.what; }
    if (this.wall(bx, bz, 0.8, foot * 3, o, ax, az)) return this.hitting.what || 'Into the wall';
    const [hx, hz] = this.spec.half, z = bz - MIDDLE;
    if (Math.abs(bx) > hx) { o.x = -Math.sign(bx); o.z = 0; return this.spec.edge || 'Into the fence'; }
    if (Math.abs(z) > hz) { o.x = 0; o.z = -Math.sign(z); return this.spec.edge || 'Into the fence'; }
    return '';
  }
  beyond(x, z) { return Math.abs(x) > this.spec.half[0] - 4 || Math.abs(z - MIDDLE) > this.spec.half[1] - 4; }
  roomy(x, z) { const h = this.height(x, z); return !this.beyond(x, z) && !this.bump(x, z, 3) && this.on?.t !== 'ramp' && !this.wall(x, z, 3, h, spare) && !this.spec.deadly?.(x, h, z - MIDDLE); }
  street() { return null; }
  called() { return ''; }
  // Whatever moves. him: { x, z } is taken along if he stands on it.
  tick(dt, him) {
    this.time += dt;
    if (!this.movers.length) return;
    let on = null; if (him) { this.height(him.x, him.z); on = this.on?.move ? this.on : null; }
    for (const p of this.movers) {
      const [x, y, z] = [p.x, p.y, p.z], [mx, my, mz] = p.move(this.time); p.x = p.home[0] + mx; p.y = p.home[1] + my; p.z = p.home[2] + mz;
      if (p === on && !him.air) { him.x += p.x - x; him.z += p.z - z; this.level += p.y - y; }
    }
  }
  // The rail he could drop on to from a place: how far along it, and where that is.
  railAt(x, y, z, reach, o) {
    let best = null;
    for (const r of this.rails) {
      const dx = r.b[0] - r.a[0], dy = r.b[1] - r.a[1], dz = r.b[2] - r.a[2], l2 = dx * dx + dy * dy + dz * dz, q = ((x - r.a[0]) * dx + (y - r.a[1]) * dy + (z - MIDDLE - r.a[2]) * dz) / l2;
      if (q < 0 || q > 1) continue;
      const px = r.a[0] + dx * q, py = r.a[1] + dy * q, pz = r.a[2] + dz * q + MIDDLE, far = Math.hypot(px - x, pz - z), high = y - py;
      if (far > reach || high < -1.6 || high > 2.2) continue;
      reach = far; best = r; o.q = q; o.x = px; o.y = py; o.z = pz; o.long = Math.sqrt(l2);
    }
    return best;
  }
}
const o6 = {}, HERE = { maskSize: 1, decks: [], tx: 0, ty: 0, edges: [], names: [], ramps: [] };
