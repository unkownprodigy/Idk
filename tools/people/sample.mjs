// Rays against the rider's own surfaces, for measuring and copying their shapes.
import { read } from './glb.mjs';
const { json, get } = read(new URL('../rider.glb', import.meta.url).pathname);
export const part = name => { const p = json.meshes[json.nodes.find(n => n.name === name && 'mesh' in n).mesh].primitives[0]; return { pos: get(p.attributes.POSITION), nor: get(p.attributes.NORMAL), idx: get(p.indices), uv: 'TEXCOORD_0' in p.attributes ? get(p.attributes.TEXCOORD_0) : null, col: get(p.attributes.COLOR_0), joint: get(p.attributes.JOINTS_0), weight: get(p.attributes.WEIGHTS_0) }; };
const inv = m => { // rigid with a little scale: general 4x4 inverse of a column-major affine matrix
  const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = m, D = a * (e * i - f * h) - d * (b * i - c * h) + g * (b * f - c * e);
  const r = [(e * i - f * h) / D, (c * h - b * i) / D, (b * f - c * e) / D, (f * g - d * i) / D, (a * i - c * g) / D, (c * d - a * f) / D, (d * h - e * g) / D, (b * g - a * h) / D, (a * e - b * d) / D];
  return { x: [r[0], r[1], r[2]], y: [r[3], r[4], r[5]], z: [r[6], r[7], r[8]], p: [-(r[0] * x + r[3] * y + r[6] * z), -(r[1] * x + r[4] * y + r[7] * z), -(r[2] * x + r[5] * y + r[8] * z)] };
};
const ibm = get(json.skins[0].inverseBindMatrices);
export const bones = Object.fromEntries(json.skins[0].joints.map((j, i) => [json.nodes[j].name, inv([...ibm.subarray(i * 16, i * 16 + 16)])]));
// Distance along a ray to the farthest (or the nearest) triangle it meets, or 0
export function cast(list, o, d, near = false) {
  let best = near ? Infinity : 0, hit = null;
  for (const m of list) for (let i = 0; i < m.idx.length; i += 3) {
    const [a, b, c] = [m.idx[i] * 3, m.idx[i + 1] * 3, m.idx[i + 2] * 3], q = m.pos;
    const e1x = q[b] - q[a], e1y = q[b + 1] - q[a + 1], e1z = q[b + 2] - q[a + 2], e2x = q[c] - q[a], e2y = q[c + 1] - q[a + 1], e2z = q[c + 2] - q[a + 2];
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const tx = o[0] - q[a], ty = o[1] - q[a + 1], tz = o[2] - q[a + 2], u = (tx * px + ty * py + tz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (t > 0 && (near ? t < best : t > best)) { best = t; hit = [m, i, u, v]; }
  }
  return { t: best === Infinity ? 0 : best, hit };
}
