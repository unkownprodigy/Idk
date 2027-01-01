// The auto wheelie controller: a little box on the bars that works the gas, the brake and his weight to hold the front up, while he steers.
// It rides with the same controls he has and the same physics, so it can be knocked off balance too. No graphics in here, so tests/ can run it.
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const PRICE = 10000;
export class Auto {
  constructor() { this.sum = 0; this.hold = 0; }
  rest() { this.sum = 0; }
  // ride: as in physics.js. gas, weight: what he asks for himself. His hand on a control always wins. Gives back { gas, stop, weight }.
  step(dt, ride, his = { gas: 0, stop: 0, weight: 0 }, top = 100) {
    const out = { gas: his.gas, stop: his.stop, weight: his.weight };
    if (ride.air || his.stop > 0.3 || his.weight < -0.4) { this.rest(); return out; } // flying is his own business, and so is stopping
    const goal = ride.balance - 0.03 - (his.gas > 0.5 && ride.speed < top * 0.8 ? 0.13 : 0), off = goal - ride.rel - ride.pitchVel * 0.45, up = ride.rel > goal * 0.5; // off: how far the front still has to come up, radians
    if (ride.speed < 3 && his.gas < 0.3) return out; // it never sets off by itself
    if (ride.speed < 14 && !up) { out.gas = 1; out.weight = 0; this.rest(); return out; } // rolling first
    this.sum = up ? clamp(this.sum + off * dt * 1.5, -0.3, 0.3) : 0;
    const want = 0.45 + off * 5 + this.sum * 2, fast = clamp((ride.speed - top * 0.72) / (top * 0.1), 0, 1); // it holds a pace, so that there is gas left to catch the front with
    out.gas = clamp(want - fast * 0.3, 0, 1);
    if (Math.abs(his.weight) < 0.2) out.weight = up ? clamp(off * 3, -1, 1) : clamp(off * 4, 0, 1);
    if (off < -0.22) out.stop = clamp((-off - 0.22) * 2.5, 0, 0.7);
    return out;
  }
}
