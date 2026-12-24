import * as THREE from 'three';
import { MAPS, COLORS, FENDER, WHEELIE, COMBO, PHYSICS, WHEELBASE, WHEEL_RADIUS, UNITS, mph } from './config.js';
import { newRide, stepRide, turn, fenderWear, BALANCE } from './physics.js';
import { TRICKS, HOLD, GOALS, newScore, stepScore, addMove, multiplier, judge, up, newSwerve, stepSwerve, current, meet } from './score.js';
import { Body, KNOCK } from './rider.js';
import { TOTAL, RADIUS, EDGE, wrap, gap, place, frame, ground, rampNear, locate } from './track.js';
import { RAMPS } from './ramps.js';
import { buildBike, buildRider } from './bike.js';
import { buildWorld, groundShadow } from './world.js';
import { Traffic } from './traffic.js';
import { Fleet } from './vehicles.js';
import { Rigid, Ragdoll } from './bodies.js';
import { startAudio, updateAudio, thud, chime, whoosh, knock, horn, setMuted, pauseAudio } from './audio.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PHONE = matchMedia('(pointer: coarse)').matches;
let touching = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- saved progress
const KEY = 'wheelie-highway';
const save = { cash: 0, best: 0, map: 0, color: 0, maps: [0], colors: [0, 1], fender: 100, traffic: true, muted: false, help: true, learned: false, flipped: false, tricked: false, goals: [], view: 0 };
// Inside the iPhone and iPad app (ios/) this hands saves, vibration and the screen lock to iOS.
const native = window.webkit?.messageHandlers?.game;
try { Object.assign(save, JSON.parse(window.savedGame || localStorage.getItem(KEY)) || {}); } catch {}
const loading = window.loading; // the loading screen, in index.html
const store = () => {
  native?.postMessage({ save: JSON.stringify(save) });
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {}
};

// ---------------------------------------------------------------- scene
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 2600);
const [world, rider] = await Promise.all([buildWorld(renderer, scene, PHONE), buildRider(e => loading.part('rider.glb', e.loaded / 1000))]).catch(e => { loading.fail(); throw e; });
const bike = buildBike();
bike.root.matrixAutoUpdate = false;
scene.add(bike.root, rider.group);
bike.paint.color.set(COLORS[save.color].hex);
const underBike = groundShadow(2.4, 8, 0.6), underWheel = groundShadow(1.1, 2.6, 0.9);
underBike.matrixAutoUpdate = underWheel.matrixAutoUpdate = false;
scene.add(underBike, underWheel);

let ratio = Math.min(devicePixelRatio, PHONE ? 1.6 : 2);
let notch = 0; // how much of the top the phone's camera cut-out takes
let tall = false; // the menu sits below him on a tall screen, and next to him on a wide one; same rule as in index.html
const TALL = matchMedia('(max-aspect-ratio:5/6),(max-aspect-ratio:1/1) and (max-width:600px)');
function resize() {
  const w = innerWidth, h = innerHeight;
  notch = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--t')) || 0;
  tall = TALL.matches;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (!window.game) return;
  aside();
  if (!paused) renderer.render(scene, camera); // resizing wipes the picture, so draw it again at once
}
addEventListener('resize', resize);
resize();

// Phones take the graphics chip away when memory runs short. Usually they give it straight back;
// if not, start over. Progress is already saved.
let lost = false;
$('view').addEventListener('webglcontextlost', () => {
  lost = true;
  if (!window.game) return loading.fail();
  game.halt();
  const wait = () => { if (lost) document.hidden ? setTimeout(wait, 1000) : loading.restart(); };
  setTimeout(wait, 2500);
});
$('view').addEventListener('webglcontextrestored', () => { lost = false; if (window.game) resize(); });

// ---------------------------------------------------------------- game state
let mode = 'menu'; // menu, ride, crash
let paused = false;
let ride = newRide(), score = newScore(), swerve = newSwerve();
const START = 700;
let d = START, x = 7, heading = 0, spin = 0, lean = 0, shake = 0, clock = 0, wear = 0, pace = 1;
const input = { throttle: 0, brake: 0, steer: 0, weight: 0, trick: 0 };

// ---------------------------------------------------------------- traffic
const traffic = new Traffic(PHONE ? 18 : 22), cars = traffic.cars;
const fleet = new Fleet(scene, traffic, PHONE);
const fillTraffic = () => traffic.fill({ d, x, v: 0 });
fillTraffic();

// ---------------------------------------------------------------- sparks and debris
function glowDot() {
  const c = document.createElement('canvas'), g = c.getContext('2d'), f = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  c.width = c.height = 32;
  for (const [t, a] of [[0, 1], [0.3, 0.8], [1, 0]]) f.addColorStop(t, `rgba(255,255,255,${a})`);
  g.fillStyle = f;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
const SPARKS = 160;
const sparkPos = new Float32Array(SPARKS * 3).fill(-99), sparkVel = Array.from({ length: SPARKS }, () => V(0, 0, 0)), sparkLife = new Float32Array(SPARKS);
const sparkGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: '#ff9a3c', map: glowDot(), size: 0.3, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
sparks.frustumCulled = false;
scene.add(sparks);
let nextSpark = 0;
function emit(at, velocity, count, spread) {
  for (let i = 0; i < count; i++) {
    const k = nextSpark = (nextSpark + 1) % SPARKS;
    sparkPos.set([at.x, at.y + 0.1, at.z], k * 3);
    sparkVel[k].set((Math.random() - 0.5) * spread, Math.random() * spread * 0.6, (Math.random() - 0.5) * spread).add(velocity);
    sparkLife[k] = 0.25 + Math.random() * 0.45;
  }
}
function moveSparks(dt) {
  for (let k = 0; k < SPARKS; k++) {
    if (sparkLife[k] <= 0) continue;
    sparkLife[k] -= dt;
    const v = sparkVel[k];
    v.y -= 40 * dt;
    sparkPos[k * 3] += v.x * dt;
    sparkPos[k * 3 + 1] = sparkLife[k] <= 0 ? -99 : Math.max(0.05, sparkPos[k * 3 + 1] + v.y * dt);
    sparkPos[k * 3 + 2] += v.z * dt;
  }
  sparkGeo.attributes.position.needsUpdate = true;
}

// Tyre smoke and dust: soft puffs that grow, drift and fade.
const PUFFS = 70, puffs = Array.from({ length: PUFFS }, () => ({ p: V(0, -99, 0), v: V(0, 0, 0), age: 9, life: 1 }));
const puffGeo = new THREE.BufferGeometry();
for (const [k, n] of [['position', 3], ['look', 2]]) puffGeo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(PUFFS * n), n));
const smoke = new THREE.Points(puffGeo, new THREE.ShaderMaterial({
  uniforms: { high: { value: 800 } }, transparent: true, depthWrite: false,
  vertexShader: 'attribute vec2 look;uniform float high;varying float a;void main(){a=look.y;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(look.x*high*projectionMatrix[1][1]*.5/-m.z,400.);}',
  fragmentShader: 'varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.62,.58,.52,a*pow(max(0.,1.-r),1.6));\n#include <colorspace_fragment>\n}',
}));
smoke.frustumCulled = false;
scene.add(smoke);
let nextPuff = 0, puffDebt = 0;
function puff(at, velocity, amount) {
  for (puffDebt += amount; puffDebt >= 1; puffDebt--) {
    const o = puffs[nextPuff = (nextPuff + 1) % PUFFS];
    o.p.copy(at).add(V((Math.random() - 0.5) * 0.6, 0.2, (Math.random() - 0.5) * 0.6));
    o.v.copy(velocity).add(V((Math.random() - 0.5) * 5, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 5));
    o.age = 0;
    o.life = 0.7 + Math.random() * 0.7;
  }
}
function movePuffs(dt) {
  puffs.forEach((o, i) => {
    o.age += dt;
    o.v.multiplyScalar(Math.exp(-2.4 * dt));
    o.p.addScaledVector(o.v, dt);
    const t = o.age / o.life;
    puffGeo.attributes.position.setXYZ(i, o.p.x, t < 1 ? o.p.y : -99, o.p.z);
    puffGeo.attributes.look.setXY(i, 0.9 + t * 4.5, t < 1 ? 0.3 * (1 - t) : 0);
  });
  puffGeo.attributes.position.needsUpdate = puffGeo.attributes.look.needsUpdate = true;
  smoke.material.uniforms.high.value = renderer.domElement.height;
}
// Wind: faint streaks past the camera, stronger with speed.
const STREAKS = 46, windPos = new Float32Array(STREAKS * 6), windAt = Array.from({ length: STREAKS }, () => ({ a: Math.random() * 6.28, r: 5 + Math.random() * 9, z: -Math.random() * 90 }));
const wind = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(windPos, 3)), new THREE.LineBasicMaterial({ color: '#fff7ef', transparent: true, opacity: 0, depthWrite: false }));
wind.frustumCulled = false;
camera.add(wind);
scene.add(camera);
function blow(dt) {
  const force = calm || mode !== 'ride' ? 0 : clamp((ride.speed - 48) / 70, 0, 1) + kick * 0.3;
  wind.material.opacity += (force * 0.3 - wind.material.opacity) * Math.min(1, dt * 4);
  wind.visible = wind.material.opacity > 0.01;
  if (!wind.visible) return;
  windAt.forEach((o, i) => {
    o.z += ride.speed * 1.5 * dt;
    if (o.z > 0) { o.z = -70 - Math.random() * 30; o.a = Math.random() * 6.28; o.r = 5 + Math.random() * 9; }
    const x = Math.cos(o.a) * o.r * 1.3, y = Math.sin(o.a) * o.r;
    windPos.set([x, y, o.z, x, y, o.z - 2 - ride.speed * 0.045], i * 6);
  });
  wind.geometry.attributes.position.needsUpdate = true;
}
// Black marks left by a sliding rear tyre.
const MARKS = 260;
const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0c0b0b', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), MARKS);
marks.frustumCulled = false;
for (let i = 0; i < MARKS; i++) marks.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, -99, 0));
scene.add(marks);
let nextMark = 0, lastMark = null;
function mark(on) {
  const p = rearSpot(0.04);
  if (!on) { lastMark = null; return; }
  if (!lastMark) { lastMark = p; return; }
  const run = p.clone().sub(lastMark), l = run.length();
  if (l < 0.8) return;
  if (l < 12) {
    marks.setMatrixAt(nextMark = (nextMark + 1) % MARKS, new THREE.Matrix4().compose(lastMark.lerp(p, 0.5), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(run.x, run.z)), V(1, 1, l * 1.03)));
    marks.instanceMatrix.needsUpdate = true;
  }
  lastMark = p;
}

