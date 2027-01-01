// Party games, most of them on the airfield (airfield() in places.js): bowling with the bike, a slalom, a jump over a row of cars and so on.
// Each is made like those in games.js. What they put out stands where a place that was built for the game stands: 20000 along.
import * as THREE from 'three';
import { Mesher, tube, box, at } from './mesher.js';
import { lit, dusk } from './night.js';
import { model, carPaint } from './vehicles.js';
import { piece } from './arena.js';
import { gap } from './ramps.js';
import { TRICKS } from './score.js';
import { UNITS } from './config.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), FAR = 20000, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const clock = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`, m = u => Math.round(u / UNITS);
let skin; const painted = () => skin ||= lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }), 0, 0.2);
const shape = draw => { const k = new Mesher(); draw((g, color, where) => k.add('a', g, color, where)); return k.geometry('a'); };
const turned = (points, n = 20) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);

// Many of one thing, each with a place, a turn and a motion of its own. Those that are hit fly, knock others over, and come to rest.
export class Things {
  constructor(G, geometry, n, { material = painted(), r = 1, tall = 4 } = {}) {
    this.G = G; this.r = r; this.tall = tall; this.all = []; this.mesh = new THREE.InstancedMesh(geometry, material, n); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.count = 0; G.scene.add(this.mesh);
  }
  put(x, z, o = {}) { const t = { x, z, y: 0, yaw: 0, tip: 0, way: 0, vx: 0, vz: 0, vy: 0, spin: 0, size: 1, ...o }; this.all.push(t); return t; }
  clear() { this.all.length = 0; }
  hit(t, vx, vz, up = 9) { Object.assign(t, { vx, vz, vy: up, spin: 5 + Math.random() * 6, way: Math.atan2(vx, vz), down: true }); }
  step(dt) {
    const moving = this.all.filter(t => t.down && Math.hypot(t.vx, t.vz) > 3);
    for (const a of moving) for (const b of this.all) if (!b.down && b.y < 1) { const dx = b.x - a.x, dz = b.z - a.z, far = Math.hypot(dx, dz); if (far < this.r * 2.5 && a.y < this.tall * 0.8) { const v = Math.hypot(a.vx, a.vz) * 0.72; this.hit(b, dx / (far || 1) * v, dz / (far || 1) * v, 5); a.vx *= 0.7; a.vz *= 0.7; this.knock?.(); } }
    for (const t of this.all) if (t.down) {
      t.vy -= 60 * dt; t.x += t.vx * dt; t.z += t.vz * dt; t.y += t.vy * dt; const flat = Math.PI / 2, k = Math.exp(-dt * (t.y <= 0.02 ? 1.8 : 0.2)); t.vx *= k; t.vz *= k;
      if (t.y <= 0) { t.y = 0; t.vy = t.vy < -8 ? -t.vy * 0.35 : 0; t.tip += (flat + Math.round((t.tip - flat) / Math.PI) * Math.PI - t.tip) * Math.min(1, dt * 7); } else t.tip += t.spin * dt;
    }
    this.draw();
  }
  draw() {
    const { mesh } = this; let n = 0;
    for (const t of this.all) { if (t.off) continue; const lie = t.down ? this.r * 0.9 * Math.abs(Math.sin(t.tip)) : 0; Q.setFromEuler(E.set(0, t.way, 0)); const q = new THREE.Quaternion().setFromEuler(E.set(t.tip, 0, 0)), y = new THREE.Quaternion().setFromEuler(E.set(0, t.yaw - t.way, 0)); mesh.setMatrixAt(n, M.compose(P.set(t.x, t.y + lie, t.z), Q.multiply(q).multiply(y), S.setScalar(t.size))); if (t.color) mesh.setColorAt(n, C.set(t.color)); n++; }
    mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.dispose(); }
}
const ahead = G => [-Math.sin(G.here.yaw), -Math.cos(G.here.yaw)];
// Is something within reach of him: his bike as a line from the back wheel to the front.
const touches = (G, t, r) => { const [sx, sz] = ahead(G), dx = t.x - G.here.x, dz = t.z - G.here.z, along = clamp(dx * sx + dz * sz, -4, 2); return Math.hypot(dx - sx * along, dz - sz * along) < r; };

