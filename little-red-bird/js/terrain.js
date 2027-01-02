// The land. It is a 768 m square that joins up with itself on every side, so Nana can fly for ever and never meet an edge.
import * as THREE from '../vendor/three.module.min.js';
import { rng, C } from './geo.js';
import { nature, stack } from './nature.js';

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

// Where each kind of flower grows: 0 to 1, in drifts.
export function meadow(x, z) { return [0, 1, 2].map(k => smooth(.1, .5, noise(x, z, 11 + k * 2, 5 + k) + noise(x, z, 47, 8 + k) * .45)); }

/** How deep into woodland a place is. The home knoll, its pond and the way out are left open. */
export function wood(x, z) {
  const hx = near(x, 0), hz = near(z, 0), open = Math.min(smooth(34, 62, Math.hypot(hx - 30, hz + 6)), hz > 0 && hz < 120 ? smooth(16, 34, Math.abs(hx)) : 1);
  return smooth(.1, .3, noise(x, z, 6, 7) + noise(x, z, 17, 9) * .35) * smooth(1.35, 2, pondAt(x, z)[0]) * open;
}
/** A worn footpath that wanders through the country. */
export const path = (x, z) => 1 - smooth(.006, .032, Math.abs(noise(x, z, 5, 12) + noise(x, z, 19, 3) * .12));

// Gentle differences in the colour of the turf: lush, dry and ordinary. Half brightness stands for "no change".
const G = { mid: C('#b9bda0'), lush: C('#93ad7e'), dry: C('#d6c795') };
function ground(x, z, out) {
  const a = noise(x, z, 9, 3), b = noise(x, z, 31, 4), [d] = pondAt(x, z);
  out.copy(G.mid).lerp(G.lush, smooth(0, .6, a + b * .6)).lerp(G.dry, smooth(.05, .7, -a + b * .5) * .85); if (d < 2) out.lerp(G.lush, .7 * (1 - smooth(1.2, 2, d)));
  return d;
}

/** Textures the grass and flowers read on the graphics card, so thousands can follow the ground for free. */
export const maps = (() => {
  const h = new Uint16Array(N * N * 4), g = new Uint8Array(N * N * 4), f = new Uint8Array(N * N * 4), w = new Uint8Array(N * N * 4), c = new THREE.Color();
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = (j * N + i) * 4, x = i * STEP, z = j * STEP, [d, p] = pondAt(x, z), n = noise(x, z, 64, 2) * .2, q = path(x, z), shore = 1 - smooth(1.04, 1.34, d + n), steep = Math.hypot(H(i + 1, j) - H(i - 1, j), H(i, j + 1) - H(i, j - 1)) / (2 * STEP);
    ground(x, z, c); const grow = (1 - q) * smooth(1.06, 1.3, d + n * .7), m = meadow(x, z), trees = wood(x, z);
    h[k] = THREE.DataUtils.toHalfFloat(H(i, j)); h[k + 1] = THREE.DataUtils.toHalfFloat(d < 1.6 ? p.y : -99); h[k + 2] = THREE.DataUtils.toHalfFloat(H(i + 1, j) - H(i - 1, j)); h[k + 3] = THREE.DataUtils.toHalfFloat(H(i, j + 1) - H(i, j - 1));
    g[k] = c.r * 255; g[k + 1] = c.g * 255; g[k + 2] = c.b * 255; g[k + 3] = grow * 255;
    for (let r = 0; r < 3; r++) f[k + r] = m[r] * grow * (1 - trees) * 255; f[k + 3] = trees * grow * 255;
    w[k] = trees * 255; w[k + 1] = shore * 255; w[k + 2] = Math.max(q * .95, smooth(.55, .9, steep)) * 255; w[k + 3] = 255;
  }
  const tex = (data, type) => { const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, type); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  return { height: tex(h, THREE.HalfFloatType), ground: tex(g, THREE.UnsignedByteType), flowers: tex(f, THREE.UnsignedByteType), surface: tex(w, THREE.UnsignedByteType), texel: N };
})();

/** Darken the ground beneath trees and rocks, where the open sky cannot reach. */
export function shadeGround(list) {
  const a = maps.surface.image.data, k = new Float32Array(N * N).fill(1);
  for (const t of list) { const R = t.r * 1.15, n = Math.ceil(R / STEP); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const gi = Math.round(t.x / STEP) + i, gj = Math.round(t.z / STEP) + j, d = Math.hypot(gi * STEP - t.x, gj * STEP - t.z) / R; if (d < 1) { const q = (gj & (N - 1)) * N + (gi & (N - 1)); k[q] *= 1 - .5 * (1 - d * d); } } }
  for (let i = 0; i < N * N; i++) a[i * 4 + 3] = Math.max(.3, k[i]) * 255; maps.surface.needsUpdate = true;
}

/** A lid over the woods: she flies over the treetops rather than through them. */
const roof = new Float32Array(N * N).fill(-99);
export function raiseRoof(trees) {
  for (const t of trees) { const n = 5, gi = Math.round(t.x / STEP), gj = Math.round(t.z / STEP), top = t.y + t.top + 1.6; for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (i * i + j * j <= n * n) { const q = ((gj + j) & (N - 1)) * N + ((gi + i) & (N - 1)); roof[q] = Math.max(roof[q], top); } }
}
export function floorAt(x, z) { return Math.max(surfaceAt(x, z), roof[(Math.round(z / STEP) & (N - 1)) * N + (Math.round(x / STEP) & (N - 1))]); }