// Everything moving under crash physics.
const loose = new Set();
function tumble(dt) {
  for (const b of loose) {
    b.step(dt);
    if (b.hit > 7) { thud(Math.min(0.6, b.hit / 60), 240, 0.22); if (b.object === bikeHolder) emit(bikeHolder.position.clone().setY(0.2), b.velocity.clone().multiplyScalar(0.7), 12, 14); }
  }
}

// ---------------------------------------------------------------- fender
let looseFender = null;
function snapFender() {
  const f = bike.fender;
  looseFender = f.clone();
  f.matrixWorld.decompose(looseFender.position, looseFender.quaternion, looseFender.scale);
  scene.add(looseFender);
  f.visible = false;
  const tail = bike.fenderTip, old = new Rigid(looseFender, [V(0, 0, 0), tail, V(0.2, tail.y / 2, tail.z / 2), V(-0.2, tail.y / 2, tail.z / 2)], velocity().multiplyScalar(0.7).add(V(0, 9, 0)), V(7, 3, 5), 0.5, 0.4, 0.4);
  loose.add(old);
  setTimeout(() => { loose.delete(old); scene.remove(old.object); }, 7000);
  thud(0.6, 900, 0.25);
  buzz(80);
  toast('Fender snapped', 'hot');
}
bike.fender.visible = save.fender > 0;

const velocity = () => {
  const yaw = place(d).yaw - heading;
  return V(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(ride.speed);
};

// ---------------------------------------------------------------- crash and recovery
let crashTimer = 0, bikeBody, doll, loosen = 0.1;
const bikeHolder = new THREE.Group();
scene.add(bikeHolder);
const MIDDLE = V(0, 0.95, -2.1); // the bike's own centre of mass
const EXTREMES = [[0, -1, 0], [0, -0.7, 0.7], [0, -1, -4.4], [0, -0.7, -5.1], [0, 0, -5.4], [0, 0, 1], [1.15, 2.75, -2.85], [-1.15, 2.75, -2.85], [0.55, 0.1, -1.55], [-0.55, 0.1, -1.55], [0, 2, 1], [0, 2.1, -0.4], [0, 2.6, -3.3], [0.4, 1.6, -2.4], [-0.4, 1.6, -2.4], [0.2, 1.8, -4.9], [-0.2, 1.8, -4.9]].map(p => V(...p).sub(MIDDLE));
function crash(message) {
  if (mode !== 'ride') return;
  mode = 'crash';
  crashTimer = 3;
  if (!calm) pace = 0.3; // the hit in slow motion
  const lost = Math.floor(score.cash);
  toast(lost ? `${message}. Lost $${lost}` : message, 'hot');
  score = newScore();
  swerve = newSwerve();
  tricks.forEach(k => { k.on = false; });
  const v = velocity(), side = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), place(d).yaw - heading - ride.turn), car = message === 'Hit a car', wall = message === 'Into the barrier';
  // Both bodies start with exactly the motion the ride had; the crash does the rest.
  const turning = side.clone().multiplyScalar(ride.pitchVel).setY(-ride.turnVel), riderV = v.clone().setY(ride.rise * UNITS), bikeV = riderV.clone(), centre = bike.root.localToWorld(MIDDLE.clone());
  const before = riderV.clone();
  if (car) { bikeV.multiplyScalar(-0.15).y += 6; turning.addScaledVector(side, -5).y += 3; riderV.multiplyScalar(0.8).y += 17; }
  if (wall) { const out = side.clone().multiplyScalar(Math.sign(x)); bikeV.addScaledVector(out, -1.35 * bikeV.dot(out)); turning.addScaledVector(v.clone().normalize(), Math.sign(x) * 5); riderV.y += 8; }
  if (ride.endo) riderV.y += 4;
  // No crash is perfectly straight.
  turning.addScaledVector(v.lengthSq() ? v.clone().normalize() : V(0, 0, -1), (Math.random() < 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.6)).y += (Math.random() - 0.5) * 2;
  bikeHolder.position.copy(centre);
  bikeHolder.quaternion.setFromRotationMatrix(bike.root.matrixWorld);
  bikeHolder.updateMatrixWorld(true);
  bike.root.matrixAutoUpdate = true;
  bike.root.matrix.decompose(bike.root.position, bike.root.quaternion, bike.root.scale);
  bikeHolder.attach(bike.root);
  bikeBody = new Rigid(bikeHolder, EXTREMES, bikeV, turning.clone(), 1.45, 0.6);
  doll.release(riderV.sub(before)); // he keeps every bit of motion he had
  loose.add(bikeBody).add(doll);
  emit(centre, v.clone().multiplyScalar(0.4), 60, 22);
  shake = 1;
  buzz([90, 40, 140]);
  thud(0.9, 220, 0.6);
}
function recover() {
  loose.delete(bikeBody);
  loose.delete(doll);
  bike.root.matrixAutoUpdate = false;
  scene.add(bike.root);
  ride = newRide();
  body = new Body();
  loosen = 0.1;
  camLift = cine = 0;
  heading = lean = 0;
  x = 7;
  // Whoever stopped right where he gets back on is moved along; the rest wait for him to go.
  for (const c of cars) if (c.on && Math.abs(c.x - x) < c.wide + 3 && Math.abs(gap(d, c.d)) < c.len + 45) traffic.send(c, { d, x, v: 60 });
  mode = 'ride';
}

// ---------------------------------------------------------------- input
const keys = {}, touch = { throttle: 0, brake: 0, steer: 0, weight: 0, tricks: [0, 0, 0] };
const TRICK_KEYS = ['KeyJ', 'KeyK', 'KeyL'];
addEventListener('keydown', e => {
  if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter') && page) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && !paused) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'KeyC') look((view + 1) % (EYES + 1));
  if (e.code === 'KeyV') look();
  if (e.code === 'KeyM') mute();
  if (e.code === 'KeyG' || e.code === 'Escape') {
    if (page === 'about') show('settings');
    else if (page && page !== 'title' && page !== 'pause') show(home());
    else if (mode === 'menu') { if (e.code === 'KeyG') show('garage'); } else pause(!paused);
  }
  if (e.code === 'Enter' && page === 'title' && ready) begin();
  hurry();
});
addEventListener('keyup', e => { keys[e.code] = false; });
const release = () => { for (const k in keys) keys[k] = false; sticks.forEach(stop => stop()); };
addEventListener('blur', release);
// A call or an app switch pauses the ride instead of crashing it.
document.addEventListener('visibilitychange', () => {
  release();
  if (document.hidden && mode !== 'menu' && !paused) pause(true);
  else pauseAudio(document.hidden || paused);
  if (!document.hidden && mode !== 'menu') stayAwake();
});
const stayAwake = () => { try { navigator.wakeLock?.request('screen').catch(() => {}); } catch {} };

