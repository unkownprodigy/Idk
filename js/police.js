// The patrol car. It drives along with everybody else until somebody rides past it on one wheel. Then it gives chase: it weaves through the
// traffic after him, and he gets away by being too far ahead, or by leaving the road. No graphics in here, so tests/ can run it.
import { RAMPS, RAMP_HALF, EDGE, wrap, gap } from './ramps.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const FAST = 84, SIDE = 25; // the most it does, units/s; and how far out from the middle it goes

// Does he see it?
export const spots = (c, me) => c.dir > 0 && me.v > 15 && me.up && Math.abs(gap(c.d, me.d)) < 75 && Math.abs(me.x) < EDGE + 8;

// One step of a chase. Gives back what came of it: 'busted', 'lost', 'wreck', or nothing yet.
export function pursue(c, dt, me, cars, blocks) {
  c.chase += dt;
  const lead = gap(c.d, me.d), away = Math.max(Math.abs(lead), Math.abs(me.x) - EDGE);
  // What is ahead: everybody else, whichever way they go, the ramps, and anything loose on the road.
  const look = 34 + c.v * 1.7, things = [];
  for (const o of cars) if (o !== c && o.on) things.push({ a: gap(c.d, o.d), x: o.x, wide: o.wide, len: o.len, v: o.dir * o.v, o });
  for (const r of RAMPS) things.push({ a: gap(c.d, r.d + r.kind.whole * 1.5), x: r.x, wide: RAMP_HALF, len: r.kind.whole * 1.5, v: 0 });
  for (const b of blocks) if (Math.abs(gap(b.d, me.d)) > 4 || Math.abs(b.x - me.x) > 2) things.push({ a: gap(c.d, b.d), x: b.x, wide: b.wide, len: b.len, v: b.v });
  if (lead < c.len + 7) things.push({ a: lead, x: me.x, wide: 1.6, len: 2.8, v: me.v }); // him too, while he is beside it or behind: it must not swing into him
  const near = things.filter(t => t.a > -t.len - c.len - 3 && t.a < look + Math.max(0, -t.v) * 1.2 + t.len);
  // Which line to take: towards him, without turning much, and through a gap.
  // Every so often it comes up beside him, on the side with more road, to box him in.
  const beside = c.chase % 13 > 6.5 && me.v > 24 && me.x > 2 && me.x < SIDE + 2;
  if (!beside) c.flank = 0; else c.flank ||= me.x > 13 ? -1 : 1;
  const aim = beside ? clamp(me.x + c.flank * 8, -SIDE, SIDE) : lead < c.len + 7 ? clamp(me.x + (c.x < me.x ? -7 : 7), -SIDE, SIDE) : clamp(me.x, -SIDE, SIDE);
  let best = c.x, least = Infinity;
  for (let x = -SIDE; x <= SIDE; x += 2.5) {
    let cost = Math.abs(x - aim) + Math.abs(x - c.x) * 0.7;
    if (x < 3.5) cost += me.x > 1 ? 90 + (3.5 - x) * 3 : 10; // over the line only when he is there himself, or there is no other way
    for (const t of near) {
      const room = Math.abs(x - t.x) - t.wide - c.wide, over = (t.x - x) * (t.x - c.x) < 0 && t.a - t.len < c.len + 8; // someone is right beside, between here and there
      if (room < 1.1 || over) cost += 60 + 180 * (1 - clamp((t.a - t.len - c.len) / look, 0, 1));
      else if (room < 3) cost += 6;
    }
    if (cost < least) { least = cost; best = x; }
  }
  const across = clamp((best - c.x) * 1.9, -1, 1) * Math.min(26, 3 + c.v * 0.34) * clamp(c.v / 10, 0, 1);
  c.slip += (clamp((best - c.x) * 1.9, -Math.abs(across), Math.abs(across)) - c.slip) * Math.min(1, dt * 5);
  // How fast: he closes up, then stays a length or two behind.
  let want = clamp(me.v + clamp((lead - (beside ? -3 : 17)) * 0.55, -26, 30), 0, FAST);
  if (Math.abs(me.x) > EDGE + 12) want = Math.min(want, 46);
  const stop = (room, v) => { if (room < 60 + c.v) want = Math.min(want, Math.max(0, v) + Math.max(0, room - 4) * 0.85); };
  for (const t of near) if (t.a > 0 && Math.abs(c.x - t.x) < t.wide + c.wide + 0.3) stop(t.a - t.len - c.len, t.v);
  if (lead > 0 && Math.abs(c.x - me.x) < c.wide + 1.4) stop(lead - c.len - 3, me.v);
  const a = clamp((want - c.v) * 3, -34, 15);
  c.a += (a - c.a) * Math.min(1, dt * 9);
  c.v = Math.max(0, c.v + c.a * dt);
  c.brake = c.a < -2.5 || c.v < 0.3;
  c.still = 0;
  c.x = clamp(c.x + c.slip * dt, -SIDE - 1, SIDE + 1);
  c.xr += (c.x - c.xr) * (1 - Math.exp(-c.v * dt / (c.front + c.rear)));
  c.xt = c.xr;
  c.d = wrap(c.d + c.v * dt);
  c.rolled = (c.rolled + c.v * dt / c.wheel) % (Math.PI * 2);
  c.lane = c.x > 14 ? 1 : 0; c.to = null; c.signal = 0;
  for (const t of near) {
    const room = Math.abs(gap(c.d, wrap(c.d + t.a)) - (c.v - t.v) * dt) - t.len - c.len;
    if (!t.o || room > -0.4 || Math.abs(c.x - t.x) > t.wide + c.wide - 0.25) continue;
    if (Math.abs(c.v - t.v) > 14) { c.hit = t.o.hit = 5; return 'wreck'; } // too fast for that gap
    if (t.a > 0) c.v = Math.min(c.v, Math.max(0, t.v)); // a nudge
  }
  c.bust = Math.abs(lead) < 42 && Math.abs(c.x - me.x) < 22 && Math.abs(me.v) < 12 ? c.bust + dt : Math.max(0, c.bust - dt);
  c.out = away > 210 || Math.abs(me.x) > EDGE + 40 ? c.out + dt : Math.max(0, c.out - dt * 2);
  if (c.bust > 2.2) return 'busted';
  if (c.out > 4.5 || c.chase > 100) return 'lost';
  return null;
}
