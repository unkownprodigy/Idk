// Trees grown branch by branch, as real ones are, with photographed bark and twigs made from scanned leaves.
// Near ones are full models, middling ones are lighter, and far ones are pictures taken of the full models when the game starts.
import * as THREE from '../vendor/three.module.min.js';
import { rng } from './geo.js';
import { U, WIND, nature, picture, LEAF_NORMAL, GLOW, FIRM } from './nature.js';
import { W, near, heightAt, pondAt, noise, wood, path, raiseRoof } from './terrain.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k, TAU = 6.28318;

/* Each kind: height, trunk thickness, where branches begin, how far they reach at each height, their angle (1 level, more upward), and its twigs. */
const KINDS = {
  oak: { h: 14, r: .52, from: .2, n: 30, sub: 7, reach: f => 6.6 * Math.sqrt(Math.max(.04, 1 - ((f - .42) / .62) ** 2)), up: f => lerp(.12, 1.25, f), bend: .5, wander: .16, card: 1.3, tile: 0, per: 6, bark: 'oak', grain: [2, .3], trunkR: .6, canopy: 5.6, low: 3.6 },
  beech: { h: 18, r: .42, from: .26, n: 34, sub: 7, reach: f => 5.4 * Math.sqrt(Math.max(.03, 1 - ((f - .5) / .56) ** 2)), up: f => lerp(.35, 1.3, f), bend: .35, wander: .1, card: 1.25, tile: 2, per: 6, bark: 'beech', grain: [2, .25], trunkR: .5, canopy: 4.9, low: 5 },
  birch: { h: 15, r: .2, from: .28, n: 32, sub: 5, reach: f => 3.3 * Math.sqrt(Math.max(.03, 1 - ((f - .45) / .62) ** 2)), up: f => lerp(.7, 1.3, f), bend: -.75, wander: .12, card: 1.3, tile: 4, per: 5, bark: 'birch', grain: [1, .4], trunkR: .35, canopy: 2.9, low: 4 },
  spruce: { h: 20, r: .34, from: .08, n: 92, sub: 0, reach: f => 4.1 * (1 - f) ** .82 + .25, up: f => lerp(-.28, .7, f * f), bend: .25, wander: .03, card: 1.02, tile: 6, per: 0, bark: 'pine', grain: [2, .35], trunkR: .45, canopy: 2.9, low: 1.5 },
  bush: { h: 2.5, r: .07, from: .12, n: 22, sub: 3, reach: f => 1.5 * Math.sqrt(Math.max(.1, 1 - (f - .35) ** 2)), up: f => lerp(.5, 1.2, f), bend: .3, wander: .3, card: .78, tile: 2, per: 5, bark: 'beech', grain: [1, .8], trunkR: 0, canopy: 1.5, low: 0 },
};
const NAMES = Object.keys(KINDS);

