// Combos and tricks. No graphics in here, so tests/ can run it.
import { COMBO as C, WHEELIE as W } from './config.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// The trick buttons, in two sets of four. Each does one thing on the back wheel and another in the air.
export const TRICKS = [
  { ground: { name: 'Knee knocker', short: 'Knees' }, air: { name: 'Heel clicker', short: 'Heels' } },
  { ground: { name: 'One leg', short: 'One leg' }, air: { name: 'Can-can', short: 'Can-can' } },
  { ground: { name: 'No hands', short: 'No hands' }, air: { name: 'Superman', short: 'Superman' } },
  { ground: { name: 'Hand drag', short: 'Hand drag' }, air: { name: 'No hander', short: 'No hander' } },
  { ground: { name: 'Seat stand', short: 'Seat stand' }, air: { name: 'Tsunami', short: 'Tsunami' }, hard: true },
  { ground: { name: 'High chair', short: 'High chair' }, air: { name: 'Cliffhanger', short: 'Cliff hanger' }, hard: true },
  { ground: { name: 'Side saddle', short: 'Side saddle' }, air: { name: 'Nac-nac', short: 'Nac-nac' }, hard: true },
  { ground: { name: 'Lay back', short: 'Lay back' }, air: { name: 'Rock solid', short: 'Rock solid' }, hard: true },
  { ground: { name: 'Knee ride', short: 'Knee ride' }, air: { name: 'Arabesque', short: 'Arabesque' }, hard: true },
  { ground: { name: 'Crowd wave', short: 'Wave' }, air: { name: 'Bar spin', short: 'Bar spin' } },
  { ground: { name: 'Heel drag', short: 'Heel drag' }, air: { name: 'Tail whip', short: 'Tail whip' }, hard: true },
  { ground: { name: 'My trick', short: 'My trick' }, air: { name: 'My trick', short: 'My trick' }, hard: true }, // the one he made himself: see trickmaker.js
];
export const [KNEES, , HANDS, DRAG, , CHAIR, SADDLE, LAY, KNEEL, WAVE, HEELS, MINE] = TRICKS.keys();
export const HOLD = 0.35; // seconds before a trick counts

export const newScore = () => ({ active: false, time: 0, longest: 0, cash: 0, down: 0, moves: 0, count: 0, recent: [], last: '' });
export const multiplier = s => Math.min(C.most, 1 + Math.floor(s.longest / C.stepEvery) + s.moves);

// Adds a move to the combo, starting one if need be. Returns what it was worth.
export function addMove(s, name, cash) {
  s.active = true;
  s.down = 0;
  s.count++;
  const fresh = !s.recent.includes(name);
  if (fresh) s.moves++;
  s.recent = [name, ...s.recent.filter(n => n !== name)].slice(0, C.fresh);
  s.last = name;
  const worth = Math.round(cash * multiplier(s) * (fresh ? 1 : C.stale));
  s.cash += worth;
  return worth;
}
export const up = (ride, s) => ride.air > 0.1 ? s.time > 0 : ride.rel >= W.minAngle * Math.PI / 180 && ride.speed >= W.minSpeed; // a jump keeps a wheelie going

// Returns the finished combo when it is paid, otherwise null.
export function stepScore(s, ride, dt, trick = 0) {
  if (up(ride, s)) {
    s.active = true;
    s.down = 0;
    s.time += dt;
    s.longest = Math.max(s.longest, s.time);
    s.cash += (C.cashPerSecond + C.trickPerSecond * trick) * multiplier(s) * clamp(ride.speed / 50, 0.4, 2) * (ride.scraping ? C.scrapeBonus : 1) * dt;
    return null;
  }
  if (ride.show && !ride.air) { // a burnout, a stoppie or a drift keeps it going, and pays by the second too
    s.active = true;
    s.down = s.time = 0;
    s.cash += C.showPerSecond * multiplier(s) * dt;
    return null;
  }
  if (!s.active || ride.air) return null;
  if ((s.down += dt) > W.grace) s.time = 0;
  if (s.down < C.link) return null;
  const done = { ...s, mult: multiplier(s), cash: Math.floor(s.cash) };
  Object.assign(s, newScore());
  return done.count || done.longest >= W.minDuration ? done : null;
}
// What a landed jump is worth, and what to call it.
export function judge(t) {
  const n = Math.abs(t.flips), each = t.flips < 0 ? C.frontflip : C.backflip;
  const times = k => ['', '', 'Double ', 'Triple ', 'Quad '][k] ?? `${k}x `;
  const names = [n && `${times(n)}${t.flips < 0 ? 'frontflip' : 'backflip'}`, t.spins && `${t.spins * 360}`].filter(Boolean);
  const cash = Math.round((Math.max(0, t.air - 0.5) * C.airtime + each * n * (n + 1) / 2 + C.spin * t.spins * (t.spins + 1) / 2) * (t.clean ? 2 : 1));
  return { cash, name: (names.join(' + ') || (t.air > 1.4 ? 'big air' : '')).replace(/^./, c => c.toUpperCase()) };
}

// Swerves: a full lean one way and then the other, quickly. Returns true as each one is completed.
export const newSwerve = () => ({ side: 0, since: 9, held: 0, row: 0 });
export function stepSwerve(w, ride, dt) {
  const side = ride.air || ride.speed < 20 ? 0 : ride.lean > 0.36 ? 1 : ride.lean < -0.36 ? -1 : 0;
  w.since += dt;
  if (w.since > 1.5 || w.held > 2) w.row = 0;
  if (!side) return false;
  const swung = side === -w.side && w.since < 1.5;
  w.held = side === w.side ? w.held + dt : 0;
  w.side = side;
  w.since = 0;
  if (swung) w.row++;
  return swung;
}
