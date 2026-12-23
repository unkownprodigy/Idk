// The electric motocross bike and its rider, built in code.
// Bike space: origin at the rear axle, forward is -z, right is +x.
import * as THREE from 'three';
import { Mesher, at, box, tube, panel } from './mesher.js';
import { WHEELBASE } from './config.js';

const BLACK = '#17181a', CARBON = '#26282b', METAL = '#a9adb2', RED = '#c81f27';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function wheel(radius, width, sprocket) {
  const m = new Mesher();
  const tyre = new THREE.TorusGeometry(radius - width * 0.48, width * 0.48, 12, 40).rotateY(Math.PI / 2);
  m.add('rubber', tyre, '#121213');
  const n = 34;
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, spin = new THREE.Matrix4().makeRotationX(a);
    const side = i % 2 ? 0.075 : -0.075;
    m.add('rubber', box(0.12, 0.09, 0.1), '#1b1b1c', spin.clone().multiply(at(side, radius - 0.02, 0)));
    for (const s of [1, -1]) m.add('rubber', box(0.1, 0.09, 0.09), '#1b1b1c', spin.clone().multiply(at(s * width * 0.4, radius - 0.1, 0, 0, 0, -s * 0.7)));
  }
  m.add('metal', new THREE.TorusGeometry(radius - width * 0.95, 0.05, 6, 40).scale(1, 1, 2.6).rotateY(Math.PI / 2), '#2a2b2e');
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * Math.PI * 2, b = a + (i % 4 < 2 ? 0.35 : -0.35), r = radius - width * 0.95, x = i % 2 ? 0.12 : -0.12;
    m.add('metal', tube([x, Math.cos(a) * 0.13, Math.sin(a) * 0.13], [0, Math.cos(b) * r, Math.sin(b) * r], 0.012, 0.012, 4), '#c9ccd0');
  }
  m.add('metal', tube([-0.2, 0, 0], [0.2, 0, 0], 0.13), '#3b3d41');
  m.add('metal', new THREE.TorusGeometry(0.34, 0.05, 4, 28).scale(1, 1, 0.3).rotateY(Math.PI / 2).translate(-0.2, 0, 0), METAL);
  if (sprocket) m.add('metal', new THREE.TorusGeometry(0.3, 0.06, 4, 28).scale(1, 1, 0.4).rotateY(Math.PI / 2).translate(0.22, 0, 0), RED);
  return m;
}

