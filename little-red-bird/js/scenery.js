// Water, fences, the branch on the title screen, drifting leaves, butterflies and distant birds.
import * as THREE from '../vendor/three.module.min.js';
import { C, rng, tint, merge, taperTube } from './geo.js';
import { U, SKY, AIR, time, nature, picture, LEAF_NORMAL, GLOW } from './nature.js';
import { mossy } from './plants.js';
import { W, near, heightAt, pondAt, ponds, surfaceAt, maps } from './terrain.js';

/** Ponds: the real scene is mirrored in the nearest one; you see the bed through the shallows, and ripples run with the wind. */
export function buildWater(scene, renderer, mobile, hide) {
  const rt = new THREE.WebGLRenderTarget(mobile ? 384 : 768, mobile ? 256 : 512, { type: THREE.HalfFloatType }), mirror = new THREE.PerspectiveCamera(), uM = { value: new THREE.Matrix4() }, ripples = picture('ripples', false), near2 = { value: 0 };
  const make = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uM, uR: { value: rt.texture }, uRip: { value: ripples }, uH: { value: maps.height }, uOn: { value: 0 }, uRain: { value: 0 } },
    vertexShader: 'varying vec3 w; varying vec4 m; uniform mat4 uM; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; m = uM * p; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform float uT, uOn, uRain; uniform vec3 uWind, uSunDir, uSunCol; uniform vec4 uCloud; uniform sampler2D uR, uRip, uH; varying vec3 w; varying vec4 m; ${SKY}\n${AIR}
      vec2 rip(vec2 p){ return texture2D(uRip, p).xy * 2. - 1.; }
      vec2 rings(vec2 p){ vec2 s = vec2(0.); for (int i = 0; i < 2; i++) { vec2 q = p * (1.6 + float(i)) + float(i) * 7.3, c = floor(q); float h = fract(sin(dot(c, vec2(127.1, 311.7)) + float(i)) * 43758.5), t = fract(uT * .9 + h); vec2 o = fract(q) - .5 - (vec2(fract(h * 17.), fract(h * 31.)) - .5) * .5; float d = length(o); s += o / max(d, .01) * sin((d - t * .45) * 60.) * smoothstep(.07, 0., abs(d - t * .45)) * (1. - t); } return s; }
      void main(){ vec3 ray = w - cameraPosition, v = -normalize(ray); float d = length(ray), deep = w.y - texture2D(uH, w.xz / ${W}. + ${(.5 / maps.texel).toFixed(8)}).r; if (deep < .0) discard;
        vec2 go = uWind.xy * uT; float calm = mix(.35, 1., uWind.z) * smoothstep(0., .8, deep); vec2 n = (rip(w.xz / 12. + go * .012) + rip(w.zx / 4.8 - go.yx * .03) * .8 + rip(w.xz / 1.9 + go * .07) * .45) * .075 * calm / (1. + d * .012); if (uRain > .02) n += rings(w.xz) * .22 * uRain / (1. + d * .05);
        vec3 N = normalize(vec3(n.x, 1., n.y)); float f = .02 + .98 * pow(1. - max(dot(N, v), 0.), 5.); vec3 R = reflect(-v, N); R.y = abs(R.y); vec3 far = skyAt(R, 1.5); vec2 q = m.xy / m.w + n * vec2(.55, .9); vec3 mir = mix(far, texture2D(uR, clamp(q, .003, .997)).rgb, uOn);
        vec3 through = exp(-deep / max(.25, v.y) * vec3(1.5, .62, .78)); float T = dot(through, vec3(.3, .5, .2)); vec3 body = vec3(.018, .034, .022) * (uSunCol * max(uSunDir.y, 0.) * 2.4 + skyAt(vec3(0., 1., 0.), 6.) * 1.2);
        vec3 c = body * (1. - T) * (1. - f) + mir * f; c += uSunCol * pow(max(dot(R, uSunDir), 0.), 500.) * 22. * (1. - uCloud.w); float a = 1. - (1. - f) * T; a *= smoothstep(0., .07, deep); c = mix(c, throughAir(c, ray, cameraPosition), 1.); gl_FragColor = vec4(c / max(a, .02) * a, a); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
  const list = ponds.map(p => { const g = new THREE.CircleGeometry(p.r * 1.35, 40); g.rotateX(-Math.PI / 2); const mesh = new THREE.Mesh(g, make()); mesh.position.y = p.y; mesh.renderOrder = 2; scene.add(mesh); return { mesh, x: p.x, z: p.z, p }; });
  const plane = new THREE.Plane(), q = new THREE.Vector4(), cp = new THREE.Vector4(), t = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3();
  let tick = 0;
  return { list, reflect(cam, rain, detail) {
    let best = null, bd = 150; for (const l of list) { const d = Math.hypot(near(l.x, cam.position.x) - cam.position.x, near(l.z, cam.position.z) - cam.position.z) - l.p.r; l.mesh.material.uniforms.uRain.value = rain; if (d < bd) { bd = d; best = l; } }
    for (const l of list) l.mesh.material.uniforms.uOn.value = l === best && detail ? Math.min(1, (150 - bd) / 40) : 0; if (!best || !detail) return;
    cam.getWorldDirection(dir); t.set(near(best.x, cam.position.x), 0, near(best.z, cam.position.z)).sub(cam.position).setY(0); if (bd > 12 && t.normalize().dot(dir) < .2) return; if (mobile && tick++ % 2) return;
    const h = best.p.y; mirror.position.copy(cam.position); mirror.position.y = 2 * h - cam.position.y; t.copy(cam.position).add(dir); t.y = 2 * h - t.y; up.set(0, 1, 0).applyQuaternion(cam.quaternion); up.y *= -1; mirror.up.copy(up); mirror.lookAt(t); mirror.updateMatrixWorld(); mirror.projectionMatrix.copy(cam.projectionMatrix);
    uM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    // Cut away everything below the surface by tilting the near plane on to it.
    plane.setFromNormalAndCoplanarPoint(up.set(0, 1, 0), t.set(0, h - .05, 0)).applyMatrix4(mirror.matrixWorldInverse); cp.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = mirror.projectionMatrix.elements; q.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    const auto = renderer.shadowMap.autoUpdate, was = hide().map(o => [o, o.visible]); for (const [o] of was) o.visible = false; for (const l of list) l.mesh.visible = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, mirror); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = auto; for (const [o, v] of was) o.visible = v; for (const l of list) l.mesh.visible = true;
  } };
}

