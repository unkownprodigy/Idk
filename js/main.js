import * as THREE from 'three';
import { MAPS, COLORS, FENDER, WHEELIE, PHYSICS, WHEELBASE, WHEEL_RADIUS, UNITS, mph } from './config.js';
import { newRide, stepRide, turnRate, newScore, stepScore, multiplier, fenderWear, judge, wrapAngle, BALANCE } from './physics.js';
import { TOTAL, RADIUS, EDGE, wrap, gap, place, frame, ground, rampNear } from './track.js';
import { RAMPS } from './ramps.js';
import { buildBike, buildRider } from './bike.js';
import { buildWorld, buildCar, groundShadow } from './world.js';
import { Rigid, Ragdoll } from './bodies.js';
import { startAudio, updateAudio, thud, chime, setMuted, pauseAudio } from './audio.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PHONE = matchMedia('(pointer: coarse)').matches;
let touching = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- saved progress
const KEY = 'wheelie-highway';
const save = { cash: 0, best: 0, map: 0, color: 0, maps: [0], colors: [0, 1], fender: 100, traffic: true, muted: false, help: true, learned: false, flipped: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {}
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };

// ---------------------------------------------------------------- scene
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 2600);
const [world, rider] = await Promise.all([buildWorld(renderer, scene, PHONE), buildRider()]).catch(e => { $('start').textContent = 'Could not load. Check your connection and reload'; throw e; });
const bike = buildBike();
bike.root.matrixAutoUpdate = false;
scene.add(bike.root, rider.group);
bike.paint.color.set(COLORS[save.color].hex);
const underBike = groundShadow(2.4, 8, 0.6), underWheel = groundShadow(1.1, 2.6, 0.9);
underBike.matrixAutoUpdate = underWheel.matrixAutoUpdate = false;
scene.add(underBike, underWheel);

let ratio = Math.min(devicePixelRatio, PHONE ? 1.6 : 2);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(ratio);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- game state
let mode = 'menu'; // menu, ride, crash
let paused = false;
let ride = newRide(), score = newScore();
const START = 700;
let d = START, x = 7, heading = 0, spin = 0, lean = 0, shake = 0, clock = 0, wear = 0;
const input = { throttle: 0, brake: 0, steer: 0, weight: 0 };

// ---------------------------------------------------------------- traffic
const PAINT = ['#8f1d22', '#d9d6cf', '#24303f', '#3c3d42', '#b98a3a', '#e6e3dc', '#355a52', '#17181c'];
const LANES = [7, 21, -7, -21];
const cars = PAINT.map((color, i) => {
  const mesh = buildCar(i % 4 === 1 ? 1 : 0, color);
  mesh.matrixAutoUpdate = false;
  scene.add(mesh);
  return { mesh, d: 0, x: 0, v: 0, passed: false, tall: i % 4 === 1 };
});
function sendCar(car, ahead) {
  for (let tries = 0; tries < 12; tries++) {
    const lane = LANES[Math.random() * 4 | 0], at = wrap(d + ahead + Math.random() * 500);
    if (cars.some(o => o !== car && o.x === lane && Math.abs(gap(o.d, at)) < 60)) continue;
    car.x = lane; car.d = at;
    break;
  }
  // One speed per lane, so cars never drive through each other.
  car.v = { 7: 34, 21: 28, [-7]: -38, [-21]: -32 }[car.x] || 30;
  car.passed = false;
}
const fillTraffic = () => cars.forEach((c, i) => sendCar(c, 220 + i * 90));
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
  crashTimer = 3.4;
  const lost = Math.floor(score.cash);
  toast(lost ? `${message}. Lost $${lost}` : message, 'hot');
  score = newScore();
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
  loosen = 0.1;
  camLift = cine = 0;
  heading = lean = 0;
  x = 7;
  for (const c of cars) if (Math.abs(gap(d, c.d)) < 130) sendCar(c, 300);
  mode = 'ride';
}

