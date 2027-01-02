// What makes the outdoors look like it: soft shadows that sharpen towards what casts them, water standing on the road after rain, leaves the sun
// shines through, wind, and a field of grass that grows wherever he is.
import * as THREE from 'three';

export const rain = { value: 0 }; // 1 when it has just stopped raining
export const snow = { value: 0 }, veil = { value: 0 }; // falling snow; and how far cloud and mist hide the sky
export const storm = { value: 0 }, flash = { value: 0 }; // while it is pouring; and a lightning bolt, as it fades
export const gust = { value: 0 }; // the wind's clock, seconds
// Where water stands on the road, 0..1. The road and its reflections both ask here, so that they agree.
export const POOL = `
  float dew(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*4375.85453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
  float pool(vec2 p){ float n=dew(p*vec2(.16,.075))*.6+dew(p*vec2(.41,.2)+7.)*.3+dew(p*1.3)*.1; return smoothstep(.47,.6,n); }`;

// The sun isn't a point: a shadow is sharp where it leaves the thing that casts it, and softer the further it falls. shadowRadius: how much softer.
{
  const [look, take] = matchMedia('(pointer:coarse)').matches ? [5, 8] : [8, 12]; // samples: a phone has less to spare
  const chunk = THREE.ShaderChunk, old = 'float getShadow( sampler2D shadowMap,';
  chunk.shadowmap_pars_fragment = chunk.shadowmap_pars_fragment.replace(old, `
    float getShadow( sampler2D map, vec2 size, float strength, float bias, float spread, vec4 c ) {
      c.xyz/=c.w; c.z+=bias;
      vec2 rim=min(c.xy,1.-c.xy); if(min(rim.x,rim.y)<=0.||c.z>1.) return 1.;
      float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, sum=0., n=0.;
      for(int i=0;i<${look};i++){ a+=2.39996; float z=unpackRGBAToDepth(texture2D(map,c.xy+vec2(cos(a),sin(a))*sqrt((float(i)+.5)/${look}.)*.0085)); if(z<c.z){ sum+=z; n+=1.; } }
      float r=n<.5?.0045:clamp((c.z-sum/n)*spread,1.6/size.x,.0085), lit=0.; // found nothing, yet it may have missed something thin: look about, or single dots stay dark
      for(int i=0;i<${take};i++){ a+=2.39996; lit+=step(c.z,unpackRGBAToDepth(texture2D(map,c.xy+vec2(cos(a),sin(a))*sqrt((float(i)+.5)/${take}.)*r))); }
      return mix(1.,mix(1.,lit/${take}.,smoothstep(0.,.06,min(rim.x,rim.y))),strength);
    }
    float sharpShadow( sampler2D shadowMap,`);
}

const after = (m, name, change) => { const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.onBeforeCompile = (s, r) => { was.call(m, s, r); change(s); }; m.customProgramCacheKey = () => key + name; return m; };
const THROUGH = (tint, much) => `
  #if NUM_DIR_LIGHTS>0
  { vec3 L=directionalLights[0].direction, V=normalize(vViewPosition); float behind=pow(clamp(dot(-V,L),0.,1.),3.); // the sun behind a leaf lights it up
    reflectedLight.directDiffuse+=diffuseColor.rgb*directLight.color*vec3(${tint})*(${much}*(.35*clamp(-dot(normal,L),0.,1.)+.65*behind)); }
  #endif`;
