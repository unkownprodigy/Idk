// The riding model. No graphics in here, so tests/ can run it.
//
// From the side, the frame is one rigid body. Each wheel rides on its own spring and damper, has its own weight
// and spin, and pushes on the ground through a tyre that grips and then slides. The rider is a weight of his own
// that moves on the bike. Wheelies, squat, brake dive, stoppies, wheelspin, lock-ups and landings come out of the sums.
// From behind, he leans the bike, the lean pulls it round, and only that changes where it is going.
// Riding help is a good rider, not a hidden hand: it works the throttle, the brakes and his weight, within their limits.
import { PHYSICS as P, BIKES, STEER as S, FENDER as F, WHEELIE as W, TUNING, UNITS } from './config.js';

const rad = d => d * Math.PI / 180;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const G = P.gravity, TAU = Math.PI * 2;
// BALANCE: the nose-up angle that puts the centre of mass over the rear axle: the balance point, standing still.
// STAND, UP: how high the centre of mass is on two wheels, and there, metres.
export let BALANCE, STAND, UP;
let R, ARM; // the wheels, and how far the centre of mass is from the rear axle

// The sliders on the Bike physics page, as shares of normal.
export const TUNE = {}, LIGHT = { air: 1, rubber: 1 }; // LIGHT: what share of his weight is left in the air (js/missions.js, moon gravity)
const K = {}; // what follows from them
export function tune(shares = {}) {
  for (const k in TUNING) TUNE[k] = clamp(+shares[k] || 1, ...TUNING[k]);
  TUNE.gear = clamp(+shares.gear || 1, 0.75, 1.35); TUNE.band = clamp(+shares.band || 1, 0.8, 1.25); // his own gearing, and whether the motor pulls hardest low down or high up
  if (shares.turbo) { TUNE.power *= 1.5; TUNE.top *= 1.5; }
  const bike = P.bike * TUNE.mass;
  K.mass = bike + P.rider;
  K.inertia = P.inertia * K.mass / (P.bike + P.rider);
  K.share = P.rider / K.mass; // of the whole that is him
  K.apart = bike * P.rider / K.mass * P.riderHigh * P.riderReach; // how hard throwing his weight about turns the bike
  K.pull = TUNE.power * (P.bike + P.rider) / K.mass; // how hard it pulls away for its weight
  K.nimble = Math.sqrt((P.bike + P.rider) / K.mass); // and how quickly it leans
  K.rear = { ...P.rear, load: K.mass * G * (P.wheelbase - P.cgAhead) / P.wheelbase };
  K.front = { ...P.front, load: K.mass * G * P.cgAhead / P.wheelbase * Math.cos(P.front.rake) };
  for (const e of [K.rear, K.front]) { e.spring *= TUNE.spring; e.squash *= TUNE.damp; e.rebound *= TUNE.damp; e.droop = Math.min(0.12, e.load / e.spring); }
}
// Puts him on one of the BIKES, with its own weight, shape and springs.
const first = { ...P };
export function fit(bike, shares) {
  const own = BIKES[bike].own;
  Object.assign(P, first, own, { help: { ...first.help, ...own?.help } });
  R = P.wheelRadius;
  ARM = Math.hypot(P.cgAhead, P.cgAbove);
  BALANCE = Math.atan(P.cgAhead / P.cgAbove);
  STAND = P.cgAbove + R - 0.008;
  UP = R + ARM;
  tune(shares);
}
fit(0);

export const newRide = () => ({
  speed: 0, pitch: 0, pitchVel: 0, lean: 0, leanVel: 0, height: STAND, rise: 0, dist: 0,
  body: 0, bodyVel: 0, legs: 0, legsVel: 0, hang: 0, // his weight: how far back (1) or forward (-1), metres up or down, and how far he hangs off the side (0..1)
  ahead: P.cgAhead, above: P.cgAbove, // where that puts the centre of mass, from the rear axle
  squat: 0, squatVel: 0, dive: 0, diveVel: 0, // how far each wheel has moved up into the bike, metres
  rearSpin: null, frontSpin: null, // how fast each tyre's tread is going round, m/s
  slip: 0, skid: 0, slide: 0, thrust: 0, load: 0, ax: 0, az: 0, yaw: 0, grip: 1, rough: 1, used: 0, balance: BALANCE,
  shake: 0, shakeVel: 0, dazed: 0, // the weave a bad landing sets going, radians, and how far he is from having it back in hand
  airborne: 0, front: true, scraping: false, scrape: 0, prop: 0, // prop: how hard the tail of the fender holds the front down
  tipping: 0, gas: 0, sway: 0, // how fast a wheelie he isn't working has begun to tip, radians/second; and what he did last
  looped: false, endo: false, landing: 0,
  // In the air: time since either wheel touched, time left, and how far it has turned over and round.
  air: 0, left: 0, flip: 0, turn: 0, turnVel: 0, turned: 0, fell: 0, wheelie: false, slope: 0, rel: 0,
  stick: 0, caught: 0, // and once down again: how long he has to hold it, and how near he landed to the balance point
  trick: null, crashed: '', hill: false,
  burn: 0, heat: 0, worn: 0, flat: 0, swing: 0, pop: false, // a burnout: how far into one, how hot the back tyre is, seconds at its hottest, seconds left of a burst one, how fast it swings him round, and the bang
  drift: 0, planted: 0, nose: 0, // how far the back is let out on purpose, seconds with the front wheel down, and how far he is into a stoppie
  boost: false, lift: 0, owed: 0, extra: 0, // from a ramp: being pushed now, the throw still to come, the speed he is to land with, and the share he keeps above his top speed for a while
});
export const wrapAngle = a => a - TAU * Math.round(a / TAU);
const FLAT = (u, o) => { o.h = o.k = o.b = o.soft = 0; };

