// The smaller things there are to do and to have: wheelie zones, speed cameras, rings over the ramps, laps, the daily gift and the workshop's upgrades.
// Where they are and what they pay. No graphics in here, so tests/ can run it; verge.js draws them.
import { RAMPS, TOTAL, gap, wrap } from './ramps.js';

export const LINE = 760; // where a lap starts and ends
export const ZONES = [1400, 4500, 6200].map(from => ({ from, to: from + 450 })); // to ride from end to end on one wheel
export const CAMERAS = [2010, 5330, 7350]; // speed cameras
const HIGH = { kicker: 41, big: 58, mega: 84, table: 34 }, PAST = 60; // how high he is 60 units after each kind of ramp, near enough at any speed
export const RINGS = RAMPS.filter((r, i) => i % 2 === 0 || r.name === 'mega').map(r => ({ d: wrap(r.d + (r.name === 'table' ? r.kind.length : r.kind.whole) * 3 + PAST), x: r.x, y: HIGH[r.name], wide: 11 }));
// Did he cross `at` on the way from was to d? Not when he was put somewhere else.
export const crossed = (was, d, at) => { const go = gap(was, d); return go > 0 && go < 60 && gap(at, was) < 0 && gap(at, d) >= 0; };

// Follows him along the highway. step gives back what has just happened: [{ what, ... }].
export class Round {
  constructor() { this.clear(); this.rested = RINGS.map(() => 0); }
  clear() { this.was = null; this.lap = null; this.zone = null; this.row = 0; }
  // me: { d, x, y: height, up: on one wheel, mph, }
  step(dt, me) {
    const out = [], was = this.was;
    this.was = me.d;
    this.rested = this.rested.map(t => Math.max(0, t - dt));
    if (was === null) return out;
    const go = gap(was, me.d);
    if (Math.abs(go) > 60) { this.clear(); this.was = me.d; return out; }
    if (this.lap) { this.lap.time += dt; this.lap.far += go; }
    if (crossed(was, me.d, LINE)) {
      if (this.lap && this.lap.far > TOTAL - 90) out.push({ what: 'lap', time: this.lap.time });
      this.lap = { time: 0, far: 0 };
      out.push({ what: 'line' });
    }
    for (const c of CAMERAS) if (crossed(was, me.d, c)) out.push({ what: 'camera', i: CAMERAS.indexOf(c), mph: me.mph });
    for (const z of ZONES) if (crossed(was, me.d, z.from) && me.up) { this.zone = z; out.push({ what: 'zone' }); }
    if (this.zone) {
      if (!me.up) { this.zone = null; this.row = 0; out.push({ what: 'dropped' }); }
      else if (gap(this.zone.to, me.d) >= 0) { this.zone = null; out.push({ what: 'cleared', row: ++this.row }); }
    }
    RINGS.forEach((r, i) => {
      if (this.rested[i] || !crossed(was, me.d, r.d) || Math.hypot(me.x - r.x, me.y - r.y) > r.wide) return;
      this.rested[i] = 20;
      out.push({ what: 'ring', i });
    });
    return out;
  }
}
export const clockOf = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

// ---- Something for coming back each day. Seven days in a row fill the week; a day missed starts it again.
export const GIFTS = [200, 300, 500, 800, 1200, 2000, 4000];
const dayNo = n => Math.round(Date.UTC(Math.floor(n / 10000), Math.floor(n / 100) % 100 - 1, n % 100) / 864e5); // 20261231 as a count of days
// day: today, as dayOf in missions.js writes it. Gives back which gift is next, and whether it is there yet.
export function gift(save, day) {
  const g = save.gift || {}, since = g.day ? dayNo(day) - dayNo(g.day) : 99;
  return { n: since === 1 || since <= 0 ? (g.n || 0) % GIFTS.length : 0, open: since > 0 };
}
export function claim(save, day) {
  const { n, open } = gift(save, day);
  if (!open) return 0;
  save.gift = { day, n: n + 1 };
  save.cash += GIFTS[n];
  return GIFTS[n];
}

// ---- Upgrades: three steps of each, and every step costs more.
export const UPGRADES = [
  { id: 'tank', name: 'Nitro tank', cost: 800, about: ['Nitro lasts a quarter longer', 'Half as long again', 'Three quarters longer'] },
  { id: 'fill', name: 'Fast fill', cost: 900, about: ['Nitro fills up half as fast again', 'Twice as fast', 'Two and a half times as fast'] },
  { id: 'push', name: 'Big nitro', cost: 1200, about: ['Nitro pushes 20% harder', '40% harder', '60% harder'] },
  { id: 'rubber', name: 'Hard tires', cost: 700, about: ['A burnout lasts 30% longer', '60% longer', '90% longer'] },
  { id: 'cover', name: 'Insurance', cost: 1500, about: ['Keep 20% of the combo when you crash', 'Keep 40%', 'Keep 60%'] },
  { id: 'sponsor', name: 'Sponsor', cost: 2000, about: ['Every combo pays 10% more', '20% more', '30% more'] },
];
export const has = (save, id) => save.up?.[id] || 0;
export const price = (save, u) => has(save, u.id) >= u.about.length ? null : u.cost * 3 ** has(save, u.id);
export function improve(save, id) {
  const u = UPGRADES.find(u => u.id === id), cost = u && price(save, u);
  if (!cost || save.cash < cost) return false;
  save.cash -= cost;
  (save.up ||= {})[id] = has(save, id) + 1;
  return true;
}
