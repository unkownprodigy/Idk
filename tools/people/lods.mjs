// Adds two lighter copies of every piece of the rider to rider.glb: <name>_1 and <name>_2. They use the vertices that are there; only indices are new.
import { MeshoptSimplifier as S } from 'meshoptimizer';
import { read, write } from './glb.mjs';
await S.ready;
const [from = new URL('../rider.glb', import.meta.url).pathname, to = new URL('../rider.glb', import.meta.url).pathname] = process.argv.slice(2);
const { json, bin, get } = read(from), views = [bin, Buffer.alloc(-bin.length & 3)];
let at = bin.length + views[1].length, total = [0, 0, 0];
// How many triangles each piece may have at each level, and how its normals, skin weights and texture places count against its shape.
const PLAN = {
  head: [2600, 560, { uv: 2 }], hair: [5600, 760, { normal: 0.15 }], handR: [620, 120], handL: [620, 120], openR: [680, 150], openL: [680, 150],
  hoodie: [3300, 900, { uv: 0.4 }], sleeves: [2700, 760, { uv: 0.4 }], tee: [420, 90], jeans: [3900, 980, { uv: 0.4 }], soles: [620, 170], uppers: [1100, 260, { uv: 0.6 }],
  laces: [520, 0], strings: [260, 0], zip: [160, 0], pull: [90, 0], studs: [60, 0], print: [100, 0],
};
for (const [ni, node] of [...json.nodes.entries()].filter(([, n]) => 'mesh' in n)) {
  const mesh = json.meshes[node.mesh], [p] = mesh.primitives, plan = PLAN[node.name];
  if (!plan || mesh.primitives.length > 1) throw Error(node.name);
  const pos = get(p.attributes.POSITION), nor = get(p.attributes.NORMAL), joint = get(p.attributes.JOINTS_0), weight = get(p.attributes.WEIGHTS_0), uv = 'TEXCOORD_0' in p.attributes && get(p.attributes.TEXCOORD_0), col = get(p.attributes.COLOR_0);
  const n = pos.length / 3, idx = Uint32Array.from(get(p.indices)), used = [...new Set([...joint].filter((_, i) => weight[i] > 0))], stride = 3 + used.length + 3 + (uv ? 2 : 0);
  const { normal = 0.35, skin = 0.5, colour = 0.25, uv: uvw = 0 } = plan[2] || {};
  const attr = new Float32Array(n * stride), ws = [normal, normal, normal, ...used.map(() => skin), colour, colour, colour, ...(uv ? [uvw, uvw] : [])];
  for (let i = 0; i < n; i++) {
    attr.set(nor.subarray(i * 3, i * 3 + 3), i * stride);
    for (let k = 0; k < 4; k++) if (weight[i * 4 + k] > 0) attr[i * stride + 3 + used.indexOf(joint[i * 4 + k])] += weight[i * 4 + k];
    attr.set(col.subarray(i * 4, i * 4 + 3), i * stride + 3 + used.length);
    if (uv) attr.set(uv.subarray(i * 2, i * 2 + 2), i * stride + 6 + used.length);
  }
  const scale = S.getScale(pos, 3), line = [];
  let from = idx;
  for (const level of [1, 2]) {
    const want = plan[level - 1];
    if (!want) continue;
    let [out, err] = S.simplifyWithAttributes(from, pos, 3, attr, stride, ws, null, want * 3, 1, [...(node.name === 'pull' ? [] : ['Prune']), ...(level > 1 ? ['Permissive'] : [])]);
    let how = '';
    if (out.length > want * 3 * 1.25) { [out, err] = S.simplifySloppy(from, pos, 3, null, want * 3, 1); how = ' sloppy'; }
    if (level === 1) from = idx;
    const data = Buffer.from(Uint16Array.from(out).buffer);
    json.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: data.length, target: 34963 });
    json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType: 5123, count: out.length, type: 'SCALAR' });
    json.meshes.push({ name: `${node.name}_${level}`, primitives: [{ ...p, indices: json.accessors.length - 1 }] });
    json.nodes.push({ name: `${node.name}_${level}`, mesh: json.meshes.length - 1, skin: node.skin });
    json.nodes.find(n => n.children?.includes(ni)).children.push(json.nodes.length - 1);
    views.push(data, Buffer.alloc(-data.length & 3));
    at += data.length + (-data.length & 3);
    total[level] += out.length / 3 / (/^open/.test(node.name) ? Infinity : 1);
    line.push(`${out.length / 3} (${(err * scale / 3 * 1000).toFixed(1)} mm${how})`);
  }
  console.log(node.name.padEnd(8), String(idx.length / 3).padStart(6), '->', line.join('  '));
}
const all = Buffer.concat(views);
json.buffers[0].byteLength = all.length;
write(to, json, all);
console.log('triangles with one pair of hands: level 1', total[1], 'level 2', total[2], '| bytes', bin.length, '->', all.length, '+', all.length - bin.length);
