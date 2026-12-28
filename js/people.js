// People by the road and on the promenade. They stand about, watch him come, film him and cheer when he gets the front up.
// One set of triangles serves all of them: assets/people.js has four bodies in ten poses, a texture row for each. The vertex
// shader picks and blends poses, turns heads and dresses everyone, so a whole crowd is a few draw calls and no work per person here.
import * as THREE from 'three';
import DATA from '../assets/people.js';
import { night as dark, lit as streetlit } from './night.js';

const NEAR = 140, GONE = 900; // up to where a crowd is drawn in full, and where it is too small to see
const CHUNK = 20, SPREAD = 280; // most people in one draw call, and how far apart they may be
const POSES = DATA.poses.length, row = name => DATA.poses.indexOf(name).toFixed(1), v3 = a => `vec3(${a.map(v => v.toFixed(4))})`;
const REACT = { none: 0, film: 1, clap: 2, cheer: 3, filming: 4, walk: 5 }; // what someone does when he sees a wheelie. filming: has the phone up as soon as he comes near

// ---------------------------------------------------------------- unpacking, once for all crowds
let kit;
function unpack() {
  if (kit) return kit;
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), as = (T, s) => new T(bytes(s).buffer);
  const { points: N, parts, low, size } = DATA, index = as(Uint16Array, DATA.index), shapes = as(Uint32Array, DATA.shapes), from = as(Uint16Array, DATA.from), places = as(Float32Array, DATA.places);
  const swap = as(Uint16Array, DATA.swap), about = bytes(DATA.about), texels = new Uint16Array(N * DATA.bodies * POSES * 4);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), twin = new Uint16Array(N);
  for (let r = 0; r < DATA.bodies * POSES; r++) {
    const seen = new Map();
    parts.forEach(([first, count, group], k) => {
      const at = from[r * parts.length + k], o = (r * 6 + group) * 8;
      if (group >= 0) q.fromArray(places, o);
      for (let i = 0; i < count; i++) {
        const w = shapes[at + i], n = first + i;
        p.set(low[0] + (w & 1023) / 1023 * size[0], low[1] + (w >>> 10 & 4095) / 4095 * size[1], low[2] + (w >>> 22) / 1023 * size[2]);
        // Heads, hands, shoes and the phone keep their shape and are only moved.
        if (group >= 0) p.applyQuaternion(q).multiplyScalar(places[o + 7]).add({ x: places[o + 4], y: places[o + 5], z: places[o + 6] });
        p.toArray(pos, n * 3);
        // Where two pieces of cloth meet without a hem, they share a normal.
        twin[n] = n;
        if (group < 0) { if (seen.has(w)) twin[n] = seen.get(w); else seen.set(w, n); }
      }
    });
    nor.fill(0);
    for (let t = 0; t < DATA.near; t += 3) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (let k = 0; k < 3; k++) { const n = twin[index[t + k]] * 3; nor[n] += x; nor[n + 1] += y; nor[n + 2] += z; }
    }
    for (let n = 0; n < N; n++) { // a normal is folded into 8 + 8 bits
      const o = (r * N + n) * 4, m = twin[n] * 3, l = Math.abs(nor[m]) + Math.abs(nor[m + 1]) + Math.abs(nor[m + 2]) || 1;
      let x = nor[m] / l, y = nor[m + 1] / l;
      if (nor[m + 2] < 0) [x, y] = [(1 - Math.abs(y)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (y < 0 ? -1 : 1)];
      for (let k = 0; k < 3; k++) texels[o + k] = Math.round((pos[n * 3 + k] - low[k]) / size[k] * 65535);
      texels[o + 3] = Math.round((x * 0.5 + 0.5) * 255) | Math.round((y * 0.5 + 0.5) * 255) << 8;
    }
  }
  const poses = new THREE.DataTexture(texels, N, DATA.bodies * POSES, THREE.RGBAIntegerFormat, THREE.UnsignedShortType);
  const picture = (data, wide, format) => { const t = new THREE.DataTexture(data, wide, wide, format); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; };
  poses.needsUpdate = true;
  // The place of a point is looked up, so what goes in as its position is its number, and that of the same point on the other side.
  const number = new Float32Array(N * 3).map((_, i) => (i % 3 === 0 ? i / 3 : i % 3 === 1 ? swap[(i - 1) / 3] : 0)), pairs = new THREE.InterleavedBuffer(about, 8);
  return kit = {
    poses, face: picture(bytes(DATA.face), 64, THREE.RGBAFormat), folds: picture(bytes(DATA.folds), 128, THREE.RedFormat),
    index: new THREE.BufferAttribute(index, 1), position: new THREE.BufferAttribute(number, 3),
    about: new THREE.InterleavedBufferAttribute(pairs, 4, 0, false), hold: new THREE.InterleavedBufferAttribute(pairs, 4, 4, true),
  };
}

