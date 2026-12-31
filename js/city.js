// Draws the city that town.js has the map of: streets, pavements, buildings with shops, lamps, trees and parked cars.
import * as THREE from 'three';
import { Mesher, at, box, tube } from './mesher.js';
import { greens, LEAF, cutout, canvasTexture, patch, random, scatter } from './kit.js';
import { night, dusk, level, lit, indoors, LAMPLIGHT } from './night.js';
import { dense } from './nature.js';
import { model, carPaint, COLOURS } from './vehicles.js';
import { paintSigns, CELLS } from './signs.js';
import * as town from './town.js';
import { light } from './streets.js';
import { UNITS } from './units.js';
import { DOOR, PANE } from './frame.js';

const { LOOKS, SHOP, KERB, HALF_STREET, WALK, PITCH, CROSS, SIDE, SOUTH, NORTH } = town;

// Two more fronts, drawn: 768 across. Glass is whatever is bluest.
function paris(g) { // tall windows with shutters and iron balconies, in pale cut stone
  const w = 128, h = 128, r = (a, b) => a + (b - a) * ((s = s * 16807 % 2147483647) / 2147483647); let s = 77;
  g.fillStyle = '#e9e0cf'; g.fillRect(0, 0, 768, 768);
  for (let y = 0; y < 768; y += 32) { g.fillStyle = 'rgba(90,76,56,.16)'; g.fillRect(0, y, 768, 1.5); for (let x = y / 32 % 2 * 32; x < 768; x += 64) g.fillRect(x, y, 1.2, 32); }
  for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${r(0, 1) < 0.6 ? '80,66,46' : '255,250,238'},${r(0.02, 0.07)})`; g.fillRect(r(0, 768), r(0, 768), r(8, 60), r(6, 30)); }
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
    const x = i * w, y = j * h, shut = r(0, 1) < 0.12;
    g.fillStyle = 'rgba(60,48,34,.35)'; g.fillRect(x + 36, y + 14, 58, 104); g.fillStyle = '#f4eee1'; g.fillRect(x + 34, y + 10, 60, 5); g.fillRect(x + 34, y + 12, 6, 106); g.fillRect(x + 88, y + 12, 6, 106); // the stone round it
    g.fillStyle = '#dfe3e2'; g.fillRect(x + 41, y + 17, 46, 101); g.fillStyle = '#26333f'; for (const a of [44, 66]) for (const [b, t] of [[20, 26], [49, 30], [82, 34]]) g.fillRect(x + a, y + b, 18, t); // frame and panes
    for (const a of [12, 95]) { g.fillStyle = shut ? '#b9bdb6' : '#cfd2cb'; const X = shut ? (a < 50 ? 41 : 64) : a; g.fillRect(x + X, y + 16, 22, 102); g.fillStyle = 'rgba(50,54,48,.35)'; for (let k = 20; k < 114; k += 4) g.fillRect(x + X + 3, y + k, 16, 1.6); } // shutters
    const long = j === 1 || j === 4, x0 = long ? x : x + 26, wide = long ? w : 76; g.fillStyle = '#cfc5b0'; g.fillRect(x0, y + 118, wide, 6); g.fillStyle = 'rgba(40,30,20,.4)'; g.fillRect(x0, y + 124, wide, 4); // the balcony
    g.fillStyle = '#17181a'; g.fillRect(x0, y + 88, wide, 3); g.fillRect(x0, y + 115, wide, 3); for (let k = 2; k < wide; k += 7) { g.fillRect(x0 + k, y + 88, 1.8, 28); g.beginPath(); g.arc(x0 + k + 3.5, y + 102, 2.6, 0, 7); g.lineWidth = 1.2; g.strokeStyle = '#17181a'; g.stroke(); }
  }
}
function tokyo(g) { // small tiles, wide windows behind balconies, and the machines that cool them
  let s = 41; const r = (a, b) => a + (b - a) * ((s = s * 16807 % 2147483647) / 2147483647), w = 192, h = 128;
  g.fillStyle = '#d6d3cb'; g.fillRect(0, 0, 768, 768); g.fillStyle = 'rgba(90,86,78,.2)'; for (let y = 0; y < 768; y += 8) g.fillRect(0, y, 768, 1); for (let x = 0; x < 768; x += 16) g.fillRect(x, 0, 1, 768);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r(0, 1) < 0.65 ? '60,56,48' : '255,255,250'},${r(0.02, 0.08)})`; g.fillRect(r(0, 768), r(0, 768), r(4, 40), r(10, 60)); }
  for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) {
    const x = i * w, y = j * h; g.fillStyle = '#5b5a57'; g.fillRect(x + 12, y + 8, 168, 112); g.fillStyle = '#84827d'; g.fillRect(x + 12, y + 8, 168, 6);
    g.fillStyle = '#cfd2d3'; g.fillRect(x + 22, y + 22, 122, 66); g.fillStyle = '#27343f'; for (const a of [26, 65, 104]) g.fillRect(x + a, y + 26, 36, 60);
    if (r(0, 1) < 0.5) { g.fillStyle = ['#c9b7a2', '#b7c4b4', '#d8d2c6'][r(0, 3) | 0]; g.fillRect(x + (r(0, 1) < 0.5 ? 26 : 104), y + 26, 36, 60); }
    g.fillStyle = '#e4e4df'; g.fillRect(x + 150, y + 58, 26, 26); g.fillStyle = '#6d6f70'; g.beginPath(); g.arc(x + 163, y + 71, 9, 0, 7); g.fill();
    g.fillStyle = '#c9c6be'; g.fillRect(x + 8, y + 90, 176, 32); g.fillStyle = 'rgba(40,38,34,.25)'; g.fillRect(x + 8, y + 90, 176, 2); g.fillRect(x + 8, y + 120, 176, 3); for (let k = 14; k < 182; k += 9) g.fillRect(x + k, y + 95, 1.4, 22);
    if (r(0, 1) < 0.3) { let a = x + 26; for (let k = 0; k < 5; k++) { g.fillStyle = ['#f3f1ec', '#aebccb', '#c98d86', '#e6d8a8'][r(0, 4) | 0]; g.fillRect(a, y + 64, 12, r(18, 30)); a += 17; } }
  }
}