const PIN = () => shape(add => { add(turned([[0, 0], [0.75, 0], [0.85, 0.3], [1.25, 1.9], [1.28, 2.7], [1, 4], [0.58, 5.4], [0.5, 6], [0.62, 6.7], [0.72, 7.3], [0.62, 7.9], [0.3, 8.25], [0, 8.3]], 26), '#f3f0e8'); for (const [y, r] of [[5.35, 0.62], [5.85, 0.53]]) add(new THREE.CylinderGeometry(r, r + 0.03, 0.24, 26), '#c5141d', at(0, y, 0)); });
const CONE = () => shape(add => { add(box(2, 0.16, 2), '#17181a', at(0, 0.08, 0)); add(new THREE.CylinderGeometry(0.16, 0.78, 3.2, 20), '#f2601a', at(0, 1.75, 0)); for (const [y, r] of [[1.5, 0.63], [2.35, 0.47]]) add(new THREE.CylinderGeometry(r - 0.1, r + 0.02, 0.46, 20), '#f5f3ee', at(0, y, 0)); });

export function bowling(G) {
  const LINE = 900, pins = new Things(G, PIN(), 10, { r: 1.25, tall: 8 }), cards = []; let n = 0, t = 0, over = 0, wheel = false, hits = 0, last = 0;
  const rack = () => { pins.clear(); const x = n ? (Math.random() - 0.5) * 50 : 0; for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++) pins.put(x + (i - row / 2) * 5.6, FAR + LINE - 300 - row * 4.9); G.put(0, FAR + LINE, 0); t = over = 0; wheel = false; };
  pins.knock = () => { if (G.clock() - last > 0.05) { last = G.clock(); G.thud(0.35, 900, 0.07); } }; rack();
  return { goal: { text: '', left: '' },
    step(dt) {
      t += dt; const [sx, sz] = ahead(G), v = G.ride.speed;
      if (G.riding && !(G.ride.air && G.high > 8)) for (const p of pins.all) if (!p.down && touches(G, p, 2.1)) { const side = (p.x - G.here.x) * -sz + (p.z - G.here.z) * sx, k = v * 1.05 + 8; pins.hit(p, sx * k - sz * side * k * 0.34, sz * k + sx * side * k * 0.34, 8 + Math.random() * 8); wheel ||= G.up; G.ride.speed *= 0.985; pins.knock(); G.buzz(15); }
      pins.step(dt); const down = pins.all.filter(p => p.down).length, past = G.here.z < FAR + LINE - 345 || t > 25 || !G.riding; if (past) over += dt;
      const sum = cards.reduce((a, b) => a + b, 0); this.goal.text = `Throw ${Math.min(5, n + 1)} of 5`; this.goal.left = `${down ? `${down} down  ` : ''}${sum} points`;
      if (over > 2.4 && G.riding) {
        const pay = down * (wheel ? 2 : 1) + (down === 10 ? 10 : 0); cards.push(pay); hits += down === 10; n++; G.toast(down === 10 ? 'Strike!' : `${down} pins${wheel && down ? '. Double' : ''}`, down > 6 ? 'good' : '', 1600); if (down === 10) { G.cheer(1); G.fireworks(3); }
        if (n < 5) return rack(); const all = cards.reduce((a, b) => a + b, 0); G.over({ title: hits > 2 ? 'Bowling legend' : 'Game over', won: all > 55, score: all, lines: [['Points', `${all}`], ['Strikes', `${hits}`]], cash: all * 9 }); n = 4;
      }
    }, stop() { pins.dispose(); } };
}

