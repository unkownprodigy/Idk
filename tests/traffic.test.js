// Runs the traffic for a while and checks the drivers behave.
import { Traffic, LANES } from '../js/traffic.js';
import { RAMPS, RAMP_HALF, gap } from '../js/ramps.js';
const assert = (ok, text) => { if (!ok) { console.error('FAILED:', text); process.exit(1); } };
let seed = 7;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const DT = 1 / 60;
const bike = (me, o = {}) => ({ d: me.d, x: me.x, v: me.v, len: 2.6, wide: 0.6, ...o });
function run(seconds, speed, x, watch, wreck) {
  const t = new Traffic(20, random), me = { d: 700, x, v: speed }, seen = { hits: 0, moves: 0, unsignalled: 0, brakes: 0, horns: 0, poles: 0, apart: Infinity, least: 99, most: 0 };
  t.fill(me);
  const lit = new Map();
  for (let i = 0; i < seconds * 60; i++) {
    me.d += me.v * DT;
    t.step(DT, me, x === null ? [] : [bike(me, { wreck })]);
    seen.horns += t.events.length; t.events.length = 0;
    const on = t.cars.filter(c => c.on);
    seen.least = Math.min(seen.least, on.length); seen.most = Math.max(seen.most, on.length);
    for (const c of on) {
      if (c.signal) lit.set(c, (lit.get(c) || 0) + DT);
      if (c.to !== null && !c.was) { seen.moves++; if ((lit.get(c) || 0) < 1) seen.unsignalled++; }
      if (!c.signal) lit.delete(c);
      c.was = c.to !== null;
      if (c.brake) seen.brakes++;
      assert(Number.isFinite(c.d + c.x + c.xt + c.v) && c.v >= 0 && c.v < 45, 'sane motion');
      for (const r of RAMPS) {
        const u = gap(r.d, c.d);
        if (u > -c.len && u < r.kind.whole * 3 + c.len && Math.abs(c.x - r.x) < RAMP_HALF + c.wide - 0.12) seen.poles++;
      }
      for (const o of on) if (o.id > c.id && Math.abs(gap(c.d, o.d)) < c.len + o.len && Math.abs(c.x - o.x) < c.wide + o.wide) seen.hits++;
    }
    watch?.(t, me, i * DT);
  }
  return seen;
}
{
  const s = run(400, 50, 14);
  console.log('riding by  ', JSON.stringify(s));
  assert(s.hits === 0, 'nobody drives into anybody');
  assert(s.poles === 0, 'nobody drives into a ramp');
  assert(s.moves > 15 && s.unsignalled === 0, 'they overtake, and signal first');
  assert(s.brakes > 100, 'and brake');
  assert(s.least >= 15, 'the road stays busy');
}
{ // A bike dawdling in the quick lane: queue, wait, get round it, never touch it.
  let near = Infinity;
  const s = run(240, 12, LANES[0], (t, me) => { for (const c of t.cars) if (c.on && c.dir > 0 && Math.abs(t.middle(c, -gap(me.d, c.d)) - me.x) < c.wide + 0.6) near = Math.min(near, Math.abs(gap(me.d, c.d)) - c.len - 2.6); });
  console.log('slow bike  ', JSON.stringify(s), 'closest', near.toFixed(1));
  assert(near > 1.5 && s.hits === 0, 'they do not run him over');
  assert(s.moves > 5 && s.horns > 0, 'they go round, and some complain');
}
{ // Stopped dead after a crash. Now and then everybody finds a way round and nobody needs his hazard lights, so it is judged over eight wrecks.
  let near = Infinity, warned = 0, hits = 0;
  for (let i = 0; i < 8; i++) hits += run(60, 0, LANES[0], (t, me, at) => { for (const c of t.cars) if (c.on && Math.abs(c.x - me.x) < c.wide + 0.6) near = Math.min(near, Math.abs(gap(me.d, c.d)) - c.len - 2.6), warned += c.hazard > 0; }, true).hits;
  console.log('wreck      ', JSON.stringify({ hits, warned }), 'closest', near.toFixed(1));
  assert(near > 1.5 && hits === 0 && warned > 0, 'they stop for a wreck, hazards on');
}
{ // Riding at them on the wrong side.
  const s = run(60, 45, -LANES[0]);
  console.log('wrong way  ', JSON.stringify(s));
  assert(s.horns > 3, 'they lean on the horn');
}
console.log('ok');
