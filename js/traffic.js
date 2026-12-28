// The other drivers. No graphics in here, so tests/ can run it.
// Everyone keeps a safe distance (the "intelligent driver model"), brakes for whatever is in
// the way, and signals, checks and moves over when the lane beside is quicker.
import { RAMPS, wrap, gap } from './ramps.js';
import { spots, pursue } from './police.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t);
export const LANES = [7, 21]; // the quick one by the middle, the slow one by the edge

// Half length and half width, height, axles ahead of and behind the middle (units); pull away
// and comfortable braking (units/s2); share of the traffic; tow: what it drags behind it.
export const KINDS = {
  sedan: { len: 7.2, wide: 2.78, tall: 4.35, front: 4.5, rear: 4.2, wheel: 1, go: 4.4, stop: 7, share: 6 },
  hatch: { len: 6.3, wide: 2.68, tall: 4.6, front: 4.1, rear: 3.9, wheel: 0.98, go: 4.2, stop: 7, share: 3 },
  suv: { len: 7.1, wide: 2.9, tall: 5.3, front: 4.5, rear: 4.2, wheel: 1.12, go: 4, stop: 6.6, share: 5 },
  pickup: { len: 8.7, wide: 2.94, tall: 5.8, front: 5.7, rear: 5.3, wheel: 1.2, go: 4, stop: 6.3, share: 3 },
  van: { len: 8.9, wide: 2.94, tall: 7.9, front: 6.3, rear: 5.2, wheel: 1.06, go: 3, stop: 5.8, share: 2 },
  box: { len: 12.4, wide: 3.55, tall: 10.4, front: 9, rear: 6.4, wheel: 1.35, go: 2.1, stop: 5, share: 2, heavy: true },
  semi: { len: 29, wide: 3.75, tall: 12.4, front: 25.6, rear: 12.4, wheel: 1.5, go: 1.5, stop: 4.4, share: 2, heavy: true, tow: 34.3 },
  cop: { len: 7.2, wide: 2.78, tall: 4.75, front: 4.5, rear: 4.2, wheel: 1, go: 6, stop: 8, share: 0 }, // one of these at most
};
const BEHIND = 260, AHEAD = 1500; // how far from the rider the traffic is kept up
const HARD = 25; // all the brakes there are

