// The places that were built for the game, each as a list of pieces (arena.js) and what is to be seen there (stage.js). No graphics in here.
// Lengths are in units, three to a metre. North is -z, and the middle of a place is 0, 0.
import { piece, rail } from './arena.js';

const PI = Math.PI, TAU = PI * 2, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dice = n => () => (n = n * 16807 % 2147483647) / 2147483647;
const noise = (x, z) => { const h = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(x), j = Math.floor(z), u = ease(0, 1, x - i), v = ease(0, 1, z - j); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
const rough = (x, z) => noise(x, z) * 0.6 + noise(x * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, z * 4.3) * 0.12;

// Puts a place together.
function kit(seed = 7) {
  const s = { pieces: [], posts: [], rails: [], lamps: [], crowd: [], signs: [], trees: [], cars: [], half: [400, 400], start: { x: 0, z: 200, yaw: 0 } }, r = dice(seed);
  const add = (t, x, z, o) => { const p = piece(t, x, z, o); s.pieces.push(p); return p; };
  return Object.assign(s, {
    random: (a = 0, b = 1) => a + (b - a) * r(), add,
    box: (x, z, W, L, H, o) => add('box', x, z, { W, L, H, ...o }),
    bank: (x, z, W, L, H, o) => add('bank', x, z, { W, L, H, ...o }),
    curve: (x, z, W, L, H, o) => add('curve', x, z, { W, L, H, ...o }),
    hump: (x, z, W, L, H, o) => add('hump', x, z, { W, L, H, ...o }),
    ramp: (x, z, name, yaw = 0, o) => add('ramp', x, z, { name, yaw, ...o }),
    stairs: (x, z, W, L, H, o) => add('stairs', x, z, { W, L, H, set: 'concrete', ...o }),
    rail: (x0, y0, z0, x1, y1, z1, o) => s.rails.push(rail(x0, y0, z0, x1, y1, z1, o)),
    post: (x, z, r_, tall, what, o) => s.posts.push({ x, z, r: r_, tall, what, ...o }),
    lamp: (x, y, z, color = '#ffe2b0', size = 9) => s.lamps.push([x, y, z, color, size]),
    people: (x, z, yaw = 0, act = 'stand', y = 0) => s.crowd.push({ x, y, z, yaw, act }),
    walls: (h, o) => { const [a, b] = s.half; for (const [x, z, W, L] of [[-a - 6, 0, 12, b * 2 + 24], [a + 6, 0, 12, b * 2 + 24], [0, -b - 6, a * 2 + 24, 12], [0, b + 6, a * 2 + 24, 12]]) add('box', x, z, { W, L, H: h, ...o }); },
  });
}

// ---- A park he puts together himself: squares of 30 units, each with a piece and which way it faces.
export const PARK = { n: 12, cell: 30, blank: '.0'.repeat(144) };
export const BITS = [
  ['.', 'Nothing'], ['k', 'Kicker'], ['b', 'Big ramp'], ['m', 'Mega ramp'], ['q', 'Quarter pipe'], ['f', 'Fun box'], ['s', 'Stairs and rail'], ['r', 'Rail'], ['l', 'Ledge'], ['h', 'Hump'], ['p', 'Platform'], ['n', 'Bank'], ['w', 'Wall'], ['c', 'Container'], ['x', 'Crowd'],
];
const grid = rows => rows.join(' ').trim().split(/\s+/).map(c => c === '.' ? '.0' : c).join('');
export const PARKS = [
  ['Street plaza', grid([
    'x2 q0 q0 q0 q0 . . q0 q0 q0 q0 x2', '. . . . . f0 f0 . . . . .', 'w1 . r0 . . . . . . l0 . x3', 'w1 . r0 . h0 . . k0 . l0 . x3', '. . . . . s2 s2 . . . . .', 'x1 f0 . l0 . p0 p0 . r0 . f0 .',
    'x1 . . l0 . p0 p0 . r0 . . .', '. . . . . s0 s0 . . . . w3', '. k0 . n0 . . . . n0 . b0 w3', '. . . p0 . r1 r1 . p0 . . .', 'c0 . . n2 . . . . n2 . . c0', 'c0 q2 q2 . . . . . . q2 q2 c0'])],
  ['Big air', grid([
    'x2 x2 . . x2 x2 x2 x2 . . x2 x2', '. q0 q0 . . . . . . q0 q0 .', '. . . . . f0 f0 . . . . .', '. . k2 . . . . . . k2 . .', 'x1 . . . h0 . . h0 . . . x3', 'x1 . n2 . . . . . . n2 . x3',
    'x1 . p0 . . m0 . . . p0 . x3', 'x1 . n0 . . . . . . n0 . x3', '. . . . l0 . . l0 . . . .', '. . b0 . l0 . . l0 . b0 . .', '. . . . . . k0 . . . . .', '. q2 q2 . . . . . . q2 q2 .'])],
  ['Rail yard', grid([
    '. q0 q0 . q0 q0 q0 q0 . q0 q0 .', 'x1 . . . . . . . . . . x3', 'c0 r0 . l0 . r0 . l0 . r0 . c0', 'c0 r0 . l0 . r0 . l0 . r0 . c0', '. r0 . l0 . r0 . l0 . r0 . .', '. . . . . . . . . . . .',
    'w1 . s0 . . h0 h0 . . s0 . w3', 'w1 . p0 . . . . . . p0 . w3', '. . s2 . . f0 f0 . . s2 . .', 'c0 l0 . r0 . . . . r0 . l0 c0', 'c0 l0 . r0 . k0 . . r0 . l0 c0', '. . . . . . . . . . . .'])],
];
export const parkOk = s => typeof s === 'string' && s.length === 288 && s.match(/../g).every(c => BITS.some(b => b[0] === c[0]) && /[0-3]/.test(c[1]));
function park(code) {
  const s = kit(3), { n, cell } = PARK, all = (parkOk(code) ? code : PARKS[0][1]).match(/../g), size = n * cell / 2;
  s.half = [size + 60, size + 110]; s.start = { x: 0, z: size + 80, yaw: 0 };
  all.forEach((c, k) => {
    const i = k % n, j = Math.floor(k / n), x = (i + 0.5) * cell - size, z = (j + 0.5) * cell - size, t = c[0], yaw = -c[1] * PI / 2, sin = Math.sin(yaw), cos = Math.cos(yaw), C = cell;
    const go = (u, w) => [x - sin * u + cos * w, z - cos * u - sin * w]; // u forward, w to the right
    if (t === 'k') s.ramp(x, z, 'kicker', yaw);
    if (t === 'b') s.ramp(x, z, 'big', yaw);
    if (t === 'm') s.ramp(x, z, 'mega', yaw);
    if (t === 'q') { s.curve(...go(-3, 0), C, 24, 11, { yaw, set: 'wood' }); s.box(...go(12, 0), C, 6, 11, { yaw, set: 'wood' }); const a = go(9, -C / 2), b = go(9, C / 2); s.rail(a[0], 11.2, a[1], b[0], 11.2, b[1]); }
    if (t === 'f') { s.bank(...go(-10, 0), 22, 10, 4, { yaw, set: 'wood' }); s.box(x, z, 22, 10, 4, { yaw, set: 'wood' }); s.bank(...go(10, 0), 22, 10, 4, { yaw: yaw + PI, set: 'wood' }); const a = go(-15, 0), b = go(15, 0); s.rail(a[0], 5.6, a[1], b[0], 5.6, b[1]); }
    if (t === 's') { s.stairs(x, z, C, C, 6, { yaw }); const a = go(-15, 0), b = go(15, 0); s.rail(a[0], 2.4, a[1], b[0], 8.4, b[1]); }
    if (t === 'p') s.box(x, z, C, C, 6, { yaw });
    if (t === 'n') s.bank(x, z, C, C, 6, { yaw });
    if (t === 'r') { const a = go(-15, 0), b = go(15, 0); s.rail(a[0], 1.9, a[1], b[0], 1.9, b[1]); }
    if (t === 'l') { s.box(x, z, 5, C, 1.7, { yaw, set: 'stone' }); for (const w of [-2.4, 2.4]) { const a = go(-15, w), b = go(15, w); s.rail(a[0], 1.7, a[1], b[0], 1.7, b[1], { flat: true }); } }
    if (t === 'h') s.hump(x, z, C, C, 5, { yaw, set: 'concrete' });
    if (t === 'w') s.box(x, z, 4, C, 20, { yaw: yaw + PI / 2, set: 'brick', color: '#b9745a', ride: true });
    if (t === 'c') s.box(x, z, 9, C, 9.5, { yaw, set: 'metal', color: ['#a5402c', '#2c5d8a', '#3f7a4a', '#c08a2a'][k % 4] });
    if (t === 'x') for (let m = 0; m < 9; m++) s.people(x + s.random(-12, 12), z + s.random(-12, 12), yaw, ['film', 'cheer', 'stand'][m % 3]);
  });
  for (const a of [-1, 1]) for (const b of [-0.6, 0, 0.6]) { s.post(a * (size + 48), b * size, 0.8, 40); s.lamp(a * (size + 46), 38, b * size, '#fff1d6', 12); }
  return Object.assign(s, { floor: { set: 'concrete', color: '#93928e' }, fence: 9, around: 'city' });
}

// ---- Motocross: a dirt track in a full stadium.
const LAP = [[-150, 250], [-150, 120], [-150, -40], [-150, -200], [-110, -270], [-50, -270], [-20, -210], [-20, -60], [-20, 90], [10, 160], [55, 160], [85, 90], [85, -60], [90, -190], [130, -260], [185, -230], [195, -100], [195, 60], [195, 210], [150, 290], [40, 300], [-80, 300]];
function stadium() {
  const s = kit(5); s.half = [330, 420]; s.start = { x: -150, z: 235, yaw: 0 }; s.route = LAP; s.fans = []; s.bright = 5; s.flood = 5;
  const near = (x, z) => { let d = 1e9; for (let i = 0; i < LAP.length; i++) { const a = LAP[i], b = LAP[(i + 1) % LAP.length], dx = b[0] - a[0], dz = b[1] - a[1], q = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); d = Math.min(d, Math.hypot(x - a[0] - dx * q, z - a[1] - dz * q)); } return d; };
  s.land = (x, z) => { const d = near(x, z); return ease(18, 30, d) * 2.2 + (d < 26 ? Math.sin(z * 0.11) * 0.25 : rough(x / 40, z / 40) * 2); };
  s.firm = 0.55; s.tint = (x, z, h) => near(x, z) < 20 ? '#7a4f30' : '#94653f';
  s.ramp(-150, 90, 'kicker'); s.ramp(195, -60, 'big', PI); s.ramp(-20, -120, 'table', PI);
  for (let i = 0; i < 6; i++) s.hump(85, 110 - i * 26, 30, 26, 3.4, { set: 'dirt' });
  for (let i = 0; i < 3; i++) s.hump(-150, -60 - i * 44, 30, 40, 5.5, { set: 'dirt' });
  for (const [x, z, W, L, yaw] of [[-318, 0, 90, 800, PI / 2], [318, 0, 90, 800, -PI / 2], [0, -408, 560, 60, 0], [0, 408, 560, 60, PI]]) {
    const side = Math.abs(yaw) === PI / 2;
    for (let k = 0; k < 5; k++) { // rows of seats going up
      const out = 14 * k, bx = side ? x - Math.sign(-x) * out : x, bz = side ? z : z - Math.sign(-z) * out;
      s.box(side ? Math.sign(x) * (262 + k * 14) : 0, side ? 0 : Math.sign(z) * (372 + k * 14), side ? 14 : 540, side ? 760 : 14, 9 + k * 6, { set: 'concrete', color: '#8d8f94' });
      const n = side ? 126 : 90; for (let i = 0; i < n; i++) if (s.random() < 0.86) s.fans.push([side ? Math.sign(x) * (262 + k * 14) + s.random(-3, 1) : (i - n / 2) * 5.9 + s.random(-1, 1), 9 + k * 6, side ? (i - n / 2) * 5.9 + s.random(-1, 1) : Math.sign(z) * (372 + k * 14), side ? Math.sign(x) * PI / 2 : z < 0 ? PI : 0]);
    }
  }
  for (const a of [-1, 1]) { s.box(a * 300, 0, 96, 800, 3, { y: 62, thick: 3, set: 'metal', color: '#33363c' }); for (let z = -360; z <= 360; z += 120) s.post(a * 338, z, 2, 62, 'Into a pillar'); for (let z = -340; z <= 340; z += 85) s.lamp(a * 254, 61, z, '#fff6e4', 15); for (const z of [-240, -80, 80, 240]) s.signs.push({ x: a * 254.6, y: 5.2, z, w: 150, h: 6, yaw: a * PI / 2, text: ['VOLTLINE TIRES', 'REARBOUND', 'NITE COLA', 'GRIPHOUSE'][(z + 240) / 160], back: ['#b3261e', '#101216', '#1c4f8f', '#e0a31a'][(z + 240) / 160], color: '#ffffff', lit: true }); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { s.post(a * 250, b * 360, 1.6, 110); for (let i = 0; i < 6; i++) s.lamp(a * 250 + (i % 3 - 1) * 5, 104 + (i / 3 | 0) * 5, b * 360, '#ffffff', 22); }
  s.signs.push({ x: 0, y: 55, z: -452, w: 150, h: 42, yaw: PI, text: 'REARBOUND ARENA', back: '#101216', color: '#ffffff', lit: true });
  return Object.assign(s, { floor: { set: 'dirt', color: '#8a5c38', cell: 7 }, show: 'fireworks', around: 'city' });
}

// ---- Rooftops with gaps to jump.
function roofs() {
  const s = kit(21), COLS = 4, ROWS = 7, W = 120, L = 200, GAP = 34; s.half = [COLS * 80 + 60, 860];
  const tall = []; for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) tall[j * COLS + i] = 150 - j * 4 + Math.round(s.random(-1, 1)) * 3;
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
    const x = (i - (COLS - 1) / 2) * (W + GAP), z = 690 - j * (L + GAP), H = tall[j * COLS + i], c = ['#9a6a52', '#8a8c92', '#b7a890', '#6d7078', '#a78468'][(i * 3 + j) % 5];
    s.box(x, z, W, L, H, { set: 'building', color: c, roof: '#54565b' });
    if (j < ROWS - 1) for (const a of [-28, 28]) s.curve(x + a, z - L / 2 + 9, 18, 18, 5.2, { y: H, set: 'wood' });
    if (j) for (const a of [-28, 28]) s.curve(x + a, z + L / 2 - 9, 18, 18, 5.2, { y: H, yaw: PI, set: 'wood' });
    if (i < COLS - 1 && (i + j) % 2 === 0) { const other = tall[j * COLS + i + 1]; s.box(x + (W + GAP) / 2, z, GAP + 8, 9, 1.2, { y: Math.max(H, other) - 0.6, thick: 1.2, set: 'metal', color: '#7b7f86' }); if (H !== other) { const low = H < other, d = Math.abs(H - other); s.bank(x + (low ? W / 2 - 12 : W / 2 + GAP + 12), z, 10, 20, d + 0.6, { y: Math.min(H, other), yaw: low ? -PI / 2 : PI / 2, set: 'metal', color: '#7b7f86' }); } }
    const q = (i + j * 2) % 4; // what stands on it
    if (q === 0) s.box(x - 44, z + 10, 18, 26, 14, { y: H, set: 'metal', color: '#9aa0a6' });
    if (q === 1) { s.box(x + 46, z - 20, 16, 16, 20, { y: H, set: 'brick', color: '#a0644c' }); s.rail(x - 46, H + 1.9, z + 60, x - 46, H + 1.9, z - 60); }
    if (q === 2) { s.posts.push({ x: x - 42, z: z - 30, r: 8, y: H, tall: 26, what: 'Into a water tank', tank: true }); s.rail(x + 44, H + 1.9, z + 60, x + 44, H + 1.9, z - 60); }
    if (q === 3) for (let k = 0; k < 3; k++) s.box(x + 46, z + 50 - k * 34, 10, 14, 6, { y: H, set: 'metal', color: '#b8bcc0' });
    s.lamp(x - W / 2 + 3, H + 7, z - L / 2 + 3, '#ffb46a', 7); if (s.random() < 0.6) s.people(x + s.random(-15, 15), z + s.random(-30, 60), s.random(0, TAU), 'film', H);
  }
  s.start = { x: -(W + GAP) / 2 + 28, z: 750, yaw: 0, y: tall[1] };
  s.deadly = (x, y) => y < 90 && 'Off the roof';
  return Object.assign(s, { floor: { set: 'asphalt', color: '#3b3d41' }, around: 'city' });
}

