// What makes the outdoors look like it: soft shadows that sharpen towards what casts them, water standing on the road after rain, leaves the sun
// shines through, wind, and a field of grass that grows wherever he is.
import * as THREE from 'three';

export const rain = { value: 0 }; // 1 when it has just stopped raining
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
      if(n<.5){ sum=c.z; n=1.; }
      float r=clamp((c.z-sum/n)*spread,1.6/size.x,.0085), lit=0.;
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
  s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${THROUGH('1.15,1.,.42', '.42')}`);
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
        .replace('#include <color_fragment>', 'diffuseColor.rgb=vTone*mix(.28,1.25,vUp); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11)))*.5,night*.93);')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${THROUGH('1.1,1.,.45', '.5*vUp')}`);
    };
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
