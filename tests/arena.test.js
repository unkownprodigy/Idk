// Every place that was built for the game can be ridden: it starts somewhere with room, its ground has no holes, and he gets about in it.
import assert from 'node:assert';
import { ARENAS, PARKS, parkOk } from '../js/places.js';
import { Arena, piece } from '../js/arena.js';
import { BIKES } from '../js/config.js';
import { newRide, stepRide, fit, STAND, UP } from '../js/physics.js';

const MAP = BIKES[0].maps[0];
fit(0);
for (const p of PARKS) assert(parkOk(p[1]), p[0]);
for (const a of ARENAS) {
  const g = new Arena(a.make({ level: 30, decor: ['tools', 'sofa', 'arcade', 'speakers', 'trophy', 'rug', 'flag', 'lights', 'palm', 'car'], bikes: 6, park: PARKS[1][1] })), s = g.spec.start, z0 = s.z + 20000;
  g.level = s.y ?? g.land(s.x, z0);
  assert(g.roomy(s.x, z0), `${a.id}: room at the start`);
  for (let x = -g.spec.half[0]; x < g.spec.half[0]; x += 37) for (let z = -g.spec.half[1]; z < g.spec.half[1]; z += 41) { const o = {}; g.ground(x, z + 20000, 0.3, o); assert(Number.isFinite(o.h + o.k + o.b), `${a.id}: ground at ${x}, ${z}`); }
  // Straight ahead, with the gas on, for 12 seconds.
  const ride = newRide(), me = { x: s.x, z: z0, yaw: s.yaw }; ride.height = g.height(me.x, me.z) / 3 + UP;
  let far = 0, ended = '', most = 0;
  for (let i = 0; i < 12 * 120 && !ended; i++) {
    g.level = (ride.height - STAND - 0.125) * 3;
    stepRide(ride, { throttle: ride.speed < 60 ? 0.8 : 0.2, brake: 0, steer: 0, weight: 0 }, MAP, 100, 1 / 120, true, (u, o) => g.ground(me.x - Math.sin(me.yaw) * u * 3, me.z - Math.cos(me.yaw) * u * 3, me.yaw, o));
    const nx = me.x - Math.sin(me.yaw) * ride.speed / 120, nz = me.z - Math.cos(me.yaw) * ride.speed / 120, o = {}, what = g.meets(me.x, me.z, nx, nz, ride.height - STAND - 0.125, Math.max(0, ride.height * 3 - g.height(me.x, me.z) - UP * 3), o);
    if (what) { ended = `${what} ${g.hitting?.t} at ${nx.toFixed()},${(nz-20000).toFixed()} p ${g.hitting?.x.toFixed()},${g.hitting?.z.toFixed()} top ${g.hitting && (g.hitting.y+g.hitting.H).toFixed(1)} his ${(ride.height*3-UP*3).toFixed(1)}`; break; }
    far += Math.hypot(nx - me.x, nz - me.z); me.x = nx; me.z = nz; most = Math.max(most, ride.height * 3 - g.land(me.x, me.z));
    assert(Number.isFinite(ride.height), `${a.id}: physics`);
    const d = g.spec.deadly?.(me.x, ride.height * 3 - UP * 3, me.z - 20000); if (d) ended = d; if (ride.looped || ride.endo) ended = 'fell';
  }
  console.log(a.id.padEnd(9), `${far.toFixed(0)} units, highest ${most.toFixed(0)}`, ended);
  assert(far > 60, `${a.id}: he gets somewhere`);
}
{ // a box is a wall from the side, and ground from above
  const g = new Arena({ half: [200, 200], start: { x: 0, z: 0 }, pieces: [piece('box', 0, 0, { W: 20, L: 20, H: 10 }), piece('box', 60, 0, { W: 20, L: 20, H: 2, y: 12, thick: 2 })] }), o = {};
  g.level = 0; assert.equal(g.height(0, 20000), 0); assert(g.wall(0, 20010.5, 0.8, 0, o, 0, 20012)); assert(o.z > 0.9);
  g.level = 11; assert.equal(g.height(0, 20000), 10); assert(!g.wall(0, 20005, 0.8, 10, o));
  g.level = 0; assert.equal(g.height(60, 20000), 0); assert(!g.wall(60, 20000, 0.8, 0, o)); g.level = 14; assert.equal(g.height(60, 20000), 14);
}
console.log('arenas ok');