export function slalom(G) {
  const GATES = 22, cones = new Things(G, CONE(), GATES * 2, { r: 0.8, tall: 3.4 }), gates = []; let t = -3.3, late = 0, k = 0, missed = 0, beep = 4, before = 0;
  for (let i = 0; i < GATES; i++) { const x = (i % 2 ? 1 : -1) * (10 + 9 * Math.abs(Math.sin(i * 1.7))), z = FAR + 1130 - i * (88 - i * 0.9); gates.push({ x, z }); for (const s of [-1, 1]) cones.put(x + s * 6.5, z); }
  G.put(0, FAR + 1300, 0); before = G.here.z;
  return { fair: true, hold: () => t < 0, goal: { text: '', left: '' },
    step(dt) {
      t += dt; const c = Math.ceil(-t); if (t < 0 && c < beep && c > 0) { beep = c; G.toast(`${c}`, 'good', 800); G.chime([392]); } else if (t >= 0 && beep) { beep = 0; G.toast('Go!', 'good', 800); G.chime([784, 1047]); }
      const [sx, sz] = ahead(G); if (G.riding) for (const p of cones.all) if (!p.down && touches(G, p, 1.5)) { cones.hit(p, sx * G.ride.speed * 0.9 + (Math.random() - 0.5) * 20, sz * G.ride.speed * 0.9, 14); late += 0.5; G.thud(0.3, 420, 0.08); G.buzz(20); }
      cones.step(dt); const g = gates[k];
      if (g && before > g.z && G.here.z <= g.z) { k++; if (Math.abs(G.here.x - g.x) < 7.5) G.chime([659 + k * 18]); else { missed++; late += 2; G.toast('Missed one. 2 seconds', 'hot', 1100); G.buzz(50); } } before = G.here.z;
      this.goal.text = `Gate ${Math.min(k + 1, GATES)} of ${GATES}`; this.goal.left = `${(Math.max(0, t) + late).toFixed(1)} s`; const q = gates[k]; this.goal.at = q && [q.x, q.z]; this.goal.finish = k === GATES - 1;
      if (k >= GATES) { const time = Math.round((t + late) * 10) / 10; if (!missed) G.fireworks(4); G.over({ title: missed ? 'You made it through' : 'Every gate', won: !missed, score: time, lines: [['Time', `${t.toFixed(1)} s`], ['Added', `${late.toFixed(1)} s`], ['Missed', `${missed}`]], cash: Math.max(60, Math.round(900 - time * 9)) }); }
      else if (t > 150) G.over({ title: 'Too slow', won: false, score: null, lines: [], cash: 0 });
    }, stop() { cones.dispose(); } };
}

