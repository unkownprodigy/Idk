// node tests/physics.test.js : simulated riders, from pinned throttle to a careful human.
import assert from 'node:assert/strict';
import { MAPS } from '../js/config.js';
import { newRide, stepRide, newScore, stepScore, fenderWear, turnRate } from '../js/physics.js';

const DT = 1 / 120, deg = r => r * 180 / Math.PI;
function simulate(map, seconds, react, brain, fender = 100) {
  const s = newRide(), score = newScore(), out = { best: 0, max: 0, looped: Infinity };
  let input = { throttle: 0, brake: 0, steer: 0, weight: 0 }, seen = { pitch: 0, vel: 0 }, next = 0;
  for (let t = 0; t < seconds; t += DT) {
    if (t >= next) {
      input = { throttle: 0, brake: 0, steer: 0, weight: 0, ...brain(seen, t) };
      seen = { pitch: deg(s.pitch), vel: deg(s.pitchVel) };
      next = t + react;
    }
    stepRide(s, input, map, fender, DT);
    if (s.scraping) fender = Math.max(0, fender - fenderWear(s.speed, DT));
    stepScore(score, s, DT);
    out.best = Math.max(out.best, score.time);
    out.max = Math.max(out.max, deg(s.pitch));
    if (s.looped) { out.looped = t; break; }
  }
  return { ...out, s, fender };
}
for (const map of MAPS) {
  assert(simulate(map, 4, 0.1, () => ({ throttle: 1, weight: -1 })).max < 1, 'leaning forward keeps the front down');
  assert(simulate(map, 6, 0.1, () => ({ throttle: 1, weight: 1 })).max > 40, 'gas and leaning back lifts it');
  const human = simulate(map, 40, 0.2, (seen, t) => {
    if (t < 0.6) return { throttle: 1, weight: -1 };
    const e = seen.pitch + seen.vel * 0.3 - 46;
    return e < -4 ? { throttle: 1, weight: 1 } : e > 4 ? { brake: e > 12 ? 1 : 0, weight: -1 } : { throttle: 1 };
  });
  assert(human.best > 20, 'a keyboard rider with 0.2 s reactions can hold it');
  console.log(`${map.name}: ${human.best.toFixed(1)}s wheelie, fender ${Math.round(human.fender)}%`);
}
const pinned = () => ({ throttle: 1, weight: 1 });
assert(simulate(MAPS[3], 20, 0.1, pinned).looped > simulate(MAPS[3], 20, 0.1, pinned, 0).looped + 1, 'the fender buys time');
assert(turnRate(simulate(MAPS[0], 3, 0.1, () => ({ throttle: 1, weight: -1, steer: 1 })).s) > 0.2, 'steering right turns right');
console.log('ok');
