// Hair to choose from, and what goes on a face. Made here in the head's own space, like the helmets in wardrobe.js:
// y up, x to his right, forward -z, and the origin at the top of the neck.
import * as THREE from 'three';
import { hull, skin, merge } from './wardrobe.js';

const SCALP = hull([[-0.17, 0.2, 0.3, 0.24], [-0.1, 0.212, 0.3, 0.258], [0, 0.23, 0.315, 0.34], [0.06, 0.238, 0.3, 0.36], [0.12, 0.238, 0.278, 0.362]], 0.374, 2.1);
const TAU = Math.PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let seed = 1;
const random = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);
// Where hair begins, by how far round from the front: the forehead, the temple, over the ear, the neck.
const LINE = [[0, 0.205], [0.45, 0.2], [0.8, 0.165], [1.02, 0.09], [1.2, -0.02], [1.42, 0.03], [1.62, 0.085], [1.95, 0.05], [2.25, -0.06], [Math.PI, -0.14]];
const line = a => { a = Math.abs(a); let i = 1; while (i < LINE.length - 1 && a > LINE[i][0]) i++; const [[x0, y0], [x1, y1]] = [LINE[i - 1], LINE[i]]; return y0 + (y1 - y0) * smooth(x0, x1, a); };
const wrap = a => a - TAU * Math.round(a / TAU);
const noise = (x, y, z) => Math.sin(x * 1.7 + 2.1 * Math.sin(y * 1.3 + z)) * Math.sin(y * 1.9 + 1.7 * Math.sin(z * 1.1 + x)) * Math.sin(z * 1.5 + 1.9 * Math.sin(x * 1.2 + y));
// Everything that grows close to the skull. off(point, angle, height): how far it stands off it.
const cap = (off, cols = 72, rows = 26) => skin(cols, rows, (s, t) => {
  const a = wrap((0.5 - s) * TAU), low = line(a), y = low + (SCALP.top - low) * Math.sin(Math.min(1, t) * Math.PI / 2), p = SCALP(a, y);
  const out = V(p.x, (p.y - 0.09) * 0.95, p.z - 0.03).normalize();
  return p.addScaledVector(out, off(p, a, y) * smooth(0, 0.12, t) + (t ? 0.004 : -0.02)); // its edge goes in under the skin
});
// A rope through some points, r(t) thick. flat: how much wider than thick.
function rope(points, r, sides = 6, flat = 1) {
  const path = new THREE.CatmullRomCurve3(points), n = Math.max(3, (points.length - 1) * 2), side = V(0, 0, 0), up = V(0, 0, 0);
  const rings = Array.from({ length: n + 1 }, (_, i) => { const at = path.getPoint(i / n), way = path.getTangent(i / n); side.crossVectors(way, V(at.x, 0, at.z)).normalize(); up.crossVectors(side, way).normalize(); return [at, side.clone(), up.clone(), r(i / n)]; });
  return skin(sides, n, (s, t) => { const [at, x, y, thick] = rings[Math.round(t * n)], a = -s * TAU; return at.clone().addScaledVector(x, Math.cos(a) * thick * flat).addScaledVector(y, Math.sin(a) * thick); });
}
// A strand from the scalp that hangs down: off the face, over the ears, and on to `end`. from: how high up it may start (under a hat it starts lower).
function hang(a, y, end, { from = 9, out = 0.03, part = 1.24, curl = 0, spread = 0.02 } = {}) {
  const points = [], side = Math.sign(a) || 1, was = from < 1 ? Math.max(part + 0.05, Math.abs(a)) : Math.abs(a), top = Math.min(y, from), n = 8, to = Math.max(was, part + 0.3 * (1 - was / part));
  for (let i = 0; i <= n; i++) {
    const t = i / n, h = top + (end - top) * t ** 1.5, k = smooth(Math.min(top, 0.36), 0.17, h), p = SCALP(side * (was + (to - was) * k), Math.max(h, -0.05));
    const flat = Math.max(0.06, Math.hypot(p.x, p.z)), away = (flat + out * smooth(0, 0.2, t) + spread * smooth(0.1, -0.5, h)) / Math.hypot(p.x, p.z || 1e-6);
    points.push(V(p.x * away + curl * Math.sin(t * 9 + a * 5), h + (i ? out * 0.45 * smooth(0.12, 0.34, h) : -0.02), p.z * away + curl * Math.cos(t * 8 + a * 7)));
  }
  return points;
}
// Where strands start, spread evenly: [angle, height]
const roots = (n, low = 0) => Array.from({ length: n }, (_, i) => { const a = wrap(i * 2.39996), least = line(a) + 0.02 + low, t = (i + 0.5) / n; return [a, least + (SCALP.top - 0.02 - least) * t ** 0.8]; }).filter(([a, y]) => Math.abs(a) > 1.02 - 0.35 * smooth(0.2, 0.36, y)); // the front is combed back from a parting
const tint = (a = 0.75, b = 1.2) => new THREE.Color().setScalar(random(a, b));

