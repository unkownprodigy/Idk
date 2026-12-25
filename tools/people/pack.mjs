// The second half of the bake: face, folds in the cloth, soft shadows, and everything packed into assets/people.js.
import fs from 'node:fs';
import { BODIES, POSES, build, verts, near, far, parts, HANDS, shoe, phone, headPoints, bare, flipX, FACE_COLS, FACE_U, FACE_ROWS, FACE_V, sideways, table, half } from './bake.mjs';
import { part, bones, cast } from './sample.mjs';
import { V, smooth, clamp } from './poses.mjs';
const out = process.argv[2] || new URL('../../assets/people.js', import.meta.url).pathname, rad = Math.PI / 180, b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');

// ---------------------------------------------------------------- the face. Red: how light or dark the skin is there (half is plain), or how bright an eye is.
// Green: eyebrows. Blue: lips. Alpha: eyes.
const FW = 160, FH = 128, raw = fs.readFileSync(new URL('face.bin', import.meta.url)), light = new Float32Array(FW * FH);
for (let i = 0; i < FW * FH; i++) light[i] = (raw[i * 3] * 0.3 + raw[i * 3 + 1] * 0.59 + raw[i * 3 + 2] * 0.11) / 255;
const spot = (i, j) => [Math.abs((i + 0.5) / FW * 200 - 100), -9.4 + (j + 0.5) / FH * 18], oval = (a, y, ca, cy, ra, ry) => Math.hypot((a - ca) / ra, (y - cy) / ry);
const eyeAt = (a, y) => 1 - smooth(0.85, 1.12, oval(a, y, 20.5, 0.5, 8.6, 0.66)), lipAt = (a, y) => 1 - smooth(0.82, 1.05, oval(a, y, 0, -4.95, 14.5, 1.02)), browAt = (a, y) => smooth(3, 7, a) * (1 - smooth(42, 50, a)) * smooth(1.25, 1.7, y) * (1 - smooth(3.6, 4.2, y));
const blur = (src, weight, r) => { const pass = (s, w, dx, dy) => { const o = new Float32Array(s.length), ow = new Float32Array(s.length); for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { let a = 0, b = 0; for (let k = -r; k <= r; k++) { const x = clamp(i + k * dx, 0, FW - 1), y = clamp(j + k * dy, 0, FH - 1), g = Math.exp(-2.5 * (k / r) ** 2); a += s[y * FW + x] * g; b += w[y * FW + x] * g; } o[j * FW + i] = a; ow[j * FW + i] = b; } return [o, ow]; };
  let [a, w] = pass(src.map((v, i) => v * weight[i]), weight, 1, 0); [a, w] = pass(a, w, 0, 1); return a.map((v, i) => v / Math.max(1e-6, w[i])); };
const weight = light.map((_, n) => { const [a, y] = spot(n % FW, Math.floor(n / FW)); return a > 88 ? 0.001 : Math.max(0.001, 1 - eyeAt(a, y) - browAt(a, y) - lipAt(a, y)); }), base = blur(light, weight, 22);
const full = [0, 1, 2, 3].map(() => new Float32Array(FW * FH));
light.forEach((l, n) => {
  const [a, y] = spot(n % FW, Math.floor(n / FW)), e = eyeAt(a, y), b = browAt(a, y) * smooth(0.25, 0.55, 1 - l / base[n]), lip = lipAt(a, y), plain = clamp((l / base[n]) ** 1.15, 0.2, 1.14) * (1 - 0.1 * smooth(-6.4, -8.4, y));
  const skin = plain + (1 - plain) * Math.max(b, smooth(84, 90, a));
  full[0][n] = skin / 2 * (1 - e) + clamp(l ** 2.2 * 0.68, 0.012, 1) * e; full[1][n] = b * (1 - e); full[2][n] = lip * smooth(0.05, 0.2, l); full[3][n] = e;
});
const FACE = 64, face = new Uint8Array(FACE * FACE * 4), read = (p, a, y) => { const x = clamp((a + 100) / 200 * FW - 0.5, 0, FW - 1.001), z = clamp((y + 9.4) / 18 * FH - 0.5, 0, FH - 1.001), i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j; return (p[j * FW + i] * (1 - u) + p[j * FW + i + 1] * u) * (1 - v) + (p[(j + 1) * FW + i] * (1 - u) + p[(j + 1) * FW + i + 1] * u) * v; };
for (let j = 0; j < FACE; j++) for (let i = 0; i < FACE; i++) { // laid out like the points of the face: more of it for the middle
  const sum = [0, 0, 0, 0];
  for (let s = 0; s < 9; s++) {
    const u = ((i + (s % 3 + 0.5) / 3) / FACE - 0.5) * 2, v = (j + (Math.floor(s / 3) + 0.5) / 3) / FACE, a = Math.sign(u) * table(FACE_U.map((x, k) => [x, FACE_COLS[k]]), Math.abs(u)), k = table(FACE_V.map((x, n) => [x, n]), v), n = Math.min(7, Math.floor(k)), t = k - n, w = sideways(a);
    const at = r => FACE_ROWS[r][0] + (FACE_ROWS[r][1] - FACE_ROWS[r][0]) * w, y = at(n) * (1 - t) + at(n + 1) * t;
    full.forEach((p, c) => { sum[c] += read(p, a, y) / 9; });
  }
  sum.forEach((x, c) => { face[(j * FACE + i) * 4 + c] = Math.round(clamp(x, 0, 1) * 255); });
}

