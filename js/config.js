// Everything you are likely to tune. 3 units = 1 metre, speeds are units/second.
export const UNITS = 3; // game units per metre
export const PHYSICS = { // SI units: metres, kilograms, newtons, seconds
  gravity: 9.81,
  bike: 115, rider: 75,
  inertia: 44, // pitching inertia of both about the centre of mass, kg m2
  wheelbase: 4.4 / 3,
  wheelRadius: 1 / 3,
  cgAhead: 0.68, // centre of mass ahead of the rear axle
  cgAbove: 0.6, // and above it
  // The rider: how far he can move his weight, what that does to the whole, how high he is above the bike's own
  // weight, and how quick his arms and knees are, radians/second.
  // free: how much slacker he holds himself with no hands. hang: how far hanging off the side takes the weight of it all down and
  // back, and the newtons his hand on the road costs.
  free: 0.3, hang: { down: 0.1, back: 0.113, rub: 40 },
  riderReach: 0.28, riderShift: 0.11, riderHigh: 0.41, arms: 9, knees: 10,
  // Each end: newtons per metre, how much stiffer it gets as it goes in, damping going in and coming back (N s/m),
  // travel from standing to the bump stop; the wheel's weight, and how much its spin weighs at the tread, kg.
  rear: { spring: 8600, rise: 1.2, squash: 1000, rebound: 1750, stop: 0.16, hub: 16, spin: 8 },
  front: { spring: 9400, rise: 0.8, squash: 850, rebound: 1500, stop: 0.17, hub: 13, spin: 5, rake: 0.454 }, // rake: slope of the fork
  bump: 60000, // the bump stops
  tyre: { spring: 125000, damper: 1900, bite: 10, loose: 5, shape: 1.55 }, // shape and bite: how it grips, peaks and slides
  grip: 1.2, // knobbly tyre on warm asphalt
  drag: 0.36, // half air density x drag area
  rolling: 45,
  brakeRear: 1500, // newtons at the tyre
  brakeFront: 1700,
  regen: 110, // motor drag with the throttle shut
  maxLean: 46, // degrees
  loopAngle: 102, // past this you have looped out
  // In the air: how fast he can throw the bike round, radians/second, and how quickly.
  air: { flip: 7.2, turn: 6.4, quick: 4.5 },
  // Ramps are boosters. They push him up the deck (m/s2, until he is going `limit` m/s), throw him off the lip
  // (m/s, straight up) and bring him down faster than he came by `gain` m/s, up to `over` times the bike's top speed.
  boost: { push: 12, limit: 34, throw: 3, gain: 4, over: 1.12 },
  // The rider's hands in a wheelie. With gas the front climbs at `climb` radians/second at the balance point, `steep`
  // more for each radian below it and `tip` more for each above. Without, it falls at `drop`, and `sink` more below.
  // pull, push, brake: what the stick adds. quick: how fast he answers. skim: how far gas alone lifts it, degrees.
  // tips: how soon a wheelie left alone starts to go, 1/s2. rest: share of the thrust that would hold the front there, gas shut. gas, burst: newtons beyond it he can always find with the gas on, and leaning back.
  help: { climb: 0.24, steep: 0.5, tip: 0.45, drop: 0.32, sink: 0.9, pull: 0.6, push: 1.3, brake: 0.5, quick: 11, skim: 10, rest: 1.5, gas: 250, burst: 450, cover: 750, sway: 0.5, tips: 0.6, trick: 0.3, base: 1.4, sure: 15 },
};
// The sliders on the Bike physics page: the least and the most of each, as shares of normal.
export const TUNING = {
  mass: [0.7, 1.5], power: [0.6, 1.5], top: [0.6, 1.2], spring: [0.6, 1.6], damp: [0.5, 1.7], grip: [0.6, 1.4], wheelie: [0.6, 1.5], steer: [0.6, 1.5],
};
export const FENDER = {
  scrapeAngle: 84, // for the dial; the real contact is worked out from the tail's position
  tail: [-0.385, 0.664], // tip of the tail from the rear axle, metres
  stiffness: 42000,
  damper: 900,
  friction: 0.35,
  folds: 700, // newtons it can take standing still
  damagePerSecond: 16,
  cost: 150,
};
export const STEER = {
  roll: 13, damping: 0.9, steady: 55, // how fast it falls into a lean (radians/second), how firmly it stops there, and the speed (m/s) that halves the first
  wheelie: 0.88, // share of that on one wheel
  across: 6.2, most: 0.5, // speed across the road at full stick, m/s, and the steepest angle for it
  tight: 2.1, // the quickest turn, radians/second, which limits the lean when slow
  slide: 0.8, // most of the tyre's grip that cornering can use up
  loose: 0.25, catch: 4, // how far the back wheel steps out when a turn asks too much of it, and how quickly it comes back into line
  stop: 8, // m/s2 he counts on for straightening up in time
  weave: 9.5, // how fast the bike shakes after a bad landing, radians/second
  turn: 1.35, // how much harder it turns than its lean alone would do
  settle: 0.28, // how firmly he straightens up on a road
  hands: 0.3, hung: 0.35, // how much of it he loses steering with his hips alone, and hanging off the side
};
export const WHEELIE = {
  minAngle: 12, minSpeed: 8, minDuration: 0.6, grace: 0.25,
  boost: 7, // speed for landing on the back wheel, and again for each flip
};
// A combo starts when the front comes up and is paid once both wheels have been down for `link` seconds.
export const COMBO = {
  link: 1.3, cashPerSecond: 8, stepEvery: 6, most: 20, scrapeBonus: 1.5,
  fresh: 4, stale: 0.4, // a move among the last few again pays this share and doesn't raise the multiplier
  close: 15, inches: 35, swerve: 8, jumpCar: 40, knock: 4, trickPerSecond: 14,
  // Airtime per second, then each flip and full turn. Landing in a wheelie pays double.
  airtime: 12, backflip: 60, frontflip: 85, spin: 55,
};
// force: peak thrust at the tyre in newtons. power: watts. top: geared top speed.
export const MAPS = [
  { name: 'Learner', hp: 24, force: 1850, power: 18000, top: 74, cost: 0 },
  { name: 'Trail', hp: 39, force: 2200, power: 29000, top: 90, cost: 1200 },
  { name: 'Race', hp: 63, force: 2650, power: 47000, top: 106, cost: 6000 },
  { name: 'Alpha', hp: 80, force: 3150, power: 60000, top: 124, cost: 20000 },
];
export const COLORS = [
  { name: 'White', hex: '#eceae6', cost: 0 },
  { name: 'Grey', hex: '#59615f', cost: 0 },
  { name: 'Red', hex: '#c81f27', cost: 800 },
  { name: 'Volt', hex: '#c3ea2c', cost: 2500 },
  { name: 'Sky', hex: '#3f9fe0', cost: 2500 },
];
export const WHEEL_RADIUS = 1;
export const WHEELBASE = 4.4;
export const mph = v => Math.round(v / 3 * 2.237);
