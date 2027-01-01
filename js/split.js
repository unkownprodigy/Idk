// Two riders on one screen. The second rides the same physics as everybody, from a second controller (or the other half of the keyboard), and has half the picture.
import * as THREE from 'three';
import { BIKES, PHYSICS as P, UNITS } from './config.js';
import { Mate } from './crew.js';
import { Puppet } from './mates.js';
import { place, gap, EDGE, rampNear, ground } from './ramps.js';
import { stepRide, newRide, fit } from './physics.js';
import { TRICKS, HANDS, DRAG } from './score.js';
import { secondPad, share } from './pad.js';
import * as land from './land.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), curve = (v, dead) => Math.abs(v) < dead ? 0 : Math.sign(v) * ((Math.abs(v) - dead) / (1 - dead)) ** 1.35, STEP = 1 / 120;
// Where the second one's hands are: on a controller, or on the number pad.
function hands(keys) {
  const p = secondPad(), b = p?.buttons || [], on = (...c) => c.some(k => keys[k]) ? 1 : 0;
  return { gas: Math.max(b[7] || 0, on('Numpad8')), stop: Math.max(b[6] || 0, on('Numpad5')), steer: clamp((p ? curve(p.axes[0], 0.14) : 0) + on('Numpad6') - on('Numpad4'), -1, 1), weight: clamp((p ? curve(p.axes[1], 0.18) : 0) + on('Numpad2', 'Numpad0') - on('Numpad9'), -1, 1),
    tricks: [b[2] > 0.4 || keys.Numpad1, b[3] > 0.4 || keys.Numpad3, b[1] > 0.4 || keys.Numpad7, b[0] > 0.4 || keys.NumpadDecimal] };
}
export class Second extends Mate {
  constructor() { super(0); Object.assign(this, { up: 0, best: 0, total: 0, falls: 0, moves: 0, thump: 0, touched: 0 }); }
  fall(why) { super.fall(why); this.falls++; this.down = 2.6; }
  // him: the first one. h: what his hands do.
  step(dt, him, cars, map, h) {
    if (this.down) { if ((this.down -= dt) <= 0) { this.down = 0; this.join(him, true); } return; }
    if (!this.on || this.free !== him.free) return this.join(him, true);
    const far = him.free ? Math.hypot(this.px - him.px, this.pz - him.pz) : Math.abs(gap(him.d, this.d)); if (far > 620) return this.join(him, true);
    const { ride, input } = this, e = k => 1 - Math.exp(-k * dt), stop = h.stop, gas = h.gas * (1 - stop);
    input.throttle += (gas - input.throttle) * e(12); input.brake += (stop - input.brake) * e(12); input.steer += (h.steer - input.steer) * e(14); input.weight += (h.weight - input.weight) * e(18); input.pull = 0; input.heading = him.free ? undefined : this.heading;
    const steady = this.lifted; this.tricks.forEach((k, i) => { const want = h.tricks[i] && (steady || ride.air > 0.15); if (want && !k.on) Object.assign(k, { on: true, t: 0, air: !!ride.air, side: i === DRAG ? (input.steer < 0 ? -1 : 1) : -1, paid: false }); else if (!want) k.on = false; if (k.on && (k.t += dt) > 0.6 && !k.paid) { k.paid = true; this.moves++; } });
    input.trick = this.tricks.some(k => k.on) ? 1 : 0; input.free = this.tricks[HANDS].on ? 1 : 0; this.hung = (this.hung || 0) + ((this.tricks[DRAG].on ? 1 : 0) - (this.hung || 0)) * Math.min(1, dt * 5); input.hang = this.hung > 0.02 ? this.hung : 0;
    stepRide(ride, input, map, 100, dt, true, him.free || rampNear(this.d, this.x, ride.air ? 900 : 420) ? (u, o) => this.under(u * UNITS, o) : undefined);
    if (him.free) this.across(dt); else { const was = this.x; this.along(dt); if (Math.abs(this.x) > EDGE - 1.01 && was !== this.x) { this.heading *= 0.5; ride.speed *= 0.995; } this.late = 0; this.hit(cars); }
    this.thump = Math.max(this.thump, ride.landing); this.up = this.lifted ? this.up + dt : 0; if (this.lifted) { this.total += dt; this.best = Math.max(this.best, this.up); }
    const why = ride.looped ? 'Looped out' : ride.endo ? 'Over the bars' : ride.crashed; if (why && !this.down) this.fall(why);
  }
}
const LOOK = { top: '#b3161c', legs: '#17181b', shoes: '#e9e7e2', head: 'cross', paint: '#c01a20' };
export class Split {
  constructor({ scene, clothes, wheelOut, bike, keys }) {
    Object.assign(this, { keys, bike, spare: 0, who: { name: 'Player 2', bike, paint: '#c81f27', wrap: 0, look: LOOK } }); this.him = new Second(); this.puppet = new Puppet(scene, clothes, wheelOut(bike), this.who); this.puppet.tag.visible = false;
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.3, 9000); this.eye = new THREE.Vector3(); this.aim = new THREE.Vector3(); this.yaw = null; this.lift = 0; share(true);
  }
  // me: the first rider, as the crew sees him. refit: gives the physics back to his own bike.
  step(dt, me, cars, clock, refit) {
    const { him, puppet } = this, n = Math.floor((this.spare = Math.min(this.spare + dt, 0.1)) / STEP), h = hands(this.keys); this.spare -= n * STEP; fit(this.bike); him.thump = 0;
    for (let i = 0; i < n; i++) { puppet.glide.note(him); him.step(STEP, me, cars, BIKES[this.bike].maps[Math.min(me.motor, BIKES[this.bike].maps.length - 1)], h); }
    const easy = him.on && !him.down; if (easy) puppet.glide.to(him, this.spare / STEP); else puppet.glide.forget(); puppet.draw(him, dt, this.camera, clock, 999); this.look(dt); if (easy) puppet.glide.back(him); puppet.tag.visible = false; refit();
  }
  look(dt) {
    const { him, camera, eye, aim } = this, f = him.free, p = f ? { x: him.px, z: him.pz, yaw: him.yaw } : (q => ({ x: q.x + him.x * Math.cos(q.yaw), z: q.z - him.x * Math.sin(q.yaw), yaw: q.yaw - him.heading * 0.4 }))(place(him.d)), base = f ? land.height(p.x, p.z) : 0;
    const jump = this.yaw === null || Math.hypot(p.x - this.x, p.z - this.z) > 30; if (jump) { this.yaw = p.yaw; this.floor = base; } this.x = p.x; this.z = p.z; if (him.down && him.down > 0.1 && !jump) return;
    this.yaw += Math.atan2(Math.sin(p.yaw - this.yaw), Math.cos(p.yaw - this.yaw)) * Math.min(1, dt * 4); const high = Math.max(0, him.ride.height - 0.9) * UNITS; this.lift += ((f ? Math.max(base, high - 1) : high) - this.lift) * (jump ? 1 : Math.min(1, dt * 8));
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), back = 15, side = 1.6; eye.set(p.x + s * back + c * side, this.lift + 6.2, p.z + c * back - s * side); if (f) eye.y = Math.max(eye.y, land.height(eye.x, eye.z) + 1.8); aim.set(p.x - s * 9, this.lift + 3.4, p.z - c * 9);
    camera.position.copy(eye); camera.lookAt(aim);
  }
  // Both halves: side by side, or one above the other on a tall screen. first: his camera.
  draw(renderer, scene, first) {
    const size = renderer.getSize(new THREE.Vector2()), { x: w, y: h } = size, tall = h > w, was = [first.aspect, renderer.shadowMap.autoUpdate]; renderer.setScissorTest(true); this.tall = tall;
    [first, this.camera].forEach((cam, i) => { const [x, y, W, H] = tall ? [0, i ? 0 : h / 2, w, h / 2] : [i * w / 2, 0, w / 2, h]; cam.aspect = W / H; if (i) cam.fov = clamp(64 + (1.1 - cam.aspect) * 12, 55, 76) + this.him.ride.speed * 0.06; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); renderer.setViewport(x, y, W, H); renderer.setScissor(x, y, W, H); renderer.render(scene, cam); renderer.shadowMap.autoUpdate = false; });
    renderer.shadowMap.autoUpdate = was[1]; renderer.setScissorTest(false); renderer.setViewport(0, 0, w, h); first.aspect = was[0]; first.updateProjectionMatrix();
  }
  dispose() { share(false); this.puppet.dispose(); }
}

