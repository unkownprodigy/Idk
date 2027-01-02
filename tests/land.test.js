// node tests/land.test.js [bike] : the open world. Is all of it fit to ride on?
import assert from 'node:assert/strict';
import * as land from '../js/land.js';
import { BIKES } from '../js/config.js';
import * as town from '../js/town.js';
import { locate } from '../js/ramps.js';
import { newRide, stepRide, wrapAngle, fit } from '../js/physics.js';

const DT = 1 / 120, BIKE = +process.argv[2] || 0, MAPS = BIKES[BIKE].maps; // which bike
fit(BIKE);
const { grid } = land.survey();
let tall = 0, steep = 0;
for (const h of grid) { assert(h >= 0 && h < 40); tall = Math.max(tall, h); }
for (let x = -250; x <= 250; x += 10) for (let z = -1750; z <= 1750; z += 10) for (const yaw of [0, 0.8, 1.57, 2.4]) {
  const o = land.ground(x, z, yaw, {});
  assert(Number.isFinite(o.h + o.k + o.b), 'the ground is there');
  if (o.soft && locate(x, z).x < 31) steep = Math.max(steep, Math.abs(o.k));
}
console.log(`Highest hill ${(tall / 3).toFixed(0)} m, steepest ${(Math.atan(steep) * 57.3).toFixed(0)} degrees`);
assert(steep < 0.65, 'no slope is a wall');
for (let d = 0; d < 6.28; d += 0.1) assert.equal(land.height(300 * Math.cos(d), 1500 * Math.sign(Math.sin(d)) + 300 * Math.sin(d)) < 0.01, true, 'the highway stays level');
for (const [x, z] of land.TRAIL) assert(!land.bump(x, z, 5), 'nothing stands on the trail');