export function buildBike() {
  const materials = {
    paint: new THREE.MeshPhysicalMaterial({ color: '#eceae6', roughness: 0.35, clearcoat: 0.5, side: THREE.DoubleSide }),
    plastic: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.75 }),
    rubber: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
  const root = new THREE.Group();
  const part = (mesher, parent = root) => { const g = mesher.group(materials); parent.add(g); return g; };
  const rear = part(wheel(1, 0.44, true));

  const b = new Mesher();
  const head = [0, 1.75, -3.3];
  // Structural battery, motor, frame
  b.add('metal', panel([[-2.05, 0.05], [-2.0, 1.25], [-2.95, 1.5], [-3.08, 1.2], [-2.75, -0.02]], 0.5, 0, 0.05), CARBON);
  for (let i = 0; i < 7; i++) b.add('metal', box(0.66, 0.045, 0.72 + i * 0.022), '#3a3d41', at(0, 0.22 + i * 0.145, -2.42 - i * 0.02, 0.12));
  b.add('metal', tube([-0.3, 0.12, -1.95], [0.32, 0.12, -1.95], 0.36, 0.36, 24), '#33363a');
  b.add('metal', tube([0.3, 0.12, -1.95], [0.37, 0.12, -1.95], 0.24, 0.2, 24), METAL);
  b.add('plastic', panel([[-1.7, -0.2], [-2.75, -0.12], [-3.0, 0.3], [-2.85, 0.32], [-2.65, -0.02], [-1.7, -0.1]], 0.44), BLACK);
  b.add('metal', tube([0, 0.25, -1.15], [0, 1.2, -1.6], 0.09), METAL);
  for (let i = 0; i < 8; i++) b.add('metal', new THREE.TorusGeometry(0.13, 0.026, 6, 14).rotateX(Math.PI / 2), RED, at(0, 0.36 + i * 0.09, -1.2 - i * 0.043, -0.44));
  b.add('metal', tube([0.23, 0.33, 0], [0.23, 0.22, -1.9], 0.03, 0.03, 5), '#55585c').add('metal', tube([0.23, -0.33, 0], [0.23, 0, -1.9], 0.03, 0.03, 5), '#55585c');
  for (const s of [1, -1]) {
    b.add('metal', tube([0.32 * s, 0, 0.15], [0.28 * s, 0.1, -1.8], 0.085, 0.13), METAL);
    b.add('metal', box(0.09, 0.24, 0.42), '#3b3d41', at(0.34 * s, 0, 0));
    b.add('metal', tube([0.1 * s, 1.75, -3.25], [0.27 * s, 1.2, -1.7], 0.08), CARBON);
    b.add('metal', tube([0.27 * s, 1.2, -1.7], [0.27 * s, 0.05, -1.72], 0.09), CARBON);
    b.add('metal', tube([0.1 * s, 1.5, -3.25], [0.24 * s, -0.05, -2.82], 0.07), CARBON);
    b.add('metal', tube([0.2 * s, 1.2, -1.75], [0.15 * s, 1.55, -0.25], 0.05), CARBON);
    b.add('metal', tube([0.24 * s, 0.75, -1.65], [0.15 * s, 1.45, -0.4], 0.045), CARBON);
    b.add('metal', box(0.4, 0.07, 0.2), METAL, at(0.52 * s, 0.02, -1.8));
    // Plastics
    const flare = new THREE.Matrix4().makeRotationY(s * 0.1).setPosition(0.13 * s, 0, 0);
    b.add('paint', panel([[-1.75, 1.66], [-3.1, 1.88], [-3.7, 1.52], [-3.62, 1.34], [-2.85, 0.92], [-2.55, 0.5], [-2.3, 0.6], [-2.3, 1.05], [-1.75, 1.4]], 0.03, 0.1 * s), '#fff', flare);
    b.add('plastic', panel([[-2.0, 1.44], [-3.3, 1.62], [-3.36, 1.52], [-2.05, 1.32]], 0.03, 0.135 * s, 0.012), RED, flare);
    b.add('plastic', panel([[-2.42, 1.24], [-2.95, 1.2], [-2.62, 0.86]], 0.03, 0.135 * s, 0.012), BLACK, flare);
    b.add('paint', panel([[-1.6, 1.6], [-0.05, 1.66], [0.2, 1.56], [-0.35, 1.2], [-1.15, 0.98], [-1.5, 1.15]], 0.03, 0.25 * s), '#fff');
    b.add('plastic', panel([[-1.2, 1.42], [-0.35, 1.5], [-0.55, 1.3], [-1.1, 1.16]], 0.03, 0.275 * s, 0.01), BLACK);
  }
  b.add('plastic', panel([[-3.15, 1.86], [-2.3, 1.84], [-1.6, 1.8], [-0.5, 1.84], [0.1, 1.78], [0.05, 1.66], [-1.6, 1.62], [-3.1, 1.7]], 0.34, 0, 0.08), '#1d1e20');
  part(b);

  // Rear fender on its own hinge, so it can bend and snap.
  const fender = new THREE.Group();
  fender.position.set(0, 1.58, 0);
  const f = new Mesher();
  const curve = t => [0.1 - 0.3 * t * t, t * 1.92 - 0.1]; // y, z
  const strip = new THREE.BufferGeometry(), pos = [], idx = [], N = 14, across = [-1, -0.8, 0, 0.8, 1], drop = [-0.11, 0, 0.05, 0, -0.11];
  for (let i = 0; i <= N; i++) {
    const [y, z] = curve(i / N), w = 0.29 - 0.09 * (i / N);
    across.forEach((a, k) => pos.push(a * w, y + drop[k] * (1 - 0.4 * i / N), z));
    if (i < N) for (let k = 0; k < 4; k++) { const p = i * 5 + k; idx.push(p, p + 5, p + 1, p + 1, p + 5, p + 6); }
  }
  strip.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(idx);
  strip.computeVertexNormals();
  f.add('paint', strip, '#fff');
  f.add('glow', box(0.2, 0.05, 0.03), '#ff3524', at(0, -0.06, 1.62));
  part(f, fender);
  root.add(fender);

  // Steering: this group's y axis is the fork line.
  const axle = V(0, 0.05, -WHEELBASE), axis = V(...head).sub(axle).normalize();
  const rake = Math.atan2(axis.z, axis.y), len = V(...head).distanceTo(axle);
  const steer = new THREE.Group();
  steer.position.set(...head);
  steer.rotation.x = rake;
  const turn = new THREE.Group(); // turns with the bars
  steer.add(turn);
  root.add(steer);
  const s = new Mesher();
  for (const k of [1, -1]) {
    const x = 0.29 * k;
    s.add('metal', tube([x, -len, 0], [x, -len + 1, 0], 0.065), '#d8c07a');
    s.add('metal', tube([x, -len + 0.85, 0], [x, 0.5, 0], 0.105, 0.105, 14), '#222428');
    s.add('metal', box(0.12, 0.26, 0.24), '#3b3d41', at(x, -len, 0));
    s.add('paint', box(0.06, 0.85, 0.24), '#fff', at(x * 1.22, -len + 0.5, -0.03));
    s.add('metal', tube([0.12 * k, 0.55, 0], [0.42 * k, 0.88, 0.02], 0.05), '#33363a').add('metal', tube([0.42 * k, 0.88, 0.02], [1.05 * k, 0.98, 0.16], 0.05), '#33363a');
    s.add('rubber', tube([0.8 * k, 0.94, 0.105], [1.2 * k, 1.0, 0.195], 0.085), '#0e0e0f');
    s.add('metal', tube([0.76 * k, 0.92, -0.05], [1.12 * k, 0.95, -0.08], 0.025), METAL);
    s.add('plastic', panel([[-0.17, 0.84], [-0.21, 1.0], [-0.15, 1.04], [-0.11, 0.86]], 0.34, 0.99 * k, 0.015), '#d9d6cf');
  }
  s.add('metal', box(0.8, 0.11, 0.34), METAL, at(0, 0.46, 0)).add('metal', box(0.8, 0.13, 0.34), METAL, at(0, -0.22, 0));
  s.add('plastic', tube([-0.32, 0.86, 0], [0.32, 0.86, 0], 0.1), RED);
  s.add('plastic', box(0.32, 0.5, 0.06), BLACK, at(0, 0.8, 0.12, -0.45)).add('glow', box(0.26, 0.42, 0.02), '#7fd3ee', at(0, 0.815, 0.15, -0.45));
  s.add('paint', box(0.6, 0.8, 0.06), '#fff', at(0, 0.5, -0.32, -0.12)).add('glow', box(0.26, 0.1, 0.03), '#fff2d0', at(0, 0.32, -0.37, -0.12));
  // High front fender
  const ff = new THREE.BufferGeometry(), fp = [], fi = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12, z = 0.5 - t * 2.15, y = -0.42 - 0.75 * (t - 0.42) ** 2 - t * 0.62, w = 0.26 * Math.sin(Math.PI * (0.28 + t * 0.55));
    [-1, -0.5, 0, 0.5, 1].forEach((a, k) => fp.push(a * w, y + [-0.1, 0, 0.05, 0, -0.1][k], z));
    if (i < 12) for (let k = 0; k < 4; k++) { const p = i * 5 + k; fi.push(p, p + 5, p + 1, p + 1, p + 5, p + 6); }
  }
  ff.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)).setIndex(fi);
  ff.computeVertexNormals();
  s.add('paint', ff, '#fff');
  part(s, turn);
  const front = part(wheel(1.05, 0.34, false), turn);
  front.position.y = -len;
  front.rotation.order = 'XYZ';

  const grips = [1, -1].map(k => { const o = new THREE.Object3D(); o.position.set(1.0 * k, 0.99, 0.15); turn.add(o); return o; });
  return { root, rear, front, turn, fender, rake, grips, paint: materials.paint };
}