// Eight photographed fronts in one texture, each on a layer of its own so that it can repeat. Their windows are marked in the alpha.
export function facades(picture, panes, size) {
  const paint = () => {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), all = new Uint8Array(size * size * 4 * 10);
    c.width = c.height = size;
    g.imageSmoothingQuality = 'high';
    for (let i = 0; i < 8; i++) {
      const read = im => { const w = im.width / 4, h = im.height / 2; g.drawImage(im, i % 4 * w, (i >> 2) * h, w, h, 0, 0, size, size); return g.getImageData(0, 0, size, size).data; };
      const out = all.subarray(i * size * size * 4, (i + 1) * size * size * 4);
      out.set(read(picture));
      const glass = read(panes);
      for (let k = 0; k < glass.length; k += 4) out[k + 3] = glass[k];
    }
    [paris, tokyo].forEach((draw, i) => { g.clearRect(0, 0, size, size); g.save(); g.scale(size / 768, size / 768); draw(g); g.restore(); const d = g.getImageData(0, 0, size, size).data, out = all.subarray((8 + i) * size * size * 4); out.set(d);
      for (let k = 0; k < d.length; k += 4) { const glass = d[k + 2] > d[k] + 14; out[k + 3] = glass ? 255 : 0; } });
    return all;
  };
  const t = new THREE.DataArrayTexture(paint(), size, size, 10);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null; }; // the graphics chip has it now
  t.again = () => { t.image.data = paint(); t.needsUpdate = true; }; // and lost it
  return t;
}
export const lamps = { value: 0 }; // the share of windows with a light on

