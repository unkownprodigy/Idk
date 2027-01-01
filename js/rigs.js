// Four more to ride, made here: a BMX with no motor, a quad, a mini bike, and an old scrambler somebody left in a barn, which he puts right part by part.
// Bike space as in moped.js: origin at the rear axle, forward is -z, right is +x, and places are written [forward, up].
import * as THREE from 'three';
import { Mesher, at, box, tube, panel as flat } from './mesher.js';
import { guard, soft, wheel, ring, materials, links, bolt, hose } from './parts.js';
import { round, plate, pipe, bent, coil, cushion, plateZ } from './moped.js';
import { worn } from './nature.js';
import { lit } from './night.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), P = (x, [f, y]) => [x, y, -f], panel = (...a) => soft(flat(...a)), LR = [1, -1];
const BLACK = '#15171a', DARK = '#26282d', GREY = '#3a3e45', SILVER = '#9aa0a9', CHROME = '#c3c8cf', RED = '#b5181e', CREAM = '#d9cfb4', GUM = '#8a5a34';
export const ball = (r, ...s) => { const g = new THREE.SphereGeometry(r, 18, 12); return s.length ? g.scale(...s) : g; };
// A wheel's mudguard: an arc round its axle, from angle a to b (0 is straight up, forward is negative), this far out.
export const hood = (from, to, r, half, n = 9) => { const list = Array.from({ length: n }, (_, i) => [from + (to - from) * i / (n - 1), 0, 1, half * (i && i < n - 1 ? 1 : 0.72)]), place = (a, t) => [Math.sin(a) * (r - t * 0.07), Math.cos(a) * (r - t * 0.07)]; return [guard(list, place), guard(list.map(([a, , , h]) => [a, 0.14, 1, h * 0.97]).reverse(), place)]; };

// The moving parts every one of them has, hung where they belong. o: base (to the front axle), head [forward, up], radius, pivot (of the swingarm), tip (of the rear mudguard), flat.
export function rig(o) {
  const root = new THREE.Group(), { base, head, radius, pivot = [1, 0.1], hinge = [-0.55, 1], tip } = o, rake = Math.atan2(base - head[0], head[1]), fork = Math.hypot(base - head[0], head[1]);
  const swing = new THREE.Group(), carried = new THREE.Group(), steer = new THREE.Group(), turn = new THREE.Group(), slider = new THREE.Group(), fender = new THREE.Group();
  swing.position.set(0, pivot[1], -pivot[0]); carried.position.set(0, -pivot[1], pivot[0]); root.add(swing.add(carried));
  steer.position.set(0, head[1], -head[0]); steer.rotation.x = rake; root.add(steer.add(turn.add(slider))); fender.position.set(0, hinge[1], hinge[0] * -1); root.add(fender);
  const add = (m, to) => { const g = m.group(materials()); to.add(g); return g; }, reach = Math.hypot(...pivot), droop = Math.asin(pivot[1] / reach);
  const suspend = o.stiff ? () => {} : (squat, dive) => { swing.rotation.x = Math.asin(Math.max(-0.6, Math.min(0.6, (pivot[1] - squat) / reach))) - droop; slider.position.y = dive; };
  return { root, swing, carried, turn, slider, fender, add, suspend, rake, fork, done(rear, front, grips, more) {
    const w = base + radius, hands = grips.map(p => { const g = new THREE.Object3D(); g.position.set(...p); turn.add(g); return g; }), y = head[1] + 0.4;
    return { root, rear, front, turn, suspend, fender, fenderTip: V(0, tip[1] - hinge[1], -tip[0] + hinge[0]), grips: hands, paint: materials().paint, radius,
      hull: [[0, -radius, 0], [0, -radius * 0.7, radius * 0.7], [0, -radius, -base], [0, -radius * 0.7, -base - radius * 0.7], [0, 0, -w], [0, 0, radius], [1.1, y + 0.25, -head[0] + 0.15], [-1.1, y + 0.25, -head[0] + 0.15], [0.68, 0, -1.3], [-0.68, 0, -1.3], [0, tip[1], -tip[0]], [0, head[1], -head[0] - 0.2], [0.25, 0.9, -base * 0.5], [-0.25, 0.9, -base * 0.5]].map(p => V(...p)), ...more };
  } };
}
// Bars: a line of points on the right, the left is its mirror. Gives back where the hands go.
export function bars(s, line, r, color, set = 'metal', grip = '#151516', lever = SILVER) {
  for (const k of LR) {
    const pts = line.map(([x, y, z]) => [x * k, y, z]), end = pts.at(-1), from = pts.at(-2), to = t => from.map((v, i) => v + (end[i] - v) * t); bent(s, pts.slice(0, -1).concat([to(0.15)]), r, color, set);
    s.add('rubber', tube(to(0), end, r * 1.55, r * 1.5, 18), grip).add('rubber', tube(to(-0.02), to(0.05), r * 2.3, r * 2.3, 18), grip).add('rubber', tube(to(0.97), to(1.03), r * 2, r * 1.8, 18), grip); for (let i = 0; i < 8; i++) s.add('rubber', tube(to(0.13 + i * 0.1), to(0.155 + i * 0.1), r * 1.68, r * 1.68, 14), '#1e1f21');
    if (lever) { const q = to(-0.12), e = to(0.85); s.add('metal', tube([q[0], q[1] - 0.01, q[2] - 0.05], [e[0], e[1] - 0.02, e[2] - 0.13], 0.02, 0.014, 8), lever).add('metal', ball(0.024), lever, at(e[0], e[1] - 0.02, e[2] - 0.13)).add('metal', box(0.1, 0.07, 0.09), BLACK, at(q[0], q[1], q[2] - 0.02)); }
  }
  const a = line.at(-2), b = line.at(-1); return LR.map(k => [(a[0] * 0.38 + b[0] * 0.62) * k, a[1] * 0.38 + b[1] * 0.62 + 0.02, a[2] * 0.38 + b[2] * 0.62]);
}