/** Grow one tree. Gives the limbs, as lists of points with a thickness, and where each twig sits. */
function grow(k, seed) {
  const r = rng(seed), limbs = [], twigs = [], UP = V(0, 1, 0), wob = a => (r() - .5) * a;
  const limb = (from, dir, len, r0, r1, seg, bend, wander, weight, phase) => {
    const pts = [], p = from.clone(), d = dir.clone().normalize(), st = len / seg;
    for (let i = 0; i <= seg; i++) { const t = i / seg; pts.push({ p: p.clone(), d: d.clone(), r: lerp(r0, r1, t ** .8), t, w: weight * t * t }); d.add(V(wob(wander), wob(wander) + bend * .3 / seg * 2, wob(wander))).normalize(); p.addScaledVector(d, st); }
    const l = { pts, phase, r0 }; limbs.push(l); return l;
  };
  const at = (l, t) => { const u = t * (l.pts.length - 1), i = Math.min(l.pts.length - 2, u | 0), f = u - i, a = l.pts[i], b = l.pts[i + 1]; return { p: a.p.clone().lerp(b.p, f), d: a.d.clone().lerp(b.d, f).normalize(), r: lerp(a.r, b.r, f), w: lerp(a.w, b.w, f) }; };
  const twig = (q, out, size, phase, w) => twigs.push({ p: q.p, d: q.d.clone().multiplyScalar(.75).add(out).normalize(), size: size * (.75 + r() * .5), tile: k.tile + (r() < .5 ? 0 : 1), phase, w, roll: r() * TAU });
  const trunk = limb(V(0, -.5, 0), V(wob(.1), 1, wob(.1)), k.h * .97 + .5, k.r, k.r * .09, 16, .3, k.wander * .8, 0, 0), spin = r() * TAU, whorl = k.sub === 0;
  for (let i = 0; i < k.n; i++) {
    const f = (i + .5) / k.n, h = lerp(k.from, .985, whorl ? Math.floor(f * 23) / 23 + r() * .012 : f ** .92), q = at(trunk, h), a = whorl ? i * TAU / 4 + Math.floor(f * 23) * .8 + wob(.5) : spin + i * 2.39996 + wob(.7), up = k.up(f) + wob(.3), dir = V(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)), len = Math.max(.3, k.reach(f) * (.78 + r() * .4)), ph = r() * TAU;
    const b = limb(q.p, dir, len, Math.min(q.r * .62, k.r * .34 * (1 - f * .6) + .012), .012, whorl ? 5 : 7, k.bend, k.wander * 1.5, .5 + len * .1, ph);
    if (whorl) { const m = Math.max(2, Math.round(len * 4)); for (let j = 0; j < m; j++) { const t = .16 + .84 * (j + .6) / m, s = j % 2 ? 1 : -1, e = at(b, t), side = V().crossVectors(e.d, UP).normalize().multiplyScalar(s * (t > .93 ? 0 : .85)); twig(e, side.add(V(0, -.12 + wob(.24), 0)), k.card * (1.12 - t * .42) * Math.min(1, .45 + len * .2), ph, e.w); } continue; }
    for (let j = 0; j < k.sub; j++) {
      const t = .24 + .74 * (j + r() * .7) / k.sub, e = at(b, t), s = j % 2 ? 1 : -1, side = V().crossVectors(e.d, UP).normalize().applyAxisAngle(e.d, wob(1.8)).multiplyScalar(s), l2 = len * (.52 - t * .24) * (.7 + r() * .6) + .25;
      const c = limb(e.p, e.d.clone().multiplyScalar(.8).add(side), l2, Math.min(e.r * .7, .05), .006, 3, k.bend * .8, k.wander * 2, .3, ph + j); for (const q2 of c.pts) q2.w += e.w;
      for (let n = 0; n < k.per; n++) { const g = at(c, .25 + .75 * (n + .8) / k.per), o = V(wob(1.5), wob(1.1) + .2, wob(1.5)); twig(g, o, k.card, ph + j, g.w); }
    }
    for (let n = 0; n < 3; n++) { const g = at(b, .72 + n * .14); twig(g, V(wob(1.2), wob(.8) + .25, wob(1.2)), k.card, ph, g.w); }
  }
  const box = new THREE.Box3(); for (const t of twigs) box.expandByPoint(t.p);
  return { limbs, twigs, mid: box.getCenter(V()), half: box.getSize(V()).multiplyScalar(.5).addScalar(.4) };
}

