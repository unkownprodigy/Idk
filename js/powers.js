// The powers: glowing copies that repeat what he does, a tornado, a rain of meteors, and which of them are on.
// Rewind itself is in main.js, as it puts everything back; the neon world is in post.js.
import * as THREE from 'three';
import { Figure } from './figure.js';
import { shapesOf } from './mates.js';

export const POWERS = [
  { id: 'rewind', name: 'Rewind', about: 'Hold it to take back a crash, or the last few seconds' },
  { id: 'echo', name: 'Echoes', about: 'Four glowing copies of you repeat every trick' },
  { id: 'neon', name: 'Neon world', about: 'The whole city turns into light' },
  { id: 'twister', name: 'Tornado', about: 'Ride into it and it throws you into the sky' },
  { id: 'meteors', name: 'Meteor shower', about: 'Ride the blast, but not right under one' },
];
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), TAU = Math.PI * 2;
const glowing = o => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o });

// ---------------------------------------------------------------- copies of himself
const RATE = 30, KEPT = 40; // steps remembered: a second and a third
const BACK = [7, 14, 21, 28], SIDE = [-6.5, 6.5, -12, 12], AHEAD = [4, 4, 13, 13], TINT = ['#25e6ff', '#ff3fd0', '#8a6bff', '#ffc53d'];
export class Echoes {
  constructor(scene, clothes) { Object.assign(this, { scene, clothes, all: null, past: [], since: 0 }); }
  // His shape as it is now: another bike or other clothes make new ones.
  #make(bike, look) {
    this.clear();
    const shapes = shapesOf(bike), man = new Figure(this.clothes, look, true), names = man.skeleton.bones.length;
    this.key = bike; this.look = JSON.stringify(look); this.man = man;
    this.all = TINT.map(tint => {
      const uniforms = { tint: { value: new THREE.Color(tint) }, much: { value: 0 }, clock: { value: 0 } };
      const material = glowing({ uniforms,
        vertexShader: `#include <common>
          #include <skinning_pars_vertex>
          varying vec3 n, to; varying float high;
          void main(){
            #include <beginnormal_vertex>
            #include <begin_vertex>
            #include <skinbase_vertex>
            #include <skinnormal_vertex>
            #include <skinning_vertex>
            vec4 w=modelMatrix*vec4(transformed,1.); high=w.y; vec4 m=viewMatrix*w; n=normalize(mat3(viewMatrix)*mat3(modelMatrix)*objectNormal); to=normalize(-m.xyz); gl_Position=projectionMatrix*m; }`,
        fragmentShader: `uniform vec3 tint; uniform float much, clock; varying vec3 n, to; varying float high;
          void main(){ float edge=pow(1.-abs(dot(normalize(n),normalize(to))),1.7), line=.72+.28*step(.35,fract(high*2.6-clock*1.4)); gl_FragColor=vec4(tint*(.1+edge*1.15)*line*much,1.); }` });
      const wheels = new THREE.Mesh(shapes.far, material), bones = Array.from({ length: names }, () => new THREE.Bone()), body = new THREE.SkinnedMesh(man.far.geometry, material);
      for (const o of [wheels, body, ...bones]) { o.matrixAutoUpdate = false; o.matrixWorldAutoUpdate = false; o.frustumCulled = false; }
      body.bind(new THREE.Skeleton(bones, man.skeleton.boneInverses), new THREE.Matrix4());
      const group = new THREE.Group().add(wheels, body);
      group.visible = false;
      this.scene.add(group);
      return { uniforms, material, wheels, bones, body, group };
    });
  }
  clear() {
    for (const o of this.all || []) { o.group.removeFromParent(); o.body.skeleton.dispose(); o.material.dispose(); }
    this.man?.dispose();
    this.all = this.man = null; this.past = [];
  }
  hide() { for (const o of this.all || []) { o.group.visible = false; o.uniforms.much.value = 0; } this.past.length = 0; }
  // o: { bike, figure, look, floor: the height of the ground under him, right, on: the ways to his right and ahead, clock }
  step(dt, o) {
    if (!this.all || this.key !== o.bike || this.look !== JSON.stringify(o.look)) this.#make(o.bike, o.look);
    const root = o.bike.root.matrixWorld, at = root.elements;
    if ((this.since += dt) >= 1 / RATE) {
      this.since %= 1 / RATE;
      if (this.last && Math.hypot(at[12] - this.last[0], at[14] - this.last[1]) > 40) this.past.length = 0; // put somewhere else
      this.last = [at[12], at[14]];
      const f = this.past.length >= KEPT ? this.past.pop() : { root: new THREE.Matrix4(), bones: Array.from(o.figure.skeleton.bones, () => new THREE.Matrix4()) };
      o.figure.group.updateMatrixWorld(true);
      f.root.copy(root); f.floor = o.floor;
      o.figure.skeleton.bones.forEach((b, i) => f.bones[i].copy(b.matrixWorld));
      this.past.unshift(f);
    }
    this.all.forEach((e, k) => {
      const f = this.past[BACK[k]];
      e.group.visible = !!f;
      if (!f) { e.uniforms.much.value = 0; return; }
      e.uniforms.much.value += (1 - e.uniforms.much.value) * Math.min(1, dt * 3);
      e.uniforms.clock.value = o.clock % 1000;
      // What he did then, done beside where he is now.
      const x = at[12] - f.root.elements[12] + o.right.x * SIDE[k] + o.on.x * AHEAD[k], y = o.floor - f.floor, z = at[14] - f.root.elements[14] + o.right.z * SIDE[k] + o.on.z * AHEAD[k];
      const put = (to, from) => { to.copy(from); to.elements[12] += x; to.elements[13] += y; to.elements[14] += z; };
      put(e.wheels.matrixWorld, f.root);
      e.bones.forEach((b, i) => put(b.matrixWorld, f.bones[i]));
    });
  }
}

