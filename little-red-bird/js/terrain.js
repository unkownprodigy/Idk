// The land. It is a 768 m square that joins up with itself on every side, so Nana can fly for ever and never meet an edge.
import * as THREE from '../vendor/three.module.min.js';
import { rng, C } from './geo.js';

export const W = 768;            // size of the repeating world
const N = 256, STEP = W / N;     // height samples
const CELLS = 8, SEG = N / CELLS, CELL = W / CELLS;

/** The copy of coordinate v that is closest to c. */
export const near = (v, c) => v + W * Math.round((c - v) / W);
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mod = (a, n) => ((a % n) + n) % n;

// Gradient noise that repeats every W metres.
const R = rng(20), perm = Array.from({ length: 512 }, () => R() * Math.PI * 2);
function noise(x, z, f, s = 0) {
  const u = x / W * f, v = z / W * f, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  const g = (ii, jj, dx, dz) => { const t = perm[(mod(ii, f) * 73 + mod(jj, f) * 179 + s * 37 + f * 11) & 511]; return Math.cos(t) * dx + Math.sin(t) * dz; };
  const q = t => t * t * t * (t * (t * 6 - 15) + 10), p = q(a), r = q(b);
  const top = g(i, j, a, b) * (1 - p) + g(i + 1, j, a - 1, b) * p, bot = g(i, j + 1, a, b - 1) * (1 - p) + g(i + 1, j + 1, a - 1, b - 1) * p;
  return (top * (1 - r) + bot * r) * 1.5;
}
export { noise };

// The home tree stands on a knoll, so that the title screen looks out over the valley.
const knoll = (x, z) => 7 * Math.exp(-(near(x, 0) ** 2 + near(z, 0) ** 2) / 800);
const rolling = (x, z) => 15 * noise(x, z, 5) + 6 * noise(x, z, 11, 1) + 1.3 * noise(x, z, 26, 2) + knoll(x, z);

// Ponds sit in the lowest hollows. The first is placed by hand so that it is in the view from the title screen.
export const ponds = [{ x: 58, z: -19, r: 23 }];
{
  const spots = [], rand = rng(7);
  for (let i = 0; i < 900; i++) { const x = rand() * W, z = rand() * W; spots.push([rolling(x, z), x, z]); }
  spots.sort((a, b) => a[0] - b[0]);
  for (const [, x, z] of spots) {
    if (ponds.length >= 7) break;
    if (ponds.every(p => Math.hypot(near(p.x, x) - x, near(p.z, z) - z) > 165) && Math.hypot(near(0, x) - x, near(0, z) - z) > 90) ponds.push({ x, z, r: 15 + rand() * 12 });
  }
  for (const p of ponds) p.y = rolling(p.x, p.z) - 1.2;
  ponds[0].y = Math.min(ponds[0].y, rolling(0, 0) - 9);
}

/** Distance from a pond's shore, as a share of its radius: below 1 is water. */
export function pondAt(x, z) {
  let best = null, k = 9;
  for (const p of ponds) {
    const dx = near(x, p.x) - p.x, dz = near(z, p.z) - p.z, a = Math.atan2(dz, dx);
    const d = Math.hypot(dx, dz) / (p.r * (1 + .1 * Math.sin(a * 2 + p.x) + .06 * Math.sin(a * 3 + p.z)));
    if (d < k) { k = d; best = p; }
  }
  return [k, best];
}

function shape(x, z) {
  const h = rolling(x, z), [d, p] = pondAt(x, z);
  if (d > 2.8) return h;
  const bank = d < 1 ? p.y - 2.2 * (1 - d * d) : p.y + (d - 1) * p.r * .13;
  return h + (bank - h) * (1 - smooth(1.05, 2.8, d));
}

const heights = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) heights[j * N + i] = shape(i * STEP, j * STEP);
const H = (i, j) => heights[(j & (N - 1)) * N + (i & (N - 1))];