function woodGeo(t, k, light) {
  const pos = [], nor = [], uv = [], sway = [], col = [], idx = [];
  for (const l of t.limbs) {
    const trunk = l === t.limbs[0]; if (light && l.r0 < .035) continue; const m = trunk ? (light ? 7 : 12) : l.r0 > .07 ? (light ? 4 : 6) : 3, base = pos.length / 3, N = l.pts.length, up = V(.31, .1, .94); let run = 0;
    l.pts.forEach((q, i) => {
      const a = V().crossVectors(up, q.d).normalize(), b = V().crossVectors(q.d, a); if (i) run += q.p.distanceTo(l.pts[i - 1].p);
      for (let j = 0; j <= m; j++) { const g = j / m * TAU, flare = trunk ? 1 + Math.exp(-Math.max(0, run - .45) * 2.1) * (.75 + .42 * Math.sin(g * 5 + 1) + .22 * Math.sin(g * 3)) : 1, R = q.r * flare * (trunk ? 1 + .05 * Math.sin(g * 4 + run * 1.3) : 1), n = a.clone().multiplyScalar(Math.cos(g)).addScaledVector(b, Math.sin(g)); pos.push(q.p.x + n.x * R, q.p.y + n.y * R, q.p.z + n.z * R); nor.push(n.x, n.y, n.z); uv.push(j / m * (trunk ? k.grain[0] : 1), run * k.grain[1] * (trunk ? 1 : 2)); sway.push(q.w, l.phase); const s = trunk ? lerp(.62, 1, Math.min(1, run / 1.2)) * lerp(1, .6, Math.max(0, q.t - k.from)) : .62; col.push(s, s, s); if (i < N - 1 && j < m) { const c = base + i * (m + 1) + j, d = c + m + 1; idx.push(c, c + 1, d, d, c + 1, d + 1); } }
    });
  }
  return geo(pos, nor, uv, sway, col, idx);
}
function leafGeo(t, seed, keep, size) {
  const r = rng(seed), pos = [], nor = [], uv = [], sway = [], col = [], idx = [], X = V(), N = V(), c = V(), o = V();
  for (const q of t.twigs) {
    if (r() > keep) continue; const s = q.size * size, base = pos.length / 3; X.set(Math.cos(q.roll), .2, Math.sin(q.roll)).cross(q.d).normalize(); N.crossVectors(X, q.d); const u = (q.tile % 4) / 4, v = 1 - ((q.tile / 4) | 0) / 2;
    for (const [a, b, droop] of [[-.5, -.04, 0], [.5, -.04, 0], [-.5, .5, .05], [.5, .5, .05], [-.5, .96, -.08], [.5, .96, -.08]]) {
      c.copy(q.p).addScaledVector(X, a * s).addScaledVector(q.d, b * s).addScaledVector(N, droop * s); pos.push(c.x, c.y, c.z);
      // Lit as one rounded crown, with enough of each twig's own angle left in to sparkle. Deep inside the crown is darker.
      o.copy(c).sub(t.mid).divide(t.half); const deep = Math.min(1, o.length()); o.divide(t.half).normalize().addScaledVector(N, N.dot(o) > 0 ? .5 : -.5).add(V(0, .25, 0)).normalize(); nor.push(o.x, o.y, o.z);
      uv.push(u + (a + .5) * .25, v - .5 + Math.min(.998, Math.max(.002, b + .03)) * .5); sway.push(q.w + .12 * Math.max(0, b), q.phase); const k = lerp(.42, 1.08, deep ** 1.5) * lerp(.72, 1.05, Math.min(1, Math.max(0, (c.y - t.mid.y) / t.half.y * .5 + .5))) * (.86 + q.size % .1 * 2.8); col.push(k, k, k);
    }
    idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3, base + 2, base + 3, base + 4, base + 4, base + 3, base + 5);
  }
  return geo(pos, nor, uv, sway, col, idx);
}
function geo(pos, nor, uv, sway, col, idx) { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['sway', sway, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(idx); return g; }

/** Whole-tree lean, then boughs, then the shiver of each twig. `o` is where the tree stands. */
const SWAY = `#include <begin_vertex>
  { vec3 o = vec3(0.);
  #ifdef USE_INSTANCING
    o = instanceMatrix[3].xyz; vDist = distance(o, cameraPosition);
  #endif
  float g = gust(o.xz), h = max(0., position.y); vec2 lean = uWind.xy * g * h * h * .0011 * (1. + .35 * sin(uT * 1.3 + o.x)); transformed.xz += lean;
  float s = sway.x * g; transformed.y += sin(uT * 1.9 + sway.y * 2. + o.x) * s * .10; transformed.xz += vec2(sin(uT * 1.6 + sway.y + o.z), cos(uT * 1.4 + sway.y * 1.7)) * s * .09;
  TWIG }`;
const FADE = 'varying float vDist; uniform vec2 uNear; float grain(){ return fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); }';
const CUT = '#include <clipping_planes_fragment>\nif (grain() < smoothstep(uNear.y - 4., uNear.y, vDist) || grain() > 1.001 * smoothstep(uNear.x - 4., uNear.x, vDist)) discard;';

function bake(renderer, models, dims) {
  // Photograph every kind from eight sides: once for colour and once for shape, so that far trees still catch the real sun.
  const A = 8, S = 256, rows = models.length, opt = { depthBuffer: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true }, sheets = [0, 1].map(() => new THREE.WebGLRenderTarget(A * S, rows * S, opt)), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, 0, -40, 40), old = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha(); renderer.autoClear = false;
  const mat = (map, leaf) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, uniforms: { map: { value: map }, mode: { value: 0 } }, vertexShader: 'varying vec2 u; varying vec3 n, c; void main(){ u = uv; n = normal; c = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u; varying vec3 n, c; uniform sampler2D map; uniform float mode; void main(){ vec4 t = texture2D(map, u); ${leaf ? 'if (t.a < .4) discard;' : ''} gl_FragColor = mode < .5 ? vec4(pow(t.rgb * c, vec3(.4545)), 1.) : vec4(normalize(n) * .5 + .5, 1.); }` });
  sheets.forEach((rt, mode) => {
    renderer.setRenderTarget(rt); renderer.setClearColor(mode ? '#80c080' : '#465a2c', 0); renderer.clear();
    models.forEach((m, row) => {
      const g = new THREE.Group(), [w, h] = dims[row], ms = [mat(m.bark, false), mat(m.leaf, true)]; g.add(new THREE.Mesh(m.wood, ms[0]), new THREE.Mesh(m.leaves, ms[1])); g.children.forEach(c => { c.frustumCulled = false; }); for (const q of ms) q.uniforms.mode.value = mode; scene.add(g);
      Object.assign(cam, { left: -w / 2, right: w / 2, top: h, bottom: 0 }); cam.updateProjectionMatrix();
      for (let k = 0; k < A; k++) { const a = k / A * TAU; cam.position.set(Math.cos(a) * .01, 0, Math.sin(a) * .01); cam.lookAt(0, 0, 0); rt.viewport.set(k * S + 2, row * S + 2, S - 4, S - 4); rt.scissorTest = true; rt.scissor.copy(rt.viewport); renderer.setRenderTarget(rt); renderer.render(scene, cam); }
      scene.remove(g); ms.forEach(q => q.dispose());
    });
  });
  renderer.setRenderTarget(null); renderer.setClearColor(old, oa); renderer.autoClear = true; return sheets.map(s => s.texture);
}