// Small unevenness in the ground, metres, and its slope. Slabs with a joint every so often, on the road.
const rough = { h: 0, k: 0 };
function bumps(x) {
  const j = (x % 24) - 12, joint = Math.abs(j) < 0.9 ? 0.009 * Math.exp(-j * j * 12) : 0;
  rough.h = 0.0045 * Math.sin(x * 0.9) + 0.0035 * Math.sin(x * 2.3 + 1) + 0.0018 * Math.sin(x * 6.1 + 2) + joint;
  rough.k = 0.00405 * Math.cos(x * 0.9) + 0.00805 * Math.cos(x * 2.3 + 1) + 0.01098 * Math.cos(x * 6.1 + 2) - 24 * j * joint;
}
// Where a wheel meets the ground: how deep the tyre is pressed in, along the ground's normal.
const spot = { h: 0, k: 0, b: 0, soft: 0, grip: 1, rough: 1 }; // soft: a hill, not a ramp
function meet(land, u, y, dist, o) {
  spot.grip = spot.rough = 1;
  land(u, spot);
  if (spot.k) land(u + R * spot.k / Math.hypot(1, spot.k), spot); // nearest point is uphill of the hub
  const at = spot.k ? u + R * Math.sin(Math.atan(spot.k)) : u;
  bumps(dist);
  o.t = Math.atan(spot.k);
  o.nx = -Math.sin(o.t); o.ny = Math.cos(o.t);
  o.b = spot.b;
  o.soft = spot.soft;
  o.grip = spot.grip;
  o.rough = spot.rough;
  o.step = rough.k * spot.rough;
  o.deep = R + rough.h * spot.rough - (y - spot.h - spot.k * (u - at)) * o.ny;
}
// How fast to turn to finish the current rotation at the goal angle before landing, or if there is no time for that, to come back.
function finish(angle, speed, goal, left) {
  const turns = (angle - goal) / TAU;
  let n = speed > 1.5 ? Math.ceil(turns - 0.12) : speed < -1.5 ? Math.floor(turns + 0.12) : Math.round(turns);
  if (Math.abs(goal + n * TAU - angle) > 7.5 * left) n = Math.round(turns);
  return clamp((goal + n * TAU - angle) * Math.max(4, 1 / Math.max(0.1, left * 0.8)), -8.5, 8.5);
}
// The angle at which a wheelie balances: lower the faster he goes, since the wind pushes him back, and lower uphill.
function balance(v, slope) {
  const pull = (P.drag * v * v + P.rolling) / (K.mass * G) + Math.tan(clamp(slope, -0.3, 0.5)), d = Math.atan(pull);
  return BALANCE - Math.asin(clamp(pull * R * Math.cos(d) / ARM, -1, 1)) - d;
}

