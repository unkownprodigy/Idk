// Seasons: which one a date falls in, and finishing one.
import { season, collect, left, SEASONS, CHOICES } from '../js/season.js';
import { readFileSync } from 'node:fs';
let bad = 0; const ok = (what, yes) => { if (!yes) bad++; console.log(yes ? 'ok  ' : 'FAIL', what); }, on = (y, m, d, p) => season(new Date(y, m - 1, d), p);
ok('Christmas runs over New Year, as one', on(2026, 12, 24).id === 'christmas2026' && on(2027, 1, 3).id === 'christmas2026' && !on(2027, 1, 6));
ok('the others', on(2027, 10, 31).key === 'halloween' && on(2027, 7, 4).key === 'summer' && !on(2027, 4, 1) && !on(2027, 11, 3));
ok('he can pick', on(2027, 4, 1, 'halloween').key === 'halloween' && !on(2027, 12, 24, 'off') && CHOICES.length === 5);
const save = {}, s = on(2027, 7, 4); let last; for (let i = 0; i < 11; i++) last = collect(save, s); ok('eleven is not all', !last.all && left(save, s) === 1); ok('twelve is', collect(save, s).all && left(save, s) === 0 && !collect(save, s).all); ok('next year it starts again', left(save, on(2028, 7, 4)) === 12);
const shop = readFileSync(new URL('../js/garage.js', import.meta.url), 'utf8'); ok('every hat can be won', Object.values(SEASONS).every(o => shop.includes(`'${o.hat}'`)));
const main = readFileSync(new URL('../js/school.js', import.meta.url), 'utf8'), score = readFileSync(new URL('../js/score.js', import.meta.url), 'utf8') + "'Burnout' 'Stoppie'"; ok('lessons ask for tricks there are', [...main.matchAll(/did\('([^']+)'\)/g)].every(m => score.includes(`'${m[1]}'`)));
process.exit(bad ? 1 : 0);
