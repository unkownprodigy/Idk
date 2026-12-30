// The token shop's server, with a real SQL database in memory and a made-up Gumroad.
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker, { newKey, recheck } from '../server/tokens/worker.js';
import { PRICES } from '../js/ryder.js';

// As much of Cloudflare's D1 as is used
function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../server/tokens/schema.sql', import.meta.url), 'utf8'));
  const go = s => { const q = db.prepare(s.sql); if (/^\s*SELECT/i.test(s.sql)) return { results: q.all(...s.with).map(r => ({ ...r })) }; const r = q.run(...s.with); return { results: [], meta: { last_row_id: Number(r.lastInsertRowid), changes: Number(r.changes) } }; };
  const prepare = sql => { const s = { sql, with: [], bind: (...a) => ({ ...s, with: a, first: async () => go({ sql, with: a }).results[0] ?? null, all: async () => go({ sql, with: a }), run: async () => go({ sql, with: a }) }) }; return s; };
  return { raw: db, prepare, batch: async all => { db.exec('BEGIN'); try { const r = all.map(go); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } } };
}
const A = 'AAAAAAAA-BBBBBBBB-CCCCCCCC-0000000', code = n => A + n;
let env, sales, down;
globalThis.fetch = async (url, { body }) => {
  assert.equal(String(url), 'https://api.gumroad.com/v2/licenses/verify'); assert.equal(body.get('increment_uses_count'), 'false');
  if (down) throw new Error('down');
  const s = sales[body.get('license_key')];
  return s && s.product_id === body.get('product_id') ? Response.json({ success: true, uses: 0, purchase: s }) : Response.json({ success: false }, { status: 404 });
};
beforeEach(() => {
  down = false;
  sales = { [code(1)]: { id: 's1', product_id: 'P2', quantity: 1 }, [code(2)]: { id: 's2', product_id: 'P1' }, [code(3)]: { id: 's3', product_id: 'P1', refunded: true }, [code(4)]: { id: 's4', product_id: 'P1', test: true }, [code(5)]: { id: 's5', product_id: 'P1', quantity: 3 } };
  env = { DB: d1(), WELCOME: '100', PRODUCTS: '{"P1":{"ryd":200},"P2":{"ryd":550,"name":"Small pack"}}' };
});
const ask = async (what, body, init) => { const r = await worker.fetch(new Request('https://x/' + what, { method: 'POST', body: JSON.stringify(body ?? {}), ...init }), env); return { status: r.status, ...await r.json() }; };

