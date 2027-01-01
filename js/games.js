// Ways to play, besides the missions. Each says where it is played and what happens there; main.js sends him, shows the line at the top and pays him.
// G: what main.js lets a game see and do. Fetched the first time he opens the page.
import { UNITS } from './config.js';
import * as land from './land.js';
import { place, wrap, gap, EDGE } from './ramps.js';
import { TRICKS } from './score.js';
import { Pack, Squad, Chopper, Horde, Buddy, Trail, Slide } from './actors.js';
import { PLACES } from './maps.js';
import { school } from './school.js';
import { duel } from './split.js';
import { live } from './live.js';
import { bowling, slalom, carJump, lights, memory, speedTrap, balloons, coinRush, coffee, stoppies } from './party.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), pick = l => l[Math.random() * l.length | 0], TAU = Math.PI * 2, near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const clockOf = s => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const m = u => Math.round(u / UNITS), spotOf = name => PLACES.flatMap(p => p.spots).find(s => s.name === name);
const secs = v => clockOf(v), metres = v => `${v.toLocaleString('en-US')} m`, points = v => v.toLocaleString('en-US');

// A way through the streets from where he is: points every 12 units, this long in all.
export function path(G, long) {
  const { here } = G, out = (G.abroad.on ? G.abroad.drive : G.streets).path?.(here, long); if (out?.length > 10) return out;
  const pts = []; let x = here.x, z = here.z, yaw = here.yaw; // no streets: wherever there is room
  for (let s = 0; s < long; s += 12) { let best = yaw, most = -9; for (const a of [0, 0.2, -0.2, 0.5, -0.5, 1, -1, 1.7, -1.7]) { let u = 8; while (u < 90 && land.roomy(x - Math.sin(yaw + a) * u, z - Math.cos(yaw + a) * u)) u += 8; const k = u / 90 - Math.abs(a) * 0.25; if (k > most) { most = k; best = yaw + a; } } yaw = best; x -= Math.sin(yaw) * 12; z -= Math.cos(yaw) * 12; pts.push({ x, z, y: land.height(x, z) }); }
  return pts;
}
// A line of riders who race along a path, each at his own pace.
class Racers {
  constructor(G, n, pts, pace) { this.pack = new Pack(G, n); this.pts = pts; this.pace = pace; this.pack.all.forEach((r, i) => { const p = pts[0]; Object.assign(r, { on: true, s: -i * 4, side: (i % 3 - 1) * 5, x: p.x, z: p.z, y: p.y, yaw: G.here.yaw, k: 0.9 + 0.13 * Math.random() }); }); }
  at(s, o = {}) { const P = this.pts, i = clamp(Math.floor(s / 12), 0, P.length - 2), q = clamp(s / 12 - i, -2, 1), a = P[i], b = P[i + 1]; o.x = a.x + (b.x - a.x) * q; o.z = a.z + (b.z - a.z) * q; o.y = a.y + (b.y - a.y) * clamp(q, 0, 1); o.yaw = Math.atan2(a.x - b.x, a.z - b.z); return o; }
  step(dt, go, his) { // his: how far he has come, so that nobody runs away from him or is left for good
    const p = {}, q = {}; for (const r of this.pack.all) { const back = his - r.s; this.at(r.s + 20, q); this.at(r.s, p); const bend = Math.abs(Math.atan2(Math.sin(q.yaw - p.yaw), Math.cos(q.yaw - p.yaw))); const want = go ? this.pace * r.k * (1 + clamp(back / 700, -0.14, 0.24)) * (1 - 0.5 * Math.min(1, bend)) : 0; r.v += clamp(want - r.v, -40 * dt, 17 * dt); r.s += r.v * dt;
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw); let k = 1; while (k > 0.1 && !land.roomy(p.x + c * r.side * k, p.z - s * r.side * k)) k -= 0.3; k = Math.max(0, k); const e = Math.min(1, dt * 6); r.x += (p.x + c * r.side * k - r.x) * e; r.z += (p.z - s * r.side * k - r.z) * e; r.y += (p.y - r.y) * e; const turn = Math.atan2(Math.sin(q.yaw - r.yaw), Math.cos(q.yaw - r.yaw)); r.yaw += turn * Math.min(1, dt * 5); r.lean = clamp(turn * 1.3, -0.6, 0.6); this.pack.wheelie(r, dt, false); }
    this.pack.draw();
  }
  dispose() { this.pack.dispose(); }
}
// How far along a path he has come.
class Along { constructor(pts) { this.pts = pts; this.i = 0; } step(here) { let best = 1e9, at = this.i; for (let i = this.i; i < Math.min(this.pts.length, this.i + 14); i++) { const d = near(this.pts[i], here); if (d < best) { best = d; at = i; } } if (best < 60) this.i = at; return this.i * 12; } }

