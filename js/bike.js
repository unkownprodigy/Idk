// The electric motocross bike and its rider, built in code.
// Bike space: origin at the rear axle, forward is -z, right is +x.
import * as THREE from 'three';
import { Mesher, at, box, tube, panel, loft } from './mesher.js';
import { WHEELBASE } from './config.js';

const BLACK = '#17181a', METAL = '#a9adb2', GOLD = '#94701a';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Reference photo pixels -> bike space. The photo shows the right side, with the rear
// axle at (348, 957) and 293 pixels to a unit. px returns [z, y].
const px = (x, y) => [-(x - 348) / 293, (957 - y) / 293];
const outline = text => text.split(' ').map(p => px(...p.split(',').map(Number)));

// Same, with the corners smoothed into one closed curve.
const rounded = text => new THREE.SplineCurve(outline(text + ' ' + text.split(' ')[0]).map(p => new THREE.Vector2(...p))).getPoints(48).slice(0, -1).map(p => [p.x, p.y]);

const HEAD = px(1268, 290), AXLE = [-WHEELBASE, 0.03];
const RAKE = Math.atan2(HEAD[0] - AXLE[0], HEAD[1] - AXLE[1]);
const FORK = Math.hypot(HEAD[0] - AXLE[0], HEAD[1] - AXLE[1]);
// The same, for parts that turn with the bars: their y axis is the fork line.
const steerSpace = ([z, y]) => {
  const dz = z - HEAD[0], dy = y - HEAD[1], c = Math.cos(RAKE), s = Math.sin(RAKE);
  return [dz * c - dy * s, dy * c + dz * s];
};
const steerOutline = text => outline(text).map(steerSpace);

