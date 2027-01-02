// The little red bird. She faces +Z, and every feather is a real piece of geometry.
import * as THREE from '../vendor/three.module.min.js';
import { C, rng, tint, merge, taperTube, feather } from './geo.js';
import { nature, LEAF_NORMAL } from './nature.js';

const r = rng(42), UP = new THREE.Vector3(0, 1, 0);

function plumage() {
  // Feathers are soft: no shine, a little down catching the light at the edges.
  const m = nature(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, side: THREE.DoubleSide }), { key: 'plumage', swap: [['#include <normal_fragment_begin>', LEAF_NORMAL]], end: 'reflectedLight.indirectDiffuse *= 1. + .7 * pow(1. - saturate(dot(normal, geometryViewDir)), 3.);' });
  return m;
}

// Body outline from tail to neck: [z, y, half width, half height].
const LINE = [[-.72, .1, .03, .025], [-.6, .07, .1, .085], [-.42, .03, .2, .19], [-.18, -.01, .3, .3], [.06, -.02, .355, .355], [.27, .03, .345, .35], [.43, .13, .29, .3], [.56, .25, .2, .2]];
function body(t, a, out) {
  const u = Math.min(.9999, Math.max(0, t)) * (LINE.length - 1), i = Math.floor(u), f = u - i, at = k => LINE[Math.min(LINE.length - 1, Math.max(0, k))];
  const q = k => { const [p0, p1, p2, p3] = [at(i - 1)[k], at(i)[k], at(i + 1)[k], at(i + 2)[k]]; return .5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); };
  return out.set(Math.cos(a) * q(2), q(1) + Math.sin(a) * q(3), q(0));
}
function bodyMesh() {
  const pos = [], idx = [], P = new THREE.Vector3(), A = 28, T = 26;
  for (let i = 0; i <= T; i++) for (let j = 0; j <= A; j++) { body(i / T, j / A * 6.28318, P); pos.push(P.x, P.y, P.z); if (i < T && j < A) { const q = i * (A + 1) + j, w = q + A + 1; idx.push(q, q + 1, w, w, q + 1, w + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const DARK = C('#8f1216'), RED = C('#bd1f1e'), BRIGHT = C('#d2442c');
/** Deep red on the back, bright on the breast. */
const coat = (ny, k = 1) => new THREE.Color().copy(RED).lerp(ny > 0 ? DARK : BRIGHT, Math.min(1, Math.abs(ny) * (ny > 0 ? .8 : .85))).multiplyScalar(k);

/** Lay small feathers over a surface like roof tiles, pointing back towards the tail. */
function shingle(n, sample, len, wide, lift, list) {
  const p = new THREE.Vector3(), nn = new THREE.Vector3(), back = new THREE.Vector3(), m = new THREE.Matrix4(), x = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const size = sample(i, n, p, nn, back); if (!size) continue;
    const k = .8 + r() * .36, c = coat(nn.y, k), g = feather(len * size, wide * size, c, c.clone().multiplyScalar(1.1), .1);
    const z = back.clone().addScaledVector(nn, -back.dot(nn)).normalize().negate().addScaledVector(nn, -lift).normalize(); x.crossVectors(nn, z).normalize();
    m.makeBasis(x, new THREE.Vector3().crossVectors(z, x), z).setPosition(p.addScaledVector(nn, -.004)); g.applyMatrix4(m);
    const no = g.attributes.normal; for (let q = 0; q < no.count; q++) no.setXYZ(q, nn.x + (no.getX(q) - nn.x) * .3, nn.y + (no.getY(q) - nn.y) * .3, nn.z + (no.getZ(q) - nn.z) * .3);
    list.push(g);
  }
}

function put(g, x, y, z, rx = 0, ry = 0, rz = 0) { return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1))); }

