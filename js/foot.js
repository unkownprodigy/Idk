// Off the bike: walking, running, jumping and climbing over things, what is in the way, and the camera that goes with it.
// His feet are planted on the ground and his body is carried over them; the ragdoll in bodies.js then moves him the way a body moves.
import * as THREE from 'three';
import { pose } from './figure.js';
import * as land from './land.js';
import * as town from './town.js';
import { wrapAngle as wrapTurn } from './physics.js';
import { TUNNEL, EDGE, locate, place } from './ramps.js';
import { CROSS, KERB, SHOP, LOOKS, BUILDINGS, BOXES, NORTH, SOUTH } from './town.js';
import { sand, shore, SEA, WALL } from './coast.js';
import { KIOSKS } from './units.js';
import { DOOR } from './frame.js';
import { Rooms, DEEP } from './rooms.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
const G = 29.4, WIDE = 0.72; // gravity in units, and how much room he takes up
export const WALK = 5.6, RUN = 17;
const PIER = CROSS[0], DOWNTOWN = [NORTH - 14, 470], BEACH = [-1440, 1440];

// ---------------------------------------------------------------- what he stands on and runs into
const roofs = b => { const base = KERB + SHOP, floor = LOOKS[b.look][3], split = b.floors > 12, low = Math.round(b.floors * (split ? 0.66 : 1)) * floor; return { low: base + low, top: base + b.floors * floor, split }; };
const TOWERS = BUILDINGS.map(b => ({ ...b, ...roofs(b) }));
const roofOf = (b, x, z) => b.split && Math.abs(x - (b.x0 + b.x1) / 2) < (b.x1 - b.x0) * 0.37 && Math.abs(z - (b.z0 + b.z1) / 2) < (b.z1 - b.z0) * 0.4 ? b.top : b.low;
const LOW = BOXES.filter(b => b.tall < 1e6);
const STALLS = KIOSKS.map(k => ({ x0: k.x - 4.3, x1: k.x + 4.3, z0: k.z - 8.5, z1: k.z + 8.5, tall: 10.6 }));
let around = { x: 1e9, z: 0, towers: [], things: [] };
function look(x, z) { // what is near, looked up again every few steps
  if (Math.hypot(x - around.x, z - around.z) < 14) return around;
  const close = b => x > b.x0 - 46 && x < b.x1 + 46 && z > b.z0 - 46 && z < b.z1 + 46;
  return around = { x, z, towers: TOWERS.filter(close), things: [...LOW, ...STALLS].filter(close) };
}
const out = {}, slope = {};
export class Ground {
  constructor(rooms) { this.rooms = rooms; }
  // How high the ground is under a place, for somebody whose feet are at y.
  height(x, z, y = 0) {
    const r = this.rooms, far_ = land.away();
    if (far_) { const was = far_.level; far_.level = y; let h = far_.height(x, z); far_.level = was; if (far_.rampAt(x, z, slope) && slope.h * 3 > h) h = slope.h * 3; return h; }
    if (r.unit) { const q = Rooms.local(r.unit, x, z, out); if (q.z < 0.6 && q.z > -DEEP && Math.abs(q.x) < r.unit.w / 2 && y < 12) return KERB + 0.02; }
    for (const b of look(x, z).towers) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) { const h = roofOf(b, x, z) + 0.2; if (y > h - 1.4) return h; if (b.split && y > b.low - 1.2) return b.low + 0.2; }
    if (x > 333 && z > BEACH[0] - 60 && z < BEACH[1] + 60) return Math.abs(z - PIER) < 12 && x > 356 && x < 641 || Math.abs(z - PIER) < 62 && x > 640 && x < 760 ? 0.1 : x < WALL + 0.6 ? 0.03 : sand(x, z);
    if (x < -333) { const row = ((CROSS[0] - z) % town.PITCH + town.PITCH) % town.PITCH, half = Math.abs(row - town.PITCH / 2); return half < town.PITCH / 2 - town.HALF_STREET && x < -336 && x > -580 && z > CROSS[0] + (4 - town.OUT_ROWS + 1) * town.PITCH - town.PITCH ? KERB : 0; }
    let h = land.height(x, z);
    if (land.rampAt(x, z, slope) && slope.h * 3 > h) h = slope.h * 3;
    return h;
  }
  // Pushes him out of whatever is solid. Gives back how high the lowest thing in his way is, or 0.
  clear(p, y, floor) {
    let over = 0;
    const far_ = land.away();
    if (far_) return far_.clear(p, y, floor, WIDE);
    const r = this.rooms, u = r.unit, hits = (b, tall, room = WIDE) => {
      if (y > tall - 0.35 || p.x < b.x0 - room || p.x > b.x1 + room || p.z < b.z0 - room || p.z > b.z1 + room) return;
      const cx = clamp(p.x, b.x0, b.x1), cz = clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, far = Math.hypot(dx, dz);
      if (far >= room) return;
      if (far > 1e-4) { p.x = cx + dx / far * room; p.z = cz + dz / far * room; }
      else { const ways = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], k = ways.indexOf(Math.min(...ways)); if (k === 0) p.x = b.x0 - room; else if (k === 1) p.x = b.x1 + room; else if (k === 2) p.z = b.z0 - room; else p.z = b.z1 + room; }
      over = Math.max(over, tall);
    };
    let within = null;
    if (u && y < 12) { // in the room, or on his way in: only what the room is made of counts
      const q = Rooms.local(u, p.x, p.z, {}), d0 = DOOR[0] * u.w + 0.3, d1 = DOOR[1] * u.w - 0.3;
      if (q.z < 0 && q.z > -DEEP - 1 && Math.abs(q.x) < u.w / 2 + 1 || q.z < 1.2 && q.z >= 0 && q.x > d0 && q.x < d1) {
        within = u; const keep = p; p = q; for (const b of r.solid) hits(b, b.tall + KERB); p = keep; Rooms.world(u, q.x, q.z, p);
      }
    }
    const near = look(p.x, p.z);
    for (const b of near.towers) if (!(within && u.x >= b.x0 - 1 && u.x <= b.x1 + 1 && u.z >= b.z0 - 1 && u.z <= b.z1 + 1)) { if (y < b.low - 1) hits(b, 1e6); else if (b.split && y < b.top - 1) { const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, w = (b.x1 - b.x0) * 0.37, l = (b.z1 - b.z0) * 0.4; hits({ x0: cx - w, x1: cx + w, z0: cz - l, z1: cz + l }, 1e6); } }
    for (const b of near.towers) if (p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1) { // the wall round the edge of a roof: he can climb over that
      const top = roofOf(b, p.x, p.z), hi = b.split && top === b.top, w = (b.x1 - b.x0) * (hi ? 0.37 : 0.5) - 1.1, l = (b.z1 - b.z0) * (hi ? 0.4 : 0.5) - 1.1, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      if (y > top - 1 && y < top + 2) { const x = clamp(p.x, cx - w, cx + w), z = clamp(p.z, cz - l, cz + l); if (x !== p.x || z !== p.z) { p.x = x; p.z = z; over = Math.max(over, top + 2.3); } }
    }
    if (!within) for (const b of near.things) hits(b, b.tall);
    const post = land.bump(p.x, p.z, WIDE * 0.7, Math.max(0, y - floor));
    if (post) { const dx = p.x - post.x, dz = p.z - post.z, far = Math.hypot(dx, dz) || 1; p.x = post.x + dx / far * (post.r + WIDE * 0.7); p.z = post.z + dz / far * (post.r + WIDE * 0.7); if (post.tall < 4) over = Math.max(over, floor + post.tall); }
    // The barrier along the outside of the highway. By the beach and downtown there is somewhere to go behind it.
    const at = locate(p.x, p.z), wall = EDGE + 1.7, tunnel = at.d > TUNNEL.from && at.d < TUNNEL.to, yaw = place(at.d).yaw, side = x => { p.x += (x - at.x) * Math.cos(yaw); p.z -= (x - at.x) * Math.sin(yaw); };
    const open = !tunnel && (p.x > 250 && p.z > BEACH[0] && p.z < BEACH[1] || p.x < -250 && p.z > DOWNTOWN[0] && p.z < DOWNTOWN[1]);
    if (tunnel && Math.abs(at.x) < 60 && at.x < -EDGE && at.x > TUNNEL.inward - 3) side(at.x < -34 ? TUNNEL.inward - 3 : -EDGE);
    if (Math.abs(at.x - wall) < WIDE + 0.5 && (!open || y < 2.2)) { side(wall + (at.x < wall || !open ? -1 : 1) * (WIDE + 0.5)); if (open) over = Math.max(over, 2.5); }
    else if (at.x > wall && !open && Math.abs(at.x - wall) < 30) side(wall - WIDE - 0.5);
    if (p.x > 333) { // the rail along the promenade, and as far as he can wade
      const pier = Math.abs(p.z - PIER) < 11 && p.x > 350, end = Math.abs(p.z - PIER) < 61 && p.x > 640;
      if (!pier && !end) { hits({ x0: 356.45, x1: 356.75, z0: -1600, z1: 1600 }, 3.5, 0.45); const deep = shore(p.z) + 26; if (y < 0 && p.x > deep) p.x = deep; }
      else if (!end && y > -1) p.z = clamp(p.z, PIER - 10.6, PIER + 10.6); else if (y > -1) { p.x = Math.min(p.x, 758); p.z = clamp(p.z, PIER - 60, PIER + 60); }
      p.z = clamp(p.z, BEACH[0], BEACH[1]);
    }
    if (p.x < -333) { p.z = clamp(p.z, ...DOWNTOWN); p.x = Math.max(p.x, -640); }
    return over;
  }
  wet(x, z, y) { return x > WALL && y < SEA + 0.1 && Math.abs(z - PIER) > 0 && x > shore(z) - 4; }
  // How far a camera can go from a to b before a wall is in the way, 0..1.
  sight(a, b) {
    const u = this.rooms.unit, d = V().subVectors(b, a), p = V(); let far = 1;
    if (u) { // looks through the open door, in as well as out
      const q = Rooms.local(u, a.x, a.z, {}), e = Rooms.local(u, b.x, b.z, {}), t = (-0.25 - q.z) / (e.z - q.z);
      if (q.z > -0.95 && q.z < 1 && e.z > 0 && q.x > DOOR[0] * u.w && q.x < DOOR[1] * u.w) return 1; // on the threshold
      if (t > 0 && t < 1) { const x = mix(q.x, e.x, t) / u.w, m = 0.35 / u.w; if (x > DOOR[0] + m && x < DOOR[1] - m && mix(a.y, b.y, t) < KERB + DOOR[2] - 0.4 && (e.z > 0 || e.z > 0.6 - DEEP && Math.abs(e.x) < u.w / 2 - 0.6)) return 1; }
    }
    if (u && this.rooms.inside) { // stays in the room with him
      const q = Rooms.local(u, a.x, a.z, {}), e = Rooms.local(u, b.x, b.z, {});
      for (const [from, to, lim] of [[q.x, e.x, u.w / 2 - 0.6], [-q.x, -e.x, u.w / 2 - 0.6], [q.z, e.z, -0.9], [-q.z, -e.z, DEEP - 0.6], [a.y, b.y, 12.6 + KERB]]) if (to > lim && to > from) far = Math.min(far, clamp((lim - from) / (to - from), 0.12));
      return far;
    }
    const n = 14, near = look(a.x, a.z).towers;
    for (let i = 1; i <= n; i++) { p.copy(a).addScaledVector(d, i / n); if (near.some(t => p.x > t.x0 - 0.5 && p.x < t.x1 + 0.5 && p.z > t.z0 - 0.5 && p.z < t.z1 + 0.5 && p.y < roofOf(t, p.x, p.z) + 1.5)) return Math.max(0.1, (i - 1) / n); }
    return far;
  }
}

