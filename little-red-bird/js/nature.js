// What all of nature shares: the wind, the air, drifting cloud shadows and the changing light. Every outdoor material passes through nature().
import * as THREE from '../vendor/three.module.min.js';

export const time = { value: 0 };
const blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;

/** Shared by every shader. The sky, in sky.js, keeps these up to date. */
export const U = {
  uT: time, uWind: { value: new THREE.Vector3(.86, .5, .5) },
  uSkyA: { value: blank }, uSkyB: { value: blank }, uMix: { value: 0 },
  uAir: { value: new THREE.Vector4(.0021, .03, -4, 1) },       // thickness, how fast it thins with height, where it lies, brightness
  uCloud: { value: new THREE.Vector4(0, 0, .5, 0) },           // cloud-shadow offset and strength, and how wet the ground is
  uShadeMap: { value: blank }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
};

export const SKY = `uniform sampler2D uSkyA, uSkyB; uniform float uMix;
vec3 skyAt(vec3 d, float lod){ vec2 u = vec2(atan(d.z, d.x) * .15915494 + .5, sqrt(clamp(d.y, .0, 1.))); return mix(textureLod(uSkyA, u, lod).rgb, textureLod(uSkyB, u, lod).rgb, uMix); }`;
export const AIR = `uniform vec4 uAir;
vec3 throughAir(vec3 c, vec3 ray, vec3 eye){ float L = length(ray); vec3 d = ray / L; float k = uAir.y, dy = ray.y * k; float path = abs(dy) < .001 ? 1. : (1. - exp(-dy)) / dy;
  float a = 1. - exp(-uAir.x * L * exp(-max(eye.y - uAir.z, -20.) * k) * clamp(path, 0., 12.) - L * .0003); a = max(a, smoothstep(225., 336., L) * smoothstep(225., 336., L));
  return mix(c, skyAt(vec3(d.x, max(d.y, 0.) + .035, d.z), 4.) * uAir.w, a); }`;

// Mist is mixed in while colours are still light, before the camera's tone curve, as it is in life.
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vRay;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvRay = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\nvarying vec3 vRay; ${SKY}\n${AIR}\n#endif`;
THREE.ShaderChunk.fog_fragment = '';
THREE.ShaderChunk.opaque_fragment += '\n#ifdef USE_FOG\ngl_FragColor.rgb = throughAir(gl_FragColor.rgb, vRay, cameraPosition);\n#endif';

export const WIND = `uniform float uT; uniform vec3 uWind; uniform vec4 uCloud; uniform sampler2D uShadeMap; varying float vShade;
float gust(vec2 p){ float a = dot(p, uWind.xy), b = dot(p, vec2(-uWind.y, uWind.x)); float w = sin(a * .07 - uT * 1.15 + sin(b * .045 + uT * .13) * 1.7) * .5 + sin(a * .19 - uT * 2.1 + b * .11) * .22; return uWind.z * (.55 + .6 * w); }`;
const SHADE = '{ vec3 wp = transpose(mat3(viewMatrix)) * mvPosition.xyz + cameraPosition; vShade = mix(1., smoothstep(.40, .49, textureLod(uShadeMap, wp.xz / 384. + uCloud.xy, 0.).r), uCloud.z); }';
const LIT = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= vShade;');

/** Leaves are lit as one soft crown, and glow when the sun is behind them. */
export const LEAF_NORMAL = 'vec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;';
export const GLOW = k => `#if NUM_DIR_LIGHTS > 0
  reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(1.05, 1.1, .5) * ${k.toFixed(2)} * pow(saturate(dot(geometryViewDir, -directLight.direction) * .5 + .5), 3.) * (1. - .6 * saturate(dot(normal, directLight.direction)));
#endif`;
/** Pictures of leaves thin out with distance unless their edges are firmed up. */
export const FIRM = size => `{ vec2 q = vMapUv * ${size.toFixed(1)}; float l = max(0., .5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))))); diffuseColor.a *= 1. + l * .32; }`;

/**
 * Prepare a material for the outdoors.
 * o.key names the shader; vHead/begin/after add to the vertex shader; fHead and swap change the fragment shader; end runs once the lighting is known.
 */
export function nature(mat, o) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms);
    let v = s.vertexShader.replace('#include <common>', `#include <common>\n${WIND}\n${o.vHead || ''}`);
    if (o.normal) v = v.replace('#include <beginnormal_vertex>', o.normal);
    if (o.begin) v = v.replace('#include <begin_vertex>', o.begin);
    s.vertexShader = v.replace('#include <project_vertex>', `#include <project_vertex>\n${SHADE}\n${o.after || ''}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec4 uCloud; varying float vShade;\n${o.fHead || ''}`);
    for (const [a, b] of o.swap || []) f = f.replace(a, b);
    s.fragmentShader = f.replace('#include <lights_fragment_begin>', LIT).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${o.end || ''}`);
  };
  mat.customProgramCacheKey = () => o.key;
  return mat;
}

/* ---------- Loading ---------- */
const jobs = []; let done = 0; export const progress = { call: () => {} };
const track = p => { jobs.push(p); p.then(() => progress.call(++done / jobs.length)); return p; };
const image = name => track(new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + name)); i.src = new URL(`../assets/${name}.webp`, import.meta.url).href; }));

const album = {};
export function picture(name, colour = true, repeat = true) {
  if (album[name]) return album[name];
  const t = album[name] = new THREE.Texture(); if (colour) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  image(name).then(i => { t.image = i; t.needsUpdate = true; }); return t;
}
/** Several pictures in one stack, so the ground can blend many surfaces with a single texture. */
export function stack(names, size, colour) {
  const t = new THREE.DataArrayTexture(new Uint8Array(size * size * 4 * names.length), size, size, names.length);
  if (colour) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  track(Promise.all(names.map(image)).then(list => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', { willReadFrequently: true }); list.forEach((im, i) => { g.drawImage(im, 0, 0, size, size); t.image.data.set(g.getImageData(0, 0, size, size).data, size * size * 4 * i); }); t.needsUpdate = true; }));
  return t;
}
export const data = track(fetch(new URL('../assets/models.json', import.meta.url)).then(r => { if (!r.ok) throw new Error('Could not load the plants'); return r.json(); }));
export const loaded = () => Promise.all(jobs);

/** Unpack a scanned model. */
export function unpack(m, lift = 0) {
  const b = (s, T) => new T(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer), g = new THREE.BufferGeometry();
  const p = b(m.p, Int16Array), pos = new Float32Array(p.length); for (let i = 0; i < p.length; i++) pos[i] = p[i] / 32767 * m.size + (i % 3 === 1 ? m.box[1] * m.size * lift : 0);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b(m.n, Int8Array), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(b(m.u, Uint16Array), 2, true)); g.setIndex(new THREE.BufferAttribute(b(m.i, Uint16Array), 1));
  return g;
}
