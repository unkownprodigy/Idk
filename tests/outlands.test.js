// node tests/outlands.test.js : the mountain, the motocross park, the island and the swell can all be ridden.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as land from '../js/land.js';
import * as L from '../js/outlands.js';
import { newRide, stepRide, fit, wrapAngle } from '../js/physics.js';
import { BIKES } from '../js/config.js';
import { Explore, PLACES_, LINE_, MEDALS } from '../js/explore.js';
fit(0); land.survey(); land.level(0);
const DT = 1 / 120;
// Follows a path as a rider would: looks ahead, and keeps to a speed. way: [x, z] points.
function follow(path, { speed, secs, map = 0, start = 0, closed = false, hop = false }) {
  let i = start, [x, z] = path[i], yaw = Math.atan2(x - path[i + 3][0], z - path[i + 3][1]), air = 0, top = 0; const s = { ...newRide(), speed: speed * 0.6 }, o = {}; s.height += land.height(x, z) / 3; let t = 0, round = 0;
  for (; t < secs; t += DT) {
    for (let k = 0; k < 40; k++) { const n = closed ? (i + 1) % path.length : Math.min(path.length - 1, i + 1); if (Math.hypot(path[n][0] - x, path[n][1] - z) < 16 + s.speed * 0.3) { if (n < i) round++; if (n === i) return { t, x, z, air, top, fell: '' }; i = n; } else break; }
    if (round && i > start) return { t, x, z, air, top, fell: '' };
    const want = wrapAngle(Math.atan2(x - path[i][0], z - path[i][1]) - yaw), e = (s.rel || 0) * 57;
    if (!s.air) yaw = wrapAngle(yaw + Math.max(-2, Math.min(2, want * 4)) * DT);
    const most = speed * Math.max(0.5, 1 - Math.abs(want) * 1.4);
    stepRide(s, { throttle: s.speed < most && e < 14 ? 1 : 0, brake: s.speed > most + 9 ? 0.5 : 0, steer: 0, weight: s.air ? 0 : e > 3 ? 1 : 0 }, BIKES[0].maps[map], 100, DT, true, (u, q) => land.ground(x - Math.sin(yaw) * u * 3, z - Math.cos(yaw) * u * 3, yaw, q));
    const nx = x - Math.sin(yaw) * s.speed * DT, nz = z - Math.cos(yaw) * s.speed * DT, hit = land.meets(x, z, nx, nz, s.height - 1.05, (s.height - 0.93) * 3 - land.height(x, z), o);
    if (hit || s.looped || s.endo || s.crashed) return { t, x, z, air, top, fell: hit || s.crashed || (s.looped ? 'looped' : 'over the bars') };
    x = nx; z = nz; air = Math.max(air, s.air || 0); top = Math.max(top, land.height(x, z));
  }
  return { t, x, z, air, top, fell: 'never got there' };
}
test('the trail climbs to the top of the mountain and comes down to the ramp', () => { const r = follow(L.CLIMB, { speed: 55, secs: 120 }); assert.equal(r.fell, '', JSON.stringify(r)); assert.ok(r.top > 140); });
test('a lap of the park', () => { for (const speed of [38, 52, 62]) { const r = follow(L.TRACK, { speed, secs: 160, start: 2, closed: true }); console.log('lap', speed, JSON.stringify(r)); if (speed < 60) assert.equal(r.fell, '', JSON.stringify(r)); } });
test('the trees leave the trail alone, and the cabin stands clear', () => { for (const [x, z] of L.CLIMB) assert.ok(land.roomy(x, z), `${x}, ${z}`); for (const [x, z] of L.TRACK) assert.ok(land.roomy(x, z), `${x}, ${z}`); assert.ok(L.TREES.length > 200); });
test('the sea rises and falls, but not at the beach, by the pier or at a ramp', () => {
  let low = 9, high = -9; for (let t = 0; t < 30; t += 0.5) { L.tide.t = t; const h = L.swell(820, 1200); low = Math.min(low, h); high = Math.max(high, h); assert.equal(L.swell(460, 300), 0); assert.ok(Math.abs(L.swell(600, -437)) < 0.01); for (const r of L.FLOATS) assert.equal(L.swell(r.x, r.z), 0); }
  L.tide.t = 0; assert.ok(high - low > 2 && high - low < 7, `${low} ${high}`);
});
test('the island is land, and can be ridden on to from the water', () => { assert.ok(land.height(1560, 640) > 10); let last = land.height(1340, 640), most = 0; for (let x = 1341; x < 1560; x++) { const h = land.height(x, 640); most = Math.max(most, Math.abs(h - last)); last = h; } assert.ok(most < 0.6, most); });
test('places: each can be set down at and ridden to, and counts once', () => {
  const save = {}, e = new Explore(save); assert.equal(PLACES_.length, 12);
  for (const p of PLACES_) { assert.ok(land.roomy(p.go[0], p.go[1]), `${p.id} sets him down in something`); for (let f = 6; f < 70; f += 6) assert.ok(!land.bump(p.go[0] - Math.sin(p.go[2]) * f, p.go[1] - Math.cos(p.go[2]) * f, 2), `${p.id} has something in the way at ${f}`); }
  e.send('beach'); assert.equal(e.look(1, 420, 700), null); e.look(1, 420, 1000); assert.equal(e.look(1, 420, 700).id, 'beach'); assert.equal(e.look(1, 420, 700), null); assert.equal(save.spots.length, 1);
});
test('a lap is timed from the arch and only counts all the way round', () => {
  const save = {}, e = new Explore(save); let n = 0, got; const go = (from, to, by = 1) => { for (let i = from; i !== to; i += by) { const r = e.race(0.1, ...L.TRACK[(i + 432) % 432]); if (r) { n++; got = r; } } };
  go(-10, 20); assert.equal(n, 0); assert.ok(e.line.startsWith('Lap')); go(20, 440); assert.equal(n, 1); assert.ok(Math.abs(got.lap - 43.2) < 0.6, got.lap); assert.equal(got.medal.name, 'Gold'); assert.equal(save.mx.medal, 3);
  go(440, 460); go(460, 430, -1); go(430, 445); assert.equal(n, 1, 'there and back is not a lap'); assert.ok(LINE_ > 0 && MEDALS[0].time < MEDALS[1].time);
});