// Leaves of a palm: they let light through, and stir.
export const leafy = m => after(m, 'leafy', s => {
  s.uniforms.gust = gust;
  s.vertexShader = 'uniform float gust;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    #ifdef USE_INSTANCING
    { float far=length(position.xz-vec2(2.6,0.))/12., t=gust*1.35+instanceMatrix[3].x*.05+instanceMatrix[3].z*.03+atan(position.z,position.x-2.6)*2.; transformed.y+=far*far*(sin(t)*.5+sin(t*2.7)*.18); transformed.x+=far*far*sin(t*.8+1.)*.4; }
    #endif`);
  s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${THROUGH('.8,1.,.32', '.3')}`);
});

// Leaves further off are drawn from smaller copies of their picture, in which thin ones fade out: this keeps a far tree as full as a near one.
// upright: lit by the way its crown faces, whichever side of a card we see.
export const dense = (m, upright = true) => after(m, 'dense' + upright, s => {
  s.fragmentShader = s.fragmentShader.replace('#include <alphatest_fragment>', `{ vec2 t=vMapUv*vec2(textureSize(map,0)); float mip=.5*log2(max(dot(dFdx(t),dFdx(t)),dot(dFdy(t),dFdy(t)))); diffuseColor.a=clamp(diffuseColor.a*(1.+max(0.,mip)*.3),0.,1.); }
    #include <alphatest_fragment>`);
  if (upright) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${THROUGH('1.05,1.,.45', '.42')}`);
});

// Grass all round the camera. Each blade stands at a fixed spot in the world; as he rides on, those left behind come up again ahead.
// heights: a picture of the land, r how high it is and g how much grows there. x0, z0, wide, long: where on the map that lies.
export class Field {
  constructor({ heights, x0, z0, wide, long, straw, phone, night }) {
    const n = phone ? 9000 : 26000, side = this.side = phone ? 88 : 124, spot = new Float32Array(n * 4), pos = [], tip = [], idx = [];
    for (let i = 0; i < n; i++) spot.set([Math.random() * side, Math.random() * side, Math.random(), Math.random()], i * 4);
    for (let b = 0; b < 4; b++) { // four blades to a clump
      const a = b * 1.7 + 0.4, x = Math.cos(a * 2.1) * 0.2, z = Math.sin(a * 3.3) * 0.2, tall = [1, 0.72, 0.86, 0.58][b], from = pos.length / 3;
      for (const [up, w] of [[0, 1], [0.45, 0.8], [0.8, 0.45], [1, 0]]) for (const s of w ? [-1, 1] : [0]) { pos.push(x + Math.cos(a) * s * w * 0.026, up * tall, z + Math.sin(a) * s * w * 0.026); tip.push(up, a); }
      idx.push(0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6);
      for (let k = idx.length - 15; k < idx.length; k++) idx[k] += from;
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    g.setAttribute('tip', new THREE.Float32BufferAttribute(tip, 2));
    g.setAttribute('spot', new THREE.InstancedBufferAttribute(spot, 4));
    g.setIndex(idx);
    g.instanceCount = n;
    this.uniforms = { heights: { value: heights }, straw: { value: straw }, middle: { value: new THREE.Vector2() }, rider: { value: new THREE.Vector3(0, -99, 0) }, gust, night };
    const m = new THREE.MeshStandardMaterial({ roughness: 0.78, side: THREE.DoubleSide, envMapIntensity: 0.7 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 tip; attribute vec4 spot; uniform sampler2D heights, straw; uniform vec2 middle; uniform vec3 rider; uniform float gust; varying float vUp; varying vec3 vTone;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(cos(tip.y+spot.z*6.28)*.35,1.,sin(tip.y+spot.z*6.28)*.35));')
        .replace('#include <begin_vertex>', `
          vec2 at=mod(spot.xy-middle+${side / 2}.,${side}.)-${side / 2}.+middle;
          vec4 land=texture2D(heights,(at-vec2(${x0.toFixed(2)},${z0.toFixed(2)}))/vec2(${wide}.,${long}.));
          float big=texture2D(straw,at/410.).r+texture2D(straw,at.yx/133.).r-.95, lush=smoothstep(-.3,.02,big);
          float away=distance(at,middle), size=(.5+.75*spot.w)*(.62+.6*lush)*smoothstep(${side / 2}.,${side / 2 - 16}.,away)*smoothstep(.35+.3*spot.z,.8+.2*spot.z,land.g);
          float c=cos(spot.z*6.28), s=sin(spot.z*6.28); vec3 p=position; p.xz=mat2(c,s,-s,c)*p.xz*(1.+away*.018);
          float wave=sin(gust*1.7+at.x*.09+at.y*.06)*.5+sin(gust*3.1+at.x*.31+spot.z*6.)*.25+.35;
          vec2 bend=vec2(.34,.2)*wave+(vec2(spot.z,spot.w)-.5)*.7;
          vec2 shy=at-rider.xz; float close=smoothstep(2.6,.4,length(shy))*step(abs(rider.y-land.r),2.5); bend+=normalize(shy+.001)*close*1.6; // it parts for him
          p.xz+=bend*tip.x*tip.x*size; p.y=p.y*size*(1.-close*.55)-.06; if(size<.05) p*=0.;
          vec3 transformed=vec3(at.x+p.x,land.r+p.y,at.y+p.z);
          vUp=tip.x; vTone=mix(vec3(.31,.25,.105),vec3(.105,.165,.04),lush)*(.72+.56*spot.w); vTone=mix(vTone,vec3(.36,.3,.15),step(.9,spot.z)*.7);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp; varying vec3 vTone; uniform float night;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb=vTone*mix(.28,1.25,vUp); diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),.35)*.5,night*.93);')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${THROUGH('1.1,1.,.45', '.5*vUp')}`);
    };
    m.customProgramCacheKey = () => `field${x0},${z0},${side}`;
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }
  follow(camera, bike) {
    const e = camera.matrixWorld.elements, u = this.uniforms, far = this.side * 0.36;
    u.middle.value.set(e[12] - e[8] * far, e[14] - e[10] * far); // most of it in front
    if (bike) u.rider.value.copy(bike);
  }
}