// Left thumb: a joystick that appears where the thumb lands. Sideways steers, back lifts the front,
// forward drops it, and hard forward brakes. Slide too far and it follows, so turning back is instant.
const buzz = pattern => {
  if (!touching) return;
  if (native) native.postMessage({ buzz: [pattern].flat() });
  else try { navigator.vibrate?.(pattern); } catch {}
};
const curve = (t, dead) => Math.sign(t) * clamp((Math.abs(t) - dead) / (0.86 - dead), 0, 1);
function joystick() {
  const zone = $('steer'), base = zone.querySelector('.stick'), knob = $('knob');
  let id = null, x0 = 0, y0 = 0;
  const move = (px, py) => {
    const reach = base.offsetWidth * 0.36;
    let dx = px - x0, dy = py - y0;
    const far = Math.hypot(dx, dy);
    if (far > reach) { const over = 1 - reach / far; x0 += dx * over; y0 += dy * over; dx *= reach / far; dy *= reach / far; }
    const r = zone.getBoundingClientRect();
    base.style.transform = `translate(${x0 - r.left - base.offsetWidth / 2}px,${y0 - r.top - base.offsetHeight / 2}px)`;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const sx = dx / reach, sy = dy / reach;
    // Pulling mostly back shouldn't steer, and steering hard shouldn't tip him.
    const s = curve(sx, 0.1 + Math.abs(sy) * 0.16);
    touch.steer = s * (0.45 + 0.55 * Math.abs(s)); // gentle near the middle
    touch.weight = curve(sy, 0.16 + Math.abs(sx) * 0.12);
    touch.brake = sy < -0.88 ? 1 : 0;
  };
  zone.addEventListener('pointerdown', e => {
    if (id !== null) return;
    e.preventDefault();
    hurry();
    id = e.pointerId;
    try { zone.setPointerCapture(id); } catch {}
    x0 = e.clientX; y0 = e.clientY;
    base.classList.add('on');
    move(x0, y0);
  });
  zone.addEventListener('pointermove', e => { if (e.pointerId === id) move(e.clientX, e.clientY); });
  const stop = e => {
    if (e && e.pointerId !== id) return;
    id = null;
    base.removeAttribute('style');
    knob.removeAttribute('style');
    base.classList.remove('on');
    touch.steer = touch.weight = touch.brake = 0;
  };
  zone.addEventListener('pointerup', stop);
  zone.addEventListener('pointercancel', stop);
  return () => stop();
}
// Right thumb: anywhere is gas. Slide on to a trick (or tap it) and the gas stays on.
function buttons() {
  const zone = $('gas'), thumbs = new Map(), circles = [...zone.querySelectorAll('.trick')];
  const read = () => {
    touch.throttle = thumbs.size ? 1 : 0;
    const on = [0, 0, 0];
    for (const p of thumbs.values()) {
      let best = -1, near = circles[0].offsetWidth * 0.66;
      circles.forEach((c, i) => { const r = c.getBoundingClientRect(), away = Math.hypot(p.x - r.left - r.width / 2, p.y - r.top - r.height / 2); if (away < near) { near = away; best = i; } });
      if (best >= 0) on[best] = 1;
    }
    circles.forEach((c, i) => { if (on[i] && !touch.tricks[i]) buzz(10); c.classList.toggle('on', !!on[i]); });
    touch.tricks = on;
    $('go').classList.toggle('on', thumbs.size > 0);
  };
  zone.addEventListener('pointerdown', e => {
    e.preventDefault();
    hurry();
    try { zone.setPointerCapture(e.pointerId); } catch {}
    thumbs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    read();
  });
  zone.addEventListener('pointermove', e => { if (thumbs.has(e.pointerId)) { thumbs.set(e.pointerId, { x: e.clientX, y: e.clientY }); read(); } });
  const stop = e => { if (thumbs.delete(e.pointerId)) read(); };
  zone.addEventListener('pointerup', stop);
  zone.addEventListener('pointercancel', stop);
  return () => { thumbs.clear(); read(); };
}
const hurry = () => { if (mode === 'crash' && crashTimer < 2) crashTimer = 0; }; // any press gets him straight back up
addEventListener('contextmenu', e => { if (touching) e.preventDefault(); });
const sticks = [joystick(), buttons()];
const showTouch = () => { touching = true; document.body.classList.add('touch'); };
if (PHONE) showTouch();
addEventListener('touchstart', showTouch, { once: true, passive: true });

function readInput(dt) {
  const on = (...c) => c.some(k => keys[k]) ? 1 : 0;
  let gas = Math.max(on('KeyW', 'ArrowUp'), touch.throttle), stop = Math.max(on('KeyS', 'ArrowDown'), touch.brake);
  let steer = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + touch.steer;
  let weight = on('Space') - on('ShiftLeft', 'ShiftRight') + touch.weight;
  const held = TRICK_KEYS.map((k, i) => on(k) || touch.tricks[i]);
  let pads = [];
  try { pads = navigator.getGamepads?.() || []; } catch {}
  for (const p of pads) {
    if (!p || p.mapping !== 'standard') continue;
    gas = Math.max(gas, p.buttons[7].value);
    stop = Math.max(stop, p.buttons[6].value);
    steer += curve(p.axes[0], 0.14);
    weight += curve(p.axes[1], 0.18);
    [2, 3, 1].forEach((b, i) => { held[i] ||= p.buttons[b].pressed; });
  }
  const ease = k => 1 - Math.exp(-k * dt);
  input.throttle += (gas * (1 - stop) - input.throttle) * ease(12);
  input.brake += (stop - input.brake) * ease(12);
  input.steer += (clamp(steer, -1, 1) - input.steer) * ease(14);
  input.weight += (clamp(weight, -1, 1) - input.weight) * ease(18);
  tricks.forEach((k, i) => { k.held = !!held[i]; });
}

// ---------------------------------------------------------------- tricks
const tricks = TRICKS.map((_, i) => ({ i, on: false, held: false, air: false, t: 0, side: 1, paid: false, knocks: 0 }));
let landedTricks = new Set();
function doTricks(dt) {
  const lifted = up(ride, score) && !ride.air;
  // In the air a trick needs time to get back on the pegs; with riding help he sees to that himself.
  const flying = ride.air > 0.18, room = ride.left > (save.help ? 0.42 : 0.05);
  // One leg and one hand go together on the ground. Otherwise the last one pressed wins.
  for (const k of tricks) {
    const can = flying ? room : !ride.air && ride.speed > 8;
    if (k.on && (!k.held || !can || k.air !== flying)) {
      k.on = false;
    }
    if (!k.held) k.spent = false;
    if (k.on || k.spent || !k.held || !can) continue;
    for (const o of tricks) if (o !== k && o.on && (flying || k.i === 0 || o.i === 0)) { o.on = false; o.spent = true; }
    Object.assign(k, { on: true, air: flying, t: 0, side: -k.side, paid: false, knocks: 0 });
    whoosh(0.25, 700);
  }
  let paying = 0;
  for (const k of tricks) {
    if (!k.on) continue;
    const before = k.t, { name } = TRICKS[k.i][k.air ? 'air' : 'ground'];
    k.t += dt;
    if (!k.air && !lifted) continue; // on two wheels it is only practice
    if (!k.paid && k.t > HOLD) {
      k.paid = true;
      move(name, k.air ? 45 : 18);
      if (k.air) landedTricks.add(name);
      if (!save.tricked) { save.tricked = true; store(); }
    }
    if (k.air) continue;
    if (k.paid) paying++;
    if (k.i === 0) {
      if (Math.floor(k.t * KNOCK) > Math.floor(before * KNOCK)) { // the moment they meet
        knock(++k.knocks); buzz(9);
        score.cash += COMBO.knock * multiplier(score);
        if (k.knocks > 1) label(`${name} x${k.knocks}`);
        goal('knocks', k.knocks);
      }
    } else if (k.paid) goal(name, k.t);
  }
  input.trick = Math.min(1, paying);
  return paying;
}
// Scores a move, and shows and sounds it.
function move(name, cash, times = '') {
  const worth = addMove(score, name, cash), m = multiplier(score);
  label(name + times, worth);
  const scale = [0, 2, 4, 7, 9], n = Math.min(m - 1, 14), f = 392 * 2 ** ((scale[n % 5] + 12 * Math.floor(n / 5)) / 12);
  chime([f, f * 1.5]);
  goal('mult', m);
  return worth;
}
function goal(on, value) {
  if (!save.learned) return;
  for (const g of meet(save.goals, on, value)) {
    save.cash += g.pay;
    store();
    setTimeout(() => { toast(`${g.text}: done  +$${g.pay}`, 'good', 2600); chime([523, 659, 784, 1047, 1319]); }, 500);
    setTimeout(nextGoal, 4200);
  }
}
const nextGoal = () => { const i = current(save.goals)[0]; if (i !== undefined && mode === 'ride' && save.learned && !toastUp) toast(`Goal: ${GOALS[i].text}`, 'plain', 2600); };

