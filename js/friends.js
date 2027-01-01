// Friends who typed the same code: where they are and what they do. Without any he rides with the crew alone.
// Whatever comes in was sent by somebody else's copy of the game, so every number, name and colour is checked before it is used. No graphics in here.
import { BIKES } from './config.js';
import { newRide, wrapAngle } from './physics.js';
import { wrap, gap, ground } from './ramps.js';
import { TRICKS } from './score.js';
import * as land from './land.js';
import { heard } from './live.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const EVERY = 80, DELAY = 170, LOST = 2600; // milliseconds: between two messages, how far in the past they are shown so that there is always a next one to go to, and when somebody silent is gone
// What is sent of a ride, and between which limits it has to be.
const FIELDS = { speed: [0, 220], height: [-20, 300], rise: [-90, 90], pitch: [-40, 40], pitchVel: [-20, 20], rel: [-7, 7], lean: [-2, 2], leanVel: [-20, 20], body: [-2, 2], legs: [-1, 1], squat: [-0.3, 0.3], dive: [-0.3, 0.3],
  turn: [-60, 60], shake: [-1, 1], slide: [-2, 2], air: [0, 20], left: [0, 20], ahead: [-2, 2], above: [-2, 2], balance: [0.2, 1.6], rearSpin: [-90, 90], frontSpin: [-90, 90] };
const NAMES = Object.keys(FIELDS), HEADS = ['helmet', 'cross', 'mask', 'beanie', 'cap', 'crown', 'santa', 'witch', 'straw', 'cowboy', 'bucket', 'party'], FALLS = ['Fell', 'Hit a car', 'Into something'];
const KNOWN = { hair: ['bald', 'buzz', 'flat', 'afro', 'rows', 'locs', 'mohawk', 'bun', 'pony', 'long'], beard: ['goatee', 'full'], face: ['shades', 'round', 'wrap', 'bandana'], build: ['slim', 'strong', 'big', 'petite'] };
export const plain = s => typeof s === 'string' ? s.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12) : '';
const colour = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : undefined;
function checked(card) {
  const { name, bike, paint, look, wrap, rim, glow, smoke } = card || {}, l = look || {}, out = {};
  if (HEADS.includes(l.head)) out.head = l.head;
  for (const k of ['paint', 'top', 'legs', 'shoes', 'gloves', 'skin', 'dye']) if (colour(l[k])) out[k] = l[k];
  for (const k in KNOWN) if (KNOWN[k].includes(l[k])) out[k] = l[k];
  return { name: plain(name) || 'Rider', bike: BIKES[bike] ? +bike : 0, paint: colour(paint) || '#e9e7e2', look: out, wrap: Number.isInteger(wrap) && wrap > 0 && wrap < 13 ? wrap : 0, rim: colour(rim), glow: glow === 'rainbow' || glow === 'siren' ? glow : colour(glow), smoke: smoke === 'rainbow' || smoke === 'miami' ? smoke : colour(smoke) };
}
const bit = (i, row) => i > 7 ? 27 + (i - 8) * 3 + row : (i < 4 ? i : i + 11) + row * 4; // three rows of four bits, the crash, the other three rows, and the ninth trick
const short = n => Math.round(n * 1000) / 1000;

