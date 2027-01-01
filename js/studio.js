// The garage: the bike on its back wheel in a black studio, lit from behind like the main menu.
// Everything in here lives on its own layer, so the world outside stays built but isn't drawn.
import * as THREE from 'three';

const LAYER = 1, FLOOR = 2, POSE = 0.52; // how far up the front is, radians
const BACK = `
  varying vec3 dir; uniform float face, wide;
  // A band of light with one crisp edge, fading away above it.
  float wave(vec2 p, float at, float phase, float slope){
    float y = p.y - at - slope * p.x - .17 * sin(p.x * 2.1 + phase);
    return y > 0. ? exp(-y * 7.) * .75 + exp(-y * 60.) * .5 : exp(y * 120.);
  }
  void main(){
    vec3 d = normalize(dir);
    float a = atan(d.x, -d.z) - face; a = mod(a + 3.14159265, 6.2831853) - 3.14159265;
    vec2 p = vec2(a, asin(clamp(d.y, -1., 1.))) * 4. / wide;
    float light = wave(p, .86, 2.2, .62) * .1 + wave(p, .4, .7, .55) * .17 + wave(p, -.06, 2.9, .4) * .2 + wave(p, -.4, 4.4, .5) * .09;
    light *= smoothstep(-2.4, .1, p.x);
    vec2 q = p - vec2(.2, .1);
    light += .24 * exp(-dot(q, q * vec2(2.2, 4.5)) * 1.9) * (.35 + wave(p, -.06, 2.9, .4) * 1.1);
    light += .42 * exp(-abs(p.y + .02) * 26.) * exp(-pow(p.x + .25, 2.) * 1.6); // where the floor meets the wall
    gl_FragColor = vec4(vec3(.93, .96, 1.) * light, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function buildStudio(renderer, scene, light) {
  const camera = new THREE.PerspectiveCamera(27, 1, 0.5, 120), under = camera.clone();
  camera.layers.enable(LAYER); camera.layers.disable(0); camera.layers.enable(FLOOR);
  under.layers.set(LAYER);
  light.layers.enable(LAYER);

  // Soft boxes for the paint, plastics and spokes to reflect.
  const box = new THREE.Scene();
  const panel = (x, y, z, w, h, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    box.add(m);
  };
  panel(-9, 5, -2, 16, 5, 8); panel(1, 10, 0, 4, 18, 5); panel(8, 4, -8, 2.5, 8, 3); panel(8, 4, 9, 2.5, 8, 2.6); panel(9, 6, 0, 10, 1.6, 1.6);
  let air;
  const relight = () => { const pmrem = new THREE.PMREMGenerator(renderer); air = pmrem.fromScene(box, 0.03, 0.1, 60).texture; pmrem.dispose(); };
  relight();

  const face = { value: 0 }, wide = { value: 1 };
  const wall = new THREE.Mesh(new THREE.SphereGeometry(60, 32, 20), new THREE.ShaderMaterial({
    uniforms: { face, wide }, side: THREE.BackSide, depthWrite: false, depthTest: false, fragmentShader: BACK,
    vertexShader: 'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}',
  }));
  wall.frustumCulled = false;
  wall.renderOrder = -9;
  wall.layers.set(LAYER);

  // The floor mirrors what stands on it: drawn once from below, then laid over the floor, softer further off.
  const mirror = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType }), lay = new THREE.Matrix4();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { map: { value: mirror.texture }, lay: { value: lay } },
    vertexShader: 'uniform mat4 lay;varying vec4 at;varying vec3 spot;void main(){spot=position;at=lay*vec4(position,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform sampler2D map;varying vec4 at;varying vec3 spot;
      void main(){
        vec2 uv=at.xy/at.w; vec3 c=vec3(0.); float all=0., grit=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
        for(int i=0;i<9;i++){ float t=(float(i)+grit)/9., w=1.-t*.75; vec2 o=vec2((fract(grit*7.+float(i)*.618)-.5)*.012*t,.055*t*t); c+=texture2D(map,uv+o).rgb*w; all+=w; }
        gl_FragColor=vec4(c/all*.5*exp(-length(spot.xz)*.03),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  floor.layers.set(FLOOR);
  scene.add(wall, floor);

  const eye = new THREE.Vector3(), aim = new THREE.Vector3(), look = new THREE.Vector3(), size = new THREE.Vector2(), pose = new THREE.Matrix4(), tilt = new THREE.Matrix4();
  let bike, kept = null, turn = 0, near = 0, before = 0, close = 0; // near: how far the camera has gone up to the rider
  return {
    again() { const open = scene.environment === air; relight(); if (open) scene.environment = air; },
    show(next) { bike = next; bike.root.traverse(o => o.layers.enable(LAYER)); }, // while closed
    light(node) { node.traverse(o => o.layers.enable(LAYER)); }, // something else to be seen in here
    open(clock, again) { // again: carries on turning where it was
      if (kept) return;
      const { root } = bike;
      kept = { parent: root.parent, auto: root.matrixAutoUpdate, matrix: root.matrix.clone(), env: scene.environment, bright: scene.environmentIntensity, turn: scene.environmentRotation.y, near: scene.fog.near, far: scene.fog.far, color: light.color.clone(), power: light.intensity };
      scene.add(root);
      root.matrixAutoUpdate = false;
      if (!again) turn = clock;
      scene.environment = air;
      scene.environmentIntensity = bike.bright;
      scene.environmentRotation.y = 0;
      scene.fog.near = 900; scene.fog.far = 1000;
      light.color.set('#f4f8ff');
      light.intensity = 3.4;
    },
    close() {
      if (!kept) return;
      const { root } = bike;
      kept.parent.add(root);
      root.matrixAutoUpdate = kept.auto;
      root.matrix.copy(kept.matrix);
      scene.environment = kept.env;
      scene.environmentIntensity = kept.bright;
      scene.environmentRotation.y = kept.turn;
      scene.fog.near = kept.near; scene.fog.far = kept.far;
      light.color.copy(kept.color);
      light.intensity = kept.power;
      kept = null;
    },
    // tall: the panel covers the bottom of the screen instead of the left. sit: puts the rider on the bike, when it is him we look at.
    draw(clock, tall, wear, still, sit, face_, fit, away = 1) { // fit: hangs his parts on it, once it stands as it will; // face_: near enough to see who it is
      near += (!!sit - near) * (still ? 1 : 1 - Math.exp(-Math.max(0, clock - before) * 6));
      close += (!!face_ - close) * (still ? 1 : 1 - Math.exp(-Math.max(0, clock - before) * 6));
      before = clock;
      const s = still ? 0.35 : (clock - turn) * 0.32 + 0.3, w = renderer.getSize(size).x, h = size.y, aspect = w / h;
      pose.makeTranslation(0, bike.radius, 0.23 + 1.77 * bike.near).multiply(tilt.makeRotationX(POSE));
      bike.root.matrix.copy(pose);
      bike.turn.rotation.y = 0.12 * Math.sin(s * 1.3);
      bike.suspend(0.06, -0.13);
      bike.fender.rotation.x = -wear * 0.62;
      bike.root.updateMatrixWorld(true);
      const head = sit?.(); // where his head has got to
      fit?.();
      // Swings gently round from the side, the way the picture on the main menu faces.
      const a = Math.PI / 2 - 0.06 + 0.72 * near + Math.sin(s) * 0.62, free = tall ? 1 : 0.58; // share of the width beside the panel
      const far = Math.max(tall ? 28.5 : 15.5, 8.4 / (Math.tan(camera.fov * Math.PI / 360) * 2 * aspect * free)) * bike.near * (1 - 0.4 * near) * away, up = 2.55 * bike.near + 1.75 * near * (away > 1 ? 1.75 : 1), z = 1.1 * near;
      eye.set(Math.sin(a) * far, 0.95 + 0.25 * Math.sin(s * 0.7) + 2.2 * near, Math.cos(a) * far + z);
      camera.aspect = under.aspect = aspect;
      camera.position.copy(eye);
      aim.set(0, up, z);
      if (head && close > 0.01) { // up to his face, a little from the front
        const b = 2.2 + 0.32 * Math.sin(s), away = (tall ? 5.6 : 3.9) / (2 * Math.tan(camera.fov * Math.PI / 360));
        eye.lerp(look.set(head.x + Math.sin(b) * away, head.y + 0.5, head.z + Math.cos(b) * away), close);
        aim.lerp(look.set(head.x, head.y - (tall ? 0.35 : 0.45), head.z), close);
        camera.position.copy(eye);
      }
      camera.lookAt(aim);
      if (tall) camera.setViewOffset(w, h, 0, h * 0.29, w, h); else camera.setViewOffset(w, h, w * -0.215, h * 0.02, w, h);
      camera.updateMatrixWorld();
      face.value = Math.atan2(-eye.x, eye.z) + Math.sin(s) * 0.1;
      wide.value = Math.max(0.9, Math.min(1.5, aspect / 1.5));
      light.target.position.set(0, 2, 0);
      light.position.set(-Math.sin(a) * 60 - Math.cos(a) * 25, 62, -Math.cos(a) * 60 + Math.sin(a) * 25);

      under.position.set(eye.x, -eye.y, eye.z);
      under.up.set(0, -1, 0);
      under.lookAt(aim.set(aim.x, -aim.y, aim.z));
      under.updateMatrixWorld();
      under.projectionMatrix.copy(camera.projectionMatrix);
      under.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      lay.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);
      renderer.setRenderTarget(mirror);
      renderer.clear();
      renderer.render(scene, under);
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
  };
}
