// Everything that grows: grass, flowers, trees, bushes and water plants.
import * as THREE from '../vendor/three.module.min.js';
import { C, rng, tint, merge, taperTube, time, SOFT_NORMAL } from './geo.js';
import { W, near, heightAt, pondAt, ponds, maps } from './terrain.js';


/* ---------- Grass and flowers: a patch that travels with the bird, placed entirely by the graphics card ---------- */

function carpet(scene, geo, count, size, channel, seed, spread) {
  const r = rng(seed), at = new Float32Array(count * 4), g = new THREE.InstancedBufferGeometry();
  for (let i = 0; i < count; i++) at.set([r() * size, r() * size, r() * 6.28, .7 + r() * .6], i * 4);
  g.index = geo.index; for (const k of ['position', 'normal', 'color']) g.setAttribute(k, geo.attributes[k]);
  g.setAttribute('spot', new THREE.InstancedBufferAttribute(at, 4)); g.instanceCount = count;
  const centre = { value: new THREE.Vector2() }, mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uC: centre, uT: time, uH: { value: maps.height }, uG: { value: maps.ground }, uF: { value: maps.flowers } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 spot; uniform vec2 uC; uniform float uT; uniform sampler2D uH, uG, uF; varying vec3 vGround;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0., 1., 0.);')
      .replace('#include <begin_vertex>', `
      vec2 at = uC + mod(spot.xy - uC + ${size / 2}., ${size}.) - ${size / 2}.;
      vec2 uvw = at / ${W}. + ${(.5 / maps.texel).toFixed(8)};
      vec4 gr = texture2D(uG, uvw); vGround = gr.rgb;
      float keep = ${channel === undefined ? 'gr.a' : `step(fract(spot.z * 7.13) * .96 + .04, texture2D(uF, uvw)[${channel}])`};
      float grow = spot.w * keep * (1. - smoothstep(${size * .34}, ${size * .49}, distance(at, uC)));
      float cs = cos(spot.z), sn = sin(spot.z);
      vec3 transformed = position * grow${channel === undefined ? '' : ' * 1.35'}; transformed.xz = mat2(cs, sn, -sn, cs) * transformed.xz;
      float blow = sin(uT * 1.7 + at.x * .22 + at.y * .15) * .6 + sin(uT * 3.1 + at.x * .9 + at.y * .7) * .25;
      transformed.xz += vec2(.9, .5) * blow * position.y * position.y * .28 * grow;
      transformed += vec3(at.x, texture2D(uH, uvw).r - .04, at.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGround;')
      .replace('#include <normal_fragment_begin>', SOFT_NORMAL);
    if (channel === undefined) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vGround * vColor;');
  };
  mat.customProgramCacheKey = () => 'carpet' + size + channel;
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh);
  return { mesh, centre, ahead: spread, full: count };
}

function grassGeo() {
  const r = rng(5), pos = [], col = [], idx = [];
  for (let b = 0; b < 6; b++) {
    const a = r() * 6.28, d = r() * .34, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .42 + r() * .42, w = .035 + r() * .025, t = r() * 6.28, lean = .1 + r() * .2;
    const q = pos.length / 3, cx = Math.cos(t), cz = Math.sin(t);
    for (const [f, k, s] of [[0, 1, .74], [.55, .8, 1.08], [1, 0, 1.45]]) for (const e of k ? [-1, 1] : [0]) {
      pos.push(x + cx * w * k * e - cz * lean * f * f, h * f, z + cz * w * k * e + cx * lean * f * f); col.push(s, s, s * .9);
    }
    idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3, q + 2, q + 3, q + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function flowerGeo(petals, petal, inner, heart, len, wide, cup, h) {
  const pos = [], col = [], idx = [], P = C(petal), I = C(inner), K = C(heart), S = C('#4c8f34');
  const add = (x, y, z, c) => (pos.push(x, y, z), col.push(c.r, c.g, c.b), pos.length / 3 - 1);
  const a = add(-.018, 0, 0, S), b = add(.018, 0, 0, S), c = add(-.014, h, 0, S), d = add(.014, h, 0, S); idx.push(a, b, c, c, b, d);
  const l = add(0, h * .2, 0, S), m = add(.16, h * .5, .05, S), n = add(.05, h * .42, .07, S); idx.push(l, m, n);
  for (let i = 0; i < petals; i++) {
    const t = i / petals * 6.283, X = Math.cos(t), Z = Math.sin(t), o = add(0, h, 0, I);
    const p = add(X * len * .6 - Z * wide, h + cup * .55, Z * len * .6 + X * wide, P), q = add(X * len * .6 + Z * wide, h + cup * .55, Z * len * .6 - X * wide, P), e = add(X * len, h + cup, Z * len, P);
    idx.push(o, p, q, p, e, q);
  }
  const top = add(0, h + .07, 0, K), ring = [];
  for (let i = 0; i < 6; i++) ring.push(add(Math.cos(i * 1.047) * len * .3, h + .025, Math.sin(i * 1.047) * len * .3, K));
  ring.forEach((v, i) => idx.push(top, v, ring[(i + 1) % 6]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/* ---------- Trees ---------- */

function leafTexture(petal) {
  const s = 256, cv = document.createElement('canvas'); cv.width = cv.height = s;
  const g = cv.getContext('2d'), r = rng(petal ? 12 : 11);
  for (let i = 0; i < (petal ? 150 : 110); i++) {
    const t = i / (petal ? 150 : 110), a = i * 2.4, d = (1 - t * .9) * s * .36, x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d, l = (petal ? 15 : 25) + r() * 11;
    const v = 185 + t * 55 + r() * 15 | 0;
    g.save(); g.translate(x, y); g.rotate(a + (r() - .5) * 1.8);
    g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath();
    if (petal) g.ellipse(0, 0, l * .62, l * .5, 0, 0, 7);
    else { g.moveTo(-l * .5, 0); g.quadraticCurveTo(0, -l * .48, l, 0); g.quadraticCurveTo(0, l * .48, -l * .5, 0); }
    g.fill(); g.restore();
  }
  // The gaps between leaves must be pale, not black, or the black bleeds in and turns far trees muddy.
  const px = g.getImageData(0, 0, s, s).data; for (let i = 0; i < px.length; i += 4) if (px[i + 3] < 128) px[i] = px[i + 1] = px[i + 2] = 215;
  const t = new THREE.DataTexture(new Uint8Array(px.buffer), s, s, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const V = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4();

/** Fluffy foliage: a solid heart for each puff, covered in leafy cards that are lit as if they were one round shape. */
function foliage(puffs, cards, size, low, high, seed) {
  const r = rng(seed), parts = [], a = C(low), b = C(high);
  let y0 = 1e9, y1 = -1e9; for (const [, y, , s] of puffs) { y0 = Math.min(y0, y - s); y1 = Math.max(y1, y + s); }
  const mid = (y0 + y1) / 2, shade = (y, c, k = 1) => c.copy(a).lerp(b, Math.pow(Math.min(1, Math.max(0, (y - y0) / (y1 - y0))), 1.1)).multiplyScalar(k);
  for (const [x, y, z, s, sy = 1] of puffs) {
    const core = new THREE.IcosahedronGeometry(s * .8, 2); core.scale(1, sy, 1); core.translate(x, y, z); core.userData.solid = true;
    parts.push(tint(core, (X, Y, Z, c) => shade(Y, c, .8)));
    const n = Math.round(cards * s * s);
    for (let i = 0; i < n; i++) {
      const u = 1 - 2 * (i + .5) / n, t = i * 2.39996, q = Math.sqrt(1 - u * u); V.set(q * Math.cos(t), u, q * Math.sin(t));
      const px = x + V.x * s * .9, py = y + V.y * s * .9 * sy, pz = z + V.z * s * .9;
      const card = new THREE.PlaneGeometry(1, 1); card.scale(size * (.8 + r() * .5), size * (.8 + r() * .5), 1);
      Q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(V.x + (r() - .5) * 1.1, V.y + (r() - .5) * 1.1, V.z + (r() - .5) * 1.1).normalize());
      M.makeRotationFromQuaternion(Q); card.applyMatrix4(new THREE.Matrix4().makeRotationZ(r() * 6)); card.applyMatrix4(M); card.translate(px, py, pz);
      const nn = card.attributes.normal; const w = new THREE.Vector3(V.x + (px - 0) * .12, V.y + (py - mid) * .12 + .15, V.z + pz * .12).normalize();
      for (let k = 0; k < 4; k++) nn.setXYZ(k, w.x, w.y, w.z);
      const k = .95 + r() * .25; parts.push(tint(card, (X, Y, Z, c) => shade(Y, c, k)));
    }
  }
  return merge(parts);
}

const bark = (dark, light) => (x, y, z, c) => c.set(dark).lerp(C(light), .5 + .5 * Math.sin(x * 19 + z * 23 + y * 2.3));
function swaying(mat, soft) {
  mat.onBeforeCompile = s => {
    s.uniforms.uT = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 o = vec3(0.);
      #ifdef USE_INSTANCING
        o = instanceMatrix[3].xyz;
      #endif
      float h = max(0., transformed.y - 1.5);
      transformed.x += sin(uT * .9 + o.x + o.z) * h * .012 + sin(uT * 2.3 + position.x * 2. + position.z) * min(h, 1.) * .045;
      transformed.z += cos(uT * .8 + o.x) * h * .01; }`);
    if (soft) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', SOFT_NORMAL);
  };
  mat.customProgramCacheKey = () => 'sway' + !!soft;
  return mat;
}

