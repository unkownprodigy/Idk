// node tests/physics.test.js : is it still a motorcycle? Eight ways of riding it, then the ramps, the sliders and the score.
import assert from 'node:assert/strict';
import { BIKES, PHYSICS as P, TUNING, UNITS, mph } from '../js/config.js';
import { KINDS, RAMPS, wrap, profile, ground, rampNear } from '../js/ramps.js';
import { newRide, stepRide, fenderWear, tune, TUNE, fit } from '../js/physics.js';
import { judge, newScore, stepScore, addMove, multiplier, newSwerve, stepSwerve } from '../js/score.js';

const DT = 1 / 120, deg = r => r * 180 / Math.PI, rad = d => d * Math.PI / 180, none = { throttle: 0, brake: 0, steer: 0, weight: 0 };
const BIKE = +process.argv[2] || 0, MAPS = BIKES[BIKE].maps; // which bike
fit(BIKE);
const TRAIL = MAPS[1], over = s => s.crashed || (s.looped ? 'looped out' : s.endo ? 'over the bars' : '');
const at = (miles, more) => ({ ...newRide(), speed: miles / 2.237 * UNITS, ...more });
// On the back wheel at this angle, or dropped from a height.
const up = (miles, angle = deg(at(0).balance), drop = 0) => {
  const pitch = rad(angle), rear = P.cgAhead * Math.sin(pitch) + P.cgAbove * Math.cos(pitch), front = rear - P.wheelbase * Math.sin(pitch);
  return at(miles, { pitch, height: P.wheelRadius + Math.max(rear, front) + drop, front: false, airborne: 1 });
};
// Rides s for so many seconds, or until it goes wrong. input: what he does, or how he decides it.
function ride(s, input, seconds, { map = TRAIL, help = true, fender = 100, land, each } = {}) {
  const o = { s, t: 0, max: -999, min: 999, squat: -1, dive: -1, end: '' };
  for (; o.t < seconds && !o.end; o.t += DT) {
    stepRide(s, { ...none, ...(typeof input === 'function' ? input(s, o.t) : input) }, map, fender, DT, help, land && land(s.dist));
    if (s.scraping) fender = Math.max(0, fender - fenderWear(s, DT));
    assert(Number.isFinite(s.speed + s.pitch + s.height + s.squat + s.dive + s.lean + s.rearSpin), 'the sums hold');
    o.max = Math.max(o.max, deg(s.rel)); o.min = Math.min(o.min, deg(s.rel));
    o.squat = Math.max(o.squat, s.squat); o.dive = Math.max(o.dive, s.dive);
    o.end = over(s) || (each && each(s, o.t)) || '';
  }
  return o;
}
// A rider with a delay between eye and thumb. He works the gas and leans, and has no other help from this file.
function thumb(react, aim = 0, foresight = 0.28) {
  const seen = [];
  return s => {
    seen.push(deg(s.rel) - deg(s.balance) + deg(s.pitchVel) * foresight - aim);
    const e = seen[Math.max(0, seen.length - 1 - Math.round(react / DT))];
    return { throttle: e < 2 ? 1 : 0, weight: Math.max(-1, Math.min(1, -e / 14)), brake: e > 14 ? 1 : 0 };
  };
}
const holds = (s, react, seconds, o) => { const r = [-3, 0, 3].map(aim => ride({ ...s }, thumb(react, aim), seconds, { ...o, each: (s, t) => t > 1 && s.front && 'down' }).t); return r.reduce((a, b) => a + b) / r.length; };