// Over a row of cars, and four more each time. The ramp is the airfield's own, at its side.
export function carJump(G) {
  const { jump } = G.abroad.arena.spec, kinds = ['sedan', 'hatch', 'suv'], colors = ['#b3261e', '#e9e6de', '#1f4f9a', '#1a1b1f', '#e0a31a', '#2f7a46', '#7c8288'], most = 48, GAP = 7.2, arena = G.abroad.arena;
  const geo = model('sedan', true), paint = new Float32Array(most * 3), motion = new Float32Array(most * 4); for (let i = 0; i < most; i++) { C.set(colors[i % colors.length]).toArray(paint, i * 3); motion[i * 4 + 3] = 0.25; }
  geo.setAttribute('paint', new THREE.InstancedBufferAttribute(paint, 3)); geo.setAttribute('lamps', new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4)); geo.setAttribute('motion', new THREE.InstancedBufferAttribute(motion, 4));
  const row = new Things(G, geo, most, { material: carPaint() }), solid = []; let cars = 0, cleared = 0, t = 0, gone = false, far = 0, from = 0, wait = 0, done = false;
  const lay = n => { cars = n; row.clear(); for (const p of solid) arena.pieces.splice(arena.pieces.indexOf(p), 1); solid.length = 0; for (let i = 0; i < n; i++) { const z = jump.z - 12 - i * GAP; row.put(jump.x, FAR + z, { yaw: Math.PI / 2 }); const p = piece('box', jump.x, z, { W: 14.2, L: 5.6, H: 4.1 }); solid.push(p); arena.pieces.push(p); } arena.lay(); row.draw(); G.put(jump.x, FAR + jump.z + 430, 0); gone = false; t = wait = 0; G.toast(`${n} cars`, 'good', 1500); };
  const end = title => { if (done) return; done = true; G.over({ title, won: cleared > 20, score: cleared, lines: [['Cars', `${cleared}`], ['Longest jump', `${m(far)} m`]], cash: cleared * 25 }); };
  lay(12);
  return { goal: { text: '', left: '' },
    step(dt) {
      t += dt; const z = G.here.z - FAR, end_ = jump.z - 12 - (cars - 1) * GAP - 4; if (G.ride.air > 0.1 && z < jump.z + 6 && !gone) { gone = true; from = z; }
      this.goal.text = `Clear ${cars} cars`; this.goal.left = gone ? `${m(from - z)} m` : cleared ? `Best ${cleared}` : 'Hit the ramp fast';
      if (gone && !wait && !G.ride.air) { far = Math.max(far, from - z); if (z < end_) { cleared = cars; wait = 0.01; G.pay(cars * 9, `${cars} cars`); G.cheer(1); } else end('You came up short'); }
      if (wait && (wait += dt) > 2 && G.riding) { if (cleared >= most) { G.fireworks(8); end('Every car there is'); } else lay(Math.min(most, cars + 4)); }
      else if (!gone && (z < jump.z - 10 || t > 45)) { if (G.riding) end(t > 45 ? 'Out of time' : 'You missed the ramp'); }
    }, crash() { if (!wait) end('So close'); }, stop() { for (const p of solid) arena.pieces.splice(arena.pieces.indexOf(p), 1); arena.lay(); row.dispose(); } };
}

// Ride on green, stand still on red.
export function lights(G) {
  const END = -1180, frame = shape(add => { for (const s of [-1, 1]) add(tube([s * 74, 0, 0], [s * 74, 96, 0], 2.2, 1.6, 12), '#2b2e33'); add(box(150, 4, 4), '#2b2e33', at(0, 96, 0)); add(box(34, 84, 9), '#111316', at(0, 54, 0)); for (const y of [80, 54, 28]) add(new THREE.CylinderGeometry(12.5, 12.5, 7, 32, 1, true).rotateX(Math.PI / 2), '#111316', at(0, y, 7)); });
  const post = new THREE.Mesh(frame, painted()); post.position.set(-70, 0, FAR + END - 30); post.scale.setScalar(1.5); const bulbs = [['#ff1d12', 80], ['#ffb60a', 54], ['#16ff5c', 28]].map(([c, y]) => { const b = new THREE.Mesh(new THREE.CircleGeometry(11.5, 32), new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); b.position.set(0, y, 5); post.add(b); b.userData.c = new THREE.Color(c); return b; }); G.scene.add(post);
  let now = 2, left = 4, t = 0, caught = 0; G.put(0, FAR + 1250, 0); const show = () => bulbs.forEach((b, i) => b.material.color.copy(b.userData.c).multiplyScalar(i === now ? 1.5 : 0.07)); show();
  return { fair: true, goal: { text: 'Green. Ride', left: '' },
    step(dt) {
      t += dt; left -= dt;
      if (left < 0) { now = now === 2 ? 1 : now === 1 ? 0 : 2; left = now === 2 ? 2.2 + Math.random() * 4 : now === 1 ? 2.5 + Math.random() * 0.9 : 1.6 + Math.random() * 1.8; show(); G.chime(now === 2 ? [784, 1047] : now === 1 ? [523] : [262]); }
      if (now === 0 && G.riding && G.ride.speed > 7) { caught++; now = 2; left = 2.5; show(); G.toast('You moved! Back you go', 'hot', 1700); G.buzz(90); G.put(0, Math.min(FAR + 1250, G.here.z + 200), 0); }
      this.goal.text = ['Red. Stand still', 'Yellow. Brake', 'Green. Ride'][now]; this.goal.late = now === 0; this.goal.left = `${Math.max(0, m(G.here.z - FAR - END))} m  ${clock(t)}`;
      if (G.here.z < FAR + END) { G.fireworks(5); G.over({ title: caught ? 'You made it' : 'Never caught', won: true, score: Math.round(t * 10) / 10, lines: [['Time', clock(t)], ['Caught', `${caught}`]], cash: Math.max(100, Math.round(1100 - t * 5 - caught * 90)) }); } else if (t > 240) G.over({ title: 'Too slow', won: false, score: null, lines: [], cash: 0 });
    }, stop() { post.removeFromParent(); frame.dispose(); } };
}

