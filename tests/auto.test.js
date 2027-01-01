// node tests/auto.test.js : the auto wheelie controller holds the front up on every bike, and lets go when he wants it to.
import assert from 'node:assert/strict';
import { BIKES } from '../js/config.js';
import { newRide, stepRide, fit } from '../js/physics.js';
import { Auto } from '../js/auto.js';
const DT = 1 / 120;
for (const help of [true, false]) BIKES.forEach((b, i) => {
  fit(i);
  for (const map of b.maps) {
    const s = newRide(), a = new Auto(); let lifted = 0;
    for (let t = 0; t < 30; t += DT) { const o = a.step(DT, s, { gas: t < 1 || t > 20 ? 1 : 0, stop: 0, weight: 0 }, map.top); stepRide(s, { throttle: o.gas, brake: o.stop, steer: Math.sin(t * 1.3) * 0.5, weight: o.weight }, map, 100, DT, help); if (t > 3) { assert(!s.front && !s.looped && !s.crashed, `${b.name}, ${map.name}: stays up at ${t.toFixed(1)}`); lifted += DT; } }
    for (let t = 0; t < 2; t += DT) { const o = a.step(DT, s, { gas: 0, stop: 0, weight: -1 }, map.top); stepRide(s, { throttle: o.gas, brake: o.stop, steer: 0, weight: o.weight }, map, 100, DT, help); }
    assert(s.front && lifted > 26, `${b.name}: and comes down when he leans forward`);
  }
});
{ const s = newRide(), a = new Auto(); assert(a.step(DT, s).gas === 0, 'never sets off by itself'); }
console.log('The auto wheelie controller holds it on every bike.');
