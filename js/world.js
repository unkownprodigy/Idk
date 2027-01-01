// Sky, sun, road, barriers, palms, street lights, hills and the skyline. The city is in city.js, the seaside in coast.js.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { Mesher, at, box, tube, loft } from './mesher.js';
import { TOTAL, ROAD, HALF, RADIUS, frame, place } from './track.js';
import { RAMPS, RAMP_HALF, TUNNEL, profile } from './ramps.js';
import * as country from './land.js';
import { photo, greens, LEAF, cutout, random, canvasTexture, patch, sweep, scatter, thin } from './kit.js';
import { night, dusk, dash, lit, LAMP, LAMPLIGHT, CAVE, DEEP, Glows } from './night.js';
import { buildCity, facades, Walls, roof } from './city.js';
import { buildCoast, WALL } from './coast.js';
import { buildRoadside } from './roadside.js';
import { rain, storm, snow, veil, flash, gust, POOL, leafy, dense, Field } from './nature.js';
import { LOOKS, CROSS, PITCH, SOUTH, NORTH } from './town.js';

// The three times of day. bearing: where the sun is, radians right of the first straight, and height: how high, in radians.
// fog: the haze, and how far off it starts and ends. At night the light keeps ahead of the rider.
const colour = (r, g, b) => new THREE.Color().setRGB(r, g, b);
const TIMES = {
  dusk: { bearing: 0.3, height: 0.118, fog: colour(0.83, 0.43, 0.23), near: 60, far: 2000, sun: '#ff9d5c', power: 7.2, bulb: ['#ffd9a0', 2.4], windows: 1 },
  rain: { bearing: 0.24, height: 0.15, fog: colour(0.72, 0.46, 0.32), near: 40, far: 1700, sun: '#ffab6e', power: 6.4, bulb: ['#ffd9a0', 2.4], windows: 1 },
  storm: { bearing: 0.24, height: 0.62, fog: colour(0.4, 0.43, 0.46), near: 10, far: 1100, sun: '#b4c2d0', power: 1.5, bulb: ['#ffd9a0', 2.4], windows: 1 },
  day: { bearing: 0.95, height: 0.836, fog: colour(0.6, 0.69, 0.78), near: 60, far: 3300, sun: '#ffeed4', power: 7.4, bulb: ['#ffe2b0', 1], windows: 0 },
  snow: { bearing: 0.24, height: 0.7, fog: colour(0.71, 0.75, 0.8), near: 7, far: 1250, sun: '#dfe8f4', power: 2.1, bulb: ['#ffd9a0', 2.4], windows: 1, veil: 1 },
  fog: { bearing: 0.24, height: 0.6, fog: colour(0.62, 0.64, 0.66), near: 4, far: 430, sun: '#d8dde2', power: 1.6, bulb: ['#ffd9a0', 2.4], windows: 1, veil: 1 },
  night: { bearing: 0, height: 0.34, fog: colour(0.034, 0.03, 0.036), near: 90, far: 2600, sun: '#c6d6ff', power: 1.9, bulb: ['#ffc987', 4], windows: 0 },
};
let now = TIMES.dusk;
const SKY_SUN = { day: 0.595, dusk: 0.6047 }, SKY_PEAK = '8.'; // where the sun is in assets/sky.jpg and sunset.jpg, and their brightest value
const LIFT = 0.052; // the evening's sun was lower than ours: how far up the picture goes, as a share of the way to straight overhead
const toSun = t => new THREE.Vector3(Math.sin(t.bearing) * Math.cos(t.height), Math.sin(t.height), -Math.cos(t.bearing) * Math.cos(t.height));

// Haze, in the colours the screen shows: one colour all round, but at sunset gold towards the sun and mauve away from it.
const HAZE = (() => { const v = toSun(TIMES.dusk); return `
  vec3 hazeAt(vec3 way,vec3 base){
    if(base.r<base.b*1.45) return base;
    float s=dot(way,vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}));
    vec3 c=mix(vec3(.64,.53,.54),base,smoothstep(-.95,.55,s));
    return mix(c,vec3(1.,.8,.5),pow(max(s,0.),7.)*.75);
  }`; })();
Object.assign(THREE.ShaderChunk, {
  fog_pars_vertex: '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogWay;\n#endif',
  fog_vertex: '#ifdef USE_FOG\n vFogDepth=-mvPosition.z; vFogWay=mvPosition.xyz*mat3(viewMatrix);\n#endif',
  fog_pars_fragment: `#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogNear, fogFar; varying float vFogDepth; varying vec3 vFogWay;${HAZE}\n float flake(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*4375.85453); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }\n#endif`,
  fog_fragment: '#ifdef USE_FOG\n { float k=clamp((vFogDepth-fogNear)/(fogFar-fogNear),0.,1.); k=1.-pow(1.-k,2.2); gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeAt(normalize(vFogWay),fogColor),k*k*(1.6-.6*k)); }\n#endif',
});

// While it snows, it lies on whatever faces up: every material that knows the haze does this, unless it says BARE. It is snowing when the haze starts at 7.
{
  const lie = rough => `
  #if defined(USE_FOG) && !defined(BARE)
    if(abs(fogNear-7.)<.01){ vec3 at_=cameraPosition+vFogWay; float up_=(vec4(normalize(normal),0.)*viewMatrix).y, lies=smoothstep(.42,.86,up_+(flake(at_.xz*.35)-.5)*.34);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.78,.84)*(.9+.12*flake(at_.xz*2.3)),lies*.94); ${rough ? 'roughnessFactor=mix(roughnessFactor,.88,lies); metalnessFactor*=1.-lies;' : ''} }
  #endif
  `;
  THREE.ShaderChunk.lights_physical_fragment = lie(true) + THREE.ShaderChunk.lights_physical_fragment;
  THREE.ShaderChunk.lights_lambert_fragment = lie(false) + THREE.ShaderChunk.lights_lambert_fragment;
}

