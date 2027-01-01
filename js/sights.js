// Landmarks that a map only knows the outline of, built from their real measurements and stood where they really are. Metres in here; 3 units each.
import * as THREE from 'three';
import { Mesher, at, tube, box, loft } from './mesher.js';

const M = 3, D = Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t;
const curve = (table, h) => { for (let i = 1; i < table.length; i++) if (h <= table[i][0]) return lerp(table[i - 1][1], table[i][1], (h - table[i - 1][0]) / (table[i][0] - table[i - 1][0])); return table.at(-1)[1]; };
// A tower of four legs that lean in and run together, all lattice. half: how far its faces are from the middle at each height; leg: how thick a leg is there.
function lattice(o, { half, leg, bands, top, paint, r = 0.32 }) {
  const bar = (a, b, w, c) => o.add('trim', tube(a.map(v => v * M), b.map(v => v * M), w * M, w * M, 5), c);
  const corners = h => { const w = curve(half, h), l = Math.min(curve(leg, h), w); return [[w, w], [w - l, w], [w - l, w - l], [w, w - l]]; };
  for (let i = 1; i < bands.length; i++) {
    const [h0, h1] = [bands[i - 1], bands[i]], c = paint((h0 + h1) / 2), a = corners(h0), b = corners(h1), one = curve(half, h1) - curve(leg, h1) < 0.8, w = r * (h0 < top * 0.4 ? 1 : 0.6);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const P = (q, h) => [q[0] * sx, h, q[1] * sz];
      for (let k = 0; k < 4; k++) { if (one && k !== 0) continue; bar(P(a[k], h0), P(b[k], h1), w, c); }
      if (!one) for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; bar(P(a[k], h0), P(b[n], h1), w * 0.5, c); bar(P(a[n], h0), P(b[k], h1), w * 0.5, c); bar(P(b[k], h1), P(b[n], h1), w * 0.5, c); }
    }
    if (one) { const w0 = curve(half, h0), w1 = curve(half, h1); for (let q = 0; q < 4; q++) { const t = (x, z) => q === 0 ? [x, z] : q === 1 ? [z, -x] : q === 2 ? [-x, -z] : [-z, x], a0 = t(w0, w0), a1 = t(w0, -w0), b0 = t(w1, w1), b1 = t(w1, -w1); bar([a0[0], h0, a0[1]], [b1[0], h1, b1[1]], w * 0.6, c); bar([a1[0], h0, a1[1]], [b0[0], h1, b0[1]], w * 0.6, c); bar([b0[0], h1, b0[1]], [b1[0], h1, b1[1]], w * 0.6, c); } }
  }
}
const slab = (o, w, h, y, c, l = w) => o.add('trim', box(w * M, h * M, l * M), c, at(0, (y + h / 2) * M, 0));

