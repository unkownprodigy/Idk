// The country round Coast City as it looks: outlands.js says how high it is and what stands there. The mountain and its forest, the motocross
// park, the island with its lighthouse, what floats at sea, deer and dolphins.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Mesher, at, box, tube } from './mesher.js';
import { random, scatter, canvasTexture, patch } from './kit.js';
import { night, dusk, lit } from './night.js';
import { Field } from './nature.js';
import { broadleaf } from './city.js';
import { plant, height, DROP } from './land.js';
import { tower, SEA, shore } from './beyond.js';
import * as L from './outlands.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(0, 0, 0), ONE = V(1, 1, 1), NONE = V(0, 0, 0);
const words = (text, back, ink, w = 1024, h = 128) => { const map = canvasTexture(w, h, (g, a, b) => { g.fillStyle = back; g.fillRect(0, 0, a, b); g.strokeStyle = ink; g.lineWidth = b * 0.05; g.strokeRect(b * 0.08, b * 0.08, a - b * 0.16, b * 0.84); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 800 ${b * 0.62}px "Roboto Condensed",sans-serif`; g.fillText(text, a / 2, b * 0.54, a * 0.9); }); return new THREE.MeshStandardMaterial({ map, roughness: 0.6, side: THREE.DoubleSide, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.12 }); };

export function buildOutlands({ scene, phone, soil, straw, green, palm, trims, bright, bulb, sandMap, sandN, boulder }) {
  const group = new THREE.Group(), fields = [], sheets = []; scene.add(group);
  const put = (mesher, set, mat, shadow = true) => { const m = new THREE.Mesh(mesher.geometry(set), mat); m.castShadow = m.receiveShadow = shadow; group.add(m); return m; };

  // ---- The land, in strips so that what is behind him is left out, each with a lighter shape for far off.
  for (const A of L.LANDS) {
    const { nx, nz, cell, x0, z0, grid, dirt } = A, ROWS = 32, h = (i, j) => grid[Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))];
    for (let from = 0; from < nz - 1; from += ROWS) {
      const rows = Math.min(ROWS, nz - 1 - from), pos = [], nor = [], uv = [], bare = [], n = V(0, 0, 0);
      for (let j = from; j <= from + rows; j++) for (let i = 0; i < nx; i++) {
        const x = x0 + i * cell, z = z0 + j * cell; pos.push(x, h(i, j) - DROP + 0.03, z); n.set(h(i - 1, j) - h(i + 1, j), 2 * cell, h(i, j - 1) - h(i, j + 1)).normalize(); nor.push(n.x, n.y, n.z); uv.push(x / 6400 + 0.5, 0.5 - z / 8400); bare.push(dirt[j * nx + i]);
      }
      const points = [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['dirt', bare, 1]].map(([k, l, s]) => [k, new THREE.Float32BufferAttribute(l, s)]);
      const [fine, rough] = [1, 2].map(step => { const g = new THREE.BufferGeometry(), idx = []; for (let j = 0; j + step <= rows; j += step) for (let i = 0; i + step < nx; i += step) { const x = x0 + (i + step / 2) * cell, z = z0 + (from + j + step / 2) * cell; if (Math.hypot(x, Math.abs(z) - 1500) < 372 || x > 345) continue; const a = j * nx + i, b = a + step * nx; idx.push(a, b, a + step, a + step, b, b + step); } for (const [k, l] of points) g.setAttribute(k, l); g.setIndex(idx); return g; });
      const mesh = new THREE.Mesh(fine, soil); mesh.receiveShadow = true; group.add(mesh); sheets.push({ mesh, fine, rough: rows % 2 ? fine : rough, z: z0 + (from + rows / 2) * cell, x: x0 + nx * cell / 2 });
    }
    const map = new Uint16Array(nx * nz * 4), half = THREE.DataUtils.toHalfFloat;
    for (let k = 0; k < nx * nz; k++) { const x = x0 + k % nx * cell; map[k * 4] = half(grid[k] - DROP); map[k * 4 + 1] = half(Math.hypot(x, z0 + Math.floor(k / nx) * cell - 1500) < 345 || x > 340 ? 0 : 1 - Math.min(1, dirt[k] * 1.6)); map[k * 4 + 3] = half(1); }
    const heights = new THREE.DataTexture(map, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType); heights.minFilter = heights.magFilter = THREE.LinearFilter; heights.needsUpdate = true;
    const f = new Field({ heights, x0: x0 - cell / 2, z0: z0 - cell / 2, wide: nx * cell, long: nz * cell, straw, phone, night }); f.mesh.visible = false; group.add(f.mesh);
    fields.push({ f, x0, z0, x1: x0 + nx * cell, z1: z0 + nz * cell });
  }

  // ---- Trees and boulders
  const inOrder = l => [...l].sort((a, b) => a.z - b.z), stand = (o, y, k) => new THREE.Matrix4().makeRotationY(o.turn).scale(V(k, k, k)).setPosition(o.x, height(o.x, o.z) + y, o.z);
  for (const [g, m] of broadleaf()) group.add(scatter(g, m, inOrder(L.TREES).map(o => stand(o, -0.5, o.size)), true, 14, { until: 1500 }));
  group.add(scatter(boulder[0], boulder[1], inOrder(L.STONES).map((o, i) => stand(o, 0, o.size).scale(V(1, 0.78 + (i * 7 % 5) * 0.09, 1))), true, 6, { until: 1100 }));

  const wood = new Mesher(), glowing = new Mesher();
  // ---- The top: a cairn, a flag and a board. And posts with a reflector beside the trail.
  { const { x, z } = L.SUMMIT, y = height(x + 14, z); for (let i = 0; i < 26; i++) { const k = 1 - i / 26, a = i * 2.4; wood.add('t', new THREE.IcosahedronGeometry(0.5 + k * 0.9, 1).scale(1.2, 0.7, 1), ['#8d867a', '#a29a8b', '#787166'][i % 3], at(x + 14 + Math.cos(a) * k * 2.4, y + (1 - k) * 4.4, z + Math.sin(a) * k * 2.4, a, a * 2, 0)); }
    wood.add('t', tube([x + 14, y, z], [x + 14, y + 21, z], 0.22, 0.14, 7), '#d9dcdd');
    for (const s of [-1, 1]) wood.add('t', tube([x - 13 + s * 4.4, y - 2, z - 8], [x - 13 + s * 4.4, y + 7, z - 8], 0.34, 0.3, 8), '#5f4a36');
    const board = new THREE.Mesh(new THREE.PlaneGeometry(11, 3.4), words(`SUMMIT  ${Math.round(L.SUMMIT.tall / 3 * 3.28)} FT`, '#3d5a35', '#f4f1e6', 1024, 320)); board.position.set(x - 13, height(x - 13, z - 8) + 5.6, z - 7.6); group.add(board); }
  const beside = (path, every, off, each) => { for (let i = 4; i < path.length - 4; i += every) { const [a, b] = path[i], [c, d] = path[i + 1], l = Math.hypot(c - a, d - b) || 1; for (const s of [1, -1]) { const x = a - (d - b) / l * off * s, z = b + (c - a) / l * off * s; each(x, z, s, i, Math.atan2(a - c, b - d)); } } };
  beside(L.CLIMB, 9, 10.5, (x, z, s) => { const y = height(x, z); wood.add('t', tube([x, y - 0.5, z], [x, y + 2.9, z], 0.17, 0.15, 6), '#6b543e'); glowing.add('g', box(0.36, 0.5, 0.36), s > 0 ? '#ff9a3c' : '#f4f0e4', at(x, y + 2.6, z)); });
  // ---- A log cabin in the trees
  { const { x, z, yaw } = L.CABIN, y = height(x, z) - 1, m = at(x, y, z, 0, yaw); tower(x, z, yaw, 21, 15);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { wood.add('t', new THREE.CylinderGeometry(0.52, 0.52, 22, 9).rotateZ(Math.PI / 2), i % 2 ? '#7a5c3f' : '#85664a', m.clone().multiply(at(0, 0.6 + i, s * 7))); wood.add('t', new THREE.CylinderGeometry(0.52, 0.52, 15.6, 9).rotateX(Math.PI / 2), i % 2 ? '#85664a' : '#74573b', m.clone().multiply(at(s * 10.2, 1.1 + i, 0))); }
    for (const s of [-1, 1]) { wood.add('t', box(24, 0.4, 10.6), '#4d5650', m.clone().multiply(at(0, 12.6, s * 4.4, s * 0.72))); wood.add('t', new THREE.CylinderGeometry(0, 7.4, 7, 3).scale(1, 1, 0.05).rotateY(Math.PI / 2), '#7a5c3f', m.clone().multiply(at(s * 10.1, 12.6, 0))); }
    wood.add('t', box(3.4, 7, 0.3), '#3e2c1d', m.clone().multiply(at(-3, 3.6, 7.6))); wood.add('t', box(2.6, 12, 2.6), '#8b8378', m.clone().multiply(at(7, 13, -3)));
    for (const q of [4, -7.4]) glowing.add('g', box(2.8, 2.6, 0.2), '#ffcf8a', m.clone().multiply(at(q, 5.4, 7.62))); }

  // ---- The motocross park: an arch over the start, flags, tyre stacks inside the turns, stands and floodlights.
  const cloth = new Mesher(), START = L.TRACK[6], line = L.onTrack(...START), black = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.95 }), tyres = [];
  { const m = at(START[0], height(...START) - 0.2, START[1], 0, line.yaw);
    for (const s of [-1, 1]) { wood.add('t', box(1.7, 20, 1.7), '#1a1c1f', m.clone().multiply(at(s * 17, 10, 0))); wood.add('t', box(4, 0.6, 4), '#3a3d42', m.clone().multiply(at(s * 17, 0.5, 0))); plant(m.clone().multiply(at(s * 17, 0, 0)), 1, 20, 'Into the start gate'); }
    const top = new THREE.Mesh(box(35.6, 4.6, 1.2), [trims, trims, trims, trims, 0, 0].map(x => x || words('REARBOUND  MX', '#c9371f', '#ffffff', 1536, 200))); top.applyMatrix4(m.clone().multiply(at(0, 18.6, 0))); top.castShadow = true; group.add(top);
    for (let i = 0; i < 26; i++) for (let j = 0; j < 2; j++) cloth.add('c', box(1, 0.05, 1.3), (i + j) % 2 ? '#111214' : '#eceae4', m.clone().multiply(at(i - 12.5, 0.3, j * 1.3))); }
  const q = {};
  beside(L.TRACK, 8, 20, (x, z, s, i, yaw) => { if (L.onTrack(x, z, q).away < 18.5) return; const y = height(x, z), c = ['#e23b26', '#f3c72b', '#f2f0ea', '#2f7fd0'][(i >> 3) % 4]; wood.add('t', tube([x, y - 0.5, z], [x, y + 5.4, z], 0.12, 0.09, 5), '#e5e5e2'); const g = new THREE.PlaneGeometry(2.8, 1.7, 4, 1); for (let k = 0; k < g.attributes.position.count; k++) { const a = g.attributes.position.getX(k) + 1.4; g.attributes.position.setZ(k, Math.sin(a * 2 + i) * 0.22 * a); } cloth.add('c', g, c, at(x + 1.4, y + 4.5, z)); });
  for (let i = 0; i < L.TRACK.length; i += 5) for (const s of [1, -1]) { const [a, b] = L.TRACK[i], o = L.onTrack(a, b), x = a + Math.cos(o.yaw) * s * 22, z = b - Math.sin(o.yaw) * s * 22, p = L.TRACK[(i + 10) % L.TRACK.length], n = L.onTrack(...p); if ((n.yaw - o.yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI > 0.5 !== (s < 0) || Math.abs((n.yaw - o.yaw + Math.PI * 3) % (Math.PI * 2) - Math.PI) < 0.5 || L.onTrack(x, z, q).away < 20) continue; for (let k = 0; k < 4; k++) tyres.push(at(x, height(x, z) + 0.35 + k * 0.66, z, Math.PI / 2)); plant(at(x, 0, z), 1.2, 2.8, 'Into the tires'); }
  if (tyres.length) group.add(scatter(new THREE.TorusGeometry(0.85, 0.36, 8, 18), black, tyres, true, 4, { until: 420 }));
  for (const [x, z, yaw] of [[-170, 1884, 0], [-350, 2310, Math.PI]].filter(([x, z]) => L.onTrack(x, z, q).away > 32)) { // stands: steps with people on them are left to people.js; these are for looks
    const m = at(x, height(x, z) - 0.6, z, 0, yaw); tower(x, z, yaw, 62, 15); for (let i = 0; i < 6; i++) { wood.add('t', box(60, 1.3 + i * 1.7, 2.3), '#767b80', m.clone().multiply(at(0, 0.6 + i * 0.85, 5.8 - i * 2.3))); cloth.add('c', box(58, 0.24, 0.9), i % 2 ? '#c9371f' : '#e8e6e0', m.clone().multiply(at(0, 1.45 + i * 1.7, 5.8 - i * 2.3))); } }
  const floods = []; for (const [x, z] of [[-130, 2010], [-400, 2160], [20, 2150], [185, 2210]]) { if (L.onTrack(x, z, q).away < 19) continue; const y = height(x, z); wood.add('t', tube([x, y - 1, z], [x, y + 46, z], 0.7, 0.4, 8), '#8b9196'); plant(at(x, 0, z), 0.9, 46, 'Hit a light mast'); for (let i = 0; i < 6; i++) { wood.add('t', box(2.5, 2, 1), '#2a2d31', at(x - 4 + i % 3 * 4, y + 45 + (i > 2) * 2.6, z)); floods.push(at(x - 4 + i % 3 * 4, y + 45 + (i > 2) * 2.6, z)); } }
  const lamps = new THREE.Group(); for (const s of [1, -1]) lamps.add(scatter(new THREE.PlaneGeometry(2.1, 1.6).rotateY(s > 0 ? 0 : Math.PI).translate(0, 0, s * 0.56), bulb, floods, false, 2)); group.add(lamps);

  // ---- The island: sand that turns to grass, palms, and the lighthouse.
  { const { x: X, z: Z, r: R } = L.ISLE, n = phone ? 44 : 64, size = R * 2.3, pos = [], uv = [], wet = [], idx = [];
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = X + (i / n - 0.5) * size, z = Z + (j / n - 0.5) * size, h = Math.max(-16, L.isle(x, z)); pos.push(x, h, z); uv.push(x / 21, z / 21); wet.push((SEA - h) * 9); if (i < n && j < n) { const a = j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); } }
    const sheet = (p, i, extra) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('dirt', new THREE.Float32BufferAttribute(extra, 1)); g.setIndex(i); g.computeVertexNormals(); return g; };
    const beach = new THREE.Mesh(sheet(pos, idx, wet), patch(new THREE.MeshStandardMaterial({ map: sandMap, normalMap: sandN, roughness: 0.95 }), { night, green: { value: green }, straw: { value: straw } }, 'varying float vDirt; uniform float night; uniform sampler2D green, straw; float damp=0.;', { map_fragment: `{ damp=smoothstep(-26.,-6.,vDirt); float n=texture2D(straw,vSpot.xz/47.).r+texture2D(straw,vSpot.zx/13.).r*.5-.7, lush=smoothstep(-58.,-92.,vDirt+n*70.);
      vec3 grass=mix(texture2D(straw,vSpot.xz/9.).rgb*vec3(.6,.62,.42),texture2D(green,vSpot.xz/13.).rgb*vec3(.5,.74,.42),smoothstep(-70.,-130.,vDirt+n*80.));
      diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.5,damp),grass,lush)*mix(1.,.5,night*.93); }`, roughnessmap_fragment: 'roughnessFactor=mix(roughnessFactor,.35,damp);' }, true)); beach.receiveShadow = true; group.add(beach);
    const palms = []; for (let i = 0; i < 300 && palms.length < 26; i++) { const a = random(0, 6.28), r = R * random(0.35, 0.72), x = X + Math.cos(a) * r, z = Z + Math.sin(a) * r, h = L.isle(x, z); if (h < SEA + 4 || Math.abs(z - Z) < 34 && x < X || Math.hypot(x - L.LIGHTHOUSE.x, z - L.LIGHTHOUSE.z) < 24 || palms.some(m => Math.hypot(m.elements[12] - x, m.elements[14] - z) < 15)) continue; const k = random(0.75, 1.2), m = at(x, h - 0.4, z, 0, a).multiply(M.makeScale(k, k, k)); palms.push(m); plant(m, 0.9, 30, 'Hit a palm'); }
    for (const [g, m, far] of palm) group.add(scatter(g, m, palms, true, 2, { far })); }
  const beam = new THREE.Group();
  { const { x, z } = L.LIGHTHOUSE, y = L.isle(x, z) - 1, bands = ['#f1ece2', '#c8352a']; for (let i = 0; i < 6; i++) wood.add('t', new THREE.CylinderGeometry(5.9 - (i + 1) * 0.42, 5.9 - i * 0.42, 9.2, 28), bands[i % 2], at(x, y + 4.6 + i * 9.2, z));
    wood.add('t', new THREE.CylinderGeometry(5.4, 4.6, 1.2, 28), '#2c3035', at(x, y + 55.6, z)).add('t', new THREE.CylinderGeometry(0.4, 4, 3.6, 24), '#c8352a', at(x, y + 63.4, z)).add('t', box(2.8, 6, 0.6), '#3b4a55', at(x - 5.8, y + 3.4, z, 0, Math.PI / 2));
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; wood.add('t', tube([x + Math.cos(a) * 5, y + 56, z + Math.sin(a) * 5], [x + Math.cos(a) * 5, y + 58.4, z + Math.sin(a) * 5], 0.09, 0.09, 4), '#2c3035'); } wood.add('t', new THREE.TorusGeometry(5, 0.11, 5, 32).rotateX(Math.PI / 2), '#2c3035', at(x, y + 58.4, z));
    glowing.add('g', new THREE.CylinderGeometry(2.4, 2.4, 5, 18), '#ffe9b4', at(x, y + 58.9, z));
    const ray = new THREE.Mesh(new THREE.ConeGeometry(26, 420, 24, 1, true).translate(0, -210, 0).rotateZ(Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { night }, vertexShader: 'varying float a; void main(){ a=position.x/420.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float a; uniform float night; void main(){ gl_FragColor=vec4(vec3(1.,.9,.66)*.16*night*pow(1.-abs(a),1.6),1.); }' }));
    beam.add(ray); beam.position.set(x, y + 59, z); group.add(beam); }

  // ---- What holds the ramps up at sea, and buoys that show the way.
  const float = new Mesher(), buoys = [];
  for (const r of L.FLOATS) { const long = r.kind.whole * 3, m = at(r.x, SEA, r.z, 0, r.yaw); float.add('t', box(10.6, 0.5, long + 22), '#8a6b49', m.clone().multiply(at(0, 0.02, -long / 2 + 6))); for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) float.add('t', new THREE.CylinderGeometry(0.95, 0.95, 3, 12).rotateX(Math.PI / 2), '#2d6aa3', m.clone().multiply(at(s * 5.6, -0.1, 14 - i * (long + 18) / 5))); for (const s of [-1, 1]) for (const u of [-45, -90]) buoys.push([r.x + Math.cos(r.yaw) * s * 9 - Math.sin(r.yaw) * u, r.z - Math.sin(r.yaw) * s * 9 - Math.cos(r.yaw) * u]); }
  put(float, 't', trims);
  const buoy = new Mesher(); buoy.add('t', new THREE.CylinderGeometry(0.35, 1.5, 3.6, 14), '#e2571f', at(0, 1.3, 0)).add('t', new THREE.CylinderGeometry(1.5, 1.1, 0.9, 14), '#f2efe6', at(0, -0.3, 0));
  const bobbing = new THREE.InstancedMesh(buoy.geometry('t'), trims, buoys.length); bobbing.frustumCulled = false; group.add(bobbing);
  put(wood, 't', trims); put(cloth, 'c', new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }), false); put(glowing, 'g', bright, false);

  // ---- Deer: they graze, look up when he comes, and run from him.
  const fur = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 0.8), ball = (r, a, b, c) => new THREE.SphereGeometry(r, 16, 11).scale(a, b, c);
  // One skin along a line: each ring is [x, y, z, half as wide, half as high, colour], and they run into one another.
  const skin = (o, rings, sides = 16, sub = 4) => {
    const pos = [], col = [], idx = [], c = new THREE.Color(), e = new THREE.Color(), cat = (a, b, f, d, t) => 0.5 * (2 * b + (f - a) * t + (2 * a - 5 * b + 4 * f - d) * t * t + (3 * b - a - 3 * f + d) * t * t * t), all = [];
    for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < sub; k++) { const g = q => rings[Math.min(rings.length - 1, Math.max(0, q))], t = k / sub; all.push([...[0, 1, 2, 3, 4].map(n => cat(g(i - 1)[n], g(i)[n], g(i + 1)[n], g(i + 2)[n], t)), c.set(g(i)[5]).lerp(e.set(g(i + 1)[5]), t).getHex()]); } all.push([...rings.at(-1).slice(0, 5), c.set(rings.at(-1)[5]).getHex()]);
    const way = V(0, 0, 0), side = V(1, 0, 0), up = V(0, 0, 0);
    all.forEach((r, i) => { const a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)]; way.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); up.crossVectors(way, side).normalize(); for (let k = 0; k <= sides; k++) { const q = k / sides * Math.PI * 2, w = Math.cos(q) * Math.max(0.01, r[3]), h = Math.sin(q) * Math.max(0.01, r[4]); pos.push(r[0] + w, r[1] + up.y * h, r[2] + up.z * h); const under = Math.max(0, -Math.sin(q) * Math.sign(up.y || 1)); c.set(r[5]).lerp(e.set('#e6d8bf'), o.pale ? under ** 3 * 0.75 : 0); col.push(c.r, c.g, c.b); if (i < all.length - 1 && k < sides) { const n = i * (sides + 1) + k; idx.push(n, n + 1, n + sides + 1, n + 1, n + sides + 2, n + sides + 1); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    { const n = g.attributes.normal, p_ = V(0, 0, 0); for (let i = 0; i < all.length; i++) { const a = i * (sides + 1), b = a + sides; p_.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); for (const k of [a, b]) n.setXYZ(k, p_.x, p_.y, p_.z); } } return g;
  };
  const merge = list => mergeGeometries(list.map(g => { const o = g.index ? g.toNonIndexed() : g.clone(); o.deleteAttribute('uv'); return o; })), dyed = (g, color) => { const c = new THREE.Color(color), n = g.attributes.position.count; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3)); return g; }, moved = (g, ...m) => g.applyMatrix4(at(...m));
  const coat = '#8a5b38', dark = '#6e4729';
  const hide = merge([
    skin({ pale: true }, [[0, 4.5, 2.12, 0.02, 0.02, coat], [0, 4.42, 1.95, 0.42, 0.5, coat], [0, 4.25, 1.5, 0.66, 0.8, coat], [0, 4.15, 0.7, 0.64, 0.78, dark], [0, 4.1, -0.1, 0.66, 0.86, dark], [0, 4.2, -0.95, 0.64, 0.95, coat], [0, 4.65, -1.55, 0.46, 0.78, coat], [0, 5.4, -2.0, 0.3, 0.5, coat], [0, 6.2, -2.4, 0.25, 0.38, coat], [0, 6.78, -2.66, 0.29, 0.38, coat], [0, 6.95, -3.05, 0.31, 0.37, coat], [0, 6.82, -3.45, 0.22, 0.26, dark], [0, 6.66, -3.85, 0.15, 0.18, dark], [0, 6.6, -4.0, 0.02, 0.02, '#1d1410']]),
    dyed(moved(ball(0.14, 1, 0.8, 0.8), 0, 6.72, -3.96), '#17100d'), dyed(moved(ball(0.3, 0.7, 1.15, 0.55), 0, 4.35, 2.08, 0.35), '#f3ece0'),
    ...[-1, 1].flatMap(s => [skin({}, [[s * 0.2, 7.1, -2.72, 0.02, 0.08, coat], [s * 0.42, 7.3, -2.68, 0.13, 0.07, coat], [s * 0.66, 7.5, -2.66, 0.11, 0.05, dark], [s * 0.86, 7.62, -2.66, 0.01, 0.01, dark]], 8), dyed(moved(ball(0.075, 1, 1, 1), s * 0.27, 7.0, -3.2), '#0b0908'),
      dyed(tube([s * 0.13, 7.2, -2.85], [s * 0.42, 7.95, -2.55], 0.06, 0.045, 6), '#b8a27e'), dyed(tube([s * 0.42, 7.95, -2.55], [s * 0.62, 8.7, -2.8], 0.045, 0.015, 6), '#cbb894'), dyed(tube([s * 0.3, 7.64, -2.68], [s * 0.32, 8.1, -3.1], 0.035, 0.012, 5), '#cbb894'), dyed(tube([s * 0.47, 8.15, -2.62], [s * 0.8, 8.45, -2.3], 0.035, 0.012, 5), '#cbb894')]),
  ]);
  const legs = merge([skin({}, [[0, 0.5, 0, 0.04, 0.1, coat], [0, 0.2, 0, 0.3, 0.46, coat], [0, -0.55, 0.05, 0.24, 0.34, coat], [0, -1.35, 0.13, 0.13, 0.17, dark], [0, -1.75, 0.17, 0.13, 0.15, dark], [0, -2.3, 0.1, 0.085, 0.1, dark], [0, -3.15, 0.02, 0.08, 0.09, dark], [0, -3.45, -0.03, 0.11, 0.12, '#4a3120']], 10), dyed(moved(new THREE.CylinderGeometry(0.1, 0.16, 0.4, 8), 0, -3.62, -0.08, -0.25), '#1b1310')]);
  const herd = [[-1180, 560], [-1165, 590], [-1195, 615], [-1230, 1180], [-1250, 1200], [-1300, -760], [-1285, -790], [-1330, -780], [-200, 2170], [-190, 2185]].map(([x, z], i) => ({ x, z, hx: x, hz: z, yaw: i * 1.9, v: 0, t: i * 3.1, size: 0.85 + i % 3 * 0.13 }));
  const bodies = new THREE.InstancedMesh(hide, fur, herd.length), limbs = new THREE.InstancedMesh(legs, fur, herd.length * 4); for (const m of [bodies, limbs]) { m.castShadow = true; m.frustumCulled = false; group.add(m); }

  // ---- Dolphins: they come up beside him when he is out at sea.
  const grey = '#566774', slate = '#45545f', fins = (x, y, z, rings) => moved(skin({}, rings, 10), x, y, z), flesh = merge([
    skin({ pale: true }, [[0, 0.02, -4.9, 0.02, 0.02, grey], [0, 0, -4.7, 0.13, 0.11, grey], [0, 0.02, -4.2, 0.2, 0.18, grey], [0, 0.16, -3.85, 0.42, 0.44, grey], [0, 0.18, -3.2, 0.72, 0.74, slate], [0, 0.12, -2, 0.98, 1, slate], [0, 0.05, -0.4, 1.02, 1.04, slate], [0, 0, 1.2, 0.74, 0.8, slate], [0, 0, 2.7, 0.34, 0.46, slate], [0, 0, 3.7, 0.13, 0.24, grey], [0, 0, 4.2, 0.06, 0.1, grey]]),
    fins(0, 0, 0, [[0, 0.85, 0.35, 0.05, 0.85, slate], [0, 1.35, 0.65, 0.05, 0.5, slate], [0, 1.9, 1.05, 0.03, 0.2, slate], [0, 2.05, 1.25, 0.01, 0.02, slate]]),
    ...[-1, 1].flatMap(s => [fins(0, 0, 0, [[s * 0.7, -0.35, -2, 0.1, 0.1, slate], [s * 1.2, -0.75, -1.6, 0.34, 0.07, slate], [s * 1.75, -1.1, -1, 0.16, 0.04, slate], [s * 1.95, -1.2, -0.75, 0.01, 0.01, slate]]), moved(new THREE.SphereGeometry(1, 12, 8).scale(0.92, 0.07, 0.34), s * 0.75, 0, 4.35, 0, s * -0.42), dyed(moved(ball(0.075, 1, 1, 1), s * 0.5, 0.18, -3.72), '#0c0e10')].map((g, k) => k === 1 ? dyed(g, slate) : g)),
  ]);
  const pod = new THREE.InstancedMesh(flesh, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25 }), 5); pod.frustumCulled = false; pod.visible = false; group.add(pod);
  const leap = Array.from({ length: 5 }, (_, i) => ({ t: i * 0.7, side: i % 2 ? 1 : -1, x: 0, z: -99, yaw: 0, on: false })); let time = 0; const E = new THREE.Euler(0, 0, 0, 'YXZ');

  return {
    group,
    update(dt, eye, him) {
      time += dt; const { x, z } = eye.position, sea = x > 300, west = x < -700, south = z > 1500;
      for (const s of sheets) s.mesh.geometry = Math.abs(s.z - z) < 520 && Math.abs(s.x - x) < 1000 ? s.fine : s.rough;
      for (const { f, x0, z0, x1, z1 } of fields) { const on = x > x0 - 60 && x < x1 + 60 && z > z0 - 60 && z < z1 + 60; f.mesh.visible = on; if (on) f.follow(eye, him); }
      lamps.visible = !!(night.value || dusk.value); beam.rotation.y = time * 0.55; beam.visible = !!night.value && sea;
      if (bobbing.visible = sea) { buoys.forEach(([a, b], i) => bobbing.setMatrixAt(i, M.compose(P.set(a, SEA + 0.2 + L.swell(a, b) + 0.2 * Math.sin(time * 1.3 + i), b), Q.setFromEuler(E.set(0.12 * Math.sin(time * 1.1 + i), 0, 0.12 * Math.sin(time * 0.9 + i * 2))), ONE))); bobbing.instanceMatrix.needsUpdate = true; }
      if (bodies.visible = limbs.visible = west || south) this.graze(dt, him);
      const out = him && him.x > shore(him.z) + 130 && him.y < SEA + 14 && Math.hypot(him.x - L.ISLE.x, him.z - L.ISLE.z) > L.ISLE.r + 60;
      if (pod.visible = !!(him && sea && (out || leap.some(l => l.on)))) this.swim(dt, him, out);
    },
    graze(dt, him) {
      herd.forEach((o, i) => {
        o.t += dt; const dx = him ? o.x - him.x : 999, dz = him ? o.z - him.z : 999, near = Math.hypot(dx, dz), home = Math.hypot(o.hx - o.x, o.hz - o.z), scared = near < 62;
        const want = scared ? Math.atan2(-dx, -dz) + 0.5 * Math.sin(i * 2.3) : home > 60 ? Math.atan2(o.x - o.hx, o.z - o.hz) : o.yaw + Math.sin(o.t * 0.13 + i) * 0.02, pace = scared ? 42 : home > 60 ? 12 : Math.sin(o.t * 0.21 + i * 1.7) > 0.45 ? 2.6 : 0;
        o.v += (pace - o.v) * Math.min(1, dt * (scared ? 3 : 1)); const turn = Math.atan2(Math.sin(want - o.yaw), Math.cos(want - o.yaw)); o.yaw += turn * Math.min(1, dt * (scared ? 5 : 1.4));
        const nx = o.x - Math.sin(o.yaw) * o.v * dt, nz = o.z - Math.cos(o.yaw) * o.v * dt; if (L.landAt(nx, nz) && Math.hypot(nx / 0.8, nz / 1.12) < 2090) { o.x = nx; o.z = nz; } else o.yaw += 2 * dt;
        o.step = (o.step || 0) + o.v * dt * (o.v > 16 ? 0.3 : 0.75); const run = Math.min(1, o.v / 30), bound = Math.abs(Math.sin(o.step)) * run * 1.5, y = height(o.x, o.z) + bound;
        bodies.setMatrixAt(i, M.compose(P.set(o.x, y, o.z), Q.setFromEuler(E.set(Math.cos(o.step) * 0.16 * run, o.yaw, 0)), ONE.setScalar(o.size)));
        for (let k = 0; k < 4; k++) { const fore = k < 2, s = k % 2 ? 1 : -1, swing = Math.min(0.85, o.v * 0.05 + (o.v > 0.5 ? 0.2 : 0)) * Math.sin(o.step + (run > 0.5 ? (fore ? 0 : 2.4) + s * 0.25 : (fore === s > 0 ? 0 : Math.PI))), lx = s * 0.42 * o.size, lz = (fore ? -1.35 : 1.35) * o.size; limbs.setMatrixAt(i * 4 + k, M.compose(P.set(o.x + lx * Math.cos(o.yaw) + lz * Math.sin(o.yaw), y + 3.85 * o.size, o.z - lx * Math.sin(o.yaw) + lz * Math.cos(o.yaw)), Q.setFromEuler(E.set(swing, o.yaw, 0)), ONE)); }
      }); ONE.setScalar(1); bodies.instanceMatrix.needsUpdate = limbs.instanceMatrix.needsUpdate = true;
    },
    swim(dt, him, out) {
      const moved = this.was ? [him.x - this.was[0], him.z - this.was[1]] : [0, 0], v = Math.hypot(...moved) / Math.max(dt, 1e-3); this.was = [him.x, him.z]; if (v > 4) this.way = Math.atan2(-moved[0], -moved[1]);
      leap.forEach((l, i) => {
        l.t += dt; const LONG = 1.5;
        if (!l.on && out && l.t > 1.1 + i * 0.35) { const yaw = this.way ?? 0, a = l.side * (11 + i * 4), ahead = 16 + i * 7 + Math.min(v, 80) * 0.4; Object.assign(l, { on: true, t: 0, yaw: yaw - l.side * 0.1, v: Math.max(26, Math.min(v * 0.9, 70)), x: him.x - Math.sin(yaw) * ahead + Math.cos(yaw) * a, z: him.z - Math.cos(yaw) * ahead - Math.sin(yaw) * a }); }
        if (l.on && l.t > LONG) { l.on = false; l.t = -Math.random() * 1.6; }
        const k = l.t / LONG, y = SEA - 2.6 + 10.5 * Math.sin(Math.PI * Math.min(1, Math.max(0, k))); if (l.on) { l.x -= Math.sin(l.yaw) * l.v * dt; l.z -= Math.cos(l.yaw) * l.v * dt; }
        pod.setMatrixAt(i, M.compose(P.set(l.x, y, l.z), Q.setFromEuler(E.set(Math.cos(Math.PI * k) * 0.95, l.yaw, 0)), l.on ? ONE : NONE));
      }); pod.instanceMatrix.needsUpdate = true;
    },
  };
}
