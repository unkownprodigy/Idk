// The rider: his shapes from assets/rider.js, posed joint by joint. Others can wear the same shapes in their own colours.
// Space: the bike's while posing, the world's once drawn. y points up a limb, x along its hinge.
import * as THREE from 'three';
import { BONES, PIECES, DATA } from '../assets/rider.js';
import { photo } from './kit.js';
import { lit } from './night.js';
import { worn } from './nature.js';
import { dyed, finish, gear, mask, thin, toned, HOLES, LOW, SKIN } from './wardrobe.js';
import { hairdo, specs } from './hair.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Back from text to shapes: see tools/pack-rider.mjs, which wrote it, in the same order.
function unpack() {
  const text = atob(DATA), b = new Uint8Array(text.length), shapes = {};
  for (let i = 0; i < b.length; i++) b[i] = text.charCodeAt(i);
  let at = 0;
  const pair = () => { at += 2; return b[at - 2] | b[at - 1] << 8; };
  const number = () => { let v = 0, s = 0, c; do { c = b[at++]; v |= (c & 127) << s; s += 7; } while (c > 127); return v; };
  for (const { name, stuff, corners: n, lists, box, map, plain, most, bone } of PIECES) {
    const P = new Float32Array(n * 3), N = new Int8Array(n * 4), C = new Uint16Array(n * 4), J = new Uint8Array(n * 4), W = new Uint8Array(n * 4), U = map && new Float32Array(n * 2);
    for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) P[i * 3 + k] = box[k] + pair() / 65535 * box[k + 3];
    for (let i = 0; i < n; i++) {
      let x = b[at++] / 127 - 1, y = b[at++] / 127 - 1;
      const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
      const l = 127 / Math.hypot(x, y, z);
      N[i * 4] = Math.round(x * l); N[i * 4 + 1] = Math.round(y * l); N[i * 4 + 2] = Math.round(z * l);
    }
    for (let i = 0; i < n; i++) {
      if (plain && i) { C.copyWithin(i * 4, 0, 4); continue; }
      for (let k = 0; k < 3; k++) C[i * 4 + k] = Math.round((b[at++] / 255) ** 2 * 65535);
      C[i * 4 + 3] = 65535;
    }
    for (let i = 0; i < n; i++) {
      if (bone >= 0) { J[i * 4] = bone; W[i * 4] = 255; continue; }
      for (let k = 0; k < most; k++) J[i * 4 + k] = b[at++];
      W[i * 4] = 255;
      for (let k = 1; k < most; k++) { W[i * 4 + k] = b[at++]; W[i * 4] -= W[i * 4 + k]; }
    }
    if (map) for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) U[i * 2 + k] = map[k] + pair() / 65535 * map[k + 2];
    let next = 0;
    const index = lists.map((count, l) => {
      const list = new Uint16Array(count);
      for (let i = 0, was = 0; i < count; i++) {
        const v = number();
        if (l) was = list[i] = was + (v & 1 ? -(v + 1) / 2 : v / 2); else if (!v) list[i] = next++; else list[i] = next - v;
      }
      return list;
    });
    const attributes = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(N, 4, true), color: new THREE.BufferAttribute(C, 4, true), skinIndex: new THREE.BufferAttribute(J, 4), skinWeight: new THREE.BufferAttribute(W, 4, true) };
    if (map) attributes.uv = new THREE.BufferAttribute(U, 2);
    shapes[name] = { name, stuff, attributes, index };
  }
  return shapes;
}
const shapeOf = ({ attributes, index }, level) => {
  const g = new THREE.BufferGeometry();
  for (const k in attributes) g.setAttribute(k, attributes[k]);
  return g.setIndex(new THREE.BufferAttribute(index[level], 1));
};
// Several pieces as one, with only the corners they use.
function join(shapes, level, keep) {
  const g = new THREE.BufferGeometry(), index = [], from = [], out = Object.fromEntries(keep.map(k => [k, []]));
  for (const { attributes, index: lists } of shapes) {
    if (!lists[level]) continue;
    const moved = new Map();
    for (const i of lists[level]) {
      if (!moved.has(i)) {
        moved.set(i, from.length);
        from.push(i);
        for (const k of keep) { const { array, itemSize } = attributes[k]; for (let c = 0; c < itemSize; c++) out[k].push(array[i * itemSize + c]); }
      }
      index.push(moved.get(i));
    }
  }
  for (const k of keep) { const { array, itemSize, normalized } = shapes[0].attributes[k]; g.setAttribute(k, new THREE.BufferAttribute(new array.constructor(out[k]), itemSize, normalized)); }
  return g.setIndex(index);
}

