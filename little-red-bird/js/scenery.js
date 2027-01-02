// Sky, sunshine, clouds, far hills, water, fences, the branch on the title screen, butterflies and distant birds.
import * as THREE from '../vendor/three.module.min.js';
import { C, rng, tint, merge, taperTube, time } from './geo.js';
import { W, near, heightAt, pondAt, ponds, surfaceAt } from './terrain.js';

export const SUN = new THREE.Vector3(-.55, .72, .42).normalize();
const HAZE = C('#d3ebf0'), MID = C('#7cc6f2'), TOP = C('#3b97e2');
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

export function buildSky(scene) {
  scene.fog = new THREE.Fog(HAZE, 70, 345);
  const group = new THREE.Group(); scene.add(group);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uS: { value: SUN }, a: { value: HAZE }, b: { value: MID }, c: { value: TOP } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uS, a, b, c; varying vec3 d; void main(){ vec3 v = normalize(d); float h = max(v.y, 0.), s = max(dot(v, uS), 0.);
      vec3 k = mix(a, b, smoothstep(0., .28, h)); k = mix(k, c, smoothstep(.2, .85, h));
      k += vec3(1., .82, .5) * (pow(s, 6.) * .16 + pow(s, 60.) * .3 + smoothstep(.9975, .9988, s) * 1.2);
      gl_FragColor = vec4(k, 1.); ${OUT} }` }));
  dome.renderOrder = -10; group.add(dome);

  // Soft painted clouds: overlapping puffs, lit from above.
  const r = rng(9), cloudTex = [0, 1, 2].map(() => {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d'), puffs = [];
    for (let i = 0; i < 46; i++) { const t = r() * 2 - 1, hump = 1 - t * t; puffs.push([256 + t * 185, 185 - r() * hump * 95, 20 + hump * 34 * (.6 + r() * .6)]); }
    puffs.sort((a, b) => a[1] - b[1]);
    for (const [x, y, s] of puffs) {
      const shade = Math.min(1, Math.max(0, (y - 95) / 100)), q = g.createRadialGradient(x - s * .2, y - s * .3, s * .1, x, y, s);
      const top = `${255 - shade * 22 | 0},${255 - shade * 12 | 0},${255 - shade * 2 | 0}`, low = `${244 - shade * 42 | 0},${248 - shade * 28 | 0},${255 - shade * 8 | 0}`;
      q.addColorStop(0, `rgba(${top},.95)`); q.addColorStop(.6, `rgba(${low},.62)`); q.addColorStop(1, `rgba(${low},0)`); g.fillStyle = q; g.fillRect(0, 0, 512, 256);
    }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  });
  const clouds = [], plane = new THREE.PlaneGeometry(2, 1);
  for (let i = 0; i < 15; i++) {
    const m = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: cloudTex[i % 3], transparent: true, depthWrite: false, fog: false, toneMapped: false, opacity: .95 }));
    m.scale.setScalar(130 + r() * 150); m.userData = { a: i / 15 * 6.283 + r() * .3, y: 190 + (i % 3) * 130 + r() * 70, v: .0012 + r() * .0015 }; m.renderOrder = -8; group.add(m); clouds.push(m);
  }

  // Three rows of hazy hills with tiny woods on their tops.
  [[1040, 92, '#a9cfe0', 3], [860, 60, '#a5d0bb', 5], [690, 33, '#9ccb94', 8]].forEach(([rad, h, colour, f], k) => {
    const pos = [], col = [], idx = [], n = 360, c = C(colour), z = C(HAZE);
    for (let i = 0; i <= n; i++) {
      const a = i / n * 6.28318, y = h * (.72 + .3 * Math.sin(a * f + k) + .2 * Math.sin(a * (f * 2 + 1) + k * 2)) + (k ? (Math.sin(a * 97) * Math.sin(a * 13 + k) > .35 ? 4 : 0) + Math.sin(a * 180) * 1.2 : 0);
      pos.push(Math.cos(a) * rad, -60, Math.sin(a) * rad, Math.cos(a) * rad, Math.max(6, y), Math.sin(a) * rad); col.push(z.r, z.g, z.b, c.r, c.g, c.b);
      if (i < n) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = -7 + k; m.frustumCulled = false; group.add(m);
  });

  const bow = new THREE.Mesh(new THREE.RingGeometry(330, 392, 80, 1, 0, Math.PI), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { o: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float o; varying vec2 p; void main(){ float t = (length(p) - 330.) / 62.;
      vec3 c = .5 + .5 * cos(6.283 * (vec3(0., .33, .67) + (1. - t) * .78)); float a = smoothstep(0., .18, t) * smoothstep(1., .82, t) * smoothstep(0., 130., p.y);
      gl_FragColor = vec4(mix(c, vec3(1.), .18), a * o * .55); ${OUT} }` }));
  bow.renderOrder = -3; bow.visible = false; group.add(bow);
  let bowLeft = 0;

  return {
    rainbow(yaw) { bowLeft = 26; bow.position.set(Math.sin(yaw) * 800, -20, Math.cos(yaw) * 800); bow.rotation.y = yaw + Math.PI; },
    update(cam, dt) {
      group.position.set(cam.x, 0, cam.z);
      for (const c of clouds) { const u = c.userData; u.a += u.v * dt; c.position.set(Math.cos(u.a) * 1090, u.y, Math.sin(u.a) * 1090); c.lookAt(cam.x, cam.y, cam.z); }
      bowLeft = Math.max(0, bowLeft - dt); bow.visible = bowLeft > 0; bow.material.uniforms.o.value = Math.min(1, bowLeft / 5, (26 - bowLeft) / 3);
    },
  };
}