// The sky: a photograph by day, and at night a moon, stars, cloud and the light of the city on the haze. It is the backdrop, and the light
// that falls on everything. Gives back a function that hangs up the right one.
const SILVER = `
  float speck(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
  float puffs(vec2 q){ vec2 j=floor(q), f=fract(q); f=f*f*(3.-2.*f); return mix(mix(speck(vec3(j,1.)),speck(vec3(j+vec2(1.,0.),1.)),f.x),mix(speck(vec3(j+vec2(0.,1.),1.)),speck(vec3(j+1.,1.)),f.x),f.y); }
  vec3 silver(vec3 d){
    float a=mod(atan(d.x,-d.z)-face+3.14159265,6.2831853)-3.14159265, e=asin(clamp(d.y,-1.,1.)), up=max(e,0.), ahead=.5+.5*cos(a);
    // Dark blue overhead, and low down what a city throws up into the haze: amber, going to violet.
    vec3 c=vec3(.0035,.006,.0155)+vec3(.012,.021,.05)*exp(-up*3.2)+vec3(.13,.066,.03)*exp(-up*8.)*(.45+.55*ahead)+vec3(.016,.012,.024)*exp(-up*4.)*(.4+.6*ahead);
    // The moon, where the light comes from
    float ma=a-.1, me=e-.34, r=length(vec2(ma*cos(e),me));
    vec2 q=d.xz/max(d.y+.1,.06); float cloud=0., k=.5; vec2 w=q*.7+4.; for(int i=0;i<4;i++){ cloud+=k*puffs(w); w=mat2(1.6,1.2,-1.2,1.6)*w; k*=.5; }
    cloud=smoothstep(.44,.78,cloud)*smoothstep(.02,.2,e);
    if(box<.5){ // points of light, a few of them bright, and none through the clouds or the haze
      vec3 s=d*190., j=floor(s); float h=speck(j); vec3 at_=fract(s)-.5; c+=vec3(.8,.9,1.15)*step(.9965,h)*smoothstep(.42,.05,length(at_))*(.1+.9*fract(h*7919.))*.5*smoothstep(.08,.4,e)*(1.-cloud);
      float disc=smoothstep(.0205,.0192,r); c+=disc*vec3(1.,.96,.86)*(1.5+.9*puffs(vec2(ma,me)*190.))*(1.-.6*cloud); }
    c+=vec3(.42,.52,.7)*(exp(-r*26.)*.16+exp(-r*6.)*.05);
    c=mix(c,c*.55+vec3(.03,.034,.045)*(.35+2.6*exp(-r*3.4))+vec3(.05,.026,.014)*exp(-up*5.)*ahead,cloud*.85);
    // For the reflections only: a long soft light overhead, as in the garage.
    c+=box*vec3(.94,.97,1.)*(.42*smoothstep(.5,.95,d.y)+.012);
    if(d.y<0.) c=mix(c,vec3(.006,.007,.01),smoothstep(0.,-.1,d.y));
    return c;
  }`;