// ================================================================ BMX
// A parked city scooter, in one piece: paint is multiplied by each one's own colour.
export function scooter(near) {
  const o = new Mesher(), n = near ? 12 : 6, P = '#ffffff', K = '#26282b', S = '#9ca1a6', tyre = new THREE.TorusGeometry(0.62, 0.2, near ? 8 : 4, near ? 18 : 9).rotateY(Math.PI / 2);
  for (const z of [-1.95, 1.95]) o.add('t', tyre, '#1a1a1b', at(0, 0.8, z)).add('t', new THREE.CylinderGeometry(0.46, 0.46, 0.2, n).rotateZ(Math.PI / 2), S, at(0, 0.8, z));
  const body = (r, l, x, y, z, sx, sy, c, t = 0) => o.add('t', new THREE.SphereGeometry(r, n, near ? 10 : 5).scale(sx, sy, l), c, new THREE.Matrix4().makeRotationX(t).setPosition(x, y, z));
  body(0.72, 1.75, 0, 1.55, 1.35, 0.78, 0.8, P); body(0.62, 0.95, 0, 1.28, -1.95, 0.62, 0.72, P); o.add('t', box(1.15, 0.2, 1.7), K, at(0, 0.95, -0.35)).add('t', box(1.35, 1.9, 0.16), P, new THREE.Matrix4().makeRotationX(-0.26).setPosition(0, 1.95, -1.35)).add('t', box(0.9, 0.34, 2.1), K, at(0, 2.3, 1.15));
  o.add('t', tube([0, 0.9, -1.85], [0, 3.1, -1.3], 0.12, 0.12, 6), S).add('t', box(0.95, 0.55, 0.7), P, at(0, 3.05, -1.35)).add('t', tube([-1.05, 3.2, -1.1], [1.05, 3.2, -1.1], 0.08, 0.08, 6), K).add('t', new THREE.SphereGeometry(0.24, n, 6), '#dfe5e8', at(0, 3.05, -1.72)).add('t', box(0.5, 0.22, 0.12), '#8c1f1a', at(0, 1.8, 2.55));
  if (near) { for (const s of [-1, 1]) o.add('t', tube([s * 0.8, 3.2, -1.1], [s * 1.05, 3.75, -1.2], 0.03, 0.03, 4), K).add('t', new THREE.SphereGeometry(0.2, 8, 6).scale(1, 0.8, 0.3), K, at(s * 1.1, 3.85, -1.2)); o.add('t', box(1, 0.8, 0.9), K, at(0, 2.6, 2.5)).add('t', tube([0.6, 0.75, 0.6], [0.72, 0.9, 2.3], 0.16, 0.2, 8), '#5d6164'); }
  return o.geometry('t');
}
export function buildBmx() {
  const R = 0.765, o = rig({ base: 2.86, head: [2.28, 1.46], radius: R, hinge: [0.55, 1.0], tip: [-0.84, 0.62], stiff: true }), b = new Mesher(), s = new Mesher(), f = new Mesher(), BB = [1.12, 0.1], up = [2.34, 1.28], low = [2.42, 1.06];
  const t = (a, c, r, color = '#fff', set = 'paint') => b.add(set, tube(a, c, r, r, 18), color);
  t(P(0, up), P(0, [0.98, 1.0]), 0.052); t(P(0, low), P(0, BB), 0.062); t(P(0, BB), P(0, [0.96, 1.08]), 0.05); b.add('paint', tube(P(0, [2.45, 1.0]), P(0, [2.27, 1.4]), 0.078, 0.078, 22), '#fff');
  for (const y of [0.99, 1.41]) { const k = 2.455 - (y - 0.99) * 0.44; b.add('metal', tube(P(0, [k, y - 0.02]), P(0, [k - 0.012, y + 0.03]), 0.092, 0.092, 22), SILVER); }
  b.add('paint', panel(round([[2.1, 1.19], [2.33, 1.25], [2.4, 1.08], [2.2, 0.98]], 0.04), 0.03, 0, 0.008), '#fff'); // the gusset
  for (const k of LR) { t(P(0.05 * k, [0.98, 0.98]), P(0.19 * k, [0.02, 0.04]), 0.028); t(P(0.07 * k, BB), P(0.19 * k, [0.03, 0.0]), 0.03); b.add('metal', panel(round([[-0.1, -0.06], [0.14, -0.05], [0.14, 0.07], [-0.1, 0.06]], 0.04), 0.03, 0.19 * k, 0.006), DARK);
    b.add('metal', tube([0.2 * k, 0, 0], [0.52 * k, 0, 0], 0.062, 0.062, 20), SILVER); for (let i = 0; i < 9; i++) b.add('metal', tube([(0.24 + i * 0.03) * k, 0, 0], [(0.25 + i * 0.03) * k, 0, 0], 0.068, 0.068, 20), GREY); } // the pegs on the axle, to grind on
  b.add('metal', tube(P(0, [0.965, 1.06]), P(0, [0.94, 1.26]), 0.042, 0.042, 16), CHROME).add('metal', tube(P(0, [0.968, 1.05]), P(0, [0.96, 1.11]), 0.066, 0.066, 18), BLACK); // post and its clamp
  b.add('rubber', cushion([[0.48, 1.42, 1.36, 0.1], [0.54, 1.45, 1.32, 0.2], [0.68, 1.44, 1.29, 0.22], [0.92, 1.4, 1.28, 0.15], [1.2, 1.39, 1.3, 0.075], [1.36, 1.38, 1.31, 0.05], [1.4, 1.36, 1.33, 0.02]]), '#17181a').add('metal', box(0.06, 0.03, 0.42), SILVER, at(0, 1.27, -0.92));
  links(b, 0.24, [0, 0.1], [-BB[0], BB[1] + 0.21], '#8f959d'); links(b, 0.24, [0, -0.1], [-BB[0], BB[1] - 0.21], '#8f959d'); b.add('metal', tube(P(-0.14, BB), P(0.14, BB), 0.085, 0.085, 22), GREY);
  hose(b, [P(0.03, [2.2, 1.36]), P(0.07, [1.6, 1.2]), P(0.05, [1.05, 0.98]), P(0.06, [0.72, 0.72])], 0.011); b.add('metal', box(0.24, 0.06, 0.07), DARK, at(0, 0.7, -0.5, 0.6));
  o.add(b, o.root);
  // The cranks: they go round with the back wheel when he pedals, and his feet with them.
  const crank = new THREE.Group(), c = new Mesher(), spins = [], LONG = 0.5; crank.position.set(0, BB[1], -BB[0]); o.root.add(crank);
  c.add('metal', ring(0.21, 0.026, 0.014, 0.24, 5), DARK).add('metal', tube([-0.27, 0, 0], [0.33, 0, 0], 0.048, 0.048, 14), CHROME); for (let i = 0; i < 5; i++) { const a = i * 1.2566; c.add('metal', tube([0.24, 0, 0], [0.24, Math.sin(a) * 0.2, Math.cos(a) * 0.2], 0.02, 0.02, 6), DARK); }
  for (const k of LR) c.add('metal', tube([0.33 * k, 0, 0], [0.36 * k, 0, -LONG * k], 0.046, 0.036, 12), CHROME).add('metal', ball(0.056), CHROME, at(0.33 * k, 0, 0)); o.add(c, crank);
  for (const k of LR) { const g = new THREE.Group(), m = new Mesher(); g.position.set(0.54 * k, 0, -LONG * k); m.add('plastic', plateZ(0.3, 0.3, 0.05).rotateX(Math.PI / 2).translate(0, 0.025, 0), '#d8d6cf').add('metal', tube([-0.18 * k, 0, 0], [0.13 * k, 0, 0], 0.026, 0.026, 10), CHROME); for (const x of [-0.1, 0, 0.1]) for (const z of [-0.11, 0.11]) m.add('metal', tube([x, 0.02, z], [x, 0.05, z], 0.01, 0.01, 5), SILVER); o.add(m, g); crank.add(g); spins.push(g); }
  // Steering: one piece fork, tall bars with a brace
  const g1 = o.fork;
  for (const k of LR) { s.add('paint', tube([0.2 * k, -0.42, 0], [0.2 * k, -g1, 0], 0.05, 0.036, 16), '#fff').add('metal', panel(round([[-0.06, -g1 - 0.07], [0.06, -g1 - 0.07], [0.06, -g1 + 0.1], [-0.06, -g1 + 0.1]], 0.03), 0.03, 0.2 * k, 0.006), DARK).add('metal', tube([0.2 * k, -g1, 0], [0.5 * k, -g1, 0], 0.062, 0.062, 20), SILVER); bent(s, [[0.06 * k, 0.1, -0.16], [0.24 * k, 0.16, -0.16], [0.34 * k, 0.72, -0.12], [0.5 * k, 0.94, -0.08]], 0.034, CHROME, 'chrome'); }
  s.add('paint', box(0.46, 0.08, 0.11), '#fff', at(0, -0.44, 0)).add('metal', tube([0, 0.02, 0], [0, 0.16, 0], 0.07, 0.07, 18), BLACK).add('metal', soft(box(0.16, 0.13, 0.25)), DARK, at(0, 0.1, -0.1)).add('chrome', tube([-0.3, 0.52, -0.135], [0.3, 0.52, -0.135], 0.028, 0.028, 12), CHROME);
  s.add('plastic', soft(box(0.44, 0.1, 0.09)), '#fff', at(0, 0.53, -0.14)); // the pad on the brace
  const grips = bars(s, [[0.34, 0.72, -0.12], [0.5, 0.92, -0.08], [0.72, 0.97, -0.02], [1.1, 1.0, 0.06]], 0.034, CHROME, 'chrome', '#151516'); o.add(s, o.turn);
  const look = { radius: R, width: 0.36, wall: 0.115, rim: 0.53, knob: 0.72, rimColor: '#c9ced6', hub: 0.062, hubColor: [SILVER, DARK] };
  const rear = o.add(wheel({ ...look, sprocket: [0.075, 0.24], sprocketColor: GREY }), o.carried), front = o.add(wheel(look), o.slider); front.position.y = -g1;
  // A clip-on mudguard
  const [top, under] = hood(-0.12, 0.95, 1.06, 0.16); f.add('gloss', top.translate(0, -1.02, 0.53), '#131417').add('gloss', under.translate(0, -1.02, 0.53), '#0d0e10').add('metal', tube([0, 0.06, 0.36], [0, 0.14, -0.42], 0.022, 0.022, 8), BLACK); o.add(f, o.fender);
  const pedal = { at: 0, long: LONG, turn(a) { pedal.at = a; crank.rotation.x = a; for (const p of spins) p.rotation.x = -a; } };
  return o.done(rear, front, grips, { middle: V(0, 0.55, -1.45), gyre: 0.95, near: 0.82, bright: 2, crank: pedal, silent: true, fit: { seat: [-0.02, 0.26], pegs: [-0.05, 0.43] } });
}

