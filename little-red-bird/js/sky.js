// The sky: sunlight scattered through real air, and clouds with depth. It is painted into a picture a strip at a time, and that picture
// also colours the mist and the water, so everything agrees. Also the sun, the time of day, the weather, far hills, rain and rainbow.
import * as THREE from '../vendor/three.module.min.js';
import { U, SKY, time } from './nature.js';
import { rng } from './geo.js';

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
const lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

/** A block of billowing noise that repeats: soft shapes in red, cauliflower shapes in green. */
function billows(n) {
  const r = rng(91), out = new Uint8Array(n * n * n * 2), worley = f => {
    const p = Float32Array.from({ length: f * f * f * 3 }, r);
    return (x, y, z) => { x *= f; y *= f; z *= f; const i = x | 0, j = y | 0, k = z | 0; let m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const q = (((k + c + f) % f) * f * f + ((j + b + f) % f) * f + (i + a + f) % f) * 3, dx = i + a + p[q] - x, dy = j + b + p[q + 1] - y, dz = k + c + p[q + 2] - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } return 1 - Math.sqrt(m); };
  }, value = f => { const p = Float32Array.from({ length: f * f * f }, r), s = t => t * t * (3 - 2 * t); return (x, y, z) => { x *= f; y *= f; z *= f; const i = x | 0, j = y | 0, k = z | 0, a = s(x - i), b = s(y - j), c = s(z - k), g = (u, v, w) => p[((k + w) % f) * f * f + ((j + v) % f) * f + (i + u) % f]; return lerp(lerp(lerp(g(0, 0, 0), g(1, 0, 0), a), lerp(g(0, 1, 0), g(1, 1, 0), a), b), lerp(lerp(g(0, 0, 1), g(1, 0, 1), a), lerp(g(0, 1, 1), g(1, 1, 1), a), b), c); }; };
  const v1 = value(4), v2 = value(8), v3 = value(16), w1 = worley(4), w2 = worley(8), w3 = worley(14);
  for (let k = 0, q = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n, z = k / n, w = w1(x, y, z) * .6 + w2(x, y, z) * .28 + w3(x, y, z) * .12; out[q++] = 255 * Math.min(1, Math.max(0, (v1(x, y, z) * .55 + v2(x, y, z) * .3 + v3(x, y, z) * .15) * .62 + w * .42)); out[q++] = 255 * Math.min(1, Math.max(0, w * 1.15)); }
  const t = new THREE.Data3DTexture(out, n, n, n); t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  const flat = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) flat.fill(out[i * 2], i * 4, i * 4 + 4);
  const s = new THREE.DataTexture(flat, n, n); s.wrapS = s.wrapT = THREE.RepeatWrapping; s.minFilter = s.magFilter = THREE.LinearFilter; s.needsUpdate = true; return [t, s];
}

