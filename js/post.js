// The camera and the air in front of it, worked out from the finished picture and how far away everything in it is: the soft dark where things
// meet, reflections in wet asphalt, sunlight streaming past things, glow, flare, motion blur, focus and film. level says how much of it:
// 3 all, 2 without reflections and the finest shadows, 1 only glow and colour, 0 nothing. main.js turns it down for a device that can't keep up.
import * as THREE from 'three';
import { HALF, RADIUS } from './track.js';
import { POOL } from './nature.js';
import { LAMPLIGHT } from './night.js';
const UNPACK = 'float unpack_(vec4 v){ return dot(v,vec4(255./256.,255./65536.,255./16777216.,1./16777216.)); }'; // how three.js keeps a shadow map's depths

const VERTEX = 'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), vertexShader: VERTEX, fragmentShader: `precision highp float;precision highp sampler2D;varying vec2 at;\n${fragmentShader}`, depthTest: false, depthWrite: false, toneMapped: false });
const soft = () => new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false });
const PLACE = `uniform sampler2D depth; uniform mat4 lens, unlens;
  vec3 seen(vec2 uv){ vec2 dots=vec2(textureSize(depth,0)); uv=(floor(uv*dots+.01)+.5)/dots; // the middle of the dot it falls in: half-size passes land right between two, and rounding would make bands
    vec4 p=unlens*vec4(vec3(uv,texture2D(depth,uv).r)*2.-1.,1.); return p.xyz/p.w; }
  float grit(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`;

