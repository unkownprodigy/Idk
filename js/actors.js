// Everybody the games put in the world besides his crew: a pack of riders, patrol cars that hunt him down, a helicopter, the undead,
// and somebody on the back seat. Each rider in the pack is one shape cut from the real bike and the real rider, so that thirty of them cost little.
import * as THREE from 'three';
import { UNITS } from './config.js';
import { newRide } from './physics.js';
import { TRICKS } from './score.js';
import { Puppet } from './mates.js';
import { Figure, pose } from './figure.js';
import { Mesher, tube, box, at } from './mesher.js';
import { lit, Glows } from './night.js';
import { KINDS } from './traffic.js';
import { groundShadow } from './world.js';
import * as land from './land.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2, wrap = a => a - TAU * Math.round(a / TAU);
const M = new THREE.Matrix4(), N = new THREE.Matrix4(), UPRIGHT = { radius: 1.02 };

// Where he has been, as a line others can follow.
export class Trail {
  constructor() { this.points = []; this.long = 0; }
  add(x, z, y) { const l = this.points.at(-1), far = l ? Math.hypot(x - l.x, z - l.z) : 9; if (far > 80) this.points.length = 0; if (far < 3) return; this.long += Math.min(far, 80); this.points.push({ x, z, y, s: this.long }); if (this.points.length > 260) this.points.shift(); }
  // The place this far behind its front end.
  back(far, o = {}) {
    const P = this.points, s = this.long - far; if (P.length < 2) return null;
    let i = P.length - 1; while (i > 1 && P[i - 1].s > s) i--;
    const a = P[i - 1], b = P[i], q = clamp((s - a.s) / (b.s - a.s || 1), -3, 1);
    o.x = a.x + (b.x - a.x) * q; o.z = a.z + (b.z - a.z) * q; o.y = a.y + (b.y - a.y) * q; o.yaw = Math.atan2(a.x - b.x, a.z - b.z); o.start = s < P[0].s; return o;
  }
}

// ---------------------------------------------------------------- shapes cut from the real thing
const solid = g => { g.computeVertexNormals(); return g; };
function bake(skinned, back) { // a posed body, as it stands now
  const p = skinned.geometry.attributes.position, out = new Float32Array(p.count * 3), v = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); skinned.applyBoneTransform(i, v); if (back) v.applyMatrix4(back); v.toArray(out, i * 3); }
  return out;
}
const INDEX = g => g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()];
function shaped(parts) { // [{ position, color, coat, index }] as one
  const P = [], C = [], W = [], I = [];
  for (const k of parts) { const from = P.length / 3; for (const v of k.position) P.push(v); for (const v of k.color) C.push(v); for (let i = 0; i < k.position.length / 3; i++) W.push(k.coat ? k.coat[i * 4 + 2] / 255 : 0); for (const i of k.index) I.push(i + from); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('coat', new THREE.Float32BufferAttribute(W, 1)); g.setIndex(I); return solid(g);
}
// Painted in each one's own colour where the bike is. sway: 'walk' for those who walk, between two poses.
const skin = (walk, clock) => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    if (walk) s.uniforms.walkClock = clock;
    s.vertexShader = `attribute float coat; ${walk ? 'attribute vec3 step2; attribute vec2 who; uniform float walkClock;' : ''}\n` + s.vertexShader.replace('#include <color_vertex>', 'vColor=color; float pick_=coat; if(pick_>.5) vColor*=instanceColor; ')
      .replace('#include <begin_vertex>', walk ? `#include <begin_vertex>\nfloat w_=sin(walkClock*(3.+who.y*2.)+who.x*30.); transformed=mix(position,step2,.5+.5*w_); transformed.x+=w_*.12*position.y*.3; transformed.y*=1.-who.y*.06;` : '#include <begin_vertex>');
  };
  m.customProgramCacheKey = () => 'pack' + !!walk; return lit(m, 0, 0.3);
};
let riderShape = null;
function riders(G) {
  if (riderShape) return riderShape;
  return riderShape = [0, 1].map(n => {
    const bike = G.wheelOut(n), puppet = new Puppet(G.scene, G.clothes, bike, { name: '', paint: '#ffffff', look: G.dressed(['Rico', 'Ace'][n]) }), ride = newRide(), tricks = TRICKS.map((_, i) => ({ i, on: false, air: false, t: 0, side: 1 }));
    ride.speed = 40; const m = { on: true, free: true, px: 0, pz: 0, yaw: 0, heading: 0, d: 0, x: 0, ride, tricks, under: (u, o) => { o.h = o.k = o.b = o.soft = 0; return o; } };
    for (let i = 0; i < 20; i++) puppet.draw(m, 1 / 60, { position: V(0, 0, 500) }, 0, 1);
    puppet.group.updateMatrixWorld(true); puppet.figure.skeleton.update();
    const back = puppet.bike.root.matrixWorld.clone().invert(), { far } = puppet.figure, b = puppet.bike.far.geometry;
    const g = shaped([{ position: b.attributes.position.array, color: b.attributes.color.array, coat: b.attributes.finish.array, index: INDEX(b) }, { position: bake(far, back), color: far.geometry.attributes.color.array, index: INDEX(far.geometry) }]);
    puppet.dispose(); return g;
  });
}
const PAINTS = ['#b3121f', '#2a62a8', '#e8e6e1', '#17181b', '#e0a31a', '#2f8a4a', '#e8408f', '#7a3fd0', '#ff6a1a', '#19b8d8'];

