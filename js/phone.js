// His phone: messages and calls from the crew, his videos with their followers, and the blocks that the crews of Coast City fight over.
// Everything here is rules and words; main.js tells it what happens out on the road.
const pick = (l, r = Math.random()) => l[r * l.length | 0], money = n => `$${Math.round(n).toLocaleString('en-US')}`, clean = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
export const short = n => n < 1000 ? `${n}` : n < 1e4 ? `${Math.floor(n / 100) / 10}K` : n < 1e6 ? `${Math.floor(n / 1000)}K` : `${Math.floor(n / 1e5) / 10}M`;
const DAY = 864e5, dayOf = now => Math.floor(now / DAY);

// ---- Who writes, and when. on: what happened. if: whether it counts. once: only ever one time; else how many minutes until it may come again. act: [words, what it opens].
export const WHO = { Ace: '#c9302c', Kane: '#2f8f5b', Roxy: '#b6418f', Rico: '#2d62a3', Mom: '#a8793d', 'Dex from the shop': '#6b7178', Sponsor: '#c79a2b', Unknown: '#3a3d41' };
export const RULES = [
  { id: 'hi', who: 'Ace', on: 'menu', once: 1, text: ['Yo, this is Ace. New number? Save mine.', 'We ride every night. Pull up whenever.'], act: ['Lead a rideout', 'game:rideout'] },
  { id: 'first', who: 'Kane', on: 'trick', once: 1, if: e => e.worth > 60, text: ['Who taught you that?? I got it on video. It\'s already up.'], act: ['See your videos', 'feed'] },
  { id: 'best', who: 'Roxy', on: 'best', wait: 20, if: e => e.time > 6, text: e => [`${e.time.toFixed(1)} seconds on one wheel. ${e.time > 25 ? 'That\'s not normal.' : 'Okay, I see you.'}`, 'Bet you can\'t do it on the bridge.'], act: ['Wheelie the bridge', 'game:bridge'] },
  { id: 'fell', who: 'Mom', on: 'crash', wait: 45, if: e => e.n % 4 === 3, text: () => [pick(['Somebody sent me a video of you falling. Are you wearing your helmet?', 'I heard sirens. Please tell me that wasn\'t you.', 'Dinner is at eight. Come home in one piece.'])] },
  { id: 'scratch', who: 'Dex from the shop', on: 'crash', wait: 60, if: e => e.scuffs > 0.35, text: ['Saw your bike. What did you do to it??', 'Bring it in, I\'ll polish it up.'], act: ['To the garage', 'page:garage'] },
  { id: 'dirty', who: 'Dex from the shop', on: 'menu', wait: 90, if: e => e.dirt > 0.6, text: ['That bike needs a wash. I can\'t even see the color.'], act: ['To the garage', 'page:garage'] },
  { id: 'level5', who: 'Rico', on: 'level', once: 1, if: e => e.level >= 5, call: true, text: ['It\'s Rico. Listen.', 'Everybody\'s talking about you. Even the other crews.', 'They want to race you through Coast City. Tonight.'], act: ['Race them', 'game:street'] },
  { id: 'level10', who: 'Unknown', on: 'level', once: 1, if: e => e.level >= 10, call: true, text: ['You don\'t know me. I know you.', 'I run Night Shift. This city has twelve blocks and you don\'t own one of them.', 'Come and take one. If you can.'], act: ['See the blocks', 'blocks'] },
  { id: 'rich', who: 'Ace', on: 'menu', once: 1, if: e => e.cash > 1e4, text: ['Ten grand?! Drinks are on you.', 'Or get that auto wheelie box, it holds the balance for you.'], act: ['To the garage', 'page:garage'] },
  { id: 'paris', who: 'Roxy', on: 'menu', once: 1, if: e => e.cash > 1500, call: true, text: ['Hey! Guess where I am.', 'Paris! The roads around the arch are crazy.', 'There\'s a race here tonight. Get on a plane!'], act: ['Fly to the race', 'game:paris'] },
  { id: 'tokyo', who: 'Kane', on: 'menu', once: 1, if: e => e.level >= 7, text: ['Tokyo. Shinjuku. Midnight. Five riders.', 'They ride on the left, don\'t forget.'], act: ['Race in Tokyo', 'game:tokyo'] },
  { id: 'busted', who: 'Rico', on: 'busted', wait: 30, text: ['They got you?? I got you out. You owe me one.'] },
  { id: 'won', who: 'Ace', on: 'game', wait: 25, if: e => e.won, text: e => [pick([`You won ${e.name}? Let's gooo`, `${e.name}: done. What's next?`, 'I told everybody you\'d win that.'])] },
  { id: 'lost', who: 'Kane', on: 'game', wait: 35, if: e => !e.won, text: e => [`Heard about ${e.name}. Go again, you almost had it.`], act: e => ['Try again', `game:${e.id}`] },
  { id: 'bmx', who: 'Roxy', on: 'menu', once: 1, if: e => e.bikes > 2, text: e => [`Is that a new ${e.bike}?? Let me ride it.`, 'Bring it to the stunt show.'], act: ['Stunt show', 'game:show'] },
  { id: 'drag', who: 'Rico', on: 'menu', wait: 400, if: e => e.level >= 3, text: ['Quarter mile, right now. Loser buys tacos.'], act: ['Drag race', 'game:drag'] },
  { id: 'taxi', who: 'Dex from the shop', on: 'menu', wait: 500, if: e => e.cash < 400, text: ['Short on cash? I know people who need a ride.'], act: ['Drive the taxi', 'game:taxi'] },
  { id: 'police', who: 'Unknown', on: 'menu', wait: 700, if: e => e.level >= 4, call: true, text: ['They know your bike.', 'Five cars are looking for you in Coast City.', 'Run.'], act: ['Run', 'game:chase'] },
  { id: 'battle', who: 'Ace', on: 'menu', wait: 2880, if: e => e.battle && e.level >= 2, text: ['Weekend battle is on. Four crews, one winner.', 'Every wheelie you land is points for us.'], act: ['See the battle', 'battle'] },
  { id: 'attack', who: 'Ace', on: 'attack', wait: 0, text: e => [`${e.crew} took ${e.block} from us last night.`, 'We\'re getting it back.'], act: ['See the blocks', 'blocks'] },
];

