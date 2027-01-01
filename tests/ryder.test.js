import test from 'node:test';
import assert from 'node:assert/strict';
import { PACKS, WELCOME, extra, dear, PRICES, TEST, OPEN, checkout, blank, known, welcome, topUp, spend } from '../js/ryder.js';
import { SHOP, EXCLUSIVE, has, give, surprise, fitted, settleUp, owned } from '../js/garage.js';

const fresh = () => ({ cash: 1e6, bike: 0, map: 0, color: 0, maps: [0], colors: [0, 1], bikes: [0], fit: {}, own: {} });
test('the packs give more the bigger they are', () => {
  assert.deepEqual(PACKS.map(extra), [0, 10, 20, 30]); assert.equal(dear(200), '$1.99');
});
test('ten things, each for tokens and never for cash', () => {
  assert.equal(EXCLUSIVE.length, 10);
  for (const { kind, i, item } of EXCLUSIVE) { assert.equal(SHOP[kind][i], item); assert.equal(item.cost, null); assert.ok(item.ryd > 0 && item.about); assert.ok(!has(fresh(), kind, i)); }
  // Saves remember by number, so nothing already out may ever move: new ones go at the end.
  for (const kind in SHOP) { const first = SHOP[kind].findIndex(o => o.ryd), until = { wrap: 13, head: 7, horn: 8 }[kind]; if (first > 0) assert.ok(SHOP[kind].slice(first, until).every(o => o.ryd), kind + ': new ones go at the end'); }
  assert.deepEqual(SHOP.wrap.slice(10).map(o => o.name), ['Lava', 'Circuit', 'Chameleon', 'Your own', 'Yellow cab', 'Tricolore', 'Rising sun', 'Stars', 'Riviera']);
});
test('the shop is only open with a server, and what is in this file is not a test', () => { assert.equal(TEST, false); assert.equal(OPEN, false); });
test('every price has its thing', () => { assert.deepEqual(EXCLUSIVE.map(e => `${e.kind}:${e.item.name}`).sort(), Object.keys(PRICES).sort()); });
test('in a test: tokens are taken once, and never below nothing', () => {
  const w = blank();
  assert.ok(!spend(w, 'head:Crown'));
  assert.equal(welcome(w), WELCOME); assert.equal(welcome(w), 0);
  assert.ok(spend(w, 'head:Crown')); assert.equal(w.have, 100); assert.ok(!spend(w, 'head:Crown')); assert.ok(!spend(w, 'rim:Gold'));
  assert.equal(topUp(w, 2), 1200); assert.equal(topUp(w, 9), 0); assert.equal(w.have, 1300);
});
test('a pack goes straight to paying', () => { assert.equal(checkout({ link: 'https://x.gumroad.com/l/a?b=1' }, 'ABCDEFGHJKLM'), 'https://x.gumroad.com/l/a?b=1&wanted=true&player=ABCDEFGHJKLM'); });
test('the garage follows the server', () => {
  const save = fresh(), crown = SHOP.head.findIndex(o => o.name === 'Crown');
  assert.ok(!settleUp(save, ['head:Crown'])); assert.ok(has(save, 'head', crown)); save.fit.head = crown;
  assert.ok(!settleUp(save, ['head:Crown'])); assert.equal(owned(save, 'head').filter(i => i === crown).length, 1);
  assert.ok(settleUp(save, [])); assert.ok(!has(save, 'head', crown)); assert.equal(save.fit.head, 0);
  assert.deepEqual(known({ have: 1.5, items: ['head:Crown', '<b>'], log: [{ what: '<img>', ryd: 5 }, { what: 'x', ryd: '1' }, null] }), { have: 0, items: ['head:Crown'], log: [{ what: 'img', ryd: 5 }] });
  assert.deepEqual(known(null), blank());
});
test('a random look never puts on what is not bought', () => {
  const save = fresh();
  for (let n = 0; n < 300; n++) { surprise(save); for (const { kind, i } of EXCLUSIVE) assert.notEqual(fitted(save, kind), i); }
  give(save, 'wrap', 'Lava'); assert.ok(has(save, 'wrap', SHOP.wrap.findIndex(o => o.name === 'Lava')));
});
