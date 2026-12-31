// More to ride for on the highway: the letters of its name, riding in the wake of a car, tricks called out to him, holding the front exactly where it
// balances, the wrong side of the road, and a tape across the line at the end of a lap. No graphics in here, so tests/ can run it; finery.js draws them.
import { TOTAL, gap, wrap, RAMPS } from './ramps.js';

export const WORD = 'REARBOUND', LANE = 14;
// A letter every so often, never on a ramp or in the air over one.
const blocked = (d, x) => RAMPS.some(r => { const g = gap(r.d, d); return g > -90 && g < 330 && Math.abs(r.x - x) < 12; });
export const LETTERS = [...WORD].map((c, i) => {
  const from = 1150 + i * TOTAL / WORD.length, lanes = [7, -7, 21, 7, -21, 21, -7, 7, 21];
  for (let n = 0; n < 60; n++) for (let k = 0; k < 4; k++) { const d = wrap(from + n * 15), x = [lanes[i], 21, -21, -7][k]; if (!blocked(d, x)) return { c, d, x }; }
  return { c, d: wrap(from), x: lanes[i] };
});
export const CALLS = [0, 1, 2, 3, 5, 6, 7, 8]; // the tricks that may be called: places in TRICKS
const SWEET = 0.075; // radians either side of the balance

export class Thrills {
  constructor(random = Math.random) { this.random = random; this.clear(); this.next = 25; }
  clear() { this.wake = 0; this.wrong = 0; this.sweet = 0; this.paid = 0; this.call = null; this.was = null; }
  // me: { d, x, up: on one wheel, air, speed, rel, balance, got: [letters he has], cars: [{ d, x, v, dir, len, on }], trick: the one he is doing, or -1, skilled: calls may come }
  // Gives back { events: [{ what, … }], pull: 0..1, how hard a wake draws him along }
  step(dt, me) {
    const out = [], was = this.was; this.was = me.d;
    // Letters
    if (was !== null && Math.abs(gap(was, me.d)) < 60) LETTERS.forEach((l, i) => { if (!me.got.includes(i) && !me.air && Math.abs(gap(l.d, me.d)) < 4 + me.speed * dt && Math.abs(me.x - l.x) < 4.2) out.push({ what: 'letter', i }); });
    // The hole a car makes in the air, longer the faster it goes
    const near = me.cars.some(c => { const g = gap(me.d, c.d) - c.len; return c.on && c.dir > 0 && g > 1 && g < 34 + c.len * 2 && Math.abs(c.x - me.x) < 4.5; }), drawn = near && !me.air && me.speed > 30;
    this.wake = Math.max(0, Math.min(1, this.wake + (drawn ? dt * 0.9 : -dt * 0.7)));
    if (drawn && this.wake === 1 && !this.told) { this.told = true; out.push({ what: 'wake' }); } else if (!this.wake) this.told = false;
    // Against the traffic, on one wheel
    if (me.up && !me.air && me.x < -2 && me.speed > 25) { const n = Math.floor(this.wrong / 3); this.wrong += dt; if (Math.floor(this.wrong / 3) > n) out.push({ what: 'wrong', n: n + 1 }); } else this.wrong = 0;
    // Dead level: 2, 4 and 7 seconds
    if (me.up && !me.air && Math.abs(me.rel - me.balance) < SWEET) { this.sweet += dt; const n = [2, 4, 7, 11, 16].filter(t => this.sweet >= t).length; if (n > this.paid) { this.paid = n; out.push({ what: 'sweet', n }); } } else { this.sweet = Math.max(0, this.sweet - dt * 4); if (!this.sweet) this.paid = 0; }
    // A trick called out, with ten seconds to do it
    if (this.call) {
      this.call.left -= dt;
      if (me.trick === this.call.i && me.up) { this.call.held += dt; if (this.call.held > 0.6) { out.push({ what: 'called', i: this.call.i, left: this.call.left }); this.call = null; } }
      else if (this.call.left <= 0) { this.call = null; out.push({ what: 'missed' }); }
    } else if (me.skilled && me.up && (this.next -= dt) <= 0) { this.next = 32 + this.random() * 25; this.call = { i: CALLS[Math.floor(this.random() * CALLS.length)], left: 10, held: 0 }; out.push({ what: 'call', i: this.call.i }); }
    return { events: out, pull: drawn ? this.wake : 0 };
  }
}