// Each wheel, and what it met on the last step. hx, hy: hub from the centre of mass; cx, cy: where it touches; ex, ey: the way its spring points.
const back = { hx: 0, hy: 0, cx: 0, cy: 0, ex: 0, ey: 1 }, fore = { ...back };
// How hard the tyre is pressed on the ground and the frame on the spring. y, vy: how far the wheel has moved up into the bike, and how fast; vx, vz: the hub's speed.
function press(o, e, y, vy, vx, vz, v) {
  o.on = o.deep > -0.015;
  o.load = o.deep > 0 ? Math.max(0, P.tyre.spring * o.deep + P.tyre.damper * (o.step * v - (vx * o.nx + vz * o.ny))) : 0;
  o.along = vx * o.ny - vz * o.nx;
  const arm = R - Math.max(0, o.deep), over = Math.max(0, y - e.stop);
  o.cx = o.hx - o.nx * arm; o.cy = o.hy - o.ny * arm;
  o.strut = e.load + e.spring * (y + e.rise * Math.max(0, y) * y) + P.bump * over + (vy > 0 ? e.squash * (1 + over * 8) : e.rebound) * vy;
}
// Drives or brakes a wheel for one step. push: what the motor asks of the tyre, brake: what the brakes do, newtons. Returns its new tread speed.
function roll(o, spin, push, brake, grip, inertia, dt) {
  const T = P.tyre, bite = o.soft && o.grip < 1 ? T.loose : T.bite; // loose ground lets go gently
  const most = o.load * grip, from = Math.max(Math.abs(o.along), 2.5), k = (spin - o.along) / from, curve = T.shape * Math.atan(bite * k);
  const f = most * Math.sin(curve), rate = most * Math.max(0, Math.cos(curve)) * T.shape * bite / (1 + (bite * k) ** 2) / from;
  let change = dt * (push - (spin > 0 ? brake : 0) - f) / (inertia + dt * rate); // the tyre's answer to the change is part of the sum, so it can't chatter
  if (brake && spin + change < 0) change = -spin; // locked
  o.force = clamp(f + rate * change, -most, most);
  o.slip = k;
  o.twist = R * (o.force + inertia * change / dt); // felt by the frame
  return spin + change;
}
const HARD = 0.24, RIM = 0.055; // metres of travel before metal meets metal, and of tyre before the rim does
// What the frame feels of a wheel: the spring along its own line, the rest straight through. y: how far the wheel has moved up into the bike. Returns how hard that turns it.
const felt = { x: 0, y: 0, turn: 0 };
function feel(o, e, y) {
  const x = o.load * o.nx + o.force * o.ny, down = o.load * o.ny - o.force * o.nx, across = x * o.ey - down * o.ex, along = x * o.ex + down * o.ey;
  const strut = y <= -e.droop ? Math.min(o.strut, along) : y >= HARD ? Math.max(o.strut, along) : o.strut; // at either end of its travel nothing is left to the spring
  const fx = strut * o.ex + across * o.ey, fy = strut * o.ey - across * o.ex;
  o.net = along - strut; // left over to move the wheel
  const turn = o.hx * fy - o.hy * fx + o.twist;
  felt.x += fx; felt.y += fy; felt.turn += turn;
  return turn;
}
// Suspension and tyre flat out: the rest of the blow goes straight into the frame. Returns how fast it came in, m/s.
function bottom(s, o, travel, help) {
  if (o.deep < RIM || travel < HARD - 0.03) return 0;
  const v = s.speed / UNITS, m = K.mass, into = -((v - s.pitchVel * o.cy) * o.nx + (s.rise + s.pitchVel * o.cx) * o.ny), arm = o.cx * o.ny - o.cy * o.nx;
  s.height += Math.min(o.deep - RIM, 0.6) * o.ny;
  if (into <= 0) return 0;
  const j = into / (1 / m + arm * arm / K.inertia);
  s.speed = Math.max(0, v + j / m * o.nx) * UNITS;
  s.rise += j / m * o.ny;
  s.pitchVel += arm * j / K.inertia * (help ? 0.3 - 0.28 * (s.stick > 0 && o === back ? s.caught : 0) : 1); // good legs take most of the kick, and all but a little if he is ready for it
  return into;
}
// Seconds until he is down again, if the ground there is at this height.
const falling = (s, floor) => (s.rise + Math.sqrt(Math.max(0, s.rise * s.rise + 2 * G * LIGHT.air * Math.max(0, s.height - floor - UP + 0.09)))) / (G * LIGHT.air);