// Falling rain, in a box that goes along with the camera. Every drop is a streak as long as it moves, seen from him, while a shutter is open.
// Where it meets the road it jumps back up.
const BOX = [70, 40, 70];
export class Shower {
  constructor(scene, phone) {
    const n = phone ? 1500 : 3200, seed = new Float32Array(n * 6), end = new Float32Array(n * 2), s = phone ? 260 : 620;
    for (let i = 0; i < n; i++) { const v = [Math.random(), Math.random(), Math.random()]; seed.set([...v, ...v], i * 6); end.set([0, 1], i * 2); }
    this.uniforms = { t: { value: 0 }, eye: { value: new THREE.Vector3() }, go: { value: new THREE.Vector3() }, much: { value: 0 }, flash, high: { value: 800 } };
    const head = `uniform float t, much, high; uniform vec3 eye, go; const vec3 BOX=vec3(${BOX.map(v => v.toFixed(1)).join()});`;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(seed, 3)); g.setAttribute('end', new THREE.BufferAttribute(end, 1));
    const make = (vertexShader, fragmentShader) => new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false, vertexShader: head + vertexShader, fragmentShader: 'uniform float flash, much;' + fragmentShader });
    this.fall = new THREE.LineSegments(g, make(`attribute float end; varying float a;
      void main(){ vec3 way=vec3(4.+position.x*2.,-29.-position.z*6.,2.), p=mod(position*BOX+way*t-eye,BOX)-BOX*.5+eye;
        p+=(way-go)*end*.026; vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; float far=-m.z; a=(.22+.34*position.y)*smoothstep(1.2,5.,far)*smoothstep(35.,20.,far)*(1.-end*.6)*much; if(p.y<0.) a=0.; }`,
    'varying float a; void main(){ gl_FragColor=vec4(vec3(.74,.79,.85)+flash,a*(1.+flash)); }'));
    const dots = new Float32Array(s * 3);
    for (let i = 0; i < dots.length; i++) dots[i] = Math.random();
    const d = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dots, 3));
    this.splash = new THREE.Points(d, make(`varying float age;
      void main(){ float turn=t*4.6+position.y*9., n=floor(turn); age=fract(turn);
        vec2 q=fract(position.xz+vec2(n*.618,n*.367)); vec3 p=vec3(mod(q.x*50.-eye.x,50.)-25.+eye.x,.05+age*(1.-age)*.9,mod(q.y*50.-eye.z,50.)-25.+eye.z);
        vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp((.1+age*.3)*high*projectionMatrix[1][1]*.5/-m.z,1.,40.); if(much<.01) gl_Position=vec4(9.); }`,
    `varying float age; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q), crown=smoothstep(.35,.1,abs(r-.6))*step(-.25,-q.y); if(r>1.) discard; gl_FragColor=vec4(vec3(.7,.75,.8)+flash,crown*(1.-age)*.4*much); }`));
    for (const o of [this.fall, this.splash]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 5; scene.add(o); }
    this.was = new THREE.Vector3(1e9, 0, 0); this.next = 6; this.bolt = 0;
  }
  // dry: under a roof. ground: is there road all round him? Gives back 'thunder' and how near, when lightning strikes.
  update(dt, camera, dry, ground, high) {
    const u = this.uniforms, on = storm.value > 0;
    this.fall.visible = on; this.splash.visible = on && ground;
    flash.value = 0;
    if (!on) return null;
    u.high.value = high;
    u.t.value = (u.t.value + dt) % 700;
    u.much.value += ((dry ? 0 : 1) - u.much.value) * Math.min(1, dt * 6);
    u.eye.value.setFromMatrixPosition(camera.matrixWorld);
    if (dt > 0 && this.was.distanceTo(u.eye.value) < 12) u.go.value.lerp(this.was.sub(u.eye.value).divideScalar(-dt), 0.3);
    this.was.copy(u.eye.value);
    this.bolt = Math.max(0, this.bolt - dt);
    if (this.bolt > 0) { const t = 0.55 - this.bolt; flash.value = this.power * (Math.exp(-t * 16) + (t > 0.16 ? 0.8 * Math.exp(-(t - 0.16) * 9) : 0)); }
    if ((this.next -= dt) > 0) return null;
    this.next = 9 + Math.random() * 17; this.bolt = 0.55; this.power = 0.3 + Math.random() * 0.7;
    return this.power;
  }
}

