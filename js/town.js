// The city's map: streets, blocks, buildings, parked cars, trees, and where people stand. It lies inside the loop at
// the far end, runs out to the highway on both sides, and goes on beyond the second straight. The first straight
// follows the beach. No graphics in here, so tests/ can run it. World units (3 to a metre), x and z as in the world.
import { KINDS } from './traffic.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let seed = 4021;
const random = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);
const pick = list => list[random(0, list.length) | 0];

export const HALF_STREET = 17, WALK = 11, KERB = 0.24; // half a street, a pavement, and how high that is
export const AVENUES = [-93, 93]; // x of the two streets that run the length of it
export const ROWS = 5, PITCH = 193, CROSS = Array.from({ length: ROWS + 1 }, (_, i) => -437 - i * PITCH); // z of those that run across
export const SIDE = 267; // where the highway's edge is, either side
export const SOUTH = CROSS[0] + HALF_STREET + WALK, NORTH = CROSS[ROWS] - HALF_STREET - WALK; // z of its ends
// The raised blocks between the streets, from kerb to kerb; the last two are the pavements at either end.
const COLUMNS = [[-SIDE + 3, AVENUES[0] - HALF_STREET], [AVENUES[0] + HALF_STREET, AVENUES[1] - HALF_STREET], [AVENUES[1] + HALF_STREET, SIDE - 3]];
export const BLOCKS = [];
for (let row = 0; row < ROWS; row++) COLUMNS.forEach(([x0, x1], column) => BLOCKS.push({ x0, x1, z0: CROSS[row + 1] + HALF_STREET, z1: CROSS[row] - HALF_STREET, row, column, use: column === 1 ? ['plaza', 'built', 'park', 'built', 'lot'][row] : 'built' }));
export const ENDS = [[SOUTH - WALK, SOUTH], [NORTH, NORTH + WALK]].map(([z0, z1]) => ({ x0: -SIDE + 3, x1: SIDE - 3, z0, z1, use: 'walk' }));

// How the outside of a building can look: [windows across and floors up in the photograph, the size of one].
export const LOOKS = [[6, 6, 10.5, 10.5], [6, 6, 10.5, 10.5], [16, 10, 6.6, 10.5], [14, 8, 6, 10.5], [12, 12, 9, 9], [12, 12, 9, 9], [6, 6, 10.5, 10.5], [6, 6, 10.5, 10.5],
  [6, 6, 7.4, 10.5], [4, 6, 13, 9.4]]; // the last two are drawn in city.js: Paris, and Tokyo
