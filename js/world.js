// Sky, sun, road, barriers, palms, street lights, skyline.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Mesher, at, box, tube, loft } from './mesher.js';
import { TOTAL, ROAD, HALF, RADIUS, frame } from './track.js';
import { RAMPS, RAMP_HALF, profile } from './ramps.js';
import * as country from './land.js';
import { night, dash, lit, LAMP, LAMPLIGHT, Glows } from './night.js';

// Compass bearing (radians right of the first straight) and height of the sun.
const BEARING = 1.72, HEIGHT = 0.24, MOON = 0.34; // and how high the light is at night, when it keeps ahead of the rider
const SKY_SUN = 0.5999, SKY_PEAK = '8.'; // where the sun is in assets/sky.jpg, and its brightest value
const FOG = new THREE.Color().setRGB(0.5, 0.47, 0.4), DARK = new THREE.Color().setRGB(0.03, 0.032, 0.036);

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

// The sky: a photograph by day, and at night the silver light of the main menu. It is the backdrop, and the light
// that falls on everything. Gives back a function that hangs up the right one.
const SILVER = `
  // A sheet of light with one crisp edge, fading away above it.
  float sheet(float y,float soft){ return y>0.?exp(-y*soft)*.7+exp(-y*70.)*.5:exp(y*170.); }
  float bend(float x){ return .5+.5*x/sqrt(1.+x*x); } // 0 on the left, 1 on the right, smooth between
  vec3 silver(vec3 d){
    float a=mod(atan(d.x,-d.z)-face+3.14159265,6.2831853)-3.14159265, e=asin(clamp(d.y,-1.,1.)), ahead=.5+.5*cos(a), glow=pow(ahead,9.);
    float c=.004+.03*exp(-max(e,0.)*7.)+(glow*.72+.02)*exp(-abs(e)*(16.-8.*glow));
    c+=sheet(e-.015-.34*bend((a-.42)*4.2),7.)*.3*exp(-pow(a-.3,2.)*2.6);
    c+=sheet(e-.05-.56*bend((a-.02)*2.9),5.)*.12*exp(-pow(a-.1,2.)*1.5);
    c+=sheet(e-.3-.55*bend((a+.2)*2.4),4.)*.05*exp(-pow(a-.1,2.)*.9);
    c+=sheet(e-.02-.2*bend((a+.95)*4.),9.)*.09*exp(-pow(a+.75,2.)*3.);
    c+=sheet(e-.06-.3*bend((abs(a)-2.3)*3.),7.)*.05*exp(-pow(abs(a)-2.3,2.)*2.); // and behind him
    // For the reflections only: a long soft light overhead, as in the garage.
    c+=box*(.5*smoothstep(.5,.95,d.y)+.015);
    if(d.y<0.) c=mix(c,.008,smoothstep(0.,-.1,d.y));
    return vec3(.94,.97,1.)*c;
  }`;
function sky(renderer, scene, map) {
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  map.wrapT = THREE.ClampToEdgeWrapping;
  const face = { value: 0 }, box = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, turn: { value: SKY_SUN - BEARING / (Math.PI * 2) }, haze: { value: FOG }, night, face, box },
    vertexShader: 'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec3 dir; uniform sampler2D map; uniform float turn, night, face, box; uniform vec3 haze;${SILVER}
      vec3 day(vec3 d){
        float up=asin(clamp(d.y,-1.,1.))/1.5707963;
        vec2 uv=vec2(fract(atan(d.x,-d.z)/6.2831853+turn),clamp(up,.001,.999));
        vec3 c=pow(texture2D(map,uv).rgb,vec3(2.4))*${SKY_PEAK};
        c=mix(haze,c,smoothstep(-.005,.05,up)*.6+.4);
        return d.y<0.?mix(haze,vec3(.13,.11,.085),smoothstep(0.,-.12,d.y)):c;
      }
      void main(){
        vec3 d=normalize(dir);
        gl_FragColor=vec4(night>.5?silver(d):day(d),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb+=night*(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.; // so dark skies don't show steps
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: false,
  });
  const ball = new THREE.SphereGeometry(50, 48, 32), dome = new THREE.Mesh(ball, material), stage = new THREE.Scene(), air = [];
  stage.add(new THREE.Mesh(ball, material));
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.onBeforeRender = (r, sc, camera) => { dome.position.copy(camera.position); dome.updateMatrixWorld(); dome.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, dome.matrixWorld); };
  scene.add(dome);
  return {
    hang() {
      const k = night.value;
      if (!air[k]) {
        const pmrem = new THREE.PMREMGenerator(renderer), was = face.value;
        face.value = 0; box.value = 1;
        air[k] = pmrem.fromScene(stage, 0, 0.1, 100).texture;
        face.value = was; box.value = 0;
        pmrem.dispose();
      }
      scene.environment = air[k];
    },
    // Turns the light at night to a compass bearing.
    turn(bearing) { face.value = bearing; scene.environmentRotation.y = night.value ? -bearing : 0; },
  };
}
// Adds code after a stage of a standard material's fragment shader.
function patch(material, uniforms, head, after, dirt = false) {
  material.customProgramCacheKey = () => head + Object.values(after).join() + dirt;
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = 'varying vec3 vSpot;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot=(modelMatrix*vec4(position,1.)).xyz;');
    if (dirt) shader.vertexShader = 'attribute float dirt;varying float vDirt;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvDirt=dirt;');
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

