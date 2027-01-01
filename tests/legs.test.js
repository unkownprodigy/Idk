// node tests/legs.test.js : in every trick, on the way in and out, do his legs keep out of each other, and does nothing jump?
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
const vendor = new URL('../vendor/three/', import.meta.url).href;
registerHooks({ resolve: (s, c, next) => s === 'three' ? { url: vendor + 'three.module.min.js', shortCircuit: true } : s.startsWith('three/addons/') ? { url: vendor + s.slice(6), shortCircuit: true } : next(s, c) });
globalThis.matchMedia ||= () => ({ matches: false });
const { Vector3 } = await import('three'), { Body } = await import('../js/rider.js'), { pose } = await import('../js/figure.js'), { Ragdoll } = await import('../js/bodies.js'), { Legs } = await import('../js/limbs.js'), { TRICKS } = await import('../js/score.js');

const V = (x, y, z) => new Vector3(x, y, z), DT = 1 / 60, SHOW = process.argv.includes('-v');
// The least distance between two bones.
function apart(a, b, c, d) {
  let best = 9; const p = V(), q = V();
  for (let i = 0; i <= 14; i++) for (let j = 0; j <= 14; j++) best = Math.min(best, p.lerpVectors(a, b, i / 14).distanceTo(q.lerpVectors(c, d, j / 14)));
  return best;
}
const FITS = { Stark: { seat: [0, 0], pegs: [0, 0] }, Surron: { seat: [-0.3, 0.2], pegs: [-0.085, 0.235] }, 'Ultra Bee': { seat: [-0.25, 0.1], pegs: [-0.03, 0.12] }, 'City bikes': { seat: [-0.27, 0.22], pegs: [-0.055, 0.19] } };
let worst = 9, bad = 0;
for (const [bike, fit] of Object.entries(FITS)) for (let i = 0; i < TRICKS.length; i++) for (const air of [false, true]) for (const side of [1, -1]) {
  const body = new Body(), legs = new Legs(), tricks = TRICKS.map((_, n) => ({ i: n, on: false, air, t: 0, side })), k = tricks[i];
  const ride = { lean: 0, speed: 60, rel: air ? 0.2 : 0.9 }, grips = [V(1, 2.71, -2.85), V(-1, 2.71, -2.85)], road = s => ({ out: V(s, 0, 0), up: V(0, Math.cos(0.9), Math.sin(0.9)), back: V(0, -Math.sin(0.9), Math.cos(0.9)), drop: 0.95 });
  let doll = null, was = null, moved = null, least = 9, when = 0, jerk = 0, what = '';
  for (let f = 0; f < 260; f++) {
    k.on = f >= 40 && f < 180; if (k.on) k.t += DT;
    ride.lean = 0.25 * Math.sin(f * 0.05);
    const p = body.step({ ride, crouch: 0.4, slide: 0.1, sink: 0, tricks, grips, clock: f * DT, road, fit }, DT), want = pose(p.hip, p.bend, p.hands, p.feet, p.tip, p.twist, p.knees, p.trunk, p.turn);
    doll ||= new Ragdoll(want);
    doll.ride(DT, want, 0.14, p.free.map(v => 0.55 + v * 0.45), p.arms);
    const j = legs.apart(doll.now, p.free.map(v => 1 - v)), mid = s => j['hip' + s].clone().lerp(j['knee' + s], 0.45);
    const d = Math.min(apart(mid('R'), j.kneeR, mid('L'), j.kneeL), apart(mid('R'), j.kneeR, j.kneeL, j.ankleL), apart(j.kneeR, j.ankleR, mid('L'), j.kneeL), apart(j.kneeR, j.ankleR, j.kneeL, j.ankleL));
    if (d < least) { least = d; when = f; }
    const now = Object.fromEntries(['kneeR', 'kneeL', 'ankleR', 'ankleL'].map(n => [n, j[n].clone()]));
    if (was) { const go = Object.fromEntries(Object.keys(now).map(n => [n, now[n].clone().sub(was[n])])); if (moved && f > 5) for (const n in go) { const a = go[n].distanceTo(moved[n]); if (a > jerk) { jerk = a; what = `${n}@${f}`; } } moved = go; }
    was = now;
  }
  const { name } = TRICKS[i][air ? 'air' : 'ground'], ok = least > 0.4 && jerk < 0.45;
  worst = Math.min(worst, least); if (!ok) bad++;
  if (SHOW || !ok) console.log(`${ok ? '     ' : 'WRONG'} ${bike} ${name} ${side > 0 ? 'right' : 'left'}: ${least.toFixed(2)} apart at ${when}, jolt ${jerk.toFixed(2)} ${what}`);
}
assert.equal(bad, 0, `${bad} tricks where legs go through each other or jump`);
console.log(`legs: all ${TRICKS.length * 2} tricks, both sides, every bike: never closer than ${worst.toFixed(2)}`);
