// Fetches the map and has atlas.js build it, beside the game so that the picture never stops. Where workers can't be had, the game calls answer() itself.
import * as atlas from './atlas.js';

const HOME = 'https://tiles.openfreemap.org/planet', LAND = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
let where = null; // the address of the newest map
const from = () => where ||= fetch(HOME).then(r => { if (!r.ok) throw new Error('map'); return r.json(); }).then(j => j.tiles[0]).catch(e => { where = null; throw e; });
const kept = new Map(); // what was fetched lately, the oldest first
function once(key, get) { let v = kept.get(key); if (v) kept.delete(key); else { v = get(); v.catch(() => kept.delete(key)); } kept.set(key, v); if (kept.size > 40) kept.delete(kept.keys().next().value); return v; }
async function grab(url) {
  for (let i = 0; ; i++) try {
    const r = await fetch(url, { signal: AbortSignal.timeout?.(25000) });
    if (r.ok) return r;
    if (r.status === 404 || r.status === 403 || r.status === 204) return null;
    throw new Error('map');
  } catch (e) { if (i > 1) throw e; await new Promise(f => setTimeout(f, 500 * (i + 1))); }
}
const raw = (x, y, z = atlas.Z, wanted) => once(`${z}/${x}/${y}/${wanted ? 1 : 0}`, async () => { const r = await grab((await from()).replace('{z}', z).replace('{x}', x).replace('{y}', y)); return r ? atlas.read(new Uint8Array(await r.arrayBuffer()), wanted) : {}; });
// Heights over the sea, a picture at a time: each one covers four squares by four.
const hills = (x, y) => once(`h${x}/${y}`, async () => {
  const r = await grab(`${LAND}/12/${x}/${y}.png`), out = new Float32Array(65536); if (!r) return out;
  const im = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: 256, height: 256 }) : new OffscreenCanvas(256, 256), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, 256, 256).data;
  for (let i = 0; i < 65536; i++) out[i] = (d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768) * 3;
  return out;
});
async function lie(tx, ty) { // a reader of heights for a square and those round it
  const x0 = (tx * 64 - 72) >> 8, x1 = (tx * 64 + 136) >> 8, y0 = (ty * 64 - 72) >> 8, y1 = (ty * 64 + 136) >> 8, got = new Map(), list = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) list.push(hills(x & 4095, y).then(h => got.set(x * 8192 + y, h)));
  await Promise.all(list);
  return (gx, gy) => got.get((gx >> 8) * 8192 + (gy >> 8))[(gy & 255) * 256 + (gx & 255)];
}
export async function answer(m) {
  if (m.kind === 'forget') { atlas.forget(); return {}; }
  if (m.kind === 'dunes') return atlas.dunes(m);
  if (m.kind === 'map') { const L = await raw(m.x, m.y, m.z, new Set(['water', 'transportation', 'boundary', 'place', 'landcover', 'park'])); return { layers: L }; }
  const { tx, ty } = m, [own, h] = await Promise.all([raw(tx, ty), lie(tx, ty)]);
  const over = [new Set(), new Map()], W = atlas.WIDE, wide = W + 4, big = new Float32Array(wide * wide), sea = (own.water || []).some(f => f.class === 'ocean');
  for (let j = 0; j < wide; j++) for (let i = 0; i < wide; i++) big[j * wide + i] = sea ? Math.max(0, h(tx * 64 + i - 5, ty * 64 + j - 5)) : h(tx * 64 + i - 5, ty * 64 + j - 5);
  // Outside America the heights were measured from above, roofs and all: those are smoothed away.
  const lon = atlas.lonOf((tx + 0.5) / 2 ** atlas.Z); let a = big;
  if (lon > -30) for (let k = 0; k < 2; k++) { const b = a.slice(); for (let j = 1; j < wide - 1; j++) for (let i = 1; i < wide - 1; i++) { const o = j * wide + i; b[o] = (a[o] * 4 + (a[o - 1] + a[o + 1] + a[o - wide] + a[o + wide]) * 2 + a[o - wide - 1] + a[o - wide + 1] + a[o + wide - 1] + a[o + wide + 1]) / 16; } a = b; }
  const grid = new Float32Array(W * W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) grid[j * W + i] = a[(j + 2) * wide + i + 2];
  // Bridges that run on over the edge need the squares next door.
  const edge = [0, 0, 0, 0]; for (const f of own.transportation || []) if (f.type === 2 && f.brunnel === 'bridge') for (const l of f.lines) for (let i = 0; i < l.length; i += 2) { if (l[i] <= 0) edge[0] = 1; if (l[i] >= 4096) edge[1] = 1; if (l[i + 1] <= 0) edge[2] = 1; if (l[i + 1] >= 4096) edge[3] = 1; }
  for (const [dx, dy, on] of [[-1, 0, edge[0]], [1, 0, edge[1]], [0, -1, edge[2]], [0, 1, edge[3]], [-1, -1, edge[0] && edge[2]], [1, -1, edge[1] && edge[2]], [-1, 1, edge[0] && edge[3]], [1, 1, edge[1] && edge[3]]]) if (on) over[0].add(raw(tx + dx, ty + dy).then(r => over[1].set(dx * 8 + dy, r)).catch(() => {}));
  await Promise.all(over[0]);
  const height = (px, py) => px >= 0 && py >= 0 && px <= 4096 && py <= 4096 ? atlas.rise(grid, px / 4096, py / 4096) : Math.max(sea ? 0 : -1e9, h(tx * 64 + Math.min(134, Math.max(-70, Math.floor(px / 64))), ty * 64 + Math.min(134, Math.max(-70, Math.floor(py / 64)))));
  return atlas.build(own, { ...m, grid, height, near: (dx, dy) => over[1].get(dx * 8 + dy) });
}
if (typeof document === 'undefined' && typeof self !== 'undefined' && self.postMessage) self.onmessage = async e => {
  try { const out = await answer(e.data); self.postMessage({ id: e.data.id, out }, atlas.parts(out)); } catch (error) { self.postMessage({ id: e.data.id, error: String(error?.message || error) }); }
};
