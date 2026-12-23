// The riding model and the scoring. No graphics in here, so tests/ can run it.
// The bike is an inverted pendulum pivoting on the rear contact patch.
import { PHYSICS as P, FENDER as F, WHEELIE as W } from './config.js';

const rad = d => d * Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const BALANCE = rad(90 - P.cgAngle);
export const scrapeAngle = fender => rad(F.scrapeAngle + (1 - fender / 100) * F.bendAngle);

export const newRide = () => ({ speed: 0, pitch: 0, pitchVel: 0, lean: 0, scraping: false, looped: false, landing: 0 });

// input: throttle 0..1, brake 0..1, steer -1..1, weight -1 (forward)..1 (back)
export function stepRide(s, input, map, fender, dt) {
  const up = s.pitch > 0.01;
  const thrust = s.speed < map.top ? input.throttle * map.accel * (1 - (s.speed / map.top) ** 3) : 0;
  const brake = s.speed > 0 ? input.brake * (up ? P.brakeRear : P.brakeBoth) : 0;
  s.speed = Math.max(0, s.speed + (thrust - brake - P.coast) * dt);

  const angle = rad(P.cgAngle) + s.pitch;
  const arm = P.cgDistance / P.inertia;
  let accel = (thrust - brake) * arm * Math.sin(angle) - P.gravity * arm * Math.cos(angle) + input.weight * P.leanTorque;

  // The tail props the bike up until the fender snaps off.
  const over = fender > 0 ? s.pitch - scrapeAngle(fender) : 0;
  s.scraping = over > 0;
  if (s.scraping) accel -= over * F.support + Math.max(0, s.pitchVel) * F.damping;

  const near = up && Math.abs(s.pitch - BALANCE) < rad(P.assistRange);
  s.pitchVel = (s.pitchVel + accel * dt) * Math.exp(-(P.damping + (near ? P.assistDamping : 0)) * dt);
  s.pitch += s.pitchVel * dt;
  s.landing = 0;
  if (s.pitch <= 0) {
    if (up) s.landing = -s.pitchVel;
    s.pitch = s.pitchVel = 0;
  }
  s.looped = s.pitch > rad(P.loopAngle);

  const target = input.steer * rad(P.maxLean) * (up ? 0.6 : 1) * Math.min(1, s.speed / 20);
  s.lean += (target - s.lean) * (1 - Math.exp(-6 * dt));
  return s;
}

// How fast the heading changes, in radians/second, positive to the right.
export const turnRate = s => 38 * Math.tan(s.lean) / Math.max(s.speed, 22);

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
export const fenderWear = (speed, dt) => F.damagePerSecond * clamp(speed / 50, 0, 2) * dt;
