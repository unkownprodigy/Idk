// The living floor: grass, wildflowers, woodland plants, fallen leaves, ferns, rocks, logs and sticks. Nearly all from scans of the real thing.
import * as THREE from '../vendor/three.module.min.js';
import { rng, taperTube, merge, tint } from './geo.js';
import { nature, picture, unpack, LEAF_NORMAL, GLOW, FIRM } from './nature.js';
import { W, near, heightAt, pondAt, ponds, maps, wood, path, noise, shadeGround } from './terrain.js';

const LAND = `uniform vec2 uC; uniform sampler2D uH, uG, uF, uS; varying vec3 vTint; varying float vTall;`;
const mapsU = { uH: { value: maps.height }, uG: { value: maps.ground }, uF: { value: maps.flowers }, uS: { value: maps.surface } };
/** Finds each plant its place on the land, in a patch that travels with the bird. */
const SPOT = (size, keep) => `vec2 at = uC + mod(spot.xy - uC + ${size / 2}., ${size}.) - ${size / 2}.; vec2 uvw = at / ${W}. + ${(.5 / maps.texel).toFixed(8)}; vec4 gr = texture2D(uG, uvw), fl = texture2D(uF, uvw), sf = texture2D(uS, uvw); float luck = fract(spot.z * 7.13), keep = step(luck + .02, ${keep});
  float grow = spot.w * keep * (1. - smoothstep(${size * .33}, ${size * .49}, distance(at, uC))); float cs = cos(spot.z), sn = sin(spot.z);`;

function patch(scene, geo, mat, count, size, ahead, seed, scale, extra) {
  const r = rng(seed), at = new Float32Array(count * 4), g = new THREE.InstancedBufferGeometry(); for (let i = 0; i < count; i++) at.set([r() * size, r() * size, r() * 6.28, scale[0] + r() * (scale[1] - scale[0])], i * 4);
  g.index = geo.index; for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setAttribute('spot', new THREE.InstancedBufferAttribute(at, 4)); if (extra) g.setAttribute('tile', new THREE.InstancedBufferAttribute(extra(r, count), 4)); g.instanceCount = count;
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; scene.add(mesh); return { mesh, ahead, full: count, centre: mat.userData.centre };
}

/** Single blades, for the turf close by: thin, curved, no two patches alike. */
function blades(scene, count) {
  const r = rng(5), pos = [], col = [], idx = [], nor = []; for (let b = 0; b < 9; b++) { const a = r() * 6.28, d = Math.sqrt(r()) * .36, x = Math.cos(a) * d, z = Math.sin(a) * d, h = .16 + r() * r() * .4, w = .009 + r() * .009, t = r() * 6.28, lean = .05 + r() * .3, q = pos.length / 3, cx = Math.cos(t), cz = Math.sin(t), dry = r() < .16, v = .75 + r() * .5; for (const [f, k, s] of [[0, 1, .32], [.45, .85, .8], [1, 0, 1.25]]) for (const e of k ? [-1, 1] : [0]) { pos.push(x + cx * w * k * e - cz * lean * f * f, h * f * (1 - lean * .4 * f), z + cz * w * k * e + cx * lean * f * f); nor.push(-cz * .5, .85, cx * .5); col.push(...(dry ? [.30, .25, .12] : [.15, .2, .055]).map(c => c * s * v)); } idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3, q + 2, q + 3, q + 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const centre = { value: new THREE.Vector2() }, size = 48, mat = nature(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'blade', uniforms: { uC: centre, ...mapsU }, vHead: 'attribute vec4 spot;' + LAND, normal: 'vec3 objectNormal = vec3(mat2(cos(spot.z), sin(spot.z), -sin(spot.z), cos(spot.z)) * normal.xz, normal.y).xzy;',
    begin: SPOT(size, 'gr.a * (1. - sf.r * .75)') + `grow *= .7 + .6 * texture2D(uShadeMap, at / 48.).r * 1.2; vec3 transformed = position * grow; transformed.xz = mat2(cs, sn, -sn, cs) * transformed.xz; float g = gust(at), bow = position.y * position.y * grow; transformed.xz += uWind.xy * (g * 1.5 + .25 * g * sin(uT * 5. + at.x * 3. + at.y * 2.)) * bow; transformed.y -= g * bow * .35; transformed += vec3(at.x, texture2D(uH, uvw).r - .02, at.y); vTint = gr.rgb * 2. * mix(.75, 1.25, fract(luck * 9.)); vTall = position.y;`,
    fHead: 'varying vec3 vTint;', swap: [['#include <color_fragment>', 'diffuseColor.rgb = vColor * vTint;'], ['#include <normal_fragment_begin>', LEAF_NORMAL]], end: GLOW(1.3) + '\nreflectedLight.indirectDiffuse *= .8;' }); mat.userData.centre = centre;
  return patch(scene, g, mat, count, size, 15, 1, [.7, 1.5]);
}