// ---------------------------------------------------------------- him
const tmp = V(), m4 = new THREE.Matrix4();
export class Walker {
  constructor(ground) { this.ground = ground; Object.assign(this, { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, vy: 0, speed: 0, phase: 0, air: 0, hip: 2.7, sway: 0, run: 0, w: 0, land: 0, turn: 0, tilt: 0.16, idle: 9, climb: 0, step: 0, nod: 0, gaze: null, bow: 0 }); }
  stand(x, z, yaw, y) { Object.assign(this, { x, z, yaw, turn: yaw, vx: 0, vz: 0, vy: 0, speed: 0, w: 0, run: 0, air: 0, climb: 0 }); this.y = y ?? this.ground.height(x, z, 0); }
  get at() { return V(this.x, this.y, this.z); }
  // want: x, y (his stick, as far as 1), run, jump. Gives back what happened: 'step' for a foot put down, 'land', 'jump', 'fall' for too hard a landing.
  move(dt, want) {
    const g = this.ground, push = Math.min(1, Math.hypot(want.x, want.y)), events = [];
    const goal = push < 0.12 ? 0 : want.run ? RUN : mix(1.8, WALK, Math.min(1, push * 1.25)), wet = g.wet(this.x, this.z, this.y) ? 0.55 : 1;
    if (push >= 0.12) {
      const way = this.turn + Math.atan2(-want.x, -want.y), off = wrapTurn(way - this.yaw);
      this.yaw += off * (1 - Math.exp(-dt * (this.speed > 9 ? 7 : 10)));
      this.bank = mix(this.bank || 0, clamp(off, -1, 1) * this.run, 1 - Math.exp(-dt * 6));
    } else this.bank = (this.bank || 0) * Math.exp(-dt * 6);
    const facing = push < 0.12 ? 1 : clamp(1 - Math.abs(wrapTurn(this.turn + Math.atan2(-want.x, -want.y) - this.yaw)) / 2.4, 0.25);
    const rate = this.air ? 1.5 : goal > this.speed ? 5 : 8;
    this.speed += (goal * wet * facing - this.speed) * (1 - Math.exp(-dt * rate));
    if (this.speed < 0.05) this.speed = 0;
    this.vx = -Math.sin(this.yaw) * this.speed; this.vz = -Math.cos(this.yaw) * this.speed;
    if (want.jump && !this.air) { this.vy = 12.2; this.air = 1e-3; events.push('jump'); }
    const p = { x: this.x + this.vx * dt, z: this.z + this.vz * dt }, tx = p.x, tz = p.z, under = g.height(this.x, this.z, this.y);
    let over = g.clear(p, this.y, under);
    // A step higher than a stair stops him, or he pulls himself up.
    const next = g.height(p.x, p.z, this.y);
    if (next > this.y + 0.75 && !(this.air && next < this.y + 0.9)) { over = Math.max(over, next); p.x = this.x; p.z = this.z; }
    const held = Math.hypot(p.x - tx, p.z - tz) > this.speed * dt * 0.45;
    if (over && held && push > 0.4 && !this.air && over - this.y < 4.4) { this.vy = Math.sqrt(2 * G * (over - this.y + 0.7)); this.air = 1e-3; this.climb = 1; events.push('climb'); }
    if (held && !this.climb) this.speed *= Math.exp(-dt * 9);
    this.x = p.x; this.z = p.z;
    const floor = g.height(this.x, this.z, this.y);
    if (this.air || this.y > floor + 0.55) {
      this.air += dt; this.vy -= G * dt; this.y += this.vy * dt;
      if (this.climb && this.speed < 6) { this.speed = 6; }
      if (this.y <= floor && this.vy < 0) { events.push(this.vy < -36 ? 'fall' : 'land'); this.hard = -this.vy; this.land = clamp(-this.vy / 30); this.y = floor; this.vy = 0; this.air = 0; this.climb = 0; }
    } else { this.y += (floor - this.y) * (1 - Math.exp(-dt * 18)); this.climb = 0; }
    this.land *= Math.exp(-dt * 6);
    this.idle = this.speed > 0.4 ? 0 : this.idle + dt;
    const before = Math.floor(this.phase * 2);
    this.cycle = 0.75 + 0.62 * this.speed;
    if (!this.air) this.phase += this.speed * dt / this.cycle;
    if (Math.floor(this.phase * 2) !== before && this.speed > 1) events.push('step');
    this.w = mix(this.w, clamp(this.speed / 2.6), 1 - Math.exp(-dt * 10));
    this.run = mix(this.run, ease((this.speed - 7) / 6), 1 - Math.exp(-dt * 7));
    return events;
  }
  // Where each joint wants to be, in the world. clock: for breathing and shifting his weight.
  joints(clock, dt) {
    const { speed: v, w, run } = this, still = 1 - w, C = this.cycle || 1, share = Math.min(0.6, 2.3 / C), T = share * C, air = ease(this.air * 6), feet = [], shift = Math.sin(clock * 0.42) * 0.09 * still;
    let most = 2.78;
    for (const i of [0, 1]) {
      const s = i ? -1 : 1, f = ((this.phase + i * 0.5) % 1 + 1) % 1; let y, z;
      if (f < share) { const k = f / share; z = mix(-T * 0.45, T * 0.55, k); y = 0.34 * clamp((k - 0.62) / 0.38) ** 2 + 0.05 * clamp(1 - k * 7); }
      else { const k = (f - share) / (1 - share), e = k * k * (3 - 2 * k) * 0.7 + k * 0.3; z = mix(T * 0.55, -T * 0.45, e); y = 0.34 * (1 - k) ** 2 + Math.sin(Math.PI * k ** 0.8) * (0.3 + run * 1.15); z += Math.sin(Math.PI * k) * run * 0.35; }
      const p = V(s * mix(0.33, 0.24 - run * 0.08, w), y * w, z * w + (i ? 0.12 : -0.1) * still);
      if (air > 0) p.lerp(this.climb ? V(s * 0.5, i ? 1.1 : 0.6, i ? 0.1 : 0.5) : V(s * 0.34, i ? 0.3 : 0.95, i ? 0.62 : -0.55), air);
      if (y < 0.4 || still > 0.5) { const d = Math.hypot(p.z, 0.1); most = Math.min(most, p.y + 0.3 + Math.sqrt(Math.max(1.2, 2.5 ** 2 - d * d))); }
      feet.push(p);
    }
    const beat = this.phase * Math.PI * 2, bob = run * 0.16 * Math.sin(beat * 2 - 0.6), want = most - run * 0.13 - this.land * 0.9 + bob - 0.02 * still + 0.012 * Math.sin(clock * 1.5) - this.bow * 0.1;
    this.hip += (want - this.hip) * (1 - Math.exp(-dt * 20));
    const lean = 0.03 + 0.011 * v + run * 0.1 + this.land * 0.55 + this.bow * 0.3 - (this.climb ? -0.25 * air : 0), hip = V(shift + Math.cos(beat) * 0.07 * w, this.hip, 0.02 + lean * 0.35);
    const swing = Math.cos(beat), twist = -swing * (0.13 + run * 0.12) * w + Math.sin(clock * 0.31) * 0.05 * still, up = this.hip + 1.3 * Math.cos(lean), fore = hip.z - 1.3 * Math.sin(lean), breath = 0.018 * Math.sin(clock * 1.5) * still;
    const hands = [0, 1].map(i => {
      const s = i ? -1 : 1, go = swing * s; // the arm goes against the leg on its own side
      const a = V(s * (0.62 - 0.03 * w), up - 1.905 + 0.23 * go * go * w + breath, fore - 0.12 + go * 0.72 * w), b = V(s * (0.5 - 0.12 * clamp(-go)), up - 0.92 - go * 0.42, fore - 0.62 + go * 0.82);
      const p = a.lerp(b, run);
      if (this.hand) p.lerp(V(s * (0.5 + 0.1 * Math.sin(clock * 2.3 + i)), up - 0.72 + 0.16 * Math.sin(clock * 3.1 + i * 2), fore - 0.95), this.hand * (i ? 0.35 : 0.8));
      return air > 0 ? p.lerp(this.climb ? V(s * 0.5, up - 0.9, fore - 1.15) : V(s * 1.05, up - 0.75, fore - 0.2), air) : p;
    });
    m4.makeRotationY(this.yaw).setPosition(this.x, this.y, this.z);
    const j = pose(hip, lean, hands, feet, -(this.bank || 0) * 0.16, twist, [0, 1].map(i => V((i ? -1 : 1) * 0.16, 0.2, -1)), null, -twist * 0.6);
    for (const k in j) j[k].applyMatrix4(m4);
    return j;
  }
  // Follows him round, and keeps out of walls. inside: through his own eyes.
  camera(cam, dt, { eyes, narrow, head, calm, clock, talk }) {
    const g = this.ground, indoors = g.rooms.inside;
    this.touched = (this.touched ?? 9) + dt;
    if (!eyes && this.speed > 1.2 && this.touched > 1.4) this.turn += wrapTurn(this.yaw - this.turn) * (1 - Math.exp(-dt * (0.5 + this.speed * 0.06)));
    if (this.touched > 2.2 && this.speed > 1) this.tilt += ((eyes ? 0.02 : 0.16) - this.tilt) * (1 - Math.exp(-dt * 0.8));
    const near = eyes ? 0 : 1; this.back = mix(this.back ?? 9, talk ? 6.6 : indoors ? 7.4 : 9.6 + this.run * 1.6 + narrow * 2.2, 1 - Math.exp(-dt * 4));
    const eyeH = head.y - this.y; this.eye = mix(this.eye ?? 5, eyeH, 1 - Math.exp(-dt * (eyes ? 16 : 6))); if (Math.abs(this.eye - eyeH) > 2) this.eye = eyeH;
    this.high = mix(this.high ?? this.y, this.y, 1 - Math.exp(-dt * 12)); if (Math.abs(this.high - this.y) > 6) this.high = this.y;
    const s = Math.sin(this.turn), c = Math.cos(this.turn), tip = this.tilt, a = V(this.x, this.high + this.eye * 0.94, this.z);
    cam.up.set(0, 1, 0); cam.near = eyes ? 0.12 : 0.25;
    if (eyes) {
      cam.position.set(head.x - s * 0.22, this.high + this.eye + 0.26, head.z - c * 0.22);
      cam.rotation.set(-tip, this.turn, 0, 'YXZ'); cam.fov = 70 + narrow * 14 + this.run * 5;
    } else {
      const side = (indoors ? 0.7 : 1.15) * (1 - narrow * 0.6) * near, pivot = V(a.x + c * side, a.y + 0.15, a.z - s * side), eye = V(pivot.x + s * Math.cos(tip) * this.back, pivot.y + Math.sin(tip) * this.back, pivot.z + c * Math.cos(tip) * this.back);
      const far = g.sight(a, eye); this.reach = far < (this.reach ?? 1) ? far : mix(this.reach ?? 1, far, 1 - Math.exp(-dt * 3));
      eye.lerpVectors(a, eye, this.reach); eye.y = Math.max(eye.y, g.height(eye.x, eye.z, eye.y) + 0.6);
      cam.position.copy(eye); cam.lookAt(tmp.lerpVectors(a, pivot, this.reach).add(V(-s * 2, -1.15 * this.reach, -c * 2)));
      if (!calm) { cam.rotateX(Math.sin(clock * 1.13) * 0.0016); cam.rotateY(Math.sin(clock * 0.87 + 2) * 0.0016); }
      cam.fov = 56 + narrow * 15 + this.run * 5;
    }
    cam.updateProjectionMatrix();
  }
  drag(dx, dy) { this.turn -= dx; this.tilt = clamp(this.tilt + dy, -0.55, 1.15); this.touched = 0; }
}