function eiffel(o) {
  const iron = '#7a5f45', paint = () => iron, half = [[0, 62.5], [30, 46], [57, 35.4], [85, 26.5], [115, 19.6], [150, 14.2], [200, 9.8], [276, 5.2], [300, 3]], leg = [[0, 25.5], [57, 16], [115, 10.5], [150, 14.2], [300, 9]];
  lattice(o, { half, leg, bands: [0, 9, 18, 27, 36, 45, 57, 66, 76, 86, 96, 106, 115, 125, 135, 145, 156, 168, 180, 193, 206, 220, 234, 248, 262, 276, 288, 300], top: 300, paint, r: 0.5 });
  for (const [y, w, h] of [[57, 71, 4.4], [115, 40, 3.6], [276, 16, 4]]) { slab(o, w, h, y, '#6f553d'); for (const s of [1, -1]) for (const t of [0, 1]) o.add('trim', t ? box(w * M, 3, 0.8) : box(0.8, 3, w * M), '#8a6d50', t ? at(0, (y + h) * M + 1.5, s * w / 2 * M) : at(s * w / 2 * M, (y + h) * M + 1.5, 0)); }
  // The great arches between the feet.
  for (let q = 0; q < 4; q++) { const turn = new THREE.Matrix4().makeRotationY(q * Math.PI / 2); let last = null; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI, x = -Math.cos(a) * 37, y = 12 + Math.sin(a) * 38, z = lerp(58, 40, Math.min(1, y / 57)); if (last) for (const d of [0, 3.4]) o.add('trim', tube([last[0] * M, (last[1] + d) * M, last[2] * M], [x * M, (y + d) * M, z * M], 1.1, 1.1, 5), iron, turn); if (i % 1 === 0) o.add('trim', tube([x * M, y * M, z * M], [x * M, (y + 3.4) * M, z * M], 0.6, 0.6, 4), iron, turn); last = [x, y, z]; } }
  slab(o, 9, 9, 291, '#6f553d'); o.add('trim', tube([0, 300 * M, 0], [0, 330 * M, 0], 3, 0.8, 8), '#8b8f93');
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) o.add('trim', box(27 * M, 4 * M, 27 * M), '#b9ab94', at(sx * 50 * M, 1 * M, sz * 50 * M));
  for (let i = 0; i < 620; i++) { const h = (i * 0.61803 % 1) ** 1.5 * 296, w = curve(half, h), l = Math.min(curve(leg, h), w * 2), side = i % 4, k = w - (i * 0.377 % 1) * l, s = i % 8 < 4 ? 1 : -1, [x, z] = side === 0 ? [w, k * s] : side === 1 ? [-w, k * s] : side === 2 ? [k * s, w] : [k * s, -w]; (o.lights ||= []).push([x * M * 1.01, h * M, z * M * 1.01, 1, 0.74, 0.4, i % 3 ? 9 : 15, 1]); }
  for (const s of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) (o.posts ||= []).push([s[0] * 50 * M, s[1] * 50 * M, 15 * M]);
}
function tokyoTower(o) {
  const paint = h => h > 250 ? (h % 40 < 20 ? '#f1efe9' : '#e2491c') : h > 145 && h < 160 ? '#f1efe9' : '#e2491c';
  lattice(o, { half: [[0, 40], [30, 27], [60, 18.5], [100, 12], [145, 8], [220, 4], [250, 2.6], [333, 0.7]], leg: [[0, 11], [60, 8], [100, 7], [145, 8], [333, 3]], bands: [0, 10, 20, 30, 40, 50, 60, 72, 84, 96, 108, 120, 132, 145, 158, 171, 184, 197, 210, 223, 236, 250, 262, 274, 286, 300, 316, 333], top: 333, paint, r: 0.45 });
  slab(o, 24, 11, 143, '#eceae4'); slab(o, 24.6, 3, 146, '#38424c'); slab(o, 24.6, 3, 150.5, '#38424c'); slab(o, 11, 7, 223, '#eceae4'); slab(o, 11.4, 3, 225, '#38424c'); slab(o, 58, 16, 0, '#d6d1c6', 42);
  for (let i = 0; i < 260; i++) { const h = i * 0.618 % 1 * 320, w = curve([[0, 40], [30, 27], [60, 18.5], [100, 12], [145, 8], [220, 4], [250, 2.6], [333, 0.7]], h), a = i * 2.4; (o.lights ||= []).push([Math.sign(Math.cos(a)) * w * M, h * M, Math.sign(Math.sin(a)) * w * M, 1.1, 0.45, 0.14, 12]); }
  for (const s of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) (o.posts ||= []).push([s[0] * 34 * M, s[1] * 34 * M, 6 * M]);
}
function skytree(o) {
  const c = '#9fb0bd', bar = (a, b, w) => o.add('trim', tube(a.map(v => v * M), b.map(v => v * M), w * M * 1.5, w * M * 1.5, 5), c), R = [[0, 34], [100, 25], [300, 17], [350, 15], [440, 11], [497, 9]], n = 9;
  for (let k = 0; k < 34; k++) { const h0 = k * 14.6, h1 = h0 + 14.6; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (q, h) => [Math.cos(q) * curve(R, h), h, Math.sin(q) * curve(R, h)]; bar(p(a, h0), p(a, h1), 0.7); bar(k % 2 ? p(a, h0) : p(b, h0), k % 2 ? p(b, h1) : p(a, h1), 0.4); bar(p(a, h1), p(b, h1), 0.35); } }
  o.add('trim', new THREE.CylinderGeometry(7 * M, 9 * M, 495 * M, 12), '#74838f', at(0, 247 * M, 0));
  for (const [y, r, h] of [[340, 34, 26], [440, 24, 18]]) { o.add('trim', new THREE.CylinderGeometry(r * M, r * 0.62 * M, h * M, 24), '#e8edf0', at(0, (y + h / 2) * M, 0)); o.add('trim', new THREE.CylinderGeometry(r * 0.99 * M, r * 0.92 * M, 4 * M, 24), '#303b46', at(0, (y + h * 0.72) * M, 0)); }
  o.add('trim', tube([0, 495 * M, 0], [0, 634 * M, 0], 4.5 * M, 1.2 * M, 10), '#eef2f4');
  for (let i = 0; i < 260; i++) { const h = i * 0.618 % 1 * 490, a = i * 2.39996, r = curve(R, h) * 1.01; (o.lights ||= []).push([Math.cos(a) * r * M, h * M, Math.sin(a) * r * M, 0.35, 0.6, 1.2, 13]); }
  (o.posts ||= []).push([0, 0, 34 * M]);
}
function arc(o) {
  const c = '#d9ccb2', d = '#c7b899', b = (w, h, l, x, y, z, k = c) => o.add('trim', box(w * M, h * M, l * M), k, at(x * M, (y + h / 2) * M, z * M));
  // Four piers, with the great arch through it and a lower one across.
  for (const sx of [1, -1]) for (const sz of [1, -1]) { b(15, 29.5, 6.8, sx * 14.9, 0, sz * 7.6); b(15.6, 2, 7.2, sx * 14.9, 0, sz * 7.6, d); b(9, 11.5, 0.8, sx * 14.9, 5, sz * 11.3, d); b(16, 1.2, 7.4, sx * 14.9, 18.4, sz * 7.6, d); }
  for (const sz of [1, -1]) { const s = new THREE.Shape([[-22.4, 29], [22.4, 29], [22.4, 50], [-22.4, 50]].map(p => new THREE.Vector2(p[0] * M, p[1] * M))); void s; }
  { const s = new THREE.Shape(); s.moveTo(-22.4 * M, 21 * M); s.lineTo(-7.3 * M, 21 * M); s.absarc(0, 21.9 * M, 7.3 * M, Math.PI, 0, true); s.lineTo(22.4 * M, 21 * M); s.lineTo(22.4 * M, 45 * M); s.lineTo(-22.4 * M, 45 * M); s.closePath(); for (const z of [4.2, -11]) o.add('trim', new THREE.ExtrudeGeometry(s, { depth: 6.8 * M, bevelEnabled: false, curveSegments: 14 }), c, at(0, 0, z * M)); }
  b(45, 15, 9, 0, 30, 0); b(46.6, 1.6, 23.8, 0, 36, 0, d); b(45.4, 3, 22.6, 0, 38, 0, d); b(46.8, 1.2, 24, 0, 44.4, 0, d); b(44, 4.4, 21.4, 0, 45.4, 0); b(45, 0.8, 22.4, 0, 49.4, 0, d);
  for (const sz of [1, -1]) for (let i = -8; i <= 8; i++) b(1.5, 1.5, 0.4, i * 2.6, 40, sz * 11.6, c);
  for (const sx of [1, -1]) for (const sz of [1, -1]) { (o.posts ||= []).push([sx * 18.5 * M, sz * 7.6 * M, 4.6 * M], [sx * 11.5 * M, sz * 7.6 * M, 4.2 * M]); for (let i = 0; i < 4; i++) (o.lights ||= []).push([sx * 14.9 * M, (3 + i * 11) * M, sz * 11.6 * M, 1, 0.7, 0.36, 26]); }
}
function pyramid(o) {
  const r = 17.7 * Math.SQRT2 * M, h = 21.6 * M; o.add('trim', new THREE.ConeGeometry(r, h, 4, 1).rotateY(Math.PI / 4), '#5d7f8c', at(0, h / 2, 0));
  for (let q = 0; q < 4; q++) for (let i = 0; i <= 12; i++) { const t = i / 12, turn = new THREE.Matrix4().makeRotationY(q * Math.PI / 2), W = 17.7 * M; o.add('trim', tube([lerp(-W, 0, t), h * t, lerp(W, 0, t)], [lerp(W, 0, t), h * t, lerp(W, 0, t)], 0.14, 0.14, 4), '#d5dcdf', turn); o.add('trim', tube([lerp(-W, W, t), 0, W], [0, h, 0], 0.14, 0.05, 4), '#d5dcdf', turn); }
  for (let i = 0; i < 30; i++) { const t = i * 0.618 % 1, a = i % 4 * Math.PI / 2, w = 17 * M * (1 - t), k = (i * 0.37 % 2 - 1) * w; (o.lights ||= []).push([Math.cos(a) * w - Math.sin(a) * k, t * h, Math.sin(a) * w + Math.cos(a) * k, 1, 0.76, 0.42, 14]); }
  (o.posts ||= []).push([0, 0, 17 * M]);
}
function liberty(o) {
  const stone = '#bfb39c', green = '#6fa393', dark = '#5b8c7d';
  const star = Array.from({ length: 22 }, (_, i) => { const a = i / 22 * 6.2832, r = i % 2 ? 34 : 46; return new THREE.Vector2(Math.cos(a) * r * M, Math.sin(a) * r * M); });
  o.add('trim', new THREE.ExtrudeGeometry(new THREE.Shape(star), { depth: 9 * M, bevelEnabled: false }).rotateX(-Math.PI / 2), stone);
  slab(o, 28, 4, 9, stone); slab(o, 20, 9, 13, '#c9bda6'); slab(o, 17, 14, 22, '#c4b8a1'); slab(o, 19, 3, 36, '#cfc4ae'); slab(o, 14, 8, 39, '#c4b8a1');
  // The robe, gathered in folds; the raised arm with its torch, the tablet, the head and the crown.
  const ring = (y, rx, rz, x = 0, folds = 0.09) => Array.from({ length: 28 }, (_, i) => { const a = i / 28 * 6.2832, k = 1 + folds * Math.sin(i * 7 * 6.2832 / 28 + y * 0.2); return [(x + Math.cos(a) * rx * k) * M, y * M, Math.sin(a) * rz * k * M]; });
  o.add('trim', loft([ring(47, 5.4, 4.8), ring(54, 5, 4.4), ring(62, 4.5, 4), ring(68, 4.2, 3.7), ring(73, 4.4, 3.4, 0, 0.05), ring(77, 4.2, 2.9, 0, 0.03), ring(79, 2, 1.8, 0, 0)]), green);
  o.add('trim', loft([ring(78.5, 1.3, 1.3, 0, 0), ring(80.5, 1.25, 1.35, 0, 0), ring(82, 1.75, 1.9, 0, 0), ring(84, 1.8, 2, 0, 0), ring(85.6, 1.2, 1.3, 0, 0)]), green);
  o.add('trim', new THREE.TorusGeometry(2.1 * M, 0.35 * M, 6, 20).rotateX(Math.PI / 2), dark, at(0, 84.4 * M, 0)); for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.42; o.add('trim', tube([Math.sin(a) * 2 * M, (84.6 + Math.cos(a) * 0.6) * M, -0.6 * M], [Math.sin(a) * 4.7 * M, (85.4 + Math.cos(a) * 2.6) * M, -1 * M], 0.8, 0.1, 5), dark); }
  o.add('trim', tube([3.4 * M, 76 * M, 0], [5 * M, 82 * M, -0.6 * M], 4.6, 3.2, 10), green); o.add('trim', tube([5 * M, 82 * M, -0.6 * M], [5.4 * M, 89 * M, -0.8 * M], 3.2, 2, 10), green); o.add('trim', tube([5.4 * M, 88.4 * M, -0.8 * M], [5.4 * M, 90.6 * M, -0.8 * M], 1.6, 4.4, 10), dark); o.add('trim', new THREE.SphereGeometry(1.25 * M, 10, 8).scale(1, 1.45, 1), '#f3c04e', at(5.4 * M, 91.6 * M, -0.8 * M));
  o.add('trim', box(4.1 * M, 7.2 * M, 0.7 * M), dark, at(-4 * M, 72.5 * M, -2.6 * M, 0.2, 0.35, 0.12)); o.add('trim', tube([-4 * M, 76 * M, 0], [-4.6 * M, 70.6 * M, -2 * M], 4.4, 3, 9), green);
  for (const [y, r] of [[20, 14], [40, 12], [60, 7], [80, 4]]) for (let i = 0; i < 6; i++) (o.lights ||= []).push([Math.cos(i * 1.05) * r * M, y * M, Math.sin(i * 1.05) * r * M, 0.8, 1, 0.8, 22]); o.lights.push([5.4 * M, 92 * M, -0.8 * M, 1.6, 1.1, 0.4, 40]);
  (o.posts ||= []).push([0, 0, 40 * M]);
}
const spire = (from, to, r = 1.6) => o => { o.add('trim', tube([0, from * M, 0], [0, to * M, 0], r * M, 0.25 * M, 8), '#c6ccd1'); for (let h = from + 8; h < to - 8; h += 14) o.add('trim', new THREE.CylinderGeometry(r * 1.5 * M, r * 1.5 * M, 1, 10), '#a9b0b6', at(0, h * M, 0)); (o.lights ||= []).push([0, to * M, 0, 1.6, 0.1, 0.06, 40]); };

