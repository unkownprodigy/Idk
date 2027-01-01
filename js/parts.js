// Pieces both bikes are made of: shapes traced from photos, mudguards, wheels, and what it is all made from.
// Bike space: origin at the rear axle, forward is -z, right is +x.
import * as THREE from 'three';
import { Mesher, at, box, tube } from './mesher.js';
import { lit } from './night.js';
import { wrapped, tinted, halo } from './livery.js';
import { worn } from './nature.js';
import { photo } from './kit.js';
import { dashes, dashFlat } from './dash.js';

export const BLACK = '#17181a', METAL = '#a9adb2', GOLD = '#94701a';

// Photo pixels -> bike space. The photo shows the right side, with the rear axle at (ax, ay) and `scale` pixels to a unit.
// px returns [z, y]. outline: 'x,y x,y …'. rounded: the same, with the corners smoothed into one closed curve.
export function plan(ax, ay, scale) {
  const px = (x, y) => [-(x - ax) / scale, (ay - y) / scale];
  const outline = text => text.split(' ').map(p => px(...p.split(',').map(Number)));
  const rounded = text => new THREE.SplineCurve(outline(text + ' ' + text.split(' ')[0]).map(p => new THREE.Vector2(...p))).getPoints(48).slice(0, -1).map(p => [p.x, p.y]);
  return { px, outline, rounded };
}
// The same, for parts that turn with the bars: their y axis is the line through `head` at this slope.
export const slope = (head, rake) => ([z, y]) => {
  const dz = z - head[0], dy = y - head[1], c = Math.cos(rake), s = Math.sin(rake);
  return [dz * c - dy * s, dy * c + dz * s];
};
// Pushes a flat side panel outwards: x offset is `from` at za, `to` at zb.
export function flare(geometry, side, za, from, zb, to) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getZ(i) - za) / (zb - za);
    p.setX(i, p.getX(i) + side * (from + (to - from) * t));
  }
  geometry.computeVertexNormals();
  return geometry;
}
// Curved mudguard skin from sections [photo x, top y, bottom y, half width]. place: photo point -> [z, y].
export function guard(sections, place) {
  const pos = [], idx = [], across = [[-1, 1], [-0.97, 0.45], [-0.72, 0], [0, -0.12], [0.72, 0], [0.97, 0.45], [1, 1]], n = across.length;
  sections.forEach(([x, top, bottom, half], i) => {
    for (const [a, drop] of across) {
      const [z, y] = place(x, top + (bottom - top) * drop);
      pos.push(a * half, y, z);
    }
    if (i) for (let k = 0; k < n - 1; k++) { const p = (i - 1) * n + k; idx.push(p, p + 1, p + n, p + 1, p + n + 1, p + n); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Rounds off the light on a shape's edges: where faces meet at less than `most` radians they share a normal, big faces counting for more.
export function soft(geometry, most = 0.9) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position, n = new Float32Array(p.count * 3), faces = [], meet = new Map(), limit = Math.cos(most);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), key = i => `${Math.round(p.getX(i) * 4e3)},${Math.round(p.getY(i) * 4e3)},${Math.round(p.getZ(i) * 4e3)}`, keys = Array.from({ length: p.count }, (_, i) => key(i));
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
    const big = b.cross(c).clone(), size = big.length() || 1e-9, face = { big, way: big.clone().divideScalar(size) };
    faces.push(face);
    for (let k = i; k < i + 3; k++) meet.has(keys[k]) ? meet.get(keys[k]).push(face) : meet.set(keys[k], [face]);
  }
  for (let i = 0; i < p.count; i++) {
    const own = faces[i / 3 | 0].way;
    a.set(0, 0, 0);
    for (const f of meet.get(keys[i])) if (f.way.dot(own) > limit) a.add(f.big);
    a.normalize().toArray(n, i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
}

export const ring = (r, thick, wide, x, sides = 6) => new THREE.TorusGeometry(r, thick, sides, 44).scale(1, 1, wide / thick).rotateY(Math.PI / 2).translate(x, 0, 0);

// A chain seen from the side: link after link between two points.
export function links(mesher, x, a, b, color = GOLD, other = '#6b5518') {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(long / 0.062), tilt = -Math.atan2(b[1] - a[1], b[0] - a[0]);
  for (let i = 0; i <= n; i++) {
    const t = i / n, z = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, wide = i % 2 ? 0.03 : 0.018;
    for (const s of [1, -1]) mesher.add('metal', box(0.007, 0.036, 0.058), i % 2 ? color : other, at(x + s * wide, y, z, tilt));
  }
}
// A bolt head lying on a side panel, with its washer.
export function bolt(mesher, x, z, y, side, r = 0.02) {
  mesher.add('metal', tube([x, y, z], [x + side * 0.008, y, z], r * 1.5, r * 1.5, 12), '#7d8185').add('metal', tube([x, y, z], [x + side * 0.02, y, z], r, r * 0.9, 6), '#34373b');
}
// A bent hose or cable.
export const hose = (mesher, points, r, color = '#101112', set = 'rubber') => mesher.add(set, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), points.length * 6, r, 7), color);

// A knobbly tyre on a spoked rim, or a smooth one for the road (slick). wall: how thick the tyre is, half of it. disc, sprocket: [radius, x].
export function wheel({ radius, width, wall = 0.155, rim = radius - 0.315, rimColor = '#1c1d1f', hub = 0.1, hubColor = ['#8d1418', '#a5161b'], knob = 1, disc, reach = 0.27, discColor = '#55585c', sprocket, sprocketColor = '#303236', chain = GOLD, spokes = '#c9ccd0', slick = false }) {
  const m = new Mesher();
  m.add('rubber', new THREE.TorusGeometry(radius - wall - 0.02, wall, 14, 48).scale(1, 1, width / 2 / wall).rotateY(Math.PI / 2), '#141415');
  if (slick) for (const s of [1, -1]) m.add('rubber', ring(radius - wall * 1.55, 0.012, 0.02, s * width * 0.485), '#2a2b2d'); // the line round its side
  for (const s of [1, -1]) for (const [k, thick] of [[1.34, 0.008], [1.52, 0.006], [1.6, 0.006]]) if (!slick) m.add('rubber', ring(radius - wall * k, thick, 0.012, s * width * (k > 1.5 ? 0.46 : 0.49)), '#1f2021'); // the mouldings on its side
  const n = slick ? 0 : 38;
  for (let i = 0; i < n; i++) {
    const spin = new THREE.Matrix4().makeRotationX(i / n * Math.PI * 2);
    const row = i % 2 ? [-0.055, 0.055] : [0];
    for (const x of row) m.add('rubber', box((i % 2 ? 0.085 : 0.12) * knob, 0.085, 0.085), '#1a1a1b', spin.clone().multiply(at(x * knob, radius - 0.02, 0)));
    for (const s of [1, -1]) m.add('rubber', box(0.08 * knob, 0.1, 0.09), '#1a1a1b', spin.clone().multiply(at(s * width * 0.41, radius - 0.075, 0, 0, 0, -s * 0.6)));
  }
  m.add('rim', ring(rim, 0.032, slick ? 0.17 : 0.1, 0), rimColor);
  if (slick) for (const s of [1, -1]) m.add('rim', ring(rim + 0.02, 0.03, 0.022, s * 0.17), rimColor);
  for (const s of [1, -1]) m.add('led', ring(rim - 0.045, 0.014, 0.012, s * 0.06, 5), '#fff');
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * Math.PI * 2, b = a + (i % 4 < 2 ? 0.42 : -0.42), x = i % 2 ? 0.12 : -0.12;
    m.add('metal', tube([x, Math.cos(a) * 0.13, Math.sin(a) * 0.13], [0, Math.cos(b) * rim, Math.sin(b) * rim], 0.009, 0.009, 4), spokes);
    m.add('metal', tube([x * 0.12, Math.cos(b) * (rim - 0.075), Math.sin(b) * (rim - 0.075)], [0, Math.cos(b) * (rim - 0.02), Math.sin(b) * (rim - 0.02)], 0.016, 0.018, 6), '#8f9398'); // its nipple
  }
  m.add('rubber', tube([0, rim - 0.11, 0.02], [0, rim - 0.02, 0.02], 0.014, 0.014, 6), '#101112').add('metal', tube([0, rim - 0.13, 0.02], [0, rim - 0.1, 0.02], 0.012, 0.012, 6), '#c9ccd0'); // the valve
  m.add('metal', tube([-0.19, 0, 0], [0.19, 0, 0], hub, hub, 20), hubColor[0]);
  for (const s of [1, -1]) m.add('metal', tube([s * 0.11, 0, 0], [s * 0.17, 0, 0], 0.155, 0.13, 20), hubColor[1]);
  m.extra = () => halo(rim - 0.045);
  if (disc) { // with cut-outs
    const [r, x] = disc, inner = 0.12;
    m.add('metal', ring(r, 0.035, 0.012, x, 4), discColor);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      m.add('metal', tube([x, Math.cos(a) * inner, Math.sin(a) * inner], [x, Math.cos(a + 0.4) * reach, Math.sin(a + 0.4) * reach], 0.016, 0.016, 4), discColor);
    }
  }
  if (sprocket) {
    const [r, x] = sprocket;
    m.add('metal', ring(r, 0.045, 0.014, x, 4), sprocketColor).add('metal', ring(r + 0.045, 0.022, 0.03, x, 4), chain);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; m.add('metal', tube([x, 0, 0], [x, Math.cos(a) * (r - 0.01), Math.sin(a) * (r - 0.01)], 0.025, 0.025, 4), sprocketColor); }
  }
  return m;
}