// ---------------------------------------------------------------- folds: how far the rider's clothes stand out from a smooth shape. Four tiles: trousers, sleeve, hoodie, soft cloth
const T = 64, tiles = [];
const along = (mesh, a, b, c, front) => Array.from({ length: T }, (_, j) => { const t = clamp((j + 0.5) / T * 2, 0.02, 1.96), [p, q, k] = t < 1 ? [a, b, t] : [b, c, t - 1], P = V(...p), D = V(...q).sub(P), o = P.addScaledVector(D, k), d = D.normalize(), f = front.clone().addScaledVector(d, -front.dot(d)).normalize(), s = d.clone().cross(f).negate(); return [o, f, s, mesh]; });
const lines = [along([part('jeans')], bones.thighR.p, bones.shinR.p, bones.footR.p, V(0, 0, -1)), along([part('sleeves')], bones.upperArmR.p, bones.foreArmR.p, bones.handR.p, V(0, 0, -1)), Array.from({ length: T }, (_, j) => [V(0, 2.6 + 1.9 * (j + 0.5) / T, 0), V(0, 0, -1), V(1, 0, 0), [part('hoodie')]])];
for (const l of lines) {
  const r = new Float32Array(T * T);
  l.forEach(([o, f, s, mesh], j) => { if (s.x < 0) s.negate(); for (let i = 0; i < T; i++) { const g = (i + 0.5) / T * Math.PI, d = f.clone().multiplyScalar(Math.cos(g)).addScaledVector(s, Math.sin(g)); r[j * T + i] = cast(mesh, o.toArray(), d.toArray()).t; } });
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) if (!r[j * T + i] || r[j * T + i] > 0.62) { const from = j ? r[(j - 1) * T + i] : 0; r[j * T + i] = from || 0.3; }
  const smoothed = (rad2 => { let s = r; for (const [dx, dy] of [[1, 0], [0, 1]]) s = s.map((_, n) => { let a = 0, b = 0; for (let k = -rad2; k <= rad2; k++) { const x = clamp(n % T + k * dx, 0, T - 1), y = clamp(Math.floor(n / T) + k * dy, 0, T - 1), g = Math.exp(-2 * (k / rad2) ** 2); a += s[y * T + x] * g; b += g; } return a / b; }); return s; })(9);
  const sharp = r.map((v, n) => clamp(0.5 + (v - smoothed[n]) / 0.075, 0, 1)), at = (i, j) => sharp[clamp(j, 0, T - 1) * T + clamp(i, 0, T - 1)];
  tiles.push(sharp.map((v, n) => { const i = n % T, j = Math.floor(n / T); return (v * 4 + (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1)) * 2 + at(i - 1, j - 1) + at(i + 1, j - 1) + at(i - 1, j + 1) + at(i + 1, j + 1)) / 16; }));
}
tiles.push(Float32Array.from({ length: T * T }, (_, n) => { const u = (n % T) / T, v = Math.floor(n / T) / T, w = Math.sin(v * 5 + 1) * 0.5 + Math.sin(u * 9 + v * 3) * 0.3; return clamp(0.5 + 0.2 * Math.sin(u * 21 + w * 2.4 + v * 4) + 0.14 * Math.sin(u * 37 - v * 9 + w * 3) + 0.1 * Math.sin(v * 24 + u * 8 + w * 4), 0, 1); }));
const folds = new Uint8Array(4 * T * T); tiles.forEach((t, k) => t.forEach((v, n) => { folds[(Math.floor(n / T) + (k >> 1) * T) * 2 * T + n % T + (k & 1) * T] = Math.round(v * 255); }));

