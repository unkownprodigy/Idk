// Draws a place that was built for the game (places.js, arena.js): its floor, every piece with a surface of its own, rails, lamps, trees, signs and people.
import * as THREE from 'three';
import { patch, canvasTexture } from './kit.js';
import { Mesher, tube, box, at } from './mesher.js';
import { lit, night, Glows } from './night.js';
import { buildRamps } from './world.js';
import { People } from './people.js';
import { model, carPaint } from './vehicles.js';
import { broadleaf } from './city.js';
import { rise } from './arena.js';
import { airfield } from './airfield.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), M = new THREE.Matrix4(), ROWS = 8;
// What each surface looks like, in paces across it: q.
const NOISE = `float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;
const SETS = {
  concrete: ['c*=.72+.4*g1+.24*vn(q*.05); vec2 j=abs(fract(q/18.)-.5); c*=1.-.35*smoothstep(.492,.5,max(j.x,j.y)); c*=1.-.25*smoothstep(.62,.8,vn(q*.09+7.));', 0.9, 0],
  stone: ['c*=.7+.45*g1; c*=.85+.3*h21(floor(q/vec2(5.,2.6)));', 0.7, 0],
  plaster: ['c*=.86+.2*g2; c*=1.-.3*smoothstep(.5,.85,vn(q*vec2(.3,.045)))*step(n.y,.5);', 0.95, 0],
  paper: ['c*=.93+.1*g1; c*=1.+.09*step(.5,fract(q.x/26.)); if(q.y<22.) c=vec3(.86,.85,.82);', 0.95, 0],
  wood: ['vec2 w=q.yx; float k=floor(w.y/(1.5*size)); c*=.78+.34*h21(vec2(k,3.)); c*=.8+.5*texture2D(grain,vec2(w.x*.012,w.y*.19)/size).g; c*=1.-.55*smoothstep(.47,.5,abs(fract(w.y/(1.5*size))-.5)); c*=1.-.4*smoothstep(.494,.5,abs(fract((w.x+k*5.)/(13.*size))-.5));', 0.72, 0],
  brick: ['float r=floor(q.y/.8); vec2 b=vec2(q.x+mod(r,2.)*1.1,q.y)/vec2(2.2,.8); vec2 j=abs(fract(b)-.5); c*=.7+.5*h21(floor(b)); c=mix(c,vec3(.55,.53,.5),smoothstep(.44,.48,max(j.x*1.02,j.y*.9+.03))); c*=.8+.3*g1;', 0.95, 0],
  tile: ['vec2 j=abs(fract(q/4.)-.5); c*=.86+.16*h21(floor(q/4.)); c*=1.-.45*smoothstep(.478,.495,max(j.x,j.y)); float d=smoothstep(.42,.8,vn(q*.06)); c*=1.-.35*d; rough_=.3+.5*d;', 0.35, 0],
  metal: ['c*=.8+.3*g2; c*=.93+.1*sin(q.x*3.2); c=mix(c,vec3(.32,.16,.08),smoothstep(.66,.86,vn(q*.22+3.)+.25*g1-.1)*.6);', 0.5, 0.45],
  plastic: ['c*=.96+.06*g1;', 0.28, 0],
  glass: ['c*=.7;', 0.08, 0.2],
  book: ['c*=.88+.16*g1; if(abs(n.y)<.5) c=mix(vec3(.9,.87,.78),vec3(.75,.71,.62),step(.5,fract(q.y*1.7)));', 0.6, 0],
  parquet: ['vec2 w=q.yx; float k=floor(w.y/(1.5*size)); c*=.78+.34*h21(vec2(k,3.)); c*=.8+.5*texture2D(grain,vec2(w.x*.012,w.y*.19)/size).g; c*=1.-.55*smoothstep(.47,.5,abs(fract(w.y/(1.5*size))-.5)); c*=1.-.4*smoothstep(.494,.5,abs(fract((w.x+k*5.)/(13.*size))-.5));', 0.72, 0],
  clean: ['c*=.95+.07*g1; if(q.y<1.2&&n.y<.5) c*=.55;', 0.9, 0],
  cloth: ['c*=.92+.08*sin(q.x*9.)*sin(q.y*9.); c*=.93+.1*g1;', 1, 0],
  fabric: ['c*=.8+.2*sin(q.x*5.)*sin(q.y*5.); c*=.82+.3*vn(q*.07);', 1, 0],
  shutter: ['c*=.72+.35*abs(sin(q.y*2.6)); c*=.8+.3*g2;', 0.55, 0.4],
  asphalt: ['c*=.6+.8*g1;', 0.92, 0],
  dirt: ['c*=.55+.5*g1+.35*vn(q*.16)+.2*vn(q*.9); c=mix(c,c*vec3(.72,.66,.6),smoothstep(.45,.7,vn(q*.045)));', 1, 0],
  yard: ['c*=.6+.55*g1+.4*vn(q*.5)*vn(q*2.3);', 1, 0],
  rock: ['c*=.45+.7*g2+.4*vn(q*.21)+.25*g1;', 0.95, 0],
  moon: ['c*=.5+.4*g1+.3*vn(q*.11)+.16*vn(q*1.4);', 1, 0],
  snow: ['c*=.9+.08*vn(q*.15)+.06*g1; c=mix(c,vec3(.66,.76,.93),.2*(1.-clamp(n.y,0.,1.)));', 0.6, 0],
  building: ['if(n.y>.5){ c=vec3(.2,.205,.22)*(.6+.8*g1); } else { vec2 w=fract(q/vec2(9.,11.)), id=floor(q/vec2(9.,11.)); float in_=step(.2,w.x)*step(w.x,.8)*step(.24,w.y)*step(w.y,.8); c*=.75+.4*g2; c*=1.-.2*step(.9,w.y); float on=step(.62,h21(id+seed)); c=mix(c,vec3(.04,.05,.065)+.05*w.y,in_); rough_=mix(rough_,.12,in_); glow_=in_*on*night*vec3(1.,.72,.4)*(.35+.5*h21(id.yx)); }', 0.9, 0],
  train: ['if(abs(n.x)>.5){ float d=fract(q.x/31.); vec2 w=vec2(fract(q.x/10.4),q.y); float door=step(.44,d)*step(d,.6); float win=step(.12,w.x)*step(w.x,.88)*step(10.,q.y)*step(q.y,17.); c*=.84+.2*g2; c=mix(c,vec3(.72,.1,.1),step(4.,q.y)*step(q.y,6.2)); c*=1.-.5*step(.485,abs(fract(d*6.25-.25)-.5))*door; c=mix(c,vec3(.03),win); glow_=win*vec3(1.,.9,.7)*.8; }', 0.3, 0.6],
};
let clocks = { value: 0 };
const skins = new Map();
// One material for each surface, made the first time it is wanted. lamps: the lights of the place nearest to him.
function skin(name, world, lamps, size = 1) {
  const key = name + size; if (skins.has(key)) return skins.get(key);
  const [code, rough, metal] = SETS[name] || SETS.concrete;
  const m = lit(patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, side: THREE.DoubleSide }), { grain: { value: world.parts.asphalt }, lampAt: lamps.at, lampTint: lamps.tint, lava: clocks, size: { value: size }, seed: { value: 1.7 } },
    `${NOISE} uniform sampler2D grain; uniform vec4 lampAt[${ROWS}]; uniform vec3 lampTint[${ROWS}]; uniform float lava, size, seed; vec3 glow_=vec3(0.); float rough_;`, {
      color_fragment: `{ vec3 n=normalize(cross(dFdx(vSpot),dFdy(vSpot))), a=abs(n); vec3 s=vec3(vSpot.xy,vSpot.z-20000.); vec2 q=a.y>.6?s.xz:a.x>a.z?s.zy:s.xy; n.y=a.y; vec3 c=diffuseColor.rgb; float g1=texture2D(grain,q*.11).g, g2=texture2D(grain,q*.021+.3).g; rough_=${rough.toFixed(2)};
        ${name === 'rock' ? 'if(c.r>.55&&c.g<.2){ vec2 f=q*.07+vec2(0.,lava*.05); float v=vn(f+vn(f*2.3-lava*.07)*1.6), k=smoothstep(.32,.72,v); glow_=mix(vec3(2.6,.5,.04),vec3(.22,.02,0.),k); c=vec3(.05); } else {' : '{'} ${code} } diffuseColor.rgb=c; }`,
      roughnessmap_fragment: 'roughnessFactor=rough_;',
      emissivemap_fragment: `totalEmissiveRadiance+=glow_; { vec3 wn=inverseTransformDirection(normal,viewMatrix); for(int i=0;i<${ROWS};i++){ vec3 to=lampAt[i].xyz-vSpot; float d=dot(to,to), w=lampAt[i].w; if(w>0.) totalEmissiveRadiance+=diffuseColor.rgb*lampTint[i]*w*w/(w*w*.25+d)*(.35+.65*max(0.,dot(wn,to)/sqrt(d+.01))); } }`,
    }), 0);
  if (['clean', 'cloth', 'parquet', 'plastic', 'tile', 'glass'].includes(name)) { const was = m.onBeforeCompile, k = m.customProgramCacheKey(); m.customProgramCacheKey = () => k + 'kept'; m.onBeforeCompile = (s, r) => { was.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('vec2 marks=weather(', 'vec2 marks=vec2(1.,0.)+0.*weather('); }; } // indoors: no rain has run down it
  skins.set(key, m); return m;
}

// A solid piece: a strip that follows its rise, and the sides under it.
function solid(p) {
  const n = p.t === 'box' ? 1 : p.t === 'stairs' ? Math.max(2, Math.round(p.H / 0.9)) : p.t === 'bank' ? 1 : 14, half = p.W / 2, pos = [], top = [];
  for (let i = 0; i <= n; i++) { const u = p.L * i / n, h = rise(p, u)[0]; if (p.t === 'stairs' && i) { top.push([u - p.L / n, p.H * i / n]); } top.push([u, p.t === 'stairs' ? p.H * i / n : h]); }
  if (p.t === 'stairs') top.shift(), top.unshift([0, 0]);
  const low = h => p.thick ? Math.max(0, h - p.thick) : p.sunk ? -p.sunk : 0, quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d), z = u => p.L / 2 - u;
  for (let i = 0; i < top.length - 1; i++) {
    const [u0, h0] = top[i], [u1, h1] = top[i + 1], l0 = low(h0), l1 = low(h1);
    quad([-half, h0, z(u0)], [half, h0, z(u0)], [half, h1, z(u1)], [-half, h1, z(u1)]);
    if (u1 > u0) { for (const s of [-1, 1]) quad([s * half, l0, z(u0)], [s * half, l1, z(u1)], [s * half, h1, z(u1)], [s * half, h0, z(u0)]); if (p.thick) quad([-half, l0, z(u0)], [-half, l1, z(u1)], [half, l1, z(u1)], [half, l0, z(u0)]); }
  }
  for (const [u, h] of [top[0], top.at(-1)]) if (h - low(h) > 0.01) quad([-half, low(h), z(u)], [half, low(h), z(u)], [half, h, z(u)], [-half, h, z(u)]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}
const text = (words, back, color, w, h) => canvasTexture(1024, Math.max(64, Math.round(1024 * h / w)), (g, W, H) => { g.fillStyle = back; g.fillRect(0, 0, W, H); g.strokeStyle = color; g.globalAlpha = 0.5; g.lineWidth = H * 0.03; g.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12); g.globalAlpha = 1; let s = H * 0.66; g.font = `italic 800 ${s}px "Roboto Condensed",sans-serif`; s *= Math.min(1, W * 0.88 / g.measureText(words).width); g.font = `italic 800 ${s}px "Roboto Condensed",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(words, W / 2, H * 0.53); });

