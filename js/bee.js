// The Surron Ultra Bee as a supermoto, all black: the parts, places and colours of the owner's own model of it, made round and whole.
// Bike space as in moped.js: origin at the rear axle, forward is -z, right is +x, and places are written [forward, up].
import * as THREE from 'three';
import { Mesher, at, box, tube, panel as flat } from './mesher.js';
import { guard, soft, wheel, links, bolt, hose } from './parts.js';
import { round, pipe, bent, coil, cushion, plateZ } from './moped.js';
import { ball, hood, rig, bars } from './rigs.js';

const P = (x, [f, y]) => [x, y, -f], LR = [1, -1], sheet = (list, r, thick, x, bevel = 0.012) => soft(flat(round(list, r), thick, x, bevel));
const BLACK = '#131518', SHELL = '#1b1d21', PLATE = '#25282d', STEEL = '#5b626a', FRAME = '#1d2024', BOLT = '#aeb4bb', SEAT = '#0d0e10';

export function buildBee() {
  const R = 0.95, B = 4.14, PIVOT = [1.66, 0.3], o = rig({ base: B, head: [3.2, 2.02], radius: R, pivot: PIVOT, hinge: [0.3, 1.5], tip: [-1.02, 1.5] }), b = new Mesher(), arm = new Mesher(), s = new Mesher(), low = new Mesher(), f = new Mesher(), g1 = o.fork;
  // ---- Frame: two beams from the head round the battery to the swingarm, a cradle under it, and the rails that carry the seat
  b.add('metal', tube(P(0, [3.33, 1.68]), P(0, [3.17, 2.06]), 0.125, 0.125, 24), FRAME);
  for (const k of LR) {
    b.add('metal', sheet([[3.28, 1.98], [3.3, 1.68], [2.95, 1.5], [2.5, 1.54], [1.98, 1.42], [1.82, 1.0], [1.88, 0.52], [1.86, 0.12], [1.56, 0.06], [1.46, 0.38], [1.58, 0.92], [1.62, 1.44], [1.86, 1.64], [2.5, 1.76]], 0.09, 0.055, 0.25 * k, 0.022), FRAME);
    pipe(b, [P(0.07 * k, [3.3, 1.66]), P(0.24 * k, [3.0, 0.78]), P(0.25 * k, [2.86, 0.14]), P(0.25 * k, [1.84, 0.02])], 0.052, FRAME);
    pipe(b, [P(0.23 * k, [1.84, 1.55]), P(0.2 * k, [0.9, 1.63]), P(0.16 * k, [0.02, 1.72])], 0.04, FRAME); pipe(b, [P(0.25 * k, [1.56, 0.96]), P(0.19 * k, [0.44, 1.64])], 0.036, FRAME);
    // Battery: its case, the sculpted shroud over it, and what is written in lines on that
    b.add('plastic', sheet([[1.9, 0.5], [2.76, 0.5], [2.94, 1.1], [2.9, 1.5], [1.98, 1.5]], 0.08, 0.05, 0.21 * k, 0.02), BLACK);
    b.add('gloss', sheet([[2.02, 0.72], [2.66, 0.66], [2.86, 1.16], [2.74, 1.42], [2.2, 1.36], [2.0, 1.1]], 0.1, 0.03, 0.268 * k, 0.016), SHELL);
    b.add('paint', sheet([[2.12, 1.0], [2.74, 1.18], [2.72, 1.28], [2.14, 1.12]], 0.03, 0.012, 0.298 * k, 0.005), '#fff'); for (let i = 0; i < 4; i++) b.add('plastic', box(0.014, 0.022, 0.34 + i * 0.03), PLATE, at(0.297 * k, 0.77 + i * 0.055, -(2.36 + i * 0.01), -0.08));
    for (const q of [[2.08, 0.79], [2.6, 0.74], [2.78, 1.18], [2.26, 1.31]]) bolt(b, 0.292 * k, -q[0], q[1], k, 0.018);
    // Front shrouds: out past the frame, back in under the seat
    const wing = sheet([[3.34, 1.96], [3.42, 1.62], [3.0, 1.36], [2.66, 1.5], [2.18, 1.66], [1.7, 1.72], [1.74, 1.84], [2.5, 2.0], [3.0, 2.1]], 0.07, 0.03, 0, 0.014), p = wing.attributes.position;
    for (let i = 0; i < p.count; i++) { const q = -p.getZ(i), t = Math.max(0, Math.min(1, (q - 1.7) / 1.7)); p.setX(i, p.getX(i) + k * (0.2 + 0.16 * Math.sin(t * Math.PI * 0.82))); } b.add('gloss', soft(wing), SHELL);
    b.add('paint', sheet([[3.12, 1.98], [3.24, 1.74], [2.96, 1.6], [2.72, 1.68], [2.84, 1.9]], 0.05, 0.012, 0.377 * k, 0.005), '#fff'); b.add('plastic', sheet([[3.02, 1.88], [3.1, 1.76], [2.9, 1.69], [2.84, 1.8]], 0.03, 0.008, 0.387 * k, 0.003), BLACK);
    // Motor: low in the frame, finned, its cover on the left and the sprocket's on the right
    b.add('metal', tube(P(0.17 * k, [2.2, 0.3]), P(0.33 * k, [2.2, 0.3]), 0.33, 0.29, 40), PLATE).add('metal', tube(P(0.33 * k, [2.2, 0.3]), P(0.35 * k, [2.2, 0.3]), 0.19, 0.175, 34), STEEL); for (let i = 0; i < 8; i++) { const a = i * 0.7854 + 0.2; bolt(b, 0.318 * k, -2.2 + Math.cos(a) * 0.245, 0.3 + Math.sin(a) * 0.245, k, 0.018); }
    for (let i = 0; i < 9; i++) { const a = -0.5 + i * 0.26; b.add('metal', box(0.13, 0.13, 0.02), STEEL, new THREE.Matrix4().makeRotationX(a).setPosition(0.235 * k, 0.3 + Math.cos(a) * 0.335, -2.2 - Math.sin(a) * -0.335)); }
    // Pegs with teeth, heel guards
    b.add('metal', sheet([[1.5, 0.52], [1.78, 0.5], [1.9, 0.1], [1.76, -0.04], [1.5, 0.02]], 0.06, 0.03, 0.315 * k, 0.01), PLATE).add('metal', tube(P(0.33 * k, [1.84, 0.1]), P(0.42 * k, [1.84, 0.1]), 0.05, 0.045, 12), STEEL);
    for (const q of [-0.08, 0.08]) { b.add('metal', box(0.34, 0.05, 0.022), STEEL, at(0.57 * k, 0.1, -1.84 + q)); for (let i = 0; i < 6; i++) b.add('metal', box(0.022, 0.035, 0.022), BOLT, at((0.43 + i * 0.056) * k, 0.138, -1.84 + q)); } for (const x of [0.41, 0.52, 0.63, 0.74]) b.add('metal', box(0.02, 0.05, 0.17), STEEL, at(x * k, 0.1, -1.84));
    // Tail: the shell under the seat and the number panel
    b.add('gloss', sheet([[1.62, 1.72], [1.5, 1.44], [0.9, 1.36], [0.02, 1.56], [-0.12, 1.74], [0.5, 1.8]], 0.08, 0.03, 0.205 * k, 0.014), SHELL);
    b.add('plastic', sheet([[1.34, 1.66], [1.26, 1.3], [0.66, 1.2], [0.2, 1.42], [0.16, 1.62]], 0.09, 0.022, 0.248 * k, 0.012), PLATE); b.add('paint', sheet([[1.2, 1.6], [1.16, 1.5], [0.3, 1.5], [0.26, 1.58]], 0.03, 0.01, 0.268 * k, 0.004), '#fff'); for (const q of [[1.2, 1.37], [0.72, 1.28], [0.3, 1.47]]) bolt(b, 0.262 * k, -q[0], q[1], k, 0.016);
  }
  b.add('plastic', sheet([[1.9, 0.46], [2.78, 0.46], [2.96, 1.1], [2.92, 1.56], [1.94, 1.56]], 0.08, 0.38, 0, 0.02), BLACK).add('metal', sheet([[1.72, 0.06], [1.86, -0.08], [2.6, -0.1], [2.98, 0.24], [2.94, 0.34], [2.5, 0.02], [1.84, 0.02]], 0.04, 0.42, 0, 0.012), STEEL); for (let i = -2; i < 3; i++) b.add('metal', box(0.03, 0.02, 0.72), PLATE, at(i * 0.085, -0.115, -2.24)); // the guard under it
  b.add('metal', sheet([[1.92, 0.04], [2.5, 0.04], [2.6, 0.56], [1.9, 0.56]], 0.1, 0.36, 0, 0.02), BLACK);
  b.add('plastic', sheet([[1.9, 1.56], [2.94, 1.6], [3.14, 1.9], [2.6, 2.0], [1.9, 1.86]], 0.06, 0.28, 0, 0.03), BLACK).add('metal', tube([0, 1.96, -2.72], [0, 2.02, -2.72], 0.09, 0.085, 24), STEEL); // the lid, and its lock
  b.add('rubber', cushion([[-0.14, 1.86, 1.76, 0.08], [-0.06, 1.94, 1.72, 0.17], [0.4, 1.98, 1.72, 0.22], [1.1, 1.96, 1.7, 0.25], [1.7, 1.94, 1.72, 0.23], [2.3, 2.02, 1.82, 0.19], [2.62, 2.08, 1.94, 0.14], [2.72, 2.08, 2.0, 0.07]]), SEAT); for (let i = 0; i < 8; i++) b.add('rubber', box(0.4 - Math.abs(i - 3) * 0.02, 0.014, 0.02), '#1c1e21', at(0, 1.975 - Math.abs(i - 2) * 0.003, -0.24 - i * 0.2));
  // Shock in the middle, on its linkage, from under the seat to the swingarm
  { const a = P(0, [1.2, 0.5]), c = P(0, [1.5, 1.52]), on = t => a.map((v, i) => v + (c[i] - v) * t); b.add('metal', tube(a, on(0.5), 0.04, 0.04, 14), BOLT).add('metal', tube(on(0.42), c, 0.085, 0.085, 20), BLACK); coil(b, on(0.1), on(0.74), 0.125, 0.026, 7, STEEL); b.add('metal', tube(on(0.74), on(0.79), 0.15, 0.15, 24), PLATE).add('metal', tube([0.14, 1.42, -1.24], [0.14, 1.22, -0.86], 0.07, 0.07, 18), STEEL); }
  hose(b, [[0.1, 1.7, -3.0], [0.18, 1.5, -2.9], [0.17, 1.0, -2.98], [0.12, 0.6, -2.7]], 0.02); o.add(b, o.root);
  // ---- Swingarm, chain, brake, number plate light
  for (const k of LR) {
    arm.add('metal', sheet([[1.74, 0.46], [1.78, 0.18], [1.4, 0.1], [0.4, -0.12], [-0.18, -0.12], [-0.2, 0.1], [0.3, 0.14], [1.2, 0.42]], 0.07, 0.07, 0.3 * k, 0.026), STEEL).add('metal', sheet([[1.2, 0.27], [1.24, 0.18], [0.5, 0.0], [0.34, 0.05]], 0.03, 0.01, 0.348 * k, 0.004), PLATE);
    arm.add('metal', tube(P(0.26 * k, PIVOT), P(0.36 * k, PIVOT), 0.11, 0.1, 24), PLATE).add('metal', tube([0.33 * k, 0, 0], [0.42 * k, 0, 0], 0.062, 0.055, 6), BOLT).add('metal', box(0.03, 0.12, 0.2), PLATE, at(0.35 * k, 0, 0.04)); bolt(arm, 0.36 * k, -PIVOT[0], PIVOT[1], k, 0.045);
  }
  pipe(arm, [P(-0.28, [1.16, 0.38]), P(0.28, [1.16, 0.38])], 0.055, STEEL); links(arm, -0.24, [-0.02, 0.33], [-PIVOT[0] - 0.4, 0.41], '#7b828a'); links(arm, -0.24, [-0.02, -0.33], [-PIVOT[0] - 0.4, 0.17], '#7b828a');
  arm.add('metal', soft(box(0.11, 0.2, 0.3)), PLATE, at(0.25, 0.33, -0.34, 0.75)); hose(arm, [[0.3, 0.36, -0.44], [0.37, 0.36, -0.7], [0.36, 0.44, -1.1], [0.3, 0.52, -1.5]], 0.014); o.add(arm, o.carried);
  // ---- Rear mudguard, on its hinge: long, flat, with the lamp at its end. Places in it are counted from the hinge
  const spot = (q, y) => [-q + 0.3, y - 1.5], blade = [[0.3, 1.58, 1.5, 0.15], [0.02, 1.62, 1.52, 0.2], [-0.4, 1.63, 1.53, 0.2], [-0.8, 1.6, 1.52, 0.17], [-1.0, 1.57, 1.52, 0.12], [-1.06, 1.55, 1.52, 0.05]];
  f.add('gloss', guard(blade, spot), SHELL).add('gloss', guard(blade.map(([q, a, c, h]) => [q, a - 0.014, c, h * 0.97]).reverse(), spot), BLACK); f.add('plastic', box(0.26, 0.09, 0.14), BLACK, at(0, 0.0, 1.16)).add('glow', box(0.24, 0.05, 0.012), '#d8141c', at(0, 0.0, 1.236)); f.add('metal', box(0.2, 0.22, 0.02), PLATE, at(0, -0.17, 1.1, 0.35)); o.add(f, o.fender);
  // ---- Fork: upside down, black above and bare below; plate and lamp; bars
  for (const k of LR) {
    s.add('metal', tube([0.33 * k, 0.16, 0], [0.33 * k, -1.16, 0], 0.088, 0.088, 24), BLACK).add('metal', tube([0.33 * k, 0.16, 0], [0.33 * k, 0.19, 0], 0.07, 0.06, 18), STEEL);
    low.add('metal', tube([0.33 * k, -0.9, 0], [0.33 * k, -g1 + 0.1, 0], 0.062, 0.062, 20), BOLT).add('metal', sheet([[-0.1, -g1 - 0.1], [0.12, -g1 - 0.1], [0.11, -g1 + 0.24], [-0.08, -g1 + 0.24]], 0.05, 0.08, 0.33 * k, 0.02), PLATE).add('metal', tube([0.33 * k, -g1, 0], [0.43 * k, -g1, 0], 0.055, 0.05, 6), BOLT).add('plastic', soft(box(0.05, 0.62, 0.17)), SHELL, at(0.4 * k, -g1 + 0.5, -0.06));
  }
  for (const y of [0.06, -0.36]) { s.add('metal', soft(box(0.66, 0.1, 0.24)), PLATE, at(0, y, 0.03)); for (const k of LR) { s.add('metal', tube([0.33 * k, y - 0.06, 0], [0.33 * k, y + 0.06, 0], 0.125, 0.125, 26), PLATE); bolt(s, 0.455 * k, -0.02, y, k, 0.018); } }
  const face = new THREE.Matrix4().makeRotationX(-o.rake - 0.12).setPosition(0, -0.02, -0.34);
  s.add('plastic', soft(new THREE.ExtrudeGeometry(new THREE.Shape(round([[-0.25, 0.36], [0.25, 0.36], [0.29, 0.02], [0.17, -0.4], [-0.17, -0.4], [-0.29, 0.02]], 0.08).map(p => new THREE.Vector2(...p))), { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 })), PLATE, face);
  s.add('gloss', plateZ(0.4, 0.26, 0.02), BLACK, face.clone().multiply(at(0, 0.03, -0.022))); for (const [y, w] of [[0.085, 0.34], [-0.025, 0.3]]) s.add('glow', plateZ(w, 0.07, 0.02), '#eef3ff', face.clone().multiply(at(0, y, -0.045))); for (const k of LR) s.add('metal', box(0.03, 0.05, 0.3), PLATE, at(0.24 * k, -0.06, -0.18));
  const grips = bars(s, [[0.1, 0.3, 0.03], [0.24, 0.34, 0.04], [0.46, 0.5, 0.02], [0.7, 0.55, 0.06], [1.17, 0.57, 0.18]], 0.042, STEEL, 'metal', '#0c0d0e', BOLT);
  for (const k of LR) s.add('metal', soft(box(0.1, 0.2, 0.15)), PLATE, at(0.12 * k, 0.22, 0.03)); s.add('metal', tube([-0.42, 0.49, 0.0], [0.42, 0.49, 0.0], 0.026, 0.026, 12), STEEL).add('rubber', soft(box(0.4, 0.11, 0.1)), SEAT, at(0, 0.49, 0)); s.add('plastic', box(0.2, 0.05, 0.15), BLACK, at(0, 0.6, 0.04, 0.45)).add('dash2', box(0.16, 0.012, 0.11), '#fff', at(0, 0.626, 0.052, 0.45));
  hose(s, [[0.66, 0.56, -0.02], [0.5, 0.36, -0.24], [0.42, 0, -0.2], [0.44, -0.9, -0.06]], 0.014); hose(s, [[-0.64, 0.54, 0], [-0.46, 0.34, -0.2], [-0.2, 0.06, -0.16], [-0.1, -0.3, 0.1]], 0.014); hose(low, [[0.44, -0.9, -0.06], [0.45, -g1 + 0.7, -0.02], [0.3, -g1 + 0.42, 0.18]], 0.014); low.add('metal', soft(box(0.1, 0.26, 0.17)), PLATE, at(0.23, -g1 + 0.3, 0.28, -0.5));
  o.add(s, o.turn); o.add(low, o.slider);
  // The high front mudguard, under the lower clamp, in the fork's own slope
  { const m = new Mesher(), c = Math.cos(o.rake), n = Math.sin(o.rake), place = (q, y) => { const z = -(q - 3.2), h = y - 2.02; return [z * c + h * n * -1, h * c + z * n]; }, list = [[3.0, 1.44, 1.34, 0.1], [3.3, 1.47, 1.35, 0.2], [3.8, 1.5, 1.38, 0.215], [4.3, 1.46, 1.35, 0.2], [4.7, 1.38, 1.29, 0.15], [4.94, 1.31, 1.25, 0.05]];
    const put = ([z, y]) => [z, y]; m.add('gloss', guard(list, (q, y) => put(place(q, y))), SHELL).add('gloss', guard(list.map(([q, a, d, h]) => [q, a - 0.014, d, h * 0.97]).reverse(), (q, y) => put(place(q, y))), BLACK); o.add(m, o.turn); }
  // ---- Smooth street tyres on wide rims, big vented discs
  const look = { radius: R, width: 0.46, wall: 0.16, rim: 0.665, slick: true, rimColor: '#3c4046', hub: 0.1, hubColor: ['#24272b', '#33373c'], discColor: '#a0a5aa' };
  const rear = o.add(wheel({ ...look, width: 0.52, disc: [0.3, 0.23], reach: 0.27, sprocket: [0.3, -0.24], sprocketColor: '#30343a' }), o.carried), front = o.add(wheel({ ...look, disc: [0.42, 0.23], reach: 0.39 }), o.slider); front.position.y = -g1;
  return o.done(rear, front, grips, { middle: new THREE.Vector3(0, 0.75, -2.1), gyre: 1.28, near: 0.95, bright: 2.1, fit: { seat: [-0.08, 0.1], pegs: [0, 0] } });
}
