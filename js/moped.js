// The two fat-tyred city bikes: the Macfox X1 (long flat seat, twin shocks, square lamp) and the Super73 (bench seat, big battery, round
// lamp, rack). Parts, places and colours are those of the owner's own models of them, made round and whole.
// Bike space: origin at the rear axle, forward is -z, right is +x. Places here are written [forward, up].
import * as THREE from 'three';
import { Mesher, at, box, tube, panel as flat, loft } from './mesher.js';
import { guard, soft, slope, wheel, materials, links, bolt, hose } from './parts.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), panel = (...a) => soft(flat(...a));
const BLACK = '#15171a', FRAME = '#1b1d21', DARK = '#2a2c31', GREY = '#30343a', SILVER = '#9197a1', CHROME = '#b0b5be', RED = '#be181e';
const RADIUS = 0.87, BASE = 3.72, HEAD = [-2.74, 1.86], RAKE = Math.atan2(BASE + HEAD[0], HEAD[1]), FORK = Math.hypot(BASE + HEAD[0], HEAD[1]);
const P = (x, [f, y]) => [x, y, -f], side = list => list.map(([f, y]) => [-f, y]);
// A panel's outline with its corners rounded by r.
export function round(list, r) {
  const out = [];
  list.forEach((p, i) => {
    const a = list.at(i - 1), b = list[(i + 1) % list.length], to = q => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r, l * 0.45) / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }, u = to(a), v = to(b);
    for (let k = 0; k <= 5; k++) { const t = k / 5; out.push([0, 1].map(j => u[j] * (1 - t) ** 2 + 2 * p[j] * t * (1 - t) + v[j] * t * t)); }
  });
  return side(out);
}
export const plate = (f1, f2, y1, y2, r, thick, x = 0, bevel = 0.012, lean = 0) => panel(round([[f1, y1], [f2, y1], [f2 + lean, y2], [f1 + lean, y2]], r), thick, x, bevel);
// Tubes from point to point with round joints, or bent in one smooth line.
export function pipe(m, points, r, color, set = 'metal') {
  points.forEach((p, i) => { if (!i) return; m.add(set, tube(points[i - 1], p, r, r, 14), color); if (i > 1) m.add(set, new THREE.SphereGeometry(r, 12, 9).translate(...points[i - 1]), color); });
}
export const bent = (m, points, r, color, set = 'metal') => m.add(set, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => V(...p)), false, 'centripetal'), points.length * 9, r, 12), color);
const disc = (m, x, wide, [f, y], r, color, set = 'metal', r2 = r) => m.add(set, tube([x, y, -f], [x + wide, y, -f], r, r2, r > 0.07 ? 34 : 12), color);
const spin = (r, thick, color, m, set, x, [f, y]) => m.add(set, new THREE.TorusGeometry(r, thick, 8, 40).rotateY(Math.PI / 2), color, at(x, y, -f));
// A spring round the line from a to b.
export function coil(m, a, b, r, wire, turns, color, set = 'metal') {
  const A = V(...a), way = V(...b).sub(A), long = way.length(), u = way.clone().normalize(), n = V(1, 0, 0), w = u.clone().cross(n).normalize(), list = [];
  for (let i = 0; i <= turns * 12; i++) { const t = i / 12 * Math.PI * 2; list.push(A.clone().addScaledVector(u, long * i / turns / 12).addScaledVector(n, Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r)); }
  m.add(set, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(list), turns * 20, wire, 7), color);
}
// A padded seat through stations [forward, top, bottom, half width].
export const cushion = list => loft(list.map(([f, top, low, half]) => Array.from({ length: 24 }, (_, k) => {
  const t = k / 24 * Math.PI * 2, c = Math.cos(t), n = Math.sin(t);
  return [half * Math.sign(c) * Math.abs(c) ** 0.42 * (n < 0 ? 1 + n * 0.1 : 1), (top + low) / 2 + (top - low) / 2 * Math.sign(n) * Math.abs(n) ** 0.5, -f];
})));
// Figures on a panel, a stroke at a time: x and y from 0 to 1.
const STROKES = { X: [[0, 0, 1, 1], [0, 1, 1, 0]], 1: [[0.5, 0, 0.5, 1], [0.5, 1, 0.22, 0.76]], 7: [[0, 1, 1, 1], [1, 1, 0.36, 0]], 3: [[0, 1, 1, 1], [1, 1, 1, 0], [0.25, 0.5, 1, 0.5], [0, 0, 1, 0]] };
function write(m, word, x, [f, y], tall, color, set = 'chrome') {
  const s = Math.sign(x), wide = tall * 0.56, step = tall * 0.8, thick = tall * 0.17;
  [...word].forEach((c, i) => STROKES[c].forEach(([a, b, a2, b2]) => {
    const to = (u, v) => [f + s * ((i - (word.length - 1) / 2) * step + (u - 0.5) * wide + (v - 0.5) * tall * 0.2), y + (v - 0.5) * tall], [f1, y1] = to(a, b), [f2, y2] = to(a2, b2);
    m.add(set, box(0.012, thick, Math.hypot(f2 - f1, y2 - y1) + thick * 0.8), color, at(x, (y1 + y2) / 2, -(f1 + f2) / 2, Math.atan2(y2 - y1, f2 - f1)));
  }));
}