// ---------------------------------------------------------------- one fixed step of riding
const STEP = 1 / 120;
const ramps = RAMPS, under = {}, under2 = {};
function step() {
  const near = rampNear(d, x, 420);
  stepRide(ride, input, MAPS[save.map], save.fender, STEP, save.help, near ? (u, o) => ground(d + u * UNITS, x, o) : undefined);
  if (!ride.air) {
    heading = turn(ride, heading, STEP);
    // Riding help eases off towards the barrier, so a hard swerve ends beside it and not in it.
    const out = Math.sign(heading), room = EDGE - 0.6 - x * out;
    if (save.help && heading) heading = out * Math.min(Math.abs(heading), Math.asin(clamp(Math.max(0, room) * 5.5 / Math.max(ride.speed, 1), 0, 1)));
  }
  const bend = place(d).bend;
  d = wrap(d + ride.speed * Math.cos(heading) * STEP * (bend ? RADIUS / (RADIUS + x) : 1));
  const beside = x;
  x += ride.speed * Math.sin(heading) * STEP;
  // Lines itself up with a ramp just ahead, unless you steer away from it.
  const next = save.help && save.learned && !ride.air && ramps.find(r => { const a = gap(d, r.d); return a > -r.kind.whole * 3 && a < 130 && Math.abs(x - r.x) < 6.8; });
  if (next && Math.abs(input.steer) < 0.2) x += clamp(next.x - x, -3, 3) * 2.6 * STEP;
  // Riding into the side of a ramp.
  if (Math.abs(x - beside) > 1e-5) {
    const at = d + PHYSICS.cgAhead * UNITS, foot = ride.height - 1.05;
    if (ground(at, x, under).h > Math.max(foot + 0.4, ground(at, beside, under2).h + 0.3)) {
      x = beside; heading *= -0.3; ride.speed *= 0.96; shake = Math.max(shake, 0.25); thud(0.35, 500, 0.18);
    }
  }

  if (Math.abs(x) > EDGE) {
    const into = ride.speed * Math.sin(heading) * Math.sign(x);
    x = Math.sign(x) * EDGE;
    if (into > 24) return crash('Into the barrier');
    if (into > 1) { heading *= -0.25; ride.speed *= 0.94; shake = Math.max(shake, 0.25); thud(0.35, 700, 0.18); emit(axle(1.2), velocity().multiplyScalar(0.5), 14, 12); }
  }

  if (ride.scraping && ride.speed > 3) {
    wear += fenderWear(ride, STEP);
    if (wear >= 1) {
      save.fender = Math.max(0, save.fender - 1);
      wear -= 1;
      if (save.fender % 4 === 0) buzz(12);
      if (!save.fender) { snapFender(); store(); }
    }
  }
  if (ride.landing > 0.5) {
    const hard = Math.min(ride.landing, 9);
    shake = Math.max(shake, Math.min(0.9, hard * 0.12)); thud(Math.min(0.7, hard * 0.16), 180, 0.22 + hard * 0.02); buzz(25);
    loosen = Math.max(loosen, Math.min(0.8, hard * 0.1)); // the blow goes through him
    body.land(hard);
    sway += (Math.random() < 0.5 ? -1 : 1) * hard * 0.16;
    if (hard > 2) puff(rearSpot(), velocity().multiplyScalar(0.4), 10);
  }
  if (ride.looped) return crash('Looped out');
  if (ride.endo) return crash('Over the bars');
  if (ride.crashed) return crash(ride.crashed);
  if (!ride.air && wasAir > 0.3 && tricks.some(k => body.amount(k.i, true) > 0.55)) return crash('Landed mid-trick');
  if (ride.trick) {
    const { cash, name } = judge(ride.trick), { clean, flips, spins } = ride.trick;
    if (flips) { save.flipped = true; store(); }
    if (cash > 5) {
      if (clean) ride.speed = Math.max(ride.speed, Math.min(MAPS[save.map].top * 0.85, ride.speed + WHEELIE.boost * (1 + Math.abs(flips))));
      if (name) move(name, cash, clean ? ' to wheelie' : ''); else if (score.active) { score.cash += cash; score.down = 0; }
      if (clean && name && !calm) kick = 1;
    }
    goal('flips', flips);
    goal('front', -flips);
    goal('spins', spins);
    for (const n of landedTricks) goal(n, 1);
  }
  if (!ride.air && wasAir) landedTricks.clear();
  wasAir = ride.air;

  const paying = doTricks(STEP);
  if (stepSwerve(swerve, ride, STEP)) {
    whoosh(0.5, 520 + Math.min(swerve.row, 8) * 60);
    if (up(ride, score)) { move('Swerve', COMBO.swerve + swerve.row * 2, swerve.row > 1 ? ` x${swerve.row}` : ''); goal('swerves', swerve.row); }
  }
  if (!up(ride, score)) swerve.row = 0;
  if (score.time) goal('wheelie', score.time);
  goal('mult', multiplier(score));
  const done = stepScore(score, ride, STEP, paying);
  if (done) {
    const record = done.longest > save.best;
    save.cash += done.cash;
    if (record) save.best = done.longest;
    toast(`${record ? `New best ${done.longest.toFixed(1)}s` : done.count > 1 ? `x${done.mult} combo` : 'Landed'}  +$${done.cash.toLocaleString('en-US')}`, 'good');
    chime(record ? [523, 659, 784, 1047] : [523, 784]);
    goal('bank', done.cash);
    store();
  }
}
let wasAir = 0, kick = 0;
// Where the rear tyre touches (or would): it swings round the centre of mass as the bike turns over.
const reach = () => {
  const ahead = PHYSICS.cgAhead - PHYSICS.riderShift * ride.body;
  return (PHYSICS.cgAhead - ahead * Math.cos(ride.pitch) + PHYSICS.cgAbove * Math.sin(ride.pitch)) * UNITS;
};
const rearSpot = (y = 0) => { const at = d + reach() * Math.cos(heading), p = place(at), side = x + reach() * Math.sin(heading); return V(p.x + side * Math.cos(p.yaw), y + ground(at, side, under).h * UNITS, p.z - side * Math.sin(p.yaw)); };
const axle = (y = 0) => { const p = place(d); return V(p.x + x * Math.cos(p.yaw), y, p.z - x * Math.sin(p.yaw)); };

