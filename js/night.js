// Night: the black and silver of the main menu, out on the road. Everything that changes between
// day and night reads the one switch here; the street lights and the glow round every lamp are here too.
import * as THREE from 'three';
import { HALF, RADIUS, TOTAL, ROAD } from './track.js';
import { TUNNEL } from './ramps.js';

export const night = { value: 1 }; // 1 at night, 0 by day
export const dusk = { value: 0 }; // 1 at sunset, when lamps and windows are on but the sun is still up
export const high = { value: 800 }; // the picture's height in pixels
export const flash = { value: 0 }; // a soft light on the bike and rider from where we watch, so he stands out in the dark; stronger in big jumps
export const level = { value: 0 }; // how high the road is where he is
export const dash = { value: 0 }; // how far the lights that run up every ramp have got
const n = v => v.toFixed(3), ARC = Math.PI * RADIUS;
// The street lights stand all along the outside of the loop: the first one, how far apart, and where each lamp hangs.
export const LAMP = { first: 60, every: TOTAL / Math.round(TOTAL / 190), x: ROAD / 2 - 2.1, y: 26 };

// How much light the nearest street light throws on a place in the world, facing `up` that much.
export const LAMPLIGHT = `
  uniform float night;
  float lamplight(vec3 p, float up){
    float past=abs(p.z)-${n(HALF)}, r=abs(p.x), s=p.x>0.?${n(HALF)}-p.z:${n(3 * HALF + ARC)}+p.z;
    if(past>0.){ r=length(vec2(p.x,past)); s=(p.z<0.?${n(2 * HALF)}:${n(4 * HALF + ARC)})+atan(past,p.z<0.?p.x:-p.x)*${n(RADIUS)}; }
    vec3 l=vec3(${n(RADIUS + LAMP.x)}-r,${n(LAMP.y)}-p.y,mod(s+${n(LAMP.every / 2 - LAMP.first)},${n(LAMP.every)})-${n(LAMP.every / 2)});
    float far=length(l), down=max(l.y,0.)/far;
    return night*down*down*${n(LAMP.y ** 2)}/(far*far)*clamp(.3+.7*up,0.,1.);
  }`;

// In the tunnel there is no sun and hardly any sky, but a row of lamps on either side of the roof. How far inside a place is, 0..1,
// and what that does to the light on it.
const MIDDLE = ((TUNNEL.from + TUNNEL.to) / 2 - 2 * HALF) / RADIUS, SPAN = (TUNNEL.to - TUNNEL.from) / 2 / RADIUS;
export const CAVE = `
  float cave(vec3 p){
    vec2 q=vec2(p.x,p.z+${n(HALF)}); float r=length(q);
    return smoothstep(${n(Math.cos(SPAN + 0.02))},${n(Math.cos(SPAN - 0.2))},dot(q,vec2(${n(Math.cos(MIDDLE))},${n(-Math.sin(MIDDLE))}))/r)*step(abs(r-${n(RADIUS)}),36.)*step(p.y,${n(TUNNEL.high + 2)});
  }
  vec3 tubes(vec3 p,vec3 up){ // light from the lamps: warm, and stronger under each one
    vec2 q=vec2(p.x,p.z+${n(HALF)}); float along=atan(-q.y,q.x)*${n(RADIUS)};
    return vec3(1.,.74,.44)*(.3+.7*clamp(up.y*.5+.5,0.,1.))*(.8+.35*cos(along*${n(Math.PI * 2 / 24)}));
  }`;
export const DEEP = (place, face) => `{ float deep=cave(${place}); if(deep>0.){
    vec3 facing=inverseTransformDirection(${face},viewMatrix), back=inverseTransformDirection(reflect(-normalize(vViewPosition),${face}),viewMatrix);
    reflectedLight.directDiffuse*=1.-deep; reflectedLight.directSpecular*=1.-deep; reflectedLight.indirectDiffuse*=1.-.9*deep; reflectedLight.indirectSpecular*=1.-.88*deep;
    reflectedLight.indirectDiffuse+=deep*diffuseColor.rgb*tubes(${place},facing)*1.05;
    reflectedLight.indirectSpecular+=deep*tubes(${place},vec3(0.,1.,0.))*(pow(max(0.,back.y),14.)*.35+.02)*(1.-roughnessFactor);
  } }`;