function substep(s, input, map, fender, help, dt, land, moved) {
  const m = K.mass, H = P.help, c = Math.cos(s.pitch), n = Math.sin(s.pitch), geared = map.top * TUNE.top / TUNE.gear / UNITS, top = geared * (1 + s.extra);
  let v = s.speed / UNITS, w = s.pitchVel;

  // The rider: a weight on springy arms and legs. He goes where he wants to be, but the motor throws him back,
  // the brakes forward, and a landing down. As he moves, the bike turns the other way under him.
  const thrown = clamp(s.ax * c + (s.az + G) * n, -14, 14), stood = (s.az + G) * c - s.ax * n; // what he feels, along the bike and down through it
  const free = input.free || 0, arms = P.arms * (1 - P.free * free), hung = ((input.hang || 0) - s.hang) * 8; // hung: how fast he is letting himself down the side
  const lunge = arms * arms * (clamp(input.weight + s.used, -1, 1) - s.body) - 1.7 * arms * s.bodyVel + thrown / P.riderReach * 0.6;
  s.bodyVel += lunge * dt;
  s.body += s.bodyVel * dt;
  if (Math.abs(s.body) > 1.15) { s.body = Math.sign(s.body) * 1.15; s.bodyVel = 0; }
  s.legsVel += (G - stood - P.knees * P.knees * s.legs - 1.1 * P.knees * s.legsVel) / (1 - K.share) * dt;
  s.legs += s.legsVel * dt;
  if (s.legs < -0.3 || s.legs > 0.1) { s.legs = clamp(s.legs, -0.3, 0.1); s.legsVel = 0; }
  s.hang += hung * dt;
  const ahead = s.ahead = P.cgAhead - P.riderShift * s.body - P.hang.back * s.hang, above = s.above = P.cgAbove + K.share * s.legs - P.hang.down * s.hang;
  // The frame moves under the centre of mass as he shifts it.
  const fx = P.riderShift * s.bodyVel + P.hang.back * hung, fy = P.hang.down * hung - K.share * s.legsVel, bx = v + fx * c - fy * n, by = s.rise + fx * n + fy * c;

  // Both wheels, along the bike and up it, turned by the pitch. The fork slides along its own slope.
  const here = P.cgAhead + moved, wide = P.wheelbase - ahead, tilt = s.pitch + P.front.rake;
  back.ex = -n; back.ey = c;
  back.hx = -ahead * c - (s.squat - above) * n; back.hy = -ahead * n + (s.squat - above) * c;
  fore.ex = -Math.sin(tilt); fore.ey = Math.cos(tilt);
  fore.hx = wide * c + above * n + fore.ex * s.dive; fore.hy = wide * n - above * c + fore.ey * s.dive;
  meet(land, here + back.hx, s.height + back.hy, s.dist, back);
  meet(land, here + fore.hx, s.height + fore.hy, s.dist + P.wheelbase, fore);
  press(back, K.rear, s.squat, s.squatVel, bx - w * back.hy + back.ex * s.squatVel, by + w * back.hx + back.ey * s.squatVel, v);
  press(fore, K.front, s.dive, s.diveVel, bx - w * fore.hy + fore.ex * s.diveVel, by + w * fore.hx + fore.ey * s.diveVel, v);

  if (back.on || s.air < 0.05) s.slope = back.t; else s.slope = 0;
  const rel = s.rel = wrapAngle(s.pitch - s.slope), cr = Math.cos(rel);
  if (cr < 0.2) { fore.load = 0; fore.on = false; }
  const up = !fore.on, down = back.load > 0, ramp = Math.abs(s.slope) > 0.02 && !back.soft, moving = clamp(v * 4, 0, 1);
  const over = back.soft && back.on ? w - v * back.b : w; // on a hill, how fast it pitches compared with the ground
  const lever = back.cx * back.ny - back.cy * back.nx, tall = Math.max(0.3, -(back.cx * back.nx + back.cy * back.ny)); // of the load, and of the drive

  // Leaning into a turn presses the bike down, and what holds it in the turn is not there for driving or braking.
  const lean = Math.min(0.9, Math.abs(s.lean)), heavy = s.air ? LIGHT.air : 1 / Math.cos(lean), base = P.grip * TUNE.grip;
  const share = s.air ? 1 : Math.sqrt(1 - Math.min(S.slide, Math.tan(lean) / (base * back.grip)) ** 2) / heavy, rearGrip = base * back.grip * share * (1 - (1 - S.melted) * s.burn + 0.18 * s.heat * (1 - s.burn)) * (s.flat ? 0.75 : 1) * (1 - 0.35 * s.drift), frontGrip = base * fore.grip * share;

  // The motor: all its force at first, then all its power, and nothing past its top speed. It turns the wheel, not the road.
  const motor = clamp((top - s.rearSpin) * 0.8, 0, 1) * Math.min(map.force * TUNE.gear * TUNE.band, map.power * TUNE.band ** -0.6 / Math.max(s.rearSpin, 3)) * TUNE.power;
  let want = input.throttle * motor, drag = P.regen * (1 - input.throttle) + input.brake * P.brakeRear, stop = input.brake * P.brakeFront * (1 - free);
  if (!help) { drag *= 0.5; stop *= 0.5; } // a thumb can't squeeze, so on its own it only gets half
  s.used = 0;
  let ease = 0;
  if (help && s.air) want *= clamp((v * 1.1 - s.rearSpin) * 0.8, 0, 1); // keeps the wheel turning as fast as the ground will come at it
  if (help && !s.air && !ramp) {
    // His right hand. Gas asks for the front to rise, no gas for it to fall, and he gives the bike what that takes,
    // as far as motor, brake and tyre can. Nothing holds it still for him: left alone it starts to tip, one way or the other.
    const heft = m * heavy * Math.max(0, G * back.ny + (back.soft ? v * v * Math.min(0, back.b) : 0)); // what presses him down; less over the top of a hill
    const pulling = Math.max(0, input.weight), pushing = Math.max(0, -input.weight), off = s.balance - rel, live = TUNE.wheelie, away = clamp(off / s.balance * 1.35, 0, 1); // off: how far it is to the balance point
    const pull = H.pull * pulling * mix(0.2, 1, away), push = H.push * pushing * mix(0.35, 1, off > 0 ? away : clamp(-off / rad(12), 0, 1));
    const caught = clamp((rel - Math.max(s.balance * 0.4, rad(9))) / (s.balance * 0.2), 0, 1), raise = Math.max(caught, clamp((input.weight - 0.12) / 0.2, 0, 1));
    // What a bike can put down on two wheels is set by where its weight sits, not by its motor. So the sliders change that too: the more it has for its weight, the harder it pulls before the front comes up.
    ease = (1 - 1 / K.pull) * (1 - raise);
    const arm = tall * (1 - ease), hold = (heft * -lever + s.prop) / arm; // the thrust that keeps the front where it is
    // Pulling away hard, the front comes off the ground by itself, and settles as the bike gathers speed. It takes a pull on the bars to bring it right up.
    const skim = Math.min(rad(H.skim) * Math.min(live, 1.25), rad(22) * Math.max(0, want / Math.max(hold, 200) - 1) * live) * (1 - Math.min(1, pushing * 3)) * clamp(1.15 - v / 20, 0.25, 1);
    const low = clamp(3.5 * (skim - rel), up ? -1 : 0, 0.8) - (up ? pushing * 0.6 : 0);
    const high = ((s.scraping ? 0.2 : H.climb + (off > 0 ? H.steep * off : -H.tip * off)) + pull - push) * live; // gently, once the tail is on the road
    const fall = -(H.drop + (off > 0 ? H.sink * off : -0.5 * off) - pull * 0.6 + push) * live;
    const turn = mix(fall, mix(low, high, raise), input.throttle) + s.tipping * raise - input.brake * H.brake * caught;
    const about = K.inertia + m * lever * lever, give = hold + about * H.quick * (1 - H.trick * (input.trick || 0)) * (1 - 0.5 * s.dazed) * (turn - over) / arm;
    // At its top speed the motor has little left for the front, so he hangs off the back and spends a short burst on it.
    const burst = input.throttle * Math.max(caught, pulling) * (Math.max(0, hold) + H.gas + H.burst * pulling) * clamp((1.3 - v / top) * 4, 0, 1) * clamp((1.35 - s.rearSpin / top) * 6, 0, 1);
    const climb = back.soft ? input.throttle * 0.5 * m * G * clamp(-back.nx, 0, 0.4) : 0; // enough to get up a hill
    want = clamp(give, 0, Math.max(Math.max(want, burst) + climb, (1 - input.throttle) * H.rest * Math.max(0, hold) * caught));
    // Up there he feathers the back brake too, and covers it with the gas shut.
    drag = mix(drag, P.regen * (1 - input.throttle) + clamp(-give, 0, H.cover * (1 - 0.5 * input.throttle * pulling) + input.brake * P.brakeRear), caught);
    // And his weight goes with it. Under power on two wheels he gets well forward, to keep the front down.
    s.used = mix(H.brace * input.brake * moving - 0.55 * input.throttle * (1 - raise), clamp((turn - over) * H.sway, -0.4, 0.4), caught) * (1 - Math.abs(input.weight));
  }
  // Good hands don't spin or lock a wheel for long, ease off when the back steps out, and let go of the front brake as the back goes light.
  if (help) {
    if (down) {
      drag = Math.min(drag, back.load * rearGrip * 0.9);
      want = Math.min(want, back.load * rearGrip * clamp(1.5 - (s.rearSpin - v) / Math.max(v, 2.5) * 1.2, 0.4, 1.2)) * (1 - clamp((s.slide - 0.15) * 3, 0, 0.7));
    }
    stop = Math.min(stop, fore.load * frontGrip * 0.9) * clamp(1 + back.deep * 9 + Math.min(0, w) * (0.2 - Math.min(0, back.deep) * 3), 0, 1);
  }
  if (s.burn > 0.01) {
    // A burnout: front brake on hard, back brake off, his weight over the bars and all the gas. The back tyre lets go and spins on its own melted rubber.
    want = mix(want, 0, Math.min(1, s.burn * 2.5)) + input.throttle * motor * clamp((s.burn - 0.7) * 4, 0, 1); // the brake first, and then the gas
    drag *= 1 - s.burn;
    stop = Math.max(stop, P.brakeFront * s.burn);
    s.used = mix(s.used, -0.9, s.burn);
  }
  if (s.drift) want = mix(want, input.throttle * motor * 0.9, s.drift); // in a drift he keeps the wheel spinning
  if (s.nose > 0.01) {
    // A stoppie: he squeezes the front brake until the back comes up, and balances it there with two fingers.
    const hold = clamp(0.55 + 5 * (rel + rad(mix(S.nose, 9, clamp((v - 5) / 9, 0, 1)))) + 1.3 * w, 0, 1);
    stop = mix(stop, Math.min(P.brakeFront * 1.9, fore.load * frontGrip * 1.2) * hold, s.nose);
    s.used = mix(s.used, -0.8 * clamp(rel * 5 + 1, 0, 1), s.nose);
  }
  s.rearSpin = roll(back, s.rearSpin, want, drag * moving, rearGrip, P.rear.spin, dt);
  s.frontSpin = roll(fore, s.frontSpin, fore.load ? 0 : -1.5 * Math.sign(s.frontSpin), stop * Math.max(moving, s.burn), frontGrip * (1 + 0.25 * s.nose), P.front.spin, dt);
  const soon = Math.min(1, dt * 14);
  s.slip += ((down ? clamp((back.slip - 0.1) * 1.6, 0, 1) : 0) - s.slip) * soon;
  s.skid += ((down && drag > 200 ? clamp((-back.slip - 0.2) * 1.8, 0, 1) * moving : 0) - s.skid) * soon;

  felt.x = -P.drag * v * v - P.rolling * (down ? moving * back.rough : 0) - P.hang.rub * (input.palm || 0) * moving; felt.y = -m * G * heavy; felt.turn = -K.apart * lunge;
  const tip = feel(back, K.rear, s.squat);
  feel(fore, K.front, s.dive);
  let along = felt.x, upward = felt.y, torque = felt.turn - ease * tall * Math.max(0, back.force);
  if (back.soft && help) along -= 0.55 * Math.min(0, back.load * back.nx + fore.load * fore.nx); // hills cost him less than they should

  // The tail of the fender: a springy strut that skates along the road until it snaps. Standing still it digs in, and folds.
  s.scraping = false;
  s.scrape = s.prop = 0;
  if (fender > 0 && cr > -0.5 && rel > 0.6) {
    const fwd = P.tail[0] - ahead, high = P.tail[1] - above, tx = fwd * c - high * n, ty = fwd * n + high * c;
    land(here + tx, spot);
    const depth = spot.h - (s.height + ty) - (1 - fender / 100) * 0.03;
    if (depth > 0 && depth < 0.5) {
      const push = Math.min(mix(F.folds, 9000, clamp(v / 4, 0, 1)), Math.max(0, F.stiffness * depth - F.damper * (s.rise + w * tx))), rub = push * F.friction * moving;
      s.scraping = true;
      s.scrape = push;
      s.prop = push * (back.cx - tx);
      upward += push;
      along -= rub;
      torque += tx * push + ty * rub;
    }
  }

  const flying = up && !back.on && !s.scraping;
  if (up && down) {
    const about = K.inertia + m * tall * tall * 0.8;
    if (help && ramp) {
      // Carries the wheelie up the ramp: turns with its curve, plus whatever the rider throws in.
      torque += clamp(about * 22 * (v * back.b + input.weight * 1.1 - w), -9000, 9000) - tip;
    } else if (help && s.stick > 0 && input.weight > -0.4) {
      // Landed on the back wheel near the balance point: legs and arms take the blow, and he has it.
      torque += (clamp(about * ((s.balance - rad(2) - rel) * 16 - w * 9), -7000, 7000) - tip) * Math.min(1, s.stick / 0.25) * s.caught;
    } else if (!help) torque -= clamp(H.base * about * over, -400, 400); // arms and legs give a little, whoever rides
  }
  s.stick = Math.max(0, s.stick - dt);
  s.extra = Math.max(0, s.extra - dt * (up ? 0.006 : 0.04));

  // A ramp's boost: along the deck on the way up, then straight up as he leaves the lip. It acts on
  // the bike as a whole, so it never tips him. The speed it owes him comes on the way down.
  const deck = !back.soft && back.t > 0.02, nose = !fore.soft && fore.t > 0.02;
  s.boost = deck && down || nose && !up;
  if (s.boost) {
    const B = P.boost, t = Math.max(deck ? back.t : 0, nose ? fore.t : 0), push = m * B.push * clamp((B.limit - v / Math.cos(t)) / 4, 0, 1) * (1 - input.brake);
    along += push * Math.cos(t);
    upward += push * Math.sin(t);
    if (!s.owed || s.air > 0.3) s.owed = Math.max(v, Math.min(v + B.gain, geared * B.over)); // a bounce on the deck is still the same ramp
    s.lift = B.throw;
  } else if (!deck && s.owed) {
    if (flying) {
      const throwing = Math.min(s.lift / dt, P.boost.throw / 0.2);
      upward += m * throwing;
      s.lift -= throwing * dt;
      if (s.rise < 0) along += m * clamp((s.owed - v) / Math.max(0.25, s.left), 0, 14);
    } else {
      along += m * clamp((s.owed - v) * 10, 0, 14) * (1 - input.brake);
      s.lift = Math.max(0, s.lift - dt * 20); // the wheel may still be on the lip for a moment
      if ((s.owed -= dt * 10) < v && !s.lift) s.owed = 0;
    }
  }

  // In the air the rider throws the bike round with his body. Let go and it keeps its spin,
  // or with help on he finishes the flip he is in and holds the bike ready to land.
  if (flying) {
    land(here + v * falling(s, 0), spot); // allowing for a ramp where he will come down
    if (spot.h) land(here + v * falling(s, spot.h), spot);
    s.left = falling(s, spot.h);
    if (help && !spot.soft && spot.k > 0) { along -= m * 5; s.owed = Math.min(s.owed, v); } // about to fly into the next ramp, so he sits up and lets the wind slow him
    if (s.air > 0.06) {
      const floor = Math.atan(spot.k);
      if (Math.abs(input.weight) > 0.2) torque += K.inertia * P.air.quick * (input.weight * P.air.flip - w);
      else if (help) torque += K.inertia * 12 * (finish(s.pitch, w, s.wheelie || input.throttle > 0.25 && !s.hill ? Math.max(s.balance - rad(3.6), rad(27)) + floor : rad(6) + floor, s.left) - w);
    }
  }

  v = Math.max((ramp || back.soft) && down ? input.throttle * 2 * (1 - s.burn) : 0, v + along / m * dt); // never stalls halfway up
  s.speed = v * UNITS;
  s.rise += upward / m * dt;
  s.pitchVel = w + torque / K.inertia * dt;
  s.ax += (along / m - s.ax) * Math.min(1, dt * 60);
  s.az += (upward / m - s.az) * Math.min(1, dt * 60);
  s.squatVel += back.net / P.rear.hub * dt;
  s.diveVel += fore.net / P.front.hub * dt;
  s.squat += s.squatVel * dt;
  s.dive += s.diveVel * dt;
  if (s.squat > HARD || s.squat < -K.rear.droop) { s.squat = clamp(s.squat, -K.rear.droop, HARD); s.squatVel = 0; }
  if (s.dive > HARD || s.dive < -K.front.droop) { s.dive = clamp(s.dive, -K.front.droop, HARD); s.diveVel = 0; }
  const blow = Math.max(bottom(s, back, s.squat, help), cr < 0.2 ? 0 : bottom(s, fore, s.dive, help));

  const turn = s.pitchVel * dt;
  s.height += s.rise * dt;
  s.pitch = wrapAngle(s.pitch + turn);
  s.dist += s.speed / UNITS * dt;
  s.thrust = back.force;
  s.load = back.load;
  if (back.on) { s.grip = back.grip; s.rough = back.rough; } else s.grip = s.rough = 1;
  if (flying) {
    if (!s.air) { s.flip = s.turned = s.fell = 0; s.wheelie = s.airborne > 0.15; }
    s.air += dt;
    s.flip += turn;
    s.fell = Math.max(s.fell, -s.rise);
  } else {
    if (s.air > 0.12) {
      const clean = back.on && up && rel > rad(W.minAngle) && rel < rad(P.loopAngle), hit = Math.max(blow, s.fell * 0.5);
      s.caught = 1 - clamp((Math.abs(rel - s.balance) - rad(H.sure)) / rad(16), 0, 1); // too far out, and it goes where it falls
      if (clean) s.stick = Math.min(0.9, 0.35 + s.air * 0.3);
      s.extra = clamp(v / geared - 1, 0, 0.15);
      s.landing = Math.max(s.landing, hit * 0.6);
      jolt(s, hit, s.turn, rel);
      if (s.air > 0.5) s.trick = { air: s.air, flips: Math.round(s.flip / TAU), spins: Math.round(Math.abs(s.turned) / TAU), clean };
    }
    s.air = s.left = 0;
  }
  if (up) s.airborne += dt;
  else {
    if (s.airborne > 0.12) { s.landing = Math.max(s.landing, -w); jolt(s, -w * 0.6, s.lean * 0.5, 0); }
    s.airborne = 0;
  }
  s.front = !up;
  if (down) s.hill = !!back.soft;

  if (cr < 0.35 || flying) for (const [fwd, high] of P.fragile) {
    land(here + (fwd - ahead) * c - (high - above) * n, spot);
    const deep = spot.h - (s.height + (fwd - ahead) * n + (high - above) * c);
    if (deep <= 0 || deep >= 1) continue;
    if (s.air > 0.4) s.crashed = 'Landed on your head'; else s[s.pitchVel > 0 ? 'looped' : 'endo'] = true; // he never really left the ground
  }
  if (!flying && (rel > rad(P.loopAngle) || rel < rad(-65))) s[s.pitchVel > 0 ? 'looped' : 'endo'] = true;
}
// Coming down askew, the tyre bites sideways and kicks the bike over the other way: it weaves until he has it back
// in hand. Harder and further out is worse. hit: m/s. askew: how far it is turned from the way it is going. rel: how far from level.
function jolt(s, hit, askew, rel) {
  s.shakeVel -= clamp(hit * Math.sin(askew) * 0.9 + (s.shakeVel < 0 ? -1 : 1) * Math.min(hit, 12) * 0.07, -5, 5);
  s.dazed = Math.min(1, s.dazed + clamp((hit - 3) / 14, 0, 0.7) + Math.abs(Math.sin(askew)) * 0.4 + (rel < 0 ? -rel * 0.5 : 0));
}