function drive(dt) {
  const show = save.traffic && save.learned; // an empty road until the first wheelie is learned
  if (show) {
    // What the other drivers see: the bike, or after a crash whatever is lying in the road.
    const seen = [];
    if (mode !== 'crash') { if (!ride.air || ride.height * UNITS < 5) seen.push({ d: wrap(d + WHEELBASE / 2), x, v: ride.speed, len: 2.8, wide: 0.6 }); }
    else for (const p of [bikeHolder.position, doll.now.pelvis]) { const at = locate(p.x, p.z); seen.push({ ...at, v: 0, len: 3, wide: 1.6, wreck: true }); }
    traffic.step(dt, { d, x, v: ride.speed }, seen);
    for (const e of traffic.events) horn(e.car.dir < 0, clamp(1.5 - Math.abs(gap(d, e.car.d)) / 130, 0, 1) * (e.hard ? 1.3 : 0.9), e.car.heavy, e.hard ? 0.8 : 0.3);
    traffic.events.length = 0;
  }
  fleet.draw(dt, d, show);
  if (!show || mode !== 'ride') return;
  for (const car of cars) {
    if (!car.on) continue;
    const ahead = gap(d, car.d), along = Math.abs(ahead - WHEELBASE / 2);
    if (along > car.len + 30) { car.passed = car.passed && along < 200; continue; }
    const dx = Math.abs(x - traffic.middle(car, -car.dir * ahead)), beside = dx < car.wide + 0.55 && along < car.len + 2.2;
    const clear = ride.air && (ride.height - 1) * UNITS > car.tall + 0.2; // over the roof
    if (beside && !clear) { car.hit = 4; crash('Hit a car'); return; }
    if (car.passed) continue;
    const rush = Math.abs(ride.speed - car.dir * car.v), space = dx - car.wide;
    if (beside) { car.passed = true; move('Over a car', COMBO.jumpCar); goal('over', 1); }
    else if (along < car.len + 1) {
      car.passed = true;
      if (space < 24 && rush > 8) whoosh(clamp(rush / 110, 0.15, 0.9) * clamp(1.25 - space / 22, 0.12, 1) * (car.heavy ? 1.3 : 1), (car.dir < 0 ? 900 : 600) * (car.heavy ? 0.6 : 1));
      if (space > 6 || ride.air || rush < 10) continue;
      if (space < 3 && car.dir > 0 && Math.random() < 0.4) car.tap = 0.5; // he made them jump
      if (ride.speed < 30 || (!score.active && ride.speed < 50)) continue;
      const near = space < 2.4;
      if (near && Math.random() < 0.6) horn(car.dir < 0, 1, car.heavy);
      move(near ? 'Inches away' : 'Close pass', near ? COMBO.inches : COMBO.close);
      goal('close', (score.tally['Close pass'] || 0) + (score.tally['Inches away'] || 0));
    }
  }
}

// ---------------------------------------------------------------- drawing the bike and rider
const tmp = new THREE.Matrix4(), tmp2 = new THREE.Matrix4();
let corner = 0, counter = 0, body = new Body(), crouch = 0.45, slide = 0, frontSpin = 0, frontRoll = 0, sink = 0, sway = 0, tilt = 0, pivot = 1.24;
const toWorld = new THREE.Matrix4();
function drawBike(dt) {
  const roll = ride.speed / WHEEL_RADIUS;
  // The rear overspins when it breaks loose and stops when locked; the front coasts in the air.
  spin -= roll * (1 + ride.slip * 0.8) * (1 - ride.skid) * dt;
  frontRoll += (roll - frontRoll) * (ride.front ? 1 : Math.min(1, dt * 0.25));
  frontSpin -= frontRoll * dt;
  bike.rear.rotation.x = spin;
  bike.front.rotation.x = frontSpin;
  // Steers into the lean, less the faster it goes.
  // On the back wheel the bike still leans into the swerve and tracks under him, but the front
  // wheel and bars, up in the air, turn the other way.
  const lifted = mode === 'ride' && !ride.air ? clamp((ride.rel - 0.22) / 0.3, 0, 1) : 0;
  counter += (lifted - counter) * Math.min(1, dt * 6);
  bike.turn.rotation.y = -ride.lean * 0.5 / (1 + ride.speed / 40) * (1 - counter) + clamp(ride.leanVel * 0.035, -0.2, 0.2) * (1 - counter * 0.5) + 0.82 * Math.tanh(ride.lean * 1.9) * counter; // and the other way first
  bike.suspend(ride.squat * UNITS, ride.dive * UNITS);
  const wobble = ride.scraping && mode === 'ride' ? 0.07 + Math.sin(clock * 70) * 0.04 : 0;
  // Bent by past damage, and pushed up further by whatever the road demands right now.
  let fold = (1 - save.fender / 100) * 0.62 + wobble;
  const tail = V(0, 0, 0);
  for (let i = 0; i < 24 && !ride.air; i++, fold += 0.04) {
    tail.copy(bike.fenderTip).applyAxisAngle(V(1, 0, 0), -fold).add(bike.fender.position).applyAxisAngle(V(1, 0, 0), ride.rel);
    if (tail.y > -WHEEL_RADIUS) break;
  }
  bike.fender.rotation.x = -fold;

  if (mode !== 'crash') {
    // Curves get a natural lean of their own; the first half circle turns left, as does the second.
    const bend = !ride.air && place(d + ride.speed * 0.25).bend ? Math.min(0.4, 0.7 * Math.atan(ride.speed ** 2 / (RADIUS * PHYSICS.gravity * UNITS))) : 0;
    corner += (bend - corner) * Math.min(1, dt * 5);
    lean = ride.lean - corner;
    lean = Math.sign(lean) * (Math.abs(lean) < 0.6 ? Math.abs(lean) : 0.6 + 0.3 * Math.tanh((Math.abs(lean) - 0.6) / 0.3)); // never flat on the road
    // A hard landing sets it weaving, and it shakes itself straight.
    sway += (-tilt * 90 - sway * 3.4) * dt;
    tilt += sway * dt;
    // Everything turns about the centre of mass; the lean, on the road, about the tyres.
    const at = d + PHYSICS.cgAhead * UNITS, floor = ground(at, x, under).h, ahead = PHYSICS.cgAhead - PHYSICS.riderShift * ride.body;
    pivot += ((ride.air ? 0.5 : ride.height - floor) - pivot) * Math.min(1, dt * 10);
    const low = (ride.height - pivot) * UNITS;
    frame(d, x, 0, -heading, bike.root.matrix);
    bike.root.matrix.multiply(tmp2.makeTranslation(0, low, -PHYSICS.cgAhead * UNITS)).multiply(tmp.makeRotationZ(-lean - tilt - body.rock)).multiply(tmp2.makeTranslation(0, pivot * UNITS, 0))
      .multiply(tmp.makeRotationY(-ride.turn - tilt * 0.5)).multiply(tmp.makeRotationX(ride.pitch)).multiply(tmp2.makeTranslation(0, -PHYSICS.cgAbove * UNITS, ahead * UNITS));
  }
  bike.root.updateMatrixWorld(true);

  // Rider: sits back in a wheelie, tucks forward under power. That is only where he is trying
  // to be: he is a ragdoll holding on to the bars, so bumps, landings and flips throw him about.
  const high = clamp(ride.rel / BALANCE, 0, 1.3);
  sink += (clamp((ride.squat + ride.dive) * 1.1, -0.1, 0.4) - sink) * Math.min(1, dt * 14); // legs soak up bumps
  slide += (input.weight * 0.22 + high * 0.18 - slide) * Math.min(1, dt * 8);
  const tall = view === EYES ? 0.42 * clamp(1 - high, 0, 1) : 0; // sits up so the bars come into view
  crouch += (0.5 - tall - input.weight * 0.2 - high * 0.2 + ride.speed * 0.0016 - crouch) * Math.min(1, dt * 8);
  if (mode === 'crash') {
    rider.draw(doll.now);
  } else if (dt > 0 || !doll) {
    const grips = bike.grips.map(g => bike.root.worldToLocal(g.getWorldPosition(V(0, 0, 0))));
    const p = body.step({ ride, crouch, slide, sink, tricks, grips, clock }, dt), want = rider.pose(p.hip, p.bend, p.hands, p.feet, p.tip, p.twist, p.knees);
    for (const k in want) want[k].applyMatrix4(bike.root.matrixWorld);
    headAim.copy(want.head);
    doll ||= new Ragdoll(want);
    const whirl = Math.abs(ride.pitchVel) + Math.abs(ride.turnVel), big = ride.air > 0.12 && ride.left > 0.35;
    const slack = big ? clamp(0.45 + whirl * 0.06, 0, 0.95) : 0.1 + 0.08 * Math.min(1, high) + Math.min(0.2, ride.slip * 0.4);
    loosen += (slack - loosen) * Math.min(1, dt * (slack > loosen ? 9 : 3.2));
    // Seen from inside he holds on tighter, or his own chest would fill the view.
    doll.ride(dt, want, view === EYES ? loosen * 0.25 : loosen, view < EYES && big && whirl > 2.6 && body.most < 0.3 ? [0, 0] : p.free.map(f => 0.55 + f * 0.45));
    // Keeps him on top of the bike, not in it.
    toWorld.copy(bike.root.matrixWorld).invert();
    for (const [k, least] of [['pelvis', 1.95], ['neck', 2.5], ['head', 2.8], ['kneeR', 0.6], ['kneeL', 0.6]]) {
      if (k[0] === 'k' && body.most > 0.3) continue; // tricks know where the legs go
      const p = doll.now[k].clone().applyMatrix4(toWorld), knee = k[0] === 'k', s = k.endsWith('L') ? -1 : 1;
      if (p.z < 1.2 && p.z > -4.6 && p.y > -0.6 && (knee ? p.x * s < 0.42 && p.y < 2.3 : p.y < least)) {
        if (knee) p.x = 0.42 * s; else p.y = least;
        doll.shift(k, p.applyMatrix4(bike.root.matrixWorld).sub(doll.now[k]));
      }
    }
    const h = body.head, firm = 1 - loosen;
    rider.draw(doll.now, clamp((-ride.pitch * 0.85 + 0.05) * firm + h.pitch, -0.95, 0.6), h.yaw, h.roll);
  }
  if (ride.scraping && mode === 'ride' && ride.speed > 3) {
    emit(bike.fender.localToWorld(bike.fenderTip.clone()).setY(0.1), velocity().multiplyScalar(0.55), 3, 10);
  }
  const sliding = mode === 'ride' && ride.speed > 3 ? Math.max(ride.slip, ride.skid * 0.8) : 0;
  if (sliding > 0.12) puff(rearSpot(), velocity().multiplyScalar(0.25), sliding * 60 * dt);
  mark(sliding > 0.2);
  // Soft shadows: under the frame, fading as the front climbs, and under the rear tyre.
  underBike.visible = underWheel.visible = mode !== 'crash';
  if (underBike.visible) {
    const at = d + reach() * Math.cos(heading), side = x + reach() * Math.sin(heading), spot = ground(at, side, under), high = clamp((ride.height - spot.h - 1.2) / 6, 0, 1);
    frame(at, side, spot.h * UNITS + 0.06, -heading, underWheel.matrix).multiply(tmp.makeRotationX(Math.atan(spot.k)));
    underBike.matrix.copy(underWheel.matrix).multiply(tmp.makeTranslation(0, 0, -WHEELBASE / 2 * Math.max(0.2, Math.cos(ride.rel))));
    underBike.material.opacity = 0.6 * (1 - 0.6 * clamp(ride.rel, 0, 1)) * (1 - high);
    underWheel.material.opacity = 0.9 * (1 - Math.min(1, high * 5));
  }
}

