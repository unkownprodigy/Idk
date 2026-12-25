// Bakes assets/people.js: four bodies in ten poses, from the rider's measured clothes, head, hands and shoes.
import fs from 'node:fs';
import * as THREE from '../../vendor/three/three.module.min.js';
import { MeshoptSimplifier as S } from 'meshoptimizer';
import { part, bones, cast } from './sample.mjs';
import { R, verts, near, far, parts, points, tube, tri, mirrorSelf, mirrorPair } from './topo.mjs';
import { BODIES } from './bodies.mjs';
import { POSES, solve, turnTo, V, smooth, clamp } from './poses.mjs';
await S.ready;
const CM = 0.034, rad = Math.PI / 180, out = process.argv[2] || new URL('../../assets/people.js', import.meta.url).pathname;
const table = (t, x) => { let i = 1; while (i < t.length - 1 && x > t[i][0]) i++; const [a, b] = [t[i - 1], t[i]]; return a[1] + (b[1] - a[1]) * clamp((x - a[0]) / (b[0] - a[0]), 0, 1); };
const half = a => (a <= 180 ? a : 360 - a), around = (n, off = 0) => Array.from({ length: n }, (_, i) => i * 360 / n + off);

// ---------------------------------------------------------------- the head, measured on the rider's (in cm from the head joint: right, up, forward)
const head = [part('head')], toHead = (x, y, f) => V(x * CM, 4.84 + y * CM, -0.08 - f * CM);
const reach = {}; // how far out his skin is, `a` degrees round from the front at height y, from an axis 1 cm behind the joint
const skin = (a, y) => reach[a.toFixed(1) + ',' + y.toFixed(2)] ??= cast(head, [0, 4.84 + y * CM, -0.08 + CM], [Math.sin(a * rad), 0, -Math.cos(a * rad)]).t / CM;
const FACE_COLS = [0, 11, 26, 44, 66, 92, 128], FACE_U = [0, 0.2, 0.47, 0.69, 0.84, 0.95, 1]; // the last goes round behind the ear
const FACE_ROWS = [[-9.6, -8.4], [-8.15, -5.4], [-6.2, -3.6], [-4.5, -2.2], [-1.95, -0.6], [0.6, 0.9], [3, 3], [5.6, 5], [8, 6.6]], FACE_V = [0, 0.06, 0.17, 0.32, 0.5, 0.7, 0.87, 0.96, 1];
const sideways = a => table(FACE_COLS.map(c => [c, Math.min(1.45, (c / 92) ** 1.5)]), Math.abs(a));
const cols = [...FACE_COLS.slice(1).reverse().map(a => -a), ...FACE_COLS];
const girlish = ([x, y, f], much) => { // a softer face: narrower jaw, smaller nose and brow, fuller lips
  const jaw = smooth(-1, -8, y), nose = Math.exp(-((x / 2) ** 2) - ((y + 1.9) / 1.6) ** 2);
  return [x * (1 - 0.13 * jaw * much), y + jaw * 0.55 * much, f - (nose * 1.0 + Math.exp(-(((y - 3) / 1.2) ** 2)) * 0.25 * (f > 4) - Math.exp(-((x / 2.4) ** 2) - ((y + 4.9) / 1) ** 2) * 0.15) * much];
};
const facePoint = (a, k, girl) => { const y = FACE_ROWS[k][0] + (FACE_ROWS[k][1] - FACE_ROWS[k][0]) * sideways(a), r = skin(a, y); return toHead(...girlish([r * Math.sin(a * rad), y, r * Math.cos(a * rad) - 1], girl)); };