// ---- Under the city: two lines, their platforms, and trains that don't stop for him.
function subway() {
  const s = kit(9), LONG = 900; s.half = [130, LONG + 120]; s.start = { x: 20, z: 780, yaw: 0 };
  const C = '#a9a79e';
  s.walls(34, { set: 'tile', color: '#d9d6c8' }); s.box(0, 0, 290, LONG * 2 + 260, 4, { y: 34, thick: 4, set: 'concrete', color: '#5d5e60' });
  for (let z = -LONG + 30; z < LONG; z += 30) { s.post(0, z, 1.4, 34, 'Into a pillar'); }
  for (let k = -2; k <= 2; k++) { // stations
    const z = k * 360;
    for (const a of [-1, 1]) { const x = a * 42; s.box(x, z, 30, 190, 3.6, { set: 'tile', color: '#c9c4b2' }); for (const e of [-1, 1]) s.bank(x, z + e * 107, 30, 24, 3.6, { yaw: e > 0 ? 0 : PI, set: 'concrete', color: C });
      s.rail(x - a * 14.6, 3.6, z + 94, x - a * 14.6, 3.6, z - 94, { flat: true }); s.box(x, z, 5, 26, 1.5, { y: 3.6, set: 'wood', color: '#8a5a34' }); s.rail(x, 5.3, z + 13, x, 5.3, z - 13, { flat: true });
      for (let i = 0; i < 8; i++) s.people(x + a * s.random(3, 12), z + s.random(-85, 85), a * PI / 2, ['stand', 'film', 'walk'][i % 3], 3.6);
      s.signs.push({ x: a * 129.4, y: 17, z, w: 60, h: 9, yaw: a * PI / 2, text: ['HARBOR ST', 'NEON SQ', 'CENTRAL', 'OLD MILL', 'THE YARDS'][k + 2], back: '#14161a', color: '#fff', lit: true }); }
  }
  // The trains: on the outside of each platform.
  for (const a of [-1, 1]) for (let n = 0; n < 2; n++) s.add('box', a * 84, 0, { W: 19, L: 250, H: 21, set: 'train', color: a > 0 ? '#c9cdd2' : '#b8bcc2', train: true, what: 'Into a train', move: t => [0, 0, a * (((t * 62 + n * 1400) % 2800) - 1400)] });
  for (let z = -LONG; z <= LONG; z += 60) for (const a of [-1, 1]) { s.lamp(a * 42, 32, z, '#fff3dc', 10); s.lamp(a * 118, 20, z + 30, '#8fd0ff', 5); }
  for (const z of [-540, 180, 540]) s.curve(18, z, 14, 24, 5, { set: 'wood' });
  for (const z of [-180, 540]) s.curve(-18, z, 14, 24, 5, { yaw: PI, set: 'wood' });
  return Object.assign(s, { floor: { set: 'concrete', color: '#77767a' }, tracks: [84, -84], dark: true });
}

