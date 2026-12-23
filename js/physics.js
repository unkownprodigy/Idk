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
  // In the air: time since either wheel touched, time left, and how far it has turned over and round.
  air: 0, left: 0, flip: 0, turn: 0, turnVel: 0, turned: 0, slope: 0, rel: 0, stick: 0,
  trick: null, crashed: '',
});
const TAU = Math.PI * 2;
export const wrapAngle = a => a - TAU * Math.round(a / TAU);
const FLAT = (u, o) => { o.h = o.k = o.b = 0; };

// Small unevenness in the road surface, metres.
const surface = x => 0.0035 * Math.sin(x * 1.7) + 0.0025 * Math.sin(x * 4.1 + 1) + 0.0015 * Math.sin(x * 9.7 + 2);

function wheelLoad(compression, rate, stiffer) {
  if (compression <= 0) return 0;
  const over = Math.max(0, compression - P.travel / stiffer);
  return Math.max(0, stiffer * P.spring * compression + P.bump * over * (rate > 0 ? 1 : 0.15) + Math.sqrt(stiffer) * P.damper * (rate > 0 ? 1 : 1.7) * rate);
}

// Where a wheel meets the ground: depth pressed in along the ground's normal.
const spot = { h: 0, k: 0, b: 0 };
function meet(land, u, y, bump, o) {
  land(u, spot);
  if (spot.k) land(u + P.wheelRadius * spot.k / Math.hypot(1, spot.k), spot); // nearest point is uphill of the hub
  const at = spot.k ? u + P.wheelRadius * Math.sin(Math.atan(spot.k)) : u;
  o.t = Math.atan(spot.k);
  o.nx = -Math.sin(o.t); o.ny = Math.cos(o.t);
  o.b = spot.b;
  o.deep = P.wheelRadius + bump - (y - spot.h - spot.k * (u - at)) * o.ny;
}
// How fast to turn to finish the current rotation at the goal angle before landing.
function finish(angle, speed, goal, left) {
  const turns = (angle - goal) / TAU, n = speed > 1.5 ? Math.ceil(turns - 0.12) : speed < -1.5 ? Math.floor(turns + 0.12) : Math.round(turns);
  return clamp((goal + n * TAU - angle) * Math.max(4, 1 / Math.max(0.1, left * 0.8)), -8.5, 8.5);
}
const back = {}, fore = {};
const HARD = 0.25; // metres of travel before metal meets metal
// Parts that must never touch down: head, bars, seat. [ahead of, above] the rear axle.
const FRAGILE = [[0.3, 1.45], [0.95, 0.9], [0.05, 0.72]];