// Somebody else, seen a moment late. The same things to draw as one of the crew (crew.js).
export class Friend {
  constructor(peer) {
    Object.assign(this, { peer, id: 0, card: checked(), told: null, on: false, down: 0, fell: '', free: false, d: 0, x: 0, heading: 0, px: 0, pz: 0, yaw: 0, lag: null, line: 0 });
    this.ride = newRide();
    this.tricks = TRICKS.map((_, i) => ({ i, on: false, air: false, t: 0, side: 1 }));
    this.past = [];
  }
  // world: 0 the highway, 1 the open world, 2 a real place (a and b count squares of the map there), 3 the dunes.
  hear({ card, at, race }, now) {
    this.race = heard(race);
    const told = JSON.stringify(card);
    if (told !== this.told) { this.told = told; this.card = checked(card); }
    if (!Array.isArray(at)) { this.past.length = 0; return; } // in a menu
    if (at.length !== NAMES.length + 6 || !at.every(Number.isFinite)) return;
    const last = this.past[this.past.length - 1];
    if (last && at[0] <= last.t && at[0] > last.t - 5000) return; // nothing new
    if (last && (at[1] !== last.world || at[0] <= last.t)) this.past.length = 0;
    this.past.push({ t: at[0], world: at[1], a: clamp(at[2], -20000, 20000), b: clamp(at[3], -20000, 20000), yaw: wrapAngle(at[4]), flags: at[5] | 0, v: NAMES.map((k, i) => clamp(at[6 + i], ...FIELDS[k])) });
    if (this.past.length > 14) this.past.shift();
    const lag = now - at[0];
    this.lag = this.lag === null || Math.abs(lag - this.lag) > 3000 ? lag : Math.min(lag, this.lag + 0.4); // the quickest message so far says how far his clock is from ours
    this.heard = now;
  }
  step(dt, now) {
    const { past, ride } = this;
    this.on = past.length > 1 && now - this.heard < LOST;
    if (!this.on) { this.down = 0; return; }
    const t = now - this.lag - DELAY;
    while (past.length > 2 && past[1].t < t) past.shift();
    const [a, b] = past, w = clamp((t - a.t) / Math.max(1, b.t - a.t), 0, 1), over = clamp((t - b.t) / 1000, 0, 0.5); // over: past the last thing we know, so he carries on as he was
    const near = w < 0.5 ? a : b, was = this.free;
    this.free = a.world >= 1; const g = land.away(), out = a.world > 1; if (!!g !== out && a.world || g && (!!g.dunes !== (a.world === 3) || Math.abs(a.a * g.size - g.ox) > 40000 || Math.abs(a.b * g.size - g.oz) > 60000)) { this.on = false; return; }
    const X = v => out ? v * g.size - g.ox : v, Y = v => out ? v * g.size - g.oz : v, A = [X(a.a), Y(a.b)], B = [X(b.a), Y(b.b)];
    NAMES.forEach((k, i) => { ride[k] = a.v[i] + (k === 'pitch' || k === 'rel' || k === 'turn' ? wrapAngle(b.v[i] - a.v[i]) : b.v[i] - a.v[i]) * w; });
    const yaw = a.yaw + wrapAngle(b.yaw - a.yaw) * w, run = ride.speed * over;
    if (this.free) {
      const far = Math.hypot(B[0] - A[0], B[1] - A[1]) > 60, u = far ? +(w > 0.5) : w; // put somewhere else: not a ride across the map
      Object.assign(this, { yaw, px: A[0] + (B[0] - A[0]) * u - Math.sin(yaw) * run, pz: A[1] + (B[1] - A[1]) * u - Math.cos(yaw) * run });
    } else {
      const run2 = gap(a.a, b.a), u = Math.abs(run2) > 60 ? +(w > 0.5) : w;
      Object.assign(this, { heading: yaw, d: wrap(a.a + run2 * u + run * Math.cos(yaw)), x: clamp(a.b + (b.b - a.b) * w + run * Math.sin(yaw), -31, 31) });
    }
    for (const k of this.tricks) {
      const on = !!(near.flags >> bit(k.i, 0) & 1);
      k.t = on ? k.on ? k.t + dt : 0 : k.t;
      Object.assign(k, { on, side: near.flags >> bit(k.i, 1) & 1 ? 1 : -1, air: !!(near.flags >> bit(k.i, 2) & 1) });
    }
    ride.landing = this.flew && !ride.air ? 4 : 0;
    this.flew = ride.air > 0.3;
    this.thump = ride.landing;
    this.down = near.flags >> 12 & 1;
    if (this.down) this.fell = FALLS[near.flags >> 13 & 3] || FALLS[0];
    if (was !== this.free) this.moved = true;
  }
  get lifted() { return this.on && !this.down && !this.ride.air && this.ride.rel > 0.21; }
  under(u, o) { return this.free ? land.ground(this.px - Math.sin(this.yaw) * u, this.pz - Math.cos(this.yaw) * u, this.yaw, o) : ground(this.d + u, this.x, o); }
}

export class Friends {
  constructor(changed) { Object.assign(this, { all: new Map(), room: null, card: null, sent: 0, silent: true, changed }); }
  // Into a room with a code (online.js).
  use(room) {
    this.room = room;
    this.silent = true;
    const gone = why => { if (this.room !== room) return; this.room = null; this.all.clear(); this.changed(0, typeof why === 'string' ? why : ''); };
    room.onPeers(({ peers, left }) => {
      if (this.room !== room) return;
      const now = performance.now();
      let news = false;
      for (const { peer } of left) news = this.all.delete(peer) || news;
      for (const p of peers) {
        if (p.sameTab || p.kind === 'agent' || !p.presence?.card) continue;
        let f = this.all.get(p.peer);
        if (!f) { if (this.all.size >= 24) continue; this.all.set(p.peer, f = new Friend(p.peer)); f.id = this.all.size; news = f.fresh = true; }
        if (f.last === p.presence) continue;
        const before = f.past.length > 0;
        f.last = p.presence;
        f.hear(p.presence, now);
        news ||= before !== f.past.length > 0;
      }
      if (news) this.changed(left.length);
    }, gone);
    this.tell();
  }
  say(race) { this.room?.presence({ race }).catch(() => {}); }
  leave() { const { room } = this; this.room = null; this.all.clear(); room?.leave?.(); this.changed(); }
  tell(card = this.card) { this.card = card; this.room?.presence({ card }).catch(() => {}); }
  // him: { free, d, x, heading, px, pz, yaw, ride, tricks, down, fell }, or nothing while he is in a menu.
  send(him) {
    if (!this.room) return;
    const now = performance.now();
    if (!him) { if (!this.silent) { this.silent = true; this.room.presence({ at: null }).catch(() => {}); } return; }
    if (now - this.sent < EVERY || !this.all.size) return; // nobody there to see it
    this.sent = now;
    this.silent = false;
    let flags = him.down ? 1 << 12 | (/car/.test(him.fell) ? 1 : /Into|Hit/.test(him.fell) ? 2 : 0) << 13 : 0;
    for (const k of him.tricks) flags |= (k.on ? 1 : 0) << bit(k.i, 0) | (k.side > 0 ? 1 : 0) << bit(k.i, 1) | (k.air ? 1 : 0) << bit(k.i, 2);
    const g = him.free && land.away(), at = [Math.round(now), g ? g.dunes ? 3 : 2 : him.free ? 1 : 0, ...(g ? [...g.spot(him.px, him.pz), short(him.yaw)] : (him.free ? [him.px, him.pz, him.yaw] : [him.d, him.x, him.heading]).map(short)), flags, ...NAMES.map(k => short(clamp(him.ride[k] || 0, ...FIELDS[k])))];
    this.room.presence({ at }).catch(() => {});
  }
  // Those who are riding, as far as we can tell.
  get riding() { return [...this.all.values()].filter(f => f.past.length > 1 && performance.now() - f.heard < LOST); }
}