// ---- A shopping centre that closed twenty years ago.
function mall() {
  const s = kit(31); s.half = [170, 420]; s.start = { x: 0, z: 370, yaw: 0 };
  const UP = 17; s.walls(52, { set: 'plaster', color: '#b9b4a4' });
  const names = ['CANDY BOX', 'SNEAKER LAB', 'RECORD HUT', 'PHOTO 1HR', 'TOY TOWN', 'PET PALACE', 'JEANS & CO', 'ARCADIA', 'BURGER JOY', 'CINEMA 6', 'SUN TAN', 'GAME DEN', 'FLOWERS', 'VIDEO MAX'];
  for (const a of [-1, 1]) for (let k = 0; k < 7; k++) { const z = 330 - k * 110, n = (k * 2 + (a > 0 ? 1 : 0)) % names.length;
    for (const y of [0, UP]) { s.box(a * 150, z, 44, 104, UP - 1, { y, set: 'plaster', color: ['#8f8a7c', '#a39c8a', '#857f74'][k % 3] }); s.signs.push({ x: a * 127.6, y: y + 11.5, z, w: 56, h: 6, yaw: a * PI / 2, text: names[(n + (y ? 5 : 0)) % 14], back: '#2a2b2d', color: ['#e84a6a', '#57c7e8', '#f2c14a', '#b9e85a'][(k + (y ? 1 : 0)) % 4], lit: s.random() < 0.35 }); s.box(a * 127.9, z, 0.5, 74, 9, { y, set: 'shutter', color: '#6f7478' }); } }
  for (const a of [-1, 1]) { s.box(a * 108, 0, 40, 800, 1.4, { y: UP - 1.4, thick: 1.4, set: 'tile', color: '#cfc8b4' }); s.rail(a * 88.4, UP + 3.2, 390, a * 88.4, UP + 3.2, -390); s.box(a * 88.3, 0, 0.5, 780, 3.1, { y: UP, set: 'glass', color: '#9fb6b4', soft: true });
    for (const e of [-1, 1]) s.stairs(a * 66, e * 190, 16, 54, UP, { yaw: -a * PI / 2 * 0 + (e > 0 ? 0 : PI), set: 'metal', color: '#77797c' }); }
  for (const a of [-1, 1]) for (const e of [-1, 1]) s.box(a * 72, e * (190 - 27 - 9), 40, 18, 1.4, { y: UP - 1.4, thick: 1.4, set: 'tile', color: '#cfc8b4' });
  s.add('hump', 0, 0, { W: 60, L: 60, H: 6, set: 'stone', color: '#9a978c' }); s.post(0, 0, 4, 18, 'Into the fountain');
  for (const z of [290, -290]) { s.box(40, z, 16, 24, 3, { set: 'wood', color: '#9b744e' }); s.rail(32, 3, z + 12, 32, 3, z - 12, { flat: true }); s.rail(48, 3, z + 12, 48, 3, z - 12, { flat: true }); }
  s.ramp(0, 200, 'kicker'); s.ramp(0, -200, 'kicker', PI); s.curve(0, -405, 160, 24, 12, { set: 'wood' });
  for (let k = -4; k <= 4; k++) for (const a of [-1, 1]) if ((k * 7 + a) % 3) s.box(a * 82, k * 92, 158, 90, 2, { y: 52, thick: 2, set: 'plaster', color: '#a5a092' });
  for (let i = 0; i < 46; i++) { const x = s.random(-80, 80), z = s.random(-380, 360); if (Math.abs(x) > 16) s.trees.push([x, z, s.random(0.25, 0.7), 'weed']); }
  for (let k = -5; k <= 5; k++) s.lamp(k % 2 ? 60 : -60, 48, k * 70, k % 3 ? '#cfe6ff' : '#ffd9a0', 8);
  return Object.assign(s, { floor: { set: 'tile', color: '#bdb6a2' }, dark: true });
}

