// Parts and accessories for any bike, and what he wears on his back. They are never made part of a bike: each sits in a group of its own that is put
// where the bike is, so the bikes stay as they are, and nobody else's bike gets his parts. Where a part belongs is measured off the bike itself.
// Whatever hangs or flaps is worked out in verlet.js, in the same space the bike is in.
import * as THREE from 'three';
import { Mesher, at, box, tube, panel } from './mesher.js';
import { materials, hose } from './parts.js';
import { lit, night, dusk } from './night.js';
import { strand, sheet } from './verlet.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const art = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const says = (g, text, size, x, y, color) => { g.font = `italic 800 ${size}px "Roboto Condensed",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, x, y); };
const FLAGS = {
  check: (g, w, h) => { for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) { g.fillStyle = (i + j) % 2 ? '#0d0d0f' : '#f0eee8'; g.fillRect(i * w / 10, j * h / 6, w / 10 + 1, h / 6 + 1); } },
  black: (g, w, h) => { g.fillStyle = '#0c0d0f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8e6e0'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); says(g, 'REARBOUND', 62, w / 2, h / 2, '#f3f1ec'); },
  sunset: (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); [['#3a1060', 0], ['#c2246f', 0.4], ['#ff7a2a', 0.72], ['#ffd25a', 1]].forEach(([c, t]) => r.addColorStop(t, c)); g.fillStyle = r; g.fillRect(0, 0, w, h); g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(w / 2, h * 0.72, h * 0.26, 0, 7); g.fill(); g.fillStyle = '#120a1c'; g.fillRect(0, h * 0.74, w, h * 0.26); },
  red: (g, w, h) => { g.fillStyle = '#a80f18'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = h * (i % 2 ? 0.13 : 0.32); g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.fill(); },
};
const cloth = map => lit(new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.85 }), 0, 0.2);

// A string as a tube, or a sheet as it is, drawn from the points of a web.
class Drawn {
  constructor(web, material, { r = 0, cols = 0, wide = 0 } = {}) {
    Object.assign(this, { web, r, cols, wide });
    const g = this.geometry = new THREE.BufferGeometry(), n = web.n, idx = [], uv = [];
    if (cols) {
      const rows = n / cols; g.setAttribute('position', this.pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { uv.push(x / (cols - 1), 1 - y / (rows - 1)); if (x && y) { const a = (y - 1) * cols + x - 1, b = a + 1, c = a + cols, d = c + 1; idx.push(a, c, b, b, c, d); } }
    } else {
      const k = this.k = wide ? 2 : 6; g.setAttribute('position', this.pos = new THREE.BufferAttribute(new Float32Array(n * k * 3), 3));
      for (let i = 0; i < n; i++) for (let s = 0; s < k; s++) { uv.push(i / (n - 1), s / (k - 1)); if (i && (!wide || s)) { const t = (s + 1) % k, a = (i - 1) * k, b = i * k; if (wide) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a + s, b + s, a + t, a + t, b + s, b + t); } }
    }
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.pos.count * 3).fill(1), 3)).setIndex(idx);
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
  }
  tint(color) { const c = new THREE.Color(color), a = this.geometry.attributes.color; for (let i = 0; i < a.count; i++) c.toArray(a.array, i * 3); return this; }
  draw() {
    const { web: { at: p, n }, pos: { array: o }, k, r, wide } = this;
    if (this.cols) o.set(p);
    else {
      const way = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0);
      for (let i = 0; i < n; i++) {
        const f = Math.max(0, i - 1) * 3, t = Math.min(n - 1, i + 1) * 3; way.set(p[t] - p[f], p[t + 1] - p[f + 1], p[t + 2] - p[f + 2]).normalize();
        a.set(way.y, way.z, way.x).cross(way).normalize(); b.crossVectors(way, a);
        if (wide) { a.set(0, 1, 0).addScaledVector(way, -way.y).normalize(); for (const s of [0, 1]) for (let j = 0; j < 3; j++) o[(i * 2 + s) * 3 + j] = p[i * 3 + j] + a.getComponent(j) * (s - 0.5) * wide; continue; }
        const fat = Array.isArray(r) ? r[i] : r;
        for (let s = 0; s < k; s++) { const q = s / k * Math.PI * 2, u = Math.cos(q) * fat, v = Math.sin(q) * fat; for (let j = 0; j < 3; j++) o[(i * k + s) * 3 + j] = p[i * 3 + j] + a.getComponent(j) * u + b.getComponent(j) * v; }
      }
    }
    this.pos.needsUpdate = true; this.geometry.computeVertexNormals();
  }
}

const RAY = new THREE.Raycaster();
// Where the first thing is that a line through one of its parts meets, in that part's own space.
function meet(node, from, way, skip = []) {
  node.updateWorldMatrix(true, true);
  const o = V(...from).applyMatrix4(node.matrixWorld), d = V(...way).transformDirection(node.matrixWorld), list = [];
  node.traverse(m => { if (m.isMesh && !skip.some(s => s && within(m, s))) list.push(m); });
  RAY.set(o, d); RAY.layers.enableAll();
  const hit = RAY.intersectObjects(list, false)[0];
  return hit && node.worldToLocal(hit.point.clone());
}
const within = (o, up) => { for (; o; o = o.parent) if (o === up) return true; return false; };
const places = new Map();
export function measure(bike) {
  if (places.has(bike)) return places.get(bike);
  const { root, turn, grips, rear, front, fender } = bike, bar = grips[0].position, was = [turn.rotation.y, fender.rotation.x]; turn.rotation.y = fender.rotation.x = 0;
  const nose = meet(turn, [0, bar.y - 0.42, bar.z - 3.2], [0, 0, 1], [front]) || V(0, bar.y - 0.4, bar.z - 0.3), body = [turn, rear, fender];
  const seat = z => meet(root, [0, 7, z], [0, -1, 0], body)?.y;
  let end = -0.4; for (let z = 0.7; z > -1; z -= 0.1) if (seat(z) > 1.2) { end = z; break; }
  const top = seat(end - 0.15) ?? 1.9, side = z => meet(root, [3, 1.35, z], [-1, 0, 0], [turn, rear])?.x ?? 0.4;
  const o = { bar: [bar.y, bar.z], nose: [nose.y, nose.z], end, top, side: side(-2.5), tail: Math.max(0.2, side(-0.3)) };
  [turn.rotation.y, fender.rotation.x] = was;
  places.set(bike, o);
  return o;
}

