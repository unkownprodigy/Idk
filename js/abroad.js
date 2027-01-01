// Draws a real place round him, square by square as he rides, from what atlas-worker.js builds: the ground, streets with their paint, pavements,
// buildings, shops, trees, lamps, lights at the crossings, parked cars and people. globe.js is the same place for the physics.
import * as THREE from 'three';
import { patch } from './kit.js';
import { Mesher, tube, box, at } from './mesher.js';
import { lit, night, dusk, level, Glows } from './night.js';
import { rain, snow, POOL } from './nature.js';
import { broadleaf, cell } from './city.js';
import { paintSigns } from './signs.js';
import { model, carPaint, COLOURS } from './vehicles.js';
import { KINDS } from './traffic.js';
import { People } from './people.js';
import { LOOKS } from './town.js';
import { buildRamps } from './world.js';
import { Globe } from './globe.js';
import { Drive } from './drive.js';
import { SIGHTS, SCREENS, raise } from './sights.js';
import { Rails } from './rails.js';
import { scooter } from './rigs.js';
import { Z, N, WIDE, DUNE, across, down, latOf, lonOf, sizeOf, dune, country } from './atlas.js';

const BAND = 'float band(float x,float at,float half_,float soft){return 1.-smoothstep(half_-soft,half_+soft,abs(x-at));}';
// How much light the lamps along a street throw on it. r: across, along, half its width, how far the next crossing is.
const LAMPS = `float pools(vec4 r){ float m=floor((r.y-40.)/96.+.5), s=0.; for(int i=-1;i<=1;i++){ float n=m+float(i); if(n<0.) continue; vec2 q=vec2(r.x-(mod(n,2.)<.5?1.:-1.)*(r.z-4.8),r.y-40.-n*96.); s+=exp(-dot(q,q)/330.)+.22*exp(-dot(q,q)/1500.); } return s; }`;
const SKIRT = 16;
const SHOPS = ['surf', 'tacos', 'coffee', 'pizza', 'barber', 'bikes', 'diner', 'tattoo', 'ice', 'arcade', 'market', 'lobby'];
const M = new THREE.Matrix4(), Q = new THREE.Vector3(), LOOK = new THREE.Vector3(), COLOUR = new THREE.Color(), ONE = new THREE.Vector3();

// A flat square of n by n, that the ground's shader lifts into hills. y is -1 along its skirt, which hides the joins.
const sheets = {};
function sheet(n) {
  if (sheets[n]) return sheets[n];
  const pos = [], idx = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) pos.push(i / n, 0, j / n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  for (const f of [k => [k, 0], k => [n, k], k => [n - k, n], k => [0, n - k]]) { const q = pos.length / 3; for (let k = 0; k <= n; k++) { const [i, j] = f(k); pos.push(i / n, 0, j / n, i / n, -1, j / n); } for (let k = 0; k < n; k++) { const a = q + k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3)); g.setIndex(idx);
  return sheets[n] = g;
}

export class Abroad {
  constructor({ scene, world, renderer, camera, mirror, phone }) {
    Object.assign(this, { scene, world, renderer, camera, mirror, phone });
    this.globe = new Globe(); this.drive = new Drive(this.globe);
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    this.reach = phone ? 2300 : 4300;
    this.on = false; this.id = this.trip = 0; this.asked = new Map(); this.waiting = new Map(); this.jobs = []; this.crowds = new Map(); this.since = 9; this.nearest = 999; this.trouble = '';
  }

  // ---- The worker, or the same code here if there can't be one.
  ask(m) {
    if (!this.worker) {
      try {
        const w = new Worker(new URL('./atlas-worker.js', import.meta.url), { type: 'module' });
        w.onmessage = ({ data: { id, out, error } }) => { const f = this.waiting.get(id); this.waiting.delete(id); if (f) error ? f[1](new Error(error)) : f[0](out); };
        w.onerror = e => { e.preventDefault?.(); this.worker = 'here'; for (const [, f] of this.waiting) f[2](); this.waiting.clear(); };
        this.worker = w;
      } catch { this.worker = 'here'; }
    }
    if (this.worker === 'here') return import('./atlas-worker.js').then(w => w.answer(m));
    return new Promise((ok, no) => { const id = ++this.id; this.waiting.set(id, [ok, no, () => this.ask(m).then(ok, no)]); this.worker.postMessage({ ...m, id }); });
  }