// ---------------------------------------------------------------- what every body is made of
const same = () => 0;
mirrorSelf(tube('face', { angles: cols, rings: 9, wrap: false, keep: [0, 3, 5, 8], of: (k, a) => { const i = FACE_COLS.indexOf(Math.abs(a)); return { region: R.face, u: 0.5 + Math.sign(a) * FACE_U[i] / 2, v: FACE_V[k], turn: 1, aim: 1 }; } }));
const EAR = [[6.9, -0.5, -1.7], [6.8, 1.7, -0.9], [7.9, 2.4, -2.4], [8.4, 0.5, -3.7], [7.6, -2.1, -2.9], [6.6, -3.5, -1.3], [6.3, -0.6, -4]];
for (const k of 'RL') {
  const p = points('ear' + k, 7, () => ({ region: R.skin, turn: 1, aim: 1 })), f = p.first, t = [[0, 2, 1], [0, 3, 2], [0, 4, 3], [0, 5, 4], [6, 2, 3], [6, 3, 4], [6, 4, 5]];
  for (const [a, b, c] of t) k === 'R' ? tri(near, f + a, f + b, f + c) : tri(near, f + a, f + c, f + b);
}
mirrorPair(parts.earR, parts.earL);
mirrorSelf(tube('neck', { angles: around(8), rings: 3, of: k => ({ region: R.skin, turn: [0.5, 0.58, 0.96][k], aim: [0, 0.1, 0.95][k] }) }));
const HAIR = [1.03, 1, 0.76, 0.5, 0.25];
mirrorSelf(tube('hair', { angles: around(12), rings: 5, pole: true, keep: [1, 3], of: (k, a) => ({ region: R.hair, u: half(a) / 180, v: k / 5, turn: 1, aim: 1, puff: [0, 0.35, 0.8, 1, 1, 1][k] }) }));
mirrorSelf(tube('tail', { angles: around(8), rings: 5, pole: true, flip: true, keep: [0, 2, 3, 4], of: (k, a) => ({ region: R.tail, u: half(a) / 180, v: k / 5, turn: [1, 1, 0.9, 0.74, 0.6, 0.55][k], aim: [1, 0.9, 0.5, 0.15, 0, 0][k] }) }));
mirrorSelf(tube('cap', { angles: around(12), rings: 2, pole: true, keep: [0, 1], of: (k, a) => ({ region: R.cap, u: half(a) / 180, v: k / 2, turn: 1, aim: 1 }) }));
const BRIM = [-57, -38, -19, 0, 19, 38, 57];
mirrorSelf(tube('brim', { angles: BRIM, rings: 3, wrap: false, flip: true, keep: [0, 1], farCols: 3, of: k => ({ region: R.cap, u: 0.5, v: 0, turn: 1, aim: 1 }) }));
const LENS = [0, 12, 37, 57, 91], lens = [...LENS.slice(1).reverse().map(a => -a), ...LENS];
mirrorSelf(tube('glasses', { angles: lens, rings: 2, wrap: false, of: (k, a) => ({ region: R.glasses, u: Math.abs(a) / 91, v: k, turn: 1, aim: 1 }) }));
const TORSO = 14, high = y => clamp((y - 2.6) / 1.9, 0, 1);
mirrorSelf(tube('torso', { angles: around(TORSO), rings: 9, keep: [0, 3, 5, 7], of: (k, a) => ({ region: R.top, u: half(a) / 180, v: high(BODIES[0].torso[k][a > 90 && a < 270 ? 2 : 1]), turn: [0.25, 0.28, 0.33, 0.4, 0.46, 0.5, 0.5, 0.5, 0.5][k], puff: [0, 0.1, 0.35, 0.7, 1, 0.7, 0.3, 0, 0][k] }) }));
mirrorSelf(tube('hips', { angles: around(TORSO), rings: 4, keep: [0, 3], of: (k, a) => ({ region: R.hips, u: half(a) / 180, v: 0.1 * (3 - k), turn: [0.16, 0.2, 0.23, 0.25][k] }) }));
mirrorSelf(tube('lap', { angles: around(TORSO), rings: 1, start: true, of: (k, a) => ({ region: R.hips, u: half(a) / 180, v: 0.3, turn: 0.16 }) }));
for (const [name, region, table, keep, of] of [
  ['sleeve', R.sleeve, 'sleeve', [1, 3], k => ({ turn: 0.5, aim: [0, 0, 0.2, 0.6][k], arm: 1 })],
  ['arm', R.fore, 'arm', [0, 2, 4], k => ({ turn: 0.5, aim: [0.6, 1, 1, 1, 1][k], arm: 1 })],
  ['leg', R.thigh, 'leg', [1, 3], k => ({ turn: [0.2, 0.15, 0.1, 0.06][k] })],
  ['shin', R.shin, 'calf', [0, 2, 5], k => ({ turn: [0.06, 0.05, 0.04, 0.02, 0, 0][k] })],
]) {
  for (const k of 'RL') tube(name + k, { angles: around(8), rings: BODIES[0][table].length, flip: k === 'R', start: name === 'sleeve', keep, of: (i, a) => ({ region, u: half(a) / 180, v: clamp((i < 0 ? 0 : BODIES[0][table][i][0]) / 2, 0, 1), ...(i < 0 ? { turn: 0.5, arm: 1 } : of(i)) }) });
  mirrorPair(parts[name + 'R'], parts[name + 'L']);
}