console.log('1. Normal riding');
{
  const still = ride(at(0), {}, 2);
  assert(Math.abs(still.max) < 0.5 && still.s.speed < 0.01 && Math.abs(still.s.squat) < 0.005, 'sits still and level');
  for (const map of MAPS) {
    let to30 = 0;
    const r = ride(at(0), { throttle: 1 }, 12, { map, each: (s, t) => { if (!to30 && mph(s.speed) >= 30) to30 = t; } }), top = r.s.speed / map.top;
    console.log(`   ${map.name}: 0-30 mph in ${to30.toFixed(1)} s, front up ${r.max.toFixed(0)} degrees on the way, tops out at ${mph(r.s.speed)} mph`);
    assert(!r.end && to30 > 1.6 && to30 < 2.8, 'pulls away like an electric dirt bike');
    assert(r.max > 4 && r.max < 14 && r.s.front, 'gas alone gets the front light, and it comes back down');
    assert(r.squat > 0.02, 'the back squats under power');
    assert(top > 0.93 && top < 1.01 && Math.abs(r.s.rearSpin * UNITS / r.s.speed - 1) < 0.08, 'to its top speed, the wheel turning with the road');
  }
  const coast = ride(at(50), {}, 2);
  assert(coast.s.speed > at(50).speed * 0.8 && coast.s.speed < at(50).speed * 0.97, 'and rolls on when he shuts the gas');
}
console.log('2. Slow wheelies');
for (const map of MAPS) {
  assert(ride(at(0), { throttle: 1, weight: -1 }, 4, { map }).max < 12, 'leaning forward keeps the front down');
  const lift = ride(at(0), { throttle: 1, weight: 1 }, 2, { map, each: s => deg(s.rel) > 35 && 'up' });
  assert(lift.end === 'up' && lift.t > 0.4 && lift.t < 1.4, 'gas and a pull bring it up');
  const quick = holds(up(10), 0.2, 25, { map }), slow = holds(up(10), 0.3, 25, { map });
  console.log(`   ${map.name}: up in ${lift.t.toFixed(1)} s, held for ${quick.toFixed(0)} s with quick thumbs and ${slow.toFixed(0)} s with slow ones`);
  assert(quick > 12 && slow > 8, 'careful hands can keep it there');
}
console.log('3. Fast wheelies');
for (const map of MAPS) {
  const top = mph(map.top), slow = up(8), fast = up(top * 0.85);
  ride(slow, {}, 0.02); ride(fast, {}, 0.02);
  assert(fast.balance < slow.balance - 0.1, 'the wind holds him up, so it balances lower');
  const lift = ride(at(top - 1.5), { throttle: 1, weight: 1 }, 5, { map, each: s => s.pitch > 0.45 && 'up' }), held = holds(up(top * 0.85, deg(fast.balance) - 2), 0.2, 25, { map });
  console.log(`   ${map.name}: balances at ${deg(fast.balance).toFixed(0)} degrees at ${(top * 0.85).toFixed(0)} mph, not ${deg(slow.balance).toFixed(0)}; up in ${lift.t.toFixed(1)} s flat out, held for ${held.toFixed(0)} s`);
  assert(lift.t < 2.5, 'he can still lift it at top speed');
  assert(held > 4, 'and hold it a while');
}
// Nothing holds a wheelie for him: whatever he does without changing it, it comes down or goes over.
for (const miles of [8, 25, 50]) for (let throttle = 0; throttle < 1.01; throttle += 0.125) for (let weight = -1; weight < 1.01; weight += 0.25) {
  const r = ride(up(miles), { throttle, weight }, 20, { map: MAPS[3], fender: 0, each: s => s.front && 'down' });
  assert(r.end, `${throttle} gas and ${weight} lean must not balance by themselves at ${miles} mph`);
}
for (const miles of [8, 25, 50]) {
  const down = o => ride(up(miles), o, 6, { each: s => s.front && 'down' }), off = down({}), brake = down({ brake: 1 }), lean = down({ throttle: 1, weight: -1 }), gas = ride(up(miles), { throttle: 1, weight: 1 }, 20, { fender: 0 });
  assert(off.end === 'down' && off.t > 0.5 && off.t < 1.3, 'gas shut, the front comes down, but not at once');
  assert(brake.end === 'down' && brake.t < off.t, 'sooner with the brake');
  assert(lean.end === 'down' && lean.t > off.t, 'and later leaning forward on the gas');
  assert(gas.end === 'looped out' && gas.t > 0.7, 'gas and leaning back take it over');
  assert(ride(up(miles), { throttle: 1, weight: 1 }, 20).t > gas.t + 0.4, 'though the fender buys him a moment');
}
// Tricks change what he has to ride with: no hands on the bars, or his weight hanging off the side.
{
  const doing = (trick, react) => { const own = thumb(react); return s => ({ ...own(s), ...trick }); }, free = { free: 1, trick: 1 }, drag = { hang: 1, palm: 1, trick: 1 };
  for (const [name, trick] of [['no hands', free], ['a hand on the road', drag]]) {
    const kept = [10, 30, 50].map(miles => ride(up(miles), doing(trick, 0.2), 20, { map: MAPS[2], each: (s, t) => t > 1 && s.front && 'down' }).t);
    console.log(`   with ${name}: held for ${kept.map(t => t.toFixed(0)).join(', ')} s at 10, 30 and 50 mph`);
    assert(kept.every(t => t > 8), `careful hands can keep it there with ${name}`);
  }
  const plain = up(30), hung = up(30);
  ride(plain, doing({}, 0.1), 1.5); ride(hung, doing(drag, 0.1), 1.5);
  assert(plain.above - hung.above > 0.05 && plain.ahead - hung.ahead > 0.05, 'hanging off the side takes his weight down and back');
  const stops = trick => { const s = at(40); ride(s, { brake: 1, ...trick }, 1); return s.speed; }, leans = trick => { const s = at(30); ride(s, { throttle: 0.4, steer: 1, ...trick }, 0.35); return s.lean; };
  assert(stops(free) > stops({}) * 1.15, 'without his hands there is no front brake');
  assert(leans(free) < leans({}) * 0.85 && leans(drag) < leans({}) * 0.85, 'and he steers more gently');
}
console.log('4. Hard braking');
{
  const s = ride(at(50), { throttle: 0.4 }, 1).s, from = s.dist, front = s.dive, load = s.load;
  let light = load;
  const r = ride(s, { brake: 1 }, 6, { each: s => { light = Math.min(light, s.load); return s.speed < 0.6 && 'stopped'; } });
  console.log(`   50 mph to nothing in ${r.t.toFixed(1)} s and ${(s.dist - from).toFixed(0)} m, nose down ${-r.min.toFixed(0)} degrees`);
  assert(r.end === 'stopped' && r.t < 4.2 && s.dist - from < 46, 'stops');
  assert(r.dive > front + 0.05 && light < load * 0.5, 'his weight goes on to the front, and the back goes light');
  assert(r.min > -30, 'without going over');
  for (const miles of [15, 35, 65]) for (const weight of [-1, 0, 1]) {
    const own = ride(at(miles), s => s.speed > 1 ? { brake: 1, weight } : {}, 14, { help: false });
    assert(!own.end && own.s.speed < 2, 'nor when he rides without help');
  }
}
console.log('5. Sharp turns');
// A road to steer across. plan: the stick, by time and place.
function weave(s, plan, seconds = 5, o = {}) {
  const log = { s, x: 0, top: 0, lean: 0, lane: 0, back: 0, heading: 0, slide: 0, early: 0 };
  for (let t = 0; t < seconds; t += DT) {
    const hold = s.front ? { throttle: 0.6 } : hands(s);
    stepRide(s, { ...none, ...hold, steer: plan(t, log), heading: log.heading }, o.map || MAPS[2], 100, DT, true, o.land);
    log.heading += s.yaw * DT;
    log.x += s.speed * Math.sin(log.heading) * DT;
    log.top = Math.max(log.top, log.x); log.lean = Math.max(log.lean, Math.abs(deg(s.lean))); log.slide = Math.max(log.slide, s.slide);
    if (t < 0.1) log.early = deg(s.lean);
    if (!log.lane && log.x > 14) log.lane = t;
    if (!log.back && log.lane && log.x < 0) log.back = t;
    assert(!over(s), `stays up: ${over(s)}`);
  }
  return log;
}
const hands = thumb(0);
for (const miles of [20, 30, 45, 67]) for (const wheelie of [false, true]) {
  const start = () => wheelie ? up(miles, 40) : at(miles);
  const one = weave(start(), () => 1), there = weave(start(), (t, log) => log.lane ? -1 : 1, 6), tap = weave(start(), t => t < 0.5 ? 1 : 0);
  console.log(`   ${miles} mph on ${wheelie ? 'one wheel' : 'two'}: a lane in ${one.lane.toFixed(2)} s, back in ${(there.back - there.lane).toFixed(2)} s, leaning ${one.lean.toFixed(0)} degrees`);
  assert(one.lane > 0.9 && one.lane < 1.6, 'changes lane smoothly, without dawdling');
  assert(one.early < one.lean * 0.5 && one.lean > 25 && one.lean < P.maxLean + 1, 'by leaning into it, not all at once');
  assert(there.back - there.lane < 2.6, 'and swings back');
  assert(Math.abs(tap.heading) < 0.01 && tap.top - tap.x < 0.4, 'runs straight again when he lets go');
  assert(one.s.speed > start().speed * 0.85, 'and carries his speed through');
  if (wheelie) assert(!there.s.front, 'without losing the wheelie');
}
{
  const roll = miles => ride(at(miles), { throttle: 0.4, steer: 1 }, 2, { each: s => deg(s.lean) > 20 && 'over' }).t;
  assert(roll(25) < roll(80) * 0.9, 'quick on its feet when slow, steady when fast');
  const round = miles => { const s = at(miles); ride(s, { throttle: 0.4, steer: 1 }, 1.5); return s.speed / UNITS / s.yaw; };
  assert(round(60) > round(20) * 3, 'and turns wider the faster it goes');
  const slick = (u, o) => { o.h = o.k = o.b = o.soft = 0; o.grip = 0.5; }, s = at(40);
  let slid = 0;
  ride(s, (s, t) => ({ throttle: 1, brake: t > 1 ? 1 : 0, steer: 1 }), 2.5, { land: () => slick, each: s => { slid = Math.max(slid, s.slide); } });
  const dry = at(40); let slidDry = 0;
  ride(dry, (s, t) => ({ throttle: 1, brake: t > 1 ? 1 : 0, steer: 1 }), 2.5, { each: s => { slidDry = Math.max(slidDry, s.slide); } });
  assert(deg(dry.lean) > deg(s.lean) + 5 && slid >= slidDry, 'less grip, less lean');
}
console.log('6. Uneven roads');
{
  // Ruts: both ends work, each on its own, and he hardly feels it.
  const ruts = k => () => (u, o) => { o.h = o.k = o.b = o.soft = 0; o.rough = k; o.grip = 0.7; };
  for (const miles of [15, 40]) {
    const s = ride(at(miles), { throttle: 0.3 }, 1).s, rear = [], front = [], tall = [];
    ride(s, { throttle: 0.3 }, 3, { land: ruts(4), each: s => { rear.push(s.squat); front.push(s.dive); tall.push(s.height); } });
    const range = a => Math.max(...a) - Math.min(...a), mean = a => a.reduce((x, y) => x + y) / a.length, a = mean(rear), b = mean(front);
    const alike = rear.reduce((n, r, i) => n + (r - a) * (front[i] - b), 0) / Math.sqrt(rear.reduce((n, r) => n + (r - a) ** 2, 0) * front.reduce((n, r) => n + (r - b) ** 2, 0));
    console.log(`   Ruts at ${miles} mph: back wheel moves ${(range(rear) * 100).toFixed(1)} cm, front ${(range(front) * 100).toFixed(1)}, the bike ${(range(tall) * 100).toFixed(1)}`);
    assert(range(rear) > 0.015 && range(front) > 0.015 && alike < 0.7, 'each end takes the bumps by itself');
    assert(range(tall) < 0.09, 'and keeps most of them from him');
  }
  // A hump in the road: the front meets it first, then the back, and it settles instead of bouncing on.
  const hump = from => (u, o) => { const x = (from + u - 20) / 4; o.h = o.k = o.b = 0; o.soft = 1; if (x > 0 && x < 1) { o.h = 0.06 * (1 - Math.cos(x * 2 * Math.PI)); o.k = 0.03 * Math.PI * Math.sin(x * 2 * Math.PI); o.b = 0.015 * Math.PI ** 2 * Math.cos(x * 2 * Math.PI); } };
  const s = at(25); let first = 0, second = 0, later = 0, t0 = 0;
  const base = ride(s, { throttle: 0.2 }, 0.5), dive = s.dive, squat = s.squat;
  const r = ride(s, { throttle: 0.2 }, 4, { land: hump, each: (s, t) => { if (!first && s.dive > dive + 0.02) first = t; if (!second && s.squat > squat + 0.02) second = t; if (t > 3) later = Math.max(later, Math.abs(deg(s.pitchVel))); } });
  assert(!base.end && !r.end && first && second > first + 0.05, 'the front takes a hump before the back');
  assert(later < 12, 'and it does not bounce on');
  // The same bike on grass: it spins more, leans less and takes longer to stop.
  const grass = () => (u, o) => { o.h = o.k = o.b = 0; o.soft = 1; o.grip = 0.62; o.rough = 2.6; };
  const try3 = land => {
    const start = at(0), away = ride(start, { throttle: 1, weight: -0.5 }, 9, { land, map: MAPS[3], each: s => mph(s.speed) >= 40 && 'there' }), stop = at(40), stopped = ride(stop, { brake: 1 }, 12, { land, each: s => s.speed < 0.6 && 'stopped' }), turn = at(30);
    ride(turn, { throttle: 0.4, steer: 1 }, 1.5, { land });
    assert(away.end === 'there' && stopped.end === 'stopped', 'it can be ridden');
    return [away.t, stop.dist, deg(turn.lean)];
  };
  const road = try3(), field = try3(grass);
  console.log(`   Road and grass: 0-40 mph in ${road[0].toFixed(1)} and ${field[0].toFixed(1)} s, stops in ${road[1].toFixed(0)} and ${field[1].toFixed(0)} m, leans ${road[2].toFixed(0)} and ${field[2].toFixed(0)} degrees`);
  assert(field[0] > road[0] * 1.05 && field[1] > road[1] * 1.03 && field[2] < road[2] - 5, 'grass is not road');
}
console.log('7. Front-wheel landings');
{
  const dip = ride(up(35, -14, 1.6), {}, 2.5, { help: false });
  console.log(`   Nose down 14 degrees from 1.6 m: fork in ${(dip.dive * 100).toFixed(0)} cm, then ${dip.end || 'rides on'}`);
  assert(!dip.end && dip.s.front && dip.dive > 0.15, 'the fork takes a nose-first landing');
  assert(Math.abs(deg(dip.s.rel)) < 4 && Math.abs(deg(dip.s.pitchVel)) < 25, 'and it settles');
  assert(ride(up(35, -58, 2.5), {}, 2.5, { help: false }).end, 'straight down on its nose, it goes over');
  let shaken = 0;
  const askew = ride({ ...up(40, 0, 1), turn: rad(35) }, {}, 3, { help: false, each: s => { shaken = Math.max(shaken, Math.abs(deg(s.shake))); } });
  assert(!askew.end && shaken > 3 && Math.abs(deg(askew.s.shake)) < 1.5, 'crooked, it shakes its head and comes back into line');
  assert.equal(ride({ ...up(40, 0, 1), turn: rad(80) }, {}, 3, { help: false }).end, 'Landed sideways');
}
console.log('8. Rear-wheel landings');
{
  const s = up(40, 38, 3), hand = thumb(0.2), sat = [];
  let bounce = 0;
  const r = ride(s, s => s.air ? { throttle: 1 } : hand(s), 4, { each: s => { if (!s.air) sat.push(s.squat); else if (sat.length) bounce = Math.max(bounce, s.air); } }), deep = sat.indexOf(Math.max(...sat));
  console.log(`   On the back wheel from 3 m: ${(r.squat * 100).toFixed(0)} cm of travel, then ${s.front ? 'both wheels' : 'still up'}`);
  assert(!r.end && !s.front, 'lands on the back wheel and stays there');
  assert(r.squat > 0.15 && sat[deep + 60] < r.squat * 0.6 && bounce < 0.1, 'the shock takes it, comes back and doesn\'t pogo');
  assert(ride(up(40, 84, 2), {}, 3, { help: false, fender: 0 }).end, 'too far back, it goes over');
  const flat = ride(up(40, 8, 2), {}, 2.5, { help: false });
  assert(!flat.end && flat.s.front, 'too low, the front slaps down and he rides on');
}