// ---------------------------------------------------------------- the police
const chase = spot => G => {
  const squad = new Squad(G, 7), heli = new Chopper(G); let heat = 0.9, t = 0, calls = 0, block = 9, held = 0, safe = 0, level = 1, told = 0, best = 1;
  const g = { goal: { text: 'Outrun the police', left: '' }, cops: squad, hotter: n => { heat = n; },
    step(dt) {
      t += dt; heat += dt * (0.016 + (G.up ? 0.02 : 0) + (G.ride.speed > 70 ? 0.008 : 0)); const now = clamp(Math.floor(heat), 1, 5); best = Math.max(best, now);
      if (now > level) { level = now; G.toast(['', '', 'Two stars. More cars', 'Three stars. Roadblocks', 'Four stars. Helicopter', 'Five stars. Everybody'][now], 'hot', 2200); G.buzz([40, 60, 40]); }
      const me = { x: G.here.x, z: G.here.z, y: G.floor, v: G.ride.speed, yaw: G.here.yaw }; squad.step(dt, me, level / 5); const on = squad.out.length, want = [0, 1, 2, 3, 4, 5][level];
      if ((calls -= dt) < 0 && on < want && t > 1.5) { calls = 2.4; squad.call(); }
      if (level >= 3 && (block -= dt) < 0) { block = 2; const yaw = me.yaw, x = me.x - Math.sin(yaw) * 210, z = me.z - Math.cos(yaw) * 210; if (me.v > 30 && land.roomy(x, z) && squad.block(x, z, yaw)) { block = 17; G.toast('Roadblock ahead', 'hot', 1800); } }
      const lit = heli.step(dt, me, level >= 4), sees = squad.near < 190 || lit; G.siren(clamp(1.1 - squad.near / 210, 0, 1)); G.chopper(clamp(1.1 - heli.far / 420, 0, 1));
      safe = sees || t < 12 ? 0 : safe + dt; held = me.v < 9 && squad.near < 22 ? held + dt : Math.max(0, held - dt);
      if (!G.riding) { if (squad.near < 120 || lit) held += dt * 0.9; }
      for (const c of squad.out) if (c.far < 9 && G.riding && !c.tap) { c.tap = 1; heat += 0.05; G.shove(c); } else if (c.far > 16) c.tap = 0;
      g.goal.text = '★'.repeat(level) + '☆'.repeat(5 - level); g.goal.left = held > 0.4 ? `Busted in ${Math.max(0, 2.6 - held).toFixed(1)}` : safe > 0.5 ? `Hidden ${Math.ceil(9 - safe)}` : clockOf(t); g.goal.late = held > 0.4;
      if (t - told > 30) { told = t; G.pay(60 * level, 'Still free'); }
      if (held > 2.6) return G.over({ title: 'Busted', won: false, score: Math.round(t), lines: [['You lasted', clockOf(t)], ['Wanted level', `${best} of 5`]], cash: Math.round(t * 4 * best) });
      if (safe > 9) return G.over({ title: 'You got away', won: true, score: Math.round(t), lines: [['Time on the run', clockOf(t)], ['Wanted level', `${best} of 5`]], cash: Math.round(300 + t * 8 * best) });
    },
    stop() { G.siren(0); G.chopper(0); squad.dispose(); heli.dispose(); } };
  return g;
};
function cop(G) { // on the highway, after riders who run
  let n = 0, left = 75, target = null, held = 0, t = 0; const NAMES = ['Kane', 'Roxy', 'Rico', 'Ace'];
  const next = () => { target = G.rival(NAMES[n % 4], ahead => G.top * (0.8 + n * 0.025) * (1 - clamp(ahead / 900, -0.08, 0.3)), 320); held = 0; G.toast(`${NAMES[n % 4]} is running. Catch up`, 'hot', 2200); };
  const g = { goal: { text: 'Stop the riders', left: '' }, blue: true,
    step(dt) {
      if (!target) next(); t += dt; left -= dt; const far = gap(G.d, target.d), side = Math.abs(G.x - target.x), close = Math.abs(far) < 26 && side < 13 && !target.down; held = close && G.riding ? held + dt : Math.max(0, held - dt * 0.6); G.siren(0.45);
      if (!target.down && G.riding && Math.abs(far) < 5 && side < 2.2) held += 0.5 * dt * 4;
      g.goal.text = held > 0.2 ? `Pulling over ${Math.min(99, Math.round(held / 2.2 * 100))}%` : `${NAMES[n % 4]}, ${Math.max(0, m(far))} m ahead`; g.goal.left = clockOf(left); g.goal.late = left < 10;
      if (held > 2.2) { n++; left = Math.min(99, left + 32); G.pay(250 + n * 50, `${NAMES[(n - 1) % 4]} caught`); G.cheer(); target.fall('Stopped by the police'); next(); }
      if (left <= 0) G.over({ title: n ? 'Shift over' : 'They got away', won: n > 1, score: n, lines: [['Riders caught', `${n}`], ['Time', clockOf(t)]], cash: n * 150 });
    }, stop() { G.siren(0); G.rival(null); } };
  return g;
}

