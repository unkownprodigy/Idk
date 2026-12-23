// Sky, sun, road, barriers, palms, street lights, skyline and traffic models.
import * as THREE from 'three';
import { Mesher, at, box, tube, loft } from './mesher.js';
import { TOTAL, ROAD, HALF, RADIUS, frame } from './track.js';
import { RAMPS, RAMP_HALF, profile } from './ramps.js';

// Compass bearing (radians right of the first straight) and height of the sun.
const BEARING = 1.72, HEIGHT = 0.24;
export const SUN = new THREE.Vector3(Math.sin(BEARING) * Math.cos(HEIGHT), Math.sin(HEIGHT), -Math.cos(BEARING) * Math.cos(HEIGHT));
const SKY_SUN = 0.5999, SKY_PEAK = '8.'; // where the sun is in assets/sky.jpg, and its brightest value
const FOG = new THREE.Color().setRGB(0.5, 0.47, 0.4);

const loader = new THREE.TextureLoader();
async function photo(name, color, phone) {
  const t = await loader.loadAsync(new URL(`../assets/${name}.jpg`, import.meta.url).href);
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = phone ? 4 : 12;
  return t;
}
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

// Photographed sky: the backdrop, and the light that falls on everything.
function sky(renderer, scene, map) {
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  map.wrapT = THREE.ClampToEdgeWrapping;
  const material = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, turn: { value: SKY_SUN - BEARING / (Math.PI * 2) }, haze: { value: FOG } },
    vertexShader: 'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec3 dir; uniform sampler2D map; uniform float turn; uniform vec3 haze;
      void main(){
        vec3 d=normalize(dir);
        float up=asin(clamp(d.y,-1.,1.))/1.5707963;
        vec2 uv=vec2(fract(atan(d.x,-d.z)/6.2831853+turn),clamp(up,.001,.999));
        vec3 c=pow(texture2D(map,uv).rgb,vec3(2.4))*${SKY_PEAK};
        c=mix(haze,c,smoothstep(-.005,.05,up)*.6+.4);
        if(d.y<0.) c=mix(haze,vec3(.13,.11,.085),smoothstep(0.,-.12,d.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), material), stage = new THREE.Scene();
  stage.add(dome);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(stage, 0, 0.1, 100).texture;
  scene.environmentIntensity = 1;
  pmrem.dispose();
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.onBeforeRender = (r, sc, camera) => { dome.position.copy(camera.position); dome.updateMatrixWorld(); dome.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, dome.matrixWorld); };
  scene.add(dome);
}
// Adds code after a stage of a standard material's fragment shader.
function patch(material, uniforms, head, after) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 vSpot;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader = 'varying vec3 vSpot;\n' + head + '\n' + shader.fragmentShader;
    for (const [stage, code] of Object.entries(after)) shader.fragmentShader = shader.fragmentShader.replace(`#include <${stage}>`, `#include <${stage}>\n${code}`);
  };
  return material;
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