const PAINT = `precision highp float; precision highp sampler3D; varying vec2 vUv; uniform vec3 uSun; uniform sampler3D uN; uniform vec3 uGo; uniform float uCover, uDark, uHaze; 
const vec3 RAY = vec3(5.8, 13.5, 33.1) * 1e-3, OZ = vec3(.65, 1.88, .085) * 1e-3; const float R0 = 6371., R1 = 6461.;
float far(vec3 p, vec3 d, float r){ float b = dot(p, d); return -b + sqrt(max(0., b * b - dot(p, p) + r * r)); }
vec3 thick(float h){ return RAY * exp(-h / 8.) + 4.4e-3 * uHaze * exp(-h / 1.2) + OZ * max(0., 1. - abs(h - 25.) / 15.); }
vec3 toSun(vec3 p){ float L = far(p, uSun, R1) / 6.; vec3 s = vec3(0.); for (int i = 0; i < 6; i++) s += thick(max(0., length(p + uSun * (float(i) + .5) * L) - R0)) * L; float b = dot(p, uSun); float under = b < 0. ? length(p - uSun * b) - R0 : 1.; return exp(-s) * smoothstep(-22., 6., under); }
float dens(vec3 p, float fine){ float y = (p.y - 1.3) / 1.35; if (y < 0. || y > 1.) return 0.; vec3 q = p * .115 + uGo; vec2 n = textureLod(uN, q, 0.).rg; float big = textureLod(uN, vec3(q.x * .31, .3, q.z * .31), 0.).r;
  float c = n.r * .62 + big * .55 - (.75 - uCover * .42); c -= (1. - smoothstep(0., .12, y)) * .25 + smoothstep(.35, 1., y) * .32; if (fine > 0.) c -= (1. - textureLod(uN, q * 4.3 + vec3(0., uGo.x * 2., 0.), 0.).g) * .17; return clamp(c * 4.2, 0., 1.); }
float hg(float c, float g){ return (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5) * .0796; }
void main(){ float a = (vUv.x - .5) * 6.2831853, y = vUv.y * vUv.y; vec3 d = vec3(cos(a) * sqrt(1. - y * y), y, sin(a) * sqrt(1. - y * y)), o = vec3(0., R0 + .3, 0.);
  float mu = dot(d, uSun), L = min(far(o, d, R1), 620.); vec3 sum = vec3(0.), od = vec3(0.); float pr = .0597 * (1. + mu * mu), pm = mix(hg(mu, .76), hg(mu, .2), .35), t0 = 0.;
  for (int i = 0; i < 14; i++){ float t1 = L * pow((float(i) + 1.) / 14., 2.), dt = t1 - t0; vec3 p = o + d * (t0 + dt * .5); float h = max(0., length(p) - R0); vec3 k = thick(h) * dt; vec3 s = toSun(p), T = exp(-(od + k * .5)); vec3 ms = vec3(.16, .2, .25) * smoothstep(-.16, .3, uSun.y) * .5;
    sum += T * ((s * pr + ms * .08) * RAY * exp(-h / 8.) + (s * pm + ms * .06) * 4e-3 * uHaze * exp(-h / 1.2)) * dt; od += k; t0 = t1; }
  vec3 sky = sum * 21. + vec3(.010, .016, .032); sky = mix(sky, vec3(dot(sky, vec3(.3, .5, .2))) * vec3(.92, .97, 1.05), uDark * .75) * (1. - uDark * .25);
  vec3 sunL = toSun(o + vec3(0., 2., 0.)) * 21., amb = mix(vec3(.30, .42, .62) * smoothstep(-.14, .35, uSun.y) * 1.5 + vec3(.03, .035, .06), vec3(.42, .46, .5) * smoothstep(-.14, .3, uSun.y) * .9, uDark);
  float T = 1.; vec3 C = vec3(0.); float yy = max(d.y, .012);
  float wisp = textureLod(uN, vec3(d.x, 0., d.z) / (yy + .12) * vec3(.16, 1., .55) + uGo * .6, 0.).r * textureLod(uN, vec3(d.x, .4, d.z) / (yy + .12) * vec3(1.1, 1., 3.1) + uGo, 0.).r; sky += sunL * (.02 + .09 * hg(mu, .55)) * smoothstep(.27, .5, wisp) * smoothstep(.02, .2, d.y) * (1. - uDark);
  if (d.y > .012) { float s0 = 1.3 / yy, s1 = min(2.65 / yy, s0 + 9.), st = (s1 - s0) / float(STEPS), j = fract(sin(dot(gl_FragCoord.xy, vec2(12.98, 78.23))) * 43758.5); float ph = mix(hg(mu, .78), hg(mu, -.15), .45) + .035;
    for (int i = 0; i < STEPS; i++){ vec3 p = d * (s0 + (float(i) + j) * st); float n = dens(p, 1.); if (n > .005){ float sh = 0.; for (int q = 1; q < 5; q++) sh += dens(p + uSun * float(q * q) * .045, 0.) * float(q * 2 - 1) * .045; 
        float lit = exp(-sh * 17.) * .75 + exp(-sh * 3.6) * .25, h = (p.y - 1.3) / 1.35; vec3 c = sunL * lit * ph * (1. - exp(-n * 7.)) * 2.1 * (1. - uDark * .7) + amb * (.34 + .66 * h) * (1. - uDark * .35); float k = exp(-n * st * 11.); C += T * (1. - k) * c; T *= k; if (T < .02) break; } }
    float fade = exp(-s0 * .035) * smoothstep(.012, .06, d.y); C *= fade; T = mix(1., T, fade); }
  gl_FragColor = vec4(min(sky * T + C, vec3(30.)), T); }`;

export const SUN = U.uSunDir.value;
/** Sunlight left after crossing the air, for a height in radians. */
function sunlight(el, out) { const s = Math.max(.01, Math.sin(el)), m = 1 / (s + .15 * Math.max(.5, el * 57.3 + 3.885) ** -1.253), up = smooth(-.045, .05, el); return out.setRGB(Math.exp(-.082 * m) * up, Math.exp(-.155 * m) * up, Math.exp(-.33 * m) * up); }

