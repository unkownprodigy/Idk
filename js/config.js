// Everything you are likely to tune. 3 units = 1 metre, speeds are units/second.
export const PHYSICS = {
  gravity: 29.4,
  cgDistance: 3, // rear contact patch to centre of mass (bike + rider)
  cgAngle: 36, // degrees above horizontal; the balance point is 90 minus this
  inertia: 12,
  leanTorque: 3.2, // rider shifting weight forward / back
  damping: 1.8,
  assistDamping: 6, // extra damping near the balance point. 0 = hardcore
  assistRange: 28,
  loopAngle: 102, // past this you have looped out
  brakeRear: 26,
  brakeBoth: 44,
  coast: 2.5,
  maxLean: 38,
};
export const FENDER = {
  scrapeAngle: 84, // the tail touches the road here
  bendAngle: 6, // a fully bent fender touches this much later
  support: 220, // how hard the tail props the bike up
  damping: 20, // and how much it cushions the slam
  damagePerSecond: 16,
  cost: 150,
};
export const WHEELIE = {
  minAngle: 12, minSpeed: 8, grace: 0.2, minDuration: 0.6,
  cashPerSecond: 12, multiplierEvery: 5, maxMultiplier: 8, scrapeBonus: 1.5, nearMiss: 25,
};
export const MAPS = [
  { name: '10 hp, learner', accel: 25, top: 62, cost: 0 },
  { name: '35 hp, trail', accel: 30, top: 76, cost: 750 },
  { name: '60 hp, race', accel: 36, top: 92, cost: 3000 },
  { name: '80 hp, alpha', accel: 43, top: 112, cost: 9000 },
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