// input: throttle 0..1, brake 0..1, steer -1..1, weight -1 (forward)..1 (back)
// And from a trick, each 0..1: trick, how busy it keeps him; free, with no hands; hang, off the side; palm, a hand on the road.
// On a road: heading, the angle he crosses it at (radians, positive to the right); pull, how fast he should drift across it
// of his own accord; room, how fast he may cross it to the left and to the right (m/s). Without a heading, in the open,
// the stick is the lean itself and pull is a turn, radians a second. ride.yaw says how fast it is turning.
// land(u, out): sets out.h, k and b (height, slope, bend) u metres past the rear axle's level place, and may set
// out.grip and out.rough, shares of what the road has.
export function stepRide(s, input, map, fender, dt, help = true, land = FLAT) {
  s.landing = 0;
  s.trick = null;
  s.looped = s.endo = s.pop = false;
  s.crashed = '';
  s.rearSpin ??= s.speed / UNITS;
  s.frontSpin ??= s.speed / UNITS;
  s.balance = balance(s.speed / UNITS, s.air || Math.abs(s.slope) > 0.02 && !s.hill ? 0 : s.slope);
  // Is he doing a burnout, or a stoppie? Both start from two wheels on level ground.
  const level = !s.air && s.airborne < 0.1 && Math.abs(s.slope) < 0.12;
  s.planted = level ? s.planted + dt : 0;
  s.flat = Math.max(0, s.flat - dt);
  s.burn += ((input.burn && !P.legs && level && !s.flat && s.speed < (s.burn > 0.5 ? 30 : 22) ? 1 : 0) - s.burn) * Math.min(1, dt * 11);
  const pressing = input.brake > 0.6 && input.weight < -0.5 && !input.burn && !s.crashed;
  s.nose += ((pressing && level && s.planted > 0.35 && (s.speed > 24 || s.nose > 0.3 && s.speed > 4) && Math.abs(s.lean) < 0.5 ? 1 : 0) - s.nose) * Math.min(1, dt * 12);
  s.drift += ((input.drift && level && s.planted > 0.3 && s.speed > 20 && !s.burn ? 1 : 0) - s.drift) * Math.min(1, dt * 7);
  if (s.burn < 0.01) s.burn = 0;
  if (s.drift < 0.01) s.drift = 0;
  if (s.nose < 0.01) s.nose = 0;
  if (s.burn > 0.5 && s.rearSpin - s.speed / UNITS > 5) {
    s.heat = Math.min(1, s.heat + dt / (S.cook * LIGHT.rubber));
    if (s.heat === 1 && (s.worn += dt) > S.burst) { s.pop = true; s.heat = s.worn = 0; s.flat = 2.5; s.burn = 0; }
  } else { s.heat = s.heat > 0.01 ? s.heat * Math.exp(-dt / 6) : 0; s.worn = Math.max(0, s.worn - dt); }
  const steps = Math.max(1, Math.ceil(dt * 480 - 0.01)), from = s.dist;
  for (let i = 0; i < steps; i++) substep(s, input, map, fender, help, dt / steps, land, s.dist - from);
  const flying = s.air > 0, v = Math.max(3, s.speed / UNITS), wheelie = s.airborne > 0.1 && !flying;

  // The further from its balance and the longer he does nothing about it, the faster a wheelie tips. Working the gas or his weight catches it.
  const works = Math.abs(input.throttle - s.gas) + Math.abs(input.weight - s.sway);
  s.tipping = wheelie ? (s.tipping + clamp(s.rel - s.balance, -0.15, 0.15) * P.help.tips * dt) * Math.exp(-3 * works) : 0;
  s.gas = input.throttle; s.sway = input.weight;

  // A weave dies away by itself, sooner once he has the bike back in hand.
  s.shakeVel += (-S.weave * S.weave * s.shake - (3.4 - 1.6 * s.dazed) * s.shakeVel) * dt;
  s.shake += s.shakeVel * dt;
  s.dazed *= Math.exp(-dt * 2.2);

  // Lean. He rolls the bike in and out of a turn as fast as its weight and its spinning wheels let him: quick when slow,
  // steady at speed. On a road he leans until it crosses as fast as the stick says, then the other way to straighten up.
  const quick = (flying ? 0.4 : wheelie ? S.wheelie : 1) * S.roll * Math.sqrt(TUNE.steer) / (1 + v / S.steady) * K.nimble * (1 - 0.35 * s.dazed) * (1 - S.hands * (input.free || 0)) * (1 - S.hung * s.hang);
  const steer = input.steer * (1 - S.hands * (input.free || 0)) * (1 - S.hung * s.hang), grip = P.grip * TUNE.grip * s.grip, most = Math.min(rad(P.maxLean), Math.atan(grip * 0.94), Math.atan(S.tight * v / G)) * (wheelie ? S.wheelie : 1);
  let target;
  if (flying) target = input.steer * 0.35 * Math.min(1, s.air * 2);
  else {
    let turn = Math.tan(steer * most) * G * S.turn / v + (input.pull || 0); // radians a second
    if (input.heading !== undefined) {
      let cross = steer * Math.min(S.across * TUNE.steer, v * Math.sin(S.most)) + (input.pull || 0);
      if (input.room) cross = clamp(cross, -input.room[0], input.room[1]);
      turn = (cross / v - Math.sin(input.heading)) * quick * S.settle;
    }
    target = mix(clamp(Math.atan(turn * v / (G * S.turn)), -most, most), input.steer * 0.3, s.burn);
  }
  for (let i = 0; i < 2; i++) {
    s.leanVel += (quick * quick * (target - s.lean) - 2 * S.damping * quick * s.leanVel) * dt / 2;
    s.lean += s.leanVel * dt / 2;
  }
  // The lean pulls it round, as far as the tyres can hold on. What they can't hold slides, the back stepping out first.
  if (flying) s.yaw = 0;
  else {
    const pull = G * S.turn * Math.tan(s.lean + s.shake * 0.5), busy = clamp(Math.abs(s.thrust) / Math.max(1, s.load * grip), 0, 1), holds = grip * G * S.turn;
    const lost = Math.max(0, Math.abs(pull) - holds * Math.sqrt(1 - busy * busy * 0.8) * (1 - 0.5 * Math.max(s.slip, s.skid)));
    s.yaw = clamp(pull, -holds, holds) * (1 - 0.3 * s.slide) / v;
    s.slide = clamp(s.slide + (lost * S.loose - s.slide * S.catch * (help ? 1 : 0.6)) * dt, 0, 1);
    // The front holds still and the spinning tyre has nothing left to hold the back with, so the bars send it round: a donut.
    s.swing += (input.steer * S.donut * clamp((s.rearSpin - s.speed / UNITS) / 12, 0, 1) * s.burn - s.swing) * Math.min(1, dt * 4);
    s.yaw = s.yaw * (1 - s.burn) + s.swing;
    if (s.drift) s.slide += (S.drift * clamp(Math.abs(s.lean) * 4 - 0.2, 0, 1) - s.slide) * s.drift * Math.min(1, dt * 5); // he lets the back out, and catches it there on the gas
    if (s.speed > 3) s.speed -= (Math.abs(pull) * 0.035 + s.slide * grip * G * 0.6 * (1 - 0.6 * s.drift)) * UNITS * dt; // turning and sliding cost speed
    if (s.slide > 0.62 && s.speed > 20) s.crashed = 'Slid out';
  }

  // Turning round in the air, about the vertical.
  if (flying) {
    // Only off a ramp: off a hill he is still steering for where he wants to go.
    if (Math.abs(input.steer) > 0.4 && !s.hill && s.air > 0.15 && s.air + s.left > 0.8)
      s.turnVel += (input.steer * P.air.turn - s.turnVel) * Math.min(1, dt * P.air.quick);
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
// How fast he may cross the road and still straighten up within so many metres.
export const room = metres => Math.sqrt(S.stop * S.stop * 0.16 + 2 * S.stop * Math.max(0, metres)) - S.stop * 0.4;

// Wears with speed and with how hard the tail is pressed into the road.
export const fenderWear = (ride, dt) => F.damagePerSecond * clamp(ride.speed / 50, 0.25, 2) * clamp(ride.scrape / 500, 0.3, 3) * dt;