for (let u = 0; u < 600; u += 4) {
  const { x, z, yaw } = land.START, at = [x - Math.sin(yaw) * u, z - Math.cos(yaw) * u];
  assert(land.roomy(...at) && !land.bump(...at, 4) && locate(...at).x < -40, 'a clear run to learn on');
}
// The city: the streets are open from end to end, the ground is level, and every wall is where it can be seen.
for (const x of town.AVENUES) for (let z = town.SOUTH + 60; z > town.NORTH; z -= 3) assert(!town.box(x, z, 5, 0, {}) && !land.bump(x, z, 5), 'the avenues are clear');
for (const z of town.CROSS) for (let x = -264; x < 264; x += 3) assert(!town.box(x, z, 5, 0, {}) && !land.bump(x, z, 5) && Math.abs(land.height(x, z)) < 0.01, 'and so are the streets across them');
for (const b of town.BUILDINGS) if (!b.out) assert(town.box((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 0, 0, {}) && Math.abs(b.x0) < town.SIDE - 3 && b.x1 < town.SIDE - 3, 'a building is solid');
for (const c of town.CROWD) assert(!town.box(c.x, c.z, 0.5, 0, {}), 'nobody stands in a wall');

// A rider in the open: where he is, which way he points, and the bike itself.
function rider(x, z, yaw, speed) {
  const s = { ...newRide(), speed }, p = { x, z, yaw, s };
  s.height += land.height(x, z) / 3;
  p.go = (input, map) => {
    stepRide(s, { throttle: 0, brake: 0, steer: 0, weight: 0, ...input }, map, 100, DT, true, (u, o) => land.ground(p.x - Math.sin(p.yaw) * u * 3, p.z - Math.cos(p.yaw) * u * 3, p.yaw, o));
    p.yaw = wrapAngle(p.yaw - s.yaw * DT);
    p.x -= Math.sin(p.yaw) * s.speed * DT;
    p.z -= Math.cos(p.yaw) * s.speed * DT;
    return s.looped ? 'looped' : s.endo ? 'over the bars' : s.crashed;
  };
  return p;
}
// Every ramp takes a learner up, into the air and down again in one piece, with a second to spare before anything is in his way.
for (const r of land.JUMPS) for (const speed of [45, 60, 75, 90]) {
  const p = rider(r.x + r.sin * 45, r.z + r.cos * 45, r.yaw, speed);
  let air = 0, far = '', down = 0;
  for (let t = 0; t < 9 && !far && down < 1; t += DT) {
    far = p.go({ throttle: 1 }, MAPS[2]);
    air = Math.max(air, p.s.air);
    if (air > 1 && !p.s.air) down ||= DT;
    if (down) down += DT;
    const at = [p.x - Math.sin(p.yaw) * 5, p.z - Math.cos(p.yaw) * 5];
    const above = (p.s.height - 0.93) * 3 - land.height(p.x, p.z);
    if (land.bump(...at, 0.5, above)) far ||= 'into a palm or a rock';
    far ||= town.box(...at, 0.8, above, {})?.what || '';
    if (Math.abs(r.x) < 300 && locate(...at).x > 31) far ||= 'off the far side of the road';
    if (down && land.rampAt(...at, {})) far ||= 'on to another ramp';
  }
  assert.equal(far, '', `${r.name} at ${r.x.toFixed(0)}, ${r.z.toFixed(0)}: ${far} at ${speed}`);
  assert(air > 2, `${r.name} at ${r.x.toFixed(0)}, ${r.z.toFixed(0)} throws him up: ${air.toFixed(2)} s at ${speed}`);
}
// Riders who go wherever they like, on two wheels or on one. The side of a ramp turns them away, and after a fall
// they set off again from the last place with a clear way on, as in the game.
let seed = 9;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const clear = p => { for (let f = 6; f < 60; f += 6) if (!land.roomy(p.x - Math.sin(p.yaw) * f, p.z - Math.cos(p.yaw) * f)) return false; return true; };
let fell = 0, rode = 0;
for (const map of MAPS) for (const wheelie of [false, true]) {
  let p = rider(land.START.x, land.START.z, land.START.yaw, 0), safe = land.START, falls = 0, up = 0, far = 0, want = 0, top = 0;
  const wall = {};
  for (let t = 0; t < 60; t += DT) {
    if (random() < 0.006) want = (random() - 0.5) * 1.6;
    const s = p.s, e = (s.rel - s.balance + s.pitchVel * 0.3) * 57.3, steer = want;
    let input = { throttle: 1, steer };
    if (!s.air && !s.front) input = { throttle: e < -3 ? 1 : 0, weight: wheelie ? Math.max(-1, Math.min(1, (-6 - e) / 14)) : 0, brake: e > 12 ? 1 : 0, steer };
    else if (!s.air && wheelie) input.weight = s.speed < 40 ? -0.3 : 0.4;
    const end = p.go(input, map);
    assert(Number.isFinite(s.height + s.pitch + s.speed + p.x + p.yaw), 'the sums hold');
    assert(s.height * 3 - land.height(p.x, p.z) > -1, 'he never sinks into a hill');
    top = Math.max(top, s.air);
    far += s.speed * DT;
    if (!s.front && !s.air) up += DT;
    if (locate(p.x, p.z).x > 20) p.yaw += 2 * DT; // he turns back at the road
    if (land.meets(p.x - Math.sin(p.yaw) * 4, p.z - Math.cos(p.yaw) * 4, p.x - Math.sin(p.yaw) * 5, p.z - Math.cos(p.yaw) * 5, s.height - 1.05, (s.height - 0.93) * 3 - land.height(p.x, p.z), wall)) p.yaw = Math.atan2(-wall.x, -wall.z);
    if (end) { falls++; p = rider(safe.x, safe.z, safe.yaw, 0); } else if (!s.air && s.speed > 12 && Math.floor(t * 2.5) > Math.floor((t - DT) * 2.5) && clear(p)) safe = { x: p.x, z: p.z, yaw: p.yaw };
  }
  console.log(`${map.name}, ${wheelie ? 'wheelies' : 'just gas'}: ${(far / 3).toFixed(0)} m, ${(up / 0.6).toFixed(0)}% on one wheel, ${top.toFixed(1)} s in the air, ${falls} falls`);
  assert(falls <= 3, 'it can be ridden');
  assert(far / 3 > 800, 'and he gets somewhere');
  fell += falls; rode += far / 3000;
}
console.log(`${fell} falls in ${rode.toFixed(1)} km`);
console.log('ok');