const LAYERS = ['g_grass', 'g_forest', 'g_leaves', 'g_shore', 'g_dirt'];
/** Ground tiles. Each has x/z and is moved every frame to its copy nearest the bird. */
export function buildTerrain(scene, mobile) {
  const mat = nature(new THREE.MeshStandardMaterial({ roughness: 1 }), {
    key: 'land', uniforms: { uA: { value: stack(LAYERS, 1024, true) }, uN: { value: stack(LAYERS.map(n => n + '_n'), mobile ? 512 : 1024, false) }, uG: { value: maps.ground }, uS: { value: maps.surface } },
    vHead: 'varying vec3 vAt;', after: 'vAt = (modelMatrix * vec4(transformed, 1.)).xyz;',
    fHead: `varying vec3 vAt; uniform mediump sampler2DArray uA, uN; uniform sampler2D uG, uS; vec3 landN; float landAO, landWet; uniform sampler2D uShadeMap;
      vec4 pick(sampler2DArray t, float l, vec2 p, vec2 x, vec2 y){ return textureGrad(t, vec3(p, l), x, y); }`,
    swap: [['#include <map_fragment>', `{
      vec2 w = vAt.xz, m = w / ${W}. + ${(.5 / N).toFixed(8)}; vec4 s = texture2D(uS, m); float d = length(vViewPosition), rough1 = texture2D(uShadeMap, w / 24.).r, rough2 = texture2D(uShadeMap, w / 96.).r;
      // Each surface is laid twice, at two sizes and turned, so the eye never finds the repeat.
      vec2 p = w / 3.2, q = vec2(w.y, -w.x) / 12., px = dFdx(p), py = dFdy(p), qx = dFdx(q), qy = dFdy(q); float far = clamp(smoothstep(12., 70., d) * .75 + smoothstep(.45, .62, rough1) * .35, 0., .9);
      float leafy = s.r * smoothstep(.38, .56, rough1 * .6 + rough2 * .45), k[5]; k[1] = smoothstep(.15, .6, s.r + rough1 - .5) * (1. - leafy) + .55 * smoothstep(.6, .72, rough2) * (1. - s.r); k[2] = leafy; k[3] = smoothstep(.2, .7, s.g + (rough1 - .5) * .7); k[4] = smoothstep(.25, .75, s.b + (rough1 - .5) * .8) * (1. - k[3]); k[0] = max(0., 1. - k[1] - k[2]);
      float over = max(k[3], k[4]); k[0] *= 1. - over; k[1] *= 1. - over; k[2] *= 1. - over;
      // Blend by height: pebbles and leaves sit on top, grass fills the gaps.
      vec3 c = vec3(0.), n = vec3(0.); float t = 0.; for (int i = 0; i < 5; i++) if (k[i] > .02) { float l = float(i); vec3 a = mix(pick(uA, l, p, px, py).rgb, pick(uA, l, q, qx, qy).rgb, far); float h = k[i] * (.35 + dot(a, vec3(2.2))); h *= h; c += a * h; n += (mix(pick(uN, l, p, px, py).xyz, pick(uN, l, q, qx, qy).xyz, far) * 2. - 1.) * h; t += h; }
      c /= t; n /= t; vec3 tintv = texture2D(uG, m).rgb * 2.; c *= mix(vec3(1.), tintv * vec3(.80, .92, .62), clamp(k[0] + k[1] * .5, 0., 1.)) * (.78 + .44 * rough2); { float f1 = texture2D(uShadeMap, w / 410.).r, f2 = texture2D(uShadeMap, w.yx / 41.).r, f = smoothstep(.40, .60, f1 * .45 + f2 * .55); c *= mix(vec3(1.), mix(vec3(.74, .84, .74), vec3(1.30, 1.16, .86), f), .8 * (1. - over) * (1. - leafy)) * (.86 + .5 * (texture2D(uShadeMap, w / 5.3).r - .22)); }
      float soak = max(uCloud.w * .8, smoothstep(.35, .95, s.g)); landWet = soak; c *= 1. - .48 * soak; landAO = s.a; landN = normalize(vec3(n.x, n.z * 1.1 + .15, -n.y)); diffuseColor.rgb = c; }`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1., .42, landWet * smoothstep(.0, .4, landN.y));'],
    ['#include <normal_fragment_maps>', '{ vec3 g = normalize(transpose(mat3(viewMatrix)) * normal); normal = normalize(mat3(viewMatrix) * normalize(vec3(g.x + landN.x * 1.1, g.y * landN.y, g.z + landN.z * 1.1))); }']],
    end: 'reflectedLight.indirectDiffuse *= landAO; reflectedLight.directDiffuse *= mix(1., landAO, .45 * smoothstep(38., 62., length(vViewPosition)));',
  }), tiles = [], n = new THREE.Vector3();
  for (let cj = 0; cj < CELLS; cj++) for (let ci = 0; ci < CELLS; ci++) {
    const pos = [], nor = [], idx = [];
    for (let j = 0; j <= SEG; j++) for (let i = 0; i <= SEG; i++) {
      const gi = ci * SEG + i, gj = cj * SEG + j;
      pos.push((i - SEG / 2) * STEP, H(gi, gj), (j - SEG / 2) * STEP);
      n.set(H(gi - 1, gj) - H(gi + 1, gj), STEP * 2, H(gi, gj - 1) - H(gi, gj + 1)).normalize(); nor.push(n.x, n.y, n.z);
      if (i < SEG && j < SEG) { const q = j * (SEG + 1) + i, w = q + SEG + 1; idx.push(q, w, q + 1, q + 1, w, w + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; scene.add(mesh);
    tiles.push({ mesh, x: (ci + .5) * CELL, z: (cj + .5) * CELL });
  }
  return tiles;
}
