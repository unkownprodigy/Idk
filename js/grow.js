// Living shapes: tapered limbs that melt into each other, as one smooth skin. Each part: [from, to, radius there, radius here, colour].
// The surface is found on a grid (surface nets): a corner point in every cell it passes through, joined up across each edge that crosses it.
import * as THREE from 'three';

export function grow(parts, cell = 0.1, melt = 0.16) {
  const c = parts.map(p => new THREE.Color(p[4])), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const [a, b, r, s] of parts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a[i] - r, b[i] - s); hi[i] = Math.max(hi[i], a[i] + r, b[i] + s); }
  const from = lo.map(v => v - cell * 2.5), n = hi.map((v, i) => Math.ceil((v - from[i]) / cell) + 3), at = (x, y, z) => x + n[0] * (y + n[1] * z);
  const limb = ([a, b, r, s], x, y, z) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / (ux * ux + uy * uy + uz * uz || 1))); return Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t, z - a[2] - uz * t) - (r + (s - r) * t); };
  const field = (x, y, z) => { let sum = 0; for (const p of parts) { const d = limb(p, x, y, z); if (d < melt * 3) sum += Math.exp(-d / melt * 2.4); } return sum > 0 ? -Math.log(sum) * melt / 2.4 : 9; };
  const f = new Float32Array(n[0] * n[1] * n[2]); for (let z = 0; z < n[2]; z++) for (let y = 0; y < n[1]; y++) for (let x = 0; x < n[0]; x++) f[at(x, y, z)] = field(from[0] + x * cell, from[1] + y * cell, from[2] + z * cell);
  const pos = [], nor = [], col = [], idx = [], id = new Int32Array(f.length).fill(-1), C = new THREE.Color();
  for (let z = 0; z < n[2] - 1; z++) for (let y = 0; y < n[1] - 1; y++) for (let x = 0; x < n[0] - 1; x++) {
    let inside = 0, count = 0, px = 0, py = 0, pz = 0; for (let k = 0; k < 8; k++) if (f[at(x + (k & 1), y + (k >> 1 & 1), z + (k >> 2))] < 0) inside++; if (!inside || inside === 8) continue;
    for (let k = 0; k < 8; k++) for (const b of [1, 2, 4]) { if (k & b) continue; const q = k | b, u = f[at(x + (k & 1), y + (k >> 1 & 1), z + (k >> 2))], v = f[at(x + (q & 1), y + (q >> 1 & 1), z + (q >> 2))]; if (u < 0 === v < 0) continue; const t = u / (u - v); count++; px += (k & 1) + (b === 1 ? t : 0); py += (k >> 1 & 1) + (b === 2 ? t : 0); pz += (k >> 2) + (b === 4 ? t : 0); }
    const X = from[0] + (x + px / count) * cell, Y = from[1] + (y + py / count) * cell, Z = from[2] + (z + pz / count) * cell, e = cell * 0.5; id[at(x, y, z)] = pos.length / 3; pos.push(X, Y, Z);
    const g = [field(X + e, Y, Z) - field(X - e, Y, Z), field(X, Y + e, Z) - field(X, Y - e, Z), field(X, Y, Z + e) - field(X, Y, Z - e)], l = Math.hypot(...g) || 1; nor.push(g[0] / l, g[1] / l, g[2] / l);
    let w = 0; C.setRGB(0, 0, 0); parts.forEach((p, i) => { const k = Math.exp(-limb(p, X, Y, Z) / melt * 6); w += k; C.r += c[i].r * k; C.g += c[i].g * k; C.b += c[i].b * k; }); col.push(C.r / w, C.g / w, C.b / w);
  }
  const quad = (a, b, d, e, turn) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; turn ? idx.push(a, d, b, a, e, d) : idx.push(a, b, d, a, d, e); };
  for (let z = 1; z < n[2] - 1; z++) for (let y = 1; y < n[1] - 1; y++) for (let x = 1; x < n[0] - 1; x++) {
    const s = f[at(x, y, z)] < 0;
    if (s !== f[at(x + 1, y, z)] < 0) quad(id[at(x, y - 1, z - 1)], id[at(x, y, z - 1)], id[at(x, y, z)], id[at(x, y - 1, z)], !s);
    if (s !== f[at(x, y + 1, z)] < 0) quad(id[at(x - 1, y, z - 1)], id[at(x - 1, y, z)], id[at(x, y, z)], id[at(x, y, z - 1)], !s);
    if (s !== f[at(x, y, z + 1)] < 0) quad(id[at(x - 1, y - 1, z)], id[at(x, y - 1, z)], id[at(x, y, z)], id[at(x - 1, y, z)], !s);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)).setIndex(idx);
}