function build() {
  const coatMat = plumage(), root = new THREE.Group(), mesh = (g, m, parent) => { const o = new THREE.Mesh(g, m); o.castShadow = true; parent.add(o); return o; };

  const b = bodyMesh(), bn = b.attributes.normal, parts = [b]; { const a = new Float32Array(bn.count * 3); for (let i = 0; i < bn.count; i++) coat(bn.getY(i), .92).toArray(a, i * 3); b.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  shingle(620, (i, n, p, nn, back) => {
    const t = .1 + .86 * Math.sqrt((i + .5) / n) * .98, a = i * 2.39996; body(t, a, p); body(t - .02, a, e1); body(t, a + .05, e2);
    back.subVectors(e1, p); nn.crossVectors(back, e2.sub(p)).normalize(); if (nn.dot(e1.set(Math.cos(a), Math.sin(a), 0)) < 0) nn.negate(); return .8 + .35 * (1 - t);
  }, .17, .12, .1, parts);
  mesh(merge(parts), coatMat, root);

  const head = new THREE.Group(); head.position.set(0, .33, .47); root.add(head);
  const skull = new THREE.SphereGeometry(.315, 28, 20); skull.scale(.98, .95, 1); const hp = [tint(skull, (x, y, z, c) => c.copy(coat(y / .315 * .8 + .1, .97)))];
  shingle(300, (i, n, p, nn, back) => {
    const u = 1 - 2 * (i + .5) / n, a = i * 2.39996, q = Math.sqrt(1 - u * u); nn.set(q * Math.cos(a), q * Math.sin(a), u);
    if (u > .86 || (Math.abs(nn.x) > .5 && u > .25 && Math.abs(nn.y - .1) < .36)) return 0;
    p.copy(nn).multiplyScalar(.312); p.x *= .98; p.y *= .95; back.set(0, nn.y > .5 ? .25 : -.15, -1); return (u < 0 ? 1.1 : .8) * (nn.y > .8 && u < .4 ? 1.35 : 1);
  }, .13, .1, .13, hp);
  mesh(merge(hp), coatMat, head);

  const beakMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38 });
  const cone = (rad, len, sy, droop, colour) => { const g = new THREE.ConeGeometry(rad, len, 16, 5); g.rotateX(Math.PI / 2); g.translate(0, 0, len / 2); g.scale(1, sy, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getZ(i) / len; p.setY(i, p.getY(i) - droop * t * t); } g.computeVertexNormals(); return tint(g, (x, y, z, c) => c.set(colour).lerp(C('#ffd05a'), Math.max(0, y * 6))); };
  const beak = new THREE.Group(); beak.position.set(0, -.025, .275); head.add(beak);
  mesh(cone(.088, .23, .85, .035, '#ff8c1a'), beakMat, beak).position.y = .012;
  const jaw = mesh(cone(.07, .175, .6, .012, '#f07710'), beakMat, beak); jaw.position.y = -.032;

  const black = new THREE.MeshStandardMaterial({ color: '#160c0b', roughness: .12 }), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), rim = new THREE.MeshStandardMaterial({ color: '#7d0b12', roughness: .8 }), iris = new THREE.MeshStandardMaterial({ color: '#5a2c17', roughness: .2 });
  const eyes = [-1, 1].map(s => {
    const e = new THREE.Group(), dir = new THREE.Vector3(s * .8, .17, .58).normalize(); e.position.copy(dir).multiplyScalar(.262); e.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir); head.add(e);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.094, .016, 8, 28), rim); ring.position.z = .03; e.add(ring);
    const lids = new THREE.Group(); e.add(lids);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.094, 22, 16), iris), pupil = new THREE.Mesh(new THREE.SphereGeometry(.0955, 22, 16, 0, 6.3, 0, 1.02).rotateX(Math.PI / 2), black); lids.add(ball, pupil);
    const g1 = new THREE.Mesh(new THREE.SphereGeometry(.027, 10, 8), white); g1.position.set(-s * .012 + .02, .042, .078); const g2 = new THREE.Mesh(new THREE.SphereGeometry(.013, 8, 6), white); g2.position.set(-.03, -.028, .084); lids.add(g1, g2);
    return lids;
  });

  // Tail: a fan of long feathers.
  const tail = new THREE.Group(); tail.position.set(0, .1, -.6); root.add(tail);
  mesh(merge([-3, 3, -2, 2, -1, 1, 0].map((k, i) => put(feather(.74 - Math.abs(k) * .03, .14, '#d41a1f', '#6a0b10'), k * .018, i * .006, 0, 0, -k * .085))), coatMat, tail);

  // Opened wing, in two joints. Built for her left side and mirrored for the right.
  const arm = [], hand = [], LEN = .44;
  for (let i = 0; i < 8; i++) arm.push(put(feather(.43 - i * .004, .135, '#c4151b', '#7b0d12'), .03 + i * .058, -.012 - i * .0015, -.02, .03, -.05 - i * .012));
  for (let i = 0; i < 8; i++) arm.push(put(feather(.27, .13, '#e02024', '#b3131a'), .02 + i * .058, .008, 0, .05, -.05));
  for (let i = 0; i < 9; i++) arm.push(put(feather(.15, .11, '#ff4434', '#e02226'), .01 + i * .052, .026, .035, .08, -.05));
  for (let i = 0; i < 9; i++) hand.push(put(feather(.44 + i * .024 - (i > 6 ? (i - 6) * .05 : 0), .12, '#c4151b', i > 2 ? '#3d0a0e' : '#6b0c11'), i * .02, -.012 - i * .002, -.01 + i * .006, .02, -.14 - i * .155));
  for (let i = 0; i < 7; i++) hand.push(put(feather(.23 + i * .008, .11, '#e42226', '#b3131a'), i * .024, .01, .005, .04, -.1 - i * .17));
  for (let i = 0; i < 6; i++) hand.push(put(feather(.12, .09, '#ff4434', '#e02226'), i * .03, .024, .03, .06, -.1 - i * .15));
  const edge = (len, a, bb) => { const g = taperTube([[0, .006, .03], [len * .5, .014, .05], [len, .004, .012]], a, bb, 8, 8); g.scale(1, .75, 1); return tint(g, '#f02c28'); };
  arm.push(edge(LEN + .02, .06, .042)); hand.push(edge(.25, .042, .012));
  const armGeo = merge(arm), handGeo = merge(hand);
  const wings = [1, -1].map(s => {
    const side = new THREE.Group(), shoulder = new THREE.Group(), wrist = new THREE.Group(); side.scale.x = s; side.position.set(s * .24, .2, .2); root.add(side); side.add(shoulder); shoulder.add(wrist); wrist.position.set(LEN, 0, .01);
    mesh(armGeo, coatMat, shoulder); mesh(handGeo, coatMat, wrist); return { side, shoulder, wrist };
  });

  // Closed wing, tucked along her side.
  const fold = []; { const shell = new THREE.SphereGeometry(1, 20, 14); shell.scale(.055, .17, .3); fold.push(tint(shell, '#d8201f')); }
  for (let i = 0; i < 6; i++) fold.push(put(feather(.66 - i * .055, .13, '#b8131a', '#3a090d'), .03 + i * .006, -.07 + i * .03, -.2, -.02 - i * .03, .12, -1.25));
  for (let i = 0; i < 6; i++) fold.push(put(feather(.44 - i * .02, .13, '#d41b20', '#7d0d13'), .055 + i * .004, -.1 + i * .04, -.03 - i * .012, .02 - i * .025, .1, -1.25));
  for (let row = 0; row < 3; row++) for (let i = 0; i < 5; i++) fold.push(put(feather(.2, .12, row ? '#f5332c' : '#e42327', '#bd151b'), .078 + row * .006, -.13 + i * .062 - row * .01, .02 + row * .1, 0, .06, -1.25));
  const foldGeo = merge(fold), folded = [1, -1].map(s => { const g = new THREE.Group(); g.scale.x = s; g.position.set(s * .315, .05, .02); g.rotation.set(.2, s * .1, 0); mesh(foldGeo, coatMat, g); root.add(g); return g; });

  const legMat = new THREE.MeshStandardMaterial({ color: '#8d6a62', roughness: .7 }), legs = [-1, 1].map(s => {
    const g = new THREE.Group(); g.position.set(s * .13, -.27, .02); const bits = [taperTube([[0, .05, 0], [0, -.1, -.05], [0, -.24, .03]], .034, .02, 6, 7)];
    for (const a of [-.45, 0, .45]) bits.push(taperTube([[0, -.235, .03], [Math.sin(a) * .09, -.215, .03 + Math.cos(a) * .09], [Math.sin(a) * .16, -.262, .03 + Math.cos(a) * .16]], .02, .008, 5, 6));
    bits.push(taperTube([[0, -.235, .03], [0, -.22, -.04], [0, -.265, -.09]], .018, .007, 4, 6)); mesh(merge(bits), legMat, g); root.add(g); return g;
  });
  return { root, head, jaw, eyes, tail, wings, folded, legs };
}

