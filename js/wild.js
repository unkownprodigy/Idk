// What lives beside the road, and what lies on it: deer in the country, camels in the desert, pigeons in town, and the things each season brings.
import * as THREE from 'three';
import { Mesher, at, box, tube } from './mesher.js';
import { lit } from './night.js';
import { frame } from './track.js';
import * as land from './land.js';
import { grow } from './grow.js';
import { furry } from './actors.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2, turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const ball = (r, x, y, z) => new THREE.SphereGeometry(1, 16, 11).scale(...(Array.isArray(r) ? r : [r, r, r])).applyMatrix4(at(x, y, z));
const shape = make => { const m = new Mesher(); make(m); return m.geometry('a'); };
const coat = () => lit(furry(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })), 0, 0.25);
// A skin with small hard things on it.
const joined = (skin, make) => { const a = skin.toNonIndexed(), b = shape(make), g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const u = a.attributes[k].array, v = b.attributes[k].array, o = new Float32Array(u.length + v.length); o.set(u); o.set(v, u.length); g.setAttribute(k, new THREE.BufferAttribute(o, 3)); } return g; };
const both = list => list.flatMap(([a, b, r, s, c]) => [[a, b, r, s, c], [[-a[0], a[1], a[2]], [-b[0], b[1], b[2]], r, s, c]]);

