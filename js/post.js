// What the camera's lens adds: bright things glow, the colours are graded, the corners fall off, and speed smears the edges.
// The first thing to go when a device can't keep up.
import * as THREE from 'three';

const VERTEX = 'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: `varying vec2 at;${fragmentShader}`, depthTest: false, depthWrite: false, toneMapped: false });
const soft = () => new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false });

export class Lens {
  constructor(renderer) {
    this.renderer = renderer;
    this.on = true;
    // Drawn just as the screen would be, tone and all, so every material looks the same with the lens or without it.
    this.shot = new THREE.WebGLRenderTarget(8, 8, { samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' });
    this.shot.isXRRenderTarget = true;
    [this.a, this.b, this.c, this.d] = [soft(), soft(), soft(), soft()];
    this.size = new THREE.Vector2();
    this.eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    this.quad.frustumCulled = false;
    this.stage = new THREE.Scene().add(this.quad);
    this.bright = pass({ map: { value: null }, px: { value: new THREE.Vector2() }, floor: { value: 0.8 } }, `uniform sampler2D map;uniform vec2 px;uniform float floor;
      void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec3 s=texture2D(map,at+px*vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.)).rgb; float m=max(s.r,max(s.g,s.b)); c+=s*smoothstep(floor,1.,m); } gl_FragColor=vec4(c*.25,1.); }`);
    this.blur = pass({ map: { value: null }, way: { value: new THREE.Vector2() } }, `uniform sampler2D map;uniform vec2 way;
      void main(){ vec3 c=texture2D(map,at).rgb*.227; c+=(texture2D(map,at+way*1.385).rgb+texture2D(map,at-way*1.385).rgb)*.316; c+=(texture2D(map,at+way*3.231).rgb+texture2D(map,at-way*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }`);
    this.last = pass({ map: { value: this.shot.texture }, near: { value: this.b.texture }, wide: { value: this.d.texture }, glow: { value: 0.5 }, rush: { value: 0 }, clock: { value: 0 }, warm: { value: 0 } }, `
      uniform sampler2D map,near,wide;uniform float glow,rush,clock,warm;
      void main(){
        vec2 out_=at-.5; float r=dot(out_,out_)*2.;
        vec3 c;
        if(rush>.01){ c=vec3(0.); vec2 step_=out_*rush*r*.05; for(int i=0;i<6;i++) c+=texture2D(map,at-step_*float(i)).rgb; c/=6.; }
        else c=texture2D(map,at).rgb;
        vec3 g=(texture2D(near,at).rgb*.55+texture2D(wide,at).rgb*.75)*glow;
        c=1.-(1.-min(c,1.))*(1.-min(g,1.));
        float l=dot(c,vec3(.3,.59,.11));
        c=mix(vec3(l),c,1.1);
        c=mix(c,c*c*(3.-2.*c),.22);
        c*=mix(vec3(1.),mix(vec3(.95,.985,1.06),vec3(1.045,1.,.95),smoothstep(.15,.75,l)),warm);
        c*=1.-r*r*.34;
        c+=(fract(sin(dot(gl_FragCoord.xy+clock,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;
        gl_FragColor=vec4(c,1.);
      }`);
  }
  #pass(material, to) { this.quad.material = material; this.renderer.setRenderTarget(to); this.renderer.render(this.stage, this.eye); }
  // o: { rush: how fast it feels 0..1, clock, glow, floor: how bright a thing has to be to glow, warm }
  draw(scene, camera, o) {
    const { renderer } = this;
    if (!this.on) return renderer.render(scene, camera);
    const { x: w, y: h } = renderer.getDrawingBufferSize(this.size);
    if (this.shot.width !== w || this.shot.height !== h) {
      this.shot.setSize(w, h);
      for (const [t, n] of [[this.a, 4], [this.b, 4], [this.c, 12], [this.d, 12]]) t.setSize(Math.max(1, w / n | 0), Math.max(1, h / n | 0));
    }
    renderer.setRenderTarget(this.shot);
    renderer.render(scene, camera);
    const shadows = renderer.shadowMap.autoUpdate, { bright, blur, last } = this;
    renderer.shadowMap.autoUpdate = false;
    bright.uniforms.map.value = this.shot.texture; bright.uniforms.px.value.set(1 / w, 1 / h); bright.uniforms.floor.value = o.floor;
    this.#pass(bright, this.a);
    const soften = (from, x, y, to) => { blur.uniforms.map.value = from.texture; blur.uniforms.way.value.set(x / from.width, y / from.height); this.#pass(blur, to); };
    soften(this.a, 1, 0, this.b); soften(this.b, 0, 1, this.a);
    soften(this.a, 1, 0, this.c); soften(this.c, 0, 1, this.d); soften(this.d, 1.6, 0, this.c); soften(this.c, 0, 1.6, this.d);
    last.uniforms.near.value = this.a.texture;
    Object.assign(last.uniforms.rush, { value: o.rush }); last.uniforms.clock.value = o.clock % 97 * 60 | 0; last.uniforms.glow.value = o.glow; last.uniforms.warm.value = o.warm;
    this.#pass(last, null);
    renderer.shadowMap.autoUpdate = shadows;
  }
}