// ---- The blocks
export const CREWS = [['Night Shift', '#6d5bd0'], ['Block 9', '#d0642b'], ['Chrome Saints', '#8d979d']];
export const BLOCKS = [['Pier', 'rideout'], ['Boardwalk', 'street'], ['Lifeguard Row', 'endless'], ['Neon Strip', 'show'], ['Downtown', 'chase'], ['The Mall', 'zombies'], ['Gas Alley', 'drag'], ['Stadium', 'moto'], ['Old Town', 'bike'], ['The Docks', 'cop'], ['Hillside', 'hill'], ['Airport Road', 'taxi']];
const PAYS = 120, MOST_DAYS = 3;
const MARKS = [[100, 250], [1000, 750], [5000, 1500], [10000, 2500], [50000, 6000], [100000, 12000], [500000, 30000], [1000000, 75000]];
const FANS = ['mikey.rides', 'wheelie_wendy', 'southside12', 'bikelife.tay', 'noellanes', 'jaybird', 'onewheelkay', 'miamivice_', 'dre.sendit', 'lil.throttle', 'gasgasgabi', 'skatepark_lu'];
const SAID = ['No way', 'How is that even possible', 'Bro has no fear', 'Teach me', 'The way he saved it', 'My mom said no', 'This is art', 'Do it with no hands', 'Ride with us!!', 'I watched this nine times', 'Helmet check', 'Cleanest I\'ve seen all week'];

