// The crew: riders who come along and wheelie beside him. They ride the same physics he does, with a brain in place of the stick.
// No graphics in here, so tests/ can run it.
import { PHYSICS as P, UNITS, WHEELIE } from './config.js';
import { newRide, stepRide, STAND, UP, wrapAngle } from './physics.js';
import { EDGE, RADIUS, RAMPS, wrap, gap, place, ground, rampNear } from './ramps.js';
import { TRICKS, KNEES, HANDS, DRAG, CHAIR, SADDLE, KNEEL } from './score.js';
import * as land from './land.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), DEG = 180 / Math.PI;
const LINES = [0, 14, 26, -14, -26]; // across the highway, clear of every lane of traffic. The ramps stand on them
// Where each rides, seen from him: this far ahead, and this far to the side.
const SPOTS = [[17, -7], [27, 7], [39, -12]], OUT = [[11, -8], [20, 9], [-6, 8]];
const FAR = 330, BACK = 190; // further away than this he is lost, and catches up from out of sight

export class Mate {
  constructor(id, random = Math.random) {
    Object.assign(this, { id, random, on: false, down: 0, fell: '', d: 0, x: 0, heading: 0, px: 0, pz: 0, yaw: 0, line: 0, want: 0, spot: 0, time: random() * 40, think: 0 });
    this.input = { throttle: 0, brake: 0, steer: 0, weight: 0, trick: 0, free: 0, hang: 0, palm: 0 };
    this.tricks = TRICKS.map((_, i) => ({ i, on: false, air: false, t: 0, side: 1 }));
    this.plan = { up: false, left: 1 + random() * 3, tries: 0, trick: -1, wait: 2, flip: 0 };
    this.ride = newRide();
  }
  between(a, b) { return a + (b - a) * this.random(); }
  get lifted() { return this.on && !this.down && !this.ride.air && this.ride.rel > WHEELIE.minAngle / DEG; }
  // Rides up from out of sight behind him, or waits beside him when he is only setting off.
  join(him, near = false) {
    const [ahead, side] = (him.free ? OUT : SPOTS)[this.id % 3], back = near ? 0 : -BACK * this.between(0.55, 0.75);
    this.ride = newRide();
    this.ride.speed = near ? him.speed : him.speed + 22;
    Object.assign(this, { on: true, down: 0, fell: '', heading: 0, held: 0, free: him.free });
    Object.assign(this.plan, { up: false, left: this.between(0.6, 2.5), trick: -1, flip: 0 });
    for (const k of this.tricks) k.on = false;
    if (him.free) {
      const place = near ? this.beside(him, ahead, side) : him.trail?.(70 + 14 * this.id);
      if (!place) { this.on = false; return; }
      [this.px, this.pz, this.yaw] = place;
      this.ride.height += land.height(this.px, this.pz) / UNITS;
    } else {
      this.x = this.line = this.pick(him, him.x + side, []);
      this.d = wrap(him.d + (near ? ahead * 0.6 : back));
      this.ride.height += ground(this.d, this.x, {}).h;
    }
  }
  // A clear spot to stand in, as near as can be to where he would ride.
  beside(him, ahead, side) {
    const s = Math.sin(him.yaw), c = Math.cos(him.yaw);
    for (const k of [1, 0.6, 1.5, -1, 2.2, -1.6]) {
      const x = him.px - s * ahead + c * side * k, z = him.pz - c * ahead - s * side * k;
      if (land.roomy(x, z)) return [x, z, him.yaw];
    }
  }
  // dt: a step of the physics. him: { free, speed, up, d, x, px, pz, yaw, trail }. cars: the traffic. others: the rest of the crew.
  step(dt, him, cars, others, map) {
    this.time += dt;
    if (this.down) { if ((this.down -= dt) <= 0) { if (this.race) this.again(); else this.join(him); } return; }
    if (this.race && this.on) this.gone += gap(this.was ?? this.d, this.d); // how far he has come
    this.was = this.d;
    if (!this.on || this.free !== him.free) { if ((this.lost = (this.lost || 0) + dt) > 0.5) { this.lost = 0; this.join(him); } return; }
    const { ride, input } = this;
    if (him.free) this.roam(dt, him, others); else this.follow(dt, him, cars, others);
    this.balance(dt, him);
    const near = him.free || rampNear(this.d, this.x, ride.air ? 900 : 420);
    stepRide(ride, input, map, 100, dt, true, near ? (u, o) => this.under(u * UNITS, o) : undefined);
    if (him.free) this.across(dt); else this.along(dt);
    const why = ride.looped ? 'Looped out' : ride.endo ? 'Over the bars' : ride.crashed;
    if (why) this.fall(why);
  }
  // Racing, he starts again from where he fell; and he isn't his friend: he rides for the finish, flat out. race: how fast that is, by how far he is ahead.
  again() { this.ride = newRide(); this.ride.speed = 14; Object.assign(this, { down: 0, fell: '', heading: 0, x: 26 * Math.sign(this.x || 1) }); this.line = this.x; this.ride.height += ground(this.d, this.x, {}).h; }
  under(u, o) {
    if (!this.free) return ground(this.d + u, this.x, o);
    return land.ground(this.px - Math.sin(this.yaw) * u, this.pz - Math.cos(this.yaw) * u, this.yaw, o);
  }
  fall(why) { this.fell = why; this.down = 3.4; this.plan.trick = -1; }