/** Crossed pictures of scanned plants, which bend in the wind from the root. */
const CROSS = (() => { const pos = [], uv = [], nor = [], idx = []; for (let c = 0; c < 2; c++) { const a = c * 1.57 + .3, x = Math.cos(a), z = Math.sin(a); for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { pos.push((u - .5) * x - z * v * .1, v, (u - .5) * z + x * v * .1); uv.push(u, v); nor.push(-z * .3, .9, x * .3); } const q = c * 4; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g; })();
const LYING = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, .035, 0);

/** kinds: [tile, height in metres, share, brightness] */
function cards(scene, atlas, tiles, kinds, count, size, ahead, seed, keep, scale, dye, flat) {
  const centre = { value: new THREE.Vector2() }, mat = nature(new THREE.MeshLambertMaterial({ map: atlas, alphaTest: .34, side: THREE.DoubleSide, alphaToCoverage: true }), { key: 'card' + seed, uniforms: { uC: centre, ...mapsU }, vHead: 'attribute vec4 spot, tile;' + LAND,
    begin: SPOT(size, keep) + `float lit = floor(tile.z) / 100.; vMapUv = (vec2(tile.x, 3. - tile.y) + clamp(uv, .004, .996)) / 4.; vec3 transformed = position * vec3(fract(tile.z) * 10., ${flat ? 'fract(tile.z) * 10.' : 'tile.w'}, fract(tile.z) * 10.) * grow; transformed.xz = mat2(cs, sn, -sn, cs) * transformed.xz;
      ${flat ? 'vec4 hh = texture2D(uH, uvw); transformed.y = position.y - (hh.b * transformed.x + hh.a * transformed.z) / 6. * -1.;' : 'float g = gust(at), bow = position.y * position.y * tile.w * tile.w * grow; transformed.xz += uWind.xy * (g * 1.05 + g * .2 * sin(uT * 4. + at.x * 2. + at.y * 3.)) * bow; transformed.y -= g * bow * .2;'}
      transformed += vec3(at.x, texture2D(uH, uvw).r - .02, at.y); vTint = mix(vec3(1.), gr.rgb * 2., ${dye.toFixed(2)}) * lit * (.82 + .36 * fract(luck * 9.)); vTall = ${flat ? '1.' : 'position.y'};`,
    fHead: 'varying vec3 vTint; varying float vTall;', swap: [['#include <map_fragment>', '#include <map_fragment>\n' + FIRM(2048) + ' diffuseColor.rgb *= vTint * mix(.66, 1.1, smoothstep(0., .6, vTall));'], ['#include <normal_fragment_begin>', LEAF_NORMAL]], end: flat ? '' : GLOW(1.1) });
  mat.userData.centre = centre; const total = kinds.reduce((a, k) => a + k[2], 0);
  return patch(scene, flat ? LYING : CROSS, mat, count, size, ahead, seed, scale, (r, n) => { const out = new Float32Array(n * 4); for (let i = 0; i < n; i++) { let u = r() * total, k = kinds[0]; for (const q of kinds) { if ((u -= q[2]) < 0) { k = q; break; } } const [x, y, w, h] = tiles[k[0]], wide = k[1] * w / h; out.set([x, y, Math.round((k[3] || 1) * 100) + Math.min(.99, wide / 10), k[1]], i * 4); } return out; });
}