// ---------------------------------------------------------------- hands and shoes: the rider's own with far fewer triangles
function fewer(name, keep, count, normal = 0.3) {
  const m = name.map(part), pos = [], nor = [], idx = [], at = new Map();
  m.forEach((p, i) => { for (let t = 0; t < p.idx.length; t += 3) { const v = [p.idx[t], p.idx[t + 1], p.idx[t + 2]]; if (!v.every(n => keep(p.pos[n * 3], p.pos[n * 3 + 1], p.pos[n * 3 + 2]))) continue; for (const n of v) { const key = i + ',' + n; if (!at.has(key)) { at.set(key, pos.length / 3); pos.push(...p.pos.subarray(n * 3, n * 3 + 3)); nor.push(...p.nor.subarray(n * 3, n * 3 + 3)); } idx.push(at.get(key)); } } });
  const P = Float32Array.from(pos), A = Float32Array.from(nor), simple = n => S.simplifyWithAttributes(Uint32Array.from(idx), P, 3, A, 3, [normal, normal, normal], null, n * 3, 1, ['Prune'])[0];
  const list = simple(count), low = S.simplifyWithAttributes(list, P, 3, A, 3, [0.05, 0.05, 0.05], null, Math.round(count / 5) * 3, 1, ['Permissive'])[0], used = [...new Set(list)], to = new Map(used.map((v, i) => [v, i]));
  return { p: used.map(v => V(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2])), near: [...list].map(v => to.get(v)), far: [...low].map(v => to.get(v)) };
}
const b = bones.handR, Y = V(...b.y).normalize(), Zb = V(...b.x).normalize(), X = Y.clone().cross(Zb).normalize(), Z = X.clone().cross(Y), wrist = V(...b.p).addScaledVector(Y, 0.16);
const hand = fewer(['openR'], (x, y) => y < 2.87, 92, 0.15);
hand.p = hand.p.map(p => { const q = p.clone().sub(wrist); return V(q.dot(X), q.dot(Y), q.dot(Z)); }); // back of the hand +x, fingers -y, little finger +z
const FINGERS = 0.33, KNUCKLE = -0.25, fingers = hand.p.filter(p => p.y < KNUCKLE - 0.05), mid = fingers.reduce((s, p) => s + p.x, 0) / fingers.length;
// Fingers curl round by that many radians, the thumb comes in by part of it.
const curl = much => hand.p.map(p => {
  const s = clamp(KNUCKLE - p.y, 0, 1), thumb = smooth(-0.1, -0.16, p.z) * smooth(-0.42, -0.36, p.y);
  if (thumb > 0.5) { const w = smooth(0, -0.22, p.y) * Math.min(1, much * 0.45); return V(p.x - 0.09 * w, p.y, p.z + 0.1 * w); }
  if (!s) return p.clone();
  const f = much * s / FINGERS, ro = FINGERS / much, d = p.x - mid;
  return V(mid - ro * (1 - Math.cos(f)) + d * Math.cos(f), KNUCKLE - ro * Math.sin(f) - d * Math.sin(f), p.z * (1 - 0.12 * Math.min(1, much / 2) * smooth(0, 0.3, s)));
});
const HANDS = { flat: curl(0.12), loose: curl(0.6), grip: curl(1.5), fist: curl(2.7) };
for (const k of 'RL') { const { first } = points('hand' + k, hand.p.length, () => ({ region: R.skin, aim: 1, arm: 1 })); for (const [list, of] of [[near, hand.near], [far, hand.far]]) for (let i = 0; i < of.length; i += 3) k === 'R' ? tri(list, first + of[i], first + of[i + 1], first + of[i + 2]) : tri(list, first + of[i], first + of[i + 2], first + of[i + 1]); }
mirrorPair(parts.handR, parts.handL);
const shoe = fewer(['uppers', 'soles'], x => x > 0, 72, 0.12), mean = l => l.reduce((s, p) => s.add(p), V(0, 0, 0)).multiplyScalar(1 / l.length);
const toe = mean(shoe.p.filter(p => p.z < -0.38)), heel = mean(shoe.p.filter(p => p.z > 0.3)), out0 = Math.atan2(toe.x - heel.x, heel.z - toe.z);
shoe.p = shoe.p.map(p => p.clone().sub(V(...bones.footR.p)).applyAxisAngle(V(0, 1, 0), out0));
const floor = Math.min(...shoe.p.map(p => p.y));
for (const k of 'RL') { const { first } = points('shoe' + k, shoe.p.length, i => ({ region: R.shoe, u: 0, v: clamp((shoe.p[i].y - floor) / 0.5, 0, 1), turn: 0 })); for (const [list, of] of [[near, shoe.near], [far, shoe.far]]) for (let i = 0; i < of.length; i += 3) k === 'R' ? tri(list, first + of[i], first + of[i + 1], first + of[i + 2]) : tri(list, first + of[i], first + of[i + 2], first + of[i + 1]); }
mirrorPair(parts.shoeR, parts.shoeL);
// The phone: its two faces, and a rim between them
const PHONE = [0.118, 0.245, 0.016], corner = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
const phone = [-1, 1, -1, 1].flatMap(z => corner.map(([x, y]) => V(x * PHONE[0], y * PHONE[1], z * PHONE[2])));
{ const { first: f } = points('phone', 16, i => ({ region: R.phone, u: i >= 4 && i < 8 ? 1 : i < 4 && corner[i][0] > 0 ? 0.5 : 0, v: corner[i % 4][1] > 0 ? 1 : 0, aim: 1, arm: 1 }));
  for (const list of [near, far]) { for (const [a, bb, c] of [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7]]) tri(list, f + a, f + bb, f + c); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; tri(list, f + 8 + i, f + 8 + j, f + 12 + j); tri(list, f + 8 + i, f + 12 + j, f + 12 + i); } }
  for (let i = 0; i < 16; i++) verts[f + i].mirror = f + (i & ~3) + (3 - (i & 3)); }