// A hanging bridge: two towers half a span either side of its middle, the great cables, and hangers down to the road. `deck` says how high the road is along it.
function hanging({ span, side, high, wide, kind }) {
  return (o, deck) => {
    const steel = kind === 'gate' ? '#c0452b' : kind === 'stone' ? '#a08a72' : '#6d8794', top = high * M, sag = x => { const t = Math.abs(x) / (span / 2); return t <= 1 ? t * t : 1 - (Math.abs(x) - span / 2) / side; };
    const roadAt = x => deck(x * M) ?? 0, low = roadAt(0) + 3 * M;
    for (const s of [1, -1]) {
      const x = s * span / 2, r = roadAt(x);
      if (kind === 'stone') { // three piers joined by two pointed arches
        for (const z of [-1, 0, 1]) o.add('trim', box(16 * M, top + 20 * M, 5.4 * M), steel, at(x * M, (top - 20 * M) / 2, z * (wide / 2 + 2.7) * M));
        for (const z of [-1, 1]) { const w = wide / 2 - 2.7, sh = new THREE.Shape(), y0 = r + 27 * M; sh.moveTo(-w * M / 2 - 3, y0); sh.lineTo(-w * M / 2, y0); sh.quadraticCurveTo(-w * M / 2, y0 + 7 * M, 0, y0 + 10 * M); sh.quadraticCurveTo(w * M / 2, y0 + 7 * M, w * M / 2, y0); sh.lineTo(w * M / 2 + 3, y0); sh.lineTo(w * M / 2 + 3, top); sh.lineTo(-w * M / 2 - 3, top); sh.closePath(); o.add('trim', new THREE.ExtrudeGeometry(sh, { depth: 14 * M, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -7 * M).rotateY(Math.PI / 2), steel, at(x * M, 0, z * (wide / 4 + 1.35) * M)); }
        o.add('trim', box(18 * M, 3 * M, (wide + 13) * M), '#8f7a63', at(x * M, top, 0)); o.add('trim', box(17.4 * M, 1.4 * M, (wide + 12) * M), '#8f7a63', at(x * M, top - 8 * M, 0));
      } else for (const z of [1, -1]) { for (let k = 0; k < 4; k++) { const w = 1 - k * 0.14, y0 = k ? r + (top - r) * (k - 1) / 3 : -20 * M, y1 = r + (top - r) * k / 3; o.add('trim', box(9 * w * M, y1 - y0 + 1, 6 * w * M), steel, at(x * M, (y0 + y1) / 2, z * (wide / 2 + 1.5) * M)); if (k) { o.add('trim', box(5 * w * M, 7 * w * M, wide * M), steel, at(x * M, y1 - 3 * M, 0)); if (kind !== 'gate') for (const q of [1, -1]) o.add('trim', tube([x * M, y0, q * wide / 2 * M], [x * M, y1 - 6 * M, -q * wide / 2 * M], 2.2, 2.2, 5), steel); } } }
      for (const z of [-1, 0, 1]) if (kind === 'stone' || z) (o.posts ||= []).push([x * M, z * (wide / 2 + (kind === 'stone' ? 2.7 : 1.5)) * M, 3.2 * M]);
    }
    for (const z of kind === 'stone' ? [-1, -0.12, 0.12, 1] : [-1, 1]) {
      let last = null; const from = -span / 2 - side, to = span / 2 + side, n = 96;
      for (let i = 0; i <= n; i++) {
        const x = from + (to - from) * i / n, r = roadAt(x), y = Math.abs(x) <= span / 2 ? low + (top - low) * sag(x) : lerp(roadAt(Math.sign(x) * (span / 2 + side)) + 2 * M, top, Math.max(0, sag(x))), p = [x * M, y, z * (wide / 2 + 0.6) * M];
        if (last) o.add('trim', tube(last, p, kind === 'gate' ? 1.4 : 0.9, kind === 'gate' ? 1.4 : 0.9, 6), kind === 'gate' ? steel : '#8d979d');
        if (y - r > 5) { o.add('trim', tube(p, [p[0], r, p[2]], 0.16, 0.16, 4), kind === 'gate' ? steel : '#9aa3a8'); if (kind === 'stone' && Math.abs(Math.abs(x) - span / 2) < 95) o.add('trim', tube([Math.sign(x) * span / 2 * M, top - 2 * M, p[2]], [p[0], r, p[2]], 0.14, 0.14, 4), '#9aa3a8'); }
        if (i % 2 === 0) (o.lights ||= []).push([p[0], y + 1, p[2], 1, kind === 'gate' ? 0.62 : 0.86, kind === 'gate' ? 0.3 : 0.66, 9]);
        last = p;
      }
    }
  };
}

// The column in the middle of the Place de la Bastille, with its golden spirit on top.
function bastille(o) {
  const cyl = (r0, r1, y0, h, c, n = 28) => o.add('trim', new THREE.CylinderGeometry(r1 * M, r0 * M, h * M, n), c, at(0, (y0 + h / 2) * M, 0)), stone = '#d8d0bd', bronze = '#4f6a5c', gold = '#d9a93a';
  cyl(13, 13, 0, 1.1, '#c6bda8', 40); cyl(11.6, 11.6, 1.1, 2.6, '#efe9dc', 40); cyl(12, 12, 3.7, 0.5, stone, 40); slab(o, 8.6, 3.4, 4.2, stone); slab(o, 9.2, 0.5, 7.6, '#efe9dc'); slab(o, 6.6, 3.6, 8.1, bronze); slab(o, 7.2, 0.5, 11.7, '#5d7a6a'); cyl(2.5, 2.2, 12.2, 1, bronze);
  for (let k = 0; k < 4; k++) { cyl(1.95 - k * 0.05, 1.9 - k * 0.05, 13.2 + k * 5.9, 5.5, bronze, 20); cyl(2.12, 2.12, 18.7 + k * 5.9, 0.4, gold, 20); }
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832; o.add('trim', box(0.16 * M, 23 * M, 0.16 * M), '#40584c', at(Math.cos(a) * 1.94 * M, 24.8 * M, Math.sin(a) * 1.94 * M)); }
  cyl(1.9, 3.1, 36.8, 2.4, '#5d7a6a', 20); slab(o, 5.4, 0.7, 39.2, bronze); for (const s of [1, -1]) for (const t of [0, 1]) o.add('trim', t ? box(5.3 * M, 2.4, 0.3) : box(0.3, 2.4, 5.3 * M), '#40584c', t ? at(0, 40.5 * M, s * 2.6 * M) : at(s * 2.6 * M, 40.5 * M, 0));
  cyl(1.3, 1, 39.9, 2.2, bronze, 16); o.add('trim', new THREE.SphereGeometry(0.75 * M, 16, 12), gold, at(0, 42.7 * M, 0));
  const bar = (a, b, r0, r1) => o.add('trim', tube(a.map(v => v * M), b.map(v => v * M), r0 * M, r1 * M, 8), gold); bar([0, 43.3, 0], [0.1, 45, 0], 0.2, 0.34); bar([0.1, 45, 0], [0.1, 46.3, 0.1], 0.36, 0.42); bar([0.1, 44.9, 0], [-0.7, 44.2, -0.8], 0.2, 0.12); bar([0.1, 46.2, 0], [0.9, 47.4, 0.3], 0.14, 0.1); bar([0.1, 46.2, 0], [-0.8, 45.7, 0.3], 0.14, 0.1); o.add('trim', new THREE.SphereGeometry(0.3 * M, 12, 10), gold, at(0.1 * M, 46.75 * M, 0.1 * M));
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) bar([s * 0.2, 46 - i * 0.14, -0.3], [s * (1.7 - i * 0.22), 47.2 - i * 0.55, -0.9], 0.12, 0.05);
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832; (o.lights ||= []).push([Math.cos(a) * 11 * M, 4.6 * M, Math.sin(a) * 11 * M, 1, 0.75, 0.42, 14]); } (o.posts ||= []).push([0, 0, 13 * M]);
}

