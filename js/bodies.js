// Crash physics: rigid bodies with contact impulses and friction, and a jointed ragdoll.
import * as THREE from 'three';
import { EDGE, locate, ground, place } from './track.js';
import { TUNNEL } from './ramps.js';
import { PHYSICS, UNITS } from './config.js';
import * as land from './land.js';

const G = PHYSICS.gravity * UNITS, STEP = 1 / 240;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let open = false; // in the open world the ground has hills
export const setOpen = on => { open = on; };
let level = null; // on foot he can be on a roof or in a room: then this says how high the ground is
export const setFloor = f => { level = f; };

// How far a point is into the tunnel's wall, with the direction back to the road in `out`. Everywhere else the land goes on.
function pastRail(p, out) {
  if (level || land.away() || p.y > 24) return -1;
  const at = locate(p.x, p.z); if (at.d < TUNNEL.from || at.d > TUNNEL.to || Math.abs(at.x) > EDGE + 8) return -1;
  const yaw = place(at.d).yaw, side = Math.sign(at.x); out.set(-side * Math.cos(yaw), 0, side * Math.sin(yaw));
  return Math.abs(at.x) - (EDGE + 1.6);
}

// Depth of a point below the road or a ramp, in units, with the ground's normal in `out`.
const flat = { h: 0, k: 0, b: 0 };
let ramps = true; // set false while nothing is near one
function underGround(p, out) {
  out.set(0, 1, 0);
  if (level) return level(p.x, p.z, p.y) - p.y;
  if (open || Math.abs(locate(p.x, p.z).x) > EDGE) {
    const h = land.height(p.x, p.z), deep = h - p.y;
    if (land.rampAt(p.x, p.z, flat) && flat.h * UNITS > h && flat.h * UNITS - p.y < 2.2) { const c = 1 / Math.hypot(1, flat.k); out.set(Math.sin(flat.yaw) * flat.k * c, c, Math.cos(flat.yaw) * flat.k * c); return (flat.h * UNITS - p.y) * c; }
    if (deep > -0.6) out.set(h - land.height(p.x + 1, p.z), 1, h - land.height(p.x, p.z + 1)).normalize();
    return deep * out.y;
  }
  if (!ramps || p.y > 26) return -p.y;
  const at = locate(p.x, p.z);
  ground(at.d, at.x, flat);
  if (!flat.h) return -p.y;
  const deep = flat.h * UNITS - p.y;
  if (deep > 2.2) return -p.y; // came in from the side: inside the frame
  const yaw = place(at.d).yaw, c = 1 / Math.hypot(1, flat.k), s = flat.k * c;
  out.set(Math.sin(yaw) * s, c, Math.cos(yaw) * s);
  return deep * c;
}

const r = V(), v = V(), t = V(), c = V(), n = V(), up = V(), at = V(), q = new THREE.Quaternion();
export class Rigid {
  // points: extremities relative to the centre of mass. gyration: radius of gyration.
  constructor(object, points, velocity, turning, gyration, friction = 0.55, bounce = 0.25) {
    Object.assign(this, { object, points, velocity, turning, k2: gyration * gyration, friction, bounce, spare: 0, hit: 0 });
  }
  push(normal, depth) { // impulse at contact offset r
    v.crossVectors(this.turning, r).add(this.velocity);
    const into = v.dot(normal);
    if (into < 0) {
      c.crossVectors(r, normal);
      const j = -(1 + (into < -3 ? this.bounce : 0)) * into / (1 + c.lengthSq() / this.k2);
      this.velocity.addScaledVector(normal, j);
      this.turning.addScaledVector(c, j / this.k2);
      this.hit = Math.max(this.hit, -into);
      t.copy(v).addScaledVector(normal, -into);
      const slide = t.length();
      if (slide > 1e-3) {
        t.divideScalar(-slide);
        c.crossVectors(r, t);
        const f = Math.min(this.friction * j, slide / (1 + c.lengthSq() / this.k2));
        this.velocity.addScaledVector(t, f);
        this.turning.addScaledVector(c, f / this.k2);
      }
    }
    return depth;
  }
  step(dt) {
    const o = this.object;
    this.hit = 0;
    for (this.spare += dt; this.spare >= STEP; this.spare -= STEP) {
      this.velocity.y -= G * STEP;
      o.position.addScaledVector(this.velocity, STEP);
      const w = this.turning.length();
      if (w > 14) this.turning.multiplyScalar(14 / w);
      if (w > 1e-3) o.quaternion.premultiply(q.setFromAxisAngle(t.copy(this.turning).divideScalar(w), Math.min(w, 14) * STEP)).normalize();
      let lift = 0, back = 0;
      const wall = V();
      for (const p of this.points) {
        r.copy(p).applyQuaternion(o.quaternion);
        const deep = underGround(at.copy(o.position).add(r), up);
        if (deep > 0) lift = Math.max(lift, this.push(up, deep));
        const past = pastRail(c.copy(o.position).add(r), n);
        if (past > 0) { if (past > back) { back = past; wall.copy(n); } this.push(n, past); }
      }
      o.position.y += lift * 0.5;
      o.position.addScaledVector(wall, back * 0.5);
      if (lift) this.turning.multiplyScalar(1 - 0.8 * STEP);
    }
  }
}