export function wallMaterial(texture) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { walls: { value: texture }, lamps, night, dusk, level });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float level; attribute vec4 look; attribute vec3 tint; varying vec2 vCell; flat varying vec4 vLook; varying vec3 vTint; varying float vUp; flat varying vec3 vWall;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCell=uv; vLook=look; vTint=tint; vUp=(modelMatrix*vec4(position,1.)).y-level; vWall=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2DArray walls; uniform float lamps, dusk; varying vec2 vCell; flat varying vec4 vLook; varying vec3 vTint; varying float vUp;
      flat varying vec3 vWall; const vec2 SIZES[${LOOKS.length}]=vec2[${LOOKS.length}](${LOOKS.map(l => `vec2(${l[2].toFixed(1)},${l[3].toFixed(1)})`).join()});
      float smear(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*4375.85453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
      vec4 shot; vec2 pane; vec3 dice; float grounded, near_, glass, reveal;`)
      .replace('#include <map_fragment>', `
        // Which way he looks at the wall: along it, up it and into it, counted in windows.
        vec3 wallN=normalize(vWall), wallT=vec3(wallN.z,0.,-wallN.x), ray=normalize(vWorld-cameraPosition);
        vec3 into=vec3(dot(ray,wallT)/SIZES[int(vLook.x+.5)].x,ray.y/SIZES[int(vLook.x+.5)].y,max(-dot(ray,wallN),.04)); // what one unit deep is worth
        vec2 fine=fwidth(vCell); near_=1.-smoothstep(.06,.3,max(fine.x,fine.y));
        vec2 deep=clamp(into.xy/into.z*1.1,-.35,.35)*near_, sheet=vec2(1./vLook.y,-1./vLook.z);
        shot=texture(walls,vec3(vCell*sheet,vLook.x));
        vec4 back=textureGrad(walls,vec3((vCell+deep)*sheet,vLook.x),dFdx(vCell*sheet),dFdy(vCell*sheet));
        reveal=shot.a*(1.-back.a)*near_; // the side of the hole that the window sits in
        glass=shot.a*mix(1.,back.a,near_);
        vec2 at_=vCell+deep; pane=floor(at_); dice=fract(sin(vec3(dot(pane+vLook.w,vec2(12.9898,78.233)),dot(pane-vLook.w,vec2(39.346,11.135)),dot(pane,vec2(73.156,52.235))+vLook.w))*43758.5453);
        grounded=.55+.45*smoothstep(-10.,70.,vUp); // darker down in the street
        vec3 wallC=shot.rgb*vTint; wallC.b=min(wallC.b,wallC.g*1.08); wallC=mix(vec3(dot(wallC,vec3(.3,.59,.11)))*vec3(1.04,1.,.94),wallC,.68); // paint and brick, bleached by years of sun
        { float run=dot(vWorld-floor(vWorld/4096.+.5)*4096.,wallT), wide=fwidth(run)+fwidth(vUp), up=fract(vCell.y); // water off every sill, soot in the joints, patches that were painted over
          float far=1.-smoothstep(.12,.7,wide);
          if(far>0.){ float drip=smear(vec2(run*2.1,vUp*.11))*.6+smear(vec2(run*5.3,vUp*.2)+9.)*.4; wallC*=1.-far*.5*smoothstep(.5,.8,drip)*(.45+.55*smoothstep(.35,.0,up)); }
          wallC*=.68+.44*smear(vec2(run,vUp)*.055+vLook.w);
          float mend=step(.86,fract(sin(dot(floor(vec2(run/19.,vUp/11.)+vLook.w),vec2(12.99,78.23)))*4375.5)); wallC*=1.+mend*.1; }
        diffuseColor.rgb=mix(wallC,mix(shot.rgb*.42,shot.rgb*.07,near_),shot.a);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.32,.3)*vTint,reveal);
        diffuseColor.rgb*=.82+.36*texture(walls,vec3(vCell*sheet/7.3,vLook.x)).g; // rain and soot, unevenly
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),.35)*.7,night*.6);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.9,.05,glass);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mix(.62,.0,near_)*glass;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor=mix(material.specularColor,vec3(.13,.15,.16),glass*near_);')
      .replace('#include <normal_fragment_maps>', `
        { // every pane hangs a little out of true, so each one mirrors its own bit of sky
          float k=1.-smoothstep(.25,.8,max(fine.x,fine.y));
          normal=normalize(normal+k*glass*(dice.x-.5)*.09*(viewMatrix*vec4(wallT,0.)).xyz+k*glass*vec3(0.,(dice.y-.5)*.07,0.));
        }`)
      .replace('#include <emissivemap_fragment>', `
        { float blur=smoothstep(.3,1.,max(fine.x,fine.y)), up=fract(at_.y);
          float some=lamps*(vLook.x>1.5&&vLook.x<5.5?.4:1.), on=mix(step(dice.z,some)*(.35+.65*dice.x),some*.42,blur); // offices: most have gone home
          vec3 glow=mix(mix(vec3(1.,.5,.2),vec3(1.,.78,.5),dice.y),vec3(.94,.97,1.),night*.12), flat_=shot.a*on*(.35+.75*up)*glow*(.5*dusk+1.7*night)*(.4+shot.g*1.2), room=vec3(0.);
          if(near_>0.&&glass>.01){ // behind the glass is a room: follow his eye to the wall, floor or ceiling it meets
            vec3 p=vec3(fract(at_),0.), d=vec3(into.xy,into.z/14.), t=(step(0.,d)-p)/(d+vec3(1e-5)); float far=min(t.x,min(t.y,t.z)); vec3 h=p+d*far;
            vec3 paint=mix(vec3(.62,.55,.46),vec3(.42,.5,.54),dice.y)*(.7+.5*dice.x);
            vec3 c=paint; float lampAt=length((h.xz-vec2(.5,.45))*vec2(1.,1.3));
            if(far==t.y) c=d.y>0.?vec3(.7)+on*5.*step(lampAt,.13):vec3(.24,.17,.12);
            else if(far==t.z){ vec2 q=h.xy; c*=1.-.55*step(abs(q.x-.3-.4*dice.z),.13)*step(q.y,.62); c=mix(c,vec3(.75,.6,.4)*(dice.zxy*.7+.3),step(abs(q.x-.72+.4*dice.x),.1)*step(abs(q.y-.6),.12)); c*=1.-.6*step(q.y,.24+.1*dice.y)*step(.3,fract(q.x*1.5+dice.x)); }
            c*=.35+.65*exp(-h.z*1.1);
            float blind=step(dice.x,vLook.x>1.5&&vLook.x<5.5?.16:.4)*.85*step(1.-dice.z*.75,p.y); c=mix(c,vec3(.7,.66,.58)*(.55+.45*step(.35,fract(p.y*26.))),blind*(.5+.5*step(.5,dice.y)));
            float curtain=step(.7,dice.y)*(smoothstep(.26,.2,p.x)+smoothstep(.74,.8,p.x)); c=mix(c,mix(vec3(.6,.52,.44),vec3(.5,.2,.16),step(.93,dice.y))*(.75+.25*sin(p.x*95.)),clamp(curtain,0.,1.));
            room=c*(on*glow*(1.05*dusk+.85*night+.35*(1.-dusk)*(1.-night))+(1.-night)*mix(.17,.05,dusk)*exp(-h.z*2.2))*(1.-.5*night);
          }
          totalEmissiveRadiance+=mix(flat_,room*glass*.9,near_); }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=grounded; reflectedLight.indirectSpecular*=grounded;');
  };
  return m;
}

// Collects flat walls with a front on them.
export class Walls {
  constructor() { this.position = []; this.normal = []; this.uv = []; this.tint = []; this.look = []; this.index = []; }
  // Four corners in the order bottom left, bottom right, top right, top left, as seen from outside.
  quad(corners, normal, u0, u1, v0, v1, look, tint, seed) {
    const a = this.position.length / 3, l = LOOKS[look], c = new THREE.Color(tint);
    corners.forEach((p, i) => { this.position.push(...p); this.normal.push(...normal); this.uv.push(i % 3 ? u1 : u0, i > 1 ? v1 : v0); this.tint.push(c.r, c.g, c.b); this.look.push(look, l[0], l[1], seed); });
    this.index.push(a, a + 1, a + 2, a, a + 2, a + 3);
  }
  // A block with a front on every side: m: where the middle of its foot is; w, h, l: its size.
  block(m, w, y, h, l, look, tint, seed) {
    const [, , bay, floor] = LOOKS[look], v = new THREE.Vector3(), turn = new THREE.Matrix3().setFromMatrix4(m);
    for (const [x, z, span] of [[0, 1, w], [1, 0, l], [0, -1, w], [-1, 0, l]]) {
      const across = [z, -x], bays = Math.max(1, Math.round(span / bay)), from = seed * (3 + x + 2 * z) % 7 | 0;
      const corner = (s, up) => { v.set(x * w / 2 + across[0] * s * span / 2, y + up * h, z * l / 2 + across[1] * s * span / 2).applyMatrix4(m); return [v.x, v.y, v.z]; };
      const n = v.set(x, 0, z).applyMatrix3(turn).toArray();
      this.quad([corner(-1, 0), corner(1, 0), corner(1, 1), corner(-1, 1)], n, from, from + bays, seed % 5, seed % 5 + Math.round(h / floor), look, tint, seed);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [k, size] of [['position', 3], ['normal', 3], ['uv', 2], ['tint', 3], ['look', 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(this[k], size));
    g.setIndex(this.index);
    return g;
  }
}

// Things on roofs: a parapet, boxes and pipes, now and then a water tank.
const TANK = '#5b3d2a', GREY = '#8d8b86';
export function roof(trim, m, w, y, l, colour, busy = true) {
  const add = (g, c, x, h, z) => trim.add('trim', g, c, m.clone().multiply(at(x, y + h, z)));
  add(box(w - 1, 0.2, l - 1), '#4b4743', 0, 0.1, 0);
  for (const s of [1, -1]) { add(box(w + 0.8, 2.6, 0.9), colour, 0, 1, s * (l / 2)); add(box(0.9, 2.6, l + 0.8), colour, s * (w / 2), 1, 0); }
  if (!busy) return;
  for (let k = 0; k < 3; k++) add(box(random(4, 9), random(2.5, 6), random(4, 9)), k ? GREY : '#6f6b66', random(-0.3, 0.3) * w, 2.5, random(-0.3, 0.3) * l);
  if (random() < 0.3 && w > 30) {
    const x = random(-0.25, 0.25) * w, z = random(-0.25, 0.25) * l;
    add(new THREE.CylinderGeometry(4.2, 4.2, 9, 12), TANK, x, 13, z); add(new THREE.ConeGeometry(4.8, 3.4, 12), '#3c332d', x, 19.2, z);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(tube([sx * 3, 0, sz * 3], [sx * 3, 9, sz * 3], 0.25, 0.25, 5), '#3a3532', x, 0, z);
  }
}

// The way a cell of the painted signs lies on a plane.
export function cell(g, name, u0 = 0, u1 = 1) {
  const { x, y, w, h } = CELLS[name], uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, x + (u0 + uv.getX(i) * (u1 - u0)) * w, y + uv.getY(i) * h);
  return g;
}
const SHOPS = ['surf', 'tacos', 'coffee', 'pizza', 'barber', 'bikes', 'diner', 'tattoo', 'ice', 'arcade', 'market', 'lobby'], BLANK = ['shutter', 'posters', 'brick'];
const AWNINGS = ['awning0', 'awning1', 'awning2', 'awning3'];

export function buildCity({ scene, phone, asphalt, asphaltN, slabs, pavers, soil, palm, walls, glow }) {
  const group = new THREE.Group(), front = lit(wallMaterial(walls), 0.3);
  const signs = paintSigns(), shopfronts = lit(patch(new THREE.MeshStandardMaterial({ map: signs.colour, emissiveMap: signs.light, roughnessMap: signs.gloss, emissive: '#ffffff', roughness: 0.95, side: THREE.DoubleSide }), { frontAt: indoors.at, frontSize: indoors.size, frontOpen: indoors.open }, 'uniform vec4 frontAt, frontSize; uniform float frontOpen;', {
    // The front of the shop he is walking up to: its painted glass and door give way to the real room behind them.
    map_fragment: `if(frontSize.x>0.){ vec2 p=vSpot.xz-frontAt.xy; float along=(p.x*frontAt.w-p.y*frontAt.z)/frontSize.x, up=vSpot.y-frontSize.w, out_=dot(p,frontAt.zw);
      vec2 eye_=cameraPosition.xz-frontAt.xy; bool in_=abs(eye_.x*frontAt.w-eye_.y*frontAt.z)<frontSize.x*.5&&dot(eye_,frontAt.zw)>-frontSize.y;
      if((in_||!gl_FrontFacing)&&up<14.1&&abs(along)<.505&&out_<-.06&&out_>-frontSize.y-.2) discard; // other fronts are not seen from inside this one
      if(abs(dot(p,frontAt.zw)-.02)<.1&&up<9.72&&(along>${DOOR[0]}&&along<${DOOR[1]}||along>${PANE[0].toFixed(3)}&&along<${PANE[1]}&&up>${PANE[2]})&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<frontOpen) discard; }`,
    lights_physical_fragment: 'material.specularColor=mix(material.specularColor,vec3(.12,.14,.15),smoothstep(.45,.15,texture2D(roughnessMap,vRoughnessMapUv).g));' }), 0.6);
  const trims = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), 0.7), bright = new THREE.MeshBasicMaterial({ vertexColors: true });

  // ---- The ground: streets with their paint, then the blocks a kerb higher.
  const streets = patch(new THREE.MeshStandardMaterial({ map: asphalt, normalMap: asphaltN, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.88 }), { night }, `${LAMPLIGHT}
    float band(float x,float at,float half_,float soft){return 1.-smoothstep(half_-soft,half_+soft,abs(x-at));}`, {
    map_fragment: `{
      vec2 p=vSpot.xz; vec3 near=diffuseColor.rgb, broad=texture2D(map,p.yx/61.).rgb;
      float soft=max(max(fwidth(p.x),fwidth(p.y)),.02), inner=step(abs(p.x),${SIDE}.);
      float ax=mix(400.,abs(abs(p.x)-93.),inner), cz=abs(mod(p.y+${(-CROSS[0] + PITCH / 2).toFixed(1)},${PITCH}.)-${(PITCH / 2).toFixed(1)});
      float onA=step(ax,17.), onC=step(cz,17.);
      vec3 c=near*vec3(1.02,1.,.96)*(.5+.42*smoothstep(.12,.36,broad.r));
      c*=1.-.2*onA*(1.-onC)*band(ax,4.6,1.2,.9)-.2*onC*(1.-onA)*band(cz,4.6,1.2,.9);
      c*=1.-.3*onA*(1.-onC)*smoothstep(13.,17.,ax)-.3*onC*(1.-onA)*smoothstep(13.,17.,cz);
      float yellow=onA*step(27.,cz)*band(ax,.42,.17,soft)+onC*step(27.,ax)*inner*band(cz,.42,.17,soft);
      float white=onA*step(ax,15.6)*band(cz,22.4,3.3,soft)*band(mod(p.x,2.6),1.3,.62,soft)+onC*step(cz,15.6)*band(ax,22.4,3.3,soft)*band(mod(p.y,2.6),1.3,.62,soft);
      white+=onA*step(ax,16.)*band(cz,28.,.55,soft)*.9+onC*step(cz,16.)*band(ax,28.,.55,soft)*.9;
      white+=(onA*step(33.,cz)*(band(ax,10.3,.14,soft)+step(10.3,ax)*band(mod(p.y+9.7,19.5),9.7,.14,soft))+onC*step(33.,ax)*inner*(band(cz,10.3,.14,soft)+step(10.3,cz)*band(mod(p.x,19.5),9.7,.14,soft)))*.8;
      float worn=smoothstep(.16,.3,near.r+broad.r*.5)*.6+.34, paint=clamp(white+yellow,0.,1.)*worn;
      c=mix(c,mix(vec3(.6,.58,.54),vec3(.58,.33,.06),step(white,yellow)),paint);
      diffuseColor.rgb=mix(c,mix(c,vec3(dot(c,vec3(.3,.59,.11))),.35)*.5,night*.8);
    }`,
    emissivemap_fragment: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.55)*3.*lamplight(vSpot,1.);',
  });
  const plane = (x0, x1, z0, z1, y, material) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 66, p.getZ(i));
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  plane(-SIDE, SIDE, NORTH, SOUTH, 0, streets);
  plane(-900, -333, NORTH - 20, 500, -0.02, streets);

  // Pavements: big slabs, with a paler kerbstone along the edge. dirt: 0 at the kerb, 1 inside.
  const paving = (map, scale, tone) => patch(new THREE.MeshStandardMaterial({ map, roughness: 0.84 }), { night }, `${LAMPLIGHT}varying float vDirt;`, {
    map_fragment: `{
      vec3 slab=texture2D(map,vSpot.xz/${scale}.).rgb; float grey=dot(slab,vec3(.3,.59,.11));
      vec3 c=mix(vec3(grey),slab,.35)*vec3(${tone})*(.72+.5*texture2D(map,vSpot.zx/${scale * 9}.).g);
      c=mix(vec3(.42,.41,.39)*(.8+grey*.5),c,smoothstep(.55,.7,vDirt));
      diffuseColor.rgb=mix(c,mix(c,vec3(dot(c,vec3(.3,.59,.11))),.35)*.55,night*.8);
    }`,
    emissivemap_fragment: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.55)*3.*lamplight(vSpot,1.);',
  }, true);
  const slab = paving(slabs, 18, '1.18,1.12,1.04'), square = paving(pavers, 15, '1.1,1.05,.98');
  // A slab with round corners: rings of points from the street up over the kerb and in.
  function platforms(list, material, y = KERB) {
    const pos = [], nor = [], edge = [], idx = [];
    for (const b of list) {
      const rings = [[0, 0, 0, 1, 0], [0, y, 0, 1, 0], [0, y, 0, 0, 0], [0.9, y, 0.6, 0, 1], [1.1, y, 1, 0, 1]], n = 32, first = pos.length / 3, r = 7;
      for (const [inset, up, e, side, flat] of rings) for (let i = 0; i < n; i++) {
        const q = i / 8 | 0, a = (q + (i % 8) / 7) * Math.PI / 2, cx = [1, -1, -1, 1][q], cz = [1, 1, -1, -1][q], x = Math.cos(a), z = Math.sin(a);
        pos.push((cx > 0 ? b.x1 - r : b.x0 + r) + x * (r - inset), up, (cz > 0 ? b.z1 - r : b.z0 + r) + z * (r - inset));
        side ? nor.push(x, 0, z) : nor.push(0, 1, 0);
        edge.push(flat ? 1 : e);
      }
      for (const k of [0, 2, 3]) for (let i = 0; i < n; i++) { const a = first + k * n + i, b2 = first + k * n + (i + 1) % n; idx.push(a, a + n, b2, b2, a + n, b2 + n); }
      const mid = pos.length / 3;
      pos.push((b.x0 + b.x1) / 2, y, (b.z0 + b.z1) / 2); nor.push(0, 1, 0); edge.push(1);
      for (let i = 0; i < n; i++) idx.push(first + 4 * n + i, mid, first + 4 * n + (i + 1) % n);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setAttribute('dirt', new THREE.Float32BufferAttribute(edge, 1));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, material);
    m.receiveShadow = true;
    group.add(m);
    return m;
  }
  platforms([...town.BLOCKS.filter(b => b.use === 'built' || b.use === 'park'), ...town.ENDS], slab);
  platforms(town.BLOCKS.filter(b => b.use === 'plaza'), square);
  platforms(town.BLOCKS.filter(b => b.use === 'lot'), slab);
  platforms(Array.from({ length: town.OUT_ROWS }, (_, r) => { const z1 = CROSS[0] + (4 - r) * PITCH - HALF_STREET; return { x0: -580, x1: -336, z0: z1 - PITCH + 2 * HALF_STREET, z1 }; }), slab);

  // ---- Buildings, a row of blocks at a time.
  const rows = {}, set = key => rows[key] ||= { walls: new Walls(), trim: new Mesher(), shops: new Mesher(), count: 0 };
  let hand = [];
  const next = () => { if (!hand.length) hand = [...SHOPS].sort(() => random() - 0.5); return hand.pop(); }; // so that the same shop never stands twice in a row
  const shopSide = (o, x, z, dx, dz, length, plain) => { // a strip of shops: starts at x, z, runs along dx, dz, and faces to the right of that
    const n = Math.max(1, Math.round(length / 26)), w = length / n, nx = dz, nz = -dx, face = Math.atan2(nx, nz);
    for (let i = 0; i < n; i++) {
      const cx = x + dx * (i + 0.5) * w, cz = z + dz * (i + 0.5) * w, shut = plain ? BLANK[random(0, BLANK.length) | 0] : random() < 0.1 && i ? 'shutter' : '', name = shut || next(); // the first of every row is open, so every building has a way in
      if (!shut) UNITS.push({ x: cx, z: cz, nx, nz, face, w, name });
      o.shops.add('shop', cell(new THREE.PlaneGeometry(w, SHOP), name), '#fff', at(cx + nx * 0.02, KERB + SHOP / 2, cz + nz * 0.02, 0, face));
      if (!plain && random() < 0.6) {
        const cloth = AWNINGS[random(0, 4) | 0];
        o.shops.add('shop', cell(new THREE.PlaneGeometry(w * 0.86, 5.4), cloth).rotateX(-1.05), '#fff', at(cx + nx * 2.4, KERB + 9.7, cz + nz * 2.4, 0, face));
        o.shops.add('shop', cell(new THREE.PlaneGeometry(w * 0.86, 0.9), cloth), '#fff', at(cx + nx * 4.72, KERB + 7.95, cz + nz * 4.72, 0, face));
      }
    }
  };
  for (const b of town.BUILDINGS) {
    const o = set(`${b.out ? 'out' : 'in'}${b.row}${b.back ? 'b' : ''}`), w = b.x1 - b.x0, l = b.z1 - b.z0, m = at((b.x0 + b.x1) / 2, 0, (b.z0 + b.z1) / 2), floor = LOOKS[b.look][3];
    const base = KERB + SHOP, h = b.floors * floor, stone = b.look > 5 ? new THREE.Color(b.tint).multiplyScalar(0.92) : ['#b9ab98', '#8a7466', '#4a5058', '#d8d8d4', '#7b6a5e', '#7d7f82'][b.look];
    const split = b.floors > 12 ? 0.66 : 1, low = Math.round(b.floors * split) * floor;
    {
      o.walls.block(m, w, base, low, l, b.look, b.tint, b.seed);
      if (split < 1) { o.walls.block(m, w * 0.74, base + low, h - low, l * 0.8, b.look, b.tint, b.seed + 3); roof(o.trim, m, w, base + low, l, stone, false); }
      // A ledge over the shops, a cornice under the roof, and on the hotels a rib or two between.
      for (const [y, out, tall] of [[base, 0.9, 0.9], ...(b.look > 5 ? Array.from({ length: Math.min(9, b.floors) }, (_, i) => [base + (i + 1) * floor, 0.55, 0.35]) : []), [base + low - 0.6, 0.8, 1.2]]) o.trim.add('trim', box(w + out * 2, tall, l + out * 2), stone, m.clone().multiply(at(0, y, 0)));
      const plain = [b.face < 0, b.face > 0, false, false];
      shopSide(o, b.x1, b.z0, 0, 1, l, plain[0]); shopSide(o, b.x0, b.z1, 0, -1, l, plain[1]);
      shopSide(o, b.x1, b.z1, -1, 0, w, !b.ends[0]);
      shopSide(o, b.x0, b.z0, 1, 0, w, !b.ends[1]);
    }
    roof(o.trim, split < 1 ? m.clone().scale(new THREE.Vector3(0.74, 1, 0.8)) : m, w, base + h, l, stone);
    // What people hang on a front: balconies, air conditioners, pipes. They stand out from the wall, so the sun draws them on it.
    if (!b.back && (b.look < 2 || b.look > 5)) {
      const s = b.face, wall = s > 0 ? b.x1 : b.x0, bays = Math.round(l / 10.5), up = Math.min(Math.round(low / floor), b.out ? 5 : 8), iron = random() < 0.5 ? '#2b2c30' : '#d9d8d2', balconies = b.look > 5 && random() < 0.6, every = random() < 0.5 ? 1 : 2, shift = random(0, 2) | 0;
      for (let i = 0; i < bays; i++) {
        const z = b.z0 + (i + 0.5) * l / bays;
        for (let f = 0; f < up; f++) {
          const y = base + f * floor;
          if (balconies && f && (i + shift) % every === 0) {
            o.trim.add('trim', box(3.6, 0.45, 8.6), stone, at(wall + s * 1.8, y + 0.9, z)).add('trim', box(0.16, 0.18, 8.6), iron, at(wall + s * 3.5, y + 4.2, z));
            for (const e of [-1, 1]) o.trim.add('trim', box(3.5, 0.18, 0.16), iron, at(wall + s * 1.8, y + 4.2, z + e * 4.22));
            for (let k = -5; k <= 5; k++) o.trim.add('trim', box(0.1, 3.1, 0.1), iron, at(wall + s * 3.5, y + 2.6, z + k * 0.84));
          } else if (random() < (b.look < 2 ? 0.16 : 0.09)) {
            const x = wall + s * 0.75, zz = z + random(-1.6, 1.6);
            o.trim.add('trim', box(1.5, 1.5, 2.4), '#c4c2b9', at(x, y + 2.4, zz)).add('trim', box(0.08, 1.1, 1.8), '#55585a', at(x + s * 0.77, y + 2.4, zz));
          }
        }
        if (i && random() < 0.3) o.trim.add('trim', box(0.42, low, 0.42), b.look > 5 ? stone : '#4c4743', at(wall + s * 0.3, base + low / 2, b.z0 + i * l / bays));
      }
    }
    // A sign down the corner of some, and hoardings on roofs that can be seen from the road.
    const side = b.face, x = side > 0 ? b.x1 : b.x0;
    if (!b.back && b.floors > 3 && random() < 0.5) {
      const name = ['blade0', 'blade1', 'blade2', 'blade3'][random(0, 4) | 0], z = b.z0 + random(5, l - 5), g = cell(new THREE.PlaneGeometry(5.6, 21), name);
      o.shops.add('shop', g, '#fff', at(x + side * 3.6, base + 14, z + 0.3)).add('shop', g, '#fff', at(x + side * 3.6, base + 14, z - 0.3, 0, Math.PI));
      o.trim.add('trim', box(6, 21.4, 0.5), '#26262a', at(x + side * 3.6, base + 14, z));
    }
    if (!b.back && !b.out && b.floors < 9 && w > 40 && random() < 0.34) {
      const y = base + h + 11, g = cell(new THREE.PlaneGeometry(34, 17), ['board0', 'board1', 'board2', 'board3'][random(0, 4) | 0]), mz = (b.z0 + b.z1) / 2, mx = (b.x0 + b.x1) / 2;
      o.shops.add('shop', g, '#fff', at(mx, y + 3, mz + 0.4)).add('shop', g, '#fff', at(mx, y + 3, mz - 0.4, 0, Math.PI));
      o.trim.add('trim', box(35, 18, 0.6), '#33343a', at(mx, y + 3, mz));
      for (const s of [-12, 0, 12]) o.trim.add('trim', box(0.7, 12, 0.7), '#33343a', at(mx + s, y - 8, mz));
    }
  }
  const chunks = [];
  for (const o of Object.values(rows)) {
    const parts = [new THREE.Mesh(o.walls.geometry(), front)];
    if (o.trim.sets.trim) parts.push(new THREE.Mesh(o.trim.geometry('trim'), trims));
    if (o.shops.sets.shop) parts.push(new THREE.Mesh(o.shops.geometry('shop'), shopfronts));
    for (const p of parts) { p.receiveShadow = true; group.add(p); }
    parts[0].castShadow = true; // the towers shade the streets
    chunks.push(parts);
  }

  // ---- Parks, the square and the car park.
  const grounds = new Mesher(), decor = new Mesher(), lawn = { pos: [], nor: [], uv: [], bare: [], idx: [] };
  for (const b of town.BLOCKS) {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    if (b.use === 'park') {
      const n = 16, first = lawn.pos.length / 3;
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
        const x = b.x0 + 10 + (b.x1 - b.x0 - 20) * i / n, z = b.z0 + 10 + (b.z1 - b.z0 - 20) * j / n;
        lawn.pos.push(x, KERB + 0.05, z); lawn.nor.push(0, 1, 0); lawn.uv.push(x / 6400 + 0.5, 0.5 - z / 8400); lawn.bare.push(Math.abs(Math.abs(x - cx) - Math.abs(z - cz)) < 6 ? 0.8 : 0);
        if (i < n && j < n) { const a = first + j * (n + 1) + i; lawn.idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
      }
      decor.add('shop', cell(new THREE.PlaneGeometry(56, 32), 'court').rotateX(-Math.PI / 2), '#fff', at(cx, KERB + 0.1, cz));
      for (const s of [1, -1]) grounds.add('trim', tube([cx + s * 29, 0, cz], [cx + s * 29, 11, cz], 0.3, 0.3, 6), '#45484d').add('trim', tube([cx + s * 29, 11, cz], [cx + s * 25.5, 11.5, cz], 0.2, 0.2, 5), '#45484d').add('trim', box(0.3, 3.4, 5.4), '#e8e6e0', at(cx + s * 25.4, 11, cz)).add('trim', new THREE.TorusGeometry(0.75, 0.08, 5, 14).rotateX(Math.PI / 2), '#e2561f', at(cx + s * 24.4, 9.4, cz));
    }
    if (b.use === 'plaza') {
      grounds.add('trim', new THREE.CylinderGeometry(13, 13.6, 2.2, 36, 1, true), '#cfc6b8', at(cx, 1.3, cz)).add('trim', new THREE.TorusGeometry(12.7, 0.6, 6, 40).rotateX(Math.PI / 2), '#ddd5c7', at(cx, 2.4, cz))
        .add('trim', new THREE.CylinderGeometry(3, 4.2, 6, 14), '#cfc6b8', at(cx, 3, cz)).add('trim', new THREE.CylinderGeometry(6.4, 2, 1.5, 24), '#ddd5c7', at(cx, 6.6, cz)).add('trim', new THREE.SphereGeometry(2, 16, 10), '#c79a55', at(cx, 9.2, cz));
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.39; bench(grounds, cx + Math.cos(a) * 25, cz + Math.sin(a) * 25, -a + Math.PI / 2); }
    }
    if (b.use === 'lot') {
      plane(b.x0 + 9, b.x1 - 9, b.z0 + 9, b.z1 - 9, KERB + 0.04, tar(asphalt));
      for (const z of [b.z1 - 34, b.z1 - 62, b.z0 + 62, b.z0 + 34]) for (let x = b.x0 + 13.2; x < b.x1 - 10; x += 9.6) grounds.add('trim', new THREE.PlaneGeometry(0.4, 17).rotateX(-Math.PI / 2), '#b9b4aa', at(x, KERB + 0.09, z));
    }
  }
  const lawns = new THREE.BufferGeometry();
  for (const [k, list, size] of [['position', lawn.pos, 3], ['normal', lawn.nor, 3], ['uv', lawn.uv, 2], ['dirt', lawn.bare, 1]]) lawns.setAttribute(k, new THREE.Float32BufferAttribute(list, size));
  lawns.setIndex(lawn.idx);
  for (const [g, m] of [[lawns, soil], [grounds.geometry('trim'), trims], [decor.geometry('shop'), shopfronts]]) { const o = new THREE.Mesh(g, m); o.receiveShadow = true; group.add(o); }

  // ---- Lamps, signals, benches, bins and trees along the streets.
  const lamp = new Mesher(), head = new Mesher();
  lamp.add('trim', tube([0, 0, 0], [0, 1.6, 0], 0.62, 0.5, 8), '#2b2d31').add('trim', tube([0, 1, 0], [0, 23, 0], 0.3, 0.2, 7), '#2f3136').add('trim', tube([0, 23, 0], [-6.4, 24.2, 0], 0.15, 0.12, 5), '#2f3136').add('trim', box(2.6, 0.35, 0.9), '#2f3136', at(-6.8, 24.3, 0));
  head.add('glow', box(2.2, 0.1, 0.7), '#fff', at(-6.8, 24.08, 0));
  const byZ = list => list.sort((a, b) => a.elements[14] - b.elements[14]);
  const lampsAt = byZ(town.POSTS.filter(p => p.kind === 'lamp').map(p => at(p.x, 0, p.z, 0, Math.abs(p.x) > 93 === p.x > 0 ? 0 : Math.PI)));
  group.add(scatter(lamp.geometry('trim'), trims, lampsAt, true, 5), scatter(head.geometry('glow'), glow, lampsAt, false, 5));
  // Signals: an arm over the road with three lamps in a box. Those along the highway stay green; in the streets they take turns.
  const signal = new Mesher(), colours = ['#ff4a3a', '#ffb52e', '#63ffae'].map(() => new Mesher()), arm = 13;
  signal.add('trim', tube([0, 0, 0], [0, 19, 0], 0.4, 0.28, 8), '#2f3136').add('trim', tube([0, 18, 0], [-arm, 19.2, 0], 0.22, 0.16, 6), '#2f3136');
  for (const x of [-arm + 0.6, -arm * 0.5]) {
    signal.add('trim', box(1.7, 4.6, 1), '#17181a', at(x, 17.6, 0));
    for (const s of [1, -1]) [[1.4, '#3a0d0a', '#ff4a3a'], [0, '#3a2a08', '#ffb52e'], [-1.4, '#0b2f1c', '#63ffae']].forEach(([y, off, on], i) => {
      signal.add('trim', new THREE.CircleGeometry(0.55, 12), off, at(x, 17.6 + y, s * 0.52, 0, s > 0 ? 0 : Math.PI));
      colours[i].add('glow', new THREE.CircleGeometry(0.56, 12), on, at(x, 17.6 + y, s * 0.54, 0, s > 0 ? 0 : Math.PI));
    });
  }
  const signalsAt = [], alongAt = [], acrossAt = [];
  for (const z of CROSS) {
    for (const x of town.AVENUES) { alongAt.push(at(x + 19.4, 0, z - 20), at(x - 19.4, 0, z + 20, 0, Math.PI)); acrossAt.push(at(x + 20, 0, z + 19.4, 0, -Math.PI / 2), at(x - 20, 0, z - 19.4, 0, Math.PI / 2)); }
    signalsAt.push(at(-336, 0, z + 22, 0, Math.PI).multiply(new THREE.Matrix4().makeScale(1.5, 1.12, 1.2)), at(-264.5, 0, z - 22).multiply(new THREE.Matrix4().makeScale(1.5, 1.12, 1.2)), at(264.5, 0, z + 22, 0, Math.PI).multiply(new THREE.Matrix4().makeScale(1.5, 1.12, 1.2)));
  }
  for (const l of [signalsAt, alongAt, acrossAt]) byZ(l);
  group.add(scatter(signal.geometry('trim'), trims, byZ([...signalsAt, ...alongAt, ...acrossAt]), true, 5), scatter(colours[2].geometry('glow'), bright, signalsAt, false, 5));
  // [red, amber, green] for the avenues, and for the streets across. One of each three shows.
  const lampsLit = [alongAt, acrossAt].map(l => colours.map(m => { const g = scatter(m.geometry('glow'), bright, l, false, 3); group.add(g); return g; }));
  const signals = time => lampsLit.forEach((three, across) => { const on = light(time, !!across); three.forEach((g, i) => { g.visible = i === on; }); });
  signals(0);
  // Bins, hydrants, boxes for papers, planters and benches: all one shape list, stood out along the kerbs.
  const odds = {}, stand = (row, f, x, z, turn = 0) => { odds[row] ||= new Mesher(); f(odds[row], x, z, turn); };
  const KIT = [hydrant, bin, bench, planter, papers, bin, planter];
  for (const b of town.BLOCKS) for (const [x, side] of [[b.x0, 1], [b.x1, -1]]) for (let z = b.z0 + 16; z < b.z1 - 14; z += random(14, 30)) if (Math.abs(x) < 200 && town.POSTS.every(p => Math.hypot(p.x - x - side * 4, p.z - z) > 4)) stand(b.row, KIT[random(0, KIT.length) | 0], x + side * 3.4, z, side * Math.PI / 2);
  for (const o of Object.values(odds)) { const m = new THREE.Mesh(o.geometry('trim'), trims); m.castShadow = m.receiveShadow = true; group.add(m); }

  const stood = kind => town.POSTS.filter(p => p.kind === kind).sort((a, b) => a.z - b.z).map(p => at(p.x, KERB - 0.1, p.z, 0, p.turn).multiply(new THREE.Matrix4().makeScale(p.size, p.size, p.size)));
  for (const [g, m, far] of palm) group.add(scatter(g, m, stood('palm'), true, 8, { far }));
  const tree = broadleaf();
  for (const [g, m] of tree) group.add(scatter(g, m, stood('tree'), true, 2));

  // ---- Parked cars: the ones around the rider, the nearest in full detail.
  const cars = {}, spots = town.CARS.map(c => ({ ...c, matrix: at(c.x, Math.abs(c.x) < 76 && town.level(c.x, c.z) ? KERB : 0, c.z, 0, c.yaw), colour: new THREE.Color(c.kind === 'van' ? ['#e9e9e6', '#dcdcd8', '#23262b'][c.paint % 3] : COLOURS[c.paint % COLOURS.length]) }));
  const most = 40;
  for (const kind of new Set(spots.map(c => c.kind))) cars[kind] = [true, false].map(near => {
    const m = new THREE.InstancedMesh(model(kind, near), carPaint(), most);
    m.geometry.setAttribute('paint', new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage));
    m.geometry.setAttribute('lamps', new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4));
    m.geometry.setAttribute('motion', new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4));
    m.count = 0; m.frustumCulled = false; m.castShadow = near; m.receiveShadow = true;
    group.add(m);
    return m;
  });
  const under = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 160);
  under.renderOrder = 1; under.count = 0; under.frustumCulled = false;
  group.add(under);
  let since = 9;
  const look = new THREE.Vector3(), size = new THREE.Vector3();
  function parked(dt, camera) {
    if ((since += dt) < 0.15) return;
    since = 0;
    const { x, z } = camera.position, all = Object.values(cars).flat();
    camera.getWorldDirection(look);
    for (const m of all) m.count = 0;
    under.count = 0;
    if (x < SIDE + 160 && x > -SIDE - 160 && z > NORTH - 700 && z < SOUTH + 700) for (const c of spots) {
      const dx = c.x - x, dz = c.z - z, far = Math.hypot(dx, dz);
      if (far > (phone ? 420 : 620) || far > 30 && dx * look.x + dz * look.z < far * 0.25) continue;
      const m = cars[c.kind][far < (phone ? 60 : 100) ? 0 : 1];
      if (m.count >= most) continue;
      m.setMatrixAt(m.count, c.matrix); c.colour.toArray(m.geometry.attributes.paint.array, m.count * 3); m.geometry.attributes.motion.array[m.count * 4 + 3] = 0.3 + c.paint % 5 * 0.12;
      m.count++;
      if (far < 260 && under.count < 160) under.setMatrixAt(under.count++, M.copy(c.matrix).scale(size.set(6.4, 1, 15)).setPosition(c.matrix.elements[12], c.matrix.elements[13] + 0.05, c.matrix.elements[14]));
    }
    for (const m of all) if ((m.visible = m.count > 0)) { m.instanceMatrix.needsUpdate = true; m.geometry.attributes.paint.needsUpdate = m.geometry.attributes.motion.needsUpdate = true; }
    under.visible = under.count > 0; under.instanceMatrix.needsUpdate = true;
  }
  scene.add(group);
  return { group, front, signals, tree, trims, shopfronts, bright, paving, square, slab, chunks, update: parked, lights(day, sunset, dark) { lamps.value = dark ? 0.42 : sunset ? 0.3 : 0.03; shopfronts.emissiveIntensity = dark ? 0.9 : sunset ? 0.8 : 0.12; } };
}
const M = new THREE.Matrix4();
const tar = map => { const m = new THREE.MeshStandardMaterial({ map, color: '#9a9691', roughness: 0.9 }); return lit(m, 0.8); };

function put(o, x, z, turn) { const m = at(x, KERB, z, 0, turn); return (g, c, ...p) => o.add('trim', g, c, m.clone().multiply(at(...p))); }
function hydrant(o, x, z, turn) { const add = put(o, x, z, turn); add(new THREE.CylinderGeometry(0.36, 0.42, 1.9, 9), '#c22a1d', 0, 0.95, 0); add(new THREE.SphereGeometry(0.4, 9, 6), '#c22a1d', 0, 1.95, 0); add(new THREE.CylinderGeometry(0.2, 0.2, 1.3, 7).rotateZ(Math.PI / 2), '#d9d4c8', 0, 1.35, 0); }
function bin(o, x, z, turn) { const add = put(o, x, z, turn); add(new THREE.CylinderGeometry(0.85, 0.72, 2.7, 10), '#2f4a3c', 0, 1.35, 0); add(new THREE.CylinderGeometry(0.95, 0.95, 0.22, 10), '#1f2422', 0, 2.8, 0); }
export function bench(o, x, z, turn) { const add = put(o, x, z, turn); for (const y of [0, 1, 2]) add(box(5.4, 0.14, 0.42), '#8a5a34', 0, 1.35, -0.5 + y * 0.48); for (const y of [0, 1]) add(box(5.4, 0.42, 0.14), '#8a5a34', 0, 2.05 + y * 0.55, -0.82); for (const s of [1, -1]) { add(box(0.18, 1.35, 1.3), '#26282b', s * 2.2, 0.68, 0); add(box(0.18, 1.5, 0.16), '#26282b', s * 2.2, 2.1, -0.86); } }
function planter(o, x, z, turn) {
  const add = put(o, x, z, turn);
  add(box(4.6, 1.7, 1.9), '#b9b0a2', 0, 0.85, 0);
  for (let i = 0; i < 7; i++) add(new THREE.IcosahedronGeometry(random(0.6, 1.05), 0), ['#3f5a2a', '#55702f', '#6a7d38', '#b5476a'][random(0, 4) | 0], random(-1.8, 1.8), random(1.9, 2.5), random(-0.5, 0.5));
}
function papers(o, x, z, turn) { const add = put(o, x, z, turn); ['#c9391f', '#1f5fa8', '#e0a81c'].forEach((c, i) => { add(box(1.25, 2.3, 1.1), c, (i - 1) * 1.45, 1.75, 0); add(box(0.9, 0.8, 0.05), '#dfe4e6', (i - 1) * 1.45, 2.2, 0.57); add(box(0.3, 0.7, 0.3), '#222', (i - 1) * 1.45, 0.35, 0); }); }

// A tree with a round crown: a trunk that forks, and clumps of leaves on cards.
let broad = null;
export function broadleaf() {
  if (broad) return broad;
  const wood = new Mesher(), crown = new Mesher(), p = new THREE.Vector3();
  wood.add('wood', tube([0, 0, 0], [0.3, 9, 0], 1.05, 0.72, 8), '#6d5a48');
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; wood.add('wood', tube([0.3, 8.6, 0], [Math.cos(a) * 6, 16 + i % 2 * 3, Math.sin(a) * 6], 0.5, 0.18, 6), '#6d5a48'); }
  for (let i = 0; i < 62; i++) {
    const a = i * 2.4, y = 1 - 2 * (i + 0.5) / 62, r = Math.sqrt(1 - y * y), k = random(0.55, 1);
    p.set(Math.cos(a) * r * 9.5 * k, 19 + y * 6.4 * k, Math.sin(a) * r * 9.5 * k);
    const g = cutout(new THREE.PlaneGeometry(8.6, 8.6), LEAF.tree[i % 4]), n = g.attributes.normal, m = at(p.x, p.y, p.z, random(-0.7, 0.7), random(0, 6.28), random(0, 6.28)), out = p.clone().sub(new THREE.Vector3(0, 16, 0)).normalize();
    g.applyMatrix4(m);
    for (let j = 0; j < n.count; j++) n.setXYZ(j, out.x, out.y, out.z); // lit as one round crown
    crown.add('leaf', g, new THREE.Color(1.12, 1.02, 0.8).multiplyScalar((0.7 + 0.5 * (y * 0.5 + 0.5)) * (0.55 + 0.45 * k)));
  }
  const cards = dense(new THREE.MeshStandardMaterial({ map: greens.map, vertexColors: true, alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.8 }));
  broad = [[wood.geometry('wood'), lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), 0.8)], [crown.geometry('leaf'), lit(cards, 0.8)]];
  return broad;
}