function substep(s, input, map, fender, help, dt, land, moved) {
  let v = s.speed / UNITS;
  s.body += (input.weight - s.body) * Math.min(1, dt * 7);
  const ahead = P.cgAhead - P.riderShift * s.body;
  const c = Math.cos(s.pitch), n = Math.sin(s.pitch);
  let w = s.pitchVel;
  // Offsets from the centre of mass, turned by the pitch. fwd and up are along the bike.
  const offset = (fwd, up) => [fwd * c - up * n, fwd * n + up * c];
  const [rx, ry] = offset(-ahead, -P.cgAbove), [fx, fy] = offset(P.wheelbase - ahead, -P.cgAbove);
  const here = P.cgAhead + moved; // the centre of mass, along the road

  meet(land, here + rx, s.height + ry, surface(s.dist), back);
  meet(land, here + fx, s.height + fy, surface(s.dist + P.wheelbase), fore);
  if (back.deep > 0 || s.air < 0.05) s.slope = back.t; else s.slope = 0;
  const rel = s.rel = wrapAngle(s.pitch - s.slope), cr = Math.cos(rel);
  // Lever arms to the two contact patches, and how fast each patch moves into the ground.
  const rcx = rx - back.nx * (P.wheelRadius - Math.max(0, back.deep)), rcy = ry - back.ny * (P.wheelRadius - Math.max(0, back.deep));
  const fcx = fx - fore.nx * (P.wheelRadius - Math.max(0, fore.deep)), fcy = fy - fore.ny * (P.wheelRadius - Math.max(0, fore.deep));
  const sink = (o, x, y) => -((v - w * y) * o.nx + (s.rise + w * x) * o.ny);

  // The swingarm can't fold as the bike nears vertical, so the rear stiffens.
  const stiffer = 1 / Math.max(0.3, cr) ** 2;
  const rearComp = back.deep + SAG_REAR / stiffer, frontComp = fore.deep + SAG_FRONT;
  const rearLoad = wheelLoad(rearComp, sink(back, rcx, rcy), stiffer);
  const frontLoad = cr > 0.2 ? wheelLoad(frontComp, sink(fore, fcx, fcy), 1) : 0;
  const tall = Math.max(0.3, -(rcx * back.nx + rcy * back.ny)); // centre of mass above the contact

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
    const lifts = P.mass * P.gravity * ahead / tall;
    // Near top speed the motor has little left, so leaning back spends a short burst on the lift.
    const burst = s.body > 0.3 ? input.throttle * h.burst * P.mass * P.gravity * Math.max(0, -rx) / tall : 0;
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
  const feather = help ? clamp(1 + (rel + w * 0.12) / rad(7), 0, 1) : 1;
  const front = -Math.min(input.brake * P.brakeFront * moving * feather, frontGrip);
  s.slip += ((spinning ? clamp(want / Math.max(rearGrip, 1) - 1, 0.15, 1) : 0) - s.slip) * Math.min(1, dt * 10);
  s.skid += ((locked ? 1 : 0) - s.skid) * Math.min(1, dt * 14);

  // Forces at the two patches: load along the normal, drive along the ground.
  const Rx = rearLoad * back.nx + rear * back.ny, Ry = rearLoad * back.ny - rear * back.nx;
  const Fx = frontLoad * fore.nx + front * fore.ny, Fy = frontLoad * fore.ny - front * fore.nx;
  let along = Rx + Fx - (P.drag * v * v + P.rolling * (rearLoad ? moving : 0));
  let upward = Ry + Fy - P.mass * P.gravity;
  const tip = rcx * Ry - rcy * Rx;
  let torque = tip + fcx * Fy - fcy * Fx;

  // The tail of the fender: a springy strut that drags along the road until it snaps.
  s.scraping = false;
  s.scrape = 0;
  if (fender > 0 && cr > -0.5) {
    const [tx, ty] = offset(F.tail[0] - ahead, F.tail[1] - P.cgAbove);
    land(here + tx, spot);
    const depth = spot.h - (s.height + ty) - (1 - fender / 100) * 0.03;
    if (depth > 0 && depth < 0.5) {
      const push = Math.min(9000, Math.max(0, F.stiffness * depth - F.damper * (s.rise + w * tx))), rub = push * F.friction * moving;
      s.scraping = true;
      s.scrape = push;
      upward += push;
      along -= rub;
      torque += tx * push + ty * rub;
    }
  }

  const up = frontLoad === 0, flying = up && rearLoad === 0 && !s.scraping, about = P.inertia + P.mass * tall * tall * 0.8;
  const ramp = Math.abs(s.slope) > 0.02, h = P.help;
  if (up && rearLoad > 0) {
    if (help && ramp) {
      // Carries the wheelie up the ramp: turns with its curve, plus whatever the rider throws in.
      torque += clamp(about * 22 * (v * back.b + s.body * 1.1 - w), -9000, 9000) - tip;
    } else if (help && s.stick > 0 && s.body > -0.4) {
      // Soaks up a landing on the back wheel and settles at the balance point.
      const grab = Math.min(1, s.stick / 0.25);
      torque += (clamp(about * ((BALANCE - rad(2) - rel) * 16 - w * 9), -7000, 7000) - tip) * grab;
    } else {
      // A trained rider's reflexes: resists pitching, hardest near the balance point.
      // 1 around the balance point, fading out either side.
      let near = help ? clamp((rad(h.range) - Math.abs(rel - BALANCE)) / rad(12), 0, 1) : 0;
      // It never stops you setting the front down: off the gas or leaning forward, let it fall.
      const down = Math.max(0, -s.body);
      if (w < 0) near *= input.throttle * (1 - down * h.release);
      else near *= 1 - 0.85 * Math.max(0, s.body) * clamp((BALANCE - rel - rad(5)) / rad(10), 0, 1); // nor from lifting it
      if (help) torque -= about * h.tuck * down;
      torque -= clamp((h.base + (h.damping - h.base) * near) * about * w, -h.torque, h.torque);
      if (w < 0) torque -= h.hold * near * rcx * rearLoad; // slows the fall, like a longer bike
    }
  }
  s.stick = Math.max(0, s.stick - dt);

  // In the air the rider throws the bike round with his body. Let go and it keeps its spin,
  // or with help on he finishes the flip he is in and holds the bike ready to land.
  if (flying) {
    // Time left, allowing for a ramp where he will come down.
    const fall = floor => (s.rise + Math.sqrt(Math.max(0, s.rise * s.rise + 2 * P.gravity * Math.max(0, s.height - floor - 1.15)))) / P.gravity;
    land(here + v * fall(0), spot);
    if (spot.h) land(here + v * fall(spot.h), spot);
    s.left = fall(spot.h);
    const tilt = Math.atan(spot.k);
    if (s.air > 0.06) {
      if (Math.abs(s.body) > 0.25 && Math.abs(input.weight) > 0.2) torque += P.inertia * P.air.quick * (s.body * P.air.flip - w);
      else if (help) torque += P.inertia * 12 * (finish(s.pitch, w, input.throttle > 0.25 || s.wheelie ? rad(P.air.goal) + tilt : rad(3) + tilt, s.left) - w);
    }
  }

  v = Math.max(ramp && rearLoad > 0 ? input.throttle * 2 : 0, v + along / P.mass * dt); // never stalls halfway up
  s.rise += upward / P.mass * dt;
  w += torque / P.inertia * dt;

  // Suspension flat out: the rest of the blow goes straight into the frame.
  let blow = 0;
  for (const [o, x, y, on] of [[back, rcx, rcy, true], [fore, fcx, fcy, cr > 0.2]]) {
    if (!on || o.deep < HARD) continue;
    const into = -((v - w * y) * o.nx + (s.rise + w * x) * o.ny), arm = x * o.ny - y * o.nx;
    s.height += Math.min(o.deep - HARD, 0.6) * o.ny;
    if (into <= 0) continue;
    const j = into / (1 / P.mass + arm * arm / P.inertia);
    v = Math.max(0, v + j / P.mass * o.nx);
    s.rise += j / P.mass * o.ny;
    w += arm * j / P.inertia * (help ? 0.3 : 1);
    blow = Math.max(blow, into);
  }

  const turn = w * dt;
  s.pitchVel = w;
  s.height += s.rise * dt;
  s.pitch = wrapAngle(s.pitch + turn);
  s.dist += v * dt;
  s.speed = v * UNITS;
  s.thrust = rear;
  s.squat = clamp(rearComp - SAG_REAR / stiffer, -0.12, HARD);
  s.dive = clamp(Math.max(frontComp, 0) - SAG_FRONT, -0.12, HARD);
  if (flying) {
    if (!s.air) { s.flip = s.turned = 0; s.wheelie = s.airborne > 0.15; }
    s.air += dt;
    s.flip += turn;
  } else {
    if (s.air > 0.12) {
      const clean = rearLoad > 0 && up && rel > rad(W.minAngle) && rel < rad(P.loopAngle);
      if (clean) s.stick = Math.min(0.9, 0.35 + s.air * 0.3);
      s.landing = Math.max(s.landing, Math.max(sink(back, rcx, rcy), sink(fore, fcx, fcy), blow) * 0.6);
      if (s.air > 0.5) s.trick = { air: s.air, flips: Math.round(s.flip / TAU), spins: Math.round(Math.abs(s.turned) / TAU), clean };
    }
    s.air = s.left = 0;
  }
  if (up) s.airborne += dt;
  else {
    if (s.airborne > 0.12) s.landing = Math.max(s.landing, -w);
    s.airborne = 0;
  }
  s.front = !up;

  if (cr < 0.35 || flying) for (const [fwd, high] of FRAGILE) {
    const [px, py] = offset(fwd - ahead, high - P.cgAbove);
    land(here + px, spot);
    const deep = spot.h - (s.height + py);
    if (deep > 0 && deep < 1) s.crashed = 'Landed on your head';
  }
  if (!flying && rel > rad(P.loopAngle)) s.looped = true;
  if (!flying && rel < rad(-65)) s.endo = true;
}