console.log('Ramps');
// Up on the back wheel, flips, and down still in the wheelie.
const hold = thumb(0.05);
function jump(kind, speed, wheelie, air = () => ({}), help = true, map = TRAIL) {
  const s = wheelie ? up(speed / UNITS * 2.237, 40) : at(speed / UNITS * 2.237), score = newScore(), out = { top: 0, air: 0, trick: null }, start = 12;
  let after = 0;
  const r = ride(s, s => s.air ? { throttle: 1, ...air(s) } : wheelie ? hold(s) : { throttle: 1 }, 14, { map, help, land: from => (u, o) => profile(KINDS[kind], from + u - start, o), each: s => {
    stepScore(score, s, DT);
    out.top = Math.max(out.top, s.height);
    out.air = Math.max(out.air, s.air);
    if (s.trick && s.trick.air > (out.trick?.air ?? 0)) out.trick = s.trick;
    return out.trick && (after += DT) > 1.5 && 'done';
  } });
  return { ...out, crash: r.end === 'done' ? '' : r.end, wheelie: score.active, s };
}
const row = (name, r) => console.log('   ' + name.padEnd(24), `${r.air.toFixed(1)} s up, ${r.top.toFixed(0)} m high, ${r.trick?.flips} flips, ${r.trick?.spins} spins, ${r.crash || (r.wheelie ? 'still in the wheelie' : 'two wheels')}`);
const flipFor = (n, dir = 1) => s => ({ weight: s.flip * dir < (n - 0.6) * 2 * Math.PI && s.left > 0.4 ? dir : 0 });
for (const kind of Object.keys(KINDS)) for (const speed of [36, 50, 70, 90]) {
  for (const wheelie of [true, false]) {
    const plain = jump(kind, speed, wheelie);
    if (wheelie) row(`${kind} at ${mph(speed)} mph`, plain);
    assert(!plain.crash && plain.trick.clean, 'a jump with no input lands safely, on the back wheel');
    if (wheelie) assert(plain.wheelie, 'and the wheelie survives it');
  }
  const flip = jump(kind, speed, true, flipFor(1));
  if (flip.air > 1.3) assert(!flip.crash && flip.wheelie && flip.trick.flips === 1 && flip.trick.clean, 'backflip to wheelie');
}
// The boost: a good deal higher than the ramp alone would send him, and faster out than in.
const boost = { ...P.boost };
for (const kind of Object.keys(KINDS)) for (const speed of [30, 45, 65]) {
  const r = jump(kind, speed, true);
  Object.assign(P.boost, { push: 0, throw: 0, gain: 0 });
  const plain = jump(kind, speed, true);
  Object.assign(P.boost, boost);
  console.log(`   ${kind} at ${mph(speed)} mph: ${plain.top.toFixed(1)} m without the boost, ${r.top.toFixed(1)} m with it, and away at ${mph(r.s.speed)} mph`);
  assert(!r.crash && r.top > plain.top + 2.5 && r.top > plain.top * 1.25, 'the boost shoots him higher');
  assert(r.s.speed > speed + 6, 'and he leaves faster than he came');
}
// However fast the bike, he never comes down on the next ramp in the same line.
for (const top of [1, TUNING.top[1]]) for (const share of [1, 0.9]) {
  tune({ top });
  for (const r of RAMPS) {
    const s = at(MAPS[3].top * top * share / UNITS * 2.237), o = {};
    let d = wrap(r.d - 60);
    const run = ride(s, { throttle: 1 }, 14, { map: MAPS[3], land: () => rampNear(d, r.x, 900) ? (u, o) => ground(d + u * UNITS, r.x, o) : undefined, each: s => { d = wrap(d + s.speed * DT); return s.trick?.air > 1.5 && 'landed'; } });
    ground(d + 2, r.x, o);
    assert(run.end === 'landed' && o.k <= 0, `${r.name} at ${r.d}: ${run.end}, ${o.k ? 'on the next ramp' : ''}`);
  }
}
tune();
assert(RAMPS.every((r, i) => !i || r.d - RAMPS[i - 1].d > 200), 'spread out round the loop');
const twice = jump('big', 70, true, flipFor(2)), once = jump('big', 70, true, flipFor(1));
row('big, double backflip', twice);
assert(twice.trick.flips === 2 && twice.wheelie && !twice.crash, 'double backflip to wheelie');
assert(judge(twice.trick).cash > judge(once.trick).cash * 1.5, 'two flips pay more than one');
const forward = jump('big', 60, false, flipFor(1, -1));
row('big, frontflip', forward);
assert(forward.trick.flips === -1 && !forward.crash, 'frontflip');
const round = jump('big', 60, true, s => ({ steer: Math.abs(s.turned) < 3.6 ? 1 : 0 }));
row('big, 360', round);
assert(round.trick.spins === 1 && round.wheelie && !round.crash, 'a 360 to wheelie');
assert([50, 56, 62].some(v => jump('big', v, true, () => ({ steer: 1 })).crash), 'holding a spin too long hurts');