// A row of tricks that grows by one each time. Watch it, then do it.
export function memory(G) {
  const T = [0, 1, 2, 3, 5, 6, 7, 8], name = i => TRICKS[i].ground.name, row = []; let t = 1.5, at_ = -1, n = 0, showing = true, mate = null;
  const more = () => { let i; do i = T[Math.random() * T.length | 0]; while (i === row.at(-1)); row.push(i); showing = true; at_ = -1; t = 1.4; }; more();
  const end = title => G.over({ title, won: row.length > 5, score: row.length - 1, lines: [['Tricks remembered', `${row.length - 1}`], ['It was', name(row[Math.max(0, n)] ?? row.at(-1))]], cash: (row.length - 1) ** 2 * 22 });
  return { closed: true, goal: { text: 'Watch', left: '' },
    step(dt) {
      mate ||= G.mate(0); t -= dt;
      if (showing) { this.goal.text = at_ < 0 ? 'Watch' : name(row[at_]); this.goal.left = `${Math.max(0, at_ + 1)} of ${row.length}`; if (t < 0) { at_++; if (at_ >= row.length) { showing = false; n = 0; t = 12; G.forget(); G.toast('Your turn', 'good', 1300); G.chime([784, 1047]); } else { t = row.length > 5 ? 0.95 : 1.25; G.chime([392 + T.indexOf(row[at_]) * 62]); mate?.show?.(row[at_]); } } return; }
      this.goal.text = `Trick ${n + 1} of ${row.length}`; this.goal.left = `${Math.ceil(t)}`; this.goal.late = t < 4; const did = G.lastTrick();
      if (did) { if (did === name(row[n])) { n++; t = 11; G.chime([523 + n * 50]); if (n >= row.length) { G.pay(row.length * 30, `${row.length} in a row`); G.cheer(); more(); } } else { G.toast(`${did}?`, 'hot', 1500); end('Wrong trick'); } } else if (t < 0) end('Too slow');
    }, crash() { t = Math.max(t, 6); } };
}