// ---------------------------------------------------------------- the shaders
const PERSON = `
  uniform highp usampler2D poses; uniform sampler2D wear; uniform vec4 rider, trail, talk; uniform float clock, berth;
  attribute vec4 about, hold, spot, self, mood; attribute vec2 mate;
  float ease(float t){ t=clamp(t,0.,1.); return t*t*(3.-2.*t); }
  void pose(float at, bool swap, float w, inout vec3 p, inout vec3 n){
    if(w<=0.) return;
    uvec4 t=texelFetch(poses,ivec2(int((swap?position.y:position.x)+.5),int(self.z*${POSES.toFixed(1)}+at+.5)),0);
    vec3 q=vec3(t.xyz)/65535.*${v3(DATA.size)}+${v3(DATA.low)}; vec2 e=vec2(float(t.w&255u),float(t.w>>8u))/127.5-1.;
    vec3 m=vec3(e,1.-abs(e.x)-abs(e.y)); if(m.z<0.) m.xy=(1.-abs(m.yx))*vec2(m.x<0.?-1.:1.,m.y<0.?-1.:1.);
    float side=swap?-1.:1.; p+=w*q*vec3(side,1.,1.); n+=w*normalize(m)*vec3(side,1.,1.);
  }
  void spin(float a, inout vec2 v){ float c=cos(a), s=sin(a); v=vec2(c*v.x+s*v.y,c*v.y-s*v.x); } // of x and z, to the left
  void person(out vec3 p, out vec3 n){
    p=n=vec3(0.);
    bool swap=self.y<0.; float tall=abs(self.y), seed=self.w, chat=ease(mate.x), r1=fract(seed*7.31), r2=fract(seed*13.7), r3=fract(seed*29.3), react=mood.y, yaw=spot.w;
    vec3 place=spot.xyz; vec2 ahead=vec2(-sin(yaw),-cos(yaw)), aside=vec2(cos(yaw),-sin(yaw)), to=trail.xz-place.xz;
    float far=length(to), near=smoothstep(165.,115.,far);
    // How taken he is with it: some at once, some a little later. Those who film anyway have the phone up in time.
    float wow=smoothstep(.06+.45*r1,.4+.55*r1,rider.w)*smoothstep(135.,105.,far+20.*r2), go=react<.5||react>4.5?0.:react>3.5?max(wow,smoothstep(125.,80.,far+25.*r2)):wow;
    float up=0., text=0., film=0.;
    if(react>4.5){ // strolls up and down, 12 units each way
      float pace=3.3*tall, along=(mate.x>0.?talk.w:clock-mate.y)*pace+seed*300., leg=mod(along,48.), f=mod(leg,24.), beat=fract(along/(3.4*tall))*4., k=floor(beat), t=beat-k, back=step(24.,leg);
      place.xz+=ahead*(back>.5?12.-f:f-12.); yaw+=3.14159*(back>.5?ease(f/2.):1.-ease(f/2.));
      ahead=vec2(-sin(yaw),-cos(yaw)); aside=vec2(cos(yaw),-sin(yaw)); to=trail.xz-place.xz;
      pose(mod(k,2.)<.5?${row('step')}:${row('pass')},(k>1.5)!=swap,1.-t,p,n);
      pose(mod(k,2.)<.5?${row('pass')}:${row('step')},(k>.5&&k<2.5)!=swap,t,p,n);
    } else {
      // Every half minute or so he stands another way.
      float other=smoothstep(-.06,.06,sin(clock*(.09+.07*r3)+seed*60.)), s=go*2., a; bool films=react<1.5||react>3.5;
      if(s<1.){ a=1.-ease(s); pose(${row('stand')},swap,a*(1.-other),p,n); pose(mood.x,swap,a*other,p,n); text=mood.x>1.5?a*other:0.; a=1.-a; }
      else a=1.-ease(s-1.);
      pose(films?${row('text')}:${row('clap')},swap,a,p,n); // whatever he does, his hands come up in front of him first
      if(films) text+=a;
      if(s>=1.){
        a=1.-a;
        if(films){ film=a; pose(${row('film')},swap,a,p,n); }
        else if(react<2.5){ float beat=ease(.5+.6*sin(clock*(15.+5.*r3)+seed*50.)); pose(${row('clap')},swap,a*(1.-beat),p,n); pose(${row('clapped')},swap,a*beat,p,n); }
        else { // jumping, or only pumping his arms
          float x=sin(clock*(6.6+1.8*r3)+seed*50.), high=r2<.35?.6+.4*smoothstep(-.8,.8,x):smoothstep(-.7,.45,x);
          pose(${row('crouch')},swap,a*(1.-high),p,n); pose(${row('cheer')},swap,a*high,p,n); up=r2<.35?0.:a*max(0.,x-.3)*(.5+.5*r1);
        }
      }
    }
    if(chat>0.){ // talking to him: turned to face him, hands moving while he speaks. talk: how far his mouth is open, his hands, which way he faces, and when he stopped walking
      p*=1.-chat; n*=1.-chat; up*=1.-chat; text*=1.-chat; film*=1.-chat;
      pose(${row('stand')},swap,chat*(1.-talk.y),p,n); pose(${row('clap')},swap,chat*talk.y,p,n);
      yaw+=chat*atan(sin(talk.z-yaw),cos(talk.z-yaw)); ahead=vec2(-sin(yaw),-cos(yaw)); aside=vec2(cos(yaw),-sin(yaw)); to=trail.xz-place.xz;
      if(int(about.x+.5)==0) p.y-=chat*talk.x*.075*smoothstep(.31,.16,about.z/255.);
    }
    n=normalize(n);
    // Breathing; and hair stands out more on some than on others.
    p+=n*hold.z*(int(about.x+.5)==1?mood.w:.016*sin(clock*(1.4+.5*r1)+seed*40.));
    // Turned towards him, the head most and the feet least. The 4 keeps it calm when he goes by close.
    float want=atan(-dot(to,aside),dot(to,ahead)+4.), look=want*near*smoothstep(3.1,2.5,abs(want)), body=react>4.5?0.:clamp(look,-1.3,1.3)*mix(.6,.95,go);
    float head=body+clamp(look-body,-1.05,1.05)+(1.-near)*.45*sin(clock*(.25+.2*r2)+seed*70.)*smoothstep(-.2,.5,sin(clock*.17+seed*90.));
    float nod=near*clamp(atan(trail.y+4.-place.y-4.8*tall,max(far,8.)),-.3,.55)+.4*text*near, aim=nod*hold.y*(hold.w>.5?film:1.);
    p.y-=4.3; { float c=cos(aim), s=sin(aim); p.yz=mat2(c,s,-s,c)*p.yz; n.yz=mat2(c,s,-s,c)*n.yz; } p.y+=4.3;
    float turn=yaw+(hold.x<.5?mix(body*.5,body,hold.x*2.):mix(body,head,hold.x*2.-1.));
    p.xz+=p.y*vec2(.011*sin(clock*(.6+.3*r1)+seed*30.),.009*sin(clock*(.5+.3*r2)+seed*80.)); // never quite still
    p*=vec3(mood.z,1.,mood.z)*tall;
    spin(turn,p.xz); spin(turn,n.xz);
    // Out of his way when he comes too close, and slowly back again
    vec2 off=place.xz-rider.xz, late=place.xz-trail.xz; float shy=max(smoothstep(7.5*berth,2.*berth,length(off)),smoothstep(6.5*berth,2.*berth,length(late)))*(1.-chat); // berth: how much room he needs, less on foot
    place.xz+=normalize(off-ahead*1.5*berth+vec2(1e-3))*shy*2.8*berth; place.y+=up+.12*sin(3.1416*shy);
    p+=place;
  }`;
