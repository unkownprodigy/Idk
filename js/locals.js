// The people he can talk to: who everybody in town is, what they say, what they want, and the box their words are in.
import { LOCALS, KEEPERS, GOODS, CALLED } from './folk.js';
import { speak, hush, mouth, fetchVoice } from './audio.js';
import { UNITS } from './units.js';
import { padOn, called } from './pad.js';

const MEN = 'Andre Luis Trevor Malik Ben Diego Nate Owen Jamal Pete Leo Victor Sean Hugo Ravi Cole Isaac Theo Marco Eli Darius Kurt Felix Reggie Jonah Mateo Stan Wes Abdul Chris Ty Roman Lamar Joel Bruno Kyle Emmett Paul Rashid Dean'.split(' ');
const WOMEN = 'Maya Keisha Rosa Hana Beth Carmen Lola Simone Nina Yara Grace Tiana Opal Vera Noor Ada Pilar Joss Mei Kim Rita Elena Faye Tori Gwen Imani Dana Lucia Paige Sana Hope Cleo Marta Skye Anya Bianca Nell Jada Wren Selma'.split(' ');
const RATES = [1, 0.94, 1.07, 0.9, 1.11, 0.97, 1.04, 0.92, 1.09, 0.88, 1.13, 0.955, 1.02]; // the same recording higher or lower, and it is somebody else

// Everybody in the crowd gets a voice and a name. Side by side they are always different people, and no two in town sound quite alike.
export function name(folk, from = 0) { // from: how many had one before
  const seen = { true: from, false: from }, pool = { true: LOCALS.filter(l => l.man), false: LOCALS.filter(l => !l.man) }, names = { true: MEN, false: WOMEN };
  folk.forEach(f => {
    const n = seen[f.man]++, list = pool[f.man], round = Math.floor(n / list.length), who = list[n % list.length], k = n - list.length;
    f.who = { ...who, rate: RATES[round % RATES.length] * (1 + Math.floor(round / RATES.length) * 0.012), key: `${who.id}${round}`, told: 0, name: k < 0 ? who.name : names[f.man][k % 40] + (k < 40 ? '' : ` ${'BCDFGHJKLMNPRSTVW'[(Math.floor(k / 40) * 5 + k) % 17]}.`) };
  });
}
export const keeper = u => {
  const list = KEEPERS[u.name], n = UNITS.filter(o => o.name === u.name).indexOf(u), who = list[n % 2], round = Math.floor(n / 2);
  return { ...who, rate: RATES[round % RATES.length], key: `${who.id}${round}`, told: 0, shop: u.name, name: round ? (who.man ? MEN : WOMEN)[(round * 7 + u.name.length * 3) % 40] : who.name };
};
const WANTS = { fetch: g => `Get ${GOODS[g][0]}`, drop: g => `Take it to ${CALLED[g]}`, wheelie: n => `Hold a wheelie for ${n} seconds`, flip: () => 'Land a backflip' };