// ================================================================ quad
export function buildQuad() {
  const R = 0.78, B = 3.85, o = rig({ base: B, head: [2.75, 1.62], radius: R, pivot: [1.35, 0.2], hinge: [0.5, 1.0], tip: [-1.0, 1.02] }), b = new Mesher(), arm = new Mesher(), s = new Mesher(), f = new Mesher(), TRACK = 1.36;
  const t = (a, c, r = 0.06, color = DARK, set = 'metal') => b.add(set, tube(a, c, r, r, 14), color);
  for (const k of LR) {
    bent(b, [P(0.3 * k, [0.3, 1.02]), P(0.3 * k, [1.0, 1.18]), P(0.26 * k, [2.1, 1.34]), P(0.2 * k, [2.75, 1.5]), P(0.24 * k, [3.25, 0.98]), P(0.3 * k, [3.1, 0.0]), P(0.34 * k, [2.2, -0.16]), P(0.34 * k, [1.2, -0.1]), P(0.3 * k, [1.3, 0.5]), P(0.3 * k, [0.9, 1.14])], 0.062, RED); // the frame, painted
    t(P(0.3 * k, [3.2, 0.9]), P(0.2 * k, [4.5, 0.62]), 0.05, SILVER); bent(b, [P(0.2 * k, [4.5, 0.62]), P(0.22 * k, [4.72, 0.8]), P(0.1 * k, [4.74, 0.98]), P(0, [4.74, 1.0])], 0.05, SILVER); t(P(0.28 * k, [3.1, 0.02]), P(0.2 * k, [4.5, 0.6]), 0.045, SILVER); // bumper
    // Foot wells and pegs
    b.add('plastic', soft(box(0.46, 0.05, 1.1)), '#1a1c1f', at(0.82 * k, 0.06, -1.55)); for (let i = 0; i < 6; i++) b.add('plastic', box(0.4, 0.02, 0.05), '#26282c', at(0.82 * k, 0.095, -1.15 - i * 0.16)); b.add('metal', box(0.36, 0.05, 0.2), SILVER, at(0.8 * k, 0.12, -1.5)); for (let i = 0; i < 5; i++) for (const z of [-0.07, 0.07]) b.add('metal', box(0.028, 0.04, 0.028), CHROME, at((0.66 + i * 0.07) * k, 0.16, -1.5 + z)); t(P(0.34 * k, [1.55, -0.1]), P(1.02 * k, [1.55, 0.02]), 0.04, RED);
    // Front wings, one skin over each wheel, and the rear ones
    const wing = (list, half, x) => { const place = (a, h) => [-a, h], g = guard(list.map(([a, y, w = 1]) => [a, y, y - 0.05, half * w]), place); return g.translate(x, 0, 0); };
    b.add('paint', wing([[2.55, 1.28, 0.6], [2.8, 1.34, 0.9], [3.25, 1.28], [3.85, 1.24], [4.3, 1.14], [4.55, 0.98, 0.95], [4.66, 0.86, 0.8]], 0.34, 0.86 * k), '#fff'); b.add('gloss', wing([[2.35, 0.62, 0.7], [2.5, 1.02, 0.9], [2.62, 1.24, 0.9]], 0.3, 0.86 * k), BLACK);
    f.add('paint', wing([[1.3, 0.12, 0.6], [1.1, 0.26, 0.9], [0.7, 0.3], [0.0, 0.25], [-0.6, 0.14], [-0.9, 0.04, 0.9], [-1.0, -0.02, 0.6]].reverse(), 0.36, 0.84 * k).translate(0, 0, 0.5), '#fff');
    // Side panels up to the tank, and the lamps
    b.add('paint', panel(round([[2.0, 1.0], [2.9, 0.98], [3.3, 1.34], [2.7, 1.66], [2.05, 1.5]], 0.09), 0.05, 0.3 * k, 0.03), '#fff'); b.add('gloss', panel(round([[2.2, 1.1], [2.78, 1.08], [2.6, 1.24], [2.2, 1.26]], 0.04), 0.02, 0.36 * k, 0.008), BLACK); for (const [q, y] of [[2.12, 1.4], [2.95, 1.42], [2.9, 1.06]]) bolt(b, 0.345 * k, -q, y, k, 0.02);
    b.add('plastic', ball(0.15, 1.15, 0.72, 1), BLACK, at(0.36 * k, 1.28, -3.98)).add('glow', ball(0.12, 1.15, 0.66, 0.5), '#eef4ff', at(0.36 * k, 1.28, -4.09)); f.add('glow', box(0.2, 0.06, 0.02), '#e0141c', at(0.34 * k, 0.0, 1.38));
    // Double wishbones and long shocks at the front
    const hub = P(1.06 * k, [B, 0]), top = P(0.3 * k, [3.28, 1.24]), low = P(0.86 * k, [B, 0.12]), along = n => low.map((v, i) => v + (top[i] - v) * n);
    for (const [q, y] of [[3.15, 0.1], [3.75, 0.12]]) { t(P(0.28 * k, [q, y]), [hub[0], -0.12, hub[2]], 0.034, SILVER); t(P(0.27 * k, [q, y + 0.42]), [hub[0], 0.22, hub[2]], 0.03, SILVER); }
    b.add('metal', tube(low, along(0.55), 0.036, 0.036, 12), CHROME).add('metal', tube(along(0.45), top, 0.062, 0.062, 16), DARK); coil(b, along(0.14), along(0.86), 0.1, 0.022, 8, RED);
    t([0.16 * k, 0.34, -3.3], [hub[0], 0.06, hub[2] + 0.18], 0.022, CHROME); // track rod
  }
  t(P(0, [3.2, 0.1]), P(0, [3.2, 1.2]), 0.05, RED); for (const [q, y] of [[3.15, 0.1], [3.75, 0.12], [3.15, 0.52], [3.75, 0.54]]) t(P(-0.3, [q, y]), P(0.3, [q, y]), 0.045, RED);
  b.add('paint', guard([[2.4, 1.72, 1.5, 0.16], [2.75, 1.66, 1.42, 0.24], [3.3, 1.48, 1.3, 0.27], [3.9, 1.34, 1.2, 0.24], [4.4, 1.2, 1.12, 0.16]], (a, y) => [-a, y]), '#fff'); // the nose
  b.add('gloss', box(0.3, 0.02, 0.5), BLACK, at(0, 1.44, -3.72, 0.24)); for (let i = 0; i < 4; i++) b.add('plastic', box(0.34, 0.03, 0.035), DARK, at(0, 1.49 - i * 0.035, -3.5 - i * 0.14));
  // Engine: cylinder with fins, cases, pipe
  b.add('metal', panel(round([[1.3, -0.1], [2.4, -0.12], [2.55, 0.3], [2.2, 0.55], [1.4, 0.5]], 0.14), 0.42, 0, 0.05), '#6b7078'); for (let i = 0; i < 8; i++) b.add('metal', soft(box(0.46, 0.028, 0.5)), i % 2 ? '#8d939b' : '#7a8088', at(0, 0.58 + i * 0.07, -2.05 - i * 0.012)); b.add('metal', soft(box(0.38, 0.16, 0.42)), GREY, at(0, 1.18, -2.13));
  for (const k of LR) { b.add('metal', tube([0.24 * k, 0.16, -1.95], [0.34 * k, 0.16, -1.95], 0.24, 0.21, 30), SILVER); for (let i = 0; i < 6; i++) { const a = i * 1.047; bolt(b, 0.34 * k, -1.95 + Math.cos(a) * 0.17, 0.16 + Math.sin(a) * 0.17, k, 0.018); } }
  bent(b, [[0.1, 0.95, -2.36], [0.24, 0.84, -2.62], [0.42, 0.6, -2.5], [0.44, 0.66, -1.9], [0.43, 0.82, -1.2]], 0.07, CHROME, 'chrome'); b.add('metal', tube([0.43, 0.82, -1.24], [0.44, 0.98, -0.2], 0.1, 0.15, 22), SILVER).add('metal', tube([0.44, 0.98, -0.2], [0.44, 1.0, -0.1], 0.15, 0.1, 22), BLACK).add('metal', tube([0.44, 1.0, -0.12], [0.44, 1.005, -0.06], 0.06, 0.06, 14), '#0c0c0d');
  // Tank cover and seat
  b.add('gloss', guard([[1.9, 1.56, 1.2, 0.2], [2.1, 1.72, 1.2, 0.26], [2.45, 1.78, 1.24, 0.24], [2.7, 1.72, 1.3, 0.14]], (a, y) => [-a, y]), BLACK).add('metal', tube([0, 1.76, -2.34], [0, 1.82, -2.34], 0.09, 0.085, 22), CHROME);
  b.add('rubber', cushion([[0.1, 1.5, 1.36, 0.2], [0.16, 1.58, 1.28, 0.27], [0.5, 1.56, 1.24, 0.3], [1.1, 1.5, 1.24, 0.29], [1.6, 1.52, 1.28, 0.24], [2.0, 1.66, 1.4, 0.18], [2.18, 1.74, 1.54, 0.1]]), '#17181a'); for (const k of LR) bent(b, [P(0.3 * k, [0.16, 1.4]), P(0.315 * k, [0.8, 1.38]), P(0.28 * k, [1.6, 1.42]), P(0.2 * k, [2.0, 1.54])], 0.01, RED, 'plastic');
  bent(b, [P(0.28, [0.4, 1.2]), P(0.28, [-0.3, 1.24]), P(0, [-0.4, 1.26]), P(-0.28, [-0.3, 1.24]), P(-0.28, [0.4, 1.2])], 0.045, SILVER); // grab bar
  f.add('plastic', box(1.0, 0.04, 0.5), BLACK, at(0, 0.17, 0.3)); o.add(b, o.root); o.add(f, o.fender);
  // Swingarm, axle, back wheels
  for (const k of LR) pipe(arm, [P(0.2 * k, [1.35, 0.2]), [0.24 * k, 0.05, -0.2], [0.24 * k, 0, 0]], 0.07, SILVER); arm.add('metal', tube([-0.32, 0, 0], [0.32, 0, 0], 0.13, 0.13, 24), GREY); links(arm, 0.1, [0, 0.19], [-1.35, 0.32], '#a3aab3'); links(arm, 0.1, [0, -0.19], [-1.35, 0.06], '#a3aab3');
  const shock = [P(0, [0.55, 0.16]), P(0, [1.05, 1.06])], on = n => shock[0].map((v, i) => v + (shock[1][i] - v) * n); arm.add('metal', tube(on(0), on(0.5), 0.04, 0.04, 12), CHROME); b.add('metal', tube(on(0.5), on(1), 0.07, 0.07, 16), DARK); coil(arm, on(0.1), on(0.9), 0.12, 0.028, 6, RED); o.add(arm, o.carried);
  const fat = (x, wide, mirrored) => { const w = wheel({ radius: R, width: wide, wall: 0.2, rim: 0.4, knob: 1.5, rimColor: '#1c1d1f', hub: 0.09, hubColor: [GREY, SILVER] }), m = new Mesher(); for (const set in w.sets) for (const [g, c] of w.sets[set]) m.add(set, g, c, at(x, 0, 0)); m.add('metal', tube([x - wide * 0.3, 0, 0], [x + wide * 0.3, 0, 0], 0.38, 0.38, 36), '#1a1b1d'); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4; m.add('metal', tube([x + wide * 0.3 * mirrored, Math.cos(a) * 0.16, Math.sin(a) * 0.16], [x + wide * 0.36 * mirrored, Math.cos(a) * 0.16, Math.sin(a) * 0.16], 0.03, 0.03, 6), CHROME); } return m; };
  const back = new Mesher(); for (const k of LR) { const m = fat(TRACK * k, 0.72, k); for (const set in m.sets) (back.sets[set] ||= []).push(...m.sets[set]); } back.add('metal', tube([-TRACK, 0, 0], [TRACK, 0, 0], 0.055, 0.055, 16), SILVER).add('metal', ring(0.24, 0.05, 0.014, 0.1, 4), DARK).add('metal', ring(0.24, 0.05, 0.014, -0.16, 4), '#8d939b');
  const rear = o.add(back, o.carried), front = new THREE.Group(), g1 = o.fork; o.slider.add(front); front.position.y = -g1;
  // The front wheels turn each on its own, not with the bars round the middle: see suspend
  const axle = new THREE.Group(), turners = []; axle.position.set(0, 0, -B); o.root.add(axle);
  for (const k of LR) { const knuckle = new THREE.Group(), roll = new THREE.Group(), m = new Mesher(); knuckle.position.set(1.08 * k, 0, 0); m.add('metal', box(0.1, 0.5, 0.12), GREY, at(0, 0.04, 0)).add('metal', ring(0.2, 0.04, 0.014, 0.08 * k, 4), '#8d939b'); o.add(m, knuckle); o.add(fat(0.27 * k, 0.5, k), roll); knuckle.add(roll); axle.add(knuckle); turners.push([knuckle, roll]); }
  // Bars
  s.add('metal', tube([0, 0.05, 0], [0, -1.0, 0], 0.05, 0.05, 12), DARK).add('metal', box(0.3, 0.08, 0.14), DARK, at(0, 0.1, 0)); const grips = bars(s, [[0, 0.16, 0], [0.16, 0.17, 0], [0.38, 0.44, 0.06], [0.66, 0.5, 0.12], [1.08, 0.49, 0.26]], 0.038, '#23252a', 'metal'); s.add('metal', tube([-0.32, 0.36, 0.04], [0.32, 0.36, 0.04], 0.025, 0.025, 10), '#23252a').add('plastic', soft(box(0.44, 0.13, 0.11)), RED, at(0, 0.37, 0.04)).add('plastic', box(0.22, 0.05, 0.15), BLACK, at(0, 0.3, 0.14, 0.5)).add('dash2', box(0.18, 0.012, 0.11), '#fff', at(0, 0.33, 0.15, 0.5)); o.add(s, o.turn);
  const was = o.suspend, suspend = (squat, dive) => { was(squat, 0); axle.position.y = dive; for (const [k, r] of turners) { k.rotation.y = o.turn.rotation.y * 0.8; r.rotation.x = front.rotation.x; } };
  return Object.assign(o.done(rear, front, grips, { middle: V(0, 0.6, -1.95), gyre: 1.3, near: 1.05, bright: 2, flat: 0.16, fit: { seat: [-0.28, 0.2], pegs: [0.02, 0.05], wide: 0.3 } }), { suspend });
}