// ---------------------------------------------------------------- input
const keys = {}, touch = { throttle: 0, brake: 0, steer: 0, weight: 0 };
addEventListener('keydown', e => {
  if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter') && mode === 'menu') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && !paused) e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'KeyC') view = (view + 1) % VIEWS.length;
  if (e.code === 'KeyM') mute();
  if (e.code === 'KeyG' || e.code === 'Escape') mode === 'menu' ? 0 : garage(!paused);
  if (e.code === 'Enter' && mode === 'menu') begin();
});
addEventListener('keyup', e => { keys[e.code] = false; });
const release = () => { for (const k in keys) keys[k] = false; sticks.forEach(stop => stop()); };
addEventListener('blur', release);
// A call or an app switch pauses the ride instead of crashing it.
document.addEventListener('visibilitychange', () => {
  release();
  if (document.hidden && mode !== 'menu' && !paused) garage(true);
  else pauseAudio(document.hidden || paused);
  if (!document.hidden && mode !== 'menu') stayAwake();
});
const stayAwake = () => { try { navigator.wakeLock?.request('screen').catch(() => {}); } catch {} };

// Thumb sticks appear wherever the thumb lands: left half steers, right half rides.
const buzz = pattern => { if (touching) try { navigator.vibrate?.(pattern); } catch {} };
function stick(zoneId, move, end) {
  const zone = $(zoneId), pad = zone.querySelector('.pad'), knob = zone.querySelector('.knob');
  let id = null, x0 = 0, y0 = 0;
  zone.addEventListener('pointerdown', e => {
    if (id !== null || e.target.closest('button')) return;
    e.preventDefault();
    id = e.pointerId;
    try { zone.setPointerCapture(id); } catch {}
    const r = zone.getBoundingClientRect(), w = pad.offsetWidth / 2, h = pad.offsetHeight / 2;
    x0 = e.clientX; y0 = e.clientY;
    pad.style.left = `${clamp(x0 - r.left, w + 6, r.width - w - 6) - w}px`;
    pad.style.top = `${clamp(y0 - r.top, h + 6, r.height - h - 6) - h}px`;
    pad.style.right = pad.style.bottom = 'auto';
    pad.classList.add('on');
    knob.style.translate = move(0, 0);
  });
  zone.addEventListener('pointermove', e => { if (e.pointerId === id) knob.style.translate = move(e.clientX - x0, e.clientY - y0); });
  const stop = e => {
    if (e && e.pointerId !== id) return;
    id = null;
    pad.removeAttribute('style');
    pad.classList.remove('on');
    knob.style.translate = '0 0';
    end();
  };
  zone.addEventListener('pointerup', stop);
  zone.addEventListener('pointercancel', stop);
  zone.addEventListener('contextmenu', e => e.preventDefault());
  return () => stop();
}
const sticks = [
  stick('steer', dx => {
    const t = clamp(dx / 48, -1, 1);
    touch.steer = Math.abs(t) < 0.12 ? 0 : t;
    return `${t * 44}px 0`;
  }, () => { touch.steer = 0; }),
  // One thumb rides the whole wheelie: middle is gas, down lifts, up drops, top brakes.
  stick('gas', (dx, dy) => {
    const t = clamp(dy / 62, -1, 1);
    touch.throttle = t > -0.35 ? 1 : 0;
    touch.brake = t < -0.75 ? 1 : 0;
    touch.weight = Math.abs(t) < 0.18 ? 0 : clamp(t * 1.25, -1, 1);
    return `0 ${t * 56}px`;
  }, () => { touch.throttle = touch.brake = touch.weight = 0; }),
];
const showTouch = () => { touching = true; document.body.classList.add('touch'); };
if (PHONE) showTouch();
addEventListener('touchstart', showTouch, { once: true, passive: true });

