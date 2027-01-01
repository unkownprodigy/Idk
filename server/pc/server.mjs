// The game and its online play from your own computer: node server.mjs [--share]. Needs nothing but Node.
// Gives out index.html, which has the whole game in it, and connects players who typed the same code. It keeps nothing.
// The same rules as server/worker.js. What players send is passed on as it is; every copy of the game checks it before using it.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { networkInterfaces } from 'node:os';
import { spawn } from 'node:child_process';

const MOST = 8, LARGEST = 4096, FASTEST = 40, CROWD = 200; // players in a game, bytes in a message, messages a second, players altogether
const PORT = +process.env.PORT || 8080, share = process.argv.includes('--share');
let page;
try { page = readFileSync(new URL('./index.html', import.meta.url)); } catch { console.log('\n  index.html is missing. Unzip everything into one folder first, then start this again.\n'); process.exit(1); }
const small = gzipSync(page), tag = `"${createHash('sha1').update(page).digest('hex')}"`;

const server = createServer((q, r) => {
  const path = q.url.split('?')[0];
  if (path !== '/' && path !== '/index.html') { r.writeHead(404).end(); return; }
  if (q.method !== 'GET' && q.method !== 'HEAD') { r.writeHead(405).end(); return; }
  const head = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', etag: tag, vary: 'accept-encoding', 'x-content-type-options': 'nosniff' };
  if (q.headers['if-none-match']?.includes(tag)) { r.writeHead(304, head).end(); return; }
  const zip = /\bgzip\b/.test(q.headers['accept-encoding'] || ''), body = zip ? small : page;
  if (zip) head['content-encoding'] = 'gzip';
  r.writeHead(200, { ...head, 'content-length': body.length });
  r.end(q.method === 'HEAD' ? undefined : body);
});

// ---------------------------------------------------------------- games
const games = new Map(); // code: { players, next }
let crowd = 0;
function join(line, code, how) {
  const game = games.get(code) || { players: new Map(), next: 1 }, { players } = game, here = players.size;
  // start: a code nobody has. join: one somebody has. back: after a lost connection.
  const no = here >= MOST || crowd >= CROWD ? 'full' : how === 'start' && here ? 'taken' : how === 'join' && !here ? 'none' : '';
  if (no) { line.send({ no }); line.close(); return; }
  games.set(code, game); crowd++;
  const id = 'p' + game.next++, me = { line, state: {}, count: 0, since: Date.now() };
  const tell = patch => { for (const [k, p] of players) if (k !== id) p.line.send({ id, patch }); };
  line.send({ in: id, all: [...players].map(([k, p]) => [k, p.state]) });
  players.set(id, me);
  tell({});
  console.log(`  Game ${code}: ${players.size} riding`);
  line.gone = () => {
    if (!players.delete(id)) return;
    crowd--; tell(null);
    if (!players.size) games.delete(code);
    console.log(`  Game ${code}: ${players.size} riding`);
  };
  line.heard = text => {
    const now = Date.now();
    if (now - me.since > 1000) { me.since = now; me.count = 0; }
    if (++me.count > FASTEST) return;
    let said;
    try { said = JSON.parse(text); } catch { return; }
    const patch = {};
    for (const k of ['card', 'at', 'race']) if (said && typeof said === 'object' && k in said) patch[k] = me.state[k] = said[k];
    tell(patch);
  };
}

