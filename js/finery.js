// What thrills.js needs to be seen: the letters standing on the highway, and the tape across the line, which tears when he goes through it.
import * as THREE from 'three';
import { frame, gap, TOTAL } from './track.js';
import { LETTERS } from './thrills.js';
import { LINE } from './extras.js';
import { strand } from './verlet.js';
import { lit } from './night.js';

const SEEN = 700, POSTS = 26;
export class Finery {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    // Each letter cut out of a plate, thick, with light in its edges. The shapes are drawn once and read back, so any font does.
    const lamp = new THREE.MeshStandardMaterial({ color: '#ff9a10', roughness: 0.3, metalness: 0.3, emissive: '#ff8c00', emissiveIntensity: 0.9 });
    this.letters = LETTERS.map(l => {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.font = 'italic 800 118px "Roboto Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#fff'; g.fillText(l.c, 64, 70);
      const map = new THREE.CanvasTexture(c), o = new THREE.Group(); map.anisotropy = 4;
      for (let i = 0; i < 7; i++) { const m = lamp.clone(); m.alphaMap = map; m.alphaTest = 0.5; m.side = THREE.DoubleSide; if (i && i < 6) { m.color.set('#7a3c06'); m.emissiveIntensity = 0.5; } const p = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 5.4), m); p.position.z = (i - 3) * 0.07; o.add(p); }
      frame(l.d, l.x, 0, 0, o.matrix); o.matrix.decompose(o.position, o.quaternion, o.scale); o.turned = o.quaternion.clone(); this.group.add(o); return o;
    });
    // The tape
    const c = document.createElement('canvas'); c.width = 1024; c.height = 32; const g = c.getContext('2d'); for (let i = 0; i < 64; i++) { g.fillStyle = i % 2 ? '#101113' : '#f4f2ec'; g.fillRect(i * 16, 0, 16, 16); g.fillStyle = i % 2 ? '#f4f2ec' : '#101113'; g.fillRect(i * 16, 16, 16, 16); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const n = this.n = 44, geo = new THREE.BufferGeometry(), uv = [], idx = []; this.spot = new THREE.BufferAttribute(new Float32Array(n * 6), 3);
    for (let i = 0; i < n; i++) { uv.push(i / (n - 1) * 4, 0, i / (n - 1) * 4, 1); if (i) { const a = i * 2 - 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } map.wrapS = THREE.RepeatWrapping;
    geo.setAttribute('position', this.spot).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(idx); this.idx = idx;
    this.tape = new THREE.Mesh(geo, lit(new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.6 }), 0, 0.2)); this.tape.frustumCulled = false; this.tape.castShadow = true; this.tape.visible = false; this.group.add(this.tape);
    this.posts = [1, -1].map(s => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 5, 12), new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.3, metalness: 0.8 })); frame(LINE, s * POSTS, 2.5, 0, p.matrix); p.matrixAutoUpdate = false; p.castShadow = true; p.visible = false; this.group.add(p); return p; });
    this.ends = [1, -1].map(s => new THREE.Vector3().setFromMatrixPosition(frame(LINE, s * POSTS, 3.1, 0, new THREE.Matrix4())));
    this.torn = 9;
  }
  hang() {
    if (this.tape.visible && !this.web.torn) return;
    const [a, b] = this.ends, n = this.n; this.web = strand(n, a.distanceTo(b) * 1.012, 0.9); this.web.lay(Array.from({ length: n }, (_, i) => a.clone().lerp(b, i / (n - 1)).toArray())); this.web.put(0, ...a.toArray()); this.web.put(n - 1, ...b.toArray());
    this.tape.geometry.setIndex(this.idx); this.tape.visible = true; for (const p of this.posts) p.visible = true; this.torn = 0;
  }
  take(away) { this.tape.visible = false; for (const p of this.posts) p.visible = false; }
  // o: { got, on: are they in play, taped: the last stretch of a lap, me: { d, x, v: speed, at: Vector3, high } }. True when the tape goes.
  step(dt, clock, o) {
    this.letters.forEach((l, i) => { const near = Math.abs(gap(LETTERS[i].d, o.me.d)) < SEEN; l.visible = o.on && near && !o.got.includes(i); if (!l.visible) return; l.quaternion.copy(l.turned); l.rotateY(Math.sin(clock * 1.6 + i) * 0.45); l.position.y = 3.5 + Math.sin(clock * 2.2 + i) * 0.35; });
    if (o.taped) this.hang(); else if (this.tape.visible && (this.web.torn ? (this.torn += dt) > 7 : Math.abs(gap(LINE, o.me.d)) > 500 && !o.taped)) this.take();
    if (!this.tape.visible) return false;
    const { web } = this, { me } = o; let went = false;
    if (!web.torn && Math.abs(gap(LINE, me.d)) < 3 + me.v * dt && me.high < 4) { // he carries the middle of it off with him: it gives there, and both halves whip round
      web.torn = went = true; const [a, b] = this.ends, t = Math.min(0.96, Math.max(0.04, 0.5 - me.x / POSTS / 2)), k = Math.round(t * (this.n - 1)); web.cut((p, q) => Math.min(p, q) === k);
      for (let i = 0; i < this.n; i++) { const c = Math.exp(-(((i - k) / 5) ** 2)); for (let j = 0; j < 3; j++) web.was[i * 3 + j] -= me.way.getComponent(j) * me.v * c / 120; web.was[i * 3 + 1] -= c * 0.12; }
      this.tape.geometry.setIndex(this.idx.filter((_, i) => (i / 6 | 0) !== k));
    }
    web.step(dt, { wind: [2 + Math.sin(clock * 2) * 3, 0, 3 + Math.sin(clock * 3.1) * 3], floor: 0, balls: web.torn ? [[me.at.x, me.at.y + 2.4, me.at.z, 1.5]] : [] });
    const p = this.spot.array, a = web.at; for (let i = 0; i < this.n; i++) { const lean = Math.sin(clock * 5 + i * 0.7) * 0.1; for (const s of [0, 1]) { p[i * 6 + s * 3] = a[i * 3]; p[i * 6 + s * 3 + 1] = a[i * 3 + 1] + (s - 0.5) * 0.62; p[i * 6 + s * 3 + 2] = a[i * 3 + 2] + (s - 0.5) * lean; } }
    this.spot.needsUpdate = true; this.tape.geometry.computeVertexNormals();
    return went;
  }
}