test('a new player, and back again on another device', async () => {
  const a = await ask('new');
  assert.match(a.key, /^RYD(-[A-Z2-9]{5}){4}$/); assert.equal(a.have, 100);
  const again = await ask('me', { key: ` ${a.key.toLowerCase().replaceAll('-', ' ')} ` });
  assert.equal(again.have, 100); assert.equal(again.key, undefined);
  for (const key of [undefined, '', 'RYD', newKey(), { a: 1 }, a.key.slice(0, -1)]) assert.deepEqual(await ask('me', { key }), { status: 401, no: 'key' });
  assert.ok(!JSON.stringify(env.DB.raw.prepare('SELECT * FROM players').all()).includes(a.key.slice(4, 9))); // only its hash
});
test('a code gives its tokens once, to one player', async () => {
  const { key } = await ask('new'), { key: other } = await ask('new');
  const got = await ask('redeem', { key, code: ` ${code(1).toLowerCase()} ` });
  assert.equal(got.have, 650); assert.equal(got.got, 550); assert.equal(got.log[0].what, 'Small pack');
  assert.equal((await ask('redeem', { key, code: code(1) })).have, 650);
  assert.equal((await ask('redeem', { key: other, code: code(1) })).no, 'used');
  assert.equal((await ask('redeem', { key, code: code(5) })).got, 600); // three at once
  assert.equal((await ask('redeem', { key, code: code(3) })).no, 'refunded');
  assert.equal((await ask('redeem', { key, code: code(4) })).no, 'code');
  for (const c of [code(9), '', null, "' OR 1=1 --"]) assert.equal((await ask('redeem', { key, code: c })).no, 'code');
  const both = await Promise.all([key, other].map(k => ask('redeem', { key: k, code: code(2) })));
  assert.equal(both.filter(r => r.no === 'used').length, 1);
  down = true; assert.equal((await ask('redeem', { key, code: code(2) })).no, 'shop');
});
test('paying from the game brings the tokens by itself', async () => {
  const a = await ask('new'), b = await ask('new'), ping = f => ask('paid', 0, { body: new URLSearchParams(f).toString() });
  assert.match(a.tag, /^[A-Z2-9]{12}$/); assert.notEqual(a.tag, b.tag); assert.equal((await ask('me', { key: a.tag })).no, 'key');
  const f = { sale_id: 's1', email: 'x@example.com', license_key: code(1), 'url_params[player]': a.tag };
  assert.equal((await ping(f)).status, 200); assert.equal((await ping(f)).status, 200); // told twice
  assert.equal((await ask('me', { key: a.key })).have, 650);
  await ping({ ...f, 'url_params[player]': b.tag }); assert.equal((await ask('me', { key: b.key })).have, 100);
  assert.equal((await ask('redeem', { key: a.key, code: code(1) })).have, 650); // and typed in as well
  for (const bad of [{ license_key: code(9) }, { license_key: code(3) }, { license_key: '' }, { 'url_params[player]': 'x' }]) assert.equal((await ping({ ...f, 'url_params[player]': b.tag, ...bad })).status, 200);
  assert.equal((await ask('me', { key: b.key })).have, 100);
  down = true; assert.equal((await ping({ license_key: code(2), 'url_params[player]': b.tag })).status, 503); // so that it is told again
  down = false; await ping({ license_key: code(2), 'url_params[player]': b.tag }); assert.equal((await ask('me', { key: b.key })).have, 300);
  assert.ok(!JSON.stringify(['players', 'ledger', 'sales'].map(t => env.DB.raw.prepare('SELECT * FROM ' + t).all())).includes('example.com'));
});
test('things cost what they cost, once', async () => {
  const { key } = await ask('new');
  assert.equal((await ask('buy', { key, item: 'head:Crown' })).no, 'short');
  await ask('redeem', { key, code: code(1) });
  const all = await Promise.all(Array.from({ length: 6 }, () => ask('buy', { key, item: 'head:Crown' })));
  assert.ok(all.every(r => r.status === 200)); assert.equal(all.at(-1).have, 650 - PRICES['head:Crown']); assert.deepEqual(all.at(-1).items, ['head:Crown']);
  const race = await Promise.all(['glow:Siren', 'under:Fire', 'horn:Stadium'].map(item => ask('buy', { key, item }))); // 500 for 250
  const now = await ask('me', { key }); assert.ok(now.have >= 0 && race.some(r => r.no === 'short'));
  for (const item of ['rim:Gold', '__proto__', 'toString', '', undefined, 'wrap:lava']) assert.equal((await ask('buy', { key, item })).no, 'item');
});
test('a refund takes the tokens back, and a dispute he lost gives them back', async () => {
  const { key } = await ask('new'), hours = n => Date.now() + n * 36e5;
  await ask('redeem', { key, code: code(1) }); await ask('buy', { key, item: 'head:Crown' });
  assert.equal(await recheck(env, hours(1)), 0);
  sales[code(1)].disputed = true;
  down = true; assert.equal(await recheck(env, hours(13)), 0); down = false;
  assert.equal(await recheck(env, hours(13)), 1); assert.equal((await ask('me', { key })).have, -300);
  assert.equal(await recheck(env, hours(26)), 0); assert.equal((await ask('buy', { key, item: 'horn:Stadium' })).no, 'short');
  sales[code(1)].dispute_won = true; assert.equal(await recheck(env, hours(39)), 1); assert.equal((await ask('me', { key })).have, 250);
  sales[code(1)].refunded = true; assert.equal(await recheck(env, hours(52)), 1); assert.equal((await ask('me', { key })).have, -300);
  assert.equal((await ask('redeem', { key, code: code(1) })).no, 'refunded');
});
test('deleting himself leaves nothing of him, and no code to use again', async () => {
  const { key } = await ask('new'); await ask('redeem', { key, code: code(1) }); await ask('buy', { key, item: 'horn:Stadium' });
  assert.equal((await ask('forget', { key })).have, 0); assert.equal((await ask('me', { key })).no, 'key');
  assert.equal((await ask('redeem', { key: (await ask('new')).key, code: code(1) })).no, 'used');
});
test('nonsense is turned away', async () => {
  for (const [body, status] of [['{', 400], ['null', 400], ['"x"', 400], ['x'.repeat(2000), 413]]) assert.equal((await ask('me', 0, { body })).status, status);
  assert.equal((await ask('ledger')).status, 404);
  assert.equal((await worker.fetch(new Request('https://x/me'), env)).status, 405);
  env.FEW = { limit: async () => ({ success: false }) }; assert.deepEqual(await ask('new'), { status: 429, no: 'busy' });
});
