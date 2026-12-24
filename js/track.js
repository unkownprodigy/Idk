// The highway: two straights joined by half circles. A place on it is a distance d
// along the centre line and a sideways offset x (positive = right of travel).
import * as THREE from 'three';
import { place } from './ramps.js';
export { HALF, RADIUS, TOTAL, wrap, gap, place, rampNear, ground, locate } from './ramps.js';
export const ROAD = 56, EDGE = 31;

export function frame(d, x = 0, y = 0, turn = 0, out = new THREE.Matrix4()) {
  const p = place(d);
  return out.makeRotationY(p.yaw + turn).setPosition(p.x + x * Math.cos(p.yaw), y, p.z - x * Math.sin(p.yaw));
}