// ---- The moon.
function moon() {
  const s = kit(77), dents = []; s.half = [1500, 1500]; s.start = { x: 0, z: 240, yaw: 0 };
  for (let i = 0; i < 90; i++) { const x = s.random(-1450, 1450), z = s.random(-1450, 1450), r = s.random(22, 60) * (i % 11 ? 1 : 3.2); if (Math.hypot(x, z - 180) > r + 110) dents.push([x, z, r]); }
  s.land = (x, z) => { let h = rough(x / 260, z / 260) * 46 + rough(x / 40, z / 40) * 2.4; for (const [cx, cz, r] of dents) { const q = Math.hypot(x - cx, z - cz) / r; if (q < 1.7) h += q < 1 ? r * 0.2 * (q * q * 1.25 - 1) : r * 0.05 * (1 - ease(1, 1.7, q)); } return h * ease(50, 190, Math.hypot(x, z - 160)) + 2; };
  s.firm = 0.35;
  const flat = (x, z) => s.land(x, z);
  for (let i = 0; i < 60; i++) { const x = s.random(-1400, 1400), z = s.random(-1400, 1400), r = s.random(1.5, 6); if (Math.hypot(x, z - 160) > 150) s.posts.push({ x, z, r, tall: r * 1.3, what: 'Hit a rock', rock: true, y: flat(x, z) }); }
  s.ramp(0, 60, 'kicker', 0, { y: 2 }); s.ramp(-70, 60, 'big', 0, { y: 2 });
  return Object.assign(s, { floor: { set: 'moon', color: '#a7a5a0', cell: 12 }, air: 0.17, sky: 'space', show: 'moon' });
}

// ---- A mountain in deep snow. Something may come down behind him.
function snow() {
  const s = kit(13); s.half = [340, 2600]; s.start = { x: 0, z: 2480, yaw: 0 };
  const line = z => Math.sin(z * 0.0042) * 120 + Math.sin(z * 0.0011 + 1) * 80; s.line = line;
  s.land = (x, z) => { const d = Math.abs(x - line(z)); return (z + 2600) * 0.2 + Math.sin(z * 0.018) * 7 + ease(60, 260, d) * 60 + rough(x / 60, z / 60) * 7 * ease(30, 120, d); };
  s.firm = 0.45;
  for (let i = 0; i < 620; i++) { const z = s.random(-2560, 2420), x = s.random(-330, 330); if (Math.abs(x - line(z)) < 46) continue; const r = s.random(0.7, 1.4); s.trees.push([x, z, r, 'pine']); s.post(x, z, r, 40 * r, 'Hit a pine'); }
  for (const z of [2050, 1500, 900, 300, -300, -900, -1500]) { const x = line(z); s.add('ramp', x, z, { name: z % 600 ? 'kicker' : 'table', yaw: Math.atan2(line(z + 1) - line(z - 1), 2) * 1, y: s.land(x, z + 12) - 2 }); }
  for (let i = 0; i < 9; i++) s.hump(line(-1900 - i * 30), -1900 - i * 30, 40, 30, 3.5, { y: s.land(line(-1900 - i * 30), -1900 - i * 30) - 2, set: 'snow' });
  s.box(120, -2480, 80, 50, 26, { y: s.land(120, -2480) - 4, set: 'wood', color: '#7a4e30' }); for (let i = 0; i < 20; i++) { const x = s.random(-90, 70), z = s.random(-2540, -2470); s.people(x, z, PI, i % 2 ? 'cheer' : 'film', s.land(x, z)); }
  return Object.assign(s, { floor: { set: 'snow', color: '#eef3fa', cell: 14 }, show: 'snow' });
}

// ---- A giant's bedroom: he is the size of a toy.
function bedroom() {
  const s = kit(41); s.half = [430, 540]; s.start = { x: 60, z: 420, yaw: 0 };
  s.walls(460, { set: 'paper', color: '#8fb0cf' });
  s.box(-280, -220, 260, 560, 62, { set: 'fabric', color: '#3f6fb0' }); s.box(-280, -505, 270, 18, 150, { set: 'wood', color: '#8a5c36' }); s.hump(-280, -440, 170, 90, 24, { y: 62, set: 'fabric', color: '#f1efe8' });
  s.bank(-100, -60, 60, 190, 62, { yaw: PI / 2, set: 'book', color: '#b33a34' }); s.bank(-280, 155, 70, 190, 62, { set: 'book', color: '#2f7a58' });
  s.box(290, -390, 260, 150, 12, { y: 176, thick: 12, set: 'wood', color: '#a87245' }); for (const x of [174, 406]) for (const z of [-452, -330]) s.post(x, z, 6, 176, 'Into the desk'); // the desk
  s.bank(128, -390, 60, 320, 188, { yaw: -PI / 2 * 1, x: 0, set: 'book', color: '#d9a23a' }); s.pieces.pop();
  for (let k = 0; k < 9; k++) s.box(60 + k * 34, 120 - (k % 2) * 90, 26, 26, 14 + (k % 3) * 12, { set: 'plastic', color: ['#d8342c', '#f2c21e', '#2f6fd0', '#2f9a4a'][k % 4], studs: true });
  s.ramp(60, 260, 'kicker'); s.ramp(-40, 300, 'big'); s.ramp(200, -40, 'table', PI);
  s.rail(-20, 3.4, 60, 90, 3.4, -130, { r: 3.2, color: '#f0b429', pencil: true }); s.rail(250, 3.4, 240, 250, 3.4, 60, { r: 3.2, color: '#d8433a', pencil: true });
  s.hump(300, 330, 190, 190, 7, { set: 'fabric', color: '#c96f4a' });
  for (const [x, z, r, c] of [[180, 360, 26, '#e2483d'], [330, 160, 18, '#4f9bd8'], [-30, -330, 22, '#f0c030']]) s.posts.push({ x, z, r, tall: r * 2, what: 'Into a ball', ball: c });
  s.curve(-180, 380, 90, 60, 26, { yaw: PI / 2, set: 'book', color: '#6a4a9a' });
  s.signs.push({ x: 120, y: 260, z: -539, w: 190, h: 190, yaw: PI, window: true }); s.signs.push({ x: -140, y: 250, z: -539, w: 110, h: 150, yaw: PI, text: 'RIDE', back: '#16181c', color: '#e8432e' });
  s.lamp(290, 300, -390, '#ffdca0', 60);
  return Object.assign(s, { floor: { set: 'wood', color: '#b98a5c', scale: 9 }, sky: 'room' });
}