export function buildSun(scene, mobile) {
  scene.add(new THREE.HemisphereLight('#e6f2ff', '#a9bd80', 2.15));
  const sun = new THREE.DirectionalLight('#fff0d2', 2.5), size = mobile ? 1024 : 2048, half = 46, s = sun.shadow;
  sun.castShadow = true; s.mapSize.set(size, size); Object.assign(s.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 190 }); s.bias = -.0006; s.normalBias = .06; s.radius = 3;
  scene.add(sun, sun.target);
  const inv = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(SUN, new THREE.Vector3(), new THREE.Vector3(0, 1, 0))), back = inv.clone().invert(), step = half * 2 / size, p = new THREE.Vector3();
  // The shadow area follows the bird in whole-pixel steps, so that shadows do not shimmer.
  return (x, y, z) => {
    p.set(x, y, z).applyQuaternion(back); p.x = Math.round(p.x / step) * step; p.y = Math.round(p.y / step) * step; p.applyQuaternion(inv);
    sun.target.position.copy(p); sun.position.copy(p).addScaledVector(SUN, 95);
  };
}

export function buildWater(scene) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: time, uS: { value: SUN }, haze: { value: HAZE }, sky: { value: C('#86c9f0') }, deep: { value: C('#2f8fa5') } },
    vertexShader: 'varying vec3 w; varying vec2 u; void main(){ u = uv * 2. - 1.; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform float uT; uniform vec3 uS, haze, sky, deep; varying vec3 w; varying vec2 u;
      void main(){ vec3 v = normalize(cameraPosition - w); vec2 p = w.xz; float d = distance(cameraPosition, w), calm = 1. / (1. + d * .03);
      vec2 n = vec2(sin(p.x * 1.3 + uT * 1.1 + sin(p.y * .9)) + .6 * sin(p.x * 2.9 - p.y * 1.7 + uT * 1.9), sin(p.y * 1.5 - uT * .9 + sin(p.x * 1.1)) + .6 * sin(p.y * 3.1 + p.x * 1.9 - uT * 1.6)) * .045 * calm;
      vec3 N = normalize(vec3(n.x, 1., n.y)); float f = .18 + .82 * pow(1. - max(dot(N, v), 0.), 3.);
      vec3 R = reflect(-v, N); vec3 c = mix(deep, mix(haze, sky, smoothstep(.0, .5, R.y)), f);
      c += vec3(1., .93, .75) * pow(max(dot(R, uS), 0.), 220.) * 1.6; c += .05 * smoothstep(.07, .09, n.x + n.y);
      c = mix(c, haze, smoothstep(70., 345., d)); gl_FragColor = vec4(c, mix(.8, .97, f)); ${OUT} }` });
  return ponds.map(p => {
    const g = new THREE.CircleGeometry(p.r * 1.3, 48); g.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(g, mat); mesh.position.y = p.y; scene.add(mesh); return { mesh, x: p.x, z: p.z };
  });
}

export function buildFences(scene, trees) {
  const r = rng(15), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), out = [];
  const wood = (x, y, z, c) => c.set('#a97c50').lerp(C('#d5ab78'), .5 + .5 * Math.sin(x * 9 + y * 15 + z * 7));
  const starts = [[14, 16, .35], [-14, 24, -.25]];
  for (let i = 0; i < 15; i++) starts.push([r() * W, r() * W, r() * 6.28]);
  for (const [sx, sz, sa] of starts) {
    let x = 0, z = 0, a = sa; const bend = (r() - .5) * .09, parts = [], n = 12 + r() * 12 | 0; let prev = null;
    for (let i = 0; i < n; i++) {
      const X = sx + x, Z = sz + z, y = heightAt(X, Z);
      const ok = pondAt(X, Z)[0] > 1.3 && trees.every(t => Math.hypot(near(t.x, X) - X, near(t.z, Z) - Z) > 1.8);
      if (ok) {
        const post = new THREE.CylinderGeometry(.11, .14, 1.75, 7); post.rotateZ((r() - .5) * .07); post.translate(x, y + .6, z); parts.push(tint(post, wood));
        const cap = new THREE.ConeGeometry(.13, .12, 7); cap.translate(x, y + 1.53, z); parts.push(tint(cap, '#dcb583'));
        if (prev) for (const h of [.5, 1.12]) {
          const A = new THREE.Vector3(prev[0], prev[1] + h + (r() - .5) * .08, prev[2]), B = new THREE.Vector3(x, y + h + (r() - .5) * .08, z), L = A.distanceTo(B);
          const rail = new THREE.BoxGeometry(.075, .17, L + .25); rail.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), B.clone().sub(A).normalize())); rail.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); parts.push(tint(rail, wood));
        }
      }
      prev = ok ? [x, y, z] : null; x += Math.sin(a) * 2.6; z += Math.cos(a) * 2.6; a += bend;
    }
    if (!parts.length) continue;
    const mesh = new THREE.Mesh(merge(parts), mat); mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); out.push({ mesh, x: sx, z: sz });
  }
  return out;
}

/** The mossy branch the bird waits on. Its top is at the group's origin. */
export function buildBranch() {
  const r = rng(4), parts = [], path = [[1.3, -.9, -6.4], [.7, -.45, -4], [.12, -.3, -1.8], [0, -.2, 0], [-.12, -.16, 1.5], [.05, .05, 3]];
  const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p))), P = new THREE.Vector3();
  parts.push(tint(taperTube(path, .34, .1, 40, 12, .06), (x, y, z, c) => c.set('#5a4030').lerp(C('#8a684e'), .5 + .5 * Math.sin(z * 8 + Math.sin(x * 30 + y * 22) * 2))));
  parts.push(tint(taperTube([[-.08, -.15, 1.2], [-.5, .05, 1.8], [-.75, .35, 2.3]], .07, .025, 8, 6), '#7a5b44'));
  const blade = (x, y, z, h, w, colour) => {
    const a = r() * 6.28, q = new THREE.BufferGeometry(), dx = Math.cos(a) * w, dz = Math.sin(a) * w, lx = (r() - .5) * h, lz = (r() - .5) * h;
    q.setAttribute('position', new THREE.Float32BufferAttribute([x - dx, y, z - dz, x + dx, y, z + dz, x + lx, y + h, z + lz], 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); parts.push(tint(q, colour));
  };
  for (let i = 0; i < 2600; i++) {
    const t = .08 + r() * .88; curve.getPointAt(t, P); const rad = (.34 - .24 * t) * .97, a = (r() - .5) * (1.5 + Math.sin(t * 31) * .9);
    blade(P.x + Math.sin(a) * rad, P.y + Math.cos(a) * rad - .01, P.z, .04 + r() * .075, .012, C('#4f8f22').lerp(C('#b4de4c'), r()));
  }
  for (let i = 0; i < 16; i++) { curve.getPointAt(.5 + r() * .45, P); blade(P.x, P.y + .1, P.z, .25 + r() * .3, .014, '#9fd04c'); }
  const leaf = (x, y, z, s, yaw, tip) => { const g = new THREE.SphereGeometry(1, 8, 6); g.scale(.16 * s, .018, .3 * s); g.translate(0, 0, .3 * s); g.rotateX(tip); g.rotateY(yaw); g.translate(x, y, z); parts.push(tint(g, C('#4f9f38').lerp(C('#a5d650'), r()))); };
  for (let i = 0; i < 7; i++) leaf(-.72 + i * .02, .32 - i * .05, 2.28 - i * .09, .9, i * 2.3, -.3 + r() * .5);
  for (let i = 0; i < 9; i++) leaf(.05 - i * .012, .05 - i * .022, 3 - i * .13, 1, i * 2.1, -.3 + r() * .6);
  for (let i = 0; i < 3; i++) for (let k = 0; k < 5; k++) { const g = new THREE.SphereGeometry(.07, 7, 5), a = k * 1.2566; g.scale(1, .45, 1); g.translate(Math.cos(a) * .09 - .1 * i, .17 - i * .08, Math.sin(a) * .09 + 2.75 - i * .42); parts.push(tint(g, '#ffd9e6')); if (!k) { const h = new THREE.SphereGeometry(.045, 6, 5); h.translate(-.1 * i, .2 - i * .08, 2.75 - i * .42); parts.push(tint(h, '#ffc93c')); } }
  const m = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; return m;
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
  mat.onBeforeCompile = s => {
    s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float k = float(gl_InstanceID), a = sin(uT * (${rate.toFixed(1)} + mod(k, 5.) * .5) + k * 1.9) * ${lift.toFixed(2)} + .22, x = abs(position.x);
      if (x > .051) { transformed.x = position.x * cos(a); transformed.y += x * sin(a); } }`);
  };
  mat.customProgramCacheKey = () => 'flap' + rate;
  const m = new THREE.InstancedMesh(merge([g0, body]), mat, count); m.frustumCulled = false; for (let i = 0; i < count; i++) m.setColorAt(i, C('#fff')); scene.add(m); return m;
}