  // ---------------------------------------------------------------- hands and weight
  // Brings the front up, holds it by the gas and the back brake, and keeps his place by how far back he lets it go, as they do.
  balance(dt, him) {
    const { ride, input, plan, tricks } = this, slow = this.want - ride.speed;
    plan.left -= dt;
    if (plan.left <= 0) {
      plan.up = !plan.up && him.speed > 16 && !this.race;
      plan.left = plan.up ? this.between(6, 16) : this.between(1.2, 5) * (him.up ? 0.5 : 1) * (this.keen ? 1 - 0.45 * this.keen : 1);
      plan.tries = 0;
    }
    if (him.up && !this.race && !plan.up && plan.left > 2.2 && ride.speed > 16) plan.left = this.between(0.2, 1.6); // he is up: so are they
    const ramp = this.ramp && !this.free ? gap(this.d, this.ramp.d) : 999, before = ramp > -this.ramp?.kind.whole * 3 && ramp < 30 + ride.speed * 1.1 || this.free && this.clear < 0.5; // something is coming that wants both wheels
    const rel = (ride.rel + ride.pitchVel * 0.3) * DEG;
    let gas = 0, stop = 0, weight = 0;
    if (ride.air) {
      // Now and then a flip, if there is time for one. Then he lets it come level by itself.
      if (!plan.flown) { plan.flown = true; plan.flip = ride.left > 1.7 && this.random() < 0.4 ? 1 : 0; }
      if (plan.flip && (Math.abs(ride.flip) > 4.4 || ride.left < 0.75)) plan.flip = 0;
      weight = plan.flip;
    } else {
      plan.flown = false;
      if (plan.up && !before && ride.speed > 9) {
        const aim = ride.balance * DEG - (this.free ? 5 : 3) + clamp(-slow * 0.35, -9, 5), off = rel - aim;
        gas = off < -1 ? 1 : off < 2 ? 0.55 : 0;
        stop = off > 6 ? 0.8 : 0;
        weight = off < -10 ? 1 : off > 4 ? -1 : 0;
        if (ride.rel < 0.25 && (plan.tries += dt) > 3.5) { plan.up = false; plan.left = this.between(3, 6); }
      } else {
        gas = slow > 0 ? clamp(slow * 0.25, 0.15, 1) : 0;
        stop = slow < -9 ? clamp(-slow * 0.03, 0.2, 0.8) : 0;
        weight = ride.rel > 0.08 ? -1 : gas > 0.8 && !before ? -0.35 : 0;
        if (ride.rel > 0.2) gas = Math.min(gas, 0.2);
      }
      // A little of the way they are helped along, so that nobody is ever left behind; and much more where he can't see it.
      const late = this.late || 0;
      ride.speed = Math.max(0, ride.speed + clamp(slow, -9, 9 + 21 * late) * dt * (ride.speed > 4 || slow > 0 ? 0.55 + late * 0.9 : 2));
    }
    const ease = 1 - Math.exp(-14 * dt);
    input.throttle += (gas - input.throttle) * ease;
    input.brake += (stop - input.brake) * ease;
    input.weight += (weight - input.weight) * ease;

    // Tricks, once he has it steady.
    const steady = this.lifted && ride.rel > ride.balance * 0.7;
    if (plan.trick < 0 && steady && (plan.wait -= dt) < 0 && plan.left > 2.5) {
      plan.trick = [KNEES, KNEES, 1, HANDS, DRAG, 4, CHAIR, SADDLE, KNEEL, KNEEL][Math.floor(this.random() * 10)];
      plan.hold = Math.min(plan.left - 1, this.between(2.5, 6));
      Object.assign(tricks[plan.trick], { on: true, air: false, t: 0, side: plan.trick === DRAG ? (this.random() < 0.5 ? -1 : 1) : -1 });
    }
    for (const k of tricks) if (k.on) {
      k.t += dt;
      if (!steady || k.t > plan.hold) { k.on = false; plan.trick = -1; plan.wait = this.between(1.5, 5); }
    }
    input.trick = plan.trick < 0 ? 0 : 1;
    input.free = tricks[HANDS].on ? 1 : 0;
    this.hung = (this.hung || 0) + ((tricks[DRAG].on ? 1 : 0) - (this.hung || 0)) * Math.min(1, dt * 5);
    input.hang = this.hung > 0.02 ? this.hung : 0;
  }

