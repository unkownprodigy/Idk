// Serves the game, and connects the players who typed the same code. Runs on Cloudflare Workers: each code is a Durable Object that lives while somebody is in it.
// A game keeps nothing. What players send is passed on as it is; every copy of the game checks it before using it (js/friends.js).
const MOST = 8, LARGEST = 4096, FASTEST = 40; // players in a game, bytes in a message, messages a second

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/battle') return env.BATTLE.get(env.BATTLE.idFromName('all')).fetch(request);
    if (url.pathname !== '/play') return env.ASSETS.fetch(request);
    const code = url.searchParams.get('code') || '';
    if (request.headers.get('Upgrade') !== 'websocket' || !/^\d{6}$/.test(code)) return new Response('Needs a code', { status: 400 });
    return env.GAMES.get(env.GAMES.idFromName(code)).fetch(request);
  },
};

export class Game {
  constructor() { this.players = new Map(); this.next = 1; }
  fetch(request) {
    const how = new URL(request.url).searchParams.get('how'), [client, socket] = Object.values(new WebSocketPair());
    socket.accept();
    const { players } = this, here = players.size;
    // start: a code nobody has. join: one somebody has. back: after a lost connection.
    const no = here >= MOST ? 'full' : how === 'start' && here ? 'taken' : how === 'join' && !here ? 'none' : '';
    if (no) { socket.send(JSON.stringify({ no })); socket.close(1000, no); return new Response(null, { status: 101, webSocket: client }); }
    const id = 'p' + this.next++, me = { socket, state: {}, count: 0, since: Date.now() };
    socket.send(JSON.stringify({ in: id, all: [...players].map(([k, p]) => [k, p.state]) }));
    players.set(id, me);
    this.tell(id, {});
    const gone = () => { if (players.delete(id)) this.tell(id, null); };
    socket.addEventListener('message', ({ data }) => {
      const now = Date.now();
      if (now - me.since > 1000) { me.since = now; me.count = 0; }
      if (++me.count > FASTEST || typeof data !== 'string' || data.length > LARGEST) return;
      let said;
      try { said = JSON.parse(data); } catch { return; }
      const patch = {};
      for (const k of ['card', 'at', 'race']) if (said && k in said) { patch[k] = said[k]; me.state[k] = said[k]; }
      this.tell(id, patch);
    });
    socket.addEventListener('close', gone);
    socket.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
  tell(id, patch) {
    const text = JSON.stringify({ id, patch });
    for (const [k, p] of this.players) if (k !== id) try { p.socket.send(text); } catch {}
  }
}

// The weekend battle (js/battle.js): four totals for each weekend. It keeps no names and nothing about who sent what.
const H = 36e5, WEEK = 168 * H, FRIDAY = 42 * H, LONG = 60 * H, MOST_POINTS = 4000, AGAIN = 20000; // points in one go, and milliseconds before the same address may send more
export class Battle {
  constructor(state) { this.state = state; this.seen = new Map(); }
  async fetch(request) {
    const now = Date.now(), week = Math.floor((now - FRIDAY) / WEEK), on = now - FRIDAY - week * WEEK < LONG, head = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' };
    const say = async (w, more) => new Response(JSON.stringify({ week: w, totals: await this.state.storage.get(`w${w}`) || [0, 0, 0, 0], ...more }), { headers: head });
    if (request.method === 'GET') { const w = +new URL(request.url).searchParams.get('week'); return say(w === week - 1 ? w : week); }
    if (request.method !== 'POST') return new Response(null, { status: 405, headers: head });
    const text = await request.text(), from = request.headers.get('cf-connecting-ip') || ''; let o;
    try { o = text.length < 200 ? JSON.parse(text) : null; } catch {}
    if (!o || !Number.isInteger(o.team) || o.team < 0 || o.team > 3 || !Number.isInteger(o.points) || o.points < 1 || o.points > MOST_POINTS) return new Response('{}', { status: 400, headers: head });
    for (const [k, t] of this.seen) if (now - t > AGAIN) this.seen.delete(k);
    if (!on || o.week !== week || this.seen.has(from)) return say(week);
    this.seen.set(from, now);
    const totals = await this.state.storage.get(`w${week}`) || [0, 0, 0, 0]; totals[o.team] += o.points;
    await this.state.storage.put(`w${week}`, totals); await this.state.storage.delete(`w${week - 3}`);
    return say(week, { took: true });
  }
}