// Pushes a flat side panel outwards: x offset is `from` at photo x `a`, `to` at `b`.
function flare(geometry, side, a, from, b, to) {
  const p = geometry.attributes.position, za = px(a, 0)[0], zb = px(b, 0)[0];
  for (let i = 0; i < p.count; i++) {
    const t = (p.getZ(i) - za) / (zb - za);
    p.setX(i, p.getX(i) + side * (from + (to - from) * t));
  }
  geometry.computeVertexNormals();
  return geometry;
}
// Curved mudguard skin from sections [photo x, top y, bottom y, half width].
function guard(sections, map) {
  const pos = [], idx = [], across = [[-1, 1], [-0.97, 0.45], [-0.72, 0], [0, -0.12], [0.72, 0], [0.97, 0.45], [1, 1]], n = across.length;
  sections.forEach(([x, top, bottom, half], i) => {
    for (const [a, drop] of across) {
      const [z, y] = map(px(x, top + (bottom - top) * drop));
      pos.push(a * half, y, z);
    }
    if (i) for (let k = 0; k < n - 1; k++) { const p = (i - 1) * n + k; idx.push(p, p + 1, p + n, p + 1, p + n + 1, p + n); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const ring = (r, thick, wide, x, sides = 6) => new THREE.TorusGeometry(r, thick, sides, 44).scale(1, 1, wide / thick).rotateY(Math.PI / 2).translate(x, 0, 0);

function wheel(radius, width, rear) {
  const m = new Mesher(), wall = 0.155, rim = radius - 0.315;
  m.add('rubber', new THREE.TorusGeometry(radius - wall - 0.02, wall, 14, 48).scale(1, 1, width / 2 / wall).rotateY(Math.PI / 2), '#141415');
  const n = 38;
  for (let i = 0; i < n; i++) {
    const spin = new THREE.Matrix4().makeRotationX(i / n * Math.PI * 2);
    const row = i % 2 ? [-0.055, 0.055] : [0];
    for (const x of row) m.add('rubber', box(i % 2 ? 0.085 : 0.12, 0.085, 0.085), '#1a1a1b', spin.clone().multiply(at(x, radius - 0.02, 0)));
    for (const s of [1, -1]) m.add('rubber', box(0.08, 0.1, 0.09), '#1a1a1b', spin.clone().multiply(at(s * width * 0.41, radius - 0.075, 0, 0, 0, -s * 0.6)));
  }
  m.add('metal', ring(rim, 0.032, 0.1, 0), '#1c1d1f');
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * Math.PI * 2, b = a + (i % 4 < 2 ? 0.42 : -0.42), x = i % 2 ? 0.12 : -0.12;
    m.add('metal', tube([x, Math.cos(a) * 0.13, Math.sin(a) * 0.13], [0, Math.cos(b) * rim, Math.sin(b) * rim], 0.009, 0.009, 4), '#c9ccd0');
  }
  m.add('metal', tube([-0.19, 0, 0], [0.19, 0, 0], 0.1, 0.1, 20), '#8d1418');
  for (const s of [1, -1]) m.add('metal', tube([s * 0.11, 0, 0], [s * 0.17, 0, 0], 0.155, 0.13, 20), '#a5161b');
  // Brake disc with cut-outs, on the right
  m.add('metal', ring(rear ? 0.29 : 0.27, 0.035, 0.012, 0.19, 4), '#55585c');
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    m.add('metal', tube([0.19, Math.cos(a) * 0.12, Math.sin(a) * 0.12], [0.19, Math.cos(a + 0.4) * 0.27, Math.sin(a + 0.4) * 0.27], 0.016, 0.016, 4), '#55585c');
  }
  if (rear) {
    m.add('metal', ring(0.33, 0.045, 0.014, -0.2, 4), '#303236').add('metal', ring(0.375, 0.022, 0.03, -0.2, 4), GOLD);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; m.add('metal', tube([-0.2, 0, 0], [-0.2, Math.cos(a) * 0.32, Math.sin(a) * 0.32], 0.025, 0.025, 4), '#303236'); }
  }
  return m;
}

export function buildBike() {
  const materials = {
    paint: new THREE.MeshPhysicalMaterial({ color: '#eceae6', roughness: 0.38, clearcoat: 0.4, side: THREE.DoubleSide }),
    plastic: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }),
    metal: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.7 }),
    rubber: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
  const root = new THREE.Group();
  const part = (mesher, parent = root) => { const g = mesher.group(materials); parent.add(g); return g; };
  const b = new Mesher(), arm = new Mesher(); // arm: everything that moves with the swingarm
  // Tube through photo points at a sideways offset
  const pipe = (m, x, points, r, color, set = 'metal') => {
    const p = outline(points);
    for (let i = 1; i < p.length; i++) {
      m.add(set, tube([x, p[i - 1][1], p[i - 1][0]], [x, p[i][1], p[i][0]], r, r, 12), color);
      if (i > 1) m.add(set, new THREE.SphereGeometry(r, 10, 8).translate(x, p[i - 1][1], p[i - 1][0]), color);
    }
  };

  // Battery with its cooling ribs, cut to the outline
  const pack = '868,520 1060,500 1140,515 1200,610 1205,650 1175,760 1100,800 1040,870 960,875 950,860 960,740 990,690 885,590 865,550';
  b.add('metal', panel(outline(pack), 0.5, 0, 0.03), '#85888b');
  const edge = pack.split(' ').map(p => p.split(',').map(Number));
  for (let y = 535; y < 866; y += 15) {
    const hits = [];
    edge.forEach(([x1, y1], i) => {
      const [x2, y2] = edge[(i + 1) % edge.length];
      if ((y1 > y) !== (y2 > y)) hits.push(x1 + (y - y1) / (y2 - y1) * (x2 - x1));
    });
    hits.sort((a, c) => a - c);
    for (let i = 0; i + 1 < hits.length; i += 2) {
      const [z, yy] = px((hits[i] + hits[i + 1]) / 2, y);
      b.add('metal', box(0.61, 0.02, Math.max(0.05, (hits[i + 1] - hits[i] - 14) / 293)), '#b2b5b8', at(0, yy, z, -0.05));
    }
  }
  b.add('plastic', panel(outline('795,925 940,905 1000,890 1060,868 1110,795 1150,765 1188,770 1185,840 1160,885 1060,920 940,948 880,945'), 0.56, 0, 0.04), BLACK);
  b.add('metal', panel(outline('1072,865 1110,815 1140,812 1138,850'), 0.655, 0, 0), '#6d7073');
  // Black frame spar up to the steering head
  b.add('plastic', panel(outline('1080,378 1200,295 1240,285 1275,395 1200,408 1110,402'), 0.26, 0, 0.04), BLACK);
  // Inverter, motor
  b.add('metal', panel(outline('832,612 850,578 885,588 985,690 965,728 940,715'), 0.46, 0, 0.03), '#303236');
  b.add('metal', panel(outline('826,622 845,600 955,705 940,725'), 0.54, 0, 0.02), METAL);
  const motor = rounded('808,725 818,692 845,674 885,668 922,682 944,712 950,760 948,828 935,866 905,888 862,892 826,876 808,842');
  b.add('metal', panel(motor, 0.52, 0, 0.05), '#a4a7aa');
  for (const s of [1, -1]) {
    b.add('metal', panel(rounded('830,738 850,722 872,726 936,782 936,846 912,870 862,874 832,858'), 0.03, 0.315 * s, 0.015), '#c3c6c8');
    const [mz, my] = px(845, 748);
    b.add('metal', tube([0.3 * s, my, mz], [0.352 * s, my, mz], 0.045, 0.045, 14), '#1b1c1e');
    for (const p of [[815, 700], [898, 670], [948, 735], [946, 850], [858, 888], [812, 780]]) {
      const [z, y] = px(...p);
      b.add('metal', tube([0.29 * s, y, z], [0.33 * s, y, z], 0.018, 0.018, 6), '#6d7073');
    }
    // Swingarm, axle block and frame plate
    arm.add('metal', panel(outline('318,950 345,925 540,860 640,828 765,816 795,850 780,882 690,897 540,932 390,978 322,988'), 0.09, 0.3 * s, 0.03), '#b4b7ba');
    arm.add('metal', panel(outline('630,878 645,855 690,850 682,880'), 0.02, 0.365 * s, 0.008), '#85888b');
    arm.add('metal', tube([0.3 * s, 0, 0], [0.4 * s, 0, 0], 0.055, 0.045, 10), '#d5d7d9');
    b.add('metal', panel(outline('744,715 790,712 806,742 806,838 836,893 800,910 768,862 770,745'), 0.05, 0.3 * s, 0.02), '#b4b7ba');
    pipe(b, 0.31 * s, '1140,512 1050,640 985,745 955,768', 0.068, BLACK, 'plastic');
    pipe(b, 0.2 * s, '855,505 812,585 796,660 790,715', 0.05, BLACK, 'plastic');
    b.add('metal', box(0.36, 0.05, 0.18), METAL, at(0.5 * s, 0.13, -1.55)); // footpeg

    // Bodywork: tank shroud sweeping back under the seat, then the big side panel
    b.add('paint', flare(panel(outline('525,418 640,440 760,460 850,468 905,462 960,430 1010,405 1065,375 1085,397 1120,403 1200,405 1255,397 1365,407 1300,475 1262,530 1220,613 1172,600 1148,560 1125,520 1100,510 1060,515 1018,555 960,535 900,515 800,498 730,492 650,480 545,455'), 0.025, 0, 0.018), s, 525, 0.2, 1300, 0.42), '#fff');
    b.add('paint', flare(panel(outline('1255,399 1362,409 1300,475 1262,530 1222,628 1212,612 1240,520'), 0.02, 0, 0.012), s, 1220, 0.375, 1362, 0.37), '#fff');
    b.add('paint', flare(panel(outline('322,362 520,455 545,456 650,481 735,496 728,520 745,590 770,650 782,665 772,705 760,712 700,692 637,690 632,655 590,605 530,545 470,500 370,440 320,418'), 0.025, 0, 0.018), s, 325, 0.17, 780, 0.3), '#fff');
    b.add('plastic', flare(panel(outline('335,368 430,392 522,420 540,452 520,450 420,402'), 0.02, 0, 0.004), s, 325, 0.155, 780, 0.28), '#b9bbbd');
    b.add('plastic', flare(panel(outline('516,418 527,418 543,453 531,453'), 0.02, 0, 0.004), s, 325, 0.185, 780, 0.31), BLACK);
  }
  b.add('plastic', panel(outline('327,362 420,378 540,396 700,410 840,412 900,404 970,378 1060,344 1120,334 1132,340 1085,380 1010,406 960,434 905,464 850,468 760,460 640,440 525,418'), 0.24, 0, 0.075), '#1f2022');
  b.add('plastic', panel(outline('632,690 662,690 646,785 632,802'), 0.34, 0, 0.01), BLACK);
  // Shock: gold reservoir, black spring
  pipe(b, 0.14, '766,515 764,578', 0.075, GOLD);
  pipe(b, 0, '790,520 750,760', 0.05, METAL);
  for (let i = 0; i < 8; i++) {
    const [z, y] = px(782 - i * 4.5, 570 + i * 25);
    b.add('metal', new THREE.TorusGeometry(0.115, 0.024, 6, 16).rotateX(Math.PI / 2), '#1b1c1e', at(0, y, z, -0.17));
  }
  // Chain, on the left
  pipe(arm, -0.2, '345,848 600,803 790,770', 0.026, GOLD);
  pipe(arm, -0.2, '365,1066 640,935 800,850', 0.026, GOLD);
  // Rear caliper
  arm.add('metal', box(0.1, 0.16, 0.24), '#6d7073', at(0.24, 0.24, -0.22, 0.4));
  part(b);
  const [pz, py] = px(792, 838), swing = new THREE.Group(), carried = new THREE.Group();
  swing.position.set(0, py, pz);
  carried.position.set(0, -py, -pz);
  root.add(swing.add(carried));
  part(arm, carried);
  const rear = part(wheel(1, 0.44, true), carried);

  // Rear mudguard on its own hinge, so it can bend and snap. Drawn slightly longer than
  // the photo so that it meets the road at the angle the physics expects.
  const hinge = px(335, 380), fender = new THREE.Group(), f = new Mesher();
  fender.position.set(0, hinge[1], hinge[0]);
  const local = ([z, y]) => [z - hinge[0], y - hinge[1]];
  f.add('paint', guard([[345, 366, 424, 0.19], [270, 360, 404, 0.2], [200, 357, 389, 0.2], [130, 356, 376, 0.175], [70, 361, 371, 0.125], [30, 367, 372, 0.07], [10, 371, 373, 0.02]], local), '#fff');
  part(f, fender);
  root.add(fender);
  const tip = local(px(10, 373)), fenderTip = V(0, tip[1], tip[0]);

  // Steering
  const steer = new THREE.Group(), turn = new THREE.Group();
  steer.position.set(0, HEAD[1], HEAD[0]);
  steer.rotation.x = RAKE;
  steer.add(turn);
  root.add(steer);
  const s = new Mesher(), low = new Mesher(), S = (x, y) => steerSpace(px(x, y));
  const fork = (x, a, c, r, color, r2 = r, m = s) => { const p = S(...a), q = S(...c); m.add('metal', tube([x, p[1], p[0]], [x, q[1], q[0]], r, r2, 16), color); };
  for (const k of [1, -1]) {
    const x = 0.29 * k;
    fork(x, [1236, 232], [1452, 685], 0.092, GOLD);
    fork(x, [1440, 660], [1454, 690], 0.108, GOLD);
    fork(x, [1330, 445], [1600, 945], 0.058, '#d5d7d9', 0.058, low);
    low.add('metal', box(0.13, 0.26, 0.22), '#3a3c40', at(x, -FORK + 0.02, 0.03));
    low.add('paint', panel(steerOutline('1487,655 1500,682 1545,765 1592,860 1622,935 1575,952 1548,895 1508,785 1480,705'), 0.05, x + 0.075 * k, 0.02), '#fff');
    // Bars, grips, levers
    const p = (px1, py1) => S(px1, py1), rise = p(1236, 212), knee = p(1220, 178), inner = p(1212, 172), end = p(1160, 156);
    s.add('metal', tube([0.12 * k, rise[1], rise[0]], [0.4 * k, knee[1], knee[0]], 0.045), '#26282b');
    s.add('metal', tube([0.4 * k, knee[1], knee[0]], [0.8 * k, inner[1], inner[0]], 0.045), '#26282b');
    s.add('rubber', tube([0.78 * k, inner[1], inner[0]], [1.2 * k, end[1], end[0]], 0.078, 0.078, 14), '#121213');
    s.add('rubber', tube([0.76 * k, inner[1], inner[0]], [0.79 * k, inner[1], inner[0]], 0.13, 0.13, 16), '#121213');
    const l1 = p(1245, 178), l2 = p(1225, 176);
    s.add('metal', tube([0.66 * k, l1[1], l1[0]], [1.12 * k, l2[1], l2[0]], 0.022), METAL);
    s.add('metal', box(0.12, 0.1, 0.14), '#55585c', at(0.64 * k, l1[1], l1[0] + 0.05));
  }
  for (const [x, y, h] of [[1243, 246, 0.17], [1352, 392, 0.13]]) {
    const [z, yy] = S(x, y);
    s.add('metal', box(0.5, h * 0.8, 0.28), '#c3c6c8', at(0, yy, z));
    for (const k of [1, -1]) s.add('metal', tube([0.29 * k, yy - h / 2, z], [0.29 * k, yy + h / 2, z], 0.135, 0.135, 18), '#c3c6c8');
  }
  const screen = S(1222, 190);
  s.add('plastic', box(0.26, 0.34, 0.05), BLACK, at(0, screen[1] - 0.02, screen[0] - 0.02, -0.75)).add('glow', box(0.21, 0.28, 0.01), '#7fd3ee', at(0, screen[1], screen[0] + 0.002, -0.75));
  s.add('paint', panel(steerOutline('1272,195 1292,216 1398,348 1400,366 1348,372 1322,318 1284,235'), 0.42, 0, 0.05), '#fff');
  s.add('paint', guard([[1350, 380, 436, 0.13], [1400, 367, 432, 0.18], [1500, 375, 426, 0.235], [1600, 382, 424, 0.24], [1680, 405, 430, 0.2], [1740, 434, 447, 0.13], [1785, 461, 464, 0.03]], steerSpace), '#fff');
  low.add('metal', box(0.1, 0.24, 0.16), '#8a6a4a', at(0.24, -FORK + 0.12, 0.27));
  part(s, turn);
  const slider = new THREE.Group();
  turn.add(slider);
  part(low, slider);
  const front = part(wheel(1.03, 0.34, false), slider);
  front.position.y = -FORK;

  const hold = S(1184, 163);
  const grips = [1, -1].map(k => { const o = new THREE.Object3D(); o.position.set(1.0 * k, hold[1], hold[0]); turn.add(o); return o; });
  // How far each wheel has moved up from its resting place, in units.
  const reach = Math.hypot(pz, py);
  const suspend = (squat, dive) => {
    swing.rotation.x = Math.asin(Math.max(-0.35, Math.min(0.35, squat / reach)));
    slider.position.y = Math.max(-0.3, Math.min(0.62, dive / Math.cos(RAKE)));
  };
  return { root, rear, front, turn, suspend, fender, fenderTip, grips, paint: materials.paint };
}