const DRESS = `
  varying vec3 vTint, vOther; varying vec4 vPart; varying float vKind, vSay;
  void dress(inout vec3 p){
    int part=int(about.x+.5), who=int(self.x+.5); vec4 tint=texelFetch(wear,ivec2(part,who),0);
    if(tint.a<.02) p=spot.xyz+vec3(0.,3.,0.); // nothing of that sort on him
    vSay=ease(mate.x)*talk.x; vTint=tint.rgb; vKind=floor((1.-tint.a)*25.5+.5); vPart=vec4(about.x,about.yzw/255.);
    // A second colour: hair for the brows, skin at the edge of the hair and below a hem, the pattern of a top, the sole of a shoe
    vOther=texelFetch(wear,ivec2(part==0?1:part==10?15:part>3&&part<8?14:0,who),0).rgb;
  }`;
const COLOUR = `
  float rough=.92, fold=0.; vec2 crease=vec2(0.);
  { int part=int(vPart.x+.5); float u=vPart.y, v=vPart.z, kind=floor(vKind+.5); vec3 c=vTint;
    if(part==0){ // the face: kind is how much of a beard there is, and 8 for a woman's
      vec4 f=texture2D(face,vec2(u,v)); float s=f.r*2., side=abs(u-.5)*2., edge=mix(.4,.6,smoothstep(.3,.95,side));
      c=vTint*s; c=mix(c,vTint*(kind>7.?vec3(.86,.42,.42):vec3(.88,.56,.54))*s,f.b*.8);
      float beard=(kind>7.?0.:kind)*.14*smoothstep(edge+.03,edge-.06,v)*(1.-f.b)*(1.-.75*smoothstep(.12,.0,abs(v-.47))*step(side,.2));
      c=mix(c,vOther,max(f.g*(kind>7.?.6:.85),beard)); c=mix(c,vec3(.05,.012,.012),step(.02,vSay)*smoothstep(1.,.6,length(vec2((u-.4925)/.078,(v-.255)/(.012+.05*vSay))))); float eye=smoothstep(.5,.85,f.a); c=mix(c,vec3(1.,.96,.91)*min(f.r,.2),eye); rough=mix(.62,.3,eye);
    } else if(part==1||part==2){ // hair, in strands. Short hair thins out towards its edge
      float w=u*64.+2.5*sin(v*6.+u*11.), fine=clamp(1.3-fwidth(w)*.55,0.,1.);
      c*=.84+.3*v+.4*fine*(.5*sin(w)+.3*sin(w*2.3+v*8.)+.3*sin(u*19.-v*4.));
      if(part==1) c=mix(vOther*.7,c,smoothstep(.17,kind>.5?.44:.3,v+.05*sin(u*60.)*fine)); rough=.72;
    } else if(part==3){ c*=.94+.06*smoothstep(.02,.0,abs(fract(u*3.)-.5)-.47); }
    else if(part>=4&&part<=7){ // tops and skirts
      crease=part==4?vec2(0.,1.):part==7?vec2(1.,1.):vec2(1.,0.); fold=part==7?.8:1.;
      if(part==7&&kind<.5){ crease=vec2(0.); fold=.3; } // trousers
      float k=kind; vec2 g;
      if(part==4&&k!=6.) crease=vec2(1.,1.); // only a hoodie has the hoodie's folds
      if(part==5||part==6) v=1.-v;
      if(k==1.) c=mix(c,vOther,smoothstep(.44,.56,abs(fract(v*7.)-.5)*2.));
      else if(k==2.&&part==4) { g=vec2(.46*sin(3.14*u),(v-.63)*1.9); float d=length(g); c=mix(c,vOther,step(u,.5)*max(smoothstep(.15,.142,d)*smoothstep(.028,.036,abs(g.y)),smoothstep(.02,.012,abs(g.y))*smoothstep(.21,.2,g.x))); } // a round badge with a bar across
      else if(k==3.) c=mix(c,vOther,smoothstep(.5,.7,abs(fract(v*17.)-.5)*2.));
      else if(k==4.&&part==4) c=mix(c,vOther,smoothstep(.6,.61,v));
      else if(k==5.&&part!=6){ g=vec2(u*9.,v*(part==7?14.:13.)); vec2 cell=floor(g); g=fract(g)-.5+.25*sin(cell.yx*vec2(7.3,3.9)); c=mix(c,vOther,1.-smoothstep(.2,.3,length(g))); }
    }
    else if(part==8||part==9){ crease=vec2(0.); fold=part==8?.25+.4*smoothstep(.04,.2,v):.65; if(kind>.5&&(part==9||v>kind*.05)){ c=vOther; fold=0.; rough=.62; } }
    else if(part==10){ c=v<.17?vOther:c; rough=.6; }
    else if(part==11){ rough=.25; if(u>.8) c=vec3(.02); else if(v>.76&&v<.95&&u>.3&&u<.46) c=vec3(.03); }
    else if(part==12) rough=.62;
    else if(part==13) rough=.12;
    if(kind>8.5&&part>4&&part<10){ fold=0.; rough=.62; } // bare skin
    { // Weave, stitching, pockets and soles, as far off as they can still be made out
      float sharp=1.-smoothstep(.004,.02,max(fwidth(u),fwidth(vPart.z))), y=vPart.z; vec2 q=abs(fract(vec2(u*90.+y*40.,y*120.))-.5);
      if(sharp>0.){
        if(part>=4&&part<=9&&fold>0.) c*=1.+sharp*(.14*(q.x+q.y-.5));
        if(part==4){ float open=1.-smoothstep(.0,.006,abs(u-.25)); c*=1.-sharp*(kind==6.?.35:0.)*open*step(.3,y); c*=1.-sharp*.22*(1.-smoothstep(.004,.012,abs(y-.06)))*step(.4,abs(fract(u*70.)-.5)+.25); }
        if(part==7&&kind<.5){ vec2 k=abs(vec2(abs(u-.5)-.24,y-.72))-vec2(.07,.13); float edge=abs(max(k.x,k.y)); c*=1.-sharp*.35*(1.-smoothstep(.003,.012,edge)); c*=1.-sharp*.3*(1.-smoothstep(.002,.008,abs(fract(u*2.)-.5))); }
        if(part==10&&v>.45) c*=1.-sharp*.3*step(.5,fract(v*13.))*(1.-smoothstep(.07,.1,abs(u-.5)));
      }
    }
    crease=(crease+.02+.96*vec2(u,vPart.z))*.5;
    if(fold>0.){ // worn and washed: folds that hold shadow, colour gone from the seams, never one flat tone
      float deep=texture2D(folds,crease).r-.5, worn=.5+.5*sin(u*23.+vTint.r*40.+2.*sin(vPart.z*17.))*sin(vPart.z*29.+vTint.g*30.);
      c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),.2+.16*worn); c*=(1.+fold*.95*deep)*(.88+.16*worn); }
    else if(part==0||kind>8.5) c*=vec3(1.)+vec3(.05,-.02,-.03)*sin(u*31.+3.*sin(vPart.z*19.)); // skin is never one colour
    diffuseColor.rgb=c*vPart.w;
  }`;
