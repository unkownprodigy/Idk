// node tests/physics.test.js : simulated riders, from pinned throttle to a careful human.
import assert from 'node:assert/strict';
import { MAPS } from '../js/config.js';
import { KINDS, profile } from '../js/ramps.js';
import { judge, newRide, stepRide, newScore, stepScore, fenderWear, turnRate, BALANCE } from '../js/physics.js';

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
    if (s.scraping) fender = Math.max(0, fender - fenderWear(s, DT));
    stepScore(score, s, DT);
    out.best = Math.max(out.best, score.time);
    out.max = Math.max(out.max, deg(s.pitch));
    if (s.looped) { out.looped = t; break; }
  }
  return { ...out, s, fender };
}
for (const map of MAPS) {
  assert(simulate(map, 4, 0.1, () => ({ throttle: 1, weight: -1 })).max < 12, 'leaning forward keeps the front down');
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
    assert(mean > 8, 'a keyboard rider can hold a long wheelie');
  }
}
const pinned = () => ({ throttle: 1, weight: 1 });
assert(simulate(MAPS[3], 20, 0.1, pinned).looped > simulate(MAPS[3], 20, 0.1, pinned, 0).looped + 1, 'the fender buys time');
assert(turnRate(simulate(MAPS[0], 3, 0.1, () => ({ throttle: 1, weight: -1, steer: 1 })).s) > 0.2, 'steering right turns right');
// Suspension, brakes and landing behave like a real bike.
const run = (input, seconds, s = newRide(), help = true) => { let low = 0; for (let t = 0; t < seconds; t += DT) { stepRide(s, { throttle: 0, brake: 0, steer: 0, weight: 0, ...input }, MAPS[2], 100, DT, help); low = Math.min(low, deg(s.pitch)); } return { s, low }; };
const still = run({}, 2).s;
assert(Math.abs(deg(still.pitch)) < 0.5 && still.speed < 0.01 && Math.abs(still.squat) < 0.005, 'sits still and level');
const fast = run({ throttle: 1, weight: -1 }, 5).s, before = fast.speed;
const braking = run({ brake: 1 }, 1, { ...fast });
assert(braking.low < -1.5 && !braking.s.endo, 'dives under braking without going over');
assert(braking.s.speed < before - 12, 'and slows down');
assert(run({ brake: 1, weight: -1 }, 3, { ...fast }, false).low < braking.low, 'without help the front brake is sharper');
const high = { ...newRide(), speed: 50, pitch: 0.9, height: 1 / 3 + 0.68 * Math.sin(0.9) + 0.6 * Math.cos(0.9) };
assert(deg(run({ weight: -1 }, 1.6, high).s.pitch) < 3, 'leaning forward sets the front down');
for (const map of MAPS) {
  const s = { ...newRide(), speed: map.top - 2 };
  let t = 0;
  for (; t < 5 && s.pitch < 0.6; t += DT) stepRide(s, { throttle: 1, brake: 0, steer: 0, weight: 1 }, map, 100, DT);
  assert(t < 2.5, `${map.name} can lift the front at top speed`);
}
// Ramps: ride up on the back wheel, throw flips, let go, and land still in the wheelie.
function jump(kind, speed, wheelie, air, help = true) {
  const s = newRide(), score = newScore(), out = { top: 0, air: 0, trick: null, crash: '' };
  s.speed = speed;
  if (wheelie) Object.assign(s, { pitch: 0.8, height: 1 / 3 + 0.68 * Math.sin(0.8) + 0.6 * Math.cos(0.8) });
  const start = 12;
  for (let t = 0, after = 0; t < 12 && after < 1.5; t += DT) {
    const from = s.dist, land = (u, o) => profile(KINDS[kind], from + u - start, o);
    const e = deg(s.rel) + deg(s.pitchVel) * 0.3 - 47;
    const ground = !wheelie ? { throttle: 1, weight: -1 } : e < -4 ? { throttle: 1, weight: 1 } : e > 4 ? { weight: -0.3 } : { throttle: 1 };
    stepRide(s, { throttle: 0, brake: 0, steer: 0, weight: 0, ...(s.air ? { throttle: 1, ...air(s) } : ground) }, MAPS[1], 100, DT, help, land);
    stepScore(score, s, DT);
    out.top = Math.max(out.top, s.height);
    out.air = Math.max(out.air, s.air);
    if (s.trick && s.trick.air > (out.trick?.air ?? 0)) out.trick = s.trick;
    if (out.trick) after += DT;
    if (s.looped || s.endo || s.crashed) { out.crash = s.crashed || (s.looped ? 'loop' : 'endo'); break; }
  }
  return { ...out, wheelie: score.active, time: score.time, s };
}
const row = (name, r) => console.log(name.padEnd(34), `air ${r.air.toFixed(2)}s  top ${r.top.toFixed(1)}m  ${JSON.stringify(r.trick)}  ${r.crash || (r.wheelie ? 'still in the wheelie' : 'two wheels')}`);
const flipFor = (n, dir = 1) => s => ({ weight: s.flip * dir < (n - 0.6) * 2 * Math.PI && s.left > 0.4 ? dir : 0 });
for (const kind of Object.keys(KINDS)) for (const speed of [36, 50, 70, 100]) {
  for (const wheelie of [true, false]) {
    const plain = jump(kind, speed, wheelie, () => ({}));
    row(`${kind} ${speed} ${wheelie ? 'wheelie' : 'flat'}`, plain);
    assert(!plain.crash, 'a jump with no input lands safely');
    if (wheelie) assert(plain.wheelie, 'and the wheelie survives it');
  }
  const flip = jump(kind, speed, true, flipFor(1));
  row(`${kind} ${speed} backflip`, flip);
  if (flip.air > 1.3) assert(!flip.crash && flip.wheelie && flip.trick.flips === 1 && flip.trick.clean, 'backflip to wheelie');
}
const twice = jump('big', 70, true, flipFor(2));
row('big 70 double', twice);
assert(twice.trick.flips === 2 && twice.wheelie && !twice.crash, 'double backflip to wheelie');
const forward = jump('big', 60, false, flipFor(1, -1));
row('big 60 frontflip', forward);
assert(forward.trick.flips === -1 && !forward.crash, 'frontflip');
const round = jump('big', 60, true, s => ({ steer: Math.abs(s.turned) < 3.6 ? 1 : 0 }));
row('big 60 spin', round);
assert(round.trick.spins === 1 && round.wheelie && !round.crash, 'a 360 to wheelie');
const greedy = jump('kicker', 45, true, () => ({ weight: 1 }));
row('kicker 45 never lets go', greedy);
assert(jump('big', 50, true, () => ({ steer: 1 })).crash || jump('big', 56, true, () => ({ steer: 1 })).crash, 'holding a spin too long hurts');
assert(judge(twice.trick).cash > judge(flip2()).cash * 1.5, 'two flips pay more than one');
function flip2() { return jump('big', 70, true, flipFor(1)).trick; }
console.log('ok');