// Inside a shop (rooms.js) its own lamps light everything: six in the ceiling, daylight through the window, darker corners, and lamps and
// window mirrored in whatever is polished. at: the middle of its front and the way that looks; size: width, depth, height, and its floor's y.
export const indoors = { at: { value: new THREE.Vector4() }, size: { value: new THREE.Vector4() }, lamp: { value: new THREE.Color() }, day: { value: new THREE.Color() }, open: { value: 0 } };
const ROOM = `
  uniform vec4 roomAt, roomSize; uniform vec3 roomLamp, roomDay;
  vec3 roomward(vec3 v){ return vec3(v.x*roomAt.w-v.z*roomAt.z,v.y,v.x*roomAt.z+v.z*roomAt.w); }
  vec3 roomlight(vec3 q,vec3 n){
    float w=roomSize.x, d=roomSize.y, h=roomSize.z; vec3 sum=vec3(0.), l;
    for(int i=0;i<6;i++){ l=vec3((mod(float(i),2.)-.5)*w*.5,h-.4,-d*(floor(float(i)*.5)*2.+1.)/6.)-q; float e=dot(l,l); l/=sqrt(e); sum+=roomLamp*max(dot(n,l)*.92+.08,0.)*max(l.y,0.)*17./(e+14.); }
    vec3 walls=1.-vec3(.34,.3,.26)*vec3(exp(-.7*(w*.5-abs(q.x)))*(1.-abs(n.x)),exp(-.75*max(q.y,0.))*(1.-abs(n.y)),exp(-.7*(q.z+d))*(1.-abs(n.z)));
    sum+=roomLamp*(.31+.08*n.y);
    l=vec3(clamp(q.x,-.46*w,.42*w),6.,.5)-q; float e=dot(l,l); l/=sqrt(e); sum+=roomDay*max(dot(n,l)*.8+.2,0.)*max(l.z,0.)*62./(e+40.);
    return sum*walls.x*walls.y*walls.z;
  }
  vec3 roomshine(vec3 q,vec3 r,float rough){ // what a ray meets: a lamp, the window, or the room
    float w=roomSize.x, d=roomSize.y, h=roomSize.z, soft=.3+rough*7.; vec3 c=roomLamp*.1;
    if(r.y>.01){ vec3 p=q+r*(h-q.y)/r.y; vec2 k=vec2(abs(abs(p.x)-w*.25)-w*.1,abs(mod(-p.z,d/3.)-d/6.)-.55); if(p.z<0.&&p.z>-d&&abs(p.x)<w*.5) c+=roomLamp*3.4/(1.+soft*1.6)*smoothstep(soft,-soft*.3,k.x)*smoothstep(soft,-soft*.3,k.y); }
    if(r.z>.01){ vec3 p=q-r*q.z/r.z; c+=roomDay*1.3/(1.+rough)*smoothstep(soft,-soft*.3,abs(p.x+.02*w)-.44*w)*smoothstep(soft,-soft*.3,abs(p.y-5.8)-3.9); }
    return c;
  }`;
const INDOORS = `if(roomSize.x>0.){ vec3 q=roomward(vec3(vWorld.x-roomAt.x,vWorld.y-roomSize.w,vWorld.z-roomAt.y));
    if(q.z<-.04&&q.z>-roomSize.y-.5&&abs(q.x)<roomSize.x*.5+.1&&q.y>-.3&&q.y<roomSize.z+.1){
      vec3 inN=roomward(inverseTransformDirection(normal,viewMatrix)), inE=roomward(inverseTransformDirection(normalize(vViewPosition),viewMatrix)); float inS=.04+.96*pow(1.-clamp(dot(inN,inE),0.,1.),5.)*(1.-roughnessFactor);
      reflectedLight.directDiffuse=reflectedLight.directSpecular=vec3(0.); reflectedLight.indirectDiffuse=diffuseColor.rgb*(1.-metalnessFactor)*roomlight(q,inN);
      reflectedLight.indirectSpecular=mix(vec3(inS),diffuseColor.rgb,metalnessFactor)*roomshine(q,reflect(-inE,inN),roughnessFactor)*(1.-.6*roughnessFactor);
    } }`;

