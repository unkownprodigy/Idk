// The riding model and the scoring. No graphics in here, so tests/ can run it.
//
// Side view of the bike as one rigid body on two sprung wheels. Every force acts at a
// real place (tyre contact patches, centre of mass, tail of the fender) and wheelies,
// squat, brake dive, stoppies, wheelspin and landings all come out of the sums.
import { PHYSICS as P, FENDER as F, WHEELIE as W, UNITS } from './config.js';

const rad = d => d * Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const REST = P.cgAbove + P.wheelRadius;
const LOAD_REAR = P.mass * P.gravity * (P.wheelbase - P.cgAhead) / P.wheelbase, LOAD_FRONT = P.mass * P.gravity - LOAD_REAR;
const SAG_REAR = LOAD_REAR / P.spring, SAG_FRONT = LOAD_FRONT / P.spring;
// Nose-up angle that puts the centre of mass over the rear contact patch.
export const BALANCE = Math.atan(P.cgAhead / P.cgAbove);

export const newRide = () => ({
  speed: 0, pitch: 0, pitchVel: 0, lean: 0, height: REST, rise: 0, body: 0, dist: 0,
  squat: 0, dive: 0, slip: 0, skid: 0, thrust: 0, airborne: 0, front: true,
  scraping: false, scrape: 0, looped: false, endo: false, landing: 0,
});

// Small unevenness in the road surface, metres.
const surface = x => 0.0035 * Math.sin(x * 1.7) + 0.0025 * Math.sin(x * 4.1 + 1) + 0.0015 * Math.sin(x * 9.7 + 2);

function wheelLoad(compression, rate, stiffer) {
  if (compression <= 0) return 0;
  const over = Math.max(0, compression - P.travel / stiffer);
  return Math.max(0, stiffer * P.spring * compression + P.bump * over + Math.sqrt(stiffer) * P.damper * rate);
}

function substep(s, input, map, fender, help, dt) {
  let v = s.speed / UNITS;
  s.body += (input.weight - s.body) * Math.min(1, dt * 7);
  const ahead = P.cgAhead - P.riderShift * s.body;
  const c = Math.cos(s.pitch), n = Math.sin(s.pitch), w = s.pitchVel;
  // Offsets from the centre of mass, turned by the pitch. fwd and up are along the bike.
  const offset = (fwd, up) => [fwd * c - up * n, fwd * n + up * c];
  const [rx, ry] = offset(-ahead, -P.cgAbove), [fx, fy] = offset(P.wheelbase - ahead, -P.cgAbove);

  // The swingarm can't fold as the bike nears vertical, so the rear stiffens.
  const stiffer = 1 / Math.max(0.3, c) ** 2;
  const rearComp = P.wheelRadius + surface(s.dist) + SAG_REAR / stiffer - (s.height + ry);
  const frontComp = P.wheelRadius + surface(s.dist + P.wheelbase) + SAG_FRONT - (s.height + fy);
  const rearLoad = wheelLoad(rearComp, -(s.rise + w * rx), stiffer);
  const frontLoad = c > 0.2 ? wheelLoad(frontComp, -(s.rise + w * fx), 1) : 0;

  // Grip is shared between cornering and driving or braking.
  const side = Math.abs(v * turnRate(s)) / P.gravity / P.grip;
  const share = Math.sqrt(Math.max(0.15, 1 - side * side));
  const rearGrip = P.grip * rearLoad * share, frontGrip = P.grip * frontLoad * share;

  const cut = clamp((map.top / UNITS - v) * 0.8, 0, 1);
  let want = input.throttle * cut * Math.min(map.force, map.power / Math.max(v, 3));
  if (help) {
    const h = P.help;
    // Front down: stay just under the force that lifts it, unless the rider leans back.
    // Front up: ease off as it climbs quickly.
    const lifts = P.mass * P.gravity * ahead / s.height;
    // Near top speed the motor has little left, so leaning back spends a short burst on the lift.
    const burst = s.body > 0.3 ? input.throttle * h.burst * P.mass * P.gravity * Math.max(0, -rx) / s.height : 0;
    want = Math.max(want, burst);
    if (s.front) want = Math.min(want, lifts * (0.93 + h.lift * Math.max(0, s.body)));
    else if (s.body < -0.3) want = Math.min(want, lifts * 0.6) * (1 + s.body); // leaning forward rolls off the gas
    else want = Math.min(want, Math.max(h.limit + map.force * 0.12, burst)) * clamp((h.climb - w) / 0.7, 0, 1) * (s.body > 0.3 ? 1 : h.cruise);
  }
  const moving = clamp(v * 4, 0, 1);
  const drag = (P.regen * (1 - input.throttle) + input.brake * P.brakeRear) * moving;
  let rear = want - drag;
  const spinning = want > rearGrip * 1.02 && rearLoad > 0, locked = drag > rearGrip && rearLoad > 0;
  rear = clamp(rear, -rearGrip, spinning ? rearGrip * 0.93 : rearGrip);
  // Feathers the front brake as the rear goes light, so it doesn't go over the bars.
  const feather = help ? clamp(1 + (s.pitch + s.pitchVel * 0.12) / rad(7), 0, 1) : 1;
  const front = -Math.min(input.brake * P.brakeFront * moving * feather, frontGrip);
  s.slip += ((spinning ? clamp(want / Math.max(rearGrip, 1) - 1, 0.15, 1) : 0) - s.slip) * Math.min(1, dt * 10);
  s.skid += ((locked ? 1 : 0) - s.skid) * Math.min(1, dt * 14);

  let along = rear + front - (P.drag * v * v + P.rolling * moving);
  let upward = rearLoad + frontLoad - P.mass * P.gravity;
  let torque = rx * rearLoad + s.height * rear + fx * frontLoad + s.height * front;

  // The tail of the fender: a springy strut that drags along the road until it snaps.
  s.scraping = false;
  s.scrape = 0;
  if (fender > 0) {
    const [tx, ty] = offset(F.tail[0] - ahead, F.tail[1] - P.cgAbove);
    const depth = -(s.height + ty) - (1 - fender / 100) * 0.03;
    if (depth > 0) {
      const push = Math.max(0, F.stiffness * depth - F.damper * (s.rise + w * tx)), rub = push * F.friction * moving;
      s.scraping = true;
      s.scrape = push;
      upward += push;
      along -= rub;
      torque += tx * push - s.height * rub;
    }
  }

  // A trained rider's reflexes: resists pitching, hardest near the balance point.
  const up = frontLoad === 0;
  if (up && rearLoad > 0) {
    const about = P.inertia + P.mass * s.height * s.height * 0.8, h = P.help;
    // 1 around the balance point, fading out either side.
    let near = help ? clamp((rad(h.range) - Math.abs(s.pitch - BALANCE)) / rad(12), 0, 1) : 0;
    // It never stops you setting the front down: off the gas or leaning forward, let it fall.
    const down = Math.max(0, -s.body);
    if (w < 0) near *= input.throttle * (1 - down * h.release);
    else near *= 1 - 0.85 * Math.max(0, s.body) * clamp((BALANCE - s.pitch - rad(5)) / rad(10), 0, 1); // nor from lifting it
    if (help) torque -= about * h.tuck * down;
    torque -= clamp((h.base + (h.damping - h.base) * near) * about * w, -h.torque, h.torque);
    if (w < 0) torque -= h.hold * near * rx * rearLoad; // slows the fall, like a longer bike
  }

  v = Math.max(0, v + along / P.mass * dt);
  s.rise += upward / P.mass * dt;
  s.pitchVel += torque / P.inertia * dt;
  s.height += s.rise * dt;
  s.pitch += s.pitchVel * dt;
  s.dist += v * dt;
  s.speed = v * UNITS;
  s.thrust = rear;
  s.squat = rearComp - SAG_REAR / stiffer;
  s.dive = Math.max(frontComp, 0) - SAG_FRONT;
  if (up) s.airborne += dt;
  else {
    if (s.airborne > 0.12) s.landing = Math.max(s.landing, -w);
    s.airborne = 0;
  }
  s.front = !up;
}