// name, latitude, longitude, bearing (degrees clockwise from north), what builds it, and within how many metres the map's own outline gives way.
export const SIGHTS = [
  ['Eiffel Tower', 48.85837, 2.29448, 144, eiffel, 78],
  ['Arc de Triomphe', 48.87379, 2.29504, 116, arc, 34],
  ['Louvre Pyramid', 48.86103, 2.33585, 118, pyramid, 26],
  ['Bastille Column', 48.85319, 2.36912, 0, bastille, 15],
  ['Tokyo Tower', 35.65858, 139.74543, 0, tokyoTower, 48],
  ['Tokyo Skytree', 35.71006, 139.8107, 0, skytree, 42],
  ['Statue of Liberty', 40.68925, -74.0445, 140, liberty, 56],
  ['One World Trade Center', 40.71274, -74.01338, 0, spire(417, 541, 2.4), 0],
  ['Brooklyn Bridge', 40.70608, -73.99686, 141, hanging({ span: 486, side: 284, high: 84, wide: 26, kind: 'stone' }), 0, 486 / 2 + 284],
  ['Manhattan Bridge', 40.70717, -73.99068, 154, hanging({ span: 448, side: 221, high: 102, wide: 36, kind: 'steel' }), 0, 448 / 2 + 221],
  ['Golden Gate Bridge', 37.8198, -122.4785, 174, hanging({ span: 1280, side: 343, high: 227, wide: 27, kind: 'gate' }), 0, 1280 / 2 + 343],
].map(([name, lat, lon, bearing, make, clear, reach = 0]) => ({ name, lat, lon, bearing, make, clear, reach }));

// deck(x): how high the road is, x units along from the middle, from the ground there.
export function raise(sight, deck, materials) {
  const o = new Mesher(); sight.make(o, deck);
  const mesh = new THREE.Mesh(o.geometry('trim'), materials.trims), turn = -sight.bearing * D + (sight.reach ? Math.PI / 2 : 0);
  mesh.castShadow = mesh.receiveShadow = true; mesh.rotation.y = turn;
  const s = Math.sin(turn), c = Math.cos(turn), spin = (x, z) => [x * c + z * s, -x * s + z * c];
  return { mesh, turn, posts: (o.posts || []).map(([x, z, r]) => [...spin(x, z), r]), lights: (o.lights || []).map(([x, y, z, ...rest]) => { const [a, b] = spin(x, z); return [a, y, b, ...rest]; }) };
}
// Where big lit screens cover the walls: [latitude, longitude, how far round, in metres].
export const SCREENS = [[40.7580, -73.9855, 190], [35.6595, 139.7005, 170], [35.6938, 139.7012, 190], [35.6986, 139.7713, 200], [35.6717, 139.7650, 120], [36.1147, -115.1728, 420]];