console.log('Sliders');
{
  // Each does what it says.
  const get = (set, f) => { tune(set); const v = f(); tune(); return v; }, ends = (k, f) => TUNING[k].map(v => get({ [k]: v }, f));
  const to40 = () => ride(at(0), { throttle: 1 }, 15, { each: s => mph(s.speed) >= 40 && 'there' }).t, lift = () => ride(at(12), { throttle: 1, weight: 1 }, 5, { each: s => deg(s.rel) > 35 && 'up' }).t;
  const flat = () => ride(at(0), { throttle: 1 }, 25).s.speed, sag = () => ride(up(30, 38, 0.6), thumb(0), 1).squat, stop = () => { const s = at(45); ride(s, { brake: 1 }, 14, { each: s => s.speed < 0.6 && 'stopped' }); return s.dist; };
  const swing = () => { const s = up(30, 38, 0.6), a = []; ride(s, thumb(0), 1.2, { each: s => { if (!s.air) a.push(s.squat); } }); return a.slice(a.indexOf(Math.max(...a))).reduce((n, v, i, b) => n + (i ? Math.abs(v - b[i - 1]) : 0), 0); };
  const lane = () => weave(at(40), () => 1, 3).lane, bend = () => { const s = at(30); ride(s, { throttle: 0.4, steer: 1 }, 1.5); return deg(s.lean); };
  // A short bike tips before its tyres give up, so there the leaning tells.
  const says = { mass: [to40, 1], power: [to40, -1], top: [flat, 1], spring: [sag, -1], damp: [swing, -1], grip: BIKE ? [bend, 1] : [stop, -1], wheelie: [lift, -1], steer: [lane, -1] };
  for (const k in TUNING) { const [f, way] = says[k], [low, high] = ends(k, f); console.log(`   ${k.padEnd(8)} ${low.toFixed(2)} at the least, ${high.toFixed(2)} at the most`); assert(way * (high - low) > Math.abs(low) * 0.03, `the ${k} slider works`); }
  // And however they are set, alone or together, it is still a bike.
  let seed = 11;
  const dice = () => (seed = seed * 16807 % 2147483647) / 2147483647, keys = Object.keys(TUNING), sets = keys.flatMap(k => TUNING[k].map(v => ({ [k]: v })));
  for (const i of [0, 1]) sets.push(Object.fromEntries(keys.map(k => [k, TUNING[k][i]])));
  for (let i = 0; i < 14; i++) sets.push(Object.fromEntries(keys.map(k => [k, TUNING[k][dice() < 0.5 ? 0 : 1]])));
  sets.forEach((set, n) => {
    tune(set);
    const map = MAPS[n % 2 ? 0 : 3], top = map.top * TUNE.top, name = JSON.stringify(set);
    const gas = ride(at(0), { throttle: 1 }, 6, { map });
    assert(!gas.end && gas.max < 30, `${name}: pulls away`);
    assert(!ride(at(mph(top) * 0.95), s => s.speed > 1 ? { brake: 1, weight: -1 } : {}, 9, { map }).end, `${name}: stops`);
    assert(holds(up(12), 0.15, 9, { map }) > 5, `${name}: wheelies`);
    assert(weave(at(30), () => 1, 3.4, { map }).lane, `${name}: steers`);
    for (const kind of ['kicker', 'mega']) for (const speed of [36, top]) for (const wheelie of [true, false]) {
      const r = jump(kind, speed, wheelie, wheelie ? flipFor(1) : undefined, true, map);
      assert(!r.crash, `${name}: ${kind} at ${speed.toFixed(0)}: ${r.crash}`);
    }
  });
  tune();
}
console.log('Burnouts, stoppies and drifts');
for (const map of MAPS) {
  const s = at(0), r = ride(s, { throttle: 1, burn: 1 }, 4, { map });
  assert(!r.end && r.max < 6 && r.min > -8, `${map.name}: both wheels stay down in a burnout`);
  assert(s.dist < 1.5 && s.speed < 2 && s.rearSpin > 15 && s.slip > 0.8, 'the tyre spins and the bike stays');
  assert(s.heat > 0.6 && s.heat < 0.9 && !s.flat, 'and gets hot');
  let round = 0;
  ride(s, { throttle: 1, burn: 1, steer: 1 }, 1.5, { map, each: z => { round += z.yaw * DT; } });
  assert(round > 3 && round < 6, 'steering swings him round');
  const off = ride(s, { throttle: 1 }, 3, { map });
  assert(!off.end && mph(s.speed) > 28, 'let go, it pulls away');
  let pops = 0;
  const p = ride(at(0), { throttle: 1, burn: 1 }, 9, { map, each: z => { pops += z.pop; } });
  assert(!p.end && pops === 1, 'too long, and the tyre bursts once');
  for (const speed of [20, 40, mph(map.top)]) {
    let up = 0;
    const n = ride(at(speed), s => s.speed > 1 ? { brake: 1, weight: -1 } : {}, 9, { map, each: z => { up += z.rel < rad(-10) ? DT : 0; } });
    assert(!n.end && up > 0.5 && n.min > -40 && n.s.speed < 1.5, `a stoppie from ${speed} mph comes back down: ${n.end}`);
    const d = ride(at(speed), { throttle: 1, drift: 1, steer: 1 }, 2, { map });
    assert(!d.end && d.max < 14 && d.s.slide > 0.2 && d.s.slide < 0.6, `a drift at ${speed} mph holds: ${d.end}`);
  }
}
console.log('Score');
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
}
console.log('ok');
