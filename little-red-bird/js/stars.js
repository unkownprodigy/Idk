// Golden stars, laid out so that there is always another one ahead, whichever way Nana turns. Also the sparkles.
import * as THREE from '../vendor/three.module.min.js';
import { C } from './geo.js';
import { near, surfaceAt, floorAt } from './terrain.js';

const MAX = 24, GAP = 8.5;

function dots(scene, n) {
  const g = new THREE.BufferGeometry(), a = { p: new Float32Array(n * 3), c: new Float32Array(n * 3), s: new Float32Array(n * 2) };
  g.setAttribute('position', new THREE.BufferAttribute(a.p, 3)); g.setAttribute('tone', new THREE.BufferAttribute(a.c, 3)); g.setAttribute('size', new THREE.BufferAttribute(a.s, 2));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { px: { value: 800 } },
    vertexShader: 'attribute vec3 tone; attribute vec2 size; uniform float px; varying vec4 v; void main(){ v = vec4(tone, size.y); vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = size.x * px / max(.5, -m.z); }',
    fragmentShader: 'varying vec4 v; void main(){ float d = length(gl_PointCoord - .5) * 2., a = pow(max(0., 1. - d), 2.2) * v.a; gl_FragColor = vec4(v.rgb * a * 1.1, a * .8);\n#include <colorspace_fragment>\n}' });
  const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
  return { ...a, mat, done() { for (const k of ['position', 'tone', 'size']) g.attributes[k].needsUpdate = true; } };
}