export function buildSky(scene, renderer, mobile) {
  const [noise, shade] = billows(64); U.uShadeMap.value = shade; scene.fog = new THREE.Fog('#fff', 1, 2);
  const SW = mobile ? 768 : 1024, SH = mobile ? 256 : 384, PARTS = mobile ? 16 : 12;
  const sheets = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(SW, SH, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }));
  const go = new THREE.Vector3(.2, .1, .4), paint = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, defines: { STEPS: mobile ? 20 : 34 }, uniforms: { uSun: { value: SUN.clone() }, uN: { value: noise }, uGo: { value: go.clone() }, uCover: { value: .4 }, uDark: { value: 0 }, uHaze: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: PAINT });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), paint), flat = new THREE.Camera(); quad.frustumCulled = false; let part = -1, ready = false;
  const weather = { cover: .36, dark: 0, rain: 0, wet: 0, haze: 1, p: .165, clock: 0, change: true }, sunCol = new THREE.Color();

  const group = new THREE.Group(); scene.add(group);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1200, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSkyA: U.uSkyA, uSkyB: U.uSkyB, uMix: U.uMix, uS: { value: SUN }, uC: { value: sunCol } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 d; uniform vec3 uS, uC; ${SKY} void main(){ vec3 v = normalize(d); vec2 u = vec2(atan(v.z, v.x) * .15915494 + .5, sqrt(max(v.y, .0))); vec4 s = mix(textureLod(uSkyA, u, 0.), textureLod(uSkyB, u, 0.), uMix); float m = max(dot(v, uS), 0.);
      vec3 c = s.rgb + uC * s.a * s.a * (smoothstep(.99988, .99994, m) * 60. + pow(m, 900.) * 1.6 + pow(m, 90.) * .16); c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .006; gl_FragColor = vec4(c, 1.); ${OUT} }` })); dome.renderOrder = -10; dome.frustumCulled = false; group.add(dome);

  // Wooded hills beyond the edge of the land, fading into the air.
  const r = rng(19), hill = (rad, high, f, air, seed) => {
    const n = 1500, pos = [], nor = [], idx = [], up = a => high * (.62 + .26 * Math.sin(a * f + seed) + .17 * Math.sin(a * (f * 2 + 1) + seed * 2.3) + .07 * Math.sin(a * (f * 5 + 2) + seed * 5)); let w = 0;
    for (let i = 0; i <= n; i++) { const a = i / n * 6.28318, h = up(i === n ? 0 : a); w = i === n ? 0 : w * .45 + (r() - .5) * 2.6; for (const [y, t] of [[-70, 0], [h * .5, .5], [Math.max(5, h) + w, 1]]) { const q = rad + (1 - t) * -90; pos.push(Math.cos(a) * q, y, Math.sin(a) * q); const s = (up(a + .01) - h) * .5; nor.push(-Math.cos(a) * .6 + Math.sin(a) * s * .3, .8, -Math.sin(a) * .6 - Math.cos(a) * s * .3); } if (i < n) for (let k = 0; k < 2; k++) { const q = i * 3 + k; idx.push(q, q + 1, q + 3, q + 3, q + 1, q + 4); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uIn: { value: air }, uC: { value: sunCol }, uAmb: { value: hemi.color } },
      vertexShader: 'varying vec3 n, p; varying vec3 r; void main(){ n = normal; p = position; vec4 w = modelMatrix * vec4(position, 1.); r = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 n, p, r; uniform vec3 uC, uSunDir, uAmb; uniform vec4 uAir; uniform float uIn; uniform sampler2D uShadeMap; ${SKY} void main(){ vec2 q = vec2(atan(p.z, p.x) * 30., p.y * .09); float t = texture2D(uShadeMap, q * .9).r * .6 + texture2D(uShadeMap, q * 3.7).r * .5, f = smoothstep(.42, .6, texture2D(uShadeMap, q * .13).r);
        vec3 c = mix(vec3(.035, .06, .02), vec3(.12, .16, .05), f) * (.45 + t); c *= uC * 1.1 * max(.12, dot(normalize(n), uSunDir)) + uAmb * .5; vec3 d = normalize(r); gl_FragColor = vec4(mix(c, skyAt(vec3(d.x, max(d.y, 0.) + .03, d.z), 4.) * uAir.w, min(.97, uIn + uAir.x * 40. + smoothstep(30., -12., p.y) * .5)), 1.); ${OUT} }` })); m.frustumCulled = false; group.add(m); return m; };
  const hemi = new THREE.HemisphereLight('#bcd4f2', '#4a4a30', 1), sun = new THREE.DirectionalLight('#fff', 3), size = mobile ? 1024 : 2048, half = mobile ? 44 : 60, sh = sun.shadow; scene.add(hemi, sun, sun.target);
  [[1050, 120, 3, .8, 1], [840, 72, 5, .64, 3], [660, 40, 7, .46, 6]].forEach((a, i) => { hill(...a).renderOrder = -7 + i; });
  sun.castShadow = true; sh.mapSize.set(size, size); Object.assign(sh.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 260 }); sh.bias = -.0007; sh.normalBias = .09; sh.radius = 2.4;

  const bow = new THREE.Mesh(new THREE.RingGeometry(330, 392, 80, 1, 0, Math.PI), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float o; varying vec2 p; void main(){ float t = (length(p) - 330.) / 62.; vec3 c = clamp(vec3(1.5 - abs(t - 1.) * 3.2, 1.25 - abs(t - .52) * 3.4, 1.3 - abs(t - .12) * 3.4), 0., 1.); gl_FragColor = vec4(c * smoothstep(0., .2, t) * smoothstep(1., .8, t) * smoothstep(0., 150., p.y) * o * .3, 1.); }' })); bow.renderOrder = -3; bow.visible = false; group.add(bow); let bowLeft = 0;
  const showBow = yaw => { bowLeft = 30; bow.position.set(Math.sin(yaw) * 800, -40, Math.cos(yaw) * 800); bow.rotation.y = yaw + Math.PI; };

  // Rain: fine streaks in a box that travels with the camera.
  const drops = mobile ? 900 : 1800, rg = new THREE.InstancedBufferGeometry(), seeds = new Float32Array(drops * 3); for (let i = 0; i < seeds.length; i++) seeds[i] = r(); rg.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, -.5, 1, 0, .5, 1, 0], 3)); rg.setIndex([0, 1, 2, 2, 1, 3]); rg.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 3)); rg.instanceCount = drops;
  const rain = new THREE.Mesh(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uRain: { value: 0 }, uAmb: { value: hemi.color } }, vertexShader: `attribute vec3 seed; uniform float uT, uRain; uniform vec3 uWind; varying float a; void main(){ vec3 box = vec3(34., 20., 34.), p = seed * box; p.y -= uT * (13. + seed.x * 4.); p.xz += uWind.xy * uT * 2.5; p = mod(p - cameraPosition, box) - box * .5; vec3 fall = normalize(vec3(uWind.x * .17, -1., uWind.y * .17)), side = normalize(cross(fall, p)); a = smoothstep(17., 9., length(p)) * smoothstep(1., 3.5, length(p)) * step(seed.z, uRain * 1.05); gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + p + side * position.x * .011 - fall * position.y * .62, 1.); }`, fragmentShader: `varying float a; uniform vec3 uAmb; void main(){ gl_FragColor = vec4(uAmb * 1.3, a * .3); ${OUT} }` })); rain.frustumCulled = false; rain.renderOrder = 8; rain.visible = false; scene.add(rain);

  const m4 = new THREE.Matrix4(), turn = new THREE.Quaternion(), back = new THREE.Quaternion(), p = new THREE.Vector3(), O = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  function light() {
    // A day takes ten minutes. Night is skipped: dusk melts into dawn.
    const d = weather.p / .9, day = weather.p < .9, el = (day ? -6 + 56 * Math.sin(d * Math.PI) : -6 - 4 * Math.sin((weather.p - .9) * 31.4)) / 57.3, az = day ? lerp(2.5, 5.1, d) : lerp(5.1, 2.5, smooth(.93, .97, weather.p));
    SUN.set(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)); sunlight(el, sunCol); const bright = smooth(-.16, .4, el), cl = weather.dark;
    U.uSunCol.value.copy(sunCol); sun.color.copy(sunCol); sun.intensity = 5.2 * (1 - cl * .86); sun.visible = sun.intensity * sunCol.r > .004; if (SUN.y < .05) sun.intensity *= smooth(-.02, .05, SUN.y);
    hemi.color.setRGB(lerp(.19, .60, bright), lerp(.22, .74, bright), lerp(.36, .98, bright)); hemi.color.lerp(new THREE.Color(.66, .72, .78).multiplyScalar(.25 + .75 * bright), cl); hemi.color.r += sunCol.r * .16 * (1 - bright); hemi.color.g += sunCol.r * .05 * (1 - bright);
    hemi.groundColor.setRGB(.2, .2, .1).multiplyScalar(.25 + bright * .9); hemi.intensity = lerp(1.55, 1.9, cl);
    U.uAir.value.x = .0005 + (1 - smooth(.05, .5, el)) * .0011 + weather.rain * .0024 + cl * .0006; U.uCloud.value.z = .62 * (1 - cl) * smooth(.05, .3, weather.cover); U.uWind.value.z = .42 + cl * .25 + weather.rain * .25 + Math.sin(time.value * .05) * .1;
    renderer.toneMappingExposure = lerp(1.5, .82, smooth(-.1, .55, el)) * (1 + cl * .22);
  }
  const strip = (target, i, n) => { target.viewport.set(0, 0, SW, SH); target.scissorTest = true; target.scissor.set(Math.floor(SW * i / n), 0, Math.ceil(SW / n) + 1, SH); renderer.setRenderTarget(target); renderer.render(quad, flat); renderer.setRenderTarget(null); };
  const begin = () => { const u = paint.uniforms; u.uSun.value.copy(SUN); u.uGo.value.copy(go); u.uCover.value = weather.cover; u.uDark.value = weather.dark; u.uHaze.value = weather.haze; };
  const mips = t => { const g = renderer.getContext(), h = renderer.properties.get(t.texture).__webglTexture; renderer.state.bindTexture(g.TEXTURE_2D, h); g.generateMipmap(g.TEXTURE_2D); renderer.state.unbindTexture(); };
  function fill() { begin(); for (const t of sheets) { strip(t, 0, 1); mips(t); } U.uSkyA.value = sheets[0].texture; U.uSkyB.value = sheets[1].texture; U.uMix.value = 1; part = -1; ready = true; }

  return {
    sun, weather, rainbow: showBow,
    /** Jump to a moment: part of the day 0 to 1, and how stormy. For a fresh start, and for tests. */
    set(p01, storm = 0) { weather.p = p01; weather.clock = 0; weather.dark = weather.rain = weather.wet = storm; weather.cover = lerp(.36, .95, storm); light(); ready = false; },
    /** Move the clock on. */
    update(cam, dt, x, y, z) {
      const w = weather; if (w.change) { w.p = (w.p + dt / 600) % 1; w.clock = (w.clock + dt) % 300; } else { w.p += (.24 - w.p) * Math.min(1, dt * .3); w.clock = 0; }
      // Fine for two and a half minutes, then clouds gather, a shower passes, and it clears.
      const c = w.clock, k = 1 - Math.exp(-dt * .25), wet = w.rain, storm = smooth(150, 185, c) * (1 - smooth(232, 262, c)); w.cover += (lerp(.36 + .08 * Math.sin(time.value * .021), .96, storm) - w.cover) * k; w.dark += (storm - w.dark) * k; w.rain += (smooth(188, 200, c) * (1 - smooth(222, 234, c)) - w.rain) * k; w.wet += ((w.rain > .2 ? 1 : 0) - w.wet) * dt * (w.rain > .2 ? .12 : .025);
      if (wet > .25 && w.rain <= .25 && dt && SUN.y > .05 && SUN.y < .75) showBow(Math.atan2(-SUN.x, -SUN.z));
      go.x += dt * .0011; go.z += dt * .0006; U.uCloud.value.x -= dt * .0095; U.uCloud.value.y -= dt * .0055; U.uCloud.value.w = w.wet; light();
      group.position.set(cam.x, 0, cam.z); bowLeft = Math.max(0, bowLeft - dt); bow.visible = bowLeft > 0; bow.material.uniforms.o.value = Math.min(1, bowLeft / 6, (30 - bowLeft) / 4); rain.visible = w.rain > .02; rain.material.uniforms.uRain.value = w.rain;
      // Shadows follow the bird in whole-pixel steps, so that they do not shimmer.
      const step = half * 2 / size; turn.setFromRotationMatrix(m4.lookAt(SUN, O, UP)); back.copy(turn).invert(); p.set(x, y, z).applyQuaternion(back); p.x = Math.round(p.x / step) * step; p.y = Math.round(p.y / step) * step; p.applyQuaternion(turn); sun.target.position.copy(p); sun.position.copy(p).addScaledVector(SUN, 130);
    },
    /** Paint the next strip. Called once for each picture drawn. */
    paint() {
      if (!ready) { fill(); return; }
      if (part < 0) { begin(); part = 0; }
      strip(sheets[2], part, PARTS); part++; U.uMix.value = part / PARTS;
      if (part === PARTS) { mips(sheets[2]); sheets.push(sheets.shift()); U.uSkyA.value = sheets[0].texture; U.uSkyB.value = sheets[1].texture; U.uMix.value = 0; part = -1; }
    },
  };
}