// What everything is made of: how rough, and its pictures.
async function wardrobe(phone) {
  const [skin, knit, twill, print, jeans, shoes, hoodie] = await Promise.all([photo('skin', true, phone, 'webp'), photo('knit-n', false, phone), photo('twill-n', false, phone), photo('print', true, phone, 'png'), photo('jeans', true, phone, 'webp'), photo('shoes', true, phone, 'webp'), photo('hoodie', true, phone, 'webp')]);
  for (const t of [skin, knit, twill, print, jeans, shoes, hoodie]) t.flipY = false;
  knit.repeat.set(14, 8); twill.repeat.set(14, 10);
  const made = {}, make = (name, roughness, more) => { made[name] = worn(lit(new THREE.MeshStandardMaterial({ name, roughness, metalness: 0, vertexColors: true, ...more }), 0, 0.3), true); };
  make('skin', 0.64, { map: skin }); make('hands', 0.55); make('hair', 0.92); make('cotton', 0.9); make('rubber', 0.6); make('cord', 0.85); make('metal', 0.25, { metalness: 0.9 });
  make('fleece', 0.95, { map: hoodie, normalMap: knit, normalScale: new THREE.Vector2(0.8, -0.8) });
  make('denim', 0.9, { map: jeans, normalMap: twill, normalScale: new THREE.Vector2(0.75, -0.75) });
  make('leather', 0.42, { map: shoes });
  make('print', 0.7, { map: print, transparent: true, depthWrite: false });
  return made;
}

// Joint position for a two-bone limb, bending towards pole.
const joint = (a, b, l1, l2, pole) => {
  const dir = b.clone().sub(a), d = Math.min(dir.length(), (l1 + l2) * 0.999);
  dir.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  return a.clone().addScaledVector(dir, x).addScaledVector(side, h);
};
// Where every joint goes.
// hip: seat position, bend: torso forward lean, hands/feet: targets, tip: torso leaning sideways,
// twist: shoulders turning, turn: hips turning, knees: which way each knee points (right first). trunk: { along, across, w } instead of those angles.
export function pose(hip, bend, hands, feet, tip = 0, twist = 0, knees = null, trunk = null, turn = 0) {
  const along = V(Math.sin(tip), Math.cos(bend) * Math.cos(tip), -Math.sin(bend) * Math.cos(tip)), j = { pelvis: hip.clone() };
  const across = V(Math.cos(tip) * Math.cos(twist), -Math.sin(tip), Math.sin(twist));
  const seat = V(Math.cos(turn), 0, Math.sin(turn)), crown = V(0, 0.36, -0.08); // his hips' line, and where his head is from his neck
  if (trunk) {
    const to = (v, end) => v.lerp(end, trunk.w).normalize();
    to(along, trunk.along); to(across, trunk.across); to(seat, trunk.across);
    crown.lerp(along.clone().multiplyScalar(0.33).addScaledVector(across, -0.1 * Math.sign(along.x)), trunk.w);
  } else crown.x = along.x * 0.2;
  j.neck = hip.clone().addScaledVector(along, 1.62);
  j.head = j.neck.clone().add(crown);
  ['R', 'L'].forEach((side, i) => {
    const s = i ? -1 : 1;
    j['shoulder' + side] = hip.clone().addScaledVector(along, 1.3).addScaledVector(across, 0.46 * s);
    j['hand' + side] = hands[i].clone();
    j['elbow' + side] = joint(j['shoulder' + side], hands[i], 0.98, 0.95, V(s * 1.2, 0.1, 0.5));
    j['hip' + side] = hip.clone().addScaledVector(seat, 0.22 * s);
    j['ankle' + side] = feet[i].clone().add(V(0, 0.3, 0.12));
    j['knee' + side] = joint(j['hip' + side], j['ankle' + side], 1.3, 1.25, knees ? knees[i] : V(s * 0.45, 0.35, -1));
  });
  return j;
}

