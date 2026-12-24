// Crash physics: rigid bodies with contact impulses and friction, and a jointed ragdoll.
import * as THREE from 'three';
import { HALF, RADIUS, EDGE, locate, ground, place } from './track.js';
import { PHYSICS, UNITS } from './config.js';
import * as land from './land.js';

const G = PHYSICS.gravity * UNITS, STEP = 1 / 240;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let open = false; // in the open world the ground has hills, and only the outer guardrail
export const setOpen = on => { open = on; };

// How far a point is past the guardrail, with the direction back to the road in `out`.
function pastRail(p, out) {
  const cz = Math.max(-HALF, Math.min(HALF, p.z)), dx = p.x, dz = p.z - cz, r = Math.hypot(dx, dz) || 1;
  const off = r - RADIUS, side = Math.sign(off);
  out.set(-dx / r * side, 0, -dz / r * side);
  return p.y < 3 && !(open && off < 0) ? Math.abs(off) - (EDGE + 1.6) : -1;
}

// Depth of a point below the road or a ramp, in units, with the ground's normal in `out`.
const flat = { h: 0, k: 0, b: 0 };
let ramps = true; // set false while nothing is near one
function underGround(p, out) {
  out.set(0, 1, 0);
  if (open) {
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
const MUSCLE = { pelvis: [34, 3], neck: [22, 2.5], head: [20, 2], ...both('shoulder', [22, 2.5]), ...both('elbow', [18, 2]), ...both('hand', [60, 60]), ...both('hip', [34, 3]), ...both('knee', [30, 3]), ...both('ankle', [40, 3]) };

export class Ragdoll {
  constructor(joints) {
    this.now = joints;
    this.old = {};
    this.goal = {};
    for (const k of JOINTS) { this.old[k] = joints[k].clone(); this.goal[k] = joints[k].clone(); }
    this.sub = STEP;
    this.feet = [1, 1]; // right and left. 1: held where the pose puts it, 0: kicked loose
    this.rods = RODS.map(([a, b]) => [joints[a], joints[b], joints[a].distanceTo(joints[b])]);
    this.limits = LIMITS.map(([a, b, d]) => [joints[a], joints[b], d]);
    this.spare = 0;
    this.hit = 0;
  }
  // Riding: the same ragdoll, hanging on. Hands stay on the grips and muscles pull every other
  // joint towards the pose; the looser he is (0..1), the more he is just thrown about.
  // feet: how firmly each foot is planted, right then left.
  ride(dt, pose, loose, feet) {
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
    const slack = 1 - loose, ease = 0.65 - loose * 0.5;
    for (let i = 0; i < n; i++) {
      for (const k of JOINTS) {
        const p = now[k], o = old[k], [firm, limp] = MUSCLE[k], w = limp + (firm - limp) * slack * slack, a = w * w * sub * sub, b = Math.min(1, 2 * ease * w * sub);
        goal[k].add(this.move[k]);
        t.copy(p);
        v.subVectors(p, o);
        v.lerp(this.move[k], b).addScaledVector(c.subVectors(goal[k], p), a);
        v.y -= G * loose * sub * sub;
        const far = v.length();
        if (far > 260 * sub) v.multiplyScalar(260 * sub / far);
        p.add(v);
        o.copy(t);
      }
      for (let j = 0; j < 7; j++) {
        now.handR.copy(goal.handR); now.handL.copy(goal.handL);
        now.ankleR.lerp(goal.ankleR, held[0] * held[0]);
        now.ankleL.lerp(goal.ankleL, held[1] * held[1]);
        this.joint();
      }
      now.handR.copy(goal.handR); now.handL.copy(goal.handL);
    }
    for (const k of JOINTS) goal[k].copy(pose[k]);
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
