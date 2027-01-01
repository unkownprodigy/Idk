// A race against the friends in the same game: everybody lines up, and each one tells the rest how far he has come.
import { gap } from './ramps.js';
import { UNITS } from './config.js';
export const FAR = 2500 * UNITS, WAIT = 9000, LATE = 45; // the finish; milliseconds from the call to the start; seconds the others have after the first is in
const LINES = [0, 7, -7, 14, -14, 21, -21, 26], NTH = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
// What another copy of the game says about a race, or nothing.
export function heard(r) { if (!r || typeof r !== 'object' || !Number.isInteger(r.n) || r.n < 1) return null; const num = (v, most) => Number.isFinite(v) ? Math.min(most, Math.max(0, v)) : 0; return { n: r.n, call: r.call === true, far: num(r.far, FAR), time: num(r.time, 9999), out: r.out === true }; }
// Who is where: those in first by their time, and then by how far they have come.
export const order = l => [...l].sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || (a.time || 1e9) - (b.time || 1e9) || b.far - a.far);
export const live = G => {
  const call = G.call || { n: 1, at: performance.now() + WAIT }, me = { name: 'You', far: 0, time: 0, me: true }; let was = G.d, t = 0, told = 0, beep = 4, first = 0, go = false, over = false;
  const g = { fair: true, traffic: false, goal: { text: 'Get ready', left: '' }, hold: () => !go,
    begin(seat) { G.at(40, LINES[seat % 8]); was = G.d; },
    field() { return order([me, ...G.racers(call.n)]); },
    step(dt) {
      const left = (call.at - performance.now()) / 1000;
      if (!go) { const c = Math.ceil(left); if (c < beep && c > 0) { beep = c; G.toast(`${c}`, 'good', 800); G.chime([392]); } g.goal.left = `${Math.max(0, c)}`; if (left > 0) return; go = true; was = G.d; G.toast('Go!', 'good', 900); G.chime([784, 1047]); G.race({ n: call.n, far: 0 }); return; }
      t += dt; const s = gap(was, G.d); was = G.d; if (Math.abs(s) < 9) me.far = Math.max(0, me.far + s); const all = g.field(), at = all.indexOf(me);
      if (!me.time && me.far >= FAR) { me.far = FAR; me.time = t; G.race({ n: call.n, far: FAR, time: t }); if (at === 0) G.fireworks(4); G.toast(`${NTH[at] || ''} place`, 'good', 2500); }
      else if (!me.time && (told -= dt) < 0) { told = 0.4; G.race({ n: call.n, far: Math.round(me.far) }); }
      if (!first && all.some(r => r.time)) first = t; const rest = all.filter(r => !r.time && !r.out).length;
      g.goal.text = `${NTH[at] || ''} of ${all.length}`; g.goal.left = me.time ? `${rest} still riding` : first ? `${Math.round((FAR - me.far) / UNITS)} m, ${Math.max(0, Math.ceil(LATE - t + first))} s` : `${Math.round((FAR - me.far) / UNITS)} m`; g.goal.late = !!first && !me.time;
      if (!over && (!rest || first && t - first > LATE)) { over = true; const end = g.field(), place = end.indexOf(me); G.over({ title: place === 0 && me.time ? 'You win' : me.time ? `${NTH[place]} place` : 'Out of time', won: place === 0 && !!me.time, score: null, lines: end.slice(0, 8).map((r, i) => [`${i + 1}  ${r.name}`, r.time ? `${r.time.toFixed(2)} s` : r.out ? 'Left' : `${Math.round(r.far / UNITS)} m`]), cash: me.time ? [600, 400, 250][place] || 100 : 0 }); }
    },
    stop() { if (!me.time) G.race({ n: call.n, far: Math.round(me.far), out: true }); } };
  return g;
};
