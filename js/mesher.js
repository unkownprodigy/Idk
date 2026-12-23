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
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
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
// Side-profile panel: points are [z, y], thickness runs along x, centred on x.
export function panel(points, thick, x = 0, bevel = 0.03) {
  const s = new THREE.Shape(points.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 4 });
  return g.translate(0, 0, -thick / 2).rotateY(-Math.PI / 2).translate(x, 0, 0);
}