// How each thing looks. m: a Mesher on the bike, t: one that turns with the bars, r: one on the back axle. p: measured places.
// How big a wheel is.
function radiusOf(wheel) { const b = new THREE.Box3(); wheel.updateWorldMatrix(true, true); const off = wheel.matrixWorld.clone().invert(); wheel.traverse(o => { if (o.isMesh && o.geometry?.attributes.position) { o.geometry.computeBoundingBox(); b.union(o.geometry.boundingBox.clone().applyMatrix4(off.clone().multiply(o.matrixWorld))); } }); return (b.max.z - b.min.z) / 2; }
// What is on the wheel covers. g: drawn round the middle, c: half as wide as it is.
const COVERS = {
  carbon: (g, c) => { g.beginPath(); g.arc(0, 0, c, 0, 7); g.clip(); for (let i = -32; i < 32; i++) for (let j = -32; j < 32; j++) { g.fillStyle = (i + j) % 4 < 2 && (i + j) % 4 >= 0 ? '#26292d' : '#121416'; g.fillRect(i * 8, j * 8, 8, 8); } g.strokeStyle = '#c0161e'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, c - 14, 0, 7); g.stroke(); says(g, 'REARBOUND', 54, 0, -c * 0.5, '#e9e7e2'); },
  chrome: (g, c) => { for (let i = 0; i < 60; i++) { g.fillStyle = `hsl(215 6% ${62 + 34 * Math.abs(Math.sin(i * 0.52))}%)`; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, c, i * 0.10472, (i + 1.1) * 0.10472); g.fill(); } g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5; i++) { const a = i * 1.25664; g.beginPath(); g.ellipse(Math.cos(a) * c * 0.6, Math.sin(a) * c * 0.6, c * 0.24, c * 0.13, a, 0, 7); g.fill(); } },
  hypno: (g, c) => { g.fillStyle = '#f4f2ec'; g.beginPath(); g.arc(0, 0, c, 0, 7); g.fill(); g.fillStyle = '#0d0e10'; for (let k = 0; k < 3; k++) { g.beginPath(); for (let i = 0; i <= 90; i++) { const r = c * i / 90, a = i * 0.11 + k * 2.0944; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } for (let i = 90; i >= 0; i--) { const r = c * i / 90, a = i * 0.11 + k * 2.0944 + 1.0472; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); } },
  smile: (g, c) => { g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(0, 0, c, 0, 7); g.fill(); g.fillStyle = g.strokeStyle = '#17130a'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * c * 0.3, -c * 0.26, c * 0.09, c * 0.18, 0, 0, 7); g.fill(); } g.lineWidth = c * 0.09; g.lineCap = 'round'; g.beginPath(); g.arc(0, c * 0.02, c * 0.56, 0.25, Math.PI - 0.25); g.stroke(); },
  pizza: (g, c) => { g.fillStyle = '#b9752f'; g.beginPath(); g.arc(0, 0, c, 0, 7); g.fill(); g.fillStyle = '#f0b93f'; g.beginPath(); g.arc(0, 0, c * 0.88, 0, 7); g.fill(); for (let i = 0; i < 17; i++) { const a = i * 2.4, r = c * 0.8 * Math.sqrt(i / 17); g.fillStyle = '#a8231a'; g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, c * 0.1, 0, 7); g.fill(); g.fillStyle = '#3c7a2c'; g.beginPath(); g.ellipse(Math.cos(a + 0.5) * r * 0.9, Math.sin(a + 0.5) * r * 0.9, c * 0.07, c * 0.03, a, 0, 7); g.fill(); } g.strokeStyle = '#8a5520'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(Math.cos(i * 0.785) * c, Math.sin(i * 0.785) * c); g.lineTo(-Math.cos(i * 0.785) * c, -Math.sin(i * 0.785) * c); g.stroke(); } },
  saw: (g, c) => { g.fillStyle = '#c9ccd0'; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i * 0.2618; g.lineTo(Math.cos(a) * c, Math.sin(a) * c); g.lineTo(Math.cos(a + 0.05) * c * 0.84, Math.sin(a + 0.05) * c * 0.84); } g.fill(); g.strokeStyle = '#8f949a'; g.lineWidth = 2; for (let r = 30; r < c * 0.8; r += 9) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } g.fillStyle = '#1b1d20'; g.beginPath(); g.arc(0, 0, c * 0.16, 0, 7); g.fill(); },
};
const CHROME = '#e2e5ea', BLACK = '#141517';
const BUILD = {
  guards: (kind, { t, p, hex }) => { const [y, z] = p.bar; for (const s of [1, -1]) {
    hose(t, [[1.22 * s, y, z], [1.24 * s, y - 0.02, z - 0.26], [0.98 * s, y - 0.05, z - 0.4], [0.62 * s, y - 0.02, z - 0.3], [0.55 * s, y, z - 0.03]], 0.026, '#9da2a8', 'metal');
    const g = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(0.33, 0.16, 0.17).translate(0.92 * s, y - 0.04, z - 0.33); t.add('gloss', g, hex);
    t.add('plastic', box(0.3, 0.012, 0.02), '#0e0f10', at(0.92 * s, y - 0.02, z - 0.505)); } },
  mirrors: (kind, { t, p, glass }) => { const [y, z] = p.bar; for (const s of [1, -1]) {
    const end = kind === 'end', [mx, my, mz] = end ? [1.42 * s, y + 0.02, z + 0.02] : [0.92 * s, y + 0.62, z - 0.12];
    hose(t, end ? [[1.2 * s, y, z], [1.3 * s, y, z], [1.36 * s, y + 0.01, z + 0.02]] : [[0.56 * s, y + 0.04, z], [0.6 * s, y + 0.3, z - 0.04], [0.8 * s, y + 0.52, z - 0.1], [mx, my - 0.05, mz - 0.03]], 0.02, kind === 'round' ? CHROME : BLACK, kind === 'round' ? 'chrome' : 'metal');
    // turned to his eyes
    const n = V(-mx * 0.8, y + 1.25 - my, z + 1.75 - mz).normalize(), across = V(0, 1, 0).cross(n).normalize(), m = new THREE.Matrix4().makeBasis(across, n.clone().cross(across), n).setPosition(mx, my, mz), wide = kind === 'wing' ? 1.45 : 1; t.add(kind === 'round' ? 'chrome' : 'plastic', new THREE.CylinderGeometry(0.18, 0.13, 0.07, 28).rotateX(Math.PI / 2).scale(wide, kind === 'wing' ? 0.72 : 1, 1).translate(0, 0, -0.04), kind === 'round' ? CHROME : BLACK, m);
    glass.push([new THREE.CircleGeometry(0.163, 32).scale(wide, kind === 'wing' ? 0.72 : 1, 1), m.clone().multiply(at(0, 0, 0.004)), s]); } },
  screen: (kind, { t, p, extra }) => { const [y, z] = p.nose, pos = [], idx = [], n = 11, rows = 9, h = kind === 'tall' ? 1.05 : 0.62;
    for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) { const a = j / (n - 1) * 2 - 1, u = i / (rows - 1), w = 0.36 * (1 - 0.35 * u ** 2.4); pos.push(a * w, y + 0.1 + u * h * (1 - 0.12 * a * a), z - 0.07 + 0.2 * a * a + u * 0.34 + (u > 0.8 ? -(u - 0.8) * 0.3 : 0)); if (i && j) { const q = (i - 1) * n + j - 1; idx.push(q, q + 1, q + n, q + 1, q + n + 1, q + n); } }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(idx); g.computeVertexNormals();
    extra(new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: kind === 'smoke' ? '#08090b' : '#dfeaf2', transparent: true, opacity: kind === 'smoke' ? 0.72 : 0.2, roughness: 0.05, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false })));
    for (const s of [1, -1]) t.add('metal', tube([0.25 * s, y + 0.18, z + 0.02], [0.25 * s, y + 0.18, z + 0.22], 0.018, 0.018, 8), '#8f9398').add('metal', tube([0.25 * s, y + 0.18, z - 0.05], [0.25 * s, y + 0.18, z + 0.02], 0.032, 0.032, 6), '#2b2d30'); },
  lamps: (kind, { t, p, lamp }) => { const [y, z] = p.nose;
    if (kind === 'bar') { t.add('metal', box(0.98, 0.15, 0.13), BLACK, at(0, y - 0.1, z - 0.13)); for (let i = 0; i < 9; i++) t.add('chrome', new THREE.CylinderGeometry(0.048, 0.03, 0.03, 16).rotateX(Math.PI / 2), CHROME, at((i - 4) * 0.105, y - 0.1, z - 0.19)), lamp(box(0.076, 0.076, 0.012), at((i - 4) * 0.105, y - 0.1, z - 0.2)); for (const s of [1, -1]) t.add('metal', tube([0.3 * s, y - 0.1, z - 0.1], [0.3 * s, y - 0.1, z + 0.24], 0.022, 0.022, 8), '#55585c'); }
    else for (const s of [1, -1]) { const x = 0.33 * s; t.add('metal', new THREE.CylinderGeometry(0.16, 0.1, 0.18, 28).rotateX(-Math.PI / 2), kind === 'gold' ? '#c8922a' : BLACK, at(x, y - 0.08, z - 0.12)).add('chrome', new THREE.TorusGeometry(0.158, 0.014, 8, 32), CHROME, at(x, y - 0.08, z - 0.205)); lamp(new THREE.SphereGeometry(0.145, 24, 10).scale(1, 1, 0.3), at(x, y - 0.08, z - 0.2)); t.add('metal', tube([x, y - 0.08, z - 0.1], [x * 0.7, y - 0.08, z + 0.2], 0.022, 0.022, 8), '#55585c'); } },
  bags: (kind, { m, t, p, hex }) => {
    if (kind === 'front') { const [y, z] = p.nose; t.add('plastic', new THREE.CylinderGeometry(0.2, 0.2, 0.86, 22).rotateZ(Math.PI / 2), '#2a2419', at(0, y + 0.02, z - 0.24)); for (const x of [-0.26, 0.26]) t.add('rubber', new THREE.TorusGeometry(0.206, 0.02, 6, 28).rotateY(Math.PI / 2), '#101112', at(x, y + 0.02, z - 0.24)).add('metal', box(0.05, 0.05, 0.02), '#b9bdc2', at(x, y + 0.04, z - 0.455)); return; }
    for (const s of [1, -1]) { const x = (p.tail + 0.2) * s, y = p.top - 0.52, z = p.end - 0.2, soft = kind === 'leather'; const shape = [[-0.42, -0.27], [-0.36, -0.33], [0.34, -0.33], [0.4, -0.27], [0.36, 0.26], [-0.38, 0.3]].map(([a, b]) => [z + a, y + b]);
      m.add(soft ? 'plastic' : 'gloss', panel(shape, 0.22, x, 0.045), hex); m.add('plastic', panel([[-0.42, 0.02], [0.4, 0.02], [0.38, 0.29], [-0.4, 0.33]].map(([a, b]) => [z + a, y + b]), 0.25, x, 0.03), soft ? '#4a2c17' : '#17181a');
      for (const q of [-0.2, 0.18]) m.add('metal', box(0.03, 0.09, 0.05), '#c5c9ce', at(x + 0.165 * s, y - 0.02, z + q)).add('rubber', box(0.02, 0.3, 0.05), '#121213', at(x + 0.155 * s, y - 0.02, z + q));
      m.add('metal', tube([p.tail * 0.6 * s, y + 0.22, z - 0.2], [x, y + 0.22, z - 0.2], 0.02, 0.02, 8), '#55585c').add('metal', tube([p.tail * 0.6 * s, y + 0.22, z + 0.2], [x, y + 0.22, z + 0.2], 0.02, 0.02, 8), '#55585c'); } },
  rack: (kind, { m, p, extra }) => { const y = p.top + 0.03, z = p.end + 0.12, black = '#17181b', strap = (w, h, zz = z) => { for (const q of [-0.14, 0.14]) m.add('rubber', box(w, 0.018, 0.045), '#101112', at(0, y + h, zz + q)).add('rubber', box(0.018, h, 0.045), '#101112', at(w / 2, y + h / 2, zz + q)).add('rubber', box(0.018, h, 0.045), '#101112', at(-w / 2, y + h / 2, zz + q)); };
    if (kind !== 'rocket') m.add('metal', box(0.5, 0.03, 0.56), '#33363b', at(0, y, z));
    if (kind === 'pizza') { for (let i = 0; i < 2; i++) m.add('plastic', box(0.86, 0.1, 0.86), i ? '#d9b98a' : '#cda874', at(0, y + 0.07 + i * 0.11, z + 0.02, 0, i * 0.09, 0)); const map = art(256, 256, (g, w) => { g.fillStyle = '#d9b98a'; g.fillRect(0, 0, w, w); g.fillStyle = '#b3261e'; g.beginPath(); g.arc(128, 128, 92, 0, 7); g.fill(); says(g, 'HOT PIZZA', 42, 128, 130, '#fff3d6'); }); const top = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.84).rotateX(-Math.PI / 2), lit(new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), 0, 0.2)); top.matrixAutoUpdate = false; top.matrix.copy(at(0, y + 0.233, z + 0.02, 0, 0.09, 0)); extra(top, true); strap(0.9, 0.245, z + 0.02); }
    if (kind === 'surf') { const s = new THREE.SphereGeometry(1, 30, 16).scale(0.34, 0.05, 1.75), q = s.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + 0.1 * (q.getZ(i) / 1.75) ** 2); s.computeVertexNormals(); const X = at(0.52, y + 0.2, z - 0.55, 0.1, 0, Math.PI / 2 - 0.15); m.add('gloss', s, '#f2ead6', X).add('gloss', new THREE.SphereGeometry(1, 24, 12).scale(0.09, 0.054, 1.7), '#e2611c', X).add('gloss', new THREE.SphereGeometry(1, 20, 10).scale(0.3, 0.053, 0.4), '#19a3b8', X.clone().multiply(at(0, 0, 0.9))); m.add('plastic', box(0.03, 0.26, 0.2), black, X.clone().multiply(at(0, -0.14, 1.35, 0.3))); for (const q of [-0.1, 0.16]) m.add('metal', tube([0.1, y, z + q], [0.5, y + 0.14, z + q], 0.022, 0.022, 8), '#33363b'); }
    if (kind === 'boom') { m.add('plastic', box(1.1, 0.5, 0.3), '#22252a', at(0, y + 0.27, z)); for (const s of [1, -1]) m.add('chrome', new THREE.CylinderGeometry(0.19, 0.19, 0.03, 30).rotateX(Math.PI / 2), CHROME, at(0.34 * s, y + 0.25, z + 0.155)).add('rubber', new THREE.SphereGeometry(0.16, 24, 10).scale(1, 1, 0.3), '#0c0d0e', at(0.34 * s, y + 0.25, z + 0.165)).add('chrome', new THREE.SphereGeometry(0.055, 14, 8), CHROME, at(0.34 * s, y + 0.25, z + 0.2)).add('chrome', tube([0.42 * s, y + 0.52, z], [0.36 * s, y + 0.68, z], 0.018, 0.018, 8), CHROME); m.add('chrome', tube([-0.36, y + 0.68, z], [0.36, y + 0.68, z], 0.024, 0.024, 10), CHROME).add('plastic', box(0.24, 0.17, 0.02), '#0b0c0e', at(0, y + 0.2, z + 0.155)); for (let i = 0; i < 5; i++) m.add('glow', box(0.026, 0.05 + (i * 7 % 4) * 0.022, 0.01), ['#2bff6a', '#ffd23f', '#ff3a2a'][i % 3], at(-0.08 + i * 0.04, y + 0.39, z + 0.155)); }
    if (kind === 'taxi') { m.add('plastic', box(0.62, 0.05, 0.24), black, at(0, y + 0.03, z)); const map = art(256, 96, (g, w, h) => { g.fillStyle = '#ffc61a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#111' : '#fff'; g.fillRect(i * 16, 78, 16, 9); g.fillStyle = i % 2 ? '#fff' : '#111'; g.fillRect(i * 16, 87, 16, 9); } says(g, 'TAXI', 66, w / 2, 42, '#14120c'); }); const s = new THREE.Mesh(box(0.58, 0.24, 0.17), new THREE.MeshBasicMaterial({ map, toneMapped: false })); s.matrixAutoUpdate = false; s.matrix.copy(at(0, y + 0.17, z)); extra(s, true); }
    if (kind === 'teddy') { const F = '#a9743f', ball = (r, x, h, d, c = F, sx = 1, sy = 1, sz = 1) => m.add('plastic', new THREE.SphereGeometry(r, 22, 16).scale(sx, sy, sz), c, at(x, y + h, z + d)); ball(0.21, 0, 0.24, 0, F, 1, 1.1, 0.9); ball(0.15, 0, 0.23, 0.07, '#d8b07a', 1, 1.1, 0.95); ball(0.18, 0, 0.56, 0.01); ball(0.085, 0, 0.53, 0.15, '#d8b07a'); ball(0.026, 0, 0.56, 0.23, '#15110d'); for (const s of [1, -1]) { ball(0.07, 0.14 * s, 0.7, 0, F, 1, 1, 0.6); ball(0.022, 0.065 * s, 0.61, 0.165, '#15110d'); ball(0.09, 0.15 * s, 0.1, 0.17, F, 1, 1, 1.3); ball(0.07, 0.22 * s, 0.32, 0.08, F, 1, 1.7, 1); } m.add('gloss', new THREE.TorusGeometry(0.135, 0.028, 8, 26).rotateX(Math.PI / 2), '#c0161e', at(0, y + 0.43, z)); }
    if (kind === 'rocket') for (const s of [1, -1]) { const x = (p.tail + 0.2) * s, h = p.top - 0.25; m.add('gloss', new THREE.CylinderGeometry(0.13, 0.13, 1.15, 26).rotateX(Math.PI / 2), '#e9e7e2', at(x, h, z - 0.35)).add('gloss', new THREE.ConeGeometry(0.13, 0.36, 26).rotateX(-Math.PI / 2), '#c0161e', at(x, h, z - 1.1)).add('metal', new THREE.CylinderGeometry(0.15, 0.09, 0.2, 24, 1, true).rotateX(-Math.PI / 2), '#55585c', at(x, h, z + 0.3)).add('glow', new THREE.CircleGeometry(0.085, 20), '#ff9a2a', at(x, h, z + 0.24)).add('metal', box(p.tail * 0.7 + 0.2, 0.04, 0.1), '#33363b', at(x - 0.14 * s, h, z - 0.4)); for (let i = 0; i < 3; i++) m.add('gloss', box(0.02, 0.24, 0.26), '#c0161e', at(x, h, z + 0.08, 0, 0, i * Math.PI * 2 / 3).multiply(at(0, 0.2, 0, 0.35))); } },
  cover: () => {}, // two discs that turn with the wheels: see #covers
  pegs: (kind, { r, hex, wide }) => { if (kind === 'training') { for (const s of [1, -1]) { r.add('metal', tube([0.3 * s, 0, 0], [1.02 * s, 0.03, 0.02], 0.05, 0.05, 12), '#b9bdc2').add('metal', tube([1.02 * s, 0.03, 0.02], [1.12 * s, 0.34 - wide, 0.06], 0.045, 0.045, 10), '#b9bdc2').add('rubber', new THREE.TorusGeometry(0.26, 0.085, 12, 30).rotateY(Math.PI / 2), '#141517', at(1.2 * s, 0.36 - wide, 0.06)).add('gloss', new THREE.CylinderGeometry(0.22, 0.22, 0.09, 26).rotateZ(Math.PI / 2), hex, at(1.2 * s, 0.36 - wide, 0.06)).add('chrome', new THREE.SphereGeometry(0.06, 14, 10), CHROME, at(1.26 * s, 0.36 - wide, 0.06)); } return; } for (const s of [1, -1]) { r.add('chrome', tube([0.36 * s, 0, 0], [0.78 * s, 0, 0], 0.068, 0.068, 24), hex); for (let i = 0; i < 7; i++) r.add('chrome', new THREE.TorusGeometry(0.07, 0.008, 6, 24).rotateY(Math.PI / 2), hex, at((0.42 + i * 0.05) * s, 0, 0)); r.add('metal', tube([0.78 * s, 0, 0], [0.8 * s, 0, 0], 0.05, 0.04, 6), '#2b2d30'); } },
  crash: (kind, { m, p, hex }) => { const x = p.side; for (const s of [1, -1]) { hose(m, [[x * 0.7 * s, 1.55, -2.75], [(x + 0.26) * s, 1.4, -2.72], [(x + 0.36) * s, 0.95, -2.5], [(x + 0.24) * s, 0.45, -2.2], [x * 0.55 * s, 0.35, -2.05]], 0.042, hex, 'chrome'); hose(m, [[(x + 0.33) * s, 1.12, -2.58], [(x + 0.2) * s, 1.0, -2.3], [x * 0.7 * s, 0.95, -2.05]], 0.03, hex, 'chrome'); m.add('plastic', tube([(x + 0.36) * s, 0.86, -2.46], [(x + 0.44) * s, 0.86, -2.46], 0.09, 0.07, 18), BLACK); } },
  pipe: (kind, { m, p, hex, mouths }) => { for (const s of kind === 'twin' ? [1, -1] : [1]) { const x = p.tail + 0.16, y = p.top - 0.45;
    hose(m, [[0.22 * s, 0.75, -1.5], [(x - 0.06) * s, 0.9, -1.2], [x * s, y - 0.3, -0.85], [x * s, y - 0.06, -0.5]], 0.055, '#8a7a6c', 'chrome'); m.add('chrome', tube([x * s, y - 0.08, -0.55], [(x + 0.03) * s, y + 0.18, 0.28], 0.115, 0.125, 28), hex).add('metal', tube([x * s, y - 0.1, -0.62], [x * s, y - 0.06, -0.5], 0.07, 0.112, 24), '#b9bdc2').add('metal', tube([(x + 0.03) * s, y + 0.176, 0.27], [(x + 0.034) * s, y + 0.2, 0.36], 0.118, 0.075, 24), '#2a2b2e').add('plastic', tube([(x + 0.034) * s, y + 0.198, 0.355], [(x + 0.035) * s, y + 0.202, 0.366], 0.062, 0.062, 20), '#050505');
    for (const q of [0.25, 0.75]) m.add('metal', tube([(x + 0.03 * q) * s, y - 0.08 + 0.26 * q - 0.012, -0.55 + 0.83 * q - 0.03], [(x + 0.03 * q) * s, y - 0.08 + 0.26 * q + 0.004, -0.55 + 0.83 * q + 0.02], 0.13, 0.13, 26), '#55585c'); mouths.push([(x + 0.035) * s, y + 0.21, 0.4]); } },
  plate: (kind, { m, p, extra, name }) => { const map = art(512, 256, (g, w, h) => { g.fillStyle = kind === 'black' ? '#0e0f11' : '#eceae2'; g.fillRect(0, 0, w, h); g.strokeStyle = kind === 'black' ? '#d9b04a' : '#22314e'; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20); says(g, 'REARBOUND', 34, w / 2, 42, kind === 'black' ? '#d9b04a' : '#a32036'); says(g, (name || 'WHEELIE').toUpperCase().slice(0, 9), Math.min(150, 940 / Math.max(5, (name || '').length)), w / 2, 150, kind === 'black' ? '#f0d48a' : '#1c2a48'); });
    const plate = new THREE.Mesh(box(0.62, 0.31, 0.015), lit(new THREE.MeshStandardMaterial({ map, roughness: 0.4, metalness: 0.2 }), 0, 0.2)); plate.matrixAutoUpdate = false; plate.matrix.copy(at(0, p.top - 0.42, p.end + 0.26, -0.25)); extra(plate, true); m.add('metal', tube([0, p.top - 0.12, p.end - 0.05], [0, p.top - 0.3, p.end + 0.24], 0.022, 0.022, 8), '#2b2d30'); },
  auto: (kind, { t, p }) => { const [y, z] = p.bar; // a box with a little lamp and a cable down to the fork
    t.add('plastic', box(0.24, 0.1, 0.19), '#17181b', at(-0.36, y + 0.1, z - 0.08, 0.3)).add('gloss', box(0.17, 0.012, 0.1), '#2bff6a', at(-0.36, y + 0.156, z - 0.075, 0.3)).add('chrome', new THREE.TorusGeometry(0.05, 0.014, 8, 18), '#d9dce0', at(-0.36, y + 0.02, z, 0, Math.PI / 2));
    hose(t, [[-0.36, y + 0.06, z - 0.17], [-0.34, y - 0.1, z - 0.32], [-0.27, y - 0.45, z - 0.3], [-0.25, y - 0.8, z - 0.36]], 0.016, '#0d0e10'); },
  phone: (kind, { t, p, extra }) => { const [y, z] = p.bar;
    if (kind === 'cam') { t.add('metal', tube([0.42, y, z], [0.42, y + 0.17, z], 0.02, 0.02, 8), '#2b2d30').add('plastic', box(0.2, 0.15, 0.13), '#1b1c1f', at(0.42, y + 0.24, z)).add('gloss', new THREE.CylinderGeometry(0.05, 0.05, 0.05, 20).rotateX(Math.PI / 2), '#07080a', at(0.45, y + 0.25, z - 0.08)).add('glow', box(0.02, 0.02, 0.01), '#ff2a1a', at(0.35, y + 0.29, z + 0.068)); return; }
    if (kind === 'box') { t.add('plastic', new THREE.CylinderGeometry(0.12, 0.12, 0.5, 24).rotateZ(Math.PI / 2), '#1d2530', at(0, y + 0.2, z - 0.08)); for (const s of [1, -1]) t.add('chrome', new THREE.CylinderGeometry(0.1, 0.1, 0.02, 24).rotateZ(Math.PI / 2), '#c5352a', at(0.26 * s, y + 0.2, z - 0.08)); return; }
    const m = at(-0.42, y + 0.15, z + 0.02, -0.75); t.add('metal', tube([-0.42, y, z], [-0.42, y + 0.12, z], 0.024, 0.024, 8), '#2b2d30').add('plastic', box(0.22, 0.42, 0.03), '#0b0c0e', m); extra('phone', false, m.clone().multiply(at(0, 0, 0.0165))); },
};
export const MODS = ['flag', 'guards', 'mirrors', 'screen', 'lamps', 'phone', 'bags', 'plate', 'crash', 'pegs', 'pipe', 'charm', 'auto', 'rack', 'cover'];