// Falling snow, in a box that goes along with the camera: flakes that drift and turn, and streak past when he is quick.
export class Snowfall {
  constructor(scene, phone) {
    const n = phone ? 1400 : 3400, seed = new Float32Array(n * 3);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    this.uniforms = { t: { value: 0 }, eye: { value: new THREE.Vector3() }, much: { value: 0 }, high: { value: 800 }, night: { value: 0 } };
    this.points = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(seed, 3)), new THREE.ShaderMaterial({ uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: `uniform float t, much, high; uniform vec3 eye; varying float a; const vec3 BOX=vec3(76.,44.,76.);
        void main(){ vec3 s=position; float own=fract(s.x*91.7+s.z*37.3); vec3 way=vec3(2.6,-6.-own*4.,1.4)*t; way.x+=sin(t*(.7+own)+s.y*40.)*1.3; way.z+=cos(t*(.6+own)+s.x*40.)*1.3;
          vec3 p=mod(s*BOX+way-eye,BOX)-BOX*.5+eye; vec4 m=viewMatrix*vec4(p,1.); float far=-m.z; gl_Position=projectionMatrix*m; gl_PointSize=clamp((.1+.13*own)*high*projectionMatrix[1][1]*.5/max(far,.1),1.4,16.);
          a=(.5+.45*own)*smoothstep(1.2,4.,far)*smoothstep(38.,24.,far)*much; if(p.y<0.||a<.01) gl_Position=vec4(9.); }`,
      fragmentShader: `uniform float night; varying float a; void main(){ float r=length(gl_PointCoord*2.-1.); gl_FragColor=vec4(vec3(.93,.95,.98),a*smoothstep(1.,.35,r)); }` }));
    this.points.frustumCulled = false; this.points.visible = false; this.points.renderOrder = 5;
    scene.add(this.points);
  }
  update(dt, camera, dry, high) {
    const u = this.uniforms;
    this.points.visible = snow.value > 0;
    if (!snow.value) return;
    u.high.value = high; u.t.value = (u.t.value + dt) % 900;
    u.much.value += ((dry ? 0 : 1) - u.much.value) * Math.min(1, dt * 6);
    u.eye.value.setFromMatrixPosition(camera.matrixWorld);
  }
}