// ---------------------------------------------------------------- a pack of riders
// each: { x, y, z, yaw, v, rel, on }. Whoever uses it moves them; or follow() does, along his trail.
export class Pack {
  constructor(G, count) {
    this.G = G; this.all = Array.from({ length: count }, (_, i) => ({ i, on: false, x: 0, y: 0, z: 0, yaw: 0, v: 0, rel: 0, relV: 0, want: 0, lean: 0, t: Math.random() * 9, side: 0, back: 0, flat: 0 }));
    this.group = new THREE.Group(); G.scene.add(this.group); this.mat = skin(false);
    this.sets = riders(G).map(g => { const o = new THREE.InstancedMesh(g, this.mat, count); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.group.add(o); return o; });
    const c = new THREE.Color(); this.all.forEach((m, i) => this.sets.forEach(s => s.setColorAt(i, c.set(PAINTS[i * 7 % 10]))));
    this.blots = new THREE.InstancedMesh(groundShadow(2.4, 8, 0.5).geometry, groundShadow(2.4, 8, 0.5).material, count); this.blots.frustumCulled = false; this.group.add(this.blots);
  }
  // Behind him in rows, each up on one wheel when he feels like it, or when he is.
  follow(dt, trail, him) {
    const spot = this.spot ||= {};
    for (const m of this.all) {
      if (!m.on) continue;
      const back = m.back = 9 + Math.floor(m.i / 3) * 8.5 + Math.sin(m.t * 0.4 + m.i) * 1.6, p = trail.back(back, spot); if (!p || p.start) { m.v *= 1 - dt * 2; continue; }
      const side = (m.i % 3 - 1) * 6 + Math.sin(m.t * 0.7 + m.i * 2) * 1.2, c = Math.cos(p.yaw), s = Math.sin(p.yaw); let k = 1; if (him.free !== false) { land.level?.(p.y); while (k > 0.1 && !land.roomy(p.x + c * side * k, p.z - s * side * k)) k -= 0.3; }
      const tx = p.x + c * side * Math.max(0, k), tz = p.z - s * side * Math.max(0, k), ox = m.x, oz = m.z, ease = Math.min(1, dt * 4.5); m.x += (tx - m.x) * ease; m.z += (tz - m.z) * ease; m.y += (p.y - m.y) * ease;
      const go = Math.hypot(m.x - ox, m.z - oz) / Math.max(dt, 1e-3); m.v += (go - m.v) * Math.min(1, dt * 6); const turn = wrap(p.yaw - m.yaw); m.yaw += turn * Math.min(1, dt * 5); m.lean += (clamp(turn * 1.6, -0.6, 0.6) - m.lean) * Math.min(1, dt * 5);
      this.wheelie(m, dt, him.up);
    }
  }
  wheelie(m, dt, with_) { // up it goes, and round the balance point
    m.t += dt; if ((m.flat -= dt) < 0) { m.flat = 2 + Math.random() * 7; m.want = m.v > 14 && Math.random() < (with_ ? 0.85 : 0.4) ? 0.75 + Math.random() * 0.25 : 0; } if (m.v < 9) m.want = 0;
    m.relV += ((m.want ? m.want + Math.sin(m.t * 2.3) * 0.07 : 0) - m.rel) * 9 * dt - m.relV * 3.4 * dt; m.rel = Math.max(0, m.rel + m.relV * dt); if (m.rel === 0) m.relV = Math.max(0, m.relV);
  }
  draw() {
    const n = [0, 0], c = this.ink ||= new THREE.Color(); let k = 0;
    for (const m of this.all) {
      if (!m.on) continue; const s = m.i % 2;
      M.makeRotationY(m.yaw).setPosition(m.x, m.y + UPRIGHT.radius, m.z).multiply(N.makeRotationZ(-m.lean)).multiply(N.makeRotationX(m.rel)); if (m.down) M.multiply(N.makeRotationZ(1.45));
      this.sets[s].setMatrixAt(n[s], M); this.sets[s].setColorAt(n[s]++, c.set(m.paint || PAINTS[m.i * 7 % 10])); this.blots.setMatrixAt(k++, M.makeRotationY(m.yaw).setPosition(m.x - Math.sin(m.yaw) * 2, m.y + 0.06, m.z - Math.cos(m.yaw) * 2));
    }
    this.sets.forEach((s, i) => { s.count = n[i]; s.instanceMatrix.needsUpdate = s.instanceColor.needsUpdate = true; }); this.blots.count = k; this.blots.instanceMatrix.needsUpdate = true;
  }
  things() { return this.all.filter(m => m.on); }
  dispose() { this.group.removeFromParent(); this.sets.forEach(s => s.dispose()); this.mat.dispose(); }
}