// input: throttle 0..1, brake 0..1, steer -1..1, weight -1 (forward)..1 (back)
export function stepRide(s, input, map, fender, dt, help = true) {
  s.landing = 0;
  const steps = Math.max(1, Math.round(dt * 480));
  for (let i = 0; i < steps; i++) substep(s, input, map, fender, help, dt / steps);
  s.looped = s.pitch > rad(P.loopAngle);
  s.endo = s.pitch < rad(-65);
  const target = input.steer * rad(P.maxLean) * (s.front ? 1 : 0.6) * Math.min(1, s.speed / 20);
  s.lean += (target - s.lean) * (1 - Math.exp(-5 * dt));
  return s;
}

// A leaning bike turns at g tan(lean) / v. In radians/second, positive to the right.
export const turnRate = s => P.gravity * UNITS * Math.tan(s.lean) / Math.max(s.speed, 14);

export const newScore = () => ({ active: false, time: 0, cash: 0, down: 0 });
export const multiplier = t => Math.min(W.maxMultiplier, 1 + Math.floor(t / W.multiplierEvery));

// Returns { time, cash } when a wheelie is landed, otherwise null.
export function stepScore(s, ride, dt) {
  if (ride.pitch >= rad(W.minAngle) && ride.speed >= W.minSpeed) {
    s.active = true;
    s.down = 0;
    s.time += dt;
    s.cash += W.cashPerSecond * multiplier(s.time) * clamp(ride.speed / 50, 0.4, 2) * (ride.scraping ? W.scrapeBonus : 1) * dt;
    return null;
  }
  if (!s.active || (s.down += dt) < W.grace) return null;
  const result = { time: s.time, cash: Math.floor(s.cash) };
  Object.assign(s, newScore());
  return result.time >= W.minDuration ? result : null;
}
// Wears with speed and with how hard the tail is pressed into the road.
export const fenderWear = (ride, dt) => F.damagePerSecond * clamp(ride.speed / 50, 0.25, 2) * clamp(ride.scrape / 500, 0.3, 3) * dt;