// input: throttle 0..1, brake 0..1, steer -1..1, weight -1 (forward)..1 (back)
// land(u, out): sets out.h, k and b (height, slope, bend) u metres past the rear axle's level place.
export function stepRide(s, input, map, fender, dt, help = true, land = FLAT) {
  s.landing = 0;
  s.trick = null;
  s.looped = s.endo = false;
  s.crashed = '';
  const steps = Math.max(1, Math.round(dt * 480)), from = s.dist;
  for (let i = 0; i < steps; i++) substep(s, input, map, fender, help, dt / steps, land, s.dist - from);
  const flying = s.air > 0;
  const target = flying ? input.steer * 0.5 * Math.min(1, s.air * 2) : input.steer * rad(P.maxLean) * (s.front ? 1 : 0.6) * Math.min(1, s.speed / 20);
  s.lean += (target - s.lean) * (1 - Math.exp(-5 * dt));

  // Turning round in the air, about the vertical.
  if (flying) {
    if (Math.abs(input.steer) > 0.3 && s.air > 0.15 && s.air + s.left > 0.8) s.turnVel += (input.steer * P.air.turn - s.turnVel) * Math.min(1, dt * P.air.quick);
    else if (help) s.turnVel += (finish(s.turn, s.turnVel, 0, s.left) - s.turnVel) * Math.min(1, dt * 12);
    s.turn += s.turnVel * dt;
    s.turned += s.turnVel * dt;
  } else {
    s.turn = wrapAngle(s.turn);
    if (Math.abs(s.turn) > 1.1) s.crashed = 'Landed sideways';
    s.turn *= Math.exp(-9 * dt);
    s.turnVel = 0;
  }
  return s;
}

