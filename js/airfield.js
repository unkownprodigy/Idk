// What makes the airfield look like one: the paint on the runway, parked planes, hangar doors and roofs, the tower and a windsock. Places are in places.js.
import * as THREE from 'three';
import { Mesher, tube, box, at } from './mesher.js';
import { lit } from './night.js';

const TAU = Math.PI * 2;
// A small airliner, nose towards -z, about 60 long.
function plane(m, where, stripe) {
  const add = (set, g, c, k = at(0, 0, 0)) => m.add(set, g, c, where.clone().multiply(k)), W = '#eef0f1', G = '#aab0b6';
  const body = [[0, -31], [1.1, -30.2], [2.2, -28], [3.1, -25], [3.5, -20], [3.5, 14], [2.9, 21], [1.7, 27], [0.5, 31], [0, 31.4]].map(([r, z]) => new THREE.Vector2(r, z)); add('a', new THREE.LatheGeometry(body, 32).rotateX(Math.PI / 2), W, at(0, 7.4, 0));
  for (const s of [-1, 1]) {
    const wing = new THREE.Shape([[0, -6], [0, 6], [30, 15], [30, 11.4]].map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(wing, { depth: 0.55, bevelSize: 0.25, bevelThickness: 0.2, bevelSegments: 2 }).rotateX(Math.PI / 2); if (s < 0) g.scale(-1, 1, 1), g.index || g.setIndex([...Array(g.attributes.position.count).keys()].map((i, k) => k % 3 === 1 ? i + 1 : k % 3 === 2 ? i - 1 : i));
    add('a', g, W, at(s * 2.6, 6.2, 0, 0, 0, s * 0.07));
    const tail = new THREE.Shape([[0, 22], [0, 28], [10, 31], [10, 28.6]].map(([a, b]) => new THREE.Vector2(a, b))), h = new THREE.ExtrudeGeometry(tail, { depth: 0.35, bevelEnabled: false }).rotateX(Math.PI / 2); if (s < 0) h.scale(-1, 1, 1), h.index || h.setIndex([...Array(h.attributes.position.count).keys()].map((i, k) => k % 3 === 1 ? i + 1 : k % 3 === 2 ? i - 1 : i)); add('a', h, W, at(s * 1, 9.3, 0));
    add('a', new THREE.LatheGeometry([[1.15, -4], [1.7, -3.6], [1.85, -1.5], [1.6, 2], [0.9, 4.2]].map(([r, z]) => new THREE.Vector2(r, z)), 26).rotateX(Math.PI / 2), stripe, at(s * 11.5, 4.3, -1)); add('a', new THREE.CircleGeometry(1.3, 24).rotateY(Math.PI), '#1a1c1f', at(s * 11.5, 4.3, -4.2)); add('a', box(0.4, 1.4, 4), G, at(s * 11.5, 6, 0));
    for (const z of [3, 5]) add('a', new THREE.CylinderGeometry(1.1, 1.1, 0.7, 20).rotateZ(Math.PI / 2), '#131415', at(s * 4, 1.1, z)); add('a', tube([s * 3.8, 1.2, 4], [s * 3, 5.6, 4], 0.3, 0.35, 8), G);
    for (let z = -20; z < 18; z += 1.9) add('a', new THREE.CylinderGeometry(0.42, 0.42, 0.06, 12).rotateZ(Math.PI / 2), '#1d2833', at(s * 3.46, 8.2, z)); add('a', box(0.06, 0.5, 46), stripe, at(s * 3.42, 6.7, -3, 0, 0, s * -0.2));
    add('a', box(1.5, 0.95, 0.06), '#131a21', at(s * 1, 9.1, -26.6, 0.85, s * 0.42, 0));
  }
  const fin = new THREE.Shape([[17, 0], [28, 0], [31, 12], [27.4, 12]].map(([a, b]) => new THREE.Vector2(-a, b))); add('a', new THREE.ExtrudeGeometry(fin, { depth: 0.5, bevelEnabled: false }).rotateY(Math.PI / 2), stripe, at(-0.25, 9.6, 0));
  add('a', new THREE.CylinderGeometry(0.9, 0.9, 0.9, 18).rotateZ(Math.PI / 2), '#131415', at(0, 0.9, -22)); add('a', tube([0, 1, -22], [0, 5, -22], 0.3, 0.3, 8), G);
}
export function airfield(spec, put, skinOf, trims) {
  const m = new Mesher(), paint = [], quad = (x, z, w, l, c = '#e9e7df') => paint.push([x, z, w, l, c]);
  for (let z = -1100; z <= 1100; z += 60) quad(0, z, 1.6, 34); for (const s of [-1, 1]) { quad(s * 66, 0, 1.6, 2860); for (const e of [-1, 1]) { for (let i = 0; i < 6; i++) quad(s * (10 + i * 8.6), e * 1290, 4.4, 74); for (const z of [1000, 860]) quad(s * 32, e * z, 12, 50); } }
  quad(-82, 0, 1, 1900, '#d8a516'); quad(82, 200, 1, 820, '#d8a516'); for (let z = 420; z > -160; z -= 180) quad(165, z - 50, 1, 90, '#d8a516');
  const pos = [], col = [], c = new THREE.Color(); for (const [x, z, w, l, k] of paint) { c.set(k); for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, 1], [1, -1], [-1, -1]]) { pos.push(x + a * w / 2, 0.02, z + b * l / 2); col.push(c.r, c.g, c.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  put(g, lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 0), false);
  spec.planes.forEach(([x, z, yaw, k], i) => plane(m, at(x, 0, z, 0, yaw, 0).scale(new THREE.Vector3(k, k, k)), ['#b3202a', '#1d4f93', '#e0a31a'][i]));
  for (const [x, z] of spec.hangar) { // an arched roof, sliding doors and a light over them
    m.add('a', new THREE.CylinderGeometry(61, 61, 112, 40, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateY(Math.PI / 2).scale(1, 0.34, 1), '#767e84', at(x, 41, z)); for (let i = 0; i < 6; i++) { m.add('a', box(1, 33, 17.4), i % 2 ? '#56707f' : '#4d6674', at(x - 55.6 - (i % 2) * 0.7, 16.5, z - 45 + i * 18)); for (let k = 0; k < 4; k++) m.add('a', box(0.3, 0.5, 17), '#34454f', at(x - 56.8, 6 + k * 8, z - 45 + i * 18)); }
    m.add('a', box(3, 1, 7), '#2b2e33', at(x - 57.5, 37, z));
  }
  const [tx, tz] = spec.tower; m.add('a', new THREE.CylinderGeometry(25, 19, 4, 8), '#3a3f45', at(tx, 97, tz)).add('a', new THREE.CylinderGeometry(25, 21, 15, 8), '#16242e', at(tx, 106, tz)).add('a', new THREE.CylinderGeometry(27, 27, 3, 8), '#d8d6cd', at(tx, 115, tz)).add('a', tube([tx, 116, tz], [tx, 142, tz], 0.5, 0.2, 6), '#c0392b'); for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; m.add('a', tube([tx + Math.sin(a) * 21, 98, tz + Math.cos(a) * 21], [tx + Math.sin(a) * 25.3, 114, tz + Math.cos(a) * 25.3], 0.5, 0.5, 5), '#d8d6cd'); }
  m.add('a', tube([-100, 0, 1120], [-100, 26, 1120], 0.5, 0.35, 8), '#d8dadd'); for (let i = 0; i < 5; i++) m.add('a', new THREE.CylinderGeometry(2.5 - i * 0.32, 2.2 - i * 0.32, 4, 16, 1, true).rotateZ(Math.PI / 2), i % 2 ? '#f2efe8' : '#f2601a', at(-97 + i * 3.9, 25 - i * 0.75, 1120, 0, 0, -0.2));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) m.add('a', box(2.4, 2.2, 0.6), '#c9ccd0', at(s * (90 + i * 6), 1.4, 1180));
  put(m.geometry('a'), lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15, side: THREE.DoubleSide }), 0, 0.15));
}