// Each: a list of [shape, colour (times the chosen one), roughness]. from: how high hair may show; 9 with nothing on.
const HAIR = {
  flat: from => from < 1 ? [] : [[cap((p, a, y) => { // short at the sides, tall and level on top
    p.y += smooth(0.13, 0.25, y) * smooth(0.005, 0.05, y - line(a)) * Math.max(0, 0.475 - p.y); p.x *= 1 + 0.1 * smooth(0.15, 0.3, y); p.z *= 1 + 0.06 * smooth(0.15, 0.3, y);
    return 0.008 + 0.006 * noise(p.x * 70, p.y * 70, p.z * 70);
  }, 110, 44), '#cfcfcf', 0.95]],
  afro: from => from < 1 ? [] : [[cap((p, a, y) => 0.2 * smooth(-0.02, 0.2, y - line(a) + 0.09 * smooth(1.3, 2.2, Math.abs(a))) + 0.02 * noise(p.x * 34, p.y * 34, p.z * 34) + 0.014 * noise(p.x * 80 + 3, p.y * 80, p.z * 80), 150, 70), '#d8d8d8', 0.96]],
  rows: from => [ // braided flat to the head, front to back, with short ends at the neck
    ...from < 1 ? [] : [[cap((p, a, y) => 0.03 * Math.abs(Math.cos(Math.atan2(p.x, p.y + 0.02) * 7)) ** 0.7 * smooth(0, 0.05, y - line(a)) + 0.004 * Math.sin(p.z * 95), 150, 40), '#c4c4c4', 0.8]],
    ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i - 4) * 0.2; return [rope(hang(wrap(a), -0.06, -0.34 - random(0, 0.06), { out: 0.03 }), t => (0.026 + 0.005 * Math.sin(t * 40)) * (1 - 0.5 * t ** 4)), tint(), 0.8]; }),
  ],
  locs: from => [
    ...from < 1 ? [] : [[cap((p, a, y) => (0.022 + 0.02 * Math.abs(Math.cos(Math.atan2(p.z - 0.1, p.y + 0.05) * 9)) ** 0.6) * smooth(0, 0.05, y - line(a)) * (0.35 + 0.65 * smooth(0, 0.035, Math.abs(p.x))) + 0.003 * Math.sin(p.x * 110), 150, 40), '#b5b5b5', 0.9]],
    ...roots(from < 1 ? 60 : 105).map(([a, y], i) => { const front = Math.abs(a) < 0.9; return [rope(hang(a, y, (front ? -0.32 : -0.5) - random(0, 0.14), { from, out: 0.05 + 0.03 * (i % 3), curl: 0.012, spread: 0.06 }), t => 0.029 * (1 - 0.35 * t ** 6) + 0.003 * Math.sin(t * 34 + i), 6), tint(), 0.9]; }),
  ],
  mohawk: from => from < 1 ? [] : [
    [cap((p) => 0.006 + 0.003 * noise(p.x * 60, p.y * 60, p.z * 60)), '#6b6b6b', 0.95],
    ...Array.from({ length: 30 }, (_, i) => { // a fan of spikes from the forehead to the neck
      const t = i / 29, turn = -0.62 + t * 2.75, base = V(random(-0.012, 0.012), 0.08 + 0.29 * Math.cos(turn), (turn < 0 ? 0.27 : 0.36) * Math.sin(turn)), way = V(random(-0.1, 0.1), Math.cos(turn - 0.12), Math.sin(turn - 0.12)).normalize(), tall = 0.2 + 0.1 * Math.sin(t * Math.PI) + random(-0.02, 0.02);
      return [rope([base.clone().addScaledVector(way, -0.04), base.clone().addScaledVector(way, tall * 0.4), base.clone().addScaledVector(way, tall * 0.8), base.clone().addScaledVector(way, tall)], u => 0.05 * (1 - u ** 1.6) + 0.003, 7, 0.9), tint(0.8, 1.25), 0.7];
    }),
  ],
  bun: from => [
    ...from < 1 ? [] : [[cap((p, a, y) => 0.028 * smooth(0, 0.12, y - line(a)) + 0.004 * Math.sin(Math.atan2(p.x, 0.5 - p.y) * 60), 160, 30), '#cccccc', 0.62], [new THREE.SphereGeometry(0.155, 28, 20).applyMatrix4(new THREE.Matrix4().makeScale(1.05, 0.92, 1.05)).translate(0, 0.45, 0.17), '#e0e0e0', 0.65], [new THREE.TorusGeometry(0.085, 0.025, 8, 24).rotateX(1.2).translate(0, 0.35, 0.13), '#555555', 0.8]],
  ],
  pony: from => [
    ...from < 1 ? [] : [[cap((p, a, y) => 0.03 * smooth(0, 0.12, y - line(a)) + 0.004 * Math.sin(Math.atan2(p.x, 0.2 - p.z) * 70), 160, 30), '#cccccc', 0.6]],
    ...Array.from({ length: 13 }, (_, i) => { const a = i / 13 * TAU, r = i ? 0.055 : 0, x = Math.cos(a) * r, y = Math.sin(a) * r, h = from < 1 ? -0.02 : 0.16; return [rope([V(x * 0.5, h + y * 0.5, 0.36), V(x, h + 0.06 + y, 0.5), V(x * 1.5, h - 0.14 + y, 0.61 + y * 0.6), V(x * 1.6, h - 0.42, 0.6 + y), V(x * 1.2, h - 0.72 - random(0, 0.06), 0.56 + y * 0.8)], t => 0.036 * (1 - t ** 3 * 0.85), 6, 1.3), tint(0.8, 1.2), 0.6]; }),
    ...from < 1 ? [] : [[new THREE.TorusGeometry(0.06, 0.022, 8, 20).translate(0, 0.17, 0.42), '#444444', 0.7]],
  ],
  long: from => [
    ...from < 1 ? [] : [[cap((p, a, y) => 0.034 * smooth(0, 0.08, y - line(a)) * (0.3 + 0.7 * smooth(0, 0.04, Math.abs(p.x))) + 0.004 * Math.sin(Math.atan2(p.z - 0.1, p.y + 0.05) * 60), 160, 34), '#bdbdbd', 0.6]],
    ...roots(from < 1 ? 80 : 150).map(([a, y], i) => { const front = Math.abs(a) < 0.9; return [rope(hang(a, y, (front ? -0.45 : -0.62) - random(0, 0.1), { from, out: 0.045 + 0.016 * (i % 3), curl: 0.006, spread: 0.03 }), t => 0.02 * (1 - 0.75 * t ** 5), 5, 2.6), tint(0.72, 1.25), 0.58]; }),
  ],
};
const made = {};
// from: under a hat hair only shows below it.
export function hairdo(kind, head) {
  if (!HAIR[kind]) return null;
  const from = !head || head === 'crown' || head === 'party' ? 9 : head === 'cap' || head === 'beanie' ? 0.06 : -0.3, key = kind + from;
  if (key in made) return made[key];
  seed = 77;
  const parts = HAIR[kind](from);
  return made[key] = parts.length ? merge(parts.map(([g, colour, rough]) => [g, colour, rough, 0, 1])) : null;
}