export const SHOP = 14; // how high a ground floor is
const PASTEL = ['#f3c9b0', '#f6e3bf', '#bfe0d2', '#f2b8b0', '#cfe0ea', '#fbf4e6', '#f0d28f', '#e9c3d0', '#ffffff', '#d9e6c4'], STONE = ['#ffffff', '#efe6d8', '#d9cdbd', '#c9c4bd', '#e6d3bb'];
// Buildings: x0..x1, z0..z1, floors, look, tint. out: beyond the highway's barrier. face: the sides that look on to a street.
export const BUILDINGS = [];
function raise(x0, x1, z0, z1, floors, look, tint, more = {}) { BUILDINGS.push({ x0, x1, z0, z1, floors: Math.round(floors), look, tint, seed: random(0, 999) | 0, ...more }); }
const cuts = () => pick([[4, 5, 4], [6, 7], [7, 6], [5, 4, 4], [4, 4, 5], [5, 8]]);
for (const b of BLOCKS) {
  if (b.use !== 'built') continue;
  const [front, back] = [b.column === 0 ? 16 : WALK, b.column === 2 ? 16 : WALK]; // wider along the highway
  const x0 = b.x0 + front, x1 = b.x1 - back, top = b.z1 - WALK;
  for (const [a, c, face] of [[x0, x0 + 52.5, -1], [x1 - 52.5, x1, 1]]) {
    let z = top;
    for (const bays of cuts()) {
      const z0 = z - bays * 10.5, beach = b.column === 2 && face > 0;
      const look = b.column === 2 ? pick([6, 7, 6, 7, 3, 6]) : b.column === 1 ? pick([0, 1, 6, 4, 0, 7]) : pick([0, 1, 4, 5, 3, 1, 2]);
      const floors = beach ? random(3, 9) : b.column === 2 ? random(4, 11) : b.column === 1 ? random(4, 13) : face < 0 ? random(6, 19) : random(5, 14);
      raise(a, c, z0, z, floors, look, look > 5 ? (b.column === 2 ? pick(PASTEL) : pick(STONE)) : '#ffffff', { face, row: b.row, ends: [z === top, z0 < b.z0 + WALK + 8] });
      z = z0;
    }
  }
}
// Downtown, beyond the second straight: a street front, and taller ones behind.
export const OUT_ROWS = 9;
for (let row = 0; row < OUT_ROWS; row++) {
  const top = CROSS[0] + (4 - 0) * PITCH - HALF_STREET - WALK - row * PITCH; // from z = 307 to the bend
  let z = top;
  const tame = row < 2 ? 0.45 : row < 4 ? 0.75 : 1; // lower towards the edge of town
  for (const bays of cuts()) { const z0 = z - bays * 10.5, look = pick([0, 1, 2, 3, 4, 5, 1, 2]); raise(-352 - 58, -352, z0, z, random(7, 24) * tame, look, look > 5 ? pick(STONE) : '#ffffff', { face: 1, row, out: true, ends: [z === top, bays && z0 < top - 126] }); z = z0; }
  z = top;
  for (const bays of [6, 6]) { const z0 = z - bays * 10.5, look = pick([2, 3, 2, 5, 4, 1]); raise(-470 - random(50, 74), -470, z0, z, random(16, 40) * tame, look, '#ffffff', { face: 1, row, out: true, back: true, ends: [false, false] }); z = z0 - 10.5; }
}

// What there is to run into: boxes (buildings, parked cars) and round things (trees, lamps).
export const CARS = [], POSTS = [], BOXES = BUILDINGS.filter(b => !b.out).map(b => ({ x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, tall: 1e9, what: 'Into a building' }));
// Ramps in the streets, [x, z, heading, kind]: one throws him into town, one out of it.
export const STREET_JUMPS = [[AVENUES[0], -300, 0, 'big'], [AVENUES[0], -930, 0, 'kicker'], [AVENUES[1], -1350, Math.PI, 'big'], [AVENUES[1], -640, Math.PI, 'mega']];
const nearRamp = (x, z) => STREET_JUMPS.some(([rx, rz, yaw, kind]) => Math.abs(rx - x) < 20 && (yaw ? z - rz : rz - z) > -34 && (yaw ? z - rz : rz - z) < 66);
const PARKED = ['sedan', 'suv', 'hatch', 'sedan', 'pickup', 'suv', 'hatch', 'van'];
function park(x, z, yaw, kind = pick(PARKED)) {
  const k = KINDS[kind], along = Math.abs(Math.cos(yaw)) > 0.5, [w, l] = along ? [k.wide, k.len] : [k.len, k.wide];
  const paint = random(0, 99) | 0;
  if ((along ? CROSS.some(c => Math.abs(z - c) < 34 + k.len) : AVENUES.some(a => Math.abs(x - a) < 34 + k.len)) && Math.min(...BLOCKS.map(b => Math.max(b.x0 - x, x - b.x1, b.z0 - z, z - b.z1))) > 0) return; // room to turn the corner
  CARS.push({ x, z, yaw, kind, paint });
  BOXES.push({ x0: x - w, x1: x + w, z0: z - l, z1: z + l, tall: k.tall, what: 'Into a parked car' });
}
for (const x of AVENUES) for (const side of [1, -1]) for (let z = SOUTH - 46; z > NORTH + 40; z -= 19.5) {
  if (CROSS.some(c => Math.abs(z - c) < 33) || nearRamp(x, z) || random() < 0.55) continue;
  park(x + side * 13.95, z, side > 0 ? 0 : Math.PI);
}
for (const z of CROSS) for (const side of [1, -1]) for (let x = -236; x < 240; x += 19.5) {
  if (AVENUES.some(a => Math.abs(x - a) < 33) || random() < 0.62) continue;
  park(x, z + side * 13.95, side > 0 ? -Math.PI / 2 : Math.PI / 2); // on the right-hand side of the way it faces
}
const lot = BLOCKS.find(b => b.use === 'lot');
for (const z of [lot.z1 - 34, lot.z1 - 62, lot.z0 + 62, lot.z0 + 34]) for (let x = lot.x0 + 18; x < lot.x1 - 14; x += 9.6) if (random() < 0.5) park(x, z, random() < 0.5 ? 0 : Math.PI, pick(['sedan', 'suv', 'hatch', 'pickup']));