// Folds bend the light as well. Heights are in game units, so they are as deep from any distance.
const CREASE = `
  if(fold>0.){
    vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), a=cross(py,normal), b=cross(normal,px); vec2 dx=dFdx(crease), dy=dFdy(crease);
    float h=texture2D(folds,crease).r, det=dot(px,a); vec2 d=vec2(texture2D(folds,crease+dx).r-h,texture2D(folds,crease+dy).r-h)*.1*fold;
    normal=normalize(abs(det)*normal-sign(det)*(d.x*a+d.y*b));
  }`;

function materials(uniforms, lit) {
  const cloth = new THREE.MeshStandardMaterial({ roughness: 0.9, defines: { STANDARD: '', CLEAN: '' } });
  cloth.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${PERSON}${DRESS}`)
      .replace('#include <beginnormal_vertex>', 'vec3 stood, objectNormal; person(stood,objectNormal); dress(stood);').replace('#include <begin_vertex>', 'vec3 transformed=stood;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D face, folds; uniform float dark; varying vec3 vTint, vOther; varying vec4 vPart; varying float vKind, vSay;')
      .replace('#include <color_fragment>', `${COLOUR}\n#include <color_fragment>`) // first, so that night still takes the colour out
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${CREASE}`)
      .replace('#include <emissivemap_fragment>', 'if(vPart.x>10.5&&vPart.x<11.5) totalEmissiveRadiance+=vPart.y>.8?vec3(.22,.27,.33)*(.6+dark):vec3(1.,.96,.88)*dark*24.*step(.8,vPart.z)*step(vPart.z,.9)*step(.2,vPart.y)*step(vPart.y,.29);\n#include <emissivemap_fragment>'); // screens, and at night the lamp beside the lens
  };
  cloth.customProgramCacheKey = () => 'people';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${PERSON}${DRESS}`).replace('#include <begin_vertex>', 'vec3 transformed, way; person(transformed,way); dress(transformed);');
  };
  depth.customProgramCacheKey = () => 'people depth';
  return [lit ? lit(cloth, 0.55) : cloth, depth];
}