// ---------------------------------------------------------------- camera
const VIEWS = [
  { from: [0.5, 4.5, 9.9], to: [0, 3.2, -7] },
  { from: [3.4, 1.5, 8.5], to: [-0.4, 3.9, -3] },
  { from: [13.5, 2.8, -2.6], to: [0, 2.7, -1.8] },
];
const SHOW = { from: [4.1, 3.1, 7.4], to: [-0.6, 3.6, -4.5] }; // drops in closer while he is doing a trick
const SIDE = { from: [10.5, 1.2, 9.5], to: [0, 4.6, -2.2] }; // swings round to show off a big jump
const EYES = VIEWS.length, NAMES = ['Behind', 'Low', 'Side', 'First person'];
let view = clamp(save.view | 0, 0, EYES), outside = view < EYES ? view : 0; // the last view from outside, to go back to
function look(to = view === EYES ? outside : EYES) {
  if (to < EYES) outside = to;
  view = save.view = to;
  store();
  $('eyes').setAttribute('aria-pressed', view === EYES);
}
// First person: the camera rides where his eyes are. He looks where he is going, so the horizon
// stays put through a wheelie, but a flip takes the view right round with it.
const seat = V(0, 4, -1.8), spot = V(0, 0, 0), headAim = V(0, 0, 0), turnBy = new THREE.Quaternion();
let level = 0, glance = 0, bank = 0, seated = false;
function placeEyes(dt, narrow) {
  // Mostly where he means to hold his head, so a hard knock jolts the view without throwing it.
  spot.copy(doll.now.head).lerp(headAim, 0.68).applyMatrix4(toWorld.copy(bike.root.matrixWorld).invert());
  if (seated) seat.lerp(spot, Math.min(1, dt * 16)); else { seat.copy(spot); level = ride.rel; glance = heading; bank = ride.lean; }
  seated = true;
  const flying = ride.air > 0.1;
  if (!flying) level += (Math.min(ride.rel * 0.96, 0.95) - level) * Math.min(1, dt * 9); // his neck makes up for the bike's angle
  else if (calm) level = ride.pitch;
  glance += (heading * 0.75 - glance) * Math.min(1, dt * 7);
  bank += (ride.lean * (calm ? 0 : 0.42) - bank) * Math.min(1, dt * 7);
  const pitch = ride.pitch - level - 0.16 - 0.27 * clamp(1 - level / 0.6, 0, 1) - (flying ? 0 : ride.slope * 0.35);
  frame(d, x, 0, -glance - (calm ? 0 : ride.turn), tmp);
  camera.quaternion.setFromRotationMatrix(tmp).multiply(turnBy.setFromAxisAngle(V(0, 0, 1), -bank)).multiply(turnBy.setFromAxisAngle(V(1, 0, 0), pitch));
  camera.position.copy(seat).applyMatrix4(bike.root.matrixWorld).add(V(0, 0.22, -0.12 + 0.3 * clamp(1 - level / 0.6, 0, 1)).applyQuaternion(camera.quaternion));
  if (shake > 0.01 && !calm) camera.position.y += Math.sin(clock * 93) * shake * 0.07;
  shake *= Math.exp(-6 * dt);
  kick *= Math.exp(-4 * dt);
  camera.near = 0.14;
  camera.fov = 74 + narrow * 16 + (calm ? 0 : ride.speed * 0.1 + kick * 6);
  camera.updateProjectionMatrix();
}
let camHeading = 0, camX = x, camUp = 0, crashRise = 5, camLift = 0, cine = 0, close = 0, roll = 0, push = 0, clear = 1;
const eye = V(0, 0, 0), aim = V(0, 0, 0);
function placeCamera(dt) {
  const narrow = clamp(1.25 - camera.aspect, 0, 0.75), inside = view === EYES && mode === 'ride' && !showroom; // a crash is watched from outside
  rider.showHead(!inside);
  if (inside) { camX = x; camHeading = heading * 0.4; roll = cine = close = 0; crashRise = 6; return placeEyes(dt, narrow); }
  seated = false;
  camera.near = 0.3;
  if (mode === 'menu' || showroom) {
    const a = calm ? 2.3 : 2.3 + Math.sin(clock * 0.16) * 0.3, top = tall ? notch / innerHeight : 0, low = tall ? narrow : 0,
      r = 10 + (tall ? narrow * 12.5 + top * 18 : Math.max(0, 1.75 - camera.aspect) * 5.5), up = showroom ? Math.max(0, ride.height - 1) * UNITS : 0; // from the front, to see his face
    frame(d, x, 0, 0, tmp);
    eye.set(Math.sin(a) * r, 2.1 + up, -2 + Math.cos(a) * r).applyMatrix4(tmp);
    aim.set(0, 2.6 - low * 6.4 + top * 5 + (showroom ? Math.max(0, ride.pitch) * 1.3 : 0) + up, -2).applyMatrix4(tmp);
    camera.fov = 48;
  } else {
    camHeading += (heading * 0.4 - camHeading) * Math.min(1, dt * 4);
    camX += (x - camX) * Math.min(1, dt * (9 + narrow * 26)); // a tall screen has no room to lag
    roll += ((mode === 'ride' && !calm ? -ride.lean * 0.1 : 0) - roll) * Math.min(1, dt * 5);
    push += (input.throttle * (ride.air ? 0 : 1) - push) * Math.min(1, dt * 3);
    kick *= Math.exp(-4 * dt);
    close += ((mode === 'ride' && !(view % EYES) && !ride.air && tricks.some(k => k.on && k.t > 0.15) ? 1 : 0) - close) * Math.min(1, dt * 2.6);
    camUp += ((ride.air ? 0 : ride.rel) - camUp) * Math.min(1, dt * 3);
    if (mode === 'ride') {
      camLift += (Math.max(0, ride.height - 1.24 + (ride.air ? ride.rise / 9 : 0)) * UNITS - camLift) * Math.min(1, dt * 9);
      cine += ((ride.air > 0.1 && ride.air + ride.left > 1.3 && ride.left > 0.45 && !calm && view < 2 ? 1 : 0) - cine) * Math.min(1, dt * 3.2);
    } else cine *= Math.exp(-3 * dt);
    const base = VIEWS[view] || VIEWS[0], mix = (a, b, w) => a.map((n, i) => n + (b[i] - n) * w), v = { from: mix(mix(base.from, SHOW.from, close), SIDE.from, cine), to: mix(mix(base.to, SHOW.to, close), SIDE.to, cine) };
    // Tucks in behind him when a ramp he is passing would block the view.
    const at = camX + v.from[0], beside = ramps.some(r => Math.abs(at - r.x) < 5.5 && Math.abs(x - r.x) > 4 && gap(d - 14, r.d) < 26 && gap(d - 14, r.d) > -r.kind.whole * 3 - 4);
    clear += ((beside ? 0 : 1) - clear) * Math.min(1, dt * (beside ? 7 : 2));
    v.from[0] *= clear;
    if (mode === 'ride') crashRise = v.from[1] + camLift;
    frame(d, camX, 0, -camHeading, tmp);
    const pull = 1 + narrow * 0.32;
    eye.set(v.from[0] * pull, v.from[1] - (view % EYES ? 0 : camUp * 0.9), v.from[2] * pull).applyMatrix4(tmp);
    aim.set(...v.to).applyMatrix4(tmp);
    if (mode === 'ride') {
      const behind = ground(d - v.from[2] * pull, camX + v.from[0], under).h * UNITS;
      eye.y = Math.max(eye.y + camLift * (1 - cine * 0.12), behind + 1.6);
      aim.y += camLift * (1 + cine * 0.03);
    }
    if (mode === 'crash') { // chase the tumbling rider
      const away = doll.now.pelvis.clone().sub(axle()).setY(0);
      eye.add(away);
      crashRise += (9.5 - crashRise) * Math.min(1, dt * 9); // high enough to clear a van
      eye.y = crashRise;
      aim.copy(doll.now.pelvis);
      aim.y = Math.max(2, aim.y);
      eye.y = Math.max(eye.y, aim.y + 4);
    }
    camera.fov = 57 + narrow * 16 + (calm ? 0 : ride.speed * 0.14 + push * 2.5 + kick * 7);
  }
  camera.position.copy(eye);
  if (shake > 0.01 && !calm) camera.position.add(V(Math.sin(clock * 71), Math.sin(clock * 93), Math.sin(clock * 57)).multiplyScalar(shake * 0.35));
  shake *= Math.exp(-6 * dt);
  camera.lookAt(aim);
  if (mode === 'menu' || showroom) { if (!tall) camera.translateX(-2.9 - narrow * 1.6); } // leave room for the panel
  else camera.rotateZ(roll);
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------- on-screen display
let toastTimer, toastUp = false;
function toast(text, tone, time = 1700) {
  const t = $('toast');
  t.textContent = text;
  t.className = `show ${tone}`;
  clearTimeout(toastTimer);
  toastUp = true;
  toastTimer = setTimeout(() => { t.className = ''; toastUp = false; }, time);
}
// The last move, under the combo.
const restart = (e, name) => { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); };
function label(text, worth) {
  $('move').textContent = worth ? `${text}  +$${worth}` : text;
  if (worth) { restart($('move'), 'pop'); restart($('times'), 'pop'); }
}
// First ride: one instruction at a time, moving on when the player has done it.
let lesson = 0;
const LESSONS = [
  { touch: 'Hold Gas', keys: 'Hold W for gas', done: () => ride.speed > 22 },
  { touch: 'Pull the stick back to lift the front', keys: 'Hold Space too, to lift the front', done: () => ride.pitch > 0.6 },
  { touch: 'Marker in the green: small nudges on the stick', keys: 'Keep the marker in the green. Let go of Space, tap it if it drops, Shift if it tips', done: () => score.time > 3 },
  { touch: 'Slide your thumb from Gas up to Knees', keys: 'Hold J for a trick', done: () => save.tricked },
  { touch: 'Stick forward to set it down and get paid', keys: 'Hold Shift to set it down and get paid', done: () => save.best > 0 },
];
function teach() {
  if (mode !== 'ride') return;
  if (save.learned) { // then, until the first flip, a word before each ramp
    const t = $('toast'), soon = !save.flipped && (ride.air ? ride.left > 0.9 : ramps.some(r => { const a = gap(d, r.d); return a > -r.kind.whole * 3 && a < 190 && Math.abs(x - r.x) < 9; }));
    if (toastUp) return;
    if (soon) { t.textContent = touching ? 'Ramp! Pull the stick back to flip, let go to land it' : 'Ramp! Hold Space to backflip, let go to land it'; t.className = 'show coach'; } else if (t.className) t.className = '';
    return;
  }
  if (LESSONS[lesson].done()) {
    if (++lesson === LESSONS.length) { save.learned = true; store(); fillTraffic(); setTimeout(() => toast('Mix tricks, swerves and ramps for bigger combos. Watch for traffic', 'good', 3200), 1800); setTimeout(nextGoal, 9000); return; }
  }
  if (toastUp) return;
  const t = $('toast'), text = LESSONS[lesson][touching ? 'touch' : 'keys'];
  if (t.textContent !== text) t.textContent = text;
  t.className = 'show coach';
}
// The balance bar: front wheel down at the left, on your back at the right.
const along = a => clamp(a / PHYSICS.loopAngle, 0, 1) * 100, sweet = BALANCE * 180 / Math.PI;
$('sweet').style.cssText = `left:${along(sweet - 9)}%;width:${along(18)}%`;
$('danger').style.left = `${along(FENDER.scrapeAngle)}%`;
const texts = {};
const write = (id, text) => { if (texts[id] !== text) $(id).textContent = texts[id] = text; }; // touching the page costs time
let shownAir = null;
function draw() {
  write('cash', `$${save.cash.toLocaleString('en-US')}`);
  write('speed', `${mph(ride.speed)}`);
  write('fender', save.fender >= 40 ? '' : save.fender ? `Fender ${save.fender}%` : 'No fender');
  const angle = ride.rel * 180 / Math.PI, flying = mode === 'ride' && ride.air > 0.35, m = multiplier(score);
  $('run').classList.toggle('show', score.active);
  $('bar').classList.toggle('show', mode === 'ride' && !flying && (angle > 6 || !save.learned));
  $('needle').style.left = `${along(angle).toFixed(1)}%`;
  $('bar').classList.toggle('good', Math.abs(angle - sweet) < 9);
  if (score.active) {
    write('earn', `$${Math.floor(score.cash).toLocaleString('en-US')}`);
    write('times', `x${m}`);
    write('time', score.time > 0.5 ? `${score.time.toFixed(1)}s` : '');
    $('run').style.setProperty('--left', 1 - clamp(score.down / COMBO.link, 0, 1));
  } else if (texts.move !== '') { $('move').textContent = ''; }
  const flips = Math.floor(Math.abs(ride.flip) / (Math.PI * 2) + 0.35), spins = Math.floor(Math.abs(ride.turned) / (Math.PI * 2) + 0.15);
  write('trick', flying ? [flips && `${flips > 1 ? flips + 'x ' : ''}${ride.flip < 0 ? 'Frontflip' : 'Backflip'}`, spins && spins * 360].filter(Boolean).join('  ') || `${ride.air.toFixed(1)}s air` : '');
  if (shownAir !== flying) { shownAir = flying; TRICKS.forEach((k, i) => { $(`t${i}`).textContent = k[flying ? 'air' : 'ground'].short; }); }
}