// How the picture answers to light: like a camera's sensor and not like a game. Bright things lose their colour and roll off softly instead of
// turning into flat patches, and dark ones keep a little of theirs. (AgX, by Troy Sobotka, with more punch.) Every material goes through here.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 ACESFilmicToneMapping\s*\(\s*vec3 color\s*\)\s*\{/, `
  vec3 sensor( vec3 c ){
    c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(c*toneMappingExposure*1.62,0.);
    c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); vec3 x2=c*c, x4=x2*x2;
    c=15.5*x4*x2-40.14*x4*c+31.96*x4-6.868*x2*c+.4298*x2+.1191*c-.00232;
    c=pow(max(c,0.),vec3(1.34)); float l=dot(c,vec3(.2126,.7152,.0722)); c=l+(c-l)*1.3;
    c=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;
    return clamp(pow(max(c,0.),vec3(2.2)),0.,1.);
  }
  vec3 ACESFilmicToneMapping( vec3 color ) { return sensor(color);`);

// What shines by itself says how strongly, in the part of the picture's colours that nothing solid needs (its alpha: 1 is no light of its own), before it
// is pressed into what a screen can show. The glow in post.js is made from that, so a lamp blooms and a white wall does not.
THREE.ShaderChunk.tonemapping_fragment = `
  #if defined( TONE_MAPPING ) && defined( STANDARD ) && defined( OPAQUE )
  { vec3 own_=totalEmissiveRadiance; float shines=max(own_.r,max(own_.g,own_.b))-.55, over=max(gl_FragColor.r,max(gl_FragColor.g,gl_FragColor.b))-3.2; gl_FragColor.a=1.-clamp(max(shines*.34,over*.09),0.,1.); }
  #endif
` + THREE.ShaderChunk.tonemapping_fragment;

// Sunlight does not stop where it lands: it comes back up off the road and the ground, warm and soft, on to everything that faces down or
// sideways. And light from behind catches edges. Both for every material there is.
THREE.ShaderChunk.lights_fragment_end += `
  #if NUM_DIR_LIGHTS>0 && defined(STANDARD)
  {
    vec3 zenith=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz), sunward=directionalLights[0].direction, sunlight=directionalLights[0].color;
    float height_=max(dot(zenith,sunward),0.), below=.5-.5*dot(normal,zenith), eyeing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    reflectedLight.indirectDiffuse+=material.diffuseColor*sunlight*vec3(.115,.088,.066)*(.12+.88*height_)*below*(.35+.65*below);
    { // clouds drift between him and a high sun: broad patches of softer light
      vec2 q=(cameraPosition+(vec4(-vViewPosition,0.)*viewMatrix).xyz).xz*.0062; vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*4375.85453);
      float shade_=smoothstep(.42,.72,mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y))*.36*smoothstep(.45,.7,height_); reflectedLight.directDiffuse*=1.-shade_; reflectedLight.directSpecular*=1.-shade_; }
    reflectedLight.directSpecular+=sunlight*(.012+.03*material.diffuseColor)*pow(1.-eyeing,4.)*pow(clamp(dot(-normalize(vViewPosition),sunward)*.5+.5,0.,1.),4.)*clamp(dot(normal,sunward)+.45,0.,1.);
  }
  #endif`;

// Nothing outdoors is one clean colour: soot, dust and rain marks, darker towards the ground, finer the closer he is.
export const WEATHER = `
  float grain3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec4 a=vec4(0.,1.,57.,58.)+dot(i,vec3(1.,57.,113.)), u=fract(sin(a)*43758.5453), v=fract(sin(a+113.)*43758.5453); vec4 w=mix(u,v,f.z); return mix(mix(w.x,w.y,f.x),mix(w.z,w.w,f.x),f.y); }
  uniform float level;
  vec2 weather(vec3 p,vec3 n,float far){ p.y-=level; p-=floor(p/4096.+.5)*4096.; // x: how much of its colour is left, y: how much rougher it is
    
    #ifdef CLEAN
      return vec2(1.,0.);
    #endif
    float near=1.-smoothstep(60.,170.,far); if(near<=0.) return vec2(1.,0.);
    float wall=1.-abs(n.y), broad=grain3(p*.45), mid=grain3(p*2.3), streak=grain3(vec3((p.x+p.z)*3.1,p.y*.16,(p.x-p.z)*3.1));
    float dirt=.3*smoothstep(.35,.8,broad*.6+mid*.4)+.42*wall*smoothstep(.5,.85,streak)*(1.-.6*smoothstep(50.,150.,far))+.3*wall*smoothstep(2.6,.0,p.y-mid*1.4)*step(-9.,p.y);
    float fine=far<30.?grain3(p*19.)*.6+grain3(p*47.)*.4-.5:0.;
    return vec2(1.+near*(.06-dirt)+fine*.2*(1.-smoothstep(12.,30.,far)),near*dirt);
  }`;