function readInput(dt) {
  const on = (...c) => c.some(k => keys[k]) ? 1 : 0;
  let gas = Math.max(on('KeyW', 'ArrowUp'), touch.throttle), stop = Math.max(on('KeyS', 'ArrowDown'), touch.brake);
  let steer = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + touch.steer;
  let weight = on('Space') - on('ShiftLeft', 'ShiftRight') + touch.weight;
  let pads = [];
  try { pads = navigator.getGamepads?.() || []; } catch {}
  for (const p of pads) {
    if (!p || p.mapping !== 'standard') continue;
    gas = Math.max(gas, p.buttons[7].value);
    stop = Math.max(stop, p.buttons[6].value);
    if (Math.abs(p.axes[0]) > 0.15) steer += p.axes[0];
    if (Math.abs(p.axes[1]) > 0.2) weight += p.axes[1];
  }
  const k = Math.min(1, dt * 9);
  input.throttle += (gas - input.throttle) * k;
  input.brake += (stop - input.brake) * k;
  input.steer += (clamp(steer, -1, 1) - input.steer) * k;
  input.weight += (clamp(weight, -1, 1) - input.weight) * Math.min(1, dt * 14);
}

// ---------------------------------------------------------------- one fixed step of riding
const STEP = 1 / 120;
const ramps = RAMPS, under = {}, under2 = {};
function step() {
  const near = rampNear(d, x, 420);
  stepRide(ride, input, MAPS[save.map], save.fender, STEP, save.help, near ? (u, o) => ground(d + u * UNITS, x, o) : undefined);
  if (!ride.air) {
    heading += turnRate(ride) * STEP;
    heading -= heading * (1 - Math.min(1, Math.abs(input.steer))) * 2.2 * STEP; // straightens up when you let go
  }
  heading = clamp(heading, -0.6, 0.6);
  const bend = place(d).bend;
  d = wrap(d + ride.speed * Math.cos(heading) * STEP * (bend ? RADIUS / (RADIUS + x) : 1));
  const beside = x;
  x += ride.speed * Math.sin(heading) * STEP;
  // Lines itself up with a ramp just ahead, unless you steer away from it.
  const next = save.help && save.learned && !ride.air && ramps.find(r => { const a = gap(d, r.d); return a > -r.kind.whole * 3 && a < 130 && Math.abs(x - r.x) < 6.8; });
  if (next && Math.abs(input.steer) < 0.25) { x += clamp(next.x - x, -3, 3) * 2.2 * STEP; heading *= 1 - 3 * STEP; }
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
    loosen = Math.max(loosen, Math.min(0.85, hard * 0.13)); // the blow goes through him
    sway += (Math.random() < 0.5 ? -1 : 1) * hard * 0.16;
    if (hard > 2) puff(rearSpot(), velocity().multiplyScalar(0.4), 10);
  }
  if (ride.looped) return crash('Looped out');
  if (ride.endo) return crash('Over the bars');
  if (ride.crashed) return crash(ride.crashed);
  if (ride.trick) {
    const { cash, name } = judge(ride.trick), clean = ride.trick.clean;
    if (ride.trick.flips) { save.flipped = true; store(); }
    if (cash > 5) {
      if (clean) {
        score.active = true; score.cash += cash; score.down = 0;
        ride.speed = Math.max(ride.speed, Math.min(MAPS[save.map].top * 0.85, ride.speed + WHEELIE.boost * (1 + Math.abs(ride.trick.flips))));
      } else save.cash += cash;
      toast(`${name || 'Jump'}${clean ? ' to wheelie' : ''}  +$${cash}`, 'good');
      if (name) chime(clean ? [523, 659, 784, 1047] : [523, 784]);
      if (!clean) store();
    }
  }

  const done = stepScore(score, ride, STEP);
  if (done) {
    const record = done.time > save.best;
    save.cash += done.cash;
    if (record) save.best = done.time;
    toast(`${record ? 'New best' : 'Landed'} ${done.time.toFixed(1)}s  +$${done.cash}`, 'good');
    chime(record ? [523, 659, 784, 1047] : [523, 784]);
    store();
  }
}
// Where the rear tyre touches (or would): it swings round the centre of mass as the bike turns over.
const reach = () => {
  const ahead = PHYSICS.cgAhead - PHYSICS.riderShift * ride.body;
  return (PHYSICS.cgAhead - ahead * Math.cos(ride.pitch) + PHYSICS.cgAbove * Math.sin(ride.pitch)) * UNITS;
};
const rearSpot = (y = 0) => { const at = d + reach() * Math.cos(heading), p = place(at), side = x + reach() * Math.sin(heading); return V(p.x + side * Math.cos(p.yaw), y + ground(at, side, under).h * UNITS, p.z - side * Math.sin(p.yaw)); };
const axle = (y = 0) => { const p = place(d); return V(p.x + x * Math.cos(p.yaw), y, p.z - x * Math.sin(p.yaw)); };