// ---------------------------------------------------------------- web sockets, as in RFC 6455
const frame = (kind, body) => { const n = body.length; return Buffer.concat([n < 126 ? Buffer.from([128 | kind, n]) : n < 65536 ? Buffer.from([128 | kind, 126, n >> 8, n & 255]) : (() => { const b = Buffer.alloc(10); b[0] = 128 | kind; b[1] = 127; b.writeUIntBE(n, 4, 6); return b; })(), body]); };
server.on('upgrade', (q, socket) => {
  socket.on('error', () => socket.destroy());
  const [where, asked] = q.url.split('?'), about = new URLSearchParams(asked), code = about.get('code') || '', key = q.headers['sec-websocket-key'];
  if (where !== '/play' || !/^\d{6}$/.test(code) || !key) { socket.end('HTTP/1.1 400 Bad Request\r\nconnection: close\r\n\r\n'); return; }
  socket.setNoDelay(true);
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nupgrade: websocket\r\nconnection: Upgrade\r\nsec-websocket-accept: ${createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')}\r\n\r\n`);
  let got = Buffer.alloc(0), parts = [], size = 0, alive = true;
  const line = {
    gone() {}, heard() {},
    send(o) { if (!socket.writable) return; if (socket.writableLength > 1e6) { socket.destroy(); return; } socket.write(frame(1, Buffer.from(JSON.stringify(o)))); }, // too slow to keep up: he comes back by himself
    close() { if (socket.writable) socket.end(frame(8, Buffer.from([3, 232]))); },
  };
  const beat = setInterval(() => { if (!alive) { socket.destroy(); return; } alive = false; if (socket.writable) socket.write(frame(9, Buffer.alloc(0))); }, 20000);
  socket.on('close', () => { clearInterval(beat); line.gone(); });
  socket.on('end', () => socket.end());
  socket.on('data', more => {
    alive = true;
    got = got.length ? Buffer.concat([got, more]) : more;
    while (got.length >= 2) {
      const last = got[0] & 128, kind = got[0] & 15, short = got[1] & 127, at = short === 126 ? 4 : 2;
      if (!(got[1] & 128) || short === 127) { socket.destroy(); return; } // everything from a browser is masked, and nothing is that long
      if (got.length < at + 4) return;
      const n = short === 126 ? got.readUInt16BE(2) : short;
      if (size + n > LARGEST) { socket.destroy(); return; }
      if (got.length < at + 4 + n) return;
      const mask = got.subarray(at, at + 4), body = Buffer.from(got.subarray(at + 4, at + 4 + n));
      for (let i = 0; i < n; i++) body[i] ^= mask[i & 3];
      got = got.subarray(at + 4 + n);
      if (kind === 8) { line.close(); return; }
      if (kind === 9) { if (socket.writable) socket.write(frame(10, body)); continue; }
      if (kind > 2) continue;
      parts.push(body); size += n;
      if (last) { const text = Buffer.concat(parts).toString(); parts = []; size = 0; line.heard(text); }
    }
  });
  join(line, code, about.get('how'));
});

// ---------------------------------------------------------------- starting
server.on('error', e => { console.log(e.code === 'EADDRINUSE' ? '\n  It is already running in another window. Close that one first.\n' : `\n  Could not start: ${e.message}\n`); process.exit(1); });
server.listen(PORT, () => {
  const near = Object.values(networkInterfaces()).flat().filter(a => a.family === 'IPv4' && !a.internal && /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a.address));
  console.log(`\n  REARBOUND is running. Keep this window open while you play.\n\n  You:                  http://localhost:${PORT}`);
  for (const a of near) console.log(`  Friends on your Wi-Fi: http://${a.address}:${PORT}`);
  if (!share) { console.log(''); return; }
  console.log('\n  Getting a link for friends anywhere...');
  let told = false, tail = '';
  const tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
  const read = b => {
    tail = (tail + b).slice(-4000);
    const link = !told && tail.match(/https:\/\/[a-z0-9]+(?:-[a-z0-9]+)+\.trycloudflare\.com/);
    if (link) { told = true; console.log(`\n  SEND FRIENDS THIS LINK:  ${link[0]}\n\n  It works until you close this window. Next time there is a new one.\n`); }
  };
  tunnel.stdout.on('data', read); tunnel.stderr.on('data', read);
  tunnel.on('error', () => console.log('  cloudflared is not installed, so only friends on your Wi-Fi can join.\n'));
  tunnel.on('exit', () => console.log(told ? '\n  The link stopped working. Start this again for a new one.\n' : '\n  No link this time. Check your internet and start this again. Wi-Fi play still works.\n'));
  const stop = () => { tunnel.kill(); process.exit(); };
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, stop);
});