// ---------------------------------------------------------------- menus
// One panel with pages: the title and pause pages, and the garage, settings and how to ride off either.
let page = 'title', showroom = false, ready = false;
const dollars = n => `$${n.toLocaleString('en-US')}`, home = () => mode === 'menu' ? 'title' : 'pause';
function show(name) {
  page = name;
  for (const p of document.querySelectorAll('.page')) p.hidden = p.id !== name;
  document.body.classList.toggle('stopped', !!name && mode !== 'menu');
  showroom = name === 'garage' && mode === 'ride'; // look the bike over while shopping
  if (showroom) fleet.draw(0, d, false);
  native?.postMessage({ awake: !name });
  if (name) { drawPage(); $(name).scrollTop = 0; $(name).querySelector('.main, button.back')?.focus({ preventScroll: true }); }
  aside();
}
// While a panel is open the frozen ride moves over into the space beside it.
function aside() {
  const w = innerWidth, h = innerHeight;
  if (paused && page && !showroom) tall ? camera.setViewOffset(w, h, 0, h * 0.24, w, h) : camera.setViewOffset(w, h, w * -0.19, 0, w, h);
  else camera.clearViewOffset();
  if (paused) { placeCamera(0); renderer.render(scene, camera); }
}
function drawPage() {
  const left = current(save.goals);
  $('menucash').textContent = $('money').textContent = dollars(save.cash);
  $('menubest').textContent = `${save.best.toFixed(1)}s`;
  $('menugoals').textContent = `${save.goals.length}/${GOALS.length}`;
  $('goals').innerHTML = left.map(i => `<li>${GOALS[i].text}<span>${dollars(GOALS[i].pay)}</span></li>`).join('') || '<li>All done. Respect</li>';
  $('stake').textContent = score.cash >= 1 ? `Loses ${dollars(Math.floor(score.cash))}` : '';
  const price = (item, owned, on) => on ? 'Fitted' : owned ? 'Fit' : save.cash >= item.cost ? `<span class="buy">${dollars(item.cost)}</span>` : dollars(item.cost);
  const button = (kind, i, item, owned, look, inside) => `<button class="${look}" id="${kind}-${i}" data-kind="${kind}" data-i="${i}" aria-pressed="${save[kind] === i}" ${!owned && save.cash < item.cost ? 'disabled' : ''}>${inside}</button>`;
  $('maps').innerHTML = MAPS.map((m, i) => { const owned = save.maps.includes(i); return button('map', i, m, owned, 'row hp', `<b>${m.hp}<small>hp</small></b><div><b>${m.name}</b><small>${mph(m.top)} mph</small><i style="--w:${m.hp / 0.8}%"></i></div><span>${price(m, owned, save.map === i)}</span>`); }).join('');
  $('colors').innerHTML = COLORS.map((c, i) => { const owned = save.colors.includes(i); return button('color', i, c, owned, 'tile', `<i style="background:${c.hex}"></i>${c.name}<span>${price(c, owned, save.color === i)}</span>`); }).join('');
  $('repair').disabled = save.fender >= 100 || save.cash < FENDER.cost;
  $('wear').textContent = save.fender >= 100 ? 'Like new' : save.fender ? `${save.fender}% left` : 'Worn away';
  $('repair').lastElementChild.innerHTML = save.fender >= 100 ? '' : save.cash >= FENDER.cost ? `<span class="buy">Replace, ${dollars(FENDER.cost)}</span>` : `Replace, ${dollars(FENDER.cost)}`;
  $('mute').setAttribute('aria-checked', !save.muted);
  $('traffic').setAttribute('aria-checked', save.traffic);
  $('help').setAttribute('aria-checked', save.help);
  $('cam').lastElementChild.textContent = NAMES[view];
  draw();
}
$('panel').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.go) return show(b.dataset.go === 'back' ? home() : b.dataset.go);
  if (b.id === 'start') return begin();
  if (b.id === 'resume') return pause(false);
  if (b.id === 'quit') return quit();
  if (b.id === 'legal') return fetch('licenses.txt').then(r => r.text()).then(t => { $('licenses').textContent = t; $('licenses').hidden = !$('licenses').hidden; });
  if (b.id === 'repair') { save.cash -= FENDER.cost; save.fender = 100; bike.fender.visible = true; chime([392, 523]); }
  else if (b.id === 'mute') mute();
  else if (b.id === 'help') save.help = !save.help;
  else if (b.id === 'cam') look((view + 1) % (EYES + 1));
  else if (b.id === 'traffic') { save.traffic = !save.traffic; if (save.traffic) fillTraffic(); }
  else if (b.dataset.kind) {
    const i = +b.dataset.i, map = b.dataset.kind === 'map', owned = map ? save.maps : save.colors, item = (map ? MAPS : COLORS)[i];
    if (!owned.includes(i)) { if (save.cash < item.cost) return; save.cash -= item.cost; owned.push(i); chime([523, 659, 784]); }
    if (map) save.map = i;
    else { save.color = i; bike.paint.color.set(item.hex); }
  } else return;
  store();
  const at = $(page).scrollTop;
  drawPage();
  $(b.id)?.focus({ preventScroll: true });
  $(page).scrollTop = at;
});
function pause(stop) {
  paused = stop;
  release();
  pauseAudio(stop);
  show(stop ? 'pause' : null);
  if (!stop) document.activeElement?.blur();
}
// Back to the title, parked where he was. An unpaid combo is lost.
function quit() {
  if (mode === 'crash') recover();
  score = newScore();
  swerve = newSwerve();
  tricks.forEach(k => { k.on = false; });
  ride = newRide();
  body = new Body();
  loosen = 0.1;
  heading = lean = spin = 0;
  x = 7;
  mode = 'menu';
  if (rampNear(d, 14, 60, 30) || rampNear(d, 0, 60, 30)) d = START;
  fillTraffic();
  document.body.classList.remove('riding');
  $('toast').className = '';
  paused = false;
  pauseAudio(false);
  show('title');
}
function mute() {
  save.muted = !save.muted;
  setMuted(save.muted);
  store();
  if (page === 'settings') drawPage();
}
setMuted(save.muted);
$('shop').onclick = () => pause(true);
$('eyes').onclick = e => { look(); e.currentTarget.blur(); };
$('eyes').setAttribute('aria-pressed', view === EYES);

