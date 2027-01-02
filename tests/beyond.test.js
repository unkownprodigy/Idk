// node tests/beyond.test.js : nothing keeps him on the road. Off it in any direction there is ground he can ride on.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as land from '../js/land.js';
import * as out from '../js/beyond.js';
import { place, TOTAL, TUNNEL, locate } from '../js/ramps.js';
import { newRide, stepRide, fit, wrapAngle } from '../js/physics.js';
import { BIKES } from '../js/config.js';
fit(0); land.survey(); land.level(0);
const DT = 1 / 120, at = (d, x) => { const p = place(d); return [p.x + x * Math.cos(p.yaw), p.z - x * Math.sin(p.yaw), p.yaw]; };
test('no rail anywhere: he can cross the edge of the road wherever there is no tunnel', () => {
  let shut = [], n = 0;
  for (let d = 0; d < TOTAL; d += 6) for (const s of [1, -1]) { if (d > TUNNEL.from - 8 && d < TUNNEL.to + 8) continue; n++; const a = at(d, s * 30.5), b = at(d, s * 32), what = land.meets(a[0], a[1], b[0], b[1], 0, 0, {}); if (what) shut.push([d, s, what]); }
  assert.ok(shut.length < n * 0.01, JSON.stringify(shut.slice(0, 9)) + shut.length);
});
test('there is ground everywhere, with no step in it that a wheel would notice', () => {
  const bad = []; for (let x = -1500; x < 2300; x += 23) for (let z = -2200; z < 2200; z += 29) { const o = land.ground(x, z, 0.7, {}); assert.ok(Number.isFinite(o.h + o.k + o.b), `${x},${z}`); }
  for (let d = 0; d < TOTAL; d += 40) for (let x = 29; x < 330; x += 0.5) { const [ax, az] = at(d, x), [bx, bz] = at(d, x + 0.5), step = Math.abs(land.height(bx, bz) - land.height(ax, az)); if (step > 0.62 && out.kind(ax, az) !== 'rock' && out.kind(bx, bz) !== 'rock' && out.onPier(ax, az) === out.onPier(bx, bz)) bad.push([d, x, step]); }
  assert.deepEqual(bad.slice(0, 5), []);
});
// Off the road, straight ahead with gas, round whatever is solid.
function ride(d, turn, secs, speed = 60) {
  let [x, z, yaw] = at(d, 20); yaw -= turn; const s = { ...newRide(), speed }, seen = new Set(), o = {}; s.height += land.height(x, z) / 3; let far = 0, hits = 0;
  for (let t = 0; t < secs; t += DT) {
    land.level((s.height - 0.93) * 3);
    stepRide(s, { throttle: s.speed < 70 ? 0.55 : 0, brake: 0, steer: 0, weight: 0 }, BIKES[0].maps[0], 100, DT, true, (u, q) => land.ground(x - Math.sin(yaw) * u * 3, z - Math.cos(yaw) * u * 3, yaw, q));
    assert.ok(Number.isFinite(s.height + s.pitch + s.speed), 'the sums hold'); if (s.looped || s.endo || s.crashed) return { fell: s.crashed || 'over', x, z, far, seen };
    yaw = wrapAngle(yaw - s.yaw * DT); const nx = x - Math.sin(yaw) * s.speed * DT, nz = z - Math.cos(yaw) * s.speed * DT;
    if (land.meets(x, z, nx, nz, s.height - 1.05, (s.height - 0.93) * 3 - land.height(x, z), o)) { hits++; yaw = Math.atan2(-o.x, -o.z) + 0.5; x += o.x * 0.5; z += o.z * 0.5; continue; }
    far += s.speed * DT; x = nx; z = nz; if (!s.air) seen.add(locate(x, z).x > 31 ? out.kind(x, z) : 'road'); assert.ok(s.height * 3 - land.height(x, z) > -1.5, `he sinks in at ${x}, ${z}`);
  }
  return { fell: '', x, z, far, seen, hits };
}
test('off the beach road: over the promenade, down the sand and out on the water, and back', () => {
  const r = ride(900, 1.2, 14); assert.equal(r.fell, ''); for (const k of ['paved', 'sand', 'sea']) assert.ok(r.seen.has(k), [...r.seen].join()); assert.ok(r.x > 600);
  let falls = 0; for (let d = 200; d < 2900; d += 90) for (const turn of [0.3, 0.8, 1.5]) if (ride(d, turn, 7).fell) falls++; assert.ok(falls <= 4, `${falls} falls of 90`);
});
test('and off every other part of it', () => {
  let falls = 0, n = 0; const where = []; for (let d = 2900; d < TOTAL; d += 110) for (const turn of [0.4, 1, -0.5]) { if (d > TUNNEL.from - 250 && d < TUNNEL.to + 20) continue; n++; const r = ride(d, turn, 7); if (r.fell) { falls++; where.push([d, turn, r.fell, Math.round(r.x), Math.round(r.z)]); } } assert.ok(falls <= n * 0.08, `${falls} of ${n}: ${JSON.stringify(where)}`);
});
test('the headland can be climbed, and there is a way over the tunnel', () => {
  let top = 0; for (const x of [110, 126, 150]) for (let t = 0; t < 1; t++) { let high = 0; for (let d = 3040; d < 3500; d += 2) { const [a, b] = at(d, x), [c, e] = at(d + 2, x); high = Math.max(high, land.height(a, b)); assert.ok(!(land.height(c, e) - land.height(a, b) > 2.3), `too steep at ${d}, ${x}`); } top = Math.max(top, high); } assert.ok(top > 60, top);
  land.level(60); const [x, z] = at(3560, 0); assert.ok(land.height(x, z) > 27); land.level(0); assert.ok(Math.abs(land.height(x, z)) < 0.01);
});
test('the end of the world is a long way off', () => { assert.ok(!out.ends(1800, 0) && !out.ends(-1400, 0) && !out.ends(0, 2200) && out.ends(2500, 0) && out.ends(-2000, 0)); });