// ---------------------------------------------------------------- the tornado
const NOISE = `float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p,float w){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 a=vec2(mod(i.x,w),i.y), b=vec2(mod(i.x+1.,w),i.y); return mix(mix(hash(a),hash(b),f.x),mix(hash(a+vec2(0.,1.)),hash(b+vec2(0.,1.)),f.x),f.y); }`;
const TALL = 150, wide = h => 5 + 5 * h / 30 + 34 * Math.pow(h / TALL, 1.8); // how wide it is, by height
export class Twister {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.uniforms = { clock: { value: 0 }, much: { value: 0 }, lit: { value: new THREE.Color() }, neon: { value: 0 } };
    for (const [grow, share] of [[1, 1], [0.62, 0.8]]) {
      const g = new THREE.CylinderGeometry(1, 1, 1, 40, 36, true), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const h = (p.getY(i) + 0.5) * TALL, r = wide(h) * grow; p.setXYZ(i, p.getX(i) * r, h, p.getZ(i) * r); }
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...this.uniforms, share: { value: share } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: `uniform float clock; varying vec2 at; varying float side;
          void main(){ at=uv; float h=uv.y; vec3 q=position; q.x+=sin(clock*.9+h*5.)*h*9.; q.z+=cos(clock*.7+h*4.)*h*9.; vec4 m=modelViewMatrix*vec4(q,1.); vec3 n=normalize(normalMatrix*vec3(position.x,0.,position.z)); side=abs(dot(n,normalize(-m.xyz))); gl_Position=projectionMatrix*m; }`,
        fragmentShader: `uniform float clock, much, share, neon; uniform vec3 lit; varying vec2 at; varying float side; ${NOISE}
          void main(){ vec2 p=vec2(at.x*12.-clock*7.,at.y*9.+at.x*0.); float a=noise(vec2(p.x+floor(at.y*0.),p.y-clock*1.6),12.)*.6+noise(vec2(p.x*2.,p.y*2.6-clock*3.),24.)*.4;
            float thick=smoothstep(.22,.75,a)*smoothstep(0.,.45,side)*smoothstep(1.,.72,at.y)*(.72+.28*smoothstep(0.,.1,at.y)); gl_FragColor=vec4(lit*(.55+.75*a),thick*.85*much*share);
            if(neon>.5){ float l=fract(a*5.), line=smoothstep(.09,.0,abs(l-.5)/max(1.,fwidth(a*5.)*14.)); gl_FragColor=vec4(mix(vec3(1.,.12,.75),vec3(.62,.16,1.),at.y*1.6),line*smoothstep(0.,.3,side)*smoothstep(1.,.72,at.y)*much*.9*share); } }` }));
      m.frustumCulled = false;
      m.renderOrder = 3;
      this.group.add(m);
    }
    // What it has picked up.
    this.bits = Array.from({ length: 90 }, (_, i) => ({ h: Math.random(), a: Math.random() * TAU, r: 0.8 + Math.random() * 0.7, v: 0.7 + Math.random() * 0.8, s: i < 9 ? [1.9, 1.1, 4] : [0.2 + Math.random() * 0.5, 0.1 + Math.random() * 0.4, 0.3 + Math.random() * 0.9] }));
    this.junk = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.8 }), this.bits.length);
    const c = new THREE.Color();
    this.bits.forEach((b, i) => this.junk.setColorAt(i, c.set(['#6b6257', '#3b3d40', '#8d7a5e', '#4c5a3a', '#a33b2c'][i % 5])));
    this.junk.frustumCulled = false;
    this.group.add(this.junk);
    this.at = this.group.position; this.rest = 0; this.aim = 0;
  }
  hide() { this.group.visible = false; this.uniforms.much.value = 0; this.rest = 0; }
  // o: { ahead(far, across): a place on his way, height(x, z), from: { x, z }, eye: the camera's place, dark: 0..1, neon: in the world of light, loose: he can be thrown }
  // Gives back how near he is, 0..1, and 'throw' when it has him.
  step(dt, o) {
    const { at, uniforms: u, group } = this, far = () => Math.hypot(at.x - o.from.x, at.z - o.from.z);
    this.rest -= dt;
    if (!group.visible || far() > 420 || this.rest < 0 && this.thrown) { // the next one, up ahead
      if (this.rest > 0) { u.much.value = Math.max(0, u.much.value - dt * 0.35); }
      else { const p = o.ahead(230, (Math.random() - 0.5) * 50); at.set(p.x, 0, p.z); this.thrown = false; group.visible = true; u.much.value = 0; }
    }
    if (!this.thrown) {
      u.much.value = Math.min(1, u.much.value + dt * 0.7);
      this.aim += dt;
      const p = o.ahead(clamp(far() * 0.55, 0, 110), Math.sin(this.aim * 0.8) * 16), go = V(p.x - at.x, 0, p.z - at.z), l = go.length(); // it wanders across his path
      if (l > 1) at.addScaledVector(go, Math.min(1, 24 * dt / l));
    } else u.much.value = Math.max(0, u.much.value - dt * 0.3);
    at.y = o.height(at.x, at.z);
    u.clock.value += dt;
    u.neon.value = o.neon ? 1 : 0;
    u.lit.value.setRGB(0.52, 0.47, 0.41).multiplyScalar(1 - 0.72 * o.dark);
    const m = Twister.m, q = Twister.q, e = Twister.e, p = V(0, 0, 0), s = V(0, 0, 0), t = u.clock.value;
    this.bits.forEach((b, i) => {
      b.h += dt * b.v * 0.09; if (b.h > 1) b.h -= 1;
      const h = b.h * TALL * 0.75, r = wide(h) * b.r, a = b.a - t * b.v * 34 / (6 + r);
      p.set(Math.cos(a) * r + Math.sin(t * 0.9 + h / TALL * 5) * h / TALL * 9, h + 0.6, Math.sin(a) * r + Math.cos(t * 0.7 + h / TALL * 4) * h / TALL * 9);
      const shown = Math.min(1, b.h * 12, (1 - b.h) * 5) * u.much.value * clamp((Math.hypot(p.x + at.x - o.eye.x, p.y + at.y - o.eye.y, p.z + at.z - o.eye.z) - 16) / 10, 0, 1); // never in front of the camera
      this.junk.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(t * b.v * 2 + i, t * b.v * 1.3, i)), s.set(...b.s).multiplyScalar(Math.max(1e-3, shown))));
    });
    this.junk.instanceMatrix.needsUpdate = true;
    const d = far(), near = this.thrown ? 0 : clamp(1 - (d - 10) / 75, 0, 1) * u.much.value;
    if (o.loose && !this.thrown && u.much.value > 0.6 && d < 13) { this.thrown = true; this.rest = 9; return { near: 1, throws: true }; }
    return { near, throws: false };
  }
}
Object.assign(Twister, { m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler() });

