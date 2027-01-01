// The railway of a real place: trains over the streets of Tokyo, New York and Chicago. atlas.js lays the track, this runs the trains along it.
import * as THREE from 'three';
import { Mesher, at, box } from './mesher.js';
import { lit } from './night.js';
import { chains, along } from './atlas.js';

const CARS = 7, LONG = 60, V = new THREE.Vector3(), M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), C = new THREE.Color();
const STRIPES = { 2: ['#8fc31f', '#f15a22', '#00a7db', '#ffd400', '#1d8f5a', '#d7443e'], 0: ['#9aa2a8'], 3: ['#a9b0b5', '#3f6ea8'], 1: ['#2d62a3', '#3c8a5e', '#b43a3a'] };
export class Rails {
  constructor(group, P, phone) {
    const body = new Mesher(), glass = new Mesher(), paint = new Mesher(), n = this.most = phone ? 42 : 98;
    body.add('t', box(8.7, 8.6, 57), '#c9ced2', at(0, 7, 0)).add('t', box(7.8, 0.9, 56), '#8d9499', at(0, 11.7, 0)).add('t', box(8.2, 1.7, 54), '#2b2e32', at(0, 1.9, 0)).add('t', box(4, 1.2, 20), '#7c8388', at(0, 12.6, 4));
    for (const z of [-19, 19]) body.add('t', box(7, 1.9, 9), '#1c1e21', at(0, 1, z));
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const z = -21 + i * 14; body.add('t', box(0.12, 6.9, 4.4), '#aab1b6', at(s * 4.38, 6.4, z)); glass.add('t', box(0.14, 2.7, 1.5), '#1b2630', at(s * 4.42, 8.1, z - 0.95)).add('t', box(0.14, 2.7, 1.5), '#1b2630', at(s * 4.42, 8.1, z + 0.95)); if (i < 3) glass.add('t', box(0.14, 3, 7.4), '#1b2630', at(s * 4.38, 8, z + 7)); } glass.add('t', box(6.6, 3.2, 0.14), '#141a20', at(0, 8.2, s * 28.5)); paint.add('t', box(0.13, 1.2, 57), '#fff', at(s * 4.4, 5.1, 0)).add('t', box(0.13, 0.6, 57), '#fff', at(s * 4.4, 10.6, 0)).add('t', box(8.6, 1.2, 0.13), '#fff', at(0, 5.1, s * 28.55)); }
    this.glow = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.2, emissive: '#ffe9c4', emissiveIntensity: 0 }), 0.6);
    this.parts = [[body, P.trims], [glass, this.glow], [paint, P.trims]].map(([m, look], i) => { const o = new THREE.InstancedMesh(m.geometry('t'), look, n); o.count = 0; o.frustumCulled = false; o.castShadow = !i; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (i === 2) o.setColorAt(0, C.set('#fff')); group.add(o); return o; });
    this.lines = []; this.time = Math.random() * 400; this.close = 1e9;
  }
  // tiles: [square, where its corner is]
  lay(tiles, style) { const all = []; for (const [t, x, z] of tiles) for (const l of t.rails || []) { const o = Array.from(l); for (let i = 0; i < o.length; i += 3) { o[i] += x; o[i + 2] += z; } all.push(o); }
    this.lines = chains(all).filter(c => c.long > 500); this.lines.forEach((c, i) => { const [x, , z] = c.at, h = Math.abs(Math.round(x * 3 + z * 7)); c.paint = STRIPES[style]?.[h % STRIPES[style].length] || '#9aa2a8'; c.late = h % 97 / 97; c.back = i % 2; c.gap = 2600 + h % 7 * 300; }); this.now = 0; }
  move(dx, dz) { for (const c of this.lines) for (let i = 0; i < c.at.length; i += 3) { c.at[i] += dx; c.at[i + 2] += dz; } }
  tick(dt, eye, night) {
    this.time += dt; this.glow.emissiveIntensity = night; let n = 0; this.close = 1e9;
    const whole = CARS * (LONG + 1.5);
    for (const c of this.lines) {
      const round = c.long + whole + c.gap, first = (this.time * 62 + c.late * round) % round;
      for (let k = 0; k < CARS; k++) {
        const mid = first - LONG / 2 - k * (LONG + 1.5); if (mid < LONG / 2 || mid > c.long - LONG / 2 || n >= this.most) continue;
        const d = c.back ? c.long - mid : mid; along(c, d, V); const far = Math.hypot(V.x - eye.x, V.z - eye.z); if (far > 1500) continue; this.close = Math.min(this.close, far);
        const x = V.x, y = V.y, z = V.z; along(c, d + 19, V); const ax = V.x, ay = V.y, az = V.z; along(c, d - 19, V); const dx = ax - V.x, dy = ay - V.y, dz = az - V.z;
        M.compose(V.set((x + (ax + V.x) / 2) / 2, y + 0.4, (z + (az + V.z) / 2) / 2), Q.setFromEuler(E.set(Math.atan2(-dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0)), ONE);
        for (const p of this.parts) p.setMatrixAt(n, M); this.parts[2].setColorAt(n, C.set(c.paint)); n++;
      }
    }
    for (const p of this.parts) { p.count = n; p.visible = n > 0; p.instanceMatrix.needsUpdate = true; } this.parts[2].instanceColor.needsUpdate = true;
  }
}