export class Traffic {
  constructor(count = 20, random = Math.random) {
    this.random = random;
    this.events = []; // { what: 'horn', car, hard }, emptied by whoever listens
    this.time = 0;
    const deck = Object.entries(KINDS).flatMap(([kind, k]) => Array(k.share).fill(kind));
    this.cars = Array.from({ length: count }, (_, i) => ({ id: i, dir: i % 9 < 5 ? 1 : -1, kind: deck[Math.floor((i * 0.618034 % 1) * deck.length)] }));
    this.cop = { id: count, dir: 1, kind: 'cop' };
    this.cars.push(this.cop);
    this.police = false; // is it about?
    this.calm = 14; // seconds until it looks at him again
    for (const c of this.cars) this.reset(c);
  }
  between(a, b) { return a + (b - a) * this.random(); }
  reset(c) {
    Object.assign(c, KINDS[c.kind], {
      on: false, d: 0, x: 0, v: 0, a: 0, lane: 1, to: null, path: 0, back: false, from: 0, xr: 0, xt: 0, rolled: this.random() * 6,
      signal: 0, waiting: 0, think: this.random() * 2, since: 9, held: 0, quiet: 0, tap: 0, hit: 0, hazard: 0, flash: 0, still: 0, brake: false, side: 0, passed: false,
      siren: false, gold: false, settle: 0, chase: 0, bust: 0, out: 0, slip: 0, flank: 0,
      headway: this.between(0.95, 1.7), room: this.between(5, 8), mood: this.random() * 100, eager: this.between(0.5, 1.4), dust: this.random(),
    });
  }
  home(c, lane) { return c.dir * (LANES[lane] + (c.heavy ? 1.3 * lane : 0)); } // lorries keep clear of the ramps
  ahead(c, d) { return c.dir * gap(c.d, d); } // how far in front of this driver
  // Fill the road round the rider.
  fill(me) { for (const c of this.cars) c.on = false; for (const c of this.cars) this.send(c, me, true); }
  send(c, me, anywhere = false) {
    this.reset(c);
    if (c === this.cop && !this.police) return false;
    for (let tries = 0; tries < 14; tries++) {
      // From behind only when the rider is slower than the traffic.
      const late = !anywhere && c.dir > 0 && me.v < 27 && this.random() < 0.6;
      const at = anywhere ? this.between(-220, AHEAD - 60) : late ? -BEHIND + 30 : this.between(1000, AHEAD - 40);
      if (anywhere && at > (c.dir > 0 ? -70 : -40) - c.len && at < (c.dir > 0 ? 130 : 260) + c.len) continue;
      const lane = c.heavy ? 1 : this.random() < 0.52 ? 0 : 1, d = wrap(me.d + at);
      if (this.cars.some(o => o !== c && o.on && o.dir === c.dir && (o.lane === lane || o.to === lane) && Math.abs(gap(o.d, d)) < o.len + c.len + 34)) continue;
      c.lane = lane; c.d = d; c.on = true;
      c.want = c.heavy ? this.between(26, 30) : lane ? this.between(28, 35) : this.between(33, 41);
      c.v = c.want * 0.96;
      c.x = c.xr = c.xt = this.home(c, lane);
      return true;
    }
    return false;
  }
  // How hard to press on or brake with something `room` ahead doing `v`.
  follow(c, room, v) {
    const free = 1 - (c.v / c.want) ** 4;
    if (room === Infinity) return c.go * free;
    const near = c.room + Math.max(0, c.v * c.headway + c.v * (c.v - v) / (2 * Math.sqrt(c.go * c.stop)));
    return c.go * (free - (near / Math.max(room, 0.5)) ** 2);
  }
  // The nearest thing in front in a lane: another driver, or anything loose on the road.
  leader(c, lane, blocks) {
    const best = { room: Infinity, v: 0, block: null }, x = this.home(c, lane), mine = lane === c.lane && c.to === null;
    for (const o of this.cars) {
      if (o === c || !o.on || o.dir !== c.dir || (o.lane !== lane && o.to !== lane)) continue;
      const room = this.ahead(c, o.d) - c.len - o.len;
      if (this.ahead(c, o.d) > 0 && room < best.room) Object.assign(best, { room, v: o.v, block: null });
    }
    for (const b of blocks) {
      const off = Math.min(Math.abs(b.x - x), mine ? Math.abs(b.x - c.x) : Infinity), to = this.ahead(c, b.d);
      if (off < b.wide + c.wide + 0.45 && to > 0 && to - c.len - b.len < best.room) Object.assign(best, { room: to - c.len - b.len, v: c.dir * b.v, block: b });
    }
    return best;
  }
  // Is there space in the other lane, all the way through the move?
  clear(c, lane, blocks, keen = 1) {
    if (RAMPS.some(r => { const u = this.ahead(c, r.d + (c.dir > 0 ? 0 : r.kind.whole * 3)); return r.x === c.dir * 14 && u > -r.kind.whole * 3 - c.len - 25 && u < c.v * 6.5 + 45; })) return false;
    const x = this.home(c, lane), fits = (to, len, v) => {
      const room = Math.abs(to) - len - c.len;
      return to > 0 ? room > (6 + c.v * 0.55 + Math.max(0, c.v - v) * 2.6) * keen : room > (7 + v * 0.45 + Math.max(0, v - c.v) * 3.2) * keen;
    };
    for (const o of this.cars) if (o !== c && o.on && o.dir === c.dir && (o.lane === lane || o.to === lane) && !fits(this.ahead(c, o.d), o.len, o.v)) return false;
    for (const b of blocks) if (Math.abs(b.x - x) < b.wide + c.wide + 2.5 && !fits(this.ahead(c, b.d), b.len, c.dir * b.v)) return false;
    return true;
  }
  // me: { d, x, v } the rider. blocks: [{ d, x, v, len, wide, wreck }] what the drivers can see on the road.
  step(dt, me, blocks) {
    this.time += dt;
    this.calm -= dt;
    for (const c of this.cars) {
      if (c.siren) { this.hunt(c, dt, me, blocks); continue; }
      if (c === this.cop && this.police && c.on && this.calm < 0 && c.hit <= 0 && spots(c, me)) { Object.assign(c, { siren: true, chase: 0, bust: 0, out: 0, slip: 0 }); this.events.push({ what: 'chase', car: c }); continue; }
      const away = c.on ? gap(me.d, c.d) : -Infinity;
      if (away < -BEHIND - c.len || away > AHEAD + 60 || (c.still > 12 && Math.abs(away) > 170)) { this.send(c, me); if (!c.on) continue; }
      this.drive(c, dt, blocks);
    }
  }
  // The police come up behind him with everything on: a mission sent for them.
  summon(me) {
    const c = this.cop;
    this.reset(c);
    Object.assign(c, { on: true, d: wrap(me.d - 62), x: clamp(me.x, 5, 24), v: Math.max(24, me.v * 0.9), lane: 0, siren: true, chase: 0, bust: 0, out: 0, slip: 0 });
    this.events.push({ what: 'chase', car: c });
  }
  hunt(c, dt, me, blocks) {
    const came = this.police ? pursue(c, dt, me, this.cars, blocks) : 'lost';
    if (!came) return;
    this.events.push({ what: came, car: c, time: c.chase });
    this.calm = came === 'busted' ? 45 : 30;
    // Back to being one of them: in whichever lane is nearer.
    Object.assign(c, { siren: false, slip: 0, lane: Math.abs(c.x) > 14 ? 1 : 0, to: null, path: 0, want: 36, since: 0, quiet: 6 });
    if (c.x < 1 || came === 'lost' && Math.abs(gap(c.d, me.d)) > 200) this.send(c, me);
    else c.settle = c.x - this.home(c, c.lane);
  }
  drive(c, dt, blocks) {
    let front = this.leader(c, c.lane, blocks);
    if (c.to !== null) { const other = this.leader(c, c.to, blocks); if (other.room < front.room) front = other; }
    const mood = 1 + 0.035 * Math.sin(this.time * 0.21 + c.mood), want = c.want;
    c.want *= mood;
    let a = this.follow(c, front.room, front.v);
    c.want = want;

    // A bike shooting past makes some of them dab the brakes. Being hit stops them.
    if (c.tap > 0) { c.tap -= dt; a = Math.min(a, -4); }
    if (c.hit > 0) { c.hit -= dt; a = Math.min(a, -13); }
    const wreck = c.hit > 0 || (front.block?.wreck && front.room < 90 && c.v < 14);
    c.hazard = wreck ? 3 : Math.max(0, c.hazard - dt);

    // Something coming at them, or in the way for too long.
    c.quiet -= dt;
    const closing = c.v - front.v, soon = closing > 0 ? front.room / closing : Infinity;
    if (front.block && !front.block.wreck) {
      if (front.v < -5 && soon < 2.6) { a = Math.min(a, soon < 1.6 ? -HARD : -9); c.flash = 0.9; if (c.quiet < 0) { c.quiet = 4; this.events.push({ what: 'horn', car: c, hard: true }); } }
      c.held = front.v > -5 && front.room < 40 && c.v < c.want * 0.7 ? c.held + dt : 0;
      if (c.held > 3.5 && c.quiet < 0) { c.quiet = this.between(5, 11); c.flash = 0.5; this.events.push({ what: 'horn', car: c, hard: false }); }
    } else c.held = 0;
    c.flash = Math.max(0, c.flash - dt);

    a = clamp(a, -HARD, c.go);
    // Feet take a moment to move from one pedal to the other, less so in a panic.
    c.a += (a - c.a) * Math.min(1, dt * (a < -10 ? 14 : 5));
    c.v = Math.max(0, c.v + c.a * dt);
    if (c.v === 0 && c.a < 0) c.a = 0;
    c.still = c.v < 0.5 ? c.still + dt : 0;
    c.brake = c.brake ? c.a < -0.7 || c.v < 0.4 : c.a < -1.9 || c.v < 0.2;
    c.d = wrap(c.d + c.dir * c.v * dt);
    c.rolled = (c.rolled + c.v * dt / c.wheel) % (Math.PI * 2);
    this.change(c, dt, front, blocks);
    this.steer(c, dt, blocks);
  }
  change(c, dt, front, blocks) {
    c.since += dt;
    if (c.to !== null) { // on the way over
      if (!c.back && c.path < 0.4 && !this.clear(c, c.to, blocks, 0.3)) c.back = true; // someone's there: back into his own lane
      c.path += (c.back ? -1 : 1) * dt / 3.6 * clamp(c.v / 14, 0, 1);
      if (c.path >= 1 || c.path <= 0) { if (c.path >= 1) c.lane = c.to; c.to = null; c.path = 0; c.back = false; c.signal = 0; c.since = 0; }
      return;
    }
    if (c.signal) { // indicating, and looking for the gap
      c.waiting -= dt;
      if (c.waiting < 0 && c.hazard <= 0 && this.clear(c, 1 - c.lane, blocks)) { c.to = 1 - c.lane; c.path = 0; }
      else if (c.waiting < -4) { c.signal = 0; c.since = 2; }
      return;
    }
    if ((c.think -= dt) > 0) return;
    c.think = this.between(0.6, 1.5);
    if (c.heavy || c.since < 6 || c.hazard > 0 || c.hit > 0) return;
    const lane = 1 - c.lane, other = this.leader(c, lane, blocks);
    const now = this.follow(c, front.room, front.v), then = this.follow(c, other.room, other.v);
    const stuck = front.room < 30 + c.v * 2.2 && front.v < c.want * 0.9 && then - now > 0.5 / c.eager;
    const over = c.lane === 0 && c.since > 14 && other.room > c.v * 5 && this.random() < 0.12; // done overtaking
    if ((stuck || over) && this.clear(c, lane, blocks)) { c.signal = lane ? 1 : -1; c.waiting = this.between(1.1, 2.1); }
  }
  steer(c, dt, blocks) {
    // Nobody holds a perfect line, and they edge away from a bike beside them.
    let lean = 0;
    for (const b of blocks) {
      const off = c.x - b.x;
      if (!b.wreck && Math.abs(this.ahead(c, b.d)) < c.len + 7 && Math.abs(off) < c.wide + 3.4) lean = Math.sign(off) * 0.55;
    }
    c.side += (lean - c.side) * Math.min(1, dt * 1.6);
    const tight = c.wide > 2.85 ? 0.05 : 0.16, drift = tight * Math.sin(this.time * 0.43 + c.mood * 3) + clamp(c.side, -tight * 3, tight * 3);
    const here = this.home(c, c.lane), there = c.to === null ? here : this.home(c, c.to);
    if (c.settle) c.settle *= Math.exp(-dt * Math.min(1.2, c.v * 0.1));
    c.x = here + (there - here) * smooth(clamp(c.path, 0, 1)) + drift + (c.settle || 0);
    // The back wheels are dragged after the front ones, and a trailer after those.
    c.xr += (c.x - c.xr) * (1 - Math.exp(-c.v * dt / (c.front + (c.tow ? -c.rear : c.rear))));
    c.xt = c.tow ? c.xt + (c.xr - c.xt) * (1 - Math.exp(-c.v * dt / c.tow)) : c.xr;
  }
  // How far across the road its middle line is at a point `to` ahead of its centre.
  middle(c, to) {
    const back = c.tow ? c.front - c.tow - (c.front - c.rear) : -c.rear;
    return c.xt + (c.x - c.xt) * clamp((to - back) / (c.front - back), 0, 1);
  }
}
