// The real maps, without a connection: a made-up square of streets, the ground, a bridge, walls, water, ramps, the traffic and the dunes.
import { build, dunes, dune, rise, WIDE, DUNE, across, down, latOf, lonOf, sizeOf, Z, country } from '../js/atlas.js';
import { Globe, MIDDLE } from '../js/globe.js';
import { Drive } from '../js/drive.js';
import { Streets } from '../js/streets.js';
import { LOOKS } from '../js/town.js';
let bad = 0; const ok = (what, yes, more = '') => { if (!yes) bad++; console.log(yes ? 'ok  ' : 'FAIL', what, more); };

for (const [a, o] of [[40.75, -73.98], [48.85, 2.29], [35.66, 139.7]]) ok('there and back', Math.abs(latOf(down(a)) - a) < 1e-9 && Math.abs(lonOf(across(o)) - o) < 1e-9);
const tx = Math.floor(across(-73.985) * 2 ** Z), ty = Math.floor(down(40.748) * 2 ** Z), size = sizeOf(40.748), u = size / 4096;
const line = (kind, l, more) => ({ type: 2, class: kind, lines: [l], ...more }), house = (x, y, w, h, tall, more) => ({ type: 3, lines: [[x, y, x + w, y, x + w, y + h, x, y + h]], render_height: tall, ...more });
const raw = { transportation: [line('primary', [1000, -64, 1000, 1000, 1000, 2000, 1000, 4160]), line('minor', [-64, 1000, 1000, 1000, 4160, 1000]), line('minor', [-64, 2000, 1000, 2000, 2500, 2000]), line('secondary', [2500, 2000, 3500, 2000], { brunnel: 'bridge' }), line('secondary', [3500, 2000, 4160, 2000])],
  water: [{ type: 3, class: 'river', lines: [[2700, 1200, 3300, 1200, 3300, 4160, 2700, 4160]] }], building: [house(1100, 1100, 120, 200, 40), house(1300, 1100, 200, 200, 200), house(1600, 1100, 90, 90, 30, { hide_3d: 1 })], transportation_name: [{ type: 2, name: '5th Avenue', lines: [[1000, 0, 1000, 4096]] }], landcover: [] };
const grid = new Float32Array(WIDE * WIDE).fill(30), t = build(raw, { tx, ty, size, grid, looks: LOOKS });
const g = new Globe(); g.centre(tx + 0.5, ty + 0.5, size, 30); g.add(t);
const at = (px, py) => { const [cx, cz] = g.corner(t); return [cx + px * u, cz + py * u]; }, o = {};
ok('the middle is where it should be', Math.hypot(at(2048, 2048)[0], at(2048, 2048)[1] - MIDDLE) < 1e-6);
ok('houses, all but the outline of one', t.blocks === 2, t.blocks);
ok('no numbers that are not', [...t.bins.flatMap(b => Object.values(b).filter(Boolean).map(b => b.pos)), t.trees, t.heights].every(a => a.every(Number.isFinite)));
ok('level ground', Math.abs(g.height(...at(1000, 1500)) - 0.06) < 1e-3, g.height(...at(1000, 1500)));
g.level = 60; const high = g.height(...at(3000, 2000)); ok('a bridge over the river', high > 8 && high < 40, high.toFixed(1)); g.level = 0; ok('and under it', g.height(...at(3000, 2000)) < 1);
g.level = 5; ok('it starts level with the street', Math.abs(g.height(...at(2502, 2000))) < 1); g.level = high;
{ const [x, z] = at(3000, 2000), y = u; ok('railing', g.meets(x, z + 23, x, z + 25, high / 3, 0, o) === 'Into the railing' && o.z < -0.9, JSON.stringify(o)); } g.level = 0;
{ const [x, z] = at(1100, 1180); ok('a wall', g.meets(x - 3, z, x - 0.5, z, 0, 0, o) === 'Into a building' && o.x < -0.9, JSON.stringify(o)); ok('not over the roof', !g.meets(x - 3, z, x - 0.5, z, 60, 180, o)); }
{ const [x, z] = at(2700, 3000); ok('the river', g.meets(x - 3, z, x + 5, z, 0, 0, o) === 'Into the water' && o.x < 0); ok('no room in it', !g.roomy(x + 30, z)); }
ok('what the street is called', g.called(...at(1003, 1500)) === '5th Avenue');
{ const s = g.street(...at(1040, 1500)); ok('the nearest street', s && Math.abs(s.x - at(1000, 0)[0]) < 0.1); }
// Every ramp can be reached and ridden up.
{ let n = 0; for (const r of g.jumps(0, MIDDLE, 1e5)) { n++; const x = r.wx - r.sin * 20, z = r.wz - r.cos * 20; if (!g.rampAt(x, z, o) || o.h < 0.3 || !g.ahead(r.wx + r.sin * 60, r.wz + r.cos * 60, r.yaw, o)) ok('ramp', false); } ok('ramps', n >= 0, n); }
// Ten minutes of traffic: nobody through anybody, nobody stuck for good, always on a street.
{ let s = 5; const random = () => (s = s * 16807 % 2147483647) / 2147483647, all = new Streets(24, random), d = new Drive(g), me = { x: at(1000, 1500)[0], z: at(1000, 1500)[1] }; all.net = d; for (const c of all.cars) d.send(all, c, me);
  let closest = 1e9, off = 0, moved = 0, still = 0, nan = 0; for (let i = 0; i < 60 * 240; i++) { d.step(all, 1 / 60, [], me); if (i % 20) continue; for (const c of all.cars) if (c.on) { if (!Number.isFinite(c.fx + c.fz + c.fy + c.v)) nan++; moved += c.v; still = Math.max(still, c.still); const q = g.street(c.fx, c.fz, 1); off = Math.max(off, Math.hypot(q.x - c.fx, q.z - c.fz) - q.e.half); for (const p of all.cars) if (p.on && p !== c && p.edge === c.edge && p.dir === c.dir) closest = Math.min(closest, Math.abs(p.s - c.s)); } }
  ok('traffic: numbers', !nan); ok('they move', moved > 1e4, moved | 0); ok('on the street', off < 4, off.toFixed(1)); ok('not through each other', closest > 9, closest.toFixed(1)); ok('nobody waits for ever', still < 40, still.toFixed(0)); }
