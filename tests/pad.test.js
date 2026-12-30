import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, assign, buttonOf, kindOf, plainly, nearest } from '../js/pad.js';
const all = map => ACTIONS.map(([id]) => buttonOf(map, id));
test('every action has a button of its own, and still does after any change', () => {
  assert.equal(new Set(all({})).size, ACTIONS.length);
  let map;
  for (let n = 0; n < 500; n++) { const id = ACTIONS[n * 7 % ACTIONS.length][0], b = n * 5 % 17; map = assign(map, id, b); assert.equal(buttonOf(map, id), b); assert.equal(new Set(all(map)).size, ACTIONS.length); }
});
test('swapping two and swapping them back leaves nothing changed', () => {
  const map = assign({}, 'gas', 5);
  assert.equal(buttonOf(map, 'nitro'), 7);
  assert.deepEqual(assign(map, 'gas', 7), {});
});
test('controllers are told apart by name', () => {
  assert.equal(kindOf('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), 'ps');
  assert.equal(kindOf('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)'), 'switch');
  assert.equal(kindOf('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)'), 'xbox');
});
const b = (n, ...down) => Array.from({ length: n }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 }));
test('a controller the browser does not know: face buttons and the cross still work, resting triggers do nothing', () => {
  const p = plainly({ mapping: '', buttons: b(13, 1), axes: [0, 0, 0, -1, -1, 0, 0, 0, 0, 3.28] });
  assert.equal(p.buttons[0], 1); assert.equal(p.buttons[1], 0); assert.deepEqual(p.axes, [0, 0, 0, 0]);
  assert.ok(!p.buttons[12]);
  for (const [hat, i] of [[-1, 12], [-0.428, 15], [0.143, 13], [0.714, 14]]) assert.equal(plainly({ mapping: '', buttons: b(13), axes: [0, 0, 0, 0, 0, 0, 0, 0, 0, hat] }).buttons[i], 1, `hat ${hat}`);
});
test('half pressed triggers keep their value', () => {
  assert.equal(plainly({ mapping: 'standard', buttons: b(8).map((x, i) => i === 7 ? { pressed: false, value: 0.3 } : x), axes: [0, 0, 0, 0] }).buttons[7], 0.3);
});
test('the menu moves to the nearest button that way', () => { const at = (x, y) => ({ x, y, w: 10, h: 5 }), a = at(0, 20), c = at(0, 60); assert.equal(nearest(at(0, 0), [c, a], [0, 1]), a); });