// Use shows. Road dirt and mud settle on the bike, most of all low down and at the back; rain soaks his clothes, and stands in beads on paint and metal.
export const grime = { value: 0 }, soak = { value: 0 }, scuff = { value: 0 }; // scuff: how scratched the bike is
// scan: { map, scale, bump, rough }: the surface itself, scanned off a real one (its slopes in red and green, how rough it is in blue), laid on from three sides.
export const worn = (m, cloth = false, scan = null) => after(m, cloth ? 'soaked' : scan ? `worn${scan.scale},${scan.bump},${scan.rough}` : 'worn', s => {
  Object.assign(s.uniforms, { grime, soak, scuff }, scan && { scan: scan.map });
  if (scan) s.vertexShader = 'varying vec3 vFace;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace=normal;');
  s.vertexShader = 'varying vec3 vPart;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart=position;');
  if (cloth) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    { // cloth is hairy: seen along its surface it catches the light whatever colour it is, which is what shows its folds
      float hairs=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.4); vec3 own=max(material.diffuseColor,vec3(.004));
      reflectedLight.indirectDiffuse+=reflectedLight.indirectDiffuse/own*(.012+.09*hairs)*(1.-.5*soak); reflectedLight.directDiffuse+=reflectedLight.directDiffuse/own*(.008+.05*hairs)*(1.-.5*soak); }`);
  s.fragmentShader = `#define BARE
    varying vec3 vPart; uniform float grime, soak, scuff; float dirty, hair, cut=0.;${scan ? ' varying vec3 vFace; uniform sampler2D scan; uniform mat3 normalMatrix; vec3 slopes; float coarse;' : ''}
    float speck(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec4 a=vec4(0.,1.,57.,58.)+dot(i,vec3(1.,57.,113.)), u=fract(sin(a)*43758.5453), v=fract(sin(a+113.)*43758.5453); vec4 w=mix(u,v,f.z); return mix(mix(w.x,w.y,f.x),mix(w.z,w.w,f.x),f.y); }
    ` + s.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      ${cloth ? 'diffuseColor.rgb*=1.-.42*soak;' : `{ float low=smoothstep(3.6,-1.2,vPart.y)*(.55+.45*smoothstep(-5.,1.5,vPart.z)), cloud=speck(vPart*1.7)*.6+speck(vPart*5.3)*.4, fleck=smoothstep(.74,.8,speck(vPart*17.)*.55+speck(vPart*41.)*.45+low*.1);
        dirty=clamp(grime*(low*smoothstep(.25,.85,cloud+low*.25)*.75+fleck*low),0.,.85);
        diffuseColor.rgb*=.9+.1*speck(vPart*2.6)-.05*speck(vPart*23.); hair=speck(vPart*vec3(9.,46.,9.))*.6+speck(vPart*vec3(60.,60.,13.))*.4; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.115,.08)*(.6+.6*cloud),dirty);
        if(scuff>.005){ vec2 a=vPart.zy, b=vec2(a.x*.81+a.y*.59,a.y*.81-a.x*.59); float where=smoothstep(.98-.62*scuff,1.04-.5*scuff,speck(vPart*2.3+9.)*.75+speck(vPart*6.1)*.35), far=1.-smoothstep(14.,40.,length(vViewPosition));
          cut=where*far*max(smoothstep(.8,.9,speck(vec3(a.x*1.9,a.y*62.,vPart.x*4.))),smoothstep(.82,.92,speck(vec3(b.x*70.,b.y*2.3,vPart.x*4.+7.)))); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.34),vec3(.05),step(.3,dot(diffuseColor.rgb,vec3(.33)))),cut*.75); } }`}`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${cloth ? 'roughnessFactor=mix(roughnessFactor,roughnessFactor*.52,soak);' : `${scan ? `{ vec3 k=pow(abs(vFace)+.001,vec3(4.)); k/=k.x+k.y+k.z; vec3 q=vPart*${scan.scale.toFixed(3)}, x=texture2D(scan,q.zy).rgb-.5, y=texture2D(scan,q.xz).rgb-.5, z=texture2D(scan,q.xy).rgb-.5;
        slopes=vec3(0.,x.g,x.r)*k.x+vec3(y.r,0.,y.g)*k.y+vec3(z.r,z.g,0.)*k.z; coarse=x.b*k.x+y.b*k.y+z.b*k.z; roughnessFactor*=1.+${scan.rough.toFixed(2)}*coarse; diffuseColor.rgb*=1.+.5*(slopes.x+slopes.y)*${scan.bump.toFixed(2)}+.22*coarse; }` : ''} roughnessFactor=clamp(roughnessFactor*(.78+.44*hair),.05,1.); roughnessFactor=mix(roughnessFactor,.8,cut); roughnessFactor=mix(roughnessFactor,.95,dirty); roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.2),soak*.75);`}`)
    .replace('#include <normal_fragment_maps>', cloth ? '#include <normal_fragment_maps>' : `#include <normal_fragment_maps>
      ${scan ? `normal=normalize(normal+normalMatrix*slopes*${scan.bump.toFixed(2)}*(1.-smoothstep(9.,40.,length(vViewPosition)))*(1.-.8*dirty));` : ''}
      if(soak>0.){ vec3 q=vPart*15., c=floor(q), h=fract(sin(vec3(dot(c,vec3(127.1,311.7,74.7)),dot(c,vec3(269.5,183.3,246.1)),dot(c,vec3(113.5,271.9,124.6))))*43758.5453), o=fract(q)-.5-(h-.5)*.4; float d=length(o)/(.16+.2*h.x);
        float sharp=1.-smoothstep(.3,.9,length(fwidth(q))); normal=normalize(normal+soak*sharp*step(.35,h.y)*smoothstep(1.,.7,d)*(mat3(viewMatrix)*o)*2.4); }`);
});
