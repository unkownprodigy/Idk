// Other riders on screen: the crew, and friends. The same bikes and the same rider as his, in lighter copies, posed by the same springs.
import * as THREE from 'three';
import { BIKES, PHYSICS, UNITS } from './config.js';
import { UP, fit, newRide } from './physics.js';
import { ground } from './ramps.js';
import { Body } from './rider.js';
import { Rigid, Ragdoll } from './bodies.js';
import { Figure, pose } from './figure.js';
import { Legs } from './limbs.js';
import { Glide } from './glide.js';
import { finish, thin } from './wardrobe.js';
import { materials } from './parts.js';
import { dress, glint, MOVING } from './livery.js';
import { place, gap, RADIUS } from './track.js';
import { DRAG, HANDS } from './score.js';
import { Crew } from './crew.js';
import { dressed } from './garage.js';
import { groundShadow } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Everything under a node as one shape, seen from the node. apart: what turns by itself and is left out.
function weld(node, paint, apart = []) {
  const out = { position: [], normal: [], color: [], finish: [] }, back = node.matrixWorld.clone().invert(), m = new THREE.Matrix4(), v = V(0, 0, 0), white = new THREE.Color(1, 1, 1);
  (function walk(o) {
    if (apart.includes(o) || o.userData.apart || !o.visible && o !== node) return;
    if (o.isMesh) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, { position: P, normal: N, color: C } = g.attributes, { material: s } = o, coat = s === paint, { rim, led } = materials(), kind = s === rim ? 128 : s === led ? 255 : 0, tone = coat || kind ? white : s.color || white;
      const rough = (coat ? 0.38 : kind ? 0.36 : s.roughness ?? 1) * 255, metal = (coat ? 0 : kind ? 0.7 : s.metalness || 0) * 255, own = C && s.vertexColors;
      m.multiplyMatrices(back, o.matrixWorld);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m); out.position.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).transformDirection(m); out.normal.push(v.x, v.y, v.z);
        out.color.push(tone.r * (own ? C.getX(i) : 1), tone.g * (own ? C.getY(i) : 1), tone.b * (own ? C.getZ(i) : 1));
        out.finish.push(rough, metal, coat ? 255 : 0, kind);
      }
    }
    o.children.forEach(walk);
  })(node);
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new THREE.Float32BufferAttribute(out[k], 3));
  return g.setAttribute('finish', new THREE.BufferAttribute(new Uint8Array(out.finish), 4, true));
}
// The shapes of a bike, for any number of copies.
const cut = new Map();
export function shapesOf(bike) {
  if (cut.has(bike)) return cut.get(bike);
  const { root, rear, front, turn, paint } = bike, slider = front.parent, held = [rear, front, turn, bike.fender].map(o => o.rotation.clone());
  for (const o of [rear, front, turn, bike.fender]) o.rotation.set(0, 0, 0);
  bike.suspend(0, 0);
  root.updateMatrixWorld(true);
  const from = (o, p) => p.matrixWorld.clone().invert().multiply(o.matrixWorld), whole = thin(weld(root, paint), 0.11);
  const shapes = {
    ...Object.fromEntries(Object.entries({ frame: [root, rear, turn], rear: [rear], bars: [turn, slider], low: [slider, front], front: [front] }).map(([k, [o, ...apart]]) => [k, thin(weld(o, paint, apart), 0.03)])), far: whole,
    steer: from(turn, root), axle: from(front, slider), grips: bike.grips.map(g => V(0, 0, 0).setFromMatrixPosition(from(g, turn))),
    middle: bike.middle, hull: bike.hull, gyre: bike.gyre, fit: bike.fit,
  };
  [rear, front, turn, bike.fender].forEach((o, i) => o.rotation.copy(held[i]));
  cut.set(bike, shapes);
  return shapes;
}