// Bodies face -z and stand on y = 0. hip, shoulder: where the legs hang [x, y, z]; neck: where the head turns.
const DEER = () => {
  const C = '#8f6138', D = '#5e3f24', L = '#e0cba6', K = '#14100d', W = '#f1e9da';
  return { count: 5, run: 42, walk: 3, shy: 62, neck: [0, 3.0, -1.2], hip: [0.3, 2.6, 1.05], shoulder: [0.27, 2.55, -0.95], graze: 1.5,
    trunk: grow([[[0, 2.78, 0.95], [0, 2.72, -0.1], 0.5, 0.5, C], [[0, 2.72, -0.1], [0, 2.78, -0.95], 0.5, 0.47, C], [[0, 3.02, 0.9], [0, 3.06, -0.9], 0.27, 0.27, D], [[0, 2.42, 0.6], [0, 2.3, -0.8], 0.27, 0.33, L], [[0, 2.9, -1.0], [0, 3.1, -1.35], 0.38, 0.3, C], [[0, 2.72, 1.28], [0, 2.95, 1.3], 0.25, 0.2, W], [[0, 3.02, 1.42], [0, 2.72, 1.62], 0.1, 0.07, W],
      ...both([[[0.2, 2.85, 0.98], [0.3, 2.35, 1.0], 0.38, 0.27, C], [[0.2, 2.75, -0.9], [0.26, 2.3, -0.95], 0.31, 0.21, C]])], 0.085, 0.16),
    head: antlers => joined(grow([[[0, -0.1, 0.05], [0, 0.55, -0.42], 0.34, 0.24, C], [[0, 0.55, -0.42], [0, 1.15, -0.72], 0.24, 0.17, C], [[0, -0.15, -0.2], [0, 0.95, -0.82], 0.2, 0.1, L], [[0, 1.3, -0.72], [0, 1.26, -0.98], 0.2, 0.17, C], [[0, 1.2, -1.05], [0, 1.06, -1.48], 0.14, 0.085, C], [[0, 1.1, -1.05], [0, 1.0, -1.42], 0.08, 0.06, L], [[0, 1.08, -1.54], [0, 1.06, -1.56], 0.07, 0.06, K],
      ...both([[[0.16, 1.42, -0.66], [0.36, 1.58, -0.6], 0.06, 0.1, C], [[0.36, 1.58, -0.6], [0.56, 1.72, -0.58], 0.1, 0.025, D]])], 0.052, 0.085), m => { for (const s of [-1, 1]) { m.add('a', ball([0.03, 0.05, 0.055], s * 0.168, 1.31, -0.98), K); if (antlers) { const go = (l, r) => m.add('a', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.map(([x, y, z]) => new THREE.Vector3(x * s, y, z))), 14, r, 7), '#a98d66'); go([[0.1, 1.45, -0.75], [0.3, 1.8, -0.55], [0.6, 2.2, -0.55], [0.66, 2.65, -0.85], [0.5, 2.95, -1.1]], 0.045); go([[0.3, 1.8, -0.55], [0.3, 2.05, -0.85], [0.34, 2.2, -1.1]], 0.032); go([[0.6, 2.2, -0.55], [0.82, 2.45, -0.5], [0.9, 2.75, -0.6]], 0.032); } } }),
    leg: back => grow(back ? [[[0, 0.1, 0], [0, -0.55, -0.16], 0.28, 0.19, C], [[0, -0.55, -0.16], [0, -1.15, 0.24], 0.17, 0.085, C], [[0, -1.15, 0.24], [0, -2.1, 0.06], 0.085, 0.06, D], [[0, -2.1, 0.06], [0, -2.34, -0.06], 0.065, 0.06, D], [[0, -2.44, -0.07], [0, -2.5, -0.13], 0.085, 0.08, K]] : [[[0, 0.1, 0], [0, -0.55, 0.06], 0.2, 0.14, C], [[0, -0.55, 0.06], [0, -1.2, -0.02], 0.13, 0.08, C], [[0, -1.2, -0.02], [0, -2.1, 0], 0.085, 0.058, D], [[0, -2.1, 0], [0, -2.3, -0.08], 0.062, 0.058, D], [[0, -2.4, -0.09], [0, -2.46, -0.15], 0.085, 0.08, K]], 0.05, 0.06) };
};
const CAMEL = () => {
  const C = '#b88c57', D = '#8a6337', L = '#d2ad7a', K = '#241b14', R = '#9c2029';
  return { count: 4, run: 20, walk: 3.4, shy: 26, neck: [0, 4.9, -2.0], hip: [0.48, 4.5, 1.55], shoulder: [0.44, 4.45, -1.4], graze: 0.5,
    trunk: joined(grow([[[0, 4.95, 1.4], [0, 4.85, -0.2], 0.78, 0.95, C], [[0, 4.85, -0.2], [0, 4.85, -1.5], 0.95, 0.82, C], [[0, 5.55, 0.9], [0, 6.35, 0.1], 0.5, 0.36, C], [[0, 5.55, -0.7], [0, 6.35, 0.1], 0.55, 0.36, C], [[0, 6.5, 0.12], [0, 6.62, 0.1], 0.3, 0.2, D], [[0, 4.3, -1.3], [0, 4.1, -1.5], 0.42, 0.3, D], [[0, 4.9, -1.7], [0, 4.85, -2.2], 0.62, 0.46, C], [[0, 5.1, 2.1], [0, 4.1, 2.35], 0.14, 0.07, D], [[0, 4.0, 2.36], [0, 3.6, 2.36], 0.1, 0.14, K],
      ...both([[[0.3, 4.9, 1.5], [0.48, 4.1, 1.5], 0.6, 0.38, C], [[0.3, 4.8, -1.35], [0.45, 4.0, -1.4], 0.55, 0.34, C]])], 0.15, 0.3), m => { // a woven cloth over the back, in front of the hump
      m.add('a', new THREE.CylinderGeometry(1.03, 1.03, 1.0, 30, 1, true, -1.95, 3.9).rotateX(-Math.PI / 2).rotateY(Math.PI).scale(1, 1.06, 1).translate(0, 4.9, -0.95), R); for (const z of [-1.36, -1.2, -0.7, -0.54]) m.add('a', new THREE.TorusGeometry(1.045, 0.035, 6, 34, 3.9).rotateZ(-0.38).scale(1, 1.06, 1).translate(0, 4.9, z), ['#e3b23c', '#f0e6d2'][z * 10 & 1]); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) m.add('a', tube([s * 0.97, 4.5, -1.4 + i * 0.15], [s * 1.0, 4.15, -1.4 + i * 0.15], 0.03, 0.05, 6), i % 2 ? '#e3b23c' : '#1f4e79'); }),
    head: () => joined(grow([[[0, 0, 0.1], [0, -0.45, -0.85], 0.5, 0.4, C], [[0, -0.45, -0.85], [0, -0.1, -1.6], 0.4, 0.32, C], [[0, -0.1, -1.6], [0, 0.9, -2.0], 0.32, 0.25, C], [[0, 0.9, -2.0], [0, 1.95, -2.05], 0.25, 0.22, C], [[0, -0.75, -0.95], [0, -0.3, -1.7], 0.2, 0.16, D], [[0, 2.2, -2.05], [0, 2.22, -2.5], 0.28, 0.24, C], [[0, 2.15, -2.6], [0, 1.95, -3.1], 0.2, 0.17, C], [[0, 1.96, -3.15], [0, 1.88, -3.18], 0.16, 0.14, L], [[0, 1.85, -2.6], [0, 1.72, -3.0], 0.11, 0.1, L], [[0, 2.45, -2.1], [0, 2.42, -2.2], 0.16, 0.12, D], ...both([[[0.18, 2.4, -2.0], [0.34, 2.58, -1.95], 0.05, 0.08, D]])], 0.09, 0.14), m => { for (const s of [-1, 1]) m.add('a', ball([0.035, 0.06, 0.07], s * 0.245, 2.3, -2.52), K); for (const [z, y, r] of [[-2.5, 2.16, 0.285], [-2.95, 1.97, 0.235]]) m.add('a', new THREE.TorusGeometry(r, 0.025, 6, 22).applyMatrix4(at(0, y, z, 0.3)), R); }),
    leg: back => grow(back ? [[[0, 0.1, 0], [0, -1.1, -0.2], 0.42, 0.28, C], [[0, -1.1, -0.2], [0, -2.3, 0.28], 0.25, 0.16, C], [[0, -2.3, 0.28], [0, -4.1, 0.02], 0.16, 0.12, L], [[0, -4.32, -0.05], [0, -4.36, -0.28], 0.17, 0.17, D]] : [[[0, 0.1, 0], [0, -1.2, 0.05], 0.38, 0.26, C], [[0, -1.2, 0.05], [0, -2.1, 0], 0.24, 0.17, C], [[0, -2.1, -0.02], [0, -2.3, -0.02], 0.2, 0.19, D], [[0, -2.3, 0], [0, -4.1, 0], 0.15, 0.12, L], [[0, -4.28, -0.05], [0, -4.32, -0.28], 0.17, 0.17, D]], 0.085, 0.1) };
};