// The duel: two minutes, and whoever was on the back wheel longest has won.
const LONG = 120;
export const duel = G => {
  const split = new Split({ scene: G.scene, clothes: G.clothes, wheelOut: G.wheelOut, bike: G.save.bike === 6 ? 0 : G.save.bike, keys: G.keys }); let t = 0, mine = 0, best = 0, told = false;
  const put = (id, text) => { const e = document.getElementById(id); if (e && e.textContent !== text) e.textContent = text; };
  document.body.classList.add('split');
  return { split, goal: { text: 'Longest on one wheel wins', left: '' },
    step(dt) {
      if (!told) { told = true; G.toast(secondPad() ? 'Player 2 has the second controller' : 'Player 2: a controller, or the number pad. 8 gas, 2 lift, 4 and 6 steer', '', 5000); }
      t += dt; split.step(dt, G.him(), G.cars(), G.clock(), G.refit); const { him } = split; if (G.up) mine += dt; best = Math.max(best, G.wheel);
      document.body.classList.toggle('stacked', innerHeight > innerWidth); put('one', `Player 1  ${mine.toFixed(1)} s`); put('two', `Player 2  ${him.total.toFixed(1)} s`); this.goal.left = `${Math.floor(Math.max(0, LONG - t) / 60)}:${String(Math.floor(Math.max(0, LONG - t) % 60)).padStart(2, '0')}`; this.goal.late = LONG - t < 10;
      if (t >= LONG) { const a = mine, b = him.total; G.over({ title: Math.abs(a - b) < 0.05 ? 'A tie' : a > b ? 'Player 1 wins' : 'Player 2 wins', won: a > b, score: Math.round(a * 10) / 10, lines: [['Player 1', `${a.toFixed(1)} s, longest ${best.toFixed(1)}`], ['Player 2', `${b.toFixed(1)} s, longest ${him.best.toFixed(1)}`]], cash: 200 }); }
    },
    stop() { split.dispose(); document.body.classList.remove('split', 'stacked'); } };
};