function drive(dt) {
  for (const car of cars) {
    car.mesh.visible = save.traffic && save.learned; // an empty road until the first wheelie is learned
    if (!car.mesh.visible) continue;
    car.d = wrap(car.d + car.v * dt);
    const ahead = gap(d, car.d);
    if (ahead < -160 || ahead > 1300) sendCar(car, 650);
    frame(car.d, car.x, 0, car.v < 0 ? Math.PI : 0, car.mesh.matrix);
    if (mode !== 'ride') continue;
    const dx = Math.abs(x - car.x);
    // The bike covers d to d + wheelbase; cars are about 13.5 long and 5.6 wide.
    const along = Math.abs(ahead - WHEELBASE / 2);
    const clear = ride.air && (ride.height - 1) * UNITS > (car.tall ? 5.6 : 4.6); // over the roof
    if (dx < 3.3 && along < 9 && !clear) { crash('Hit a car'); continue; }
    if (!car.passed && dx < 3.3 && along < 9) {
      car.passed = true;
      if (score.active) score.cash += WHEELIE.jumpCar; else save.cash += WHEELIE.jumpCar;
      toast(`Over a car +$${WHEELIE.jumpCar}`, 'good');
      chime([880, 1175]);
    }
    if (!car.passed && dx < 8.5 && ahead < 0 && ahead > -20 && ride.speed > 30 && !ride.air) {
      car.passed = true;
      if (score.active) {
        const bonus = WHEELIE.nearMiss * multiplier(score.time);
        score.cash += bonus;
        toast(`Close pass +$${bonus}`, 'good');
        chime([880]);
      }
    } else if (ahead < 0 && ahead > -20) car.passed = true;
  }
}