// ---------------------------------------------------------------- patrol cars
// They borrow cars from the street: streets.js leaves those with `taken` alone, and the same paint, lamps and sirens draw them.
const KIND = 'cop';
export class Squad {
  constructor(G, most = 7) { this.G = G; this.cars = G.streets.cars.slice(0, most); this.was = this.cars.map(c => c.kind); this.trail = new Trail(); this.near = 1e9; this.cars.forEach(c => { Object.assign(c, KINDS[KIND], { kind: KIND, taken: true, on: false, siren: false, heavy: false, tow: 0 }); }); this.paints = this.cars.map(c => { const l = G.fleet.looks[G.fleet.cars.indexOf(c)], p = l.paint.getHex(); l.paint.set('#0b0c0e'); return [l, p]; }); }
  get out() { return this.cars.filter(c => c.on && !c.block); }
  put(c, x, z, yaw, v) { const base = c.front + c.rear; Object.assign(c, { on: true, yaw, v, a: 0, x: 0, xr: 0, brake: false, hazard: 0, hit: 0, flash: 0, signal: 0, still: 0, stuck: 0, siren: true, block: false, held: 0, passed: false, rolled: 0, mood: 0, dust: 0.3, fx: x - Math.sin(yaw) * base / 2, fz: z - Math.cos(yaw) * base / 2, bx: x + Math.sin(yaw) * base / 2, bz: z + Math.cos(yaw) * base / 2 }); c.fy = c.by = land.height(x, z); }
  // One more car after him, from out of sight behind.
  call() { const c = this.cars.find(c => !c.on); if (!c) return; const p = this.trail.back(150 + Math.random() * 60) || {}; if (p.x === undefined || p.start) { const { here } = this.G; for (const a of [Math.PI, 2.4, -2.4, 1.6, -1.6, 0.7, -0.7, 0]) { const yaw = here.yaw + a, x = here.x - Math.sin(yaw) * 130, z = here.z - Math.cos(yaw) * 130; if (land.roomy(x, z)) { this.put(c, x, z, yaw + Math.PI, 30); return c; } } return; } this.put(c, p.x, p.z, p.yaw, 40); return c; }
  // Two across the street ahead of him, with a gap between that a bike can just get through.
  block(x, z, yaw) { const cs = this.cars.filter(c => !c.on).slice(0, 2); if (cs.length < 2) return false; const s = Math.sin(yaw), c = Math.cos(yaw); for (const k of [-1, 1]) if (!land.roomy(x + c * 9 * k, z - s * 9 * k)) return false; cs.forEach((car, i) => { const k = i ? 1 : -1; this.put(car, x + c * 9.5 * k, z - s * 9.5 * k, yaw + Math.PI / 2 + 0.25 * k, 0); car.block = true; car.hazard = 0; }); return true; }
  step(dt, me, keen = 1) { // me: { x, z, y, v, yaw }
    this.trail.add(me.x, me.z, me.y); this.near = 1e9; const cars = this.cars.filter(c => c.on);
    for (const c of cars) {
      const mx = (c.fx + c.bx) / 2, mz = (c.fz + c.bz) / 2, dx = me.x - mx, dz = me.z - mz, far = Math.hypot(dx, dz); c.far = far;
      if (c.block) { if (far > 330) { c.on = false; c.block = false; } c.v = 0; continue; }
      this.near = Math.min(this.near, far); if (far > 620) { c.on = false; continue; }
      if (c.hit > 0) { c.hit -= dt; c.v *= 1 - Math.min(1, dt * 3); c.hazard = 1; if (c.hit <= 0) { c.on = false; } this.roll(c, dt); continue; }
      // Straight for him if nothing stands between, or else the way he went.
      if ((c.think = (c.think || 0) - dt) < 0) { c.think = 0.15 + Math.random() * 0.1; let see = far < 260; for (let u = 9; see && u < far - 6; u += 9) if (!land.roomy(mx + dx / far * u, mz + dz / far * u)) see = false; c.see = see; let lead = null; if (!see) { let best = 1e9; for (let i = this.trail.points.length - 1, n = 0; i >= 0 && n < 90; i -= 2, n++) { const p = this.trail.points[i], w = Math.hypot(p.x - mx, p.z - mz); if (w < best) { best = w; lead = this.trail.points[Math.min(i + 6, this.trail.points.length - 1)]; } } } c.lead = lead; }
      const n = this.out.indexOf(c), flank = (n % 3 - 1) * 9, goal = c.see ? [me.x - Math.sin(me.yaw) * clamp(me.v * 0.45, 0, 30) + Math.cos(me.yaw) * flank, me.z - Math.cos(me.yaw) * clamp(me.v * 0.45, 0, 30) - Math.sin(me.yaw) * flank] : c.lead ? [c.lead.x, c.lead.z] : [me.x, me.z];
      const to = Math.atan2(mx - goal[0], mz - goal[1]), look = 16 + c.v * 0.7; let best = c.yaw, most = -9, clear = 0;
      for (const a of [0, 0.25, -0.25, 0.55, -0.55, 0.95, -0.95]) { const yaw = c.yaw + a; let u = 7; while (u < look && land.roomy(mx - Math.sin(yaw) * u, mz - Math.cos(yaw) * u) && land.roomy(mx - Math.sin(yaw) * u + Math.cos(yaw) * 3, mz - Math.cos(yaw) * u - Math.sin(yaw) * 3)) u += 7; for (const o of cars) if (o !== c) { const ox = (o.fx + o.bx) / 2 - mx, oz = (o.fz + o.bz) / 2 - mz, al = -ox * Math.sin(yaw) - oz * Math.cos(yaw); if (al > 0 && al < u && Math.abs(ox * Math.cos(yaw) - oz * Math.sin(yaw)) < 5.5) u = Math.max(4, al - 8); } const k = Math.min(1, u / look) * 2.6 + Math.cos(wrap(yaw - to)) * 1.7 - Math.abs(a) * 0.2; if (k > most) { most = k; best = yaw; clear = u / look; } }
      const off = wrap(best - c.yaw), want = Math.min(clear < 0.6 ? 26 : 99, clamp(me.v + (far - 20) * 0.5, 0, 62 + 16 * keen)) * (Math.abs(off) > 0.5 ? 0.6 : 1);
      c.a += (clamp((want - c.v) * 2.4, -34, 17 + 7 * keen) - c.a) * Math.min(1, dt * 8); c.v = Math.max(0, c.v + c.a * dt); c.brake = c.a < -3; c.turn = (c.turn || 0) + (clamp(off * 3, -1, 1) * clamp(c.v / 16, 0, 1) * 1.7 / (1 + c.v / 90) - (c.turn || 0)) * Math.min(1, dt * 7); c.yaw = wrap(c.yaw + c.turn * dt); c.x += c.turn * c.v * 0.01 * dt * 20;
      c.stuck = c.v < 5 && far > 34 ? c.stuck + dt : 0; if (c.stuck > 2.2) { c.on = false; continue; }
      this.roll(c, dt);
    }
  }
  roll(c, dt) {
    const base = c.front + c.rear, run = c.v * dt, s = Math.sin(c.yaw), k = Math.cos(c.yaw); let fx = c.fx - s * run, fz = c.fz - k * run;
    if (!land.roomy(fx - s * 4, fz - k * 4)) { c.v *= 1 - Math.min(1, dt * 7); c.stuck += dt; if (c.v > 26) c.hit = 3; if (!land.roomy(fx, fz)) { fx = c.fx; fz = c.fz; } }
    c.fx = fx; c.fz = fz; c.bx = fx + s * base; c.bz = fz + k * base; c.rolled += run / c.wheel; c.fy += (land.height(c.fx, c.fz) - c.fy) * Math.min(1, dt * 12); c.by += (land.height(c.bx, c.bz) - c.by) * Math.min(1, dt * 12);
  }
  dispose() { this.cars.forEach((c, i) => { Object.assign(c, { taken: false, siren: false, block: false, on: false, hit: 0 }); c.kind = this.was[i]; Object.assign(c, KINDS[c.kind]); c.fy = c.by = 0; }); this.paints.forEach(([l, p]) => l.paint.setHex(p)); }
}