// A leaning bike turns at g tan(lean) / v. In radians/second, positive to the right.
export const turnRate = s => P.gravity * UNITS * Math.tan(s.lean) / Math.max(s.speed, 14);

export const newScore = () => ({ active: false, time: 0, cash: 0, down: 0 });
export const multiplier = t => Math.min(W.maxMultiplier, 1 + Math.floor(t / W.multiplierEvery));

// Returns { time, cash } when a wheelie is landed, otherwise null.
export function stepScore(s, ride, dt) {
  if (ride.air > 0.1 ? s.active : ride.rel >= rad(W.minAngle) && ride.speed >= W.minSpeed) { // a jump keeps a wheelie going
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
// What a landed jump is worth, and what to call it.
export function judge(t) {
  const n = Math.abs(t.flips), each = t.flips < 0 ? W.frontflip : W.backflip;
  const times = k => ['', '', 'Double ', 'Triple ', 'Quad '][k] ?? `${k}x `;
  const names = [n && `${times(n)}${t.flips < 0 ? 'frontflip' : 'backflip'}`, t.spins && `${t.spins * 360}`].filter(Boolean);
  const cash = Math.round((Math.max(0, t.air - 0.5) * W.airtime + each * n * (n + 1) / 2 + W.spin * t.spins * (t.spins + 1) / 2) * (t.clean ? 2 : 1));
  return { cash, name: (names.join(' + ') || (t.air > 1.4 ? 'big air' : '')).replace(/^./, c => c.toUpperCase()) };
}

// Wears with speed and with how hard the tail is pressed into the road.
export const fenderWear = (ride, dt) => F.damagePerSecond * clamp(ride.speed / 50, 0.25, 2) * clamp(ride.scrape / 500, 0.3, 3) * dt;
