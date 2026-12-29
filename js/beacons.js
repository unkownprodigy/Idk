// What a mission puts in the world: lights to ride through and a finish line. And the tokens hidden in the open world, and the trail of light
// behind the back wheel.
import * as THREE from 'three';
import { MOVING, hue } from './livery.js';
import { coins } from './tokens.js';
import * as land from './land.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PILLAR = `varying vec2 at; varying float far;
  uniform vec3 tint; uniform float power, clock;
  void main(){
    float up=at.y, waves=.75+.25*sin(up*46.-clock*5.);
    float a=(pow(1.-up,1.7)*.5*waves+smoothstep(.045,.03,up)*.75)*power*smoothstep(3.,22.,far);
    gl_FragColor=vec4(mix(tint*1.15,vec3(1.35),smoothstep(.045,.03,up)*.7),a);
    #include <colorspace_fragment>
  }`;
const ACROSS = [[-1.5, 0, 0], [-0.4, 0.42, 0], [0, 1, 0.45], [0.4, 0.42, 0], [1.5, 0, 0]]; // the ribbon from edge to edge: how far out, how bright, how white
export class Beacons {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    const tube = new THREE.CylinderGeometry(1, 1, 1, 40, 1, true).translate(0, 0.5, 0);
    this.lights = [1, 0.34].map(power => {
      const m = new THREE.Mesh(tube, new THREE.ShaderMaterial({ uniforms: { tint: { value: new THREE.Color('#12c8ff') }, power: { value: power }, clock: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, fragmentShader: PILLAR,
        vertexShader: 'varying vec2 at; varying float far;void main(){at=uv;vec4 p=modelViewMatrix*vec4(position,1.);far=-p.z;gl_Position=projectionMatrix*p;}' }));
      m.scale.set(11, 62, 11);
      m.visible = false;
      m.renderOrder = 4;
      this.group.add(m);
      return m;
    });
    // The finish: a chequered banner over the road.
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = 1024; c.height = 96;
    for (let i = 0; i < 64; i++) for (let j = 0; j < 6; j++) { g.fillStyle = (i + j) % 2 ? '#0b0b0c' : '#f4f4f2'; g.fillRect(i * 16, j * 16, 16, 16); }
    g.fillStyle = '#0b0b0c'; g.fillRect(352, 0, 320, 96); g.fillStyle = '#fff'; g.font = 'italic 800 76px "Roboto Condensed",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('FINISH', 512, 52);
    const map = new THREE.CanvasTexture(c), black = new THREE.MeshStandardMaterial({ color: '#111214', roughness: 0.5, metalness: 0.6 });
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    this.finish = new THREE.Group();
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(66, 6.2), new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide }));
    banner.position.y = 21;
    this.finish.add(banner, ...[-1, 1].map(s => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 25, 12), black); p.position.set(s * 33, 12.5, 0); return p; }));
    this.finish.visible = false;
    this.group.add(this.finish);
    // The tokens
    const face = document.createElement('canvas'), f = face.getContext('2d');
    face.width = face.height = 128;
    f.fillStyle = '#d9a62e'; f.fillRect(0, 0, 128, 128); f.strokeStyle = '#fff2c0'; f.lineWidth = 9; f.beginPath(); f.arc(64, 64, 52, 0, 7); f.stroke();
    f.fillStyle = '#fff6d8'; f.font = 'italic 800 84px "Roboto Condensed",sans-serif'; f.textAlign = 'center'; f.textBaseline = 'middle'; f.fillText('R', 60, 70);
    const picture = new THREE.CanvasTexture(face);
    picture.colorSpace = THREE.SRGBColorSpace;
    const gold = map => new THREE.MeshStandardMaterial({ map, color: map ? '#ffffff' : '#d9a62e', metalness: 0.55, roughness: 0.28, emissive: '#d08a10', emissiveIntensity: 0.55 });
    this.coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(2.1, 2.1, 0.42, 36).rotateX(Math.PI / 2), [gold(null), gold(picture), gold(picture)], coins.length);
    this.coins.frustumCulled = false;
    this.coins.visible = false;
    this.group.add(this.coins);
    this.turn = new THREE.Matrix4(); this.spun = new THREE.Quaternion(); this.one = V(1, 1, 1); this.none = V(0, 0, 0); this.spot = V(0, 0, 0);
    // The trail of light
    const N = this.length = 64, geo = new THREE.BufferGeometry(), index = [];
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; index.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 15), 3)).setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 20), 4)).setIndex(index);
    this.trail = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.trail.frustumCulled = false;
    this.trail.visible = false;
    this.path = [];
    this.group.add(this.trail);
    this.tint = new THREE.Color(); this.side = V(0, 0, 0); this.to = V(0, 0, 0);
  }
  // gates: the next one and the one after, as places [x, y, z, which way], or nothing. finish: the next is the line across the highway.
  mark(gates, finish) {
    this.finish.visible = !!finish;
    this.lights.forEach((m, i) => { const g = !finish && gates[i]; m.visible = !!g; if (g) m.position.set(g[0], g[1], g[2]); });
    if (finish) { const [x, y, z, yaw] = gates[0]; this.finish.position.set(x, y, z); this.finish.rotation.y = yaw; }
  }
  // him: where he is. found: which tokens he has. Gives back the one he has just ridden into, or -1.
  step(clock, him, open, found, night) {
    for (const m of this.lights) if (m.visible) m.material.uniforms.clock.value = clock;
    this.finish.children[0].material.color.setScalar(night ? 0.8 : 1);
    this.coins.visible = open;
    if (!open) return -1;
    let hit = -1;
    for (const [i, [x, z, up = 0]] of coins.entries()) {
      const here = Math.abs(x - him.x) < 520 && Math.abs(z - him.z) < 520 && !found.includes(i);
      if (here) {
        this.floor ||= [];
        const y = this.floor[i] ??= land.height(x, z) + 4.6 + up;
        this.spot.set(x, y + 0.5 * Math.sin(clock * 2 + i), z);
        this.spun.setFromAxisAngle(V(0, 1, 0), clock * 2.2 + i);
        if (Math.hypot(x - him.x, z - him.z) < 6.5 && Math.abs(y - him.y - 2) < (up ? 11 : 7)) hit = i;
      }
      this.coins.setMatrixAt(i, this.turn.compose(this.spot, this.spun, here ? this.one : this.none));
    }
    this.coins.instanceMatrix.needsUpdate = true;
    return hit;
  }
  // It is a ribbon turned to face us. spot: where the back wheel is. eye: where we look from. colour: of the light, 'rainbow', or nothing.
  draw(spot, colour, clock, speed, eye) {
    const { path, trail, length } = this;
    trail.visible = !!colour && path.length > 1;
    if (!colour) { path.length = 0; return; }
    const last = path[0];
    if (last && last.distanceTo(spot) > 60) path.length = 0; // put somewhere else
    if (!last || !path.length || last.distanceTo(spot) > 1.1) { path.unshift(spot.clone()); if (path.length > length) path.pop(); } else last.copy(spot);
    const { position: P, color: C } = trail.geometry.attributes, strong = Math.min(1, speed / 30);
    for (let i = 0; i < length; i++) {
      const p = path[Math.min(i, path.length - 1)], k = Math.max(0, 1 - i / (path.length - 1 || 1)), a = i < path.length ? k ** 1.5 * strong : 0;
      if (colour === 'rainbow') this.tint.setHSL((i / 13 - clock * 0.7) % 1 + 1, 1, 0.55); else if (MOVING.includes(colour)) hue(colour, clock, this.tint, i / 16); else this.tint.set(colour);
      const on = path[Math.max(0, Math.min(i, path.length - 1) - 1)], next = path[Math.min(i + 1, path.length - 1)];
      this.side.subVectors(on, next).cross(this.to.subVectors(eye, p)).setLength(0.18 + 0.5 * k);
      const { x, y, z } = this.side, { r, g, b } = this.tint;
      ACROSS.forEach(([w, bright, white], j) => { P.setXYZ(i * 5 + j, p.x + x * w, p.y + y * w, p.z + z * w); C.setXYZW(i * 5 + j, r + white, g + white, b + white, a * bright); });
    }
    P.needsUpdate = C.needsUpdate = true;
  }
}