// Makes a material answer to the street lights. grey: how far its colour goes at night, and dim: what is left of its
// brightness then. rim: a silver edge from the light behind, like the bike on the main menu has.
export function lit(material, grey = 0, rim = 0, dim = 0.7) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.onBeforeCompile = (s, r) => {
    before.call(material, s, r);
    s.uniforms.night = night; s.uniforms.level = level;
    s.uniforms.flash = flash;
    s.uniforms.roomAt = indoors.at; s.uniforms.roomSize = indoors.size; s.uniforms.roomLamp = indoors.lamp; s.uniforms.roomDay = indoors.day;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace('#include <skinning_vertex>', `#include <skinning_vertex>
      vec4 inWorld=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        inWorld=instanceMatrix*inWorld;
      #endif
      vWorld=(modelMatrix*inWorld).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld;${rim ? 'uniform float flash;' : WEATHER}${LAMPLIGHT}${CAVE}${ROOM}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${DEEP('vWorld', 'normal')}\n${INDOORS}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>${rim ? '' : '\nroughnessFactor=clamp(roughnessFactor+marks.y*.7,.05,1.);'}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${rim ? '' : '\nvec2 marks=weather(vWorld,normalize(cross(dFdx(vWorld),dFdy(vWorld))),length(vViewPosition)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11)))*vec3(1.05,1.,.92),.1+marks.y*.75)*marks.x;'}${grey ? `\ndiffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),.35)*${n(dim)},night*${n(grey)});` : ''}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.55)*1.5*lamplight(vWorld,inverseTransformDirection(normal,viewMatrix).y);'
        + (rim ? `\n{ float side=1.-abs(dot(normal,normalize(vViewPosition))); totalEmissiveRadiance+=night*${n(rim)}*vec3(.94,.97,1.)*side*side*side*(.35+.65*clamp(inverseTransformDirection(normal,viewMatrix).y+.3,0.,1.));
        vec3 from=vec3(.47,.52,.71), tone=mix(vec3(1.,.8,.66),vec3(.94,.97,1.),night); float shine=max(0.,dot(normal,normalize(from+normalize(vViewPosition))));
        totalEmissiveRadiance+=flash*tone*(diffuseColor.rgb*max(0.,dot(normal,from))*1.5+.1*pow(shine,20.)); }` : ''));
  };
  material.customProgramCacheKey = () => `${key}lit${grey},${rim},${dim}`;
  return material;
}

// The bike and rider seen from below the road, for the wet road to show. They are on a layer of their own as well.
export class Mirror {
  constructor(renderer) {
    this.renderer = renderer;
    this.target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType });
    this.lay = new THREE.Matrix4();
    this.at = new THREE.Vector3(0, -999, 0);
    this.camera = new THREE.PerspectiveCamera();
    this.camera.matrixWorldAutoUpdate = false;
    this.camera.layers.set(MIRROR);
    this.on = true;
    this.around = { value: 0 }; // 1 while the whole street is in it, not only him
    this.under = []; // roads that show it themselves, so they can't be in it
    this.whole = false; // whether it may be: main.js decides
  }
  show(...things) { for (const o of things) o.traverse(m => m.layers.enable(MIRROR)); }
  shows(o) { return o.layers.isEnabled(MIRROR); }
  // at: where the bike is. Nothing to see once it is well off the ground.
  draw(scene, eye, at, high, wet = 0) {
    const all = this.on && this.whole && (night.value > 0 || wet > 0.05);
    this.around.value = all ? 1 : 0;
    this.used = all || this.on && night.value > 0 && high <= 9;
    if (!this.used) { this.at.y = -999; return; }
    const { renderer, target, camera } = this, w = all ? Math.min(960, renderer.domElement.width * 0.5) | 0 : 300 * Math.min(1.4, eye.aspect) | 0, h = w / eye.aspect | 0;
    if (all) camera.layers.enable(0); else camera.layers.set(MIRROR);
    this.hide.visible = !all; const under = all ? this.under.filter(o => o.visible) : []; for (const o of under) o.visible = false;
    if (target.width !== w || target.height !== h) target.setSize(w, h);
    this.at.set(at.x, level.value, at.z); OVER.elements[13] = 2 * level.value;
    // The same view upside down. Turned over once more, so that front faces stay front faces.
    camera.matrixWorld.multiplyMatrices(OVER, eye.matrixWorld).multiply(FLIP);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    camera.projectionMatrix.copy(eye.projectionMatrix);
    camera.projectionMatrixInverse.copy(eye.projectionMatrixInverse);
    this.lay.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    const { autoUpdate } = renderer.shadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    renderer.render(scene, camera);
    renderer.setClearColor(0, 1);
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = autoUpdate;
    this.hide.visible = true; for (const o of under) o.visible = true;
  }
}
const MIRROR = 3, OVER = new THREE.Matrix4().makeScale(1, -1, 1), FLIP = new THREE.Matrix4().makeScale(1, -1, 1);

// The glow round lamps, and the streak each one leaves on the wet road: the same points again, upside down
// below the road, showing only where the road is in front of them.
export class Glows {
  constructor(scene, count) {
    const g = this.geometry = new THREE.BufferGeometry();
    for (const [k, size] of [['position', 3], ['toward', 3], ['tint', 3], ['size', 1]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.count = 0;
    this.all = [1, -1].map(side => {
      const m = new THREE.Points(g, new THREE.ShaderMaterial({
        uniforms: { high, night, level, side: { value: side } }, blending: THREE.AdditiveBlending, depthWrite: false,
        transparent: side > 0, ...(side < 0 && { depthFunc: THREE.GreaterDepth }), // opaque things are drawn first, in order: the road, then its reflections, then whatever stands on it
        vertexShader: `
          attribute vec3 toward, tint; attribute float size; uniform float high, side, night, level; varying vec3 vTint;
          void main(){
            vec3 p=vec3(position.x,side<0.?2.*level-position.y:position.y,position.z), look=cameraPosition-p;
            float far=length(look), face=dot(toward,toward)>0.?smoothstep(.1,.8,dot(look,toward)/far):1.;
            vec4 m=viewMatrix*vec4(p,1.);
            gl_Position=face>0.?projectionMatrix*m:vec4(2.,2.,2.,1.);
            gl_PointSize=clamp(size*(side>0.?1.:2.2)*high*projectionMatrix[1][1]*.5/max(-m.z,.1),2.,420.);
            vTint=tint*face*exp(-far*.0012)*mix(vec3(.8,.58,.38),vec3(1.,.86,.66),night); // warmer and fainter while it is still light
          }`,
        fragmentShader: side > 0
          ? 'varying vec3 vTint;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vTint*(exp(-r*r*70.)+pow(max(0.,1.-r),3.)*.3),1.);}'
          : 'varying vec3 vTint;void main(){vec2 q=(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vTint*exp(-q.x*q.x*90.)*pow(max(0.,1.-abs(q.y)),1.6)*.5,1.);}',
      }));
      m.frustumCulled = false;
      m.renderOrder = side > 0 ? 3 : -4;
      scene.add(m);
      return m;
    });
  }
  clear() { this.count = 0; }
  add(x, y, z, tx, ty, tz, r, g, b, size) {
    const a = this.geometry.attributes, i = this.count++;
    a.position.setXYZ(i, x, y, z); a.toward.setXYZ(i, tx, ty, tz); a.tint.setXYZ(i, r, g, b); a.size.setX(i, size);
  }
  // Call when they have all been added.
  done() {
    this.geometry.setDrawRange(0, this.count);
    this.all.forEach((m, i) => { m.visible = this.count > 0 && night.value + (i ? 0 : dusk.value) > 0; }); // a dry road shows no streaks
    for (const a of Object.values(this.geometry.attributes)) a.needsUpdate = true;
  }
}