// Fine weave and soft creases for the riding gear.
function clothBump() {
  const n = 256, c = document.createElement('canvas'), h = new Float32Array(n * n);
  c.width = c.height = n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n * Math.PI * 2, w = y / n * Math.PI * 2;
    const crease = Math.sin(w * 5 + Math.sin(u * 2) * 1.6 + Math.sin(w * 2 + u) * 1.2);
    h[y * n + x] = Math.max(0, crease) ** 3 * 2.4 + Math.sin(u * 3 + Math.sin(w * 3) * 1.5) * 0.7 + ((x + y) % 4 < 2 ? 0.12 : 0);
  }
  const g = c.getContext('2d'), img = g.createImageData(n, n), at = (x, y) => h[(y + n) % n * n + (x + n) % n];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) img.data.set([128 + (at(x - 1, y) - at(x + 1, y)) * 150, 128 + (at(x, y - 1) - at(x, y + 1)) * 150, 235, 255], (y * n + x) * 4);
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function buildRider() {
  const group = new THREE.Group(), bump = clothBump();
  const cloth = (c, rough = 0.88) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, normalMap: bump, normalScale: new THREE.Vector2(0.55, 0.55) });
  const jersey = cloth('#24262c'), pants = cloth('#1c1d22', 0.75), glove = cloth('#a81a21'), boot = new THREE.MeshStandardMaterial({ color: '#dedbd4', roughness: 0.42 });
  const trim = new THREE.MeshStandardMaterial({ color: '#c3c6c8', roughness: 0.6 }), black = new THREE.MeshStandardMaterial({ color: '#131416', roughness: 0.5 });
  const shell = new THREE.MeshPhysicalMaterial({ color: '#f1efea', roughness: 0.22, clearcoat: 1 });
  const add = (g, m, parent = group) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  // Oval rings up the y axis: [y, half width, half depth, forward offset]
  const oval = (list, sides = 18, square = 2.4) => loft(list.map(([y, w, d, z = 0]) => Array.from({ length: sides }, (_, i) => {
    const a = i / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = 2 / square;
    return [Math.sign(c) * Math.abs(c) ** p * w, y, Math.sign(s) * Math.abs(s) ** p * d + z];
  })));
  // Limb from a to b, one unit long, thickness given along its length.
  const limb = (radii, m) => {
    const mesh = add(oval(radii.map((r, i) => [i / (radii.length - 1) - 0.5, r, r]), 14, 2), m), n = radii.length - 1;
    const balls = [radii[0], radii[n]].map(r => add(new THREE.SphereGeometry(r * 1.01, 14, 10), m));
    return (a, b) => {
      mesh.position.lerpVectors(a, b, 0.5);
      mesh.scale.y = a.distanceTo(b);
      mesh.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
      balls[0].position.copy(a);
      balls[1].position.copy(b);
    };
  };
  const basis = new THREE.Matrix4();
  // Turns an object so its up and right follow the given directions.
  const face = (o, up, right) => {
    const y = up.clone().normalize(), z = right.clone().cross(y).normalize(), x = y.clone().cross(z);
    o.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
  };
  const arms = ['R', 'L'].map(side => {
    const hand = new THREE.Group();
    group.add(hand);
    add(oval([[-0.19, 0.1, 0.1], [-0.05, 0.13, 0.15], [0.09, 0.13, 0.15], [0.17, 0.08, 0.11]], 12).rotateZ(Math.PI / 2), glove, hand);
    for (let i = 0; i < 4; i++) add(new THREE.CapsuleGeometry(0.04, 0.12, 3, 8).rotateX(0.4), glove, hand).position.set(-0.12 + i * 0.08, -0.03, -0.13);
    return { side, upper: limb([0.23, 0.22, 0.2, 0.17], jersey), lower: limb([0.17, 0.185, 0.155, 0.12], jersey), hand };
  });
  const legs = ['R', 'L'].map(side => {
    const foot = new THREE.Group(), guard = new THREE.Group();
    group.add(foot, guard);
    add(panel([[0.34, -0.2], [0.36, 0.02], [0.2, 0.28], [-0.12, 0.26], [-0.34, 0.08], [-0.62, 0.0], [-0.68, -0.1], [-0.62, -0.2]], 0.2, 0, 0.05), boot, foot);
    add(panel([[0.36, -0.27], [0.36, -0.19], [-0.66, -0.19], [-0.7, -0.24], [-0.6, -0.27]], 0.24, 0, 0.02), black, foot);
    add(oval([[-0.3, 0.13, 0.05], [-0.1, 0.2, 0.11], [0.14, 0.2, 0.11], [0.3, 0.12, 0.05]], 12), trim, guard);
    return { side, upper: limb([0.33, 0.32, 0.27, 0.23], pants), lower: limb([0.23, 0.225, 0.22, 0.17], boot), foot, guard };
  });
  const torso = new THREE.Group();
  group.add(torso);
  add(oval([[-0.02, 0.4, 0.3], [0.2, 0.41, 0.31], [0.5, 0.4, 0.31, 0.02], [0.85, 0.47, 0.35, 0.03], [1.15, 0.52, 0.35, 0.02], [1.35, 0.46, 0.29], [1.48, 0.28, 0.22], [1.6, 0.18, 0.17]], 22), jersey, torso);
  add(oval([[-0.32, 0.25, 0.22], [-0.2, 0.38, 0.32], [0.04, 0.43, 0.34], [0.22, 0.42, 0.32]], 20), pants, torso);
  add(new THREE.TorusGeometry(0.4, 0.035, 6, 24).rotateX(Math.PI / 2).scale(1.06, 1, 0.82).translate(0, 0.2, 0), black, torso);
  add(box(0.5, 0.16, 0.02), glove, torso).position.set(0, 1.08, 0.375);
  add(oval([[0, 0.17, 0.16], [0.35, 0.16, 0.15]], 12).translate(0, 1.5, 0), black, torso);
  const helmet = new THREE.Group();
  group.add(helmet);
  add(new THREE.SphereGeometry(0.43, 32, 22).scale(0.9, 1, 1.1), shell, helmet);
  add(panel([[-0.1, -0.14], [-0.6, -0.2], [-0.7, -0.3], [-0.62, -0.42], [-0.3, -0.46], [0.05, -0.4]], 0.4, 0, 0.07), shell, helmet);
  add(box(0.2, 0.09, 0.06), black, helmet).position.set(0, -0.31, -0.74);
  for (const s of [1, -1]) add(box(0.02, 0.07, 0.24), black, helmet).position.set(s * 0.275, -0.3, -0.5);
  add(panel([[0.05, 0.36], [-0.4, 0.45], [-0.86, 0.43], [-0.88, 0.39], [-0.4, 0.27]], 0.44, 0, 0.03), glove, helmet);
  add(new THREE.SphereGeometry(0.4, 24, 14).scale(0.87, 0.46, 0.5).translate(0, 0.04, -0.3), black, helmet);
  add(new THREE.SphereGeometry(0.4, 24, 14).scale(0.78, 0.36, 0.5).translate(0, 0.04, -0.325), new THREE.MeshPhysicalMaterial({ color: '#3a1c0c', roughness: 0.04, metalness: 0.85, clearcoat: 1 }), helmet);
  add(new THREE.TorusGeometry(0.43, 0.035, 6, 36).rotateX(Math.PI / 2).scale(0.905, 1.6, 1.1).translate(0, 0.05, 0), black, helmet);

  // Joint position for a two-bone limb, bending towards pole.
  const joint = (a, b, l1, l2, pole) => {
    const dir = b.clone().sub(a), d = Math.min(dir.length(), (l1 + l2) * 0.999);
    dir.normalize();
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    return a.clone().addScaledVector(dir, x).addScaledVector(side, h);
  };
  // j: a position for every joint. look: extra helmet pitch.
  function draw(j, look = 0) {
    const right = j.shoulderR.clone().sub(j.shoulderL), up = j.neck.clone().sub(j.pelvis);
    torso.position.copy(j.pelvis);
    face(torso, up, right);
    helmet.position.copy(j.head);
    face(helmet, j.head.clone().sub(j.neck), right);
    helmet.rotateX(look);
    for (const arm of arms) {
      const [s, e, h] = ['shoulder', 'elbow', 'hand'].map(k => j[k + arm.side]);
      arm.upper(s, e);
      arm.lower(e, h);
      arm.hand.position.copy(h);
      face(arm.hand, e.clone().sub(h).add(V(0, 0.01, 0)).cross(right).cross(e.clone().sub(h)).negate(), right);
    }
    const across = j.hipR.clone().sub(j.hipL);
    for (const leg of legs) {
      const [h, k, a] = ['hip', 'knee', 'ankle'].map(n => j[n + leg.side]), shin = k.clone().sub(a), thigh = h.clone().sub(k);
      leg.upper(h, k);
      leg.lower(k, a);
      const front = shin.clone().normalize().sub(thigh.normalize()).normalize(); // points out of the kneecap
      leg.guard.position.copy(k).addScaledVector(front, -0.13);
      face(leg.guard, shin, across);
      leg.foot.position.copy(a);
      face(leg.foot, shin.normalize().lerp(up.clone().normalize(), 0.35), across);
    }
  }
  // hip: seat position, bend: torso forward lean, look: helmet pitch, hands/feet: targets
  function pose(hip, bend, look, hands, feet) {
    const along = V(0, Math.cos(bend), -Math.sin(bend)), j = { pelvis: hip.clone() };
    j.neck = hip.clone().addScaledVector(along, 1.62);
    j.head = j.neck.clone().add(V(0, 0.36, -0.08));
    ['R', 'L'].forEach((side, i) => {
      const s = i ? -1 : 1;
      j['shoulder' + side] = hip.clone().addScaledVector(along, 1.3).add(V(0.46 * s, 0, 0));
      j['hand' + side] = hands[i].clone();
      j['elbow' + side] = joint(j['shoulder' + side], hands[i], 0.98, 0.95, V(s * 1.2, 0.1, 0.5));
      j['hip' + side] = hip.clone().add(V(0.22 * s, 0, 0));
      j['ankle' + side] = feet[i].clone().add(V(0, 0.3, 0.12));
      j['knee' + side] = joint(j['hip' + side], j['ankle' + side], 1.3, 1.25, V(s * 0.45, 0.35, -1));
    });
    draw(j, look);
    return j;
  }
  return { group, pose, draw };
}