/** Solid things, drawn only when close enough to matter. */
class Scatter {
  constructor(scene, geo, mat, items, range, cast) {
    this.items = items; this.range = range; const m = this.mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, Math.min(items.length, 900))); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.count = 0; scene.add(m);
    const e = new THREE.Euler(), q = new THREE.Quaternion(), s = new THREE.Vector3(), o = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(), t = new THREE.Quaternion();
    for (const i of items) { n.set(heightAt(i.x - 1, i.z) - heightAt(i.x + 1, i.z), 2, heightAt(i.x, i.z - 1) - heightAt(i.x, i.z + 1)).normalize(); i.m = new THREE.Matrix4().compose(o, t.setFromUnitVectors(up, n).multiply(q.setFromEuler(e.set(i.tip || 0, i.turn, i.roll || 0))), s.setScalar(i.s)); }
  }
  update(cx, cz, dx, dz) { let n = 0; const R = this.range ** 2, max = this.mesh.instanceMatrix.count; for (const i of this.items) { const x = near(i.x, cx), z = near(i.z, cz), a = x - cx, b = z - cz; if (a * a + b * b > R || a * dx + b * dz < -16) continue; const e = i.m.elements; e[12] = x; e[13] = i.y; e[14] = z; this.mesh.setMatrixAt(n++, i.m); if (n === max) break; } this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; }
}

/** Scanned stone and wood, with moss wherever rain and shade would grow it. */
export function mossy(name, moss, rough = .92) {
  return nature(new THREE.MeshStandardMaterial({ map: picture(name), normalMap: picture(name + '_n', false), roughness: rough }), { key: 'moss' + moss, vHead: 'varying vec3 vAt, vN;', after: `vN = mat3(modelMatrix) * objectNormal; vec4 q = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      vN = mat3(instanceMatrix) * objectNormal; q = instanceMatrix * q;
    #endif
    vAt = (modelMatrix * q).xyz;`, fHead: 'varying vec3 vAt, vN; uniform sampler2D uShadeMap;',
    swap: [['#include <map_fragment>', `#include <map_fragment>\n{ float n = texture2D(uShadeMap, vAt.xz / 6.).r * .6 + texture2D(uShadeMap, vAt.zy / 1.5).r * .5, m = smoothstep(.62, .95, normalize(vN).y * .55 + n * ${moss.toFixed(2)}); float g = texture2D(uShadeMap, vAt.xz * 2.67).r * texture2D(uShadeMap, vAt.zx * 7.).r; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.045, .07, .012), vec3(.17, .21, .05), smoothstep(.12, .4, g)), m * .9); diffuseColor.rgb *= 1. - .4 * uCloud.w; }`], ['#include <roughnessmap_fragment>', `float roughnessFactor = mix(${rough}, .5, uCloud.w * .7);`]] });
}

