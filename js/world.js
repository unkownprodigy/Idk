// Sky, sun, road, barriers, palms, street lights, skyline and traffic models.
import * as THREE from 'three';
import { Mesher, at, box, tube, panel } from './mesher.js';
import { TOTAL, ROAD, frame } from './track.js';

export const SUN = new THREE.Vector3(-0.32, 0.2, -1).normalize();
const FOG = '#e0a184';
let seed = 11;
const random = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);

function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (repeat) t.repeat.set(...repeat);
  return t;
}
function speckle(g, w, h, count, colors, size) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[i % colors.length];
    const s = random(0.5, size);
    g.fillRect(random(0, w), random(0, h), s, s);
  }
}

// The sky is drawn once into a panorama, then used as both backdrop and light.
function sky(renderer, scene, phone) {
  const target = new THREE.WebGLRenderTarget(phone ? 1536 : 2048, phone ? 768 : 1024, { type: THREE.HalfFloatType });
  target.texture.mapping = THREE.EquirectangularReflectionMapping;
  const material = new THREE.ShaderMaterial({
    uniforms: { sun: { value: SUN } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
      varying vec2 u; uniform vec3 sun;
      float hash(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*noise(p);p=p*2.03+7.1;a*=.5;}return s;}
      void main(){
        float phi=(u.x-.5)*6.2831853, th=(u.y-.5)*3.14159265;
        vec3 d=vec3(cos(th)*cos(phi),sin(th),cos(th)*sin(phi));
        float h=max(d.y,0.), s=max(dot(d,sun),0.);
        vec3 c=mix(vec3(.86,.42,.25),vec3(.55,.30,.33),smoothstep(0.,.22,h));
        c=mix(c,vec3(.16,.17,.31),smoothstep(.14,.75,h));
        c+=vec3(1.,.5,.18)*pow(s,6.)*.55+vec3(1.,.65,.3)*pow(s,60.)*1.1;
        vec2 q=d.xz/(h+.12);
        float n=fbm(vec3(q*.9,2.)), m=smoothstep(.46,.78,n)*smoothstep(.02,.16,h);
        float edge=fbm(vec3((q+sun.xz*.12)*.9,2.));
        vec3 lit=mix(vec3(.38,.23,.28),vec3(1.25,.62,.36),clamp((n-edge)*5.+.45+s*.4,0.,1.));
        c=mix(c,lit,m*.8);
        c+=vec3(9.,6.2,3.2)*smoothstep(.99945,.9997,s);
        if(d.y<0.) c=mix(vec3(.74,.37,.24),vec3(.12,.09,.07),smoothstep(0.,-.25,d.y));
        gl_FragColor=vec4(c,1.);
      }`,
    depthTest: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const stage = new THREE.Scene();
  stage.add(quad);
  renderer.setRenderTarget(target);
  renderer.render(stage, new THREE.Camera());
  renderer.setRenderTarget(null);
  scene.background = target.texture;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(target.texture).texture;
  scene.environmentIntensity = 1.15;
  pmrem.dispose();
}

// Extrudes a cross-section of [x, y] points along the whole loop, in chunks.
function sweep(points, step, material, repeat, chunks = 16) {
  const group = new THREE.Group(), n = Math.ceil(TOTAL / step / chunks), m = new THREE.Matrix4(), v = new THREE.Vector3();
  const across = [0];
  for (let i = 1; i < points.length; i++) across.push(across[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  for (let c = 0; c < chunks; c++) {
    const pos = [], uv = [], idx = [], k = points.length;
    for (let i = 0; i <= n; i++) {
      const d = (c + i / n) * TOTAL / chunks;
      frame(d, 0, 0, 0, m);
      points.forEach((p, j) => {
        v.set(p[0], p[1], 0).applyMatrix4(m);
        pos.push(v.x, v.y, v.z);
        uv.push(across[j] / across[k - 1], d / repeat);
        if (i < n && j < k - 1) { const a = i * k + j; idx.push(a, a + 1, a + k, a + 1, a + k + 1, a + k); }
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
// Instances split by position round the loop, so off-screen chunks are skipped.
function scatter(geometry, material, matrices, shadow, chunks = 14) {
  const group = new THREE.Group(), size = Math.ceil(matrices.length / chunks);
  for (let i = 0; i < matrices.length; i += size) {
    const list = matrices.slice(i, i + size), mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((m, k) => mesh.setMatrixAt(k, m));
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group;
}

export function buildWorld(renderer, scene, phone) {
  sky(renderer, scene, phone);
  scene.fog = new THREE.Fog(FOG, 120, 1500);

  const light = new THREE.DirectionalLight('#ffb47a', 4.2);
  light.castShadow = true;
  light.shadow.mapSize.setScalar(phone ? 1024 : 2048);
  Object.assign(light.shadow.camera, { ...(phone ? { left: -46, right: 46, top: 40, bottom: -40 } : { left: -70, right: 70, top: 60, bottom: -60 }), near: 1, far: 420 });
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = 0.04;
  scene.add(light, light.target);

  // Road: lane paint lives in the texture, 40 units long
  const wide = ROAD + 10, px = 2048 / wide;
  const roadMap = canvasTexture(2048, 1024, (g, w, h) => {
    g.fillStyle = '#4d4a4e'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 60000, ['#5b585c', '#403d42', '#6a666a', '#37343a'], 3);
    const X = x => (x + wide / 2) * px;
    g.globalAlpha = 0.16; g.fillStyle = '#141216';
    for (const lane of [-21, -7, 7, 21]) for (const o of [-2.6, 2.6]) g.fillRect(X(lane + o - 1), 0, 2 * px, h);
    g.globalAlpha = 1;
    g.fillStyle = '#d9a03c';
    for (const x of [-0.75, 0.35]) g.fillRect(X(x), 0, 0.4 * px, h);
    g.fillStyle = '#d8d3ca';
    for (const x of [-26.3, 25.8]) g.fillRect(X(x), 0, 0.5 * px, h);
    for (const x of [-14.25, 13.75]) g.fillRect(X(x), h * 0.3, 0.5 * px, h * 0.32);
    speckle(g, w, h, 9000, ['#4d4a4e'], 3);
  });
  scene.add(sweep([[-wide / 2, 0], [wide / 2, 0]], 9, new THREE.MeshStandardMaterial({ map: roadMap, roughness: 0.78, envMapIntensity: 0.6 }), 40));

  const grassMap = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#6f7040'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 30000, ['#7d7b45', '#5e6236', '#8b8450', '#525a32'], 4);
  }, [160, 220]);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(5000, 7000).rotateX(-Math.PI / 2).translate(0, -0.5, 0), new THREE.MeshStandardMaterial({ map: grassMap, roughness: 1, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 12 }));
  grass.receiveShadow = true;
  scene.add(grass);

  // Guardrails
  const steel = new THREE.MeshStandardMaterial({ color: '#b9b7bd', metalness: 0.7, roughness: 0.42, side: THREE.DoubleSide });
  const beam = [[0, 1.5], [0.22, 1.68], [0.22, 1.86], [0, 2.05], [0.22, 2.24], [0.22, 2.42], [0, 2.6]];
  const X = ROAD / 2 + 5;
  for (const s of [1, -1]) {
    const rail = sweep(beam.map(([x, y]) => [s * (X - x), y]), 12, steel, 20);
    rail.children.forEach(m => { m.castShadow = true; });
    scene.add(rail);
  }
  const posts = [], lamps = [], palms = [];
  for (let d = 0; d < TOTAL; d += 14) for (const s of [1, -1]) posts.push(frame(d, s * (X + 0.25), 1.1));
  scene.add(scatter(box(0.3, 3, 0.45), new THREE.MeshStandardMaterial({ color: '#6d6468', roughness: 0.8 }), posts, false));

  // Street lights
  for (let d = 60; d < TOTAL; d += 190) lamps.push(frame(d, X + 2.5));
  const pole = new Mesher();
  pole.add('metal', tube([0, 0, 0], [0, 25, 0], 0.32, 0.18, 8), '#55525a').add('metal', tube([0, 25, 0], [-9, 26.4, 0], 0.16, 0.12, 6), '#55525a').add('metal', box(2.6, 0.25, 0.8), '#55525a', at(-9.6, 26.45, 0));
  scene.add(scatter(pole.geometry('metal'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.5 }), lamps, true));
  scene.add(scatter(box(2.1, 0.08, 0.6).translate(-9.6, 26.3, 0), new THREE.MeshBasicMaterial({ color: '#ffe2b0' }), lamps, false));

  // Palms: curved trunk, and fronds cut out of a leaf texture
  for (let d = 25; d < TOTAL; d += 62) {
    const s = Math.round(d / 62) % 2 ? 1 : -1, scale = random(0.85, 1.3);
    const m = frame(d + random(-9, 9), s * (X + random(9, 15)), -0.6, random(0, 6));
    palms.push(m.multiply(new THREE.Matrix4().makeScale(scale, scale, scale)));
  }
  const bend = t => new THREE.Vector3(2.6 * t * t, 31 * t, 0);
  const trunk = new Mesher();
  for (let i = 0; i < 9; i++) trunk.add('bark', tube(bend(i / 9).toArray(), bend((i + 1) / 9).toArray(), 0.86 - i * 0.045, 0.72 - i * 0.045, 8), i % 2 ? '#7c6048' : '#6c523e');
  const leafMap = canvasTexture(128, 512, (g, w, h) => {
    g.strokeStyle = '#6f7d3a'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
    for (let y = 6; y < h; y += 15) {
      const reach = w / 2 * Math.sin(Math.PI * (0.1 + 0.88 * y / h)) ** 0.6;
      for (const s of [1, -1]) {
        g.strokeStyle = ['#5d7034', '#75833e', '#4c5f2d'][y / 15 % 3 | 0]; g.lineWidth = 6.5;
        g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + s * reach, y + 34); g.stroke();
      }
    }
  });
  leafMap.wrapS = leafMap.wrapT = THREE.ClampToEdgeWrapping;
  const fronds = new Mesher(), top = bend(1);
  for (let i = 0; i < 19; i++) {
    const g = new THREE.PlaneGeometry(3.6, 13, 2, 7), p = g.attributes.position, lift = i % 3 * 0.32 - 0.1;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), t = 0.5 - p.getY(k) / 13; // 0 at the crown
      p.setXYZ(k, x, 7 * (lift + 0.35) * t - 10.5 * t * t - Math.abs(x) * 0.55, 12 * t);
    }
    g.computeVertexNormals();
    fronds.add('leaf', g, '#fff', at(top.x, top.y, top.z, 0, i * 2.4));
  }
  scene.add(scatter(trunk.geometry('bark'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), palms, true));
  scene.add(scatter(fronds.geometry('leaf'), new THREE.MeshStandardMaterial({ map: leafMap, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8 }), palms, true));

  // Skyline
  const facade = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#5b4650'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const lit = random() < 0.33;
      g.fillStyle = lit ? ['#ffd08a', '#ffb866', '#ffe3b4'][x % 3] : ['#3d313c', '#46373f'][y % 2];
      g.fillRect(x * 32 + 6, y * 32 + 8, 20, 15);
    }
  });
  const city = new Mesher();
  for (let i = 0; i < 90; i++) {
    const w = random(45, 85), h = random(40, 110) * (random() < 0.25 ? 2 : 1), l = random(45, 85), g = box(w, h, l), uv = g.attributes.uv, n = g.attributes.normal;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, n.getY(k) ? 0 : uv.getX(k) * Math.round(w / 34), n.getY(k) ? 0 : uv.getY(k) * Math.round(h / 40));
    city.add('wall', g, '#fff', frame(i * TOTAL / 90 + random(-25, 25), X + random(170, 420), h / 2 - 1, random(-0.2, 0.2)));
  }
  scene.add(new THREE.Mesh(city.geometry('wall'), new THREE.MeshStandardMaterial({ map: facade, emissiveMap: facade, emissive: '#ffffff', emissiveIntensity: 0.32, roughness: 0.9 })));

  return {
    cheaper() { light.castShadow = false; },
    // Keep the shadow window over the rider, snapped so edges don't shimmer.
    follow(p) {
      light.target.position.set(Math.round(p.x / 4) * 4, 0, Math.round(p.z / 4) * 4);
      light.position.copy(light.target.position).addScaledVector(SUN, 220);
    },
  };
}

export function buildCar(kind, color) {
  const m = new Mesher(), van = kind === 1;
  const L = van ? 7.6 : 6.7, W = van ? 5.9 : 5.5;
  if (van) {
    m.add('paint', panel([[L, 0.9], [L, 6], [-3.6, 6.1], [-5.4, 3.9], [-L, 3.3], [-L, 0.9]], W - 0.3, 0, 0.15), color);
    m.add('glass', panel([[-3.9, 5.5], [-5.35, 3.75], [-2.2, 3.75], [-2.2, 5.5]], W + 0.04, 0, 0), '#15161b');
    m.add('glass', box(W - 0.8, 2, 0.1), '#15161b', at(0, 4.75, -4.62, -0.68));
    m.add('glass', box(W - 1.2, 1.6, 0.1), '#15161b', at(0, 4.7, L + 0.13));
  } else {
    m.add('paint', panel([[L, 1], [L, 2.75], [5.2, 3.05], [-2.9, 2.95], [-6.2, 2.4], [-L, 1.8], [-L, 1]], W - 0.4, 0, 0.2), color);
    m.add('glass', panel([[5.0, 3], [3.1, 4.3], [-0.6, 4.35], [-2.8, 2.95]], W - 1, 0, 0.12), '#15161b');
    m.add('paint', panel([[3.2, 4.36], [2.9, 4.5], [-0.4, 4.52], [-0.8, 4.4]], W - 1.1, 0, 0.1), color);
  }
  for (const s of [1, -1]) for (const z of [-L + 2.4, L - 2.5]) {
    m.add('dark', tube([s * (W / 2 - 0.75), 1, z], [s * (W / 2 + 0.02), 1, z], 1, 1, 20), '#141415');
    m.add('dark', tube([s * (W / 2), 1, z], [s * (W / 2 + 0.06), 1, z], 0.62, 0.55, 12), '#9a9ca1');
  }
  for (const s of [1, -1]) {
    m.add('glow', box(1, 0.34, 0.1), '#fff1cf', at(s * (W / 2 - 0.85), van ? 2.3 : 1.95, -L - 0.2));
    m.add('glow', box(van ? 0.4 : 1.1, van ? 1.1 : 0.34, 0.1), '#ff2a1a', at(s * (W / 2 - 0.7), 2.3, L + 0.2));
  }
  m.add('dark', box(1.6, 0.42, 0.06), '#e8e4d8', at(0, 1.6, L + 0.23));
  return m.group({
    paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.3, clearcoat: 0.8 }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.6 }),
    dark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  });
}