/** Her size in the world. */
export const SIZE = .6;

export class Bird {
  constructor(scene) {
    this.p = build(); this.group = new THREE.Group(); this.group.rotation.order = 'YXZ'; this.group.add(this.p.root); this.group.scale.setScalar(SIZE); scene.add(this.group);
    this.open = 0; this.phase = 0; this.energy = 0; this.t = 0; this.blink = 2; this.chirping = 0; this.look = { x: 0, y: 0, next: 1, tx: 0, ty: 0 }; this.spin = 0;
  }
  chirp() { this.chirping = .7; }
  /** s: { flying, pitch, bank, turn } */
  update(dt, s) {
    const { root, head, jaw, eyes, tail, wings, folded, legs } = this.p, ease = k => 1 - Math.exp(-k * dt), mix = (a, b, k) => a + (b - a) * k; this.t += dt;
    this.open = mix(this.open, s.flying ? 1 : 0, ease(9)); this.energy = Math.max(0, this.energy - dt * 1.25);
    const e = Math.min(1, this.energy), amp = mix(.2, .95, e); this.phase += dt * mix(5.2, 15.5, e);
    const a = Math.sin(this.phase) * amp + .16, h = Math.sin(this.phase - 1) * amp * .75 - .05;
    for (const w of wings) { w.side.visible = this.open > .05; w.side.scale.y = w.side.scale.z = this.open; w.side.scale.x = Math.sign(w.side.scale.x) * Math.max(.001, this.open); w.shoulder.rotation.set(-.3 + Math.cos(this.phase) * amp * .22, 0, a); w.wrist.rotation.z = h; w.wrist.rotation.y = (1 - Math.cos(this.phase - .5)) * .12 * amp; }
    for (const f of folded) { f.visible = this.open < .7; const k = 1 - this.open; f.scale.set(Math.sign(f.scale.x) * Math.max(.01, k), k, k); }
    const breathe = Math.sin(this.t * 2.3) * .012;
    root.position.y = (s.flying ? -Math.sin(this.phase) * amp * .075 : 0); root.scale.set(1 + breathe * .6, 1 + breathe, 1);
    root.rotation.x = mix(-.26, 0, this.open);
    for (const l of legs) { l.rotation.x = mix(.26, 1.35, this.open); l.scale.setScalar(mix(1, .8, this.open)); }
    tail.rotation.x = mix(.06, -.3, this.open) + Math.sin(this.t * 1.9) * .04 + (this.chirping > 0 ? Math.sin(this.t * 30) * .07 : 0); tail.rotation.z = -s.turn * .3; tail.scale.x = mix(.75, 1.55, this.open);
    // Small curious looks round, more when she is sitting.
    const L = this.look; if ((L.next -= dt) < 0) { L.next = .9 + Math.random() * 2.4; L.tx = (Math.random() - .5) * (s.flying ? .3 : 1); L.ty = (Math.random() - .5) * (s.flying ? .2 : .5); }
    L.x = mix(L.x, L.tx, ease(10)); L.y = mix(L.y, L.ty, ease(10));
    head.rotation.set(mix(.22, .02, this.open) - s.pitch * .5, L.x - s.turn * .35, L.y * .6 - s.bank * .4);
    this.blink -= dt; if (this.blink < 0) this.blink = 2 + Math.random() * 3.2; const shut = this.blink < .13 ? Math.sin(this.blink / .13 * Math.PI) : 0; for (const y of eyes) y.scale.y = 1 - shut * .92;
    this.chirping = Math.max(0, this.chirping - dt); jaw.rotation.x = this.chirping > 0 ? Math.abs(Math.sin(this.chirping * 18)) * .45 : 0;
    this.group.rotation.x = -s.pitch; this.group.rotation.z = s.bank;
  }
  flap() { this.energy = Math.min(1.35, this.energy + .95); }
}