/** Draws only the copies of each thing that are near enough to matter. */
class Scatter {
  constructor(scene, parts, items, range, back = 40) {
    this.items = items; this.range = range; this.back = back; this.shown = () => true;
    this.meshes = parts.map(([geo, mat, cast]) => {
      const m = new THREE.InstancedMesh(geo, mat, items.length); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = !mat.alphaTest;
      m.setColorAt(0, C('#fff')); scene.add(m); return m;
    });
    const e = new THREE.Euler(), q = new THREE.Quaternion();
    for (const o of items) { o.m = new THREE.Matrix4().compose(V.set(0, 0, 0), q.setFromEuler(e.set(0, o.turn, 0)), new THREE.Vector3(o.s, o.s * (o.tall || 1), o.s)); }
  }
  update(cx, cz, dx, dz) {
    let n = 0; const R2 = this.range ** 2;
    for (const o of this.items) {
      const x = near(o.x, cx), z = near(o.z, cz), ax = x - cx, az = z - cz;
      if (ax * ax + az * az > R2 || ax * dx + az * dz < -this.back || !this.shown(o)) continue;
      const e = o.m.elements; e[12] = x; e[13] = o.y; e[14] = z;
      this.meshes.forEach((m, i) => { m.setMatrixAt(n, o.m); if (i || this.meshes.length === 1) m.setColorAt(n, o.colour); }); n++;
    }
    for (const m of this.meshes) { m.count = n; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }
  }
}

