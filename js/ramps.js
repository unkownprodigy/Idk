// The loop's length, ramp shapes and where they stand. No graphics in here, so tests/ can run it.
export const HALF = 1500, RADIUS = 300; // of a straight, of a bend
export const ROAD = 56, EDGE = 31; // width of the lanes, and from the middle to where the road ends
export const TOTAL = 4 * HALF + 2 * Math.PI * RADIUS;
export const wrap = d => ((d % TOTAL) + TOTAL) % TOTAL;
// Signed shortest distance from a to b around the loop.
export const gap = (a, b) => wrap(b - a + TOTAL / 2) - TOTAL / 2;
const ARC = Math.PI * RADIUS;
export function place(d) {
  d = wrap(d);
  if (d < 2 * HALF) return { x: RADIUS, z: HALF - d, yaw: 0, bend: 0 };
  d -= 2 * HALF;
  if (d < ARC) { const a = d / RADIUS; return { x: RADIUS * Math.cos(a), z: -HALF - RADIUS * Math.sin(a), yaw: a, bend: 1 }; }
  d -= ARC;
  if (d < 2 * HALF) return { x: -RADIUS, z: -HALF + d, yaw: Math.PI, bend: 0 };
  d -= 2 * HALF;
  const a = Math.PI + d / RADIUS;
  return { x: RADIUS * Math.cos(a), z: HALF - RADIUS * Math.sin(a), yaw: a, bend: 1 };
}

// A ramp is an arc that starts flush with the road and steepens up to its lip.
const rad = a => a * Math.PI / 180;
const kind = (length, angle, flat = 0) => { // metres, degrees at the lip, metres of deck on top
  const radius = length / Math.sin(rad(angle));
  return { length, radius, flat, tall: radius * (1 - Math.cos(rad(angle))), whole: flat ? length * 2 + flat : length };
};
export const KINDS = { kicker: kind(9, 30), big: kind(13, 38), mega: kind(18, 47), table: kind(10, 27, 14) };
export const RAMP_HALF = 4; // half width, units: fits between two lanes of traffic

// Sets o.h (height), o.k (slope) and o.b (bend, radians per metre) u metres past the ramp's start.
export function profile(k, u, o) {
  o.h = o.k = o.b = o.soft = 0;
  if (u <= 0 || u >= k.whole) return o;
  let s = 1;
  if (u > k.length) {
    if (u < k.length + k.flat) { o.h = k.tall; return o; }
    u = k.whole - u; // the way down mirrors the way up
    s = -1;
  }
  const c = Math.sqrt(k.radius * k.radius - u * u);
  o.h = k.radius - c;
  o.k = s * u / c;
  o.b = 1 / c;
  return o;
}

// The first bend runs through a tunnel, and no ramp may throw him into its roof. INWARD: the inner face of its wall, from the middle of the road.
export const TUNNEL = { from: 3320, to: 3800, high: 27, inward: -37 };

// Every ramp round the loop: kind and sideways place. Between-lane places only (0 and 14 either side), so traffic
// never drives through one. They throw him a long way, so the next in the same line is always further off than the
// fastest bike can fly: two along, or three after a mega.
export const RAMPS = ['kicker 14', 'big 0', 'table 14', 'kicker 0', 'mega 14', 'kicker 0', 'kicker -14', 'big 14', 'table 0', 'big 14', 'kicker 0',
  'table 14', 'big 0', 'kicker 14', 'mega 0', 'big 14', 'kicker -14', 'table 0', 'big 14', 'kicker 0', 'kicker 14', 'big 0']
  .map((p, i) => { const [name, x] = p.split(' '); return { d: 1080 + i * 320, x: +x, name, kind: KINDS[name] }; })
  .filter(r => r.d < TUNNEL.from - 600 || r.d > TUNNEL.to);
RAMPS.unshift({ d: 235, x: 14, name: 'big', kind: KINDS.big });

// Ramps standing on the loop. Heights here are in metres, like the physics.
export const rampNear = (d, x, before = 90, after = 90) => RAMPS.find(r => Math.abs(x - r.x) <= RAMP_HALF && gap(r.d, d) > -before && gap(r.d, d) < r.kind.whole * 3 + after);
export function ground(d, x, o) {
  for (const r of RAMPS) if (Math.abs(x - r.x) <= RAMP_HALF) { const u = gap(r.d, d) / 3; if (u > 0 && u < r.kind.whole) return profile(r.kind, u, o); }
  o.h = o.k = o.b = o.soft = 0;
  return o;
}
// The place on the loop nearest to a point in the world.
export function locate(px, pz) {
  if (pz < -HALF) { const a = Math.atan2(-HALF - pz, px); return { d: 2 * HALF + a * RADIUS, x: Math.hypot(px, pz + HALF) - RADIUS }; }
  if (pz > HALF) { const a = Math.atan2(pz - HALF, -px); return { d: 4 * HALF + ARC + a * RADIUS, x: Math.hypot(px, pz - HALF) - RADIUS }; }
  return px > 0 ? { d: HALF - pz, x: px - RADIUS } : { d: 2 * HALF + ARC + pz + HALF, x: -px - RADIUS };
}