  // ---------------------------------------------------------------- the highway
  // The clear line nearest to where he wants to be: not his, not one of theirs, and not through a car.
  pick(him, to, others) {
    const ahead = gap(him.d, this.d);
    let best = this.line, least = Infinity;
    for (const l of LINES) {
      let cost = Math.abs(l - to) + (l === this.line ? -2.5 : 0) + (l < -20 ? 9 : 0);
      if (Math.abs(l - him.x) < 5.5 && Math.abs(ahead) < 45) cost += 60;
      for (const o of others) if (o !== this && o.on && !o.down && Math.abs(o.line - l) < 4 && Math.abs(gap(this.d, o.d)) < 24) cost += 40;
      // Off a ramp he would only fly further away, if he is in front already.
      if ((this.race || ahead > this.spot + 14) && RAMPS.some(r => { const u = gap(this.d, r.d); return r.x === l && u > 0 && u < 260; })) cost += 30;
      if (cost < least) { least = cost; best = l; }
    }
    return best;
  }
  // Can he get across to there without meeting a car on the way?
  open(line, cars) {
    const time = 0.6 + Math.abs(line - this.x) / 11, a = Math.min(line, this.x) - 1, b = Math.max(line, this.x) + 1;
    return !cars.some(c => {
      if (!c.on || c.x + c.wide < a || c.x - c.wide > b) return false;
      const now = gap(this.d, c.d), then = now + (c.dir * c.v - this.ride.speed) * time, space = c.len + 9;
      return Math.min(now, then) < space && Math.max(now, then) > -space;
    });
  }
  follow(dt, him, cars, others) {
    const { ride, input } = this, ahead = gap(him.d, this.d), [spot, side] = SPOTS[this.id % 3];
    if (!this.race && (ahead > FAR || ahead < -FAR * 0.8)) return this.join(him);
    // His place drifts about, so they are always passing one another.
    this.spot = spot + 13 * Math.sin(this.time * 0.23 + this.id * 2.1) + 5 * Math.sin(this.time * 0.61 + this.id);
    this.late = clamp((-10 - ahead) / 25, 0, 1);
    this.want = Math.max(0, him.speed + clamp((this.spot - ahead) * 0.6, -30, 40));
    if (him.speed < 4) this.want = clamp((this.spot - ahead) * 0.5, 0, 14);
    if (this.race) { this.late = 0; this.want = this.race(ahead); }
    this.ramp = RAMPS.find(r => { const a = gap(this.d, r.d); return a > -r.kind.whole * 3 && a < 40 + ride.speed * 2.2 && Math.abs(this.line - r.x) < 5; }) || null;
    if ((this.think -= dt) < 0 && !ride.air && (!this.ramp || gap(this.d, this.ramp.d) > ride.speed * 1.4 + 20)) {
      this.think = 0.35;
      const to = this.pick(him, (this.race ? this.x : him.x + side) + 5 * Math.sin(this.time * 0.17 + this.id * 1.7), others);
      if (to !== this.line && this.open(to, cars)) this.line = to;
    }
    // To his line, a bit of a weave on it, and always clear of him.
    let to = this.line + (this.ramp ? 0 : 1.3 * Math.sin(this.time * 0.9 + this.id * 2) * clamp(ride.speed / 40, 0, 1));
    if (Math.abs(ahead) < 13) { const off = this.x - him.x, away = off || (this.id % 2 ? 1 : -1); if (Math.abs(off) < 4.6) to = him.x + Math.sign(away) * 5.4; }
    // Round any car he would run into, whoever changed lanes, on whichever side is nearer; and off the gas if it is close.
    if (!ride.air && !(this.late > 0.6)) for (const c of cars) {
      if (!c.on) continue;
      const u = gap(this.d, c.d), shut = ride.speed - c.dir * c.v, need = c.wide + 2.3, off = this.x - c.x;
      if (u < -c.len - 5 || u > c.len + 9 + Math.max(0, shut) * 1.5 || Math.abs(to - c.x) > need && Math.abs(off) > need) continue;
      const way = Math.abs(off) > 0.3 ? Math.sign(off) : Math.sign(this.line - c.x) || 1;
      to = c.x + way * (need + 0.4);
      if (u > 0 && Math.abs(off) < c.wide + 0.9) this.want = Math.min(this.want, Math.max(0, c.dir * c.v) + Math.max(0, u - c.len - 4) * 0.6);
    }
    to = clamp(to, 2.2 - EDGE, EDGE - 2.2);
    input.steer = 0;
    input.heading = this.heading;
    input.pull = clamp((to - this.x) / UNITS * 1.5, -4.2, 4.2);
    this.hit(cars);
  }
  hit(cars) {
    const { ride } = this;
    if (ride.height * UNITS > 6 || this.late > 0.6) return; // nobody sees him slip through while he catches up
    for (const c of cars) {
      if (!c.on || Math.abs(gap(this.d + P.wheelbase * UNITS / 2, c.d)) > c.len + 2 || Math.abs(this.x - c.x) > c.wide + 0.5) continue;
      if (ride.air && (ride.height - UP + 0.24) * UNITS > c.tall + 0.2) continue;
      this.fall('Hit a car');
      return;
    }
  }
  along(dt) {
    const { ride } = this;
    if (!ride.air) this.heading += ride.yaw * dt; else this.heading *= 1 - dt * 3;
    const { bend } = place(this.d);
    this.d = wrap(this.d + ride.speed * Math.cos(this.heading) * dt * (bend ? RADIUS / (RADIUS + this.x) : 1));
    this.x = clamp(this.x + ride.speed * Math.sin(this.heading) * dt, 1 - EDGE, EDGE - 1);
  }