export function buildMoped(kind) {
  const fox = kind === 'macfox', root = new THREE.Group();
  const part = (mesher, parent = root) => { const g = mesher.group(materials()); parent.add(g); return g; };
  const b = new Mesher(), arm = new Mesher(), PIVOT = fox ? [1.2, 0.17] : [1.14, 0.3], PEG = [1.36, 0.1];

  // ------------------------------------------------------------ frame
  const crown = [2.68, 1.72];
  b.add('metal', tube([0, 1.86 + 0.16, -2.74 + 0.084], [0, 1.86 - 0.36, -2.74 - 0.19], 0.115, 0.115, 22), fox ? GREY : DARK);
  for (const s of [1, -1]) {
    if (fox) {
      bent(b, [[0.06 * s, ...P(0, crown).slice(1)], P(0.14 * s, [2.2, 1.53]), P(0.16 * s, [1.3, 1.43]), P(0.16 * s, [0.5, 1.42]), P(0.13 * s, [0.2, 1.46])], 0.062, FRAME);
      bent(b, [P(0.06 * s, [2.78, 1.5]), P(0.2 * s, [2.6, 1.12]), P(0.24 * s, [2.5, 0.6]), P(0.25 * s, [2.36, 0.28]), P(0.27 * s, [1.9, 0.16]), P(0.28 * s, [1.2, 0.17])], 0.062, FRAME);
      pipe(b, [P(0.16 * s, [0.72, 1.42]), P(0.28 * s, [1.2, 0.17])], 0.058, FRAME); // holds the seat up
      b.add('metal', panel(round([[0.72, 1.4], [1.05, 1.4], [0.98, 0.98], [0.9, 0.96]], 0.06), 0.03, 0.2 * s, 0.01), GREY);
    } else {
      bent(b, [P(0.06 * s, crown), P(0.13 * s, [2.3, 1.62]), P(0.14 * s, [1.5, 1.56]), P(0.14 * s, [0.95, 1.5]), P(0.16 * s, [0.62, 1.2]), P(0.2 * s, [0.72, 0.8]), P(0.28 * s, [1.14, 0.3])], 0.064, DARK);
      bent(b, [P(0.06 * s, [2.8, 1.46]), P(0.2 * s, [2.66, 0.96]), P(0.25 * s, [2.5, 0.44]), P(0.27 * s, [2.1, 0.2]), P(0.28 * s, [1.14, 0.3])], 0.064, DARK);
      pipe(b, [P(0.2 * s, [0.72, 0.8]), P(0.2 * s, [1.42, 0.62])], 0.05, DARK);
    }
    // Pegs, with teeth, and the plates that carry them
    b.add('metal', panel(round([[PIVOT[0] - 0.14, PIVOT[1] - 0.12], [1.56, 0], [1.6, 0.2], [PIVOT[0] - 0.06, PIVOT[1] + 0.16]], 0.05), 0.04, 0.33 * s, 0.014), GREY);
    b.add('metal', tube([0.33 * s, PEG[1], -PEG[0]], [0.7 * s, PEG[1], -PEG[0]], 0.036, 0.036, 12), '#3a3d43').add('metal', box(0.32, 0.04, 0.16), '#3a3d43', at(0.52 * s, PEG[1], -PEG[0]));
    for (let i = 0; i < 6; i++) for (const z of [-0.066, 0.066]) b.add('metal', box(0.026, 0.034, 0.026), SILVER, at((0.4 + i * 0.05) * s, PEG[1] + 0.03, -PEG[0] + z));
    bolt(b, 0.365 * s, -PIVOT[0], PIVOT[1], s, 0.036);
    // Crank arms and pedals, one forward and one back
    const reach = 0.4 * s;
    b.add('metal', tube([0.36 * s, 0.07, -1.52], [0.41 * s, 0.05, -(1.52 - reach)], 0.032, 0.026, 10), CHROME);
    b.add('plastic', box(0.24, 0.045, 0.2), BLACK, at(0.56 * s, 0.045, -(1.52 - reach))).add('metal', box(0.25, 0.02, 0.05), SILVER, at(0.56 * s, 0.045, -(1.52 - reach)));
  }
  disc(b, -0.42, 0.84, [1.52, 0.07], 0.05, CHROME);
  spin(0.21, 0.02, '#6d7178', b, 'metal', -0.315, [1.52, 0.07]); // chainring
  for (let i = 0; i < 5; i++) { const a = i * 1.2566; pipe(b, [[-0.315, 0.07, -1.52], [-0.315, 0.07 + Math.sin(a) * 0.2, -1.52 + Math.cos(a) * 0.2]], 0.018, '#6d7178'); }

  // ------------------------------------------------------------ battery and what is round it
  if (fox) {
    b.add('plastic', plate(1.4, 2.32, 0.34, 1.32, 0.1, 0.4, 0, 0.03, 0.06), '#1a1c20');
    for (let i = 0; i < 7; i++) b.add('plastic', box(0.468, 0.018, 0.72), '#0f1012', at(0, 0.52 + i * 0.1, -1.89 - i * 0.004)); // ribs right round
    for (const s of [1, -1]) {
      b.add('paint', plate(1.47, 2.27, 0.42, 1.24, 0.12, 0.022, 0.245 * s, 0.01, 0.05), '#fff');
      b.add('gloss', plate(1.55, 2.18, 0.5, 0.98, 0.09, 0.012, 0.262 * s, 0.006, 0.03), '#101114');
      for (let i = 0; i < 4; i++) b.add('plastic', box(0.012, 0.022, 0.42 - i * 0.03), '#2c2f35', at(0.274 * s, 0.58 + i * 0.075, -1.86));
      write(b, 'X1', 0.264 * s, [2.0, 1.11], 0.15, '#17181b', 'plastic');
      for (const [f, y] of [[1.54, 0.48], [2.2, 0.48], [1.6, 1.18], [2.26, 1.18]]) bolt(b, 0.262 * s, -f, y, s, 0.016);
      // The red panel under the seat
      b.add('gloss', panel(round([[0.86, 1.22], [1.3, 1.16], [1.36, 1.36], [0.8, 1.38]], 0.05), 0.02, 0.23 * s, 0.01), RED);
      b.add('plastic', box(0.01, 0.02, 0.28), BLACK, at(0.247 * s, 1.28, -1.08, -0.08));
      // Shock: silver, its end coils red
      const low = P(0.4 * s, [0.42, 0.18]), top = P(0.3 * s, [0.86, 1.3]), along = t => low.map((v, i) => v + (top[i] - v) * t);
      b.add('metal', tube(low, along(0.5), 0.034, 0.034, 12), CHROME).add('metal', tube(along(0.42), top, 0.056, 0.056, 16), GREY);
      coil(b, along(0.12), along(0.24), 0.088, 0.02, 2, RED); coil(b, along(0.24), along(0.76), 0.088, 0.019, 7, '#c3c7cd'); coil(b, along(0.76), along(0.88), 0.088, 0.02, 2, RED);
      for (const t of [0.1, 0.89]) b.add('metal', tube(along(t - 0.018), along(t + 0.018), 0.112, 0.112, 22), t > 0.5 ? RED : GREY);
      b.add('metal', tube([0.24 * s, top[1], top[2]], [0.36 * s, top[1], top[2]], 0.06, 0.06, 14), SILVER);
    }
  } else {
    b.add('plastic', plate(1.44, 2.38, 0.36, 1.44, 0.1, 0.44, 0, 0.03, 0.06), '#18191d');
    for (const s of [1, -1]) {
      b.add('chrome', plate(1.52, 2.14, 0.48, 1.36, 0.08, 0.02, 0.266 * s, 0.01, 0.04), '#a9aeb7');
      b.add('paint', plate(1.58, 2.08, 0.55, 1.29, 0.06, 0.016, 0.282 * s, 0.006, 0.035), '#fff');
      write(b, '73', 0.296 * s, [1.85, 0.98], 0.26, '#17181b', 'plastic');
      b.add('plastic', box(0.012, 0.03, 0.34), '#17181b', at(0.294 * s, 0.72, -1.83));
      // Shroud in front of it, with its bright stripe, and the row of bolts
      b.add('gloss', panel(round([[2.12, 0.92], [2.56, 0.96], [2.68, 1.5], [2.2, 1.44]], 0.07), 0.05, 0.28 * s, 0.018), DARK);
      b.add('chrome', panel(round([[2.2, 1.18], [2.58, 1.22], [2.6, 1.3], [2.22, 1.26]], 0.03), 0.012, 0.325 * s, 0.005), CHROME);
      for (let i = 0; i < 6; i++) b.add('chrome', new THREE.SphereGeometry(0.022, 12, 8).scale(0.7, 1, 1), CHROME, at(0.262 * s, 0.415, -(1.56 + i * 0.14)));
    }
    b.add('metal', box(0.2, 0.04, 0.26), GREY, at(0, 1.5, -1.92)).add('chrome', tube([-0.07, 1.53, -1.92], [0.07, 1.53, -1.92], 0.022, 0.022, 10), CHROME); // the handle it lifts out by
  }

  // ------------------------------------------------------------ seat, tail
  if (fox) {
    b.add('rubber', cushion([[0.1, 1.7, 1.56, 0.12], [0.13, 1.78, 1.52, 0.2], [0.24, 1.81, 1.5, 0.235], [0.42, 1.78, 1.5, 0.245], [0.62, 1.72, 1.49, 0.25], [1.2, 1.7, 1.49, 0.25], [1.8, 1.71, 1.51, 0.235], [2.12, 1.73, 1.54, 0.2], [2.24, 1.72, 1.58, 0.15], [2.28, 1.68, 1.62, 0.08]]), '#26282c');
    b.add('plastic', plate(0.16, 2.2, 1.44, 1.51, 0.03, 0.36, 0, 0.016), BLACK);
    for (let i = 0; i < 11; i++) b.add('rubber', new THREE.CapsuleGeometry(0.011, 0.4, 3, 8).rotateZ(Math.PI / 2), '#17181a', at(0, 1.703, -(0.7 + i * 0.13)));
    b.add('plastic', box(0.3, 0.12, 0.05), '#3a0507', at(0, 1.6, -0.09)).add('glow', box(0.26, 0.08, 0.012), '#e0141c', at(0, 1.6, -0.062));
  } else {
    b.add('rubber', cushion([[0.42, 1.68, 1.56, 0.14], [0.46, 1.74, 1.52, 0.22], [0.6, 1.76, 1.5, 0.25], [1.3, 1.73, 1.5, 0.255], [2, 1.73, 1.52, 0.24], [2.3, 1.74, 1.56, 0.2], [2.42, 1.72, 1.6, 0.14], [2.46, 1.69, 1.63, 0.07]]), '#17181a');
    b.add('plastic', plate(0.48, 2.34, 1.45, 1.53, 0.03, 0.38, 0, 0.016), BLACK);
    for (let i = 0; i < 9; i++) b.add('rubber', box(0.36, 0.016, 0.09), '#26272b', at(0, 1.738, -(0.72 + i * 0.17))); // tufted across
    for (const s of [1, -1]) {
      bent(b, [P(0.258 * s, [0.44, 1.62]), P(0.262 * s, [1.2, 1.6]), P(0.25 * s, [2.0, 1.62]), P(0.18 * s, [2.36, 1.64])], 0.01, '#b9bec7', 'chrome');
      // Rack
      bent(b, [P(0.24 * s, [0.92, 1.36]), P(0.27 * s, [0.5, 1.4]), P(0.27 * s, [-0.28, 1.42]), P(0.2 * s, [-0.42, 1.42]), P(0, [-0.45, 1.42])], 0.026, CHROME, 'chrome');
      pipe(b, [P(0.26 * s, [0.3, 1.4]), P(0.2 * s, [0.66, 1.02])], 0.022, CHROME, 'chrome');
    }
    for (const f of [0.34, 0.08, -0.18]) b.add('chrome', tube([-0.27, 1.41, -f], [0.27, 1.41, -f], 0.02, 0.02, 10), CHROME);
  }

  // ------------------------------------------------------------ what moves with the back wheel
  for (const s of [1, -1]) {
    if (fox) { pipe(arm, [P(0.31 * s, PIVOT), P(0.36 * s, [0.85, 0.16]), [0.37 * s, 0, 0]], 0.056, '#4a4e55'); pipe(arm, [P(0.36 * s, [0.95, 0.17]), P(0.38 * s, [0.42, 0.2]), [0.37 * s, 0.02, -0.06]], 0.036, '#4a4e55'); }
    else { pipe(arm, [P(0.31 * s, PIVOT), P(0.38 * s, [0.8, 0.24]), [0.39 * s, 0, 0]], 0.064, SILVER); b.add('metal', tube([0.24 * s, PIVOT[1], -PIVOT[0]], [0.34 * s, PIVOT[1], -PIVOT[0]], 0.1, 0.1, 20), SILVER); }
    arm.add('metal', panel(round([[-0.13, -0.09], [0.2, -0.06], [0.2, 0.1], [-0.13, 0.09]], 0.05), 0.03, 0.37 * s, 0.01), fox ? GREY : '#6d7178');
    arm.add('metal', tube([0.36 * s, 0, 0], [0.45 * s, 0, 0], 0.05, 0.046, 6), CHROME);
  }
  const DISC = fox ? -0.31 : 0.32;
  links(arm, -0.315, [-0.02, 0.16], [-1.5, 0.27], '#a3aab3'); links(arm, -0.315, [-0.02, -0.16], [-1.5, -0.13], '#a3aab3');
  arm.add('metal', box(0.09, 0.15, 0.2), GREY, at(Math.abs(DISC), 0.2, -0.2, 0.6));
  hose(arm, [[0.34, 0.24, -0.26], [0.42, 0.3, -0.5], [0.38, 0.28, -0.9], [0.3, 0.3, -1.2]], 0.014);
  pipe(arm, [P(0.44 * -1, [0.96, 0.08]), P(-0.47, [0.3, -0.04])], 0.024, CHROME, 'chrome'); arm.add('rubber', box(0.05, 0.03, 0.1), BLACK, at(-0.47, -0.045, -0.26)); // the stand, folded up
  part(b);
  const swing = new THREE.Group(), carried = new THREE.Group();
  swing.position.set(0, PIVOT[1], -PIVOT[0]);
  carried.position.set(0, -PIVOT[1], PIVOT[0]);
  root.add(swing.add(carried));
  part(arm, carried);
  const look = { radius: RADIUS, wall: fox ? 0.19 : 0.215, rim: fox ? 0.47 : 0.425, knob: fox ? 1.35 : 1.6, reach: 0.24, rimColor: fox ? '#8b929b' : '#c9ced6', discColor: '#b4b9c1' };
  const hub = wheel({ ...look, width: fox ? 0.54 : 0.6, hub: fox ? 0.12 : 0.1, hubColor: fox ? [GREY, '#3a3e45'] : [DARK, SILVER], disc: [0.27, 0.3], sprocket: [0.13, -0.315], sprocketColor: '#4a4e55' });
  for (const s of [1, -1]) { // the motor in the hub, and a line of colour round the tyre's side
    hub.add('metal', tube([0, 0, 0], [0.22 * s, 0, 0], fox ? 0.2 : 0.27, fox ? 0.17 : 0.245, 36), fox ? '#3a3e45' : SILVER);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, r = fox ? 0.13 : 0.2; hub.add('metal', tube([0.215 * s, Math.sin(a) * r, Math.cos(a) * r], [0.232 * s, Math.sin(a) * r, Math.cos(a) * r], 0.014, 0.014, 6), DARK); }
  }
  const rear = part(hub, carried);

  // Rear mudguard on its hinge, so it can bend and snap
  const hinge = [-0.62, 1.3], fender = new THREE.Group(), f = new Mesher(), local = (a, y) => [-a - hinge[0], y - hinge[1]];
  fender.position.set(0, hinge[1], hinge[0]);
  const w = fox ? 0.23 : 0.3, blade = [[0.64, 1.3, 1.24, w * 0.8], [0.42, 1.33, 1.24, w], [0.1, 1.345, 1.24, w], [-0.25, 1.335, 1.22, w], [-0.55, 1.31, 1.21, w * 0.95], [-0.8, 1.275, 1.205, w * 0.8], [-0.94, 1.24, 1.2, w * 0.5], [-1, 1.21, 1.2, w * 0.15]];
  const skin = m => (list, place) => { m.add('gloss', guard(list, place), '#131417').add('gloss', guard(list.map(([a, up, low, half]) => [a, up - 0.014, low, half * 0.97]).reverse(), place), '#0d0e10'); };
  skin(f)(blade, local);
  f.add('paint', guard(blade.slice(1, 7).map(([a, up, , half]) => [a, up + 0.008, up + 0.002, half * 0.32]), local), '#fff');
  if (!fox) { // lamp and indicators
    const [z, y] = local(-0.78, 1.34); f.add('plastic', box(0.24, 0.1, 0.12), BLACK, at(0, y, z)).add('glow', box(0.2, 0.065, 0.012), '#e0141c', at(0, y, z + 0.062));
    for (const s of [1, -1]) f.add('metal', tube([0.1 * s, y, z], [0.26 * s, y, z], 0.018, 0.018, 8), DARK).add('chrome', new THREE.SphereGeometry(0.056, 16, 10).scale(1, 1, 1.2), CHROME, at(0.3 * s, y, z - 0.01)).add('glow', new THREE.SphereGeometry(0.045, 14, 8).scale(1, 1, 0.6), '#d8851a', at(0.3 * s, y, z + 0.04));
  } else for (const s of [1, -1]) { const p = local(0.5, 1.29); f.add('metal', tube([0.2 * s, p[1], p[0]], [0.17 * s, p[1] + 0.16, p[0] - 0.05], 0.018, 0.018, 8), GREY); }
  part(f, fender);
  root.add(fender);
  const tip = local(-1, 1.2), fenderTip = V(0, tip[1], tip[0]);

  // ------------------------------------------------------------ steering. Its own space: y runs up the fork, z = 0 is the fork itself
  const steer = new THREE.Group(), turn = new THREE.Group();
  steer.position.set(0, HEAD[1], HEAD[0]);
  steer.rotation.x = RAKE;
  root.add(steer.add(turn));
  const s = new Mesher(), low = new Mesher(), LEG = fox ? 0.36 : 0.39, S = slope(HEAD, RAKE), upright = (x, y, z) => new THREE.Matrix4().makeRotationX(-RAKE).setPosition(x, y, z), up = fox ? 0.62 : 0.56, bars = -0.09;
  for (const k of [1, -1]) {
    const x = LEG * k, upper = fox ? '#a7adb6' : DARK, lower = fox ? '#7d848e' : SILVER;
    s.add('metal', tube([x, 0.1, 0], [x, -1.2, 0], 0.064, 0.064, 20), upper).add('metal', tube([x, 0.1, 0], [x, 0.135, 0], 0.05, 0.04, 14), RED);
    low.add('metal', tube([x, -1.02, 0], [x, -FORK - 0.03, 0], 0.09, 0.082, 22), lower).add('rubber', tube([x, -1.0, 0], [x, -1.06, 0], 0.096, 0.096, 20), BLACK);
    low.add('metal', panel([[-0.1, -FORK - 0.1], [0.1, -FORK - 0.1], [0.1, -FORK + 0.14], [-0.1, -FORK + 0.14]], 0.05, x - 0.02 * k, 0.014), lower).add('metal', tube([x, -FORK, 0], [x + 0.08 * k, -FORK, 0], 0.05, 0.046, 6), CHROME);
    if (!fox) for (let i = 0; i < 5; i++) s.add('rubber', new THREE.TorusGeometry(0.076, 0.02, 7, 20).rotateX(Math.PI / 2), BLACK, at(x, -0.72 - i * 0.055, 0)); // gaiters
    // Bars: up, out and a little back; grips, levers and what holds them
    const mid = [0.12 * k, up - 0.06, bars], bend = [0.34 * k, up, bars + 0.0], far = [0.78 * k, up + 0.03, bars + 0.05], end = [1.18 * k, up + 0.035, bars + 0.11], to = t => far.map((v, i) => v + (end[i] - v) * t);
    bent(s, [[0, up - 0.06, bars], mid, bend, [0.56 * k, up + 0.03, bars + 0.02], far], 0.04, fox ? '#8f969f' : CHROME, fox ? 'metal' : 'chrome');
    s.add('rubber', tube(far, end, 0.064, 0.064, 18), '#121213').add('rubber', tube(to(-0.01), to(0.05), 0.095, 0.095, 18), '#121213').add('metal', tube(end, to(1.04), 0.064, 0.055, 14), SILVER);
    for (let i = 0; i < 8; i++) s.add('rubber', tube(to(0.14 + i * 0.1), to(0.165 + i * 0.1), 0.07, 0.07, 16), '#1d1e20');
    s.add('metal', tube([0.62 * k, up + 0.02, bars - 0.07], [1.08 * k, up + 0.02, bars - 0.06], 0.02, 0.015, 8), SILVER).add('metal', new THREE.SphereGeometry(0.025, 10, 8), SILVER, at(1.08 * k, up + 0.02, bars - 0.06)).add('plastic', box(0.14, 0.09, 0.11), BLACK, at(0.62 * k, up + 0.02, bars - 0.01));
    s.add('metal', tube([0.09 * k, 0.06, -0.01], [0.09 * k, up - 0.05, bars], 0.04, 0.038, 14), fox ? GREY : DARK).add('metal', box(0.09, 0.1, 0.13), fox ? GREY : DARK, at(0.09 * k, up - 0.06, bars));
    for (const z of [-0.045, 0.045]) s.add('metal', tube([0.09 * k, up - 0.01, bars + z], [0.09 * k, up + 0.005, bars + z], 0.012, 0.012, 6), CHROME);
  }
  for (const [y, h] of [[0.03, 0.09], [-0.42, 0.12]]) {
    s.add('metal', panel(round([[-0.13, y - h / 2], [0.13, y - h / 2], [0.13, y + h / 2], [-0.13, y + h / 2]], 0.03), LEG * 1.7, 0, 0.012), fox ? '#26282c' : '#3a3d43');
    for (const k of [1, -1]) s.add('metal', tube([LEG * k, y - h / 2, 0], [LEG * k, y + h / 2, 0], 0.105, 0.105, 22), fox ? '#26282c' : '#3a3d43');
  }
  if (!fox) low.add('metal', tube([-LEG, -1.1, -0.085], [LEG, -1.1, -0.085], 0.036, 0.036, 14), DARK); // the brace
  // Lamp
  if (fox) { const y = -0.17, z = -0.26, m = upright(0, y, z);
    s.add('plastic', soft(new THREE.ExtrudeGeometry(new THREE.Shape(round([[-0.23, -0.18], [0.23, -0.18], [0.23, 0.2], [-0.23, 0.2]], 0.07).map(p => new THREE.Vector2(...p))), { depth: 0.24, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 3 }).translate(0, 0, -0.16)), DARK, m);
    s.add('chrome', plateZ(0.4, 0.3, 0.012), '#8d939b', upright(0, y, z).multiply(at(0, 0.01, -0.2))).add('glow', plateZ(0.35, 0.115, 0.012), '#eef4ff', upright(0, y, z).multiply(at(0, 0.075, -0.212))).add('glow', plateZ(0.35, 0.115, 0.012), '#c9d6ea', upright(0, y, z).multiply(at(0, -0.055, -0.212)));
  } else { const m = upright(0, -0.18, -0.27), turned = (r, r2, d) => new THREE.CylinderGeometry(r, r2, d, 40).rotateX(-Math.PI / 2);
    s.add('metal', turned(0.24, 0.14, 0.24), DARK, m).add('chrome', new THREE.TorusGeometry(0.235, 0.024, 10, 44), CHROME, m.clone().multiply(at(0, 0, -0.12)));
    s.add('glow', new THREE.SphereGeometry(0.215, 28, 14).scale(1, 1, 0.22), '#e6eeff', m.clone().multiply(at(0, 0, -0.12))).add('chrome', turned(0.075, 0.075, 0.02), CHROME, m.clone().multiply(at(0, 0, -0.17)));
    for (const k of [1, -1]) s.add('metal', box(0.05, 0.08, 0.2), DARK, at(0.3 * k, -0.2, -0.13));
  }
  // Screen, cables
  s.add('plastic', box(0.24, 0.05, 0.17), BLACK, at(0, up + 0.04, bars, 0.5)).add('dash2', box(0.19, 0.012, 0.125), '#fff', at(0, up + 0.066, bars + 0.013, 0.5));
  for (const k of [1, -1]) hose(s, [[0.62 * k, up + 0.02, bars - 0.06], [0.42 * k, up - 0.1, bars - 0.2], [0.26 * k, 0.12, -0.2], [0.18 * k, -0.2, -0.06], [0.1 * k, -0.42, 0.08]], 0.014);
  hose(s, [[0.6, up + 0.02, bars - 0.08], [0.52, up - 0.2, -0.24], [LEG + 0.1, -0.3, -0.12], [LEG + 0.09, -1, -0.03]], 0.014); hose(low, [[LEG + 0.09, -1, -0.03], [LEG + 0.11, -1.4, 0.03], [LEG + 0.02, -FORK + 0.32, 0.14]], 0.014);
  // Front mudguard: close over the tyre, and it goes up and down with it
  const over = Array.from({ length: 9 }, (_, i) => { const a = (-0.5 + i / 8 * 1.5) + 0.12, r = RADIUS + 0.13, half = (fox ? 0.27 : 0.33) * (i === 0 || i === 8 ? 0.62 : 1); return [a, r, half]; }).map(([a, r, half]) => [a, 0, 1, half]);
  const near = (a, t) => [-Math.sin(a) * (RADIUS + 0.13 - t * 0.075), -FORK + Math.cos(a) * (RADIUS + 0.13 - t * 0.075)];
  low.add('gloss', guard(over, near), '#131417').add('gloss', guard(over.map(([a, , , h]) => [a, 0.15, 1, h * 0.97]).reverse(), near), '#0d0e10').add('paint', guard(over.slice(1, 8).map(([a, , , h]) => [a, -0.1, -0.05, h * 0.32]), near), '#fff');
  for (const k of [1, -1]) for (const a of [-0.2, 0.5]) { const [z, y] = near(a, 0.8); low.add('metal', tube([(fox ? 0.26 : 0.32) * k, y, z], [LEG * k, -FORK + 0.5, 0], 0.016, 0.016, 8), fox ? GREY : CHROME); }
  low.add('metal', box(0.09, 0.2, 0.13), GREY, at(0.3, -FORK + 0.24, 0.16));
  part(s, turn);
  const slider = new THREE.Group();
  turn.add(slider);
  part(low, slider);
  const front = part(wheel({ ...look, width: fox ? 0.5 : 0.58, hub: 0.1, hubColor: fox ? [GREY, '#3a3e45'] : [DARK, SILVER], disc: [0.27, 0.29] }), slider);
  front.position.y = -FORK;

  const grips = [1, -1].map(k => { const o = new THREE.Object3D(); o.position.set(0.99 * k, up + 0.032, bars + 0.08); turn.add(o); return o; });
  // How far each wheel has moved up from its resting place, in units: the back one with the swingarm, the front one along the fork.
  const reach = Math.hypot(...PIVOT), droop = Math.asin(PIVOT[1] / reach);
  const suspend = (squat, dive) => {
    swing.rotation.x = Math.asin(Math.max(-0.6, Math.min(0.6, (PIVOT[1] - squat) / reach))) - droop;
    slider.position.y = dive;
  };
  return {
    root, rear, front, turn, suspend, fender, fenderTip, grips, paint: materials().paint,
    middle: V(0, 0.62, -1.9), gyre: 1.22, radius: RADIUS, near: 0.87, bright: fox ? 2.1 : 1.8,
    hull: [[0, -0.87, 0], [0, -0.6, 0.62], [0, -0.87, -BASE], [0, -0.6, -4.34], [0, 0, -4.59], [0, 0, 0.87], [1.18, 2.4, -2.5], [-1.18, 2.4, -2.5], [0.7, 0.08, -1.36], [-0.7, 0.08, -1.36], [0, 1.2, 1], [0, 1.72, -0.2], [0, 1.9, -3.1], [0.28, 1, -2.2], [-0.28, 1, -2.2], [0.24, 1.6, -0.6], [-0.24, 1.6, -0.6]].map(p => V(...p)),
    fit: { seat: [-0.27, 0.22], pegs: [-0.055, 0.19] },
  };
}
// A flat plate with round corners that faces forward.
export function plateZ(wide, tall, thick) {
  const s = new THREE.Shape(round([[-wide / 2, -tall / 2], [wide / 2, -tall / 2], [wide / 2, tall / 2], [-wide / 2, tall / 2]], tall * 0.25).map(p => new THREE.Vector2(...p)));
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -thick);
}