// ---------------------------------------------------------------- a helicopter with a searchlight
export class Chopper {
  constructor(G) {
    this.G = G; const m = new Mesher(), dark = '#15181d'; this.group = new THREE.Group(); this.group.visible = false;
    const hull = new THREE.SphereGeometry(1, 20, 14); m.add('a', hull.clone().scale(3.2, 3, 6), dark).add('a', hull.clone().scale(2.7, 2.2, 3).translate(0, 0.3, -3.6), '#2b4258').add('a', tube([0, 0.9, 4], [0, 1.7, 17], 1.1, 0.4, 10), dark).add('a', box(0.3, 4, 2), '#1c49b0', at(0, 3, 17)).add('a', box(4.4, 0.25, 1.3), dark, at(0, 1.8, 15.5)).add('a', tube([0, 2.5, 0], [0, 4.3, 0], 0.4, 0.3, 8), '#33363b').add('a', box(6.5, 1.1, 4), '#e9ecef', at(0, -0.4, 1.4)).add('a', box(6.55, 0.5, 4.02), '#1c49b0', at(0, -0.4, 1.4));
    for (const s of [-1, 1]) { m.add('a', tube([s * 2.4, -3.8, -4.4], [s * 2.4, -3.8, 4.4], 0.16, 0.16, 6), '#3b3f45'); for (const z of [-2, 2]) m.add('a', tube([s * 1.6, -2, z], [s * 2.4, -3.8, z], 0.12, 0.12, 5), '#3b3f45'); }
    const mat = G.world.parts.trims; this.body = new THREE.Mesh(m.geometry('a'), mat); this.body.castShadow = true;
    const blades = new Mesher(); for (const a of [0, Math.PI / 2]) blades.add('a', box(26, 0.1, 0.8), '#0d0e10', at(0, 0, 0, 0, a, 0)); this.rotor = new THREE.Mesh(blades.geometry('a'), mat); this.rotor.position.y = 4.3;
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(13, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0a0b0d', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false })); this.disc.position.y = 4.35;
    this.tail = new THREE.Mesh(box(0.1, 4, 0.35), mat); this.tail.position.set(0.5, 3, 17); this.body.add(this.rotor, this.disc, this.tail);
    const beam = new THREE.ConeGeometry(1, 1, 36, 1, true).translate(0, -0.5, 0); this.beam = new THREE.Mesh(beam, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { power: { value: 0.2 } }, vertexShader: 'varying float h, e; void main(){ h=-position.y; vec4 q=modelViewMatrix*vec4(position,1.); vec3 n=normalize((modelViewMatrix*vec4(normalize(vec3(position.x,0.,position.z)+1e-5),0.)).xyz); e=pow(abs(dot(n,normalize(q.xyz))),2.2); gl_Position=projectionMatrix*q; }', fragmentShader: 'varying float h, e; uniform float power; void main(){ gl_FragColor=vec4(vec3(.85,.93,1.)*power*e*(1.-h*.75),1.); }' }));
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 12, 12).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, blending: THREE.AdditiveBlending, uniforms: { power: { value: 0.5 } }, vertexShader: 'varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; uniform float power; void main(){ float r=length(p); gl_FragColor=vec4(vec3(.85,.93,1.)*power*(1.-smoothstep(.55,1.,r)),1.); }' }));
    this.pool.renderOrder = 3; this.beam.renderOrder = 4; this.at = V(0, 0, 0); this.spot = V(0, 0, 0); this.yaw = 0; this.t = 0; this.on = 0; this.glows = new Glows(this.group, 3);
    this.group.add(this.body, this.beam, this.pool); G.scene.add(this.group);
  }
  step(dt, me, here) { // here: whether it is wanted. Returns whether its light is on him
    this.t += dt; if (!here && !this.group.visible) return false;
    if (here && !this.group.visible) { this.group.visible = true; this.at.set(me.x + 420, 190, me.z + 420); this.spot.set(me.x, 0, me.z); }
    const a = this.t * 0.16, gx = here ? me.x + Math.sin(a) * 60 : me.x + 900, gz = here ? me.z + Math.cos(a) * 60 : me.z + 900, k = Math.min(1, dt * (here ? 0.9 : 0.3)), ox = this.at.x, oz = this.at.z;
    this.at.x += (gx - ox) * k; this.at.z += (gz - oz) * k; this.at.y += ((me.y || 0) + 120 + Math.sin(this.t * 0.5) * 6 - this.at.y) * k; if (!here && Math.hypot(this.at.x - me.x, this.at.z - me.z) > 640) this.group.visible = false;
    const vx = (this.at.x - ox) / Math.max(dt, 1e-3), vz = (this.at.z - oz) / Math.max(dt, 1e-3); if (Math.hypot(vx, vz) > 8) this.yaw += wrap(Math.atan2(-vx, -vz) - this.yaw) * Math.min(1, dt * 1.6);
    this.body.position.copy(this.at); this.body.rotation.set(-clamp(Math.hypot(vx, vz) / 300, 0, 0.25), this.yaw, 0, 'YXZ'); this.rotor.rotation.y += dt * 41; this.tail.rotation.x += dt * 60;
    this.spot.x += (me.x - this.spot.x) * Math.min(1, dt * 1.9); this.spot.z += (me.z - this.spot.z) * Math.min(1, dt * 1.9); const y = (me.y || 0) + 0.2, R = 17, to = V(this.spot.x - this.at.x, y - this.at.y + 3, this.spot.z - this.at.z), l = to.length();
    this.beam.position.copy(this.at).y -= 3; this.beam.scale.set(R, l, R); this.beam.quaternion.setFromUnitVectors(V(0, -1, 0), to.normalize()); this.pool.position.set(this.spot.x, 0, this.spot.z); this.pool.scale.set(R, 1, R);
    { const p = this.pool.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, land.height(this.spot.x + p.getX(i) * R, this.spot.z + p.getZ(i) * R) + 0.18); p.needsUpdate = true; } this.pool.frustumCulled = false; // it lies on whatever is there
    const dark = this.G.night.value ? 1 : 0.35; this.beam.material.uniforms.power.value = 0.16 * dark; this.pool.material.uniforms.power.value = 0.3 * dark; this.glows.clear(); const blink = this.t % 1 < 0.14; this.glows.add(this.at.x, this.at.y - 3.4, this.at.z, 0, 0, 0, 1, 1, 1.1, 12); if (blink) this.glows.add(this.at.x, this.at.y + 3, this.at.z, 0, 0, 0, 2, 0.1, 0.1, 14); this.glows.done();
    return Math.hypot(me.x - this.spot.x, me.z - this.spot.z) < R;
  }
  get far() { return this.group.visible ? this.at.distanceTo(this.G.camera.position) : 1e9; }
  dispose() { this.group.removeFromParent(); }
}

