// What stands along the highway besides ramps and traffic: the start line, wheelie zones, speed cameras and the rings in the air. Also the light under
// his bike, and the ghost of his best lap. What they are for is in extras.js.
import * as THREE from 'three';
import { frame, gap } from './track.js';
import { ROAD, EDGE } from './ramps.js';
import { LINE, ZONES, CAMERAS, RINGS } from './extras.js';
import { Figure } from './figure.js';
import { shapesOf } from './mates.js';
import { MOVING, hue } from './livery.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), SEEN = 1000, ZONE = '#37d8ff';
const picture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const words = (g, text, size, x, y, colour) => { g.font = `italic 800 ${size}px "Roboto Condensed",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = colour; g.fillText(text, x, y); };
// Worn a little, as paint on a road is.
const scuffed = (g, w, h, n) => { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < n; i++) { g.globalAlpha = 0.1 + 0.35 * (i * 0.618 % 1); g.fillRect(i * 0.7549 % 1 * w, i * 0.5698 % 1 * h, 2 + i * 0.31 % 1 * 26, 1 + i * 0.77 % 1 * 3); } g.globalAlpha = 1; };
const paint = (map, glow) => new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: glow });

export class Verge {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.spots = []; // { d, group }: each is only drawn while he is near
    const add = (d, x, y, turn, mesh, at) => { mesh.matrixAutoUpdate = false; frame(d, x, y, turn, mesh.matrix); let s = this.spots.find(s => s.d === at); if (!s) { s = { d: at, group: new THREE.Group() }; this.spots.push(s); this.group.add(s.group); } s.group.add(mesh); return mesh; };
    const flat = (w, l) => new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), dark = new THREE.MeshStandardMaterial({ color: '#17191c', roughness: 0.5, metalness: 0.6 });
    // The line, chequered across every lane
    const checks = picture(1024, 128, (g, w, h) => { for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#0b0b0c' : '#eceae4'; g.fillRect(i * 32, j * 32, 32, 32); } scuffed(g, w, h, 260); });
    add(LINE, 0, 0.035, 0, new THREE.Mesh(flat(ROAD - 3, 6.5), paint(checks, 0.08)), LINE);
    // Boards on both sides, before a thing begins
    const board = (d, map, at) => { for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(11, 3.6, 0.3), [dark, dark, dark, dark, new THREE.MeshStandardMaterial({ map, roughness: 0.55, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.35 }), dark]); add(d, s * (EDGE + 6), 9, 0, b, at); for (const o of [-4, 4]) add(d + 0.4, s * (EDGE + 6) + o, 4, 0, new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 8, 8), dark), at); } };
    const sign = (text, colour) => picture(704, 230, (g, w, h) => { g.fillStyle = '#0c0d0f'; g.fillRect(0, 0, w, h); g.strokeStyle = colour; g.lineWidth = 12; g.strokeRect(12, 12, w - 24, h - 24); words(g, text, text.length > 8 ? 88 : 132, w / 2, h / 2 + 6, colour); });
    board(LINE, sign('LAP LINE', '#ffffff'), LINE);
    // Zones: big letters on the road, a line down each side, and a bar where it ends
    const letters = picture(1024, 512, (g, w, h) => { words(g, 'WHEELIE', 236, w / 2, 136, ZONE); words(g, 'ZONE', 236, w / 2, 372, ZONE); scuffed(g, w, h, 700); });
    const line = picture(32, 256, (g, w, h) => { g.fillStyle = ZONE; g.fillRect(0, 0, w, h * 0.72); }); line.wrapT = THREE.RepeatWrapping; line.repeat.y = 30;
    const bar = picture(1024, 64, (g, w, h) => { g.fillStyle = ZONE; for (let i = -1; i < 26; i++) { g.beginPath(); g.moveTo(i * 42, h); g.lineTo(i * 42 + 21, h); g.lineTo(i * 42 + 53, 0); g.lineTo(i * 42 + 32, 0); g.fill(); } scuffed(g, w, h, 160); });
    const say = sign('WHEELIE ZONE', ZONE), ink = paint(letters, 0.3), edge = paint(line, 0.35), stop = paint(bar, 0.3);
    for (const z of ZONES) {
      const middle = (z.from + z.to) / 2, long = z.to - z.from;
      add(z.from + 22, 0, 0.035, 0, new THREE.Mesh(flat(40, 30), ink), middle);
      for (const s of [-1, 1]) add(middle, s * 25, 0.035, 0, new THREE.Mesh(flat(0.8, long), edge), middle);
      for (const at of [z.from, z.to]) add(at, 0, 0.035, 0, new THREE.Mesh(flat(ROAD - 6, 3), stop), middle);
      board(z.from, say, middle);
    }
    // Cameras: a yellow box on a pole, which flashes
    const yellow = new THREE.MeshStandardMaterial({ color: '#e8b51c', roughness: 0.5 }), glass = new THREE.MeshStandardMaterial({ color: '#090b10', roughness: 0.08, metalness: 0.3 });
    const star = picture(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (const [t, a] of [[0, 1], [0.12, 0.9], [0.4, 0.22], [1, 0]]) r.addColorStop(t, `rgba(255,255,255,${a})`); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    this.flashes = CAMERAS.map(d => {
      add(d, EDGE + 2.6, 6.5, 0, new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 13, 10), dark), d);
      add(d, EDGE + 2.2, 13.6, 0.3, new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 2.6), yellow), d);
      for (const [y, r] of [[14.3, 0.62], [12.9, 0.42]]) add(d - 1.42, EDGE + 1.75, y, 0.3, new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.3, 20).rotateX(Math.PI / 2), glass), d);
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
      const m = frame(d - 2.4, EDGE + 1.7, 14.2);
      f.position.setFromMatrixPosition(m); f.visible = false; f.power = 0;
      this.group.add(f);
      return f;
    });
    // Rings
    const hoop = new THREE.TorusGeometry(1, 0.05, 12, 56), thin = new THREE.TorusGeometry(0.86, 0.014, 8, 48);
    this.rings = RINGS.map(r => {
      const g = new THREE.Group(), gold = new THREE.MeshStandardMaterial({ color: '#ffc23a', roughness: 0.25, metalness: 0.7, emissive: '#ff9a12', emissiveIntensity: 1.1, transparent: true }), inner = new THREE.MeshBasicMaterial({ color: '#fff1c4', transparent: true, toneMapped: false });
      g.add(new THREE.Mesh(hoop, gold), new THREE.Mesh(thin, inner));
      g.matrixAutoUpdate = false;
      this.group.add(g);
      return { ...r, g, parts: [gold, inner], big: 1, at: frame(r.d, r.x, r.y) };
    });
    this.size = new THREE.Matrix4();
  }
  flash(i) { this.flashes[i].power = 1; }
  // d: where he is. open: is he out in the open world, playing: may he take the rings now, rested: seconds until each is back
  step(dt, clock, d, open, playing, rested, dark) {
    this.group.visible = !open;
    if (open) return;
    for (const s of this.spots) s.group.visible = Math.abs(gap(s.d, d)) < SEEN;
    for (const f of this.flashes) { f.power = Math.max(0, f.power - dt * 3.2); f.visible = f.power > 0; f.scale.setScalar(8 + 60 * f.power); f.material.opacity = f.power * f.power; }
    this.rings.forEach((r, i) => {
      const gone = rested[i] > 0, far = gap(d, r.d);
      r.big += ((gone ? 2.4 : 1) - r.big) * Math.min(1, dt * 5);
      const seen = playing && far > -80 && far < SEEN && !(gone && r.big > 2.3);
      r.g.visible = seen;
      if (!seen) return;
      const s = r.wide * r.big * (1 + 0.02 * Math.sin(clock * 3 + i)), fade = gone ? clamp(1 - (r.big - 1) / 1.3, 0, 1) : clamp((SEEN - far) / 200, 0, 1);
      r.g.matrix.copy(r.at).multiply(this.size.makeRotationX(0.42)).multiply(this.size.makeScale(s, s, s));
      r.g.matrixWorldNeedsUpdate = true;
      r.parts[0].opacity = r.parts[1].opacity = fade; r.parts[0].emissiveIntensity = dark ? 0.8 : 1.3;
    });
  }
}

// The light under a bike: a pool of colour on the ground, which goes along with its shadow.
export function underLight() {
  const map = picture(64, 128, (g, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const r = Math.hypot((x + 0.5) / w * 2 - 1, (y + 0.5) / h * 2 - 1); g.fillStyle = `rgba(255,255,255,${clamp(1 - r, 0, 1) ** 1.6})`; g.fillRect(x, y, 1, 1); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 13).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  m.renderOrder = 2;
  m.matrixAutoUpdate = false;
  m.visible = false;
  return Object.assign(m, { tint(hex, clock, power) { m.visible = !!hex && power > 0.02; if (!m.visible) return; if (hex === 'rainbow') m.material.color.setHSL(clock * 0.16 % 1, 1, 0.55); else if (MOVING.includes(hex)) hue(hex, clock, m.material.color); else m.material.color.set(hex); m.material.opacity = power; } });
}

// ---- The ghost: his best lap, ridden again beside him. A sample is seven numbers: where the bike was and how it lay.
const PER = 5, STORED = 'wheelie-ghost', round = (n, k) => Math.round(n * k) / k;
const P = new THREE.Vector3(), Q = new THREE.Quaternion(), P2 = new THREE.Vector3(), Q2 = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), M = new THREE.Matrix4();
export class Ghost {
  constructor(scene, clothes) {
    Object.assign(this, { scene, clothes, take: [], best: null, group: null, time: null });
    try { const b = JSON.parse(localStorage.getItem(STORED)); if (b && b.time > 0 && Array.isArray(b.at) && b.at.length > 70 && b.at.every(Number.isFinite)) this.best = b; } catch {}
  }
  // On the line: what was recorded is kept if it was the best, and it starts again.
  line(time) {
    const better = time && (!this.best || time < this.best.time) && this.take.length > 70;
    if (better) { this.best = { time, at: this.take }; try { localStorage.setItem(STORED, JSON.stringify(this.best)); } catch {} }
    this.take = []; this.time = 0;
    return better;
  }
  stop() { this.time = null; this.take = []; if (this.group) this.group.visible = false; }
  #make(bike, figure, look) {
    const uniforms = { much: { value: 0 }, clock: { value: 0 } };
    const material = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `#include <common>
        #include <skinning_pars_vertex>
        varying vec3 n, to; varying float high;
        void main(){
          #include <beginnormal_vertex>
          #include <begin_vertex>
          #include <skinbase_vertex>
          #include <skinnormal_vertex>
          #include <skinning_vertex>
          vec4 w=modelMatrix*vec4(transformed,1.); high=w.y; vec4 m=viewMatrix*w; n=normalize(mat3(viewMatrix)*mat3(modelMatrix)*objectNormal); to=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `uniform float much, clock; varying vec3 n, to; varying float high;
        void main(){ float edge=pow(1.-abs(dot(normalize(n),normalize(to))),1.5); gl_FragColor=vec4(vec3(.62,.86,1.)*(.09+edge*.95)*(.82+.18*sin(high*7.-clock*3.))*much,1.); }` });
    const man = new Figure(this.clothes, look, true), wheels = new THREE.Mesh(shapesOf(bike).far, material), bones = man.skeleton.bones.map(() => new THREE.Bone()), body = new THREE.SkinnedMesh(man.far.geometry, material);
    for (const o of [wheels, body, ...bones]) { o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; o.frustumCulled = false; }
    body.bind(new THREE.Skeleton(bones, man.skeleton.boneInverses), new THREE.Matrix4());
    figure.group.updateMatrixWorld(true);
    const off = bike.root.matrixWorld.clone().invert();
    this.seat = figure.skeleton.bones.map(b => off.clone().multiply(b.matrixWorld)); // he sits as he does now
    this.group = new THREE.Group().add(wheels, body);
    Object.assign(this, { wheels, bones, uniforms });
    this.scene.add(this.group);
  }
  // o: { bike, figure, look, clock, show }
  step(dt, o) {
    if (this.time === null) return;
    this.time += dt;
    while (this.take.length / 7 <= this.time * PER && this.take.length < 7 * PER * 600) { o.bike.root.matrixWorld.decompose(P, Q, P2); this.take.push(round(P.x, 20), round(P.y, 20), round(P.z, 20), round(Q.x, 1000), round(Q.y, 1000), round(Q.z, 1000), round(Q.w, 1000)); }
    const b = this.best, k = this.time * PER, i = Math.floor(k) * 7, on = o.show && b && i + 14 <= b.at.length;
    if (!on) { if (this.group) this.group.visible = false; return; }
    if (!this.group) this.#make(o.bike, o.figure, o.look);
    const a = b.at, f = k % 1;
    M.compose(P.fromArray(a, i).lerp(P2.fromArray(a, i + 7), f), Q.fromArray(a, i + 3).slerp(Q2.fromArray(a, i + 10), f).normalize(), ONE);
    this.group.visible = true;
    this.uniforms.clock.value = o.clock % 1000;
    this.uniforms.much.value = clamp((o.bike.root.getWorldPosition(P2).distanceTo(P) - 5) / 12, 0, 1); // not while they are in the same place
    this.wheels.matrixWorld.copy(M);
    this.bones.forEach((x, n) => x.matrixWorld.multiplyMatrices(M, this.seat[n]));
  }
}