export function buildFences(scene, trees) {
  const r = rng(15), mat = mossy('b_wood', .42), out = [], box = (w, h, l) => { const g = new THREE.BoxGeometry(w, h, l, 1, 1, 1), p = g.attributes.position, u = g.attributes.uv, o = r(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), long = l > h ? z : y, side = l > h ? y + x : x + z; u.setXY(i, side * 1.1 + o, long * .4 + o); p.setXYZ(i, x + (r() - .5) * .02, y + (r() - .5) * .03, z); } return g; };
  const starts = [[14, 16, .35], [-14, 24, -.25]]; for (let i = 0; i < 20; i++) starts.push([r() * W, r() * W, r() * 6.28]);
  for (const [sx, sz, sa] of starts) {
    let x = 0, z = 0, a = sa, prev = null; const bend = (r() - .5) * .09, parts = [], n = 12 + r() * 12 | 0;
    for (let i = 0; i < n; i++) {
      const X = sx + x, Z = sz + z, y = heightAt(X, Z), ok = pondAt(X, Z)[0] > 1.35 && trees.every(t => Math.hypot(near(t.x, X) - X, near(t.z, Z) - Z) > 1.8);
      if (ok) { const post = box(.15, 1.5 + r() * .15, .13); post.rotateZ((r() - .5) * .14); post.rotateX((r() - .5) * .12); post.translate(x, y + .48, z); parts.push(post);
        if (prev) for (const h of [.42, .98]) { if (r() < .07) continue; const A = new THREE.Vector3(prev[0], prev[1] + h + (r() - .5) * .1, prev[2]), B = new THREE.Vector3(x, y + h + (r() - .5) * .1, z), L = A.distanceTo(B), rail = box(.05, .13, L + .2); rail.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), B.clone().sub(A).normalize())); rail.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); parts.push(rail); } }
      prev = ok ? [x, y, z] : null; x += Math.sin(a) * 2.6; z += Math.cos(a) * 2.6; a += bend;
    }
    if (!parts.length) continue; const mesh = new THREE.Mesh(merge(parts), mat); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); out.push({ mesh, x: sx, z: sz });
  }
  return out;
}