// ---- An island with a volcano on it.
function volcano() {
  const s = kit(61), R = 620; s.half = [760, 760]; s.start = { x: 0, z: 560, yaw: 0 };
  const streams = [0.7, 2.5, 4.4], near = (x, z) => { const a = Math.atan2(x, z), r = Math.hypot(x, z); let d = 1e9; for (const t of streams) { const way = t + Math.sin(r * 0.016) * 0.16, off = Math.atan2(Math.sin(a - way), Math.cos(a - way)) * r; if (Math.cos(a - way) > 0) d = Math.min(d, Math.abs(off)); } return d; };
  s.land = (x, z) => { const r = Math.hypot(x, z), cone = r < 90 ? 168 - ease(86, 40, r) * 40 : 168 * (1 - ease(90, 520, r)) ** 1.25, shore = ease(R + 90, R - 20, r) * 9 - 6, bed = r > 92 && r < R - 40 ? -3.4 * (1 - ease(9, 15, near(x, z))) : 0; return cone + shore + rough(x / 50, z / 50) * 9 * ease(60, 200, Math.hypot(x, z - 560)) * ease(R, R - 120, r) + bed; };
  s.firm = (x, z) => Math.hypot(x, z) > R - 90 ? 0.25 : 0.7;
  const hot = (x, z) => { const r = Math.hypot(x, z); return r < 62 || r > 92 && r < R - 45 && near(x, z) < 8; }; s.hot = hot;
  s.deadly = (x, y, z) => hot(x, z) && y < s.land(x, z) + 1.2 ? 'Into the lava' : Math.hypot(x, z) > R + 60 && y < 1 && 'Into the sea';
  s.tint = (x, z, h) => hot(x, z) ? '#ff5a14' : Math.hypot(x, z) > R - 70 ? '#4b4644' : h > 120 ? '#3a2a26' : near(x, z) < 20 ? '#2c2322' : '#4a3f3a';
  for (const t of streams) for (const r of [180, 300, 430]) { const a = t + Math.sin(r * 0.016) * 0.16, x = Math.sin(a) * r, z = Math.cos(a) * r; s.box(x, z, 46, 16, 3, { y: s.land(x, z) + 2.6, yaw: a, thick: 3, set: 'rock', color: '#5a504a' }); }
  for (const [a, r] of [[0.1, 430], [1.6, 400], [3.4, 420], [5.3, 400], [0, 250], [3.1, 260]]) { const x = Math.sin(a) * r, z = Math.cos(a) * r; s.add('ramp', x, z, { name: r > 300 ? 'kicker' : 'big', yaw: a, y: s.land(Math.sin(a) * (r + (r > 300 ? 14 : 20)), Math.cos(a) * (r + (r > 300 ? 14 : 20))) - 0.3 }); }
  for (let i = 0; i < 90; i++) { const a = s.random(0, TAU), r = s.random(150, 560), x = Math.sin(a) * r, z = Math.cos(a) * r, q = s.random(2, 6); if (near(x, z) < 24 || Math.hypot(x, z - 560) < 90 || Math.abs(x) < 20) continue; if (r > 480) { s.trees.push([x, z, 1, 'palm']); s.post(x, z, 1, 30, 'Hit a palm'); } else s.posts.push({ x, z, r: q, tall: q * 1.4, what: 'Hit a rock', rock: true, y: s.land(x, z) }); }
  return Object.assign(s, { floor: { set: 'rock', color: '#4a3f3a', cell: 10 }, lava: hot, water: -1, show: 'volcano' });
}

// ---- A building site: girders, hoists that go up and down, a crane.
function site() {
  const s = kit(53); s.half = [300, 380]; s.start = { x: 0, z: 330, yaw: 0 };
  s.firm = (x, z) => Math.abs(x) < 22 ? 0.9 : 0.5; s.land = (x, z) => rough(x / 30, z / 30) * 1.6 * ease(20, 60, Math.abs(x));
  const F = '#8e8f92';
  for (const [x, z, n] of [[-150, 60, 3], [150, -60, 4]]) for (let k = 1; k <= n; k++) { // floors on pillars
    s.box(x, z, 150, 190, 2.4, { y: k * 27 - 2.4, thick: 2.4, set: 'concrete', color: F }); if (k === 1) for (const a of [-66, 0, 66]) for (const b of [-86, 0, 86]) s.post(x + a, z + b, 2.2, n * 27, 'Into a pillar');
    s.rail(x - 74, k * 27 + 0.3, z + 94, x - 74, k * 27 + 0.3, z - 94, { flat: true }); s.rail(x + 74, k * 27 + 0.3, z + 94, x + 74, k * 27 + 0.3, z - 94, { flat: true });
    s.ramp(x + 40, z - 60, 'kicker', 0, { y: k * 27 });
  }
  s.bank(-150, 215, 24, 120, 27, { set: 'wood' }); s.bank(150, 95, 24, 120, 27, { set: 'wood' });
  for (const [x, z, top, lag] of [[-62, 20, 54, 0], [62, -60, 81, 3], [62, 20, 108, 6]]) s.add('box', x, z, { W: 24, L: 24, H: 1.6, thick: 1.6, set: 'metal', color: '#e0a81e', hoist: true, move: t => [0, (1 - Math.cos((t + lag) * 0.55)) / 2 * top, 0] }); // hoists
  s.add('box', 0, -60, { W: 20, L: 46, H: 1.6, y: 52, thick: 1.6, set: 'metal', color: '#e0a81e', hoist: true, move: t => [Math.sin(t * 0.4) * 48, 0, 0] });
  s.rail(-70, 27.4, -30, 76, 54.4, -30, { r: 0.9, color: '#b5442c' }); s.rail(-30, 2.2, 250, -30, 2.2, 90, { r: 0.9, color: '#b5442c' }); s.rail(30, 2.2, 90, 30, 2.2, -70, { r: 0.9, color: '#b5442c' });
  for (const [x, z, W, H] of [[-60, -220, 110, 20], [40, -290, 130, 26], [220, 200, 120, 18], [-230, -150, 90, 16]]) s.hump(x, z, W, W, H, { set: 'dirt' });
  s.ramp(0, 190, 'big'); for (let k = 0; k < 4; k++) s.box(250, 120 - k * 40, 9, 30, 9.5, { set: 'metal', color: ['#a5402c', '#2c5d8a', '#3f7a4a', '#c08a2a'][k], y: k % 2 ? 0 : 0 });
  s.post(-20, -130, 4, 210, 'Into the crane'); s.crane = [-20, -130, 210]; for (let i = 0; i < 14; i++) s.people(s.random(-60, 60), 300 + s.random(-20, 40), s.random(0, TAU), i % 3 ? 'stand' : 'film');
  for (const a of [-1, 1]) for (const z of [-250, 0, 250]) { s.post(a * 280, z, 1, 50); s.lamp(a * 278, 48, z, '#fff2d0', 14); }
  return Object.assign(s, { floor: { set: 'dirt', color: '#8b7356', cell: 10 }, fence: 10, around: 'city' });
}