export class Phone {
  // M: { save, store, now(), open(act), toast, chime, kaching, ring, state() }
  constructor(M) {
    this.M = M; const s = M.save.phone ||= {}; s.msgs ||= []; s.seen ||= {}; s.posts ||= []; s.fans ||= 0; s.mark ||= 0; s.own ||= BLOCKS.map((_, i) => i * 7 % 3); s.day ||= dayOf(M.now()); s.since ||= s.day; s.falls ||= 0;
    this.s = s; this.tab = 'messages'; this.who = null; this.call = null; this.taking = null; this.lately = M.now();
  }
  open_(a) { this.M.open(a); }
  get unread() { return this.s.msgs.filter(m => !m.read).length; }
  get mine() { return this.s.own.filter(o => o === 9).length; }
  // ---- Something happened
  tell(on, e = {}) {
    const { M, s } = this, now = M.now(); e = { ...M.state(), ...e }; if (on === 'crash') e.n = ++s.falls;
    for (const r of RULES) {
      if (r.on !== on || (r.once ? s.seen[r.id] : now - (s.seen[r.id] || 0) < (r.wait || 0) * 6e4)) continue; if (r.if && !r.if(e)) continue;
      if (on === 'menu' && now - (s.last || 0) < 9e4) continue; // one at a time
      if (r.call && this.call) continue;
      const text = typeof r.text === 'function' ? r.text(e) : r.text, act = typeof r.act === 'function' ? r.act(e) : r.act; s.seen[r.id] = s.last = now;
      const m = { w: r.who, t: text, a: act || null, at: now, read: false }; if (r.call) m.call = true; s.msgs.push(m); if (s.msgs.length > 40) s.msgs.shift(); M.store();
      if (r.call) { this.call = { m, line: -1, t: 0 }; M.changed?.(); } else { M.buzz?.(); M.changed?.(m); } return m;
    }
    return null;
  }
  // A trick or a wheelie somebody filmed. worth: about what it paid in dollars.
  post(worth, name) {
    const { s, M } = this; if (worth < 40) return 0; const grow = Math.round((worth ** 0.85) * (0.5 + Math.random() * 0.7) * (1 + Math.min(6, s.fans ** 0.28) / 2)), was = s.fans; s.fans += grow;
    const p = { n: name, likes: Math.round(grow * (4 + Math.random() * 9)), plus: grow, by: pick(FANS), says: pick(SAID), at: M.now() }; if (worth > 90 || !s.posts.length) { s.posts.unshift(p); s.posts.length = Math.min(s.posts.length, 12); }
    while (s.mark < MARKS.length && s.fans >= MARKS[s.mark][0]) { const [n, pay] = MARKS[s.mark++]; M.save.cash += pay; s.msgs.push({ w: 'Sponsor', t: [`${n.toLocaleString('en-US')} followers! We want our name on your bike.`, `${money(pay)} is on its way.`], a: ['See your videos', 'feed'], at: M.now(), read: false }); M.toast(`${short(n)} followers  +${money(pay)}`, 'good', 2800); M.kaching(0.5); }
    if (was !== s.fans) M.store(); this.tell('trick', { worth, name }); return grow;
  }
  // ---- Blocks. A new day: the other crews come for what is his, one block a day at most two, and leave him the last one.
  dawn() {
    const { s, M } = this, today = dayOf(M.now()); if (today <= s.day) return; const days = Math.min(3, today - s.day); s.day = today;
    for (let k = 0; k < days; k++) { const his = s.own.map((o, i) => o === 9 ? i : -1).filter(i => i >= 0); if (his.length < 2) break; if (Math.random() > 0.35 + his.length * 0.04) continue; const i = pick(his), c = Math.random() * 3 | 0; s.own[i] = c; this.tell('attack', { crew: CREWS[c][0], block: BLOCKS[i][0] }); }
    M.store();
  }
  due() { const d = Math.min(MOST_DAYS, dayOf(this.M.now()) - this.s.since); return d * this.mine * PAYS; }
  collect() { const n = this.due(); if (!n) return 0; this.s.since = dayOf(this.M.now()); this.M.save.cash += n; this.M.store(); this.M.kaching(0.7); return n; }
  attack(i) { this.taking = i; this.M.open(`game:${BLOCKS[i][1]}`); }
  // A way to play is over.
  over(id, name, won) {
    const { s, M, taking } = this; this.taking = null;
    if (taking !== null && BLOCKS[taking][1] === id) { const [block] = BLOCKS[taking], from = s.own[taking]; if (won && from !== 9) { if (!this.mine) s.since = dayOf(M.now()); s.own[taking] = 9; M.store(); M.trophy?.('blocks', this.mine); return [block, `Yours now, from ${CREWS[from]?.[0]}`]; } if (!won) return [block, `Still ${CREWS[from]?.[0] || 'yours'}`]; }
    this.tell('game', { id, name, won }); return null;
  }
  // ---- Calls: ring, and then what they say, a line at a time
  answer() { if (this.call) { this.call.line = 0; this.call.t = 0; this.call.m.read = true; this.M.changed?.(); } }
  hang() { const c = this.call; this.call = null; if (c && c.line >= 0) this.M.store(); this.M.changed?.(); }
  tick(dt) {
    const c = this.call; if (!c) return; c.t += dt;
    if (c.line < 0) { if (Math.floor(c.t / 2.2) !== Math.floor((c.t - dt) / 2.2) || c.t === dt) this.M.ring(); if (c.t > 13) this.hang(); }
    else if (c.t > 1.4 + c.m.t[c.line].length * 0.06) { c.t = 0; if (++c.line >= c.m.t.length) { if (c.m.a) c.line = c.m.t.length - 1, c.t = -6, c.done ? this.hang() : c.done = true; else this.hang(); } this.M.changed?.(); }
  }
  // ---- The page
  html() {
    const { s, tab, M } = this, tabs = `<div class="tabs" id="phonetabs">${[['messages', `Messages${this.unread ? ` ${this.unread}` : ''}`], ['feed', 'Videos'], ['blocks', 'Blocks'], ['battle', 'Battle']].map(([k, n]) => `<button data-phone="tab:${k}" role="tab" aria-selected="${tab === k}">${n}</button>`).join('')}</div>`;
    const ago = at => { const m = Math.round((M.now() - at) / 6e4); return m < 1 ? 'now' : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`; };
    if (tab === 'battle') return tabs + M.battle.html();
    if (tab === 'feed') return tabs + `<div id="fans"><b>${s.fans.toLocaleString('en-US')}</b><span>followers</span>${s.mark < MARKS.length ? `<i style="--done:${Math.min(1, s.fans / MARKS[s.mark][0])}"></i><small>Sponsor pays ${money(MARKS[s.mark][1])} at ${short(MARKS[s.mark][0])}</small>` : '<small>Everybody knows you</small>'}</div>` + (s.posts.length ? s.posts.map(p => `<article class="post"><b>${clean(p.n)}</b><small>${ago(p.at)}</small><p>${short(p.likes)} likes, ${short(p.plus)} new followers</p><p><u>${p.by}</u> ${clean(p.says)}</p></article>`).join('') : '<p class="small">Land something big. Somebody is always filming.</p>');
    if (tab === 'blocks') { const due = this.due(); return tabs + `<p class="small">${this.mine ? `You run ${this.mine} of 12. Each pays ${money(PAYS)} a day.` : 'Win a block\'s game to take it from the crew that runs it.'}</p><div id="blocks">${BLOCKS.map(([n, g], i) => { const o = s.own[i], c = o === 9 ? '#ffffff' : CREWS[o][1]; return `<button data-phone="${o === 9 ? '' : `take:${i}`}" class="${o === 9 ? 'his' : ''}" ${o === 9 ? 'disabled' : ''} style="--c:${c}"><b>${n}</b><small>${o === 9 ? clean(M.save.crewname || 'Your crew') : CREWS[o][0]}</small><u>${o === 9 ? 'Yours' : clean(M.named(g))}</u></button>`; }).join('')}</div><button class="wide" data-phone="collect" ${due ? '' : 'disabled'}>${due ? `Collect ${money(due)}` : this.mine ? 'Money comes in tomorrow' : 'No money yet'}</button>`; }
    if (!this.who) { const last = new Map(); for (const m of s.msgs) { last.delete(m.w); last.set(m.w, m); } return tabs + ([...last].reverse().map(([w, m]) => { const n = s.msgs.filter(o => o.w === w && !o.read).length; return `<button class="row chat" data-phone="who:${w}"><i style="background:${WHO[w]}">${w[0]}</i><b>${w}<small>${m.call ? 'Called you. ' : ''}${clean(m.t.at(-1))}</small></b><span>${n ? `<em>${n}</em>` : ago(m.at)}</span></button>`; }).join('') || '<p class="small">Nobody has written yet. Go for a ride.</p>'); }
    return `<button class="row chat" data-phone="who:"><i style="background:${WHO[this.who]}">${this.who[0]}</i><b>${this.who}<small>All messages</small></b><span></span></button><div id="talk">${s.msgs.filter(m => m.w === this.who).map(m => `<small>${m.call ? 'Call, ' : ''}${ago(m.at)}</small>${m.t.map(t => `<p>${clean(t)}</p>`).join('')}${m.a ? `<button data-phone="act:${m.a[1]}">${clean(m.a[0])}</button>` : ''}`).join('')}</div>`;
  }
  press(what) { // true: draw the page again
    const [k, ...rest] = what.split(':'), v = rest.join(':'), { s, M } = this;
    if (k === 'team') { M.battle.join(+v); return true; }
    if (k === 'tab') { this.tab = v; this.who = null; if (v === 'battle') M.battle.send(true); } else if (k === 'who') { this.who = v || null; if (v) { for (const m of s.msgs) if (m.w === v) m.read = true; M.store(); } } else if (k === 'collect') this.collect(); else if (k === 'take') { this.attack(+v); return false; }
    else if (k === 'act') { if (v === 'feed' || v === 'blocks' || v === 'battle') { this.tab = v; this.who = null; return true; } M.open(v); return false; } return true;
  }
}