// What the bikes are made from. One set for all of them, so a colour is picked once.
const flatly = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; }; // until a scan has loaded
const scan = (name, scale, bump, rough) => { const map = scans[name] ||= { value: flatly() }; return { map, scale, bump, rough }; }, scans = {};
export const scanned = Promise.resolve().then(() => Promise.all(['metal', 'rubber', 'plastic'].map(async k => { try { const t = await photo(`pbr-${k}`, false, false); (scans[k] ||= {}).value = t; } catch {} })));
let set;
export const materials = () => set ||= {
  paint: worn(lit(wrapped(new THREE.MeshPhysicalMaterial({ color: '#eceae6', roughness: 0.38, clearcoat: 0.4, side: THREE.DoubleSide })), 0, 0.3), false, scan('plastic', 1.7, 0.1, 0.5)),
  rim: worn(lit(tinted(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.7 })), 0, 0.3), false, scan('metal', 1.1, 0.2, 1)),
  led: new THREE.MeshBasicMaterial({ color: '#fff', visible: false, toneMapped: false }),
  plastic: worn(lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), 0, 0.3), false, scan('plastic', 2.2, 0.5, 0.9)),
  metal: worn(lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.7 }), 0, 0.3), false, scan('metal', 1.3, 0.3, 1.2)),
  rubber: worn(lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), 0, 0.22), false, scan('rubber', 1.6, 0.6, 0.6)),
  chrome: worn(lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.72, envMapIntensity: 1.3 }), 0, 0.3), false, scan('metal', 0.9, 0.12, 1.1)),
  gloss: worn(lit(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.08, side: THREE.DoubleSide }), 0, 0.3), false, scan('plastic', 1.7, 0.08, 0.5)),
  dash: dashes(), dash2: dashFlat(),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
};
