// The server for your own computer (server/pc): node tests/server.test.js
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { connect } from 'node:net';
import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PORT = 18231, home = mkdtempSync(path.join(tmpdir(), 'pc-')), wait = ms => new Promise(ok => setTimeout(ok, ms));
let run, out = '';
before(async () => {
  cpSync(path.join(import.meta.dirname, '../server/pc/server.mjs'), path.join(home, 'server.mjs'));
  writeFileSync(path.join(home, 'index.html'), '<!DOCTYPE html>the game');
  writeFileSync(path.join(home, 'cloudflared'), '#!/bin/sh\necho "see https://api.trycloudflare.com/x" >&2\necho "| https://quick-brown-fox.trycloud" | tr -d "\\n" >&2; sleep 0.2; echo "flare.com |" >&2\nexec sleep 60\n', { mode: 0o755 }); // stands in for the real one
  run = spawn(process.execPath, [path.join(home, 'server.mjs'), '--share'], { env: { ...process.env, PORT, PATH: `${home}:${process.env.PATH}` } });
  run.stdout.on('data', b => { out += b; }); run.stderr.on('data', b => { out += b; });
  while (!/running/.test(out)) await wait(30);
});
after(() => { run.kill(); rmSync(home, { recursive: true }); });
const enter = (code, how) => new Promise(ok => {
  const ws = new WebSocket(`ws://localhost:${PORT}/play?code=${code}&how=${how}`), heard = [];
  ws.onmessage = e => { heard.push(JSON.parse(e.data)); if (heard.length === 1) ok({ ws, heard }); };
});

test('gives out the game and nothing else', async () => {
  const at = p => fetch(`http://localhost:${PORT}${p}`);
  const page = await at('/?x=1');
  assert.match(await page.text(), /the game/);
  assert.equal((await fetch(`http://localhost:${PORT}/`, { headers: { 'if-none-match': page.headers.get('etag') } })).status, 304);
  for (const p of ['/server.mjs', '/../server.mjs', '/%2e%2e/server.mjs', '/play']) assert.equal((await at(p)).status, 404, p);
});
test('shows the link for friends', async () => { await wait(500); assert.match(out, /SEND FRIENDS THIS LINK: {2}https:\/\/quick-brown-fox\.trycloudflare\.com\n/); });
test('players with the same code hear each other', async () => {
  assert.deepEqual((await enter('111111', 'join')).heard[0], { no: 'none' });
  const a = await enter('111111', 'start');
  a.ws.send(JSON.stringify({ card: { name: 'Zoë' }, junk: 1 }));
  await wait(60);
  assert.deepEqual((await enter('111111', 'start')).heard[0], { no: 'taken' });
  const b = await enter('111111', 'join'), other = await enter('222222', 'start');
  assert.deepEqual(b.heard[0].all, [['p1', { card: { name: 'Zoë' } }]]);
  b.ws.send(JSON.stringify({ at: [1, 2] }));
  await wait(60);
  assert.deepEqual(a.heard.at(-1), { id: 'p2', patch: { at: [1, 2] } });
  assert.equal(other.heard.length, 1);
  b.ws.close(); await wait(60);
  assert.deepEqual(a.heard.at(-1), { id: 'p2', patch: null });
  a.ws.close(); other.ws.close(); await wait(60);
  assert.deepEqual((await enter('111111', 'join')).heard[0], { no: 'none' });
});
test('eight in a game, and nobody can flood it', async () => {
  const all = [await enter('333333', 'start')];
  for (let i = 0; i < 7; i++) all.push(await enter('333333', 'join'));
  assert.deepEqual((await enter('333333', 'join')).heard[0], { no: 'full' });
  const n = all[1].heard.length;
  for (let i = 0; i < 300; i++) all[0].ws.send('{"at":1}');
  await wait(200);
  assert.equal(all[1].heard.length - n, 40);
  all[0].ws.send('x'.repeat(5000)); await wait(100);
  assert.deepEqual(all[1].heard.at(-1), { id: 'p1', patch: null });
  all.forEach(p => p.ws.close());
});
test('rubbish does not stop it', async () => {
  const hi = 'GET /play?code=444444&how=start HTTP/1.1\r\nhost: x\r\nconnection: Upgrade\r\nupgrade: websocket\r\nsec-websocket-version: 13\r\nsec-websocket-key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n';
  for (const more of [Buffer.from([129, 5, 1, 2]), Buffer.from([129, 255, 0, 0]), Buffer.from('zzzzzzzzzz'), Buffer.from([129, 132, 0, 0, 0, 0, 110, 117, 108, 108]), null]) {
    const s = connect(PORT, 'localhost'); s.on('error', () => {});
    s.write(more ? hi : hi.replace('/play', '//[')); await wait(40); if (more) s.write(more); await wait(40); s.destroy();
  }
  // one message in pieces, a byte at a time
  const s = connect(PORT, 'localhost'); s.write(hi.replaceAll('444444', '555555')); await wait(40);
  const b = await enter('555555', 'join');
  for (const x of [1, 133, 0, 0, 0, 0, ...Buffer.from('{"at"'), 128, 131, 0, 0, 0, 0, ...Buffer.from(':7}')]) { s.write(Buffer.from([x])); await wait(1); }
  await wait(60); s.destroy();
  assert.ok(b.heard.some(m => m.patch?.at === 7)); b.ws.close();
  assert.equal((await fetch(`http://localhost:${PORT}/`)).status, 200);
});