// ---------------------------------------------------------------- who they are
const SKIN = ['#e3b697', '#d9a683', '#cf9a73', '#c18a61', '#ab744c', '#93633f', '#7b4d31', '#674029', '#543220'];
const HAIR = ['#14100e', '#1d1512', '#2e1e15', '#4a3020', '#6b482c', '#8f6b41', '#b8935c', '#87431f', '#8b8782'];
const TOPS = ['#f2f0eb', '#17181b', '#8f9499', '#22304d', '#7fa8cc', '#d8c7a6', '#66714a', '#b23a36', '#d9a441', '#2f6f73', '#e3a9ae', '#a99bc9', '#d9713f', '#2f5a3c', '#5b7ba3', '#e9dfc9', '#7a2f3d', '#c9d3c0'];
const JEANS = ['#33476b', '#4d678f', '#6f8bad', '#1b1c20', '#2a3447', '#8b8f93', '#a58c66', '#5a5f48', '#d9d2c3'], SHORTS = ['#b9a47e', '#24304a', '#1d1e22', '#66704f', '#7d9abb', '#e6e0d2', '#a85a43', '#8a8d90', '#3f6d74'];
const DRESSES = ['#e0a93a', '#f1eee6', '#b8403c', '#26365a', '#4f8069', '#d98f94', '#7e93c4', '#1a1b1f', '#d6783f', '#93b7a6'], CAPS = ['#efece4', '#18191c', '#223353', '#a93430', '#c6b48f', '#4a6350', '#5f7fa6'];
const SHOES = ['#eeece6', '#eeece6', '#1c1d20', '#8d9094', '#c9b896', '#a63a36', '#3a4d70'], LENSES = ['#0c0d10', '#1c130e', '#20262e'];
const dice = seed => { let s = (Math.abs(seed) * 1e4 | 0) * 2654435761 >>> 0 || 1; return () => { s = s + 0x6d2b79f5 >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const at = new THREE.Vector3(), mix = new THREE.Color(), hex = c => mix.set(c).getHex(THREE.SRGBColorSpace);

// Colours for the sixteen parts, in the order of the regions in the data. The last 8 bits: 0 leaves the part out, 255 is plain, and every
// 10 below that is another kind: a pattern on a top, a beard on a face, how short the shorts are, 9 for bare skin.
function outfit(rnd, react, i) {
  const pick = list => list[Math.floor(rnd() * list.length)], often = p => rnd() < p, kind = k => 255 - k * 10;
  const body = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3][Math.floor(rnd() * 11)], man = body < 2, tone = Math.min(8, Math.floor(((i * 0.618 + rnd() * 0.3) % 1) ** 1.25 * 9.5)), skin = SKIN[tone]; // spread out, so that people side by side differ
  const hair = tone > 5 ? HAIR[Math.floor(rnd() * 2)] : pick(tone > 3 ? HAIR.slice(0, 4) : HAIR), top = pick(body === 3 ? DRESSES : TOPS);
  let second = pick(TOPS); while (second === top) second = pick(TOPS);
  const bare = [skin, kind(9)], legs = pick(body === 1 && often(0.75) ? SHORTS : JEANS), cap = often([0.22, 0.45, 0.14, 0.12][body]), tied = man ? often(0.07) : true;
  const print = body === 0 ? 6 : [[0, 1, 2, 2, 3, 0, 4], [0, 0, 1, 3, 0, 2], [0, 0, 5, 5, 0, 3]][body - 1][Math.floor(rnd() * [7, 6, 6][body - 1])], cloth = [top, kind(print)];
  const contrast = body === 0 && often(0.2) || body === 1 && often(0.15), sleeve = contrast ? [second, kind(0)] : body === 0 ? [top, kind(0)] : often(body === 1 ? 0.92 : body === 2 ? 0.6 : 0.3) ? [top, kind(print === 6 ? 0 : print)] : bare;
  const fore = body === 0 || sleeve !== bare && often(body === 3 ? 0 : 0.14) ? sleeve : bare, one = body !== 3 || often(0.6), skirt = one ? [top, kind(print || 7)] : [pick(JEANS.concat(SHORTS)), kind(7)]; // 7: a plain skirt, not trousers
  const short = body === 1 ? !JEANS.includes(legs) : body === 2 && often(0.42), sandals = body && often(0.2), shoe = pick(SHOES), phone = react === REACT.film || react === REACT.filming;
  const parts = [
    [skin, kind(!man ? 8 : often(0.42) ? 1 + Math.floor(rnd() * 6) : 0)], [hair, kind(tied && !man ? 0 : 1)], [hair, tied ? 255 : 0], [pick(CAPS), cap ? 255 : 0], cloth, sleeve, fore, body === 3 ? skirt : [legs, 255],
    body === 3 ? bare : [legs, body === 2 && short ? kind(4 + Math.floor(rnd() * 3)) : 255], body === 3 || short ? bare : [legs, 255], [sandals ? skin : shoe, 255], [pick(['#121316', '#d9dadd', '#3a4a63', '#c9a78f']), phone ? 255 : 0],
    [skin, 255], [pick(LENSES), often([0.14, 0.34, 0.28, 0.3][body]) ? 255 : 0], [second, 255], [sandals ? pick(['#2a211b', '#6b4a30']) : often(0.8) ? '#e9e7e1' : shoe, 255],
  ];
  // How far the hair stands out: flat under a cap, and round if it is tightly curled
  const puff = cap ? -0.035 : tone > 4 && often(0.35) ? 0.08 + rnd() * 0.1 : (rnd() - 0.4) * 0.03;
  return { body, parts, puff, tall: (man ? 0.95 : 0.93) + rnd() * 0.11, wide: 0.96 + rnd() * 0.09, look: [body, top, legs, print === 3 ? 1 : print % 6] };
}

export class People {
  // spots: [{ x, y, z, yaw, act: 'stand' | 'film' | 'cheer' | 'walk', seed? }]. Yaw 0 looks along -z, and more turns to the left.
  // Someone who walks goes up and down along the way he faces, 12 units each way.
  constructor(spots, { phone = false, night = dark, lit = streetlit } = {}) {
    const { poses, face, folds, index, position, about, hold } = unpack();
    this.group = new THREE.Group();
    this.chunks = [];
    this.up = 0;
    this.nearest = 999; // how far off the nearest of them are
    this.near = phone ? NEAR * 0.75 : NEAR;
    const wear = new Uint8Array(16 * 4 * Math.max(1, spots.length)), texture = new THREE.DataTexture(wear, 16, Math.max(1, spots.length));
    this.uniforms = { poses: { value: poses }, face: { value: face }, folds: { value: folds }, wear: { value: texture }, rider: { value: new THREE.Vector4(0, 0, 1e5, 0) }, trail: { value: new THREE.Vector4(0, 0, 1e5, 0) }, clock: { value: 0 }, talk: { value: new THREE.Vector4() }, berth: { value: 1 }, dark: night };
    const [cloth, depth] = materials(this.uniforms, lit), last = [];
    const folk = spots.map((s, i) => {
      const seed = s.seed ?? (Math.sin(s.x * 12.9898 + s.z * 78.233 + i * 3.7) * 43758.5453 % 1 + 1) % 1, rnd = dice(seed + 0.0137 * i);
      const react = { film: REACT.filming, cheer: REACT.cheer, walk: REACT.walk }[s.act] ?? [REACT.none, REACT.film, REACT.clap, REACT.cheer, REACT.clap][Math.floor(rnd() * 5)];
      // Nobody has the colours of the last few beside him, or the body and the pattern of the last two, as far as it goes.
      let o; for (let n = 0; n < 24; n++) { o = outfit(rnd, react, i); if (s.man !== undefined && o.body < 2 !== s.man) { n -= 0.7; continue; } if (last.every((l, k) => l[1] !== o.look[1] && l[2] !== o.look[2] && (k > 1 || l[0] !== o.look[0] && !(l[3] && l[3] === o.look[3])))) break; }
      last.unshift(o.look); last.length = Math.min(last.length, 5);
      o.parts.forEach(([c, a], k) => { const h = hex(c), at = (i * 16 + k) * 4; wear[at] = h >> 16; wear[at + 1] = h >> 8 & 255; wear[at + 2] = h & 255; wear[at + 3] = a; });
      const phoned = o.parts[11][1] && rnd() < 0.8;
      return { s, man: o.body < 2, seed: seed % 1, tall: o.tall, walk: react === REACT.walk, lag: 0, spot: [s.x, s.y || 0, s.z, s.yaw || 0], self: [i, o.tall * (rnd() < 0.5 ? -1 : 1), o.body, seed % 1], mood: [phoned ? DATA.poses.indexOf('text') : DATA.poses.indexOf('easy'), react, o.wide, o.puff] };
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    // Halved along the longer side until few enough are left, close enough together
    const split = list => {
      if (!list.length) return;
      const span = k => { const v = list.map(f => f.s[k]); return Math.max(...v) - Math.min(...v); }, x = span('x'), z = span('z');
      if (list.length > CHUNK || Math.max(x, z) > SPREAD && list.length > 4) {
        const k = x > z ? 'x' : 'z', half = Math.ceil(list.length / 2);
        list.sort((a, b) => a.s[k] - b.s[k]); split(list.slice(0, half)); split(list.slice(half));
        return;
      }
      const g = new THREE.InstancedBufferGeometry();
      g.setIndex(index); g.setAttribute('position', position); g.setAttribute('about', about); g.setAttribute('hold', hold);
      for (const k of ['spot', 'self', 'mood']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(f => f[k])), 4));
      { const mate = g.attributes.mate = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2); mate.setUsage(THREE.DynamicDrawUsage); list.forEach((f, i) => { f.mate = mate; f.i = i; }); }
      g.instanceCount = list.length;
      const box = new THREE.Box3().setFromPoints(list.map(f => new THREE.Vector3(f.spot[0], f.spot[1] + 3, f.spot[2])));
      if (list.some(f => f.mood[1] === REACT.walk)) box.expandByScalar(12);
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      g.boundingSphere.radius += 6.5; // arms, jumps and steps back
      const mesh = new THREE.Mesh(g, cloth);
      mesh.customDepthMaterial = depth;
      mesh.receiveShadow = true;
      mesh.userData.box = box;
      // Shadows are cast by the light version.
      mesh.onBeforeShadow = () => g.setDrawRange(DATA.near, DATA.far);
      mesh.onAfterShadow = () => this.show(mesh);
      this.group.add(mesh);
      this.chunks.push(mesh);
      this.show(mesh, false);
    };
    split([...folk]);
    this.folk = folk; // in the order of the spots
    this.mate = null; this.stuff = { texture, cloth, depth };
  }
  // Where somebody is now, and which way he looks: the same sums as in the shader.
  where(f, o = {}) {
    o.x = f.spot[0]; o.z = f.spot[2]; o.y = f.spot[1]; o.yaw = f.spot[3];
    if (!f.walk) return o;
    const along = ((f === this.mate ? this.uniforms.talk.value.w : this.uniforms.clock.value - f.lag) * 3.3 * f.tall + f.seed * 300) % 48, k = along % 24, back = along >= 24, to = back ? 12 - k : k - 12, t = Math.min(1, k / 2), e = t * t * (3 - 2 * t);
    o.x -= Math.sin(o.yaw) * to; o.z -= Math.cos(o.yaw) * to; o.yaw += Math.PI * (back ? e : 1 - e);
    return o;
  }
  // Somebody he talks to stops and turns to him; nobody: whoever it was goes on.
  meet(f) {
    const t = this.uniforms.talk.value;
    if (this.mate && this.mate !== f) this.left = this.mate;
    this.mate = f;
    if (f) { if (f === this.left) this.left = null; else { f.chat = 0; t.w = this.uniforms.clock.value - f.lag; } }
  }
  dispose() { for (const { geometry: g } of this.chunks) { g.setIndex(null); for (const k of ['position', 'about', 'hold']) g.deleteAttribute(k); g.dispose(); } for (const k in this.stuff) this.stuff[k].dispose(); } // what every crowd shares stays
  show(mesh, full = mesh.castShadow) { mesh.castShadow = full; if (full) mesh.geometry.setDrawRange(0, DATA.near); else mesh.geometry.setDrawRange(DATA.near, DATA.far); }
  // Where he is, and up: how much there is to see, 0..1. 1 is a wheelie, or being in the air.
  update(dt, clock, { x, y, z, up }) {
    const { rider, trail } = this.uniforms, t = trail.value;
    up = +up || 0;
    this.up += (up - this.up) * (1 - Math.exp(-dt * (up > this.up ? 4.5 : 1))); // it takes them a while to calm down
    this.uniforms.clock.value = clock % 7200;
    for (const f of [this.mate, this.left]) if (f) {
      f.chat = Math.min(1, Math.max(0, (f.chat || 0) + dt * (f === this.mate ? 3.2 : -3.2)));
      if (f.chat === 0 && f === this.left) { f.lag = this.uniforms.clock.value - this.uniforms.talk.value.w; this.left = null; } else if (f.chat === 0) f.chat = 1e-3;
      f.mate.setXY(f.i, f.chat, f.lag); f.mate.needsUpdate = true;
    }
    rider.value.set(x, y, z, this.up);
    if (Math.hypot(x - t.x, z - t.z) > 80) t.set(x, y, z, 0); // he was put somewhere else
    t.lerp(rider.value, 1 - Math.exp(-dt * 4));
    this.nearest = 999;
    for (const mesh of this.chunks) {
      const far = mesh.userData.box.distanceToPoint(at.set(x, y, z));
      this.nearest = Math.min(this.nearest, far);
      mesh.visible = far < GONE;
      this.show(mesh, far < this.near);
    }
  }
}
