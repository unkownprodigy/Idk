// Everything you are likely to tune. 3 units = 1 metre, speeds are units/second.
export const ONLINE = ''; // where server/worker.js runs, for a copy of the game that isn't served by it (the app, a single file)
export const UNITS = 3; // game units per metre
export const PHYSICS = { // SI units: metres, kilograms, newtons, seconds. These are the big bike's; BIKES says what the other has of its own
  gravity: 9.81, legs: false, // legs: pedalled, no motor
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
  tail: [-0.385, 0.664], // tip of the rear fender from the rear axle, metres
  fragile: [[0.3, 1.45], [0.95, 0.9], [0.05, 0.72]], // what must never touch down: head, bars, seat. [ahead of, above] the rear axle
  // In the air: how fast he can throw the bike round, radians/second, and how quickly.
  air: { flip: 7.2, turn: 6.4, quick: 4.5 },
  // Ramps are boosters. They push him up the deck (m/s2, until he is going `limit` m/s), throw him off the lip
  // (m/s, straight up) and bring him down faster than he came by `gain` m/s, up to `over` times the bike's top speed.
  boost: { push: 12, limit: 34, throw: 3, gain: 4, over: 1.12 },
  // The rider's hands in a wheelie. With gas the front climbs at `climb` radians/second at the balance point, `steep`
  // more for each radian below it and `tip` more for each above. Without, it falls at `drop`, and `sink` more below.
  // pull, push, brake: what the stick adds. quick: how fast he answers. skim: how far gas alone lifts it, degrees.
  // tips: how soon a wheelie left alone starts to go, 1/s2. rest: share of the thrust that would hold the front there, gas shut. brace: how far back he slides for the brakes. gas, burst: newtons beyond it he can always find with the gas on, and leaning back.
  help: { climb: 0.24, steep: 0.5, tip: 0.45, drop: 0.32, sink: 0.9, pull: 0.6, push: 1.3, brake: 0.5, quick: 11, skim: 10, rest: 1.5, gas: 250, burst: 450, cover: 750, sway: 0.5, tips: 0.6, trick: 0.3, base: 1.4, sure: 15, brace: 0 },
};
// The sliders on the Bike physics page: the least and the most of each, as shares of normal.
export const TUNING = {
  mass: [0.7, 1.5], power: [0.6, 1.5], top: [0.6, 1.2], spring: [0.6, 1.6], damp: [0.5, 1.7], grip: [0.6, 1.4], wheelie: [0.6, 1.5], steer: [0.6, 1.5],
};
export const FENDER = {
  scrapeAngle: 84, // for the dial; the real contact is worked out from the tail's position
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
  donut: 3.3, // how fast the back swings round in a burnout, radians/second
  drift: 0.5, // how far round the back comes in a drift, radians
  melted: 0.36, // the share of its grip a tyre has left while it spins on its own rubber
  cook: 5.5, burst: 2, // seconds of burnout until the tyre is as hot as it gets, and then until it bursts
  nose: 24, // how high the back comes in a stoppie, degrees; less when fast, where he needs the brake for stopping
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
  close: 15, inches: 35, swerve: 8, jumpCar: 40, crew: 12, knock: 4, trickPerSecond: 14,
  showPerSecond: 14, burnout: 25, donut: 35, pop: 150, stoppie: 30, drift: 25, launch: 30, // both wheels down, or the wrong one up
  // Airtime per second, then each flip and full turn. Landing in a wheelie pays double.
  airtime: 12, backflip: 60, frontflip: 85, spin: 55,
};
// The bikes. model: which one main.js builds. maps: its motors. force: peak thrust at the tyre in newtons. power: watts. top: geared top speed.
// whine: how high the motor sings. own: what differs from PHYSICS above.
export const BIKES = [
  {
    name: 'Stark VARG', model: 'varg', about: 'Big and strong, up to 80 hp', whine: 1,
    maps: [
      { name: 'Learner', hp: 24, force: 1850, power: 18000, top: 74, cost: 0 },
      { name: 'Trail', hp: 39, force: 2200, power: 29000, top: 90, cost: 1200 },
      { name: 'Race', hp: 63, force: 2650, power: 47000, top: 106, cost: 6000 },
      { name: 'Alpha', hp: 80, force: 3150, power: 60000, top: 124, cost: 20000 },
    ],
  },
  { // Light Bee X: 57 kg, 8 kW at most, 46 mph, 266 Nm at the wheel as it leaves the shop; then what people do to them
    name: 'Surron', model: 'surron', about: 'Small and light, up to 48 hp', whine: 1.45,
    maps: [
      { name: 'Stock', hp: 11, force: 950, power: 8000, top: 61.7, cost: 0 },
      { name: '72 volt', hp: 20, force: 1250, power: 15000, top: 75, cost: 1200 },
      { name: 'Race motor', hp: 35, force: 1600, power: 26000, top: 90, cost: 6000 },
      { name: 'Full build', hp: 48, force: 1950, power: 36000, top: 104.6, cost: 20000 },
    ],
    own: {
      bike: 57, inertia: 29, wheelbase: 1.259, wheelRadius: 0.312, cgAhead: 0.57, cgAbove: 0.55,
      hang: { down: 0.144, back: 0.163, rub: 40 }, riderReach: 0.22, riderShift: 0.125, riderHigh: 0.5,
      rear: { spring: 5900, rise: 1.2, squash: 690, rebound: 1200, stop: 0.15, hub: 9.5, spin: 4.6 },
      front: { spring: 6500, rise: 0.8, squash: 590, rebound: 1040, stop: 0.16, hub: 8, spin: 3.2, rake: 0.468 },
      tyre: { spring: 100000, damper: 1450, bite: 10, loose: 5, shape: 1.55 },
      drag: 0.34, rolling: 32, brakeRear: 1080, brakeFront: 900, regen: 72,
      tail: [-0.361, 0.503], fragile: [[0.24, 1.33], [0.88, 0.77], [0.05, 0.58]],
      help: { gas: 175, burst: 315, cover: 520, brace: 0.6 },
    },
  },
];
// (the bikes, continued: new ones go at the end, saves know them by their place)
BIKES.push({ // the road version: smooth tyres that grip, stiffer springs, quicker to lean, happier at speed
  name: 'Stark VARG SM', model: 'supermoto', about: 'Smooth street tires, more grip, faster turns', whine: 1.12, cost: 15000,
  maps: BIKES[0].maps.map(m => ({ ...m, top: m.top * 1.08 })),
  own: { bike: 118, grip: 1.42, drag: 0.33, rolling: 32, brakeRear: 1700, brakeFront: 1950,
    rear: { spring: 9800, rise: 1.2, squash: 1120, rebound: 1950, stop: 0.15, hub: 16, spin: 8 }, front: { spring: 10600, rise: 0.8, squash: 950, rebound: 1680, stop: 0.16, hub: 13, spin: 5, rake: 0.454 } },
});
// Made from the owner's own models of them. The Max is the VARG with more of everything; the other two are fat-tyred city bikes.
BIKES.push({
  name: 'STARK MAX', model: 'max', about: 'Black and chrome, up to 88 hp', whine: 0.94, cost: 0,
  maps: BIKES[0].maps.map(m => ({ ...m, hp: Math.round(m.hp * 1.1), force: Math.round(m.force * 1.06), power: Math.round(m.power * 1.1), top: m.top * 1.04 })),
  own: { bike: 118, grip: 1.24 },
});
const moped = (more, help) => ({
  hang: { down: 0.144, back: 0.163, rub: 40 }, riderReach: 0.22, riderShift: 0.125, riderHigh: 0.52, wheelbase: 1.24, wheelRadius: 0.29, cgAhead: 0.56, cgAbove: 0.54,
  tail: [-0.334, 0.4], fragile: [[0.24, 1.33], [0.86, 0.8], [0.05, 0.58]], ...more,
  help: { gas: 165, burst: 300, cover: 500, brace: 0.6, ...help },
});
BIKES.push({
  name: 'Macfox X1', model: 'macfox', about: 'Long seat, fat tires, easy to lift, up to 36 hp', whine: 1.62, cost: 0,
  maps: [
    { name: 'Street', hp: 10, force: 950, power: 7600, top: 61.5, cost: 0 },
    { name: 'Unlocked', hp: 16, force: 1150, power: 12800, top: 73, cost: 1200 },
    { name: '72 volt', hp: 27, force: 1480, power: 20600, top: 86, cost: 6000 },
    { name: 'Full build', hp: 36, force: 1800, power: 27600, top: 97, cost: 20000 },
  ],
  own: moped({ bike: 50, inertia: 26, drag: 0.35, rolling: 36, brakeRear: 1020, brakeFront: 860, regen: 66,
    rear: { spring: 5600, rise: 1.3, squash: 660, rebound: 1150, stop: 0.13, hub: 9.5, spin: 5 }, front: { spring: 6100, rise: 0.9, squash: 570, rebound: 1000, stop: 0.13, hub: 8, spin: 3.6, rake: 0.485 },
    tyre: { spring: 82000, damper: 1500, bite: 9.5, loose: 5, shape: 1.55 } }),
});
BIKES.push({
  name: 'Super73', model: 'super73', about: 'Cruiser with the fattest tires and the most grip, up to 34 hp', whine: 1.5, cost: 0,
  maps: [
    { name: 'Street', hp: 10, force: 1010, power: 8000, top: 61, cost: 0 },
    { name: 'Unlocked', hp: 15, force: 1240, power: 12200, top: 71, cost: 1200 },
    { name: '72 volt', hp: 25, force: 1500, power: 19600, top: 83, cost: 6000 },
    { name: 'Full build', hp: 34, force: 1840, power: 26000, top: 94, cost: 20000 },
  ],
  own: moped({ bike: 56, inertia: 28, grip: 1.3, drag: 0.37, rolling: 40, brakeRear: 1080, brakeFront: 900, regen: 70,
    rear: { spring: 6000, rise: 1.3, squash: 700, rebound: 1230, stop: 0.12, hub: 11, spin: 5.8 }, front: { spring: 6500, rise: 0.9, squash: 600, rebound: 1060, stop: 0.13, hub: 9, spin: 4, rake: 0.485 },
    tyre: { spring: 78000, damper: 1600, bite: 9.5, loose: 5, shape: 1.55 } }, { gas: 172 }),
});
// Four made for the game itself: see rigs.js.
BIKES.push({ // legs, no motor: light enough to throw anywhere, and it goes as fast as he does
  name: 'Street BMX', model: 'bmx', about: 'No motor, all legs. Light, silent, easy to throw around', whine: 0, cost: 400, legs: true,
  maps: [{ name: 'Fresh legs', hp: 1, force: 560, power: 1500, top: 27, cost: 0 }, { name: 'Warmed up', hp: 2, force: 620, power: 2100, top: 32, cost: 300 }, { name: 'Strong', hp: 3, force: 690, power: 2800, top: 37, cost: 1500 }, { name: 'Beast', hp: 4, force: 770, power: 3700, top: 43, cost: 6000 }],
  own: moped({ legs: true, bike: 13, rider: 75, inertia: 15, wheelbase: 0.953, wheelRadius: 0.255, cgAhead: 0.42, cgAbove: 0.62, riderReach: 0.3, riderShift: 0.15, riderHigh: 0.6, drag: 0.27, rolling: 9, brakeRear: 480, brakeFront: 260, regen: 0,
    rear: { spring: 22000, rise: 1, squash: 900, rebound: 1300, stop: 0.05, hub: 2.2, spin: 1.3 }, front: { spring: 20000, rise: 1, squash: 800, rebound: 1200, stop: 0.05, hub: 2, spin: 1.1, rake: 0.38 },
    tyre: { spring: 90000, damper: 700, bite: 10, loose: 5, shape: 1.55 }, tail: [-0.28, 0.207], fragile: [[0.2, 1.3], [0.6, 0.78], [0.1, 0.48]] }, { gas: 90, burst: 170, cover: 260 }),
});
BIKES.push({
  name: 'Mud Dog 450', model: 'quad', about: 'Four wheels, heavy, hard to tip over, loves dirt', whine: 0.7, cost: 12000,
  maps: [{ name: 'Stock', hp: 28, force: 2100, power: 21000, top: 62, cost: 0 }, { name: 'Big pipe', hp: 38, force: 2450, power: 28500, top: 70, cost: 1500 }, { name: 'Race', hp: 52, force: 2900, power: 39000, top: 80, cost: 6000 }, { name: 'Monster', hp: 68, force: 3400, power: 51000, top: 90, cost: 18000 }],
  own: { bike: 160, inertia: 50, wheelbase: 1.283, wheelRadius: 0.26, cgAhead: 0.56, cgAbove: 0.52, riderReach: 0.28, riderShift: 0.11, riderHigh: 0.44, grip: 1.3, drag: 0.46, rolling: 70, brakeRear: 1700, brakeFront: 1900, maxLean: 38,
    rear: { spring: 10800, rise: 1.2, squash: 1300, rebound: 2200, stop: 0.14, hub: 30, spin: 13 }, front: { spring: 10000, rise: 0.9, squash: 1100, rebound: 1800, stop: 0.14, hub: 22, spin: 8, rake: 0.5 }, tyre: { spring: 110000, damper: 2100, bite: 9, loose: 5, shape: 1.55 }, tail: [-0.333, 0.34], fragile: [[0.2, 1.3], [0.85, 0.75], [0.05, 0.52]] },
});
BIKES.push({
  name: 'Lawn Rocket', model: 'mini', about: 'A mini bike with a lawnmower engine. Tiny and twitchy', whine: 0.55, cost: 900,
  maps: [{ name: 'Mower', hp: 7, force: 820, power: 5200, top: 34, cost: 0 }, { name: 'No governor', hp: 11, force: 980, power: 8200, top: 45, cost: 400 }, { name: 'Big bore', hp: 17, force: 1180, power: 12700, top: 56, cost: 2500 }, { name: 'Race fuel', hp: 24, force: 1400, power: 18000, top: 68, cost: 9000 }],
  own: moped({ bike: 42, inertia: 21, wheelbase: 0.983, wheelRadius: 0.233, cgAhead: 0.44, cgAbove: 0.5, drag: 0.33, rolling: 30, brakeRear: 800, brakeFront: 640, regen: 60,
    rear: { spring: 15000, rise: 1, squash: 900, rebound: 1400, stop: 0.06, hub: 7, spin: 3.6 }, front: { spring: 11000, rise: 1, squash: 700, rebound: 1150, stop: 0.08, hub: 6, spin: 3, rake: 0.34 }, tyre: { spring: 70000, damper: 1200, bite: 9.5, loose: 5, shape: 1.55 }, tail: [-0.26, 0.167], fragile: [[0.2, 1.2], [0.74, 0.74], [0.1, 0.44]] }, { gas: 130, burst: 240, cover: 400 }),
});
BIKES.push({ // it runs badly until he has put it right: see RESTORE
  name: 'Barn Find', model: 'rusty', about: 'Old, rusty and cheap. Put it right part by part', whine: 0.62, cost: 250,
  maps: [{ name: 'As found', hp: 19, force: 1500, power: 14200, top: 64, cost: 0 }, { name: 'New carb', hp: 26, force: 1750, power: 19400, top: 74, cost: 800 }, { name: 'Hot cam', hp: 36, force: 2050, power: 26800, top: 86, cost: 4000 }, { name: 'Race engine', hp: 50, force: 2450, power: 37200, top: 98, cost: 14000 }],
  own: { bike: 108, inertia: 42, wheelbase: 1.367, wheelRadius: 0.323, cgAhead: 0.63, cgAbove: 0.58, drag: 0.4, rolling: 48, brakeRear: 1250, brakeFront: 1050, rear: { spring: 7800, rise: 1.1, squash: 900, rebound: 1500, stop: 0.11, hub: 15, spin: 7.5 }, front: { spring: 8200, rise: 0.8, squash: 760, rebound: 1350, stop: 0.14, hub: 12, spin: 5, rake: 0.48 }, tail: [-0.34, 0.373], fragile: [[0.3, 1.45], [0.95, 0.92], [0.05, 0.62]] },
});
BIKES.push({ // from the owner's own model of it: 85 kg, between the small Surron and the VARG, with the wheelie controller built in
  name: 'Surron Ultra Bee', model: 'bee', auto: true, stock: '#1a1b1e', about: 'All black. Auto wheelie controller built in, up to 62 hp', whine: 1.3, cost: 0,
  maps: [{ name: 'Stock', hp: 17, force: 1500, power: 12500, top: 66, cost: 0 }, { name: '84 volt', hp: 28, force: 1780, power: 21000, top: 82, cost: 1200 }, { name: 'Race motor', hp: 45, force: 2150, power: 33500, top: 98, cost: 6000 }, { name: 'Full build', hp: 62, force: 2550, power: 46000, top: 114, cost: 20000 }],
  own: { bike: 85, inertia: 37, grip: 1.34, wheelbase: 1.38, wheelRadius: 0.33, cgAhead: 0.62, cgAbove: 0.57, drag: 0.34, rolling: 32, brakeRear: 1400, brakeFront: 1350, regen: 90,
    rear: { spring: 7600, rise: 1.2, squash: 880, rebound: 1500, stop: 0.14, hub: 12, spin: 6 }, front: { spring: 8100, rise: 0.8, squash: 740, rebound: 1300, stop: 0.15, hub: 10, spin: 4.2, rake: 0.447 }, tail: [-0.2, 0.653], fragile: [[0.3, 1.42], [0.97, 0.9], [0.05, 0.62]] },
});
export const RESTORE = [['Wheels', 'New tires, straight spokes. More grip', 300], ['Frame', 'Blasted, painted, new shocks', 500], ['Engine', 'Rebuilt. Most of the power comes back', 900], ['Tank', 'Dents out, fresh paint', 350], ['Seat', 'New foam and leather', 200], ['Exhaust', 'No holes, real chrome', 400]];
// How much of itself a half restored one is.
export const shape = have => ({ power: 0.62 + 0.02 * have.length + (have.includes(2) ? 0.2 : 0) + (have.includes(5) ? 0.06 : 0), top: 0.78 + 0.22 * have.length / 6, grip: have.includes(0) ? 1 : 0.84, damp: have.includes(1) ? 1 : 0.68 });
export const COLORS = [
  { name: 'White', hex: '#eceae6', cost: 0 },
  { name: 'Grey', hex: '#59615f', cost: 0 },
  { name: 'Red', hex: '#c81f27', cost: 800 },
  { name: 'Volt', hex: '#c3ea2c', cost: 2500 },
  { name: 'Sky', hex: '#3f9fe0', cost: 2500 },
  { name: 'Black', hex: '#1a1b1d', cost: 600 },
  { name: 'Orange', hex: '#f0641e', cost: 1200 },
  { name: 'Purple', hex: '#6a33c4', cost: 1800 },
  { name: 'Chrome', hex: '#dfe3e8', cost: 9000 },
  { name: 'Gold', hex: '#d9a62e', cost: 16000 },
  { name: 'Hot pink', hex: '#ff2f92', cost: 1800 },
  { name: 'Mint', hex: '#8fe3c0', cost: 1500 },
  { name: 'Navy', hex: '#16264f', cost: 1200 },
  { name: 'Army', hex: '#55603a', cost: 1200 },
  { name: 'Burgundy', hex: '#5e1020', cost: 1500 },
  { name: 'Sand', hex: '#c7ab7c', cost: 1000 },
  { name: 'Teal', hex: '#0f8f93', cost: 1500 },
  { name: 'Copper', hex: '#b5683a', cost: 9000 },
];
export const metric = { on: false }; // kilometres instead of miles
export const mph = v => Math.round(v / 3 * (metric.on ? 3.6 : 2.237)), per = () => metric.on ? 'km/h' : 'mph';
export const miles = v => metric.on ? `${(v / 3000).toFixed(1)} km` : `${(v / 3 / 1609.34).toFixed(1)} mi`;

