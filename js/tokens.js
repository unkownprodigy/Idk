// Thirty tokens hidden in the open world, some of them where only a jump gets to. Where they are; js/beacons.js draws them. No graphics in here.
import { TRAIL, JUMPS } from './land.js';
import { AVENUES, CROSS, BLOCKS } from './town.js';

const off = (i, side) => { const [x, z] = TRAIL[i], [a, b] = TRAIL[(i + 3) % TRAIL.length], l = Math.hypot(a - x, b - z); return [x + (b - z) / l * side, z - (a - x) / l * side]; };
const over = i => { const r = JUMPS[i], u = r.kind.whole * 3 + 34; return [r.x - r.sin * u, r.z - r.cos * u, r.kind.tall * 3 + 7]; }; // hanging in the air behind a ramp
const middle = use => { const b = BLOCKS.find(b => b.use === use); return [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b]; };
const [px, , plaza] = middle('plaza'), [gx, gz] = middle('park'), [lx, lz] = middle('lot'), [W, E] = AVENUES;
// [x, z, how high over the ground]
export const coins = [
  off(10, 9), off(28, -11), off(80, 10), off(118, 12), off(160, -10), off(196, 9), off(236, -12), off(290, 11), off(330, -10), off(372, 12), off(412, -9), off(452, 10),
  over(0), over(2), over(5), over(6), over(7), over(8), over(9), over(10),
  [px + 26, plaza.z1 - 20], [gx + 9, gz - 14], [lx, lz], [W + 12, CROSS[5] + 60], [E - 12, CROSS[1] + 40], [-190, CROSS[2]], [200, CROSS[3]], [0, CROSS[4] + 5], [195, CROSS[0]], [-200, CROSS[5]],
];
