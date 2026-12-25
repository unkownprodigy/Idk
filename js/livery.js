// What a bike is dressed in: its paint, a wrap over it, the colour of its rims, and lights in its wheels.
// His own bikes wear it on their materials (parts.js), other people's on the one material of a lighter copy (mates.js).
import * as THREE from 'three';

// The wraps, drawn in the shader from where a point lies on the bike. c: the paint. p, n: the point and the way it faces. ink: black on light paint, white on dark.
export const WRAPS = /* glsl */`
  uniform int wrap; uniform vec3 ink;
  float wHash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float wFuzz(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(wHash(i),wHash(i+vec2(1.,0.)),f.x),mix(wHash(i+vec2(0.,1.)),wHash(i+1.),f.x),f.y); }
  float wCut(float edge,float v){ float w=fwidth(v)*.75+1e-5; return smoothstep(edge-w,edge+w,v); }
  float wBand(float v,float a,float b){ float w=.012+fwidth(v)*.6; return smoothstep(a-w,a+w,v)*(1.-smoothstep(b-w,b+w,v)); }
  vec3 livery(vec3 c,vec3 p,vec3 n){
    if(wrap==0) return c;
    vec2 q=abs(n.y)>.82?vec2(p.z,p.x*1.2+2.1):p.zy;
    if(wrap==1){ // race stripes
      float f=mod(q.x*.8+q.y*.95,1.75);
      return mix(c,ink,max(wBand(f,.1,.55),max(wBand(f,.68,.86),wBand(f,.97,1.05))));
    }
    if(wrap==2){ // checkers that thin out towards the back
      vec2 g=q*8.2; float v=sin(g.x)*sin(g.y);
      return mix(c,ink,wCut(clamp((q.x+2.2)*.42,-.02,1.02),v));
    }
    if(wrap==3){ // camouflage
      float a=wFuzz(q*2.3+3.)*.62+wFuzz(q*5.1)*.38, b=wFuzz(q*2.6+17.)*.62+wFuzz(q*5.7+9.)*.38;
      vec3 o=mix(c,mix(c,vec3(.33),.6),wCut(.56,1.-a));
      return mix(mix(o,c*.32,wCut(.54,a)),c*.06+.006,wCut(.6,b));
    }
    if(wrap==4){ // tiger
      float v=abs(fract(q.x*2.1+wFuzz(q*vec2(1.3,2.6))*1.1+q.y*.55)-.5)*2., w=.3+.34*wFuzz(q*vec2(1.9,3.4)+7.);
      return mix(c,ink,1.-wCut(w,v));
    }
    if(wrap==5){ // seventies bars
      float f=q.y*1.15+q.x*.5+.12*sin(q.x*2.1); f=mod(f,1.5);
      c=mix(c,vec3(.86,.2,.035),wBand(f,.18,.34)); c=mix(c,vec3(.93,.45,.05),wBand(f,.38,.54)); return mix(c,vec3(.95,.72,.25),wBand(f,.58,.74));
    }
    if(wrap==6){ // carbon
      vec2 g=q*34.; float k=mod(floor(g.x)+floor(g.y),4.), s=k<2.?fract(g.x):fract(g.y), far=clamp(max(fwidth(g.x),fwidth(g.y))*1.1,0.,1.);
      return vec3(mix((k<2.?.05:.014)*(.45+s*.8),.026,far));
    }
    if(wrap==7){ // flames, licking backwards
      float lick=wFuzz(vec2(q.y*3.4+4.,q.x*.5))*1.25+wFuzz(vec2(q.y*7.9,q.x*1.3))*.4, f=fract((q.x-lick)*.4+.18), g=1.-f;
      vec3 fire=mix(vec3(.75,.02,.005),vec3(1.,.27,.01),smoothstep(.36,.6,g)); fire=mix(fire,vec3(1.,.72,.08),smoothstep(.6,.9,g));
      return mix(mix(c,vec3(.004),wCut(.3,g)),fire,wCut(.345,g));
    }
    if(wrap==8){ // paint thrown at it
      vec2 r=q*vec2(4.1,2.9)+.45*vec2(wFuzz(q*8.),wFuzz(q*8.+5.));
      c=mix(c,vec3(.93,.03,.28),wCut(.66,wFuzz(r))); c=mix(c,vec3(.0,.62,.86),wCut(.68,wFuzz(r*1.1+11.))); c=mix(c,vec3(.72,.9,.03),wCut(.71,wFuzz(r*1.25+23.)));
      return mix(c,ink,wCut(.86,wFuzz(q*15.+3.)));
    }
    // a night sky
    float a=wFuzz(q*1.5)*.6+wFuzz(q*3.6+5.)*.4, b=wFuzz(q*2.2+31.); vec2 g=q*13., i=floor(g); float h=wHash(i);
    c=mix(vec3(.006,.008,.035),vec3(.2,.025,.34),smoothstep(.35,.75,a)); c=mix(c,vec3(.015,.2,.42),smoothstep(.55,.9,b)*.8);
    vec2 d=fract(g)-.5-(vec2(wHash(i+3.),wHash(i+7.))-.5)*.6;
    return c+vec3(.9,.94,1.)*step(.72,h)*smoothstep(.16*(h-.4),0.,length(d))*2.;
  }`;