function post(kind, x, z, r, tall, size = 1) { POSTS.push({ kind, x, z, r, tall, size, turn: random(0, 6.28), what: { palm: 'Hit a palm', tree: 'Hit a tree', lamp: 'Hit a lamp post', stone: 'Into the fountain' }[kind] }); }
for (const x of AVENUES) for (const side of [1, -1]) for (let z = SOUTH - 40, i = 0; z > NORTH + 30; z -= 32, i++) {
  if (CROSS.some(c => Math.abs(z - c) < 27)) continue;
  if (i % 2) post('lamp', x + side * 19.6, z, 0.4, 24); else post('palm', x + side * 21, z, 0.9, 30, random(0.75, 1.02));
}
for (const b of BLOCKS) {
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  if (b.use === 'plaza') {
    post('stone', cx, cz, 13, 5);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.26; post('palm', cx + Math.cos(a) * 46, cz + Math.sin(a) * 50, 0.9, 30, random(0.8, 1.1)); }
  }
  if (b.use === 'park') for (let i = 0; i < 26; i++) {
    const x = random(b.x0 + 14, b.x1 - 14), z = random(b.z0 + 14, b.z1 - 14);
    if (Math.abs(x - cx) < 34 && Math.abs(z - cz) < 26 || POSTS.some(p => Math.hypot(p.x - x, p.z - z) < 15)) continue;
    post(random() < 0.3 ? 'palm' : 'tree', x, z, 1, 26, random(0.8, 1.2));
  }
}

export const inTown = (x, z) => z < SOUTH + 12 && z > NORTH - 12 && Math.abs(x) < SIDE;
// How high the paving is: the streets are level with the highway, the blocks a kerb higher, with an easy edge for a wheel.
export function level(x, z) {
  let up = 0;
  for (const b of near(x, z)) up = Math.max(up, Math.min(smooth(0, 3, x - b.x0), smooth(0, 3, b.x1 - x), smooth(0, 3, z - b.z0), smooth(0, 3, b.z1 - z)));
  return up * KERB;
}
const near = (x, z) => {
  const row = Math.floor((CROSS[0] - z) / PITCH), column = x < AVENUES[0] ? 0 : x < AVENUES[1] ? 1 : 2;
  return row < 0 ? [ENDS[0]] : row >= ROWS ? [ENDS[1]] : [BLOCKS[row * 3 + column]];
};