// ---------------------------------------------------------------- together
function rideout(G) {
  const pack = new Pack(G, 30), trail = new Trail(); let t = 0, left = 150, most = 5, groups = [], far = 0, was = null, paid = 0; pack.all.slice(0, 5).forEach((r, i) => { Object.assign(r, { on: true, x: G.here.x + Math.sin(G.here.yaw) * (12 + i * 4), z: G.here.z + Math.cos(G.here.yaw) * (12 + i * 4), y: G.floor, yaw: G.here.yaw }); });
  for (let i = 40; i >= 0; i--) trail.add(G.here.x + Math.sin(G.here.yaw) * i * 3.1, G.here.z + Math.cos(G.here.yaw) * i * 3.1, G.floor);
  const line = path(G, 5200), along = new Along(line), waits = [...Array(10)].map((_, i) => line[Math.min(line.length - 1, 26 + i * 38)]).filter(Boolean); let n = 0;
  const g = { goal: { text: 'Pick up riders', left: '' },
    step(dt) {
      t += dt; left -= dt; const me = { x: G.here.x, z: G.here.z }; trail.add(me.x, me.z, G.floor); along.step(me); if (was) far += Math.min(5, near(was, me)); was = me;
      const on = pack.all.filter(r => r.on && !r.wait).length, next = waits[n];
      if (next && pack.all.filter(r => r.wait).length === 0) for (const r of pack.all.filter(r => !r.on).slice(0, 3)) Object.assign(r, { on: true, wait: true, x: next.x + (r.i % 3 - 1) * 5, z: next.z + (r.i % 2) * 4, y: next.y, yaw: G.here.yaw, v: 0, rel: 0, want: 0 });
      if (next && near(next, me) < 34) { n++; for (const r of pack.all) r.wait = false; left += 14; most = Math.max(most, pack.all.filter(r => r.on).length); G.chime([659, 880]); G.toast(`${pack.all.filter(r => r.on).length} riders with you`, 'good', 1500); }
      const waiting = pack.all.filter(r => r.wait); for (const r of waiting) r.on = false; pack.follow(dt, trail, { up: G.up }); for (const r of waiting) r.on = true; pack.draw();
      const lifted = pack.all.filter(r => r.on && !r.wait && r.rel > 0.5).length; if (G.up && lifted > on * 0.6 && on > 7 && t - paid > 9) { paid = t; G.pay(on * 12, `${lifted} riders up at once`); G.cheer(); }
      g.goal.text = `${on} riders`; g.goal.at = next && [next.x, next.z]; g.goal.left = clockOf(left); g.goal.late = left < 15;
      if (left < 0 || !next) G.over({ title: !next ? 'What a rideout' : 'Everybody goes home', won: most > 19, score: most, lines: [['Riders', `${most}`], ['Ridden', metres(m(far))]], cash: most * 45 });
    },
    crash() { const list = pack.all.filter(r => r.on && !r.wait).slice(-4); if (pack.all.filter(r => r.on && !r.wait).length > 6) for (const r of list) r.on = false; },
    things: () => pack.things(), stop() { pack.dispose(); } };
  return g;
}
function bikeGame(G) { // match it or get a letter
  const WORD = 'BIKE', him = 'Ace', T = [0, 1, 2, 3, 5, 6, 7, 8], LONG = [3, 5, 7, 9]; let yours = 0, his = 0, turn = 'his', call = null, t = 3, done = 0, said = 0, mate = null, last = 0;
  const set = () => { const k = Math.random(); call = k < 0.3 ? { text: `${LONG[clamp(said >> 1, 0, 3)]} second wheelie`, test: () => G.wheel > LONG[clamp(said >> 1, 0, 3)] } : (i => ({ text: TRICKS[i].ground.name, i, test: () => G.did(TRICKS[i].ground.name) }))(pick(T.filter(i => i !== last))); last = call.i ?? last; said++; t = 15; G.toast(`${him}: ${call.text}`, 'hot', 2600); G.chime([587, 784]); G.forget(); mate?.show?.(call.i); };
  const g = { goal: { text: `Match ${him}`, left: '' },
    step(dt) {
      mate ||= G.mate(0); t -= dt;
      if (turn === 'his') { if (!call) { if (t < 0) set(); g.goal.text = 'Your turn to copy'; } else { g.goal.text = call.text; if (call.test()) { G.pay(90, 'Matched'); call = null; turn = 'yours'; t = 1.5; } else if (t < 0) { yours++; G.toast(`${WORD.slice(0, yours)}`, 'hot', 2000); G.buzz(60); call = null; t = 2; } } }
      else if (turn === 'yours') { g.goal.text = 'Now you set one'; if (t < -1 && !call) { G.forget(); call = {}; t = 15; } if (call) { const did = G.lastTrick(); if (did) { call = null; turn = 'copy'; t = 3.4; done = did; G.toast(`${him} tries: ${did}`, '', 2200); } else if (t < 0) { call = null; turn = 'his'; t = 1.5; } } }
      else if (t < 0) { const ok = Math.random() < 0.62 - his * 0.06; if (ok) { G.toast(`${him} lands it`, '', 1600); turn = 'yours'; t = 0; } else { his++; G.toast(`${him} misses: ${WORD.slice(0, his)}`, 'good', 2000); G.cheer(); turn = 'yours'; t = 0; } }
      g.goal.left = `You ${WORD.slice(0, yours) || '-'}  ${him} ${WORD.slice(0, his) || '-'}${call && t > 0 ? `  ${Math.ceil(t)}` : ''}`; g.goal.late = call && t < 5;
      if (yours > 3 || his > 3) G.over({ title: his > 3 ? 'You win' : `${him} wins`, won: his > 3, score: his > 3 ? 4 - yours : 0, lines: [['You', WORD.slice(0, yours) || 'No letters'], [him, WORD.slice(0, his) || 'No letters']], cash: his > 3 ? 900 : 100 });
    }, crash() { if (turn === 'his' && call) t = Math.min(t, 0.1); } };
  return g;
}