/** The mossy bough the bird waits on. Its top is at the group's origin. */
export function buildBranch() {
  const r = rng(4), group = new THREE.Group(), path = [[.9, -1.3, -5.2], [.5, -.7, -3.4], [.1, -.3, -1.6], [0, -.13, 0], [-.07, -.1, 1], [.04, .03, 2.2], [.02, .3, 3.1]], curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p))), P = new THREE.Vector3(), B = new THREE.Vector3();
  const limb = new THREE.Mesh(merge([taperTube(path, .27, .045, 70, 18, .05, [1, .55]), taperTube([[-.03, -.11, .8], [-.3, .02, 1.3], [-.42, .28, 1.8], [-.6, .42, 2.3]], .045, .01, 14, 8, .05, [1, 1]), taperTube([[.02, -.1, 1.5], [.28, .06, 1.9], [.4, .1, 2.5]], .035, .008, 10, 7, .05, [1, 1])]), mossy('b_oak', .92)); limb.castShadow = limb.receiveShadow = true; group.add(limb);
  const rad = t => .27 + (.045 - .27) * t, moss = [], blade = (x, y, z, h, w, c) => { const a = r() * 6.28, q = new THREE.BufferGeometry(), dx = Math.cos(a) * w, dz = Math.sin(a) * w, lx = (r() - .5) * h, lz = (r() - .5) * h; q.setAttribute('position', new THREE.Float32BufferAttribute([x - dx, y, z - dz, x + dx, y, z + dz, x + lx, y + h, z + lz], 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute([lx * 4, 1, lz * 4, lx * 4, 1, lz * 4, lx * 4, 1, lz * 4], 3)); moss.push(tint(q, (X, Y, Z, k) => k.setRGB(...c).multiplyScalar(Y > y + .001 ? 1.5 : .45))); };
  for (let i = 0; i < 7000; i++) { const t = .05 + r() * .87; curve.getPointAt(t, P); const clump = Math.sin(t * 43) + Math.sin(t * 97 + 2) * .7; if (clump < r() * 1.5 - 1.1) continue; const a = (r() + r() - 1) * (1.15 + clump * .2), R = rad(t) * .97, v = .7 + r() * .7; blade(P.x + Math.sin(a) * R, P.y + Math.cos(a) * R - .006, P.z, .012 + r() * .03 * (1 + clump * .3), .0035, [.13 * v, .18 * v, .035]); }
  for (let i = 0; i < 20; i++) { curve.getPointAt(.35 + r() * .5, P); blade(P.x, P.y + .1, P.z, .08 + r() * .13, .004, [.2, .24, .08]); }
  const mm = new THREE.Mesh(merge(moss), nature(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { key: 'moss-hair', swap: [['#include <normal_fragment_begin>', LEAF_NORMAL]], end: GLOW(1.2) })); mm.receiveShadow = true; group.add(mm);
  // Living twigs at the tip, from the same scanned oak leaves as the trees.
  const cards = [], twig = (x, y, z, s, d, roll) => { const g = new THREE.PlaneGeometry(1, 1, 1, 3), u = g.attributes.uv, p = g.attributes.position, k = r() < .5 ? 0 : 1; for (let i = 0; i < p.count; i++) { const v = u.getY(i); p.setY(i, v); p.setZ(i, -v * v * .18); u.setXY(i, (k + u.getX(i)) / 4, .5 + Math.min(.996, v + .02) * .5); } g.scale(s, s, s); g.rotateY(roll); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.set(...d).normalize())); g.translate(x, y, z); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * .5, Math.abs(n.getY(i)) + .5, n.getZ(i) * .5); cards.push(tint(g, (X, Y, Z, c) => c.setScalar(.85 + r() * .2))); };
  for (const [x, y, z, s, d, t] of [[.02, .28, 3.05, .8, [0, .5, 1], 0], [.03, .2, 2.8, .7, [.7, .4, .6], 1], [0, .1, 2.5, .62, [-.8, .5, .5], 2], [-.6, .42, 2.28, .7, [-.5, .5, .8], .5], [-.5, .34, 2.05, .56, [-1, .1, .5], 1.4], [-.42, .26, 1.8, .5, [.1, 1, .5], 2.2], [.4, .1, 2.45, .7, [.5, .1, 1], .3], [.34, .08, 2.2, .55, [1, .5, .4], 1.8]]) { twig(x, y, z, s, d, t); twig(x, y, z, s * .8, [d[0] + .5, d[1] - .1, d[2] - .2], t + 1.3); }
  const lm = new THREE.Mesh(merge(cards), nature(new THREE.MeshLambertMaterial({ map: picture('twigs', true, false), vertexColors: true, alphaTest: .45, side: THREE.DoubleSide, alphaToCoverage: true }), { key: 'home-leaf', begin: '#include <begin_vertex>\ntransformed.y += sin(uT * 1.7 + position.x * 3. + position.z * 2.) * .03 * uWind.z * smoothstep(1.6, 3.5, position.z);', swap: [['#include <normal_fragment_begin>', LEAF_NORMAL]], end: GLOW(1.5) })); lm.castShadow = lm.receiveShadow = true; group.add(lm);
  return group;
}

