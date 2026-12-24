// node tests/physics.test.js : simulated riders, from pinned throttle to a careful human.
import assert from 'node:assert/strict';
import { MAPS, PHYSICS, mph } from '../js/config.js';
import { KINDS, RAMPS, RAMP_HALF, wrap, profile } from '../js/ramps.js';
import { newRide, stepRide, fenderWear, turn, aim, BALANCE } from '../js/physics.js';
import { judge, newScore, stepScore, addMove, multiplier, newSwerve, stepSwerve, GOALS, current, meet } from '../js/score.js';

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
// Steering: how long a lane change takes, flat out on the stick, and whether it settles without weaving.
function weave(speed, wheelie, plan, map = MAPS[2]) {
  const s = { ...newRide(), speed }, log = { x: 0, heading: 0, top: 0, lane: 0, back: 0, s };
  if (wheelie) Object.assign(s, { pitch: 0.8, height: 1 / 3 + 0.68 * Math.sin(0.8) + 0.6 * Math.cos(0.8) });
  for (let t = 0; t < 4; t += DT) {
    const e = deg(s.rel) + deg(s.pitchVel) * 0.3 - 47, hold = !wheelie ? { throttle: 1, weight: -1 } : e < -4 ? { throttle: 1, weight: 1 } : e > 4 ? { weight: -0.3 } : { throttle: 1 };
    const steer = plan(t);
    stepRide(s, { throttle: 0, brake: 0, weight: 0, ...hold, steer }, map, 100, DT);
    log.heading = turn(s, log.heading, DT);
    log.x += s.speed * Math.sin(log.heading) * DT;
    log.top = Math.max(log.top, log.x);
    if (!log.lane && log.x > 14) log.lane = t;
    if (!log.back && log.lane && log.x < 0) log.back = t;
  }
  return log;
}
for (const speed of [40, 60, 90]) for (const wheelie of [false, true]) {
  const { lane } = weave(speed, wheelie, () => 1), there = weave(speed, wheelie, t => t < lane ? 1 : -1), let_go = weave(speed, wheelie, t => t < 0.5 ? 1 : 0);
  console.log(`${mph(speed)} mph ${wheelie ? 'on one wheel' : 'on two'}: a lane in ${lane.toFixed(2)}s, and back in ${(there.back - lane).toFixed(2)}s, drifts ${(let_go.top - let_go.x).toFixed(2)} after letting go`);
  assert(lane > 0.7 && lane < 1.25, 'changes lane smoothly, without dawdling');
  assert(there.back - lane < 1.8, 'and swings back');
  assert(Math.abs(let_go.heading) < 0.01 && let_go.top - let_go.x < 0.3, 'and runs straight when you let go');
  if (wheelie) assert(there.s.rel > 0.3 && !there.s.looped, 'without losing the wheelie');
}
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
function jump(kind, speed, wheelie, air, help = true, map = MAPS[1]) {
  const s = newRide(), score = newScore(), out = { top: 0, air: 0, far: 0, trick: null, crash: '' }; // far: where he comes down, from the foot of the ramp
  s.speed = speed;
  if (wheelie) Object.assign(s, { pitch: 0.8, height: 1 / 3 + 0.68 * Math.sin(0.8) + 0.6 * Math.cos(0.8) });
  const start = 12;
  for (let t = 0, after = 0; t < 12 && after < 1.5; t += DT) {
    const from = s.dist, land = (u, o) => profile(KINDS[kind], from + u - start, o);
    const e = deg(s.rel) + deg(s.pitchVel) * 0.3 - 47;
    const ground = !wheelie ? { throttle: 1, weight: -1 } : e < -4 ? { throttle: 1, weight: 1 } : e > 4 ? { weight: -0.3 } : { throttle: 1 };
    stepRide(s, { throttle: 0, brake: 0, steer: 0, weight: 0, ...(s.air ? { throttle: 1, ...air(s) } : ground) }, map, 100, DT, help, land);
    stepScore(score, s, DT);
    out.top = Math.max(out.top, s.height);
    if (s.trick && !out.trick) out.far = (s.dist - start) * 3;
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
// The boost: a good deal higher than the ramp alone would send him, and faster out than in.
const boost = { ...PHYSICS.boost };
for (const kind of Object.keys(KINDS)) for (const speed of [30, 45, 65]) {
  const r = jump(kind, speed, true, () => ({}));
  Object.assign(PHYSICS.boost, { push: 0, throw: 0, gain: 0 });
  const plain = jump(kind, speed, true, () => ({}));
  Object.assign(PHYSICS.boost, boost);
  console.log(`${kind} at ${mph(speed)} mph: ${plain.top.toFixed(1)} m without the boost, ${r.top.toFixed(1)} m with it, and away at ${mph(r.s.speed)} mph`);
  assert(!r.crash && r.top > plain.top + 2.5 && r.top > plain.top * 1.25, 'the boost shoots him higher');
  assert(r.s.speed > speed + 6, 'and he leaves faster than he came');
}
// However fast the bike, he never comes down on the next ramp in the same line.
for (const map of MAPS) for (const wheelie of [true, false]) {
  const far = Object.fromEntries(Object.keys(KINDS).map(kind => [kind, jump(kind, map.top, wheelie, () => ({}), true, map).far]));
  for (const r of RAMPS) for (const o of RAMPS) if (o !== r && Math.abs(o.x - r.x) < RAMP_HALF * 2) {
    assert(wrap(o.d - r.d) > far[r.name] + 25, `${map.name}, ${r.name} at ${r.d} flies ${far[r.name].toFixed(0)}, on to the ${o.name} at ${o.d}`);
  }
}
assert(RAMPS.every((r, i) => !i || r.d - RAMPS[i - 1].d > 200), 'spread out round the loop');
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
// Combos: different moves raise the multiplier, repeats don't, and a short touch down doesn't end it.
{
  const s = newScore(), wheel = { air: 0, rel: 0.8, speed: 50 }, down = { air: 0, rel: 0, speed: 50 };
  const go = (ride, seconds) => { let done = null; for (let t = 0; t < seconds; t += DT) done = stepScore(s, ride, DT) || done; return done; };
  go(wheel, 2);
  const one = addMove(s, 'Knee knocks', 10), two = addMove(s, 'One leg', 10), again = addMove(s, 'One leg', 10);
  assert(one === 20 && two === 30 && again < two / 2 && multiplier(s) === 3, 'fresh moves build the multiplier');
  assert(!go(down, 1) && !go(wheel, 1) && s.moves === 2, 'a quick touch down keeps the combo');
  assert(s.time < 1.1 && s.longest >= 1.9, 'but starts a new wheelie');
  const paid = go(down, 1.5);
  assert(paid && paid.mult === 3 && paid.cash > 60 && !s.active, 'and it pays out once the front stays down');
  const w = newSwerve();
  let n = 0;
  for (let t = 0; t < 3; t += DT) n += stepSwerve(w, { air: 0, speed: 50, lean: 0.7 * Math.sin(t * 4.5) }, DT);
  assert(n >= 3 && w.row === n, 'counts swerves');
  for (let t = 0; t < 2; t += DT) stepSwerve(w, { air: 0, speed: 50, lean: 0 }, DT);
  assert(w.row === 0, 'until you stop');
  const done = [];
  assert(current(done).length === 3 && meet(done, 'wheelie', 25).length === 1 && meet(done, 'wheelie', 1).length === 0, 'goals');
  while (current(done).length) { const g = GOALS[current(done)[0]]; assert(meet(done, g.on, g.need).length, g.text); }
}
console.log('ok');