export function buildRider() {
  const group = new THREE.Group();
  const cloth = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const jersey = cloth('#24262c'), pants = cloth('#1b1c20'), glove = cloth('#c81f27'), boot = cloth('#dedbd4');
  const shell = new THREE.MeshPhysicalMaterial({ color: '#f1efea', roughness: 0.25, clearcoat: 1 });
  const add = (g, m, parent = group) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const limb = (r1, r2, m) => {
    const g = new THREE.CylinderGeometry(r2, r1, 1, 12);
    const mesh = add(g, m);
    const ball = add(new THREE.SphereGeometry(r1 * 1.02, 12, 10), m);
    return (a, b) => {
      mesh.position.lerpVectors(a, b, 0.5);
      mesh.scale.y = a.distanceTo(b);
      mesh.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
      ball.position.copy(a);
    };
  };
  const arms = [1, -1].map(() => ({ upper: limb(0.21, 0.15, jersey), lower: limb(0.16, 0.12, jersey), hand: add(new THREE.SphereGeometry(0.16, 10, 8).scale(1.25, 0.9, 1), glove) }));
  const legs = [1, -1].map(() => ({ upper: limb(0.3, 0.21, pants), lower: limb(0.22, 0.17, boot), foot: add(box(0.26, 0.22, 0.8), boot) }));
  const torso = new THREE.Group();
  group.add(torso);
  add(new THREE.CapsuleGeometry(0.4, 0.72, 6, 16).scale(1.08, 1, 0.78).translate(0, 0.78, 0), jersey, torso);
  add(new THREE.SphereGeometry(0.42, 14, 10).scale(0.98, 0.8, 0.85).translate(0, 0.08, 0), pants, torso);
  add(new THREE.CapsuleGeometry(0.2, 0.7, 4, 10).rotateZ(Math.PI / 2).scale(1, 1, 0.95).translate(0, 1.3, 0), jersey, torso);
  add(box(0.5, 0.18, 0.02), glove, torso).position.set(0, 1.05, 0.325);
  const helmet = new THREE.Group();
  group.add(helmet);
  add(new THREE.SphereGeometry(0.42, 22, 16).scale(0.92, 1, 1.08), shell, helmet);
  add(panel([[-0.1, -0.12], [-0.62, -0.2], [-0.66, -0.34], [-0.45, -0.44], [0.02, -0.4]], 0.44, 0, 0.05), shell, helmet);
  add(panel([[0.0, 0.33], [-0.72, 0.42], [-0.74, 0.37], [-0.36, 0.2]], 0.5, 0, 0.03), glove, helmet);
  add(new THREE.SphereGeometry(0.4, 16, 10).scale(0.86, 0.42, 0.5).translate(0, 0.04, -0.3), new THREE.MeshStandardMaterial({ color: '#2b1a10', roughness: 0.08, metalness: 0.9 }), helmet);

  // Joint position for a two-bone limb, bending towards pole.
  const joint = (a, b, l1, l2, pole) => {
    const dir = b.clone().sub(a), d = Math.min(dir.length(), (l1 + l2) * 0.999);
    dir.normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    return a.clone().addScaledVector(dir, x).addScaledVector(side, h);
  };
  // hip: seat position, bend: torso forward lean, look: helmet pitch, hands/feet: targets
  function pose(hip, bend, look, hands, feet) {
    torso.position.copy(hip);
    torso.rotation.x = -bend;
    const along = V(0, Math.cos(bend), -Math.sin(bend));
    const neck = hip.clone().addScaledVector(along, 1.95);
    helmet.position.copy(neck).add(V(0, 0, -0.08));
    helmet.rotation.x = look;
    arms.forEach((arm, i) => {
      const s = i ? -1 : 1, shoulder = hip.clone().addScaledVector(along, 1.3).add(V(0.44 * s, 0, 0));
      const elbow = joint(shoulder, hands[i], 0.98, 0.95, V(s * 1.2, 0.1, 0.5));
      arm.upper(shoulder, elbow);
      arm.lower(elbow, hands[i]);
      arm.hand.position.copy(hands[i]);
    });
    legs.forEach((leg, i) => {
      const s = i ? -1 : 1, top = hip.clone().add(V(0.22 * s, 0, 0)), ankle = feet[i].clone().add(V(0, 0.22, 0.12));
      const knee = joint(top, ankle, 1.3, 1.3, V(s * 0.45, 0.35, -1));
      leg.upper(top, knee);
      leg.lower(knee, ankle);
      leg.foot.position.copy(feet[i]).add(V(0, 0.08, -0.12));
    });
  }
  return { group, pose };
}