// ---------------------------------------------------------------- glasses
const ring = (x, y, w, h, corner, thick, bend) => { // a rim round a lens
  const at = t => { const a = t * TAU, c = Math.cos(a), s = Math.sin(a), u = Math.sign(c) * Math.abs(c) ** (2 / corner) * w, v = Math.sign(s) * Math.abs(s) ** (2 / corner) * h; return V(x + u, y + v, bend(x + u)); };
  return skin(40, 6, (s, t) => { const p = at(s), a = t * TAU, out = V(p.x - x, p.y - y, 0).normalize(); return p.addScaledVector(out, Math.cos(a) * thick).add(V(0, 0, Math.sin(a) * thick)); });
};
const lens = (x, y, w, h, corner, bend, off) => skin(18, 10, (s, t) => { const u = 1 - s * 2, v = (t * 2 - 1) * (1 - Math.abs(u) ** corner) ** (1 / corner); return V(x + u * w, y + v * h, bend(x + u * w) + off); });
const arms = (y, wide, z, colour, rough, metal) => [1, -1].map(s => [new THREE.BoxGeometry(0.014, 0.026, 0.4).rotateY(s * 0.07).translate(s * wide, y, z + 0.2), colour, rough, metal]);
const FACES = {
  shades: () => { const bend = x => -0.345 + x * x * 0.9; return [...[1, -1].flatMap(s => [[ring(s * 0.112, 0.008, 0.094, 0.062, 3.4, 0.0095, bend), '#0c0d0f', 0.25, 0], [lens(s * 0.112, 0.008, 0.092, 0.06, 3.4, bend, 0), '#050607', 0.05, 0.6]]), [new THREE.BoxGeometry(0.05, 0.014, 0.018).translate(0, 0.022, -0.344), '#0c0d0f', 0.25, 0], ...arms(0.022, 0.222, -0.3, '#0c0d0f', 0.3, 0)]; },
  round: () => { const bend = x => -0.35 + x * x * 0.75; return [...[1, -1].flatMap(s => [[ring(s * 0.108, 0.006, 0.076, 0.076, 2, 0.006, bend), '#c9a24a', 0.2, 1], [lens(s * 0.108, 0.006, 0.074, 0.074, 2, bend, 0), '#3a1f0c', 0.05, 0.5]]), [new THREE.TorusGeometry(0.03, 0.005, 6, 12, Math.PI).translate(0, 0.004, -0.35), '#c9a24a', 0.2, 1], ...arms(0.022, 0.215, -0.31, '#c9a24a', 0.25, 1)]; },
  wrap: () => { const bend = x => -0.352 + x * x * 1.35 + Math.abs(x) ** 3 * 2.2; return [[lens(0, 0.006, 0.235, 0.068, 5, bend, 0), '#ff7a1e', 0.04, 0.95], [skin(30, 4, (s, t) => { const x = (1 - s * 2) * 0.24; return V(x, 0.064 + t * 0.022, bend(x) - 0.006 * Math.sin(t * Math.PI)); }), '#f2f2f0', 0.3, 0], ...arms(0.035, 0.24, -0.23, '#f2f2f0', 0.35, 0).map(a => a)]; },
};
const worn = {};
export const specs = kind => FACES[kind] ? worn[kind] ||= merge(FACES[kind]().map(([g, c, r, m]) => [g, c, r, m, 0])) : null;