class Herd {
  constructor(group, kind) {
    this.kind = kind; const mat = coat(), heads = [kind.head(false), kind.head(true)], legs = [kind.leg(false), kind.leg(true)], mesh = (g, to, p) => { const o = new THREE.Mesh(g, mat); o.castShadow = true; if (p) o.position.set(...p); to.add(o); return o; };
    this.all = Array.from({ length: kind.count }, (_, i) => { const root = new THREE.Group(); root.visible = false; root.scale.setScalar(0.88 + (i * 0.37 % 1) * 0.24); group.add(root); mesh(kind.trunk, root);
      const [sx, sy, sz] = kind.shoulder, [hx, hy, hz] = kind.hip; return { root, head: mesh(heads[i % 3 === 0 ? 1 : 0], root, kind.neck), legs: [[sx, sy, sz, 0], [-sx, sy, sz, 0], [hx, hy, hz, 1], [-hx, hy, hz, 1]].map(([x, y, z, b]) => mesh(legs[b], root, [x, y, z])), x: 0, z: 0, yaw: 0, v: 0, step: i, nod: 1, t: i, want: 0, flee: 0 }; });
  }
  place(x, z, yaw) { this.x = x; this.z = z; this.out = true; this.all.forEach((a, i) => { const q = i * 2.4; a.x = x + Math.cos(q) * (3 + i * 2.6); a.z = z + Math.sin(q) * (3 + i * 2.6); a.yaw = yaw + q; a.v = a.flee = 0; a.y = land.height(a.x, a.z); a.root.visible = land.roomy(a.x, a.z); }); }
  hide() { this.out = false; for (const a of this.all) a.root.visible = false; }
  step(dt, me, clock) {
    if (!this.out) return; const K = this.kind;
    for (const a of this.all) {
      if (!a.root.visible) continue; const dx = a.x - me.x, dz = a.z - me.z, far = Math.hypot(dx, dz), near = far < K.shy * (0.6 + Math.min(1, me.v / 90)), close = far < K.shy * 1.7;
      if (near) a.flee = 2.5; else a.flee -= dt;
      if (a.flee > 0) { // away from him, and off to the side he is not going to
        const side = Math.sign(dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw)) || 1; a.want = Math.atan2(-(dx / far + Math.cos(me.yaw) * side * 1.3), -(dz / far - Math.sin(me.yaw) * side * 1.3));
      } else if ((a.t -= dt) < 0) { a.t = 3 + Math.random() * 6; a.stroll = Math.random() < 0.4; a.want = a.yaw + (Math.random() - 0.5) * 2.4; }
      const go = a.flee > 0 ? K.run : a.stroll && !close ? K.walk : 0; a.v += clamp(go - a.v, -30 * dt, 46 * dt); a.yaw += clamp(turnTo(a.yaw, a.want), -1, 1) * dt * (a.flee > 0 ? 5 : 1.2) * (a.v > 0.3 ? 1 : 0);
      const nx = a.x - Math.sin(a.yaw) * a.v * dt, nz = a.z - Math.cos(a.yaw) * a.v * dt; if (a.v > 0.05) { if (land.roomy(nx - Math.sin(a.yaw) * 3, nz - Math.cos(a.yaw) * 3)) { a.x = nx; a.z = nz; } else a.want = a.yaw += 2.5 * dt; }
      const y = land.height(a.x, a.z); a.y += (y - a.y) * Math.min(1, dt * 10);
      const fast = clamp(a.v / K.run, 0, 1); a.step += dt * (a.v > 0.2 ? 2.2 + a.v * (K.run > 30 ? 0.24 : 0.3) : 0); const s = a.step, hop = K.run > 30 ? fast * Math.max(0, Math.sin(s)) * 1.3 : 0;
      a.root.position.set(a.x, a.y + hop, a.z); a.root.rotation.set(K.run > 30 ? Math.cos(s) * 0.16 * fast : 0, a.yaw, K.run > 30 ? 0 : Math.sin(s) * 0.03 * Math.min(1, a.v)); const wide = a.v > 0.2 ? 0.28 + 0.55 * fast : 0;
      a.legs.forEach((l, i) => { l.rotation.x = Math.sin(s + (K.run > 30 && fast > 0.3 ? (i > 1 ? 2.6 : 0) + (i % 2) * 0.4 : [0, Math.PI, Math.PI, 0][i])) * wide; });
      const down = !close && !a.stroll && a.flee <= 0 ? 1 : 0; a.nod += (down - a.nod) * Math.min(1, dt * (down ? 1.2 : 6)); const look = close && a.flee <= 0 ? clamp(turnTo(a.yaw, Math.atan2(dx, dz)), -1.1, 1.1) : 0; a.turn = (a.turn || 0) + (look - (a.turn || 0)) * Math.min(1, dt * 4); a.head.rotation.set(-a.nod * K.graze + Math.sin(clock * 1.7 + a.step) * 0.03 * a.nod, a.turn, 0, 'YXZ');
    }
  }
}