const UP = new THREE.Vector3(0, 1, 0);
// How the whole ride is coloured: each is a table of 24 x 24 x 24 colours that the finished picture is looked up in, as films are graded.
const mix = (a, b, t) => a + (b - a) * t, sat = (c, k) => { const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11; return c.map(v => l + (v - l) * k); }, curve = (v, k) => mix(v, v * v * (3 - 2 * v), k);
const split = (c, low, top, k) => { const l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, d = (1 - l) ** 2 * k, h = l * l * k; return c.map((v, i) => v + (low[i] - 0.5) * d * 0.5 + (top[i] - 0.5) * h * 0.5); };
export const GRADES = [
  ['Natural', null],
  ['Cinema', c => split(sat(c.map(v => curve(v, 0.35)), 1.08), [0.32, 0.52, 0.66], [0.68, 0.53, 0.36], 0.62)],
  ['Miami', c => split(sat(c.map(v => curve(v, 0.2)), 1.28), [0.52, 0.34, 0.72], [0.74, 0.48, 0.5], 0.5)],
  ['Golden hour', c => split(sat(c, 1.12), [0.52, 0.44, 0.42], [0.8, 0.6, 0.26], 0.6).map((v, i) => v * [1.05, 1, 0.9][i])],
  ['Bleach', c => sat(c.map(v => curve(v, 0.85)), 0.42)],
  ['Neon', c => split(sat(c.map(v => curve(v, 0.5)), 1.35), [0.3, 0.42, 0.86], [0.76, 0.44, 0.72], 0.6)],
  ['Film stock', c => split(sat(c, 0.88), [0.5, 0.56, 0.5], [0.62, 0.55, 0.42], 0.5).map(v => 0.035 + v * 0.93)],
  ['Moonlight', c => split(sat(c.map(v => curve(v, 0.3)), 0.6), [0.36, 0.46, 0.72], [0.44, 0.5, 0.62], 0.7).map((v, i) => v * [0.92, 0.98, 1.08][i])],
  ['Vivid', c => sat(c.map(v => curve(v, 0.4)), 1.42)],
];
const SIDE = 24, tables = [];
function table(i) {
  if (tables[i]) return tables[i];
  const data = new Uint8Array(SIDE ** 3 * 4), change = GRADES[i][1] || (c => c);
  for (let b = 0, o = 0; b < SIDE; b++) for (let g = 0; g < SIDE; g++) for (let r = 0; r < SIDE; r++, o += 4) { change([r, g, b].map(v => v / (SIDE - 1))).forEach((v, k) => { data[o + k] = Math.round(Math.min(1, Math.max(0, v)) * 255); }); data[o + 3] = 255; }
  const t = tables[i] = new THREE.Data3DTexture(data, SIDE, SIDE, SIDE);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
export const FILMS = ['None', 'Noir', 'Golden', 'Ice', 'Old print', 'Pop', 'Miami', 'Home video', 'Comic', 'Pixels', 'Night vision', 'Heat camera'];
export class Lens {
  constructor(renderer) {
    this.renderer = renderer;
    this.level = 3;
    // Drawn just as the screen would be, tone and all, so every material looks the same with the lens or without it.
    this.shot = new THREE.WebGLRenderTarget(8, 8, { samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8', depthTexture: new THREE.DepthTexture(8, 8, THREE.UnsignedIntType) });
    this.shot.isXRRenderTarget = true;
    [this.a, this.b, this.c, this.d, this.shade, this.shade2, this.wet, this.beams, this.beams2, this.wet2, this.air, this.air2] = Array.from({ length: 12 }, soft);
    for (const t of [this.a, this.b, this.c, this.d, this.air, this.air2]) t.texture.type = THREE.HalfFloatType; // light has no top
    this.size = new THREE.Vector2();
    this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    this.quad.frustumCulled = false;
    this.stage = new THREE.Scene().add(this.quad);
    const none = null, mat = () => new THREE.Matrix4(), v2 = () => new THREE.Vector2(), v3 = () => new THREE.Vector3();
    this.bright = pass({ map: none, px: v2(), floor: 0.8 }, `uniform sampler2D map;uniform vec2 px;uniform float floor;
      void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec4 e=texture2D(map,at+px*vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)); vec3 s=e.rgb; float m=max(s.r,max(s.g,s.b)), own=1.-e.a; c+=s*smoothstep(floor,1.,m)*.8+s/max(m,.2)*own*(1.2+3.4*own); } gl_FragColor=vec4(c*.25,1.); }`);
    this.blur = pass({ map: none, way: v2() }, `uniform sampler2D map;uniform vec2 way;
      void main(){ vec3 c=texture2D(map,at).rgb*.227; c+=(texture2D(map,at+way*1.385).rgb+texture2D(map,at-way*1.385).rgb)*.316; c+=(texture2D(map,at+way*3.231).rgb+texture2D(map,at-way*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }`);
    // How boxed in each place is by what stands near it: under a car, between his arms and the tank, where a wall meets the ground.
    this.occlude = pass({ depth: none, lens: mat(), unlens: mat(), px: v2(), turn: 0, sun: v3(), touch: 0 }, `${PLACE} uniform vec2 px; uniform float turn, touch; uniform vec3 sun;
      void main(){
        float d=texture2D(depth,at).r; if(d>.99999){ gl_FragColor=vec4(1.); return; }
        vec3 p=seen(at), l=p-seen(at-vec2(px.x,0.)), r=seen(at+vec2(px.x,0.))-p, u=seen(at+vec2(0.,px.y))-p, o=p-seen(at-vec2(0.,px.y));
        vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(o.z)<abs(u.z)?o:u));
        float far=-p.z, reach=min(2.4*lens[1][1]*.5/far,.16), a=grit(gl_FragCoord.xy)*6.2832+turn, sum=0.;
        if(reach<px.y*1.5){ gl_FragColor=vec4(1.); return; }
        for(int i=0;i<11;i++){
          float k=(float(i)+.5)/11.; a+=2.39996; vec2 s=vec2(cos(a)*lens[0][0]/lens[1][1],sin(a))*reach*k*k*1.3+vec2(cos(a),sin(a))*px*1.5;
          vec3 v=seen(at+s)-p; float q=dot(v,v);
          sum+=max(0.,dot(v,n)-.02-far*.0024)/(q+.05)*smoothstep(7.5,1.,q);
        }
        float open_=mix(clamp(1.-sum*.27,0.,1.),1.,smoothstep(130.,260.,far));
        // Small shadows the shadow map is too coarse for: a step towards the sun at a time, until something is in the way.
        if(touch>0.&&far<70.&&dot(n,sun)>.05){
          float slack=min(.2,min(abs(u.z),abs(o.z))+min(abs(l.z),abs(r.z))), step_=(.05+far*.011), // slack: how far off the depth of a sloping place can be, or flat road shades itself in bands
             t=step_*(.4+.6*grit(gl_FragCoord.yx+turn)), hit=0.;
          for(int i=0;i<9;i++){ vec3 s=p+n*(.012+far*.0016)+sun*t; vec4 c=lens*vec4(s,1.); vec2 uv=c.xy/c.w*.5+.5; if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.) break;
            float over=seen(uv).z-s.z; if(over>.01+far*.0012+slack&&over<.35+far*.02){ hit=1.-float(i)/11.; break; } t+=step_; }
          open_*=1.-touch*hit*(1.-smoothstep(40.,70.,far));
        }
        gl_FragColor=vec4(vec3(open_),1.);
      }`);
    this.even = pass({ map: none, depth: none, lens: mat(), unlens: mat(), way: v2() }, `${PLACE} uniform sampler2D map; uniform vec2 way;
      void main(){ float z=seen(at).z, sum=texture2D(map,at).r, all=1.;
        for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 q=at+way*float(i); float w=max(0.,1.-abs(seen(q).z-z)/(.12-z*.012)); sum+=texture2D(map,q).r*w; all+=w; }
        gl_FragColor=vec4(vec3(sum/all),1.); }`);
    // Wet asphalt: follows the light back from each piece of road until it meets something in the picture.
    this.reflect = pass({ depth: none, map: none, lens: mat(), unlens: mat(), world: mat(), view: mat(), bike: v3(), rain: 0, night: 0, turn: 0 }, `${PLACE} uniform sampler2D map; uniform mat4 world, view; uniform vec3 bike; uniform float rain, night, turn;${POOL}
      void main(){
        gl_FragColor=vec4(0.); if(texture2D(depth,at).r>.99999) return;
        vec3 p=seen(at); vec3 w=(world*vec4(p,1.)).xyz;
        float past=abs(w.z)-${HALF}., ring=abs((past>0.?length(vec2(w.x,past)):abs(w.x))-${RADIUS}.);
        if(abs(w.y)>.09||ring>33.) return;
        float stands=rain*(.38+.62*pool(w.xz))+night*.45;
        vec3 eye=world[3].xyz, d=normalize(w-eye); float slope=1.-abs(d.y), fresnel=.09+.91*pow(slope,2.6);
        float j=grit(gl_FragCoord.xy+turn); vec2 ripple=(vec2(grit(gl_FragCoord.yx+31.),j)-.5)*mix(.05,.008,stands);
        vec3 up=normalize(vec3(ripple.x,1.,ripple.y)), q=normalize(mat3(view)*reflect(d,up)), hit=vec3(0.);
        float t=.25+j*.35, got=0., last=0.;
        for(int i=0;i<26;i++){
          vec3 s=p+q*t; vec4 c=lens*vec4(s,1.); vec2 uv=c.xy/c.w*.5+.5;
          if(uv.x<0.||uv.x>1.||uv.y>1.||uv.y<0.||s.z>-.4) break;
          float gapto=seen(uv).z-s.z;
          if(gapto>0.&&gapto<.5+(t-last)*1.4){
            for(int k=0;k<4;k++){ float m=(last+t)*.5; vec3 e=p+q*m; vec4 f=lens*vec4(e,1.); vec2 g=f.xy/f.w*.5+.5; if(seen(g).z>e.z){ t=m; uv=g; } else last=m; }
            vec2 edge=smoothstep(vec2(0.),vec2(.07),uv)*smoothstep(vec2(0.),vec2(.07),1.-uv); got=edge.x*edge.y; hit=texture2D(map,uv).rgb;
            if(night>.5&&distance((world*vec4(p+q*t,1.)).xyz,bike)<7.) got=0.; // he has a mirror of his own at night
            break;
          }
          last=t; t*=1.27;
        }
        got*=clamp(stands*fresnel*1.2,0.,.88); gl_FragColor=vec4(min(hit,.8)*got,got);
      }`);
    // Smooths the reflections, up and down more than across, as rough wet stone does, and only between pieces of the same ground.
    this.smear = pass({ map: none, depth: none, unlens: mat(), lens: mat(), way: v2() }, `${PLACE} uniform sampler2D map; uniform vec2 way;
      void main(){ float z=seen(at).z; vec4 sum=texture2D(map,at); float all=1.;
        for(int i=-5;i<=5;i++){ if(i==0) continue; vec2 q=at+way*float(i); float k=float(i)/5.; float w=(1.-k*k*.7)*max(0.,1.-abs(seen(q).z-z)/(1.-z*.12)); sum+=texture2D(map,q)*w; all+=w; }
        gl_FragColor=sum/all; }`);
    // The air itself. A walk along every line of sight, asking at each step how much light gets there: by day whether the sun reaches it, from the same
    // map the shadows come from; by night how near a street light it is, and whether it is in the beam of his lamp. What the dust there throws back adds up.
    this.haze = pass({ depth: none, unlens: mat(), lens: mat(), world: mat(), shades: none, toCast: mat(), sunny: 0, tint: v3(), toSun: v3(), night: 0, thick: 1, lamp: v3(), aim: v3(), lit: 0, turn: 0 }, `${PLACE} ${UNPACK} uniform sampler2D shades; uniform mat4 world, toCast; uniform vec3 tint, toSun, lamp, aim; uniform float sunny, thick, lit, turn;${LAMPLIGHT}
      void main(){
        vec3 eye=world[3].xyz, end=(world*vec4(seen(at),1.)).xyz, way=end-eye; float far=min(length(way),night>.5?150.:110.); way=normalize(way);
        float j=grit(gl_FragCoord.xy+turn), step_=far/14., g=dot(way,toSun), phase=.12+.88*pow(max(0.,.5+.5*g),7.); vec3 sum=vec3(0.);
        for(int i=0;i<14;i++){
          float t=(float(i)+j)*step_; vec3 p=eye+way*t; float dust=exp(-max(p.y,0.)*.03)*exp(-t*.006);
          if(sunny>0.){ vec4 q=toCast*vec4(p,1.); vec3 s=q.xyz/q.w; float open_=1.; if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.&&s.z<1.) open_=step(s.z-.0006,unpack_(texture2D(shades,s.xy))); sum+=tint*open_*phase*sunny*dust*step_*.011; }
          if(night>.5){ float l=lamplight(p,1.); sum+=vec3(1.,.78,.52)*min(l,2.2)*dust*step_*.0034; }
          if(lit>0.){ vec3 v=p-lamp; float d=length(v), c=dot(v/max(d,.01),aim); sum+=vec3(.95,.97,1.)*lit*smoothstep(.88,.985,c)/(1.+d*d*.006)*dust*step_*.0017*smoothstep(1.2,3.,d); }
        }
        gl_FragColor=vec4(sum*thick,1.);
      }`);
    // Light from the open sky round the sun, dragged outwards past whatever stands in front of it.
    this.shine = pass({ map: none, depth: none, sun: v2(), aspect: 1 }, `uniform sampler2D map, depth; uniform vec2 sun; uniform float aspect;
      void main(){ vec2 o=(at-sun)*vec2(aspect,1.); vec3 c=texture2D(map,at).rgb; gl_FragColor=vec4(step(.99999,texture2D(depth,at).r)*c*c*exp(-dot(o,o)*7.),1.); }`);
    this.stream = pass({ map: none, sun: v2(), far: 1 }, `uniform sampler2D map; uniform vec2 sun; uniform float far;
      void main(){ vec2 s=(sun-at)*far/10.; vec3 c=vec3(0.); float k=1.; for(int i=0;i<10;i++){ c+=texture2D(map,at+s*float(i)).rgb*k; k*=.9; } gl_FragColor=vec4(c/6.5,1.); }`);
    this.last = pass({ map: none, meter: none, night_: 0, depth: none, near: none, wide: none, shade: none, wet: none, beams: none, lens: mat(), unlens: mat(), world: mat(), before: mat(), bike: v3(), sun: v3(), px: v2(), glow: 0.5, rush: 0, clock: 0, warm: 0, blur: 0, drops: 0, flash: 0, alarm: v2(), level: 0, focus: 0, aspect: 1, streaming: 0, neon: 0, past: 0, film: 0, air: none, now: mat(), went: Array.from({ length: 6 }, v3), movers: Array.from({ length: 6 }, () => new THREE.Vector4()), wheels: Array.from({ length: 2 }, () => new THREE.Vector4()), axle: v3(), rolled: 0, table: none, graded: 0, lamp: v3(), aim: v3(), lit: 0 }, `precision highp sampler3D;
      ${PLACE} uniform sampler2D meter,map,near,wide,shade,wet,beams,air; uniform sampler3D table; uniform mat4 now; uniform vec4 movers[6], wheels[2]; uniform vec3 went[6], axle, lamp, aim; uniform float rolled, graded, lit; uniform mat4 world,before; uniform vec3 bike,sun; uniform vec2 px; uniform vec2 alarm; uniform float night_,glow,rush,clock,warm,blur,drops,flash,level,focus,aspect,streaming,neon,past,film;
      // A world of light: every edge in the picture glows, the ground is a grid, and the sky an old arcade's. It spreads out from him.
      vec3 neons(vec3 c){
        float d=texture2D(depth,at).r; vec3 v=seen(at), w=(world*vec4(v,1.)).xyz, eye=world[3].xyz, way=normalize(w-eye); float far=-v.z, off=distance(w.xz,bike.xz);
        bool sky=d>.99999; float reach=sky?900.:off, in_=neon>1990.?1.:smoothstep(0.,14.,neon-reach); if(in_<=0.) return c;
        vec3 o;
        if(sky){
          float h=way.y; o=mix(vec3(.42,.03,.36),vec3(.02,.01,.09),smoothstep(0.,.34,h));
          vec3 s=normalize(vec3(-.25,.15,-1.)); float r=length(way-s)/.2, bar=step(.22+max(0.,.5-(way.y-s.y)*5.)*.3,fract((way.y-s.y)*32.));
          o=mix(o,mix(vec3(1.,.12,.5),vec3(1.,.8,.25),smoothstep(-.18,.18,way.y-s.y)),smoothstep(1.,.97,r)*max(bar,step(.02,way.y-s.y))); o+=vec3(1.,.15,.5)*exp(-max(0.,r-1.)*2.2)*.22;
          vec2 g=floor(way.xy*190.+way.zz*70.); o+=step(.9965,fract(sin(dot(g,vec2(12.98,78.23)))*43758.5))*smoothstep(.1,.35,h)*.8;
        } else {
          float edge=0., halo=0.;
          for(int k=1;k<3;k++){ vec2 q=px*(k==1?1.2:3.6)*max(1.,.0011/px.y); float a=1./seen(at+vec2(q.x,0.)).z,b=1./seen(at-vec2(q.x,0.)).z,e=1./seen(at+vec2(0.,q.y)).z,f=1./seen(at-vec2(0.,q.y)).z, m=1./v.z;
            float bend=(abs(a+b-2.*m)+abs(e+f-2.*m))/abs(m); vec3 cx=texture2D(map,at+vec2(q.x,0.)).rgb-texture2D(map,at-vec2(q.x,0.)).rgb, cy=texture2D(map,at+vec2(0.,q.y)).rgb-texture2D(map,at-vec2(0.,q.y)).rgb;
            float hit=max(smoothstep(.012,.06,bend),smoothstep(.22,.62,length(cx)+length(cy))*.75); if(k==1) edge=hit; else halo=hit; }
          vec3 tint=mix(vec3(.05,.95,1.),vec3(1.,.12,.78),smoothstep(-20.,34.,w.y+sin(w.x*.021+w.z*.013)*26.)); tint=mix(tint,vec3(.62,.3,1.),smoothstep(40.,150.,w.y));
          float fog_=exp(-far*.0028);
          o=c*c*vec3(.1,.08,.22)+vec3(.012,.006,.03)+tint*(edge*1.05+halo*.3)*(.35+.65*fog_);
          vec3 n=normalize(cross(dFdx(w),dFdy(w))); if(abs(n.y)>.8&&w.y<bike.y+2.){ vec2 g=abs(fract(w.xz/9.)-.5)*9., s=fwidth(w.xz)*1.1+.05; float l=max(smoothstep(s.x,0.,4.5-g.x),smoothstep(s.y,0.,4.5-g.y)); o+=vec3(.1,.45,1.)*l*.6*exp(-far*.012); }
          float me=1.-smoothstep(2.6,3.6,distance(w,bike)); o=mix(o,c*1.05+tint*edge*.25,me); // he keeps his own colours
        }
        { float top=max(c.r,max(c.g,c.b)), pure=top-min(c.r,min(c.g,c.b)); o=mix(o,c*1.15,smoothstep(.34,.6,pure)*smoothstep(.5,.8,top)*(sky?step(c.g*1.3,c.r):smoothstep(260.,180.,off))); } // fire, and his echoes, are light already
        o+=vec3(.6,.95,1.)*exp(-abs(neon-reach-7.)*.12)*step(neon,1200.)*.9; // the wave as it passes
        return mix(c,o,in_);
      }
      vec3 disc(vec2 c,float r,vec3 tint){ vec2 o=(at-c)*vec2(aspect,1.); float d=length(o)/r; return tint*smoothstep(1.,.86,d)*(.45+.55*d*d); }
      // Water on the lens: small drops that dry up where they land, and a few that run down. xy: how each one bends the picture
      vec3 water(vec2 p,float t){
        vec3 all=vec3(0.);
        for(int k=0;k<2;k++){ float n=k==0?7.:13.; vec2 q=p*vec2(aspect,1.)*n+float(k)*5.3, id=floor(q); vec3 h=fract(sin(vec3(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3)),dot(id,vec2(419.2,371.9))))*43758.5453);
          float age=fract(t*.13+h.z), here=step(.62,fract(h.x*7.3+floor(t*.13+h.z)*.37)); vec2 o=q-id-.5-(h.xy-.5)*.55; o.y+=age*age*.25*step(.7,h.y); float r=.17*(1.-age*.75)*(.6+.6*h.z), d=length(o*vec2(1.,.86))/r; float in_=here*smoothstep(1.,.8,d); all+=vec3(o/r*in_,in_); }
        vec2 q=vec2(p.x*aspect*5.,p.y*1.4); float col=floor(q.x), h=fract(sin(col*91.7)*4375.5), run=fract(t*(.16+.14*h)+h*7.), y=1.25-run*1.6; vec2 o=vec2(q.x-col-.5-(h-.5)*.5-sin(p.y*22.+h*6.)*.06,(p.y-y)*3.4);
        float d=length(o)/.13, in_=step(.55,h)*smoothstep(1.,.75,d); all+=vec3(o/.13*in_,in_);
        float tail=step(.55,h)*smoothstep(.05,.015,abs(o.x))*step(0.,o.y)*smoothstep(1.4,0.,o.y); all.xy+=vec2(o.x/.05,0.)*tail*.35;
        return all; }
      void main(){
        vec3 drop=drops>.01?water(at,clock/60.)*drops*smoothstep(.12,.34,distance(at,vec2(.5,.45))):vec3(0.); vec2 here=at-drop.xy*vec2(.05/aspect,.05);
        vec2 off=at-.5; float r=dot(off,off)*2., j=grit(gl_FragCoord.xy+clock);
        vec3 c=texture2D(map,here).rgb;
        { vec2 split=off*r*.0032; c.r=texture2D(map,here+split).r; c.b=texture2D(map,here-split).b; } // glass bends each colour a little differently towards the edges
        { // the grain of things, a little clearer than a screen shows it. Not round lamps, or they would ring
          vec3 a=texture2D(map,here+vec2(px.x,0.)).rgb, b=texture2D(map,here-vec2(px.x,0.)).rgb, d=texture2D(map,here+vec2(0.,px.y)).rgb, e=texture2D(map,here-vec2(0.,px.y)).rgb;
          vec3 low=min(min(a,b),min(d,e)), top=max(max(a,b),max(d,e)); float most=max(top.r,max(top.g,top.b));
          c=mix(c,clamp(c+(c*4.-a-b-d-e)*.05,min(low,c)*.94,max(top,c)*1.05),focus>0.?0.:1.-smoothstep(.8,1.,most)); }
        if(level>1.5){
          float d=texture2D(depth,at).r; vec4 v=unlens*vec4(vec3(at,d)*2.-1.,1.); v/=v.w;
          if(focus>0.){ // a long lens for photos: he is sharp, what is far behind or in front is not
            float coc=clamp((1.-focus/max(-v.z,.1))*(v.z<-focus?1.:.7),-1.,1.); coc=sign(coc)*max(0.,abs(coc)-.12);
            float R=abs(coc)*.017, all=1.; float a=j*6.2832;
            if(R>.0012) for(int i=0;i<28;i++){ a+=2.39996; vec2 q=at+vec2(cos(a)/aspect,sin(a))*R*sqrt((float(i)+.5)/28.); float z=-seen(q).z, w=z<-v.z-1.?smoothstep(.1,.5,abs(1.-focus/z)):1.; vec3 s=texture2D(map,q).rgb; w*=1.+4.*pow(max(s.r,max(s.g,s.b)),8.); c+=s*w; all+=w; }
            c/=all;
          }
          vec3 w=(world*vec4(v.xyz,1.)).xyz;
          if(blur>0.){ // where this piece of the world was a moment ago. He and his bike move along with the camera, so they stay sharp
            vec3 old=w; for(int i=0;i<6;i++) if(movers[i].w>0.&&distance(w,movers[i].xyz)<movers[i].w&&w.y>.12){ old=w-went[i]; break; } // cars have a way of their own to go
            for(int i=0;i<2;i++){ vec3 o=w-wheels[i].xyz; float side=dot(o,axle), r_=length(o-axle*side); if(wheels[i].w>0.&&abs(side)<.36&&r_<wheels[i].w&&r_>.16){ // and wheels turn: along the arc each spoke and knob has just swept
              float all=1., sweep_=rolled*blur; for(int k=0;k<9;k++){ float a=-sweep_*(float(k)+j)/9., ca=cos(a), sa=sin(a); vec3 e=wheels[i].xyz+o*ca+cross(axle,o)*sa+axle*side*(1.-ca); vec4 f=now*vec4(e,1.); vec2 q=f.xy/f.w*.5+.5; vec3 x=(world*vec4(seen(q),1.)).xyz-wheels[i].xyz; float in_=step(abs(dot(x,axle)),.42)*step(length(x),wheels[i].w+.1)+.02; c+=texture2D(map,q).rgb*in_; all+=in_; } c/=all; } }
            vec4 was=before*vec4(old,1.); vec2 go=(at-(was.xy/was.w*.5+.5))*blur;
            float keep=w.y>bike.y-.9||distance(w.xz,bike.xz)<1.?smoothstep(4.,6.5,distance(w,bike)):1.;
            go*=keep; float fast=length(go); if(fast>.045) go*=.045/fast;
            if(fast>.0008&&was.w>0.){ float all=1.; for(int i=0;i<8;i++){ vec2 q=here-go*((float(i)+j)/8.); vec3 x=(world*vec4(seen(q),1.)).xyz; float k=smoothstep(3.5,5.,distance(x,bike))+step(x.y,bike.y-.95); k=clamp(k,0.,1.); c+=texture2D(map,q).rgb*k; all+=k; } c/=all; }
          }
          float dark=texture2D(shade,at).r; float lum=dot(c,vec3(.3,.59,.11));
          // Corners are dark, but a pale thing lights its own corners: white walls less so, black cloth more.
          vec3 own=clamp(c*1.1,0.,.9), deep=max(vec3(dark),((dark*(2.0404*own-.3324)+(-4.7951*own+.6417))*dark+(2.7552*own+.6903))*dark);
          c*=mix(vec3(1.),deep*mix(vec3(.93,.96,1.),vec3(1.),dark),1.-smoothstep(.6,1.,lum)*.65);
          if(lit>0.){ vec3 o=w-lamp; float d_=length(o), cone=smoothstep(.87,.985,dot(o/max(d_,.01),aim)); c+=(c*.95+.02)*cone*lit*smoothstep(1.4,4.,d_)/(1.+d_*d_*.0016)*(1.-.6*c); }
          if(level>2.5){ vec4 s=texture2D(wet,at); c=c*(1.-s.a)+s.rgb; }
        } else if(rush>.01){ vec3 z=c; vec2 s=off*rush*r*.05; for(int i=1;i<6;i++) z+=texture2D(map,at-s*float(i)).rgb; c=z/6.; }
        vec3 g=(texture2D(near,at).rgb*.5+texture2D(wide,at).rgb*.75)*glow;
        if(streaming>0.){
          g+=texture2D(beams,at).rgb*streaming;
          if(sun.z>0.){ // inside a real lens the sun bounces about
            vec2 axis=.5-sun.xy; float in_=sun.z*.055;
            g+=in_*(disc(sun.xy+axis*1.35,.05,vec3(.5,.9,.6))+disc(sun.xy+axis*1.7,.1,vec3(.9,.55,.3))*.6+disc(sun.xy+axis*2.3,.035,vec3(.5,.6,1.))+disc(sun.xy+axis*.6,.022,vec3(1.,.8,.5)));
            vec2 o=(at-sun.xy)*vec2(aspect,1.); g+=vec3(1.,.72,.42)*in_*2.*exp(-abs(o.y)*90.)*exp(-abs(o.x)*2.6);
          }
        }
        if(level>1.5) g+=texture2D(air,at).rgb;
        if(neon>0.){ c=neons(c); g*=.45; }
        g*=vec3(1.08,.97,.9); // light scattered inside the camera comes back warm
        c=1.-(1.-min(c,1.))*(1.-min(g,1.));
        if(level>1.5){ float e=clamp(pow(mix(.52,.125,night_)/max(texture2D(meter,vec2(.5)).r,.03),.42),.78,1.34); vec3 n=c*c; n*=e*e; n=n/(1.+n*max(0.,e*e-1.)); c=sqrt(clamp(n,0.,1.)); }
        if(alarm.x+alarm.y>.003){ float foot=pow(1.-at.y,1.7)*.8+.2; // their lights, on the wet road and on everything near
          vec3 shone=vec3(1.,.05,.07)*alarm.x*smoothstep(.75,0.,at.x)+vec3(.08,.2,1.)*alarm.y*smoothstep(.25,1.,at.x); c+=shone*foot*(.1+c*1.25); }
        c*=1.+drop.z*(.25-length(drop.xy)*.45); c+=flash*vec3(.1,.12,.16)*(1.-c);
        float l=dot(c,vec3(.3,.59,.11));
        c=mix(c,c*c*(3.-2.*c),.2);
        if(neon<=0.){ // a real camera is shyer with strong colours than a screen is, blue most of all, and its whites come in slowly
          float top=max(c.r,max(c.g,c.b)), low=min(c.r,min(c.g,c.b)), full=(top-low)/max(top,.04), blue=smoothstep(.0,.25,c.b-max(c.r,c.g*.92));
          float grey=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(grey),(.1+.3*smoothstep(.25,.85,full)+.16*blue)*(1.-.45*night_));
          c=mix(c,vec3(1.)-exp(-c*1.62)*vec3(1.),.28); c=c*.985+.008; }
        c*=mix(vec3(1.),mix(vec3(.965,.99,1.045),vec3(1.025,1.,.965),smoothstep(.15,.75,l)),warm);
        if(graded>.01) c=mix(c,texture(table,clamp(c,0.,1.)*(23./24.)+.5/24.).rgb,graded);
        if(past>.01){ // time running backwards: colder, and torn like an old tape
          float line=fract(at.y*3.-clock*.021), tear=smoothstep(.06,0.,abs(line-.5))*past; vec2 q=at+vec2(tear*.03+(grit(vec2(floor(at.y*240.),clock))-.5)*.006*past,0.);
          vec3 old=vec3(texture2D(map,q+vec2(.004*past,0.)).r,texture2D(map,q).g,texture2D(map,q-vec2(.004*past,0.)).b); float grey=dot(old,vec3(.3,.59,.11));
          c=mix(c,mix(old,vec3(grey),.65)*vec3(.8,1.,1.25)*(.88+.12*sin(at.y*700.))+tear*.12,past); }
        if(film>.5){ // the filters for photos and replays
          float grey=dot(c,vec3(.3,.59,.11));
          if(film<1.5) c=vec3(smoothstep(.03,.92,grey)); // noir
          else if(film<2.5) c=mix(vec3(grey),c,.85)*vec3(1.16,1.02,.8)+vec3(.035,.012,0.); // golden
          else if(film<3.5) c=mix(vec3(grey),c,.7)*vec3(.84,1.,1.2)+vec3(0.,.012,.035); // ice
          else if(film<4.5) c=mix(vec3(.14,.09,.1),vec3(.98,.92,.78),mix(vec3(grey),c,.55)); // old print
          else if(film<5.5){ c=mix(vec3(grey),c,1.55); c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),.55); } // pop
          else if(film<6.5){ vec3 lo=vec3(.09,.02,.2), mid=vec3(.93,.16,.5), hi=vec3(1.,.85,.42); c=grey<.45?mix(lo,mid,grey/.45):mix(mid,hi,(grey-.45)/.55); c=mix(c,vec3(1.),smoothstep(.93,1.,grey)); } // miami
          else if(film>7.5&&film<8.5){ vec3 f=vec3(.3,.59,.11); vec2 q=px*1.3; float l=dot(texture2D(map,at-vec2(q.x,0.)).rgb,f)-dot(texture2D(map,at+vec2(q.x,0.)).rgb,f), u=dot(texture2D(map,at-vec2(0.,q.y)).rgb,f)-dot(texture2D(map,at+vec2(0.,q.y)).rgb,f); vec3 flat_=mix(vec3(grey),c,1.6)*((floor(grey*5.)+.75)/5./max(grey,.02)); vec2 dot_=fract(mat2(.7,.7,-.7,.7)*gl_FragCoord.xy/7.)-.5; flat_*=1.-.3*step(length(dot_),.42*(1.-grey))*step(grey,.6); c=clamp(flat_,0.,1.)*(1.-smoothstep(.07,.2,length(vec2(l,u)))); } // comic
          else if(film>8.5&&film<9.5){ vec2 n=vec2(192.*aspect,192.); vec3 s=texture2D(map,(floor(at*n)+.5)/n).rgb; c=floor(s*7.+.5+(mod(floor(at.x*n.x)+floor(at.y*n.y),2.)-.5)*.5)/7.; } // pixels
          else if(film>9.5&&film<10.5){ float g=pow(grey,.6)*1.25+(grit(at*731.+fract(clock*.13))-.5)*.14; c=vec3(.16,1.,.3)*g*(.9+.1*sin(at.y*700.))*smoothstep(.78,.5,length((at-.5)*vec2(min(aspect,1.3),1.))); } // night vision
          else if(film>10.5){ float h=clamp(grey*1.15,0.,1.); c=h<.25?mix(vec3(.02,.0,.14),vec3(.33,.02,.55),h*4.):h<.5?mix(vec3(.33,.02,.55),vec3(.9,.13,.25),h*4.-1.):h<.75?mix(vec3(.9,.13,.25),vec3(1.,.68,.1),h*4.-2.):mix(vec3(1.,.68,.1),vec3(1.,1.,.86),h*4.-3.); } // heat camera
          else { float line=.9+.1*sin(at.y*900.); c=vec3(texture2D(map,at+vec2(.0035,0.)).r,c.g,texture2D(map,at-vec2(.0035,0.)).b)*.55+c*.45; c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.8)*line*vec3(1.03,1.,.96)+.02; } // home video
        }
        c*=1.-r*r*.24;
        { // what a sensor adds: noise, most of it in the shade, a little of it coloured, and no two pictures alike
          vec2 q=gl_FragCoord.xy+vec2(mod(clock,61.)*7.,mod(clock,53.)*11.); vec3 n=fract(sin(vec3(dot(q,vec2(12.9898,78.233)),dot(q,vec2(39.346,11.135)),dot(floor(q*.5),vec2(73.156,52.235))))*43758.5453)-.5;
          c+=(vec3(n.x+n.y)*.5+vec3(n.z,-n.z*.5,n.y)*.3)*mix(.042,.012,smoothstep(0.,.7,l))*(1.+night_*.5); }
        gl_FragColor=vec4(c,1.);
      }`);
    // The camera's own eye: how bright the whole picture is, got used to over half a second or so.
    this.meter = pass({ map: none, was: none, speed: 1 }, `uniform sampler2D map,was;uniform float speed;
      void main(){ float s=0., all=0.; for(int y=0;y<7;y++) for(int x=0;x<9;x++){ vec2 p=(vec2(x,y)+.5)/vec2(9.,7.), o=p-vec2(.5,.45); float w=exp(-dot(o,o)*3.); vec3 c=texture2D(map,p).rgb; s+=log(dot(c,vec3(.3,.59,.11))+.02)*w; all+=w; }
        gl_FragColor=vec4(mix(texture2D(was,vec2(.5)).r,exp(s/all),speed),0.,0.,1.); }`);
    this.metered = [0, 1].map(() => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); this.fresh = true;
    this.before = new THREE.Matrix4(); this.now = new THREE.Matrix4(); this.was = new THREE.Vector3(1e9, 0, 0);
    this.none = new THREE.Matrix4(); this.hue = new THREE.Vector3(); this.spot = new THREE.Vector3(); this.toward = new THREE.Vector3(); this.count = 0;
  }
  get on() { return this.level > 0; }
  #pass(material, to, set) { for (const k in set) material.uniforms[k].value = set[k]; this.quad.material = material; this.renderer.setRenderTarget(to); this.renderer.render(this.stage, this.eye); }
  // o: { rush: how fast it feels 0..1, clock, dt: seconds since the last picture, glow, floor: how bright a thing has to be to glow, warm, bike, sun: the way to it, or nothing, rain, night, focus: how far off, for a photo }
  draw(scene, camera, o) {
    const { renderer, shot, last } = this, level = o.neon || o.past || o.film ? Math.max(1, this.level) : this.level; // those are made here
    if (!level) return renderer.render(scene, camera);
    const { x: w, y: h } = renderer.getDrawingBufferSize(this.size);
    if (shot.width !== w || shot.height !== h) {
      shot.setSize(w, h);
      for (const [t, n] of [[this.a, 4], [this.b, 4], [this.c, 12], [this.d, 12], [this.shade, 2], [this.shade2, 2], [this.wet, 2], [this.wet2, 2], [this.beams, 4], [this.beams2, 4], [this.air, 3], [this.air2, 3]]) t.setSize(Math.max(1, w / n | 0), Math.max(1, h / n | 0));
    }
    renderer.setRenderTarget(shot);
    renderer.render(scene, camera);
    const shadows = renderer.shadowMap.autoUpdate, map = shot.texture, depth = shot.depthTexture, lens = camera.projectionMatrix, unlens = camera.projectionMatrixInverse, world = camera.matrixWorld, view = camera.matrixWorldInverse;
    renderer.shadowMap.autoUpdate = false;
    this.count = (this.count + 1) % 64;
    const px = new THREE.Vector2(1 / w, 1 / h), turn = this.count * 5.588;
    this.#pass(this.bright, this.a, { map, px, floor: o.floor });
    const { a, b, c, d, shade, shade2, wet, wet2, beams, beams2 } = this;
    const soften = (from, x, y, to) => this.#pass(this.blur, to, { map: from.texture, way: new THREE.Vector2(x / from.width, y / from.height) });
    soften(a, 1, 0, b); soften(b, 0, 1, a);
    soften(a, 1, 0, c); soften(c, 0, 1, d); soften(d, 1.6, 0, c); soften(c, 0, 1.6, d);
    let streaming = 0, flare = 0, hazy = 0;
    const sun = this.spot.set(0, 0, 0);
    this.now.multiplyMatrices(lens, view);
    if (level > 1) {
      const half = new THREE.Vector2(2 / w, 2 / h);
      this.#pass(this.occlude, shade, { depth, lens, unlens, px: half, turn, sun: this.toward.copy(o.light || UP).transformDirection(view), touch: o.light && level > 2 ? 0.55 : 0 });
      this.#pass(this.even, shade2, { map: shade.texture, depth, lens, unlens, way: new THREE.Vector2(half.x, 0) });
      this.#pass(this.even, shade, { map: shade2.texture, way: new THREE.Vector2(0, half.y) });
      if (level > 2 && (o.rain || o.night) && !o.around) {
        this.#pass(this.reflect, wet2, { depth, map, lens, unlens, world, view, bike: o.bike, rain: o.rain, night: o.night, turn });
        this.#pass(this.smear, wet, { map: wet2.texture, depth, lens, unlens, way: new THREE.Vector2(0, half.y * 1.5) });
        this.#pass(this.smear, wet2, { map: wet.texture, way: new THREE.Vector2(half.x, 0) });
        this.#pass(this.smear, wet, { map: wet2.texture, way: new THREE.Vector2(0, half.y * 1.1) });
      }
      else { renderer.setRenderTarget(wet); renderer.setClearColor(0, 0); renderer.clear(); renderer.setClearColor(0, 1); }
      const cast = o.light && o.cast?.shadow.map?.texture;
      hazy = (cast || o.night || o.lit) && !o.focus ? o.haze : 0;
      if (hazy > 0) {
        this.#pass(this.haze, this.air, { depth, lens, unlens, world, shades: cast || null, toCast: o.cast?.shadow.matrix || this.none, sunny: cast ? 1 : 0, tint: this.hue.set(o.cast?.color.r || 1, o.cast?.color.g || 1, o.cast?.color.b || 1), toSun: o.light || UP, night: o.night, thick: hazy, lamp: o.lamp, aim: o.aim, lit: o.lit * 1.6, turn });
        const third = new THREE.Vector2(1 / this.air.width, 1 / this.air.height);
        this.#pass(this.smear, this.air2, { map: this.air.texture, depth, lens, unlens, way: new THREE.Vector2(third.x * 1.3, 0) });
        this.#pass(this.smear, this.air, { map: this.air2.texture, way: new THREE.Vector2(0, third.y * 1.3) });
      }
      if (o.sun) {
        sun.copy(o.sun).multiplyScalar(1000).add(camera.position).applyMatrix4(view);
        const ahead = -sun.z / 1000;
        sun.applyMatrix4(lens).multiplyScalar(0.5).addScalar(0.5);
        const out = Math.max(Math.abs(sun.x - 0.5), Math.abs(sun.y - 0.5));
        if (ahead > 0.1 && out < 1.1) {
          streaming = 0.42 * Math.min(1, (1.1 - out) * 2.5); flare = out < 0.55 ? 1 - Math.max(0, out - 0.4) / 0.15 : 0;
          const at = new THREE.Vector2(sun.x, sun.y);
          this.#pass(this.shine, beams, { map, depth, sun: at, aspect: w / h });
          this.#pass(this.stream, beams2, { map: beams.texture, sun: at, far: 0.55 });
          this.#pass(this.stream, beams, { map: beams2.texture, far: 0.1 });
          this.#pass(this.stream, beams2, { map: beams.texture, far: 0.3 });
        }
      }
    }
    const moved = this.was.distanceTo(camera.position), blur = level > 1 && !o.focus && o.dt > 0 && moved < 12 ? Math.min(1, 0.0135 / o.dt) * (o.shutter ?? 1) : 0;
    if (level > 1 && !(hazy > 0)) { renderer.setRenderTarget(this.air); renderer.setClearColor(0, 1); renderer.clear(); }
    if (level > 1) {
      this.#pass(this.meter, this.metered[1], { map: map, was: this.metered[0].texture, speed: this.fresh || moved > 40 ? 1 : 1 - Math.exp(-Math.max(0, o.dt) * 2.2) });
      this.metered.reverse(); this.fresh = false;
    }
    this.#pass(last, null, { map, depth, meter: this.metered[0].texture, night_: o.night, near: a.texture, wide: d.texture, shade: shade.texture, wet: wet.texture, beams: beams2.texture, lens, unlens, world, before: this.before, bike: o.bike, sun: new THREE.Vector3(sun.x, sun.y, flare * (o.sun ? 1 : 0)),
      px, glow: o.glow, rush: o.rush, clock: o.clock % 97 * 60 | 0, warm: o.warm, blur, drops: o.drops || 0, flash: o.flash || 0, alarm: o.alarm || new THREE.Vector2(), level, focus: o.focus || 0, aspect: w / h, streaming, neon: o.neon || 0, past: o.past || 0, film: o.film || 0,
      air: this.air.texture, now: this.now, movers: o.movers, went: o.went, wheels: o.wheels, axle: o.axle, rolled: Math.max(-0.75, Math.min(0.75, o.rolled || 0)), table: table(o.grade || 0), graded: o.grade ? 1 : 0, lamp: o.lamp, aim: o.aim, lit: o.night || o.lit > 1.5 ? o.lit : 0 });
    this.before.copy(this.now); this.was.copy(camera.position);
    renderer.shadowMap.autoUpdate = shadows;
  }
}