const V3 = '\nvSpot=position;vWay=normal;';
// Lets a material wear a wrap.
export function wrapped(m) {
  const wrap = { value: 0 }, ink = { value: new THREE.Color('#fff') }, before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    Object.assign(s.uniforms, { wrap, ink });
    s.vertexShader = 'varying vec3 vSpot,vWay;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + V3);
    s.fragmentShader = 'varying vec3 vSpot,vWay;\n' + s.fragmentShader.replace('#include <common>', '#include <common>' + WRAPS).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=livery(diffuseColor.rgb,vSpot,normalize(vWay));');
  };
  m.customProgramCacheKey = () => key + 'wrap';
  Object.assign(m.userData, { wrap, ink });
  return m;
}
// Lets a material take a colour instead of its own.
export function tinted(m) {
  const tint = { value: new THREE.Color('#fff') }, much = { value: 0 }, key = m.customProgramCacheKey();
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tint, much });
    s.fragmentShader = 'uniform vec3 tint;uniform float much;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,tint,much);');
  };
  m.customProgramCacheKey = () => key + 'tint';
  Object.assign(m.userData, { tint, much });
  return m;
}
// Black or white, whichever shows on it.
const seen = new THREE.Color();
export const inkOn = hex => { seen.set(hex); return seen.r * 0.3 + seen.g * 0.59 + seen.b * 0.11 > 0.16 ? '#08090a' : '#f2f2ef'; };
// Metal paint and rims shine; the rest are as glossy as they were.
export const METALS = { '#dfe3e8': [0.09, 1], '#d9a62e': [0.17, 1] }; // [roughness, metalness]
// The colour of the lights now. 'rainbow' goes round.
export const shine = (glow, clock, out = seen) => glow === 'rainbow' ? out.setHSL(clock * 0.22 % 1, 1, 0.5) : out.set(glow || '#000');

// A soft ring of light round a wheel, to go with the bright one in it.
let light;
export const haloed = () => light ||= new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color('#fff') }, power: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'uniform vec3 color;uniform float power;varying vec2 at;void main(){float r=length(at-.5)*2.,d=abs(r-.62);gl_FragColor=vec4(color*power*(exp(-d*d*70.)*.55+exp(-d*7.)*.22)*smoothstep(1.,.8,r),1.);\n#include <colorspace_fragment>\n}',
});
// rim: how far out the bright ring is.
export function halo(rim, x = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).scale(rim / 0.31, rim / 0.31, 1).rotateY(Math.PI / 2).translate(x, 0, 0), haloed());
  m.userData.apart = true;
  m.renderOrder = 3;
  return m;
}

// Puts it on. to: the one material of a copy. what: { paint, wrap, rim, glow }, colours as #rrggbb; rim and glow may be missing.
export function dress(to, { paint, wrap = 0, rim, glow }) {
  const u = to.userData, metal = METALS[paint];
  u.coat.value.set(paint);
  u.ink.value.set(inkOn(paint));
  u.wrap.value = wrap;
  u.feel.value.set(...metal || [0, 0], metal ? 1 : 0);
  const c = seen.set(rim || '#000');
  u.rim.value.set(c.r, c.g, c.b, rim ? 1 : 0);
  u.glow = glow;
  glint(to, 0);
}
// Every frame, for those that change colour.
export function glint(to, clock) {
  const { led, glow } = to.userData, c = shine(glow, clock);
  led.value.set(c.r, c.g, c.b, glow ? 1.6 : 0);
}
// The same on his own bikes. on: materials() of parts.js.
export function dressUp(on, { paint, wrap = 0, rim, glow }) {
  const metal = METALS[paint], shiny = METALS[rim];
  on.paint.color.set(paint);
  on.paint.roughness = metal ? metal[0] : wrap === 6 ? 0.24 : 0.38;
  on.paint.metalness = metal && !wrap ? 1 : 0;
  on.paint.userData.ink.value.set(inkOn(paint));
  on.paint.userData.wrap.value = wrap;
  on.rim.userData.much.value = rim ? 1 : 0;
  if (rim) on.rim.userData.tint.value.set(rim);
  on.rim.roughness = shiny ? shiny[0] : 0.36;
  on.rim.metalness = shiny ? 1 : rim ? 0.25 : 0.7;
  on.led.visible = haloed().visible = !!glow;
}
// night: 0 by day to 1, for how far the light carries.
export function lightUp(on, glow, clock, night) {
  if (!glow) return;
  const c = shine(glow, clock, on.led.color);
  haloed().uniforms.color.value.copy(c);
  haloed().uniforms.power.value = 0.35 + 0.65 * night;
}