// ---------------------------------------------------------------- drawing the bike and rider
const hip = V(0, 2.1, -1.35), tmp = new THREE.Matrix4(), tmp2 = new THREE.Matrix4();
let crouch = 0.45, slide = 0, frontSpin = 0, frontRoll = 0, sink = 0, sway = 0, tilt = 0, pivot = 1.24;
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
  bike.turn.rotation.y = -ride.lean * 0.5 / (1 + ride.speed / 40);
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
    const curve = !ride.air && place(d + ride.speed * 0.25).bend ? Math.min(0.6, Math.atan(ride.speed ** 2 / (RADIUS * PHYSICS.gravity * UNITS))) : 0;
    lean += (ride.lean - curve - lean) * Math.min(1, dt * 5);
    // A hard landing sets it weaving, and it shakes itself straight.
    sway += (-tilt * 90 - sway * 3.4) * dt;
    tilt += sway * dt;
    // Everything turns about the centre of mass; the lean, on the road, about the tyres.
    const at = d + PHYSICS.cgAhead * UNITS, floor = ground(at, x, under).h, ahead = PHYSICS.cgAhead - PHYSICS.riderShift * ride.body;
    pivot += ((ride.air ? 0.5 : ride.height - floor) - pivot) * Math.min(1, dt * 10);
    const low = (ride.height - pivot) * UNITS;
    frame(d, x, 0, -heading, bike.root.matrix);
    bike.root.matrix.multiply(tmp2.makeTranslation(0, low, -PHYSICS.cgAhead * UNITS)).multiply(tmp.makeRotationZ(-lean - tilt)).multiply(tmp2.makeTranslation(0, pivot * UNITS, 0))
      .multiply(tmp.makeRotationY(-ride.turn - tilt * 0.5)).multiply(tmp.makeRotationX(ride.pitch)).multiply(tmp2.makeTranslation(0, -PHYSICS.cgAbove * UNITS, ahead * UNITS));
  }
  bike.root.updateMatrixWorld(true);

  // Rider: sits back in a wheelie, tucks forward under power. That is only where he is trying
  // to be: he is a ragdoll holding on to the bars, so bumps, landings and flips throw him about.
  const up = clamp(ride.rel / BALANCE, 0, 1.3);
  sink += (clamp((ride.squat + ride.dive) * 1.1, -0.1, 0.4) - sink) * Math.min(1, dt * 14); // legs soak up bumps
  slide += (input.weight * 0.22 + up * 0.18 - slide) * Math.min(1, dt * 8);
  crouch += (0.5 - input.weight * 0.2 - up * 0.2 + ride.speed * 0.0016 - crouch) * Math.min(1, dt * 8);
  if (mode === 'crash') {
    rider.draw(doll.now);
  } else if (dt > 0 || !doll) {
    hip.set(ride.lean * 0.25, 2.18 - sink + Math.sin(clock * 23) * 0.008 * Math.min(1, ride.speed / 30), -1.5 + slide);
    const grips = bike.grips.map(g => bike.root.worldToLocal(g.getWorldPosition(V(0, 0, 0))));
    const want = rider.pose(hip, crouch, grips, [V(0.56, 0.16, -1.55), V(-0.56, 0.16, -1.55)]);
    for (const k in want) want[k].applyMatrix4(bike.root.matrixWorld);
    doll ||= new Ragdoll(want);
    const whirl = Math.abs(ride.pitchVel) + Math.abs(ride.turnVel), big = ride.air > 0.12 && ride.left > 0.35;
    const slack = big ? clamp(0.45 + whirl * 0.06, 0, 0.95) : 0.12 + 0.12 * Math.min(1, up) + Math.min(0.2, ride.slip * 0.4);
    loosen += (slack - loosen) * Math.min(1, dt * (slack > loosen ? 9 : 3.2));
    doll.ride(dt, want, loosen, big && whirl > 2.6 ? 0 : 1);
    // Keeps him on top of the bike, not in it.
    toWorld.copy(bike.root.matrixWorld).invert();
    for (const [k, least] of [['pelvis', 1.95], ['neck', 2.5], ['head', 2.8], ['kneeR', 0.6], ['kneeL', 0.6]]) {
      const p = doll.now[k].clone().applyMatrix4(toWorld), knee = k[0] === 'k', s = k.endsWith('L') ? -1 : 1;
      if (p.z < 1.2 && p.z > -4.6 && p.y > -0.6 && (knee ? p.x * s < 0.42 && p.y < 2.3 : p.y < least)) {
        if (knee) p.x = 0.42 * s; else p.y = least;
        doll.shift(k, p.applyMatrix4(bike.root.matrixWorld).sub(doll.now[k]));
      }
    }
    rider.draw(doll.now, clamp(-ride.pitch * 0.85 + 0.05, -0.9, 0.3) * (1 - loosen));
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
    const at = d + reach(), spot = ground(at, x, under), high = clamp((ride.height - spot.h - 1.2) / 6, 0, 1);
    frame(at, x, spot.h * UNITS + 0.06, -heading, underWheel.matrix).multiply(tmp.makeRotationX(Math.atan(spot.k)));
    underBike.matrix.copy(underWheel.matrix).multiply(tmp.makeTranslation(0, 0, -WHEELBASE / 2 * Math.max(0.2, Math.cos(ride.rel))));
    underBike.material.opacity = 0.6 * (1 - 0.6 * clamp(ride.rel, 0, 1)) * (1 - high);
    underWheel.material.opacity = 0.9 * (1 - Math.min(1, high * 5));
  }
}