// Boxes sorted into squares, so that only a few need looking at.
const SQUARE = 48, squares = new Map();
for (const b of BOXES) for (let i = Math.floor((b.x0 - 6) / SQUARE); i <= Math.floor((b.x1 + 6) / SQUARE); i++) for (let j = Math.floor((b.z0 - 6) / SQUARE); j <= Math.floor((b.z1 + 6) / SQUARE); j++) {
  const k = i * 1000 + j;
  squares.has(k) ? squares.get(k).push(b) : squares.set(k, [b]);
}
// The box within `reach` of a point, if there is one; `high` is how far off the ground the point is. Sets o.x, o.z to the way out.
export function box(x, z, reach, high, o) {
  if (!inTown(x, z)) return null;
  for (const b of squares.get(Math.floor(x / SQUARE) * 1000 + Math.floor(z / SQUARE)) || []) {
    if (high > b.tall || x < b.x0 - reach || x > b.x1 + reach || z < b.z0 - reach || z > b.z1 + reach) continue;
    const out = [x - b.x0, b.x1 - x, z - b.z0, b.z1 - z], least = Math.min(...out), side = out.indexOf(least);
    o.x = side === 0 ? -1 : side === 1 ? 1 : 0; o.z = side === 2 ? -1 : side === 3 ? 1 : 0;
    return b;
  }
  return null;
}

// People who watch: x, z, how high they stand, the way they face, and what they are doing. where: which part of the map they belong to.
export const CROWD = [];
const watch = (x, y, z, yaw, act, where) => CROWD.push({ x, y, z, yaw: yaw + random(-0.35, 0.35), act, where });
const ACTS = ['stand', 'film', 'stand', 'cheer', 'stand', 'film'];
// On the promenade, in twos and threes, looking at the road; and along the streets that front the highway.
for (let z = 1380; z > -1470; z -= random(30, 74)) for (let i = 0, n = random(1, 3.9) | 0; i < n; i++) watch(random(338.5, 343), 0.02, z + i * random(2.4, 4), Math.PI / 2, pick(ACTS), 'beach');
for (let z = SOUTH - 6; z > NORTH + 6; z -= random(24, 52)) for (const side of [1, -1]) if (CROSS.every(c => Math.abs(z - c) > 20)) for (let i = 0, n = random(1, 3) | 0; i < n; i++) watch(side * random(257, 261), KERB, z + i * 3, side > 0 ? -Math.PI / 2 : Math.PI / 2, pick(ACTS), 'town');
for (let z = 250; z > NORTH; z -= random(26, 60)) if (Math.abs(((CROSS[0] - z) % PITCH + PITCH) % PITCH - PITCH / 2) < 72) for (let i = 0, n = random(1, 3.4) | 0; i < n; i++) watch(-random(339, 344), KERB, z + i * 3, -Math.PI / 2, pick(ACTS), 'downtown');
// At the corners and round the ramps in town.
for (const x of AVENUES) for (const z of CROSS) for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (random() < 0.6) watch(x + sx * (HALF_STREET + 4.5), KERB, z + sz * (HALF_STREET + 4.5), Math.atan2(sx, sz), pick(ACTS), 'town');
for (const [x, z, yaw] of STREET_JUMPS) if (z < SOUTH) for (const side of [1, -1]) for (let i = 0; i < 4; i++) watch(x + side * random(22.5, 26), KERB, z - Math.cos(yaw) * (30 + i * random(4, 9)), side * Math.PI / 2, pick(['film', 'cheer', 'film', 'stand']), 'town');
// And some on their way somewhere, up and down the pavements.
const stroll = (x, z, yaw, where) => CROWD.push({ x, y: KERB, z, yaw, act: 'walk', where });
for (const b of BLOCKS) if (b.use !== 'lot') for (const [x, s] of [[b.x0 + 7.6, 1], [b.x1 - 7.6, -1]]) for (let i = 0; i < 2; i++) stroll(x + s * i * 1.7, b.z1 - 40 - i * 62 - random(0, 24), i ? 0 : Math.PI, 'town');
for (let row = 0; row < OUT_ROWS; row++) for (let i = 0; i < 2; i++) stroll(-347.4 + i * 1.8, CROSS[0] + (4 - row) * PITCH - 62 - i * 60 - random(0, 20), i ? 0 : Math.PI, 'downtown');
for (let z = 1300; z > -1400; z -= random(150, 260)) stroll(random(336.5, 338), z, 0, 'beach');
