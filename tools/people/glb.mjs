// Reading and writing .glb files, with each accessor as a plain array.
import fs from 'node:fs';
const T = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
export function read(file) {
  const b = fs.readFileSync(file), jl = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + jl).toString()), at = 28 + jl, bin = b.subarray(at, at + b.readUInt32LE(20 + jl));
  const get = i => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], A = T[a.componentType], n = N[a.type] * a.count, o = (v.byteOffset || 0) + (a.byteOffset || 0);
    if (v.byteStride && v.byteStride !== N[a.type] * A.BYTES_PER_ELEMENT) throw Error('stride');
    const raw = new A(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + n * A.BYTES_PER_ELEMENT));
    return a.normalized ? Float32Array.from(raw, x => x / (a.componentType === 5121 ? 255 : 65535)) : raw;
  };
  return { json, bin, get };
}
export function write(file, json, bin) {
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc(-j.length & 3, 32)]);
  const b = Buffer.concat([bin, Buffer.alloc(-bin.length & 3)]), head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + j.length + b.length, 8); head.writeUInt32LE(j.length, 12); head.write('JSON', 16);
  mid.writeUInt32LE(b.length, 0); mid.write('BIN\0', 4);
  fs.writeFileSync(file, Buffer.concat([head, j, mid, b]));
}