// Cross each line at just the speed that is asked for.
export function speedTrap(G) {
  const n = 6, top = Math.min(G.top, 230), arch = shape(add => { for (const s of [-1, 1]) add(tube([s * 22, 0, 0], [s * 22, 24, 0], 0.7, 0.7, 10), '#d8dbe0'); add(box(46, 7, 1.4), '#111316', at(0, 25, 0)); add(box(44, 0.12, 2.2), '#f4f2ec', at(0, 0.07, 0)); }), gates = []; let k = 0, sum = 0, before = 0, close = 0;
  for (let i = 0; i < n; i++) { const want = top * [0.3, 0.55, 0.38, 0.72, 0.25, 0.6][i] * (0.9 + Math.random() * 0.2), c = document.createElement('canvas'); c.width = 512; c.height = 78; const g = c.getContext('2d'); g.fillStyle = '#101216'; g.fillRect(0, 0, 512, 78); g.fillStyle = '#ffd24a'; g.font = '800 64px "Roboto Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(G.mph(want).toUpperCase(), 256, 42);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(arch, painted()), face = new THREE.Mesh(new THREE.PlaneGeometry(45, 6.6), new THREE.MeshBasicMaterial({ map, toneMapped: false })); face.position.set(0, 25, 0.75); o.add(face); o.position.set(0, 0, FAR + 900 - i * 370); o.castShadow = true; G.scene.add(o); gates.push({ o, want, z: o.position.z, map }); }
  G.put(0, FAR + 1250, 0); before = G.here.z;
  return { fair: true, goal: { text: '', left: '' },
    step() {
      const g = gates[k], z = G.here.z; this.goal.text = `Cross at ${G.mph(g.want)}`; this.goal.left = `${k + 1} of ${n}  ${sum} points`;
      if (before > g.z && z <= g.z) { const off = Math.abs(G.ride.speed - g.want) / top, got = Math.max(0, Math.round(100 - off * 520)); sum += got; k++; close += got > 90; G.toast(`${G.mph(G.ride.speed)}  +${got}`, got > 75 ? 'good' : got ? '' : 'hot', 1500); G.chime(got > 75 ? [784, 1047] : [440]); if (got > 90) G.cheer(0.6);
        if (k >= n) { k = n - 1; if (sum > 450) G.fireworks(4); G.over({ title: sum > 500 ? 'Like a machine' : sum > 350 ? 'Good feel' : 'All over the place', won: sum > 350, score: sum, lines: [['Points', `${sum} of ${n * 100}`], ['Spot on', `${close}`]], cash: Math.round(sum * 1.6) }); } }
      before = z;
    }, stop() { for (const g of gates) { g.o.removeFromParent(); g.map.dispose(); } arch.dispose(); } };
}

const COLORS = ['#e0202c', '#1f6fe0', '#ffc21a', '#22b455', '#a63ae0', '#ff6ab0'];
export function balloons(G) {
  const N = 46, geo = shape(add => { add(new THREE.SphereGeometry(1.5, 22, 16).scale(1, 1.18, 1), '#ffffff'); add(new THREE.ConeGeometry(0.26, 0.4, 10), '#ffffff', at(0, -1.9, 0)); add(tube([0, -2, 0], [0.1, -5.4, 0.1], 0.03, 0.03, 4), '#d8d8d8'); }), all = new Things(G, geo, N, { material: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.93 }) });
  const set = t => { const a = G.here.yaw + Math.PI + (Math.random() - 0.5) * 2.6, r = 45 + Math.random() * 170; t.x = clamp(G.here.x + Math.cos(a) * r, -190, 190); t.z = clamp(G.here.z + Math.sin(a) * r, FAR - 1250, FAR + 1250); t.gold = Math.random() < 0.12; t.high = t.gold ? 11 + Math.random() * 5 : 4.5 + Math.random() * 3.6; t.color = t.gold ? '#ffd76a' : COLORS[Math.random() * 6 | 0]; t.size = t.gold ? 1.5 : 1; t.y = -6; t.w = Math.random() * 9; return t; };
  G.put(0, FAR + 900, 0); for (let i = 0; i < N; i++) set(all.put(0, 0)); let left = 60, n = 0, t = 0, gold = 0, row = 0, due = 0;
  return { goal: { text: '', left: '' },
    step(dt) {
      left -= dt; t += dt; if ((due -= dt) < 0) row = 0; const [sx, sz] = ahead(G), p = Math.max(0, G.ride.rel || 0), h = G.riding ? Math.max(0, G.high) : 0, spots = [[0, 4.5 + h], [3.6 * Math.cos(p), 2 + h + 4.4 * Math.sin(p)], [-1, 7 + h]];
      for (const b of all.all) { const want = b.high + Math.sin(t * 1.4 + b.w) * 0.4; b.y += (want - b.y) * Math.min(1, dt * 1.6); b.yaw += dt * 0.3; if (!G.riding) continue; const r = 2.5 * b.size; if (spots.some(([f, y]) => Math.hypot(b.x - G.here.x - sx * f, b.z - G.here.z - sz * f) < r && Math.abs(b.y - y) < r + 0.4)) { row++; due = 1.6; const got = b.gold ? 5 : 1; n += got; gold += b.gold ? 1 : 0; G.thud(0.35, 1500 + Math.random() * 500, 0.05); G.chime([b.gold ? 1319 : 660 + Math.min(row, 10) * 55]); G.buzz(12); if (row % 5 === 0) G.pay(row * 8, `${row} in a row`); set(b); } else if (Math.hypot(b.x - G.here.x, b.z - G.here.z) > 300) set(b); }
      all.draw(); this.goal.text = `${n} popped`; this.goal.left = clock(Math.ceil(left)); this.goal.late = left < 10;
      if (left < 0) G.over({ title: n > 60 ? 'Nothing left' : 'Time is up', won: n > 30, score: n, lines: [['Balloons', `${n}`], ['Golden ones', `${gold}`]], cash: n * 14 });
    }, stop() { all.dispose(); } };
}

