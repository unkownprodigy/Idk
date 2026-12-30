// The token shop's server, on Cloudflare: keeps who has how many Ryder Tokens and what they bought, and checks the codes from Gumroad. README.md says how to set it up.
// A player is a random recovery code and nothing else: no name, no address. Every request is a POST with JSON; the answer is what he has now, or { no: why not }.
// Only /paid is different: Gumroad calls it when somebody has paid. It is not believed, but its code is looked up like one that was typed in.
import { PRICES } from '../../js/ryder.js';

const DAY = 864e5, WATCHED = 200 * DAY; // how long after a sale it is still asked whether it was refunded
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32, none that look alike
const HEAD = { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400', 'x-content-type-options': 'nosniff' };
const say = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEAD });
class No extends Error { constructor(why, status = 400) { super(why); this.status = status; } }

const letters = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), v => LETTERS[v % 32]).join('');
export const newKey = () => 'RYD-' + letters(20).match(/.{5}/g).join('-'); // 100 bits
const tidy = key => { const k = String(key ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^RYD(?=.{20}$)/, ''); return k.length === 20 ? k : null; };
const hash = async key => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))), b => b.toString(16).padStart(2, '0')).join('');

async function player(db, key) {
  const k = tidy(key), row = k && await db.prepare('SELECT id FROM players WHERE key = ?').bind(await hash(k)).first();
  if (!row) throw new No('key', 401);
  return row.id;
}
async function state(db, id) {
  const [sum, log, items, who] = await db.batch([
    db.prepare('SELECT COALESCE(SUM(ryd), 0) AS have FROM ledger WHERE player = ?').bind(id),
    db.prepare('SELECT what, ryd FROM ledger WHERE player = ? ORDER BY id DESC LIMIT 20').bind(id),
    db.prepare("SELECT substr(ref, instr(substr(ref, 6), ':') + 6) AS item FROM ledger WHERE player = ? AND ref LIKE 'item:%' ORDER BY id").bind(id),
    db.prepare('SELECT tag FROM players WHERE id = ?').bind(id),
  ]);
  return { have: sum.results[0].have, log: log.results, items: items.results.map(r => r.item), tag: who.results[0]?.tag };
}

// Asks Gumroad about a code. The sale, nothing when there is no such code, or it throws when Gumroad doesn't answer.
async function sale(env, product, license) {
  let r;
  try { r = await fetch((env.GUMROAD || 'https://api.gumroad.com') + '/v2/licenses/verify', { method: 'POST', body: new URLSearchParams({ product_id: product, license_key: license, increment_uses_count: 'false' }), signal: AbortSignal.timeout(8000) }); } catch { throw new No('shop', 503); }
  if (r.status === 404) return null;
  if (!r.ok) throw new No('shop', 503);
  const said = await r.json().catch(() => null);
  if (!said) throw new No('shop', 503);
  const p = said.purchase;
  return said.success && p && typeof p.id === 'string' && p.id && (!p.product_id || p.product_id === product) ? p : null;
}
const gone = p => !!(p.refunded || p.chargebacked || (p.disputed && !p.dispute_won));
const products = env => { const all = JSON.parse(env.PRODUCTS || '{}'); for (const k in all) if (!Number.isInteger(all[k].ryd) || all[k].ryd <= 0) throw new Error('PRODUCTS: ' + k); return all; };