// ================================================================ mini bike
export function buildMini() {
  const R = 0.7, B = 2.95, o = rig({ base: B, head: [2.42, 1.5], radius: R, stiff: true, hinge: [0.1, 0.86], tip: [-0.78, 0.5] }), b = new Mesher(), s = new Mesher(), low = new Mesher(), f = new Mesher(), loop = (k, x, pts, r = 0.055) => bent(b, pts.map(p => P(x * k, p)), r, '#fff', 'paint');
  for (const k of LR) { loop(k, 0.19, [[0.0, 0.02], [0.3, 0.55], [0.5, 1.02], [1.1, 1.06], [1.8, 1.08], [2.3, 1.36], [2.38, 1.3], [2.3, 0.9], [2.06, 0.2], [1.9, 0.02], [1.2, -0.04], [0.0, 0.0]]); loop(k, 0.19, [[1.84, 1.06], [1.94, 0.5], [1.92, 0.04]], 0.045);
    b.add('metal', tube([0.2 * k, -0.02, -1.24], [0.72 * k, -0.02, -1.24], 0.045, 0.045, 14), CHROME).add('rubber', tube([0.42 * k, -0.02, -1.24], [0.72 * k, -0.02, -1.24], 0.075, 0.075, 16), BLACK); b.add('metal', tube([0.2 * k, 0, 0], [0.32 * k, 0, 0], 0.05, 0.05, 6), CHROME); }
  for (const [q, y] of [[0.5, 1.02], [1.1, 1.06], [1.8, 1.08], [1.9, 0.02], [1.2, -0.04]]) b.add('paint', tube(P(-0.19, [q, y]), P(0.19, [q, y]), 0.045, 0.045, 12), '#fff'); b.add('paint', tube(P(0, [2.5, 1.18]), P(0, [2.38, 1.5]), 0.085, 0.085, 20), '#fff').add('metal', box(0.44, 0.03, 0.86), DARK, at(0, 0.02, -1.5));
  b.add('rubber', cushion([[0.3, 1.24, 1.12, 0.16], [0.36, 1.32, 1.08, 0.24], [0.6, 1.33, 1.07, 0.26], [1.5, 1.31, 1.08, 0.26], [1.78, 1.3, 1.1, 0.22], [1.84, 1.26, 1.14, 0.14]]), '#1a1a1b'); for (let i = 0; i < 7; i++) b.add('rubber', box(0.42, 0.014, 0.03), '#2a2a2c', at(0, 1.325, -0.55 - i * 0.17));
  // The engine: one cylinder lying back, fins, a fan cover with a pull cord, its little tank, a muffler in a cage
  b.add('metal', soft(box(0.36, 0.44, 0.5)), '#70757d', at(0, 0.28, -1.5)); for (let i = 0; i < 7; i++) b.add('metal', soft(box(0.36, 0.34, 0.022)), i % 2 ? '#9097a0' : '#7c828a', at(0, 0.5, -1.72 - i * 0.05, 0.25));
  b.add('gloss', tube([-0.2, 0.34, -1.48], [-0.34, 0.34, -1.48], 0.3, 0.26, 34), RED).add('plastic', tube([-0.34, 0.34, -1.48], [-0.37, 0.34, -1.48], 0.17, 0.15, 26), BLACK).add('plastic', box(0.05, 0.05, 0.14), BLACK, at(-0.36, 0.58, -1.4)); for (let i = 0; i < 12; i++) { const a = i * 0.5236; b.add('plastic', box(0.012, 0.03, 0.08), '#160507', at(-0.345, 0.34 + Math.sin(a) * 0.215, -1.48 + Math.cos(a) * 0.215, -a)); }
  b.add('gloss', soft(box(0.34, 0.24, 0.42)), '#e6e3da', at(0.02, 0.76, -1.36)).add('metal', tube([0.02, 0.88, -1.36], [0.02, 0.94, -1.36], 0.06, 0.055, 18), BLACK).add('plastic', soft(box(0.16, 0.24, 0.24)), BLACK, at(0.22, 0.6, -1.62));
  bent(b, [[0.08, 0.5, -2.02], [0.2, 0.42, -2.1], [0.3, 0.32, -1.9], [0.32, 0.3, -1.6]], 0.045, CHROME, 'chrome'); b.add('metal', tube([0.32, 0.3, -1.64], [0.33, 0.34, -1.0], 0.1, 0.1, 20), SILVER).add('metal', tube([0.33, 0.34, -1.0], [0.33, 0.35, -0.94], 0.05, 0.04, 12), '#0c0c0d'); for (let i = 0; i < 6; i++) b.add('metal', box(0.012, 0.17, 0.04), BLACK, at(0.432, 0.32, -1.1 - i * 0.09));
  b.add('metal', tube([0.2, 0.2, -1.34], [0.27, 0.2, -1.34], 0.13, 0.13, 24), DARK); links(b, 0.24, [0, 0.19], [-1.34, 0.32], '#8f959d'); links(b, 0.24, [0, -0.19], [-1.34, 0.08], '#8f959d'); o.add(b, o.root);
  const [top, under] = hood(-0.5, 1.15, 0.86, 0.27); f.add('paint', top.translate(0, -0.86, 0.1), '#fff').add('gloss', under.translate(0, -0.86, 0.1), BLACK); f.add('plastic', ball(0.09, 1.2, 0.8, 0.7), BLACK, at(0, -0.2, 0.79)).add('glow', ball(0.07, 1.2, 0.8, 0.5), '#e0141c', at(0, -0.2, 0.84)); o.add(f, o.fender);
  const g1 = o.fork; for (const k of LR) { s.add('chrome', tube([0.24 * k, 0.1, 0], [0.24 * k, -g1, 0], 0.052, 0.048, 18), CHROME); coil(s, [0.24 * k, -0.34, 0], [0.24 * k, -0.9, 0], 0.085, 0.017, 9, '#b9bec5'); s.add('metal', tube([0.24 * k, -g1, 0], [0.34 * k, -g1, 0], 0.05, 0.05, 6), CHROME); }
  for (const y of [-0.02, -0.34]) s.add('metal', soft(box(0.64, 0.07, 0.2)), DARK, at(0, y, 0)); const lamp = new THREE.Matrix4().makeRotationX(-o.rake).setPosition(0, -0.12, -0.26); s.add('metal', new THREE.CylinderGeometry(0.19, 0.12, 0.18, 32).rotateX(-Math.PI / 2), BLACK, lamp).add('glow', ball(0.17, 1, 1, 0.25), '#eef2ff', lamp.clone().multiply(at(0, 0, -0.09))).add('chrome', new THREE.TorusGeometry(0.185, 0.02, 10, 36), CHROME, lamp.clone().multiply(at(0, 0, -0.09)));
  const grips = bars(s, [[0.1, 0.02, 0], [0.2, 0.2, 0.0], [0.34, 0.74, 0.02], [0.62, 0.84, 0.08], [1.06, 0.82, 0.24]], 0.036, CHROME, 'chrome'); hose(s, [[0.56, 0.8, 0.0], [0.4, 0.5, -0.16], [0.26, 0.1, -0.2], [0.1, -0.3, -0.06]], 0.014); o.add(s, o.turn); o.add(low, o.slider);
  const [ft, fu] = hood(-0.85, 0.75, 0.83, 0.25); s.add('paint', ft.translate(0, -g1, 0), '#fff').add('gloss', fu.translate(0, -g1, 0), BLACK);
  const look = { radius: R, width: 0.52, wall: 0.2, rim: 0.34, knob: 1.25, rimColor: '#d9dce1', hub: 0.1, hubColor: [GREY, SILVER], disc: [0.2, -0.24], reach: 0.18 }, rear = o.add(wheel({ ...look, sprocket: [0.16, 0.24], sprocketColor: GREY }), o.carried), front = o.add(wheel(look), o.slider); front.position.y = -g1;
  return o.done(rear, front, grips, { middle: V(0, 0.5, -1.45), gyre: 0.95, near: 0.84, bright: 2, fit: { seat: [-0.42, 0.3], pegs: [-0.14, 0.31], wide: 0.02 } });
}

