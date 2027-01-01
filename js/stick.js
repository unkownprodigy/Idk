// What he can stick to besides the ground: rails and ledges to grind, walls to ride along, and the hop that gets him up there.
// Also the two tricks that turn a part of the bike: the bars in a bar spin, and the whole bike in a tail whip.
import { MathUtils, Matrix4, Vector3 } from 'three';
import { EDGE } from './ramps.js';
const TAU = Math.PI * 2, { clamp } = MathUtils, WALLS = /wall|building|fence|house|shop|container|shed|board|book/i;
export const BARRIER = 2.15, BEYOND = EDGE + 0.9; // the top of the highway's barrier, and how far out it stands
const M = new Matrix4(), N = new Matrix4(), axis = new Vector3();

export class Stick {
  constructor(o) { Object.assign(this, o, { rail: null, wall: null, roll: 0, whip: 0, bars: 0, wait: 0, rest: 0, climb: 0, time: 0 }); }
  off() { this.rail = this.wall = null; this.whip = this.bars = this.roll = 0; this.rest = 0.3; }
  get wheel() { return (this.ride().height - this.STAND - 0.125) * this.UNITS; }
  // A hop: he loads the springs and pulls. Off a rail or a wall it gets him away from it.
  hop() {
    const ride = this.ride(); if (this.wait > 0) return;
    if (this.wall) { const w = this.wall; this.here.yaw = Math.atan2(-(w.tx * 0.9 + w.nx * 0.5), -(w.tz * 0.9 + w.nz * 0.5)); ride.rise = 4.6; this.wall = null; this.move('Wall kick', 45); }
    else if (this.rail) { this.leave(); ride.rise = 4.2; }
    else if (ride.air || ride.speed < 3 || ride.burn > 0.3) return;
    else { ride.rise += 4.4; ride.legsVel -= 1.2; }
    this.wait = 0.45; this.rest = 0.12; this.buzz(18); this.whoosh(0.3, 620); this.count('hops');
  }
  leave() { if (this.rail && !this.rail.a) this.back = this.rail.x; this.rail = null; this.rest = 0.45; }
  step(dt, input, ride) {
    this.wait = Math.max(0, this.wait - dt); this.rest = Math.max(0, this.rest - dt);
    if (this.rail) this.grind(dt, input, ride); else if (!this.rest && ride.speed > 9) this.find(ride);
    if (this.wall) {
      const w = this.wall; w.t += dt; w.lost += dt; this.time += dt;
      ride.rise += (1.2 - w.t * 2.6 - ride.rise) * Math.min(1, dt * 7); ride.speed *= 1 - dt * 0.12;
      if (Math.random() < 0.3) this.sparks(1);
      if (!w.paid && w.t > 0.25) { w.paid = true; this.move('Wall ride', 60); this.count('walls'); }
      if (w.t > 1.7 || w.lost > 0.12 || ride.speed < 12 || !ride.air) { if (w.t <= 1.7 || ride.air) this.here.yaw = Math.atan2(-(w.tx + w.nx * 0.22), -(w.tz + w.nz * 0.22)); this.wall = null; this.rest = 0.5; }
    }
    const lean = this.wall ? this.wall.side * 1.12 : 0; this.roll += (lean - this.roll) * Math.min(1, dt * (this.wall ? 11 : 7)); if (Math.abs(this.roll) < 0.002 && !lean) this.roll = 0;
    // A wheelie up or down a flight of steps.
    const a = this.abroad().arena; if (a && !ride.air && ride.rel > 0.25) { a.height(this.here.x, this.here.z); if (a.on?.t === 'stairs') { this.climb += dt; if (this.climb > 0.5 && this.climb - dt <= 0.5) { this.move('Stairs wheelie', 50); this.count('stairs'); } } else if (this.climb) this.climb = Math.max(0, this.climb - dt * 0.7); } else this.climb = 0;
  }
  // Is there something under his wheels to come down on?
  find(ride) {
    const y = this.wheel, coming = ride.air > 0.05 && ride.rise < 1.5; if (!coming) return;
    if (!this.free()) { const x = this.x(); if (Math.abs(x) > EDGE - 3.2 && y > 0.4 && y < BARRIER + 1.4) this.take({ x: Math.sign(x) * BEYOND, y: BARRIER, dir: 1, at: 0 }, ride); return; }
    const a = this.abroad().arena; if (!a) return;
    const o = {}, r = a.railAt(this.here.x, y, this.here.z, 2.1, o); if (!r) return;
    const dx = (r.b[0] - r.a[0]) / o.long, dz = (r.b[2] - r.a[2]) / o.long, along = -Math.sin(this.here.yaw) * dx - Math.cos(this.here.yaw) * dz;
    if (Math.abs(along) < 0.72) return;
    this.take({ a: r.a, dx, dz, dy: (r.b[1] - r.a[1]) / o.long, long: o.long, at: o.q * o.long, dir: Math.sign(along), y: o.y }, ride);
  }
  take(rail, ride) { this.rail = Object.assign(rail, { t: 0, over: 0 }); ride.lean *= 0.3; this.buzz([20, 15, 30]); this.thud(0.5, 1400, 0.16); this.sparks(16); }
  grind(dt, input, ride) {
    const r = this.rail; r.t += dt; this.time += dt;
    if (Math.random() < 0.55) this.sparks(1);
    if ((r.beat = (r.beat || 0) + dt) > 0.13) { r.beat = 0; this.buzz(9); }
    const n = Math.floor(r.t / 1.1); if (r.t > 0.2 && !r.paid) { r.paid = true; this.move('Grind', 50); this.count('grinds'); } else if (n > (r.n || 0)) { r.n = n; this.move('Grind', 25, ` ${(r.t).toFixed(0)}s`); }
    r.over = Math.abs(input.steer) > 0.75 ? r.over + dt : 0; ride.lean *= 1 - dt * 6; ride.leanVel *= 1 - dt * 6; // holding the stick over steps him off
    if (r.over > 0.22 && r.t > 0.3) { const s = Math.sign(input.steer); if (r.a) { this.here.x += Math.cos(this.here.yaw) * s * 1.6; this.here.z -= Math.sin(this.here.yaw) * s * 1.6; } this.leave(); }
    else if (ride.speed < 3) this.leave();
  }
  // The ground as his wheels find it while he is on a rail: the rail, and past its end whatever is there.
  under(u, o) {
    const r = this.rail; o.k = o.b = o.soft = 0; o.edge = undefined; o.boost = o.throw = o.whole = 0;
    if (!r.a) { o.h = r.y / this.UNITS; return; }
    const at = clamp(r.at + r.dir * u * this.UNITS, -3, r.long + 3); o.h = (r.a[1] + r.dy * at) / this.UNITS; o.k = r.dy * r.dir;
  }
  // Along it. False once he has run out of it.
  go(run) {
    const r = this.rail; if (!r.a) return false;
    r.at += r.dir * run; if (r.at < 0 || r.at > r.long) { this.leave(); return false; }
    const x = r.a[0] + r.dx * r.at, z = r.a[2] + r.dz * r.at + 20000, k = 0.2, want = Math.atan2(-r.dx * r.dir, -r.dz * r.dir), { here } = this;
    here.x = r.t < 0.12 ? here.x + (x - here.x) * 0.3 : x; here.z = r.t < 0.12 ? here.z + (z - here.z) * 0.3 : z; here.yaw += (want - here.yaw - TAU * Math.round((want - here.yaw) / TAU)) * k;
    return true;
  }
  // He has come up against something in the air, and nearly along it: he rides the wall instead. s, c: the way he points.
  cling(what, hit, s, c) {
    const ride = this.ride(), into = s * hit.x + c * hit.z; if (!WALLS.test(what) || !ride.air || ride.speed < 16 || into > 0.72 || !this.wall && (this.rest || ride.air < 0.04)) return false;
    let tx = -s + hit.x * into, tz = -c + hit.z * into; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const w = this.wall ||= (this.buzz(30), this.thud(0.4, 300, 0.2), { t: 0, lost: 0 }), run = ride.speed / 120;
    Object.assign(w, { nx: hit.x, nz: hit.z, tx, tz, lost: 0, side: -Math.sign(Math.cos(this.here.yaw) * hit.x - Math.sin(this.here.yaw) * hit.z) || 1 });
    this.here.x += tx * run + hit.x * 0.002; this.here.z += tz * run + hit.z * 0.002; this.here.yaw = Math.atan2(-(tx - hit.x * 0.14), -(tz - hit.z * 0.14));
    return true;
  }
  // The bars going round, or the bike going round under him. Leaves where he sits in bike.his: the bike as it would be without the whip.
  spin(dt, tricks, bike) {
    const turn = (on, now, side, quick) => { if (on) return now + side * quick * dt; const end = Math.round(now / TAU) * TAU, left = end - now; return Math.abs(left) < 0.05 ? 0 : now + Math.sign(left) * Math.min(Math.abs(left), quick * dt); };
    const b = tricks[9], w = tricks[10]; this.bars = turn(b.on && b.air, this.bars, b.side, 13); this.whip = turn(w.on && w.air, this.whip, w.side, 9.5);
    (bike.his ||= new Matrix4()).copy(bike.root.matrix);
    if (this.whip) { const { position: p, rotation: q } = bike.turn.parent; axis.set(0, Math.cos(q.x), Math.sin(q.x)); bike.root.matrix.multiply(M.makeTranslation(p.x, p.y, p.z)).multiply(N.makeRotationAxis(axis, this.whip)).multiply(M.makeTranslation(-p.x, -p.y, -p.z)); }
    bike.turn.rotation.y += this.bars - this.whip;
  }
}