export function heightAt(x, z) {
  const u = x / STEP, v = z / STEP, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
  return (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) + (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b;
}
/** Ground, or the water where there is water. */
export function surfaceAt(x, z) {
  const h = heightAt(x, z), [d, p] = pondAt(x, z);
  return d < 1.1 ? Math.max(h, p.y) : h;
}

// Where each kind of flower grows: 0 to 1 for daisies, pinks, blues.
export function meadow(x, z) {
  return [0, 1, 2].map(k => smooth(-.02, .34, noise(x, z, 13 + k * 2, 5 + k)));
}

const G = { mid: C('#86bb55'), deep: C('#5fa248'), sun: C('#b9d268'), shore: C('#c9b27a'), bed: C('#5d7f5a'), daisy: C('#e9efc0'), pink: C('#e7a3b4'), blue: C('#98a8dc') };
function ground(x, z, out) {
  const a = noise(x, z, 9, 3), b = noise(x, z, 31, 4), [d] = pondAt(x, z), m = meadow(x, z);
  out.copy(G.mid).lerp(G.deep, smooth(0, .7, a + b * .5)).lerp(G.sun, smooth(.02, .7, -a + b * .45));
  out.lerp(G.daisy, m[0] * .2).lerp(G.pink, m[1] * .2).lerp(G.blue, m[2] * .18);
  if (d < 1.5) out.lerp(G.shore, 1 - smooth(1.02, 1.32, d + b * .15));
  if (d < 1) out.lerp(G.bed, smooth(1, .7, d));
  return d;
}

/** Textures the grass and flowers read on the graphics card, so thousands can follow the ground for free. */
export const maps = (() => {
  const h = new Uint16Array(N * N * 4), g = new Uint8Array(N * N * 4), f = new Uint8Array(N * N * 4), c = new THREE.Color();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = (j * N + i) * 4, x = i * STEP, z = j * STEP, d = ground(x, z, c), m = meadow(x, z), dry = smooth(1.15, 1.35, d);
    h[k] = THREE.DataUtils.toHalfFloat(H(i, j));
    c.convertLinearToSRGB(); g[k] = c.r * 255; g[k + 1] = c.g * 255; g[k + 2] = c.b * 255; g[k + 3] = dry * 255;
    for (let q = 0; q < 3; q++) f[k + q] = m[q] * dry * 255;
    f[k + 3] = 255;
  }
  const tex = (data, type, srgb) => {
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, type);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true; return t;
  };
  return { height: tex(h, THREE.HalfFloatType), ground: tex(g, THREE.UnsignedByteType, true), flowers: tex(f, THREE.UnsignedByteType), texel: N };
})();

function grassTexture() {
  const s = 512, cv = document.createElement('canvas'); cv.width = cv.height = s;
  const g = cv.getContext('2d'), r = rng(3);
  g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, s, s); g.lineCap = 'round';
  for (let i = 0; i < 5200; i++) {
    const x = r() * s, y = r() * s, l = 7 + r() * 15, a = -Math.PI / 2 + (r() - .5) * 1.5, v = 185 + r() * 70 | 0;
    g.strokeStyle = `rgba(${v},${v},${v * .95 | 0},.6)`; g.lineWidth = 1.5 + r() * 2;
    for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
      if (x + ox < -20 || x + ox > s + 20 || y + oy < -20 || y + oy > s + 20) continue;
      g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** Ground tiles. Each has x/z and is moved every frame to its copy nearest the bird. */
export function buildTerrain(scene) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: grassTexture() }), tiles = [], c = new THREE.Color(), n = new THREE.Vector3();
  for (let cj = 0; cj < CELLS; cj++) for (let ci = 0; ci < CELLS; ci++) {
    const pos = [], nor = [], col = [], uv = [], idx = [];
    for (let j = 0; j <= SEG; j++) for (let i = 0; i <= SEG; i++) {
      const gi = ci * SEG + i, gj = cj * SEG + j;
      pos.push((i - SEG / 2) * STEP, H(gi, gj), (j - SEG / 2) * STEP);
      n.set(H(gi - 1, gj) - H(gi + 1, gj), STEP * 2, H(gi, gj - 1) - H(gi, gj + 1)).normalize(); nor.push(n.x, n.y, n.z);
      ground(gi * STEP, gj * STEP, c); col.push(c.r, c.g, c.b);
      uv.push(i / SEG * 12, j / SEG * 12);
      if (i < SEG && j < SEG) { const q = j * (SEG + 1) + i, w = q + SEG + 1; idx.push(q, w, q + 1, q + 1, w, w + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; scene.add(mesh);
    tiles.push({ mesh, x: (ci + .5) * CELL, z: (cj + .5) * CELL });
  }
  return tiles;
}
