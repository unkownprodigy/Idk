// What is shared in links survives the trip, and nonsense in them is refused; stamps and the weather.
import assert from 'node:assert';
globalThis.atob ||= s => Buffer.from(s, 'base64').toString('binary'); globalThis.btoa ||= s => Buffer.from(s, 'binary').toString('base64');
const { pack, unpack, trim, fill, W, H } = await import('../js/links.js');
const { PARKS, PARK, parkOk } = await import('../js/places.js');
const { pass, wheelie, skyOf, cityOf } = await import('../js/passport.js');
const { PLACES } = await import('../js/maps.js');
const px = new Uint8Array(W * H).map((_, i) => (i * 7 >> 5) % 16);
assert.deepEqual(unpack(pack(px)), px); assert.ok(pack(new Uint8Array(W * H)).length < 800);
for (const bad of ['', 'a', '%%', '<script>', 'AAAA', 'A'.repeat(20000), null]) assert.equal(unpack(bad), null);
for (const [, code] of [...PARKS, ['', PARK.blank]]) { assert.equal(fill(trim(code)), code); assert.ok(parkOk(fill(trim(code)))); assert.match(trim(code), /^[\w.,-]+$/); }
assert.ok(!parkOk(fill('_999-_999-_999-'))); assert.ok(!parkOk(fill('zz'))); assert.ok(!parkOk(fill('x'.repeat(5000))));
const save = { stamps: [] }; PLACES[0].spots.forEach((s, k) => { const r = pass(save, s); assert.equal(r.left, PLACES[0].spots.length - k - 1); assert.equal(pass(save, s), null); });
assert.equal(cityOf({ lat: 0, lon: 0 }), null); assert.equal(pass(save, { lat: 0, lon: 0 }), null);
const at = PLACES[0].spots[0]; assert.ok(wheelie(save, at, 5).first); assert.equal(wheelie(save, at, 4), null); assert.equal(wheelie(save, at, 6).city, PLACES[0].name);
const sky = (code, time = '2026-06-01T13:00', is_day = 1) => skyOf({ current: { time, is_day, weather_code: code, temperature_2m: 20.4 }, daily: { sunrise: ['2026-06-01T05:30'], sunset: ['2026-06-01T20:30'] } }).hour;
assert.deepEqual([sky(0), sky(0, '2026-06-01T20:10'), sky(0, '2026-06-01T23:10', 0), sky(61), sky(95), sky(75), sky(45)], [1, 0, 2, 3, 4, 5, 6]); assert.equal(skyOf({}), null);
console.log('make ok');
