// The weekend battle: from Friday evening to Monday morning four crews ride for points, and what he earns on one wheel counts for his.
// With a server (server/worker.js) the points come from everybody who plays. Without one the city's crews ride against him, and the page says which it is.
export const TEAMS = [['Coast Riders', '#e9e7e2'], ['Night Shift', '#6d5bd0'], ['Block 9', '#d0642b'], ['Chrome Saints', '#8d979d']];
export const PRIZES = [3000, 1500, 750, 0], LEAST = 500; // points he has to bring himself to get any of it
const H = 36e5, WEEK = 168 * H, FRIDAY = 42 * H, LONG = 60 * H; // the first Friday, 18:00, after the clock's zero (a Thursday); until Monday 6:00
export const weekOf = now => Math.floor((now - FRIDAY) / WEEK);
export const startOf = w => FRIDAY + w * WEEK;
export const open = now => now - startOf(weekOf(now)) < LONG;
const roll = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// What the computer's riders have brought in by now. His own crew brings less than the others: he has to ride.
export function riders(week, team, now, mine) {
  const t = Math.min(1, Math.max(0, (now - startOf(week)) / LONG));
  return TEAMS.map((_, i) => Math.round((i === mine ? 3500 + 1500 * roll(week * 7 + i) : 5200 + 4300 * roll(week * 7 + i)) * t ** (0.8 + 0.5 * roll(week * 3 + i))));
}
export const placeOf = (totals, team) => totals.filter((n, i) => i !== team && n > totals[team]).length;

export class Battle {
  // M: { save, store, now, toast, kaching, server() }
  constructor(M) { this.M = M; this.s = M.save.battle ||= {}; Object.assign(this.s, { team: 0, week: -1, mine: 0, ...this.s }); this.net = null; this.owed = 0; this.asked = 0; this.real = false; }
  get week() { return weekOf(this.M.now()); }
  get on() { return open(this.M.now()); }
  totals(week = this.s.week, now = this.M.now()) {
    const { s } = this; if (this.net?.week === week) return this.net.totals.map((n, i) => n + (i === s.team ? this.owed : 0));
    const all = riders(week, s.team, now, s.team); all[s.team] += s.mine; return all;
  }
  // Riding for another crew is only possible before he has brought anything.
  join(i) { if (!TEAMS[i] || this.on && this.s.week === this.week && this.s.mine) return false; this.turn(); this.s.team = i; this.M.store(); return true; }
  // A new weekend: last time's prize first.
  turn() {
    const { s, M } = this, w = this.week; if (!this.on && s.week < w) { this.settle(); return; } if (s.week === w || !this.on) { this.settle(); return; }
    this.settle(); Object.assign(s, { week: w, mine: 0, paid: false }); this.owed = 0; if (this.net?.week !== w) this.net = null; M.store();
  }
  settle() {
    const { s, M } = this; if (s.week < 0 || s.paid || s.week === this.week && this.on || M.server?.() && this.net?.week !== s.week) return null; s.paid = true; if (s.mine < LEAST) { M.store(); return null; }
    const at = placeOf(this.totals(s.week, startOf(s.week) + LONG), s.team), cash = PRIZES[at]; s.last = { at, cash }; if (cash) { M.save.cash += cash; M.kaching?.(0.7); } M.toast?.(`${TEAMS[s.team][0]} came ${['first', 'second', 'third', 'last'][at]}${cash ? `  +$${cash.toLocaleString('en-US')}` : ''}`, cash ? 'good' : '', 4000); M.store(); return s.last;
  }
  add(points) { this.turn(); if (!this.on || !(points > 0)) return; const n = Math.min(3000, Math.round(points)); this.s.mine += n; this.owed += n; this.M.store(); this.send(); }
  // Hands over what he has earned and hears the standings, now and then.
  async send(now = false) {
    const url = this.M.server?.(); if (!url || this.busy || !now && performance.now() - this.asked < 25000) return; this.asked = performance.now(); this.busy = true; const points = Math.min(4000, this.owed), { s } = this, { week } = s;
    try {
      const r = await fetch(`${url}/battle${points ? '' : `?week=${Math.max(0, week)}`}`, points && this.on ? { method: 'POST', body: JSON.stringify({ team: s.team, points, week }) } : {}), o = await r.json();
      if (Number.isInteger(o.week) && Array.isArray(o.totals) && o.totals.length === 4 && o.totals.every(n => Number.isFinite(n) && n >= 0)) { this.net = { week: o.week, totals: o.totals.map(Math.round) }; if (o.took) this.owed = Math.max(0, this.owed - points); this.turn(); this.M.changed?.(); }
    } catch {} this.busy = false;
  }
  html() {
    this.turn(); const { s, M } = this, now = M.now(), w = this.week, live = this.on, left = (live ? startOf(w) + LONG : startOf(w + 1)) - now, h = Math.ceil(left / H), time = h > 47 ? `${Math.round(h / 24)} days` : `${h} h`, totals = live ? this.totals(w) : s.week >= 0 ? this.totals(s.week, startOf(s.week) + LONG) : [0, 0, 0, 0], top = Math.max(1, ...totals), free = !(live && s.mine);
    const order = TEAMS.map((_, i) => i).sort((a, b) => totals[b] - totals[a]), real = !!M.server?.();
    return `<p class="small">${live ? `Ends in ${time}. Every dollar a wheelie or trick pays is a point for your crew.` : `The next one starts in ${time}.${s.week >= 0 ? ' This is how the last one ended.' : ''}`}</p><div id="battle">${order.map(i => `<button data-phone="team:${i}" ${i === s.team ? 'aria-pressed="true"' : free ? 'aria-pressed="false"' : 'disabled'} style="--c:${TEAMS[i][1]};--done:${totals[i] / top}"><b>${TEAMS[i][0]}</b><span>${totals[i].toLocaleString('en-US')}</span><i></i></button>`).join('')}</div>`
      + `<p class="small">You brought ${s.mine.toLocaleString('en-US')}. First place pays $3,000, second $1,500, third $750, if you bring at least ${LEAST}.${free ? ' Tap a crew to ride for it.' : ''}</p><p class="small">${real ? 'Points from everybody who plays.' : 'You ride against the city\'s own crews here.'}</p>`;
  }
}
