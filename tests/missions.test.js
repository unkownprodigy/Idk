import { Round, ZONES, RINGS, LINE, GIFTS, UPGRADES, clockOf, gift, claim, improve, has as step_ } from '../js/extras.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { TROPHIES, earned } from '../js/trophies.js';
import { STORY, JOBS, Run, find, opened, after, today, fill, dayOf, total, MOST, levelOf, rank, rankAt } from '../js/missions.js';
import * as land from '../js/land.js';
import { coins } from '../js/tokens.js';
import { RAMPS, TOTAL, wrap, gap } from '../js/ramps.js';

const all = [...STORY.flatMap(c => c.jobs), ...JOBS];
const still = { up: false, wheel: 0, cash: 0, mult: 1, run: 0, gone: 0, x: 0, z: 0 };
land.survey();

test('every job has all it needs, and a name of its own', () => {
  assert.equal(new Set(all.map(j => j.id)).size, all.length);
  for (const j of all) {
    assert.ok(j.title && j.text && j.cash > 0 && j.hour >= 0 && j.hour < 5, j.id);
    const [kind] = j.goal;
    if (['gates', 'race'].includes(kind)) assert.ok(j.gates.length, j.id);
    if (['race', 'duel'].includes(kind)) assert.ok(j.rival, j.id); else assert.ok(j.par > 0, j.id);
    if (kind === 'duel') assert.ok(j.time, j.id);
    if (j.time && j.par) assert.ok(j.par < j.time, j.id);
    if (j.id[0] === 's') assert.ok(j.say.length && j.end, j.id);
  }
});
test('starts and gates in the open world stand where he can ride', () => {
  for (const j of all) if (j.open) {
    assert.ok(land.roomy(j.from[0], j.from[1]), `${j.id} starts in something`);
    for (const [x, z] of j.gates || []) assert.ok([[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6], [8, 8], [-8, -8]].some(([a, b]) => land.roomy(x + a, z + b)), `${j.id} gate at ${x.toFixed()}, ${z.toFixed()}`);
    let [x, z] = j.from, far = 0;
    for (const g of j.gates || []) { far += Math.hypot(g[0] - x, g[1] - z); [x, z] = g; }
    if (j.gates) { console.log(j.id, `${far.toFixed()} units, par needs ${(far / j.par).toFixed(0)}/s, time ${(far / j.time).toFixed(0)}/s`); assert.ok(far / j.par < 50, `${j.id} par is too hard`); }
  }
});
test('the hidden tokens can be reached', () => {
  assert.equal(coins.length, 30);
  coins.forEach(([x, z, up], i) => { assert.ok(!land.beyond(x, z), `token ${i} outside`); if (!up) assert.ok(land.roomy(x, z), `token ${i} in something`); for (let k = 0; k < i; k++) assert.ok(Math.hypot(coins[k][0] - x, coins[k][1] - z) > 40, `tokens ${k} and ${i} together`); });
});
test('each kind of goal can be won', () => {
  for (const job of all) {
    const r = new Run(job), [kind, n, names] = job.goal, now = { ...still };
    const go = (s, more = {}) => { for (let i = 0; i < s * 20 && r.state === 'on'; i++) r.step(0.05, { ...now, ...more }); };
    go(1);
    assert.equal(r.state, 'on', job.id);
    if (kind === 'wheelie') go(1, { wheel: n }); else if (kind === 'mult') go(1, { mult: n }); else if (kind === 'paid') r.tell('paid', n); else if (kind === 'far') go(1, { run: n });
    else if (kind === 'moves') for (let i = 0; i < n; i++) r.tell('move', names[0]);
    else if (kind === 'each') { r.tell('move', names[0]); r.tell('move', names[0]); assert.equal(r.state, 'on'); for (const k of names) r.tell('move', k); }
    else if (kind === 'flips') r.tell('flips', n, false); else if (kind === 'clean') { r.tell('flips', 1, false); assert.equal(r.n, 0); r.tell('flips', n, true); }
    else if (kind === 'air') { r.tell('air', n - 0.1); assert.equal(r.n, 0); for (let i = 0; i < names; i++) r.tell('air', n + 0.1); }
    else if (kind === 'gates') for (const [x, z] of job.gates) go(0.1, { x, z });
    else if (kind === 'race') go(1, { gone: job.gates.at(-1)[0] + 1, rival: { gone: 100 } });
    else if (kind === 'duel') go(job.time + 1, { up: true, rival: { up: false } });
    else if (kind === 'escape') r.tell('police', 'lost');
    assert.equal(r.state, 'won', job.id);
    assert.ok(r.line);
    assert.deepEqual(r.stars, [true, true, true], job.id);
  }
});
test('and lost', () => {
  const race = new Run(find('s8'));
  race.step(0.1, { ...still, gone: 50, rival: { gone: 2400 } });
  assert.equal(race.state, 'lost');
  const late = new Run(find('s4'));
  for (let i = 0; i < 800; i++) late.step(0.1, still);
  assert.equal(late.why, 'Out of time');
  const duel = new Run(find('s12'));
  for (let i = 0; i < 600; i++) duel.step(0.1, { ...still, rival: { up: true } });
  assert.equal(duel.state, 'lost');
  const away = new Run(find('j10'));
  away.tell('crash');
  assert.equal(away.state, 'lost');
  const fell = new Run(find('s1'));
  fell.tell('crash'); fell.step(0.1, { ...still, wheel: 5 });
  assert.deepEqual(fell.stars, [true, false, true]);
});
test('the story opens one after the other', () => {
  assert.ok(opened({}, 's1')); assert.ok(!opened({}, 's2')); assert.ok(opened({ s1: 1 }, 's2'));
  assert.equal(after('s1').id, 's2'); assert.equal(after('s16'), undefined);
  assert.equal(total({ s1: 3, s2: 1 }), 4); assert.equal(MOST, all.length * 3);
});
test('today is the same all day, fills up, and counts days in a row', () => {
  assert.deepEqual(today(20261225), today(20261225));
  for (let d = 20260101; d < 20260131; d++) { const t = today(d); assert.equal(new Set(t.map(k => k.kind)).size, 3); }
  const daily = {}, d1 = dayOf(new Date(2026, 11, 31)), d2 = dayOf(new Date(2027, 0, 1));
  const finish = d => today(d).forEach(t => { assert.equal(fill(daily, d, t.kind, t.adds ? t.n / 2 : t.n / 3).length, 0); assert.equal(fill(daily, d, t.kind, t.n).length, 1); assert.equal(fill(daily, d, t.kind, t.n).length, 0); });
  finish(d1); assert.equal(daily.row, 1);
  finish(d2); assert.equal(daily.row, 2);
  fill(daily, 20270105, 'paid', 0); assert.equal(daily.row, 0);
});
test('a race has a clear start', () => { for (const r of RAMPS) assert.ok(Math.abs(wrap(700) - r.d) > 60); });
test('levels only go up, and each has a name', () => {
  assert.equal(levelOf(0), 0); assert.equal(levelOf(rankAt(1) - 1), 0); assert.equal(levelOf(rankAt(1)), 1); assert.equal(levelOf(1e9), 30);
  for (let n = 1; n <= 30; n++) { assert.ok(rankAt(n) > rankAt(n - 1)); assert.equal(levelOf(rankAt(n)), n); assert.ok(rank(n)); }
});
test('trophies are won once each', () => {
  const save = { stats: {}, best: 0, coins: [], stars: {}, points: 0 };
  assert.equal(new Set(TROPHIES.map(t => t.id)).size, TROPHIES.length);
  assert.deepEqual(earned(save), []);
  save.stats.pops = 1; save.stats.donuts = 12;
  assert.deepEqual(earned(save).map(t => t.id), ['pop', 'donut', 'dozen']);
  assert.deepEqual(earned(save), []);
});
test('laps, zones, cameras and rings', () => {
  for (const z of ZONES) assert.ok(z.to < TOTAL && z.to - z.from === 450);
  assert.ok(RINGS.length > 8);
  const round = new Round(), seen = {}, me = { d: LINE - 40, x: 14, y: 0, up: true, mph: 90 };
  let time = 0;
  for (let i = 0; i < 60 * 260; i++) {
    const r = RINGS.find(r => Math.abs(gap(me.d, r.d)) < 5);
    Object.assign(me, { d: wrap(me.d + 1.1), x: r ? r.x + 2 : 7, y: r ? r.y - 3 : 0 });
    for (const e of round.step(1 / 60, me)) { (seen[e.what] ||= []).push(e); if (e.what === 'lap') time = e.time; }
  }
  assert.equal(seen.lap.length, 2); assert.ok(Math.abs(time - TOTAL / 66) < 1);
  assert.deepEqual(seen.camera.slice(0, 3).map(e => e.i).sort(), [0, 1, 2]);
  assert.equal(seen.cleared[1].row, 2); assert.ok(new Set(seen.ring.map(e => e.i)).size === RINGS.length);
  me.d = wrap(me.d + 900); assert.deepEqual(round.step(1 / 60, me), []); assert.equal(round.lap, null); // put somewhere else: that lap is off
  const down = new Round(); let lost = 0;
  for (let d = ZONES[0].from - 5; d < ZONES[0].to + 9; d++) for (const e of down.step(1 / 60, { d, x: 7, y: 0, up: d < ZONES[0].to - 90, mph: 50 })) { assert.notEqual(e.what, 'cleared'); if (e.what === 'dropped') lost++; }
  assert.equal(lost, 1);
  assert.equal(clockOf(83.24), '1:23.2'); assert.equal(clockOf(5), '0:05.0');
});
test('a gift a day, and the week starts again after a missed one', () => {
  const save = { cash: 0 };
  assert.deepEqual(gift(save, 20261230), { n: 0, open: true });
  assert.equal(claim(save, 20261230), GIFTS[0]); assert.equal(claim(save, 20261230), 0);
  assert.equal(claim(save, 20261231), GIFTS[1]); assert.equal(claim(save, 20270101), GIFTS[2]);
  assert.equal(claim(save, 20261225), 0); // the clock put back
  assert.equal(claim(save, 20270103), GIFTS[0]);
  for (let i = 4; i < 10; i++) claim(save, 20270100 + i);
  assert.equal(gift(save, 20270110).n, 0);
});
test('upgrades cost what they say, three of each', () => {
  const save = { cash: 1e6 };
  for (const u of UPGRADES) { const before = save.cash; assert.ok(improve(save, u.id)); assert.equal(before - save.cash, u.cost); assert.ok(improve(save, u.id) && improve(save, u.id)); assert.ok(!improve(save, u.id)); assert.equal(step_(save, u.id), 3); }
  assert.ok(!improve({ cash: 10 }, 'tank')); assert.ok(!improve(save, 'nothing'));
});