// ---------------------------------------------------------------- the meteors
const FALL = 1.9, COUNT = 7; // seconds from the first warning to the ground
export const BLAST = 24, UNDER = 4; // how far a blast lifts him, and how near is too near
export class Meteors {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.next = 1;
    const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), ball = new THREE.IcosahedronGeometry(1, 2), cone = new THREE.ConeGeometry(1, 1, 14, 1, true).translate(0, 0.5, 0);
    { const p = ball.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(0, 0, 0).fromBufferAttribute(p, i), k = 0.82 + 0.3 * Math.abs(Math.sin(v.x * 5 + v.y * 3) * Math.cos(v.z * 4)); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } }
    this.all = Array.from({ length: COUNT }, () => {
      const t = { value: 0 }, ring = new THREE.Mesh(flat, glowing({ uniforms: { t }, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
        vertexShader: 'varying vec2 at;void main(){at=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        // t below 0: the warning, closing in. After it: the wave going out, and the ground cooling down.
        fragmentShader: `uniform float t; varying vec2 at; float band(float r,float at_,float w){ return smoothstep(w,0.,abs(r-at_)); }
          void main(){ float r=length(at); vec3 c=vec3(0.); if(r>1.) discard;
            if(t<0.){ float k=clamp(-t/${FALL.toFixed(2)},0.,1.); c=vec3(1.,.28,.06)*(band(r,.17,.02)*1.4+band(r,.17+k*.75,.03)*(1.-k*.6)+.25*smoothstep(.17,0.,r)*(1.-k)); }
            else { float out_=min(1.,t*2.2); c=vec3(1.,.55,.2)*band(r,out_*.96,.09)*(1.-out_)*2.5+vec3(1.,.22,.03)*smoothstep(.2,.02,r)*exp(-t*.55)*1.4; }
            gl_FragColor=vec4(c,1.); }` }));
      const rock = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: '#ffb45c', fog: false }));
      const tail = new THREE.Mesh(cone, glowing({ side: THREE.DoubleSide, vertexShader: 'varying vec2 at;varying float side;void main(){at=uv;vec4 m=modelViewMatrix*vec4(position,1.);side=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}',
        fragmentShader: 'varying vec2 at;varying float side;void main(){float k=pow(1.-at.y,1.6)*side;gl_FragColor=vec4(mix(vec3(1.,.16,.02),vec3(1.,.75,.35),k)*k*1.3,1.);}' }));
      const flash = new THREE.Mesh(ball, glowing({ uniforms: { t }, vertexShader: 'varying float side;void main(){vec4 m=modelViewMatrix*vec4(position,1.);side=abs(dot(normalize(normalMatrix*normal),normalize(-m.xyz)));gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float t;varying float side;void main(){gl_FragColor=vec4(vec3(1.,.62,.28)*side*side*max(0.,1.-t*3.2)*1.6,1.);}' }));
      for (const m of [ring, rock, tail, flash]) { m.visible = false; m.frustumCulled = false; this.group.add(m); }
      ring.renderOrder = 2;
      return { on: false, t, at: V(0, 0, 0), way: V(0, 1, 0), size: 1, ring, rock, tail, flash };
    });
  }
  hide() { for (const o of this.all) { o.on = false; for (const m of [o.ring, o.rock, o.tail, o.flash]) m.visible = false; } this.next = 1; }
  // o: as for the tornado, and speed. Gives back those that have just landed: { at, size }
  step(dt, o) {
    const landed = [];
    if ((this.next -= dt) < 0) {
      this.next = 0.7 + Math.random() * 1.5;
      const m = this.all.find(k => !k.on);
      if (m) {
        const p = o.ahead(o.speed * (FALL + 0.15 + Math.random() * 0.7) + 12, (Math.random() - 0.5) * 44);
        Object.assign(m, { on: true, size: 0.8 + Math.random() * 0.7 });
        m.at.set(p.x, o.height(p.x, p.z) + 0.12, p.z);
        m.way.set(Math.random() - 0.5, 1.5, Math.random() - 0.5).normalize();
        m.t.value = -FALL;
        m.ring.position.copy(m.at); m.ring.scale.setScalar(BLAST * m.size); m.ring.visible = true;
        m.flash.position.copy(m.at);
        m.tail.quaternion.setFromUnitVectors(V(0, 1, 0), m.way); m.tail.scale.set(2.3 * m.size, 34 * m.size, 2.3 * m.size);
      }
    }
    for (const m of this.all) {
      if (!m.on) continue;
      const was = m.t.value, t = m.t.value += dt, falling = t < 0;
      m.rock.visible = m.tail.visible = falling;
      if (falling) {
        m.rock.position.copy(m.at).addScaledVector(m.way, -t * 150); m.tail.position.copy(m.rock.position);
        m.rock.scale.setScalar(2.1 * m.size); m.rock.rotation.set(t * 5, t * 3, 0);
      } else if (was < 0) landed.push(m);
      m.flash.visible = t >= 0 && t < 0.32;
      if (m.flash.visible) m.flash.scale.setScalar((3 + t * 42) * m.size);
      if (t > 6) { m.on = false; m.ring.visible = false; }
    }
    return landed;
  }
}
