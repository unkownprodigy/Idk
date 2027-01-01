// Playing together by code, through server/worker.js.
import { ONLINE } from './config.js';

// GitHub's pages only give out files, so nobody can meet there.
export const server = () => ONLINE || (/^https?:$/.test(location.protocol) && !/\.github\.io$/.test(location.hostname) ? location.origin : '');
// The battle needs the server with the standings (server/worker.js), which ONLINE names; the one for a computer at home has none.
export const standings = () => ONLINE;
export const canPlay = () => !!server();
export const newCode = () => String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000);
const WHY = { full: 'That game is full', none: 'No game with that code', taken: 'taken' };

// how: 'start' or 'join'. Resolves once he is in, or fails with why not.
export function enter(code, how) {
  return new Promise((resolve, reject) => {
    const all = new Map(), mine = {};
    let socket, me = '', heard = () => {}, ended = () => {}, inside = false, over = false, tries = 0, slow;
    const tell = left => heard({ peers: [...all.values()], joined: [], left });
    const stop = why => { if (over) return; over = true; clearTimeout(slow); socket.close(); inside ? ended(why) : reject(new Error(why)); };
    const open = again => {
      const ws = socket = new WebSocket(`${server().replace(/^http/, 'ws')}/play?code=${code}&how=${again ? 'back' : how}`);
      clearTimeout(slow);
      slow = setTimeout(() => ws.close(), 9000);
      ws.onmessage = ({ data }) => {
        const m = JSON.parse(data);
        if (m.no) return stop(WHY[m.no] || "Couldn't join");
        if (m.in) {
          clearTimeout(slow);
          me = m.in; tries = 0; room.seat = +me.slice(1) - 1;
          for (const [id, state] of m.all) all.set(id, { peer: id, kind: 'viewer', presence: state });
          if (Object.keys(mine).length) ws.send(JSON.stringify(mine));
          if (!inside) { inside = true; resolve(room); }
          return tell([]);
        }
        if (m.id === me) return;
        if (m.patch === null) { all.delete(m.id); return tell([{ peer: m.id }]); }
        all.set(m.id, { peer: m.id, kind: 'viewer', presence: { ...all.get(m.id)?.presence, ...m.patch } });
        tell([]);
      };
      ws.onclose = () => {
        clearTimeout(slow);
        if (over || ws !== socket) return;
        const left = [...all.values()];
        all.clear();
        if (inside) tell(left);
        if (!inside || ++tries > 6) return stop(inside ? 'Lost the connection' : "Couldn't reach the server");
        setTimeout(() => { if (!over) open(true); }, 500 * 2 ** Math.min(tries, 4));
      };
    };
    const room = {
      code, seat: 0, // seat: how many came before him
      onPeers(fn, end) { heard = fn; ended = end; tell([]); },
      async presence(patch) { Object.assign(mine, patch); if (socket.readyState === 1) socket.send(JSON.stringify(patch)); },
      leave() { over = true; clearTimeout(slow); socket.close(); },
    };
    open(false);
  });
}