function begin() {
  startAudio();
  if (PHONE && !native) { try { document.documentElement.requestFullscreen?.().catch(() => {}); } catch {} stayAwake(); }
  mode = 'ride';
  document.body.classList.add('riding');
  show(null);
  camX = x;
  document.activeElement?.blur();
  setTimeout(nextGoal, 2500);
}

// ---------------------------------------------------------------- main loop
let last = performance.now(), spare = 0, slow = 0;
function tick(dt) {
  clock += dt;
  if (mode === 'ride') {
    readInput(dt);
    spare = Math.min(spare + dt, 0.1);
    while (spare >= STEP && mode === 'ride') { spare -= STEP; step(); }
  } else if (mode === 'crash' && (crashTimer -= dt) <= 0) recover();
  drive(dt);
  tumble(dt);
  drawBike(dt);
  moveSparks(dt);
  movePuffs(dt);
  blow(dt);
  placeCamera(dt);
  world.follow(mode === 'crash' ? doll.now.pelvis : axle());
  updateAudio(ride.speed, input.throttle, ride.scraping && mode === 'ride', mode === 'ride', Math.max(ride.slip, ride.skid));
  draw();
  teach();
}
function loop(now) {
  requestAnimationFrame(loop);
  const real = (now - last) / 1000;
  last = now;
  if (document.hidden || lost) return;
  if (paused) { if (showroom) { clock += Math.min(real, 0.05); placeCamera(0); renderer.render(scene, camera); } return; }
  pace += (1 - pace) * Math.min(1, real * 1.6);
  tick(Math.min(real, 0.05) * (mode === 'crash' ? pace : 1));
  renderer.render(scene, camera);
  // Drop resolution, then shadows, if the device can't keep up. A steady 30 fps
  // (low power mode) is left alone.
  slow = real > 1 / 27 && real < 0.5 ? slow + 1 : Math.max(0, slow - 0.5);
  if (slow > 45) {
    slow = 0;
    if (ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.8); resize(); } else world.cheaper();
  }
}
// Prepare every material and draw one frame behind the loading screen, so the first second is smooth.
loading.part('build', 500);
tick(1 / 60);
await Promise.race([renderer.compileAsync(scene, camera).catch(() => {}), new Promise(done => setTimeout(done, 8000))]);
renderer.render(scene, camera);
show('title');
ready = true;
$('start').disabled = false;
loading.done();
last = performance.now();
requestAnimationFrame(loop);

// Used by tests/browser.js
window.game = { get state() { return { mode, d, x, heading, ride, score, save, cars, ratio }; }, input, tick, set(o) { if ('d' in o) d = o.d; if ('x' in o) x = camX = o.x; if ('view' in o) view = o.view; }, render: () => renderer.render(scene, camera), get body() { return body; }, get doll() { return doll; }, tricks, pause(p) { paused = p; }, halt() { if (mode !== 'menu' && !paused) pause(true); }, info: renderer.info };

// Installable, and playable offline, when hosted on its own site.
if (self === top && 'serviceWorker' in navigator && location.protocol === 'https:') {
  document.head.insertAdjacentHTML('beforeend', '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icons/icon-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">');
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