const BIRDS = 18, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
class Pigeons {
  constructor(group) {
    const G = '#7d838c', mat = coat(), many = g => { const o = new THREE.InstancedMesh(g, mat, BIRDS); o.castShadow = true; o.frustumCulled = false; o.visible = false; group.add(o); return o; };
    this.body = many(joined(grow([[[0, 0.4, 0.14], [0, 0.42, -0.12], 0.14, 0.15, G], [[0, 0.5, -0.2], [0, 0.66, -0.26], 0.11, 0.075, '#3d6a5c'], [[0, 0.72, -0.3], [0, 0.72, -0.34], 0.075, 0.07, '#596270'], [[0, 0.37, 0.25], [0, 0.35, 0.56], 0.08, 0.05, '#4c5159']], 0.035, 0.05), m => { m.add('a', tube([0, 0.71, -0.39], [0, 0.68, -0.48], 0.022, 0.01, 6), '#2b2b2b'); for (const s of [-1, 1]) m.add('a', tube([s * 0.06, 0.3, 0], [s * 0.06, 0, -0.03], 0.016, 0.014, 5), '#c0563f').add('a', ball(0.016, s * 0.066, 0.73, -0.35), '#e0731c'); }));
    this.wings = [-1, 1].map(s => many(shape(m => { m.add('a', ball([0.28, 0.022, 0.17], s * 0.24, 0, 0), '#9aa0a8').add('a', ball([0.3, 0.018, 0.1], s * 0.58, 0, 0.07), '#4f545c'); })));
    this.all = Array.from({ length: BIRDS }, (_, i) => ({ i, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: i, up: 0, t: i * 0.3, open: 0 }));
  }
  show(v) { this.out = v; for (const o of [this.body, ...this.wings]) o.visible = v; }
  place(x, z) { this.x = x; this.z = z; this.gone = 0; this.show(true); for (const b of this.all) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * 9; b.x = x + Math.cos(a) * r; b.z = z + Math.sin(a) * r; b.y = b.floor = land.height(b.x, b.z); b.up = b.open = b.vx = b.vy = b.vz = 0; } }
  // True at the moment they all go up.
  step(dt, me, clock) {
    if (!this.out) return false; let rose = false; const scare = Math.hypot(this.x - me.x, this.z - me.z) < 20 + me.v * 0.16;
    if (scare && !this.gone) { rose = true; this.gone = 0.001; } if (this.gone) this.gone += dt;
    for (const b of this.all) {
      if (this.gone > (b.i % 7) * 0.035 && !b.up) { b.up = 1; const a = Math.atan2(b.x - me.x, b.z - me.z) + (Math.random() - 0.5) * 1.5; b.vx = Math.sin(a) * (12 + Math.random() * 14) - Math.sin(me.yaw) * me.v * 0.25; b.vz = Math.cos(a) * (12 + Math.random() * 14) - Math.cos(me.yaw) * me.v * 0.25; b.vy = 13 + Math.random() * 11; }
      let peck = 0;
      if (b.up) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vy += (7 - b.vy) * dt * 0.7; b.yaw += turnTo(b.yaw, Math.atan2(-b.vx, -b.vz)) * Math.min(1, dt * 7); b.open = 1; }
      else { if ((b.t -= dt) < 0) { b.t = 0.6 + Math.random() * 2.5; b.go = Math.random() < 0.55; b.want = b.yaw + (Math.random() - 0.5) * 3; } if (b.go) { b.yaw += turnTo(b.yaw, b.want) * dt * 4; b.x -= Math.sin(b.yaw) * dt * 1.5; b.z -= Math.cos(b.yaw) * dt * 1.5; } else peck = Math.max(0, Math.sin(clock * 9 + b.i * 1.7)) * 0.85; }
      M.compose(P.set(b.x, b.y, b.z), Q.setFromEuler(E.set(b.up ? 0.25 : -peck, b.yaw, 0)), ONE); this.body.setMatrixAt(b.i, M);
      this.wings.forEach((w, k) => { const s = k ? 1 : -1, flap = b.up ? Math.sin(clock * 34 + b.i) * 0.95 : 0, W = new THREE.Matrix4().makeRotationZ(s * (b.up ? flap : -1.45)).setPosition(s * (b.up ? 0.1 : 0.125), b.up ? 0.47 : 0.53, 0.06); if (!b.up) W.scale(P.set(0.34, 0.6, 1.75)); w.setMatrixAt(b.i, W.premultiply(M)); });
    }
    for (const o of [this.body, ...this.wings]) o.instanceMatrix.needsUpdate = true;
    if (this.gone > 7) this.show(false);
    return rose;
  }
}

