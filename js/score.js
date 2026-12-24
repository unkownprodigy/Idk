// Combos, tricks and goals. No graphics in here, so tests/ can run it.
import { COMBO as C, WHEELIE as W } from './config.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// The three trick buttons. Each does one thing on the back wheel and another in the air.
export const TRICKS = [
  { key: 'J', ground: { name: 'Knee knocks', short: 'Knees' }, air: { name: 'Heel clicker', short: 'Heels' } },
  { key: 'K', ground: { name: 'One leg', short: 'One leg' }, air: { name: 'Can-can', short: 'Can-can' } },
  { key: 'L', ground: { name: 'One hand', short: 'One hand' }, air: { name: 'Superman', short: 'Superman' } },
];
export const HOLD = 0.35; // seconds before a trick counts

export const newScore = () => ({ active: false, time: 0, longest: 0, cash: 0, down: 0, moves: 0, count: 0, recent: [], last: '', tally: {} });
export const multiplier = s => Math.min(C.most, 1 + Math.floor(s.longest / C.stepEvery) + s.moves);

// Adds a move to the combo, starting one if need be. Returns what it was worth.
export function addMove(s, name, cash) {
  s.active = true;
  s.down = 0;
  s.count++;
  s.tally[name] = (s.tally[name] || 0) + 1;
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
  const side = ride.air || ride.speed < 20 ? 0 : ride.lean > 0.42 ? 1 : ride.lean < -0.42 ? -1 : 0;
  w.since += dt;
  if (w.since > 1.1 || w.held > 1.6) w.row = 0;
  if (!side) return false;
  const swung = side === -w.side && w.since < 1.1;
  w.held = side === w.side ? w.held + dt : 0;
  w.side = side;
  w.since = 0;
  if (swung) w.row++;
  return swung;
}

// Three at a time, paid the moment they are done. `on` names what is measured.
export const GOALS = [
  { text: 'Hold a wheelie for 6 seconds', on: 'wheelie', need: 6, pay: 60 },
  { text: 'Knock your knees 6 times in one go', on: 'knocks', need: 6, pay: 80 },
  { text: 'Swerve 3 times in a row on one wheel', on: 'swerves', need: 3, pay: 100 },
  { text: 'Backflip off a ramp', on: 'flips', need: 1, pay: 120 },
  { text: 'Ride on one leg for 4 seconds', on: 'One leg', need: 4, pay: 120 },
  { text: 'Reach a x6 combo', on: 'mult', need: 6, pay: 150 },
  { text: 'Pass 3 cars close in one combo', on: 'close', need: 3, pay: 200 },
  { text: 'Ride one-handed for 5 seconds', on: 'One hand', need: 5, pay: 180 },
  { text: 'Land a Superman', on: 'Superman', need: 1, pay: 250 },
  { text: 'Bank $1,000 in one combo', on: 'bank', need: 1000, pay: 300 },
  { text: 'Spin a 360', on: 'spins', need: 1, pay: 300 },
  { text: 'Hold a wheelie for 20 seconds', on: 'wheelie', need: 20, pay: 400 },
  { text: 'Jump over a car', on: 'over', need: 1, pay: 400 },
  { text: 'Swerve 8 times in a row on one wheel', on: 'swerves', need: 8, pay: 500 },
  { text: 'Land a double backflip', on: 'flips', need: 2, pay: 600 },
  { text: 'Land a frontflip', on: 'front', need: 1, pay: 600 },
  { text: 'Reach a x12 combo', on: 'mult', need: 12, pay: 800 },
  { text: 'Bank $5,000 in one combo', on: 'bank', need: 5000, pay: 1000 },
  { text: 'Hold a wheelie for 45 seconds', on: 'wheelie', need: 45, pay: 1500 },
  { text: 'Reach a x20 combo', on: 'mult', need: 20, pay: 2500 },
];
export const current = done => GOALS.map((g, i) => i).filter(i => !done.includes(i)).slice(0, 3);
// Returns the goals this value has just met, marking them done.
export function meet(done, on, value) {
  const met = current(done).filter(i => GOALS[i].on === on && value >= GOALS[i].need);
  done.push(...met);
  return met.map(i => GOALS[i]);
}