/** Solid parts of each tree, for steering round: trunk radius, and a canopy between two heights. */
const KINDS = {
  oak: { trunk: .7, r: 4.3, low: 3.4, top: 11.4 }, blossom: { trunk: .5, r: 3.6, low: 2.8, top: 8.6 },
  birch: { trunk: .4, r: 2.3, low: 3, top: 11.6 }, pine: { trunk: .5, r: 2.7, low: 1.2, top: 11.8 },
};

export const HOME = { x: 1.3, z: -6.6, s: 1.15 };

export function buildFlora(scene, mobile) {
  const r = rng(77), leaf = leafTexture(false), petal = leafTexture(true);
  const woodMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const leafMat = map => swaying(new THREE.MeshLambertMaterial({ vertexColors: true, map, alphaTest: .45, side: THREE.DoubleSide }), true);
  const green = leafMat(leaf), pink = leafMat(petal), density = mobile ? 7 : 10;

  const oakWood = merge([
    taperTube([[0, -.6, 0], [.1, 1.6, 0], [-.1, 3.4, .1], [.1, 6, 0]], .78, .36, 9, 9, .07), taperTube([[0, 2.6, 0], [1.2, 4, .5], [2.4, 5.4, .9]], .33, .12, 5, 6),
    taperTube([[0, 3.1, 0], [-1.3, 4.3, -.4], [-2.4, 5.8, -.6]], .32, .12, 5, 6), taperTube([[0, 3.3, 0], [.2, 4.6, -1.4], [.2, 6, -2.2]], .28, .1, 5, 6),
    ...[0, 1, 2, 3, 4].map(i => taperTube([[0, .5, 0], [Math.cos(i * 1.26) * .7, .05, Math.sin(i * 1.26) * .7], [Math.cos(i * 1.26) * 1.4, -.5, Math.sin(i * 1.26) * 1.4]], .32, .1, 4, 5)),
  ].map(g => tint(g, bark('#6b4a33', '#8d6748'))));
  const oakLeaf = foliage([[0, 8.3, 0, 2.9], [2.5, 6.6, .9, 2.1], [-2.5, 6.9, -.5, 2.2], [.3, 6.5, -2.4, 2.1], [-.4, 6.3, 2.4, 2], [1.4, 8.6, -1.2, 1.9], [-1.5, 8.9, 1.1, 1.9]], density, 1.5, '#62a84c', '#d3ee86', 31);
  const bloWood = merge([
    taperTube([[0, -.5, 0], [.25, 1.3, .1], [-.1, 2.6, 0], [.1, 4.6, .1]], .5, .22, 8, 8, .08), taperTube([[0, 2, 0], [1.2, 3.2, .3], [2, 4.5, .5]], .24, .09, 5, 6), taperTube([[0, 2.2, 0], [-1.1, 3.4, -.5], [-1.8, 4.6, -.7]], .24, .09, 5, 6),
  ].map(g => tint(g, bark('#5b3f39', '#7d5a50'))));
  const bloLeaf = foliage([[0, 6.3, 0, 2.2], [1.9, 5, .6, 1.7], [-1.9, 5.1, -.5, 1.8], [.1, 4.8, -1.8, 1.6], [-.2, 4.7, 1.8, 1.6]], density * 1.1, 1.25, '#ff9dbd', '#fff3f7', 32);
  const birWood = merge([taperTube([[0, -.5, 0], [.12, 3, 0], [-.1, 6, .1], [0, 10, 0]], .3, .1, 14, 8)].map(g => tint(g, (x, y, z, c) => c.set(Math.sin(y * 6.3 + Math.sin(x * 20) * 1.4) > .86 ? '#5b5650' : '#f1ece0'))));
  const birLeaf = foliage([[0, 5, 0, 1.75, 1.2], [.3, 7.2, .2, 1.75, 1.2], [-.1, 9.4, -.1, 1.35, 1.35]], density * 1.3, 1.15, '#7fc25c', '#dcf291', 33);
  const pineParts = []; for (let i = 0; i < 6; i++) {
    const g = new THREE.ConeGeometry(2.8 - i * .42, 3, 18, 3, true), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) { const y = p.getY(k), a = Math.atan2(p.getZ(k), p.getX(k)), lo = (1.5 - y) / 3, w = 1 + lo * .13 * Math.sin(a * 9 + i); p.setXYZ(k, p.getX(k) * w, y - lo * lo * .5 + lo * .2 * Math.cos(a * 9 + i), p.getZ(k) * w); }
    g.computeVertexNormals(); g.rotateY(i * .8); g.translate(0, 3 + i * 1.5, 0); pineParts.push(tint(g, (x, y, z, c) => c.set('#3c7d52').lerp(C('#8cc274'), Math.min(1, Math.hypot(x, z) / (2.8 - i * .42)) * .8 + i * .03)));
  }
  const pineLeaf = merge(pineParts), pineWood = tint(taperTube([[0, -.5, 0], [0, 2, 0], [0, 4, 0]], .42, .3, 4, 8, .05), '#6d4b36');

  const tintOf = (a, b) => C(a).lerp(C(b), r());
  const tints = { oak: () => tintOf('#ffffff', '#d5e6a0'), blossom: () => tintOf('#ffffff', '#ffd3ea'), birch: () => tintOf('#ffffff', '#f4f6bd'), pine: () => tintOf('#ffffff', '#cfe7c0') };
  const trees = [], place = (kind, x, z, s) => {
    const k = KINDS[kind];
    trees.push({ kind, x, z, y: heightAt(x, z) - .1, s, turn: r() * 6.28, tall: .93 + r() * .18, colour: tints[kind](), trunk: k.trunk * s, r: k.r * s, low: k.low * s, top: k.top * s });
  };
  place('oak', HOME.x, HOME.z, HOME.s); Object.assign(trees[0], { home: true, turn: .6, tall: 1, colour: C('#fff') });
  // Groves of one kind, with single trees in between. The way out from the home tree is left open.
  const free = (x, z, gap) => pondAt(x, z)[0] > 1.5 && !(Math.abs(near(x, 0)) < 15 && near(z, 0) > -12 && near(z, 0) < 75) && Math.hypot(near(x, 12) - 12, near(z, -4) + 4) > 24 &&
    trees.every(t => Math.hypot(near(t.x, x) - x, near(t.z, z) - z) > gap);
  const kinds = ['oak', 'blossom', 'birch', 'pine', 'oak', 'birch', 'blossom'];
  for (let i = 0; i < 27; i++) {
    const gx = r() * W, gz = r() * W, kind = kinds[i % kinds.length], n = 3 + r() * 5 | 0;
    for (let j = 0; j < n; j++) { const a = r() * 6.28, d = 5 + r() * 20, x = gx + Math.cos(a) * d, z = gz + Math.sin(a) * d; if (free(x, z, 8.5)) place(r() < .85 ? kind : 'oak', x, z, .8 + r() * .5); }
  }
  for (let i = 0; i < 75; i++) { const x = r() * W, z = r() * W; if (free(x, z, 17)) place(kinds[r() * 7 | 0], x, z, .9 + r() * .5); }
  const wood = { oak: oakWood, blossom: bloWood, birch: birWood, pine: pineWood }, leaves = { oak: oakLeaf, blossom: bloLeaf, birch: birLeaf, pine: pineLeaf };
  const firs = swaying(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const scatters = Object.keys(KINDS).map(k => new Scatter(scene, [[wood[k], woodMat, true], [leaves[k], k === 'pine' ? firs : k === 'blossom' ? pink : green, true]], trees.filter(t => t.kind === k), 335));

  // Low round bushes, some in flower. These are far below the bird, so they stay in the easy mode too.
  const bushGeo = foliage([[0, .55, 0, .95, .8], [.85, .4, .2, .7, .8], [-.75, .42, -.2, .75, .8]], 20, .7, '#5f9f48', '#c0dd78', 41), blooms = [];
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, y = .55 + r() * .75, d = 1.15 - y * .32, g = new THREE.IcosahedronGeometry(.1, 0); g.userData.solid = true; g.translate(Math.cos(a) * d * 1.35, y, Math.sin(a) * d); blooms.push(tint(g, i % 3 ? '#fff3f6' : '#ff9ebb')); }
  const bushes = []; for (let i = 0; i < 330; i++) { const x = r() * W, z = r() * W; if (pondAt(x, z)[0] > 1.35 && Math.hypot(near(x, 0), near(z, 0)) > 9) bushes.push({ x, z, y: heightAt(x, z) - .1, s: .8 + r() * .9, turn: r() * 6.28, colour: tintOf('#ffffff', '#dbe9a8') }); }
  const bushMat = green.clone(); swaying(bushMat, true);
  scatters.push(new Scatter(scene, [[merge([bushGeo, ...blooms]), bushMat, false]], bushes, 190, 20));

  // Reeds round the ponds and lily pads on them.
  const reed = []; for (let i = 0; i < 11; i++) {
    const a = r() * 6.28, d = r() * .7, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 1.3 + r() * 1.1, l = (r() - .5) * .5;
    reed.push(tint(taperTube([[x, -.3, z], [x + l * .3, h * .6, z], [x + l, h, z]], .035, .008, 4, 4), (X, Y, Z, c) => c.set('#4f7f35').lerp(C('#a9c45a'), Y / 2.4)));
    if (i % 3 === 0) { const g = new THREE.CapsuleGeometry(.07, .3, 2, 7); g.translate(x + l, h, z); reed.push(tint(g, '#7a4a2a')); }
  }
  const lily = [], disc = new THREE.CircleGeometry(.62, 16, .25, 5.8); disc.rotateX(-Math.PI / 2); lily.push(tint(disc, '#4f9c45'));
  const d2 = disc.clone(); d2.scale(.7, 1, .7); d2.rotateY(2); d2.translate(.95, 0, .3); lily.push(tint(d2, '#67b04d'));
  for (let i = 0; i < 9; i++) { const g = new THREE.ConeGeometry(.08, .34, 4); g.scale(1, 1, .5); g.translate(0, .15, 0); g.rotateZ(-.75 + (i % 2) * .4); g.rotateY(i * .698); g.translate(0, .06, 0); lily.push(tint(g, i % 2 ? '#ffd7e6' : '#ffffff')); }
  const reeds = [], lilies = [];
  for (const p of ponds) for (let i = 0; i < 26; i++) {
    const a = r() * 6.28, out = i < 17, d = p.r * (out ? .98 + r() * .1 : .3 + r() * .5), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    (out ? reeds : lilies).push({ x, z, y: out ? heightAt(x, z) : p.y + .05, s: .8 + r() * .7, turn: r() * 6.28, colour: C('#fff') });
  }
  const plain = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  scatters.push(new Scatter(scene, [[merge(reed), plain, false]], reeds, 200, 20), new Scatter(scene, [[merge(lily), plain, false]], lilies, 200, 20));

  const k = mobile ? .42 : 1;
  const carpets = [
    carpet(scene, grassGeo(), 20000 * k | 0, 64, undefined, 1, 20),
    carpet(scene, flowerGeo(9, '#ffffff', '#fff6d8', '#ffc21f', .24, .062, .03, .62), 6500 * k | 0, 128, 0, 2, 38),
    carpet(scene, flowerGeo(6, '#ff8fb0', '#ff5d8c', '#ffe27a', .23, .09, .13, .72), 6500 * k | 0, 128, 1, 3, 38),
    carpet(scene, flowerGeo(5, '#7f8df2', '#5566d8', '#fff3b0', .2, .1, .07, .58), 6500 * k | 0, 128, 2, 4, 38),
  ];
  return {
    trees, scatters,
    setObstacles(on) { for (const s of scatters.slice(0, 4)) s.shown = on ? () => true : t => !!t.home; },
    setDetail(f) { for (const c of carpets) c.mesh.geometry.instanceCount = c.full * f | 0; },
    update(cx, cz, dx, dz) {
      for (const s of scatters) s.update(cx, cz, dx, dz);
      for (const c of carpets) c.centre.value.set(cx + dx * c.ahead, cz + dz * c.ahead);
    },
  };
}