  // ---------------------------------------------------------------- the open world
  // Rides for his place beside him by the clearest way that leads there.
  roam(dt, him, others) {
    const { ride, input } = this, [ahead, side] = OUT[this.id % 3], s = Math.sin(him.yaw), c = Math.cos(him.yaw);
    const lead = ahead + 6 * Math.sin(this.time * 0.29 + this.id * 2.1) + him.speed * 0.25, wide = side + 2.5 * Math.sin(this.time * 0.37 + this.id);
    const tx = him.px - s * lead + c * wide - this.px, tz = him.pz - c * lead - s * wide - this.pz, far = Math.hypot(tx, tz);
    if (far > BACK * 1.2) return this.join(him);
    this.late = clamp(((this.px - him.px) * s + (this.pz - him.pz) * c - 10) / 25, 0, 1) * (this.clear < 1 ? 0 : 1);
    const on = -tx * Math.sin(this.yaw) - tz * Math.cos(this.yaw); // how much of it lies straight ahead
    if ((this.think -= dt) < 0) {
      this.think = 0.12;
      const look = 12 + ride.speed * 0.95, goal = far > 6 ? Math.atan2(-tx, -tz) : him.yaw;
      let best = -Infinity;
      this.clear = 0;
      for (const turn of [0, 0.16, -0.16, 0.34, -0.34, 0.6, -0.6, 0.95, -0.95, 1.5, -1.5]) {
        const yaw = this.yaw + turn, sx = Math.sin(yaw), sz = Math.cos(yaw);
        let free = look;
        for (let u = 5; u < look; u += 4.5) if (!fits(this.px - sx * u, this.pz - sz * u, sz * 2.8, -sx * 2.8)) { free = u; break; }
        for (const o of [him, ...others]) {
          if (o === this || o !== him && (!o.on || o.down)) continue;
          const ox = o.px - this.px, oz = o.pz - this.pz, u = -ox * sx - oz * sz;
          if (u > -1 && u < Math.min(free, 26) && Math.abs(ox * sz - oz * sx) < 3.4) free = Math.min(free, Math.max(4, u));
        }
        const score = Math.min(1, free / look) * 3.2 + Math.cos(wrapAngle(yaw - goal)) * 1.5 - Math.abs(turn) * 0.35;
        if (score > best) { best = score; this.aim = yaw; this.clear = free / look; }
      }
    }
    const off = wrapAngle(this.aim - this.yaw);
    this.want = him.speed < 3 && far < 16 ? 0 : clamp(him.speed * 0.6 + on * 0.75, 0, him.speed + 34) * (Math.abs(off) > 0.5 ? 0.7 : 1);
    if (this.clear < 1) { // no faster than he can still stop for it
      this.want = Math.min(this.want, Math.sqrt(44 * Math.max(0.7, this.clear * (12 + ride.speed * 0.95) - 9)));
      if (!ride.air) ride.speed -= clamp(ride.speed - this.want, 0, 24) * dt;
    }
    if (far > 6 && this.want < 8) this.want = 8;
    this.stuck = ride.speed < 3 && far > 24 ? (this.stuck || 0) + dt : 0;
    if (this.stuck > 2.5) { this.stuck = 0; return this.join(him); }
    input.heading = undefined;
    input.steer = 0;
    input.pull = clamp(-off * 2.6, -1.9, 1.9);
  }
  across(dt) {
    const { ride } = this;
    if (!ride.air || ride.hill) this.yaw = wrapAngle(this.yaw - ride.yaw * dt);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), run = ride.speed * dt, floor = land.height(this.px, this.pz) / UNITS;
    const sole = ride.height - STAND - 0.125, above = ride.height - STAND - 0.005 - floor, far = P.cgAhead * UNITS;
    const ax = this.px - s * far, az = this.pz - c * far, what = land.meets(ax, az, ax - s * run, az - c * run, sole, above * UNITS, wall);
    if (what) {
      const into = ride.speed * (s * wall.x + c * wall.z);
      if (into > 34) return this.fall(what);
      this.yaw = Math.atan2(s - wall.x * 0.9, c - wall.z * 0.9);
      ride.speed *= 0.93;
      this.px += wall.x * 0.3; this.pz += wall.z * 0.3;
      return;
    }
    this.px -= s * run; this.pz -= c * run;
  }
}
const wall = {}, spare = {};
const fits = (x, z, sx, sz) => land.roomy(x, z) && !land.rampAt(x + sx, z + sz, spare) && !land.rampAt(x - sx, z - sz, spare);

export class Crew {
  constructor(count = 3, random = Math.random) { this.mates = Array.from({ length: count }, (_, i) => new Mate(i, random)); }
  // Everybody beside him, ready to go.
  gather(him) { for (const m of this.mates) m.join(him, true); }
  send() { for (const m of this.mates) { m.on = false; m.down = 0; } } // home
  step(dt, him, cars, map) { for (const m of this.mates) m.step(dt, him, cars, this.mates, map); }
  // How many of them are up on the back wheel with him, near enough to count.
  together(him) { return this.mates.filter(m => m.lifted && (him.free ? Math.hypot(m.px - him.px, m.pz - him.pz) : Math.abs(gap(him.d, m.d))) < 75).length; }
  // What the other drivers see of them.
  seen() { return this.mates.filter(m => m.on && !m.free && m.ride.height * UNITS < 6).map(m => ({ d: wrap(m.d + P.wheelbase * UNITS / 2), x: m.x, v: m.down ? 0 : m.ride.speed, len: 2.8, wide: 0.6, wreck: m.down > 0 })); }
}
