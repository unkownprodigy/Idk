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
  help: { damping: 17, range: 30, base: 1.4, torque: 1300, lift: 0.6, climb: 0.9, cruise: 0.2, hold: 0.75, limit: 950, tuck: 0.7, burst: 1.35, release: 0.6 },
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
export const WHEELIE = {
  minAngle: 12, minSpeed: 8, grace: 0.2, minDuration: 0.6,
  cashPerSecond: 12, multiplierEvery: 5, maxMultiplier: 8, scrapeBonus: 1.5, nearMiss: 25,
  // Tricks: airtime per second, then each flip and full turn. Landing in a wheelie pays double.
  airtime: 20, backflip: 100, frontflip: 140, spin: 90, jumpCar: 60,
  boost: 7, // speed for landing on the back wheel, and again for each flip
};
// force: peak thrust at the tyre in newtons. power: watts. top: geared top speed.
export const MAPS = [
  { name: '20 hp, learner', force: 1750, power: 15000, top: 62, cost: 0 },
  { name: '35 hp, trail', force: 2100, power: 26000, top: 78, cost: 750 },
  { name: '60 hp, race', force: 2600, power: 45000, top: 96, cost: 3000 },
  { name: '80 hp, alpha', force: 3100, power: 60000, top: 116, cost: 9000 },
];
export const COLORS = [
  { name: 'White', hex: '#eceae6', cost: 0 },
  { name: 'Grey', hex: '#59615f', cost: 0 },
  { name: 'Red', hex: '#c81f27', cost: 500 },
  { name: 'Volt', hex: '#c3ea2c', cost: 1500 },
  { name: 'Sky', hex: '#3f9fe0', cost: 1500 },
];
export const WHEEL_RADIUS = 1;
export const WHEELBASE = 4.4;
export const mph = v => Math.round(v / 3 * 2.237);