// The dunes: the same from both sides of an edge, never too steep, never ending.
{ const a = dunes({ tx: 3, ty: 4 }), b = dunes({ tx: 4, ty: 4 }); let gap = 0, steep = 0; for (let i = 0; i <= 50; i++) gap = Math.max(gap, Math.abs(rise(a.grid, 1, i / 50) - rise(b.grid, 0, i / 50))); for (let i = 1; i < 300; i++) for (const [x, z] of [[i / 300, 0.3], [0.6, i / 300]]) steep = Math.max(steep, Math.abs(rise(a.grid, x, z) - rise(a.grid, x - (z === 0.3 ? 1 / 300 : 0), z - (z === 0.3 ? 0 : 1 / 300))) / (DUNE / 300)); let lo = 1e9, hi = -1e9; for (let i = 0; i < 4000; i++) { const h = dune(i * 37, i * 91); lo = Math.min(lo, h); hi = Math.max(hi, h); } ok('dunes join up', gap < 1e-3, gap); ok('dunes can be ridden', steep < 0.8, steep.toFixed(2)); ok('dunes are tall', hi - lo > 80, (hi - lo).toFixed(0)); }
ok('left in Tokyo, right in Paris', country(35.6, 139.7).left && !country(48.85, 2.3).left && country(51.5, -0.1).left && !country(40.7, -74).left);
// A railway over the streets: it joins up across squares, stands on legs that are in the way, and not in the street.
{ const { chains, along } = await import('../js/atlas.js'), r = { transportation: [line('rail', [500, -64, 500, 4160], { brunnel: 'bridge' }), line('minor', [-64, 1000, 4160, 1000])] }, a = build(r, { tx, ty, size, grid, looks: LOOKS }), b = build(r, { tx, ty: ty + 1, size, grid, looks: LOOKS });
  const all = [a, b].flatMap((t, i) => t.rails.map(l => Array.from(l, (v, k) => k % 3 === 2 ? v + i * size : v))), c = chains(all); ok('one railway out of two squares', c.length === 1 && Math.abs(c[0].long - 2 * size) < 5, c.length);
  const p = along(c[0], 1000, { set(x, y, z) { Object.assign(this, { x, y, z }); return this; } }); ok('over the street', p.y > 50 && p.y < 60, p.y.toFixed(1)); ok('on legs', a.posts.length > 20 && a.posts.every(([, z]) => Math.abs(z - 1000 * u) > 14), a.posts.length); }
process.exit(bad ? 1 : 0);