// ---------------------------------------------------------------- camera
const VIEWS = [
  { from: [0.6, 5.2, 12.5], to: [0, 3.1, -7] },
  { from: [3.4, 1.5, 8.5], to: [-0.4, 3.9, -3] },
  { from: [13.5, 2.8, -2.6], to: [0, 2.7, -1.8] },
];
const SIDE = { from: [10.5, 1.2, 9.5], to: [0, 4.6, -2.2] }; // swings round to show off a big jump
let view = 0, camHeading = 0, camX = x, camUp = 0, crashRise = 5, camLift = 0, cine = 0;
const eye = V(0, 0, 0), aim = V(0, 0, 0);
function placeCamera(dt) {
  const narrow = clamp(1.25 - camera.aspect, 0, 0.75);
  if (mode === 'menu') {
    const a = calm ? 2.3 : 2.3 + Math.sin(clock * 0.16) * 0.3, r = 10 + narrow * 7; // from the front, to see his face
    frame(d, x, 0, 0, tmp);
    eye.set(Math.sin(a) * r, 2.1, -2 + Math.cos(a) * r).applyMatrix4(tmp);
    aim.set(0, narrow ? 6.2 : 2.6, -2).applyMatrix4(tmp);
    camera.fov = 48;
  } else {
    camHeading += (heading * 0.55 - camHeading) * Math.min(1, dt * 5);
    camX += (x - camX) * Math.min(1, dt * 9);
    camUp += ((ride.air ? 0 : ride.rel) - camUp) * Math.min(1, dt * 3);
    if (mode === 'ride') {
      camLift += (Math.max(0, ride.height - 1.24 + (ride.air ? ride.rise / 9 : 0)) * UNITS - camLift) * Math.min(1, dt * 9);
      cine += ((ride.air > 0.1 && ride.air + ride.left > 1.3 && ride.left > 0.45 && !calm && view < 2 ? 1 : 0) - cine) * Math.min(1, dt * 3.2);
    } else cine *= Math.exp(-3 * dt);
    const base = VIEWS[view], mix = (a, b) => a.map((n, i) => n + (b[i] - n) * cine), v = { from: mix(base.from, SIDE.from), to: mix(base.to, SIDE.to) };
    if (mode === 'ride') crashRise = v.from[1] + camLift;
    frame(d, camX, 0, -camHeading, tmp);
    const pull = 1 + narrow * 0.25;
    eye.set(v.from[0] * pull, v.from[1] - (view ? 0 : camUp * 0.9), v.from[2] * pull).applyMatrix4(tmp);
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
    camera.fov = 58 + narrow * 16 + (calm ? 0 : ride.speed * 0.13);
  }
  camera.position.copy(eye);
  if (shake > 0.01 && !calm) camera.position.add(V(Math.sin(clock * 71), Math.sin(clock * 93), Math.sin(clock * 57)).multiplyScalar(shake * 0.35));
  shake *= Math.exp(-6 * dt);
  camera.lookAt(aim);
  if (mode === 'menu' && !narrow) camera.translateX(-2.9); // leave room for the title
  camera.updateProjectionMatrix();
}

