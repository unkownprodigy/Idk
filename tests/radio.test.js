import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { TRACKS, STATIONS, stationOf, after, titleOf, tidy } from '../js/radio.js';
const at = f => new URL('../' + f, import.meta.url);

test('every track is there, long enough for its loop, and credited', () => {
  const credits = readFileSync(at('licenses.txt'), 'utf8'), page = readFileSync(at('index.html'), 'utf8');
  for (const [id, [seconds, title, by, talk]] of Object.entries(TRACKS)) {
    const file = at(`assets/sound/${id}.mp3`);
    assert.ok(existsSync(file), id);
    if (talk) continue;
    const kbps = readFileSync(file).length * 8 / 1000 / seconds;
    assert.ok(kbps > 80 && kbps < 135, `${id}: ${kbps.toFixed(0)} kbps for that length`);
    const name = title.replace(/ \(.*/, '');
    assert.ok(credits.includes(`${name}`) && credits.includes(by), `${id} in licenses.txt`);
    assert.ok(page.includes(name) && page.includes(by), `${id} in the credits`);
  }
});
test('stations play tracks that exist, and every track is on one', () => {
  for (const s of STATIONS) for (const t of s.tracks) assert.ok(TRACKS[t], `${s.id}: ${t}`);
  for (const t of Object.keys(TRACKS)) assert.ok(STATIONS.some(s => s.id !== 'mix' && s.tracks.includes(t)), t);
  assert.equal(new Set(STATIONS.map(s => s.id)).size, STATIONS.length);
});
test('the dial goes round all stations, past an empty one, to off and on again', () => {
  const been = []; let id = after(null, false);
  for (let i = 0; id && i < 20; i++) { been.push(id); id = after(id); }
  assert.deepEqual(been, STATIONS.filter(s => s.id !== 'mine').map(s => s.id));
  assert.equal(id, null);
  assert.equal(after('talk', false), 'mix');
});
test('an unknown station is the first one, and names are tidied', () => {
  assert.equal(stationOf('nope').id, 'mix');
  assert.equal(tidy('My_best  beat.v2.mp3'), 'My best beat.v2');
  assert.equal(tidy('.mp3'), 'Song');
  assert.deepEqual(titleOf('trap'), ['GT3', '1000 Handz']);
  assert.deepEqual(titleOf('mine:4'), ['Your song', '']);
});