const lowest = B => q => -Math.min(...shoe.p.map(p => p.clone().multiplyScalar(B.shoe).applyQuaternion(q).y));

// ---------------------------------------------------------------- putting a body together
const ring = ([yf, ys, yb, a, f, back, e = 1], deg, bust = 0) => {
  const c = Math.cos(deg * rad), s = Math.sin(deg * rad), pow = (v, n) => Math.sign(v) * Math.abs(v) ** n, w = c * c;
  let depth = c > 0 ? f : back;
  if (bust && c > 0) depth *= 1 + bust * (Math.exp(-(((half(deg) - 31) / 17) ** 2)) - 0.75 * Math.exp(-((half(deg) / 14) ** 2)));
  return V(a * pow(s, e), (c > 0 ? yf : yb) * w + ys * (1 - w), -depth * pow(c, e));
};
const flipX = v => V(-v.x, v.y, v.z);
function limb({ a, m, e, hinge, d, p }, rings, left, bulge) { // worked out for the right; the left is its mirror image
  if (left) { [a, m, e] = [a, m, e].map(flipX); hinge = V(hinge.x, -hinge.y, -hinge.z); if (d) [d, p] = [flipX(d), flipX(p)]; }
  const t1 = m.clone().sub(a), t2 = e.clone().sub(m), l1 = t1.length(), l2 = t2.length(); t1.normalize(); t2.normalize();
  const F = 0.16, c0 = m.clone().addScaledVector(t1, -F * l1), c1 = m.clone().addScaledVector(t2, F * l2), cut = m.distanceTo(c0.clone().add(c1).multiplyScalar(0.25).addScaledVector(m, 0.5));
  const at = u => {
    if (u <= 1 - F) return [a.clone().addScaledVector(t1, u * l1), t1.clone()];
    if (u >= 1 + F) return [m.clone().addScaledVector(t2, (u - 1) * l2), t2.clone()];
    const t = (u - 1 + F) / (2 * F), i = 1 - t;
    return [c0.clone().multiplyScalar(i * i).addScaledVector(m, 2 * i * t).addScaledVector(c1, t * t), t1.clone().multiplyScalar(i).addScaledVector(t2, t).normalize()];
  };
  let twist = 0;
  if (p) { const w = p.clone().negate().addScaledVector(t2, p.dot(t2)).normalize(); twist = Math.atan2(hinge.clone().cross(w).dot(t2), hinge.dot(w)); }
  const turned = { twist };
  turned.p = rings.flatMap(([u, wide, front, back, sx = 0, sf = 0]) => {
    const [c, t] = at(u), near = Math.max(0, 1 - Math.abs(u - 1) / 0.26), turn = twist * smooth(1.02, 1.95, u);
    const es = hinge.clone().applyAxisAngle(t, turn), ef = hinge.clone().cross(t).applyAxisAngle(t, turn);
    return around(8).map(g => {
      const s = Math.sin(g * rad), k = Math.cos(g * rad), grow = near * cut * 0.9 * ((bulge === 'back') === k < 0 ? 1 : -0.6) * Math.abs(k);
      const q = c.clone().addScaledVector(es, wide * s + sx).addScaledVector(ef, (k > 0 ? front : back) * k + Math.sign(k) * grow + sf);
      return left ? flipX(q) : q;
    });
  });
  return turned;
}
function hairPoints(B) {
  const O = [0, 3, -1.5], pts = [];
  const skull = d => cast(head, toHead(...O).toArray(), [d.x, d.y, -d.z]).t / CM; // d: right, up, forward
  const crown = V(0, 1, -0.22).normalize();
  const place = (d, t) => { const r = skull(d) + t; return toHead(O[0] + d.x * r, O[1] + d.y * r, O[2] + d.z * r); };
  const dirs = around(12).map(a => { const y = table(B.hair.line, half(a)), r = skin(a, y); return V(r * Math.sin(a * rad) - O[0], y - O[1], r * Math.cos(a * rad) - 1 - O[2]).normalize(); });
  const thick = (a, k) => { const h = half(a), side = Math.exp(-(((h - 95) / 42) ** 2)), i = 3 - Math.max(0, k - 1), row = [B.hair.sides, B.hair.front, B.hair.back].map(t => t[Math.max(0, k - 1)]); return row[0] * side + (h < 95 ? row[1] : row[2]) * (1 - side); };
  HAIR.forEach((share, k) => around(12).forEach((a, j) => {
    const angle = crown.angleTo(dirs[j]) * share, axis = crown.clone().cross(dirs[j]).normalize(), d = crown.clone().applyAxisAngle(axis, angle);
    pts.push(place(d, k ? thick(a, k) + (k > 1 ? (B.hair.rough || 0) * Math.sin(j * 2.4 + k * 4.1) : 0) : -0.6));
  }));
  pts.push(place(crown, B.hair.pole));
  return pts;
}
function capPoints() {
  const O = [0, 3, -1.5], crown = V(0, 1, -0.12).normalize(), line = [[0, 5.2], [60, 4.4], [90, 3.0], [120, 1.4], [180, -0.6]], dome = [], rim = {};
  const skull = d => cast(head, toHead(...O).toArray(), [d.x, d.y, -d.z]).t / CM, put = (d, t) => { const r = skull(d) + t; return [O[0] + d.x * r, O[1] + d.y * r, O[2] + d.z * r]; };
  const dir = (a, share) => { const y = table(line, half(a)), r = skin(a, y), e = V(r * Math.sin(a * rad), y - O[1], r * Math.cos(a * rad) - 1 - O[2]).normalize(); return crown.clone().applyAxisAngle(crown.clone().cross(e).normalize(), crown.angleTo(e) * share); };
  for (const [k, share] of [1, 0.56].entries()) for (const a of around(12)) dome.push(put(dir(a, share), k ? 2 + 1.2 * Math.max(0, Math.cos(a * rad)) : 1.25));
  dome.push(put(crown, 2.1));
  const brim = [0, 1, 2].flatMap(k => BRIM.map(a => { const p = put(dir((a + 360) % 360, 1), k === 1 ? 1.4 : 1.0 - k * 0.1), w = Math.cos(a / 57 * 80 * rad), droop = (a / 57) ** 2; return k === 1 ? [p[0] * (1.02 + 0.06 * w), p[1] - 1.0 - 0.9 * droop - 0.3 * w, p[2] + 6.8 * w ** 0.7 + 0.3] : [p[0], p[1] + 0.35 - k * 0.45, p[2]]; }));
  return { dome: dome.map(p => toHead(...p)), brim: brim.map(p => toHead(...p)) };
}
const sameHead = new Set(['face', 'earR', 'earL', 'hair', 'tail', 'cap', 'brim', 'glasses']);
const bare = new Set(['cap', 'brim', 'glasses', 'tail', 'phone']);
const cap = capPoints();
function headPoints(B) {
  const o = {}, g = B.girl;
  o.face = FACE_ROWS.flatMap((_, k) => cols.map(a => facePoint(a, k, g)));
  for (const k of 'RL') o['ear' + k] = EAR.map(p => { const q = toHead(...p.map((v, i) => (i || !g ? v : v * 0.97))); return k === 'R' ? q : flipX(q); });
  o.hair = hairPoints(B);
  o.tail = B.tail.slice(0, 5).flatMap(([y, f, a, front, back]) => around(8).map(t => { const c = Math.cos(t * rad), s = Math.sin(t * rad); return toHead(a * s, y, f + (c > 0 ? front : back) * c); }));
  o.tail.push(toHead(0, ...B.tail[5]));
  o.cap = cap.dome; o.brim = cap.brim;
  const h = { 0: [0.5, 1.7, 0.75], 12: [-0.9, 1.9, 0.9], 37: [-0.8, 1.9, 1.0], 57: [0.9, 1.8, 0.6], 91: [0.9, 1.6, 0.5] };
  o.glasses = [0, 1].flatMap(k => lens.map(a => { const [lo, hi, off] = h[Math.abs(a)], y = k ? hi : lo, r = skin(a, clamp(y, 0.6, 1.4)) + off; const [x, yy, f] = girlish([r * Math.sin(a * rad), y, r * Math.cos(a * rad) - 1], g); return toHead(x, yy, f); }));
  return o;
}
export function build(B, name) { // every point of a body in a pose, and how the stiff pieces were moved
  const s = solve(B, name, lowest(B)), pts = {}, moved = {}, NAPE = V(0, 4.56, 0.03);
  const H = B.heads ??= headPoints(B);
  for (const k in H) pts[k] = H[k].map(s.onHead);
  moved.head = { q: s.headQ, t: s.nape.clone().sub(NAPE.clone().applyQuaternion(s.headQ)), s: 1 };
  pts.neck = B.neck.flatMap((r, k) => around(8).map(a => (k < 2 ? s.onSpine : s.onHead)(ring(r, a))));
  pts.torso = B.torso.flatMap((r, k) => around(TORSO).map(a => s.shrugged(ring(r, a, B.girl && k === 4 ? 0.16 : 0))));
  pts.hips = B.hips.flatMap((r, k) => around(TORSO).map(a => s.onSpine(ring(r, a))));
  for (const k of 'RL') {
    const left = k === 'L', arm = s.arms[k], leg = s.legs[k], [start, ...sleeve] = [[B.sleeve[0][0] - 0.02, 0.005, 0.005, 0.005], ...B.sleeve];
    const up = limb(arm, sleeve, left, 'back'), fore = limb(arm, B.arm, left, 'back');
    pts['sleeve' + k] = [...up.p, limb(arm, [start], left, 'back').p[0]];
    pts['arm' + k] = fore.p;
    if (Math.abs(fore.twist) > 2.2) s.warn.push(`${k} forearm twisted ${(fore.twist * 57.3) | 0}`);
    pts['leg' + k] = limb(leg, B.leg, left, 'front').p;
    pts['shin' + k] = limb(leg, B.calf, left, 'front').p;
    const [d, p] = left ? [flipX(arm.d), flipX(arm.p)] : [arm.d, arm.p], x = p.clone().negate(), y = d.clone().negate(), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
    if (left) q.set(q.x, -q.y, -q.z, q.w);
    moved['hand' + k] = { q, t: arm.e.clone(), s: B.hand, shape: arm.shape };
    pts['hand' + k] = HANDS[arm.shape].map(v => (left ? flipX(v) : v.clone()).multiplyScalar(B.hand).applyQuaternion(q).add(arm.e));
    moved['shoe' + k] = { q: leg.q, t: leg.e.clone(), s: B.shoe };
    pts['shoe' + k] = shoe.p.map(v => (left ? flipX(v) : v.clone()).multiplyScalar(B.shoe).applyQuaternion(leg.q).add(leg.e));
  }
  if (B.skirt) { // room for the legs
    const lines = 'RL'.split('').map(k => s.legs[k]);
    pts.hips.slice(0, TORSO * 2).forEach((p, i) => {
      const deg = around(TORSO)[i % TORSO], c = s.onSpine(V(0, B.hips[Math.floor(i / TORSO)][0], 0)), dir = p.clone().sub(c).setY(0), r = dir.length(); dir.normalize();
      let need = 0;
      for (const { a, m, e } of lines) { const [x, y] = p.y > m.y ? [a, m] : [m, e], t = clamp((x.y - p.y) / Math.max(0.01, x.y - y.y), 0, 1), q = x.clone().lerp(y, t).sub(c).setY(0), along = q.dot(dir); need = Math.max(need, along + 0.23 - 0.35 * Math.max(0, q.length() - Math.abs(along))); }
      if (need > r) p.addScaledVector(dir, need - r);
    });
  }
  if (!B.skirt) pts.torso.slice(0, TORSO).forEach(p => { // the hem hangs outside the thighs, wherever they are
    const c = s.onSpine(V(0, B.torso[0][1], 0)), dir = p.clone().sub(c).setY(0).normalize();
    for (const { a, m } of 'RL'.split('').map(k => s.legs[k])) {
      const u = clamp((a.y - p.y) / (a.y - m.y), 0, 1), q = a.clone().lerp(m, u).sub(c).setY(0), along = q.dot(dir), wide = Math.max(...[1, 2, 3].map(n => table(B.leg.map(l => [l[0], l[n]]), u))) + 0.03, off = wide * wide - (q.lengthSq() - along * along);
      if (off > 0 && along + Math.sqrt(off) > p.clone().sub(c).setY(0).length()) p.addScaledVector(dir, along + Math.sqrt(off) - p.clone().sub(c).setY(0).length());
    }
  });
  const under = s.onSpine(V(0, B.floor, 0));
  pts.lap = [...pts.hips.slice(0, TORSO).map(p => p.clone().lerp(under, 0.012)), under];
  let ph = s.phone;
  if (ph.hand) { const { d, p, e } = s.arms[ph.hand], y = d.clone(), z = p.clone(); ph = { c: e.clone().addScaledVector(d, 0.3 * B.hand).addScaledVector(p, 0.055), q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)) }; }
  moved.phone = { q: ph.q, t: ph.c, s: 1 };
  pts.phone = phone.map(v => v.clone().applyQuaternion(ph.q).add(ph.c));
  const all = []; for (const { name: n, count } of Object.values(parts)) { if (pts[n].length !== count) throw Error(`${n}: ${pts[n].length} for ${count}`); all.push(...pts[n]); }
  for (const p of all) p.multiplyScalar(B.size);
  return { all, moved, warn: s.warn, hands: [s.arms.R.shape, s.arms.L.shape] };
}
export { BODIES, POSES, verts, near, far, parts, HANDS, shoe, phone, hand, headPoints, sameHead, bare, flipX, CM, FACE_COLS, FACE_U, FACE_ROWS, FACE_V, sideways, table, half };