// Joints: pelvis neck head, then right/left shoulder elbow hand hip knee ankle.
export const JOINTS = ['pelvis', 'neck', 'head', 'shoulderR', 'shoulderL', 'elbowR', 'elbowL', 'handR', 'handL', 'hipR', 'hipL', 'kneeR', 'kneeL', 'ankleR', 'ankleL'];
const THICK = { pelvis: 0.42, neck: 0.3, head: 0.45, ankleR: 0.24, ankleL: 0.24, hipR: 0.3, hipL: 0.3, shoulderR: 0.25, shoulderL: 0.25 };
const pair = (a, b) => [[a + 'R', b + 'R'], [a + 'L', b + 'L']];
const RODS = [['pelvis', 'neck'], ['neck', 'head'], ['shoulderR', 'shoulderL'], ['hipR', 'hipL'], ['pelvis', 'hipR'], ['pelvis', 'hipL'],
  ...pair('shoulder', 'elbow'), ...pair('elbow', 'hand'), ...pair('hip', 'knee'), ...pair('knee', 'ankle'),
  ...['neck', 'pelvis', 'head'].flatMap(a => [[a, 'shoulderR'], [a, 'shoulderL']]), ['neck', 'hipR'], ['neck', 'hipL'], ['shoulderR', 'hipL'], ['shoulderL', 'hipR']];
// Joints that may fold, but not all the way: [a, b, least distance].
const LIMITS = [...pair('shoulder', 'hand').map(p => [...p, 0.7]), ...pair('hip', 'ankle').map(p => [...p, 1]), ['kneeR', 'kneeL', 0.36], ['ankleR', 'ankleL', 0.4], ['head', 'pelvis', 1.7], ['kneeR', 'neck', 1.1], ['kneeL', 'neck', 1.1], ['handR', 'handL', 0.3]];

// How strongly each joint is pulled to the riding pose: [holding firm, hanging loose], radians/second.
const both = (k, v) => ({ [k + 'R']: v, [k + 'L']: v });
const ARMS = ['R', 'L'].map(s => ['shoulder', 'elbow', 'hand'].map(k => k + s)), ARM_OF = { elbowR: 0, handR: 0, elbowL: 1, handL: 1 };
// A loose arm: how hard moving air pushes on it, per unit; how soon it stops swinging by itself, 1/s; and seconds to take hold of the bars again.
const AIR = { elbow: 0.0027, hand: 0.004 }, SWING = 1.1, GRAB = 0.24;
const MUSCLE = { pelvis: [34, 3], neck: [22, 2.5], head: [20, 2], ...both('shoulder', [22, 2.5]), ...both('elbow', [18, 2]), ...both('hand', [60, 60]), ...both('hip', [34, 3]), ...both('knee', [30, 3]), ...both('ankle', [40, 3]) };

