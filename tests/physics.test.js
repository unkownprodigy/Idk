// node tests/physics.test.js : simulated riders, from pinned throttle to a careful human.
import assert from 'node:assert/strict';
import { MAPS } from '../js/config.js';
import { newRide, stepRide, newScore, stepScore, fenderWear, turnRate, BALANCE } from '../js/physics.js';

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
  // Keyboard riders with different habits and reaction times. One run is luck, so average them.
  for (const react of [0.2, 0.3]) {
    const runs = [-5, -3, -1, 1].flatMap(offset => [0.25, 0.35].map(foresight => simulate(map, 30, react, (seen, t) => {
      if (t < 0.6) return { throttle: 1, weight: -1 };
      const e = seen.pitch + seen.vel * foresight - (deg(BALANCE) + offset);
      return e < -4 ? { throttle: 1, weight: 1 } : e > 4 ? { brake: e > 12 ? 1 : 0, weight: -1 } : { throttle: 1 };
    }).best));
    const mean = runs.reduce((a, b) => a + b) / runs.length;
    console.log(`${map.name}, ${react}s reactions: ${mean.toFixed(1)}s average wheelie`);
    assert(mean > 12, 'a keyboard rider can hold a long wheelie');
  }
}
const pinned = () => ({ throttle: 1, weight: 1 });
assert(simulate(MAPS[3], 20, 0.1, pinned).looped > simulate(MAPS[3], 20, 0.1, pinned, 0).looped + 1, 'the fender buys time');
assert(turnRate(simulate(MAPS[0], 3, 0.1, () => ({ throttle: 1, weight: -1, steer: 1 })).s) > 0.2, 'steering right turns right');
console.log('ok');