// ---- One hill, steeper and steeper. How far up does he get?
function hill() {
  const s = kit(83); s.half = [150, 1500]; s.start = { x: 0, z: 1420, yaw: 0 };
  s.climb = z => { const t = clamp((1250 - z) / 2500, 0, 1); return t * t * 1150 + t * 150; };
  s.land = (x, z) => s.climb(z) + (z < 1250 ? (Math.sin(z * 0.09) * 0.9 + rough(x / 20, z / 20) * 3.4) * ease(1250, 900, z) : 0) + ease(60, 150, Math.abs(x)) * 40;
  s.firm = 0.55; s.tint = (x, z, h) => Math.abs(x) < 42 ? '#8a5f3c' : '#5d7a3a';
  for (let i = 0; i < 90; i++) { const a = i % 2 ? 1 : -1, x = a * s.random(66, 140), z = s.random(-1450, 1300), r = s.random(0.7, 1.3); s.trees.push([x, z, r, 'pine']); s.post(x, z, r, 40, 'Hit a pine'); }
  for (let k = 1; k <= 10; k++) { const z = 1250 - k * 240; for (const a of [-1, 1]) s.signs.push({ x: a * 48, y: s.land(a * 48, z) + 9, z, w: 20, h: 8, yaw: PI, text: `${k * 80} m`, back: k > 7 ? '#a8221c' : '#15171b', color: '#fff' }); for (let i = 0; i < 5; i++) { const a = i % 2 ? 1 : -1, x = a * s.random(50, 62), pz = z + s.random(-40, 40); s.people(x, pz, a * PI / 2, i % 3 ? 'cheer' : 'film', s.land(x, pz)); } }
  return Object.assign(s, { floor: { set: 'dirt', color: '#8a5f3c', cell: 9 } });
}