// ---------------------------------------------------------------- stay alive
function zombies(G) {
  const horde = new Horde(G, G.phone ? 34 : 60); let t = 0, n = 0, health = 100, due = 0, row = 0, rowed = 0, bit = 0;
  const g = { goal: { text: '', left: '' },
    step(dt) {
      t += dt; rowed -= dt; bit -= dt; if (rowed < 0) row = 0; const me = { x: G.here.x, z: G.here.z, yaw: G.here.yaw }, want = Math.min(horde.all.length, 18 + t * 0.6);
      if ((due -= dt) < 0) { due = 0.18; if (horde.all.filter(z => z.on && !z.fly).length < want) horde.rise(me, 45 + Math.random() * 90); }
      for (const z of horde.step(dt, me, 1 + t / 160)) { const v = G.ride.speed; if (!G.riding) { if (bit < 0) { health -= 12; bit = 0.6; } continue; } if (G.ride.air > 0.1 && G.high > 6) continue; if (v > 22) { const up = G.up; horde.hit(z, me.yaw, v); n++; row++; rowed = 2.2; G.thud(0.5, 200, 0.15); G.buzz(12); if (!up) { health -= 7; G.ride.speed *= 0.9; } else G.ride.speed *= 0.985; if (row % 5 === 0) G.pay(row * 6, `${row} in a row`); } else if (bit < 0) { bit = 0.7; health -= 14; G.buzz(50); G.toast('Ride faster', 'hot', 900); } }
      g.goal.text = `${n} down`; g.goal.left = `Health ${Math.max(0, Math.round(health))}  ${clockOf(t)}`; g.goal.late = health < 35;
      if (health <= 0) G.over({ title: 'They got you', won: n > 60, score: n, lines: [['Zombies', `${n}`], ['You lasted', clockOf(t)]], cash: n * 9 });
    }, crash() { health -= 20; }, stop() { horde.dispose(); } };
  return g;
}
function lava(G) {
  let t = 0, down = 0, best = 0; const g = { fair: true, goal: { text: 'Get the front wheel up', left: '' },
    step(dt) { const up = G.up || G.ride.air > 0.1; if (!t && !up) { if ((best += dt) > 20) best = 20; return; } t += dt; down = up ? Math.max(0, down - dt * 0.5) : down + dt; g.goal.text = down > 0.15 ? 'Front wheel up!' : 'The floor is lava'; g.goal.left = `${t.toFixed(1)} s`; g.goal.late = down > 0.15; if (down > 0.15) G.burn(dt); if (down > 1.3) end('The floor got you'); },
    crash() { if (t) end('Down you went'); } };
  const end = title => G.over({ title, won: t > 30, score: Math.round(t * 10) / 10, lines: [['Front wheel up for', `${t.toFixed(1)} s`]], cash: Math.round(t * 14) }); return g;
}
function endless(G) {
  let t = 0, far = 0, was = G.d, v = 60, next = 500; const g = { fair: true, goal: { text: '', left: '' }, push: () => v, traffic: true,
    step(dt) { t += dt; v = Math.min(150, 62 + t * 0.85); far += clamp(gap(was, G.d), 0, 9); was = G.d; const d = m(far); g.goal.text = `${d} m`; g.goal.left = `${G.mph(v)}`; if (d > next) { G.pay(next / 5, `${next} m`); next += 500; } },
    crash(why) { const d = m(far); setTimeout(() => G.over({ title: why, won: d > 2000, score: d, lines: [['Distance', metres(d)], ['Top speed', G.mph(v)]], cash: Math.round(d / 4) }), 1500); g.step = () => {}; } }; return g;
}

