// How he moves on the bike: springs for his weight, and the shapes of the tricks.
// Everything is in the bike's own space: forward is -z, right is +x, up is +y.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const PEGS = [V(0.56, 0.16, -1.55), V(-0.56, 0.16, -1.55)];
// Every pose is made for the Stark. fit: how far up and back from there this bike's seat is, and its pegs.
// Planted feet go with the pegs, all from the hips up with the seat, and what is between them a bit of both.
const fitted = (v, { seat, pegs }) => {
  const up = clamp((v.y - 0.16) / 2, 0, 1);
  v.y += pegs[0] + (seat[0] - pegs[0]) * up;
  v.z += pegs[1] + (seat[1] - pegs[1]) * up;
  return v;
};

// A weight on a spring: follows `to`, late, and swings past it.
class Spring {
  constructor(speed, damping, x = 0) { Object.assign(this, { speed, damping, x, v: 0 }); }
  step(to, dt) {
    const w = this.speed, n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += (w * w * (to - this.x) - 2 * this.damping * w * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
}

// Hand drag: where he has to be for one hand to hold the bars while the other lies on the road. His hips stay on the seat.
// Rounds of pulling shoulders and hands to arm's length of each other find the rest, whatever the bike's angle.
// grip: the bar end he holds. road: the ways out to that side, up and back as the bike sees them, and how far down it is.
const ARM = 1.87, TRUNK = 1.3, HALF = 0.46, PALM = 0.13; // PALM: how high the middle of his hand is over the road
export const GIVE = 0.1; // how much further a stretched shoulder lets him reach
const hips = V(0, 0, 0), high = V(0, 0, 0), low = V(0, 0, 0), palm = V(0, 0, 0), way = V(0, 0, 0);
// Moves two points towards being d apart, or at most d apart. share: how much of that the second one does.
function tie(a, b, d, share, most = false) {
  const l = way.subVectors(b, a).length() || 1e-6;
  if (most && l <= d) return;
  way.multiplyScalar((l - d) / l);
  a.addScaledVector(way, 1 - share);
  b.addScaledVector(way, -share);
}
function reachDown(side, grip, road, [rise, set]) {
  const { out, up, back, drop } = road, slope = Math.hypot(TRUNK, HALF);
  hips.set(side * 0.16, 2.16 + rise, -0.95 + set);
  const flat = () => { palm.addScaledVector(up, PALM - drop - palm.dot(up)); };
  palm.copy(out).multiplyScalar(1.3).addScaledVector(back, 0.7); flat();
  high.copy(hips).addScaledVector(out, 1.2).addScaledVector(up, 0.1); low.copy(high).addScaledVector(up, -2 * HALF);
  for (let i = 0; i < 26; i++) {
    tie(high, grip, ARM, 0, true);
    tie(low, palm, ARM, 0.25, true); flat();
    tie(high, low, 2 * HALF, 0.5);
    tie(hips, high, slope, 0.8); tie(hips, low, slope, 0.8);
    // Clear of the bike, and still sat on it.
    for (const [p, least] of [[high, 0.62], [low, 0.8]]) if (p.y < 2.9 + rise && p.x * side < least) p.x = least * side;
    if (palm.x * side < 0.95) palm.x = 0.95 * side;
    hips.set(clamp(hips.x * side, -0.3, 0.5) * side, clamp(hips.y, 2.1 + rise, 2.3 + rise), clamp(hips.z, -1.3 + set, -0.7 + set));
  }
  const along = high.clone().add(low).multiplyScalar(0.5).sub(hips).normalize(), short = low.distanceTo(palm) - ARM;
  if (short > GIVE) palm.lerp(low, (short - GIVE) / (short + ARM)); // as near as he can get
  return { hip: hips.clone(), along, across: low.clone().sub(high).multiplyScalar(side).normalize(), palm: palm.clone(), short };
}

// w: how far into the trick he is, 0..1. t: seconds into it. side: 1 right, -1 left, the limb that does the work.
// o: the ride, and the road for a hand to reach.
// Each returns any of: hip, bend, tip, twist, turn (his hips, on the seat), feet, hands, knees, free (0: a foot that dangles), arms (0: a hand that has let go),
// trunk (which way his body points, when bend and tip can't say it).
const swap = (side, moving, other) => side > 0 ? [moving, other] : [other, moving];
export const KNOCK = 2.1; // knee knocks a second
// The trick he makes himself, each part from 0 to 1: how high and how far back he is, how he leans and twists, how far up, out and back each leg goes, what his hands do, and how much it all moves.
export const MAKE = { high: 0.55, back: 0.4, bend: 0.3, twist: 0.5, legR: 0.9, outR: 0.8, backR: 0.3, legL: 0, outL: 0, backL: 0, hands: 0.5, beat: 0.4 };
function made(t, side) {
  const m = MAKE, k = Math.sin(t * 6) * m.beat * 0.28, leg = (s, up, out, back) => up + out + back < 0.06 ? V(s * 0.52, 0.16, -1.55) : V(s * (0.45 + out * 1.9), 0.2 + up * 3.4 + k * s, -1.5 - up * 1 + back * 3.6), on = (up, out, back) => up + out + back < 0.06 ? 1 : 0;
  const hand = s => m.hands < 0.2 ? null : m.hands < 0.45 ? (s > 0 ? V(1.6, 5.3 + k, -1.3) : null) : m.hands < 0.72 ? V(s * 2.1, 4.5 + k * s, -0.9) : V(s * 0.75, 6.1 + k, -1.1);
  return { hip: V(0, 2.1 + m.high * 2.1 + k * 0.3, -1.9 + m.back * 1.6), bend: -0.15 + m.bend * 1.7, twist: (m.twist - 0.5) * 1.3, turn: (m.twist - 0.5) * 0.9, hands: [hand(1), hand(-1)],
    feet: [leg(1, m.legR, m.outR, m.backR), leg(-1, m.legL, m.outL, m.backL)], knees: [V(0.4 + m.outR, 0.7, -0.8 + m.backR), V(-0.4 - m.outL, 0.7, -0.8 + m.backL)], free: [on(m.legR, m.outR, m.backR), on(m.legL, m.outL, m.backL)] };
}
export const POSES = [
  { // Knee knocker: off the seat to one side, that foot planted. The other leg comes over the back
    // to the same side and swings, its knee knocking into the back of the planted one.
    ground(t, side) {
      const apart = Math.abs(Math.sin(t * KNOCK * Math.PI)) ** 1.5, knocked = 1 - apart;
      return {
        hip: V(side * 0.66, 2.38 + apart * 0.07, -0.78), bend: 0.78, tip: -side * 0.16, twist: -side * 0.1, turn: -side * 0.95, rock: -side * (0.17 + knocked * 0.05),
        feet: swap(side, V(side * 0.6, 0.16, -1.55), V(side * (0.88 + apart * 0.72), 0.42 + apart * 0.72, -0.72 + apart * 1.4)),
        knees: swap(side, V(side * 0.1, 0.4, -1), V(side * (0.05 + apart * 1.1), 0.1, -1 + apart * 0.45)), free: swap(side, 1, 0.45), over: swap(side, 0, 1),
      };
    },
    // Heel clicker: legs up round the outside of his arms, heels meeting over the bars
    air(t) {
      const apart = 0.12 + 0.5 * Math.abs(Math.sin(t * 5));
      return { hip: V(0, 2.7, -0.75), bend: 0.12, feet: [1, -1].map(s => V(s * apart, 3.05, -2.85)), knees: [1, -1].map(s => V(s * 2, 0.7, 0)), free: [0.6, 0.6] };
    },
  },
  { // One leg: standing tall on one peg with the other leg swung right out
    ground(t, side) {
      const swing = Math.sin(t * 3.2) * 0.22;
      return {
        hip: V(-side * 0.3, 3.02, -1.35), bend: 0.86, tip: -side * 0.2, twist: side * 0.12,
        feet: swap(side, V(side * 2.15, 1.75 + swing, -0.95 + swing), V(-side * 0.52, 0.16, -1.55)),
        knees: swap(side, V(side * 0.6, 1, -0.7), V(-side * 0.4, 0.2, -1)), free: swap(side, 0, 1),
      };
    },
    // Can-can: one leg over the seat to the far side
    air(t, side) {
      return {
        hip: V(-side * 0.42, 2.85, -1.1), bend: 0.62, tip: -side * 0.18, twist: -side * 0.25,
        feet: swap(side, V(-side * 1.75, 2.3, -2.5), V(-side * 0.6, 0.2, -1.5)),
        knees: swap(side, V(-side * 0.2, 1, -0.4), V(-side * 1, 0.2, -0.8)), free: swap(side, 0, 1),
      };
    },
  },
  { // No hands: sat up over the back wheel, both arms hanging. How they swing is up to the wind: see Ragdoll
    ground: (t, side, { ride }) => ({ hip: V(0, 2.2, -1.14), bend: 0.12 + clamp(ride.rel, 0, 1.25) * 0.93 + ride.speed * 0.0016, arms: [0, 0] }),
    // Superman: stretched out flat behind the bars
    air(t) {
      const kick = Math.sin(t * 7) * 0.1;
      return { hip: V(0, 3.45, -0.2), bend: 1.36, feet: [V(0.3, 3.3 + kick, 2.1), V(-0.3, 3.3 - kick, 2.1)], knees: [V(0.3, -1, 0.2), V(-0.3, -1, 0.2)], free: [0, 0], head: 0.7 };
    },
  },
  { // Hand drag: hanging off one side at full stretch, one hand on the turned bars and the other flat on the road
    ground(t, side, { grips, road, fit }) {
      const at = reachDown(side, grips[side > 0 ? 1 : 0], road(side), fit.seat);
      return { hip: at.hip, trunk: at, rock: -side * 0.1, hands: swap(side, at.palm, null), knees: swap(side, V(side * 0.9, 0.35, -0.9), V(-side * 0.5, 0.5, -1)), short: at.short };
    },
    // No hander: both arms thrown wide
    air(t) {
      const beat = Math.sin(t * 9) * 0.07;
      return { hip: V(0, 2.6, -1.2), bend: -0.04, hands: [1, -1].map(s => V(s * 2.12, 4.55 + beat * s, -0.85)) };
    },
  },
  { // Seat stand: both feet up on the seat, crouched over the bars and rising with every breath
    ground(t) {
      const rise = 0.1 * Math.sin(t * 2.6);
      return { hip: V(0, 3.75 + rise, -0.75), bend: 1.02 - rise, feet: [1, -1].map(s => V(s * 0.24, 2.28, -0.95)), knees: [1, -1].map(s => V(s * 0.75, 0.3, -1)), free: [1, 1], head: -0.25 };
    },
    // Tsunami: nearly a handstand on the bars, legs whipping over
    air(t) {
      const kick = Math.sin(t * 6) * 0.12;
      return { hip: V(0, 4.55, -1.25), bend: 1.95, feet: [V(0.28, 6.3 + kick, 0.2), V(-0.28, 6.3 - kick, 0.2)], knees: [V(0.3, 0.6, -1), V(-0.3, 0.6, -1)], free: [0, 0], head: -0.6 };
    },
  },
  { // High chair: sat up on the front of the seat with both legs over the bars
    ground(t) {
      const beat = Math.sin(t * 5) * 0.09;
      return { hip: V(0, 2.5, -1.6), bend: -0.02, feet: [V(0.55, 3.1 + beat, -3.9), V(-0.55, 3.1 - beat, -3.9)], knees: [1, -1].map(s => V(s * 0.35, 1, -0.2)), free: [0, 0] };
    },
    // Cliffhanger: hung from the bars by the tops of his feet, arms thrown up
    air(t) {
      const beat = Math.sin(t * 8) * 0.1;
      return { hip: V(0, 4.25, -1.5), bend: -0.1, feet: [1, -1].map(s => V(s * 0.6, 2.95, -2.75)), knees: [1, -1].map(s => V(s * 0.6, 0.4, -1)), free: [0.4, 0.4], hands: [1, -1].map(s => V(s * 0.95, 7.2 + beat * s, -1.5)) };
    },
  },
  { // Side saddle: both legs hanging down one side, as if it were a bench
    ground(t, side) {
      const beat = Math.sin(t * 4) * 0.16;
      return {
        hip: V(side * 0.3, 2.42, -1.1), bend: 0.5, tip: side * 0.1, twist: side * 0.42, turn: side * 0.95, rock: -side * 0.1,
        feet: [V(side * 1.38, 0.85 + beat, -1.25 + side * 0.36), V(side * 1.38, 0.85 - beat, -1.25 - side * 0.36)], knees: [V(side, 0.5, -0.3 + side * 0.15), V(side, 0.5, -0.3 - side * 0.15)], free: [0, 0], over: swap(side, 0, 1),
      };
    },
    // Nac-nac: one leg over the back of the seat and kicked out behind him, looking back at it
    air(t, side) {
      return {
        hip: V(side * 0.75, 2.75, -0.95), bend: 0.7, tip: side * 0.32, twist: side * 0.45,
        feet: swap(side, V(side * 0.62, 0.25, -1.5), V(side * 2.1, 2.1, 0.75)), knees: swap(side, V(side * 0.8, 0.2, -0.9), V(side * 0.8, 0.3, -0.5)), free: swap(side, 1, 0), over: swap(side, 0, 1),
      };
    },
  },
  { // Lay back: flat out along the rear fender, arms wherever the wind takes them
    ground: (t, side, { ride }) => ({ hip: V(0, 2.32, -1.25), bend: -1.2 + clamp(ride.rel, 0, 1.2) * 0.5, arms: [0, 0], knees: [1, -1].map(s => V(s * 0.9, 0.6, -1)), head: 0.3 }),
    // Rock solid: a Superman who has let go of the bars as well
    air(t) {
      const kick = Math.sin(t * 7) * 0.1;
      return { hip: V(0, 3.6, -0.5), bend: 1.45, feet: [V(0.35, 3.45 + kick, 1.8), V(-0.35, 3.45 - kick, 1.8)], knees: [V(0.3, -1, 0.2), V(-0.3, -1, 0.2)], free: [0, 0], head: 0.7, hands: [1, -1].map(s => V(s * 2, 4 - kick * s, -1.9)) };
    },
  },
  { // Knee ride: one knee down on the seat with that shin laid along it, the other leg standing straight on its peg
    ground(t, side) {
      const breath = Math.sin(t * 2.4) * 0.04;
      return {
        hip: V(-side * 0.24, 2.92 + breath, -1.6), bend: 0.62, tip: side * 0.06, twist: -side * 0.08, rock: side * 0.03,
        feet: swap(side, V(side * 0.1, 2.03, 0.66), V(-side * 0.58, 0.16, -1.55)), knees: swap(side, V(side * 0.05, -1, 0.15), V(-side * 0.35, 0.2, -1)), free: [1, 1],
      };
    },
    // Arabesque: the knee stays on the seat, the other leg goes out long behind him and that arm up
    air(t, side) {
      const beat = Math.sin(t * 6) * 0.08;
      return {
        hip: V(-side * 0.1, 3, -1.5), bend: 1.05, tip: side * 0.1, twist: -side * 0.2, turn: -side * 0.2,
        feet: swap(side, V(side * 0.12, 2.05, 0.6), V(-side * 0.75, 3.75 + beat, 0.95)), knees: swap(side, V(side * 0.05, -1, 0.15), V(-side * 0.5, -1, 0.2)), free: swap(side, 1, 0.1),
        hands: swap(side, null, V(-side * 1.5, 5.1 + beat, -2.6)), head: 0.35,
      };
    },
  },
  { // Crowd wave: sat up tall with one arm over his head, waving at whoever is watching
    ground(t, side) { const beat = Math.sin(t * 8); return { hip: V(0, 2.5, -1.3), bend: 0.3, twist: -side * 0.18, hands: swap(side, V(side * (1.05 + beat * 0.55), 6.1 - Math.abs(beat) * 0.15, -1.1), null), head: -0.1 }; },
    // Bar spin: knees on the seat hold the bike while the bars go round
    air: () => ({ hip: V(0, 2.75, -1.1), bend: 0.34, feet: [1, -1].map(s => V(s * 0.5, 0.3, -1.45)), knees: [1, -1].map(s => V(s * 0.16, 0.5, -1)), free: [1, 1], hands: [1, -1].map(s => V(s * 1.15, 4.35, -2.2)), head: 0.35 }),
  },
  { // Heel drag: both feet off the back, heels skating along the road
    ground(t, side, { ride }) {
      const a = clamp(ride.rel, 0, 1.15), skip = Math.abs(Math.sin(t * 17)) * 0.05, z = 1.35 - a * 0.25, y = (-0.92 + z * Math.sin(a)) / Math.cos(a) + skip;
      return { hip: V(0, 1.95, -0.62), bend: 0.72, feet: [1, -1].map(s => V(s * 0.72, y, z)), knees: [1, -1].map(s => V(s * 0.5, 0.9, -0.6)), free: [0, 0], head: -0.2 };
    },
    // Tail whip: he stays with the bars, feet tucked up out of the way, and the bike goes round under him
    air: () => ({ hip: V(0, 3.75, -1.25), bend: 0.72, feet: [1, -1].map(s => V(s * 0.38, 2.55, -1.05)), knees: [1, -1].map(s => V(s * 0.55, 0.9, -1)), free: [0, 0], head: 0.4 }),
  },
  { ground: (t, side) => made(t, side), air: (t, side) => made(t, side) },
];

const ROUND = [0, 6]; // the ones where a leg has to come all the way round the back take a little longer
export class Body {
  constructor() {
    this.surge = new Spring(8, 0.42); // chest thrown back by the motor, forward by the brakes
    this.tip = new Spring(8, 0.75); // shoulders left behind as the bike swings under him
    this.hips = new Spring(9, 0.8);
    this.bob = new Spring(13, 0.38); // legs and spine giving over bumps and landings
    this.nod = new Spring(10, 0.35);
    this.pushed = 0;
    this.rock = 0; // extra lean of the bike, to balance him hanging off it
    this.speed = 0;
    this.weights = POSES.map((_, i) => ({ ground: new Spring(ROUND.includes(i) ? 8 : 10.5, 0.88), air: new Spring(i === 6 ? 9 : 11.5, 0.92) }));
  }
  land(hard) { this.bob.v -= Math.min(hard, 9) * 0.62; this.nod.v += Math.min(hard, 9) * 0.55; }
  // o: { ride, crouch, slide, sink, tricks: [{ on, air, t, side }], grips, clock, road, fit }
  step(o, dt) {
    const { ride, tricks, fit } = o, lean = ride.lean, push = clamp((ride.speed - this.speed) / Math.max(dt, 1e-3), -90, 60);
    this.speed = ride.speed;
    this.pushed += (push - this.pushed) * Math.min(1, dt * 14);
    const surge = this.surge.step(clamp(-this.pushed * 0.0075, -0.22, 0.42), dt);
    // The bike does the swerving: his hips go with it, his shoulders stay over the road.
    const tip = this.tip.step(-lean * 0.62, dt), hips = this.hips.step(-lean * 0.3, dt);
    const bob = clamp(this.bob.step(clamp(-this.pushed * 0.0012, -0.05, 0.05), dt), -0.5, 0.3), nod = this.nod.step(0, dt);
    const busy = Math.min(1, ride.speed / 30);
    const p = {
      hip: V(hips, 2.18 + fit.seat[0] - o.sink + bob + Math.sin(o.clock * 23) * 0.008 * busy, -1.5 + fit.seat[1] + o.slide - surge * 0.35),
      bend: o.crouch + surge - bob * 0.55, tip: tip + Math.sin(o.clock * 1.7) * 0.02, twist: lean * 0.3, turn: 0,
      feet: PEGS.map((f, i) => { const at = fitted(f.clone(), fit), k = i ? -1 : 1; at.x += (fit.wide || 0) * k; if (o.crank) { at.y += Math.sin(o.crank.at) * o.crank.long * k; at.z -= Math.cos(o.crank.at) * o.crank.long * k; } return at; }), hands: o.grips.map(g => g.clone()),
      // The knee on the inside of a swerve opens, the other grips the bike.
      knees: [1, -1].map(s => V(s * (0.45 + (fit.wide || 0) + clamp(lean * s, -0.35, 1) * 1.5), 0.35, -1)),
      free: [1, 1], arms: [1, 1], open: [0, 0], head: 0, trunk: null,
    };
    let most = 0;
    this.rock = 0;
    this.short = 9; // how far his hand is from the road
    tricks.forEach((k, i) => {
      for (const kind of ['ground', 'air']) {
        const spring = this.weights[i][kind], w = clamp(spring.step(k.on && k.air === (kind === 'air') ? 1 : 0, dt), 0, 1.06);
        if (w < 0.004) continue;
        const g = POSES[i][kind](k.t, k.side, o);
        if (!g.trunk) for (const v of [g.hip, ...g.feet || [], ...g.hands || []]) if (v) fitted(v, fit);
        most = Math.max(most, w);
        this.rock += (g.rock || 0) * w;
        p.hip.lerp(g.hip.clone().add(V(hips * 0.6, bob - o.sink * 0.5, 0)), w);
        if (g.trunk) { p.trunk = { ...g.trunk, w: Math.min(1, w) }; this.short = g.short + Math.max(0, 0.9 - w) * 2; }
        else {
          p.bend += (g.bend + surge * 0.7 - p.bend) * w;
          p.tip += (tip * 0.7 + (g.tip || 0) - p.tip) * w;
          p.twist += ((g.twist || 0) - p.twist) * w;
        }
        p.turn += ((g.turn || 0) - p.turn) * w;
        p.head += ((g.head || 0) - p.head) * w;
        [0, 1].forEach(j => {
          if (g.arms && k.on && w > 0.2) p.arms[j] = g.arms[j]; // lets go once he has begun to sit up, and takes hold again at once
          if (g.hands?.[j]) {
            p.hands[j].lerp(g.hands[j], Math.min(1, w)).x += (j ? -1 : 1) * Math.sin(Math.min(1, w) * Math.PI) * 0.6; // round the bike and not through it
            p.open[j] = w;
          }
          if (g.knees && !g.feet) p.knees[j].lerp(g.knees[j], w);
          if (g.feet) {
            // Feet lift clear on the way out and back rather than cutting through the bike.
            p.feet[j].lerp(g.feet[j], w);
            const swing = Math.sin(Math.min(1, w) * Math.PI);
            if (g.over?.[j]) p.feet[j].add(V(0, 2.2 * swing, 1.3 * swing)); // round behind the seat
            else if (!g.free[j]) p.feet[j].x += (j ? -1 : 1) * swing * 0.45;
            p.knees[j].lerp(g.knees[j], w);
            p.free[j] += (g.free[j] - p.free[j]) * Math.min(1, w * 1.6);
          }
        });
      }
    });
    this.most = most;
    const hung = p.trunk?.w || 0, side = hung && Math.sign(p.trunk.along.x);
    // He looks where he is going, and hanging off the side he holds his head up to do it.
    this.head = { pitch: p.head + clamp(nod, -0.3, 0.3), yaw: clamp(-lean * 0.45, -0.9, 0.9), roll: lean * 0.3 * (1 - hung) + side * 0.62 * hung, hung };
    return p;
  }
  amount(i, air) { return this.weights[i][air ? 'air' : 'ground'].x; }
}
