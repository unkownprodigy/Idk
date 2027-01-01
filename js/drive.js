// Other people's cars on the streets of a real place. They keep to their side of the road, stay behind whoever is in front, wait at red lights
// and slow down for bends. It steers the same cars as streets.js. No graphics in here, so tests/ can run it.
import { KINDS } from './traffic.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), HARD = 26, ROUND = 26, WANT = [16, 26, 30, 34, 38, 62, 74]; // units a second, by how big the street is
export class Drive {
  constructor(globe) { this.globe = globe; this.from = new Map(); this.edges = []; this.count = -1; }
  // The streets again, whenever squares came or went.
  chart() {
    const { globe } = this; let n = 0; for (const t of globe.tiles.values()) n += t.tx * 31 + t.ty * 17 + 1;
    if (n === this.count) return; this.count = n; this.edges = []; this.from.clear();
    for (const t of globe.tiles.values()) for (const e of t.edges) {
      if (e.rank < 1) continue;
      if (!e.marks) { const p = e.pts; e.marks = [0]; for (let i = 3; i < p.length; i += 3) e.marks.push(e.marks.at(-1) + Math.hypot(p[i] - p[i - 3], p[i + 2] - p[i - 1])); e.long = e.marks.at(-1); e.t = t; e.ka = `${t.tx},${t.ty},${e.a}`; e.kb = `${t.tx},${t.ty},${e.b}`; }
      this.edges.push(e);
      for (const [k, dir] of e.one ? [[e.ka, 1]] : [[e.ka, 1], [e.kb, -1]]) { let a = this.from.get(k); if (!a) this.from.set(k, a = []); a.push([e, dir]); }
    }
  }
  // A place along a street, on the right side of it: sets o.x, o.y, o.z and o.dx, o.dz, the way along.
  at(e, dir, s, o) {
    const d = clamp(dir > 0 ? s : e.long - s, 0, e.long), m = e.marks; let i = 1; while (i < m.length - 1 && m[i] < d) i++;
    const q = (d - m[i - 1]) / (m[i] - m[i - 1] || 1), p = e.pts, j = i * 3, [cx, cz] = this.globe.corner(e.t), dx = p[j] - p[j - 3], dz = p[j + 2] - p[j - 1], l = Math.hypot(dx, dz) || 1, side = (e.one ? e.half > 13 ? 0.42 : 0 : 0.5) * Math.min(e.half, 24) * (e.t.left ? -1 : 1) - (!e.one && e.half > 14 ? 2.2 : 0) * (e.t.left ? -1 : 1);
    o.dx = dx / l * dir; o.dz = dz / l * dir; o.x = cx + p[j - 3] + dx * q - o.dz * side; o.z = cz + p[j - 1] + dz * q + o.dx * side; o.y = p[j - 2] + (p[j + 1] - p[j - 2]) * q - this.globe.base;
    return o;
  }
  next(c, random) { const list = (this.from.get(c.dir > 0 ? c.edge.kb : c.edge.ka) || []).filter(([e]) => e !== c.edge); c.then = list.length ? list[random() * list.length | 0] : null; }
  send(all, c, me) {
    this.chart(); c.on = false; if (!this.edges.length || !me) return false;
    const { random } = all, k = KINDS[c.kind];
    // The streets near him, looked up again when he has gone some way.
    if (this.nearAt !== this.count || Math.hypot(me.x - this.nx, me.z - this.nz) > 90 || this.nox !== this.globe.ox) { Object.assign(this, { nearAt: this.count, nx: me.x, nz: me.z, nox: this.globe.ox }); this.near = this.edges.filter(e => { const [cx, cz] = this.globe.corner(e.t), p = e.pts; for (let i = 0; i < p.length; i += 3) if (Math.hypot(cx + p[i] - me.x, cz + p[i + 2] - me.z) < 720) return true; return false; }); }
    const { near } = this; if (!near.length) return false;
    for (let tries = 0; tries < 40; tries++) {
      const e = near[random() * near.length | 0], s = random() * e.long, dir = e.one || random() < 0.5 ? 1 : -1; if (e.long < 20) continue;
      this.at(e, dir, s, o1); const far = Math.hypot(o1.x - me.x, o1.z - me.z);
      if (far < (tries < 30 ? 170 : 90) || far > 720 || all.cars.some(o => o !== c && o.on && Math.hypot(o.fx - o1.x, o.fz - o1.z) < 34)) continue;
      Object.assign(c, k, { a: 0, brake: false, signal: 0, hazard: 0, hit: 0, flash: 0, held: 0, still: 0, passed: false, rolled: random() * 6, mood: random() * 100, dust: random(), x: 0, d: 0, xr: 0, xt: 0, go: k.go * 1.3, headway: 0.9 + random() * 0.5, room: 3.5 + random() * 2.5, eager: 0.85 + random() * 0.3 });
      Object.assign(c, { on: true, edge: e, dir, s, v: WANT[e.rank] * 0.6, fx: o1.x, fz: o1.z, fy: o1.y, by: o1.y, bx: o1.x - o1.dx * (c.front + c.rear), bz: o1.z - o1.dz * (c.front + c.rear), way_: null, over: false });
      c.dir_ = dir; c.dir = dir; this.next(c, random); return true;
    }
    return false;
  }
  // A way along the streets from a place, this long: a point every 12 units. Bigger streets first, and never straight back.
  path(me, long, random = Math.random) {
    this.chart(); let c = null, best = 1e9; const s = Math.sin(me.yaw), k = Math.cos(me.yaw);
    for (const e of this.edges) { if (e.long < 24) continue; for (const dir of e.one ? [1] : [1, -1]) for (let u = 0; u < e.long; u += 12) { this.at(e, dir, u, o1); const far = Math.hypot(o1.x - me.x, o1.z - me.z) - (o1.dx * -s + o1.dz * -k) * 26 - e.rank * 3; if (far < best) { best = far; c = { edge: e, dir, s: u }; } } }
    if (!c || best > 160) return null; const out = [], been = new Set();
    while (out.length * 12 < long) {
      this.at(c.edge, c.dir, c.s, o1); out.push({ x: o1.x, z: o1.z, y: o1.y }); c.s += 12; if (c.s < c.edge.long) continue;
      been.add(c.edge); this.at(c.edge, c.dir, c.edge.long, o2); const list = (this.from.get(c.dir > 0 ? c.edge.kb : c.edge.ka) || []).filter(([e]) => e !== c.edge); if (!list.length) break;
      let most = -99, next = null; for (const [e, dir] of list) { this.at(e, dir, Math.min(14, e.long), o3); const k = e.rank * 0.5 + Math.min(1, e.long / 200) + (o2.dx * o3.dx + o2.dz * o3.dz) * 0.8 - (been.has(e) ? 5 : 0) + random() * 2.2; if (k > most) { most = k; next = [e, dir]; } }
      c.s -= c.edge.long; [c.edge, c.dir] = next;
    }
    return out;
  }
  // Whether the light at the end of a street is against him: streets that cross take turns.
  red(e, dir, time) {
    const k = dir > 0 ? e.kb : e.ka, arms = this.from.get(k); if (!arms || arms.length < 3) return false;
    if (Math.max(...arms.map(a => a[0].rank)) < 2) return false;
    this.at(e, dir, e.long, o2); this.at(arms[0][0], arms[0][1], 0, o3);
    const across = Math.abs(o2.dx * o3.dz - o2.dz * o3.dx) > 0.7, t = ((time + (e.b * 7 % 13)) % ROUND) / ROUND;
    return across ? t < 0.55 : t > 0.42;
  }
  step(all, dt, things, me) {
    this.chart(); all.time += dt;
    const lanes = new Map(); for (const c of all.cars) if (c.on && !c.taken) { const k = (c.edge.id ||= ++ids) * 2 + (c.dir > 0 ? 1 : 0); let a = lanes.get(k); if (!a) lanes.set(k, a = []); a.push(c); }
    for (const c of all.cars) {
      if (c.taken) continue;
      if (!c.on || !this.globe.tiles.has(this.globe.key(c.edge.t.tx, c.edge.t.ty)) || Math.hypot(c.fx - me.x, c.fz - me.z) > 860) { if ((c.wait = (c.wait || 0) - dt) < 0) { c.wait = 0.4 + all.random(); this.send(all, c, me); } if (!c.on) continue; }
      const left = c.edge.long - c.s, force = (room, v) => { const near = c.room + Math.max(0, c.v * c.headway + c.v * (c.v - v) / (2 * Math.sqrt(c.go * c.stop))); return -c.go * (near / Math.max(room, 0.4)) ** 2; };
      // As fast as the street allows, and slower into a bend or a turn.
      this.at(c.edge, c.dir, c.s + 6, o1); let turn = 1;
      if (left < 40 && c.then) { this.at(c.then[0], c.then[1], 14, o2); turn = Math.min(1, o1.dx * o2.dx + o1.dz * o2.dz); }
      else { this.at(c.edge, c.dir, c.s + 34, o2); turn = o1.dx * o2.dx + o1.dz * o2.dz; }
      const want = Math.min(WANT[c.edge.rank] * c.eager, 12 + 62 * Math.max(0, turn) ** 3 + Math.max(0, left - 24) * (left < 40 ? 0.3 : 0));
      let push = Math.max(-9, c.go * (1 - (c.v / want) ** 4));
      for (const [k, extra] of [[c.edge.id * 2 + (c.dir > 0 ? 1 : 0), 0], c.then && left < 90 ? [(c.then[0].id || -1) * 2 + (c.then[1] > 0 ? 1 : 0), left] : [-9, 0]]) for (const o of lanes.get(k) || []) if (o !== c) { const far = o.s + extra - c.s * (extra ? 0 : 1); if (far > 0 && far < 130) push = Math.min(push, c.go + force(far - o.len - c.len - (c.len - c.front) + (o.len - o.front), o.v)); }
      const stop = left - 16; if (stop > -4 && stop < 80 && this.red(c.edge, c.dir, all.time)) push = Math.min(push, c.go + force(Math.max(stop, 0.4) + c.room - (c.len - c.front), 0));
      const l = Math.hypot(c.fx - c.bx, c.fz - c.bz) || 1, ux = (c.fx - c.bx) / l, uz = (c.fz - c.bz) / l; let blocked = false;
      for (const t of things) {
        const dx = t.x - c.fx, dz = t.z - c.fz, ahead = dx * ux + dz * uz - (c.len - c.front), across = Math.abs(dz * ux - dx * uz), v = Math.max(0, t.vx * ux + t.vz * uz), drift = Math.abs(t.vz * ux - t.vx * uz);
        if (ahead < -1 || ahead > 75 || across > c.wide + 1.4 + Math.min(4, drift * 0.25)) continue;
        push = Math.min(push, c.go + force(ahead - 1.5, v)); if (ahead < 16 && v < 4) blocked = true;
      }
      if (c.hit > 0) { c.hit -= dt; c.hazard = 1; push = -HARD; } else c.hazard = 0;
      c.held = blocked && c.v < 2 ? c.held + dt : Math.max(0, c.held - dt);
      if (c.held > 2.2) { c.held = -(2 + 3 * all.random()); all.events.push({ car: c, hard: false }); }
      c.a += (clamp(push, -HARD, c.go) - c.a) * Math.min(1, dt * 9); c.v = Math.max(0, c.v + c.a * dt); if (c.v < 0.05 && push <= 0) c.a = Math.max(c.a, 0);
      c.brake = push < -1.2 || c.v < 0.6; c.still = c.v < 0.5 ? c.still + dt : 0;
      const run = c.v * dt; c.s += run; c.rolled += run / c.wheel;
      if (c.s >= c.edge.long) { if (!c.then) { this.send(all, c, me); continue; } c.s -= c.edge.long; [c.edge, c.dir] = c.then; this.next(c, all.random); }
      // The front wheels make for a point a little way ahead, over the crossing if need be; the back ones follow.
      const see = c.s + 11; if (see > c.edge.long && c.then) this.at(c.then[0], c.then[1], see - c.edge.long, o1); else this.at(c.edge, c.dir, see, o1);
      const dx = o1.x - c.fx, dz = o1.z - c.fz, far = Math.hypot(dx, dz) || 1, swing = clamp((dx * uz - dz * ux) / far, -1, 1);
      c.signal = Math.abs(swing) > 0.3 ? -Math.sign(swing) : 0;
      if (far > 60) { this.send(all, c, me); continue; }
      const k = Math.min(run * clamp(far / 11, 0.7, 1.4), far); c.fx += dx / far * k; c.fz += dz / far * k;
      const bx = c.fx - c.bx, bz = c.fz - c.bz, f = Math.hypot(bx, bz) || 1, base = c.front + c.rear; c.bx = c.fx - bx / f * base; c.bz = c.fz - bz / f * base;
      this.at(c.edge, c.dir, c.s, o1); c.fy += (o1.y - c.fy) * Math.min(1, dt * 10); this.at(c.edge, c.dir, Math.max(0, c.s - base), o2); c.by += ((c.s > base ? o2.y : c.fy) - c.by) * Math.min(1, dt * 10);
      c.x += (bx / f * uz - bz / f * ux) * -c.v * 0.5;
    }
  }
}
let ids = 0; const o1 = {}, o2 = {}, o3 = {};