// On Steam (steam/) these three have names of their own.
if (globalThis.desktop) for (const [model, name] of [['surron', 'Wisp'], ['macfox', 'Stoop X'], ['super73', 'Boardwalk'], ['bee', 'Wisp Ultra']]) BIKES.find(b => b.model === model).name = name;
// What the ways to play are called (games.js, which is only fetched when it is needed).
export const GAME_NAMES = { bowling: 'Bike bowling', slalom: 'Slalom', cars: 'Car jump', lights: 'Red light, green light', memory: 'Trick memory', speed: 'Perfect speed', balloons: 'Balloon pop', coins: 'Coin rush', coffee: 'Hot coffee', stoppie: 'Longest stoppie', chase: 'Police chase', cop: 'Be the cop', manhattan: 'Outrun the cops in Manhattan', rideout: 'Bike life rideout', bike: 'Game of BIKE', drag: 'Drag race', moto: 'Motocross', street: 'Street race', paris: 'Paris street race', tokyo: 'Tokyo street race', endless: 'Endless run', lava: 'The floor is lava', hill: 'Hill climb', snow: 'Avalanche', zombies: 'Zombie night', bridge: 'Wheelie the Brooklyn Bridge', taxi: 'Taxi', food: 'Food run in Tokyo', show: 'Stunt show' };
