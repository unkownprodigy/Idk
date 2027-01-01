// What a rider can put on: colours for his clothes, and something for his head. All of it is made here, in the head's own space:
// y up, x to his right, forward -z, and the origin at the top of his neck.
import * as THREE from 'three';
import { lit } from './night.js';
import { WRAPS, wClock, wOwn } from './livery.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// What the crew wears on its back: a picture, drawn by make.js, over the cloth between the shoulders. His clothes are modelled standing up, facing -z.
export const PRINT = { image: { value: null }, on: { value: 0 } };
const PRINTED = 'uniform sampler2D crewImage;uniform float crewOn;\n', print = (p, n, when) => `{ vec2 k=vec2(${p}.x/1.3+.5,(${p}.y-3.2)/.77); if(${when}crewOn>.5&&${n}.z>.15&&k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.){ vec4 t=texture2D(crewImage,k); diffuseColor.rgb=mix(diffuseColor.rgb,t.rgb*.9,t.a*.94); } }`;

// One material for many things: how rough it is, how metallic, how much it takes the chosen colour, and what else it is (a rim, or a light in
// a wheel) are given corner by corner. On a bike it wears a wrap as well (livery.js).
export function finish(colour = '#ffffff') {
  const m = new THREE.MeshStandardMaterial({ name: 'finish', vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide });
  const coat = { value: new THREE.Color(colour) }, rim = { value: new THREE.Vector4(0, 0, 0, 0) }, led = { value: new THREE.Vector4(0, 0, 0, 0) }, feel = { value: new THREE.Vector3(0, 0, 0) }, wrap = { value: 0 }, ink = { value: new THREE.Color('#fff') }, worn = { value: 0 }; // worn: 1 on a person
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { coat, rim, led, feel, wrap, ink, wClock, wOwn, worn, crewImage: PRINT.image, crewOn: PRINT.on });
    s.vertexShader = 'attribute vec4 finish;varying vec4 vFinish;varying vec3 vSpot,vWay;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFinish=finish;vSpot=position;vWay=normal;');
    s.fragmentShader = PRINTED + 'uniform float worn;uniform vec3 coat,feel;uniform vec4 rim,led;varying vec4 vFinish;varying vec3 vSpot,vWay;\n' + s.fragmentShader.replace('#include <common>', '#include <common>' + WRAPS).replace('#include <color_fragment>', `#include <color_fragment>
      float isRim=step(.3,vFinish.w)*step(vFinish.w,.7), isLed=step(.7,vFinish.w);
      wFace=abs(dot(normalize(vNormal),normalize(vViewPosition)));
      diffuseColor.rgb*=vFinish.z>.5?livery(coat,vSpot,normalize(vWay)):vec3(1.);
      diffuseColor.rgb=mix(mix(diffuseColor.rgb,rim.rgb,isRim*rim.a),vec3(.01),isLed);\n` + print('vSpot', 'vWay', 'worn>.5&&'))
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(vFinish.x,feel.x,vFinish.z*feel.z);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(vFinish.y,feel.y,vFinish.z*feel.z);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=led.rgb*isLed*led.a+wGlow*step(.5,vFinish.z);');
  };
  m.customProgramCacheKey = () => 'finish';
  Object.assign(m.userData, { worn, coat, rim, led, feel, wrap, ink, same: 'finish' });
  return lit(m, 0, 0.3);
}
// Cloth in another colour: its folds stay, its own colour goes. plain: how bright its picture is on average, or 0 to only tint the white of it.
export function dyed(material, plain, back) { // back: with the crew's picture on it
  const m = material.clone(), dye = { value: new THREE.Color(1, 1, 1) }, much = { value: 0 }, bright = { value: 1 / (plain || 1) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { dye, much, bright }, back && { crewImage: PRINT.image, crewOn: PRINT.on });
    if (back) { s.vertexShader = 'varying vec3 vCloth,vOut;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCloth=position;vOut=normal;'); s.fragmentShader = PRINTED + 'varying vec3 vCloth,vOut;\n' + s.fragmentShader; }
    s.fragmentShader = 'uniform vec3 dye;uniform float much,bright;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,dye*${plain ? 'min(1.35,pow(dot(diffuseColor.rgb,vec3(.3,.59,.11))*bright,.6))' : 'diffuseColor.rgb*1.15'},much);\n` + (back ? print('vCloth', 'vOut', '') : ''));
  };
  m.customProgramCacheKey = () => 'dye' + !!plain + !!back;
  m.userData = { same: 'dye' + material.uuid, dye: colour => { much.value = colour ? 1 : 0; if (colour) dye.value.set(colour); } };
  return lit(m, 0, 0.3);
}
// Skin in another tone. The eyes, the brows, the lips and the shading stay. scalp: what shows of the hair where it is cut short.
export const SKIN = [0.2, 0.08, 0.038]; // his own, as it is in the picture
export function toned(material) {
  const m = material.clone(), tone = { value: new THREE.Color(...SKIN) }, scalp = { value: new THREE.Color(0.008, 0.008, 0.008) }, beard = { value: 0 }, grown = { value: new THREE.Color() }, soft = { value: 1 };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tone, scalp, beard, grown, soft });
    s.fragmentShader = 'uniform vec3 tone,scalp,grown;uniform float beard,soft;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 c=diffuseColor.rgb; vec2 q=vMapUv*vec2(1536.,1024.); q.x=abs(q.x-768.);
        float hi=max(c.r,max(c.g,c.b)), lo=min(c.r,min(c.g,c.b)), sat=(hi-lo)/max(hi,1e-4);
        float face=smoothstep(200.,185.,q.x)*smoothstep(370.,385.,q.y);
        float eye=(1.-smoothstep(.3,.5,sat))*smoothstep(.05,.1,hi)*step(q.y,690.);
        float eyes=smoothstep(1.,.75,length((q-vec2(84.,472.))/vec2(46.,26.)))*smoothstep(.1,.03,hi);
        float crown=max(step(q.y,315.),step(312.,q.x)*step(q.y,400.));
        float temple=smoothstep(236.,262.,q.x-10.*sin(q.y*.05))*smoothstep(432.,398.,q.y)*step(q.x,330.);
        float hair=max((1.-face)*smoothstep(.62,.4,sat)*smoothstep(.09,.03,hi)*step(q.y,735.),crown*smoothstep(.17,.06,hi)); hair=max(max(hair,temple),step(312.,q.x)*step(q.y,740.)*smoothstep(.055,.02,hi));
        vec3 fresh=tone*pow(max(c,1e-4)/vec3(${SKIN.join()}),vec3(soft));
        // a beard: along the jaw, round the mouth, and clear of the lips
        float jaw=smoothstep(0.,60.,q.y-(560.+.0*q.x)+max(0.,q.x-150.)*.55-40.*smoothstep(110.,60.,q.x))*smoothstep(335.,290.,q.x)*smoothstep(830.,770.,q.y+q.x*.12);
        float lips=smoothstep(.95,1.25,length((q-vec2(0.,640.))/vec2(66.,33.))), chin=smoothstep(105.,75.,q.x)*smoothstep(585.,600.,q.y);
        float grow=lips*jaw*clamp(beard>1.5?1.:chin,0.,1.)*step(.5,beard), grit=fract(sin(dot(floor(q*.9),vec2(12.99,78.23)))*43758.5);
        fresh=mix(fresh,grown*(.8+grit*.9)+fresh*.06,grow*(.8+.2*grit));
        diffuseColor.rgb=mix(mix(fresh,scalp,hair),c,max(eye,eyes)); }`);
  };
  m.customProgramCacheKey = () => 'toned';
  m.userData = { same: 'toned', wear(skin, hair, cut, chin) { // cut: 'bald' leaves nothing to see of it
    tone.value.setRGB(...SKIN); if (skin) tone.value.set(skin);
    soft.value = skin ? 1 - 0.45 * Math.min(1, tone.value.g / 0.4) : 1; // shading is softer on light skin
    scalp.value.set(hair || '#17181a').multiplyScalar(hair ? 0.45 : 1); grown.value.copy(scalp.value); if (cut === 'bald') scalp.value.copy(tone.value).multiplyScalar(0.74);
    beard.value = chin === 'full' ? 2 : chin === 'goatee' ? 1 : 0;
  } };
  return lit(m, 0, 0.3);
}
// A lighter copy for far away: corners of the same colour that lie close together become one.
export function thin(g, cell) {
  const { position: p, color: c0, finish: f0 } = g.attributes, near = new Map(), first = [], sum = [], index = [], known = new Set(), of = new Uint32Array(p.count), n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const tone = Math.round((c0.getX(i) + c0.getY(i) * 7 + c0.getZ(i) * 31) * 40) % 2048;
    const key = (((Math.round(p.getX(i) / cell) + 512) * 1024 + Math.round(p.getY(i) / cell) + 512) * 1024 + Math.round(p.getZ(i) / cell) + 512) * 4096 + tone * 2 + (f0.getZ(i) > 0 || f0.getW(i) > 0);
    let c = near.get(key);
    if (c === undefined) { near.set(key, c = first.length); first.push(i); sum.push([0, 0, 0, 0, 0, 0, 0]); } // a number each: quicker to look up than words
    of[i] = c;
    const s = sum[c];
    s[0] += p.getX(i); s[1] += p.getY(i); s[2] += p.getZ(i); s[3] += n.getX(i); s[4] += n.getY(i); s[5] += n.getZ(i); s[6]++;
  }
  const list = g.index ? g.index.array : null, count = list ? list.length : p.count;
  const get = i => of[list ? list[i] : i], N = first.length;
  for (let i = 0; i < count; i += 3) {
    const a = get(i), b = get(i + 1), c = get(i + 2);
    if (a === b || b === c || a === c) continue;
    const low = Math.min(a, b, c), top = Math.max(a, b, c), key = (low * N + a + b + c - low - top) * N + top;
    if (!known.has(key)) { known.add(key); index.push(a, b, c); }
  }
  const out = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) {
    const v = new a.array.constructor(first.length * a.itemSize);
    first.forEach((i, c) => { for (let m = 0; m < a.itemSize; m++) v[c * a.itemSize + m] = a.array[i * a.itemSize + m]; });
    out.setAttribute(k, new THREE.BufferAttribute(v, a.itemSize, a.normalized));
  }
  sum.forEach((s, c) => {
    out.attributes.position.setXYZ(c, s[0] / s[6], s[1] / s[6], s[2] / s[6]);
    const l = Math.hypot(s[3], s[4], s[5]);
    if (l > 0.2 * s[6]) out.attributes.normal.setXYZ(c, s[3] / l, s[4] / l, s[5] / l);
  });
  return out.setIndex(index);
}

// ---------------------------------------------------------------- shapes round a head
// A round thing: rings up to where it is widest, lowest first, [height, half as wide, to the front, to the back], and a dome from the last of them to the top.
// Returns at(a, y): a point on it, a turned from the front to his right.
export function hull(rings, top, square = 2.2) {
  const last = rings[rings.length - 1];
  const mid = (k, y) => {
    if (y >= last[0]) return last[k] * Math.max(0, 1 - ((y - last[0]) / (top - last[0])) ** 2.1) ** (1 / 2.1);
    let i = 0;
    while (i < rings.length - 2 && y > rings[i + 1][0]) i++;
    const at = j => rings[clamp(j, 0, rings.length - 1)], [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)], t = clamp((y - b[0]) / (c[0] - b[0]), 0, 1), h = c[0] - b[0];
    const m = i ? (c[k] - a[k]) / (c[0] - a[0]) * h : c[k] - b[k], n = d === c ? 0 : (d[k] - b[k]) / (d[0] - b[0]) * h;
    return (2 * t ** 3 - 3 * t * t + 1) * b[k] + (t ** 3 - 2 * t * t + t) * m + (3 * t * t - 2 * t ** 3) * c[k] + (t ** 3 - t * t) * n;
  };
  const at = (a, y) => { // the angle is where it points from the middle, so corners are spread evenly
    const s = Math.sin(a), c = Math.cos(a), w = mid(1, y), l = mid(c > 0 ? 2 : 3, y), r = ((Math.abs(s) / (w || 1e-9)) ** square + (Math.abs(c) / (l || 1e-9)) ** square) ** (-1 / square);
    return new THREE.Vector3(s * r, y, -c * r);
  };
  return Object.assign(at, { widest: last[0], top });
}
// A skin over a grid of points. at(s, t): the point, each 0..1. round: the two sides meet.
export function skin(cols, rows, at) {
  const pos = [], uv = [], index = [], w = cols + 1;
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const p = at(i / cols, j / rows); pos.push(p.x, p.y, p.z); uv.push(i / cols, j / rows); if (i < cols && j < rows) { const a = j * w + i; index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
  g.computeVertexNormals();
  const n = g.attributes.normal; // the seam at his back
  for (let j = 0; j <= rows; j++) { const a = j * w, b = a + cols; if (Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]) > 1e-4) continue; const v = [0, 1, 2].map(k => n.array[a * 3 + k] + n.array[b * 3 + k]), l = Math.hypot(...v) || 1; for (let k = 0; k < 3; k++) n.array[a * 3 + k] = n.array[b * 3 + k] = v[k] / l; }
  return g;
}
const TAU = Math.PI * 2;
const whole = (at, from, cols = 44, rows = 12) => skin(cols, rows * 2, (s, t) => at((0.5 - s) * TAU, t < 0.5 ? from + (at.widest - from) * t * 2 : at.widest + (at.top - at.widest) * Math.sin((t - 0.5) * Math.PI)));
// Something lying on it: from a0 to a1 round it and y0 to y1 up it, with round corners, so far off it.
const lay = (at, a0, a1, y0, y1, off, corner = 5, cols = 24, rows = 8) => skin(cols, rows, (s, t) => {
  const u = 1 - s * 2, h = (1 - Math.abs(u) ** corner) ** (1 / corner), a = (a0 + a1) / 2 + u * (a1 - a0) / 2, y = (y0 + y1) / 2 + (t * 2 - 1) * h * (y1 - y0) / 2, p = at(a, y);
  const px = at(a + 0.03, y).sub(at(a - 0.03, y)), py = at(a, y + 0.01).sub(at(a, y - 0.01));
  return p.addScaledVector(py.cross(px).normalize(), off);
});
// A plate with a thickness: a curved peak. at(s, t) is its top.
const plate = (cols, rows, thick, at) => [skin(cols, rows, at), skin(cols, rows, (s, t) => at(1 - s, t).add(new THREE.Vector3(0, -thick, 0)))];
const BLACK = '#131416', GLASS = '#0b0d10';

// Each: a list of [shape, colour, roughness, metalness, takes the chosen colour]. hair: whether his own hair still shows.
const HELMET = hull([[-0.47, 0.3, 0.41, 0.3], [-0.42, 0.35, 0.5, 0.37], [-0.3, 0.385, 0.555, 0.425], [-0.15, 0.41, 0.55, 0.47], [0, 0.42, 0.52, 0.5], [0.12, 0.42, 0.49, 0.505]], 0.54);
const CROSS = hull([[-0.45, 0.29, 0.46, 0.29], [-0.41, 0.335, 0.62, 0.355], [-0.31, 0.37, 0.69, 0.42], [-0.2, 0.395, 0.61, 0.46], [-0.1, 0.405, 0.5, 0.485], [0.03, 0.412, 0.45, 0.497], [0.12, 0.412, 0.445, 0.497]], 0.53);
const SKULL = hull([[-0.12, 0.27, 0.34, 0.36], [0.06, 0.29, 0.365, 0.41], [0.12, 0.292, 0.365, 0.415]], 0.5, 2.1);
const KNIT = hull([[-0.12, 0.27, 0.34, 0.37], [0.06, 0.3, 0.37, 0.42], [0.14, 0.305, 0.37, 0.43]], 0.58, 2.1);
const lean = (at, by) => Object.assign((a, y) => { const p = at(a, y); p.y -= p.z * by; return p; }, at); // lower at the back
const GEAR = {
  // A road helmet with a dark visor
  helmet: () => {
    const wide = 1.32;
    return [
      [whole(HELMET, -0.47, 56, 14), '#ffffff', 0.24, 0.05, 1],
      [lay(HELMET, -wide, wide, -0.17, 0.235, 0.012, 6, 36, 12), BLACK, 0.5, 0, 0],
      [lay(HELMET, -wide + 0.05, wide - 0.05, -0.145, 0.212, 0.022, 6, 36, 12), GLASS, 0.06, 0.35, 0],
      [lay(HELMET, -0.42, 0.42, -0.37, -0.29, 0.012, 4, 14, 4), BLACK, 0.6, 0, 0], // the vent in the chin
      ...[1, -1].map(s => [lay(HELMET, s * 0.55, s * 0.95, 0.36, 0.41, 0.012, 3, 8, 3), BLACK, 0.6, 0, 0]),
      ...[1, -1].map(s => [new THREE.CylinderGeometry(0.05, 0.05, 0.03, 18).rotateZ(Math.PI / 2).translate(s * 0.428, 0.03, -0.06), BLACK, 0.4, 0, 0]),
      [lay(HELMET, Math.PI - 0.7, Math.PI + 0.7, 0.2, 0.3, 0.035, 3, 16, 4), '#ffffff', 0.24, 0.05, 1], // the ducktail
      [new THREE.TorusGeometry(0.3, 0.05, 8, 30).rotateX(Math.PI / 2).scale(1, 1, 1.16).translate(0, -0.455, -0.04), BLACK, 0.85, 0, 0],
    ];
  },
  // A motocross helmet: the peak, the chin out in front, and goggles
  cross: () => {
    const lens = 0.98;
    return [
      [whole(CROSS, -0.45, 56, 14), '#ffffff', 0.26, 0.05, 1],
      [lay(CROSS, -1.12, 1.12, -0.16, 0.24, 0.004, 5, 32, 10), BLACK, 0.9, 0, 0],
      [lay(CROSS, -lens, lens, -0.12, 0.215, 0.035, 4, 30, 10), BLACK, 0.55, 0, 0],
      [lay(CROSS, -lens + 0.1, lens - 0.1, -0.085, 0.185, 0.05, 4, 30, 10), '#d98a2b', 0.07, 0.95, 0],
      [skin(44, 2, (s, t) => { const a = 0.95 + s * (TAU - 1.9), p = CROSS(a, 0.0 + t * 0.12); return p.add(new THREE.Vector3(p.x, 0, p.z).normalize().multiplyScalar(0.012)); }), '#1b1c1f', 0.8, 0, 0], // its strap
      ...plate(14, 10, 0.018, (s, t) => { const u = s * 2 - 1, w = 0.31 - 0.08 * t * t; return new THREE.Vector3(u * w, 0.35 + 0.13 * Math.sin(t * 1.5) - u * u * (0.1 - 0.03 * t), -0.3 - t * 0.56 + u * u * 0.07 * t); }).map(g => [g, '#ffffff', 0.3, 0.05, 1]),
      [lay(CROSS, -0.3, 0.3, -0.36, -0.27, 0.012, 4, 12, 4), BLACK, 0.6, 0, 0],
      ...[1, -1].map(s => [lay(CROSS, s * 0.42, s * 0.85, -0.36, -0.24, 0.01, 3, 8, 4), BLACK, 0.6, 0, 0]),
      ...[1, -1].map(s => [lay(CROSS, s * 1.5, s * 2.7, 0.06, 0.34, 0.006, 3, 18, 6), '#1b1c1f', 0.4, 0, 0]),
      [new THREE.TorusGeometry(0.29, 0.05, 8, 30).rotateX(Math.PI / 2).scale(1, 1, 1.18).translate(0, -0.435, -0.05), BLACK, 0.85, 0, 0],
    ];
  },
  beanie: () => {
    const at = lean(KNIT, 0.2);
    return [
      [whole(at, 0.09), '#ffffff', 0.95, 0, 1],
      [skin(120, 8, (s, t) => { // the turned-up edge, with ribs
        const a = (0.5 - s) * TAU, p = at(a, 0.06 + 0.15 * t), out = 0.004 + 0.034 * Math.sin(Math.min(1, t * 1.1 + 0.06) * Math.PI) ** 0.45 + 0.004 * Math.sin(a * 60), l = Math.hypot(p.x, p.z);
        return new THREE.Vector3(p.x * (1 + out / l), p.y, p.z * (1 + out / l));
      }), '#ffffff', 0.95, 0, 1],
    ];
  },
  // A crown: a band with eight points, a ball on each, stones round it. It sits on his hair.
  crown: () => {
    const GOLD = '#f0b429', at = (a, y, out = 0) => new THREE.Vector3(Math.sin(a) * (0.375 + out + y * 0.16), 0.3 + y, -Math.cos(a) * (0.415 + out + y * 0.16) + 0.03), point = a => 1 - Math.abs((a / TAU * 8 % 1 + 1) % 1 * 2 - 1);
    const tall = a => 0.12 + 0.17 * point(a) ** 1.25, side = (out, turn) => skin(192, 6, (s, t) => { const a = (turn ? s - 0.5 : 0.5 - s) * TAU; return at(a, t * tall(a), out); });
    const parts = [[side(0.012, false), GOLD, 0.2, 1, 0], [side(-0.012, true), GOLD, 0.26, 1, 0]];
    for (const y of [0.012, 0.085]) parts.push([new THREE.TorusGeometry(1, 0.045, 8, 72).rotateX(Math.PI / 2).scale(0.387 + y * 0.16, 0.4, 0.427 + y * 0.16).translate(0, 0.3 + y, 0.03), GOLD, 0.18, 1, 0]);
    for (let i = 0; i < 8; i++) {
      const tip = at((i + 0.5) / 8 * TAU, 0.3), gem = at((i + 0.5) / 8 * TAU, 0.05, 0.02);
      parts.push([new THREE.SphereGeometry(0.03, 12, 8).translate(tip.x, tip.y, tip.z), GOLD, 0.16, 1, 0], [new THREE.OctahedronGeometry(0.034, 1).translate(gem.x, gem.y, gem.z), ['#d0102a', '#1450e0'][i % 2], 0.08, 0.2, 0]);
    }
    return parts;
  },
  // For Christmas, Halloween and the summer: see season.js
  santa: () => { const R = '#b5121b', W = '#f4f1ea', fur = (r, x, y, z) => [new THREE.SphereGeometry(r, 14, 10).translate(x, y, z), W, 1, 0, 0], list = [[0, 0.3, 0.02, 0.4], [0.01, 0.48, 0.05, 0.34], [0.05, 0.64, 0.12, 0.24], [0.13, 0.72, 0.24, 0.16], [0.22, 0.68, 0.36, 0.1], [0.27, 0.56, 0.43, 0.05]];
    const parts = [[new THREE.TorusGeometry(0.4, 0.075, 12, 48).rotateX(Math.PI / 2).scale(1, 1.25, 1.1).translate(0, 0.27, 0.01), W, 1, 0, 0], [skin(36, 20, (s, t) => { const k = Math.min(list.length - 1.001, t * (list.length - 1)), i = k | 0, q = k - i, a = (0.5 - s) * TAU, p = list[i].map((v, j) => v + (list[i + 1][j] - v) * q); return new THREE.Vector3(p[0] + Math.sin(a) * p[3], p[1] + Math.cos(a) * p[3] * 0.25 * t, p[2] - Math.cos(a) * p[3] * 1.06); }), R, 0.95, 0, 0]]; parts.push(fur(0.1, 0.28, 0.5, 0.45)); return parts; },
  witch: () => { const K = '#17131d', at = (a, r, y, z = 0) => new THREE.Vector3(Math.sin(a) * r, y, z - Math.cos(a) * r); return [...plate(52, 5, 0.02, (s, t) => at((0.5 - s) * TAU, 0.36 + t * 0.36, 0.28 + Math.sin(s * 19) * 0.02 * t - 0.03 * t)).map(g => [g, K, 0.85, 0, 0]), [skin(36, 18, (s, t) => at((0.5 - s) * TAU, 0.385 * (1 - t) ** 0.9 * (1 + 0.05 * Math.sin(t * 16)) + 0.004, 0.27 + t * 0.9, 0.02 + t * t * 0.34)), K, 0.85, 0, 0], [new THREE.CylinderGeometry(0.368, 0.392, 0.1, 40, 1, true).translate(0, 0.335, 0.02), '#7a2fb5', 0.6, 0, 0], [new THREE.TorusGeometry(0.062, 0.016, 4, 4).rotateZ(Math.PI / 4).translate(0, 0.335, -0.38), '#e9b93a', 0.25, 1, 0]]; },
  cowboy: () => { const K = '#6b4426', rim = (a, r, y) => new THREE.Vector3(Math.sin(a) * r * 0.94, y, -Math.cos(a) * r * 1.1); return [...plate(60, 8, 0.022, (s, t) => { const a = (0.5 - s) * TAU; return rim(a, 0.37 + t * 0.36, 0.28 + Math.sin(a) ** 2 * t ** 1.6 * 0.24 - Math.cos(a) ** 2 * t * 0.05); }).map(g => [g, K, 0.85, 0, 0]), [skin(44, 18, (s, t) => { const a = (0.5 - s) * TAU, r = 0.385 * Math.cos(t * Math.PI / 2) ** 0.36, p = rim(a, r, 0.27 + 0.46 * Math.sin(t * Math.PI / 2)); p.y -= 0.13 * t ** 4 * Math.exp(-((p.x / 0.1) ** 2)); p.x *= 1 - 0.22 * t * Math.max(0, Math.cos(a)); return p; }), K, 0.85, 0, 0], [new THREE.CylinderGeometry(0.385, 0.392, 0.07, 44, 1, true).scale(0.95, 1, 1.11).translate(0, 0.325, 0), '#1c120b', 0.5, 0, 0], [new THREE.TorusGeometry(0.035, 0.011, 6, 18).translate(0, 0.325, -0.44), '#d9b04a', 0.25, 1, 0]]; },
  bucket: () => { const at = (a, r, y) => new THREE.Vector3(Math.sin(a) * r, y, -Math.cos(a) * r * 1.08), K = '#d9d4c6'; const parts = [...plate(52, 5, 0.022, (s, t) => at((0.5 - s) * TAU, 0.385 + t * 0.15, 0.33 - t * 0.12)).map(g => [g, K, 0.9, 0, 0]), [skin(44, 12, (s, t) => at((0.5 - s) * TAU, t < 0.7 ? 0.39 - 0.06 * t : 0.348 * Math.max(0, 1 - (t - 0.7) / 0.3), 0.33 + Math.min(1, t / 0.7) * 0.28)), K, 0.9, 0, 0]]; for (let i = 0; i < 3; i++) parts.push([new THREE.TorusGeometry(0.43 + i * 0.045, 0.004, 4, 48).rotateX(Math.PI / 2).scale(1, 1, 1.08).translate(0, 0.312 - i * 0.036, 0), '#a59d88', 0.9, 0, 0]); return parts; },
  party: () => { const parts = [[new THREE.ConeGeometry(0.27, 0.72, 36, 1, true).rotateX(0.08).translate(0, 0.8, 0.02), '#e8408f', 0.4, 0, 0]]; ['#ffd23f', '#19d8ff', '#7dff5a', '#ffffff'].forEach((c, k) => { for (let i = 0; i < 7; i++) { const a = (i + k * 0.5) / 7 * TAU, y = 0.5 + k * 0.14, r = 0.27 * (1.14 - y) / 0.72 + 0.004; parts.push([new THREE.SphereGeometry(0.026, 10, 6).translate(Math.sin(a) * r, y, Math.cos(a) * r + 0.03 - (y - 0.78) * 0.08), c, 0.4, 0, 0]); } }); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, b = i * 2.4; parts.push([new THREE.ConeGeometry(0.018, 0.2, 5).translate(0, 0.09, 0).rotateZ(Math.sin(b) * 1.1).rotateY(a).translate(0, 1.14, 0.05), ['#ffd23f', '#19d8ff'][i % 2], 0.5, 0, 0]); } return parts; },
  straw: () => { const Y = '#d9b56c', at = (a, r, y) => new THREE.Vector3(Math.sin(a) * r, y, -Math.cos(a) * r * 1.06); const parts = [...plate(56, 7, 0.02, (s, t) => { const a = (0.5 - s) * TAU; return at(a, 0.37 + t * 0.34, 0.27 - t * 0.07 + Math.sin(a * 2 + 0.6) * 0.03 * t); }).map(g => [g, Y, 0.9, 0, 0]), [skin(40, 14, (s, t) => at((0.5 - s) * TAU, 0.385 * Math.cos(t * Math.PI / 2) ** 0.42, 0.26 + 0.36 * Math.sin(t * Math.PI / 2))), Y, 0.9, 0, 0], [new THREE.CylinderGeometry(0.382, 0.39, 0.085, 40, 1, true).scale(1, 1, 1.06).translate(0, 0.32, 0), '#1f3d63', 0.7, 0, 0]]; for (let i = 1; i < 6; i++) parts.push([new THREE.TorusGeometry(0.37 + i * 0.06, 0.006, 4, 48).rotateX(Math.PI / 2).scale(1, 1, 1.06).translate(0, 0.285 - i * 0.012, 0), '#b38f48', 0.95, 0, 0]); return parts; },
  // A cap, worn backwards
  cap: () => {
    const at = lean(SKULL, 0.1);
    return [
      [whole(at, 0.1), '#ffffff', 0.85, 0, 1],
      ...plate(18, 8, 0.016, (s, t) => { const u = s * 2 - 1, edge = at(Math.PI - u * 1.05, 0.12); return new THREE.Vector3(edge.x * (1 - 0.06 * t), edge.y + 0.01 - 0.1 * u * u * (0.4 + t * 0.6) - 0.05 * t, edge.z - 0.01 + t * 0.36 * (1 - u * u * 0.55)); }).map(g => [g, '#ffffff', 0.8, 0, 1]),
      [new THREE.SphereGeometry(0.024, 10, 6).scale(1, 0.5, 1).translate(0, 0.5, 0), '#ffffff', 0.8, 0, 1],
    ];
  },
};
// All of it as one shape, for a finish().
const made = {};
export function gear(kind) {
  if (!GEAR[kind]) return null;
  if (made[kind]) return made[kind];
  return made[kind] = merge(GEAR[kind]());
}
// Parts [shape, colour, roughness, metalness, takes the chosen colour] as one shape.
export function merge(parts) {
  const out = { position: [], normal: [], color: [], finish: [] }, c = new THREE.Color();
  for (const [shape, colour, rough, metal, coat] of parts) {
    const g = shape.index ? shape.toNonIndexed() : shape, { array: P } = g.attributes.position, { array: N } = g.attributes.normal;
    c.set(colour);
    for (let i = 0; i < P.length; i++) { out.position.push(P[i]); out.normal.push(N[i]); }
    for (let i = 0; i < g.attributes.position.count; i++) { out.color.push(c.r, c.g, c.b); out.finish.push(rough * 255, metal * 255, coat * 255, 0); }
  }
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new THREE.Float32BufferAttribute(out[k], 3));
  return g.setAttribute('finish', new THREE.BufferAttribute(new Uint8Array(out.finish), 4, true));
}
// A ski mask is his own face again, a little bigger, in wool, with holes to see and breathe through.
export const HOLES = [[0.105, 0.005, 0.085, 0.05], [-0.105, 0.005, 0.085, 0.05], [0, -0.2, 0.1, 0.042]]; // [x, y, half as wide, half as high]
export const LOW = -0.075; // a bandana covers what is under this
export function mask(material, paint) {
  const m = new THREE.MeshStandardMaterial({ name: 'mask', color: paint ? '#ffffff' : '#121315', roughness: 0.97, normalMap: material.normalMap, normalScale: new THREE.Vector2(0.7, -0.7) });
  m.onBeforeCompile = s => {
    s.vertexShader = 'attribute vec3 spot;varying vec3 vSpot;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot=spot;transformed+=objectNormal*.016;');
    s.fragmentShader = 'varying vec3 vSpot;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float cut=9.;${HOLES.map(([x, y, w, h]) => `cut=min(cut,length((vSpot.xy-vec2(${x.toFixed(3)},${y.toFixed(3)}))/vec2(${w.toFixed(3)},${h.toFixed(3)})));`).join('')}
${paint ? `      float edge=${LOW.toFixed(3)}+.035*smoothstep(.12,.0,abs(vSpot.x))+.1*smoothstep(.0,.35,vSpot.z);
      if(vSpot.y>edge||vSpot.y<-.42) discard;
      vec2 cell=fract(vSpot.xy*11.+vec2(0.,floor(vSpot.x*11.)*.5))-.5; float dot_=smoothstep(.2,.16,length(cell));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.r>.6?vec3(.02):vec3(.75),max(dot_,smoothstep(.02,.015,edge-vSpot.y)*.0));` : '      if(vSpot.z<0.&&cut<1.||vSpot.y<-.42) discard;'}
      ${paint ? '' : 'diffuseColor.rgb*=vSpot.z<0.?mix(.55,1.,smoothstep(1.,1.25,cut)):1.;'}`);
  };
  m.customProgramCacheKey = () => paint ? 'bandana' : 'mask';
  return lit(m, 0, 0.3);
}
