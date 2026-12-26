// Rides the web game's physics with made-up stick movements and writes what happened, for parity.cpp to compare. node web.mjs OUT
import { writeFileSync } from 'fs';
import { newRide, stepRide, fit } from '../../js/physics.js';
import { ground, TOTAL } from '../../js/ramps.js';
import { BIKES } from '../../js/config.js';
import { newScore, stepScore, judge } from '../../js/score.js';
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, N = v => Object.is(v, -0) ? 0 : v;
const KEYS = ['speed', 'pitch', 'pitchVel', 'lean', 'height', 'rise', 'squat', 'dive', 'rearSpin', 'yaw', 'air', 'flip', 'turn', 'body', 'slide', 'shake', 'dist', 'scrape'];
const out = []; let jumps = 0, flips = 0, crashes = 0;
for (let run = 0; run < 60; run++) {
  const bike = run % 3, map = (run >> 2) % 4, help = run % 5 !== 4, x = [0, 14, -14, 5][run % 4], tune = run % 7 === 6 ? { power: 1.4, mass: 0.8, spring: 1.3 } : {};
  fit(bike, tune); const s = newRide(), score = newScore(); let d = 1000 + (run % 10) * 320, cash = 0; s.speed = 20 + rnd() * 40;
  out.push(['R', bike, map, +help, x, d, s.speed, tune.power || 1, tune.mass || 1, tune.spring || 1].join(' '));
  const i = { throttle: 1, brake: 0, steer: 0, weight: 0 };
  for (let n = 0; n < 1400; n++) {
    if (n % 45 === 0) { i.throttle = rnd() < 0.75 ? 1 : rnd(); i.brake = rnd() < 0.1 ? 1 : 0; i.steer = rnd() < 0.3 ? rnd() * 2 - 1 : 0; i.weight = rnd() < 0.45 ? rnd() * 2 - 1 : 0; i.road = rnd() < 0.5; i.heading = i.road ? rnd() * 0.2 - 0.1 : undefined; }
    stepRide(s, i, BIKES[bike].maps[map], 100, 1 / 120, help, (u, o) => ground(d + u * 3, x, o));
    d = (d + s.speed / 120) % TOTAL;
    let won = 0, name = ''; const done = stepScore(score, s, 1 / 120); if (done) won = done.cash; if (s.trick) { const j = judge(s.trick); won += j.cash; name = j.name; jumps++; flips += Math.abs(s.trick.flips); }
    const bad = s.looped || s.endo || s.crashed;
    out.push(['S', i.throttle, i.brake, i.steer, i.weight, +!!i.road, i.heading || 0, ...KEYS.map(k => N(s[k])), won, +!!bad].join(' ') + ' ' + name);
    if (bad) { crashes++; break; }
  }
}
writeFileSync(process.argv[2], out.join('\n') + '\n'); console.log({ steps: out.length, jumps, flips, crashes });