// ---------------------------------------------------------------- on-screen display
let toastTimer, toastUp = false;
function toast(text, tone) {
  const t = $('toast');
  t.textContent = text;
  t.className = `show ${tone}`;
  clearTimeout(toastTimer);
  toastUp = true;
  toastTimer = setTimeout(() => { t.className = ''; toastUp = false; }, 1700);
}
// First ride: one instruction at a time, moving on when the player has done it.
let lesson = 0;
const LESSONS = [
  { touch: 'Hold your right thumb down for gas', keys: 'Hold W for gas', done: () => ride.speed > 22 },
  { touch: 'Slide that thumb down to lift the front', keys: 'Hold Space too, to lift the front', done: () => ride.pitch > 0.6 },
  { touch: 'Needle in the green: back to the middle, slide up if it tips', keys: 'Needle in the green: let go of Space, tap S if it tips', done: () => score.time > 3 },
  { touch: 'Slide up to set it down and get paid', keys: 'Hold Shift to set it down and get paid', done: () => save.cash > 0 },
];
function teach() {
  if (mode !== 'ride') return;
  if (save.learned) { // then, until the first flip, a word before each ramp
    const t = $('toast'), soon = !save.flipped && (ride.air ? ride.left > 0.9 : ramps.some(r => { const a = gap(d, r.d); return a > -r.kind.whole * 3 && a < 190 && Math.abs(x - r.x) < 9; }));
    if (toastUp) return;
    if (soon) { t.textContent = touching ? 'Ramp! Hold down to backflip, back to the middle to land it' : 'Ramp! Hold Space to backflip, let go to land it'; t.className = 'show coach'; } else if (t.className) t.className = '';
    return;
  }
  if (LESSONS[lesson].done()) {
    if (++lesson === LESSONS.length) { save.learned = true; store(); fillTraffic(); setTimeout(() => toast('Now find a ramp, and watch for traffic', 'good'), 1800); return; }
  }
  if (toastUp) return;
  const t = $('toast'), text = LESSONS[lesson][touching ? 'touch' : 'keys'];
  if (t.textContent !== text) t.textContent = text;
  t.className = 'show coach';
}
// Quarter dial: 0 degrees points right along the road, 90 points straight up.
const polar = (deg, r) => { const a = deg * Math.PI / 180; return `${(12 + Math.cos(a) * r).toFixed(1)} ${(128 - Math.sin(a) * r).toFixed(1)}`; };
const arc = (a, b, r) => `M${polar(a, r)}A${r} ${r} 0 0 0 ${polar(b, r)}`;
const sweet = BALANCE * 180 / Math.PI;
$('track').setAttribute('d', arc(0, PHYSICS.loopAngle, 104));
$('sweet').setAttribute('d', arc(sweet - 8, sweet + 8, 104));
$('danger').setAttribute('d', arc(FENDER.scrapeAngle, PHYSICS.loopAngle, 104));
function draw() {
  $('needle').setAttribute('transform', `rotate(${(-ride.pitch * 180 / Math.PI).toFixed(1)} 12 128)`);
  $('needle').style.opacity = ride.pitch > -0.15 && ride.pitch < 1.95 ? 1 : 0; // off the dial when upside down
  $('speed').textContent = mph(ride.speed);
  $('cash').textContent = `$${save.cash.toLocaleString('en-US')}`;
  $('best').textContent = `Best ${save.best.toFixed(1)}s`;
  $('fender').textContent = save.fender ? `Fender ${save.fender}%` : 'No fender';
  $('fender').classList.toggle('low', save.fender < 40);
  $('run').classList.toggle('show', score.active);
  const flips = Math.floor(Math.abs(ride.flip) / (Math.PI * 2) + 0.35), spins = Math.floor(Math.abs(ride.turned) / (Math.PI * 2) + 0.15), big = mode === 'ride' && ride.air > 0.35;
  $('trick').textContent = big ? [`${ride.air.toFixed(1)}s air`, flips && `${flips > 1 ? flips + 'x ' : ''}${ride.flip < 0 ? 'Frontflip' : 'Backflip'}`, spins && spins * 360].filter(Boolean).join('  ') : '';
  if (score.active) {
    $('time').textContent = score.time.toFixed(2);
    $('earn').textContent = `+$${Math.floor(score.cash)}`;
    $('times').textContent = `x${multiplier(score.time)}`;
  }
}