// ---- Home: his garage, and a house that grows as he levels up. o: { level, bikes, things }
export const ROOMS = [[0, 'Garage'], [3, 'Living room'], [6, 'Pool'], [10, 'Second floor'], [15, 'Ramp park'], [20, 'Rooftop deck'], [25, 'Gold gate']];
export const DECOR = [
  { id: 'lights', name: 'Neon lights', cost: 800 }, { id: 'sofa', name: 'Sofa and TV', cost: 1200 }, { id: 'tools', name: 'Tool wall', cost: 600 }, { id: 'flag', name: 'Crew flag', cost: 400 }, { id: 'arcade', name: 'Arcade machine', cost: 2500 },
  { id: 'rug', name: 'Racing rug', cost: 500 }, { id: 'speakers', name: 'Big speakers', cost: 1500 }, { id: 'trophy', name: 'Trophy shelf', cost: 900 }, { id: 'palm', name: 'Palm trees', cost: 700 }, { id: 'car', name: 'Parked sports car', cost: 9000 },
];
export const WALLS = [['White', '#e8e4da'], ['Charcoal', '#3a3c42'], ['Brick red', '#8a3a2c'], ['Navy', '#22385c'], ['Sand', '#c9ad80']], FLOORS = [['Grey tile', 'tile', '#4b4e55'], ['Wood', 'parquet', '#9a7550'], ['White tile', 'tile', '#c9c9c4'], ['Black', 'plastic', '#17181b'], ['Steel', 'metal', '#8b9098']];
function home({ level = 0, decor = [], bikes = 2, crew = '', wall = 0, deck = 0 } = {}) {
  const s = kit(17), on = n => level >= n, got = id => decor.includes(id); s.half = [230, 260]; s.start = { x: -60, z: 150, yaw: 0 };
  const W = (WALLS[wall] || WALLS[0])[1], G = 15, under = FLOORS[deck] || FLOORS[0];
  // The garage: open at the front.
  const C = { set: 'clean', color: W };
  s.box(-60, -43, 88, 2, G, C); for (const a of [-1, 1]) s.box(-60 + a * 43, 0, 2, 84, G, C); s.box(-60, 0, 92, 92, 2, { y: G, thick: 2, set: 'clean', color: '#3c3e43' }); s.box(-60, 42, 88, 1.6, 2.6, { y: G - 2.6, thick: 2.6, set: 'metal', color: '#1d1f23' });
  s.box(-60, 0, 84, 84, 0.25, { set: under[1], color: under[2], soft: true });
  s.spots = Array.from({ length: bikes }, (_, i) => [-92 + i % 5 * 16, i < 5 ? -25 : -3, PI + 0.5]); // where his other bikes stand
  for (const [x, z] of s.spots) { s.post(x, z, 1.1, 4, 'Into your own bikes', { bare: true }); s.box(x, z, 5, 11, 0.12, { y: 0.25, set: 'metal', color: '#2b2d31', soft: true, yaw: 0.5 }); }
  for (let i = 0; i < 3; i++) { s.lamp(-86 + i * 26, G - 1, 6, '#fff3dd', 10); s.box(-86 + i * 26, 6, 16, 1, 0.5, { y: G - 0.7, thick: 0.5, set: 'plastic', color: '#fffdf4' }); }
  s.box(-60, -39, 44, 5, 3, { y: 0.25, set: 'metal', color: '#2b2d31' }); s.box(-60, -39, 45, 5.6, 0.3, { y: 3.2, set: 'parquet', color: '#9a7550' }); // the bench
  s.signs.push({ x: -60, y: 12.6, z: -41.8, w: 42, h: 4.4, yaw: PI, text: crew || 'REARBOUND', back: '#101114', color: '#fff', lit: true });
  // The house beside it, hollow: walls with a doorway on the garden side, and a floor of glass front. Each floor is a slab one can walk on.
  const storey = (x, z, w, l, y, h, door) => { const o = { set: 'clean', color: y ? '#d8d2c4' : W, y }; s.box(x, z - l / 2, w, 2, h, o); for (const a of [-1, 1]) s.box(x + a * w / 2, z, 2, l, h, o); // back and sides
    const d = x + door, left = d - 7 - (x - w / 2), right = x + w / 2 - d - 7, zf = z + l / 2; for (const [c, n] of [[x - w / 2 + left / 2, left], [x + w / 2 - right / 2, right]]) { s.box(c, zf, n, 0.5, h - 4, { set: 'glass', color: '#a9c4cc', y: y + 1 }); s.box(c, zf, n, 1.4, 1, o); } s.box(x, zf, w, 1.6, 3.4, { ...o, y: y + h - 3.4, thick: 3.4 });
    for (const a of [-7, 7]) s.box(d + a, zf, 1, 1.6, h, { set: 'metal', color: '#1d1f23', y }); s.box(x, z, w + 6, l + 6, 1.6, { y: y + h, thick: 1.6, set: 'clean', color: '#3c3e43' }); s.box(x, z, w - 1, l - 1, 0.25, { y, set: 'parquet', color: '#9a7550', soft: true, thick: y ? 0.25 : undefined });
    for (const a of [-1, 1]) for (const b of [-1, 1]) s.lamp(x + a * w * 0.25, y + h - 1.2, z + b * l * 0.25, '#ffe0b0', 9); };
  const sofa = (x, z, yaw, y = 0, color = '#3a3f4a') => { const c = Math.cos(yaw), n = Math.sin(yaw), put = (a, b, w, l, h, k = 0) => s.box(x + a * c + b * n, z - a * n + b * c, w, l, h, { yaw, y: y + k, set: 'cloth', color }); put(0, 0, 15, 6, 1.5); for (const a of [-1, 1]) { put(a * 3.7, 0.3, 7, 5, 0.6, 1.5); put(a * 3.7, -2, 7, 1, 1.7, 2); } put(0, -3.2, 15, 1.4, 3.4); for (const a of [-1, 1]) put(a * 8.2, -0.4, 1.5, 7, 2.5); };
  const plant = (x, z, y = 0) => { s.box(x, z, 2, 2, 2, { y, set: 'stone', color: '#d8d4ca' }); for (let i = 0; i < 11; i++) { const a = i * 0.57, r = 0.3 + i % 3 * 0.45; s.box(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.9, 0.12, 5.5 - i % 3 * 1.4, { y: y + 2, yaw: a, set: 'plastic', color: i % 2 ? '#2c6b35' : '#3d8544' }); } };
  if (on(3)) {
    storey(62, -20, 100, 76, 0, 15, -24);
    sofa(36, -22, 0, 0, '#77746d'); sofa(21, -34, PI / 2, 0, '#77746d'); s.box(36, -32, 9, 5, 1.2, { set: 'parquet', color: '#5a3d28' }); s.box(36, -32, 34, 26, 0.4, { set: 'cloth', color: '#b9ab92', soft: true }); s.box(36, -55, 22, 4, 2, { set: 'parquet', color: '#4a3324' }); s.signs.push({ x: 36, y: 7, z: -56.8, w: 17, h: 8.6, yaw: 0, text: 'REARBOUND', back: '#0c1420', color: '#8fd0ff', lit: true }); // the living room
    s.box(92, -55, 34, 5, 3, { set: 'plastic', color: '#e6e3dc' }); s.box(92, -55, 34, 5.4, 0.3, { y: 3, set: 'plastic', color: '#2b2d31' }); s.box(92, -56.4, 34, 2.4, 3, { y: 7.5, thick: 3, set: 'plastic', color: '#e6e3dc' }); s.box(72, -55, 5, 5, 6.3, { set: 'plastic', color: '#b9bec4' }); s.box(90, -40, 20, 6, 3, { set: 'parquet', color: '#33353a' }); s.box(90, -40, 21, 7, 0.3, { y: 3, set: 'plastic', color: '#e9e6df' }); for (let i = 0; i < 3; i++) s.box(83 + i * 7, -35, 1.8, 1.8, 2.3, { set: 'plastic', color: '#b3261e' }); // the kitchen
    s.box(90, -8, 18, 8, 0.3, { y: 2.2, thick: 0.3, set: 'parquet', color: '#6a4630' }); for (const a of [-1, 1]) for (const b of [-1, 1]) { s.box(90 + a * 8, -8 + b * 3, 0.6, 0.6, 2.2, { set: 'parquet', color: '#6a4630' }); for (const k of [0, 1]) { s.box(90 + a * (2 + k * 4), -8 + b * 6.2, 2, 2, 1.5, { set: 'parquet', color: '#2d2f33' }); s.box(90 + a * (2 + k * 4), -8 + b * 7.2, 2, 0.3, 3, { set: 'parquet', color: '#2d2f33' }); } } // a table and chairs
    plant(17, 12); plant(107, 12); plant(17, -52);
  }
  if (on(10)) { // stairs up the side, on to the first roof, which is the terrace of the second floor
    const y = 16.9; storey(72, -34, 72, 48, 16.6, 14, -14); s.stairs(120, 2, 9, 36, 16.6, { yaw: 0, set: 'stone', color: '#cfc9bb' }); s.box(118, -24, 14, 16, 1.6, { y: 15, thick: 1.6, set: 'stone', color: '#cfc9bb' });
    s.box(94, -46, 14, 17, 1.6, { y, set: 'cloth', color: '#e8e6e0' }); s.box(94, -55, 15, 1.4, 4, { y, set: 'parquet', color: '#4a3324' }); s.box(94, -42, 14.3, 9, 0.5, { y: y + 1.6, set: 'cloth', color: '#8d1418' }); for (const a of [-1, 1]) { s.box(94 + a * 3.5, -52, 5, 3, 0.7, { y: y + 1.6, set: 'cloth', color: '#ffffff' }); s.box(94 + a * 10, -54, 3.4, 3.4, 2, { y, set: 'parquet', color: '#4a3324' }); } // his bed
    sofa(56, -40, 0, y, '#8d1418'); s.signs.push({ x: 56, y: y + 7, z: -56.8, w: 20, h: 8, yaw: 0, text: crew || 'REARBOUND', back: '#111214', color: '#fff', lit: true }); plant(40, -54, y);
    for (const [x, z, w, l] of [[62, 19.5, 103, 0.3], [10.5, 5, 0.3, 28]]) s.box(x, z, w, l, 3, { y: 16.6, set: 'glass', color: '#a9c4cc' }); sofa(40, 8, PI, 16.6, '#d8d2c4');
  }
  if (on(20)) { const y = 32.2; s.stairs(22, -33, 8, 34, 15.6, { y: 16.6, yaw: 0, set: 'metal', color: '#3a3d43' }); s.box(26, -53, 16, 8, 1.6, { y: y - 1.6, thick: 1.6, set: 'metal', color: '#3a3d43' }); for (const [x, z, w, l] of [[72, -7.5, 78, 0.3], [110.6, -34, 0.3, 53], [72, -60.6, 78, 0.3]]) s.box(x, z, w, l, 3.4, { y, set: 'glass', color: '#a9c4cc' }); for (let i = 0; i < 7; i++) s.people(48 + i * 8, -38 + i % 3 * 9, i * 0.9, i % 2 ? 'cheer' : 'film', y); sofa(88, -52, 0, y, '#d8d2c4'); for (const x of [42, 57, 72, 87, 102]) s.lamp(x, y + 6, -10, '#ffd9a0', 6); }
  if (on(6)) { s.pool = [90, 90, 90, 50]; s.box(90, 90, 96, 56, 0.6, { set: 'stone', color: '#cfc9bb', soft: true, ring: true }); }
  if (on(15)) { s.ramp(-160, 60, 'kicker'); s.curve(-160, -170, 70, 26, 12, { set: 'wood' }); s.hump(-160, -60, 50, 40, 5, { set: 'concrete' }); s.rail(-190, 2, 120, -190, 2, 0); }
  if (on(25)) for (const a of [-1, 1]) s.box(a * 26, 236, 10, 10, 34, { set: 'metal', color: '#d9a62e' });
  // What he bought for it.
  if (got('tools')) { s.box(-60, -41.6, 40, 0.5, 6, { y: 4.4, set: 'plastic', color: '#26282d' }); for (let i = 0; i < 16; i++) s.box(-78 + i * 2.4, -41.2, i % 3 ? 0.35 : 0.9, 0.3, 1.6 + i % 4 * 0.6, { y: 5.4 + i % 2, set: 'metal', color: i % 3 ? '#c3c8cf' : '#b3261e' }); s.box(-98, -34, 6, 10, 5, { set: 'plastic', color: '#b3261e' }); for (let i = 0; i < 4; i++) s.box(-94.9, -34, 0.2, 9, 0.12, { y: 0.9 + i * 1.1, set: 'metal', color: '#d8dce2' }); }
  if (got('sofa')) { sofa(-32, 24, -PI / 2); s.signs.push({ x: -18.3, y: 7, z: 24, w: 17, h: 9, yaw: PI / 2, text: 'REPLAY', back: '#101a2a', color: '#8fd0ff', lit: true }); }
  if (got('arcade')) { s.box(-98, 26, 6, 4.4, 3.2, { set: 'plastic', color: '#6a2fb0' }); s.box(-99.4, 26, 3.2, 4.4, 6.4, { set: 'plastic', color: '#6a2fb0' }); s.box(-98.6, 26, 4.8, 4.4, 1.3, { y: 6.4, thick: 1.3, set: 'plastic', color: '#101114' }); s.signs.push({ x: -97.7, y: 4.9, z: 26, w: 3.6, h: 2.5, yaw: -PI / 2, text: 'PLAY', back: '#071c10', color: '#5dff8f', lit: true }); }
  if (got('speakers')) for (const a of [-1, 1]) { s.box(-60 + a * 34, -38, 5, 5, 9, { set: 'plastic', color: '#15161a' }); for (const k of [2, 5.6]) s.box(-60 + a * 34, -35.4, k > 3 ? 2 : 3.4, 0.2, k > 3 ? 2 : 3.4, { y: k - 1, set: 'metal', color: '#3a3d43' }); }
  if (got('trophy')) { s.box(-20, -18, 3, 20, 7, { set: 'parquet', color: '#7a4e30' }); for (let i = 0; i < 6; i++) { s.box(-20, -25.5 + i * 3, 1, 1, 0.5, { y: 7, set: 'parquet', color: '#22150c' }); s.box(-20, -25.5 + i * 3, 0.8, 0.8, 1.2 + i % 3 * 0.5, { y: 7.5, set: 'metal', color: '#e2b13c' }); } }
  if (got('rug')) { s.box(-60, 22, 34, 22, 0.35, { set: 'cloth', color: '#8d1b1b', soft: true }); s.box(-60, 22, 6, 22, 0.4, { set: 'cloth', color: '#e9e6df', soft: true }); }
  if (got('flag')) s.signs.push({ x: -101.8, y: 10, z: -2, w: 20, h: 9, yaw: -PI / 2, text: crew || 'CREW', back: '#8d1418', color: '#fff' });
  if (got('lights')) for (const z of [-34, 0, 34]) for (const a of [-1, 1]) { s.lamp(-60 + a * 40, 11, z, z ? '#ff2fa0' : '#2fd0ff', 11); }
  if (got('palm')) for (const [x, z] of [[20, 80], [-130, 90], [20, 160], [160, 150]]) { s.trees.push([x, z, 1, 'palm']); s.post(x, z, 1, 30, 'Hit a palm'); }
  if (got('car')) { s.cars.push([24, 110, 0, '#b3121f', 'sedan']); s.post(24, 110, 3.4, 4.5, 'Into your own car'); }
  s.land = () => 0; s.tint = (x, z) => x > -105 && x < 40 && z > 44 ? '#8f8f8c' : '#4f7a36'; s.firm = (x, z) => x > -105 && x < 40 && z > 44 || Math.abs(x + 60) < 44 ? 1 : 0.6;
  return Object.assign(s, { floor: { set: 'yard', color: '#4f7a36', cell: 10 }, fence: 8, around: 'city' });
}