/** Leaves that come loose in the woods and spin down on the wind. */
export function buildDrift(scene, mobile) {
  const n = mobile ? 90 : 220, r = rng(6), g = new THREE.InstancedBufferGeometry(), seed = new Float32Array(n * 4); for (let i = 0; i < seed.length; i++) seed[i] = r();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.5, .28, .03, -.1, -.28, .03, -.1, 0, 0, .5], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, nature(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { key: 'drift', uniforms: { uF: { value: maps.surface } }, vHead: 'attribute vec4 seed; uniform sampler2D uF; varying vec3 vC;', begin: `vec3 box = vec3(48., 22., 48.), p = seed.xyz * box; p.y -= uT * (.7 + seed.w * .6); p.xz += uWind.xy * uT * (.9 + seed.w) + vec2(sin(uT * .9 + seed.x * 40.), cos(uT * .7 + seed.y * 40.)) * .9; p = mod(p - cameraPosition, box) - box * .5 + cameraPosition; vec4 s = texture2D(uF, p.xz / ${W}.);
    float a = uT * (1.5 + seed.w * 2.) + seed.x * 40., b = sin(uT * 1.8 + seed.y * 30.) * 1.1; vec3 q = position * .15 * smoothstep(.1, .3, s.r + (1. - s.a) * .6) * (.7 + seed.w * .6); q = vec3(q.x * cos(b) - q.y * sin(b), q.x * sin(b) + q.y * cos(b), q.z); q.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * q.xz; vec3 transformed = p + q; vC = mix(vec3(.30, .17, .05), vec3(.22, .25, .05), fract(seed.w * 7.));`, fHead: 'varying vec3 vC;', swap: [['#include <color_fragment>', 'diffuseColor.rgb = vC;']], end: GLOW(1.2) })); m.frustumCulled = false; scene.add(m); return m;
}

/* ---------- Wings in the air ---------- */