export class Mods {
  constructor(renderer, show) {
    this.group = new THREE.Group(); this.on = new THREE.Group(); this.bars = new THREE.Group(); this.axle = new THREE.Group(); this.loose = new THREE.Group(); this.worn = new THREE.Group();
    for (const g of [this.on, this.bars, this.axle, this.worn]) { g.matrixAutoUpdate = false; this.group.add(g); }
    this.group.add(this.loose); this.show = show; this.renderer = renderer;
    this.key = ''; this.webs = []; this.mouths = []; this.glass = []; this.lit = 0; this.flame = 0; this.fits = {};
    this.lamp = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
    this.fire = new THREE.MeshBasicMaterial({ color: '#7fb6ff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    // What is behind him, for his mirrors: drawn small, every other picture, and only while he looks from the saddle.
    this.view = new THREE.WebGLRenderTarget(320, 180, { type: THREE.HalfFloatType }); this.view.texture.wrapS = THREE.RepeatWrapping; this.back = new THREE.PerspectiveCamera(58, 16 / 9, 0.5, 900); this.turn = 0;
    this.sees = { value: 0 };
    this.silver = new THREE.MeshStandardMaterial({ color: '#0a0c0e', roughness: 0.04, metalness: 0.9, envMapIntensity: 1.6 });
    this.silver.onBeforeCompile = s => { s.uniforms.behind = { value: this.view.texture }; s.uniforms.sees = this.sees; s.vertexShader = 'varying vec2 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=uv;'); s.fragmentShader = 'varying vec2 vAt; uniform sampler2D behind; uniform float sees;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,texture2D(behind,vec2(vAt.x,vAt.y)).rgb*.92+outgoingLight*.08,sees);\n#include <opaque_fragment>'); };
    this.screen = document.createElement('canvas'); this.screen.width = 132; this.screen.height = 252; this.shown = new THREE.CanvasTexture(this.screen); this.shown.colorSpace = THREE.SRGBColorSpace; this.map = new THREE.MeshBasicMaterial({ map: this.shown, toneMapped: false }); this.old = '';
  }
  // picks: what is fitted: { flag: item, … } from the garage. rider: a Figure.
  fit(bike, picks, name, rider) {
    const key = JSON.stringify([bike.root.id, picks, name]);
    if (key === this.key) return;
    this.key = key; this.bike = bike; this.fits = picks; this.rider = rider;
    for (const g of [this.on, this.bars, this.axle, this.loose, this.worn]) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); }); g.clear(); }
    this.webs = []; this.mouths = []; this.glass = []; this.lit = 0;
    const p = this.p = measure(bike), m = new Mesher(), t = new Mesher(), r = new Mesher(), lamps = [];
    for (const kind of MODS) { const pick = picks[kind]; if (pick?.kind) BUILD[kind]?.(pick.kind, { m, t, r, p, hex: pick.hex, name, wide: radiusOf(bike.rear), glass: this.glass, mouths: this.mouths, lamp: (g, at_) => lamps.push(g.applyMatrix4(at_)),
      extra: (o, on, at_) => { if (o === 'phone') { o = new THREE.Mesh(new THREE.PlaneGeometry(0.198, 0.39), this.map); o.matrixAutoUpdate = false; o.matrix.copy(at_); } else o.castShadow = !o.material.transparent; (on ? this.on : this.bars).add(o); } }); }
    for (const [mesher, home] of [[m, this.on], [t, this.bars], [r, this.axle]]) if (Object.keys(mesher.sets).length) home.add(mesher.group(materials()));
    for (const g of lamps) this.bars.add(new THREE.Mesh(g, this.lamp));
    this.glass = this.glass.map(([g, at_, s]) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - (s > 0 ? 0.5 + uv.getX(i) * 0.46 : 0.04 + uv.getX(i) * 0.46)); const o = new THREE.Mesh(g, this.silver); o.matrixAutoUpdate = false; o.matrix.copy(at_); this.bars.add(o); return o; }); // turned round, as a mirror does, each looking to its own side
    this.lit = picks.lamps?.power || 0;
    this.flames = this.mouths.map(q => { const o = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.6, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.3), this.fire); o.position.set(...q); this.on.add(o); return o; });
    this.#covers(picks.cover?.kind); this.#hang(picks, p); this.#wear(picks.back);
    this.show(this.group);
    this.first = true;
  }
  // A disc on each side of each wheel, turning as the wheel does.
  #covers(kind) {
    for (const o of this.discs || []) o.removeFromParent(); this.discs = []; if (!kind) return;
    const map = art(512, 512, (g, w) => { const c = w / 2; g.translate(c, c); COVERS[kind](g, c); }), chrome = kind === 'chrome' || kind === 'saw', mat = lit(new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.5, roughness: chrome ? 0.16 : 0.4, metalness: chrome ? 0.95 : 0.1 }), 0, 0.2);
    for (const wheel of [this.bike.rear, this.bike.front]) {
      const r = Math.min(1.1, radiusOf(wheel)) * 0.7; for (const s of [1, -1]) { const g = new THREE.SphereGeometry(1, 48, 8, 0, Math.PI * 2, 0, Math.PI / 2), q = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i); uv.setXY(i, 0.5 + x * s * 0.5, 0.5 + z * 0.5); } g.scale(r, 0.05, r).rotateZ(-Math.PI / 2 * s); const o = new THREE.Mesh(g, mat); o.position.x = s * 0.125; o.castShadow = true; const home = new THREE.Group(); home.matrixAutoUpdate = false; home.add(o); home.wheel = wheel; this.group.add(home); this.discs.push(home); } }
  }
  #hook(web, drawn, pins, more = {}) { this.webs.push({ web, drawn, pins, ...more }); if (drawn) this.loose.add(drawn.mesh); }
  #hang(picks, p) {
    const set = materials(), flag = picks.flag, [y, z] = p.bar;
    if (flag?.kind) { // a whip: a thin pole that bends, with a flag at the top of it, or a light all the way up
      const long = 3.3, n = 9, x = -(p.tail + 0.02), base = [x, p.top - 0.5, p.end - 0.05], whip = strand(n, long, 0.5), light = flag.kind === 'light';
      whip.stiff = [0, 1, 0.16]; // stands up by itself: pushed back towards this way out of its foot
      const pole = new Drawn(whip, light ? new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) : set.metal, { r: Array.from({ length: n }, (_, i) => (light ? 0.028 : 0.022) * (1 - i / n * 0.45)) }).tint(light ? '#ffffff' : '#c9ccd0');
      this.#hook(whip, pole, [[0, 'on', base]], { light, stand: long });
      if (!light) { const c = 9, r = 6, f = sheet(c, r, 1.35, 0.82, 0.2); this.#hook(f, new Drawn(f, cloth(art(512, 312, FLAGS[flag.kind])), { cols: c }), [], { fly: { whip, c, r, tall: 0.82 }, catch: 0.022 }); }
    }
    const charm = picks.charm?.kind, string = (n, long, pins, color, r = 0.012, more = {}, mat = set.rubber) => { const w = strand(n, long, more.drag ?? 0.7); this.#hook(w, new Drawn(w, mat, { r }).tint(color), pins, more); return w; };
    if (charm === 'dice') for (const s of [0, 1]) { const g = new Mesher(); g.add('plastic', box(0.17, 0.17, 0.17), s ? '#c0161e' : '#ecebe7'); for (const [a, b, c] of [[0.088, 0.04, 0.04], [0.088, -0.04, -0.04], [-0.088, 0, 0], [0.04, 0.04, 0.088], [-0.04, -0.04, 0.088], [0.04, -0.04, 0.088], [-0.04, 0.04, 0.088], [0, 0, -0.088], [0, 0.088, 0], [0.04, -0.088, 0.04], [-0.04, -0.088, -0.04]]) g.add('plastic', new THREE.SphereGeometry(0.02, 8, 6), s ? '#f3f1ec' : '#111', at(a, b, c)); const o = g.group(set); o.matrixAutoUpdate = false; this.loose.add(o); string(6, 0.42 + s * 0.16, [[0, 'bars', [-0.52 + s * 0.05, y - 0.05, z - 0.05]]], '#d9d6cf', 0.008, { end: o }); }
    if (charm === 'chain') { const w = strand(16, p.top + 1.7, 0.3); w.drag = 0.25; const link = new Mesher(); link.add('chrome', new THREE.TorusGeometry(0.05, 0.014, 7, 16).scale(1, 1.5, 1), '#b9bec4'); const g = link.geometry('chrome'), many = new THREE.InstancedMesh(g, set.chrome, 34); many.frustumCulled = false; many.castShadow = true; this.loose.add(many); this.#hook(w, null, [[0, 'on', [0.1, p.top - 0.45, p.end + 0.02]]], { links: many, scrape: true }); }
    if (charm === 'tassels') for (const s of [1, -1]) for (let i = 0; i < 6; i++) string(6, 0.62 + (i % 3) * 0.08, [[0, 'bars', [1.21 * s, y + 0.03 * Math.cos(i), z + 0.03 * Math.sin(i)]]], ['#ff2a9c', '#19d8ff', '#ffe14a', '#ffffff', '#8c4bff', '#2dff72'][i], 0.011, { drag: 1.4 });
    if (charm === 'rag') { const f = sheet(6, 6, 0.55, 0.7, 0.5); this.#hook(f, new Drawn(f, cloth(art(256, 256, (g, w) => { g.fillStyle = '#a3141c'; g.fillRect(0, 0, w, w); g.fillStyle = '#f0ece2'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.beginPath(); g.arc(i * 34 + (j % 2) * 17, j * 34, 5, 0, 7); g.fill(); } })), { cols: 6 }), [0, 1, 2, 3, 4, 5].map(i => [i, 'on', [-0.16 + i * 0.064, p.top - 0.12 + (i % 2) * 0.03, p.end + 0.1]]), { catch: 0.02 }); }
  }
  #wear(item) { // on him: his back is where his torso bone says it is
    const kind = item?.kind, set = materials(); this.wear = kind; if (!kind) return;
    const m = new Mesher();
    if (kind === 'pack') { m.add('plastic', new THREE.SphereGeometry(1, 24, 18).scale(0.33, 0.46, 0.17), item.hex, at(0, 0.82, 0.42)).add('plastic', new THREE.SphereGeometry(1, 20, 14).scale(0.25, 0.19, 0.1), item.hex, at(0, 0.62, 0.55)).add('rubber', box(0.3, 0.012, 0.02), '#0e0f10', at(0, 0.72, 0.638)); for (const s of [1, -1]) hose(m, [[0.2 * s, 1.22, 0.32], [0.24 * s, 1.44, 0.1], [0.23 * s, 1.3, -0.24], [0.27 * s, 0.9, -0.28], [0.3 * s, 0.6, 0.12], [0.24 * s, 0.52, 0.34]], 0.034, '#17181a', 'rubber'); }
    if (kind === 'wings') { this.wings = [1, -1].map(s => { const g = new Mesher(); for (let i = 0; i < 9; i++) { const a = 0.35 + i * 0.19, long = 1.5 - Math.abs(i - 2) * 0.11; g.add('gloss', new THREE.SphereGeometry(1, 14, 8).scale(0.1, long / 2, 0.018).translate(0, long / 2, 0).applyMatrix4(at(0.12 * s + 0.05 * i * s, -0.05 * i, 0.012 * i, 0, 0, -a * s)), i % 2 ? '#f3f1ea' : '#e2e4ea'); } const o = g.group(set); o.matrixAutoUpdate = false; o.side = s; this.worn.add(o); return o; }); } else this.wings = null;
    if (Object.keys(m.sets).length) this.worn.add(m.group(set));
    if (kind === 'cape') { const c = 9, r = 11, f = sheet(c, r, 1.05, 2.3, 0.15); this.#hook(f, new Drawn(f, cloth(art(64, 64, (g) => { g.fillStyle = item.hex; g.fillRect(0, 0, 64, 64); })), { cols: c }), Array.from({ length: c }, (_, i) => { const a = i / (c - 1) * 2 - 1; return [i, 'worn', [a * 0.44, 1.38 - 0.05 * a * a, 0.27 - 0.1 * a * a]]; }), { catch: 0.02, him: true }); }
    if (kind === 'scarf') { for (const s of [0, 1]) { const w = strand(10, 1.7 - s * 0.35, 0.9); this.#hook(w, new Drawn(w, cloth(art(256, 32, (g, q, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? item.hex : '#ece8dc'; g.fillRect(i * 16, 0, 16, h); } })), { wide: 0.2 }), [[0, 'worn', [0.08 - s * 0.2, 1.5, 0.24]]], { him: true, flutter: s }); } const g = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.085, 10, 26).rotateX(Math.PI / 2).scale(1, 1, 1.05), lit(new THREE.MeshStandardMaterial({ color: item.hex, roughness: 0.95 }), 0, 0.2)); g.position.set(0, 1.56, 0.02); g.castShadow = true; this.worn.add(g); }
  }
  // home: what the bike stands in. o: { v: how he moves [x, y, z], floor, clock, rider: is he there, gas, showroom, bang }
  step(dt, home, o) {
    if (this.group.parent !== home) { home.add(this.group); this.first = true; }
    const { bike } = this, root = bike.root; this.group.visible = root.visible !== false;
    root.updateMatrixWorld(true); home.updateMatrixWorld();
    const off = home.matrixWorld.clone().invert();
    this.on.matrix.copy(root.matrixWorld).premultiply(off); this.bars.matrix.copy(bike.turn.matrixWorld).premultiply(off);
    this.axle.matrix.copy(bike.rear.parent.matrixWorld).premultiply(off).multiply(new THREE.Matrix4().setPosition(bike.rear.position));
    const torso = this.rider?.bones.torso; this.worn.visible = !!o.rider; if (torso) { torso.updateWorldMatrix(true, false); this.worn.matrix.copy(torso.matrixWorld).premultiply(off); }
    for (const o of this.discs || []) { o.wheel.updateWorldMatrix(true, false); o.matrix.copy(o.wheel.matrixWorld).premultiply(off); }
    this.group.updateMatrixWorld(true);
    // The wind: the air stands still but for a breeze, and he comes through it.
    const gust = Math.sin(o.clock * 1.7) * 2 + Math.sin(o.clock * 4.3) * 1.2, wind = o.showroom ? [1.5 + gust * 0.5, 0, 5 + gust] : [3 + gust, 0.4 * gust, 2 + gust], q = V(0, 0, 0);
    // Coming through it, the air behind him swirls.
    const fast = Math.hypot(...o.v), w = wind.map((v, i) => v + (fast * 0.12) * Math.sin(o.clock * (23 + i * 5) + i));
    if (this.wings) for (const [i, g] of this.wings.entries()) { const s = i ? -1 : 1, beat = o.air ? Math.sin(o.clock * 11) * 0.5 : Math.sin(o.clock * 2) * 0.06; g.matrix.copy(at(0.1 * s, 1.12, 0.32, 0, -(0.35 + beat) * s, (0.12 + beat * 0.5) * s)); }
    const mats = { on: this.on.matrix, bars: this.bars.matrix, worn: this.worn.matrix }, seat = V(0, this.p.top - 0.55, -0.9).applyMatrix4(mats.on), chest = V(0, 0.75, 0.02).applyMatrix4(mats.worn), hips = V(0, 0.2, 0).applyMatrix4(mats.worn);
    for (const h of this.webs) {
      const { web } = h; h.shown = !h.him || !!o.rider; if (h.drawn) h.drawn.mesh.visible = h.shown; if (!h.shown) { web.fresh = true; continue; }
      const pins = h.pins.map(([i, k, p]) => [i, q.set(...p).applyMatrix4(mats[k]).toArray()]);
      if (h.fly) { const { whip, c, r, tall } = h.fly, n = whip.n, tip = [...whip.at.slice(n * 3 - 3)], low = [...whip.at.slice(n * 3 - 9, n * 3 - 6)], d = tip.map((v, i) => v - low[i]), l = Math.hypot(...d) || 1; for (let j = 0; j < r; j++) pins.push([j * c, tip.map((v, i) => v - d[i] / l * tall * j / (r - 1))]); }
      const [, first] = pins[0], jump = h.last ? Math.hypot(...first.map((v, i) => v - h.last[i])) : 1e9; h.last = first;
      if (web.fresh || this.first || jump > 14) { // put somewhere else: it comes along, hanging as it would
        const way = h.stand ? V(0, 1, 0).transformDirection(mats.on) : V(0, h.fly ? 0 : -1, h.fly ? 1 : 0.25).normalize(), cols = h.drawn?.cols, pts = [];
        if (cols) { const rows = web.n / cols, across = h.fly; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const top = across ? pins[y][1] : pins[x][1]; pts.push(across ? [top[0], top[1], top[2] + x * 1.35 / (cols - 1)] : [top[0], top[1] - y * 0.19 * 0.8, top[2] + y * 0.19 * 0.6]); } }
        else { const long = web.links[0][2]; for (let i = 0; i < web.n; i++) pts.push([first[0] + way.x * long * i, first[1] + way.y * long * i, first[2] + way.z * long * i]); }
        web.last = null; web.lay(pts);
      }
      for (const [i, p] of pins) web.put(i, ...p);
      if (h.stand) { // a sprung pole: each point is drawn back to where it would stand if nothing bent it, less the higher up it is
        const up = V(0, 1, 0.1).transformDirection(mats.on), long = h.stand / (web.n - 1), k = 1 - Math.exp(-dt * 26);
        web.put(1, first[0] + up.x * long, first[1] + up.y * long, first[2] + up.z * long);
        for (let i = 2; i < web.n; i++) { const a = web.at, j = i * 3, b = j - 3, e = b - 3, d = V(a[b] - a[e], a[b + 1] - a[e + 1], a[b + 2] - a[e + 2]).normalize().lerp(up, 0.32).normalize(); a[j] += (a[b] + d.x * long - a[j]) * k; a[j + 1] += (a[b + 1] + d.y * long - a[j + 1]) * k; a[j + 2] += (a[b + 2] + d.z * long - a[j + 2]) * k; }
      }
      if (h.catch) web.catch = h.catch;
      web.step(dt, { wind: h.stand ? w.map(v => v * 0.2) : w, floor: o.floor, balls: h.him ? [[...chest.toArray(), 0.42], [...hips.toArray(), 0.42], [...seat.toArray(), 0.5]] : h.scrape ? [[...V(0, 0, 0).applyMatrix4(this.axle.matrix).toArray(), 0.6]] : [] });
      if (h.scrape && !o.showroom) for (const [i, speed] of web.touched) if (Math.random() < Math.min(0.5, speed * 0.004)) o.spark?.(web.at[i * 3], web.at[i * 3 + 1], web.at[i * 3 + 2]);
      if (h.light) { const c = h.drawn.geometry.attributes.color, col = new THREE.Color(); for (let i = 0; i < web.n; i++) for (let s = 0; s < 6; s++) col.setHSL((o.clock * 0.35 + i / web.n * 0.8) % 1, 1, 0.55).toArray(c.array, (i * 6 + s) * 3); c.needsUpdate = true; }
      h.drawn?.draw();
      if (h.end) { const a = web.at, n = web.n * 3, y = V(a[n - 6] - a[n - 3], a[n - 5] - a[n - 2], a[n - 4] - a[n - 1]).normalize(), x = V(1, 0, 0).transformDirection(mats.bars), z = x.clone().cross(y).normalize(); x.crossVectors(y, z); h.end.matrix.makeBasis(x, y, z).setPosition(a[n - 3] - y.x * 0.09, a[n - 2] - y.y * 0.09, a[n - 1] - y.z * 0.09); }
      if (h.links) { const a = web.at, many = h.links, m = new THREE.Matrix4(), total = many.count; for (let i = 0; i < total; i++) { const t = (i + 0.5) / total * (web.n - 1), j = Math.min(web.n - 2, t | 0), f = t - j, A = j * 3, y = V(a[A + 3] - a[A], a[A + 4] - a[A + 1], a[A + 5] - a[A + 2]).normalize(), x = V(y.y, -y.x, 0.2).cross(y).normalize(), z = x.clone().cross(y); if (i % 2) { const k = x.clone(); x.copy(z); z.copy(k).negate(); } m.makeBasis(x, y, z).setPosition(a[A] + (a[A + 3] - a[A]) * f, a[A + 1] + (a[A + 4] - a[A + 1]) * f, a[A + 2] + (a[A + 5] - a[A + 2]) * f); many.setMatrixAt(i, m); } many.instanceMatrix.needsUpdate = true; }
    }
    this.first = false;
    // Fire out of the pipe when he shuts the gas at speed
    if (this.gas > 0.5 && o.gas < 0.2 && this.mouths.length && fast > 15) { this.flame = 1; o.bang?.(); } this.gas = o.gas;
    this.flame = Math.max(0, this.flame - dt * 5); const f = this.flame * (0.6 + 0.4 * Math.sin(o.clock * 90));
    for (const m of this.flames || []) { m.visible = f > 0.05; m.scale.set(0.7 + f * 0.6, 0.7 + f * 0.6, 0.4 + f * 1.3); }
    this.lamp.color.setScalar(this.lit ? 1 : 0.6);
  }
  // The street behind him, into his mirrors.
  behind(scene, camera, eyes) {
    this.sees.value = 0; if (!this.glass.length || !eyes) return; this.sees.value = 1;
    if (this.turn++ % 2) return;
    const { renderer, back } = this, m = this.bike.root.matrixWorld, yaw = V(0, 0, 1).transformDirection(m).setY(0).normalize(); // straight back, level
    back.position.copy(camera.position).add(V(0, 0.5, 0)).addScaledVector(yaw, 1.6); back.up.set(0, 1, 0); back.lookAt(back.position.clone().add(yaw).add(V(0, -0.06, 0))); back.updateMatrixWorld();
    const { autoUpdate } = renderer.shadowMap, was = this.group.visible, him = this.rider.group.visible; renderer.shadowMap.autoUpdate = false; this.group.visible = this.rider.group.visible = this.bike.root.visible = false;
    renderer.setRenderTarget(this.view); renderer.render(scene, back); renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = autoUpdate; this.group.visible = was; this.rider.group.visible = him; this.bike.root.visible = true;
  }
  // His phone: which way he is going, a map of the road ahead, and the song.
  phone(o) {
    if (this.fits.phone?.kind !== 'map') return; const key = [Math.round(o.far * 20), o.song, Math.round(o.turn * 20)].join(); if (key === this.old) return; this.old = key;
    const g = this.screen.getContext('2d'), w = 132, h = 252; g.fillStyle = '#e9ece6'; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, 150); g.rotate(-o.turn);
    g.fillStyle = '#d3d8cf'; for (let i = -5; i < 6; i++) for (let j = -7; j < 7; j++) g.fillRect(i * 40 + 5, j * 34 + (o.far * 60 % 34) + 5, 30, 24); g.fillStyle = '#2f7bff'; g.fillRect(-5, -260, 10, 420); g.restore();
    g.fillStyle = '#1f6bff'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 134); g.lineTo(w / 2 + 12, 164); g.lineTo(w / 2, 157); g.lineTo(w / 2 - 12, 164); g.closePath(); g.stroke(); g.fill();
    g.fillStyle = '#0f5b3a'; g.fillRect(6, 8, w - 12, 44); g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '800 22px "Roboto Condensed",sans-serif'; g.fillText(o.next, 14, 38); g.fillStyle = '#111316'; g.fillRect(0, h - 40, w, 40); g.fillStyle = '#fff'; g.font = '600 15px "Roboto Condensed",sans-serif'; g.fillText((o.song || 'Rearbound').slice(0, 17), 9, h - 15); this.shown.needsUpdate = true;
  }
}