export function coinRush(G) {
  const N = 60, geo = shape(add => { add(new THREE.CylinderGeometry(1.25, 1.25, 0.24, 30).rotateX(Math.PI / 2), '#f0b429'); add(new THREE.TorusGeometry(1.2, 0.14, 8, 36), '#ffd766'); for (const s of [-1, 1]) add(box(0.3, 1.1, 0.06), '#ffe9a8', at(0, 0, s * 0.14)); }), all = new Things(G, geo, N, { material: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.85, roughness: 0.25, emissive: '#7a4d00', emissiveIntensity: 0.5 }) });
  G.put(0, FAR + 900, 0); for (let i = 0; i < N; i++) all.put(0, 0, { off: true }); let left = 60, n = 0, t = 0, strings = 0, one = 0, pitch = 0;
  const string = () => { // a winding row of ten, ahead of him, and turned back towards the middle near the edge
    let { x, z, yaw } = G.here; x -= Math.sin(yaw) * 70; z -= Math.cos(yaw) * 70; const home = Math.atan2(x, z - FAR), out = Math.abs(x) > 130 || Math.abs(z - FAR) > 950; if (out) yaw = home; const bend = (Math.random() - 0.5) * 0.24; for (let i = 0; i < 10; i++) { const c = all.all[(strings * 10 + i) % N]; c.x = clamp(x, -215, 215); c.z = clamp(z, FAR - 1300, FAR + 1300); c.off = false; c.y = 2.6; yaw += bend; x -= Math.sin(yaw) * 11; z -= Math.cos(yaw) * 11; } strings++; }; string();
  return { goal: { text: '', left: '' },
    step(dt) {
      left -= dt; t += dt; for (const c of all.all) { c.yaw = t * 3; if (!c.off && G.riding && G.high < 6 && touches(G, c, 2.9)) { c.off = true; const got = G.up ? 2 : 1; n += got; one += got - 1; pitch = Math.min(12, pitch + 1); G.chime([784 + pitch * 40]); } }
      pitch = Math.max(0, pitch - dt * 1.5); all.draw(); const live = all.all.filter(c => !c.off).sort((a, b) => Math.hypot(a.x - G.here.x, a.z - G.here.z) - Math.hypot(b.x - G.here.x, b.z - G.here.z)); if (live.length < 7 || Math.hypot(live[0].x - G.here.x, live[0].z - G.here.z) > 190) { string(); } const c = live[0]; this.goal.at = c && [c.x, c.z];
      this.goal.text = `${n} coins${G.up ? '  x2' : ''}`; this.goal.left = clock(Math.ceil(left)); this.goal.late = left < 10;
      if (left < 0) G.over({ title: n > 100 ? 'Rich' : 'Time is up', won: n > 50, score: n, lines: [['Coins', `${n}`], ['Extra on one wheel', `${one}`]], cash: n * 12 });
    }, stop() { all.dispose(); } };
}