  // ---- What everything is made of. Made the first time he goes somewhere.
  make() {
    if (this.stuff) return;
    const { world: { parts: P }, mirror } = this;
    const wet = { mirror: { value: mirror.target.texture }, lay: { value: mirror.lay }, around: mirror.around, stones: { value: P.stones } };
    this.style = { yellow: { value: 1 }, left: { value: 0 }, paved: { value: new THREE.Color(1, 1, 1) } };
    const common = { night, dusk, rain, snow, slabs: { value: P.slabs }, pavers: { value: P.pavers }, ...wet, ...this.style };
    const strips = (map, body, more, order, offset) => {
      const m = new THREE.MeshStandardMaterial({ roughness: 0.88, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset * 4, normalMap: P.asphaltN, normalScale: new THREE.Vector2(1, 1) });
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, common, { photo: { value: map } });
        s.vertexShader = 'attribute vec4 road; attribute vec2 look; varying vec4 vRoad; flat varying vec2 vLook; varying vec3 vSpot;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot=(modelMatrix*vec4(position,1.)).xyz; vRoad=road; vLook=look;').replace('#include <uv_vertex>', 'vNormalMapUv=(modelMatrix*vec4(position,1.)).xz/11.;');
        s.fragmentShader = `varying vec4 vRoad; flat varying vec2 vLook; varying vec3 vSpot; uniform sampler2D photo, slabs, pavers, mirror, stones; uniform mat4 lay; uniform float night, dusk, rain, snow, around, yellow, left; uniform vec3 paved;\n${BAND}${LAMPS}${POOL}\nfloat wet=0., stand=0., painted=0.; vec3 stone=vec3(.5);\n` + s.fragmentShader
          .replace('#include <map_fragment>', body)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*(.72+.56*stone.g); roughnessFactor=mix(roughnessFactor,.6,painted); roughnessFactor=mix(roughnessFactor,mix(.3,.05,stand),max(rain,night*.45)*(1.-.4*painted));')
          .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,max(rain,night*.6)*.9));')
          .replace('#include <emissivemap_fragment>', 'if(vLook.y>.25||vRoad.z>30.) totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.55)*(night*3.1+dusk*.5)*pools(vRoad);')
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
            reflectedLight.directSpecular*=1.-.8*night;
            if(around>.5){ float level_=clamp(dot(nonPerturbedNormal,normalize(vViewPosition)),0.,1.), flat_=smoothstep(.995,.9995,inverseTransformDirection(nonPerturbedNormal,viewMatrix).y), stands=max(rain*(.38+.62*stand),night*.4)*(1.-.35*painted), much=clamp(stands*flat_*(.07+.93*pow(1.-level_,3.2))*1.2,0.,.85)*(1.-smoothstep(300.,900.,length(vViewPosition)));
              if(much>.004){ vec4 q=lay*vec4(vSpot,1.); vec2 at=q.xy/q.w+(stone.xy-.5)*mix(.03,.004,stand)*vec2(.5,1.); float grit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), long_=mix(.085,.018,stand); vec3 t=vec3(0.);
                for(int i=0;i<6;i++){ float k=(float(i)+grit)/6.-.5; t+=min(texture2D(mirror,at+vec2(k*.004*sin(float(i)*2.4),k*long_)).rgb,vec3(3.)); }
                reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,t/6.,much); reflectedLight.directDiffuse*=1.-much*.7; reflectedLight.indirectDiffuse*=1.-much*.7; } }`);
      };
      m.customProgramCacheKey = () => 'strips' + order;
      return m;
    };
    // Asphalt. look: 0 no paint, 1 two ways, 2 one way, 3 a motorway; and 10 more where people cross.
    const road = strips(P.asphalt, `{
      vec2 p=vSpot.xz; vec3 near=texture2D(photo,p/11.).rgb, broad=texture2D(photo,p.yx/61.).rgb; stone=mix(texture2D(stones,p/7.3).rgb,texture2D(stones,p.yx/19.7+.31).rgb,.4);
      float x=vRoad.x, y=vRoad.y, h=vRoad.z, g=vRoad.w, a=abs(x), soft=max(fwidth(x),.02), aw=max(fwidth(y),.03), kind=mod(vLook.x,10.), over=step(9.5,vLook.x);
      float grain=near.r*3.2, patchy=smoothstep(.12,.36,broad.r);
      near*=1.-.65*(1.-.22/max(texture2D(photo,p/11.,5.).r,.05));
      vec3 c=near*mix(vec3(1.04,1.,.95),vec3(.9,1.02,1.),dusk)*(.56+.42*patchy);
      // How the lanes lie: cars stand along the sides in town, and what is left is shared out.
      float curb=kind>2.5?2.4:vLook.y>.25&&h>12.?7.:.8, room=h-curb, wide_=kind>1.5?2.*room:room, lanes=max(1.,floor(wide_/10.2+.35)), lane=wide_/lanes, from=kind>1.5?x+room:a;
      float cell_=from/lane, line=abs(fract(cell_+.5)-.5)*lane, inside_=step(.5,cell_)*step(cell_,lanes-.5), mid=abs(abs(fract(cell_)-.5)*lane);
      float open_=smoothstep(12.8,13.2,g), far_=1.-smoothstep(.5,2.5,soft);
      c*=1.-.16*band(mid,2.6,1.1,1.2); c*=1.-.1*band(mid,0.,.8,1.1); c*=1.-.3*smoothstep(h-3.4,h-.4,a);
      { vec2 slot=vec2(floor(p.x/17.),floor(p.y/43.)); vec3 r=fract(sin(vec3(dot(slot,vec2(12.71,31.17)),dot(slot,vec2(26.95,18.33)),dot(slot,vec2(11.35,27.19))))*4375.85); vec2 q=vec2(mod(p.x,17.)-8.5-(r.y-.5)*6.,mod(p.y,43.)-14.-r.z*18.), e=abs(q)-vec2(1.5+r.y*3.,2.4+r.z*8.); float rim_=max(e.x,e.y), some=step(r.x,.13);
        c*=1.-some*(1.-smoothstep(0.,soft+.03,rim_))*(.18+.2*r.z); c*=1.-some*.5*band(rim_+grain*.05,0.,.08,soft+.03);
        float hole=length(q-vec2(2.,9.)), here_=step(.76,r.y)*(1.-some); if(here_>0.&&hole<1.35){ float lid=1.-smoothstep(1.,1.+soft,hole); c=mix(c*.72,vec3(.07,.065,.06)*(.7+.6*step(0.,sin(q.x*9.)*sin(q.y*9.))),lid); } }
      float snake=dew(p*vec2(.35,.09)+3.)+dew(p*vec2(1.3,.4))*.18, thin=fwidth(snake); c*=1.-.34*smoothstep(.007+thin*1.2,.0,abs(snake-.62))*min(1.,.009/(thin+.002))*smoothstep(.45,.7,dew(p*vec2(.05,.02)));
      float dash=smoothstep(0.,aw,mod(y,kind>2.5?40.:30.))*(1.-smoothstep(10.,10.+aw,mod(y,kind>2.5?40.:30.)));
      float white=0., gold=0.;
      if(kind>.5){
        white+=band(line,0.,.17,soft)*inside_*dash*open_;
        if(kind<1.5){ float both=band(a,.42,.16,soft)*open_; if(yellow>.5) gold+=both; else white+=band(a,0.,.19,soft)*open_*(h>14.?1.:dash); }
        if(kind>2.5){ float edge=band(a,room+.6,.2,soft); if(yellow>.5&&x*(1.-2.*left)<0.) gold+=edge; else white+=edge; }
        else if(yellow<.5&&vLook.y<.4) white+=band(a,h-1.2,.16,soft);
        if(over>.5){ white+=band(g,6.2,3.4,aw)*band(mod(x+400.,2.7),1.35,.68,soft)*step(a,h-.6);
          float to=sign(dFdx(g)*dFdx(y)+dFdy(g)*dFdy(y)), mine=kind>1.5?1.:step(0.,-to*x*(1.-2.*left)); white+=band(g,12.3,.62,aw)*mine*step(a,h-.6); }
      }
      float worn=smoothstep(.16,.3,near.r+broad.r*.5)*.55+.38; painted=clamp(white+gold,0.,1.)*worn;
      c=mix(c,mix(vec3(.62,.6,.55),vec3(.6,.33,.05),step(white,gold))*(.75+grain*.08),painted);
      c*=mix(1.,.62+.76*stone.r,1.-.4*painted);
      stand=pool(p)*rain; wet=max(rain*(.62+.38*stand),night*.5)*(1.-.4*painted); c*=1.-.45*wet;
      diffuseColor.rgb=mix(c,mix(c,vec3(dot(c,vec3(.3,.59,.11))),.35)*.6,night*.7);
    }`, '', 'road', -2);
    // Pavements, either side of the asphalt, with their kerb; or a path of its own (look 20), or a dirt track (21).
    const path = strips(P.sand, `{
      vec2 p=vSpot.xz; float a=abs(vRoad.x), h=vRoad.z, soft=max(fwidth(vRoad.x),.02), kind=vLook.x; stone=texture2D(stones,p/7.3).rgb; vec3 c;
      if(kind>20.5){ vec3 s=texture2D(photo,p/23.).rgb; c=s*vec3(.62,.5,.38)*(.7+.6*texture2D(photo,p.yx/97.).g); c*=1.-.22*band(a,2.6,1.2,1.); float edge=smoothstep(h-1.6,h,a+dew(p*.7)*1.6); if(edge>.55) discard; }
      else if(kind>19.5&&vLook.y<.35){ vec3 s=texture2D(photo,p/19.).rgb; c=vec3(dot(s,vec3(.3,.59,.11)))*vec3(.98,.93,.84)*.85; }
      else { vec3 slab=kind>19.5?texture2D(pavers,p/15.).rgb:texture2D(slabs,p/18.).rgb; float grey=dot(slab,vec3(.3,.59,.11));
        c=mix(vec3(grey),slab,.35)*vec3(1.1,1.05,.99)*paved*(.72+.5*texture2D(slabs,p.yx/162.).g);
        if(kind<19.5){ float k=a-h; c=mix(c,vec3(.46,.45,.43)*(.8+grey*.5),1.-smoothstep(.95,1.05+soft,k)); c*=1.-.6*(1.-smoothstep(.0,.25+soft,k)); c*=1.-.35*band(k,1.05,.05,soft); } }
      stand=pool(p)*rain*.6; wet=rain*.6; c*=1.-.4*wet; diffuseColor.rgb=mix(c,mix(c,vec3(dot(c,vec3(.3,.59,.11))),.35)*.6,night*.7);
    }`, '', 'path', -1);

    // The ground: grass, sand, rock, snow, paving and water, by what the map says is there.
    const waves = { value: 0 }; this.waves = waves;
    this.ground = t => {
      const heights = new THREE.DataTexture(t.heights, WIDE, WIDE, THREE.RGBAFormat, THREE.FloatType), mask = new THREE.DataTexture(t.mask, t.maskSize, t.maskSize); heights.needsUpdate = true;
      mask.magFilter = mask.minFilter = THREE.LinearFilter; if (t.maskSize > 1) { mask.generateMipmaps = true; mask.minFilter = THREE.LinearMipmapLinearFilter; } mask.needsUpdate = true;
      const m = new THREE.MeshStandardMaterial({ roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }), corner = { value: new THREE.Vector3() };
      m.userData = { heights, mask, corner, same: 'ground' };
      m.onBeforeCompile = s => {
        Object.assign(s.uniforms, common, { heights: { value: heights }, mask: { value: mask }, corner, waves, sandy: { value: P.sand }, grassy: { value: P.green }, earth: { value: P.straw }, rocky: { value: P.asphalt } });
        s.vertexShader = `uniform sampler2D heights; uniform vec3 corner; varying vec3 vSpot, vUpward; varying vec2 vFrac, vWild;
          void hill(vec2 f,out float h,out vec2 slope){ vec2 g=clamp(f*${N}.+2.5,1.,${(WIDE - 3.001).toFixed(3)}), i=floor(g), u=g-i, v=1.-u; vec4 ax=vec4(v.x*v.x*v.x,3.*u.x*u.x*u.x-6.*u.x*u.x+4.,3.*v.x*v.x*v.x-6.*v.x*v.x+4.,u.x*u.x*u.x)/6., ay=vec4(v.y*v.y*v.y,3.*u.y*u.y*u.y-6.*u.y*u.y+4.,3.*v.y*v.y*v.y-6.*v.y*v.y+4.,u.y*u.y*u.y)/6.;
            vec4 dx=vec4(-v.x*v.x,3.*u.x*u.x-4.*u.x,-3.*v.x*v.x+4.*v.x,u.x*u.x)*.5, dy=vec4(-v.y*v.y,3.*u.y*u.y-4.*u.y,-3.*v.y*v.y+4.*v.y,u.y*u.y)*.5; h=0.; slope=vec2(0.); vWild=vec2(0.);
            for(int b=0;b<4;b++) for(int a=0;a<4;a++){ vec4 s=texelFetch(heights,ivec2(i)+ivec2(a-1,b-1),0); h+=s.r*ax[a]*ay[b]; vWild+=s.gb*ax[a]*ay[b]; slope+=s.r*vec2(dx[a]*ay[b],ax[a]*dy[b]); } slope*=${N}./corner.z; }\n` + s.vertexShader
          .replace('#include <beginnormal_vertex>', 'vec3 flat_=(modelMatrix*vec4(position.x,0.,position.z,1.)).xyz; float high_; vec2 slope_; vFrac=(flat_.xz-corner.xy)/corner.z; hill(clamp(vFrac,0.,1.),high_,slope_); vec3 objectNormal=normalize(vec3(-slope_.x,1.,-slope_.y)); vUpward=objectNormal;')
          .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal=normalize((viewMatrix*vec4(objectNormal,0.)).xyz);')
          .replace('#include <begin_vertex>', `vec3 transformed=vec3(position.x,high_-.03+position.y*${SKIRT}.,position.z); vSpot=vec3(flat_.x,high_,flat_.z);`);
        s.fragmentShader = `varying vec3 vSpot, vUpward; varying vec2 vFrac, vWild; uniform sampler2D mask, sandy, grassy, earth, rocky, slabs, pavers, mirror, stones; uniform mat4 lay; uniform float night, dusk, rain, snow, waves, around; uniform vec3 paved;\n${BAND}${POOL}
          float water=0., sands=0., rough_=.95; vec3 lean=vec3(0.);\n` + s.fragmentShader
          .replace('#include <map_fragment>', `{
            vec2 p=vSpot.xz; vec4 k=texture2D(mask,vFrac); float far=length(vViewPosition), steep=1.-vUpward.y, bushy=smoothstep(.52,.84,k.r), trees_=smoothstep(.86,1.,k.r);
            float n1=dew(p*.013), n2=dew(p*.06+4.), n3=dew(p*.31+9.), blend=n1*.5+n2*.3+n3*.2;
            vec3 sandC=mix(texture2D(sandy,p/21.).rgb,texture2D(sandy,p.yx/87.).rgb,.45)*vec3(1.12,.94,.72);
            vec3 grassC=mix(texture2D(grassy,p/17.).rgb,texture2D(grassy,p.yx/71.).rgb,.4)*mix(vec3(.62,.7,.42),vec3(.86,.82,.5),smoothstep(.35,.7,blend));
            vec3 earthC=mix(texture2D(earth,p/19.).rgb,texture2D(earth,p.yx/83.).rgb,.4)*vec3(.95,.86,.7);
            vec3 rockC=vec3(texture2D(rocky,vec2(p.x+p.y,vSpot.y)*.05).r+texture2D(rocky,p/41.).r)*vec3(1.05,.95,.84)*.95;
            float dry_=vWild.x, layers=dew(vec2(vSpot.y*.045+n1*.7,3.))*.6+dew(vec2(vSpot.y*.17+n2*.6,p.x*.004))*.4;
            // Open country nobody drew anything on: meadow where it rains, and red-brown scrub where it doesn't.
            vec3 openC=mix(mix(grassC,earthC,smoothstep(.45,.8,blend)*.55),mix(sandC*mix(vec3(.72,.56,.5),vec3(.8,.74,.7),smoothstep(.3,.7,n1)),earthC*vec3(.72,.68,.58),smoothstep(.4,.66,n2*.55+n3*.45)*.75),dry_);
            vec3 c=mix(openC,mix(grassC,earthC*vec3(.75,.78,.55),dry_*.7),bushy); c=mix(c,c*vec3(.62,.66,.5),trees_*.8);
            sands=1.-smoothstep(.0,.4,k.r); c=mix(c,sandC,sands);
            float bare=smoothstep(.16,.34,steep+(n3-.5)*.08)*(1.-sands); c=mix(c,mix(rockC,rockC*mix(vec3(1.15,.72,.5),vec3(1.2,.9,.68),layers),dry_),bare);
            float white_=vWild.y*smoothstep(.45,.2,steep+(n2-.5)*.2); c=mix(c,vec3(.8,.84,.9),white_);
            vec3 slab=texture2D(slabs,p/18.).rgb; float grey=dot(slab,vec3(.3,.59,.11)); vec3 paving=mix(vec3(grey),slab,.35)*vec3(1.04,1.,.95)*paved*(.68+.5*texture2D(slabs,p.yx/162.).g);
            c=mix(c,paving,smoothstep(.42,.6,k.g)*(1.-bushy));
            water=smoothstep(.45,.6,k.b); vec3 deep=mix(vec3(.035,.06,.065),vec3(.03,.075,.085),n1); c=mix(c,c*.55,smoothstep(.2,.45,k.b)); c=mix(c,deep,water);
            if(sands>0.&&far<420.){ float w=dot(p,vec2(.18,1.))*1.15+dew(p*.09)*5.+dew(p*.4)*.9, fade=sands*(1.-smoothstep(120.,420.,far))*(1.-smoothstep(.12,.3,steep)); lean.z+=cos(w)*.13*fade; c*=1.+.05*sin(w+.8)*fade; }
            if(water>0.){ vec2 q=p*.09+waves*vec2(.12,.07); float e=.35; float a=dew(q)+.5*dew(q*2.3-waves*.2), b=dew(q+vec2(e,0.))+.5*dew((q+vec2(e,0.))*2.3-waves*.2), d=dew(q+vec2(0.,e))+.5*dew((q+vec2(0.,e))*2.3-waves*.2); lean+=vec3(a-b,0.,a-d)*.16*water*(1.-smoothstep(300.,2400.,far)); }
            rough_=mix(mix(.95,.8,sands),.07,water); rough_=mix(rough_,.6,rain*.5*(1.-water));
            diffuseColor.rgb=mix(c,mix(c,vec3(dot(c,vec3(.3,.59,.11))),.35)*.55,night*.8);
          }`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough_;')
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular*=1.-.8*night*(1.-water);')
          .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(normalize(vUpward+lean),0.)).xyz);');
      };
      m.customProgramCacheKey = () => 'ground of a real place';
      return m;
    };

    // Trees near and far, lamps, traffic lights, rocks: a few shapes each, moved to wherever they are needed next.
    const many = (g, m, n, shadow) => { const o = new THREE.InstancedMesh(g, m, n); o.count = 0; o.frustumCulled = false; o.castShadow = shadow; o.receiveShadow = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; };
    const tree = broadleaf(), phone = this.phone;
    this.trees = tree.map(([g, m]) => many(g, m, phone ? 44 : 230, true));
    { // the same crown out of a few big leaves
      const [[wood, bark], [crown, leaf]] = tree, take = [], src = crown, six = 6; for (let q = 0; q < src.attributes.position.count / six; q += phone ? 7 : 5) take.push(q);
      const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color', 'uv']) { const a = src.attributes[k], n = a.itemSize, out = new Float32Array(take.length * six * n); take.forEach((q, i) => { for (let v = 0; v < six; v++) for (let c = 0; c < n; c++) out[(i * six + v) * n + c] = a.array[(q * six + v) * n + c]; if (k === 'position') { const mid = [0, 1, 2].map(c => { let s = 0; for (let v = 0; v < six; v++) s += out[(i * six + v) * 3 + c] / six; return s; }); for (let v = 0; v < six; v++) for (let c = 0; c < 3; c++) { const o = (i * six + v) * 3 + c; out[o] = mid[c] * (c === 1 ? 1 : 0.86) + (out[o] - mid[c]) * 1.9; } } }); g.setAttribute(k, new THREE.BufferAttribute(out, n)); }
      const stem = new Mesher().add('wood', tube([0, 0, 0], [0.3, 15, 0], 1, 0.5, 4), '#6d5a48').geometry('wood');
      this.woods = [[stem, bark], [g, leaf]].map(([g, m]) => many(g, m, phone ? 520 : 3200, false));
    }
    const post = new Mesher(), head = new Mesher();
    post.add('trim', tube([0, 0, 0], [0, 1.6, 0], 0.62, 0.5, 8), '#2b2d31').add('trim', tube([0, 1, 0], [0, 23, 0], 0.3, 0.2, 6), '#2f3136').add('trim', tube([0, 23, 0], [0, 24.2, -6], 0.15, 0.12, 5), '#2f3136').add('trim', box(0.9, 0.35, 2.6), '#2f3136', at(0, 24.3, -6.4));
    head.add('glow', box(0.7, 0.1, 2.2), '#fff', at(0, 24.08, -6.4));
    this.posts = [many(post.geometry('trim'), P.trims, 420, true), many(head.geometry('glow'), P.bulb, 420, false)];
    const pole = new Mesher(), bulbs = ['#ff3a2a', '#ffb52e', '#4dffa0'].map(() => new Mesher()); // a traffic light: an arm over the road
    pole.add('trim', tube([0, 0, 0], [0, 18, 0], 0.36, 0.26, 7), '#2f3136').add('trim', tube([0, 17.6, 0], [-9, 18.4, 0], 0.2, 0.15, 6), '#2f3136');
    for (const [x, y] of [[-8.6, 16.6], [-0.9, 11]]) { pole.add('trim', box(1.6, 4.4, 1), '#17181a', at(x, y, 0)); [[1.35, '#ff3a2a'], [0, '#ffb52e'], [-1.35, '#4dffa0']].forEach(([dy, c], i) => { pole.add('trim', new THREE.CircleGeometry(0.52, 10), '#1c1512', at(x, y + dy, 0.52)); bulbs[i].add('glow', new THREE.CircleGeometry(0.54, 10), c, at(x, y + dy, 0.55)); }); }
    this.poles = many(pole.geometry('trim'), P.trims, 90, true); this.bulbs = bulbs.map(b => many(b.geometry('glow'), P.bright, 90, false));
    this.rocks = P.rock && many(P.rock[0], P.rock[1], 150, true); this.palms = P.palm.map(([g, m, far]) => [many(g, m, 60, true), many(far, m, 200, false)]);
    this.kinds = Object.keys(KINDS).filter(k => !['semi', 'truck', 'bus', 'police', 'cop'].includes(k) && !KINDS[k].tow);
    this.cars = this.kinds.map(kind => [true, false].map(near => {
      const n = near ? 24 : phone ? 60 : 170, g = model(kind, near), m = many(g, carPaint(), n, near);
      for (const [k, size] of [['paint', 3], ['lamps', 4], ['motion', 4]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage));
      return m;
    }));
    this.scoots = [true, false].map(near => many(scooter(near), P.trims, near ? 40 : phone ? 60 : 160, near)); for (const o of this.scoots) o.setColorAt(0, COLOUR.set('#fff'));
    this.rails = new Rails(this.group, P, phone);
    this.shade = many(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), 200, false); this.shade.renderOrder = 1;
    this.glows = new Glows(this.group, 1100);
    const blocky = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, flatShading: true, side: THREE.DoubleSide }), 0.6); // roofs come without normals
    this.stuff = { road, path, wall: P.front, roof: blocky, shops: {}, screen: this.screens() };
  }
  shopfronts(place) {
    return this.stuff.shops[place] ||= (() => { const s = paintSigns(place); return lit(new THREE.MeshStandardMaterial({ map: s.colour, emissiveMap: s.light, roughnessMap: s.gloss, emissive: '#ffffff', roughness: 0.95, side: THREE.DoubleSide }), 0.6); })();
  }
  // Big lit screens, for the squares that are known for them. Everything on them is made up.
  screens() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'), F = '"Roboto Condensed", "Arial Narrow", sans-serif';
    [['REARBOUND', '#0b0b0d', '#ffffff', 'OWN THE RIDE'], ['VOLTA', '#e3122b', '#fff', 'DRINK IT COLD'], ['夜光', '#0a1a4a', '#5ef0ff', 'NIGHT GLOW'], ['NOVA', '#f4c20d', '#111', 'THE MUSICAL'],
      ['KAZE', '#0e7a53', '#eafff4', '風'], ['ONE WHEEL', '#ff4f9a', '#fff', 'IN CINEMAS NOW'], ['MIDNIGHT FM', '#2a0f52', '#d9b3ff', '96.6'], ['雷', '#111', '#ffe14f', 'RAI ENERGY']].forEach(([name, back, ink, small], i) => {
      const x = i % 2 * 512, y = (i >> 1) * 256, k = g.createLinearGradient(x, y, x + 512, y + 256); k.addColorStop(0, back); k.addColorStop(1, new THREE.Color(back).offsetHSL(0.06, 0, 0.12).getStyle()); g.fillStyle = k; g.fillRect(x, y, 512, 256);
      for (let j = 0; j < 9; j++) { g.fillStyle = ink; g.globalAlpha = 0.06; g.beginPath(); g.arc(x + 256 + Math.cos(j * 2.4) * 190, y + 128 + Math.sin(j * 1.7) * 90, 20 + j * 8, 0, 7); g.save(); g.clip(); g.fillRect(x, y, 512, 256); g.restore(); } g.globalAlpha = 1;
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 150; do { s -= 6; g.font = `800 ${s}px ${F}`; } while (g.measureText(name).width > 440); g.fillText(name, x + 256, y + 112); g.font = `600 34px ${F}`; g.fillText(small, x + 256, y + 212);
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }); this.show = { value: 0 };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, { show: this.show, night, dusk }); s.vertexShader = 'attribute vec2 which; flat varying vec2 vWhich;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWhich=which;');
      s.fragmentShader = 'uniform float show, night, dusk; flat varying vec2 vWhich;\n' + s.fragmentShader.replace('#include <map_fragment>', `{ float t=show/7.+vWhich.x, n=floor(t), w=smoothstep(0.,.08,fract(t)); vec3 c[2]; for(int i=0;i<2;i++){ float k=mod(n+float(i)-1.+vWhich.y,8.); vec2 q=vec2((mod(k,2.)+clamp(vMapUv.x,.004,.996))/2.,1.-(floor(k/2.)+1.-clamp(vMapUv.y,.004,.996))/4.); c[i]=texture2D(map,q).rgb; }
        vec2 d=fract(vMapUv*vec2(180.,90.))-.5; float close_=1.-smoothstep(.2,.6,fwidth(vMapUv.x*180.)); diffuseColor.rgb=mix(c[0],c[1],step(vMapUv.x,w))*(1.-close_*.45*smoothstep(.3,.5,max(abs(d.x),abs(d.y))))*(.95+dusk*.8+night*.9); }`); };
    return m;
  }

  // ---- Going there. where: { lat, lon, yaw } or { dunes: true }. Gives back where he starts: { x, z, yaw }.
  async go(where) {
    if (where.arena) return this.build(where);
    this.leave(); this.make();
    const { globe } = this, turn = ++this.id; this.turn = turn; this.on = true; this.place = where; this.dunes = globe.dunes = !!where.dunes; this.trouble = '';
    const side = 2 ** Z, cx = this.dunes ? where.x ?? 0.5 : across(where.lon) * side, cy = this.dunes ? where.y ?? 0.5 : down(where.lat) * side;
    this.middle = [cx, cy]; globe.centre(cx, cy, this.dunes ? DUNE : sizeOf(where.lat), 0);
    const land = this.dunes ? { style: 9 } : country(where.lat, where.lon);
    this.look = land; this.style.yellow.value = land.middle; this.style.left.value = land.left ? 1 : 0; this.style.paved.value.set(land.style === 1 ? '#fff6e6' : land.style === 2 ? '#e4e6e6' : '#ffffff');
    this.signs = land.style === 1 || land.style === 3 && where.lat > 42 && where.lat < 51.2 && where.lon < 8 ? 'paris' : land.style === 2 ? 'tokyo' : '';
    this.bare = new Map(); this.sights = []; this.world.leave(true, this.phone ? 1.05 : 1.75); this.camera.far = this.phone ? 3600 : 7500; this.camera.updateProjectionMatrix(); this.group.visible = true;
    const M0 = [0, 20000], first = this.wanted(M0[0], M0[1], this.phone ? 260 : 700);
    let loaded = 0; this.progress?.(0);
    await Promise.all(first.map(([x, y]) => this.fetch(x, y).then(() => this.progress?.(++loaded / first.length))));
    if (this.turn !== turn) throw new Error('stopped');
    if (!globe.at(0, 20000)) throw new Error('map');
    while (this.jobs.length) this.jobs.shift()();
    if (this.dunes || this.busy(0, 20000) < 0.04) { const more = this.wanted(0, 20000, this.phone ? 1500 : 3600); let n = 0; await Promise.race([Promise.all(more.map(([x, y]) => this.fetch(x, y).then(() => this.progress?.(++n / more.length)))), new Promise(ok => setTimeout(ok, 9000))]); if (this.turn !== turn) throw new Error('stopped'); while (this.jobs.length) this.jobs.shift()(); }
    // Open country is seen from far off, and costs little to draw.
    this.wild = this.dunes || this.busy(0, 20000) < 0.04 && !this.look.dense; this.reach = this.phone ? this.wild ? 3600 : 2300 : this.wild ? 8600 : 4300;
    this.world.leave(true, this.wild ? this.phone ? 1.7 : 3.4 : this.phone ? 1.05 : 1.75); this.camera.far = this.phone ? this.wild ? 5200 : 3600 : this.wild ? 12000 : 7500; this.camera.updateProjectionMatrix();
    return this.start(where);
  }
  start(where) {
    const { globe } = this; let x = where.px ?? 0, z = where.pz ?? 20000, yaw = where.yaw ?? 0;
    if (this.dunes) { // at the foot of a ramp, a good way back
      let best = null, far = 1e9; for (const r of globe.jumps(x, z, 2500)) { const d = Math.hypot(r.wx - x, r.wz - z); if (d < far) { far = d; best = { x: r.wx, z: r.wz + 210 }; } } if (best) ({ x, z } = best); return { x, z, yaw: 0 };
    }
    const s = globe.street(x, z, 1, 2600) || globe.street(x, z, 0, 2600);
    if (s && !where.exact) { yaw = s.yaw; const c = Math.abs(Math.atan2(Math.sin(yaw - (where.yaw ?? 0)), Math.cos(yaw - (where.yaw ?? 0)))) > Math.PI / 2 && !s.e.one; if (c) yaw += Math.PI; const side = (s.e.one ? 0 : Math.max(3, s.e.half / 2 - 1)) * (s.left ? -1 : 1);
      globe.level = s.y + 4; for (let k = 0; k < 14; k++) { const back = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 14, px = s.x + Math.cos(yaw) * side + Math.sin(yaw) * back, pz = s.z - Math.sin(yaw) * side + Math.cos(yaw) * back; x = px; z = pz; if (globe.roomy(px, pz)) break; } }
    const sight = where.face && SIGHTS.find(o => o.name === where.face); if (where.face === 'way') yaw = where.yaw; else if (sight) yaw = Math.atan2(x - (across(sight.lon) * 2 ** Z * globe.size - globe.ox), z - (down(sight.lat) * 2 ** Z * globe.size - globe.oz));
    return { x, z, yaw };
  }
  // Somewhere that was made for the game: arena.js says what is where, and stage.js draws it. Both are fetched the first time he goes.
  async build(where) {
    const turn = ++this.trip, [{ arenaOf }, { Arena }, { Stage }] = await Promise.all([import('./places.js'), import('./arena.js'), import('./stage.js')]); this.progress?.(0.3); await new Promise(ok => setTimeout(ok, 30));
    if (this.trip !== turn) throw new Error('stopped');
    this.leave(); this.trip = turn; const a = arenaOf(where.arena), arena = new Arena(a.make(where.o || {})), { start } = arena.spec; this.stage ||= new Stage(this);
    Object.assign(this, { on: true, place: where, dunes: true, arena, home: this.globe, globe: arena, trouble: '', nearest: 999 });
    const far = (a.far || 1) * (this.phone ? 0.8 : 1); this.world.leave(true, far * 1.4); this.camera.far = Math.min(9000, 2800 * far); this.camera.updateProjectionMatrix();
    const { level } = arena; this.stage.build(arena); arena.level = level; this.progress?.(0.7);
    return { x: start.x, z: start.z + 20000, yaw: start.yaw, y: level, hour: a.hour };
  }
  leave() {
    if (this.arena) { this.stage.clear(); this.globe = this.home; this.arena = null; }
    this.turn = 0; if (!this.on) return;
    this.on = false; this.group.visible = false; for (const t of [...this.globe.tiles.values()]) this.drop(t); this.asked.clear(); this.jobs.length = 0; for (const c of this.crowds.values()) this.group.remove(c.group), c.dispose(); this.crowds.clear(); for (const s of this.sights || []) this.group.remove(s.mesh), s.mesh.geometry.dispose(); this.sights = [];
    this.world.leave(false); this.camera.far = 2600; this.camera.updateProjectionMatrix(); this.nearest = 999;
  }
  // The squares that come within `reach` of a place, the nearest first.
  wanted(x, z, reach) {
    const { globe } = this, T = globe.size, [px, pz] = globe.spot(x, z), r = reach / T, out = [];
    for (let j = Math.floor(pz - r); j <= Math.floor(pz + r); j++) for (let i = Math.floor(px - r); i <= Math.floor(px + r); i++) { const dx = Math.max(i - px, 0, px - i - 1), dz = Math.max(j - pz, 0, pz - j - 1), far = Math.hypot(dx, dz) * T; if (far <= reach) out.push([i, j, far]); }
    return out.sort((a, b) => a[2] - b[2]);
  }
  async fetch(tx, ty) {
    const k = this.globe.key(tx, ty), turn = this.turn; if (this.asked.has(k)) return this.asked.get(k);
    const size = this.globe.size, clear = [];
    if (!this.dunes) for (const s of SIGHTS) if (s.clear) { const x = (across(s.lon) * 2 ** Z - tx) * 4096, y = (down(s.lat) * 2 ** Z - ty) * 4096, r = s.clear * 3 / size * 4096; if (x > -900 && y > -900 && x < 5000 && y < 5000) clear.push([x, y, r]); }
    const p = this.ask(this.dunes ? { kind: 'dunes', tx, ty, phone: this.phone } : { kind: 'tile', tx, ty, size, looks: LOOKS, phone: this.phone, clear })
      .then(t => { if (this.turn === turn) { this.trouble = ''; this.add(t); } }, e => { if (this.turn === turn) { this.asked.delete(k); this.trouble = e.message; this.again = performance.now() + 4000; } });
    this.asked.set(k, p); return p;
  }
  add(t) {
    const { globe, stuff, group } = this; t.group = new THREE.Group(); t.chunks = []; t.crowds = [];
    const [cx, cz] = globe.corner(t); t.group.position.set(cx, 0, cz); group.add(t.group);
    { const n = this.dunes ? 4 : 8, m = this.ground(t), s = t.size / n; m.userData.corner.value.set(cx, cz, t.size); t.soil = m; let lo = 1e9, hi = -1e9; for (let i = 0; i < t.grid.length; i++) { lo = Math.min(lo, t.grid[i]); hi = Math.max(hi, t.grid[i]); }
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = new THREE.Mesh(sheet(8), m); o.position.set(i * s, 0, j * s); o.scale.set(s, 1, s); o.receiveShadow = true; o.frustumCulled = false; o.visible = false; o.updateMatrix(); this.mirror.under.push(o); t.group.add(o); t.chunks.push({ o, x: (i + 0.5) * s, z: (j + 0.5) * s, s, y: (lo + hi) / 2, r: Math.hypot(s * 0.71, (hi - lo) / 2 + SKIRT) }); } }
    globe.add(t);
    // The rest a piece a frame, so that nothing stutters while the graphics chip is given it.
    const geometry = (o, names) => { const g = new THREE.BufferGeometry(); for (const [k, from, size, unit] of names) g.setAttribute(k, new THREE.BufferAttribute(o[from], size, !!unit)); g.setIndex(new THREE.BufferAttribute(o.idx, 1)); return g; };
    const put = (g, m, shadow, order = 0, under) => { const o = new THREE.Mesh(g, m); if (under) this.mirror.under.push(o); o.castShadow = shadow; o.receiveShadow = true; o.renderOrder = order; t.group.add(o); return o; };
    const flat = g => { const n = g.attributes.position.count, a = new Int8Array(n * 4); for (let i = 1; i < n * 4; i += 4) a[i] = 127; g.setAttribute('normal', new THREE.BufferAttribute(a, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Int8Array(n * 2), 2)); return g; };
    const slopes = g => { g.computeVertexNormals(); g.setAttribute('uv', new THREE.BufferAttribute(new Int8Array(g.attributes.position.count * 2), 2)); return g; };
    const steep = g => { const p = g.attributes.position.array; let lo = 1e9, hi = -1e9; for (let i = 1; i < p.length; i += 3) { lo = Math.min(lo, p[i]); hi = Math.max(hi, p[i]); } return hi - lo > 3 ? slopes(g) : flat(g); };
    for (const b of t.bins) {
      const go = f => this.jobs.push(() => { if (t.group.parent) f(); });
      if (b.paths) go(() => put(steep(geometry(b.paths, [['position', 'pos', 3], ['road', 'road', 4], ['look', 'look', 2]])), stuff.path, false, 1, true));
      if (b.roads) go(() => put(steep(geometry(b.roads, [['position', 'pos', 3], ['road', 'road', 4], ['look', 'look', 2]])), stuff.road, false, 2, true));
      if (b.walls) go(() => put(geometry(b.walls, [['position', 'pos', 3], ['normal', 'nor', 4, 1], ['uv', 'uv', 2], ['look', 'look', 4], ['tint', 'tint', 4, 1]]), stuff.wall, true));
      if (b.roofs) go(() => put(geometry(b.roofs, [['position', 'pos', 3], ['color', 'col', 4, 1]]), stuff.roof, true));
    }
    if (t.sides?.idx.length) this.jobs.push(() => t.group.parent && put(geometry(t.sides, [['position', 'pos', 3], ['color', 'col', 3]]), stuff.roof, true));
    if (t.shops.length) this.jobs.push(() => t.group.parent && this.keepers(t, put));
    if (t.ramps.length) this.jobs.push(() => { if (!t.group.parent) return; const list = t.jumps.map(r => ({ ...r, base: globe.land(r.x + cx, r.z + cz) })); const g = buildRamps(list, (r, u, x, y, m) => { const px = r.x + x * r.cos - u * 3 * r.sin, pz = r.z - x * r.sin - u * 3 * r.cos; const [ox, oz] = globe.corner(t); m.makeRotationY(r.yaw).setPosition(px, globe.land(px + ox, pz + oz) + y, pz); }); t.group.add(g); });
    for (let i = 0; i < t.folk.length; i += 4) { const k = `${t.tx},${t.ty},${t.folk[i] / 300 | 0},${t.folk[i + 2] / 300 | 0}`; let c = t.crowds.find(c => c.k === k); if (!c) t.crowds.push(c = { k, x: (Math.floor(t.folk[i] / 300) + 0.5) * 300, z: (Math.floor(t.folk[i + 2] / 300) + 0.5) * 300, list: [] }); if (c.list.length < 14) c.list.push(i); }
    if (!this.dunes) { this.monuments(); if (t.rails?.length) this.track(); }
  }
  track() { this.rails.lay([...this.globe.tiles.values()].map(t => [t, ...this.globe.corner(t)]), this.look?.style); }
  // Shops along the ground floors, and lit screens over them in some squares.
  keepers(t, put) {
    const pos = [], nor = [], uv = [], idx = [], L = t.shops, open = this.look.style === 1 ? ['coffee', 'diner', 'surf', 'tacos', ...SHOPS] : this.look.style === 2 ? ['market', 'tacos', 'tattoo', 'arcade', ...SHOPS] : SHOPS, plane = new THREE.PlaneGeometry(1, 1), names = {};
    const uvs = name => names[name] ||= [...cell(plane.clone(), name).attributes.uv.array];
    const quad = (a, b, y0, y1, nx, nz, name, tip = 0) => { const q = pos.length / 3, c = uvs(name); pos.push(a[0], y1, a[1], b[0], y1, b[1], a[0] + nx * tip, y0, a[1] + nz * tip, b[0] + nx * tip, y0, b[1] + nz * tip); for (let i = 0; i < 4; i++) nor.push(nx, tip ? 0.8 : 0, nz); uv.push(...c); idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); };
    for (let i = 0; i < L.length; i += 8) {
      const [ax, az, bx, bz, y, nx, nz, seed] = L.subarray(i, i + 8), l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(l / 26)), tall = 12.4;
      for (let k = 0; k < n; k++) {
        const s = (seed * 7 + k * 5) % 997, f = k / n, e = (k + 1) / n, name = s % 11 === 0 ? 'shutter' : open[(s + k) % open.length], P = q => [ax + (bx - ax) * q + nx * 0.14, az + (bz - az) * q + nz * 0.14];
        quad(P(f), P(e), y - 1, y + tall, nx, nz, name);
        if (s % 5 < 2 && name !== 'shutter') { const w = 0.07 / n; quad(P(f + w), P(e - w), y + 7.9, y + 10.2, nx, nz, 'awning' + s % 4, 4.2); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    put(g, this.shopfronts(this.signs), false);
    const at_ = SCREENS.map(([lat, lon, r]) => [(across(lon) * 2 ** Z - t.tx) * t.size, (down(lat) * 2 ** Z - t.ty) * t.size, r * 3]).filter(([x, z, r]) => x > -r && z > -r && x < t.size + r && z < t.size + r); if (!at_.length) return;
    const P = [], U = [], W = [], I = []; let n = 0;
    for (let i = 0; i < L.length; i += 8) {
      const [ax, az, bx, bz, y, nx, nz, seed] = L.subarray(i, i + 8), l = Math.hypot(bx - ax, bz - az); if (l < 22 || !at_.some(([x, z, r]) => Math.hypot((ax + bx) / 2 - x, (az + bz) / 2 - z) < r)) continue;
      let tall = 0; for (let k = 0; k < t.hits.length; k += 5) if (Math.abs(t.hits[k] - bx) + Math.abs(t.hits[k + 1] - bz) < 1 || Math.abs(t.hits[k] - ax) + Math.abs(t.hits[k + 1] - az) < 1) { tall = Math.max(tall, t.hits[k + 4] - y); }
      const cols = Math.max(1, Math.round(l / 70)); for (let c = 0; c < cols; c++) { let up = 15 + seed % 5; for (let k = 0; k < 3; k++) { const s = (seed * 3 + c * 17 + k * 29) % 101, w = l / cols * (0.62 + s % 7 * 0.05), h = Math.min(w * (0.5 + s % 5 * 0.12), 46); if (up + h > tall - 3 || k && s % 3 === 0) break; const m = (c + 0.5) / cols, dx = (bx - ax) / l, dz = (bz - az) / l, X = ax + (bx - ax) * m + nx * 0.9, Zz = az + (bz - az) * m + nz * 0.9, q = P.length / 3;
        for (const [a, b] of [[-1, 1], [1, 1], [-1, 0], [1, 0]]) { P.push(X + dx * a * w / 2, y + up + b * h, Zz + dz * a * w / 2); U.push((a + 1) / 2, b); W.push(s % 10 / 10, s % 8); } I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); up += h + 3 + s % 4; n++; } }
    }
    if (!n) return; const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); s.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); s.setAttribute('which', new THREE.Float32BufferAttribute(W, 2)); s.setIndex(I); put(s, this.stuff.screen, false);
  }
  // Landmarks whose ground is here by now.
  monuments() {
    const { globe } = this;
    for (const s of SIGHTS) {
      const old = this.sights.find(o => o.sight === s); if (old && !old.part) continue;
      const wx = across(s.lon) * 2 ** Z * globe.size - globe.ox, wz = down(s.lat) * 2 ** Z * globe.size - globe.oz; if (!globe.at(wx, wz)) continue;
      const turn = -s.bearing * Math.PI / 180 + Math.PI / 2, dx = Math.cos(turn), dz = -Math.sin(turn);
      const part = !!s.reach && [-1, 1].some(k => !globe.at(wx + dx * k * s.reach * 3, wz + dz * k * s.reach * 3)); if (old) { if (part) continue; this.group.remove(old.mesh); old.mesh.geometry.dispose(); this.sights.splice(this.sights.indexOf(old), 1); }
      const base = s.reach ? 0 : globe.land(wx, wz);
      const deck = x => { while (Math.abs(x) > 40 && !globe.at(wx + dx * x, wz + dz * x)) x *= 0.8; // how high the road is x units along, found from above, a little to either side
        let best = null; for (const k of [0, 12, -12, 25, -25]) { const d = globe.deck(wx + dx * x - dz * k, wz + dz * x + dx * k, 1e5); if (d !== null) best = Math.max(best ?? -1e9, d); } return best ?? globe.land(wx + dx * x, wz + dz * x); };
      const o = raise(s, deck, { trims: this.world.parts.trims }); o.mesh.position.set(wx, base, wz); this.group.add(o.mesh); this.sights.push({ sight: s, part, ...o, x: wx, y: base, z: wz });
      for (const [px, pz, r] of o.posts) { const t = globe.at(wx + px, wz + pz); if (!t || !s.clear) continue; const [cx, cz] = globe.corner(t), p = { x: wx + px - cx, z: wz + pz - cz, r, tall: 200, what: `Into the ${s.name}` }; const C = 48; for (let a = Math.floor((p.x - r - 3) / C); a <= Math.floor((p.x + r + 3) / C); a++) for (let b = Math.floor((p.z - r - 3) / C); b <= Math.floor((p.z + r + 3) / C); b++) { const k = a * 4096 + b; let c = t.near.get(k); if (!c) t.near.set(k, c = { walls: [], decks: [], posts: [] }); c.posts.push(p); } }
    }
  }
  drop(t) {
    this.globe.drop(t); if (t.rails?.length) this.track(); this.asked.delete(this.globe.key(t.tx, t.ty)); this.group.remove(t.group); this.mirror.under = this.mirror.under.filter(o => o.parent !== t.group);
    const kept = new Set(Object.values(sheets)); t.group.traverse(o => { if (o.geometry && !kept.has(o.geometry)) o.geometry.dispose(); }); t.soil.userData.heights.dispose(); t.soil.userData.mask.dispose(); t.soil.dispose();
    for (const c of t.crowds) this.unpeople(c.k);
    this.sights = (this.sights || []).filter(s => { const keep = this.globe.at(s.x, s.z); if (!keep) { this.group.remove(s.mesh); s.mesh.geometry.dispose(); } return keep; });
  }
  unpeople(k) { const c = this.crowds.get(k); if (!c) return; this.group.remove(c.group); c.dispose(); this.crowds.delete(k); }

  // ---- Every frame. me: where he is.
  tick(dt, me, clock) {
    if (!this.on) return;
    if (this.arena) { this.stage.tick(dt, me, clock, this.camera.position); this.nearest = this.stage.nearest; return; }
    const { globe, camera } = this, eye = camera.position;
    this.waves.value = clock % 3000; this.show.value = clock % 5600; if (this.stuff.shops[this.signs]) this.stuff.shops[this.signs].emissiveIntensity = this.world.parts.shopfronts.emissiveIntensity * 1.15;
    this.jobs.shift()?.();
    // What to fetch next, and what is far behind.
    if ((this.looked = (this.looked || 0) - dt) < 0 && !(this.again > performance.now())) {
      this.looked = 0.4; const want = this.wanted(me.x, me.z, this.dunes ? this.reach * 0.85 : this.reach); let busy = [...this.asked.keys()].filter(k => !globe.tiles.has(k)).length;
      for (const [x, y] of want) if (busy < 2 && !this.asked.has(globe.key(x, y))) { busy++; this.fetch(x, y); }
      for (const t of [...globe.tiles.values()]) { const [cx, cz] = globe.corner(t), dx = Math.max(cx - me.x, 0, me.x - cx - t.size), dz = Math.max(cz - me.z, 0, me.z - cz - t.size); if (Math.hypot(dx, dz) > this.reach + 1400) this.drop(t); }
    }
    // The ground: finer the nearer it is. And only what the camera can see.
    camera.updateMatrixWorld(); frustum.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const most = this.phone ? 64 : 128, seen = this.camera.far * 0.94;
    for (const t of globe.tiles.values()) { const [cx, cz] = globe.corner(t); for (const c of t.chunks) { ball.center.set(cx + c.x, c.y, cz + c.z); ball.radius = c.r * 1.25; const far = Math.max(0, Math.hypot(ball.center.x - eye.x, ball.center.z - eye.z) - c.s * 0.71); c.o.visible = far < seen && (far < 60 || frustum.intersectsSphere(ball)); if (c.o.visible) c.o.geometry = sheet(far < 90 ? most : far < 700 ? most / 2 : far < 2200 ? 16 : 8); } }
    if ((this.since += dt) > 0.16) { this.since = 0; this.fill(eye); }
    this.lights(); this.rails.tick(dt, eye, this.world.parts.shopfronts.emissiveIntensity);
    // People, a few at a time.
    let made = 0; this.nearest = 999;
    for (const t of globe.tiles.values()) { const [cx, cz] = globe.corner(t); for (const c of t.crowds) { const far = Math.hypot(cx + c.x - me.x, cz + c.z - me.z); if (far > 560) this.unpeople(c.k); else if (far < (this.phone ? 330 : 470) && !made && !this.crowds.has(c.k)) { made = 1;
      const p = new People(c.list.map((i, n) => ({ x: t.folk[i], y: t.folk[i + 1], z: t.folk[i + 2], yaw: t.folk[i + 3] + (n % 2) * Math.PI, act: n % 4 === 3 ? 'stand' : 'walk' })), { phone: this.phone }); p.at = t; p.group.position.set(cx, 0, cz); p.group.updateMatrixWorld(); this.group.add(p.group); this.crowds.set(c.k, p); } } }
    for (const p of this.crowds.values()) { const [cx, cz] = globe.corner(p.at); p.update(dt, clock, { x: me.x - cx, y: me.y, z: me.z - cz, up: me.up }); this.nearest = Math.min(this.nearest, p.nearest); }
  }
  // Which trees, lamps, cars and rocks are drawn: those round him, and further off only what is ahead.
  fill(eye) {
    const { globe, camera, phone } = this; camera.getWorldDirection(LOOK);
    const flat = Math.hypot(LOOK.x, LOOK.z) || 1, lx = LOOK.x / flat, lz = LOOK.z / flat, reset = o => { o.count = 0; };
    [...this.trees, ...this.woods, ...this.posts, ...this.cars.flat(), ...this.scoots, this.shade, this.rocks, ...this.palms.flat()].forEach(o => o && reset(o)); this.glows.clear();
    const push = (list, m) => { const o = list[0]; if (o.count >= o.instanceMatrix.count) return false; for (const o of list) o.setMatrixAt(o.count++, m); return true; };
    const far = (x, z) => { const dx = x - eye.x, dz = z - eye.z, f = Math.hypot(dx, dz); return f > 60 && dx * lx + dz * lz < f * 0.18 ? 1e9 : f; };
    const TREE = phone ? 170 : 330, WOOD = phone ? 1300 : 3400, glow = night.value + dusk.value > 0, tiles = this.wanted(eye.x, eye.z, this.reach).map(([i, j]) => globe.tiles.get(globe.key(i, j))).filter(Boolean), city = this.look.style === 0;
    for (const t of tiles) {
      const [cx, cz] = globe.corner(t), L = t.trees;
      for (let i = 0; i < L.length; i += 4) { const x = L[i] + cx, z = L[i + 2] + cz, f = far(x, z); if (f > WOOD) continue; const s = L[i + 3], k = i * 0.7; M.makeRotationY(k).scale(ONE.set(s, s * (0.9 + 0.2 * Math.sin(i)), s)).setPosition(x, L[i + 1] - 0.2, z); f < TREE && push(this.trees, M) || push(this.woods, M); }
      for (let i = 0; i < t.lamps.length; i += 4) { const x = t.lamps[i] + cx, z = t.lamps[i + 2] + cz, f = far(x, z); if (f > 1500) continue; const yaw = t.lamps[i + 3] + Math.PI; M.makeRotationY(yaw).setPosition(x, t.lamps[i + 1], z); if (f < 900) push(this.posts, M); if (glow && this.glows.count < 420) this.glows.add(x - Math.sin(yaw) * 6.4, t.lamps[i + 1] + 23.9, z - Math.cos(yaw) * 6.4, 0, 0, 0, 0.62, 0.55, 0.45, 13); }
      for (let i = 0; i < t.cars.length; i += 5) {
        const x = t.cars[i] + cx, z = t.cars[i + 2] + cz, f = far(x, z); if (f > (phone ? 420 : 800)) continue; const p = t.cars[i + 4], o = this.cars[p % this.cars.length][f < (phone ? 60 : 105) ? 0 : 1]; if (o.count >= o.instanceMatrix.count) continue;
        const n = o.count++, y = t.cars[i + 1]; M.makeRotationY(t.cars[i + 3]).setPosition(x, y + 0.05, z); o.setMatrixAt(n, M); COLOUR.set(city && p % 9 === 0 ? '#e0a412' : COLOURS[p % COLOURS.length]); COLOUR.toArray(o.geometry.attributes.paint.array, n * 3); o.geometry.attributes.motion.array[n * 4 + 3] = 0.3 + p % 5 * 0.12;
        if (f < 260 && this.shade.count < 200) this.shade.setMatrixAt(this.shade.count++, M.scale(ONE.set(6.4, 1, 15)).setPosition(x, y + 0.12, z));
      }
      if (t.scooters) for (let i = 0; i < t.scooters.length; i += 5) { const x = t.scooters[i] + cx, z = t.scooters[i + 2] + cz, f = far(x, z), o = this.scoots[f < 75 ? 0 : 1]; if (f > 330 || o.count >= o.instanceMatrix.count) continue; const n = o.count++; o.setMatrixAt(n, M.makeRotationY(t.scooters[i + 3]).setPosition(x, t.scooters[i + 1] + 0.12, z)); o.setColorAt(n, COLOUR.set(SCOOT[t.scooters[i + 4] % SCOOT.length])); }
      if (t.rocks) for (let i = 0; i < t.rocks.length; i += 5) { const x = t.rocks[i] + cx, z = t.rocks[i + 2] + cz, f = far(x, z), s = t.rocks[i + 3]; if (f < 2600 && this.rocks) push([this.rocks], M.makeRotationY(t.rocks[i + 4]).scale(ONE.set(s, s * 0.9, s)).setPosition(x, t.rocks[i + 1] - s * 0.2, z)); }
      if (t.palms) for (let i = 0; i < t.palms.length; i += 4) { const x = t.palms[i] + cx, z = t.palms[i + 2] + cz, f = far(x, z), s = t.palms[i + 3]; if (f > 3000) continue; M.makeRotationY(i * 1.7).scale(ONE.set(s, s, s)).setPosition(x, t.palms[i + 1] - 0.4, z); push(this.palms.map(p => p[f < 260 ? 0 : 1]), M); }
    }
    // Scrub in dry country and bushes in the meadows, wherever nobody drew anything: always in the same spots.
    if (!this.dunes) { const C = 34, G = 22 - (phone ? 10 : 0), [sx, sz] = [globe.ox, globe.oz], i0 = Math.floor((eye.x + sx) / C), j0 = Math.floor((eye.z + sz) / C); for (let i = i0 - G; i <= i0 + G; i++) for (let j = j0 - G; j <= j0 + G; j++) {
      let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); h = (h ^ h >>> 16) >>> 0; const x = (i + (h & 255) / 256) * C - sx, z = (j + (h >> 8 & 255) / 256) * C - sz, f = far(x, z); if (f > C * G) continue;
      const t = globe.at(x, z); if (!t) continue; const [cx, cz] = globe.corner(t), a = globe.mask(t, x - cx, z - cz, 0), dry = t.heights[((Math.floor((z - cz) / t.size * N) + 3) * WIDE + Math.floor((x - cx) / t.size * N) + 3) * 4 + 1]; if (a < 60 || a > 200 || globe.mask(t, x - cx, z - cz, 1) > 20 || globe.mask(t, x - cx, z - cz, 2) > 20 || (h >> 16 & 255) / 256 > 0.25 + 0.6 * dry) continue;
      if (f < 400) { const key = i * 65536 + j; let bare = this.bare.get(key); if (bare === undefined) { if (this.bare.size > 9000) this.bare.clear(); const near = globe.street(x, z, 0, 40); this.bare.set(key, bare = !!near && Math.hypot(near.x - x, near.z - z) < near.e.half + 7); } if (bare) continue; }
      const s = 0.1 + (h >>> 24) / 256 * 0.13; M.makeRotationY(h).scale(ONE.set(s * 1.3, s * 0.8, s * 1.3)).setPosition(x, globe.land(x, z) - s * 9, z); push(f < 130 ? this.trees : this.woods, M);
    } }
    if (glow) for (const s of this.sights) if (Math.hypot(s.x - eye.x, s.z - eye.z) < 5500) for (const [x, y, z, r, g, b, size] of s.lights) if (this.glows.count < 1090) this.glows.add(s.x + x, s.y + y, s.z + z, 0, 0, 0, r * 0.8, g * 0.8, b * 0.8, size);
    this.glows.done();
    for (const o of [...this.trees, ...this.woods, ...this.posts, ...this.cars.flat(), ...this.scoots, this.shade, this.rocks, ...this.palms.flat()]) if (o) { o.visible = o.count > 0; if (o.visible) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; if (o.geometry.attributes.paint) o.geometry.attributes.paint.needsUpdate = o.geometry.attributes.motion.needsUpdate = true; } }
    this.crossings(eye);
  }
  // Traffic lights: one on the corner before every bigger crossing.
  crossings(eye) {
    const { drive, globe } = this; if (this.dunes) { this.lamps_ = []; return; } drive.chart();
    if (this.chart !== drive.count) { this.chart = drive.count; this.corners = []; for (const e of drive.edges) for (const dir of e.one ? [1] : [1, -1]) { const arms = drive.from.get(dir > 0 ? e.kb : e.ka); if (!arms || arms.length < 3 || e.long < 50 || e.half < 9 || Math.max(...arms.map(a => a[0].rank)) < 2) continue; const wide = Math.max(...arms.filter(a => a[0] !== e).map(a => a[0].half)); this.corners.push({ e, dir, back: wide + 11 }); } }
    const o = {}, near = [];
    for (const c of this.corners || []) { drive.at(c.e, c.dir, Math.max(4, c.e.long - c.back), o); const f = Math.hypot(o.x - eye.x, o.z - eye.z); if (f > 700) continue; near.push([f, c, { ...o }]); }
    near.sort((a, b) => a[0] - b[0]); near.length = Math.min(near.length, 88); this.poles.count = 0;
    this.lamps_ = near.map(([, c, p]) => { const { e } = c, d = Math.max(4, e.long - c.back), side = e.t.left ? -1 : 1, off = side * ((e.half + 1.5) - (e.one ? e.half > 13 ? 0.42 : 0 : 0.5) * Math.min(e.half, 24) + (!e.one && e.half > 14 ? 2.2 : 0)); const x = p.x - p.dz * off, z = p.z + p.dx * off, m = new THREE.Matrix4().makeRotationY(Math.atan2(-p.dx, -p.dz)); if (side < 0) m.multiply(FLIPPED); m.setPosition(x, globe.land(x, z), z); this.poles.setMatrixAt(this.poles.count++, m); return { m, e, dir: c.dir, d }; });
    this.poles.visible = this.poles.count > 0; this.poles.instanceMatrix.needsUpdate = true;
  }
  lights() { for (const b of this.bulbs) b.count = 0; for (const { m, e, dir } of this.lamps_ || []) { const red = this.drive.red(e, dir, this.time || 0), soon = !red && this.drive.red(e, dir, (this.time || 0) + 2.2), b = this.bulbs[red ? 0 : soon ? 1 : 2]; b.setMatrixAt(b.count++, m); } for (const b of this.bulbs) { b.visible = b.count > 0; b.instanceMatrix.needsUpdate = true; } }

  // How much of a city it is, 0 to 1. And whether the ground ahead of him is still on its way.
  busy(x, z) { const t = this.globe.at(x, z); return t && !this.dunes ? Math.min(1, t.bins.reduce((n, b) => n + (b.walls ? b.walls.pos.length : 0), 0) / 260000) : 0; }
  edge(x, z) { return !this.arena && this.wanted(x, z, 700).some(([i, j]) => !this.globe.tiles.has(this.globe.key(i, j))); }
  // Every material made ready before he sees it, a few at a time.
  async warm(renderer, scene, camera) {
    if (!this.arena) { this.since = 9; this.fill(camera.position); this.lights(); }
    const looks = new Map(); (this.arena ? this.stage.group : this.group).traverse(o => { if (o.material) looks.set(o.material.userData.same || o.material.uuid + !!o.isInstancedMesh, o); }); const all = [...looks.values()];
    while (all.length) { const some = all.splice(0, 5); await Promise.race([renderer.compileAsync({ traverse: f => some.forEach(f), traverseVisible() {} }, camera, scene).catch(() => {}), new Promise(ok => setTimeout(ok, 6000))]); }
  }

  // Where he is on the real map, and back.
  whereabouts(x, z) { if (this.arena) return { dunes: true, arena: this.place.arena }; const [a, b] = this.globe.spot(x, z); return this.dunes ? { dunes: true, x: a, y: b } : { lat: latOf(b / 2 ** Z), lon: lonOf(a / 2 ** Z) }; }
  // Far from where he began the numbers get coarse: everything is moved back to the middle. Gives back how far.
  recentre(x, z) {
    if (this.arena) return [0, 0];
    const { globe } = this, dx = -x, dz = 20000 - z; globe.ox -= dx; globe.oz -= dz;
    for (const t of globe.tiles.values()) { const [cx, cz] = globe.corner(t); t.group.position.set(cx, 0, cz); t.soil.userData.corner.value.set(cx, cz, t.size); }
    for (const p of this.crowds.values()) { const [cx, cz] = globe.corner(p.at); p.group.position.set(cx, 0, cz); }
    this.rails.move(dx, dz); for (const s of this.sights) { s.x += dx; s.z += dz; s.mesh.position.set(s.x, s.y, s.z); }
    this.since = 9; return [dx, dz];
  }
}
const SCOOT = ['#e9e9e6', '#33373c', '#9b2f2a', '#6f8f8a', '#d9c9a4', '#2f4b73', '#1c1d1f', '#c9ccce'];
const frustum = new THREE.Frustum(), ball = new THREE.Sphere(), FLIPPED = new THREE.Matrix4().makeScale(1, 1, 1);