// ---------------------------------------------------------------- the undead
const hours = { value: 0 }; let undead = null;
function walker(G) {
  if (undead) return undead; const f = new Figure(G.clothes, { ...G.dressed('Jay'), top: '#5b6650', legs: '#3b3a36', skin: '#7d9468', dye: '#20241c', head: null, hair: 'short' }, true); G.scene.add(f.group);
  const stand = k => { const hip = V(0.06 * k, 2.78, 0.1), hands = [V(0.42, 3.9 + 0.16 * k, -1.75), V(-0.5, 3.6 - 0.2 * k, -1.55)], feet = [V(0.3, 0.02 + Math.max(0, k) * 0.16, 0.55 * k), V(-0.3, 0.02 + Math.max(0, -k) * 0.16, -0.55 * k)]; f.draw(pose(hip, 0.24, hands, feet, 0.12 * k, 0, [V(0.2, 0.2, -1), V(-0.2, 0.2, -1)]), 0.2, 0, 0.22 * k); f.group.updateMatrixWorld(true); f.skeleton.update(); return bake(f.far); };
  const a = stand(1), b = stand(-1), g = shaped([{ position: a, color: f.far.geometry.attributes.color.array, index: INDEX(f.far.geometry) }]); g.setAttribute('step2', new THREE.BufferAttribute(b, 3)); f.group.removeFromParent(); f.dispose(); return undead = g;
}
export class Horde {
  constructor(G, most) {
    this.G = G; this.all = Array.from({ length: most }, (_, i) => ({ i, on: false, x: 0, y: 0, z: 0, yaw: 0, fly: 0, v: 5 + Math.random() * 5 })); const g = walker(G).clone(), who = new Float32Array(most * 2); for (let i = 0; i < most * 2; i++) who[i] = Math.random(); g.setAttribute('who', new THREE.InstancedBufferAttribute(who, 2));
    this.mat = skin(true, hours); this.mesh = new THREE.InstancedMesh(g, this.mat, most); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.setColorAt(0, new THREE.Color('#fff')); G.scene.add(this.mesh);
  }
  // One more, this far from him, where there is room.
  rise(him, far) { const m = this.all.find(m => !m.on); if (!m) return; for (let i = 0; i < 14; i++) { const a = him.yaw + (Math.random() - 0.5) * (i < 7 ? 1.5 : 6.2), x = him.x - Math.sin(a) * far, z = him.z - Math.cos(a) * far; if (!land.roomy(x, z)) continue; Object.assign(m, { on: true, x, z, y: land.height(x, z), yaw: 0, fly: 0, up: 0, vx: 0, vz: 0, tip: 0, born: 0 }); return m; } }
  // Each comes for him. Returns those who are near enough to touch.
  step(dt, him, faster = 1) {
    hours.value = (hours.value + dt) % 2000; const near = [];
    for (const m of this.all) { if (!m.on) continue; m.born += dt;
      if (m.fly) { m.fly += dt; m.x += m.vx * dt; m.z += m.vz * dt; m.up -= 42 * dt; m.y += m.up * dt; m.tip += dt * 7; const floor = land.height(m.x, m.z); if (m.y < floor + 0.5) { m.y = floor + 0.5; m.up *= -0.3; m.vx *= 0.7; m.vz *= 0.7; m.tip = Math.PI / 2; } if (m.fly > 3) m.on = false; continue; }
      const dx = him.x - m.x, dz = him.z - m.z, far = Math.hypot(dx, dz); if (far > 300) { m.on = false; continue; } m.yaw = Math.atan2(-dx, -dz); const k = m.v * faster * dt * Math.min(1, m.born) / (far || 1), nx = m.x + dx * k, nz = m.z + dz * k; if (land.roomy(nx, nz)) { m.x = nx; m.z = nz; } else if (land.roomy(nx, m.z)) m.x = nx; else if (land.roomy(m.x, nz)) m.z = nz; m.y = land.height(m.x, m.z); if (far < 4.6) near.push(m); }
    let n = 0; for (const m of this.all) if (m.on) { M.makeRotationY(m.yaw).setPosition(m.x, m.y - Math.max(0, 1 - m.born) * 5, m.z); if (m.tip) M.multiply(N.makeRotationX(m.tip)); this.mesh.setMatrixAt(n++, M); } this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; return near;
  }
  hit(m, way, v) { m.fly = 0.001; m.vx = -Math.sin(way) * v * 0.8 + (Math.random() - 0.5) * 20; m.vz = -Math.cos(way) * v * 0.8 + (Math.random() - 0.5) * 20; m.up = 12 + v * 0.16; }
  dispose() { this.mesh.removeFromParent(); this.mesh.dispose(); this.mat.dispose(); }
}

