// Chases, to check the patrol car gives chase, keeps off everybody, catches a slow rider and loses a fast one.
import { Traffic } from '../js/traffic.js';
import { gap } from '../js/ramps.js';
const assert = (ok, text) => { if (!ok) { console.error('FAILED:', text); process.exit(1); } };
let seed = 11;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647, DT = 1 / 60;
function chase(speed, seconds, off = 0) { // speed: how fast he goes after it has seen him. off: how far he leaves the road
  const t = new Traffic(20, random), me = { d: 700, x: 14, v: 45, up: true };
  t.police = true; t.calm = 0; t.fill(me);
  Object.assign(t.cop, { on: true, d: me.d + 60, x: 7, xr: 7, xt: 7, v: 34, want: 34, lane: 0 });
  for (const c of t.cars) if (c !== t.cop && Math.abs(gap(c.d, t.cop.d)) < 40) c.on = false;
  let close = 1e9, hits = 0, seen = false;
  for (let i = 0; i < seconds * 60; i++) {
    if (t.cop.siren) { me.v += Math.max(-20 * DT, Math.min(20 * DT, speed - me.v)); if (off) me.x += Math.sign(off - me.x) * 8 * DT; }
    me.d += me.v * DT;
    t.step(DT, me, [{ d: me.d, x: me.x, v: me.v, len: 2.8, wide: 0.6 }]);
    const c = t.cop, lead = gap(c.d, me.d);
    assert(Number.isFinite(c.d + c.x + c.v + c.a), 'sane motion');
    if (c.siren) { seen = true; close = Math.min(close, Math.abs(lead)); if (Math.abs(lead) < c.len + 2 && Math.abs(c.x - me.x) < c.wide + 0.5) hits++; }
    for (const e of t.events) if (e.what !== 'horn' && e.what !== 'chase') return { what: e.what, time: +e.time.toFixed(1), close: Math.round(close), hits };
    t.events.length = 0;
  }
  return { what: seen ? 'still on' : 'never seen', close: Math.round(close), hits };
}
const tally = list => { const n = {}; for (const r of list) n[r.what] = (n[r.what] || 0) + 1; return n; }, many = (n, ...a) => Array.from({ length: n }, () => chase(...a));
const slow = many(12, 0, 40), mid = many(20, 55, 60), fast = many(12, 118, 60), gone = many(8, 50, 60, 110);
for (const [k, l] of Object.entries({ slow, mid, fast, gone })) console.log(k.padEnd(5), JSON.stringify(tally(l)), 'nearest', Math.min(...l.map(r => r.close)), 'touching', l.reduce((n, r) => n + r.hits, 0));
assert(slow.filter(r => r.what === 'busted').length >= 9, 'whoever stops is caught');
assert(!mid.some(r => r.what === 'never seen'), 'it sees a wheelie going past');
assert(mid.filter(r => r.what === 'wreck').length <= 8, 'it can drive');
assert(fast.filter(r => r.what === 'lost').length >= 8, 'flat out gets away');
assert(gone.filter(r => r.what === 'lost').length >= 6, 'so does leaving the road');
assert([...slow, ...mid, ...fast, ...gone].reduce((n, r) => n + r.hits, 0) < 60, 'it does not run him over');
