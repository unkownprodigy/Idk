// Crash physics: rigid bodies with contact impulses and friction, and a jointed ragdoll.
import * as THREE from 'three';
import { HALF, RADIUS, EDGE } from './track.js';
import { PHYSICS, UNITS } from './config.js';

const G = PHYSICS.gravity * UNITS, STEP = 1 / 240;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// How far a point is past the guardrail, with the direction back to the road in `out`.
function pastRail(p, out) {
  const cz = Math.max(-HALF, Math.min(HALF, p.z)), dx = p.x, dz = p.z - cz, r = Math.hypot(dx, dz) || 1;
  const off = r - RADIUS, side = Math.sign(off);
  out.set(-dx / r * side, 0, -dz / r * side);
  return p.y < 3 ? Math.abs(off) - (EDGE + 1.6) : -1;
}

const r = V(), v = V(), t = V(), c = V(), n = V(), UP = V(0, 1, 0), q = new THREE.Quaternion();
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
        const deep = -(o.position.y + r.y);
        if (deep > 0) lift = Math.max(lift, this.push(UP, deep));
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
const LIMITS = [...pair('shoulder', 'hand').map(p => [...p, 0.7]), ...pair('hip', 'ankle').map(p => [...p, 1]), ['kneeR', 'kneeL', 0.45], ['ankleR', 'ankleL', 0.4], ['head', 'pelvis', 1.7], ['kneeR', 'neck', 1.1], ['kneeL', 'neck', 1.1], ['handR', 'handL', 0.3]];

export class Ragdoll {
  constructor(joints, velocityAt) {
    this.now = joints;
    this.old = {};
    for (const k of JOINTS) this.old[k] = joints[k].clone().addScaledVector(velocityAt(joints[k]), -STEP);
    this.rods = RODS.map(([a, b]) => [joints[a], joints[b], joints[a].distanceTo(joints[b])]);
    this.limits = LIMITS.map(([a, b, d]) => [joints[a], joints[b], d]);
    this.spare = 0;
    this.hit = 0;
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
      for (let i = 0; i < 6; i++) {
        for (const [a, b, d] of this.rods) this.hold(a, b, d, 0.5);
        for (const [a, b, d] of this.limits) if (a.distanceToSquared(b) < d * d) this.hold(a, b, d, 0.2);
      }
      for (const k of JOINTS) {
        const p = this.now[k], o = this.old[k], thick = THICK[k] || 0.17, deep = thick - p.y;
        if (deep > 0) {
          const fall = Math.max(0, o.y - p.y) / STEP;
          this.hit = Math.max(this.hit, fall);
          p.y = thick;
          o.y = thick - Math.max(0, fall - 4) * 0.15 * STEP; // a little bounce
          // Sliding friction: in proportion to how hard the joint is pressed down.
          v.subVectors(p, o).setY(0);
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