const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
export const forget = bike => cut.delete(bike); // it looks different now
export class Copy {
  constructor(shapes, who) {
    const paint = finish(who.paint), mesh = (g, to) => { const m = new THREE.Mesh(g, paint); m.receiveShadow = true; m.frustumCulled = false; to.add(m); return m; };
    Object.assign(this, { shapes, paint, root: new THREE.Group(), rear: new THREE.Group(), turn: new THREE.Group(), slider: new THREE.Group(), front: new THREE.Group() });
    const steer = new THREE.Group();
    this.root.matrixAutoUpdate = steer.matrixAutoUpdate = false;
    steer.matrix.copy(shapes.steer);
    this.axle = V(0, 0, 0).setFromMatrixPosition(shapes.axle);
    this.front.position.copy(this.axle);
    this.root.add(this.rear, steer);
    steer.add(this.turn);
    this.turn.add(this.slider);
    this.slider.add(this.front);
    this.near = [mesh(shapes.frame, this.root), mesh(shapes.rear, this.rear), mesh(shapes.bars, this.turn), mesh(shapes.low, this.slider), mesh(shapes.front, this.front)];
    this.far = mesh(shapes.far, this.root);
    // Its shadow: the light shape, there only while shadows are drawn.
    const again = new THREE.BufferGeometry().setIndex(shapes.far.index).setAttribute('position', shapes.far.attributes.position), dark = this.dark = new THREE.Mesh(again, unseen);
    dark.castShadow = true;
    dark.frustumCulled = false;
    again.setDrawRange(0, 0);
    dark.onBeforeShadow = () => again.setDrawRange(0, Infinity);
    dark.onAfterShadow = () => again.setDrawRange(0, 0);
    this.root.add(dark);
    dress(paint, who);
  }
  detail(close) { for (const m of this.near) m.visible = close; this.far.visible = !close; }
}

// A name over his head.
function tag(name) {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = 256; c.height = 64;
  g.font = '700 38px "Roboto Condensed", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 9;
  g.fillStyle = '#fff';
  for (let i = 0; i < 2; i++) g.fillText(name.toUpperCase(), 128, 33, 240);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  s.material.userData.same = 'tag';
  s.scale.set(3.2, 0.8, 1);
  s.renderOrder = 5;
  return s;
}