export class Ragdoll {
  constructor(joints) {
    this.now = joints;
    this.old = {};
    this.goal = {};
    for (const k of JOINTS) { this.old[k] = joints[k].clone(); this.goal[k] = joints[k].clone(); }
    this.sub = STEP;
    this.feet = [1, 1]; // right and left. 1: held where the pose puts it, 0: kicked loose
    this.grab = [1, 1]; // the same for his hands. From 0 to 1 he is reaching for the bars again
    this.from = [V(), V()]; // where from
    this.time = 0;
    this.rods = RODS.map(([a, b]) => [joints[a], joints[b], joints[a].distanceTo(joints[b])]);
    this.limits = LIMITS.map(([a, b, d]) => [joints[a], joints[b], d]);
    this.spare = 0;
    this.hit = 0;
  }
  // Riding: the same ragdoll, hanging on. Hands stay on the grips and muscles pull every other
  // joint towards the pose; the looser he is (0..1), the more he is just thrown about.
  // feet: how firmly each foot is planted, right then left. arms: 1 holding on, 0 let go, to hang from the shoulder.
  ride(dt, pose, loose, feet, arms = [1, 1]) {
    if (dt <= 0) return;
    const { now, old, goal } = this, n = Math.max(1, Math.round(dt / STEP)), sub = dt / n, jump = now.pelvis.distanceTo(pose.pelvis) > 9;
    for (const k of JOINTS) {
      if (jump) { now[k].copy(pose[k]); goal[k].copy(pose[k]); old[k].copy(pose[k]); } // put somewhere new
      else old[k].sub(now[k]).multiplyScalar(sub / this.sub).add(now[k]);
      c.copy(pose[k]).sub(goal[k]).divideScalar(n);
      (this.move ||= {})[k] = (this.move[k] || V()).copy(c);
    }
    this.sub = sub;
    const held = this.feet = this.feet.map((f, i) => f + clamp(feet[i] - f, -dt * 9, dt * 5));
    const slack = 1 - loose, ease = 0.65 - loose * 0.5, grab = this.grab = this.grab.map((g, i) => arms[i] ? Math.min(1, g + dt / GRAB) : 0);
    for (let i = 0; i < n; i++) {
      this.time += sub;
      for (const k of JOINTS) {
        const p = now[k], o = old[k], [firm, limp] = MUSCLE[k], w = limp + (firm - limp) * slack * slack, a = w * w * sub * sub, b = Math.min(1, 2 * ease * w * sub);
        goal[k].add(this.move[k]);
        t.copy(p);
        v.subVectors(p, o);
        if (grab[ARM_OF[k]] === 0) this.blow(k, sub);
        else {
          v.lerp(this.move[k], b).addScaledVector(c.subVectors(goal[k], p), a);
          v.y -= G * loose * sub * sub;
        }
        const far = v.length();
        if (far > 260 * sub) v.multiplyScalar(260 * sub / far);
        p.add(v);
        o.copy(t);
      }
      for (let j = 0; j < 8; j++) {
        if (j < 7) {
          now.ankleR.lerp(goal.ankleR, held[0] * held[0]);
          now.ankleL.lerp(goal.ankleL, held[1] * held[1]);
        }
        ARMS.forEach(([, , hand], m) => {
          if (grab[m]) now[hand].copy(goal[hand]).addScaledVector(this.from[m], 1 - grab[m] * grab[m] * (3 - 2 * grab[m]));
          else this.dangle(m);
        });
        if (j < 7) this.joint();
      }
    }
    for (const k of JOINTS) goal[k].copy(pose[k]);
    ARMS.forEach(([, , hand], m) => { if (!grab[m]) this.from[m].subVectors(now[hand], pose[hand]); });
  }
  // One step of an arm nothing holds but its shoulder, in `v`: its own weight, and the air he rides into, which is never still.
  blow(k, sub) {
    const m = ARM_OF[k], s = this.time, turn = m * 2.6 + 0.4, speed = v.length() / sub || 1e-6;
    const gust = 1 + (11 * Math.sin(s * 4.7 + turn) + 7 * Math.sin(s * 10.9 + turn * 2.1) + 4 * Math.sin(s * 23 + turn)) / speed, across = (9 * Math.sin(s * 3.7 + turn * 1.7) + 7 * Math.sin(s * 8.9 + turn)) / speed;
    c.copy(v);
    v.lerp(this.move[ARMS[m][0]], Math.min(1, SWING * sub));
    const push = -AIR[k.slice(0, -1)] * speed * Math.hypot(gust, across) * sub; // for each unit he moves
    v.x += (c.x * gust - c.z * across) * push;
    v.y += c.y * gust * push - G * sub * sub;
    v.z += (c.z * gust + c.x * across) * push;
  }
  // Keeps a loose arm to what an arm can do: beside his body and not through it, and an elbow that only bends one way.
  dangle(m) {
    const { now } = this, s = m ? -1 : 1, [shoulder, elbow, hand] = ARMS[m].map(k => now[k]), right = n.subVectors(now.shoulderR, now.shoulderL).normalize();
    for (const [p, least] of [[elbow, 0.6], [hand, 0.68]]) {
      const out = r.subVectors(p, now.pelvis).dot(right) * s;
      if (out < least) p.addScaledVector(right, (least - out) * s);
    }
    const behind = at.subVectors(hand, shoulder).cross(right).normalize(), short = 0.15 - r.subVectors(elbow, shoulder).dot(behind);
    if (short > 0) { elbow.addScaledVector(behind, short * 0.65); hand.addScaledVector(behind, short * -0.35); }
  }
  // Shoves a joint without changing its speed.
  shift(k, by) { this.now[k].add(by); this.old[k].add(by); }
  // Lets go: from here on he only has momentum. kick: an extra shove, units/second.
  release(kick) {
    for (const k of JOINTS) this.old[k].sub(this.now[k]).multiplyScalar(STEP / this.sub).addScaledVector(kick, -STEP).add(this.now[k]);
    this.sub = STEP;
    this.spare = 0;
  }
  joint() {
    for (const [a, b, d] of this.rods) this.hold(a, b, d, 0.5);
    for (const [a, b, d] of this.limits) if (a.distanceToSquared(b) < d * d) this.hold(a, b, d, 0.2);
  }
  step(dt) {
    this.hit = 0;
    for (this.spare += dt; this.spare >= STEP; this.spare -= STEP) {
      for (const k of JOINTS) {
        const p = this.now[k], o = this.old[k];
        t.copy(p);
        p.addScaledVector(v.subVectors(p, o), 0.9995).y -= G * STEP * STEP;
        o.copy(t);
      }
      for (let i = 0; i < 6; i++) this.joint();
      for (const k of JOINTS) {
        const p = this.now[k], o = this.old[k], thick = THICK[k] || 0.17, deep = thick + underGround(p, up);
        if (deep > 0) {
          const fall = Math.max(0, v.subVectors(o, p).dot(up)) / STEP;
          this.hit = Math.max(this.hit, fall);
          p.addScaledVector(up, deep);
          o.addScaledVector(up, v.subVectors(p, o).dot(up) - Math.max(0, fall - 4) * 0.3 * STEP); // he bounces
          // Sliding friction: in proportion to how hard the joint is pressed down.
          v.subVectors(p, o);
          v.addScaledVector(up, -v.dot(up));
          const slide = v.length();
          if (slide > 1e-6) o.addScaledVector(v, Math.min(1, (deep * 0.6 + G * STEP * STEP * 0.6) / slide));
        }
        const past = pastRail(p, n) + thick;
        if (past > 0 && p.y < 3) { p.addScaledVector(n, past); o.lerp(p, 0.3); }
      }
    }
  }
  hold(a, b, d, share) {
    v.subVectors(b, a);
    const l = v.length() || 1e-6;
    v.multiplyScalar((l - d) / l * share);
    a.add(v);
    b.sub(v);
  }
}
