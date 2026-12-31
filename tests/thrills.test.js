import assert from 'node:assert/strict';
import { Thrills, LETTERS, WORD } from '../js/thrills.js';
import { RAMPS, gap } from '../js/ramps.js';
const me = (o = {}) => ({ d: 0, x: 7, up: false, air: false, speed: 60, rel: 0, balance: 0.6, got: [], cars: [], trick: -1, skilled: true, ...o });
const run = (t, secs, o) => { const all = []; let pull = 0; for (let i = 0; i < secs * 60; i++) { const r = t.step(1 / 60, me(typeof o === 'function' ? o(i / 60) : o)); all.push(...r.events); pull = r.pull; } return { all, pull, is: w => all.filter(e => e.what === w) }; };
assert.equal(LETTERS.map(l => l.c).join(''), WORD);
for (const l of LETTERS) assert(!RAMPS.some(r => { const g = gap(r.d, l.d); return g > -90 && g < 330 && Math.abs(r.x - l.x) < 12; }), `${l.c} stands by a ramp`);
{ const l = LETTERS[3], at = x => run(new Thrills(), 3, t => ({ d: l.d - 90 + 60 * t, x })).is('letter'); assert.equal(at(l.x)[0].i, 3); assert.equal(at(l.x + 9).length, 0); const got = run(new Thrills(), 3, t => ({ d: l.d - 90 + 60 * t, x: l.x, got: [3] })); assert.equal(got.is('letter').length, 0); }
{ const car = { on: true, dir: 1, d: 25, x: 7, len: 6 }; const r = run(new Thrills(), 3, { cars: [car] }); assert.equal(r.is('wake').length, 1); assert.equal(r.pull, 1); assert.equal(run(new Thrills(), 3, { cars: [{ ...car, dir: -1 }] }).pull, 0); assert.equal(run(new Thrills(), 3, { cars: [{ ...car, x: 21 }] }).pull, 0); }
{ assert.equal(run(new Thrills(), 10, { up: true, x: -7, skilled: false }).is('wrong').length, 3); assert.equal(run(new Thrills(), 10, { up: true, x: 7, skilled: false }).is('wrong').length, 0); }
{ assert.equal(run(new Thrills(), 5, { up: true, rel: 0.62, skilled: false }).is('sweet').length, 2); assert.equal(run(new Thrills(), 5, { up: true, rel: 0.8, skilled: false }).is('sweet').length, 0); }
{ const t = new Thrills(() => 0.3); const r = run(t, 27, { up: true }); assert.equal(r.is('call').length, 1); const i = r.is('call')[0].i; assert.equal(run(t, 1, { up: true, trick: i }).is('called').length, 1); assert.equal(run(new Thrills(() => 0.3), 38, { up: true }).is('missed').length, 1); assert.equal(run(new Thrills(), 60, { up: true, skilled: false }).is('call').length, 0); }
console.log('Thrills: letters, wakes, the wrong side, the balance and called tricks all pay when they should');