export async function buildWorld(renderer, scene, phone, mirror) {
  const [skyMap, asphalt, asphaltN, straw, strawN, green, bark, barkN] = await Promise.all(
    [['sky'], ['asphalt', 1], ['asphalt-n'], ['grass', 1], ['grass-n'], ['green', 1], ['bark', 1], ['bark-n']].map(([n, c]) => photo(n, c, phone)));
  const air = sky(renderer, scene, skyMap);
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
  const road = patch(new THREE.MeshStandardMaterial({ map: asphalt, normalMap: asphaltN, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.86 }), { night, mirror: { value: mirror.target.texture }, lay: { value: mirror.lay }, mirrored: { value: mirror.at } }, `${LAMPLIGHT}
    uniform sampler2D mirror; uniform mat4 lay; uniform vec3 mirrored;
    float band(float x,float at,float half_,float soft){return 1.-smoothstep(half_-soft,half_+soft,abs(x-at));}
    float paintAmount=0., wet=0.;`, {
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
      // At night it has been raining: dark and shiny, more so where the water stands.
      wet=night*(.55+.45*smoothstep(.34,.12,broad.r+texture2D(map,m/37.).r*.35-.06))*(1.-.6*paintAmount);
      c=mix(c,vec3(mix(dot(c,vec3(.3,.59,.11)),.055,.45*(1.-paintAmount)))*mix(.42,1.,paintAmount),night);
      diffuseColor.rgb=c;
    }`,
    roughnessmap_fragment: 'roughnessFactor=mix(mix(roughnessFactor-.16*(1.-smoothstep(.02,.12,diffuseColor.r)),.6,paintAmount),.17,wet);',
    normal_fragment_maps: 'normal=normalize(mix(normal,nonPerturbedNormal,wet*.92));',
    emissivemap_fragment: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(.94,.97,1.)*5.5*lamplight(vSpot,1.);',
    lights_fragment_end: `reflectedLight.directSpecular*=1.-.72*night;
      if(night>.5){ // the bike and rider in the wet road
        vec4 q=lay*vec4(vSpot,1.); vec2 at=q.xy/q.w; float close=1.-smoothstep(9.,15.,distance(vSpot,mirrored));
        if(close>0.){
          vec4 t=vec4(0.); float grit=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
          for(int i=0;i<9;i++){ float k=(float(i)+grit)/9.-.5; t+=texture2D(mirror,at+vec2((fract(grit*7.+float(i)*.618)-.5)*.012,k*.08)); }
          t*=close*(.3+.7*wet)/9.;
          reflectedLight.indirectSpecular=reflectedLight.indirectSpecular*(1.-t.a*.92)+min(t.rgb,.12)*.3; reflectedLight.directSpecular*=1.-t.a*.92;
        }
      }`,
  });
  const strip = sweep([[-wide / 2, 0], [wide / 2, 0]], 9, road, 1);
  strip.children.forEach(m => { m.renderOrder = -5; }); // first of all, for the reflections (night.js)
  scene.add(strip);

  // Ground: dry and green grass mixed by large soft patches, bare earth beside the road.
  const land = new THREE.PlaneGeometry(6400, 8400, 16, 20).rotateX(-Math.PI / 2).translate(0, -0.35, 0);
  for (const t of [straw, strawN]) t.repeat.set(6400 / 17, 8400 / 17);
  // dirt: the hills of the open world, where a trail of bare earth is painted on. The flat ground makes room for them.
  const cleared = { value: -9999 }, gleam = { value: new THREE.Vector3(0, -9999, 0) };
  const turf = dirt => patch(new THREE.MeshStandardMaterial({ map: straw, normalMap: strawN, roughness: 1, envMapIntensity: 0.8, ...(!dirt && { polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 12 }) }), { green: { value: green }, wide: cleared, night, gleam }, `${LAMPLIGHT}uniform sampler2D green;uniform vec3 gleam;${dirt ? 'varying float vDirt;' : 'uniform float wide;'}`, {
    map_fragment: `{
      vec2 p=vSpot.xz;
      float big=texture2D(map,p/410.).r+texture2D(map,p.yx/133.).r-.95;
      vec3 g=texture2D(green,p/13.).rgb*vec3(.5,.74,.42);
      float rx=length(vec2(p.x,max(0.,abs(p.y)-${HALF}.)))-${RADIUS}.;
      float edge=smoothstep(39.,33.5,abs(rx));
      ${dirt ? '' : 'if(rx<wide)discard;'}
      vec3 c=mix(diffuseColor.rgb*vec3(.6,.62,.42),g,smoothstep(-.3,.02,big));
      c=mix(c,diffuseColor.rgb*vec3(.4,.35,.29),edge);
      float worn=0.;
      ${dirt ? 'worn=smoothstep(.25,.75,vDirt+(diffuseColor.g-.35)*.9); c=mix(c,(diffuseColor.rgb*.45+vec3(.13,.1,.07))*vec3(1.,.8,.6)*(.75+.35*vDirt),worn);' : ''}
      c*=.8+big*.4;
      diffuseColor.rgb=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*mix(.44,1.5,worn),night*.93); // at night the trail is the paler part
    }`,
    emissivemap_fragment: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(.94,.97,1.)*3.*lamplight(vSpot,1.);
      ${dirt ? 'vec3 off=vSpot-gleam; totalEmissiveRadiance+=night*diffuseColor.rgb*7./(1.+dot(off,off)*.012);' : ''} // the light he is riding to
      #if NUM_DIR_LIGHTS>0
      { // silver where the light comes over it
        float side=1.-abs(dot(nonPerturbedNormal,normalize(vViewPosition))), over=max(0.,-dot(normalize(vViewPosition),directionalLights[0].direction));
        totalEmissiveRadiance+=night*vec3(.94,.97,1.)*pow(side,5.)*(.35+diffuseColor.g*7.)*.055*over*over*over;
      }
      #endif`,
  }, dirt);
  const grass = new THREE.Mesh(land, turf(false));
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
  const straws = new THREE.MeshStandardMaterial({ map: blades, alphaTest: 0.25, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1 });
  // And the same from behind: three.js would turn the light round on the back of a blade, and make it black.
  straws.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); };
  const blade = [tuft.geometry('g'), lit(straws, 1, 0, 0.3)];
  const tuftGroup = scatter(...blade, tufts, false, 40);
  tuftGroup.children.forEach(m => { m.receiveShadow = true; });
  scene.add(tuftGroup);

  // Hazy hills beyond the city
  const ridge = [];
  for (let i = 0; i < 96; i++) {
    const a = i / 96 * Math.PI * 2, tall = 60 + 70 * (Math.sin(a * 3 + 1) + 1) * 0.5 + 46 * Math.abs(Math.sin(a * 11)) + 16 * Math.sin(a * 29);
    ridge.push([[2150, -260], [2230, tall * 0.55], [2330, tall], [2500, -260]].map(([r, y]) => [Math.cos(a) * r * 0.8, y, Math.sin(a) * r * 1.12]));
  }
  const hills = loft([...ridge, ridge[0]]);
  scene.add(new THREE.Mesh(hills, lit(new THREE.MeshStandardMaterial({ color: '#77705a', roughness: 1, side: THREE.DoubleSide }), 0.8)));

  // Guardrails
  const steel = lit(new THREE.MeshStandardMaterial({ color: '#9da0a2', metalness: 0.85, roughness: 0.46, side: THREE.DoubleSide }));
  const beam = [[0, 1.5], [0.22, 1.68], [0.22, 1.86], [0, 2.05], [0.22, 2.24], [0.22, 2.42], [0, 2.6]];
  const X = ROAD / 2 + 5;
  const lamps = [], palms = [], inner = []; // the rail on the inside goes away in the open world
  const post = [box(0.3, 3, 0.45), lit(new THREE.MeshStandardMaterial({ color: '#6d6468', roughness: 0.8 }), 0.8)];
  for (const s of [1, -1]) {
    const rail = sweep(beam.map(([x, y]) => [s * (X - x), y]), 12, steel, 20), posts = [];
    rail.children.forEach(m => { m.castShadow = true; });
    for (let d = 0; d < TOTAL; d += 14) posts.push(frame(d, s * (X + 0.25), 1.1));
    const stand = scatter(...post, posts, false);
    scene.add(rail, stand);
    if (s < 0) inner.push(rail, stand);
  }

  scene.add(buildRamps(RAMPS, (r, u, x, y, m) => frame(r.d + u * 3, r.x + x, y, 0, m)));

  // Street lights
  const glows = new Glows(scene, Math.ceil(TOTAL / LAMP.every) + 1), bulb = new THREE.MeshBasicMaterial();
  for (let d = LAMP.first; d < TOTAL + LAMP.first - 1; d += LAMP.every) {
    lamps.push(frame(d, X + 2.5));
    glows.add(...new THREE.Vector3().setFromMatrixPosition(frame(d, LAMP.x, LAMP.y)).toArray(), 0, 0, 0, 0.5, 0.52, 0.56, 19);
  }
  const pole = new Mesher();
  pole.add('metal', tube([0, 0, 0], [0, 25, 0], 0.32, 0.18, 8), '#55525a').add('metal', tube([0, 25, 0], [-9, 26.4, 0], 0.16, 0.12, 6), '#55525a').add('metal', box(2.6, 0.25, 0.8), '#55525a', at(-9.6, 26.45, 0));
  scene.add(scatter(pole.geometry('metal'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.5 }), lamps, true));
  scene.add(scatter(box(2.1, 0.08, 0.6).translate(-9.6, 26.3, 0), bulb, lamps, false));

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
  const palm = [[trunk.geometry('bark'), lit(new THREE.MeshStandardMaterial({ vertexColors: true, map: bark, normalMap: barkN, roughness: 0.95 }), 0.8)],
    [fronds.geometry('leaf'), lit(new THREE.MeshStandardMaterial({ map: leafMap, alphaTest: 0.25, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.8 }), 0.8)]];
  for (const [g, m] of palm) scene.add(scatter(g, m, palms, true));

  // Buildings: concrete and glass, with real reflections in the windows
  let flip = 5; // its own dice, so that the rest of the scenery stays where it was
  const dice = () => (flip = flip * 16807 % 2147483647) / 2147483647;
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
    const lights = canvasTexture(n, n, g => {
      g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (dice() < 0.34) {
        const w = cell * fill, on = 30 + dice() ** 2 * 225 | 0, left = x * cell + (cell - w) / 2, top = y * tall + tall * 0.18, high = tall * 0.62, shade = g.createLinearGradient(0, top, 0, top + high);
        shade.addColorStop(0, `rgb(${on},${on},${on})`); shade.addColorStop(1, `rgb(${on * 0.45 | 0},${on * 0.45 | 0},${on * 0.45 | 0})`);
        g.fillStyle = shade; g.fillRect(left, top, w, high);
        g.fillStyle = '#000'; g.fillRect(left + w / 2 - 1.5, top, 3, high); // the bar between the panes
        g.fillRect(dice() < 0.5 ? left : left + w / 2, top, w / 2, high * dice()); // and a blind, part way down one of them
      }
    });
    return lit(new THREE.MeshStandardMaterial({ emissiveMap: lights, emissive: '#eef3ff', map: paint(wall, pane, true), roughnessMap: rough, metalnessMap: rough, roughness: 1, metalness: 0.75, vertexColors: true }), 0.85);
  });
  const city = new Mesher();
  for (let i = 0; i < 130; i++) {
    const kind = random(0, 3) | 0, far = random(), w = random(40, 90), h = (random() < 0.3 ? random(110, 210) : random(26, 90)) * (0.7 + far * 0.6), l = random(40, 90);
    const spot = frame(i * TOTAL / 130 + random(-25, 25), X + 130 + far * 480, 0, random(-0.2, 0.2)), shade = new THREE.Color().setScalar(random(0.62, 1));
    const block = (w, h, l, y) => {
      const g = box(w, h, l), uv = g.attributes.uv, n = g.attributes.normal, cols = [4, 8, 5][kind], [right, up] = [dice() * cols | 0, dice() * 8 | 0]; // so no two show the same windows lit
      for (let k = 0; k < uv.count; k++) uv.setXY(k, n.getY(k) ? 0.004 : uv.getX(k) * Math.max(1, Math.round(w / 40)) + right / cols, n.getY(k) ? 0.004 : uv.getY(k) * Math.max(1, Math.round(h / 80 * 2)) / 2 + up / 8);
      city.add('w' + kind, g, shade, spot.clone().multiply(at(0, y + h / 2 - 1, 0)));
    };
    block(w, h, l, 0);
    if (h > 80) block(w * 0.72, h * 0.22, l * 0.72, h - 2);
    for (let k = 0; k < 3; k++) city.add('roof', box(random(5, 12), random(3, 8), random(5, 12)), '#7f7b74', spot.clone().multiply(at(random(-0.3, 0.3) * w, h + (h > 80 ? h * 0.22 : 0) + 1, random(-0.3, 0.3) * l)));
  }
  towers.forEach((m, i) => { const o = new THREE.Mesh(city.geometry('w' + i), m); scene.add(o); });
  scene.add(new THREE.Mesh(city.geometry('roof'), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));

  // The open world: built the first time someone rides there.
  let wild = null, beacon = null;
  const fields = [];
  function build() {
    wild = new THREE.Group();
    const { grid, dirt } = country.survey(), { CELL, NX, NZ, X0, Z0, DROP } = country, soil = turf(true), ROWS = 48;
    const h = (i, j) => grid[Math.min(NZ - 1, Math.max(0, j)) * NX + Math.min(NX - 1, Math.max(0, i))];
    for (let from = 0; from < NZ - 1; from += ROWS) {
      const rows = Math.min(ROWS, NZ - 1 - from), pos = [], nor = [], uv = [], bare = [], n = new THREE.Vector3();
      for (let j = from; j <= from + rows; j++) for (let i = 0; i < NX; i++) {
        const x = X0 + i * CELL, z = Z0 + j * CELL;
        pos.push(x, h(i, j) - DROP + 0.03, z);
        n.set(h(i - 1, j) - h(i + 1, j), 2 * CELL, h(i, j - 1) - h(i, j + 1)).normalize();
        nor.push(n.x, n.y, n.z);
        uv.push(x / 6400 + 0.5, 0.5 - z / 8400);
        bare.push(dirt[j * NX + i]);
      }
      // The same points joined up twice: every one of them, and every other one for when it is far off.
      const points = [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['dirt', bare, 1]].map(([k, list, size]) => [k, new THREE.Float32BufferAttribute(list, size)]);
      const [fine, rough] = [1, 2].map(step => {
        const g = new THREE.BufferGeometry(), idx = [];
        for (let j = 0; j < rows; j += step) for (let i = 0; i < NX - 1; i += step) {
          const x = X0 + (i + step / 2) * CELL, z = Z0 + (from + j + step / 2) * CELL, a = j * NX + i, b = a + step * NX;
          if (Math.hypot(x, Math.max(0, Math.abs(z) - HALF)) - RADIUS < -39) idx.push(a, b, a + step, a + step, b, b + step);
        }
        for (const [k, list] of points) g.setAttribute(k, list);
        g.setIndex(idx);
        return g;
      });
      if (!fine.index.count) continue;
      const mesh = new THREE.Mesh(fine, soil);
      mesh.receiveShadow = true;
      wild.add(mesh);
      fields.push({ mesh, fine, rough, z: Z0 + (from + rows / 2) * CELL });
    }
    wild.add(buildRamps(country.JUMPS, (r, u, x, y, m) => m.makeRotationY(r.yaw).setPosition(r.x + x * r.cos - u * 3 * r.sin, y - DROP, r.z - x * r.sin - u * 3 * r.cos)));
    const ordered = list => [...list].sort((a, b) => a.z - b.z); // so each batch covers one area, and can be left out when it is out of sight
    const stand = (o, y, k) => new THREE.Matrix4().makeRotationY(o.turn).scale(new THREE.Vector3(k, k, k)).setPosition(o.x, country.height(o.x, o.z) + y, o.z);
    for (const [g, m] of palm) wild.add(scatter(g, m, ordered(country.PALMS).map(o => stand(o, -0.25, o.size)), true, 12));
    // Boulders: a ball cut by a dozen flat planes, then roughened.
    const ball = new THREE.IcosahedronGeometry(1, 5);
    ball.deleteAttribute('normal'); ball.deleteAttribute('uv');
    const rock = mergeVertices(ball), p = rock.attributes.position, v = new THREE.Vector3();
    const cuts = Array.from({ length: 15 }, () => [new THREE.Vector3(random(-1, 1), random(-0.5, 1), random(-1, 1)).normalize(), random(0.7, 0.98)]);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      let far = 1.12;
      for (const [n, away] of cuts) if (v.dot(n) > 0.2) far = Math.min(far, away / v.dot(n));
      v.multiplyScalar(far + 0.018 * Math.sin(v.x * 11 + v.y * 5) * Math.sin(v.z * 13 - v.y * 7));
      p.setXYZ(i, v.x * 1.12, v.y * 0.92 + 0.2, v.z);
    }
    rock.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.count * 2), 2));
    rock.computeVertexNormals();
    // The grain is laid on from three sides, so it never smears round a corner.
    const grain = patch(new THREE.MeshStandardMaterial({ color: '#d2cdc6', roughness: 0.96, map: asphalt }), {}, '', {
      map_fragment: `{
        vec3 n=pow(abs(normalize(cross(dFdx(vSpot),dFdy(vSpot)))),vec3(4.)); n/=n.x+n.y+n.z;
        vec3 c=texture2D(map,vSpot.zy*.6).rgb*n.x+texture2D(map,vSpot.xz*.6).rgb*n.y+texture2D(map,vSpot.xy*.6).rgb*n.z;
        diffuseColor.rgb=diffuse*c*(.75+texture2D(map,vSpot.xz*.11+vSpot.y*.07).g);
      }`,
    });
    const stone = scatter(rock, grain, ordered(country.ROCKS).map((o, i) => stand(o, 0, o.size).scale(new THREE.Vector3(1, 0.78 + (i * 7 % 5) * 0.09, 1))), true, 6);
    wild.add(stone);
    const more = [];
    for (let i = 0, tries = 0, n = phone ? 2600 : 7000; i < n && tries < n * 3; tries++) {
      const x = random(-255, 255), z = random(-1750, 1750);
      if (Math.hypot(x, Math.max(0, Math.abs(z) - HALF)) - RADIUS > -44 || dirt[Math.round((z - Z0) / CELL) * NX + Math.round((x - X0) / CELL)] > 0.25) continue;
      const k = random(0.6, 1.6);
      more.push(new THREE.Matrix4().makeRotationY(random(0, 6)).scale(new THREE.Vector3(k, k * random(0.7, 1.2), k)).setPosition(x, country.height(x, z) - 0.05, z));
      i++;
    }
    more.sort((a, b) => a.elements[14] - b.elements[14]);
    const clumps = scatter(...blade, more, false, 24);
    clumps.children.forEach(m => { m.receiveShadow = true; });
    wild.add(clumps);

    // The light to ride to: a beam to see from afar, and something turning at the foot of it.
    beacon = new THREE.Group();
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 170, 28, 1, true).translate(0, 85, 0), new THREE.ShaderMaterial({
      uniforms: { night }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying float up,edge;void main(){up=uv.y;vec3 n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);edge=abs(dot(n,normalize(m.xyz*vec3(1.,0.,1.))));gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying float up,edge;uniform float night;void main(){gl_FragColor=vec4(mix(vec3(1.,.36,.05),vec3(1.),night),pow(1.-up,1.6)*(.03+.62*edge*edge)*(1.15-.15*night));}',
    }));
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.7), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.4 }));
    gem.position.y = 5;
    beacon.add(glow, gem);
    beacon.gem = gem;
    tint();
    wild.add(beacon);
    scene.add(wild);
  }
  const prepare = () => { if (!wild) { build(); wild.visible = false; } return wild; };
  const open = on => {
    if (on) prepare();
    if (wild) wild.visible = on;
    inner.forEach(g => { g.visible = !on; });
    cleared.value = on ? -47 : -9999;
  };
  const tint = () => { if (beacon) for (const k of ['color', 'emissive']) beacon.gem.material[k].set(night.value ? '#fff' : '#ff8a2b'); };
  let bearing = 0;
  return {
    light, open, prepare,
    // Night or day: the sky, the light, the mist, and everything that glows.
    dark(on) {
      night.value = on ? 1 : 0;
      air.hang();
      scene.fog.color.copy(on ? DARK : FOG);
      scene.fog.near = on ? 60 : 90; scene.fog.far = on ? 1900 : 2100;
      light.color.set(on ? '#e9f0ff' : '#ffc78c');
      light.intensity = on ? 2.2 : 4.6;
      bulb.color.set(on ? '#ffffff' : '#ffe2b0').multiplyScalar(on ? 3 : 1);
      towers.forEach(m => { m.emissiveIntensity = on ? 0.5 : 0; });
      glows.done();
      tint();
    },
    // Draws everything in the open world once, wherever it is, so the graphics chip has it all ready.
    rehearse(draw) {
      const was = prepare().visible, all = [];
      wild.traverse(o => { if (o.isMesh && o.frustumCulled) all.push(o); });
      open(true);
      all.forEach(o => { o.frustumCulled = false; });
      draw();
      all.forEach(o => { o.frustumCulled = true; });
      open(was);
    },
    beacon(x, y, z, clock) {
      const eye = light.target.position.z;
      for (const f of fields) f.mesh.geometry = Math.abs(f.z - eye) < 340 ? f.fine : f.rough;
      beacon.position.set(x, y, z);
      gleam.value.set(x, y, z);
      beacon.gem.rotation.y = clock * 1.8;
      beacon.gem.position.y = 5 + Math.sin(clock * 2.4) * 0.5;
    },
    cheaper() { light.castShadow = false; },
    // Keep the shadow window over the rider, snapped so edges don't shimmer. By day the sun stays where it is.
    // At night the light is always ahead: down the road he is on (yaw), and in the open it drifts round after him (dt).
    follow(p, yaw, dt, side = 0) {
      const off = ((0.1 - yaw - bearing + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI, much = Math.min(1, Math.max(0, (Math.abs(off) - 0.45) / 0.8));
      bearing = !night.value ? BEARING : dt === undefined ? 0.1 - yaw : bearing + Math.sign(off) * Math.min(Math.abs(off), 0.3 * much * dt);
      const h = night.value ? MOON : HEIGHT, to = night.value ? bearing - side : BEARING;
      air.turn(to);
      light.target.position.set(Math.round(p.x / 4) * 4, Math.round(Math.max(0, p.y) / 4) * 4, Math.round(p.z / 4) * 4);
      light.position.set(Math.sin(to) * Math.cos(h), Math.sin(h), -Math.cos(to) * Math.cos(h)).multiplyScalar(220).add(light.target.position);
    },
  };
}

// Ramps: painted ply on a steel frame, with lights running up the arrows, and a banner each side to spot from afar: red, or yellow at the biggest.
// where(ramp, metres along, units across, height, matrix) puts a part in its place.
let ply, marks;
const RED = '#e8431f', arrows = (g, w, h, color, edge) => {
  g.fillStyle = color;
  for (const y of [40, 296]) { g.beginPath(); g.moveTo(w * 0.2, y + 150); g.lineTo(w / 2, y + 40); g.lineTo(w * 0.8, y + 150); g.lineTo(w * 0.8, y + 100); g.lineTo(w / 2, y - 10); g.lineTo(w * 0.2, y + 100); g.fill(); }
  g.fillStyle = edge; g.fillRect(0, 0, 18, h); g.fillRect(w - 18, 0, 18, h);
};
function buildRamps(list, where) {
  ply ||= canvasTexture(768, 512, (g, w, h) => { // side by side: the deck, the red banner and the yellow one
    w /= 3;
    g.fillStyle = '#a98a5f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${random() < 0.55 ? '58,38,20' : '222,196,150'},${random(0.03, 0.12)})`; g.fillRect(random(0, w), random(0, h), random(1, 3), random(20, 120)); }
    arrows(g, w, h, '#ece7dc', RED);
    for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(16,14,13,${random(0.05, 0.2)})`; g.fillRect(w / 2 + random(-60, 40), 0, random(4, 22), h); } // tyre marks
    g.fillStyle = 'rgba(20,12,6,.55)'; for (const y of [0, 128, 256, 384]) { g.fillRect(0, y, w, 2); for (let x = 30; x < w; x += 48) g.fillRect(x, y + 6, 4, 4); }
    for (const [cloth, arrow] of [[RED, '#fff'], ['#f2c521', RED]]) { g.translate(w, 0); g.fillStyle = cloth; g.fillRect(0, 0, w, h); arrows(g, w, h, arrow, RED); }
  });
  marks ||= canvasTexture(256, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); arrows(g, w, h, '#ffc27a', '#ff6a3a'); }, [3, 1]);
  const pos = [], uv = [], idx = [], m = new THREE.Matrix4(), v = new THREE.Vector3(), o = {}, steel = new Mesher();
  for (const r of list) {
    const k = r.kind, n = Math.ceil(k.whole / 0.75), first = pos.length / 3;
    const spot = (u, x, y) => { where(r, u, x, y, m); return v.setFromMatrixPosition(m).toArray(); };
    const tall = u => profile(k, Math.min(u, k.whole - 1e-6), o).h * 3;
    for (let i = 0; i <= n; i++) {
      const u = i / n * k.whole;
      for (const x of [-RAMP_HALF, RAMP_HALF]) { pos.push(...spot(u, x, tall(u) + 0.03)); uv.push(x < 0 ? 0 : 1 / 3, u * 3 / 16); }
      if (i < n) { const a = first + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const bar = (a, b, w = 0.11, color = '#3c4146') => steel.add('steel', tube(a, b, w, w, 6), color);
    for (const x of [-RAMP_HALF + 0.12, RAMP_HALF - 0.12]) {
      let last = null;
      for (let i = 0, posts = Math.max(3, Math.round(k.whole / 2.2)); i <= posts; i++) {
        const u = i / posts * k.whole, y = tall(u) - 0.12, foot = spot(u, x, 0), head = spot(u, x, Math.max(0.05, y));
        if (y > 0.5) { bar(foot, head); if (x < 0) bar(head, spot(u, -x, y), 0.08); }
        if (last) { bar(last.head, head, 0.14, RED); if (y > 0.9) bar(last.foot, head, 0.07); bar(last.foot, foot, 0.08); }
        last = { foot, head };
      }
    }
    for (const x of [-RAMP_HALF, RAMP_HALF]) { // clear of the lanes either side
      bar(spot(0, x, 0), spot(0, x, 8.4), 0.07, '#d8d5cd');
      const a = pos.length / 3, left = x < 0 ? x + 0.1 : x - 1.6;
      for (const v of [0, 5]) for (const u of [0, 1]) { pos.push(...spot(0, left + u * 1.5, 3.4 + v)); uv.push((u + (r.name === 'mega' ? 2 : 1)) / 3, v / 3); }
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const deck = new THREE.BufferGeometry();
  deck.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  deck.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  deck.setIndex(idx);
  deck.computeVertexNormals();
  const group = new THREE.Group(), top = lit(patch(new THREE.MeshStandardMaterial({ map: ply, emissiveMap: marks, roughness: 0.8, side: THREE.DoubleSide }), { dash }, 'uniform float dash;', {
    emissivemap_fragment: 'vec3 lamps=texture2D(emissiveMap,vEmissiveMapUv).rgb; totalEmissiveRadiance+=mix(lamps,vec3(dot(lamps,vec3(.3,.59,.11))),night)*(night*.45+1.8*pow(1.-fract(dash-vEmissiveMapUv.y*.5),3.));',
  }), 1, 0, 0.12);
  for (const mesh of [new THREE.Mesh(deck, top), new THREE.Mesh(steel.geometry('steel'), lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35, side: THREE.DoubleSide }), 1, 0, 2.4))]) {
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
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
