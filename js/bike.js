// The electric motocross bike and its rider, built in code.
// Bike space: origin at the rear axle, forward is -z, right is +x.
import * as THREE from 'three';
import { Mesher, at, box, tube, panel } from './mesher.js';
import { BLACK, METAL, GOLD, plan, slope, flare, guard, wheel, materials } from './parts.js';
import { lit } from './night.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// The reference photo, and where its fork is: from the top of the steering to the front axle.
const { px, outline, rounded } = plan(348, 957, 293);
const HEAD = px(1268, 290), AXLE = [-4.4, 0.03]; // the front one, PHYSICS.wheelbase ahead
const RAKE = Math.atan2(HEAD[0] - AXLE[0], HEAD[1] - AXLE[1]);
const FORK = Math.hypot(HEAD[0] - AXLE[0], HEAD[1] - AXLE[1]);
const steerSpace = slope(HEAD, RAKE);
const X = x => px(x, 0)[0];
const steerOutline = text => outline(text).map(steerSpace);

const STREET = { slick: true, wall: 0.13, rimColor: '#c0161e' };
// road: the supermoto, on smooth tyres and bigger rims.
export function buildBike(road = false) {
  const root = new THREE.Group();
  const part = (mesher, parent = root) => { const g = mesher.group(materials()); parent.add(g); return g; };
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
    b.add('paint', flare(panel(outline('525,418 640,440 760,460 850,468 905,462 960,430 1010,405 1065,375 1085,397 1120,403 1200,405 1255,397 1365,407 1300,475 1262,530 1220,613 1172,600 1148,560 1125,520 1100,510 1060,515 1018,555 960,535 900,515 800,498 730,492 650,480 545,455'), 0.025, 0, 0.018), s, X(525), 0.2, X(1300), 0.42), '#fff');
    b.add('paint', flare(panel(outline('1255,399 1362,409 1300,475 1262,530 1222,628 1212,612 1240,520'), 0.02, 0, 0.012), s, X(1220), 0.375, X(1362), 0.37), '#fff');
    b.add('paint', flare(panel(outline('322,362 520,455 545,456 650,481 735,496 728,520 745,590 770,650 782,665 772,705 760,712 700,692 637,690 632,655 590,605 530,545 470,500 370,440 320,418'), 0.025, 0, 0.018), s, X(325), 0.17, X(780), 0.3), '#fff');
    b.add('plastic', flare(panel(outline('335,368 430,392 522,420 540,452 520,450 420,402'), 0.02, 0, 0.004), s, X(325), 0.155, X(780), 0.28), '#b9bbbd');
    b.add('plastic', flare(panel(outline('516,418 527,418 543,453 531,453'), 0.02, 0, 0.004), s, X(325), 0.185, X(780), 0.31), BLACK);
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
  const rear = part(wheel({ radius: 1, width: road ? 0.5 : 0.44, ...road && STREET, disc: [0.29, 0.19], sprocket: [0.33, -0.2] }), carried);

  // Rear mudguard on its own hinge, so it can bend and snap. Drawn slightly longer than
  // the photo so that it meets the road at the angle the physics expects.
  const hinge = px(335, 380), fender = new THREE.Group(), f = new Mesher();
  fender.position.set(0, hinge[1], hinge[0]);
  const local = ([z, y]) => [z - hinge[0], y - hinge[1]];
  f.add('paint', guard([[345, 366, 424, 0.19], [270, 360, 404, 0.2], [200, 357, 389, 0.2], [130, 356, 376, 0.175], [70, 361, 371, 0.125], [30, 367, 372, 0.07], [10, 371, 373, 0.02]], (x, y) => local(px(x, y))), '#fff');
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
  s.add('paint', guard([[1350, 380, 436, 0.13], [1400, 367, 432, 0.18], [1500, 375, 426, 0.235], [1600, 382, 424, 0.24], [1680, 405, 430, 0.2], [1740, 434, 447, 0.13], [1785, 461, 464, 0.03]], S), '#fff');
  low.add('metal', box(0.1, 0.24, 0.16), '#8a6a4a', at(0.24, -FORK + 0.12, 0.27));
  part(s, turn);
  const slider = new THREE.Group();
  turn.add(slider);
  part(low, slider);
  const front = part(wheel({ radius: 1.03, width: road ? 0.4 : 0.34, ...road && STREET, disc: [0.27, 0.19] }), slider);
  front.position.y = -FORK;

  const hold = S(1184, 163);
  const grips = [1, -1].map(k => { const o = new THREE.Object3D(); o.position.set(1.0 * k, hold[1], hold[0]); turn.add(o); return o; });
  // How far each wheel has moved up from its resting place, in units: the back one with the swingarm, the front one along the fork.
  const reach = Math.hypot(pz, py), droop = Math.asin(py / reach);
  const suspend = (squat, dive) => {
    swing.rotation.x = Math.asin(Math.max(-0.6, Math.min(0.6, (py - squat) / reach))) - droop;
    slider.position.y = dive;
  };
  return {
    root, rear, front, turn, suspend, fender, fenderTip, grips, paint: materials().paint,
    middle: V(0, 0.95, -2.1), gyre: 1.45, // its own centre of mass, and how far out its weight sits
    radius: 1, near: 1, bright: 1, // its back wheel, and in the garage how near the camera comes and how strong the light is
    // What meets the road when it tumbles.
    hull: [[0, -1, 0], [0, -0.7, 0.7], [0, -1, -4.4], [0, -0.7, -5.1], [0, 0, -5.4], [0, 0, 1], [1.15, 2.75, -2.85], [-1.15, 2.75, -2.85], [0.55, 0.1, -1.55], [-0.55, 0.1, -1.55], [0, 2, 1], [0, 2.1, -0.4], [0, 2.6, -3.3], [0.4, 1.6, -2.4], [-0.4, 1.6, -2.4], [0.2, 1.8, -4.9], [-0.2, 1.8, -4.9]].map(p => V(...p)),
    fit: { seat: [0, 0], pegs: [0, 0] }, // the rider's poses are made for this bike: see rider.js
  };
}