const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), still = new THREE.Matrix4();
const gaze = V(0, 0, 0), turned = new THREE.Quaternion(), basis = new THREE.Matrix4();
const inverses = BONES.map(([, ...m]) => new THREE.Matrix4().fromArray(m));

const HEAD = BONES.findIndex(b => b[0] === 'head'), toHead = inverses[HEAD], fromHead = toHead.clone().invert();
// How rough each thing is, how metallic, and how bright its picture is on average, for pieces drawn as one.
const FEEL = { skin: [0.64, 0, [0.093, 0.035, 0.018]], hands: [0.55, 0], hair: [0.92, 0], cotton: [0.9, 0], rubber: [0.6, 0], cord: [0.85, 0], metal: [0.25, 0.9], fleece: [0.95, 0, [0.0115, 0.0115, 0.0115]], denim: [0.9, 0, [0.0145, 0.0145, 0.0145]], leather: [0.42, 0, [0.35, 0.35, 0.345]] };
// How a body is built: how wide and how deep each part of it is, as shares of his own.
export const BUILDS = {
  slim: { torso: [0.9, 0.88], arm: 0.86, leg: 0.88, head: 0.97 },
  strong: { torso: [1.1, 1.06], arm: 1.2, leg: 1.08, head: 1 },
  big: { torso: [1.16, 1.3], arm: 1.18, leg: 1.2, head: 1.03 },
  petite: { torso: [0.84, 0.84], arm: 0.78, leg: 0.9, head: 0.95 },
};
const LOCKS = '#141517'; // the colour of new hair he hasn't dyed
// A cap is made to sit on his own big hair, and comes down a size for anybody else's.
const size = (head, hair) => ['cap', 'beanie', 'santa', 'witch', 'straw', 'cowboy', 'bucket'].includes(head) && hair && hair !== 'afro' ? 0.9 : 1;
export const FUN = { head: 1 }; // how big everybody's head is
const covers = head => head === 'helmet' || head === 'cross';

