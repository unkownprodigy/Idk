// How he moves on the bike: springs for his weight, and the shapes of the tricks.
// Everything is in the bike's own space: forward is -z, right is +x, up is +y.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const PEGS = [V(0.56, 0.16, -1.55), V(-0.56, 0.16, -1.55)];

// A weight on a spring: follows `to`, late, and swings past it.
class Spring {
  constructor(speed, damping, x = 0) { Object.assign(this, { speed, damping, x, v: 0 }); }
  step(to, dt) {
    const w = this.speed, n = Math.max(1, Math.ceil(dt / 0.006)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += (w * w * (to - this.x) - 2 * this.damping * w * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
}

// w: how far into the trick he is, 0..1. t: seconds into it. side: 1 right, -1 left, the limb that does the work.
// Each returns any of: hip, bend, tip, twist, feet, hands, knees, loose (feet that dangle).
const swap = (side, moving, other) => side > 0 ? [moving, other] : [other, moving];
export const KNOCK = 2.5; // knee knocks a second
export const POSES = [
  { // Knee knocks: up off the seat, knees swinging wide and clapping together over the tank
    ground(t) {
      const apart = Math.abs(Math.sin(t * KNOCK * Math.PI)) ** 0.8;
      return {
        hip: V(0, 2.72 + apart * 0.1, -1.2), bend: 0.5, feet: [1, -1].map(s => V(s * (0.6 + apart * 0.35), 1.3 + apart * 0.2, -2.15)),
        knees: [1, -1].map(s => V(s * (-0.12 + apart * 1.5), 1, -0.6)), free: [0, 0],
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
  { // One hand: sat right back, waving to the pavement
    ground(t, side) {
      const wave = Math.sin(t * 8.5) * 0.28;
      return { hip: V(0, 2.2, -1.05), bend: 0.3, tip: side * 0.12, twist: side * 0.4, hand: V(side * (1.45 + wave * 0.5), 4.55 - Math.abs(wave) * 0.4, -0.75) };
    },
    // Superman: stretched out flat behind the bars
    air(t) {
      const kick = Math.sin(t * 7) * 0.1;
      return { hip: V(0, 3.45, -0.2), bend: 1.36, feet: [V(0.3, 3.3 + kick, 2.1), V(-0.3, 3.3 - kick, 2.1)], knees: [V(0.3, -1, 0.2), V(-0.3, -1, 0.2)], free: [0, 0], head: 0.7 };
    },
  },
];

export class Body {
  constructor() {
    this.surge = new Spring(8, 0.42); // chest thrown back by the motor, forward by the brakes
    this.tip = new Spring(11, 0.5); // shoulders left behind as the bike swings under him
    this.hips = new Spring(13, 0.6);
    this.bob = new Spring(13, 0.38); // legs and spine giving over bumps and landings
    this.nod = new Spring(10, 0.35);
    this.pushed = 0;
    this.speed = 0;
    this.weights = POSES.map(() => ({ ground: new Spring(13, 0.82), air: new Spring(13, 0.9) }));
  }
  land(hard) { this.bob.v -= Math.min(hard, 9) * 0.62; this.nod.v += Math.min(hard, 9) * 0.55; }
  // o: { ride, weight, crouch, slide, sink, tricks: [{ on, air, t, side }], grips, clock }
  step(o, dt) {
    const { ride, tricks } = o, lean = ride.lean, push = clamp((ride.speed - this.speed) / Math.max(dt, 1e-3), -90, 60);
    this.speed = ride.speed;
    this.pushed += (push - this.pushed) * Math.min(1, dt * 14);
    const surge = this.surge.step(clamp(-this.pushed * 0.0075, -0.22, 0.42), dt);
    // The bike does the swerving: his hips go with it, his shoulders stay over the road.
    const tip = this.tip.step(-lean * 0.62, dt), hips = this.hips.step(-lean * 0.3, dt);
    const bob = clamp(this.bob.step(clamp(-this.pushed * 0.0012, -0.05, 0.05), dt), -0.5, 0.3), nod = this.nod.step(0, dt);
    const busy = Math.min(1, ride.speed / 30);
    const p = {
      hip: V(hips, 2.18 - o.sink + bob + Math.sin(o.clock * 23) * 0.008 * busy, -1.5 + o.slide - surge * 0.35),
      bend: o.crouch + surge - bob * 0.55, tip: tip + Math.sin(o.clock * 1.7) * 0.02, twist: lean * 0.3,
      feet: PEGS.map(f => f.clone()), hands: o.grips.map(g => g.clone()),
      // The knee on the inside of a swerve opens, the other grips the bike.
      knees: [1, -1].map(s => V(s * (0.45 + clamp(lean * s, -0.35, 1) * 1.5), 0.35, -1)),
      free: [1, 1], head: 0,
    };
    let most = 0;
    tricks.forEach((k, i) => {
      for (const kind of ['ground', 'air']) {
        const spring = this.weights[i][kind], w = clamp(spring.step(k.on && k.air === (kind === 'air') ? 1 : 0, dt), 0, 1.06);
        if (w < 0.004) continue;
        const g = POSES[i][kind](k.t, k.side);
        most = Math.max(most, w);
        p.hip.lerp(g.hip.clone().add(V(hips * 0.6, bob - o.sink * 0.5, 0)), w);
        p.bend += (g.bend + surge * 0.7 - p.bend) * w;
        p.tip += (tip * 0.7 + (g.tip || 0) - p.tip) * w;
        p.twist += ((g.twist || 0) - p.twist) * w;
        p.head += ((g.head || 0) - p.head) * w;
        [0, 1].forEach(j => {
          if (g.feet) {
            // Feet lift clear on the way out and back rather than cutting through the bike.
            p.feet[j].lerp(g.feet[j], w);
            if (!g.free[j]) p.feet[j].x += (j ? -1 : 1) * Math.sin(Math.min(1, w) * Math.PI) * 0.45;
            p.knees[j].lerp(g.knees[j], w);
            p.free[j] += (g.free[j] - p.free[j]) * Math.min(1, w * 1.6);
          }
        });
        if (g.hand) p.hands[k.side > 0 ? 0 : 1].lerp(g.hand, w);
      }
    });
    this.most = most;
    this.head = { pitch: p.head + clamp(nod, -0.3, 0.3), yaw: -lean * 0.45, roll: lean * 0.3 };
    return p;
  }
  amount(i, air) { return this.weights[i][air ? 'air' : 'ground'].x; }
}