// ================================================================ the barn find
export const PARTS = ['Wheels', 'Frame', 'Engine', 'Tank', 'Seat', 'Exhaust'];
let rusty; // one material for all that is rotten: what colour it had, eaten away in patches
const rot = () => rusty ||= worn(lit(rusted(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.15, side: THREE.DoubleSide })), 0, 0.2));
function rusted(m) {
  m.onBeforeCompile = s => {
    s.vertexShader = 'varying vec3 vRot;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRot=position;');
    s.fragmentShader = `varying vec3 vRot; float rh(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5); } float rn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(rh(i),rh(i+vec3(1,0,0)),f.x),mix(rh(i+vec3(0,1,0)),rh(i+vec3(1,1,0)),f.x),f.y),mix(mix(rh(i+vec3(0,0,1)),rh(i+vec3(1,0,1)),f.x),mix(rh(i+vec3(0,1,1)),rh(i+vec3(1,1,1)),f.x),f.y),f.z); }\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float big=rn(vRot*3.1)*.6+rn(vRot*8.3)*.4, fine=rn(vRot*31.), eaten=smoothstep(.5,.66,big+fine*.17), run=rn(vec3(vRot.x*22.,vRot.y*2.2,vRot.z*22.));
      vec3 old=diffuseColor.rgb*(.5+.3*fine)*mix(1.,.55,run*.6), iron=mix(vec3(.035,.014,.008),vec3(.17,.055,.018),fine*.7+run*.3);
      diffuseColor.rgb=mix(old,iron,eaten);`);
  }; m.customProgramCacheKey = () => 'rusted'; return m;
}
export function buildRusty() {
  const R = 0.97, B = 4.1, o = rig({ base: B, head: [3.05, 1.98], radius: R, pivot: [1.5, 0.12], hinge: [0.35, 1.28], tip: [-1.02, 1.12] }), put = PARTS.map(() => [[], []]), g1 = o.fork;
  const whole = (i, make, to) => { const m = new Mesher(); make(m); const good = o.add(m, to), bad = new THREE.Group(), all = new Mesher(); for (const set in m.sets) if (set !== 'led') for (const [g, c] of m.sets[set]) all.add('a', g, set === 'paint' ? '#6b7f86' : c); const old = new THREE.Mesh(all.geometry('a'), rot()); old.castShadow = old.receiveShadow = true; bad.add(old); to.add(bad); put[i][0].push(good); put[i][1].push(bad); return m; };
  // Frame, swingarm, shocks, bars, lamp, mudguards
  whole(1, b => { for (const k of LR) { pipe(b, [P(0.04 * k, [3.0, 1.62]), P(0.3 * k, [2.55, 0.4]), P(0.3 * k, [2.3, -0.1]), P(0.3 * k, [1.35, -0.12]), P(0.28 * k, [1.35, 0.9]), P(0.26 * k, [1.2, 1.46])], 0.058, BLACK); pipe(b, [P(0.05 * k, [2.95, 1.86]), P(0.2 * k, [2.3, 1.56]), P(0.26 * k, [1.2, 1.46]), P(0.26 * k, [-0.1, 1.5])], 0.055, BLACK); pipe(b, [P(0.28 * k, [1.35, 0.3]), P(0.27 * k, [0.45, 1.46])], 0.045, BLACK);
    b.add('metal', tube(P(0.3 * k, [1.62, 0.02]), P(0.72 * k, [1.62, 0.04]), 0.045, 0.045, 12), DARK).add('rubber', tube(P(0.44 * k, [1.62, 0.03]), P(0.74 * k, [1.62, 0.04]), 0.072, 0.072, 16), BLACK);
    const a = P(0.38 * k, [0.16, 0.18]), c = P(0.34 * k, [0.62, 1.42]), on = n => a.map((v, i) => v + (c[i] - v) * n); b.add('chrome', tube(a, on(0.55), 0.04, 0.04, 12), CHROME).add('metal', tube(on(0.45), c, 0.062, 0.062, 16), BLACK); coil(b, on(0.14), on(0.8), 0.1, 0.02, 9, CHROME, 'chrome'); } b.add('metal', tube(P(0, [3.14, 1.5]), P(0, [2.98, 1.94]), 0.1, 0.1, 22), BLACK).add('metal', box(0.5, 0.03, 0.7), DARK, at(0, 1.44, -0.3)); }, o.root);
  whole(1, arm => { for (const k of LR) { pipe(arm, [P(0.32 * k, [1.5, 0.12]), [0.35 * k, 0.02, -0.1], [0.35 * k, 0, 0]], 0.06, BLACK); arm.add('metal', tube([0.35 * k, 0, 0], [0.45 * k, 0, 0], 0.055, 0.05, 6), CHROME); } links(arm, -0.27, [0, 0.26], [-1.72, 0.3], '#8f959d'); links(arm, -0.27, [0, -0.26], [-1.72, 0.02], '#8f959d'); }, o.carried);
  whole(1, f => { const [a, c] = hood(-0.55, 0.98, 1.2, 0.27, 11); f.add('chrome', a.translate(0, -1.28, 0.35), CHROME).add('metal', c.translate(0, -1.28, 0.35), BLACK); for (const k of LR) f.add('metal', tube([0.24 * k, 0.22, 0.25], [0.24 * k, -0.24, 0.66], 0.022, 0.022, 8), CHROME); f.add('metal', box(0.2, 0.16, 0.05), BLACK, at(0, -0.18, 1.3, 0.3)).add('chrome', ball(0.09, 1, 1, 0.8), CHROME, at(0, -0.06, 1.28)); }, o.fender);
  let grips; whole(1, s => { for (const k of LR) { s.add('chrome', tube([0.3 * k, 0.12, 0], [0.3 * k, -1.1, 0], 0.058, 0.058, 18), CHROME); for (let i = 0; i < 8; i++) s.add('rubber', new THREE.TorusGeometry(0.075, 0.018, 7, 18).rotateX(Math.PI / 2), BLACK, at(0.3 * k, -0.62 - i * 0.05, 0)); } for (const y of [0.05, -0.38]) s.add('metal', soft(box(0.8, 0.09, 0.24)), DARK, at(0, y, 0.02)); grips = bars(s, [[0, 0.3, 0.08], [0.14, 0.3, 0.08], [0.34, 0.52, 0.1], [0.7, 0.62, 0.16], [1.2, 0.6, 0.34]], 0.038, CHROME, 'chrome'); for (const k of LR) s.add('metal', tube([0.1 * k, 0.05, 0.04], [0.1 * k, 0.32, 0.08], 0.035, 0.035, 12), SILVER);
    const lamp = new THREE.Matrix4().makeRotationX(-o.rake).setPosition(0, -0.1, -0.34); s.add('gloss', new THREE.CylinderGeometry(0.27, 0.17, 0.3, 36).rotateX(-Math.PI / 2), BLACK, lamp).add('chrome', new THREE.TorusGeometry(0.265, 0.025, 10, 40), CHROME, lamp.clone().multiply(at(0, 0, -0.15))).add('chrome', ball(0.245, 1, 1, 0.24), '#dfe6ee', lamp.clone().multiply(at(0, 0, -0.15))); for (const k of LR) s.add('metal', box(0.04, 0.16, 0.3), DARK, at(0.29 * k, -0.14, -0.14)); s.add('chrome', tube([0.14, 0.18, -0.1], [0.14, 0.24, -0.06], 0.13, 0.13, 26), CHROME).add('metal', tube([0.14, 0.235, -0.063], [0.14, 0.245, -0.056], 0.11, 0.11, 26), '#0e0f10'); }, o.turn);
  whole(1, low => { for (const k of LR) low.add('metal', tube([0.3 * k, -0.95, 0], [0.3 * k, -g1 - 0.04, 0], 0.085, 0.078, 20), SILVER).add('metal', tube([0.3 * k, -g1, 0], [0.42 * k, -g1, 0], 0.05, 0.046, 6), CHROME); const [a, c] = hood(-0.75, 0.95, 1.12, 0.25, 11); low.add('chrome', a.translate(0, -g1, 0), CHROME).add('metal', c.translate(0, -g1, 0), BLACK); for (const k of LR) low.add('metal', tube([0.25 * k, -g1 + 0.95, 0.5], [0.3 * k, -g1 + 0.1, 0], 0.016, 0.016, 8), CHROME); }, o.slider);
  // Engine
  whole(2, b => { b.add('metal', panel(round([[1.5, -0.12], [2.3, -0.16], [2.5, 0.2], [2.2, 0.5], [1.5, 0.46]], 0.16), 0.46, 0, 0.05), SILVER); for (const k of LR) { b.add('metal', tube([0.24 * k, 0.16, -2.08], [0.38 * k, 0.16, -2.08], 0.27, 0.23, 34), '#aeb4bc'); b.add('metal', tube([0.24 * k, 0.18, -1.62], [0.33 * k, 0.18, -1.62], 0.19, 0.16, 28), '#aeb4bc'); for (let i = 0; i < 6; i++) { const a = i * 1.047; bolt(b, 0.37 * k, -2.08 + Math.cos(a) * 0.19, 0.16 + Math.sin(a) * 0.19, k, 0.02); } } for (let i = 0; i < 9; i++) b.add('metal', soft(box(0.52 - Math.abs(i - 4) * 0.012, 0.028, 0.56)), i % 2 ? '#a5abb3' : '#8b9199', at(0, 0.56 + i * 0.065, -2.06 - i * 0.016)); b.add('metal', soft(box(0.42, 0.12, 0.46)), '#aeb4bc', at(0, 1.16, -2.2)).add('metal', tube([0, 0.86, -1.78], [0, 0.88, -1.5], 0.1, 0.1, 18), SILVER).add('rubber', tube([0, 0.88, -1.52], [0, 0.9, -1.34], 0.13, 0.15, 20), BLACK).add('metal', tube([0.3, 0.12, -1.66], [0.46, 0.5, -1.36], 0.022, 0.022, 8), CHROME); }, o.root);
  // Tank, side covers
  whole(3, b => { b.add('paint', cushion([[1.72, 1.74, 1.56, 0.12], [1.82, 1.9, 1.5, 0.25], [2.1, 2.02, 1.48, 0.34], [2.5, 2.1, 1.5, 0.37], [2.8, 2.06, 1.56, 0.3], [2.95, 1.96, 1.66, 0.16]]), '#fff').add('chrome', tube([0, 2.06, -2.5], [0, 2.14, -2.5], 0.1, 0.095, 24), CHROME); for (const k of LR) { b.add('rubber', panel(round([[2.0, 1.62], [2.42, 1.6], [2.5, 1.84], [2.06, 1.84]], 0.08), 0.03, 0.34 * k, 0.012), BLACK); b.add('paint', panel(round([[0.72, 0.86], [1.28, 0.8], [1.3, 1.34], [0.78, 1.38]], 0.1), 0.04, 0.3 * k, 0.02), '#fff'); b.add('chrome', box(0.012, 0.07, 0.3), CHROME, at(0.345 * k, 1.1, -1.02)); } }, o.root);
  whole(4, b => { b.add('rubber', cushion([[-0.12, 1.72, 1.56, 0.16], [-0.04, 1.84, 1.5, 0.28], [0.5, 1.82, 1.48, 0.31], [1.1, 1.78, 1.48, 0.29], [1.6, 1.8, 1.52, 0.22], [1.78, 1.8, 1.6, 0.12]]), GUM); for (let i = 0; i < 9; i++) b.add('rubber', box(0.5 - i * 0.012, 0.016, 0.035), '#6d4526', at(0, 1.832 - i * 0.003, -0.1 - i * 0.16)); for (const k of LR) bent(b, [P(0.3 * k, [-0.05, 1.6]), P(0.32 * k, [0.6, 1.58]), P(0.28 * k, [1.3, 1.58]), P(0.2 * k, [1.68, 1.62])], 0.014, CHROME, 'chrome'); }, o.root);
  whole(5, b => { bent(b, [[0.08, 1.0, -2.32], [0.18, 0.96, -2.62], [0.38, 0.72, -2.62], [0.44, 0.5, -2.2], [0.44, 0.62, -1.6], [0.44, 0.8, -1.1]], 0.06, CHROME, 'chrome'); b.add('chrome', tube([0.44, 0.78, -1.16], [0.46, 1.06, 0.1], 0.085, 0.115, 24), CHROME).add('metal', tube([0.46, 1.06, 0.1], [0.46, 1.075, 0.17], 0.07, 0.06, 16), '#0c0c0d'); for (let i = 0; i < 7; i++) b.add('metal', box(0.014, 0.03, 0.14), BLACK, at(0.55, 0.9 + i * 0.022, -0.78 + i * 0.1)); }, o.root);
  // Wheels: each in a group of its own that turns, with both states in it
  const look = { radius: R, width: 0.46, wall: 0.16, rim: 0.66, knob: 1, rimColor: CHROME, hub: 0.13, hubColor: [SILVER, '#8b9199'] }, rear = new THREE.Group(), front = new THREE.Group(); o.carried.add(rear); o.slider.add(front); front.position.y = -g1;
  const into = (w, to) => { const good = o.add(w, to), all = new Mesher(); for (const set in w.sets) if (set !== 'led') for (const [g, c] of w.sets[set]) all.add('a', g, set === 'rubber' ? '#3a3632' : c); const old = new THREE.Mesh(all.geometry('a'), rot()); old.castShadow = true; to.add(old); put[0][0].push(good); put[0][1].push(old); }; into(wheel({ ...look, sprocket: [0.22, -0.27], sprocketColor: GREY }), rear); into(wheel(look), front);
  const restore = have => put.forEach(([good, bad], i) => { const on = have.includes(i); good.forEach(g => { g.visible = on; }); bad.forEach(g => { g.visible = !on; }); }); restore([]);
  return o.done(rear, front, grips, { middle: V(0, 0.68, -1.9), gyre: 1.3, near: 0.98, bright: 1.8, restore, fit: { seat: [0.02, 0.1], pegs: [-0.08, -0.06] } });
}