export function buildButterflies(scene) {
  const n = 26, r = rng(8), tone = ['#ffd84d', '#ff9a4d', '#8ec5ff', '#ffffff', '#ff9fc6', '#c9a4ff'], o = new THREE.Object3D(), list = [];
  const upper = [[0, .05], [.18, .42], [.5, .52], [.62, .36], [.5, .08], [.2, -.02]], lower = [[0, 0], [.34, .02], [.48, -.16], [.38, -.38], [.16, -.34]];
  const m = flapper(scene, [[upper, '#ffffff', '#c98f86'], [lower, '#ffffff', '#dcaaa0']], 11, 1.05, n, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  for (let i = 0; i < n; i++) { m.setColorAt(i, C(tone[i % tone.length])); list.push({ x: (r() - .5) * 60, z: (r() - .5) * 60, a: r() * 6.28, p: r() * 20, h: 1.2 + r() * 2.6, s: .6 + r() * .4 }); }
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
  const m = flapper(scene, [[[[0, .2], [.5, .32], [1.35, .05], [1.9, -.3], [1.2, -.18], [.5, -.2], [0, -.25]], '#5b6a80', '#46546a']], 5, .5, 21, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })), o = new THREE.Object3D();
  return cam => {
    for (let i = 0; i < 21; i++) {
      const k = i / 7 | 0, j = i % 7, row = (j + 1) >> 1, side = j % 2 ? 1 : -1, t = time.value * (.022 + k * .006) + k * 2.2, R = 150 + k * 45, x = Math.cos(t) * R, z = Math.sin(t) * R, a = -t;
      const fx = Math.sin(a), fz = Math.cos(a);
      o.position.set(cam.x + x - fx * row * 4.5 + fz * side * row * 3.6, 52 + k * 15 + Math.sin(time.value * .7 + i) * .8, cam.z + z - fz * row * 4.5 - fx * side * row * 3.6); o.rotation.set(0, a, 0); o.scale.setScalar(1.5); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  };
}
