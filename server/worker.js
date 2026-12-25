// Serves the game, and connects the players who typed the same code. Runs on Cloudflare Workers: each code is a Durable Object that lives while somebody is in it.
// It keeps nothing. What players send is passed on as it is; every copy of the game checks it before using it (js/friends.js).
const MOST = 8, LARGEST = 4096, FASTEST = 40; // players in a game, bytes in a message, messages a second

export default {
  fetch(request, env) {
    const url = new URL(request.url);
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
      for (const k of ['card', 'at']) if (said && k in said) { patch[k] = said[k]; me.state[k] = said[k]; }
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
