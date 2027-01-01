// node tests/rigs.test.js : the BMX, the quad, the mini bike and the barn find. They are not dirt bikes, so they are only asked for what every one of them must do.
import assert from 'node:assert/strict';
import { BIKES, PHYSICS as P, UNITS, mph, shape } from '../js/config.js';
import { newRide, stepRide, fenderWear, tune, fit } from '../js/physics.js';

const DT = 1 / 120, deg = r => r * 180 / Math.PI, rad = d => d * Math.PI / 180, none = { throttle: 0, brake: 0, steer: 0, weight: 0 };
const BIKE = +process.argv[2] || 0, MAPS = BIKES[BIKE].maps; // which bike
fit(BIKE); tune(BIKES[BIKE].model === 'rusty' ? shape(JSON.parse(process.argv[3] || '[0,1,2,3,4,5]')) : {});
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


const { name } = BIKES[BIKE], still = ride(at(0), {}, 2);
assert(Math.abs(still.max) < 1.5 && Math.abs(still.s.speed) < 0.1, `sits still and level: ${still.max} ${still.s.speed}`);
for (const map of MAPS) {
  const go = ride(at(0), { throttle: 1 }, 14, { map }), top = go.s.speed / map.top, lift = ride(at(4), { throttle: 1, weight: 1 }, 3, { map, each: s => deg(s.rel) > 30 && 'up' }), held = holds(up(10), 0.2, 20, { map });
  const quick = mph(map.top), fast = up(quick * 0.8); ride(fast, {}, 0.02); const held2 = holds(up(quick * 0.8, deg(fast.balance) - 2), 0.2, 20, { map }), down = ride(up(quick * 0.6), {}, 6, { map, each: s => s.front && 'down' }), over_ = ride(up(quick * 0.5), { throttle: 1, weight: 1 }, 12, { map, fender: 0 });
  console.log(`${name}, ${map.name}: ${mph(go.s.speed)} mph of ${quick} (${go.end || 'fine'}), front up ${go.max.toFixed(0)}; lifts in ${lift.t.toFixed(1)} s ${lift.end}; held ${held.toFixed(0)} and ${held2.toFixed(0)} s, balance ${deg(at(0).balance).toFixed(0)}; down in ${down.t.toFixed(1)} s ${down.end}; gas: ${over_.end} ${over_.t.toFixed(1)}`);
  assert(!go.end && top > 0.9 && top < 1.03, 'gets to its top speed'); assert(go.max < 20 && go.s.front, 'gas alone does not flip it');
  assert(lift.end === 'up' && lift.t < 2.2, 'gas and a pull bring the front up'); assert(held > 8 && held2 > 3, 'careful hands can keep it there');
  assert(down.end === 'down' && down.t > 0.3 && down.t < 2.4, 'and it comes down when he lets go'); assert(over_.end === 'looped out', 'or goes over');
}
for (const miles of [10, Math.min(45, mph(MAPS[3].top))]) for (const weight of P.legs ? [0, 1] : [-1, 0, 1]) { /* hanging over the bars of a BMX on full brakes, he does go over */ const stop = ride(at(miles), s => s.speed > 1 ? { brake: 1, weight } : {}, 14); assert(!stop.end && stop.s.speed < 2, `stops without going over: ${miles} ${weight} ${stop.end}`); }
for (const side of [1, -1]) { const s = at(15); ride(s, { throttle: 0.5, steer: side }, 1); assert(Math.sign(s.yaw) === side && Math.abs(deg(s.lean)) > 12, 'turns where he points it'); }
for (const pitch of [-10, 0, 15]) { const land = ride(up(18, pitch, 1.2), {}, 2, { help: false }); assert(!land.end, `lands from a metre: ${pitch} ${land.end}`); }
console.log('ok');
