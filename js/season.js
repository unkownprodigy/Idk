// What time of year it is, and what he collects then. No graphics in here: see wild.js.
export const SEASONS = {
  christmas: { name: 'Christmas', from: [12, 10], to: [1, 5], thing: 'present', hat: 'Santa hat', of: 12, cash: 150 },
  halloween: { name: 'Halloween', from: [10, 15], to: [11, 2], thing: 'pumpkin', hat: 'Witch hat', of: 12, cash: 150 },
  summer: { name: 'Summer', from: [6, 15], to: [8, 31], thing: 'beach ball', hat: 'Straw hat', of: 12, cash: 150 },
};
export const CHOICES = ['auto', ...Object.keys(SEASONS), 'off'];
// The one it is on a date, or that he picked. id says which year's it is: each can be finished once.
export function season(date, pick = 'auto') {
  if (pick === 'off') return null;
  const n = (date.getMonth() + 1) * 100 + date.getDate(), on = Object.keys(SEASONS).find(k => { const { from, to } = SEASONS[k], a = from[0] * 100 + from[1], b = to[0] * 100 + to[1]; return a < b ? n >= a && n <= b : n >= a || n <= b; }), key = pick === 'auto' ? on : SEASONS[pick] && pick;
  if (!key) return null;
  return { key, ...SEASONS[key], id: `${key}${date.getFullYear() - (n <= 105 ? 1 : 0)}` };
}
// He picked one up. Gives back how many he has, and whether that was the last.
export function collect(save, s) { const had = save.season?.id === s.id ? save.season.n : 0, n = Math.min(s.of, had + 1); save.season = { id: s.id, n }; return { n, all: n === s.of && had < s.of }; }
export const left = (save, s) => s.of - (save.season?.id === s.id ? save.season.n : 0);