const m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), q = new THREE.Quaternion(), ONE = V(1, 1, 1), at = V(0, 0, 0);
export class Puppet {
  // who: { name, look, paint, wrap, rim, glow }: the rider and what he wears, and what his bike does
  constructor(scene, clothes, bike, who) {
    Object.assign(this, { scene, who, shapes: shapesOf(bike) });
    this.bike = new Copy(this.shapes, who);
    this.figure = new Figure(clothes, who.look, true);
    this.tag = tag(who.name);
    this.blot = groundShadow(2.4, 8, 0.6); // under the frame, wherever the sun's own shadows don't reach
    this.blot.matrixAutoUpdate = false;
    this.group = new THREE.Group();
    this.group.add(this.bike.root, this.figure.group, this.tag, this.blot);
    this.group.visible = false;
    scene.add(this.group);
    this.reset();
  }
  // Another bike, or other clothes.
  change(bike, who) {
    const shapes = shapesOf(bike);
    if (shapes !== this.shapes) { this.bike.root.removeFromParent(); this.shapes = shapes; this.bike = new Copy(shapes, who); this.group.add(this.bike.root); }
    dress(this.bike.paint, who);
    if (JSON.stringify(who.look) !== JSON.stringify(this.who.look)) this.figure.wear(who.look);
    if (who.name !== this.who.name) { this.tag.removeFromParent(); this.tag = tag(who.name); this.group.add(this.tag); }
    this.who = who;
  }
  reset() { Object.assign(this, { body: new Body(), legs: new Legs(), glide: new Glide(), doll: null, wreck: null, corner: 0, counter: 0, crouch: 0.45, slide: 0, sink: 0, pivot: UP, loosen: 0.1, spin: 0, roll: 0, limp: [0, 0], was: null }); }
  hide() { this.group.visible = false; }
  dispose() {
    this.group.removeFromParent();
    this.figure.dispose();
    this.tag.material.map.dispose();
  }
  // m: { ride, tricks, d, x, heading } on the highway, or { ride, tricks, free, px, pz, yaw }. under(u, o): the ground u units ahead of him. eye: the camera.
  draw(m, dt, eye, clock, near) {
    if (!m.on) { if (this.group.visible) { this.hide(); this.reset(); } return; }
    if (m.down) return this.tumble(m, dt, eye, near);
    if (this.wreck) this.reset();
    if (this.who.glow === 'rainbow' || MOVING.includes(this.who.glow)) glint(this.bike.paint, clock);
    const { ride, tricks } = m, { bike, body, shapes: { fit } } = this, p = m.free ? { x: m.px, z: m.pz, yaw: m.yaw } : place(m.d), across = m.free ? 0 : m.x, yaw = p.yaw - (m.free ? 0 : m.heading);
    at.set(p.x + across * Math.cos(p.yaw), 0, p.z - across * Math.sin(p.yaw));
    if (this.was && this.was.distanceTo(at) > 25) this.reset(); // put somewhere new
    (this.was ||= V(0, 0, 0)).copy(at);
    this.group.visible = true;
    const far = Math.hypot(at.x - eye.position.x, at.z - eye.position.z), close = far < near;
    bike.detail(close); this.figure.detail(close);
    bike.dark.visible = this.figure.dark.visible = far < 130;

    // The bike, as in main.js
    const lifted = !ride.air ? clamp((ride.rel - 0.22) / 0.3, 0, 1) : 0, hung = clamp(body.amount(DRAG, false), 0, 1), side = tricks[DRAG].side, nobody = body.amount(HANDS, false);
    this.counter += (lifted - this.counter) * Math.min(1, dt * 6);
    this.spin -= (ride.rearSpin ?? ride.speed / UNITS) / PHYSICS.wheelRadius * dt;
    this.roll -= (ride.frontSpin ?? ride.speed / UNITS) / PHYSICS.wheelRadius * dt;
    bike.rear.rotation.x = this.spin; bike.front.rotation.x = this.roll;
    const slid = ride.slide * Math.tanh(ride.lean * 8), counter = this.counter;
    const bars = (slid * 1.2 - ride.lean * 0.5 / (1 + ride.speed / 40)) * (1 - counter) + clamp(ride.leanVel * 0.035, -0.2, 0.2) * (1 - counter * 0.5) + 0.82 * Math.tanh(ride.lean * 1.9) * counter + nobody * Math.sin(clock * 6.1) * 0.06;
    bike.turn.rotation.y = bars + (side * 1.12 - bars) * hung;
    bike.rear.position.y = clamp(ride.squat * UNITS, -0.3, 0.5); bike.slider.position.y = ride.dive * UNITS;
    const bend = !m.free && !ride.air && place(m.d + ride.speed * 0.25).bend ? Math.min(0.4, 0.7 * Math.atan(ride.speed ** 2 / (RADIUS * PHYSICS.gravity * UNITS))) : 0;
    this.corner += (bend - this.corner) * Math.min(1, dt * 5);
    let lean = ride.lean - this.corner;
    lean = Math.sign(lean) * (Math.abs(lean) < 0.6 ? Math.abs(lean) : 0.6 + 0.3 * Math.tanh((Math.abs(lean) - 0.6) / 0.3));
    const floor = m.under(PHYSICS.cgAhead * UNITS, spot).h;
    this.pivot += ((ride.air ? 0.5 : ride.height - floor) - this.pivot) * Math.min(1, dt * 10);
    bike.root.matrix.makeRotationY(yaw - slid).setPosition(at.x, 0, at.z)
      .multiply(m1.makeTranslation(0, (ride.height - this.pivot) * UNITS, -PHYSICS.cgAhead * UNITS)).multiply(m2.makeRotationZ(-lean - ride.shake - body.rock)).multiply(m1.makeTranslation(0, this.pivot * UNITS, 0))
      .multiply(m2.makeRotationY(-ride.turn - ride.shake * 0.5)).multiply(m1.makeRotationX(ride.pitch)).multiply(m2.makeTranslation(0, -ride.above * UNITS, ride.ahead * UNITS));
    bike.root.updateMatrixWorld(true);
    const world = bike.root.matrixWorld, high = clamp((ride.height - floor - UP + 0.04) / 6, 0, 1);
    this.blot.matrix.makeRotationY(yaw).setPosition(at.x, floor * UNITS + 0.06, at.z).multiply(m1.makeRotationX(Math.atan(spot.k || 0))).multiply(m2.makeTranslation(0, 0, -PHYSICS.wheelbase * UNITS / 2 * Math.max(0.2, Math.cos(ride.rel))));
    this.blot.material.opacity = 0.6 * (1 - 0.6 * clamp(ride.rel, 0, 1)) * (1 - high);
    this.blot.visible = true;

    // And him on it
    if (dt > 0 || !this.doll) {
      const up = clamp(ride.rel / ride.balance, 0, 1.3), grips = this.shapes.grips.map(g => bike.root.worldToLocal(bike.turn.localToWorld(g.clone())));
      this.sink += (clamp(-ride.legs * 1.6, -0.12, 0.42) - this.sink) * Math.min(1, dt * 22);
      this.slide += (ride.body * 0.5 + up * 0.14 - this.slide) * Math.min(1, dt * 14);
      this.crouch += (0.46 - ride.body * 0.24 - up * 0.18 + ride.speed * 0.0016 - this.crouch) * Math.min(1, dt * 9);
      if (m.thump > 0.5) body.land(Math.min(m.thump, 9));
      const s = Math.sin(yaw), c = Math.cos(yaw), toBike = q.setFromRotationMatrix(world).invert().clone(), way = (x, y, z) => V(x, y, z).applyQuaternion(toBike);
      const road = k => ({ out: way(c * k, 0, -s * k), up: way(0, 1, 0), back: way(s, 0, c), drop: world.elements[13] - m.under(0, spot).h * UNITS });
      const p = body.step({ ride, crouch: this.crouch, slide: this.slide, sink: this.sink, tricks, grips, clock, road, fit }, dt), want = pose(p.hip, p.bend, p.hands, p.feet, p.tip, p.twist, p.knees, p.trunk, p.turn);
      for (const k in want) want[k].applyMatrix4(world);
      let j = want;
      if (close) { // near enough to see him give with the bumps, and his arms swing
        this.doll ||= new Ragdoll(want);
        const slack = ride.air > 0.12 ? 0.5 : 0.14;
        this.loosen += (slack - this.loosen) * Math.min(1, dt * 5);
        this.doll.ride(dt, want, this.loosen, p.free.map(f => 0.55 + f * 0.45), p.arms);
        j = this.doll.now;
      } else this.doll = null;
      const h = body.head, firm = 1 - this.loosen, wrist = V(-s * 0.96, 0.28, -c * 0.96), edge = V(-c, 0, s);
      const hands = p.open.map((open, i) => { this.limp[i] += ((!this.doll || this.doll.grab[i] ? 0 : 1) - this.limp[i]) * Math.min(1, dt * 11); return { open, hang: this.limp[i], flat: p.trunk ? open * open : 0, wrist, edge }; });
      this.figure.draw(this.legs.apart(j, p.free.map(f => 1 - f)), clamp((-ride.pitch * 0.85 + 0.05) * firm + h.pitch, -0.95, 0.6), h.yaw, h.roll, hands, { to: V(-s, 0.05, -c), w: h.hung });
    }
    this.name(far);
  }
  name(far) {
    const { tag, figure } = this;
    tag.visible = far > 9 && far < 170;
    tag.position.copy(figure.bones.head.position).y += 1.15;
    const k = clamp(far / 34, 1, 3.4); // stays readable further off
    tag.scale.set(3.2 * k, 0.8 * k, 1);
    tag.material.opacity = 0.85 * clamp((170 - far) / 50, 0, 1);
  }
  // He has come off: from here on he and his bike only have the motion they had.
  tumble(m, dt, eye, near) {
    const { shapes, bike } = this;
    if (!this.wreck) {
      if (!this.group.visible) return;
      this.doll ||= null;
      if (!this.doll) { this.hide(); return; } // too far off to be worth it
      const { ride } = m, yaw = m.free ? m.yaw : place(m.d).yaw - m.heading, v = V(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(ride.speed).setY(ride.rise * UNITS), side = V(Math.cos(yaw), 0, -Math.sin(yaw));
      const holder = new THREE.Object3D(), turning = side.clone().multiplyScalar(ride.pitchVel).addScaledVector(V(-Math.sin(yaw), 0, -Math.cos(yaw)), (m.id % 2 ? 1 : -1) * 2.4), his = v.clone();
      if (/car/.test(m.fell)) { v.multiplyScalar(-0.1).y += 6; turning.addScaledVector(side, -5); his.multiplyScalar(0.75).y += 13; }
      else if (/Into|Hit/.test(m.fell)) { v.multiplyScalar(-0.25).y += 3; his.multiplyScalar(0.35).y += 7; }
      bike.root.matrixWorld.decompose(holder.position, holder.quaternion, V(1, 1, 1));
      holder.position.copy(bike.root.localToWorld(shapes.middle.clone()));
      const before = V(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(ride.speed).setY(ride.rise * UNITS);
      this.doll.release(his.sub(before));
      this.wreck = { holder, rigid: new Rigid(holder, shapes.hull.map(p => p.clone().sub(shapes.middle)), v, turning, shapes.gyre, 0.6) };
      this.tag.visible = this.blot.visible = false;
    }
    const { holder, rigid } = this.wreck, far = Math.hypot(holder.position.x - eye.position.x, holder.position.z - eye.position.z);
    if (dt > 0) { rigid.step(dt); this.doll.step(dt); }
    bike.root.matrix.compose(holder.position, holder.quaternion, ONE).multiply(m1.makeTranslation(-shapes.middle.x, -shapes.middle.y, -shapes.middle.z));
    bike.root.updateMatrixWorld(true);
    this.figure.draw(this.legs.apart(this.doll.now, LIMP), 0, 0, 0, FLUNG);
    bike.detail(far < near); this.figure.detail(far < near);
  }
}
const spot = {}, FLUNG = [{ open: 0 }, { open: 0 }], LIMP = [1, 1];

// The three who ride with him. bike: which of BIKES. paint: its colour, and in look the colour of what is on his head.
const THREE_OF_THEM = [
  { name: 'Ace', wrap: 1, bike: 0, paint: '#b3121f', look: dressed('Ace') },
  { name: 'Rico', glow: '#19d8ff', bike: 1, paint: '#2a62a8', look: dressed('Rico') },
  { name: 'Jay', wrap: 3, rim: '#c0161e', bike: 0, paint: '#e8e6e1', look: dressed('Jay') },
];
const STEP = 1 / 120;
export const away = (him, m) => him.free ? Math.hypot(m.px - him.px, m.pz - him.pz) : Math.abs(gap(him.d, m.d));
const RIVAL = THREE_OF_THEM.length;
export class Gang {
  // wheelOut(i): one of BIKES, built.
  constructor(scene, clothes, wheelOut, phone) {
    this.riders = [...THREE_OF_THEM, { ...THREE_OF_THEM[0], name: 'Kane' }]; // the last is whoever a mission sets against him
    this.rival = null;
    this.crew = new Crew(this.riders.length);
    this.puppets = this.riders.map(who => new Puppet(scene, clothes, wheelOut(who.bike), who));
    Object.assign(this, { scene, clothes, wheelOut, near: phone ? 48 : 70, spare: 0, others: new Map(), friends: [] });
  }
  // Everything there at once and in sight, so that the graphics chip has it before the first ride; then away again.
  rehearse(on) {
    for (const p of this.puppets) {
      p.group.visible = on;
      p.bike.detail(true); p.figure.detail(true);
      p.bike.far.visible = p.figure.far.visible = on;
    }
  }
  // Everybody beside him. far: only those who are further off than this, or down.
  gather(him, far = 0) {
    this.each((m, i) => {
      if ((i === RIVAL) !== !!this.rival) return;
      if (i === RIVAL && m.race && m.on) return;
      if (far && m.on && !m.down && away(him, m) < far) return;
      m.join(him, true);
      this.puppets[i].reset();
    });
  }
  // Somebody to beat, in place of the crew. who: as above. race: how fast he goes, by how far ahead he is; without it he stays beside him. keen: 0..1
  against(who, him, race, keen = 0) {
    const m = this.crew.mates[RIVAL];
    this.crew.send();
    this.rival = who;
    Object.assign(m, { race: null, keen, gone: 0, was: undefined });
    if (!who) return;
    this.riders[RIVAL] = who;
    this.puppets[RIVAL].change(this.wheelOut(who.bike), who);
    fit(who.bike);
    m.join(him, true);
    if (race) { Object.assign(m, { race, d: him.d, x: him.x > 0 ? 0 : 14 }); m.line = m.x; m.ride = newRide(); m.ride.height += ground(m.d, m.x, {}).h; }
    m.was = m.d;
    this.puppets[RIVAL].reset();
    return m;
  }
  send() { this.crew.send(); for (const p of [...this.puppets, ...this.others.values()]) { p.hide(); p.reset(); } }
  // Each on his own bike's weight and springs.
  each(what) { this.crew.mates.forEach((m, i) => { fit(this.riders[i].bike); what(m, i); }); }
  // him: see crew.js; his motor too. crew: whether they are wanted. friends: whoever else is about (friends.js); each takes the place of one of the crew.
  // Afterwards the physics has to be fitted to his bike again.
  update(dt, him, cars, eye, clock, crew, friends) {
    const n = Math.floor((this.spare = Math.min(this.spare + dt, 0.1)) / STEP), { mates } = this.crew, now = performance.now();
    this.spare -= n * STEP;
    this.friends = friends.slice(0, 7);
    for (const f of this.friends) {
      let p = this.others.get(f.peer);
      fit(f.card.bike);
      f.step(dt, now);
      if (f.free !== him.free) { p?.hide(); continue; }
      if (!p) this.others.set(f.peer, p = new Puppet(this.scene, this.clothes, this.wheelOut(f.card.bike), f.card));
      else if (p.who !== f.card) p.change(this.wheelOut(f.card.bike), f.card);
      p.draw(f, dt, eye, clock, this.near);
    }
    for (const [k, p] of this.others) if (!this.friends.some(f => f.peer === k)) { p.dispose(); this.others.delete(k); }
    const places = crew ? Math.max(0, RIVAL - this.friends.filter(f => f.on && f.free === him.free).length) : 0;
    this.each((m, i) => {
      if (this.rival ? i !== RIVAL : i >= places) { m.on = false; m.down = 0; } else {
        m.thump = 0;
        for (let k = 0; k < n; k++) { this.puppets[i].glide.note(m); m.step(STEP, him, cars, mates, BIKES[this.riders[i].bike].maps[him.motor]); m.thump = Math.max(m.thump, m.ride.landing); }
      }
      const { glide } = this.puppets[i], easy = m.on && !m.down;
      if (easy) glide.to(m, this.spare / STEP); else glide.forget();
      this.puppets[i].draw(m, dt, eye, clock, this.near);
      if (easy) glide.back(m);
    });
  }
  // Has he ridden into one of them? They give way. Returns the side they were on, or 0.
  touch(him, high) {
    for (const m of this.crew.mates) {
      if (!m.on || m.down || Math.abs(m.ride.height * UNITS - high) > 3) continue;
      const s = Math.sin(him.yaw), c = Math.cos(him.yaw), dx = m.px - him.px, dz = m.pz - him.pz;
      const along = him.free ? -dx * s - dz * c : gap(him.d, m.d), aside = him.free ? dx * c - dz * s : m.x - him.x, side = Math.sign(aside) || 1;
      if (Math.abs(along) > 4.6 || Math.abs(aside) > 1.35) continue;
      const by = side * 1.4 - aside;
      if (him.free) { m.px += c * by; m.pz -= s * by; } else m.x += by;
      return side;
    }
    return 0;
  }
  // How many are up on the back wheel with him, near enough to count.
  together(him) { return this.crew.together(him) + this.friends.filter(f => f.lifted && f.free === him.free && away(him, f) < 75).length; }
  // What the drivers have to look out for.
  shown() { return [...this.puppets, ...this.others.values()].map(p => p.group); }
  seen() { return [...this.crew.seen(), ...this.friends.filter(f => f.on && !f.free && f.ride.height * UNITS < 6).map(f => ({ d: f.d + 2.2, x: f.x, v: f.down ? 0 : f.ride.speed, len: 2.8, wide: 0.6, wreck: !!f.down }))]; }
}
