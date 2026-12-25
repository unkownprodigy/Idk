// The one set of triangles that every body in every pose uses. Rings of points joined into tubes and domes, the same on
// both sides, so that any pose can be turned into its mirror image by swapping points left for right.
export const R = { face: 0, hair: 1, tail: 2, cap: 3, top: 4, sleeve: 5, fore: 6, hips: 7, thigh: 8, shin: 9, shoe: 10, phone: 11, skin: 12, glasses: 13 };
export const verts = [], near = [], far = [], parts = {};
const add = v => verts.push({ u: 0, v: 0, turn: 0.5, aim: 0, puff: 0, arm: 0, mirror: verts.length, ...v }) - 1;
export function points(name, count, make) { // loose points, in the order given
  const first = verts.length;
  for (let i = 0; i < count; i++) add(make(i));
  return parts[name] = { name, first, count };
}
export const tri = (list, a, b, c) => { list.push(a, b, c); };
// rings run from the first to the last, columns from the front round by the right. flip: rings run downwards, or it is on the left.
// angles: where the columns are, in degrees. keep: which rings the far version has. pole: a single point that closes the last ring; start: the same for the first.
export function tube(name, { angles, rings, wrap = true, flip = false, keep, pole = false, start = false, of, farCols = 2 }) {
  const n = angles.length, first = verts.length, at = (k, j) => first + k * n + (j % n);
  for (let k = 0; k < rings; k++) for (let j = 0; j < n; j++) add({ ...of(k, angles[j], j), angle: angles[j], ring: k });
  const end = pole ? add({ ...of(rings, 0, 0), angle: 0, ring: rings }) : -1, begin = start ? add({ ...of(-1, 0, 0), angle: 0, ring: -1 }) : -1;
  const quad = (list, a, b, c, d, side) => { // a, b along the lower ring, d, c along the upper; the diagonal is mirrored too
    const t = side ? [[a, d, c], [a, c, b]] : [[a, d, b], [d, c, b]];
    for (const [x, y, z] of t) flip ? tri(list, x, z, y) : tri(list, x, y, z);
  };
  const build = (list, ks, step) => {
    const js = []; for (let j = 0; j < n; j += step) js.push(j);
    if (!wrap && js.at(-1) !== n - 1) js.push(n - 1);
    const spans = wrap ? js.length : js.length - 1;
    for (let i = 0; i < spans; i++) {
      const a = js[i], b = js[(i + 1) % js.length], mid = (angles[a] + (b ? angles[b] : 360)) / 2, side = wrap ? mid < 180 : mid > 0;
      for (let k = 0; k + 1 < ks.length; k++) quad(list, at(ks[k], a), at(ks[k], b), at(ks[k + 1], b), at(ks[k + 1], a), side);
      if (end >= 0) flip ? tri(list, at(ks.at(-1), a), at(ks.at(-1), b), end) : tri(list, at(ks.at(-1), a), end, at(ks.at(-1), b));
      if (begin >= 0) flip ? tri(list, at(ks[0], a), begin, at(ks[0], b)) : tri(list, at(ks[0], a), at(ks[0], b), begin);
    }
  };
  build(near, Array.from({ length: rings }, (_, k) => k), 1);
  build(far, keep || Array.from({ length: rings }, (_, k) => k), farCols);
  return parts[name] = { name, first, count: verts.length - first, n, rings, end, begin };
}
export const mirrorSelf = p => { for (let k = 0; k < p.rings; k++) for (let j = 0; j < p.n; j++) verts[p.first + k * p.n + j].mirror = p.first + k * p.n + (verts[p.first].angle === 0 ? (p.n - j) % p.n : p.n - 1 - j); };
export const mirrorPair = (a, b) => { for (let i = 0; i < a.count; i++) { verts[a.first + i].mirror = b.first + i; verts[b.first + i].mirror = a.first + i; } };
