// Packs tools/rider.glb for the game: his shapes as text in assets/rider.js, his pictures as files beside it.
// Smaller than the model, and pages that may not fetch a .glb can load it.  node tools/pack-rider.mjs
import fs from 'fs';

const glb = fs.readFileSync('tools/rider.glb'), size = glb.readUInt32LE(12), g = JSON.parse(glb.subarray(20, 20 + size)), base = 28 + size;
const KIND = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function read(i) {
  const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = KIND[a.componentType], w = WIDE[a.type], step = v.byteStride || w * T.BYTES_PER_ELEMENT;
  const out = new T(a.count * w), from = base + (v.byteOffset || 0) + (a.byteOffset || 0);
  for (let k = 0; k < a.count; k++) out.set(new T(glb.buffer.slice(glb.byteOffset + from + k * step, glb.byteOffset + from + k * step + w * T.BYTES_PER_ELEMENT)), k * w);
  return out;
}
const PICTURES = ['skin.jpg', 'knit-n.jpg', 'twill-n.jpg', 'print.png', 'jeans.jpg', 'shoes.jpg', 'hoodie.jpg']; // the game has skin, jeans, shoes and hoodie as .webp, a fifth the size: convert them afterwards
g.images.forEach((im, i) => { const v = g.bufferViews[im.bufferView]; fs.writeFileSync('assets/' + PICTURES[i], glb.subarray(base + (v.byteOffset || 0), base + (v.byteOffset || 0) + v.byteLength)); });

const bytes = [], round = (v, to) => +v.toFixed(to), byte = v => bytes.push(v & 255), pair = v => bytes.push(v & 255, v >> 8), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const number = v => { while (v > 127) { byte(v & 127 | 128); v >>= 7; } byte(v); }, signed = v => number(v < 0 ? -v * 2 - 1 : v * 2);
const box = (a, w) => { const lo = Array(w).fill(Infinity), hi = Array(w).fill(-Infinity); a.forEach((v, i) => { lo[i % w] = Math.min(lo[i % w], v); hi[i % w] = Math.max(hi[i % w], v); }); return [...lo, ...hi.map((h, i) => h - lo[i] || 1)].map(v => round(v, 6)); };
// A direction as two bytes: folded flat from an eight-sided shape.
function fold(x, y, z) {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= s; y /= s;
  if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
  byte(Math.round((x + 1) * 127)); byte(Math.round((y + 1) * 127));
}
const meshes = Object.fromEntries(g.meshes.map(m => [m.name, m.primitives[0]])), pieces = [];
for (const m of g.meshes) {
  if (/_[12]$/.test(m.name)) continue;
  const p = m.primitives[0], a = p.attributes, own = Object.fromEntries(Object.entries(a).map(([k, i]) => [k, read(i)])), full = read(p.indices);
  // Corners in the order they are first used, which makes the list of triangles small.
  const order = [], moved = new Map();
  for (const i of full) if (!moved.has(i)) { moved.set(i, order.length); order.push(i); }
  const P = own.POSITION, N = own.NORMAL, C = own.COLOR_0, J = own.JOINTS_0, W = own.WEIGHTS_0, U = own.TEXCOORD_0, b = box(order.flatMap(i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]), 3), u = U && box(order.flatMap(i => [U[i * 2], U[i * 2 + 1]]), 2);
  const cw = WIDE[g.accessors[a.COLOR_0].type], whole = C instanceof Uint8Array ? 255 : 65535;
  const held = i => [0, 1, 2, 3].map(k => [J[i * 4 + k], W[i * 4 + k]]).filter(w => w[1]).sort((p, q) => q[1] - p[1]);
  const most = Math.max(...order.map(i => held(i).length)), alone = most === 1 && new Set(order.map(i => held(i)[0][0])).size === 1 ? held(order[0])[0][0] : -1;
  const start = bytes.length;
  for (let k = 0; k < 3; k++) for (const i of order) pair(clamp(Math.round((P[i * 3 + k] - b[k]) / b[k + 3] * 65535), 0, 65535));
  for (const i of order) fold(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
  const plain = order.every(i => [0, 1, 2].every(k => C[i * cw + k] === C[order[0] * cw + k]));
  for (const i of plain ? [order[0]] : order) for (let k = 0; k < 3; k++) byte(Math.round(Math.sqrt(C[i * cw + k] / whole) * 255));
  if (alone < 0) for (const i of order) { const h = held(i); for (let k = 0; k < most; k++) byte(h[k] ? h[k][0] : 0); let left = 255; for (let k = 1; k < most; k++) { const w = h[k] ? Math.round(h[k][1] / h.reduce((s, x) => s + x[1], 0) * 255) : 0; byte(w); left -= w; } }
  if (U) for (let k = 0; k < 2; k++) for (const i of order) pair(clamp(Math.round((U[i * 2 + k] - u[k]) / u[k + 2] * 65535), 0, 65535));
  const lists = [full, ...[1, 2].map(l => meshes[`${m.name}_${l}`]).filter(Boolean).map(q => { if (JSON.stringify({ ...q.attributes }) !== JSON.stringify({ ...a })) throw m.name; return read(q.indices); })];
  let next = 0; for (const i of lists[0]) { const v = moved.get(i); number(next - v); if (v === next) next++; }
  for (const l of lists.slice(1)) { let was = 0; for (const i of l) { const v = moved.get(i); signed(v - was); was = v; } }
  pieces.push({ name: m.name, stuff: g.materials[p.material].name, corners: order.length, lists: lists.map(l => l.length), box: b, ...(u && { map: u }), ...(plain && { plain }), ...(alone < 0 ? { most } : { bone: alone }) });
  console.log(m.name.padEnd(8), order.length, 'corners', most, 'bones', plain ? 'plain' : '', ((bytes.length - start) / 1e3).toFixed(0), 'KB');
}
const skin = g.skins[0], inv = read(skin.inverseBindMatrices), bones = skin.joints.map((j, i) => [g.nodes[j].name, ...[...inv.slice(i * 16, i * 16 + 16)].map(v => round(v, 5))]);
const line = v => JSON.stringify(v);
fs.writeFileSync('assets/rider.js', `// The rider's shapes, made by tools/pack-rider.mjs from tools/rider.glb. js/figure.js reads them.
export const BONES = [\n${bones.map(b => '  ' + line(b)).join(',\n')}];
export const PIECES = [\n${pieces.map(p => '  ' + line(p)).join(',\n')}];
export const DATA = '${Buffer.from(bytes).toString('base64')}';\n`);
console.log('data', bytes.length, 'file', fs.statSync('assets/rider.js').size);
