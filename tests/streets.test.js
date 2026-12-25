// Drives the city's cars about for a while, to check that they keep off each other, off parked cars and off the pavement, wait at red, and all get somewhere.
import { Streets, light } from '../js/streets.js';
import { CARS, BLOCKS } from '../js/town.js';
import { KINDS } from '../js/traffic.js';
const assert = (ok, text) => { if (!ok) { console.error('FAILED:', text); process.exit(1); } };
let seed = 7;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, DT = 1 / 60;
const corners = (x, z, ux, uz, len, wide) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [x + ux * len * a - uz * wide * b, z + uz * len * a + ux * wide * b]);
const apart = (p, q) => [p, q].some(s => [0, 1].some(i => { const nx = s[i + 1][1] - s[i][1], nz = s[i][0] - s[i + 1][0], on = l => l.map(([x, z]) => x * nx + z * nz), a = on(p), b = on(q); return Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a); }));
const parked = CARS.map(c => ({ x: c.x, z: c.z, box: corners(c.x, c.z, -Math.sin(c.yaw), -Math.cos(c.yaw), KINDS[c.kind].len, KINDS[c.kind].wide) }));
const out = { bumps: 0, scrapes: 0, kerbs: 0, red: 0, turns: 0, least: 1e9, stuck: 0 };
for (let round = 0; round < 4; round++) {
  const s = new Streets(20, random), gone = s.cars.map(() => 0);
  assert(s.cars.every(c => c.on), 'there is room for all of them');
  for (let i = 0; i < 60 * 240; i++) {
    const was = s.cars.map(c => c.over);
    s.step(DT);
    s.cars.forEach((c, k) => { gone[k] += c.v * DT; out.stuck = Math.max(out.stuck, c.still); if (c.over && !was[k]) { out.turns++; if (!light(s.time, c.edge.way % 2 === 1)) out.red++; } });
    if (i % 6) continue;
    const boxes = s.cars.map(c => { const m = s.middle(c); assert(Number.isFinite(m.x + m.z + c.v), 'sane motion'); return { ...m, box: corners(m.x, m.z, m.ux, m.uz, c.len, c.wide) }; });
    boxes.forEach((b, k) => {
      for (let j = k + 1; j < boxes.length; j++) if (Math.hypot(b.x - boxes[j].x, b.z - boxes[j].z) < 20 && !apart(b.box, boxes[j].box)) out.bumps++;
      for (const p of parked) if (Math.hypot(b.x - p.x, b.z - p.z) < 20 && !apart(b.box, p.box)) out.scrapes++;
      if (b.box.some(([x, z]) => BLOCKS.some(q => x > q.x0 + 0.3 && x < q.x1 - 0.3 && z > q.z0 + 0.3 && z < q.z1 - 0.3))) out.kerbs++;
    });
  }
  out.least = Math.min(out.least, Math.round(Math.min(...gone)));
}
// Somebody stands in the road: they stop short of him.
let hits = 0, horns = 0, stops = 0;
for (let n = 0; n < 12; n++) {
  const s = new Streets(20, random);
  for (let i = 0; i < 600; i++) s.step(DT);
  const c = s.cars.filter(c => !c.over && c.edge.long - c.s > 60 && c.v > 15)[0];
  if (!c) continue;
  const m = s.middle(c), him = { x: m.x + m.ux * 45, z: m.z + m.uz * 45, vx: 0, vz: 0 };
  for (let i = 0; i < 60 * 9; i++) { s.step(DT, [him]); const p = s.part(c, him.x, him.z); if (Math.abs(p.along) < c.len && Math.abs(p.across) < c.wide) hits++; }
  stops += c.v < 0.5; horns += s.events.length;
}
console.log(JSON.stringify({ ...out, hits, stops, horns }));
assert(out.bumps === 0, 'they keep off each other'); assert(out.scrapes === 0, 'and off parked cars'); assert(out.kerbs === 0, 'and off the pavement');
assert(out.red === 0, 'nobody goes at red'); assert(out.least > 1200, 'they all get somewhere'); assert(out.stuck < 70, 'nobody waits for ever');
assert(hits === 0 && stops >= 6 && horns > 0, 'they stop for somebody in the road, and say so');
