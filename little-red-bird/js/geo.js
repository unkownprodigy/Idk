// Small helpers for building models out of code: merging, tinting, tapered tubes and feather shapes.
import * as THREE from '../vendor/three.module.min.js';

export const C = h => new THREE.Color(h);

/** A repeatable random number generator, so the countryside is the same every visit. */
export function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Paint every vertex. `paint` is a colour, or a function (x, y, z, out) that fills in `out`. */
export function tint(geo, paint) {
  const p = geo.attributes.position, a = new Float32Array(p.count * 3);
  const c = new THREE.Color(), flat = typeof paint === 'function' ? null : C(paint);
  for (let i = 0; i < p.count; i++) {
    if (flat) c.copy(flat); else paint(p.getX(i), p.getY(i), p.getZ(i), c);
    c.toArray(a, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

/** Join many painted geometries into one, so each model is a single draw call. */
export function merge(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3).fill(1), uv = new Float32Array(nv * 2).fill(.5);
  const idx = new Uint32Array(ni);
  let v = 0, k = 0;
  for (const g of list) {
    const { position, normal, color, uv: u } = g.attributes, n = position.count;
    pos.set(position.array, v * 3); nor.set(normal.array, v * 3);
    if (color) col.set(color.array, v * 3);
    if (u && !g.userData.solid) uv.set(u.array, v * 2);
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[k++] = g.index.array[i] + v;
    else for (let i = 0; i < n; i++) idx[k++] = i + v;
    v += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/** A tube that narrows along its length: trunks, branches, legs. */
export function taperTube(points, r0, r1, seg = 10, radial = 8, lump = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const f = curve.computeFrenetFrames(seg), pos = [], idx = [], P = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg; curve.getPointAt(t, P);
    const r = r0 + (r1 - r0) * t;
    for (let j = 0; j <= radial; j++) {
      const a = j / radial * Math.PI * 2, k = r * (1 + lump * Math.sin(a * 3 + i * 1.3) + lump * .6 * Math.sin(a * 5 - i * 2.1));
      const c = Math.cos(a) * k, s = Math.sin(a) * k, n = f.normals[i], b = f.binormals[i];
      pos.push(P.x + n.x * c + b.x * s, P.y + n.y * c + b.y * s, P.z + n.z * c + b.z * s);
      if (i < seg && j < radial) { const q = i * (radial + 1) + j, w = q + radial + 1; idx.push(q, q + 1, w, w, q + 1, w + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** One feather lying along -Z with its root at the origin. Colour runs from root to tip. */
export function feather(len, width, root, tip, camber = .12) {
  const rows = [[0, .28], [.25, .8], [.6, 1], [.85, .78], [.96, .42], [1, .06]], pos = [], col = [], idx = [];
  const a = C(root), b = C(tip), c = new THREE.Color();
  rows.forEach(([t, w], i) => {
    for (let j = -1; j <= 1; j++) {
      pos.push(j * w * width / 2, (j ? 0 : width * camber) - t * t * len * .05, -t * len);
      c.copy(a).lerp(b, t * t).multiplyScalar(j ? .93 : 1.05); col.push(c.r, c.g, c.b);
    }
    if (i) for (let j = 0; j < 2; j++) { const q = (i - 1) * 3 + j, w2 = q + 3; idx.push(q, q + 1, w2, w2, q + 1, w2 + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export const time = { value: 0 };

/** Two-sided leaves and feathers should be lit as one soft shape, so do not flip normals on their backs. */
export const SOFT_NORMAL = 'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;';
