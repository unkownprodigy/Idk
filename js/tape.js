// The last few seconds of riding, kept so they can be watched again through film cameras: where everything stood, thirty times a second.
import * as THREE from 'three';
import { TOTAL } from './track.js';
import * as land from './land.js';
import { locate } from './ramps.js';

const RATE = 30, KEEP = 14 * RATE, SIZE = 13; // a place is twelve numbers of its matrix, and whether it is seen
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), UP = V(0, 1, 0);

// Cameras he can choose from when he cuts his own film.
export const CAMERAS = [['side', 'Beside'], ['post', 'Roadside'], ['front', 'In front'], ['wheel', 'Back wheel'], ['round', 'Circle'], ['drone', 'Drone'], ['low', 'Ground'], ['chase', 'Behind']];
export class Tape {
  constructor(cars) { Object.assign(this, { cars, frames: [], nodes: [], since: 0, notes: [], on: false }); }
  get seconds() { return this.frames.length / RATE; }
  clear() { this.frames = []; this.notes = []; if (!this.on) this.best = null; }
  // The best thing he did since the tape was cleared: the last seconds are put aside, and worth says how good it was.
  mark(worth, name) { if (worth <= (this.best?.worth || 0) || this.seconds < 2.5) return false; const frames = this.frames.slice(-Math.round(7.5 * RATE)); for (const f of frames) f.kept = true; this.best = { worth, name, frames }; return true; }
  // Something that happened just now, to happen again: smoke, sparks.
  note(again) { if (!this.on && this.notes.length < 400) this.notes.push(again); }
  // roots: everything that moves but the cars. o: { d, air }
  take(dt, roots, o) {
    if ((this.since += dt) < 1 / RATE) return;
    this.since = Math.min(this.since - 1 / RATE, 1 / RATE);
    const nodes = [];
    for (const r of roots) r.traverse(n => { if (!n.isSprite) nodes.push(n); });
    if (nodes.length !== this.nodes.length || nodes.some((n, i) => n !== this.nodes[i])) { this.nodes = nodes; this.clear(); }
    const old = this.frames.length >= KEEP ? this.frames.shift() : null, at = !old?.kept && old?.at || new Float32Array(nodes.length * SIZE);
    nodes.forEach((n, i) => {
      const e = n.matrixWorld.elements, k = i * SIZE;
      for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) at[k + c * 3 + r] = e[c * 4 + r];
      at[k + 12] = n.visible ? 1 : 0;
    });
    this.frames.push({ at, cars: this.cars.map(c => Object.fromEntries(Object.entries(c).filter(([, v]) => typeof v === 'number' || typeof v === 'boolean'))), d: o.d, air: o.air, middle: o.middle.clone(), notes: this.notes });
    this.notes = [];
  }
  // free: in the open world, or on the highway.
  // plan: { frames, in, out, shots: [kinds], speed }, his own cut: which stretch of it, in frames, and through which cameras.
  play(free, plan = {}) {
    if (this.on) this.stop(); const reel = this.reel = plan.frames || this.frames;
    this.kept = { nodes: this.nodes.map(n => [n.matrixWorldAutoUpdate, n.visible]), cars: this.cars.map(c => ({ ...c })) };
    for (const n of this.nodes) n.matrixWorldAutoUpdate = false;
    Object.assign(this, { on: true, free, plan, rate: 0.7 });
    // Where he goes, and which way.
    const p = this.path = reel.map(f => f.middle);
    this.way = p.map((_, i) => {
      const a = p[Math.max(0, i - 4)], b = p[Math.min(p.length - 1, i + 4)], w = V(b.x - a.x, 0, b.z - a.z);
      return w.length() > 0.4 && w.length() < 60 ? w.normalize() : null;
    });
    for (let i = 1; i < p.length; i++) this.way[i] ||= this.way[i - 1];
    for (let i = p.length - 2; i >= 0; i--) this.way[i] ||= this.way[i + 1];
    this.way = this.way.map(w => w || V(0, 0, -1));
    const first = this.first = clamp(Math.round(plan.in ?? 0), 0, p.length - 2), last = this.last_ = clamp(Math.round(plan.out ?? p.length - 1), first + 1, p.length - 1); this.t = first; this.played = first - 1;
    // The film: long shots and close ones in turn, each two seconds or so. A jump gets the camera at the roadside.
    const kinds = ['side', 'post', 'front', 'wheel', 'round'], n = plan.shots?.length || Math.max(1, Math.round((last - first) / RATE / 2.1));
    let k = Math.random() * 5 | 0;
    this.shots = Array.from({ length: n }, (_, i) => {
      const from = first + i / n * (last - first), to = first + (i + 1) / n * (last - first), flies = reel.slice(from, to).filter(f => f.air).length > 14;
      const kind = plan.shots?.[i] || (flies && this.last !== 'post' ? 'post' : kinds[k++ % 5]);
      this.last = kind;
      return { kind, from, to, side: this.#side(Math.round((from + to) / 2)), slide: plan.shots ? (i * 0.37 % 1) - 0.5 : Math.random() - 0.5 };
    });
    this.shot = null;
  }
  // The side with room for a camera.
  #side(i) {
    const p = this.path[i], w = this.way[i], open = s => { const x = p.x - w.z * s * 10, z = p.z + w.x * s * 10; return this.free ? land.roomy(x, z) ? 1 : 0 : -Math.abs(locate(x, z).x); };
    return open(1) >= open(-1) ? 1 : -1;
  }
  stop() {
    if (!this.on) return;
    this.on = false;
    this.nodes.forEach((n, i) => { [n.matrixWorldAutoUpdate, n.visible] = this.kept.nodes[i]; n.matrixWorldNeedsUpdate = true; });
    this.cars.forEach((c, i) => Object.assign(c, this.kept.cars[i]));
    this.kept = null;
  }
  // Moves on, puts everything where it was, and places the camera. Gives back { over, dt, d, middle, way, cut, focus }.
  step(real, camera) {
    const { reel: frames, path } = this, end = this.last_;
    this.rate += ((frames[Math.round(this.t)].air ? 0.38 : 0.72) - this.rate) * Math.min(1, real * 5);
    const dt = real * (this.held ? 0 : this.plan.speed ? this.plan.speed : this.rate);
    let over = false;
    this.t += dt * RATE;
    if (this.t >= end) { over = true; this.t = this.first; this.played = this.first - 1; this.shot = null; }
    const i = Math.min(end - 1, Math.floor(this.t)), f = this.t - i, a = frames[i], b = frames[i + 1];
    const far = a.middle.distanceTo(b.middle) > 12, mix = far ? 0 : f; // he was put somewhere else in between
    this.nodes.forEach((n, j) => {
      const e = n.matrixWorld.elements, k = j * SIZE;
      for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) { const s = k + c * 3 + r; e[c * 4 + r] = a.at[s] + (b.at[s] - a.at[s]) * mix; }
      n.visible = a.at[k + 12] > 0;
      if (n.isSkinnedMesh) n.bindMatrixInverse.copy(n.matrixWorld).invert();
    });
    this.cars.forEach((c, j) => {
      const was = a.cars[j], next = b.cars[j];
      Object.assign(c, was);
      if (was.on && next.on) for (const key of ['d', 'front', 'rear', 'x', 'xr', 'xt', 'rolled', 'fx', 'fz', 'bx', 'bz']) {
        if (typeof was[key] !== 'number') continue;
        let go = next[key] - was[key];
        if (key === 'd') go = ((go + TOTAL / 2) % TOTAL + TOTAL) % TOTAL - TOTAL / 2;
        if (Math.abs(go) < 12) c[key] = was[key] + go * f;
      }
    });
    for (; this.played < i; this.played++) for (const again of frames[this.played + 1].notes) again();
    const middle = a.middle.clone().lerp(b.middle, mix), way = this.way[i].clone().lerp(this.way[i + 1], f).normalize();
    const shot = this.shots.find(s => this.t <= s.to) || this.shots.at(-1), cut = shot !== this.shot;
    this.shot = shot;
    return { over, dt, d: a.d, middle, way, cut, focus: this.#aim(shot, middle, way, camera) };
  }
  #aim({ kind, from, to, side, slide }, p, w, camera) {
    const k = clamp((this.t - from) / (to - from), 0, 1), out = V(-w.z * side, 0, w.x * side), eye = p.clone(), look = p.clone(), tall = clamp(1.3 - camera.aspect, 0, 0.8);
    const put = (ahead, across, up) => eye.addScaledVector(w, ahead).addScaledVector(out, across).addScaledVector(UP, up);
    let fov = 44, focus = 0;
    if (kind === 'side') { put(4 - k * 6 + slide * 3, 11 - k, -1.1); look.addScaledVector(w, 0.6); }
    else if (kind === 'front') { put(12 - k * 3, 2.6 + slide * 2, -1.5); fov = 40; }
    else if (kind === 'wheel') { put(-8 + k, 2.6, -1.4); look.addScaledVector(w, 4); fov = 60; }
    else if (kind === 'round') { const a = (k * 1.5 + slide) * side; put(-Math.cos(a) * 13, Math.sin(a) * 13, 4.5 - k * 2); }
    else if (kind === 'drone') { put(-9 + k * 12, 7 - k * 10, 12 + k * 3); look.addScaledVector(w, 3); fov = 52; }
    else if (kind === 'low') { put(7 - k * 15, 3.2, -2.1); fov = 66; }
    else if (kind === 'chase') { put(-13 + k * 2, 0.8, 1.6); look.addScaledVector(w, 6); fov = 55; }
    else { // stands still, and follows him with a long lens
      const i = Math.round(from + (to - from) * 0.62), spot = this.path[i], v = this.way[i];
      eye.set(spot.x - v.z * side * 12 + v.x * 6, 0, spot.z + v.x * side * 12 + v.z * 6);
      eye.y = land.height(eye.x, eye.z) + 2.1;
      const away = eye.distanceTo(p);
      fov = clamp(Math.atan(5.4 / away) * 114.6, 11, 52);
      eye.y += Math.sin(this.t * 0.11) * 0.03; look.y += Math.sin(this.t * 0.07) * 0.0025 * away; look.x += Math.sin(this.t * 0.053) * 0.0025 * away; // held by hand
      focus = away;
    }
    const o = {}, ground = land.rampAt(eye.x, eye.z, o) ? o.h * 3 : land.height(eye.x, eye.z);
    eye.y = Math.max(eye.y, ground + 0.7);
    camera.near = 0.3; camera.fov = fov * (1 + tall * 0.7);
    camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(look);
    camera.updateProjectionMatrix();
    return focus;
  }
}