// What a season lays on the road.
const THINGS = {
  christmas: k => shape(m => { const [A, B] = [['#c01722', '#f2c84b'], ['#14713a', '#f4f1ea'], ['#e9e6df', '#c01722']][k % 3]; m.add('a', box(1.7, 1.5, 1.7), A, at(0, 0.75, 0)).add('a', box(1.84, 0.34, 1.84), A, at(0, 1.5, 0)).add('a', box(0.34, 1.7, 1.88), B, at(0, 0.85, 0)).add('a', box(1.88, 1.7, 0.34), B, at(0, 0.85, 0)); for (const s of [-1, 1]) m.add('a', new THREE.TorusGeometry(0.34, 0.1, 8, 20).scale(1, 0.7, 1).applyMatrix4(at(s * 0.34, 1.95, 0, 0, 0.5, s * 0.5)), B); m.add('a', ball(0.17, 0, 1.78, 0), B); }),
  halloween: () => shape(m => { for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; m.add('a', ball([0.5, 0.86, 0.5], Math.cos(a) * 0.55, 0.86, Math.sin(a) * 0.55), i % 2 ? '#e0701a' : '#d2620f'); } m.add('a', tube([0, 1.55, 0], [0.16, 2.1, 0.06], 0.16, 0.1, 8), '#4d6b28'); const F = '#ffd35a'; for (const s of [-1, 1]) m.add('a', new THREE.ConeGeometry(0.21, 0.34, 3).applyMatrix4(at(s * 0.36, 1.1, -1.0)), F); m.add('a', new THREE.ConeGeometry(0.11, 0.18, 3).applyMatrix4(at(0, 0.86, -1.08)), F); for (let i = -2; i < 3; i++) m.add('a', box(0.2, 0.2, 0.12), F, at(i * 0.19, 0.55 + Math.abs(i) * 0.07, -1.05 + Math.abs(i) * 0.05)); }),
  summer: () => shape(m => { ['#e33b2f', '#f6f3ea', '#2f86e0', '#f6f3ea', '#f4c22c', '#f6f3ea'].forEach((c, i) => m.add('a', new THREE.SphereGeometry(1.05, 10, 18, i * TAU / 6, TAU / 6).translate(0, 1.05, 0), c)); m.add('a', ball(0.16, 0, 2.05, 0), '#f6f3ea'); }),
};
export class Treats {
  constructor(scene) { this.group = new THREE.Group(); scene.add(this.group); this.all = []; this.key = ''; this.wait = 0; }
  // Which season's they are, or none.
  use(key) {
    if (key === this.key) return; this.key = key; for (const o of this.all) { o.removeFromParent(); o.geometry.dispose(); } this.all = []; if (!key) return;
    const mat = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, emissive: '#ffffff', emissiveIntensity: 0.06 }), 0, 0.3), ring = new THREE.RingGeometry(1.7, 2.05, 40).rotateX(-Math.PI / 2), glow = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0.55, depthWrite: false });
    for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(THINGS[key](i), mat); o.castShadow = true; o.visible = false; o.ring = new THREE.Mesh(ring, glow); o.ring.position.y = -0.6; o.add(o.ring); this.group.add(o); this.all.push(o); }
  }
  clear() { for (const o of this.all) o.visible = false; }
  // me: { x, y, z, v } in the world. ahead(i): where the i-th next one goes ({ x, y, z }), or nothing. Gives back where one was taken.
  step(dt, clock, me, ahead) {
    let got = null; if ((this.wait -= dt) < 0) { this.wait = 1.6; let lost = this.all.filter(o => !o.visible || Math.hypot(o.position.x - me.x, o.position.z - me.z) > 1300 || (o.past && Math.hypot(o.position.x - me.x, o.position.z - me.z) > 160)); if (lost.length === this.all.length || lost.length && Math.random() < 0.5) { const spots = ahead(lost.length); lost.forEach((o, i) => { const p = spots?.[i]; if (!p) return void (o.visible = false); o.position.set(p.x, p.y + 0.7, p.z); o.floor = p.y + 0.7; o.visible = true; o.past = false; }); } }
    this.all.forEach((o, i) => { if (!o.visible) return; o.rotation.y = clock * 1.5 + i; o.position.y = o.floor + Math.sin(clock * 2.6 + i * 2) * 0.28; const far = Math.hypot(o.position.x - me.x, o.position.z - me.z); if (far < 30) o.past = true; if (far < 4.4 + me.v * dt * 0.5 && Math.abs(o.position.y - me.y) < 7) { got = o.position.clone(); o.visible = false; this.wait = 0.8; } });
    return got;
  }
}

