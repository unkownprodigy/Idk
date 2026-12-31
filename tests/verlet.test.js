import assert from 'node:assert/strict';
import { strand, sheet, Web } from '../js/verlet.js';
const run = (w, secs, o, each) => { for (let i = 0; i < secs * 60; i++) { each?.(i / 60); w.step(1 / 60, o); } }, p = (w, i) => [...w.at.slice(i * 3, i * 3 + 3)], far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
{ // a string let go sideways ends up hanging straight down, and no longer than it is
  const s = strand(8, 2); s.lay(Array.from({ length: 8 }, (_, i) => [i * 2 / 7, 5, 0])); s.put(0, 0, 5, 0); run(s, 8);
  const end = p(s, 7); assert(Math.abs(end[0]) < 0.1 && Math.abs(end[1] - 3) < 0.12, `hangs: ${end}`);
}
{ // it swings: Verlet keeps its speed, so it goes past the bottom and up the other side
  const s = strand(5, 2, 0.05); s.lay(Array.from({ length: 5 }, (_, i) => [i / 2, 5, 0])); s.put(0, 0, 5, 0); let least = 9; run(s, 2, {}, () => { least = Math.min(least, p(s, 4)[0]); }); assert(least < -1, `swings to ${least}`);
}
{ // pulled along at 60 units a second it streams out behind, still in one piece
  const s = strand(8, 2); s.lay(Array.from({ length: 8 }, (_, i) => [0, 5 - i * 2 / 7, 0])); run(s, 3, { floor: 0 }, t => s.put(0, 0, 5, -60 * t)); const a = p(s, 0), b = p(s, 7); assert(b[2] - a[2] > 1.2 && far(a, b) < 2.3, `streams: ${b[2] - a[2]}, ${far(a, b)}`);
}
{ // on the ground it lies on it, and says so while it is dragged
  const s = strand(8, 4); s.lay(Array.from({ length: 8 }, (_, i) => [0, 2 - i * 0.2, i * 0.4])); let met = 0; run(s, 2, { floor: 0 }, t => { s.put(0, 0, 2, -30 * t); met += s.touched.length; }); for (let i = 1; i < 8; i++) assert(p(s, i)[1] > 0, 'under the road'); assert(met > 20, `scrapes ${met}`);
}
{ // a flag flies with the wind, ripples, and doesn't stretch
  const f = sheet(9, 6, 1.6, 1); f.lay(Array.from({ length: 54 }, (_, i) => [0, 5 - (i / 9 | 0) * 0.2, (i % 9) * 0.2])); for (let r = 0; r < 6; r++) f.put(r * 9, 0, 5 - r * 0.2, 0);
  const seen = []; run(f, 6, { wind: [0, 0, 60] }, t => { if (t > 3) seen.push(p(f, 26)[0]); }); const tip = p(f, 26); assert(tip[2] > 1.2 && tip.every(Number.isFinite), `flies: ${tip}`); assert(Math.max(...f.links.filter(l => l[3] === 1).map(([a, b, long]) => far(p(f, a), p(f, b)) / long)) < 1.35, 'stretched');
}
{ // cut in the middle, the two halves part
  const s = strand(9, 8); s.lay(Array.from({ length: 9 }, (_, i) => [i, 3, 0])); s.put(0, 0, 3, 0); s.put(8, 8, 3, 0); run(s, 1); s.cut((a, b) => Math.min(a, b) < 4 !== Math.max(a, b) < 4); run(s, 3); assert(far(p(s, 3), p(s, 4)) > 3, 'still joined');
}
{ // nothing goes into a ball
  const s = strand(12, 3); s.lay(Array.from({ length: 12 }, (_, i) => [i * 0.2 - 1, 3, 0.01])); run(s, 2, { floor: 0, balls: [[0, 1, 0, 0.8]] }); for (let i = 0; i < 12; i++) assert(far(p(s, i), [0, 1, 0]) > 0.7, 'inside');
}
{ const w = new Web(1); w.lay([[0, 1, 0]]); w.step(0.5); assert(w.at.every(Number.isFinite)); }
console.log('Verlet: hangs, swings, streams, scrapes, flies, tears');