// ---------------------------------------------------------------- soft shadows where a body is close to itself, the mean of all four standing
const shade = new Float32Array(verts.length), skirts = new Set(['hips', 'lap']), stand = BODIES.map(B => build(B, 'stand').all), name = verts.map((_, i) => Object.values(parts).find(p => i >= p.first && i < p.first + p.count).name), limbs = /^(sleeve|arm|hand)/;
const RAYS = Array.from({ length: 40 }, (_, i) => { const z = 1 - (i + 0.5) / 40, a = i * 2.39996; return [Math.sqrt(1 - z * z) * Math.cos(a), Math.sqrt(1 - z * z) * Math.sin(a), z]; });
for (const [n0, pts] of stand.entries()) {
  const nor = pts.map(() => V(0, 0, 0)), mesh = {}, FAR = 0.7;
  for (let t = 0; t < near.length; t += 3) { const [a, b, c] = near.slice(t, t + 3).map(i => pts[i]), n = b.clone().sub(a).cross(c.clone().sub(a)); for (let k = 0; k < 3; k++) nor[near[t + k]].add(n); }
  const pos = Float32Array.from(pts.flatMap(p => p.toArray())), solid = arms => ({ pos, idx: near.filter((_, k) => { const n = name[near[k - k % 3]]; return !bare.has(n) && (arms || !limbs.test(n)); }) }), all = solid(true), core = solid(false);
  pts.forEach((p, i) => {
    const n = nor[i].normalize(), x = V(0, 1, 0).cross(n).lengthSq() > 0.01 ? V(0, 1, 0).cross(n).normalize() : V(1, 0, 0), y = n.clone().cross(x), o = p.clone().addScaledVector(n, 0.012).toArray();
    let dark = 0;
    for (const [a, b, c] of RAYS) { const d = x.clone().multiplyScalar(a).addScaledVector(y, b).addScaledVector(n, c), t = cast([limbs.test(name[i]) ? all : core], o, d.toArray(), true).t, g = d.y < -0.05 ? (o[1] + 0.012) / -d.y : 9; dark += Math.max(t ? 1 - t / FAR : 0, 0.75 * (1 - g / 0.5), 0); }
    const s = clamp(1 - 0.85 * dark / RAYS.length * 1.25, 0.25, 1);
    if (skirts.has(name[i])) shade[i] += n0 === 3 ? Math.max(0.6, s) : 0; else shade[i] += s / 4; // under a skirt there is more light than between trousers
  });
}

