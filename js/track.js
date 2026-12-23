// The highway: two straights joined by half circles. A place on it is a distance d
// along the centre line and a sideways offset x (positive = right of travel).
import * as THREE from 'three';
export const HALF = 1500, RADIUS = 300, ROAD = 56, EDGE = 31;
const ARC = Math.PI * RADIUS;
export const TOTAL = 4 * HALF + 2 * ARC;
export const wrap = d => ((d % TOTAL) + TOTAL) % TOTAL;
// Signed shortest distance from a to b around the loop.
export const gap = (a, b) => wrap(b - a + TOTAL / 2) - TOTAL / 2;

export function place(d) {
  d = wrap(d);
  if (d < 2 * HALF) return { x: RADIUS, z: HALF - d, yaw: 0, bend: 0 };
  d -= 2 * HALF;
  if (d < ARC) { const a = d / RADIUS; return { x: RADIUS * Math.cos(a), z: -HALF - RADIUS * Math.sin(a), yaw: a, bend: 1 }; }
  d -= ARC;
  if (d < 2 * HALF) return { x: -RADIUS, z: -HALF + d, yaw: Math.PI, bend: 0 };
  d -= 2 * HALF;
  const a = Math.PI + d / RADIUS;
  return { x: RADIUS * Math.cos(a), z: HALF - RADIUS * Math.sin(a), yaw: a, bend: 1 };
}
export function frame(d, x = 0, y = 0, turn = 0, out = new THREE.Matrix4()) {
  const p = place(d);
  return out.makeRotationY(p.yaw + turn).setPosition(p.x + x * Math.cos(p.yaw), y, p.z - x * Math.sin(p.yaw));
}