function sky(renderer, scene, map, evening) {
  for (const t of [map, evening]) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapT = THREE.ClampToEdgeWrapping; }
  const picture = { value: map };
  const face = { value: 0 }, box = { value: 0 }, turn = { value: 0 }, haze = { value: new THREE.Color() }, sun = { value: new THREE.Vector3() };
  const material = new THREE.ShaderMaterial({
    uniforms: { map: picture, turn, haze, sun, night, dusk, storm, veil, flash, face, box },
    vertexShader: 'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec3 dir; uniform sampler2D map; uniform float turn, night, dusk, storm, veil, flash, face, box; uniform vec3 haze, sun;${SILVER}${HAZE}
      vec3 day(vec3 d){
        float up=asin(clamp(d.y,-1.,1.))/1.5707963;
        vec2 uv=vec2(fract(atan(d.x,-d.z)/6.2831853+turn),clamp(up-dusk*${LIFT},.001,.999));
        vec3 c=pow(texture2D(map,uv).rgb,vec3(2.4))*${SKY_PEAK};
        if(dusk>.5){ // warmer than the evening it was taken on, most of all low down and towards the sun
          float s=max(dot(d,sun),0.);
          c*=mix(mix(vec3(1.2,.84,.62),vec3(1.5,.9,.5),pow(s,3.)),vec3(1.02,.95,1.),smoothstep(0.,.55,up));
          { float grey=dot(c,vec3(.3,.55,.15)), away=.5-.5*dot(normalize(d.xz+1e-5),normalize(sun.xz)); c=mix(c,vec3(grey)*vec3(1.03,.98,.99),.2+.45*away)*(1.+.35*away); }
          c+=vec3(1.,.5,.18)*pow(s,14.)*.35+vec3(1.,.72,.36)*pow(s,140.)*1.6+vec3(1.,.86,.62)*smoothstep(.99872,.9992,s)*(1.-box)*24.;
        }
        if(storm>.5){ // the same clouds with the light gone out of them, and darker ones hanging below
          vec3 p=d/max(d.y+.12,.05); float low=0., k=.5; vec2 q=p.xz*.55+3.; for(int i=0;i<5;i++){ vec2 j=floor(q), f=fract(q); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(j,vec2(127.1,311.7)),dot(j+vec2(1.,0.),vec2(127.1,311.7)),dot(j+vec2(0.,1.),vec2(127.1,311.7)),dot(j+1.,vec2(127.1,311.7))))*4375.85453); low+=k*mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); q=mat2(1.6,1.2,-1.2,1.6)*q; k*=.5; }
          float grey=min(dot(c,vec3(.3,.59,.11)),1.); c=vec3(.86,.94,1.04)*(.05+.4*smoothstep(.2,.8,low))*(.75+.4*grey);
          c+=flash*vec3(.8,.9,1.2)*(.25+2.2*pow(max(dot(d,normalize(vec3(.5,.35,-.8))),0.),5.))*(.4+low);
        }
        if(veil>.5){ // one low sheet of cloud, a little brighter where the sun is behind it
          float s=max(dot(d,sun),0.); c=pow(haze,vec3(2.2))*(1.05+.35*pow(s,2.)+.12*sin(d.x*5.+sin(d.z*4.))*smoothstep(.05,.5,d.y)); }
        return c;
      }
      void main(){
        vec3 d=normalize(dir);
        gl_FragColor=vec4(night>.5?silver(d):day(d),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        if(night<.5){ // the horizon is lost in the same haze as everything far off
          vec3 far=hazeAt(normalize(vec3(d.x,max(d.y,0.),d.z)),haze); float up=asin(clamp(d.y,-1.,1.))/1.5707963;
          if(box>.5) far=mix(pow(far,vec3(2.2)),vec3(.11,.075,.06),smoothstep(0.,-.1,d.y)); // what lies below is ground
          gl_FragColor.rgb=mix(far,gl_FragColor.rgb,smoothstep(-.002,.055+veil*.5,up));
        }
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
      const k = night.value ? 2 : storm.value ? 3 : now === TIMES.snow ? 4 : now === TIMES.fog ? 5 : dusk.value;
      picture.value = dusk.value ? evening : map;
      turn.value = SKY_SUN[dusk.value ? 'dusk' : 'day'] - now.bearing / (Math.PI * 2);
      now.fog.getRGB(haze.value, THREE.SRGBColorSpace);
      sun.value.copy(toSun(now));
      if (!air[k]) {
        const pmrem = new THREE.PMREMGenerator(renderer), was = face.value;
        face.value = 0; box.value = 1;
        air[k] = pmrem.fromScene(stage, 0, 0.1, 100).texture;
        face.value = was; box.value = 0;
        pmrem.dispose();
      }
      scene.environment = air[k];
      scene.environmentIntensity = dusk.value ? 1.2 : 1.12;
    },
    again() { for (const k in air) { air[k].dispose(); delete air[k]; } this.hang(); },
    // Turns the light at night to a compass bearing.
    turn(bearing) { face.value = bearing; scene.environmentRotation.y = night.value ? -bearing : 0; },
  };
}
export async function buildWorld(renderer, scene, phone, mirror) {
  const [skyMap, asphalt, asphaltN, straw, strawN, green, bark, barkN, fronts, panes, slabs, pavers, planks, sandMap, sandN, rockMap, eveningMap, foliage, frond, stones] = await Promise.all(
    [['sky'], ['asphalt', 1], ['asphalt-n'], ['grass', 1], ['grass-n'], ['green', 1], ['palmbark', 1], ['palmbark-n'], ['facades', 1, 'webp'], ['panes', 0, 'png'], ['slabs', 1], ['pavers', 1], ['planks', 1], ['sand', 1], ['sand-n'], ['rock', 1], ['sunset'], ['foliage', 1, 'webp'], ['frond', 1, 'webp'], ['pbr-road']].map(([n, c, kind]) => photo(n, c, phone, kind)));
  greens.map = foliage;
  for (const t of [foliage, frond]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const air = sky(renderer, scene, skyMap, eveningMap);
  scene.fog = new THREE.Fog(0, 90, 2100);

  const light = new THREE.DirectionalLight('#ffc78c', 4.6);
  light.castShadow = true;
  light.shadow.mapSize.setScalar(phone ? 2048 : 4096);
  light.shadow.radius = phone ? 0.22 : 0.156;
  Object.assign(light.shadow.camera, { ...(phone ? { left: -62, right: 62, top: 54, bottom: -54 } : { left: -100, right: 100, top: 84, bottom: -84 }), near: 1, far: 1100 });
  light.shadow.bias = -0.00024;
  light.shadow.normalBias = 0.04;
  scene.add(light, light.target);

  // All of the coast lies in one group, so that it can be put away while he is somewhere else.
  const real = scene; scene = new THREE.Group(); real.add(scene);
  // Road: photographed asphalt, with paint, wheel tracks and patches mixed in the shader.
  const wide = ROAD + 10;
  for (const t of [asphalt, asphaltN]) t.repeat.set(wide / 11, 1 / 11);
  const road = patch(new THREE.MeshStandardMaterial({ map: asphalt, normalMap: asphaltN, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.86 }), { night, mirror: { value: mirror.target.texture }, lay: { value: mirror.lay }, mirrored: { value: mirror.at }, rain, dusk, snow, stones: { value: stones }, around: mirror.around }, `#define BARE
    uniform sampler2D stones; uniform float around; vec3 stone=vec3(.5);
    ${LAMPLIGHT}${POOL}uniform float rain, dusk, snow;
    uniform sampler2D mirror; uniform mat4 lay; uniform vec3 mirrored;${CAVE}
    float band(float x,float at,float half_,float soft){return 1.-smoothstep(half_-soft,half_+soft,abs(x-at));}
    float paintAmount=0., wet=0., stand=0., studs=0.;`, {
    map_fragment: `{
      vec2 m=vec2(vMapUv.x*11.-${(wide / 2).toFixed(1)},vMapUv.y*11.);
      float soft=max(fwidth(m.x),.02);
      vec3 near=diffuseColor.rgb, broad=texture2D(map,m.yx/61.).rgb;
      near*=1.-.65*(1.-.22/max(texture2D(map,vMapUv,5.).r,.05)); // the photo's own blotches come back every 11 units and join up into bands across the road: only its grain stays
      float grain=near.r*3.2, patchy=smoothstep(.12,.36,broad.r);
      vec3 c=near*mix(vec3(1.04,1.,.95),vec3(.9,1.02,1.),dusk)*(.56+.42*patchy);
      float lane=abs(abs(m.x)-14.)-7.;                      // distance from each lane's middle
      c*=1.-.13*band(abs(lane),2.6,1.1,1.2);                  // wheel tracks, polished dark
      c*=1.-.09*band(lane,0.,.8,1.1);                        // oil down the middle
      c*=1.-.35*smoothstep(27.5,33.,abs(m.x));              // dirt towards the edge
      float seam=band(mod(m.x+.4,14.),7.,.03,soft)*.22; c*=1.-seam;
      float along=mod(m.y,36.), aw=max(fwidth(m.y),.05);
      float dash=smoothstep(12.-aw,12.+aw,along)*(1.-smoothstep(24.-aw,24.+aw,along));
      float white=band(abs(m.x),26.1,.24,soft)+band(abs(m.x),14.,.22,soft)*dash;
      float yellow=band(abs(m.x),.55,.2,soft);
      // Crossings, where the city's streets come out to it.
      if(vSpot.z<${SOUTH + 10}.&&vSpot.z>${NORTH - 10}.){
        float cz=abs(mod(vSpot.z+${(PITCH / 2 - CROSS[0]).toFixed(1)},${PITCH}.)-${(PITCH / 2).toFixed(1)}), open_=smoothstep(28.,29.,cz);
        yellow*=open_; white=white*open_+step(abs(m.x),27.)*(band(cz,22.5,3.6,aw)*band(mod(m.x+1.5,3.),1.5,.72,soft)+band(cz,28.6,.6,aw)*.9);
      }
      float worn=smoothstep(.16,.3,near.r+broad.r*.5)*.6+.34;
      paintAmount=clamp(white+yellow,0.,1.)*worn;
      c=mix(c,mix(vec3(.62,.6,.55),vec3(.6,.33,.05),step(white,yellow))*(.75+grain*.08),paintAmount);
      // At night it has been raining: dark and shiny, more so where the water stands.
      wet=night*(.55+.45*smoothstep(.34,.12,broad.r+texture2D(map,m/37.).r*.35-.06))*(1.-.6*paintAmount);
      c=mix(c,mix(vec3(mix(dot(c,vec3(.3,.59,.11)),.055,.45*(1.-paintAmount))),c,.25+.6*paintAmount)*mix(.42,1.,paintAmount),night);
      // Up close the stones show, each its own shade, and the tar that cracks are filled with.
      float close_=1.-smoothstep(.02,.16,soft); if(close_>0.){ float fine=.22+texture2D(map,vMapUv*3.7).r-texture2D(map,vMapUv*3.7,4.5).r; c*=mix(1.,.252+fine*3.4,close_*.55); }
      // Mended places, each cut square and sealed round with tar; iron covers in town; drains by the kerb.
      { vec2 slot=vec2(floor((m.x+28.)/14.),floor(m.y/52.)); vec3 r=fract(sin(vec3(dot(slot,vec2(12.71,31.17)),dot(slot,vec2(26.95,18.33)),dot(slot,vec2(11.35,27.19))))*4375.85);
        if(abs(m.x)<28.){ vec2 q=vec2(mod(m.x+28.,14.)-7.-(r.y-.5)*5.,mod(m.y,52.)-14.-r.z*24.), e=abs(q)-vec2(1.5+r.y*2.8,2.4+r.z*8.); float rim_=max(e.x,e.y), some=step(r.x,.11);
          c*=1.-some*(1.-smoothstep(0.,soft+.03,rim_))*(.2+.2*r.z); c*=1.-some*.5*band(rim_+grain*.05,0.,.08,soft+.03);
          vec2 g=vec2(mod(m.x+28.,14.)-7.-sign(r.y-.5)*3.6,mod(m.y,52.)-8.-r.x*30.); float hole=length(g), here=step(.72,r.z)*step(some,.5);
          if(here>0.&&hole<1.35){ float lid=1.-smoothstep(1.0,1.0+soft,hole), tread=smoothstep(.3,.7,abs(sin(g.x*9.)*sin(g.y*9.))); vec3 iron=vec3(.075,.07,.066)*(.6+.8*mix(.5,tread,1.-smoothstep(.02,.12,soft)));
            c=mix(c*.72,iron,lid); c*=1.-.75*band(hole,1.04,.05,soft); } }
        float side=abs(abs(m.x)-30.6), far_=abs(mod(m.y,96.)-48.); if(side<.7&&far_<1.7) c=mix(c,vec3(.02)+.09*step(.5,fract(m.y*2.4)),1.-smoothstep(.55,.55+soft,side)); }
      // Studs between the dashes, that shine back at him after dark.
      { float s_=mod(m.y,36.)-6.; float stud=band(abs(m.x),14.,.16,soft*.6)*band(s_,0.,.2,aw*.6)+band(abs(m.x),26.9,.16,soft*.6)*band(mod(m.y,18.)-9.,0.,.2,aw*.6); studs=clamp(stud,0.,1.); c=mix(c,mix(vec3(.5,.5,.46),vec3(.6,.32,.05),step(20.,abs(m.x))),studs*.85); }
      float snake=dew(m*vec2(.35,.05)+3.)+dew(m*vec2(1.3,.22))*.18; float thin=fwidth(snake); c*=1.-.34*smoothstep(.007+thin*1.2,.0,abs(snake-.62))*min(1.,.009/(thin+.002))*smoothstep(.45,.7,dew(m*vec2(.05,.02)))*(1.-paintAmount);
      if(rain>0.){ stand=pool(vSpot.xz); wet=max(wet,rain*(.62+.38*stand)*(1.-.35*paintAmount)); c*=mix(1.,mix(.6,.38,stand),rain); }
      if(snow>0.){ // it lies between the wheel tracks, and deepest at the sides; the tunnel keeps dry
        float lies=1.-.9*band(abs(lane),2.7,1.2,1.5); lies*=.45+.55*smoothstep(.25,.6,dew(m*vec2(.42,.2))*.65+dew(m*vec2(1.7,.6))*.35); lies=max(lies,smoothstep(26.,30.,abs(m.x)))*smoothstep(-1640.,-1590.,vSpot.z);
        c=mix(c*.8,vec3(.7,.74,.8)*(.86+grain*.1),clamp(lies,0.,1.)*.93); stand=0.; }
      { // the stones themselves, scanned: how deep the light gets between them, and how polished each is
        vec2 q=vSpot.xz/7.3; stone=texture2D(stones,q).rgb; vec3 other=texture2D(stones,q.yx*.37+.31).rgb; stone=mix(stone,other,.4); c*=mix(1.,.62+.76*stone.r,(1.-.55*wet)*(1.-.4*paintAmount)); }
      diffuseColor.rgb=c;
    }`,
    roughnessmap_fragment: 'roughnessFactor*=.72+.56*stone.g; roughnessFactor=mix(mix(roughnessFactor-.16*(1.-smoothstep(.02,.12,diffuseColor.r)),.6,paintAmount),.17,wet); roughnessFactor=mix(roughnessFactor,mix(.3,.045,stand),rain*(1.-.4*paintAmount));',
    normal_fragment_maps: 'normal=normalize(mix(normal,nonPerturbedNormal,wet*.92));',
    emissivemap_fragment: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.55)*5.5*lamplight(vSpot,1.); totalEmissiveRadiance+=studs*diffuseColor.rgb*(night*3.+dusk*1.4)*(1.-smoothstep(90.,220.,length(vViewPosition)));',
    lights_fragment_end: `${DEEP('vSpot', 'normal')} reflectedLight.directSpecular*=1.-.72*night;
      if(around>.5){ // the whole street, the right way up in the road: a true reflection, seen from under it
        float stands=max(rain*(.38+.62*stand),night*.62*wet)*(1.-.35*paintAmount), level_=clamp(dot(nonPerturbedNormal,normalize(vViewPosition)),0.,1.), much=clamp(stands*(.07+.93*pow(1.-level_,3.2))*1.25,0.,.9);
        if(much>.004){
          vec4 q=lay*vec4(vSpot,1.); vec2 at=q.xy/q.w+(stone.xy-.5)*mix(.03,.004,max(stand*rain,night*.4))*vec2(.5,1.); float grit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), long_=mix(.085,.018,max(stand,night*.35)); vec3 t=vec3(0.);
          for(int i=0;i<7;i++){ float k=(float(i)+grit)/7.-.5; t+=min(texture2D(mirror,at+vec2(k*.004*sin(float(i)*2.4),k*long_)).rgb,vec3(3.)); }
          reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,t/7.,much); reflectedLight.directDiffuse*=1.-much*.7; reflectedLight.indirectDiffuse*=1.-much*.7;
        }
      } else if(night>.5){ // the bike and rider in the wet road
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
  scene.add(strip); mirror.hide = strip;

  // Ground: dry and green grass mixed by large soft patches, bare earth beside the road.
  const land = new THREE.PlaneGeometry(6400, 8400, 16, 20).rotateX(-Math.PI / 2).translate(0, -0.35, 0), corner = land.attributes.position;
  for (let i = 0; i < corner.count; i++) if (corner.getX(i) > WALL - 5) corner.setX(i, WALL - 5); // the sea begins there
  for (let i = 0; i < corner.count; i++) land.attributes.uv.setX(i, corner.getX(i) / 6400 + 0.5);
  for (const t of [straw, strawN]) t.repeat.set(6400 / 17, 8400 / 17);
  // dirt: the hills inside the loop, where a trail of bare earth is painted on. The flat ground makes room for them.
  const turf = dirt => patch(new THREE.MeshStandardMaterial({ map: straw, normalMap: strawN, roughness: 1, envMapIntensity: 0.8, ...(!dirt && { polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 12 }) }), { green: { value: green }, night }, `${LAMPLIGHT}uniform sampler2D green;${dirt ? 'varying float vDirt;' : ''}`, {
    map_fragment: `{
      vec2 p=vSpot.xz;
      float big=texture2D(map,p/410.).r+texture2D(map,p.yx/133.).r-.95;
      vec3 g=texture2D(green,p/13.).rgb*vec3(.5,.74,.42);
      float rx=length(vec2(p.x,max(0.,abs(p.y)-${HALF}.)))-${RADIUS}.;
      float edge=smoothstep(39.,33.5,abs(rx));
      ${dirt ? '' : `if(rx<-47.||rx<-31.&&vSpot.z<${SOUTH}.&&vSpot.z>${NORTH}.)discard;`}
      vec3 c=mix(diffuseColor.rgb*vec3(.6,.62,.42),g,smoothstep(-.3,.02,big));
      c=mix(c,diffuseColor.rgb*vec3(.4,.35,.29),edge);
      float worn=0.;
      ${dirt ? 'worn=smoothstep(.25,.75,vDirt+(diffuseColor.g-.35)*.9); c=mix(c,(diffuseColor.rgb*.45+vec3(.13,.1,.07))*vec3(1.,.8,.6)*(.75+.35*vDirt),worn);' : ''}
      c*=.8+big*.4;
      diffuseColor.rgb=mix(c,mix(c,vec3(dot(c,vec3(.3,.59,.11))),.35)*mix(.44,1.5,worn),night*.93); // at night the trail is the paler part
    }`,
    emissivemap_fragment: `totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.8,.55)*3.*lamplight(vSpot,1.);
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
  const clump = LEAF.grass.map(cell => { const tuft = new Mesher();
    for (let i = 0; i < 3; i++) {
      const g = cutout(new THREE.PlaneGeometry(4.6, 2.3).translate(0, 1.1, 0), cell), n = g.attributes.normal;
      for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0); // lit like the ground it grows from
      tuft.add('g', g, '#fff', at(0, 0, 0, 0, i * 1.05));
    }
    return tuft.geometry('g'); });
  const tufts = [[], []];
  // Where there is pavement along the highway and not grass: in town, and at the tunnel.
  const TOWN = [HALF - SOUTH, HALF - NORTH], FAR = [3 * HALF + Math.PI * RADIUS + NORTH, 3 * HALF + Math.PI * RADIUS + 320];
  const paved = (d, side) => d > TUNNEL.from - 60 && d < TUNNEL.to + 60 || d > TOWN[0] - 12 && d < TOWN[1] + 12 && side < 0 || d > FAR[0] - 12 && d < (side > 0 ? FAR[1] : FAR[0] + SOUTH - NORTH) + 12;
  for (let i = 0, n = phone ? 4200 : 11000; i < n; i++) {
    const d = i / n * TOTAL, side = random() < 0.5 ? 1 : -1, off = ROAD / 2 + 6 + random() ** 1.7 * 48;
    if (paved(d, side) || side > 0 && d < 3120) continue;
    const m = frame(d, side * off, -0.4, random(0, 6)), k = random(0.6, 1.5);
    tufts[random() < 0.3 ? 0 : 1].push(m.multiply(new THREE.Matrix4().makeScale(k, k * random(0.7, 1.3), k)));
  }
  const straws = lit(dense(new THREE.MeshStandardMaterial({ map: foliage, color: '#d9d3b4', alphaTest: 0.3, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1 })), 1, 0, 0.3);
  clump.forEach((g, i) => { const all = scatter(g, straws, tufts[i], false, 40, { until: 420 }); all.children.forEach(m => { m.receiveShadow = true; }); scene.add(all); });

  // Hazy hills beyond the city
  const ridge = [];
  for (let i = 0; i <= 64; i++) {
    const a = Math.PI * (0.44 + 1.12 * i / 64), ends = Math.min(1, i / 9, (64 - i) / 9), tall = ends * (120 + 70 * (Math.sin(a * 3 + 1) + 1) * 0.5 + 46 * Math.abs(Math.sin(a * 11)) + 16 * Math.sin(a * 29)) - 60;
    ridge.push([[2150, -260], [2230, tall * 0.55], [2330, tall], [2500, -260]].map(([r, y]) => [Math.cos(a) * r * 0.8, y, Math.sin(a) * r * 1.12]));
  }
  const hills = loft(ridge);
  scene.add(new THREE.Mesh(hills, lit(new THREE.MeshStandardMaterial({ color: '#77705a', roughness: 1, side: THREE.DoubleSide }), 0.8)));

  // Guardrails
  const steel = lit(new THREE.MeshStandardMaterial({ color: '#9da0a2', metalness: 0.85, roughness: 0.46, side: THREE.DoubleSide }));
  const beam = [[0, 1.5], [0.22, 1.68], [0.22, 1.86], [0, 2.05], [0.22, 2.24], [0.22, 2.42], [0, 2.6]];
  const X = ROAD / 2 + 5;
  const lamps = [], palms = [], inner = []; // the rail on the inside goes away in the open world
  const post = [box(0.3, 3, 0.45), lit(new THREE.MeshStandardMaterial({ color: '#6d6468', roughness: 0.8 }), 0.8)];
  // Steel out in the country, a low concrete wall along the beach and through town, and nothing in the tunnel.
  const block = [[-0.95, 0], [-0.8, 0.32], [-0.36, 1.05], [-0.24, 2.5], [0.24, 2.5], [0.36, 1.05], [0.8, 0.32], [0.95, 0]];
  const cast = lit(new THREE.MeshStandardMaterial({ roughness: 0.82, side: THREE.DoubleSide, map: canvasTexture(64, 512, (g, w, h) => {
    g.fillStyle = '#c9c3b8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${random() < 0.7 ? '40,34,28' : '255,250,240'},${random(0, 0.08)})`; g.fillRect(random(0, w), random(0, h), random(2, 20), random(4, 60)); }
    for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(20,18,17,${random(0.08, 0.28)})`; g.fillRect(random(14, 24), random(0, h), random(1, 4), random(30, 160)); } // where somebody leaned on it
    g.fillStyle = 'rgba(30,26,22,.75)'; for (let y = 0; y < h; y += 128) g.fillRect(0, y, w, 4);
  }) }), 0.8);
  const { from: T0, to: T1 } = TUNNEL, runs = { '1': [[steel, FAR[1], TOTAL], [cast, 0, T0], [cast, T1, FAR[1]]], '-1': [[steel, 0, TOWN[0] - 6], [steel, FAR[0] + SOUTH - NORTH + 6, TOTAL], [cast, TOWN[0] - 6, T0], [cast, T1, FAR[0] + SOUTH - NORTH + 6]] };
  for (const s of [1, -1]) for (const [material, from, to] of runs[s]) {
    const rail = sweep(material === steel ? beam.map(([x, y]) => [s * (X - x), y]) : block.map(([x, y]) => [s * X + x, y]), 12, material, material === steel ? 20 : 48, Math.ceil((to - from) / 490), from, to), all = [rail];
    rail.children.forEach(m => { m.castShadow = true; });
    if (material === steel) {
      const posts = [];
      for (let d = from + 3; d < to; d += 14) posts.push(frame(d, s * (X + 0.25), 1.1));
      all.push(scatter(...post, posts, false, Math.ceil((to - from) / 560)));
    }
    scene.add(...all);
    if (s < 0) inner.push(...all);
  }

  scene.add(buildRamps(RAMPS, (r, u, x, y, m) => frame(r.d + u * 3, r.x + x, y, 0, m)));

  const beside = buildRoadside({ X, paved, place, frame, phone });
  scene.add(beside.group); inner.push(beside.inside);

  // Street lights
  const glows = new Glows(scene, Math.ceil(TOTAL / LAMP.every) + 1), bulb = new THREE.MeshBasicMaterial();
  for (let d = LAMP.first; d < TOTAL + LAMP.first - 1; d += LAMP.every) {
    if (d > T0 - 20 && d < T1 + 20) continue;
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
    if (paved(d, s) || s > 0 && (d < 3120 || d > TOTAL - 130)) continue;
    const m = frame(d + random(-9, 9), s * (X + random(9, 15)), -0.6, random(0, 6));
    palms.push(m.multiply(new THREE.Matrix4().makeScale(scale, scale, scale)));
  }
  for (const t of [bark, barkN]) t.repeat.set(1, 1);
  const bend = t => new THREE.Vector3(2.6 * t * t, 31 * t, 0);
  const trunk = (n, sides) => { const o = new Mesher(); for (let i = 0; i < n; i++) { const k = i * 9 / n; o.add('bark', tube(bend(i / n).toArray(), bend((i + 1) / n).toArray(), 0.86 - k * 0.045, 0.86 - (k + 9 / n) * 0.045 - 0.095, sides), '#b8ab9a'); } return o.geometry('bark'); };
  // n green ones and some dead, which hang down round the neck. Each has its own length, twist and droop, and is folded along its middle.
  const fronds = (n, dead, wide, parts) => {
    const o = new Mesher(), top = bend(1), shade = new THREE.Color();
    for (let i = 0; i < n + dead; i++) {
      const old = i >= n, long = old ? random(7, 9.5) : random(11.2, 14.2), g = new THREE.PlaneGeometry(wide, 13, 2, parts), p = g.attributes.position, age = i / n, lift = old ? -1.1 : 1.05 - 1.25 * age + random(-0.08, 0.08), droop = old ? 5.5 : 7.5 + 5 * age, twist = random(-0.5, 0.5), sway = random(-1.1, 1.1);
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), t = 0.5 - p.getY(k) / 13, a = twist * t * 1.6, side = Math.cos(a) * x * (old ? 0.6 : 1), out = old ? 2.4 * Math.sqrt(t) : long * t * (1 - 0.13 * t); // t: 0 at the crown
        p.setXYZ(k, side + sway * t * t, long * lift * t - droop * t * t - Math.abs(x) * (0.42 + 0.35 * t) + Math.sin(a) * x - (old ? 0.4 : 0), out);
      }
      g.computeVertexNormals();
      shade.setRGB(...(old ? [1.9, 1.05, 0.95] : [0.92 + 0.3 * age, 1.08, 0.95])).multiplyScalar(random(0.82, 1.1) * (old ? 0.8 : 1));
      o.add('leaf', g, shade, at(top.x, top.y + (old ? -0.5 : 0.1 - 0.5 * age), top.z, 0, i * 2.39996 + random(-0.2, 0.2)));
    }
    return o.geometry('leaf');
  };
  // Each part of a palm: its shape, its material, and the lighter shape for far off.
  const palm = [[trunk(9, 12), lit(new THREE.MeshStandardMaterial({ vertexColors: true, map: bark, normalMap: barkN, roughness: 0.95 }), 0.8), trunk(3, 5)],
    [phone ? fronds(22, 6, 3.7, 6) : fronds(34, 9, 3.7, 8), leafy(lit(dense(new THREE.MeshStandardMaterial({ map: frond, vertexColors: true, alphaTest: 0.3, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.5 }), false), 0.8)), fronds(13, 3, 4.8, 3)]];
  for (const [g, m, far] of palm) scene.add(scatter(g, m, palms, true, 14, { far }));

  // The city, with the seaside on its other side, and more towers in the haze beyond.
  const soil = turf(true), walls = facades(fronts.image, panes.image, phone ? 768 : 1024);
  fronts.dispose(); panes.dispose();
  const town = buildCity({ scene, phone, asphalt, asphaltN, slabs, pavers, soil, palm, walls, glow: bulb });
  const coast = buildCoast({ scene, phone, sandMap, sandN, rock: rockMap, green, square: town.square, trims: town.trims, bright: town.bright, shopfronts: town.shopfronts, palm, planks });
  for (let part = 0; part < 3; part++) {
    const far = new Walls(), tops = new Mesher();
    for (let i = 0; i < 26; i++) {
      const d = 3900 + (part * 26 + i) / 78 * 3300, away = random(), look = random(0, 6) | 0, [, , bay, floor] = LOOKS[look], near = d > FAR[0] - 100 && d < FAR[1] + 60;
      const w = Math.round(random(40, 84) / bay) * bay, l = Math.round(random(40, 84) / bay) * bay, high = (near ? random(24, 58) : random() < 0.25 ? random(14, 30) : random(4, 11)) * (0.75 + away * 0.5) | 0;
      const m = frame(d + random(-20, 20), X + (near ? 330 : 190) + away * 520, -1, random(-0.25, 0.25));
      far.block(m, w, 0, high * floor, l, look, '#ffffff', i * 7 + part);
      if (high > 20) far.block(m, w * 0.7, high * floor, high * 0.2 * floor, l * 0.7, look, '#ffffff', i + 3);
      roof(tops, m, high > 20 ? w * 0.7 : w, high * floor * (high > 20 ? 1.2 : 1), high > 20 ? l * 0.7 : l, '#8f8a82');
    }
    scene.add(new THREE.Mesh(far.geometry(), town.front), new THREE.Mesh(tops.geometry('trim'), town.trims));
  }

  // Inside the loop: the hills, which can be seen from the highway too, and what only the open world needs.
  let wild = null, extras = null, field = null, boulder = null;
  const fields = [];
  function build() {
    wild = new THREE.Group(); extras = new THREE.Group();
    const { grid, dirt } = country.survey(), { CELL, NX, NZ, X0, Z0, DROP } = country, ROWS = 48;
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
          if (Math.hypot(x, Math.max(0, Math.abs(z) - HALF)) - RADIUS < -39 && (z > SOUTH - CELL || z < NORTH + CELL)) idx.push(a, b, a + step, a + step, b, b + step);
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
    { // Grass, wherever there is no trail, road, rock or city.
      const map = new Uint16Array(NX * NZ * 4), half = THREE.DataUtils.toHalfFloat;
      for (let j = 0, k = 0; j < NZ; j++) for (let i = 0; i < NX; i++, k++) {
        const x = X0 + i * CELL, z = Z0 + j * CELL, r = Math.hypot(x, Math.max(0, Math.abs(z) - HALF)) - RADIUS, off = Math.max(z - SOUTH, NORTH - z);
        map[k * 4] = half(grid[k] - DROP); map[k * 4 + 1] = half(r < -36 && off > 12 ? 1 - Math.min(1, dirt[k] * 1.6) : 0); map[k * 4 + 3] = half(1);
      }
      const heights = new THREE.DataTexture(map, NX, NZ, THREE.RGBAFormat, THREE.HalfFloatType);
      heights.minFilter = heights.magFilter = THREE.LinearFilter; heights.needsUpdate = true;
      field = new Field({ heights, x0: X0 - CELL / 2, z0: Z0 - CELL / 2, wide: NX * CELL, long: NZ * CELL, straw, phone, night });
      wild.add(field.mesh);
    }
    extras.add(buildRamps(country.JUMPS, (r, u, x, y, m) => m.makeRotationY(r.yaw).setPosition(r.x + x * r.cos - u * 3 * r.sin, y - DROP, r.z - x * r.sin - u * 3 * r.cos)));
    const ordered = list => [...list].sort((a, b) => a.z - b.z); // so each batch covers one area, and can be left out when it is out of sight
    const stand = (o, y, k) => new THREE.Matrix4().makeRotationY(o.turn).scale(new THREE.Vector3(k, k, k)).setPosition(o.x, country.height(o.x, o.z) + y, o.z);
    for (const [g, m, far] of palm) wild.add(scatter(g, m, ordered(country.PALMS).map(o => stand(o, -0.25, o.size)), true, 12, { far }));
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
    boulder = [rock, grain];
    const stone = scatter(rock, grain, ordered(country.ROCKS).map((o, i) => stand(o, 0, o.size).scale(new THREE.Vector3(1, 0.78 + (i * 7 % 5) * 0.09, 1))), true, 6);
    wild.add(stone);
    scene.add(wild, extras);
  }
  const prepare = () => { if (!wild) { build(); extras.visible = false; } return extras; };
  const open = on => {
    prepare().visible = on;
    inner.forEach(g => { g.visible = !on; });
  };
  prepare(); // the hills can be seen from the highway
  let bearing = 0, since = 1, wide_ = 1;
  return {
    light, open, prepare,
    // Puts the coast away (or back), and lets him see further.
    leave(on, wider = 1) { scene.visible = !on; wide_ = on ? wider : 1; real.fog.far = now.far * wide_; light.shadow.camera.far = on ? 1500 : 1100; light.shadow.camera.updateProjectionMatrix(); },
    parts: { front: town.front, trims: town.trims, shopfronts: town.shopfronts, bright: town.bright, bulb, asphalt, asphaltN, stones, slabs, pavers, sand: sandMap, green, straw, palm, get rock() { return boulder; } },
    again() { walls.again(); air.again(); }, // the graphics chip has forgotten whatever was painted on it
    // Sunset, day or night: the sky, the light, the haze, and everything that glows.
    time(name) {
      now = TIMES[name] || TIMES.dusk;
      night.value = now === TIMES.night ? 1 : 0; dusk.value = now === TIMES.dusk || now === TIMES.rain || now === TIMES.storm || now.veil ? 1 : 0; snow.value = now === TIMES.snow ? 1 : 0; veil.value = now.veil || 0; rain.value = now === TIMES.rain || now === TIMES.storm ? 1 : 0; storm.value = now === TIMES.storm ? 1 : 0; flash.value = 0;
      air.hang();
      real.fog.color.copy(now.fog); real.fog.near = now.near; real.fog.far = now.far * wide_;
      light.color.set(now.sun); light.intensity = now.power;
      bulb.color.set(now.bulb[0]).multiplyScalar(now.bulb[1]);
      town.lights(now === TIMES.day, !!dusk.value, !!night.value);
      town.bright.color.setScalar(night.value ? 1.6 : dusk.value ? 1.8 : 0.9);
      glows.done();
    },
    // Whatever moves by itself: the sea, the big wheel, and which of the parked cars are drawn.
    sun: () => night.value || storm.value || veil.value ? null : toSun(now),
    signals: town.signals,
    tick(dt, camera, bike) {
      if (storm.value) light.intensity = now.power + flash.value * 9;
      gust.value += dt; field?.follow(camera, bike);
      if (!scene.visible) return;
      coast.update(dt, camera); town.update(dt, camera);
      if ((since += dt) > 0.2) { since = 0; thin(camera.position); }
    },
    // Draws everything in the open world once, wherever it is, so the graphics chip has it all ready.
    rehearse(draw) {
      const was = prepare().visible, all = [];
      for (const g of [wild, extras]) g.traverse(o => { if (o.isMesh && o.frustumCulled) all.push(o); });
      open(true);
      all.forEach(o => { o.frustumCulled = false; });
      draw();
      all.forEach(o => { o.frustumCulled = true; });
      open(was);
    },
    cheaper() { light.castShadow = false; },
    // Keep the shadow window over the rider, snapped so edges don't shimmer. By day the sun stays where it is.
    // At night the light is always ahead: down the road he is on (yaw), and in the open it drifts round after him (dt).
    follow(p, yaw, dt, side = 0) {
      const off = ((0.1 - yaw - bearing + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI, much = Math.min(1, Math.max(0, (Math.abs(off) - 0.45) / 0.8));
      bearing = !night.value ? now.bearing : dt === undefined ? 0.1 - yaw : bearing + Math.sign(off) * Math.min(Math.abs(off), 0.3 * much * dt);
      const h = now.height, to = night.value ? bearing - side : bearing;
      air.turn(to);
      for (const f of fields) f.mesh.geometry = Math.abs(f.z - p.z) < 340 ? f.fine : f.rough;
      light.target.position.set(Math.round(p.x / 4) * 4, Math.round(Math.max(0, p.y) / 4) * 4, Math.round(p.z / 4) * 4);
      light.position.set(Math.sin(to) * Math.cos(h), Math.sin(h), -Math.cos(to) * Math.cos(h)).multiplyScalar(wide_ > 1 ? 1100 : 760).add(light.target.position);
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
export function buildRamps(list, where) {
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
    emissivemap_fragment: 'vec3 lamps=texture2D(emissiveMap,vEmissiveMapUv).rgb; totalEmissiveRadiance+=lamps*(night*.45+1.8*pow(1.-fract(dash-vEmissiveMapUv.y*.5),3.));',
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
