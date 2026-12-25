// Collects coloured shapes and merges them into one mesh per material.
import * as THREE from 'three';
export class Mesher {
  constructor() { this.sets = {}; }
  add(set, geometry, color, matrix) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (matrix) g.applyMatrix4(matrix);
    const c = new THREE.Color(color);
    (this.sets[set] ||= []).push([g, c]);
    return this;
  }
  geometry(set) {
    const list = this.sets[set] || [];
    let n = 0;
    for (const [g] of list) n += g.attributes.position.count;
    const out = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), color: new Float32Array(n * 3), uv: new Float32Array(n * 2) };
    let at = 0;
    for (const [g, c] of list) {
      const count = g.attributes.position.count;
      out.position.set(g.attributes.position.array, at * 3);
      out.normal.set(g.attributes.normal.array, at * 3);
      if (g.attributes.uv) out.uv.set(g.attributes.uv.array, at * 2);
      for (let i = 0; i < count; i++) c.toArray(out.color, (at + i) * 3);
      at += count;
    }
    const merged = new THREE.BufferGeometry();
    for (const k in out) merged.setAttribute(k, new THREE.BufferAttribute(out[k], k === 'uv' ? 2 : 3));
    return merged;
  }
  group(materials) {
    const group = new THREE.Group();
    for (const set in this.sets) {
      const mesh = new THREE.Mesh(this.geometry(set), materials[set]);
      mesh.castShadow = mesh.receiveShadow = !materials[set].isMeshBasicMaterial;
      group.add(mesh);
    }
    if (this.extra) group.add(this.extra());
    return group;
  }
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
export const at = (x, y, z, rx = 0, ry = 0, rz = 0) =>
  new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z);
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// Tube between two points, optionally tapered.
export function tube(a, b, r, r2 = r, sides = 10) {
  a = V(...a); b = V(...b);
  const g = new THREE.CylinderGeometry(r2, r, a.distanceTo(b), sides);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize());
  return g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition(a.add(b).multiplyScalar(0.5)));
}
// Side-profile panel: points are [z, y], thickness runs along x, centred on x. holes: more lists of points, to cut out of it.
export function panel(points, thick, x = 0, bevel = 0.03, holes = []) {
  const flat = list => list.map(p => new THREE.Vector2(p[0], p[1])), s = new THREE.Shape(flat(points));
  s.holes = holes.map(h => new THREE.Path(flat(h)));
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 4 });
  return g.translate(0, 0, -thick / 2).rotateY(-Math.PI / 2).translate(x, 0, 0);
}
// Skin over a list of closed rings, each the same number of [x, y, z] points.
export function loft(rings) {
  const n = rings[0].length, pos = rings.flat(2), uv = [], idx = [];
  rings.forEach((ring, i) => ring.forEach((p, k) => {
    uv.push(k / n * 4, i / 2);
    if (i < rings.length - 1) { const a = i * n + k, b = i * n + (k + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  }));
  for (const i of [0, rings.length - 1]) {
    const c = pos.length / 3, ring = rings[i];
    pos.push(...[0, 1, 2].map(j => ring.reduce((q, p) => q + p[j], 0) / n));
    uv.push(0, 0);
    for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; i ? idx.push(a, b, c) : idx.push(b, a, c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Rings may have been given either way round: make sure the skin faces outwards.
  const p = g.attributes.position, m = g.attributes.normal, box = new THREE.Box3().setFromBufferAttribute(p).getCenter(V(0, 0, 0));
  let out = 0;
  for (let i = 0; i < p.count; i++) out += (p.getX(i) - box.x) * m.getX(i) + (p.getY(i) - box.y) * m.getY(i) + (p.getZ(i) - box.z) * m.getZ(i);
  if (out < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