// ---------------------------------------------------------------- jobs
const PEOPLE = ['Mia', 'Theo', 'Nora', 'Sam', 'Lena', 'Omar', 'June', 'Kai', 'Ruby', 'Leo'], FOOD = ['Two bowls of ramen', 'Sushi for six', 'Hot dumplings', 'Curry and rice', 'Melon bread', 'Takoyaki'];
const carry = food => G => {
  let t = 0, left = 0, n = 0, at = null, have = false, who = '', buddy = null, mood = 1, total = 0, long = 0, air = 0;
  const go = far => { const p = path(G, far * 1.5); at = p.find(q => near(q, G.here) > far * 0.8) || p.at(-1); long = near(at, G.here); };
  go(240); const g = { goal: { text: '', left: '' },
    step(dt) {
      t += dt; const d = near(at, G.here); if (have) { left -= dt; if (G.up) mood = Math.min(2, mood + dt * 0.03); if (G.ride.air > 0.5 && air < 0.5) mood = Math.min(2, mood + 0.08); air = G.ride.air; } g.goal.at = [at.x, at.z];
      g.goal.text = have ? food ? who : `${who}, ${['hates it', 'so so', 'happy', 'loves it', 'screaming'][clamp(Math.floor(mood * 2), 0, 4)]}` : food ? 'Pick up the food' : 'Pick somebody up'; g.goal.left = have ? clockOf(left) : ''; g.goal.late = have && left < 10;
      if (d < 15 && G.ride.speed < (have ? 60 : 45)) {
        if (!have) { have = true; who = food ? FOOD[n % FOOD.length] : PEOPLE[n % PEOPLE.length]; mood = 1; if (!food) buddy = new Buddy(G, G.dressed(['Ace', 'Rico', 'Jay', 'Roxy', 'Kane'][n % 5])); g.buddy = buddy; go(Math.min(1500, 420 + n * 130)); left = long / 26 + 14; G.chime([659, 880]); G.toast(food ? who : `${who} holds on tight`, 'good', 1700); }
        else { have = false; n++; const pay = Math.round((60 + long / 9 + Math.max(0, left) * 4) * mood); total += pay; G.pay(pay, food ? 'Delivered hot' : `${who} pays`); drop(); go(200 + Math.random() * 160); }
      }
      if (have && left < 0) { drop(); G.over({ title: food ? 'The food went cold' : `${who} took the bus`, won: n > 3, score: n, lines: [[food ? 'Orders' : 'Rides', `${n}`], ['Earned', `$${total.toLocaleString('en-US')}`]], cash: n * 40 }); }
    }, crash() { mood = Math.max(0.3, mood - 0.5); if (have) left -= 4; }, stop() { drop(); } };
  const drop = () => { buddy?.dispose(); buddy = g.buddy = null; }; return g;
};

