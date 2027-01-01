// The cars that drive about in the city: along the two avenues and the streets across, on the right, stopping at red
// lights, giving way on a left turn, and braking for whoever is in front. No graphics in here, so tests/ can run it.
import { KINDS } from './traffic.js';
import { AVENUES, CROSS, ROWS } from './town.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const LANE = 7.1, LINE = 27, HARD = 26; // from the middle of the street; from the middle of a crossing to where they wait; all the brakes there are
const WAYS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // up the avenue, right, down, left. Each is a right turn from the one before
const SORTS = ['sedan', 'suv', 'hatch', 'sedan', 'pickup', 'suv', 'van', 'hatch'];

// Lights: green for the avenues, then for the streets across, with amber and a moment of red all round in between.
export const ROUND = 25;
export function light(time, across) {
  const t = ((time - (across ? 12.5 : 0)) % ROUND + ROUND) % ROUND;
  return t < 9 ? 2 : t < 11 ? 1 : 0; // green, amber, red
}

// Stretches of street between crossings, one for each way along.
const EDGES = [], from = {};
const node = (column, row) => column * (ROWS + 1) + row;
for (let column = 0; column < 2; column++) for (let row = 0; row <= ROWS; row++) WAYS.forEach(([ux, uz], way) => {
  const c = column + ux, r = row - uz; // rows count away from the start
  if (c < 0 || c > 1 || r < 0 || r > ROWS) return;
  const rx = -uz, rz = ux, a = [AVENUES[column], CROSS[row]], b = [AVENUES[c], CROSS[r]];
  const e = { a: node(column, row), b: node(c, r), way, ux, uz, x: a[0] + ux * LINE + rx * LANE, z: a[1] + uz * LINE + rz * LANE, long: Math.hypot(b[0] - a[0], b[1] - a[1]) - LINE * 2 };
  EDGES.push(e); (from[e.a] ||= []).push(e);
});
// Ways over a crossing: a bend from the end of one stretch to the start of the next.
for (const e of EDGES) e.out = from[e.b].filter(f => (f.way - e.way + 4) % 4 !== 2).map(f => {
  const turn = [0, 1, 0, -1][(f.way - e.way + 4) % 4], x0 = e.x + e.ux * e.long, z0 = e.z + e.uz * e.long;
  const mx = turn ? x0 + e.ux * (LINE - turn * LANE) : (x0 + f.x) / 2, mz = turn ? z0 + e.uz * (LINE - turn * LANE) : (z0 + f.z) / 2;
  const points = Array.from({ length: 17 }, (_, i) => { const t = i / 16, k = 1 - t; return [k * k * x0 + 2 * k * t * mx + t * t * f.x, k * k * z0 + 2 * k * t * mz + t * t * f.z]; }), marks = [0];
  for (let i = 1; i < 17; i++) marks.push(marks[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  return { e, f, turn, points, marks, long: marks[16] };
});
// Two ways over the same crossing that can't be used at once.
const clash = (a, b) => a.e !== b.e && (a.f === b.f || !((a.e.way - b.e.way + 4) % 4 === 2 && a.turn >= 0 && b.turn >= 0) && !(a.turn > 0 || b.turn > 0));

function spot(c, o) { // where the front axle is
  if (!c.over) { o.x = c.edge.x + c.edge.ux * c.s; o.z = c.edge.z + c.edge.uz * c.s; return o; }
  const { points, marks } = c.way_;
  let i = 1;
  while (i < 16 && marks[i] < c.s) i++;
  const t = (c.s - marks[i - 1]) / (marks[i] - marks[i - 1]);
  o.x = points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t; o.z = points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t;
  return o;
}
const at = {};

export class Streets {
  constructor(count = 18, random = Math.random, first = 0) {
    this.random = random;
    this.time = 0;
    this.events = []; // { car, hard }: a horn
    this.cars = Array.from({ length: count }, (_, i) => ({ id: first + i, street: true, kind: SORTS[i % SORTS.length], dir: 1, on: false }));
    this.fill();
  }
  between(a, b) { return a + (b - a) * this.random(); }
  // net: in a real place, the streets there (drive.js) say where the cars go.
  fill(me) { this.me = me; for (const c of this.cars) if (!c.taken) c.on = false; for (const c of this.cars) this.send(c, me); }
  // Puts a car somewhere free, and out of the way of the rider.
  send(c, me) {
    if (c.taken) return; // the police have it: see actors.js
    if (this.net) return this.net.send(this, c, me || this.me);
    const k = KINDS[c.kind];
    Object.assign(c, k, { a: 0, brake: false, signal: 0, hazard: 0, hit: 0, flash: 0, held: 0, still: 0, passed: false, rolled: this.random() * 6, mood: this.random() * 100, dust: this.random(), x: 0, d: 0, xr: 0, xt: 0, go: k.go * 1.3 });
    c.want = this.between(24, 33); c.headway = this.between(0.9, 1.4); c.room = this.between(3.5, 6);
    for (let tries = 0; tries < 60; tries++) {
      const e = EDGES[this.random() * EDGES.length | 0], s = this.between(12, e.long - 6), x = e.x + e.ux * s, z = e.z + e.uz * s;
      if (me && Math.hypot(x - me.x, z - me.z) < (tries < 40 ? 170 : 60) || this.cars.some(o => o !== c && o.on && Math.hypot(o.fx - x, o.fz - z) < 32)) continue;
      Object.assign(c, { on: true, edge: e, over: false, s, v: 0, fx: x, fz: z, bx: x - e.ux * (c.front + c.rear), bz: z - e.uz * (c.front + c.rear) });
      this.choose(c);
      return true;
    }
    return c.on = false;
  }
  choose(c) { c.way_ = c.edge.out[this.random() * c.edge.out.length | 0]; }
  // A way through the streets from a place, this long: a point every 12 units.
  path(me, long) {
    const s = Math.sin(me.yaw), k = Math.cos(me.yaw), c = { over: false }; let best = 1e9; for (const e of EDGES) for (let u = 0; u < e.long; u += 12) { const far = Math.hypot(e.x + e.ux * u - me.x, e.z + e.uz * u - me.z) + (e.ux * s + e.uz * k) * 30; if (far < best) { best = far; c.edge = e; c.s = u; } }
    if (!c.edge) return null; this.choose(c); const out = []; let last = null;
    while (out.length * 12 < long) { const p = {}; spot(c, p); out.push({ x: p.x, z: p.z, y: 0 }); c.s += 12; if (!c.over && c.s >= c.edge.long) { c.s -= c.edge.long; c.over = true; } if (c.over && c.s >= c.way_.long) { c.s -= c.way_.long; c.over = false; last = c.edge; c.edge = c.way_.f; do this.choose(c); while (c.way_.f === last && c.edge.out.length > 1); } }
    return out;
  }
  // How far ahead of one car another is along its way, and on which part of it; or nothing.
  lead(c, o) {
    if (!c.over) {
      if (!o.over && o.edge === c.edge) return o.s > c.s ? o.s - c.s : 0;
      if (o.over && o.way_.e === c.edge && (o.way_ === c.way_ || o.s < 17)) return c.edge.long - c.s + o.s;
      return !o.over && o.edge === c.way_.f ? c.edge.long - c.s + c.way_.long + o.s : 0;
    }
    if (o.over) return o.way_.e === c.way_.e && o.s > c.s && (o.way_ === c.way_ || o.s < 17) ? o.s - c.s : 0;
    return o.edge === c.way_.f ? c.way_.long - c.s + o.s : 0;
  }
  // Whether to go over the crossing now.
  clear(c, left) {
    const lamp = light(this.time, c.edge.way % 2 === 1);
    if (lamp === 0 || lamp === 1 && left > c.v * c.v / (2 * 11)) return false;
    for (const o of this.cars) {
      if (!o.on || o === c) continue;
      if (o.over && o.way_.f.a === c.edge.b && clash(c.way_, o.way_)) return false;
      if (!o.over && o.edge === c.way_.f && o.s < o.len + c.len + 9 && o.v < 6) return false; // no room on the other side
      // Turning left, whoever is coming goes first.
      if (c.way_.turn < 0 && !o.over && o.edge.b === c.edge.b && (o.edge.way - c.edge.way + 4) % 4 === 2 && o.way_.turn >= 0 && lamp === 2 && o.edge.long - o.s < 12 + o.v * 2.6 && (o.v > 3 || o.edge.long - o.s < 8)) return false;
    }
    return true;
  }
  // things: whatever else is in the street: { x, z, vx, vz }
  step(dt, things = [], me) {
    if (this.net) return this.net.step(this, dt, things, me || this.me || { x: 0, z: 0 });
    this.time += dt;
    for (const c of this.cars) {
      if (!c.on || c.taken) continue;
      const force = (room, v) => { const near = c.room + Math.max(0, c.v * c.headway + c.v * (c.v - v) / (2 * Math.sqrt(c.go * c.stop))); return -c.go * (near / Math.max(room, 0.4)) ** 2; };
      const left = c.over ? 0 : c.edge.long - c.s, bend = c.way_.turn ? c.way_.turn > 0 ? 12.5 : 15 : 99;
      const want = Math.min(c.want, c.over ? bend : Math.sqrt(bend * bend + 2 * 5 * left));
      let push = c.go * (1 - (c.v / want) ** 4), room = 1e9;
      push = Math.max(push, -9);
      for (const o of this.cars) {
        if (!o.on || o === c || o.taken) continue;
        const far = this.lead(c, o);
        if (far && far < 130) room = Math.min(room, push = Math.min(push, c.go + force(far - o.len - c.len - (c.len - c.front) + (o.len - o.front), o.v)));
      }
      if (!c.over && left < 60) {
        if (!(c.pass = this.clear(c, left)) && left > -1) push = Math.min(push, c.go + force(left + c.room - (c.len - c.front) + 0.5, 0));
      }
      // Him, his friends, or what is left of him.
      const l = Math.hypot(c.fx - c.bx, c.fz - c.bz) || 1, ux = (c.fx - c.bx) / l, uz = (c.fz - c.bz) / l;
      let blocked = false;
      for (const t of things) {
        const dx = t.x - c.fx, dz = t.z - c.fz, ahead = dx * ux + dz * uz - (c.len - c.front), across = Math.abs(dz * ux - dx * uz), v = Math.max(0, t.vx * ux + t.vz * uz), drift = Math.abs(t.vz * ux - t.vx * uz);
        if (ahead < -1 || ahead > 75 || across > c.wide + 1.4 + Math.min(4, drift * 0.25)) continue;
        push = Math.min(push, c.go + force(ahead - 1.5, v));
        if (ahead < 16 && v < 4) blocked = true;
      }
      if (c.hit > 0) { c.hit -= dt; c.hazard = 1; push = -HARD; } else c.hazard = 0;
      c.held = blocked && c.v < 2 ? c.held + dt : Math.max(0, c.held - dt);
      if (c.held > 2.2) { c.held = -this.between(2, 5); this.events.push({ car: c, hard: false }); }
      c.a += (clamp(push, -HARD, c.go) - c.a) * Math.min(1, dt * 9);
      c.v = Math.max(0, c.v + c.a * dt);
      if (c.v < 0.05 && push <= 0) c.a = Math.max(c.a, 0);
      c.brake = push < -1.2 || c.v < 0.6;
      c.signal = c.way_.turn && (c.over || left < 75) ? c.way_.turn : 0;
      c.still = c.v < 0.5 ? c.still + dt : 0;
      const run = c.v * dt;
      c.s += run; c.rolled += run / c.wheel;
      if (!c.over && c.s >= c.edge.long) {
        if (c.pass) { c.s -= c.edge.long; c.over = true; } else { c.s = c.edge.long; c.v = 0; }
      } else if (c.over && c.s >= c.way_.long) { c.s -= c.way_.long; c.over = false; c.edge = c.way_.f; this.choose(c); }
      spot(c, at);
      c.fx = at.x; c.fz = at.z;
      // The back wheels follow where the front ones pull them.
      const bx = c.fx - c.bx, bz = c.fz - c.bz, far = Math.hypot(bx, bz) || 1, base = c.front + c.rear;
      c.bx = c.fx - bx / far * base; c.bz = c.fz - bz / far * base;
      c.x += (bx / far * uz - bz / far * ux) * -c.v * 0.5; // for how it leans
    }
  }
  // A point as the car has it: how far along from its middle and how far across. o.x, o.z: the nearest way out of it.
  middle(c) { const l = Math.hypot(c.fx - c.bx, c.fz - c.bz) || 1, ux = (c.fx - c.bx) / l, uz = (c.fz - c.bz) / l; return { x: c.fx - ux * c.front, z: c.fz - uz * c.front, ux, uz }; }
  part(c, x, z, o = {}) {
    const m = this.middle(c), dx = x - m.x, dz = z - m.z;
    o.along = dx * m.ux + dz * m.uz; o.across = dz * m.ux - dx * m.uz;
    if (c.len - Math.abs(o.along) < c.wide - Math.abs(o.across)) { const s = Math.sign(o.along) || 1; o.x = m.ux * s; o.z = m.uz * s; }
    else { const s = Math.sign(o.across) || 1; o.x = -m.uz * s; o.z = m.ux * s; }
    o.vx = m.ux * c.v; o.vz = m.uz * c.v;
    return o;
  }
}