// look: { top, legs, shoes, gloves } colours, or nothing for his own; head: a kind of gear, or 'mask'; paint: its colour.
// And who it is: { skin, dye } colours, hair: a kind of hairdo, or 'bald'; beard, face (glasses, or 'bandana') and build.
export class Figure {
  constructor({ shapes, stuff }, look = {}, light = false) {
    this.shapes = shapes;
    this.light = light;
    this.group = new THREE.Group();
    this.bones = Object.fromEntries(BONES.map(([name]) => { const b = new THREE.Bone(); b.name = name; return [name, b]; }));
    this.skeleton = new THREE.Skeleton(Object.values(this.bones), inverses);
    this.hinges = { R: V(1, 0, 0), L: V(1, 0, 0) };
    this.group.add(...Object.values(this.bones)); // every bone is placed directly
    this.palms = { R: [[], []], L: [[], []] }; // each hand comes twice, as a fist and open
    this.above = [];
    this.stuff = { ...stuff, fleece: dyed(stuff.fleece, 0.011, true), denim: dyed(stuff.denim, 0.014), leather: dyed(stuff.leather, 0), hands: dyed(stuff.hands, 0.095), skin: toned(stuff.skin), hair: dyed(stuff.hair, 0.009), finish: finish(), locks: finish() };
    this.stuff.finish.userData.worn.value = 1;
    for (const m of Object.values(this.stuff)) if (m.isMaterial) m.defines = { ...m.defines, BARE: '' }; // snow doesn't settle on somebody who moves
    if (!light) this.dress();
    this.wear(look);
  }
  dress() {
    const { shapes, stuff } = this;
    this.meshes = Object.values(shapes).map(s => {
      const m = this.piece(shapeOf(s, 0), stuff[s.stuff]);
      m.name = s.name;
      const [, open, side] = /^(hand|open)([RL])$/.exec(s.name) || [];
      if (side) this.palms[side][open === 'open' ? 1 : 0].push(m);
      return m;
    });
    // Through his own eyes, his head would be in the way. His shadow keeps it.
    this.above = this.meshes.filter(m => ['head', 'hair', 'studs'].includes(m.name));
    this.gear = new THREE.Mesh(undefined, stuff.finish);
    this.gear.receiveShadow = true;
    this.gear.frustumCulled = false;
    this.bones.head.add(this.gear);
    this.hair = this.gear.clone(); this.hair.material = stuff.locks;
    this.glasses = this.gear.clone(); this.glasses.material = stuff.finish;
    this.bones.head.add(this.hair, this.glasses);
    const face = shapeOf(shapes.head, 0), { position } = face.attributes, spot = new Float32Array(position.count * 3); // where each corner is, from his head
    for (let i = 0; i < position.count; i++) gaze.fromBufferAttribute(position, i).applyMatrix4(toHead).toArray(spot, i * 3);
    this.mask = this.piece(face.setAttribute('spot', new THREE.BufferAttribute(spot, 3)), mask(stuff.fleece));
    this.bandana = this.piece(face, mask(stuff.fleece, true));
    this.above.push(this.gear, this.mask, this.bandana, this.hair, this.glasses);
    // His shadow is cast by the lightest copy: one mesh for all of him but his hands, and one for each shape of those.
    const hands = ['handR', 'handL', 'openR', 'openL'], keep = ['position', 'skinIndex', 'skinWeight'];
    this.shade(join(Object.values(shapes).filter(s => !hands.includes(s.name)), 2, keep));
    for (const k of hands) this.palms[k.slice(-1)][k[0] === 'o' ? 1 : 0].push(this.shade(join([shapes[k]], 2, keep)));
  }
  wear(look) {
    this.look = look;
    const { stuff } = this, { top, legs, shoes, gloves, head, paint = '#e9e7e2', skin, hair, dye, beard, face, build } = look, shape = BUILDS[build];
    stuff.fleece.userData.dye(top); stuff.denim.userData.dye(legs); stuff.leather.userData.dye(shoes); stuff.hands.userData.dye(gloves || skin);
    stuff.skin.userData.wear(skin, dye, hair, beard); stuff.hair.userData.dye(dye); stuff.locks.userData.coat.value.set(dye || LOCKS);
    stuff.finish.userData.coat.value.set(paint);
    this.bandana?.material.color.set(paint);
    for (const [name, b] of Object.entries(this.bones)) {
      const [w, d] = !shape ? [1, 1] : name === 'torso' ? shape.torso : name === 'head' ? [shape.head, shape.head] : /Arm/.test(name) ? [shape.arm, shape.arm] : /thigh|shin/.test(name) ? [shape.leg, shape.leg] : [1, 1];
      b.scale.set(w, name === 'head' ? w : 1, d);
    }
    this.skull = shape?.head || 1;
    if (this.light) return this.lighten();
    const kind = gear(head), locks = hairdo(hair, head), glasses = covers(head) ? null : specs(face);
    if (locks) this.hair.geometry = locks;
    this.gear.scale.setScalar(size(head, hair));
    if (glasses) this.glasses.geometry = glasses;
    this.gear.geometry = kind || this.gear.geometry;
    const worn = { hair: (!head || head === 'crown' || head === 'party') && !hair, studs: !covers(head) && head !== 'mask', head: !covers(head) };
    for (const m of this.above) m.userData.off = m === this.gear ? !kind : m === this.mask ? head !== 'mask' : m === this.bandana ? face !== 'bandana' || covers(head) || head === 'mask' : m === this.hair ? !locks : m === this.glasses ? !glasses : !worn[m.name];
    this.showHead(true);
  }
  // Somebody else: a few pieces close by, and a single one far away.
  lighten() {
    const { shapes, stuff, look } = this, { head, top, legs, shoes, gloves, skin, hair, dye, face, paint: scarf = '#e9e7e2' } = look, colour = new THREE.Color();
    for (const m of [...this.near || [], this.far, this.dark]) if (m) { m.removeFromParent(); m.geometry.dispose(); }
    const paints = { fleece: top, denim: legs, leather: shoes, hands: gloves || skin, hair: dye }, tone = skin ? colour.set(skin).toArray() : SKIN, ratio = SKIN.map((v, c) => tone[c] / v);
    const things = [[gear(head), null, size(head, hair)], [hairdo(hair, head), dye || LOCKS], [covers(head) ? null : specs(face)]].filter(([g]) => g);
    const bake = (names, level) => {
      const out = { position: [], normal: [], color: [], finish: [], skinIndex: [], skinWeight: [] }, index = [];
      const put = (s, level, { grow = 0, dark = false, cloth, skip = () => false } = {}) => {
        const { position: P, normal: N, color: C, skinIndex: J, skinWeight: W } = s.attributes, [rough, metal, tone] = FEEL[s.stuff], moved = new Map(), list = s.index[level] || [];
        const paint = paints[s.stuff] && colour.set(paints[s.stuff]).toArray();
        for (let t = 0; t < list.length; t += 3) {
          if (skip(list[t], list[t + 1], list[t + 2])) continue;
          for (let k = t; k < t + 3; k++) {
            const i = list[k];
            if (!moved.has(i)) {
              moved.set(i, out.position.length / 3);
              for (let c = 0; c < 3; c++) {
                out.position.push(P.array[i * 3 + c] + N.array[i * 4 + c] / 127 * grow);
                out.normal.push(N.array[i * 4 + c] / 127);
                const own = C.array[i * 4 + c] / 65535;
                out.color.push(cloth ? cloth[c] : dark ? 0.006 : paint ? paint[c] * (tone ? own * (s.stuff === 'leather' ? 0.6 : 1) : 1) : own * (tone ? tone[c] : 1) * (s.stuff === 'skin' ? ratio[c] : 1));
              }
              out.finish.push(rough * 255, metal * 255, 0, 0);
              for (let c = 0; c < 4; c++) { out.skinIndex.push(J.array[i * 4 + c]); out.skinWeight.push(W.array[i * 4 + c]); }
            }
            index.push(moved.get(i));
          }
        }
      };
      for (const n of names) put(shapes[n], level, { dark: n === 'head' && head === 'mask' && level === 2 });
      if (head === 'mask' && level < 2) { // with holes to see through
        const s = shapes.head, P = s.attributes.position, a = V(0, 0, 0), b = V(0, 0, 0);
        const holed = i => { a.fromBufferAttribute(P, i).applyMatrix4(toHead); return a.z < 0 && HOLES.some(([x, y, w, h]) => Math.hypot((a.x - x) / w, (a.y - y) / h) < 1) || a.y < -0.42; };
        put(s, level, { grow: 0.018, dark: true, skip: (...t) => t.some(holed) });
      }
      if (face === 'bandana' && !covers(head) && head !== 'mask' && level < 2) {
        const s = shapes.head, P = s.attributes.position, a = V(0, 0, 0), over = i => { a.fromBufferAttribute(P, i).applyMatrix4(toHead); return a.y > LOW + 0.03 + 0.1 * Math.max(0, a.z) || a.y < -0.42; };
        put(s, level, { grow: 0.018, cloth: new THREE.Color(scarf).multiplyScalar(0.8).toArray(), skip: (...t) => t.some(over) });
      }
      for (const [hat, locks, big = 1] of things) {
        const g = level < 2 && !(locks && this.light) ? hat : thin(hat, level < 2 ? 0.02 : 0.1), dyes = locks && new THREE.Color(locks).toArray(), from = out.position.length / 3, p = g.attributes.position, n = g.attributes.normal, v = V(0, 0, 0);
        for (let i = 0; i < p.count; i++) {
          out.position.push(...v.fromBufferAttribute(p, i).multiplyScalar(big).applyMatrix4(fromHead));
          out.normal.push(...v.fromBufferAttribute(n, i).transformDirection(fromHead));
          for (let c = 0; c < 3; c++) out.color.push(g.attributes.color.array[i * 3 + c] * (dyes ? dyes[c] : 1));
          for (let c = 0; c < 4; c++) out.finish.push(dyes && c === 2 ? 0 : g.attributes.finish.array[i * 4 + c]);
          out.skinIndex.push(HEAD, 0, 0, 0); out.skinWeight.push(255, 0, 0, 0);
        }
        for (let i = 0, list = g.index?.array; i < (list ? list.length : p.count); i++) index.push(from + (list ? list[i] : i));
      }
      const g = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'color']) g.setAttribute(k, new THREE.Float32BufferAttribute(out[k], 3));
      g.setAttribute('finish', new THREE.BufferAttribute(new Uint8Array(out.finish), 4, true)).setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(out.skinIndex), 4)).setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(out.skinWeight), 4, true));
      return g.setIndex(index);
    };
    const bare = head && head !== 'crown' && head !== 'party' ? [] : hair ? ['studs'] : ['hair', 'studs'], cloth = ['position', 'normal', 'color', 'uv', 'skinIndex', 'skinWeight'];
    this.near = [
      this.piece(join([shapes.hoodie, shapes.sleeves], 1, cloth), stuff.fleece), this.piece(join([shapes.jeans], 1, cloth), stuff.denim), this.piece(join([shapes.uppers], 1, cloth), stuff.leather),
      ...covers(head) ? [] : [this.piece(join([shapes.head], 1, cloth), stuff.skin)],
      this.piece(bake([...bare, 'handR', 'handL', 'tee', 'soles', 'laces', 'strings', 'zip', 'pull'], 1), stuff.finish),
    ];
    const all = bake([...bare, ...covers(head) ? [] : ['head'], 'handR', 'handL', 'tee', 'soles', 'hoodie', 'sleeves', 'jeans', 'uppers'], 2);
    this.far = this.piece(all, stuff.finish);
    const again = new THREE.BufferGeometry().setIndex(all.index);
    for (const k of ['position', 'skinIndex', 'skinWeight']) again.setAttribute(k, all.attributes[k]);
    this.dark = this.shade(again);
    this.detail(true);
  }
  detail(close) { for (const m of this.near) m.visible = close; this.far.visible = !close; }
  dispose() { for (const m of [...this.near, this.far, this.dark]) m.geometry.dispose(); this.skeleton.dispose(); }
  piece(geometry, material) {
    const m = new THREE.SkinnedMesh(geometry, material);
    m.bind(this.skeleton, still); // one shared skeleton
    m.receiveShadow = true;
    m.frustumCulled = false; // it moves away from its bind pose
    this.group.add(m);
    return m;
  }
  shade(geometry) {
    const m = this.piece(geometry, unseen);
    m.castShadow = true;
    m.receiveShadow = false;
    // There is something to draw while shadows are drawn, and nothing the rest of the time.
    geometry.setDrawRange(0, 0);
    m.onBeforeShadow = () => geometry.setDrawRange(0, Infinity);
    m.onAfterShadow = () => geometry.setDrawRange(0, 0);
    return m;
  }
  showHead(on) { for (const m of this.above) m.visible = on && !m.userData.off; for (const m of this.meshes) if (m.name === 'tee' || m.name === 'strings') { if (!on) m.userData.shown ??= m.visible; m.visible = on ? m.userData.shown ?? m.visible : false; if (on) delete m.userData.shown; } } // from his own eyes the neck of his shirt would be a ring in front of him
  // Puts a bone at a joint: y points back up the limb, x along its hinge.
  set(name, at, up, right) {
    const y = up.clone().normalize(), z = right.clone().cross(y).normalize(), x = y.clone().cross(z), bone = this.bones[name];
    bone.position.copy(at);
    bone.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
  }
  // j: a position for every joint. look, yaw, roll: how the head turns on the neck. face: { to, w } for a way to look, as far as a neck allows.
  // hands: for the right and the left, each 0..1: how far it is open, hangs loose, and lies flat, with the ways its wrist and its side then point.
  draw(j, look = 0, yaw = 0, roll = 0, hands = null, face = null) {
    const { bones, hinges, palms } = this;
    const right = j.shoulderR.clone().sub(j.shoulderL), up = j.neck.clone().sub(j.pelvis), across = j.hipR.clone().sub(j.hipL), back = right.clone().cross(up).normalize();
    this.set('torso', j.pelvis, up, right);
    this.set('head', j.head, j.head.clone().sub(j.neck), right);
    bones.head.scale.setScalar(this.skull * FUN.head);
    let nod = look + 0.21; // the head sits a little ahead of the neck
    if (face?.w) {
      gaze.copy(face.to).applyQuaternion(turned.copy(bones.head.quaternion).invert());
      nod += (Math.max(-0.8, Math.min(1.05, Math.asin(Math.max(-1, Math.min(1, gaze.y))))) - nod) * face.w;
      yaw += (Math.max(-1.1, Math.min(1.1, Math.atan2(-gaze.x, -gaze.z))) - yaw) * face.w;
    }
    bones.head.rotateY(yaw).rotateX(nod).rotateZ(roll);
    for (const k of ['R', 'L']) {
      const [s, e, h, t, n, a] = ['shoulder', 'elbow', 'hand', 'hip', 'knee', 'ankle'].map(p => j[p + k]), { open = 0, hang = 0, flat = 0, wrist, edge } = hands?.[k === 'R' ? 0 : 1] || {};
      const upper = s.clone().sub(e), fore = e.clone().sub(h), shin = n.clone().sub(a), hinge = upper.clone().cross(fore);
      const bent = hinge.length() > 0.08; // a straight arm keeps its last hinge
      if (hang > 0.5) hinges[k].lerp(right.normalize(), 0.3).normalize(); else if (bent) hinges[k].lerp(hinge.normalize(), hands ? 0.4 : 1).normalize();
      this.set('upperArm' + k, s, upper, hinges[k]);
      this.set('foreArm' + k, e, fore, hinges[k]);
      const side = right.clone().normalize();
      if (hang) side.lerp(back.clone().multiplyScalar(k === 'R' ? 0.94 : -0.94).addScaledVector(side, 0.34), hang); // palms towards his legs
      if (flat) { fore.normalize().lerp(wrist, flat); side.lerp(edge, flat); }
      this.set('hand' + k, h, fore, side);
      const fist = hang < 0.5 && open < 0.2;
      palms[k].forEach((shape, i) => { for (const m of shape) m.visible = fist === !i; });
      this.set('thigh' + k, t, t.clone().sub(n), across);
      this.set('shin' + k, n, shin, across);
      this.set('foot' + k, a, shin.normalize().lerp(up.clone().normalize(), 0.35), across);
    }
  }
}
export async function loadRider(phone) {
  const stuff = await wardrobe(phone), shapes = unpack();
  return { shapes, stuff };
}