// ---------------------------------------------------------------- somebody on the back seat
export class Buddy {
  constructor(G, look) { this.figure = new Figure(G.clothes, look, true); this.G = G; G.scene.add(this.figure.group); this.lag = 0; this.was = 0; }
  // Sits behind him, holds on round his waist, and is thrown about a little later than he is.
  draw(dt, root, ride, clock) {
    const push = clamp((ride.speed - this.was) / Math.max(dt, 1e-3), -60, 60); this.was = ride.speed; this.lag += (clamp(push * 0.006, -0.2, 0.25) + ride.lean * 0 - this.lag) * Math.min(1, dt * 6); const up = clamp(ride.rel, 0, 1.2), bob = Math.sin(clock * 9) * 0.02, cheer_ = ride.air > 0.4 ? 1 : 0; this.arms = (this.arms || 0) + (cheer_ - (this.arms || 0)) * Math.min(1, dt * 6);
    const hip = V(0, 2.5 + bob, -0.28 - this.lag * 0.4), bend = 0.42 - this.lag + up * 0.42, w = this.arms, hands = [1, -1].map(s => V(s * (0.3 + w * 0.9), 3.05 + w * 2.6, -1.72 + w * 0.5)), feet = [1, -1].map(s => V(s * 0.66, 0.62, -0.5)), j = pose(hip, bend, hands, feet, -ride.lean * 0.2, 0, [1, -1].map(s => V(s * 0.9, 0.5, -1)));
    for (const k in j) j[k].applyMatrix4(root); this.figure.draw(j, 0.1, Math.sin(clock * 0.5) * 0.4, 0); this.figure.detail(true); this.figure.group.visible = true;
  }
  dispose() { this.figure.group.removeFromParent(); this.figure.dispose(); }
}