// ---------------------------------------------------------------- getting on and off
// on: how he sits on the bike, in its own frame: { hip, hands, feet, bend }. t: 0 on it, 1 standing beside it. side: -1 on its left, 1 on its right.
// low: where the ground is in the bike's frame.
const flip = v => V(-v.x, v.y, v.z);
export function swingOff(on, t, side = -1, low = -1) {
  if (side > 0) {
    const j = swingOff({ hip: flip(on.hip), bend: on.bend, hands: [flip(on.hands[1]), flip(on.hands[0])], feet: [flip(on.feet[1]), flip(on.feet[0])] }, t, -1, low), o = {};
    for (const k in j) o[k.endsWith('R') ? k.slice(0, -1) + 'L' : k.endsWith('L') ? k.slice(0, -1) + 'R' : k] = flip(j[k]);
    return o;
  }
  const off = -2.5, hip = on.hip.clone().lerp(V(off, low + 2.7, -0.3), ease((t - 0.08) / 0.8)); hip.y += Math.sin(Math.PI * clamp((t - 0.1) / 0.8)) * 0.6;
  // The left foot goes down first, and takes his weight. The right leg goes back, over the seat, and down beside it.
  const left = on.feet[1].clone().lerp(V(off - 0.33, low, -0.38), ease(t / 0.42)); left.y += Math.sin(Math.PI * clamp(t / 0.42)) * 0.3;
  const u = ease((t - 0.3) / 0.62), right = V().addScaledVector(on.feet[0], (1 - u) ** 3).addScaledVector(V(0.9, 3.4, 1.5), 3 * u * (1 - u) ** 2).addScaledVector(V(-1, 3.6, 1.8), 3 * u * u * (1 - u)).addScaledVector(V(off + 0.33, low, -0.2), u ** 3);
  // He lets go with his right hand first, and holds the bars with the other until he stands.
  const hands = on.hands.map((h, i) => h.clone().lerp(V(off + (i ? -0.66 : 0.66), low + 2.2, -0.45), ease(i ? (t - 0.66) / 0.34 : (t - 0.45) / 0.5)));
  return pose(hip, mix(on.bend, 0.05, ease(t)) + Math.sin(Math.PI * t) * 0.3, hands, [right, left], 0, 0, [V(0.5, 0.35, -1), V(-0.3, 0.3, -1)]);
}
// Where the lift comes out on top of the building that a front belongs to: near the edge, on that side.
export function roofSpot(u) {
  const x = u.x - u.nx * 4, z = u.z - u.nz * 4, b = TOWERS.find(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, k = b.split ? [0.37, 0.4] : [0.5, 0.5], w = (b.x1 - b.x0) * k[0] - 3, l = (b.z1 - b.z0) * k[1] - 3;
  return { x: u.nx ? cx + u.nx * w : cx, z: u.nz ? cz + u.nz * l : cz, y: (b.split ? b.top : b.low) + 0.2 };
}