// A full cup on the tank: smooth on the gas, the brakes and the bars, or it is on his trousers.
export function coffee(G) {
  const LONG = 4200; let far = 0, was = G.d, v = G.ride.speed, full = 100, t = 0, a = 0, air = 0, told = 0;
  return { fair: true, closed: true, goal: { text: 'Do not spill it', left: '' },
    step(dt) {
      t += dt; const step = gap(was, G.d); was = G.d; if (Math.abs(step) < 9) far += step; a += ((G.ride.speed - v) / dt / UNITS / 9.81 - a) * Math.min(1, dt * 6); v = G.ride.speed;
      let spill = Math.max(0, Math.abs(a) - 0.3) * 22 + Math.max(0, Math.abs(G.ride.lean) - 0.2) * 34 + Math.max(0, Math.abs(G.ride.pitchVel || 0) - 0.8) * 6; if (G.ride.air) { air += dt; spill += 5; } else if (air > 0.2) { full -= Math.min(30, air * 18); air = 0; } else air = 0; if (G.riding && t > 1) full -= spill * dt;
      if (spill > 6 && t - told > 2.2) { told = t; G.toast('Easy!', 'hot', 800); G.buzz(25); }
      this.goal.text = `Cup ${'▮'.repeat(clamp(Math.ceil(full / 10), 0, 10)).padEnd(10, '▯')}`; this.goal.late = full < 35; this.goal.left = `${Math.max(0, m(LONG - far))} m  ${clock(95 - t)}`;
      if (full <= 0) G.over({ title: 'All over your trousers', won: false, score: null, lines: [['Ridden', `${m(far)} m`]], cash: 20 });
      else if (far > LONG) { if (full > 70) G.fireworks(3); G.over({ title: full > 85 ? 'Not a drop' : 'Delivered', won: true, score: Math.round(full), lines: [['Left in the cup', `${Math.round(full)}%`], ['Time', clock(t)]], cash: Math.round(150 + full * 8) }); }
      else if (t > 95) G.over({ title: 'It went cold', won: false, score: null, lines: [['Ridden', `${m(far)} m`]], cash: 30 });
    }, crash() { full -= 60; } };
}

export function stoppies(G) {
  let left = 75, best = 0, now = 0, was = null, n = 0; G.put(0, FAR + 1250, 0);
  return { fair: true, goal: { text: 'Get fast, lean forward and brake', left: '' },
    step(dt) {
      left -= dt; const me = { x: G.here.x, z: G.here.z }, on = G.riding && !G.ride.air && G.ride.nose > 0.4;
      if (on) { if (!now) n++; now += Math.max(0.001, was ? Math.min(6, Math.hypot(me.x - was.x, me.z - was.z)) : 0); } else if (now) { const d = now / UNITS; if (d > best) { best = d; G.best(Math.round(d * 10) / 10); G.pay(d * 12, `${d.toFixed(1)} m`); } else if (d > 2) G.toast(`${d.toFixed(1)} m`, '', 1200); now = 0; } was = me;
      this.goal.text = now ? `${(now / UNITS).toFixed(1)} m` : best ? `Best ${best.toFixed(1)} m` : 'Get fast, lean forward and brake'; this.goal.left = clock(Math.ceil(left)); this.goal.late = left < 10;
      if (left < 0 && !now) G.over({ title: best > 20 ? 'Nose king' : 'Time is up', won: best > 12, score: Math.round(best * 10) / 10 || null, lines: [['Longest', `${best.toFixed(1)} m`], ['Stoppies', `${n}`]], cash: Math.round(best * 30) });
    }, crash() { now = 0; } };
}
