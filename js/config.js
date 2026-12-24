// Everything you are likely to tune. 3 units = 1 metre, speeds are units/second.
export const UNITS = 3; // game units per metre
export const PHYSICS = { // SI units: metres, kilograms, newtons, seconds
  gravity: 9.81,
  mass: 190, // 115 kg bike, 75 kg rider
  inertia: 44, // pitching inertia about the centre of mass, kg m2
  wheelbase: 4.4 / 3,
  wheelRadius: 1 / 3,
  cgAhead: 0.68, // centre of mass ahead of the rear axle
  cgAbove: 0.6, // and above it
  riderShift: 0.11, // how far leaning moves the combined centre of mass
  spring: 9500, // each end, N/m
  damper: 1150, // N s/m
  bump: 60000, // stiffer once the travel runs out
  travel: 0.27,
  grip: 1.15, // knobbly tyre on warm asphalt
  drag: 0.36, // half air density x drag area
  rolling: 45,
  brakeRear: 1500, // N at the tyre
  brakeFront: 1200,
  regen: 110, // motor drag with the throttle shut
  maxLean: 40, // degrees
  loopAngle: 102, // past this you have looped out
  // The rider's reflexes: resisting torque (N m) and an educated throttle hand.
  // In the air: how fast he can throw the bike round, radians/second, and how quickly.
  air: { flip: 7.2, turn: 6.4, quick: 4.5, goal: 45 },
  // Ramps are boosters. They push him up the deck (m/s2, until he is going `limit` m/s), throw him off the lip
  // (m/s, straight up) and bring him down faster than he came by `gain` m/s, up to `over` times the bike's top speed.
  boost: { push: 12, limit: 34, throw: 3, gain: 4, over: 1.12 },
  help: { damping: 17, range: 30, base: 1.4, torque: 1300, lift: 0.6, climb: 0.9, cruise: 0.2, hold: 0.75, limit: 950, tuck: 0.7, burst: 1.35, release: 0.6, trick: 0.3 },
};
export const FENDER = {
  scrapeAngle: 84, // for the dial; the real contact is worked out from the tail's position
  tail: [-0.385, 0.664], // tip of the tail from the rear axle, metres
  stiffness: 42000,
  damper: 900,
  friction: 0.35,
  damagePerSecond: 16,
  cost: 150,
};
export const STEER = {
  roll: 8.5, damping: 1, // how fast it falls into a lean (radians/second), and how firmly it stops there
  wheelie: 0.86, // share of the lean he can use on one wheel
  across: 27, least: 0.2, most: 0.5, // speed across the road at full stick, and the limits of the angle that takes
  quick: 6.5, // how fast the bike comes round to that angle
  slide: 0.6, // most of the tyre's grip that cornering can use up
  roam: 1.6, // how much harder it turns in the open world than its lean alone would do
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