// ---------------------------------------------------------------- the snow that comes down after him
export class Slide {
  constructor(G) {
    const n = this.n = G.phone ? 260 : 520, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), k = new Float32Array(n * 2); this.G = G; for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 2; p[i * 3 + 1] = Math.random() ** 1.7; p[i * 3 + 2] = Math.random(); k[i * 2] = Math.random(); k[i * 2 + 1] = 0.5 + Math.random(); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 2));
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, high: { value: 800 } }, vertexShader: `attribute vec2 k; attribute float y; uniform float t, high; varying float a, s_; void main(){ float f=fract(k.x+t*.55*k.y); vec3 p=vec3(position.x*150.+sin(t*2.+k.x*40.)*6., y+position.y*58.*(.35+f)-4., position.z*120.-f*26.); vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=min(600.,high*(26.+34.*f)*k.y/max(1.,-q.z)); a=sin(f*3.14159)*.85; s_=.78+.22*position.y; }`, fragmentShader: `varying float a, s_; void main(){ vec2 p=gl_PointCoord-.5; float r=length(p); if(r>.5) discard; gl_FragColor=vec4(vec3(.93,.96,1.)*s_*(1.-p.y*.35),a*smoothstep(.5,.12,r)); }` });
    this.y = new Float32Array(n); g.setAttribute('y', new THREE.BufferAttribute(this.y, 1)); this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 3; G.scene.add(this.points);
  }
  step(dt, z, G) { this.mat.uniforms.t.value += dt; this.mat.uniforms.high.value = G.high_(); this.points.position.set(G.here.x, 0, z); const p = this.points.geometry.attributes.position; if ((this.due = (this.due || 0) - dt) < 0) { this.due = 0.1; for (let i = 0; i < this.n; i++) this.y[i] = land.height(G.here.x + p.getX(i) * 150, z + p.getZ(i) * 120); this.points.geometry.attributes.y.needsUpdate = true; } }
  dispose() { this.points.removeFromParent(); this.points.geometry.dispose(); this.mat.dispose(); }
}

