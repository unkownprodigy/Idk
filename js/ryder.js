// Ryder Tokens (RYD): what a player buys with real money, and the things only they buy. No graphics in here; the server (server/tokens) reads its prices from this file too.
// The shop is shut, and nothing of it shows, until SERVER is set. TEST opens it without a server: the packs are free and stay on the device (tools/one-file.mjs, TOKENS=test).
export const TEST = false;
export const SERVER = ''; // where server/tokens runs: https://...
export const PACKS = [{ usd: 1.99, ryd: 200, link: '' }, { usd: 4.99, ryd: 550, link: '' }, { usd: 9.99, ryd: 1200, link: '' }, { usd: 19.99, ryd: 2600, link: '' }]; // link: where each is sold
export const OPEN = TEST || !!SERVER;
export const SHORT = 'RYD', WELCOME = 500, ADULT = 16; // WELCOME: in a test. ADULT: who is younger asks a parent
// By kind and name, as in the garage. A price that has been paid is kept in the server's books, so changing one here is safe; a name has to stay.
export const PRICES = { 'wrap:Lava': 800, 'wrap:Circuit': 600, 'wrap:Chameleon': 500, 'head:Crown': 400, 'engine:V8': 300, 'trail:Miami': 250, 'smoke:Miami': 250, 'glow:Siren': 200, 'under:Fire': 200, 'horn:Stadium': 100 };

// How much more a pack gives than the smallest one would for the same money, in whole percents.
export const extra = p => Math.round((p.ryd / Math.round(p.usd) / (PACKS[0].ryd / Math.round(PACKS[0].usd)) - 1) * 100);
// What something costs in dollars, at the dearest rate there is: what it says next to every price.
export const dear = ryd => `$${(ryd * PACKS[0].usd / PACKS[0].ryd).toFixed(2)}`;
// Straight to paying by card, with the tag by which the server knows whose tokens they are.
export function checkout(p, tag) { const u = new URL(p.link); u.searchParams.set('wanted', 'true'); if (tag) u.searchParams.set('player', tag); return u.href; }
export const blank = () => ({ have: 0, log: [], items: [] });
// What is known of it here. In a test this is all there is; otherwise it is what the server said last, and only the server changes it.
export const wallet = save => TEST ? save.rydtest ||= blank() : save.ryd ||= blank();
export const short = (save, ryd) => Math.max(0, ryd - wallet(save).have);

// ---- Only in a test
const note = (w, what, ryd) => { w.have += ryd; w.log.unshift({ what, ryd }); w.log.length = Math.min(w.log.length, 20); };
export function welcome(w) { if (w.met) return 0; w.met = true; note(w, 'Welcome gift', WELCOME); return WELCOME; }
export function topUp(w, i) { const p = PACKS[i]; if (!p) return 0; note(w, 'Test pack', p.ryd); return p.ryd; }
export function spend(w, item) { // takes the tokens for it, once
  const cost = PRICES[item];
  if (!cost || w.items.includes(item) || w.have < cost) return false;
  note(w, item.split(':')[1], -cost); w.items.push(item);
  return true;
}

// ---- Asking the server
export const WHY = {
  code: 'That code doesn\'t work. Check it and try again', used: 'That code has already been used', refunded: 'That code was refunded', key: 'No player with that recovery code', short: 'Not enough tokens', item: 'That isn\'t for sale',
  busy: 'Too many tries. Wait a minute', shop: 'The shop can\'t check codes right now. Your code is safe, try again later', off: 'Can\'t reach the shop. Are you online?',
};
// Resolves to { have, log, items } and whatever else was asked for, or fails with one of WHY.
export async function ask(what, body = {}, server = SERVER) {
  let r, said;
  try { r = await fetch(`${server}/${what}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) }); said = await r.json(); } catch { throw new Error('off'); }
  if (!r.ok) throw new Error(said?.no in WHY ? said.no : 'off');
  return said;
}
// What it said, checked, to be kept with the save.
export function known(said) {
  const item = i => i in PRICES, whole = Number.isSafeInteger;
  return { ...(/^[A-Z2-9]{12}$/.test(said?.tag) && { tag: said.tag }), have: whole(said?.have) ? said.have : 0, items: Array.isArray(said?.items) ? said.items.filter(item) : [], log: (Array.isArray(said?.log) ? said.log : []).filter(l => typeof l?.what === 'string' && whole(l.ryd)).slice(0, 20).map(({ what, ryd }) => ({ what: what.replace(/[^\w :.,'-]/g, '').slice(0, 40), ryd })) };
}