export class Stars {
  constructor(scene, trees) {
    this.trees = trees; this.list = []; this.obstacles = true; this.height = 6;
    const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, d = i % 2 ? .31 : .6; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * d, Math.sin(a) * d); } s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: true, bevelThickness: .1, bevelSize: .1, bevelSegments: 3 }); g.translate(0, 0, -.06);
    this.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#ffc21a', emissive: '#ff9d00', emissiveIntensity: .55, roughness: .28, metalness: .1, fog: false }), MAX); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.count = 0; scene.add(this.mesh);
    this.halo = dots(scene, MAX); this.spark = dots(scene, 220); this.bits = Array.from({ length: 220 }, () => ({ life: 0 })); this.nextBit = 0; this.o = new THREE.Object3D();
  }
  clear() { this.list.length = 0; this.end = null; }
  /** How much room a point has from the nearest tree. */
  room(x, z) { let m = 99; if (this.obstacles) for (const t of this.trees) { if (Math.abs(near(t.x, x) - x) > 20) continue; const d = Math.hypot(near(t.x, x) - x, near(t.z, z) - z) - t.r; if (d < m) m = d; } return m; }
  lay(x, z, yaw, first) {
    let best = null;
    for (let k = 0; k < 9; k++) {
      let a = yaw + (Math.random() - .5) * (k > 4 ? 1.3 : .6), px = x + Math.sin(a) * first, pz = z + Math.cos(a) * first, room = 99; const bend = (Math.random() - .5) * .22, pts = [];
      for (let i = 0; i < 6; i++) { room = Math.min(room, this.room(px, pz)); pts.push([px, pz]); a += bend; px += Math.sin(a) * GAP; pz += Math.cos(a) * GAP; }
      if (!best || room > best.room) best = { room, pts, a, px, pz }; if (room > 3) break;
    }
    // Near the height she is flying at, so nobody has to climb or dive for them.
    const h = Math.min(13, Math.max(4, this.height - 2.5)) + Math.random() * 2.5, w = Math.random() * 1.6;
    best.pts.forEach(([X, Z], i) => { let g = -1e9; for (const [a, b] of [[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]]) g = Math.max(g, floorAt(X + a, Z + b)); if (this.list.length < MAX) this.list.push({ x: X, z: Z, y: g + h + Math.sin(i / 5 * Math.PI) * w, born: -i * .12, pull: 0 }); });
    this.end = { x: best.px, z: best.pz, yaw: best.a };
  }
  /** The star the bird should head for next, if one is in front of her. */
  target(b, yaw) {
    let best = null, bd = 75; for (const s of this.list) { const dx = s.x - b.x, dz = s.z - b.z, d = Math.hypot(dx, dz), f = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d; if (d < bd && d > 1.5 && f > .25) { bd = d; best = s; } } return best;
  }
  burst(p, colour, n, speed) {
    const c = C(colour); for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), v = speed * (.4 + Math.random()); this.bits[this.nextBit++ % 220] = { x: p.x + Math.cos(a) * q * .7, y: p.y + u * .7, z: p.z + Math.sin(a) * q * .7, vx: Math.cos(a) * q * v, vy: u * v + .8, vz: Math.sin(a) * q * v, life: 1, fade: .7 + Math.random() * .6, size: .08 + Math.random() * .16, c }; }
  }
  shift(x, z) { for (const s of this.list) { s.x += x; s.z += z; } for (const s of this.bits) { s.x += x; s.z += z; } if (this.end) { this.end.x += x; this.end.z += z; } }
  update(dt, t, b, yaw, vel, playing, reach, onCollect) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (playing) {
      this.height = b.y - floorAt(b.x, b.z);
      this.list = this.list.filter(s => { const dx = s.x - b.x, dz = s.z - b.z; return s.pull || (dx * fx + dz * fz > -22 && dx * dx + dz * dz < 150 * 150); });
      const ahead = this.list.filter(s => (s.x - b.x) * fx + (s.z - b.z) * fz > Math.hypot(s.x - b.x, s.z - b.z) * .35).length;
      if (!ahead) { if (this.list.length > 12) this.list.length = 6; this.lay(b.x, b.z, yaw, 27); }
      else if (ahead < 9 && this.list.length <= MAX - 6 && this.end) this.lay(this.end.x, this.end.z, this.end.yaw, 15);
    }
    let n = 0; const H = this.halo; H.s.fill(0);
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i], dx = b.x - s.x, dy = b.y - s.y, dz = b.z - s.z, d = Math.hypot(dx, dy, dz); s.born += dt;
      // Close is good enough: the star flies the last bit to her.
      if (playing && (d < reach || s.pull)) { s.pull += dt * 2.6; const k = Math.min(1, s.pull * s.pull + dt * 7); s.x += dx * k; s.y += dy * k; s.z += dz * k; }
      if (playing && (d < .95 || s.pull > 1)) { this.list.splice(i, 1); this.burst(b, '#ffb52a', 20, 3.6); onCollect(); continue; }
      const k = Math.min(1, Math.max(0, s.born * 2)) * (1 - Math.min(.6, s.pull * .6)), o = this.o; if (!k) continue;
      o.position.set(s.x, s.y + Math.sin(t * 1.7 + i) * .14, s.z); o.rotation.set(0, yaw + Math.sin(t * 1.5 + s.born) * .6, Math.sin(t + s.z) * .12); o.scale.setScalar(k * .82); o.updateMatrix(); this.mesh.setMatrixAt(n, o.matrix);
      o.position.toArray(H.p, n * 3); H.c.set([1, .55, .1], n * 3); H.s[n * 2] = 2.7 * k * (1 + .1 * Math.sin(t * 3 + i * 2)); H.s[n * 2 + 1] = .5 * Math.min(1, .35 + d / 30); n++;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; H.done();
    const S = this.spark; this.bits.forEach((q, i) => {
      if (q.life <= 0) { S.s[i * 2] = S.s[i * 2 + 1] = 0; return; }
      q.life -= dt * q.fade; q.vy -= dt * 1.6; q.x += (q.vx + vel.x * .55) * dt; q.y += q.vy * dt; q.z += (q.vz + vel.z * .55) * dt;
      S.p.set([q.x, q.y, q.z], i * 3); S.c.set([q.c.r, q.c.g, q.c.b], i * 3); S.s[i * 2] = q.size; S.s[i * 2 + 1] = Math.max(0, q.life);
    }); S.done();
  }
}