function flapper(scene, outline, rate, lift, count, mat) {
  const pos = [], col = [], idx = [];
  for (const side of [-1, 1]) for (const [pts, colour, edge] of outline) {
    const q = pos.length / 3, a = C(colour), b = C(edge);
    pts.forEach(([x, z], i) => { pos.push(x * side, 0, z); const c = i ? b : a; col.push(c.r, c.g, c.b); if (i > 1) idx.push(q, q + i - 1, q + i); });
  }
  const body = tint(new THREE.SphereGeometry(1, 6, 5).scale(.05, .05, .3), '#3a2c2a'), g0 = new THREE.BufferGeometry();
  g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g0.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g0.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g0.setIndex(idx);
  nature(mat, { key: 'flap' + rate, begin: `#include <begin_vertex>
      { float k = float(gl_InstanceID), a = sin(uT * (${rate.toFixed(1)} + mod(k, 5.) * .5) + k * 1.9) * ${lift.toFixed(2)} + .22, x = abs(position.x); if (x > .051) { transformed.x = position.x * cos(a); transformed.y += x * sin(a); } }` });
  const m = new THREE.InstancedMesh(merge([g0, body]), mat, count); m.frustumCulled = false; for (let i = 0; i < count; i++) m.setColorAt(i, C('#fff')); scene.add(m); return m;
}

export function buildButterflies(scene) {
  const n = 16, r = rng(8), tone = ['#e0b23a', '#c9692a', '#7d97c4', '#e8e2cf', '#b5532a', '#d9d08a'], o = new THREE.Object3D(), list = [];
  const upper = [[0, .05], [.18, .42], [.5, .52], [.62, .36], [.5, .08], [.2, -.02]], lower = [[0, 0], [.34, .02], [.48, -.16], [.38, -.38], [.16, -.34]];
  const m = flapper(scene, [[upper, '#ffffff', '#4a3a30'], [lower, '#ffffff', '#6b5748']], 11, 1.05, n, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  for (let i = 0; i < n; i++) { m.setColorAt(i, C(tone[i % tone.length])); list.push({ x: (r() - .5) * 60, z: (r() - .5) * 60, a: r() * 6.28, p: r() * 20, h: 1.2 + r() * 2.6, s: .26 + r() * .16 }); }
  return (b, dx, dz, dt) => {
    list.forEach((f, i) => {
      f.a += Math.sin(time.value * .9 + f.p) * dt * 1.8; f.x = near(f.x + Math.sin(f.a) * dt * 1.7, b.x); f.z = near(f.z + Math.cos(f.a) * dt * 1.7, b.z);
      const ax = f.x - b.x, az = f.z - b.z;
      if (ax * ax + az * az > 58 * 58 || ax * dx + az * dz < -14) { const k = 30 + Math.random() * 24, s = (Math.random() - .5) * 44; f.x = b.x + dx * k + dz * s; f.z = b.z + dz * k - dx * s; }
      const t = time.value * 1.6 + f.p; o.position.set(f.x, surfaceAt(f.x, f.z) + f.h + Math.sin(t) * .5 + Math.sin(t * 2.7) * .18, f.z); o.rotation.set(-.35, f.a, 0); o.scale.setScalar(f.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  };
}

export function buildFlocks(scene) {
  const m = flapper(scene, [[[[0, .2], [.5, .32], [1.35, .05], [1.9, -.3], [1.2, -.18], [.5, -.2], [0, -.25]], '#2c2e33', '#1c1d21']], 5, .5, 21, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), o = new THREE.Object3D();
  return cam => {
    for (let i = 0; i < 21; i++) {
      const k = i / 7 | 0, j = i % 7, row = (j + 1) >> 1, side = j % 2 ? 1 : -1, t = time.value * (.022 + k * .006) + k * 2.2, R = 150 + k * 45, x = Math.cos(t) * R, z = Math.sin(t) * R, a = -t;
      const fx = Math.sin(a), fz = Math.cos(a);
      o.position.set(cam.x + x - fx * row * 4.5 + fz * side * row * 3.6, 52 + k * 15 + Math.sin(time.value * .7 + i) * .8, cam.z + z - fz * row * 4.5 - fx * side * row * 3.6); o.rotation.set(0, a, 0); o.scale.setScalar(.8); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}
