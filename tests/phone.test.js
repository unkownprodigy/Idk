// The phone: who writes when, followers and sponsors, and the blocks.
import { readFileSync } from 'node:fs';
import { Phone, RULES, WHO, BLOCKS, CREWS, short } from '../js/phone.js';
let bad = 0; const ok = (what, yes, more = '') => { if (!yes) bad++; console.log(yes ? 'ok  ' : 'FAIL', what, more); };
const games = [...readFileSync(new URL('../js/games.js', import.meta.url), 'utf8').matchAll(/^ {2}\['[^']+', '(\w+)'/gm)].map(m => m[1]);
ok('everybody who writes is known, and sends him to a game there is', RULES.every(r => { const a = typeof r.act === 'function' ? r.act({ id: 'drag' }) : r.act; return WHO[r.who] && (!a || !a[1].startsWith('game:') || games.includes(a[1].slice(5))); }));
ok('so does every block', BLOCKS.length === 12 && BLOCKS.every(b => games.includes(b[1])));
let now = 1e12; const save = { cash: 0 }, opened = [], state = { level: 0, cash: 0, dirt: 0, scuffs: 0 }, M = { save, store() {}, now: () => now, open: a => opened.push(a), toast() {}, chime() {}, kaching() {}, ring() {}, named: g => g, state: () => ({ ...state }) }, p = new Phone(M);
ok('Ace writes first', p.tell('menu').w === 'Ace' && p.unread === 1); ok('and not again', !p.tell('menu'));
now += 1e6; state.level = 5; ok('a call at level five', p.tell('level').call && p.call); p.tick(1); p.answer(); let lines = new Set(); for (let i = 0; i < 400 && p.call; i++) { lines.add(p.call.line); p.tick(0.1); } ok('three lines, then it ends', lines.size === 3 && !p.call, lines.size);
for (let i = 0; i < 400; i++) { now += 3e4; p.post(40 + Math.random() * 400, 'Backflip'); } ok('followers grow, sponsors pay', p.s.fans > 5000 && p.s.fans < 5e6 && save.cash > 2000, `${short(p.s.fans)} $${save.cash}`);
p.attack(0); ok('a block is a game', opened.at(-1) === `game:${BLOCKS[0][1]}`); ok('lost', p.over(BLOCKS[0][1], 'x', false)[1].startsWith('Still') && p.mine === 0); p.attack(0); ok('won', p.over(BLOCKS[0][1], 'x', true) && p.mine === 1); ok('the same game played for itself takes nothing', !p.over(BLOCKS[1][1], 'x', true) && p.mine === 1);
for (const i of [1, 2, 3, 4, 5]) { p.attack(i); p.over(BLOCKS[i][1], 'x', true); } ok('six', p.mine === 6); ok('nothing yet', p.due() === 0); now += 864e5 * 2; ok('two days', p.due() === 1440); const had = save.cash; p.collect(); ok('paid once', save.cash === had + 1440 && p.collect() === 0);
for (let d = 0; d < 60; d++) { now += 864e5; p.dawn(); } ok('they come back, but leave him one', p.mine >= 1 && p.mine < 6, p.mine);
for (const t of ['messages', 'feed', 'blocks']) { p.press(`tab:${t}`); ok(t, p.html().length > 200 && !/undefined|NaN/.test(p.html())); } p.press('tab:messages'); p.press('who:Ace'); ok('a talk', /talk/.test(p.html()) && !p.s.msgs.some(m => m.w === 'Ace' && !m.read)); ok('no more than forty', p.s.msgs.length <= 40);
process.exit(bad ? 1 : 0);
