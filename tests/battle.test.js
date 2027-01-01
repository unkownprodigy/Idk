// The weekend battle and the live race: their rules, and the server that adds up the points.
import { Battle, weekOf, startOf, open, riders, placeOf, LEAST } from '../js/battle.js';
import { heard, order, FAR } from '../js/live.js';
import { Battle as Served } from '../server/worker.js';
let bad = 0; const ok = (what, yes, more = '') => { if (!yes) bad++; console.log(yes ? 'ok  ' : 'FAIL', what, more); };
const at = s => Date.parse(s + 'Z');
ok('from Friday evening to Monday morning', !open(at('2027-01-01T17:59')) && open(at('2027-01-01T18:00')) && open(at('2027-01-03T12:00')) && open(at('2027-01-04T05:59')) && !open(at('2027-01-04T06:00')));
let now = at('2027-01-02T12:00'); const save = { cash: 0 }, M = { save, store() {}, now: () => now }, b = new Battle(M), w = weekOf(now);
ok('a crew can be chosen before he rides', b.join(2) && b.s.team === 2); b.add(900.4); ok('points', b.s.mine === 900 && b.totals()[2] > 900); ok('and not after', !b.join(1) && b.s.team === 2);
ok('the others only grow', [0, 1, 3].every(i => { let was = -1; for (let h = 0; h < 61; h++) { const n = riders(w, i, startOf(w) + h * 36e5, 2)[i]; if (n < was) return false; was = n; } return was > 4000; }));
for (let i = 0; i < 9; i++) b.add(1500); now = at('2027-01-05T12:00'); b.turn(); ok('first place pays', save.cash === 3000 && b.s.last.at === 0, JSON.stringify(b.s.last)); b.turn(); new Battle(M).turn(); ok('once', save.cash === 3000);
now = at('2027-01-09T12:00'); b.turn(); ok('a new weekend', b.s.mine === 0 && b.s.week === w + 1); b.add(LEAST - 1); now += 7 * 864e5; b.turn(); ok('too little pays nothing', save.cash === 3000 && b.s.week === w + 2);
ok('the page', !/undefined|NaN/.test(b.html())); now = at('2027-01-20T12:00'); ok('and between', !/undefined|NaN/.test(b.html()) && /starts in/.test(b.html())); ok('places', placeOf([5, 9, 7, 1], 0) === 2);
// A weekend missed altogether, with the game closed
const s2 = { cash: 0, battle: { team: 0, week: w, mine: 20000, paid: false } }, c = new Battle({ ...M, save: s2, now: () => at('2027-02-06T12:00') }); c.turn(); ok('paid weeks later', s2.cash === 3000 && c.s.mine === 0);
ok('races', heard({ n: 2, far: 1e9, time: 'x' }).far === FAR && !heard({ n: 'a' }) && !heard(null) && !heard({ n: -1 })); ok('who is first', order([{ far: 5 }, { far: 9, time: 80 }, { far: 9, time: 70 }, { far: 99, out: true }]).map(r => r.time || r.far).join() === '70,80,5,99');
// The server
const kept = new Map(), S = new Served({ storage: { get: async k => structuredClone(kept.get(k)), put: async (k, v) => { kept.set(k, structuredClone(v)); }, delete: async k => kept.delete(k) } }), real = Date.now; Date.now = () => at('2027-01-02T12:00') + S.more; S.more = 0;
const ask = async (o, ip = 'a') => (await S.fetch(new Request('https://x/battle', o ? { method: 'POST', body: typeof o === 'string' ? o : JSON.stringify(o), headers: { 'cf-connecting-ip': ip } } : {}))).json();
ok('adds', (await ask({ team: 1, points: 700, week: w })).totals[1] === 700); ok('not twice in a row', !(await ask({ team: 1, points: 700, week: w })).took); ok('somebody else may', (await ask({ team: 1, points: 50, week: w }, 'b')).totals[1] === 750); S.more = 21000; ok('and he later', (await ask({ team: 1, points: 50, week: w })).took);
for (const o of ['zz', '{}', { team: 9, points: 5, week: w }, { team: 1, points: 1e9, week: w }, { team: 1, points: -5, week: w }]) ok('refuses ' + JSON.stringify(o), !(await ask(o, 'c')).totals); S.more = 3 * 864e5; ok('closed after the weekend', !(await ask({ team: 1, points: 50, week: w }, 'd')).took); ok('still to be read', (await ask()).totals[1] === 800);
Date.now = real; process.exit(bad ? 1 : 0);
