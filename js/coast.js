// The seaside along the first straight: promenade, beach, sea and the pier with its big wheel. And the headland
// where the coast ends, with the tunnel that takes the road through it to the city.
import * as THREE from 'three';
import { Mesher, at, box, tube } from './mesher.js';
import { patch, random, scatter, sweep, canvasTexture } from './kit.js';
import { night, dusk, lit, LAMPLIGHT } from './night.js';
import { frame, place, HALF } from './track.js';
import { TUNNEL } from './ramps.js';
import { cell, bench, broadleaf } from './city.js';
import { CROSS } from './town.js';
import { plant } from './land.js';
import { KIOSKS } from './units.js';
import { SEA, WALL, CAPE, shore, sand, cliffs, cover } from './beyond.js';
import { swell, tide } from './outlands.js';
export { SEA, WALL, shore, sand };

const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Small waves that repeat: their slopes, and their height in the alpha.
function ripples(n = 256) {
  const data = new Uint8Array(n * n * 4), waves = Array.from({ length: 34 }, (_, i) => { const f = 2 + i * 0.9, a = random(-1.15, 1.15); return [Math.round(Math.cos(a) * f) || 1, Math.round(Math.sin(a) * f), random(0, 6.28), 1 / f]; });
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) {
    let h = 0, dx = 0, dy = 0;
    for (const [fx, fy, p, a] of waves) { const q = (fx * x + fy * y) / n * 6.28318 + p, c = Math.cos(q) * a; h += Math.sin(q) * a; dx += c * fx; dy += c * fy; }
    data[k] = Math.max(0, Math.min(255, 128 + dx * 9)); data[k + 1] = Math.max(0, Math.min(255, 128 + dy * 9)); data[k + 2] = 255; data[k + 3] = Math.max(0, Math.min(255, 128 + h * 44));
  }
  const t = new THREE.DataTexture(data, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

export function buildCoast({ scene, sandMap, sandN, rock, green, asphalt, square, trims, bright, shopfronts, palm, phone, planks }) {
  const group = new THREE.Group(), clock = { value: 0 }, ripple = { value: ripples() };
  const add = (g, m, cast = false) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = cast; group.add(o); return o; };
  const sheet = (xs, zs, height, extra) => {
    const pos = [], uv = [], more = [], idx = [], n = xs.length;
    zs.forEach((z, j) => xs.forEach((x, i) => {
      const [px, py, e] = height(x, z);
      pos.push(px, py, z); uv.push(px / 21, z / 21); more.push(e);
      if (i < n - 1 && j < zs.length - 1) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    }));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('dirt', new THREE.Float32BufferAttribute(more, 1));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  const zs = [];
  for (let z = -4200; z <= 4200; z += Math.abs(z) < 1800 ? 25 : 150) zs.push(z);

  // The beach. dirt: how far past the waterline, in units; the sand is wet and shiny just above it.
  const strand = patch(new THREE.MeshStandardMaterial({ map: sandMap, normalMap: sandN, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.95 }), { night, clock }, `${LAMPLIGHT}varying float vDirt; uniform float clock; float damp=0.;`, {
    map_fragment: `{
      vec3 far=texture2D(map,vSpot.xz/190.).rgb;
      damp=smoothstep(-19.,-11.,vDirt+3.*sin(vSpot.z*.03)+2.*sin(clock*.55+vSpot.z*.012));
      vec3 c=diffuseColor.rgb*(.62+.5*far.g)*vec3(.98,.9,.8);
      c*=1.-.1*smoothstep(.4,.6,sin(vSpot.z*.9+sin(vSpot.x*.35)*2.)*sin(vSpot.x*.8+vSpot.z*.11));
      c=mix(c,c*vec3(.42,.38,.36),damp);
      diffuseColor.rgb=mix(c,mix(c,vec3(dot(c,vec3(.3,.59,.11))),.35)*.5,night*.85);
    }`,
    roughnessmap_fragment: 'roughnessFactor=mix(roughnessFactor,.16,damp*.95);',
    normal_fragment_maps: 'normal=normalize(mix(normal,nonPerturbedNormal,damp*.85));',
  }, true);
  const WASH = [-30, -22, -15, -8, 0], inland = [0, 0.06, 0.13, 0.2, 0.28, 0.36, 0.52, 0.75]; // columns of points: above the wash they spread out between the wall and the waterline
  add(sheet([-2, -1, ...inland.map((_, i) => i), ...WASH.map((_, i) => i + 10), 20, 21, 22, 23], zs, (c, z) => {
    const s = shore(z), x = c < 0 ? (c < -1 ? 351 : 356.5) : c < 10 ? WALL + 1 + inland[c] * (s - 30 - WALL) : c < 20 ? s + WASH[c - 10] : s + [14, 40, 90, 190][c - 20];
    return [x, c === -2 ? -0.7 : c === -1 ? -0.5 : sand(x, z), x - s];
  }), strand);

  // The sea: it runs up the beach and back, breaks in two lines of foam, and mirrors the sky.
  const around = { value: new THREE.Vector4(0, 0, 0, 0) }, sea = own => patch(new THREE.MeshStandardMaterial({ roughness: 0.14, metalness: 0 }), { night, clock, ripple, around }, (own ? '#define OWN\n' : '') + 'uniform vec4 around; varying float vDirt; uniform float clock, night; uniform sampler2D ripple; float foam=0.;', {
    map_fragment: `{
      vec2 p=vSpot.xz;
      #ifndef OWN
      if(around.w>0.&&abs(p.x-around.x)<around.z&&abs(p.y-around.y)<around.z) discard; // the swell is drawn there instead
      #endif
      float h=texture2D(ripple,p/41.+clock*vec2(-.016,.005)).a, h2=texture2D(ripple,p.yx/26.+clock*vec2(.012,-.02)).a, lace=h*.55+h2*.55;
      float run=-9.+7.*sin(clock*.55+p.y*.012+sin(p.y*.05)*.8)+(lace-.5)*5.;
      if(vDirt<run)discard;
      foam=max(smoothstep(1.6,.1,vDirt-run),smoothstep(13.,0.,vDirt-run)*smoothstep(.5,.72,lace+.1));
      for(int k=0;k<2;k++){
        float t=fract(clock*.05+float(k)*.5+.06*sin(p.y*.011+float(k)*2.)+.03*sin(p.y*.047)), line=mix(105.,0.,t), off=vDirt-line;
        float crest=exp(-off*off/(6.+30.*t))*smoothstep(.12,.5,t), trail=smoothstep(30.,0.,off)*step(0.,off)*smoothstep(.35,.7,t)*.7;
        foam=max(foam,crest*smoothstep(.34,.6,lace+.12*t)+trail*smoothstep(.5,.78,lace));
      }
      foam*=1.-smoothstep(90.,170.,vDirt);
      vec3 c=mix(vec3(.075,.24,.22),vec3(.006,.04,.062),smoothstep(-5.,150.,vDirt));
      c=mix(c,vec3(.02,.022,.026),night); foam=min(foam,1.);
      diffuseColor.rgb=mix(c,vec3(1.25,1.2,1.15)*mix(1.,.34,night),foam);
    }`,
    roughnessmap_fragment: 'roughnessFactor=mix(roughnessFactor+.1*smoothstep(200.,1200.,length(vViewPosition)),.9,foam);',
    normal_fragment_maps: `{
      vec2 p=vSpot.xz; float far=length(vViewPosition), k=.5/(1.+far*.0018)*smoothstep(-12.,20.,vDirt);
      vec2 s=(texture2D(ripple,p/41.+clock*vec2(-.016,.005)).xy-.502)+(texture2D(ripple,p.yx/19.+clock*vec2(.016,-.026)).yx-.502)*.8+(texture2D(ripple,p/190.+clock*vec2(-.005,.003)).xy-.502)*1.5;
      normal=normalize((viewMatrix*vec4(normalize(vec3(-s.x*k*1.6,1.,-s.y*k)
      #ifdef OWN
      +vec3(vTip.x,0.,vTip.y)
      #endif
      ),0.)).xyz);
    }`,
  }, true), water = sea(false);
  add(sheet([...WASH, 14, 34, 64, 110, 190, 340, 700, 1500, 2900], zs, (s, z) => [shore(z) + s, s < 0 ? sand(shore(z) + s, z) + 0.09 : SEA + 0.09, s]), water);

  const ROLL = 12, SIDE = phone ? 44 : 72, WIDE = ROLL * SIDE, swellWater = sea(true), compile = swellWater.onBeforeCompile; // squares of ROLL units, that stay put as he moves on
  swellWater.onBeforeCompile = s => { compile(s); s.vertexShader = 'attribute vec2 tip; varying vec2 vTip;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTip=tip;'); s.fragmentShader = 'varying vec2 vTip;\n' + s.fragmentShader; };
  const top = sheet(Array.from({ length: SIDE + 1 }, (_, i) => i), Array.from({ length: SIDE + 1 }, (_, i) => i), (x, z) => [x, 0, 0]), waves = new THREE.Mesh(top, swellWater), lift = top.attributes.position, off = top.attributes.dirt, tips = new THREE.BufferAttribute(new Float32Array(lift.count * 2), 2);
  top.setAttribute('tip', tips); waves.frustumCulled = false; waves.receiveShadow = true; waves.visible = false; group.add(waves);
  const roll = eye => { // the same swell he rides on, and level at the edge of the sheet
    const on = eye.x > 380; waves.visible = on; around.value.w = on ? 1 : 0; if (!on) return;
    const X = Math.round(eye.x / ROLL) * ROLL, Z = Math.round(eye.z / ROLL) * ROLL, H = WIDE / 2; around.value.set(X, Z, H - 0.5, 1);
    for (let j = 0, k = 0; j <= SIDE; j++) { const z = Z - H + j * ROLL, s = shore(z); for (let i = 0; i <= SIDE; i++, k++) { const x = X - H + i * ROLL, e = Math.min(1, (H - Math.max(Math.abs(x - X), Math.abs(z - Z))) / 90), away = x - s; lift.setXYZ(k, x, away < 0 ? Math.max(sand(Math.max(x, WALL), z) - (x < WALL ? 1 : 0), SEA - 0.5) + 0.09 : SEA + 0.09 + e * swell(x, z), z); off.setX(k, away); } }
    for (let j = 1, n = SIDE + 1; j < SIDE; j++) for (let i = 1; i < SIDE; i++) { const k = j * n + i; tips.setXY(k, (lift.getY(k - 1) - lift.getY(k + 1)) / (2 * ROLL), (lift.getY(k - n) - lift.getY(k + n)) / (2 * ROLL)); }
    lift.needsUpdate = off.needsUpdate = tips.needsUpdate = true;
  };

  // The promenade: paving, palms, benches and stalls.
  const walk = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), strips = [[333, 335.4, 0], [335.4, 355.4, 1], [355.4, 357.6, 0]], paveds = [];
  for (const [x0, x1, e] of strips) { const g = walk.clone().scale(x1 - x0, 1, 2 * HALF + 60).translate((x0 + x1) / 2, 0.02, 0); g.setAttribute('dirt', new THREE.Float32BufferAttribute([e, e, e, e], 1)); paveds.push(g); }
  for (const g of paveds) add(g, square);
  const seats = new Mesher(), kiosks = new Mesher(), stall = new Mesher();
  for (let z = -1440; z < 1460; z += 58) if (Math.abs(z - CROSS[0]) > 24) bench(seats, 353.4, z, -Math.PI / 2);
  add(seats.geometry('trim'), trims);
  ['ice', 'surf', 'tacos', 'coffee', 'pizza', 'market', 'surf', 'ice'].forEach((name, i) => {
    const z = 1230 - i * 350, x = 351.2, tone = ['#f3b9c6', '#2f8f93', '#d99a2b', '#efe4d0', '#a8322a', '#d8d3c6', '#2f8f93', '#cfe0ea'][i];
    KIOSKS.push({ x, z, name });
    stall.add('trim', box(8.6, 10.4, 17), tone, at(x, 5.2, z)).add('trim', box(10.6, 0.5, 19), '#f4efe4', at(x, 10.6, z));
    kiosks.add('shop', cell(new THREE.PlaneGeometry(17, 9.6), name), '#fff', at(x - 4.35, 5.1, z, 0, -Math.PI / 2)).add('shop', cell(new THREE.PlaneGeometry(17.4, 5), 'awning' + i % 4).rotateX(-1.1), '#fff', at(x - 6.4, 8.7, z, 0, -Math.PI / 2));
  });
  add(stall.geometry('trim'), trims, true); add(kiosks.geometry('shop'), shopfronts);
  const palms = [];
  for (let z = -1470, i = 0; z < 1700; z += 41, i++) { const k = random(0.86, 1.18); palms.push(at(347.5 + random(-0.6, 0.6), -0.3, z, 0, random(0, 6.28)).multiply(new THREE.Matrix4().makeScale(k, k, k))); plant(palms.at(-1), 0.9, 30, 'Hit a palm'); }
  for (const [g, m, far] of palm) group.add(scatter(g, m, palms, true, 14, { far }));

  // On the sand: parasols and loungers, boards, nets and lifeguards.
  const things = {}, put = (z, g, c, m) => (things[Math.floor(z / 500)] ||= new Mesher()).add('trim', g, c, m), BRIGHT = ['#e2492f', '#f0b429', '#2f8fa8', '#e66a9a', '#3f9a6a', '#f4efe4'];
  for (let i = 0; i < 118; i++) {
    const z = random(-1430, 1470), x = random(376, shore(z) - 24), y = sand(x, z), c = BRIGHT[random(0, 5) | 0], lean = random(-0.14, 0.14), turn = random(0, 6);
    if (Math.abs(z - CROSS[0]) < 22) continue;
    if (i % 5 < 3) {
      put(z, tube([0, -0.4, 0], [0, 7.4, 0], 0.12, 0.12, 5), '#e9e4d8', at(x, y, z, lean, turn, lean));
      for (let k = 0; k < 8; k++) put(z, new THREE.ConeGeometry(4.6, 1.9, 1, 1, true, k * Math.PI / 4, Math.PI / 4), k % 2 ? '#f6f1e6' : c, at(x, y, z, lean, turn, lean).multiply(at(0, 6.8, 0)));
      for (const s of [1, -1]) { put(z, box(2, 0.3, 5.6), '#e8dcc4', at(x + s * 2.4, y + 0.9, z)); put(z, box(2, 0.3, 2.6), c, at(x + s * 2.4, y + 1.6, z + 3.4, -0.7)); for (const e of [2, -2]) put(z, box(1.7, 0.9, 0.2), '#b9a888', at(x + s * 2.4, y + 0.4, z + e)); }
    } else if (i % 5 === 3) put(z, box(3, 0.08, 6), c, at(x, y + 0.1, z, 0, turn));
    else put(z, new THREE.CylinderGeometry(0.95, 0.95, 0.16, 14).scale(1, 1, 4).rotateX(Math.PI / 2 - 0.16), c, at(x, y + 3.2, z, 0, turn));
  }
  for (const z of [1000, 180, -980]) { // lifeguards
    const x = 408, y = sand(x, z), white = '#f2ede2', red = '#c9352a', m = at(x, y, z), p = (g, c, ...a) => put(z, g, c, m.clone().multiply(at(...a)));
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) p(tube([sx * 5, -1, sz * 5], [sx * 3.8, 6, sz * 3.8], 0.3, 0.26, 6), white, 0, 0, 0);
    p(box(13, 0.5, 11), '#c9b48c', 0, 6.2, 0); p(box(7.6, 6, 7.6), '#58b0b8', 0, 9.4, 0); p(box(5.6, 2.4, 0.1), '#1c2a30', 0, 10.2, 3.86); p(box(0.1, 2.4, 5.6), '#1c2a30', -3.86, 10.2, 0); p(box(10, 0.5, 10), red, 0, 12.7, 0); p(box(11, 0.4, 0.3), white, 0, 8.4, 5.4); p(box(0.3, 0.4, 11), white, -6.3, 8.4, 0); p(box(3, 0.3, 11), '#c9b48c', 0, 3, 9.4, 0.62);
    p(tube([5.6, 6, 4.6], [5.6, 18, 4.6], 0.12, 0.1, 5), white, 0, 0, 0); p(box(0.05, 2, 3), red, 5.6, 16.8, 6.2);
  }
  for (const z of [640, -160]) { const x = 402, y = sand(x, z); for (const s of [1, -1]) put(z, tube([x, y, z + s * 13], [x, y + 8, z + s * 13], 0.2, 0.2, 6), '#3f4348', at(0, 0, 0)); for (let k = 0; k < 4; k++) put(z, box(0.08, 0.12, 26), k % 3 ? '#c9c4b8' : '#f4d23a', at(x, y + 5.2 + k * 0.85, z)); }
  for (const o of Object.values(things)) add(o.geometry('trim'), trims);

  // The pier, straight out from the first street, with the big wheel at its end.
  const Z = CROSS[0], END = 760, deck = new Mesher(), pier = new Mesher(), bulbs = new Mesher();
  const board = (x0, x1, z0, z1) => { const g = box(x1 - x0, 0.8, z1 - z0), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getZ(i) + (z0 + z1) / 2) / 12, (p.getX(i) + (x0 + x1) / 2) / 12); deck.add('deck', g, '#fff', at((x0 + x1) / 2, -0.3, (z0 + z1) / 2)); };
  board(357, 640, Z - 12, Z + 12); board(640, END, Z - 62, Z + 62);
  for (let x = 372; x < END; x += 24) for (const z of x < 640 ? [Z - 10, Z + 10] : [Z - 58, Z - 20, Z + 20, Z + 58]) pier.add('trim', tube([x, -26, z], [x, -0.6, z], 0.9, 0.9, 7), '#5d4a3a');
  for (let x = 380; x < 640; x += 40) for (const s of [1, -1]) { pier.add('trim', tube([x, 0, Z + s * 11], [x, 15, Z + s * 11], 0.24, 0.16, 6), '#33363b'); bulbs.add('glow', new THREE.SphereGeometry(0.85, 8, 6), '#ffd9a0', at(x, 15.6, Z + s * 11)); }
  [['#c9352a', 662, Z + 44, 26, 13, 22], ['#2f8fa8', 664, Z - 44, 28, 11, 24], ['#e0a81c', 735, Z + 46, 22, 10, 18]].forEach(([c, x, z, w, h, l]) => { pier.add('trim', box(w, h, l), '#f1e8d6', at(x, h / 2, z)).add('trim', new THREE.ConeGeometry(Math.max(w, l) * 0.72, 8, 4).rotateY(Math.PI / 4), c, at(x, h + 4, z)); bulbs.add('glow', box(0.2, 3, l * 0.7), '#ffc46a', at(x - w / 2 - 0.12, h * 0.55, z)); });
  add(deck.geometry('deck'), lit(new THREE.MeshStandardMaterial({ map: planks, color: '#b59a7c', roughness: 0.9 }), 0.8)); add(pier.geometry('trim'), trims); add(bulbs.geometry('glow'), bright);
  const R = 50, hub = new THREE.Vector3(704, 60, Z), wheel = new THREE.Group(), rim = new Mesher(), sparks = new Mesher(), SEATS = 16;
  for (const s of [1, -1]) {
    rim.add('trim', new THREE.TorusGeometry(R, 0.55, 5, 56), '#f1ece0', at(0, 0, s * 3.4)).add('trim', new THREE.TorusGeometry(R * 0.55, 0.3, 4, 36), '#f1ece0', at(0, 0, s * 3.4));
    for (let i = 0; i < SEATS; i++) { const a = i / SEATS * Math.PI * 2; rim.add('trim', tube([0, 0, s * 3.4], [Math.cos(a) * R, Math.sin(a) * R, s * 3.4], 0.26, 0.22, 4), i % 2 ? '#e2492f' : '#f1ece0'); }
    for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; sparks.add('glow', box(0.9, 0.9, 0.3), ['#ffd27a', '#ff7a5a', '#fff0d0'][i % 3], at(Math.cos(a) * R, Math.sin(a) * R, s * 4.1)); }
  }
  rim.add('trim', new THREE.CylinderGeometry(2.6, 2.6, 9, 14).rotateX(Math.PI / 2), '#e2492f');
  wheel.add(new THREE.Mesh(rim.geometry('trim'), trims), new THREE.Mesh(sparks.geometry('glow'), bright));
  wheel.position.copy(hub);
  const legs = new Mesher(), cabin = new Mesher();
  for (const s of [1, -1]) for (const e of [1, -1]) legs.add('trim', tube([hub.x + e * 24, 0, Z + s * 9], [hub.x, hub.y, Z + s * 5.4], 1, 0.7, 7), '#f1ece0');
  cabin.add('trim', box(5, 2.6, 4.2), '#fff', at(0, -4.4, 0)).add('trim', box(5.4, 0.4, 4.6), '#fff', at(0, 0.2, 0)).add('trim', box(0.3, 4.6, 0.3), '#ddd', at(2.2, -2, 0)).add('trim', box(0.3, 4.6, 0.3), '#ddd', at(-2.2, -2, 0));
  const cabins = new THREE.InstancedMesh(cabin.geometry('trim'), trims, SEATS), M = new THREE.Matrix4(), tone = new THREE.Color();
  for (let i = 0; i < SEATS; i++) cabins.setColorAt(i, tone.set(BRIGHT[i % 5]));
  cabins.frustumCulled = false;
  group.add(wheel, cabins); add(legs.geometry('trim'), trims);
  // Sails out at sea.
  const boats = new Mesher(), sails = new Mesher();
  for (const [x, z, k, turn] of [[820, 250, 1, 0.5], [1180, -900, 1.3, 2.2], [980, -1250, 1.1, 0.9], [1500, -300, 1.6, 1.8], [900, 900, 1, 2.7], [1300, -1900, 1.7, 0.2], [760, -1050, 0.8, 1.2]]) {
    const m = at(x, SEA, z, 0, turn, 0.07).multiply(new THREE.Matrix4().makeScale(k, k, k));
    boats.add('trim', new THREE.CylinderGeometry(3, 1.8, 3.4, 10).scale(1, 1, 3.6), '#f4f0e6', m.clone().multiply(at(0, 1.4, 0))).add('trim', tube([0, 2, -1], [0, 34, -1], 0.22, 0.14, 5), '#e8e4da', m);
    for (const [pts, c] of [[[0, 5, 0, 0, 33, -0.6, 0, 5, 12], '#fff6e4'], [[0, 5, -1.8, 0, 29, -1.4, 0, 4, -10.5], '#ffe9cc']]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(6), 2)); g.computeVertexNormals(); sails.add('sail', g, c, m); }
  }
  add(boats.geometry('trim'), trims); add(sails.geometry('sail'), lit(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9, emissive: '#5a3a22', emissiveIntensity: 0.5 }), 0.8));

  headland({ add, group, rock, green, trims, bright, shopfronts, palm });
  scene.add(group);
  let turned = 0;
  return {
    group,
    update(dt, camera) {
      clock.value = (clock.value + dt) % 2000; tide.t = clock.value; roll(camera.position);
      const near = camera.position.x > -200; // nobody sees it from downtown
      wheel.visible = cabins.visible = near;
      if (!near) return;
      turned += dt * 0.09;
      wheel.rotation.z = turned;
      for (let i = 0; i < SEATS; i++) { const a = turned + i / SEATS * Math.PI * 2; cabins.setMatrixAt(i, M.makeTranslation(hub.x + Math.cos(a) * R, hub.y + Math.sin(a) * R, Z)); }
      cabins.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---- The headland. Heights are worked out along the road (d) and away from it (x), and it drops into the sea in cliffs.
const { from: T0, to: T1, high: HIGH, inward: IN } = TUNNEL;
function headland({ add, group, rock, green, trims, bright, shopfronts, palm }) {
  const crag = lit(patch(new THREE.MeshStandardMaterial({ map: rock, roughness: 0.95, side: THREE.DoubleSide }), { green: { value: green } }, 'uniform sampler2D green;', {
    map_fragment: `{
      vec3 up=inverseTransformDirection(normalize(vNormal),viewMatrix), n=pow(abs(up),vec3(4.)); n/=n.x+n.y+n.z;
      vec3 r=texture2D(map,vSpot.zy/19.).rgb*n.x+texture2D(map,vSpot.xz/19.).rgb*n.y+texture2D(map,vSpot.xy/19.).rgb*n.z; float far=texture2D(map,vSpot.xz/97.+vSpot.y*.013).g;
      vec3 g=texture2D(green,vSpot.xz/13.).rgb*vec3(.52,.68,.4)*(.75+far);
      diffuseColor.rgb=mix(r*vec3(1.5,1.32,1.12)*(.7+far),g,smoothstep(.66,.88,abs(up.y)+(r.g-.25)*.5));
    }`,
  }), 0.85);
  const surface = (ds, xs, high) => {
    const pos = [], idx = [], n = xs.length;
    ds.forEach((d, j) => xs.forEach((x, i) => { const p = place(d); pos.push(p.x + x * Math.cos(p.yaw), high(d, x), p.z - x * Math.sin(p.yaw)); if (i < n - 1 && j < ds.length - 1) { const a = j * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); } }));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  };
  const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  add(surface(range(CAPE.from, CAPE.to, 72), [38, 44, 51, 58, 66, 78, 94, 112, 130, 148, 166, 184, 202, 222, 244, 268, 296, 330, 364, 398, 432, 480], cliffs), crag, true);
  add(surface(range(T0, T1, 24), [IN, -26, -12, 4, 20, 36, 50, 62], cover), crag, true);

  // The tube: tiled walls, a concrete roof, and the light of the lamps painted on, since no sun gets in.
  const arch = [[-33, 0], [-33, 10.5], [-31.6, 14.6], [-27.6, 19.2], [-20.5, 23.3], [-11, 26], [0, HIGH], [11, 26], [20.5, 23.3], [27.6, 19.2], [31.6, 14.6], [33, 10.5], [33, 0]];
  const lining = canvasTexture(1024, 256, (g, w, h) => {
    const wall = 0.105 * w, s = g.createLinearGradient(0, 0, w, 0);
    for (const [t, c] of [[0, '#4a4038'], [0.2, '#5d5147'], [0.5, '#41382f'], [0.8, '#5d5147'], [1, '#4a4038']]) s.addColorStop(t, c);
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${random() < 0.6 ? '20,14,8' : '255,220,170'},${random(0, 0.06)})`; g.fillRect(random(0, w), random(0, h), random(4, 90), random(2, 20)); }
    for (const x of [0, w - wall]) { g.fillStyle = '#b8a98c'; g.fillRect(x, 0, wall, h); g.fillStyle = 'rgba(60,40,20,.35)'; for (let y = 0; y < h; y += 16) g.fillRect(x, y, wall, 1.5); for (let k = 0; k < wall; k += 13) g.fillRect(x + k, 0, 1.5, h); g.fillStyle = '#c0592a'; g.fillRect(x ? x + 2 : wall - 9, 0, 7, h); g.fillStyle = '#2a2622'; g.fillRect(x ? w - 11 : 0, 0, 11, h); }
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, w, 3);
    for (const x of [0.335 * w, 0.665 * w]) {
      const r = g.createRadialGradient(x, h / 2, 6, x, h / 2, 270); r.addColorStop(0, 'rgba(255,196,120,.85)'); r.addColorStop(0.3, 'rgba(255,176,96,.4)'); r.addColorStop(1, 'rgba(255,160,80,0)');
      g.fillStyle = r; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff6df'; g.fillRect(x - 9, h * 0.2, 18, h * 0.6);
    }
  });
  const tube_ = new THREE.MeshBasicMaterial({ map: lining, side: THREE.DoubleSide, color: new THREE.Color(1.5, 1.42, 1.3) });
  group.add(sweep(arch, 8, tube_, 24, 4, T0, T1));

  // A concrete front at either end, a wall along the inside with a mural on it, and signs.
  const front = new Mesher(), paint = new Mesher(), m = new THREE.Matrix4();
  const shape = new THREE.Shape([[IN - 6, -1], [IN - 6, 39], [-22, 43], [10, 49], [40, 60], [62, 72], [62, -1]].map(p => new THREE.Vector2(...p)));
  shape.holes = [new THREE.Path([[-33, -1], ...arch, [33, -1]].map(p => new THREE.Vector2(...p)))];
  const face = new THREE.ExtrudeGeometry(shape, { depth: 4, bevelEnabled: false }), lip = new Mesher();
  for (const d of [T0, T1]) {
    const sign = d === T0 ? 1 : -1;
    frame(d, 0, 0, 0, m);
    front.add('trim', face, '#a89a88', m.clone().multiply(at(0, 0, d === T0 ? 0 : -4)));
    for (let i = 1; i < arch.length; i++) front.add('trim', tube([...arch[i - 1], 0], [...arch[i], 0], 1.1, 1.1, 6), '#cfc4b2', m.clone().multiply(at(0, 0, sign * 4)));
    paint.add('shop', cell(new THREE.PlaneGeometry(46, 11.5), 'board0'), '#fff', m.clone().multiply(at(0, 34.6, sign * 4.2, 0, d === T0 ? 0 : Math.PI)));
  }
  for (let i = 0, n = 12; i < n; i++) {
    const d = T0 + (i + 0.5) * (T1 - T0) / n, length = (T1 - T0) / n * (1 + IN / 300) + 0.6, u = 2 - i % 3;
    paint.add('shop', cell(new THREE.PlaneGeometry(length, 36), 'mural', u / 3, (u + 1) / 3), '#fff', frame(d, IN - 0.4, 17, 0).multiply(at(0, 0, 0, 0, -Math.PI / 2)));
    front.add('trim', box(1.6, 1.4, length + 0.5), '#cfc4b2', frame(d, IN - 0.2, 35.6, 0));
  }
  const post = (d, x, name, turn = 0) => { const at0 = frame(d, x, 0, turn); front.add('trim', tube([-3.4, 0, 0], [-3.4, 13, 0], 0.28, 0.28, 6), '#7d8186', at0).add('trim', tube([3.4, 0, 0], [3.4, 13, 0], 0.28, 0.28, 6), '#7d8186', at0); paint.add('shop', cell(new THREE.PlaneGeometry(13, 7.5), name), '#fff', at0.clone().multiply(at(0, 12, 0.35))); front.add('trim', box(13.2, 7.7, 0.3), '#7d8186', at0.clone().multiply(at(0, 12, 0.1))); };
  post(3085, 41, 'tunnel'); post(1500, 38.5, 'beach');
  add(front.geometry('trim'), trims); add(paint.geometry('shop'), shopfronts);

  // Trees on top and along the foot of it.
  const trees = [], more = [];
  for (let i = 0; i < 120; i++) {
    const d = random(3080, 4040), x = random(52, 260), y = cliffs(d, x);
    if (y < 9 || Math.abs(cliffs(d, x + 5) - cliffs(d, x - 5)) > 8.5) continue;
    const k = random(0.7, 1.15);
    (i % 4 ? trees : more).push(frame(d, x, y - 0.8, random(0, 6.28)).multiply(new THREE.Matrix4().makeScale(k, k, k)));
  }
  for (const [g, mm] of broadleaf()) group.add(scatter(g, mm, trees, false, 2));
  for (const [, mm, far] of palm) group.add(scatter(far, mm, more, false, 1));
}