// ---------------------------------------------------------------- garage
function drawGarage() {
  const row = (kind, i, item, owned, current) => `<button id="${kind}-${i}" data-kind="${kind}" data-i="${i}" aria-pressed="${current}" ${!owned && save.cash < item.cost ? 'disabled' : ''}>
    ${item.hex ? `<i style="background:${item.hex}"></i>` : ''}<b>${item.name}</b><span>${current ? 'Fitted' : owned ? 'Owned' : `$${item.cost.toLocaleString('en-US')}`}</span></button>`;
  $('maps').innerHTML = MAPS.map((m, i) => row('map', i, m, save.maps.includes(i), save.map === i)).join('');
  $('colors').innerHTML = COLORS.map((c, i) => row('color', i, c, save.colors.includes(i), save.color === i)).join('');
  $('repair').disabled = save.fender >= 100 || save.cash < FENDER.cost;
  $('repair').lastElementChild.textContent = save.fender >= 100 ? 'Like new' : `$${FENDER.cost}`;
  $('traffic').lastElementChild.textContent = save.traffic ? 'On' : 'Off';
  $('traffic').setAttribute('aria-pressed', save.traffic);
  $('help').lastElementChild.textContent = save.help ? 'On' : 'Off';
  $('help').setAttribute('aria-pressed', save.help);
  $('mute').lastElementChild.textContent = save.muted ? 'Off' : 'On';
  $('mute').setAttribute('aria-pressed', !save.muted);
  draw();
  $('money').textContent = `$${save.cash.toLocaleString('en-US')}`;
}
$('garage').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'close') return garage(false);
  if (b.id === 'repair') { save.cash -= FENDER.cost; save.fender = 100; bike.fender.visible = true; chime([392, 523]); }
  else if (b.id === 'mute') mute();
  else if (b.id === 'help') save.help = !save.help;
  else if (b.id === 'traffic') { save.traffic = !save.traffic; if (save.traffic) fillTraffic(); }
  else if (b.dataset.kind) {
    const i = +b.dataset.i, map = b.dataset.kind === 'map', owned = map ? save.maps : save.colors, item = (map ? MAPS : COLORS)[i];
    if (!owned.includes(i)) { if (save.cash < item.cost) return; save.cash -= item.cost; owned.push(i); chime([523, 659, 784]); }
    if (map) save.map = i;
    else { save.color = i; bike.paint.color.set(item.hex); }
  } else return;
  store();
  drawGarage();
  $(b.id)?.focus();
});
function garage(open) {
  paused = open;
  release();
  $('garage').hidden = !open;
  pauseAudio(open);
  if (open) { drawGarage(); $('close').focus(); } else document.activeElement?.blur();
}
function mute() {
  save.muted = !save.muted;
  setMuted(save.muted);
  store();
}
setMuted(save.muted);
$('shop').onclick = () => garage(true);
$('cam').onclick = e => { view = (view + 1) % VIEWS.length; e.currentTarget.blur(); };

function begin() {
  startAudio();
  if (PHONE) { try { document.documentElement.requestFullscreen?.().catch(() => {}); } catch {} stayAwake(); }
  mode = 'ride';
  document.body.classList.add('riding');
  camX = x;
  document.activeElement?.blur();
}
$('start').onclick = begin;
$('start').disabled = false;
$('start').textContent = 'Ride';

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
  if (paused || document.hidden) return;
  tick(Math.min(real, 0.05));
  renderer.render(scene, camera);
  // Drop resolution, then shadows, if the device can't keep up. A steady 30 fps
  // (low power mode) is left alone.
  slow = real > 1 / 27 && real < 0.5 ? slow + 1 : Math.max(0, slow - 0.5);
  if (slow > 45) {
    slow = 0;
    if (ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.8); resize(); } else world.cheaper();
  }
}
requestAnimationFrame(loop);

// Used by tests/browser.js
window.game = { get state() { return { mode, d, x, heading, ride, score, save, cars, ratio }; }, input, tick, set(o) { if ('d' in o) d = o.d; if ('x' in o) x = camX = o.x; if ('view' in o) view = o.view; }, render: () => renderer.render(scene, camera), pause(p) { paused = p; }, info: renderer.info };

// Installable, and playable offline, when hosted on its own site.
if (self === top && 'serviceWorker' in navigator && location.protocol === 'https:') {
  document.head.insertAdjacentHTML('beforeend', '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icons/icon-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">');
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