export class Talk {
  // hooks: what the game does: pay(dollars, from), buy(dollars), said(text), got(what it does, its name), did()
  constructor($, hooks) {
    Object.assign(this, { $, hooks, on: false, f: null, who: null, errand: null, helped: new Set(), left: 0, open: 0, hands: 0, picks: [] });
    $('picks').addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.pick(+b.dataset.n); });
  }
  // Starts a talk. f: the person, people: the crowd he is in, yaw: the way he turns to look at him.
  begin(f, people, yaw) {
    if (this.on) this.end();
    Object.assign(this, { on: true, f, people, who: f.who, over: false });
    people.meet(f); this.yaw = people.uniforms.talk.value.z = yaw;
    document.body.classList.add('talking'); this.$('who').textContent = f.who.name;
    const e = this.errand;
    if (e && e.f === f && e.done) { this.errand = null; this.helped.add(f.who.key); this.say('thanks'); this.hooks.pay(e.cash, f.who.name); return this.offer([['Any time', () => this.bye()]]); }
    if (e && e.f === f) { this.say('ask'); return this.offer([['I am on it', () => this.bye(true)], ['Forget it', () => { this.errand = null; this.hooks.said('Errand dropped'); this.bye(); }]]); }
    this.say('hello'); this.topics();
  }
  topics() {
    const { who, errand: e } = this, list = [];
    if (who.shop) {
      const [what, cost, does] = GOODS[who.shop];
      if (e && !e.done && e.kind === 'drop' && e.what === who.shop) list.push(['I have a delivery for you', () => { this.finish(); this.say('sold'); this.topics(); }]);
      list.push([cost ? `Buy ${what}  $${cost}` : does === 'roof' ? 'Where is the elevator?' : `Get ${what}`, () => {
        if (cost && !this.hooks.buy(cost)) { this.say('broke'); return this.topics(); }
        this.say('sold');
        if (e && !e.done && e.kind === 'fetch' && e.what === who.shop) this.finish(); else this.hooks.got(does, what);
        if (this.on) this.topics();
      }]);
    } else if (!e && !this.helped.has(who.key)) list.push(['Need anything?', () => { this.say('ask'); this.offer([[`${WANTS[who.want[0]](who.want[1])}  $${who.want[2]}`, () => this.take()], ['Not right now', () => this.bye()]]); }]);
    const tales = who.shop ? 'ab' : 'abc';
    list.push(['What is new?', () => { this.say(tales[who.told++ % tales.length]); this.topics(); }], ['See you', () => this.bye()]);
    this.offer(list);
  }
  take() {
    const { who, f, people } = this, [kind, what, cash] = who.want;
    this.errand = { f, people, name: who.name, kind, what, cash, done: false, at: people.where(f, {}) };
    this.hooks.said(WANTS[kind](what)); this.bye(true);
  }
  finish() { const e = this.errand; if (!e || e.done) return; e.done = true; this.hooks.said(`Done. Go back to ${e.name}`); this.hooks.did(); }
  // What he does on the bike, for whoever wants to see it. long: how long a wheelie has lasted.
  saw(what, long = 0) { const e = this.errand; if (e && !e.done && (e.kind === 'wheelie' && what === 'wheelie' && long >= e.what || e.kind === 'flip' && what === 'flip')) this.finish(); }
  // One line for the corner of the screen, and where it leads.
  goal(x, z) {
    const e = this.errand; if (!e) return null;
    if (e.done) return { text: `Go back to ${e.name}`, at: [e.at.x, e.at.z] };
    if (e.kind === 'wheelie' || e.kind === 'flip') return { text: WANTS[e.kind](e.what), at: null };
    if (!e.unit) { let least = 1e9; for (const u of UNITS) if (u.name === e.what) { const far = Math.hypot(u.x - e.at.x, u.z - e.at.z) + 0.25 * Math.hypot(u.x - x, u.z - z); if (far < least) { least = far; e.unit = u; } } }
    return { text: e.kind === 'fetch' ? `Buy ${GOODS[e.what][0]}` : `Go to ${CALLED[e.what]}`, at: [e.unit.x + e.unit.nx * 3, e.unit.z + e.unit.nz * 3] };
  }
  say(key) {
    const { who } = this.f;
    this.$('line').textContent = who.lines[key];
    this.left = speak(who.id, key, { rate: who.rate });
  }
  offer(list) {
    this.picks = list;
    this.$('picks').replaceChildren(...list.map(([text], i) => { const b = document.createElement('button'), n = document.createElement('i'), s = document.createElement('span'); b.dataset.n = i; n.textContent = padOn() ? called([0, 2, 3, 5][i]) : i + 1; s.textContent = text; b.append(n, s); return b; }));
  }
  pick(n) { const p = this.picks[n]; if (this.on && p) p[1](); }
  bye(quick) { if (!quick) this.say('bye'); this.over = true; this.offer([]); this.wait = quick ? 0.2 : Math.min(this.left, 2.2) + 0.2; }
  end() {
    if (!this.on) return;
    this.on = false; this.people.meet(null); this.f = this.who = null; this.picks = [];
    if (!this.over) hush();
    document.body.classList.remove('talking');
  }
  // He bumped into somebody.
  ouch(f, near) { if (this.on || this.left > 0) return; this.left = speak(f.who.id, 'hey', { rate: f.who.rate, volume: near }); }
  near(f) { if (f && f.who.id !== this.heard) { this.heard = f.who.id; fetchVoice(f.who.id); } }
  update(dt, clock) {
    this.left = Math.max(0, this.left - dt);
    if (!this.on) return;
    if (this.over && (this.wait -= dt) <= 0) return this.end();
    const loud = mouth(), speaking = this.left > 0, open = !speaking ? 0 : loud ?? 0.35 + 0.35 * Math.sin(clock * 17) * Math.sin(clock * 7.3);
    this.open += (Math.max(0, open) - this.open) * (1 - Math.exp(-dt * 24));
    const go = speaking ? 0.34 + 0.34 * Math.sin(clock * 2.6) * Math.sin(clock * 1.1 + 1) + 0.12 * Math.sin(clock * 5.1) : 0.04;
    this.hands += (go - this.hands) * (1 - Math.exp(-dt * 5));
    const t = this.people.uniforms.talk.value; t.x = this.open; t.y = Math.max(0, this.hands); t.z = this.yaw;
  }
}