export function buildPlants(scene, trees, mobile, models) {
  const k = mobile ? .42 : 1, atlas = picture('plants', true, false), T = models.plants, M = models.meshes, r = rng(123), list = [];
  list.push(blades(scene, mobile ? 7500 : 24000),
    cards(scene, atlas, T, [['grassA', .46, 3, 2.5], ['grassB', .5, 3, 2.5], ['grassC', .6, 2.4, 2.4], ['grassD', .95, 1, 2.1], ['dryA', .75, .6, 1.25]], 13000 * k | 0, 96, 32, 2, 'gr.a * (1. - sf.r * .8)', [.6, 1.35], 1),
    cards(scene, atlas, T, [['daisy', .5, 3, 1.45], ['dandelion', .36, 2, 1.35], ['dandelion2', .34, 2, 1.35], ['helio', .7, .8, 1.3]], 5200 * k | 0, 96, 32, 3, 'fl.r * .8', [.7, 1.3], .2),
    cards(scene, atlas, T, [['periwinkle', .75, 3, 1.4], ['sorrel', .42, 1.4, 1.5], ['dandelion', .36, .7, 1.35]], 4200 * k | 0, 96, 32, 4, 'fl.g * .75', [.7, 1.25], .2),
    cards(scene, atlas, T, [['blue', .62, 3, 1.5], ['ursinia', .5, 1.2, 1.3], ['daisy', .5, .8, 1.4]], 4200 * k | 0, 96, 32, 5, 'fl.b * .75', [.7, 1.25], .2),
    cards(scene, atlas, T, [['nettle', .95, 2, 1.4], ['shrubB', 1.2, 1.2, 1.2], ['grassD', .8, 1, 1.3], ['sorrel', .5, 1, 1.4]], 2600 * k | 0, 96, 32, 6, 'max(fl.a * .8, (fl.r + fl.g) * .05)', [.6, 1.35], .5),
    cards(scene, atlas, T, [['litter', 1.5, 1, .95]], 1100 * k | 0, 64, 20, 7, 'max(sf.r * .9, smoothstep(.97, .75, sf.a) * .55)', [.7, 1.3], 0, true));

  // Stones, logs, stumps and sticks lie where they would fall: under trees, by water, on banks and beside the path.
  const spots = (n, test, size, sink, roll) => { const out = []; for (let i = 0; i < n * 30 && out.length < n; i++) { const x = r() * W, z = r() * W; if (Math.hypot(near(x, 0), near(z, 0)) < 7 || r() > test(x, z)) continue; const s = size[0] + r() * r() * (size[1] - size[0]); out.push({ x, z, s, y: heightAt(x, z) - sink * s, turn: r() * 6.28, tip: (r() - .5) * .3, roll: roll ? (r() - .5) * roll : 0 }); } return out; };
  const shore = (x, z) => { const d = pondAt(x, z)[0]; return d > .93 && d < 1.3 ? 1 : 0; }, woods = (x, z) => wood(x, z) * .9, stony = (x, z) => shore(x, z) || (noise(x, z, 23, 31) > .42 ? .9 : 0) || wood(x, z) * .2, scatters = [], dark = [];
  const add = (geo, mat, items, range, cast = true) => scatters.push(new Scatter(scene, geo, mat, items, range * (mobile ? .75 : 1), cast)), rockA = mossy('m_rockA', .8), rockB = mossy('m_rockB', .72), rocks = (name, mat, n, size) => { const it = spots(n, stony, size, M[name].size * M[name].box[1] * .17, .25); add(unpack(M[name], .42), mat, it, 170); for (const i of it) dark.push({ x: i.x, z: i.z, r: i.s * M[name].size * .62 }); };
  rocks('rockA1', rockA, 90, [.18, .9]); rocks('rockA2', rockA, 80, [.15, .85]); rocks('rockA4', rockA, 90, [.15, .9]); rocks('rockA5', rockA, 70, [.15, .7]); rocks('rockB07', rockB, 120, [.15, 1]); rocks('rockB09', rockB, 130, [.2, 1.2]); rocks('rockB10', rockB, 130, [.15, 1]);
  const log = spots(95, woods, [.9, 2.1], .02, 0); add(unpack(M.log, .7), mossy('m_log', .8), log, 120); const stumps = spots(75, woods, [.5, 1], .05, 0); add(unpack(M.stump, .46), mossy('m_stump', .75), stumps, 120);
  const stick = mossy('m_stick', .55), under = (x, z) => Math.max(wood(x, z) * .9, .04); for (const n of ['sticka', 'stickb', 'stickc']) add(unpack(M[n], .3), stick, spots(420, under, [.7, 1.7], .0, .1), 60);
  const fernMat = nature(new THREE.MeshLambertMaterial({ map: picture('m_fern', true, false), alphaTest: .4, side: THREE.DoubleSide, alphaToCoverage: true }), { key: 'fern', begin: '#include <begin_vertex>\n{ float g = gust(instanceMatrix[3].xz), h = max(0., position.y); transformed.xz += uWind.xy * h * h * g * .7; transformed.y += sin(uT * 3. + instanceMatrix[3].x + position.x * 6.) * .02 * g * length(position.xz); vH = h; }', vHead: 'varying float vH;', fHead: 'varying float vH;', swap: [['#include <map_fragment>', '#include <map_fragment>\n' + FIRM(512) + ' diffuseColor.rgb *= vec3(1.15, 1.2, .9) * mix(.5, 1.15, smoothstep(0., .35, vH));'], ['#include <normal_fragment_begin>', LEAF_NORMAL]], end: GLOW(1.2) });
  for (const n of ['ferna', 'fernb', 'fernc', 'fernd']) { const g = unpack(M[n], .46), a = g.attributes.normal; g.attributes.normal = new THREE.Float32BufferAttribute(Float32Array.from({ length: a.count * 3 }, (_, i) => i % 3 === 1 ? .8 : a.array[i] / 127 * .5), 3); add(g, fernMat, spots(650, (x, z) => Math.max(wood(x, z), pondAt(x, z)[0] < 1.5 && pondAt(x, z)[0] > 1.12 ? .25 : 0), [.9, 1.9], .03, 0), 75, false); }
  shadeGround([...trees.all, ...dark, ...log.map(l => ({ ...l, r: 1.4 }))]);

  // Reeds and lily pads.
  const plain = (key, glow) => nature(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key, begin: '#include <begin_vertex>\n{ float h = max(0., position.y); transformed.xz += uWind.xy * h * h * gust(instanceMatrix[3].xz) * .07; }', swap: [['#include <normal_fragment_begin>', LEAF_NORMAL]], end: GLOW(glow) }), reed = [];
  for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * .8, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 1.1 + r() * 1.5, l = (r() - .5) * .9, l2 = (r() - .5) * .9, g = taperTube([[x, -.5, z], [x + l * .25, h * .6, z + l2 * .2], [x + l, h, z + l2]], .022, .003, 5, 3); const old = r() < .3; reed.push(tint(g, (X, Y, Z, c) => old ? c.setRGB(.3, .24, .11).multiplyScalar(.5 + Y * .3) : c.setRGB(.09 + Y * .035, .14 + Y * .04, .04))); if (i % 6 === 0) { const q = new THREE.CapsuleGeometry(.035, .22, 2, 6); q.translate(x + l, h + .02, z + l2); reed.push(tint(q, (X, Y, Z, c) => c.setRGB(.11, .055, .025))); } }
  const lily = []; for (const [x, z, s, t] of [[0, 0, .42, 0], [.75, .2, .3, 2], [-.5, .6, .34, 4], [.2, -.7, .24, 1]]) { const d = new THREE.RingGeometry(.02, s, 22, 3, .2, 5.95); d.rotateX(-Math.PI / 2); d.rotateY(t); const p = d.attributes.position; for (let i = 0; i < p.count; i++) { const q = Math.hypot(p.getX(i), p.getZ(i)) / s; p.setY(i, .015 + (q > .9 ? .03 : 0) + Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 3 + t) * .012 * q); } d.translate(x, 0, z); d.computeVertexNormals(); lily.push(tint(d, (X, Y, Z, c) => { const v = .7 + .3 * Math.sin(Math.atan2(Z - z, X - x) * 11); c.setRGB(.10 * v + Y, .17 * v + Y, .045 * v); })); }
  for (let i = 0; i < 14; i++) { const g = new THREE.SphereGeometry(1, 5, 4); g.scale(.035, .1, .018); g.translate(0, .1, 0); g.rotateX(i < 7 ? .45 : .95); g.rotateY(i * .9); g.translate(.05, .03, .05); lily.push(tint(g, (X, Y, Z, c) => c.setRGB(.78, .6 + Y, .62 + Y))); }
  const rs = [], ls = []; for (const p of ponds) for (let i = 0; i < 70; i++) { const c = Math.floor(r() * 5) * 1.256 + p.x, a = c + (r() - .5) * .8, edge = p.r * (1 + .1 * Math.sin(a * 2 + p.x) + .06 * Math.sin(a * 3 + p.z)), out = i < 50, d = edge * (out ? .9 + r() * .12 : .35 + r() * .42), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; (out ? rs : ls).push({ x, z, y: out ? heightAt(x, z) : p.y + .02, s: out ? .7 + r() * .6 : .8 + r() * .8, turn: r() * 6.28 }); }
  add(merge(reed), plain('reed', 1), rs, 150); add(merge(lily), plain('lily', .3), ls, 150, false);

  return {
    setDetail(f) { for (const c of list) c.mesh.geometry.instanceCount = c.full * f | 0; }, floor: list.map(c => c.mesh),
    update(cx, cz, dx, dz) { for (const s of scatters) s.update(cx, cz, dx, dz); for (const c of list) c.centre.value.set(cx + dx * c.ahead, cz + dz * c.ahead); },
  };
}