export async function buildWorld(renderer, scene, phone) {
  const [skyMap, asphalt, asphaltN, straw, strawN, green, bark, barkN] = await Promise.all(
    [['sky'], ['asphalt', 1], ['asphalt-n'], ['grass', 1], ['grass-n'], ['green', 1], ['bark', 1], ['bark-n']].map(([n, c]) => photo(n, c, phone)));
  sky(renderer, scene, skyMap);
  scene.fog = new THREE.Fog(FOG, 90, 2100);

  const light = new THREE.DirectionalLight('#ffc78c', 4.6);
  light.castShadow = true;
  light.shadow.mapSize.setScalar(phone ? 1024 : 2048);
  Object.assign(light.shadow.camera, { ...(phone ? { left: -46, right: 46, top: 40, bottom: -40 } : { left: -70, right: 70, top: 60, bottom: -60 }), near: 1, far: 420 });
  light.shadow.bias = -0.0006;
  light.shadow.normalBias = 0.04;
  scene.add(light, light.target);

  // Road: photographed asphalt, with paint, wheel tracks and patches mixed in the shader.
  const wide = ROAD + 10;
  for (const t of [asphalt, asphaltN]) t.repeat.set(wide / 11, 1 / 11);
  const road = patch(new THREE.MeshStandardMaterial({ map: asphalt, normalMap: asphaltN, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.86 }), {}, `
    float band(float x,float at,float half_,float soft){return 1.-smoothstep(half_-soft,half_+soft,abs(x-at));}
    float paintAmount=0.;`, {
    map_fragment: `{
      vec2 m=vec2(vMapUv.x*11.-${(wide / 2).toFixed(1)},vMapUv.y*11.);
      float soft=max(fwidth(m.x),.02);
      vec3 near=diffuseColor.rgb, broad=texture2D(map,m.yx/61.).rgb;
      float grain=near.r*3.2, patchy=smoothstep(.12,.36,broad.r);
      vec3 c=near*vec3(1.04,1.,.95)*(.56+.42*patchy);
      float lane=abs(abs(m.x)-14.)-7.;                      // distance from each lane's middle
      c*=1.-.24*band(abs(lane),2.6,.9,.8);                  // wheel tracks, polished dark
      c*=1.-.16*band(lane,0.,.7,.7);                        // oil down the middle
      c*=1.-.35*smoothstep(27.5,33.,abs(m.x));              // dirt towards the edge
      float seam=band(mod(m.x+.4,14.),7.,.05,soft)*.4; c*=1.-seam;
      float along=mod(m.y,36.), aw=max(fwidth(m.y),.05);
      float dash=smoothstep(12.-aw,12.+aw,along)*(1.-smoothstep(24.-aw,24.+aw,along));
      float white=band(abs(m.x),26.1,.24,soft)+band(abs(m.x),14.,.22,soft)*dash;
      float yellow=band(abs(m.x),.55,.2,soft);
      float worn=smoothstep(.16,.3,near.r+broad.r*.5)*.6+.34;
      paintAmount=clamp(white+yellow,0.,1.)*worn;
      c=mix(c,mix(vec3(.62,.6,.55),vec3(.6,.33,.05),step(white,yellow))*(.75+grain*.08),paintAmount);
      diffuseColor.rgb=c;
    }`,
    roughnessmap_fragment: 'roughnessFactor=mix(roughnessFactor-.16*(1.-smoothstep(.02,.12,diffuseColor.r)),.6,paintAmount);',
  });
  scene.add(sweep([[-wide / 2, 0], [wide / 2, 0]], 9, road, 1));

  // Ground: dry and green grass mixed by large soft patches, bare earth beside the road.
  const land = new THREE.PlaneGeometry(6400, 8400).rotateX(-Math.PI / 2).translate(0, -0.35, 0);
  for (const t of [straw, strawN]) t.repeat.set(6400 / 17, 8400 / 17);
  const grass = new THREE.Mesh(land, patch(new THREE.MeshStandardMaterial({ map: straw, normalMap: strawN, roughness: 1, envMapIntensity: 0.8, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 12 }), { green: { value: green } }, 'uniform sampler2D green;', {
    map_fragment: `{
      vec2 p=vSpot.xz;
      float big=texture2D(map,p/410.).r+texture2D(map,p.yx/133.).r-.95;
      vec3 g=texture2D(green,p/13.).rgb*vec3(.5,.74,.42);
      float rx=length(vec2(p.x,max(0.,abs(p.y)-${HALF}.)))-${RADIUS}.;
      float edge=smoothstep(39.,33.5,abs(rx));
      vec3 c=mix(diffuseColor.rgb*vec3(.6,.62,.42),g,smoothstep(-.3,.02,big));
      c=mix(c,diffuseColor.rgb*vec3(.4,.35,.29),edge);
      diffuseColor.rgb=c*(.8+big*.4);
    }`,
  }));
  grass.receiveShadow = true;
  scene.add(grass);

  // Tufts of real grass blades along both verges
  const blades = canvasTexture(256, 128, (g, w, h) => {
    for (let i = 0; i < 150; i++) {
      const x = random(18, w - 18), tall = random(0.35, 0.97) * h, lean = random(-20, 20);
      g.fillStyle = `hsl(${random(42, 78)} ${random(28, 46)}% ${random(24, 50)}%)`;
      g.beginPath(); g.moveTo(x - 2, h); g.quadraticCurveTo(x, h - tall * 0.6, x + lean, h - tall); g.quadraticCurveTo(x + 2, h - tall * 0.5, x + 2, h); g.fill();
    }
  });
  blades.wrapT = THREE.ClampToEdgeWrapping;
  const tuft = new Mesher();
  for (let i = 0; i < 3; i++) {
    const g = new THREE.PlaneGeometry(4.2, 1.7).translate(0, 0.8, 0), n = g.attributes.normal;
    for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0); // lit like the ground it grows from
    tuft.add('g', g, '#fff', at(0, 0, 0, 0, i * 1.05));
  }
  const tufts = [];
  for (let i = 0, n = phone ? 4200 : 11000; i < n; i++) {
    const m = frame(i / n * TOTAL, (random() < 0.5 ? 1 : -1) * (ROAD / 2 + 6 + random() ** 1.7 * 48), -0.4, random(0, 6)), k = random(0.6, 1.5);
    tufts.push(m.multiply(new THREE.Matrix4().makeScale(k, k * random(0.7, 1.3), k)));
  }
  const tuftGroup = scatter(tuft.geometry('g'), new THREE.MeshStandardMaterial({ map: blades, alphaTest: 0.25, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1 }), tufts, false, 40);
  tuftGroup.children.forEach(m => { m.receiveShadow = true; });
  scene.add(tuftGroup);

  // Hazy hills beyond the city
  const ridge = [];
  for (let i = 0; i < 96; i++) {
    const a = i / 96 * Math.PI * 2, tall = 60 + 70 * (Math.sin(a * 3 + 1) + 1) * 0.5 + 46 * Math.abs(Math.sin(a * 11)) + 16 * Math.sin(a * 29);
    ridge.push([[2150, -260], [2230, tall * 0.55], [2330, tall], [2500, -260]].map(([r, y]) => [Math.cos(a) * r * 0.8, y, Math.sin(a) * r * 1.12]));
  }
  const hills = loft([...ridge, ridge[0]]);
  scene.add(new THREE.Mesh(hills, new THREE.MeshStandardMaterial({ color: '#77705a', roughness: 1, side: THREE.DoubleSide })));

  // Guardrails
  const steel = new THREE.MeshStandardMaterial({ color: '#9da0a2', metalness: 0.85, roughness: 0.46, side: THREE.DoubleSide });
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

  buildRamps(scene);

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
  for (const t of [bark, barkN]) t.repeat.set(2, 1);
  const bend = t => new THREE.Vector3(2.6 * t * t, 31 * t, 0);
  const trunk = new Mesher();
  for (let i = 0; i < 9; i++) trunk.add('bark', tube(bend(i / 9).toArray(), bend((i + 1) / 9).toArray(), 0.86 - i * 0.045, 0.72 - i * 0.045, 8), '#a08d78');
  const leafMap = canvasTexture(256, 1024, (g, w, h) => {
    for (let y = 8; y < h - 30; y += 9) {
      const reach = w / 2 * Math.sin(Math.PI * (0.1 + 0.88 * y / h)) ** 0.6;
      for (const s of [1, -1]) {
        const x = w / 2 + s * reach * random(0.86, 1), end = y + 58 + random(-10, 10);
        g.fillStyle = `hsl(${random(64, 88)} ${random(26, 42)}% ${random(20, 38)}%)`;
        g.beginPath(); g.moveTo(w / 2, y - 5); g.quadraticCurveTo(w / 2 + s * reach * 0.5, y + 8, x, end); g.quadraticCurveTo(w / 2 + s * reach * 0.45, y + 24, w / 2, y + 7); g.fill();
      }
    }
    g.strokeStyle = '#8b8a52'; g.lineWidth = 8;
    g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
  });
  leafMap.wrapS = leafMap.wrapT = THREE.ClampToEdgeWrapping;
  const fronds = new Mesher(), top = bend(1);
  for (let i = 0; i < 26; i++) {
    const g = new THREE.PlaneGeometry(3.6, 13, 2, 7), p = g.attributes.position, lift = i % 3 * 0.32 - 0.1;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), t = 0.5 - p.getY(k) / 13; // 0 at the crown
      p.setXYZ(k, x, 7 * (lift + 0.35) * t - 10.5 * t * t - Math.abs(x) * 0.55, 12 * t);
    }
    g.computeVertexNormals();
    fronds.add('leaf', g, '#fff', at(top.x, top.y, top.z, 0, i * 2.4));
  }
  scene.add(scatter(trunk.geometry('bark'), new THREE.MeshStandardMaterial({ vertexColors: true, map: bark, normalMap: barkN, roughness: 0.95 }), palms, true));
  scene.add(scatter(fronds.geometry('leaf'), new THREE.MeshStandardMaterial({ map: leafMap, alphaTest: 0.25, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.8 }), palms, true));

  // Buildings: concrete and glass, with real reflections in the windows
  const towers = [['#a39a8c', '#2b3138', 4, 0.62], ['#6f757a', '#26323b', 8, 0.86], ['#8d6b58', '#2c2c30', 5, 0.5]].map(([wall, pane, cols, fill]) => {
    const n = 512, cell = n / cols, rows = 8, tall = n / rows;
    const paint = (base, glass, detail) => canvasTexture(n, n, g => {
      g.fillStyle = base; g.fillRect(0, 0, n, n);
      if (detail) {
        for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${random() < 0.5 ? '0,0,0' : '255,255,255'},${random(0, 0.05)})`; g.fillRect(random(0, n), random(0, n), random(2, 40), random(2, 90)); }
        for (let y = 0; y < rows; y++) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y * tall + tall - 3, n, 3); }
      }
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const w = cell * fill, h = tall * 0.62, left = x * cell + (cell - w) / 2, top = y * tall + tall * 0.18;
        if (detail) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(left - 3, top - 4, w + 6, h + 6); }
        g.fillStyle = detail && random() < 0.3 ? ['#6d675d', '#4b4a48', '#191c20'][random(0, 3) | 0] : glass; // blinds
        g.fillRect(left, top, w, h);
        if (detail) { g.fillStyle = 'rgba(210,205,195,.5)'; g.fillRect(left, top + h, w, 3); g.fillStyle = 'rgba(20,20,22,.8)'; g.fillRect(left + w / 2 - 1, top, 2, h); }
      }
    });
    const rough = paint('#00e000', '#0010c0', false); // green: roughness, blue: metalness
    rough.colorSpace = THREE.NoColorSpace;
    return new THREE.MeshStandardMaterial({ map: paint(wall, pane, true), roughnessMap: rough, metalnessMap: rough, roughness: 1, metalness: 0.75, vertexColors: true });
  });
  const city = new Mesher();
  for (let i = 0; i < 130; i++) {
    const kind = random(0, 3) | 0, far = random(), w = random(40, 90), h = (random() < 0.3 ? random(110, 210) : random(26, 90)) * (0.7 + far * 0.6), l = random(40, 90);
    const spot = frame(i * TOTAL / 130 + random(-25, 25), X + 130 + far * 480, 0, random(-0.2, 0.2)), shade = new THREE.Color().setScalar(random(0.62, 1));
    const block = (w, h, l, y) => {
      const g = box(w, h, l), uv = g.attributes.uv, n = g.attributes.normal;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, n.getY(k) ? 0.004 : uv.getX(k) * Math.max(1, Math.round(w / 40)), n.getY(k) ? 0.004 : uv.getY(k) * Math.max(1, Math.round(h / 80 * 2)) / 2 * 1.0);
      city.add('w' + kind, g, shade, spot.clone().multiply(at(0, y + h / 2 - 1, 0)));
    };
    block(w, h, l, 0);
    if (h > 80) block(w * 0.72, h * 0.22, l * 0.72, h - 2);
    for (let k = 0; k < 3; k++) city.add('roof', box(random(5, 12), random(3, 8), random(5, 12)), '#7f7b74', spot.clone().multiply(at(random(-0.3, 0.3) * w, h + (h > 80 ? h * 0.22 : 0) + 1, random(-0.3, 0.3) * l)));
  }
  towers.forEach((m, i) => { const o = new THREE.Mesh(city.geometry('w' + i), m); scene.add(o); });
  scene.add(new THREE.Mesh(city.geometry('roof'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));

  return {
    cheaper() { light.castShadow = false; },
    // Keep the shadow window over the rider, snapped so edges don't shimmer.
    follow(p) {
      light.target.position.set(Math.round(p.x / 4) * 4, 0, Math.round(p.z / 4) * 4);
      light.position.copy(light.target.position).addScaledVector(SUN, 220);
    },
  };
}

// Ramps: painted ply on a steel frame, following the road, with a flag each side to spot from afar.
function buildRamps(scene) {
  const ply = canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = '#a98a5f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${random() < 0.55 ? '58,38,20' : '222,196,150'},${random(0.03, 0.12)})`; g.fillRect(random(0, w), random(0, h), random(1, 3), random(20, 120)); }
    g.fillStyle = '#ece7dc';
    for (const y of [40, 296]) { g.beginPath(); g.moveTo(w * 0.2, y + 150); g.lineTo(w / 2, y + 40); g.lineTo(w * 0.8, y + 150); g.lineTo(w * 0.8, y + 100); g.lineTo(w / 2, y - 10); g.lineTo(w * 0.2, y + 100); g.fill(); }
    g.fillStyle = '#e8431f'; g.fillRect(0, 0, 18, h); g.fillRect(w - 18, 0, 18, h);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(16,14,13,${random(0.05, 0.2)})`; g.fillRect(w / 2 + random(-60, 40), 0, random(4, 22), h); } // tyre marks
    g.fillStyle = 'rgba(20,12,6,.55)'; for (const y of [0, 128, 256, 384]) { g.fillRect(0, y, w, 2); for (let x = 30; x < w; x += 48) g.fillRect(x, y + 6, 4, 4); }
  });
  const pos = [], uv = [], idx = [], m = new THREE.Matrix4(), v = new THREE.Vector3(), o = {}, steel = new Mesher();
  const flag = new THREE.PlaneGeometry(1.5, 5, 1, 5).translate(0.85, 0, 0);
  for (const r of RAMPS) {
    const k = r.kind, n = Math.ceil(k.whole / 0.75), first = pos.length / 3;
    const spot = (u, x, y) => { frame(r.d + u * 3, r.x + x, y, 0, m); return v.setFromMatrixPosition(m).toArray(); };
    const tall = u => profile(k, Math.min(u, k.whole - 1e-6), o).h * 3;
    for (let i = 0; i <= n; i++) {
      const u = i / n * k.whole;
      for (const x of [-RAMP_HALF, RAMP_HALF]) { pos.push(...spot(u, x, tall(u) + 0.03)); uv.push(x < 0 ? 0 : 1, u * 3 / 16); }
      if (i < n) { const a = first + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const bar = (a, b, w = 0.11, color = '#3c4146') => steel.add('steel', tube(a, b, w, w, 6), color);
    for (const x of [-RAMP_HALF + 0.12, RAMP_HALF - 0.12]) {
      let last = null;
      for (let i = 0, posts = Math.max(3, Math.round(k.whole / 2.2)); i <= posts; i++) {
        const u = i / posts * k.whole, y = tall(u) - 0.12, foot = spot(u, x, 0), head = spot(u, x, Math.max(0.05, y));
        if (y > 0.5) { bar(foot, head); if (x < 0) bar(head, spot(u, -x, y), 0.08); }
        if (last) { bar(last.head, head, 0.14, '#e8431f'); if (y > 0.9) bar(last.foot, head, 0.07); bar(last.foot, foot, 0.08); }
        last = { foot, head };
      }
    }
    for (const x of [-RAMP_HALF - 1, RAMP_HALF + 1]) {
      bar(spot(0, x, 0), spot(0, x, 8.4), 0.07, '#d8d5cd');
      steel.add('steel', flag, r.name === 'mega' ? '#f2c521' : '#e8431f', frame(r.d, r.x + x, 5.9));
    }
  }
  const deck = new THREE.BufferGeometry();
  deck.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  deck.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  deck.setIndex(idx);
  deck.computeVertexNormals();
  for (const mesh of [new THREE.Mesh(deck, new THREE.MeshStandardMaterial({ map: ply, roughness: 0.8, side: THREE.DoubleSide })), new THREE.Mesh(steel.geometry('steel'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide }))]) {
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

// A soft dark patch that grounds things where they meet the road.
let softMap;
export function groundShadow(width, length, strength = 0.75) {
  softMap ||= canvasTexture(128, 128, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    for (const [t, a] of [[0, 1], [0.45, 0.8], [0.75, 0.28], [1, 0]]) r.addColorStop(t, `rgba(0,0,0,${a})`);
    g.fillStyle = r; g.fillRect(0, 0, w, w);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, length).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softMap, transparent: true, opacity: strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.position.y = 0.04;
  m.renderOrder = 1;
  return m;
}

export function buildCar(kind, color) {
  const m = new Mesher(), suv = kind === 1, up = suv ? 1.22 : 1, W = suv ? 2.9 : 2.75, L = suv ? 7 : 6.8;
  // Body: rings from nose to tail. [z, half width, underside, shoulder, top, crown]
  const ring = (z, w, low, mid, top, crown) => {
    const half = [[0.55, low], [0.93, low + 0.06], [1, low + 0.38], [1.005, (low + mid) / 2], [1, mid], [0.95, top - 0.12], [0.86, top], [0.45, top + crown * 0.8]];
    return [...half.map(([a, y]) => [a * w, y, z]), [0, top + crown, z], ...half.reverse().map(([a, y]) => [-a * w, y, z])];
  };
  const k = (z, w, low, mid, top, crown) => ring(z / 6.8 * L, w * W, low * (suv ? 1.25 : 1), mid * up, top * up, crown);
  m.add('paint', loft([k(-6.8, 0.66, 1.0, 1.5, 1.75, 0.04), k(-6.72, 0.8, 0.8, 1.6, 1.95, 0.06), k(-6.45, 0.92, 0.66, 1.75, 2.15, 0.1), k(-5.8, 0.985, 0.6, 1.95, 2.38, 0.14), k(-4.6, 1, 0.6, 2.15, 2.62, 0.16), k(-2.9, 1, 0.6, 2.35, 2.92, 0.12),
    k(-1, 1, 0.6, 2.45, 2.98, 0.08), k(2, 1, 0.6, 2.5, 3.02, 0.08), k(4.6, 1, 0.62, 2.55, 3.08, 0.1), k(5.9, 0.98, 0.68, 2.55, 3.1, 0.08), k(6.5, 0.93, 0.8, 2.45, 2.98, 0.05), k(6.75, 0.84, 0.95, 2.2, 2.65, 0.02), k(6.8, 0.74, 1.1, 1.9, 2.3, 0.01)]), color);
  // Glasshouse, then the roof skin and pillars over it
  const cabin = (z, low, high, y0, y1) => { const h = [[1, y0], [0.985, y0 + (y1 - y0) * 0.35]].map(([a, y]) => [a * low, y]); h.push([high * 1.02, y1 - 0.14], [high * 0.93, y1]); return [...h.map(([x, y]) => [x, y, z]), [0, y1 + 0.07, z], ...h.reverse().map(([x, y]) => [-x, y, z])]; };
  const base = 2.95 * up, roof = suv ? 5.35 : 4.35, back = suv ? 6.3 : 5.1, end = suv ? 5.7 : 2.7;
  m.add('glass', loft([cabin(-2.95, 2.35, 2.2, base - 0.1, base), cabin(-1.9, 2.42, 2.1, base - 0.1, base + (roof - base) * 0.52), cabin(-0.75, 2.45, 1.95, base - 0.1, roof), cabin(1, 2.46, 1.97, base - 0.1, roof + 0.06), cabin(end, 2.42, 1.92, base - 0.1, roof), cabin((end + back) / 2, 2.36, 2.0, base - 0.1, base + (roof - base) * 0.55), cabin(back, 2.28, 2.1, base - 0.1, base)]), '#0d1114');
  const top = (z, w, y) => { const h = [[1, y - 0.2], [1.0, y - 0.06], [0.93, y + 0.04], [0.5, y + 0.09]]; return [...h.map(([a, b]) => [a * w, b, z]), [0, y + 0.11, z], ...h.reverse().map(([a, b]) => [-a * w, b, z])]; };
  m.add('paint', loft([top(-0.85, 1.93, roof - 0.03), top(0, 2.02, roof + 0.03), top(1.2, 2.02, roof + 0.06), top(end - 0.4, 1.98, roof + 0.02), top(end + 0.1, 1.9, roof - 0.05)]), color);
  for (const s of [1, -1]) {
    m.add('paint', tube([s * 2.32, base - 0.05, -2.85], [s * 1.97, roof - 0.05, -0.8], 0.09, 0.08, 6), color);
    m.add('paint', tube([s * 2.28, base - 0.05, back - 0.1], [s * 1.93, roof - 0.08, end], 0.2, 0.14, 6), color);
    m.add('dark', tube([s * 2.47, base - 0.05, 1.35], [s * 2.0, roof - 0.05, 1.2], 0.09, 0.08, 6), '#0c0d0e');
    m.add('paint', loft([[-1.75, 0.09, 0.12], [-1.6, 0.17, 0.2], [-1.35, 0.17, 0.2], [-1.25, 0.12, 0.14]].map(([z, a, b]) => Array.from({ length: 10 }, (_, i) => [s * (W + 0.2) + Math.cos(i / 10 * 6.283) * a * 1.5, base + 0.18 + Math.sin(i / 10 * 6.283) * b, z]))), color);
    // Door gaps, sill and handles
    for (const z of [-1.9, 1.35, suv ? 4.2 : 3.6]) m.add('dark', box(0.02, 1.65 * up, 0.035), '#0a0a0b', at(s * (W + 0.008), 1.85 * up, z));
    for (const z of [0.8, 3.1]) m.add('dark', box(0.05, 0.09, 0.42), '#a5a8ab', at(s * (W + 0.02), 2.35 * up, z));
    m.add('dark', box(0.12, 0.26, 7), '#111213', at(s * (W - 0.04), 0.74 * (suv ? 1.25 : 1), 0));
    // Lights
    m.add('lens', loft([[-L - 0.0, 0.5, 0.16], [-L + 0.3, 0.72, 0.22], [-L + 0.85, 0.6, 0.18]].map(([z, a, b], i) => Array.from({ length: 12 }, (_, q) => [s * (W * 0.7 + i * 0.16) + Math.cos(q / 12 * 6.283) * a, 1.78 * up + i * 0.1 + Math.sin(q / 12 * 6.283) * b, z]))), '#dfe4e8');
    m.add('glow', box(0.62, 0.06, 0.05), '#fff6e0', at(s * W * 0.66, 1.7 * up, -L - 0.03, 0, s * -0.2));
    m.add('tail', box(1.25, 0.42, 0.3), '#7d0a0a', at(s * W * 0.68, 2.35 * up, L - 0.16, -0.1, s * 0.22));
    m.add('glow', box(1.05, 0.07, 0.05), '#ff2214', at(s * W * 0.67, 2.42 * up, L + 0.05, -0.1, s * 0.22));
    for (const z of [-L + 2.5, L - 2.6]) {
      // Arch, tyre, alloy with spokes
      m.add('dark', tube([s * (W - 0.6), 1.05, z], [s * (W + 0.012), 1.05, z], 1.24, 1.24, 28), '#060607');
      m.add('dark', new THREE.TorusGeometry(0.8, 0.26, 12, 28).scale(1, 1, 1.35).rotateY(Math.PI / 2), '#151516', at(s * (W - 0.26), 1.04, z));
      m.add('alloy', new THREE.TorusGeometry(0.66, 0.045, 6, 28).rotateY(Math.PI / 2), '#b9bcc0', at(s * (W + 0.02), 1.04, z));
      for (let i = 0; i < 10; i++) { const a = Math.floor(i / 2) * 1.2566 + (i % 2 ? 0.16 : -0.16); m.add('alloy', tube([s * (W + 0.03), 1.04, z], [s * (W + 0.01), 1.04 + Math.cos(a) * 0.66, z + Math.sin(a) * 0.66], 0.06, 0.05, 5), '#a9acb0'); }
      m.add('dark', tube([s * (W - 0.05), 1.04, z], [s * (W - 0.03), 1.04, z], 0.62, 0.62, 20), '#1c1d1f');
    }
  }
  m.add('dark', box(W * 1.05, 0.42, 0.12), '#0b0c0d', at(0, 1.18 * up, -L + 0.02)).add('dark', box(W * 0.8, 0.2, 0.1), '#0b0c0d', at(0, 1.72 * up, -L - 0.02)).add('dark', box(W * 1.5, 0.4, 0.2), '#101112', at(0, 1.05 * up, L - 0.05));
  m.add('dark', box(1.55, 0.4, 0.05), '#d8d5cb', at(0, 1.85 * up, L + 0.06)).add('dark', box(1.35, 0.06, 0.06), '#20304a', at(0, 1.85 * up, L + 0.07));
  const group = m.group(carMaterials ||= {
    paint: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.75 }),
    dark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }),
    alloy: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.9 }),
    lens: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.5, clearcoat: 1 }),
    tail: new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.1, clearcoat: 1 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  });
  group.add(groundShadow(W * 3, L * 2.5, 0.85));
  return group;
}
let carMaterials;