export const HOME = { x: .9, z: -5.2, s: .92 };

export function buildTrees(scene, renderer, mobile) {
  const r = rng(77), twigs = picture('twigs', true, false), barkMaps = {}, D = { near: mobile ? 30 : 44, mid: mobile ? 70 : 105, far: 345 };
  const uNear = { value: new THREE.Vector2(-50, D.near) }, uMid = { value: new THREE.Vector2(D.near, D.mid) };
  const leafMat = u => nature(new THREE.MeshLambertMaterial({ map: twigs, vertexColors: true, alphaTest: .42, side: THREE.DoubleSide, alphaToCoverage: true }), { key: 'leaf', uniforms: { uNear: u }, vHead: 'attribute vec2 sway; varying float vDist;', begin: SWAY.replace('TWIG', 'transformed += normal * sin(uT * (3.1 + fract(sway.y) * 2.) + position.x * 5. + position.z * 4. + o.z) * .028 * g;'), fHead: FADE,
    swap: [['#include <clipping_planes_fragment>', CUT], ['#include <normal_fragment_begin>', LEAF_NORMAL], ['#include <map_fragment>', '#include <map_fragment>\n' + FIRM(1100) + ' diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, .78) * vec3(1.22, 1.14, 1.05);']], end: GLOW(1.7) });
  const barkMat = (name, u) => { const b = barkMaps[name] ||= [picture('b_' + name), picture('b_' + name + '_n', false)]; return nature(new THREE.MeshStandardMaterial({ map: b[0], normalMap: b[1], normalScale: new THREE.Vector2(1.4, 1.4), vertexColors: true, roughness: .95 }), { key: 'bark', uniforms: { uNear: u }, vHead: 'attribute vec2 sway; varying float vDist; varying float vUp;', begin: SWAY.replace('TWIG', 'vUp = position.y;'), fHead: FADE + 'varying float vUp; uniform sampler2D uShadeMap;',
    // Moss climbs the foot of the trunk on its shady side.
    swap: [['#include <clipping_planes_fragment>', CUT], ['#include <map_fragment>', '#include <map_fragment>\n{ float m = smoothstep(.45, .62, texture2D(uShadeMap, vMapUv * vec2(.5, .8)).r + .28 * exp(-vUp * .8) - vUp * .05); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.085, .115, .025) * (.5 + dot(diffuseColor.rgb, vec3(2.))), m * .8); diffuseColor.rgb *= 1. - .35 * uCloud.w; }']], end: 'reflectedLight.indirectDiffuse *= vColor.r;' }); };

  const models = NAMES.map((name, i) => { const k = KINDS[name], t = grow(k, 400 + i * 7), b = barkMat(k.bark, uNear), b2 = barkMat(k.bark, uMid); return { name, k, wood: woodGeo(t, k, false), leaves: leafGeo(t, 9, mobile ? .7 : 1, mobile ? 1.15 : 1), wood2: woodGeo(t, k, true), leaves2: leafGeo(t, 9, mobile ? .2 : .3, mobile ? 1.9 : 1.62), b, b2, bark: barkMaps[k.bark][0], leaf: twigs }; });
  const dims = models.map(m => { m.leaves.computeBoundingBox(); const b = m.leaves.boundingBox; return [Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) * 2.05, b.max.y * 1.02]; });

  /* ---------- Where they stand ---------- */
  const trees = [], tone = new THREE.Color(), place = (name, x, z, s, forest) => { const k = KINDS[name], v = .84 + r() * .3; tone.setRGB(v * (.9 + r() * .25), v, v * (.82 + r() * .22)); trees.push({ name, row: NAMES.indexOf(name), x, z, y: heightAt(x, z) - .12 * s, s, tall: s * (.9 + r() * .22), turn: r() * TAU, tone: tone.clone(), forest, trunk: k.trunkR * s, r: k.canopy * s, low: k.low * s, top: k.h * s * 1.05 }); };
  place('oak', HOME.x, HOME.z, HOME.s); Object.assign(trees[0], { home: true, turn: 2.2, tall: HOME.s, tone: new THREE.Color(1.55, 1.5, 1.3) });
  const grid = new Map(), cell = 9, key = (x, z) => ((Math.floor(x / cell) % 86 + 86) % 86) * 100 + (Math.floor(z / cell) % 86 + 86) % 86, room = (x, z, gap) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const t of grid.get(key(x + i * cell, z + j * cell)) || []) if (Math.hypot(near(t.x, x) - x, near(t.z, z) - z) < gap) return false; return true; }, file = t => { const k = key(t.x, t.z); (grid.get(k) || grid.set(k, []).get(k)).push(t); };
  file(trees[0]);
  // Woodland: spruce on some hills, broad leaves on others, mixed where they meet, all unevenly spaced.
  for (let i = 0; i < 15000 && trees.length < 2300; i++) { const x = r() * W, z = r() * W, f = wood(x, z); if (f < .3 || r() > f * 1.1 || path(x, z) > .25 || !room(x, z, 3.6 + r() * 4.2)) continue; const n = noise(x, z, 9, 21) + (r() - .5) * .25; place(n > .14 ? 'spruce' : n > -.06 ? (r() < .6 ? 'beech' : 'birch') : r() < .55 ? 'oak' : 'beech', x, z, (.62 + r() * .5) * (.75 + .3 * f), true); file(trees[trees.length - 1]); }
  // Single trees and small companies out in the open.
  const corridor = (x, z) => Math.abs(near(x, 0)) < 15 && near(z, 0) > -14 && near(z, 0) < 85 || Math.hypot(near(x, 34) - 34, near(z, -10) + 10) < 34;
  for (let i = 0; i < 60; i++) { const cx = r() * W, cz = r() * W, n = r() < .5 ? 1 : 2 + r() * 4 | 0, kind = ['oak', 'birch', 'beech', 'oak', 'spruce'][r() * 5 | 0]; for (let j = 0; j < n; j++) { const a = r() * TAU, d = j ? 5 + r() * 11 : 0, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (wood(x, z) < .05 && pondAt(x, z)[0] > 1.5 && path(x, z) < .1 && !corridor(x, z) && room(x, z, 7)) { place(kind, x, z, .75 + r() * .45, false); file(trees[trees.length - 1]); } } }
  const solid = trees.slice(); raiseRoof(trees.filter(t => t.forest));
  // Bushes crowd the edges of woods and dot the meadows.
  for (let i = 0; i < 5200 && trees.length < solid.length + 800; i++) { const x = r() * W, z = r() * W, f = wood(x, z), edge = f > .04 && f < .75; if ((edge || r() < .05) && pondAt(x, z)[0] > 1.35 && path(x, z) < .2 && Math.hypot(near(x, 0), near(z, 0)) > 11 && room(x, z, 2.2)) { place('bush', x, z, .55 + r() * .8, true); trees[trees.length - 1].small = true; } }

  const e = new THREE.Euler(), q = new THREE.Quaternion(); for (const t of trees) t.m = new THREE.Matrix4().compose(V(), q.setFromEuler(e.set((r() - .5) * .07, t.turn, (r() - .5) * .07)), V(t.s, t.tall, t.s));
  const mk = (g, m, n, cast) => { const o = new THREE.InstancedMesh(g, m, n); o.count = 0; o.frustumCulled = false; o.castShadow = cast; o.receiveShadow = true; o.setColorAt(0, tone.set('#fff')); scene.add(o); return o; };
  const L1 = leafMat(uNear), L2 = leafMat(uMid), sets = models.map(m => [[mk(m.wood, m.b, 70, true), mk(m.leaves, L1, 70, true)], [mk(m.wood2, m.b2, 380, true), mk(m.leaves2, L2, 380, true)]]);

  /* ---------- Far trees ---------- */
  const g = new THREE.InstancedBufferGeometry(), MAXF = 3200, spot = new THREE.InstancedBufferAttribute(new Float32Array(MAXF * 4), 4), look = new THREE.InstancedBufferAttribute(new Float32Array(MAXF * 4), 4), hue = new THREE.InstancedBufferAttribute(new Float32Array(MAXF * 3), 3); for (const a of [spot, look, hue]) a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('spot', spot); g.setAttribute('look', look); g.setAttribute('hue', hue);
  const uA = { value: null }, uN = { value: null }, R = NAMES.length, farMat = nature(new THREE.MeshLambertMaterial({ alphaToCoverage: true, side: THREE.DoubleSide }), { key: 'far', uniforms: { uA, uN, uMid, uDim: { value: dims.map(d => new THREE.Vector2(...d)) } },
    vHead: `attribute vec4 spot, look; attribute vec3 hue; uniform vec2 uDim[${R}]; varying vec3 vHue; varying vec2 vTurn; varying vec2 vQ; varying vec4 vK; varying float vDist;`,
    begin: `vec3 to = cameraPosition - spot.xyz; vDist = length(to); vec2 f = normalize(to.xz); vec2 wh = uDim[int(look.y)] * vec2(spot.w, look.z); vec3 transformed = spot.xyz + vec3(f.y, 0., -f.x) * position.x * wh.x + vec3(0., position.y * wh.y, 0.); transformed.xz += uWind.xy * gust(spot.xz) * position.y * position.y * wh.y * wh.y * .0011;
      float a = (atan(f.y, f.x) + look.x) * 1.2732395 + 16., k = floor(a); vHue = hue; vQ = vec2(position.x + .5, position.y); vK = vec4(mod(k, 8.), mod(k + 1., 8.), smoothstep(.3, .7, a - k), look.y); vTurn = vec2(cos(look.x), sin(look.x));`,
    fHead: `varying vec3 vHue; varying vec2 vQ, vTurn; varying vec4 vK; varying float vDist; uniform sampler2D uA, uN; uniform vec2 uMid; float grain(){ return fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))); } vec3 farN;
      vec4 two(sampler2D t){ vec2 q = clamp(vQ, .01, .99), x = dFdx(vQ) / vec2(8., ${R}.), y = dFdy(vQ) / vec2(8., ${R}.); return mix(textureGrad(t, vec2(vK.x + q.x, vK.w + q.y) / vec2(8., ${R}.), x, y), textureGrad(t, vec2(vK.y + q.x, vK.w + q.y) / vec2(8., ${R}.), x, y), vK.z); }`,
    swap: [['#include <map_fragment>', `if (grain() > 1.001 * smoothstep(uMid.y - 4., uMid.y, vDist)) discard; vec4 c = two(uA); c.rgb /= max(c.a, .02); float l = max(0., log2(length(dFdx(vQ) + dFdy(vQ)) * 256.)); c.a *= 1. + l * .3; c.a = clamp((c.a - .4) / max(fwidth(c.a), .0001) + .5, 0., 1.); if (c.a < .05) discard; diffuseColor = vec4(pow(c.rgb, vec3(2.2)) * vHue, c.a); diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .6, .1))), diffuseColor.rgb, .78) * vec3(1.22, 1.14, 1.05); vec4 nn = two(uN); vec3 b = nn.xyz / max(nn.a, .02) * 2. - 1.; farN = normalize(vec3(b.x * vTurn.x + b.z * vTurn.y, b.y, -b.x * vTurn.y + b.z * vTurn.x));`],
      ['#include <normal_fragment_begin>', 'vec3 normal = normalize(mat3(viewMatrix) * farN);\nvec3 nonPerturbedNormal = normal;']], end: GLOW(1.1) + '\nreflectedLight.indirectDiffuse *= .35 + .65 * smoothstep(0., .8, vQ.y); reflectedLight.directDiffuse *= .55 + .45 * smoothstep(.05, .6, vQ.y);' });
  const far = new THREE.Mesh(g, farMat); far.frustumCulled = false; far.receiveShadow = false; scene.add(far);

  let obstacles = true;
  return {
    /** Everything the bird steers round: trees in the open, filed by place. */
    near(x, z, out) { out.length = 0; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) for (const t of grid.get(key(x + i * cell, z + j * cell)) || []) if (!t.forest && !t.home) out.push(t); return out; },
    all: trees, open: solid.filter(t => !t.forest), ready() { [uA.value, uN.value] = bake(renderer, models, dims); },
    setObstacles(on) { obstacles = on; }, setDetail(f) { uNear.value.y = D.near * f; uMid.value.set(D.near * f, D.mid * f); },
    update(cx, cy, cz, dx, dz) {
      const n1 = new Array(R).fill(0), n2 = new Array(R).fill(0), a = uNear.value.y, b = uMid.value.y; let nf = 0;
      for (const t of trees) {
        if (!obstacles && !t.forest && !t.home) continue; const x = near(t.x, cx), z = near(t.z, cz), ax = x - cx, az = z - cz, ay = t.y - cy, d2 = ax * ax + az * az; if (d2 > D.far * D.far) continue; const ahead = ax * dx + az * dz; if (ahead < -45 || ahead < -12 && d2 > 2500 || d2 > 3600 && ahead < .25 * Math.sqrt(d2)) continue;
        const d = Math.sqrt(d2 + ay * ay), put = (set, n) => { if (n[t.row] >= set[0].instanceMatrix.count) return; const e = t.m.elements; e[12] = x; e[13] = t.y; e[14] = z; set[0].setMatrixAt(n[t.row], t.m); set[1].setMatrixAt(n[t.row], t.m); set[1].setColorAt(n[t.row], t.tone); n[t.row]++; };
        if (d < a) put(sets[t.row][0], n1); if (d > a - 7 && d < b) put(sets[t.row][1], n2);
        if (d > b - 9 && nf < MAXF && !(t.small && d > 210)) { spot.array.set([x, t.y, z, t.s], nf * 4); look.array.set([t.turn, t.row, t.tall, 0], nf * 4); hue.array.set([t.tone.r, t.tone.g, t.tone.b], nf * 3); nf++; }
      }
      sets.forEach((s, i) => [n1, n2].forEach((n, j) => { for (const m of s[j]) { m.count = n[i]; m.instanceMatrix.needsUpdate = true; } s[j][1].instanceColor.needsUpdate = true; }));
      g.instanceCount = nf; for (const at of [spot, look, hue]) { at.clearUpdateRanges(); at.addUpdateRange(0, nf * at.itemSize); at.needsUpdate = true; }
    },
  };
}