async function redeem(env, id, code) {
  const license = String(code ?? '').trim().toUpperCase(), { DB } = env, all = products(env), now = Date.now();
  if (!/^[A-Z0-9]{4,12}(-[A-Z0-9]{4,12}){2,5}$/.test(license)) throw new No('code');
  let found, product, deaf; // a code doesn't say which pack it is for
  for (product in all) { try { found = await sale(env, product, license); } catch (e) { deaf = e; } if (found) break; }
  if (!found) throw deaf || new No('code');
  if (found.test && env.ALLOW_TEST !== '1') throw new No('code');
  if (gone(found)) throw new No('refunded');
  const { ryd, name } = all[product], many = Number.isInteger(found.quantity) ? Math.min(Math.max(found.quantity, 1), 20) : 1;
  await DB.batch([ // both or neither. Whoever is first has it: ref is there only once
    DB.prepare('INSERT INTO ledger (player, what, ryd, ref, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (ref) DO NOTHING').bind(id, name || `${ryd} RYD`, ryd * many, 'sale:' + found.id, now),
    DB.prepare('INSERT INTO sales (id, product, license, sold, seen) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING').bind(found.id, product, license, now, now),
  ]);
  const row = await DB.prepare('SELECT player FROM ledger WHERE ref = ?').bind('sale:' + found.id).first();
  if (row?.player !== id) throw new No('used'); // his own again is fine: perhaps the first answer never reached him
  return { got: ryd * many };
}
// Somebody has paid, and came from the game: his tokens are there before he is back.
async function paid(env, text) {
  const f = new URLSearchParams(text), tag = f.get('url_params[player]') || '', code = f.get('license_key');
  const row = /^[A-Z2-9]{12}$/.test(tag) && await env.DB.prepare('SELECT id FROM players WHERE tag = ?').bind(tag).first();
  if (!row || !code) return console.log('paid, but not for a player', !!row, !!code); // he still has the code from his receipt
  try { await redeem(env, row.id, code); } catch (e) { if (!(e instanceof No) || e.status === 503) throw e; } // Gumroad has to try again only when that could help
}
async function buy(env, id, item) {
  const cost = Object.hasOwn(PRICES, item) ? PRICES[item] : 0, ref = `item:${id}:${item}`;
  if (!cost) throw new No('item');
  // One statement, so that two at once can't spend the same tokens
  await env.DB.prepare('INSERT INTO ledger (player, what, ryd, ref, at) SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COALESCE(SUM(ryd), 0) FROM ledger WHERE player = ?1) >= ?6 ON CONFLICT (ref) DO NOTHING').bind(id, item.split(':')[1], -cost, ref, Date.now(), cost).run();
  if (!await env.DB.prepare('SELECT 1 FROM ledger WHERE ref = ?').bind(ref).first()) throw new No('short');
}
// Every hour, those it has been longest since: a refund takes the tokens back, and a dispute he lost gives them back.
export async function recheck(env, now = Date.now(), most = 40) {
  const { DB } = env, { results } = await DB.prepare('SELECT * FROM sales WHERE sold > ? AND seen < ? ORDER BY seen LIMIT ?').bind(now - WATCHED, now - DAY / 2, most).all();
  let changed = 0;
  for (const s of results) {
    let p;
    try { p = await sale(env, s.product, s.license); } catch { continue; } // later
    const lost = p ? gone(p) : !!s.gone; // a code that has vanished says nothing
    const steps = [DB.prepare('UPDATE sales SET seen = ?, gone = ? WHERE id = ?').bind(now, +lost, s.id)];
    if (lost !== !!s.gone) {
      changed++;
      steps.push(DB.prepare('INSERT INTO ledger (player, what, ryd, ref, at) SELECT player, ?1, ?2 * ryd, ?3, ?4 FROM ledger WHERE ref = ?5 ON CONFLICT (ref) DO NOTHING').bind(lost ? 'Refunded' : 'Given back', lost ? -1 : 1, `${lost ? 'back' : 'again'}:${s.id}:${s.seen}`, now, 'sale:' + s.id));
    }
    await DB.batch(steps);
  }
  return changed;
}

async function answer(what, body, env, from) {
  const { DB } = env, slow = what === 'redeem' || what === 'new' ? env.FEW : env.MANY;
  if (slow && !(await slow.limit({ key: `${what}:${from}` })).success) throw new No('busy', 429);
  if (what === 'new') {
    const key = newKey(), now = Date.now(), { meta } = await DB.prepare('INSERT INTO players (key, tag, born) VALUES (?, ?, ?)').bind(await hash(tidy(key)), letters(12), now).run(), id = meta.last_row_id, gift = Math.trunc(+env.WELCOME) || 0;
    if (gift > 0) await DB.prepare('INSERT INTO ledger (player, what, ryd, ref, at) VALUES (?, ?, ?, ?, ?)').bind(id, 'Welcome gift', gift, 'gift:' + id, now).run();
    return { key, ...await state(DB, id) };
  }
  const id = await player(DB, body.key);
  if (what === 'forget') { // the sales stay in the books, without him, so that their codes can't be used again
    await DB.batch([DB.prepare("DELETE FROM ledger WHERE player = ? AND ref NOT LIKE 'sale:%'").bind(id), DB.prepare('UPDATE ledger SET player = 0 WHERE player = ?').bind(id), DB.prepare('DELETE FROM players WHERE id = ?').bind(id)]);
    return { have: 0, log: [], items: [] };
  }
  const more = what === 'redeem' ? await redeem(env, id, body.code) : what === 'buy' ? await buy(env, id, String(body.item)) : null;
  return { ...more, ...await state(DB, id) };
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: HEAD });
    const what = new URL(request.url).pathname.slice(1);
    const from = request.headers.get('cf-connecting-ip') || '';
    if (!['paid', 'new', 'me', 'redeem', 'buy', 'forget'].includes(what)) return say({ no: 'page' }, 404);
    if (request.method !== 'POST') return say({ no: 'post' }, 405);
    try {
      const text = await request.text();
      if (text.length > (what === 'paid' ? 20000 : 1000)) throw new No('long', 413);
      if (what === 'paid') {
        if (env.MANY && !(await env.MANY.limit({ key: 'paid:' + from })).success) throw new No('busy', 429);
        await paid(env, text);
        return say({ ok: true });
      }
      let body;
      try { body = JSON.parse(text || '{}'); } catch { throw new No('json'); }
      if (!body || typeof body !== 'object') throw new No('json');
      return say(await answer(what, body, env, from));
    } catch (e) {
      if (e instanceof No) return say({ no: e.message }, e.status);
      console.error(what, e?.message); // never the body: it holds his recovery code
      return say({ no: 'off' }, 500);
    }
  },
  async scheduled(event, env, ctx) { ctx.waitUntil(recheck(env)); },
};