// hour: 0 sunset, 1 day, 2 night, 5 snow. far: how far one can see.
// ---- An old airfield: a runway to do what one likes on, hangars along one side, ramps along the other.
function airfield() {
  const s = kit(23); s.half = [420, 1480]; s.start = { x: 0, z: 1250, yaw: 0 }; s.jump = { x: -170, z: 500 }; s.airfield = true; s.fence = 8;
  const hard = (x, z) => Math.abs(x) < 72 || x < -72 && x > -262 && Math.abs(z) < 980 || x > 72 && x < 250 && Math.abs(z - 200) < 420 || Math.abs(z) > 1200 && Math.abs(x) < 110;
  s.tint = (x, z) => Math.abs(x) < 72 ? '#5d6064' : hard(x, z) ? '#86878a' : '#59683c'; s.firm = 1;
  s.ramp(s.jump.x, s.jump.z + 19.5, 'big'); s.ramp(-215, -330, 'kicker'); s.ramp(-130, -330, 'mega'); s.ramp(-215, -700, 'table', PI);
  for (const z of [20, 200, 380]) { s.box(330, z, 110, 120, 42, { set: 'metal', color: '#9aa3a8' }); s.hangar = [...s.hangar || [], [330, z]]; }
  s.box(330, 560, 30, 30, 96, { set: 'concrete', color: '#c9c6bb' }); s.tower = [330, 560];
  s.planes = [[165, 60, 2.2, 1.15], [180, 260, 1.4, 1], [150, 470, 2.6, 0.8]]; for (const [x, z, , k] of s.planes) s.post(x, z, 7 * k, 20, 'Into a plane', { bare: true });
  for (let z = -1400; z <= 1400; z += 100) for (const a of [-1, 1]) s.lamp(a * 74, 1.2, z, '#fff3d6', 5);
  for (let i = 0; i < 60; i++) { const a = i % 2 ? 1 : -1, x = a * s.random(440, 900), z = s.random(-1500, 1500); s.trees.push([x, z, s.random(0.8, 1.4), 'pine']); }
  s.signs.push({ x: 274.6, y: 32, z: 200, w: 70, h: 10, yaw: -PI / 2, text: 'REARBOUND AIR', back: '#14181d', color: '#ffffff', lit: true });
  for (const [x, z] of [[262, 130], [266, 150], [258, 310], [262, 440], [262, 452]]) s.people(x, z, -PI / 2, 'stand');
  return Object.assign(s, { floor: { set: 'asphalt', color: '#7d7f80', cell: 20 } });
}

export const ARENAS = [
  { id: 'park', name: 'Skatepark', small: 'Build your own, piece by piece', hour: 1, make: o => park(o.park) },
  { id: 'stadium', name: 'Motocross stadium', small: 'Dirt jumps, a full house, fireworks', hour: 2, make: stadium },
  { id: 'roofs', name: 'Rooftop city', small: 'Jump from roof to roof', hour: 0, make: roofs },
  { id: 'subway', name: 'Subway', small: 'Mind the trains', hour: 2, make: subway },
  { id: 'mall', name: 'Abandoned mall', small: 'Two floors, nobody home', hour: 0, make: mall },
  { id: 'moon', name: 'The Moon', small: 'One sixth of the gravity', hour: 2, make: moon, far: 3 },
  { id: 'snow', name: 'Avalanche mountain', small: 'Stay ahead of the snow', hour: 1, make: snow, far: 2 },
  { id: 'bedroom', name: 'Giant bedroom', small: 'You are the size of a toy', hour: 1, make: bedroom, far: 1.6 },
  { id: 'volcano', name: 'Volcano island', small: 'Ride up, mind the lava', hour: 0, make: volcano, far: 2 },
  { id: 'site', name: 'Building site', small: 'Girders, hoists and a crane', hour: 1, make: site },
  { id: 'hill', name: 'The hill', small: 'Steeper and steeper', hour: 1, make: hill, far: 2 },
  { id: 'airfield', name: 'Airfield', small: 'A mile of empty runway', hour: 1, make: airfield },
  { id: 'home', name: 'Your place', small: 'Garage and house, grows with your level', hour: 0, make: o => home(o) },
];
export const arenaOf = id => ARENAS.find(a => a.id === id);