// ---------------------------------------------------------------- contests
function show(G) {
  let left = 90, t = 0, names = new Map(), sum = 0, out = 0; G.forget(); const g = { goal: { text: 'Put on a show', left: '' },
    step(dt) { t += dt; left -= dt; for (const name of G.moves()) { const k = names.get(name) || 0; names.set(name, k + 1); const v = Math.max(1, 10 - k * 4) * (/flip|spin|Super|Tsunami|Nac|whip|Cliff|Solid/i.test(name) ? 2 : 1); sum += v; if (v > 7) G.cheer(0.5); } g.goal.text = `Crowd ${'▮'.repeat(clamp(Math.round(sum / 18), 0, 10)).padEnd(10, '▯')}`; g.goal.left = clockOf(left); g.goal.late = left < 10;
      if (left < 0) { const base = clamp(sum / 17, 0, 10), marks = [0.3, -0.3, 0].map(k => clamp(Math.round((base + k - out * 0.5) * 10) / 10, 0, 10)), all = marks.reduce((a, b) => a + b) / 3; G.fireworks(6); G.cheer(1); G.over({ title: all > 8 ? 'Standing ovation' : all > 5 ? 'The crowd liked it' : 'A few claps', won: all > 5, score: Math.round(all * 10) / 10, lines: [...marks.map((v, i) => [['Judge Vega', 'Judge Stone', 'Judge Okoye'][i], v.toFixed(1)]), ['Different moves', `${names.size}`]], cash: Math.round(all * 110) }); } },
    crash() { out++; sum = Math.max(0, sum - 12); } }; return g;
}
function climb(G) {
  let t = 0, high = 0, still = 0; const from = G.here.z, g = { goal: { text: '', left: '' },
    step(dt) { t += dt; high = Math.max(high, m(from - G.here.z)); still = G.ride.speed < 4 && t > 3 ? still + dt : 0; g.goal.text = `${high} m`; g.goal.left = `${Math.round(Math.atan(Math.abs(G.ride.slope || 0)) * 57.3)}° steep`; if (still > 1.4 || high > 1080) end(high > 1080 ? 'Over the top' : 'That was it'); }, crash() { end('Too steep'); } };
  let done = false; const end = title => { if (done) return; done = true; G.over({ title, won: high > 500, score: high, lines: [['Climbed', metres(high)], ['Time', clockOf(t)]], cash: Math.round(high * 1.1) }); }; return g;
}
const QUARTER = 1207;
function drag(G) {
  let t = -4.2, far = 0, was = G.d, react = 0, rival = null, his = 0, foul = false, over = 0; const wait = 0.6 + Math.random() * 1.1, green = () => t >= wait;
  const g = { fair: true, tree: 0, closed: true, goal: { text: 'Quarter mile', left: '' },
    step(dt) {
      t += dt; rival ||= G.rival('Kane', () => green() ? G.top * 0.985 : 0, 0); if (green()) his += dt; const step = gap(was, G.d); was = G.d; if (Math.abs(step) < 9) far += step;
      g.tree = t < -2 ? 1 : t < wait - 1.5 ? 2 : t < wait - 1 ? 3 : t < wait - 0.5 ? 4 : !green() ? 5 : foul ? 7 : 6; if (g.tree !== g.was) { g.was = g.tree; if (g.tree > 2 && g.tree < 6) G.chime([392]); else if (g.tree === 6) G.chime([784, 1047]); }
      if (!green() && far > 2.5 && !foul) { foul = true; G.toast('Red light. Too early', 'hot', 2200); G.buzz(90); } if (green() && !react && far > 1) react = t - wait;
      if (t > wait + 3) g.tree = 0; g.goal.text = far < QUARTER ? `${Math.max(0, m(QUARTER - far))} m to go` : 'Finish'; g.goal.left = green() ? `${(t - wait).toFixed(2)} s` : 'Wait for green';
      if (far >= QUARTER && !over) { over = 1; const time = t - wait, lead = gap(rival.d, G.d), won = !foul && (rival.down || lead > 0); if (won) G.fireworks(4); G.over({ title: foul ? 'Too early' : won ? 'You win' : 'Kane wins', won, score: foul ? null : Math.round(time * 100) / 100, lines: [['Time', `${time.toFixed(2)} s`], ['Reaction', foul ? 'Red light' : `${react.toFixed(3)} s`], ['Finish speed', G.mph(G.ride.speed)], ['Kane', rival.down ? 'Fell' : `${Math.abs(m(lead))} m ${lead > 0 ? 'behind' : 'ahead'}`]], cash: won ? 700 : 80 }); }
    }, crash() { over = 1; G.over({ title: 'You did not finish', won: false, score: null, lines: [], cash: 0 }); }, hold: () => t < -3.2, stop() { G.rival(null); } };
  return g;
}
const LAPS = 2;
const race = (spot, n, far) => G => {
  const pts = path(G, far), along = new Along(pts), gates = []; for (let i = 24; i < pts.length - 2; i += 24) gates.push(i); gates.push(pts.length - 1); const racers = new Racers(G, n, pts, G.top * 0.5); let t = -3.3, k = 0, beep = 4;
  const g = { hold: () => t < 0, goal: { text: '', left: '' },
    step(dt) { t += dt; const c = Math.ceil(-t); if (t < 0 && c < beep && c > 0) { beep = c; G.toast(`${c}`, 'good', 800); G.chime([392]); } else if (t >= 0 && beep) { beep = 0; G.toast('Go!', 'good', 900); G.chime([784, 1047]); } const his = along.step(G.here); racers.step(dt, t >= 0, his); const p = pts[gates[k]]; if (near(p, G.here) < 30) { k++; G.chime([659, 988]); G.buzz(20); if (k >= gates.length) { const before = racers.pack.all.filter(r => r.s >= (pts.length - 2) * 12).length, pos = before + 1; if (pos === 1) G.fireworks(5); return G.over({ title: pos === 1 ? 'First place' : `Place ${pos} of ${n + 1}`, won: pos === 1, score: Math.round(t * 10) / 10, lines: [['Time', clockOf(t)], ['Place', `${pos} of ${n + 1}`]], cash: [1100, 600, 350][pos - 1] || 120 }); } }
      const q = pts[gates[Math.min(k, gates.length - 1)]], pos = 1 + racers.pack.all.filter(r => r.s > his + 4).length; g.goal.at = [q.x, q.z]; g.goal.finish = k === gates.length - 1; g.goal.text = `Place ${pos} of ${n + 1}`; g.goal.left = `${k}/${gates.length}  ${clockOf(t)}`; if (t > 420) G.over({ title: 'Too slow', won: false, score: null, lines: [], cash: 0 }); },
    things: () => racers.pack.things(), stop() { racers.dispose(); } };
  return g;
};
function motocross(G) {
  const R = G.abroad.arena.spec.route, pts = []; for (let i = 0; i < R.length; i++) { const a = R[i], b = R[(i + 1) % R.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = 0; u < l; u += 12) pts.push({ x: a[0] + (b[0] - a[0]) * u / l, z: a[1] + (b[1] - a[1]) * u / l + 20000, y: 0 }); } const lap = [...pts]; for (let i = 1; i < LAPS; i++) pts.push(...lap); for (const p of pts) p.y = land.height(p.x, p.z);
  const racers = new Racers(G, 5, pts, G.top * 0.42), along = new Along(pts); let t = -3.3, beep = 4, next = 8; const g = { hold: () => t < 0, goal: { text: '', left: '' },
    step(dt) { t += dt; const c = Math.ceil(-t); if (t < 0 && c < beep && c > 0) { beep = c; G.toast(`${c}`, 'good', 800); G.chime([392]); } else if (t >= 0 && beep) { beep = 0; G.toast('Go!', 'good', 900); G.cheer(1); } const his = along.step(G.here); racers.step(dt, t >= 0, his); if (along.i > next) next = along.i + 8; const q = pts[Math.min(pts.length - 1, next)], pos = 1 + racers.pack.all.filter(r => r.s > his + 4).length; g.goal.at = [q.x, q.z]; g.goal.text = `Place ${pos} of 6`; g.goal.left = `Lap ${Math.min(LAPS, 1 + Math.floor(along.i / lap.length))} of ${LAPS}  ${clockOf(t)}`;
      if (along.i >= pts.length - 3) { if (pos === 1) G.fireworks(8); G.cheer(1); G.over({ title: pos === 1 ? 'First place' : `Place ${pos} of 6`, won: pos === 1, score: Math.round(t * 10) / 10, lines: [['Time', clockOf(t)], ['Place', `${pos} of 6`]], cash: [1000, 550, 300][pos - 1] || 100 }); } }, stop() { racers.dispose(); } };
  return g;
}
function avalanche(G) {
  const from = G.here.z, slide = new Slide(G), end = 20000 - G.abroad.arena.spec.half[1]; let t = 0, front = from + 170, done = false; const over = (title, won) => { if (done) return; done = true; const far = m(from - G.here.z); G.over({ title, won, score: far, lines: [['Distance', metres(far)], ['Time', clockOf(t)]], cash: won ? 1300 : Math.round(far * 0.7) }); };
  const g = { goal: { text: 'Outrun the snow', left: '' }, step(dt) { t += dt; const back = front - G.here.z; front -= dt * clamp(30 + t * 0.55 + Math.max(0, back - 230) * 0.25, 0, 130); slide.step(dt, front, G); const ahead = m(front - G.here.z); g.goal.text = `${m(from - G.here.z)} m`; g.goal.left = `Snow ${Math.max(0, ahead)} m behind`; g.goal.late = ahead < 30; if (ahead < 30 && !G.calm) G.rumble(1 - ahead / 30); if (front - G.here.z < 3) over('Buried', false); else if (G.here.z < end + 130) { G.fireworks(5); over('You made it down', true); } }, stop() { slide.dispose(); } }; return g;
}
function bridge(G) { // the whole way over, on one wheel
  let t = 0, far = 0, down = 0, was = null; const LONG = 1400, g = { goal: { text: 'Lift the front wheel', left: '' }, step(dt) { const me = { x: G.here.x, z: G.here.z }; if (G.up) { if (was) far += Math.min(6, near(me, was)); t += dt; down = 0; } else if (far && (down += dt) > 0.7) { if (m(far) > 40) G.toast(`${m(far)} m. Again from the start`, 'hot', 2200); G.best(m(far)); far = t = down = 0; } was = me; g.goal.text = far ? `${m(far)} of ${m(LONG)} m` : 'Lift the front wheel'; g.goal.left = far ? clockOf(t) : ''; if (far > LONG) { G.fireworks(6); G.over({ title: 'The whole bridge', won: true, score: m(far), lines: [['On one wheel', metres(m(far))], ['Time', clockOf(t)]], cash: 2500 }); } } }; return g;
}