// ---------------------------------------------------------------- packing. A point is 10 + 12 + 10 bits in a box that holds every pose
const LOW = [-1.5, -0.1, -1.7], SIZE = [3, 6.7, 3.3], pack = p => { const [x, y, z] = [p.x, p.y, p.z].map((v, i) => { const t = (v - LOW[i]) / SIZE[i]; if (t < 0 || t > 1) throw Error('outside the box ' + p.toArray()); return Math.round(t * [1023, 4095, 1023][i]); }); return (x | y << 10 | z << 22) >>> 0; };
const list = Object.values(parts), store = [], known = new Map(), from = [], places = [];
const keep = pts => { const a = pts.map(pack), key = a.join(); if (!known.has(key)) { known.set(key, store.length); store.push(...a); } return known.get(key); };
const HEAD = new Set(['face', 'earR', 'earL', 'hair', 'tail', 'cap', 'brim', 'glasses']), STIFF = ['handR', 'handL', 'shoeR', 'shoeL', 'phone'], group = n => (HEAD.has(n) ? 0 : STIFF.indexOf(n) + 1 || -1), LIFT = V(0, 3, 0);
let worst = 0;
for (const B of BODIES) for (const pose in POSES) {
  const { all, moved } = build(B, pose), row = [];
  const shapes = { ...headPoints(B), phone };
  for (const k of 'RL') { shapes['hand' + k] = HANDS[moved['hand' + k].shape].map(v => (k === 'L' ? flipX(v) : v)); shapes['shoe' + k] = shoe.p.map(v => (k === 'L' ? flipX(v) : v)); }
  for (const p of list) from.push(group(p.name) < 0 ? keep(all.slice(p.first, p.first + p.count)) : keep(shapes[p.name].map(v => (HEAD.has(p.name) ? v : v.clone().add(LIFT)))));
  for (const g of ['head', ...STIFF]) { const { q, t, s } = moved[g], o = t.clone(); if (g !== 'head') o.sub(LIFT.clone().multiplyScalar(s).applyQuaternion(q)); places.push(q.x, q.y, q.z, q.w, o.x * B.size, o.y * B.size, o.z * B.size, s * B.size); }
  // The stiff pieces must land where the bake put them.
  for (const p of list) if (group(p.name) >= 0) { const { q, t, s } = moved[HEAD.has(p.name) ? 'head' : p.name]; shapes[p.name].forEach((v, i) => { worst = Math.max(worst, v.clone().multiplyScalar(s).applyQuaternion(q).add(t).multiplyScalar(B.size).distanceTo(all[p.first + i])); }); }
}
// The first ring below a hem is hidden on some bodies and not on others: it takes the light of the hem.
for (const [low, high, rings] of [['shin', 'leg', 4], ['arm', 'sleeve', 4]]) for (const k of 'RL') for (let j = 0; j < 8; j++) shade[parts[low + k].first + j] = shade[parts[high + k].first + (rings - 1) * 8 + j] = Math.max(shade[parts[low + k].first + 8 + j] * 0.92, shade[parts[high + k].first + (rings - 1) * 8 + j]);
const bits = new Uint8Array(verts.length * 8); verts.forEach((v, i) => bits.set([v.region, ...[v.u, v.v, shade[i], v.turn, v.aim, v.puff, v.arm].map(x => Math.round(clamp(x, 0, 1) * 255))], i * 8));
const data = {
  poses: Object.keys(POSES), bodies: BODIES.length, points: verts.length, near: near.length, far: far.length, low: LOW, size: SIZE, parts: list.map(p => [p.first, p.count, group(p.name)]),
  index: b64(Uint16Array.from([...near, ...far])), swap: b64(Uint16Array.from(verts.map(v => v.mirror))), about: b64(bits), shapes: b64(Uint32Array.from(store)), from: b64(Uint16Array.from(from)), places: b64(Float32Array.from(places)), face: b64(face), folds: b64(folds),
};
if (store.length > 65535) throw Error('too many points');
fs.writeFileSync(out, `// People for the roadside, made from the rider by a script: ${BODIES.length} bodies in ${data.poses.length} poses, all with the same triangles. js/people.js unpacks it.
// index: triangles, first the near ones, then the far. swap: the same point on the other side. about: 8 bytes a point: region, two places on its cloth, soft shadow, how far it goes with
// the head when it turns and nods, breathing, arm. shapes: points, 10 + 12 + 10 bits in the box low..size. from: where each part of each pose starts in shapes. places: how stiff parts are moved.
// face: 64 x 64, skin shade, brows, lips, eyes. folds: 128 x 128, heights of trousers, sleeve, hoodie and soft cloth.
export default {
${Object.entries(data).map(([k, v]) => `  ${k}: ${typeof v === 'string' ? `'${v}'` : JSON.stringify(v)},`).join('\n')}
};
`);
console.log('points stored', store.length, 'stiff pieces off by', worst.toFixed(5), '| shade', Math.min(...shade).toFixed(2), Math.max(...shade).toFixed(2));
console.log(Object.entries(data).filter(([, v]) => typeof v === 'string').map(([k, v]) => `${k} ${(v.length / 1000).toFixed(1)}`).join(', '), 'KB | file', (fs.statSync(out).size / 1000).toFixed(1), 'KB');