// ---------------------------------------------------------------- a dog that comes along, in goggles
export const furry = m => { // short hair: streaks that run down the coat, and a soft edge of light
  m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vFur;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFur=position;'); s.fragmentShader = `varying vec3 vFur; float fh(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5); } float fn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(fh(i),fh(i+vec3(1,0,0)),f.x),mix(fh(i+vec3(0,1,0)),fh(i+vec3(1,1,0)),f.x),f.y),mix(mix(fh(i+vec3(0,0,1)),fh(i+vec3(1,0,1)),f.x),mix(fh(i+vec3(0,1,1)),fh(i+vec3(1,1,1)),f.x),f.y),f.z); }\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
    float hair=fn(vFur*vec3(85.,16.,85.)), clump=fn(vFur*vec3(17.,7.,17.)); diffuseColor.rgb*=.52+.5*hair+.36*clump; diffuseColor.rgb*=1.+.5*pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.);`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
    { vec3 e=vec3(dFdx(hair+clump*.8),dFdy(hair+clump*.8),0.); normal=normalize(normal-e*.5); }`); }; m.customProgramCacheKey = () => 'fur'; return m;
};
const COATS = { Gold: ['#8f5a24', '#c9a06a'], Black: ['#1b1a1a', '#9b6a3c'], Husky: ['#555b63', '#eceae4'], Brown: ['#4f3220', '#7a5538'] };
export const DOGS = Object.keys(COATS);
const ball = (r, x, y, z) => new THREE.SphereGeometry(1, 18, 13).scale(...(Array.isArray(r) ? r : [r, r, r])).applyMatrix4(at(x, y, z));
export class Dog {
  constructor(G, kind = 'Gold') {
    this.G = G; const [coat, light] = COATS[kind] || COATS.Gold, mat = this.mat = lit(furry(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })), 0, 0.3), part = (make, x = 0, y = 0, z = 0, to = this.group) => { const m = new Mesher(); make(m); const o = new THREE.Mesh(m.geometry('a'), mat); o.castShadow = o.receiveShadow = true; o.position.set(x, y, z); to?.add(o); return o; };
    this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; G.scene.add(this.group);
    // Sitting, looking ahead (-z). The origin is where he sits.
    this.trunk = part(m => { m.add('a', ball([0.33, 0.36, 0.42], 0, 0.3, 0.12), coat).add('a', ball([0.3, 0.52, 0.31], 0, 0.66, -0.12), coat).add('a', ball([0.22, 0.42, 0.2], 0, 0.7, -0.27), light); for (const s of [-1, 1]) m.add('a', ball([0.15, 0.27, 0.3], s * 0.27, 0.22, 0.08), coat).add('a', ball([0.09, 0.07, 0.19], s * 0.29, 0.03, -0.2), light).add('a', tube([s * 0.17, 0.62, -0.3], [s * 0.18, 0.06, -0.42], 0.1, 0.07, 10), coat).add('a', ball([0.085, 0.065, 0.13], s * 0.18, 0.04, -0.47), light); m.add('a', new THREE.TorusGeometry(0.22, 0.045, 8, 24).rotateX(1.25), '#c0262e', at(0, 0.98, -0.16)).add('a', ball(0.05, 0, 0.9, -0.38), '#d9a62e'); });
    this.head = part(m => { m.add('a', ball([0.25, 0.24, 0.27], 0, 0.16, -0.06), coat).add('a', ball([0.13, 0.11, 0.21], 0, 0.09, -0.34), light).add('a', ball([0.115, 0.05, 0.17], 0, 0.0, -0.3), light).add('a', ball([0.055, 0.045, 0.04], 0, 0.14, -0.54), '#0b0b0c').add('a', new THREE.TorusGeometry(0.245, 0.028, 6, 26).rotateX(Math.PI / 2 - 0.15), '#111214', at(0, 0.24, -0.06)); for (const s of [-1, 1]) m.add('a', tube([s * 0.105, 0.23, -0.24], [s * 0.125, 0.235, -0.325], 0.095, 0.088, 16), '#141518').add('a', ball([0.075, 0.075, 0.02], s * 0.125, 0.236, -0.325), '#ff9a3a'); }, 0, 1.06, -0.16);
    this.ears = [-1, 1].map(s => part(m => { m.add('a', ball([0.05, 0.19, 0.11], s * 0.02, -0.15, 0.03), coat); }, s * 0.23, 0.3, 0, this.head));
    this.tongue = part(m => { m.add('a', ball([0.055, 0.018, 0.13], 0, 0, -0.1), '#d8607a'); }, 0.03, 0.0, -0.42, this.head); this.tail = part(m => { m.add('a', tube([0, 0, 0], [0, 0.32, 0.4], 0.075, 0.03, 9), coat); }, 0, 0.16, 0.48, this.trunk);
    this.nod = this.nodV = 0; this.was = 0; this.pin = new THREE.Matrix4(); this.turn = 0;
  }
  // root: what he sits on. place: where on it. ride: may be missing, when he is at home.
  draw(dt, root, place, ride, clock) {
    const v = ride?.speed || 0, push = clamp((v - this.was) / Math.max(dt, 1e-3), -60, 60), up = clamp(ride?.rel || 0, 0, 1.2), wind = clamp(v / 90, 0, 1); this.was = v; this.nodV += ((clamp(push * 0.006, -0.3, 0.3) - this.nod) * 70 - this.nodV * 7) * Math.min(dt, 0.03); this.nod += this.nodV * Math.min(dt, 0.03);
    this.pin.makeTranslation(...place).multiply(N.makeRotationX(-up * 0.55)); this.group.matrix.multiplyMatrices(root, this.pin); this.group.visible = true;
    const look = Math.sin(clock * 0.43) * Math.sin(clock * 0.17 + 2); this.turn += (look * 0.9 - this.turn) * Math.min(1, dt * 3); this.trunk.rotation.x = this.nod * 0.5; this.head.rotation.set(-up * 0.35 + this.nod + Math.sin(clock * 7) * 0.015 * (1 - wind), this.turn, Math.sin(clock * 0.9) * 0.08);
    this.ears.forEach((e, i) => { const flap = wind * (1.15 + Math.sin(clock * 23 + i * 2) * 0.22); e.rotation.set(flap + this.nod, 0, (i ? 1 : -1) * (0.16 + wind * 0.5)); });
    this.tongue.rotation.set(-0.5 + Math.sin(clock * 9) * 0.12, wind * (0.7 + Math.sin(clock * 17) * 0.25), 0); this.tail.rotation.set(-wind * 0.4, Math.sin(clock * 11) * 0.55 * (1 - wind * 0.5), 0);
  }
  dispose() { this.group.removeFromParent(); this.group.traverse(o => o.geometry?.dispose()); this.mat.dispose(); }
}