// A friend's wheelie to beat, from a link.
export const beatIt = (sec, where) => ({ group: '', id: 'beat', name: 'Beat your friend', where: where || 'road', less: false, read: v => `${v.toFixed(1)} s`, make(G) { let best = 0, left = 180; return { fair: true, goal: { text: '', left: '' }, step(dt) { left -= dt; best = Math.max(best, G.wheel); this.goal.text = `Beat ${sec.toFixed(1)} s`; this.goal.left = `${(G.wheel || best).toFixed(1)} s  ${clockOf(left)}`; if (G.wheel > sec && !this.won) { this.won = true; G.fireworks(5); G.cheer(1); G.toast('You beat it. Keep going', 'good', 2200); } if (left < 0 && !G.up || this.won && !G.up) G.over({ title: best > sec ? 'You beat your friend' : 'Not this time', won: best > sec, score: Math.round(best * 10) / 10, lines: [['You', `${best.toFixed(1)} s`], ['Your friend', `${sec.toFixed(1)} s`]], cash: best > sec ? 600 : 50 }); } }; } });

// group, id, name, what it is, where, how a record reads, whether less is better, and the game itself. Records are kept by id.
const ENTRIES = [
  ['Learn', 'school', 'Trick school', 'Twelve lessons, one trick at a time', 'road', v => `${v} lessons`, 0, school],
  ['Chases', 'chase', 'Police chase', 'Five wanted levels, roadblocks, a helicopter', 'coast', secs, 0, chase()],
  ['Chases', 'cop', 'Be the cop', 'Lights on. Stop the riders who run', 'road', points, 0, cop],
  ['Chases', 'manhattan', 'Outrun the cops in Manhattan', 'The same chase on the real streets', 'Times Square', secs, 0, chase()],
  ['Together', 'rideout', 'Bike life rideout', 'Pick up riders and lead thirty through the city', 'coast', points, 0, rideout],
  ['Together', 'bike', 'Game of BIKE', 'Match the trick or get a letter', 'road', points, 0, bikeGame],
  ['Together', 'live', 'Live race', 'Friends in your game, up to 8. Start it on the Friends page', 'road', v => `${v} s`, 0, live],
  ['Together', 'split', 'Split screen', 'Two players, one screen, two controllers', 'road', v => `${v} s`, 0, duel],
  ['Races', 'drag', 'Drag race', 'A quarter mile and a real light tree', 'road', v => `${v.toFixed(2)} s`, 1, drag],
  ['Races', 'moto', 'Motocross', 'Two laps of the stadium', { arena: 'stadium' }, v => `${v} s`, 1, motocross],
  ['Races', 'street', 'Street race', 'Checkpoints through Coast City', 'coast', v => `${v} s`, 1, race(null, 5, 3600)],
  ['Races', 'paris', 'Paris street race', 'From the Arc de Triomphe, past real corners', 'Arc de Triomphe', v => `${v} s`, 1, race(null, 5, 4200)],
  ['Races', 'tokyo', 'Tokyo street race', 'Shinjuku by night', 'Shinjuku', v => `${v} s`, 1, race(null, 5, 3600)],
  ['Alone', 'endless', 'Endless run', 'It only gets faster', 'road', metres, 0, endless],
  ['Alone', 'lava', 'The floor is lava', 'The front wheel can\'t touch the ground', { arena: 'volcano' }, v => `${v} s`, 0, lava],
  ['Alone', 'hill', 'Hill climb', 'Steeper and steeper', { arena: 'hill' }, metres, 0, climb],
  ['Alone', 'snow', 'Avalanche', 'Stay ahead of the snow', { arena: 'snow' }, metres, 0, avalanche],
  ['Alone', 'zombies', 'Zombie night', 'Wheelie through the crowd. Slow down and they bite', { arena: 'mall' }, points, 0, zombies],
  ['Alone', 'bridge', 'Wheelie the Brooklyn Bridge', 'End to end, never put it down', 'Brooklyn Bridge', metres, 0, bridge],
  ['Jobs', 'taxi', 'Taxi', 'They hold on. Tips for wheelies', 'coast', points, 0, carry(false)],
  ['Jobs', 'food', 'Food run in Tokyo', 'Hot noodles through Shibuya', 'Shibuya', points, 0, carry(true)],
  ['Jobs', 'show', 'Stunt show', '90 seconds, three judges, a full house', { arena: 'stadium' }, v => `${v.toFixed(1)}`, 0, show],
  ['Party', 'bowling', 'Bike bowling', 'You are the ball. Five throws', { arena: 'airfield' }, points, 0, bowling],
  ['Party', 'slalom', 'Slalom', 'Twenty-two gates, mind the cones', { arena: 'airfield' }, v => `${v} s`, 1, slalom],
  ['Party', 'cars', 'Car jump', 'Jump a row of cars. It gets longer', { arena: 'airfield' }, v => `${v} cars`, 0, carJump],
  ['Party', 'lights', 'Red light, green light', 'Move on red and you go back', { arena: 'airfield' }, v => `${v} s`, 1, lights],
  ['Party', 'memory', 'Trick memory', 'Watch the tricks, then do them in order', 'road', v => `${v} tricks`, 0, memory],
  ['Party', 'speed', 'Perfect speed', 'Cross each line at just the right speed', { arena: 'airfield' }, points, 0, speedTrap],
  ['Party', 'balloons', 'Balloon pop', 'Sixty seconds. The gold ones are high up', { arena: 'airfield' }, points, 0, balloons],
  ['Party', 'coins', 'Coin rush', 'Coins count double on one wheel', { arena: 'airfield' }, v => `${v} coins`, 0, coinRush],
  ['Party', 'coffee', 'Hot coffee', 'Get it there without spilling', 'road', v => `${v}%`, 0, coffee],
  ['Party', 'stoppie', 'Longest stoppie', 'How far can you go on the front wheel?', { arena: 'airfield' }, v => `${v} m`, 0, stoppies],
];
const HOUR = { manhattan: 2, tokyo: 2, food: 2, chase: 2, zombies: 2, bridge: 1, drag: 2 };
export const GAMES = ENTRIES.map(([group, id, name, about, where, read, less, make]) => ({ group, id, name, about, read, less: !!less, make, hour: HOUR[id], where: typeof where === 'string' && !['coast', 'road'].includes(where) ? spotOf(where) : where }));
export const gameOf = id => GAMES.find(g => g.id === id);
export { Buddy, TAU, EDGE, place, wrap };
