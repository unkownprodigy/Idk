// Runs inside the web game (see export.cjs): turns what it has built into plain shapes for Unreal. Metres, y up, the web game's directions.
const K = 1 / 3, THREE = await import('three');
const b64 = buf => { let s = ''; const b = new Uint8Array(buf.buffer || buf, buf.byteOffset || 0, buf.byteLength); for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
const materials = {}, pictures = {}, seen = new Map();
const hash = s => { let h = 7; for (let i = 0; i < s.length; i += 7) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const LEVELS = { 'grass.jpg': 5.7, 'sand.jpg': 4, 'slabs.jpg': 4, 'pavers.jpg': 3, 'asphalt.jpg': 3.7, 'rock.jpg': 6 }; // laid on from the world, metres a tile
function describe(m, g, road) {
  if (seen.has(m)) return seen.get(m);
  const o = { color: '#' + (m.color?.getHexString() || 'ffffff'), rough: m.roughness ?? 0.8, metal: m.metalness ?? 0, vc: !!(m.vertexColors && g.attributes.color), two: m.side === THREE.DoubleSide, cut: m.alphaTest || 0, glow: 0 };
  const pic = t => { if (!t?.image) return null; const src = t.image.src?.split('/').pop(); if (src) return src; const url = t.image.toDataURL?.('image/png'); if (!url) return null; const n = 'paint-' + hash(url) + '.png'; pictures[n] = url.split(',')[1]; return n; };
  o.map = pic(m.map); o.normal = pic(m.normalMap);
  if (m.map) o.tile = m.map.repeat.toArray(); if (m.normalMap) o.normalTile = m.normalMap.repeat.toArray();
  o.kind = road ? 'road' : g.attributes.look ? 'facade' : m.isMeshBasicMaterial ? 'glow' : o.map === 'grass.jpg' ? 'grass' : !o.map && o.rough === 0.14 ? 'water' : 'plain';
  if (o.map && LEVELS[o.map] && !road) o.world = LEVELS[o.map];
  if (m.transparent && o.kind === 'plain') o.kind = 'clear';
  const name = 'RB_' + o.kind + '_' + (o.map?.replace(/\..*/, '').replace(/\W/g, '_') || 'colour') + '_' + Object.keys(materials).length;
  materials[name] = o; seen.set(m, name); return name;
}
// Gathers triangles, one bag for each name.
const bags = {};
function put(bag, mat, mesh, matrix, geometry, road, front) {
  const key = bag + '|' + mat, o = bags[key] ||= { bag, mat, p: [], n: [], uv: [], c: [], i: [] }, A = geometry.attributes, from = o.p.length / 3, P = A.position, N = A.normal, U = A.uv, C = A.color || A.tint, D = A.dirt, look = A.look;
  const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(matrix), rep = mesh.material.map?.repeat, flip = matrix.determinant() < 0;
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(matrix); o.p.push(v.x * K, v.y * K, v.z * K);
    if (N) v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); else v.set(0, 1, 0); o.n.push(v.x, v.y, v.z);
    const u = U ? U.getX(i) : 0, w = U ? U.getY(i) : 0;
    if (front) o.uv.push(u / front[0], -w / front[1]); else if (road) o.uv.push(u, w * 11 / 36 * (rep ? 1 / 11 * 1 : 1)); else o.uv.push(u * (rep?.x ?? 1), 1 - w * (rep?.y ?? 1));
    if (D) o.c.push(D.getX(i), 0, 0, 1); else if (C) o.c.push(C.getX(i), C.getY(i), C.getZ(i), 1); else o.c.push(1, 1, 1, 1);
  }
  const I = geometry.index, n = I ? I.count : P.count;
  for (let t = 0; t + 2 < n; t += 3) { const [a, b, c] = [0, 1, 2].map(k => from + (I ? I.getX(t + k) : t + k)); flip ? o.i.push(a, c, b) : o.i.push(a, b, c); }
}
// Scattered things in their full shape, wherever they are.
game.scene.traverse(o => { if (o.isInstancedMesh && o.boundingSphere) o.boundingSphere.radius = 1e9; });
(await import('/js/kit.js')).thin(new THREE.Vector3(0, 0, 0));
const { LOOKS } = await import('/js/town.js'), PLAIN = ['position', 'normal', 'uv', 'color', 'dirt', 'look', 'tint'];
function world() {
  const skip = new Set([game.state.bike.root, game.rider.group, game.beacons.group, ...Object.values(game.gang.puppets).map(p => p.group), game.scene.getObjectByProperty('isCamera', true)]);
  game.scene.updateMatrixWorld(true);
  const log = [];
  const walk = (o, top, strip) => {
    if (skip.has(o) || o.isPoints || o.isSprite) return;
    if (o.isMesh && !o.isSkinnedMesh && o.geometry.attributes.position && Object.keys(o.geometry.attributes).every(k => PLAIN.includes(k)) && !Array.isArray(o.material) && !o.material.isShaderMaterial && o.material.colorWrite && o.geometry.attributes.normal) {
      const road = o.renderOrder === -5, m = o.material;
      if (!(m.isMeshBasicMaterial && m.transparent) && m.blending === THREE.NormalBlending) {
        const mat = describe(m, o.geometry, road), g = o.geometry;
        const count = o.isInstancedMesh ? o.count : 1, at = new THREE.Matrix4(), c = new THREE.Vector3();
        if (!g.boundingSphere) g.computeBoundingSphere();
        for (let i = 0; i < count; i++) {
          if (o.isInstancedMesh) o.getMatrixAt(i, at), at.premultiply(o.matrixWorld); else at.copy(o.matrixWorld);
          if (at.determinant() === 0) continue;
          c.copy(g.boundingSphere.center).applyMatrix4(at);
          const part = c.z < -750 ? 'south' : c.z > 750 ? 'north' : 'middle';
          const bag = 'world_' + part, look = g.attributes.look;
          if (!look) put(bag, mat, o, at, g, road);
          else for (let l = 0; l < 8; l++) { // each kind of front by itself
            const list = []; for (let t = 0; t < g.index.count; t += 3) if (Math.round(look.getX(g.index.getX(t))) === l) list.push(g.index.getX(t), g.index.getX(t + 1), g.index.getX(t + 2));
            if (!list.length) continue;
            const name = 'RB_facade_' + l; materials[name] ||= { ...materials[mat], map: `facade-${l}.jpg`, mask: `panes-${l}.png`, vc: true, cells: LOOKS[l].slice(0, 2) };
            put(bag, name, o, at, Object.assign(g.clone(), {}).setIndex(list), false, LOOKS[l]);
          }
        }
        log.push([top, mat, count, Math.round((g.index?.count ?? g.attributes.position.count) / 3 * count)].join(' '));
      }
    }
    o.children.forEach(k => walk(k, top));
  };
  game.scene.children.forEach((o, i) => walk(o, i));
  return log;
}
function machine(bike, name) { // each part about its own hinge, so that Unreal can move it
  bike.root.updateMatrixWorld(true);
  const parts = { rear: bike.rear, front: bike.front, turn: bike.turn }, homes = {};
  const inv = new THREE.Matrix4().copy(bike.root.matrixWorld).invert();
  const walk = (o, part, base) => {
    for (const k in parts) if (parts[k] === o) { part = k; base = o.matrixWorld.clone().invert(); homes[k] = inv.clone().multiply(o.matrixWorld); }
    if (o === bike.fender) { part = 'fender'; base = o.matrixWorld.clone().invert(); homes.fender = inv.clone().multiply(o.matrixWorld); }
    if (o.isMesh && o.material.visible && !(o.material.transparent && o.material.isMeshBasicMaterial)) {
      const m = o.material; if (m.isMeshBasicMaterial && !m.vertexColors) return;
      put(name + '_' + part, describe(m, o.geometry), o, base.clone().multiply(o.matrixWorld), o.geometry);
    }
    o.children.forEach(k => walk(k, part, base));
  };
  walk(bike.root, 'body', inv);
  const grip = bike.grips[0].getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).multiplyScalar(K).toArray();
  return Object.fromEntries([['grip', { at: grip }], ...Object.entries(homes).map(([k, m]) => { const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.decompose(p, q, s); return [k, { at: p.multiplyScalar(K).toArray(), turn: q.toArray() }]; })]);
}
async function cars() {
  const { model } = await import('/js/vehicles.js');
  for (const kind of ['sedan', 'cop', 'hatch', 'suv', 'pickup', 'van', 'box', 'semi', 'trailer']) {
    const g = model(kind, true), S = g.attributes.surf, C = g.attributes.color, P = g.attributes.position, by = {};
    for (let t = 0; t < P.count; t += 3) { // sorted by what it is made of
      const [paint, rough, metal, lamp] = [S.getX(t), S.getY(t), S.getZ(t), S.getW(t)], dark = Math.max(C.getX(t), C.getY(t), C.getZ(t));
      const k = lamp > 0 ? 'lamp' + Math.round(lamp) : paint > 0.5 ? 'body' : metal > 0.5 ? 'metal' : rough < 0.2 && dark < 0.2 ? 'glass' : 'trim';
      (by[k] ||= []).push(t, t + 1, t + 2);
    }
    for (const k in by) {
      const mat = 'RB_car_' + k; materials[mat] ||= { kind: k.startsWith('lamp') ? 'lamp' : 'car_' + k, color: '#ffffff', rough: { body: 0.3, metal: 0.25, glass: 0.05 }[k] ?? 0.7, metal: k === 'metal' ? 1 : 0, vc: k !== 'body', cut: 0, two: false, map: null, normal: null, lamp: k.startsWith('lamp') ? +k.slice(4) : 0 };
      put('car_' + kind, mat, { material: {} }, new THREE.Matrix4(), g.clone().setIndex(by[k]));
    }
  }
}
// A .glb with a mesh for every material of every bag whose name starts so.
function glb(start, whole) {
  const J = { asset: { version: '2.0', generator: 'Rearbound' }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [{}] }, chunks = []; let size = 0; const mats = {};
  const add = (arr, type, comp, target, bounds) => { const a = arr, n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[type]; J.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: a.byteLength, target }); chunks.push(a); size += a.byteLength; const pad = (4 - size % 4) % 4; if (pad) { chunks.push(new Uint8Array(pad)); size += pad; } const acc = { bufferView: J.bufferViews.length - 1, componentType: comp, count: a.length / n, type }; if (comp === 5123) acc.normalized = true; if (bounds) { acc.min = [1e9, 1e9, 1e9]; acc.max = [-1e9, -1e9, -1e9]; for (let i = 0; i < a.length; i++) { const k = i % 3; acc.min[k] = Math.min(acc.min[k], a[i]); acc.max[k] = Math.max(acc.max[k], a[i]); } } J.accessors.push(acc); return J.accessors.length - 1; };
  const groups = {}, list_ = [];
  for (const o of Object.values(bags)) if (o.bag.startsWith(start)) {
    if (whole) { list_.push(o); continue; }
    // The world in blocks of 100 metres: Lumen and Nanite like that better than one shape from end to end.
    const cells = {}; for (let t = 0; t < o.i.length; t += 3) { const mid = k => (o.p[o.i[t] * 3 + k] + o.p[o.i[t + 1] * 3 + k] + o.p[o.i[t + 2] * 3 + k]) / 3, cell = [0, 2].map(k => Math.max(-9, Math.min(9, Math.round(mid(k) / 100)))).join('_').replace(/-/g, 'm'); (cells[cell] ||= []).push(o.i[t], o.i[t + 1], o.i[t + 2]); }
    for (const c in cells) list_.push({ ...o, i: cells[c], bag: 'world_' + c });
  }
  for (const o of list_) {
    // The same corner only once.
    const at = new Map(), p = [], n = [], uv = [], c = [], idx = [];
    for (const i of o.i) {
      const k = [o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2], o.n[i * 3], o.n[i * 3 + 1], o.n[i * 3 + 2], o.uv[i * 2], o.uv[i * 2 + 1], o.c[i * 4], o.c[i * 4 + 1], o.c[i * 4 + 2]].map(v => Math.round(v * 2000)).join();
      let j = at.get(k); if (j === undefined) { at.set(k, j = p.length / 3); p.push(o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2]); n.push(o.n[i * 3], o.n[i * 3 + 1], o.n[i * 3 + 2]); uv.push(o.uv[i * 2], o.uv[i * 2 + 1]); c.push(...[0, 1, 2, 3].map(q => Math.min(1, o.c[i * 4 + q]))); }
      idx.push(j);
    }
    const mat = mats[o.mat] ??= J.materials.push({ name: o.mat, pbrMetallicRoughness: { roughnessFactor: 0.8, metallicFactor: 0 } }) - 1;
    (groups[whole ? o.bag : o.bag + '_' + o.mat.replace('RB_', '')] ||= []).push({ attributes: { POSITION: add(new Float32Array(p), 'VEC3', 5126, 34962, true), NORMAL: add(new Float32Array(n), 'VEC3', 5126, 34962), TEXCOORD_0: add(new Float32Array(uv), 'VEC2', 5126, 34962), COLOR_0: add(new Uint16Array(c.map(v => Math.round(v * 65535))), 'VEC4', 5123, 34962) }, indices: add(new Uint32Array(idx), 'SCALAR', 5125, 34963), material: mat });
  }
  const list = {};
  for (const name in groups) { J.meshes.push({ name, primitives: groups[name] }); J.nodes.push({ name, mesh: J.meshes.length - 1 }); J.scenes[0].nodes.push(J.nodes.length - 1);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const q of groups[name]) { const a = J.accessors[q.attributes.POSITION]; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], a.min[k]); hi[k] = Math.max(hi[k], a.max[k]); } }
    list[name] = { min: lo, max: hi, materials: groups[name].map(q => J.materials[q.material].name), triangles: groups[name].reduce((a, q) => a + J.accessors[q.indices].count / 3, 0) }; }
  J.buffers[0].byteLength = size;
  let text = JSON.stringify(J); while (text.length % 4) text += ' ';
  const out = new Uint8Array(28 + text.length + size), d = new DataView(out.buffer); d.setUint32(0, 0x46546C67, true); d.setUint32(4, 2, true); d.setUint32(8, out.length, true); d.setUint32(12, text.length, true); d.setUint32(16, 0x4E4F534A, true); out.set(new TextEncoder().encode(text), 20);
  let q = 20 + text.length; d.setUint32(q, size, true); d.setUint32(q + 4, 0x004E4942, true); q += 8; for (const a of chunks) { out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), q); q += a.byteLength; }
  return { data: b64(out), list };
}
// The rider: his pieces on one skeleton with a root, and what he does, recorded from the game as he does it, seen from the bike.
const J = {}; let rig, clips = [];
function dressed() {
  const f = game.rider, names = Object.keys(f.bones), root = new THREE.Bone(), S = new THREE.Vector3(1, 1, 1); root.name = 'root'; rig = new THREE.Group(); rig.name = 'rider'; rig.add(root);
  const rest = f.skeleton.boneInverses.map(m => m.clone().invert());
  names.forEach((n, i) => { const b = J[n] = new THREE.Bone(); b.name = n; rest[i].decompose(b.position, b.quaternion, b.scale); b.position.multiplyScalar(K); b.scale.copy(S); root.add(b); });
  rig.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton([root, ...names.map(n => J[n])]);
  const add = (g, name, mat, fixed) => {
    const o = new THREE.BufferGeometry(), A = g.attributes, n = A.position.count, P = [], N = [], C = [], U = [], I = [], W = [], v = new THREE.Vector3(), hold = fixed !== undefined && rest[fixed], rep = f.group && materials[mat].repeat;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(A.position, i); if (hold) v.applyMatrix4(hold); P.push(v.x * K, v.y * K, v.z * K);
      v.set(A.normal.getX(i), A.normal.getY(i), A.normal.getZ(i)); if (hold) v.transformDirection(hold); v.normalize(); N.push(v.x, v.y, v.z);
      C.push(A.color ? A.color.getX(i) : 1, A.color ? A.color.getY(i) : 1, A.color ? A.color.getZ(i) : 1, 1);
      U.push(A.uv ? A.uv.getX(i) : 0, A.uv ? A.uv.getY(i) : 0); // his pictures, unlike all others, are not turned over in the web game
      const w = [0, 1, 2, 3].map(k => hold ? +!k : A.skinWeight.getComponent(i, k)), sum = w.reduce((a, b) => a + b) || 1;
      for (let k = 0; k < 4; k++) { I.push(w[k] ? 1 + (hold ? fixed : A.skinIndex.getComponent(i, k)) : 0); W.push(w[k] / sum); }
    }
    for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['color', C, 4], ['uv', U, 2], ['skinWeight', W, 4]]) o.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
    o.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(I, 4)); if (g.index) o.setIndex([...g.index.array]);
    const m = new THREE.SkinnedMesh(o, new THREE.MeshStandardMaterial({ name: mat, vertexColors: true })); m.name = 'skin_' + name; rig.add(m); m.bind(skeleton, new THREE.Matrix4());
  };
  for (const m of f.meshes) { if (/^open/.test(m.name)) continue; const mat = 'RB_rider_' + m.name; const o = { ...materials[describe(m.material, m.geometry)], kind: 'rider', vc: true }; materials[mat] = o; if (m.name !== 'hair' || !f.hair.userData || f.hair.userData.off) add(m.geometry, m.name, mat); }
}
function record(name, frames) { // frames: [{ bone: Matrix4 }]
  const t = frames.map((_, i) => i / 30), tracks = [], p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  for (const n in J) { const P = [], Q = [], was = new THREE.Quaternion(); for (const f of frames) { f[n].decompose(p, q, s); if (was.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); was.copy(q); P.push(p.x * K, p.y * K, p.z * K); Q.push(q.x, q.y, q.z, q.w); }
    tracks.push(new THREE.VectorKeyframeTrack(n + '.position', t, P), new THREE.QuaternionKeyframeTrack(n + '.quaternion', t, Q)); }
  clips.push(new THREE.AnimationClip(name, -1, tracks));
}
const press = (c, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c })), KEYS = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'ShiftLeft', 'KeyJ', 'KeyK', 'KeyL', 'KeyH', 'KeyU', 'KeyI', 'KeyO', 'KeyY'];
const snapshot = () => { game.scene.updateMatrixWorld(true); const inv = game.state.bike.root.matrixWorld.clone().invert(); return Object.fromEntries(Object.entries(game.rider.bones).map(([n, b]) => [n, inv.clone().multiply(b.matrixWorld)])); };
// drive(state, time): which keys are down. from: seconds before the camera rolls, or a question that is asked until it says yes.
function film(name, drive, from, long, d, speed) {
  KEYS.forEach(k => press(k, false));
  for (let i = 0; i < 1500 && (game.state.mode !== 'ride' || game.state.ride.air > 0 || Math.abs(game.state.ride.rel) > .08 || i < 90); i++) game.tick(1 / 60); // down from the last one first
  game.set({ d, x: 0, speed }); let t = 0; const out = [], go = () => { const down = drive(game.state, t); KEYS.forEach(k => press(k, down.includes(k))); game.tick(1 / 60); t += 1 / 60; };
  while (t < 25 && (typeof from === 'number' ? t < from : !from(game.state, t))) go();
  while (out.length < long * 30 && game.state.mode === 'ride') { go(); go(); out.push(snapshot()); }
  KEYS.forEach(k => press(k, false));
  const s = game.state; if (out.length > 5) record(name, out);
  return `${name}: ${out.length} frames, ${s.mode}, lean ${(s.ride.rel * 57).toFixed(0)}, air ${s.ride.air.toFixed(2)}`;
}
async function rider() {
  const { GLTFExporter } = await import('/unreal/tools/node_modules/three/examples/jsm/exporters/GLTFExporter.js');
  const out = await new GLTFExporter().parseAsync(rig, { binary: true, animations: clips, onlyVisible: false });
  return b64(out);
}
// Helmets, hats, hair and glasses, each about where his head turns: a ski mask and a scarf are cut from his own face.
async function gear() {
  const [{ gear: hats, HOLES, LOW }, { hairdo, specs }] = await Promise.all([import('/js/wardrobe.js'), import('/js/hair.js')]);
  const f = game.rider, at = Object.keys(f.bones).indexOf('head'), toHead = f.skeleton.boneInverses[at], place = toHead.clone().invert(), rest = new THREE.Vector3().setFromMatrixPosition(place); place.premultiply(new THREE.Matrix4().makeTranslation(-rest.x, -rest.y, -rest.z));
  const say = { coat: [0.35, 0], hair: [0.7, 0], plain: [0.8, 0], shine: [0.08, 0], metal: [0.22, 1] };
  const cut = (g, bag, hair) => { if (!g) return; const F = g.attributes.finish, by = {}; for (let i = 0; i < g.attributes.position.count; i += 3) { const [r, m, c] = [F.getX(i), F.getY(i), F.getZ(i)]; (by[hair ? 'hair' : c > 0.5 ? 'coat' : m > 0.5 ? 'metal' : r < 0.2 ? 'shine' : 'plain'] ||= []).push(i, i + 1, i + 2); }
    for (const k in by) { const mat = 'RB_gear_' + k; materials[mat] ||= { kind: 'gear', color: '#ffffff', rough: say[k][0], metal: say[k][1], vc: true, cut: 0, two: k === 'hair', map: null, normal: null }; put('gear_' + bag, mat, { material: {} }, place, g.clone().setIndex(by[k])); } };
  for (const k of ['beanie', 'cap', 'helmet', 'cross']) cut(hats(k), k);
  for (const k of ['shades', 'round', 'wrap']) cut(specs(k), k);
  for (const k of ['buzz', 'flat', 'afro', 'rows', 'locs', 'mohawk', 'bun', 'pony', 'long']) { cut(hairdo(k), 'hair_' + k, true); cut(hairdo(k, 'cap'), 'under_' + k, true); }
  const face = f.meshes.find(m => m.name === 'head').geometry, P = face.attributes.position, N = face.attributes.normal, a = new THREE.Vector3(), I = face.index, spot = i => a.fromBufferAttribute(P, i).applyMatrix4(toHead);
  const own = (bag, skip, colour) => { const p = [], n = []; for (let t = 0; t < I.count; t += 3) { const l = [0, 1, 2].map(k => I.getX(t + k)); if (l.some(skip)) continue; for (const i of l) { const m = new THREE.Vector3(N.getX(i), N.getY(i), N.getZ(i)).normalize(), v = spot(i).clone().add(m.clone().transformDirection(toHead).multiplyScalar(0.018)); p.push(v.x, v.y, v.z); m.transformDirection(toHead); n.push(m.x, m.y, m.z); } }
    const g = new THREE.BufferGeometry(), count = p.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, () => colour), 3)); g.setAttribute('finish', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [0.95, 0, colour > 0.5 ? 1 : 0, 0]).flat(), 4)); cut(g, bag); };
  own('mask', i => { spot(i); return a.z < 0 && HOLES.some(([x, y, w, h]) => Math.hypot((a.x - x) / w, (a.y - y) / h) < 1) || a.y < -0.42; }, 0.006);
  own('bandana', i => { spot(i); return a.y > LOW + 0.03 + 0.1 * Math.max(0, a.z) || a.y < -0.42; }, 0.8);
}
window.port = { gear, dressed, film, rider, THREE, K, b64, world, machine, cars, glb, materials, pictures, bags };