export class Wild {
  constructor(scene) { this.group = new THREE.Group(); scene.add(this.group); this.herds = {}; this.birds = null; this.wait = 2; this.where = ''; }
  // Made while he waits for the map, since it takes a moment.
  ready(where) { this.herds[where] ||= new Herd(this.group, where === 'deer' ? DEER() : CAMEL()); }
  hide() { for (const k in this.herds) this.herds[k].hide(); this.birds?.show(false); this.where = ''; }
  // Everything here belongs to one spot of the map: when that moves, so do they.
  move(dx, dz) { for (const h of [...Object.values(this.herds), this.birds].filter(Boolean)) { h.x += dx; h.z += dz; for (const a of h.all) { a.x += dx; a.z += dz; } } }
  // where: 'deer', 'camel', 'city' or nothing. True when birds go up.
  step(dt, where, me, clock) {
    if (where !== this.where) { this.hide(); this.where = where; this.wait = 1; } if (!where) return false;
    const birds = where === 'city'; if (birds) this.birds ||= new Pigeons(this.group); else this.ready(where); const it = birds ? this.birds : this.herds[where];
    if (it.out && Math.hypot(it.x - me.x, it.z - me.z) > (birds ? 260 : 420)) birds ? it.show(false) : it.hide();
    if (!it.out && (this.wait -= dt) < 0) { this.wait = birds ? 2.5 : 1.5; const a = me.yaw + (Math.random() - 0.5) * (birds ? 0.3 : 1.2), u = birds ? 110 + Math.random() * 70 : 190 + Math.random() * 90, x = me.x - Math.sin(a) * u, z = me.z - Math.cos(a) * u; if (land.roomy(x, z) && land.roomy(x + 5, z) && land.roomy(x, z + 5) && (birds || land.loose(x, z)) && Math.abs(land.height(x + 6, z) - land.height(x - 6, z)) < 5) { birds ? it.place(x, z) : it.place(x, z, a); } }
    return !!it.step(dt, me, clock);
  }
}
export const onRoadAt = (d, x) => { const m = frame(d, x); return { x: m.elements[12], y: 0, z: m.elements[14] }; };