export class Stage {
  constructor({ scene, world, phone }) { Object.assign(this, { scene, world, phone }); this.lamps = { at: { value: Array.from({ length: ROWS }, () => new THREE.Vector4()) }, tint: { value: Array.from({ length: ROWS }, () => new THREE.Color(0)) } }; }
  // Everything there is in a place. arena: see arena.js.
  build(arena) {
    this.clear(); this.arena = arena; const { spec } = arena, { world, lamps, phone } = this, g = this.group = new THREE.Group(); g.position.z = 20000; this.scene.add(g); this.moving = []; this.own = [];
    const skinOf = (set, size) => skin(set, world, lamps, size), put = (geometry, material, shadow = true) => { const m = new THREE.Mesh(geometry, material); m.castShadow = shadow; m.receiveShadow = true; g.add(m); this.own.push(geometry); return m; };
    this.floor(spec, put, skinOf);
    // The pieces, those alike in one mesh, and split up so that what is out of sight isn't drawn.
    const sets = new Map(), ramps = [];
    for (const p of arena.pieces) {
      if (p.t === 'ramp') { ramps.push(p); continue; }
      const geo = solid(p), set = p.set || 'concrete', color = p.color || (set === 'wood' ? '#b08a5c' : set === 'dirt' ? spec.floor.color : '#c2c0b8');
      if (p.move) { const mesh = new Mesher().add('a', geo, color).geometry('a'), m = put(mesh, skinOf(set)); m.rotation.y = p.yaw; this.moving.push([m, p]); if (p.hoist) { const post = new Mesher(); for (const x of [-1, 1]) for (const z of [-1, 1]) post.add('a', tube([x * p.W / 2, 0, z * p.L / 2], [x * p.W / 2, 4, z * p.L / 2], 0.12, 0.12, 5), '#1b1c1f'); m.add(new THREE.Mesh(post.geometry('a'), world.parts.trims)); } if (p.train) { const lamp = new THREE.Mesh(new THREE.PlaneGeometry(14, 3), new THREE.MeshBasicMaterial({ color: '#fff6dc', side: THREE.DoubleSide })); lamp.position.set(0, 4, p.L / 2 + 0.1); const two = lamp.clone(); two.position.z *= -1; m.add(lamp, two); } continue; }
      const dark = p.y > 30 && !spec.dark && p.thick, key = `${set}|${Math.round(p.x / 420)}|${Math.round(p.z / 420)}|${dark ? 1 : 0}`; let m = sets.get(key); if (!m) sets.set(key, m = Object.assign(new Mesher(), { set, dark }));
      m.add('a', geo, color, at(p.x, p.y, p.z, 0, p.yaw, 0));
      if (p.studs) for (const a of [-1, 1]) for (const b of [-1, 1]) m.add('a', new THREE.CylinderGeometry(4.2, 4.2, 2.6, 20), color, at(p.x + a * 6.5, p.y + p.H + 1.3, p.z + b * 6.5));
    }
    for (const m of sets.values()) put(m.geometry('a'), skinOf(m.set), !m.dark);
    if (ramps.length) { const list = ramps.map(p => ({ ...p, name: p.name, kind: p.kind, p })); g.add(buildRamps(list, ({ p }, u, x, y, m) => { const a = p.L / 2 - u * 3; m.makeRotationY(p.yaw).setPosition(p.x + p.cos * x + p.sin * a, p.y + y, p.z - p.sin * x + p.cos * a); })); }
    this.furniture(spec, arena, put, skinOf);
    // Lamps and their glow
    this.glows = new Glows(g, Math.max(1, spec.lamps.length)); for (const [x, y, z, c, size] of spec.lamps) { const k = new THREE.Color(c); this.glows.add(x, y, z, 0, 0, 0, k.r * 1.4, k.g * 1.4, k.b * 1.4, size * 0.9); }
    this.glows.done();
    if (spec.crowd.length) { const few = phone ? spec.crowd.filter((_, i) => i % 2 === 0) : spec.crowd; this.people = new People(few, { phone }); g.add(this.people.group); }
    if (spec.fans?.length) this.fans(spec.fans);
    if (spec.sky) this.sky(spec.sky, spec);
    this.bright = this.scene.environmentIntensity; if (spec.dark || spec.bright) this.scene.environmentIntensity = this.bright * (spec.bright || 0.5);
    g.updateMatrixWorld(true);
  }
  // A full house: small plain people in rows, who jump up and throw their arms about.
  fans(list) {
    const some = this.phone ? list.filter((_, i) => i % 3 !== 1) : list, m = new Mesher(), A = [1, 1, 1], skinned = '#000001';
    m.add('a', new THREE.CylinderGeometry(0.62, 0.5, 2.1, 6), '#ffffff', at(0, 3.3, 0)).add('a', new THREE.SphereGeometry(0.43, 7, 6), skinned, at(0, 4.95, 0)).add('a', box(1, 2.3, 0.6), '#20242c', at(0, 1.15, 0));
    for (const s of [-1, 1]) m.add('a', tube([s * 0.65, 4, 0], [s * 1.05, 5.7, -0.25], 0.2, 0.14, 5), '#ffffff').add('a', new THREE.SphereGeometry(0.2, 5, 4), skinned, at(s * 1.07, 5.85, -0.27));
    const mat = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), { tide: clocks }, '', {}), g = m.geometry('a'), o = new THREE.InstancedMesh(g, mat, some.length), who = new Float32Array(some.length * 2), c = new THREE.Color();
    mat.onBeforeCompile = s => { s.uniforms.tide = clocks; s.vertexShader = 'attribute vec2 who; uniform float tide;\n' + s.vertexShader.replace('#include <color_vertex>', `#include <color_vertex>
      if(color.b<.01&&color.r<.001) vColor.rgb=mix(vec3(.85,.6,.45),vec3(.17,.09,.055),who.y); else if(color.g<.5) vColor.rgb=color.rgb;`).replace('#include <begin_vertex>', `#include <begin_vertex>
      { float b=abs(sin(tide*(3.2+who.x*1.6)+who.x*40.)), up=step(.35,fract(who.x*7.3+tide*.03)); transformed.y+=b*.6*up; if(position.y>3.9&&abs(position.x)>.5){ transformed.y-=(1.-up)*1.9*(position.y-3.9); transformed.x+=sin(tide*5.+who.x*30.)*.22*(position.y-3.9)*up; } }`); };
    some.forEach(([x, y, z, yaw], i) => { const r = Math.abs(Math.sin(i * 91.7)) % 1, q = Math.abs(Math.sin(i * 47.3)); who[i * 2] = r; who[i * 2 + 1] = q; o.setMatrixAt(i, M.makeRotationY(yaw).setPosition(x, y, z)); o.setColorAt(i, c.set(['#d8d8d4', '#b3261e', '#1f4f9a', '#1a1b1f', '#e0a31a', '#2f7a4a', '#7a3fa0', '#d86a2a'][Math.floor(r * 8)])); });
    g.setAttribute('who', new THREE.InstancedBufferAttribute(who, 2)); o.receiveShadow = true; o.frustumCulled = false; this.group.add(o); this.own.push(g, mat);
  }
  floor(spec, put, skinOf) {
    const { floor } = spec, cell = (floor.cell || 40) * (this.phone && floor.cell ? 1.35 : 1), axis = half => { const a = []; for (let v = -half; v < half - 1; v += cell) a.push(v); a.push(half); for (let v = half, d = cell * 1.5; v < half + (spec.sky === 'room' ? 0 : 2400); d *= 1.5) { v += d; a.push(v); a.unshift(-v); } return a; };
    const X = axis(spec.half[0]), Z = axis(spec.half[1]), pos = new Float32Array(X.length * Z.length * 3), color = new Float32Array(pos.length), idx = [], c = new THREE.Color();
    Z.forEach((z, j) => X.forEach((x, i) => { const k = (j * X.length + i) * 3, h = spec.land ? spec.land(x, z) : 0; pos.set([x, h - 0.02, z], k); c.set(spec.tint ? spec.tint(x, z, h) : floor.color).toArray(color, k); if (i && j) { const a = j * X.length + i; idx.push(a - 1, a, a - X.length, a - 1, a - X.length, a - X.length - 1); } }));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(color, 3)); g.setIndex(idx); g.computeVertexNormals();
    put(g, skinOf(floor.set, floor.scale || 1), false);
    const sheet = (w, l, x, y, z, color, rough = 0.06) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.1 }); m.onBeforeCompile = s => { s.uniforms.tide = clocks; s.vertexShader = 'varying vec3 vSea;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSea=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = 'varying vec3 vSea; uniform float tide;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', '{ vec2 p=vSea.xz; vec2 w=vec2(sin(p.x*.31+tide*1.3)+sin(p.x*.13-p.y*.21+tide),sin(p.y*.27-tide*1.1)+sin(p.y*.17+p.x*.23+tide*.8))*.045; normal=normalize(normal+(viewMatrix*vec4(w.x,0.,w.y,0.)).xyz); }'); }; const o = put(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), m, false); o.position.set(x, y, z); this.own.push(m); };
    if (spec.water !== undefined) sheet(9000, 9000, 0, spec.water, 0, '#12303a');
    if (spec.pool) { const [x, z, w, l] = spec.pool; sheet(w, l, x, 0.7, z, '#1aa3c4'); }
    if (spec.tracks) { const m = new Mesher(); for (const x of spec.tracks) { for (const a of [-2.4, 2.4]) m.add('a', box(0.3, 0.5, spec.half[1] * 2), '#8d9095', at(x + a, 0.25, 0)); for (let z = -spec.half[1]; z < spec.half[1]; z += 6) m.add('a', box(8, 0.2, 1.4), '#3a332c', at(x, 0.1, z)); } put(m.geometry('a'), this.world.parts.trims); }
  }
  furniture(spec, arena, put, skinOf) {
    const m = new Mesher(), P = this.world.parts, [hx, hz] = spec.half;
    for (const r of spec.rails) { // a round rail on legs, or the steel edge of a ledge
      const { a, b } = r, l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (r.pencil) { m.add('plain', tube(a, b, r.r, r.r, 6), r.color); continue; }
      m.add('trims', tube(a, b, r.flat ? 0.14 : r.r * 1.5, r.flat ? 0.14 : r.r * 1.5, 8), r.color || '#a9adb2');
      if (!r.flat) for (let i = 0, n = Math.max(1, Math.round(l / 11)); i <= n; i++) { const q = i / n, x = a[0] + (b[0] - a[0]) * q, y = a[1] + (b[1] - a[1]) * q, z = a[2] + (b[2] - a[2]) * q; arena.level = y; const low = arena.height(x, z + 20000); if (y - low < 9 && y > low) m.add('trims', tube([x, low, z], [x, y, z], 0.14, 0.14, 6), '#6f7378'); }
    }
    for (const s of spec.posts) {
      if (s.bare) continue; const y = s.y ?? (spec.land ? spec.land(s.x, s.z) : 0);
      if (s.rock) { const g = new THREE.IcosahedronGeometry(s.r * 1.12, 2), p = g.attributes.position, v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(0.84 + 0.22 * Math.sin(v.x * 1.7 / s.r + s.x) * Math.cos(v.y * 2.1 / s.r + s.z)); p.setXYZ(i, v.x, v.y * 0.85, v.z); } g.computeVertexNormals(); m.add('rock', g, spec.floor.color, at(s.x, y + s.r * 0.25, s.z)); }
      else if (s.ball) m.add('plain', new THREE.SphereGeometry(s.r, 32, 20), s.ball, at(s.x, y + s.r, s.z));
      else if (s.tank) { m.add('wood', new THREE.CylinderGeometry(s.r, s.r, 14, 24), '#8d6a4a', at(s.x, y + 17, s.z)).add('wood', new THREE.ConeGeometry(s.r * 1.1, 5, 24), '#5a4636', at(s.x, y + 26.5, s.z)); for (const a of [-1, 1]) for (const b of [-1, 1]) m.add('trims', tube([s.x + a * 5, y, s.z + b * 5], [s.x + a * 5, y + 10, s.z + b * 5], 0.35, 0.35, 6), '#4a4d52'); }
      else if (/pillar|desk/.test(s.what || '')) m.add('concrete', new THREE.CylinderGeometry(s.r, s.r, s.tall, 16), '#b3b0a6', at(s.x, y + s.tall / 2, s.z));
      else if (/fountain/.test(s.what || '')) m.add('stone', new THREE.CylinderGeometry(s.r * 0.5, s.r, s.tall, 16), '#a8a498', at(s.x, y + s.tall / 2, s.z)).add('stone', new THREE.CylinderGeometry(s.r * 1.7, s.r * 0.6, 2, 24), '#a8a498', at(s.x, y + s.tall * 0.8, s.z));
      else if (!/pine|palm|car|crane/.test(s.what || '')) m.add('trims', tube([s.x, y, s.z], [s.x, y + s.tall, s.z], s.r * 0.5, s.r * 0.36, 8), '#3a3d42');
    }
    if (spec.fence) for (const [x0, z0, x1, z1] of [[-hx, -hz, hx, -hz], [-hx, hz, hx, hz], [-hx, -hz, -hx, hz], [hx, -hz, hx, hz]]) { const l = Math.hypot(x1 - x0, z1 - z0); for (let q = 0; q <= l; q += 24) { const x = x0 + (x1 - x0) * q / l, z = z0 + (z1 - z0) * q / l; m.add('trims', tube([x, 0, z], [x, spec.fence, z], 0.16, 0.16, 6), '#5d6166'); } for (const y of [0.4, spec.fence]) m.add('trims', tube([x0, y, z0], [x1, y, z1], 0.1, 0.1, 5), '#5d6166');
      const net = canvasTexture(64, 64, (g, w) => { g.clearRect(0, 0, w, w); g.strokeStyle = 'rgba(150,155,162,.9)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, w); g.moveTo(w, 0); g.lineTo(0, w); g.stroke(); }, [l / 1.6, spec.fence / 1.6]), mat = new THREE.MeshStandardMaterial({ map: net, alphaTest: 0.3, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.5 }); this.own.push(net, mat); const o = put(new THREE.PlaneGeometry(l, spec.fence), mat, false); o.position.set((x0 + x1) / 2, spec.fence / 2, (z0 + z1) / 2); o.rotation.y = x0 === x1 ? Math.PI / 2 : 0; }
    if (spec.around === 'city') { let s = 9; const r = (a, b) => a + (b - a) * ((s = s * 16807 % 2147483647) / 2147483647), ring = Math.max(hx, hz) + 130; for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2, far = 1 / Math.max(Math.abs(Math.sin(a)) / (hx + 130), Math.abs(Math.cos(a)) / (hz + 130)) + r(0, 1) * (i % 3) * 170, w = r(60, 130), h = r(40, 150) * (i % 3 ? 1.5 : 0.9) + (i % 3) * 30; m.add('building', box(w, h, r(60, 120)), ['#a98768', '#8c9097', '#c2b49a', '#6a6f78', '#9a5f4a'][i % 5], at(Math.sin(a) * far, h / 2, Math.cos(a) * far, 0, Math.round(a / (Math.PI / 2)) * Math.PI / 2, 0)); } }
    if (spec.crane) { const [x, z, h] = spec.crane, c = '#d79a14'; for (const [a, b] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) m.add('trims', tube([x + a, 0, z + b], [x + a, h, z + b], 0.5, 0.5, 5), c); for (let y = 0; y < h; y += 7) for (const s of [-1, 1]) { m.add('trims', tube([x - 3, y, z + s * 3], [x + 3, y + 7, z + s * 3], 0.25, 0.25, 4), c); m.add('trims', tube([x + s * 3, y, z - 3], [x + s * 3, y + 7, z + 3], 0.25, 0.25, 4), c); } for (const s of [-2.4, 2.4]) m.add('trims', tube([x - 60, h, z + s], [x + 180, h, z + s], 0.4, 0.4, 5), c); m.add('trims', tube([x - 60, h + 7, z], [x + 180, h + 3, z], 0.35, 0.35, 5), c); for (let q = -60; q < 180; q += 9) m.add('trims', tube([x + q, h, z - 2.4], [x + q + 4.5, h + 5, z], 0.2, 0.2, 4), c).add('trims', tube([x + q + 4.5, h + 5, z], [x + q + 9, h, z + 2.4], 0.2, 0.2, 4), c); m.add('concrete', box(16, 12, 8), '#8f8f8c', at(x - 52, h - 5, z)).add('trims', tube([x + 120, h, z], [x + 120, h - 90, z], 0.12, 0.12, 4), '#1a1a1c'); }
    for (const set in m.sets) put(m.geometry(set), set === 'trims' ? P.trims : set === 'plain' ? skinOf('plastic') : skinOf(set));
    for (const s of spec.signs) {
      const clear = s.glass ? { color: '#1a2730', metalness: 0.3, roughness: 0.04, emissive: '#ffb870', emissiveIntensity: 0.3 } : null, map = s.window ? canvasTexture(512, 512, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, '#9ccdf5'); r.addColorStop(1, '#e9f4fb'); g.fillStyle = r; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.9)'; for (const [x, y, k] of [[130, 150, 46], [180, 135, 60], [240, 155, 44], [350, 260, 40], [400, 250, 50]]) { g.beginPath(); g.arc(x, y, k, 0, 7); g.fill(); } g.fillStyle = '#f4f2ea'; for (const q of [0, 244, 488]) { g.fillRect(q, 0, 24, h); g.fillRect(0, q, w, 24); } }) : s.text && text(s.text, s.back, s.color, s.w, s.h);
      const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, ...(map && { map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: s.window ? 0.9 : s.lit ? 0.9 : 0.06 }), ...clear }); this.own.push(mat); if (map) this.own.push(map); const o = put(new THREE.PlaneGeometry(s.w, s.h), mat, false); o.position.set(s.x, s.y, s.z); o.rotation.y = s.yaw + (s.yaw === Math.PI ? Math.PI : Math.abs(s.yaw) === Math.PI / 2 ? Math.PI : 0);
    }
    this.plants(spec, put); if (spec.airfield) airfield(spec, put, skinOf, this.world.parts.trims);
    for (const [x, z, yaw, color, kind] of spec.cars) { const geo = model(kind, true), one = (k, v) => geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(v), v.length)); one('paint', new THREE.Color(color).toArray()); one('lamps', [0, 0, 0, 0]); one('motion', [0, 0, 0, 0.3]); const o = new THREE.InstancedMesh(geo, carPaint(), 1); o.setMatrixAt(0, new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z)); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; this.group.add(o); this.own.push(geo); }
  }
  plants(spec, put) {
    const by = k => spec.trees.filter(t => t[3] === k), turn = (x, z) => (Math.sin(x * 12.9 + z * 78.2) * 437.5 % 1) * 6.28, land = (x, z) => spec.land ? spec.land(x, z) : 0;
    const many = (g, m, list, shadow = true, y = 0) => { const cut = 90; for (let i = 0; i < list.length; i += cut) { const some = list.slice(i, i + cut), o = new THREE.InstancedMesh(g, m, some.length); some.forEach(([x, z, r], k) => o.setMatrixAt(k, M.makeRotationY(turn(x, z)).scale(V(r, r, r)).setPosition(x, land(x, z) + y, z))); o.castShadow = shadow; o.receiveShadow = true; o.computeBoundingSphere(); this.group.add(o); } };
    const pines = by('pine').sort((a, b) => a[1] - b[1]);
    if (pines.length) {
      const m = new Mesher(), white = spec.floor.set === 'snow'; m.add('a', tube([0, -2, 0], [0, 34, 0], 0.9, 0.15, 6), '#4a382a');
      for (let k = 0; k < 9; k++) { const y = 7 + k * 3.3, r = 9.4 * (1 - k / 10) + 0.8, n = 13, pos = []; for (let i = 0; i < n; i++) { const a = (i + k * 0.37) / n * Math.PI * 2, b = a + Math.PI / n, c = a - Math.PI / n, w = r * (0.82 + 0.3 * Math.abs(Math.sin(i * 7.3 + k * 3.1))); pos.push(0, y + 3.6, 0, Math.sin(c) * w * 0.45, y + 0.6, Math.cos(c) * w * 0.45, Math.sin(a) * w, y - 2.6, Math.cos(a) * w, 0, y + 3.6, 0, Math.sin(a) * w, y - 2.6, Math.cos(a) * w, Math.sin(b) * w * 0.45, y + 0.6, Math.cos(b) * w * 0.45); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); m.add('a', g, '#2b4a2f'); if (white) m.add('a', g.clone().translate(0, 0.35, 0).scale(0.86, 1, 0.86), '#e6edf5'); }
      many(m.geometry('a'), this.pine ||= lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), 0), pines);
    }
    const palms = by('palm'); if (palms.length) for (const [g, m] of this.world.parts.palm) many(g, m, palms);
    const weeds = by('weed'); if (weeds.length) for (const [g, m] of (this.leaf ||= broadleaf()).slice(1)) many(g, m, weeds.map(([x, z, r]) => [x, z, r * 0.5]), true, -5 * 0.5);
  }
  sky(kind, spec) {
    if (kind === 'room') { const c = new THREE.Mesh(new THREE.PlaneGeometry(spec.half[0] * 2 + 20, spec.half[1] * 2 + 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e9e6dd', roughness: 1, emissive: '#e9e6dd', emissiveIntensity: 0.22 })); c.position.y = 460; this.group.add(c); return; }
    const stars = canvasTexture(2048, 1024, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const r = Math.random(); g.fillStyle = `rgba(${200 + r * 55},${215 + r * 30},255,${0.25 + Math.random() * 0.75})`; const s = Math.random() < 0.04 ? 2 : 1; g.fillRect(Math.random() * w, Math.random() * h, s, s); } });
    const dome = this.dome = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 20), new THREE.MeshBasicMaterial({ map: stars, side: THREE.BackSide, fog: false, depthWrite: false })); dome.renderOrder = -6;
    const globe = canvasTexture(1024, 512, (g, w, h) => { g.fillStyle = '#123f7d'; g.fillRect(0, 0, w, h); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { let x = r() * w, y = h * (0.18 + r() * 0.64); g.fillStyle = ['#3f6b38', '#7a6a3c', '#55753f', '#8d7c50'][i % 4]; for (let k = 0; k < 34; k++) { x += (r() - 0.5) * 46; y += (r() - 0.5) * 30; g.beginPath(); g.ellipse(x, y, 8 + r() * 26, 6 + r() * 16, r() * 3, 0, 7); g.fill(); } } g.fillStyle = '#fff'; g.fillRect(0, 0, w, 24); g.fillRect(0, h - 30, w, 30); g.globalAlpha = 0.34; for (let i = 0; i < 300; i++) { g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 70, 3 + r() * 9, (r() - 0.5) * 0.7, 0, 7); g.fill(); } });
    const earth = new THREE.Mesh(new THREE.SphereGeometry(190, 48, 32), new THREE.MeshBasicMaterial({ map: globe, fog: false })); earth.position.set(620, 900, -2000); earth.rotation.set(0.3, 1.2, 0.2); dome.add(earth);
    earth.material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvN=normalize(normalMatrix*normalize(position));'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vN;').replace('#include <opaque_fragment>', 'float e=max(0.,dot(normalize(vN),normalize(vec3(.6,.45,.66)))); outgoingLight*=.03+1.25*e; outgoingLight+=vec3(.2,.45,1.)*pow(1.-max(0.,normalize(vN).z),3.)*(.2+e);\n#include <opaque_fragment>'); };
    this.scene.add(dome); this.own.push(stars, globe);
  }
  // me: { x, y, z, up }. The lamps nearest to him are the ones that light things.
  tick(dt, me, clock, eye) {
    if (!this.group) return; clocks.value = clock % 3000;
    for (const [m, p] of this.moving) m.position.set(p.x, p.y, p.z);
    if (this.dome) { this.dome.position.copy(eye); }
    const { lamps, flood } = this.arena.spec; if (flood) { this.sun ||= this.scene.children.find(o => o.isDirectionalLight); if (this.sun && this.sun.intensity !== flood) { this.sun.intensity = flood; this.sun.color.set('#eef3ff'); } } // the floodlights: the moon's light, made theirs
    if ((this.since = (this.since || 0) - dt) < 0 && lamps.length) { this.since = 0.25; const z = me.z - 20000, list = lamps.map(l => [Math.hypot(l[0] - me.x, l[1] - me.y, l[2] - z), l]).sort((a, b) => a[0] - b[0]), on = this.arena.spec.dark ? 1 : night.value ? 0.7 : 0; for (let i = 0; i < ROWS; i++) { const l = list[i]?.[1]; if (l) { this.lamps.at.value[i].set(l[0], l[1], l[2] + 20000, on ? l[4] * 1.15 : 0); this.lamps.tint.value[i].set(l[3]).multiplyScalar(on * 0.55); } else this.lamps.at.value[i].w = 0; } }
    if (this.people) { this.people.update(dt, clock, { x: me.x, y: me.y, z: me.z - 20000, up: me.up }); this.nearest = this.people.nearest; } else this.nearest = 999;
  }
  clear() {
    if (!this.group) return; this.scene.remove(this.group); if (this.dome) this.scene.remove(this.dome); this.dome = null; this.people?.dispose(); this.people = null; for (const o of this.own) o.dispose?.(); this.group = null; this.scene.environmentIntensity = this.bright; for (const l of this.lamps.at.value) l.w = 0;
  }
}
