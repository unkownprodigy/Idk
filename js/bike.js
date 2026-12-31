// The electric motocross bike and its rider, built in code.
// Bike space: origin at the rear axle, forward is -z, right is +x.
import * as THREE from 'three';
import { Mesher, at, box, tube, panel, loft } from './mesher.js';
import { BLACK, METAL, GOLD, plan, slope, flare, guard, wheel, materials, links, bolt, hose } from './parts.js';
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

const POLISHED = { rimColor: '#eceff3', hubColor: ['#4e525a', '#2a2c31'], discColor: '#b9bec7' };
const STREET = { slick: true, wall: 0.13, rimColor: '#c0161e' };
const CHROME = '#d3d7de', DARK = '#0a0b0d', RED = '#8f141c';
// road: the supermoto, on smooth tyres and bigger rims. max: the Stark Max, black and chrome with gothic crosses, from the owner's own model of it.
export function buildBike(road = false, max = false) {
  const skin = max ? ['gloss', DARK] : ['paint', '#fff'], bright = max ? 'chrome' : 'metal', pale = c => max ? CHROME : c;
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
  b.add('metal', panel(outline(pack), 0.5, 0, 0.03), max ? '#1c1d21' : '#85888b');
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
      b.add('metal', box(0.61, 0.02, Math.max(0.05, (hits[i + 1] - hits[i] - 14) / 293)), max ? '#2a2c31' : '#b2b5b8', at(0, yy, z, -0.05));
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
  b.add('metal', panel(motor, 0.52, 0, 0.05), max ? '#4e525a' : '#a4a7aa');
  for (const s of [1, -1]) {
    b.add(bright, panel(rounded('830,738 850,722 872,726 936,782 936,846 912,870 862,874 832,858'), 0.03, 0.315 * s, 0.015), pale('#c3c6c8'));
    const [mz, my] = px(845, 748);
    b.add('metal', tube([0.3 * s, my, mz], [0.352 * s, my, mz], 0.045, 0.045, 14), '#1b1c1e');
    for (const p of [[815, 700], [898, 670], [948, 735], [946, 850], [858, 888], [812, 780]]) {
      const [z, y] = px(...p);
      b.add('metal', tube([0.29 * s, y, z], [0.33 * s, y, z], 0.018, 0.018, 6), '#6d7073');
    }
    // Swingarm, axle block and frame plate
    arm.add(bright, panel(outline('318,950 345,925 540,860 640,828 765,816 795,850 780,882 690,897 540,932 390,978 322,988'), 0.09, 0.3 * s, 0.03), pale('#b4b7ba'));
    arm.add('metal', panel(outline('630,878 645,855 690,850 682,880'), 0.02, 0.365 * s, 0.008), '#85888b');
    arm.add('metal', tube([0.3 * s, 0, 0], [0.4 * s, 0, 0], 0.055, 0.045, 10), '#d5d7d9');
    b.add('metal', panel(outline('744,715 790,712 806,742 806,838 836,893 800,910 768,862 770,745'), 0.05, 0.3 * s, 0.02), '#b4b7ba');
    pipe(b, 0.31 * s, '1140,512 1050,640 985,745 955,768', 0.068, BLACK, 'plastic');
    pipe(b, 0.2 * s, '855,505 812,585 796,660 790,715', 0.05, BLACK, 'plastic');
    b.add('metal', box(0.36, 0.05, 0.18), METAL, at(0.5 * s, 0.13, -1.55)); // footpeg

    // Bodywork: tank shroud sweeping back under the seat, then the big side panel
    b.add(skin[0], flare(panel(outline('525,418 640,440 760,460 850,468 905,462 960,430 1010,405 1065,375 1085,397 1120,403 1200,405 1255,397 1365,407 1300,475 1262,530 1220,613 1172,600 1148,560 1125,520 1100,510 1060,515 1018,555 960,535 900,515 800,498 730,492 650,480 545,455'), 0.025, 0, 0.018), s, X(525), 0.2, X(1300), 0.42), skin[1]);
    b.add(max ? 'chrome' : 'paint', flare(panel(outline('1255,399 1362,409 1300,475 1262,530 1222,628 1212,612 1240,520'), 0.02, 0, 0.012), s, X(1220), 0.375, X(1362), 0.37), max ? CHROME : '#fff');
    b.add(skin[0], flare(panel(outline('322,362 520,455 545,456 650,481 735,496 728,520 745,590 770,650 782,665 772,705 760,712 700,692 637,690 632,655 590,605 530,545 470,500 370,440 320,418'), 0.025, 0, 0.018), s, X(325), 0.17, X(780), 0.3), skin[1]);
    b.add(max ? 'chrome' : 'plastic', flare(panel(outline('335,368 430,392 522,420 540,452 520,450 420,402'), 0.02, 0, 0.004), s, X(325), 0.155, X(780), 0.28), pale('#b9bbbd'));
    b.add('plastic', flare(panel(outline('516,418 527,418 543,453 531,453'), 0.02, 0, 0.004), s, X(325), 0.185, X(780), 0.31), BLACK);
  }
  b.add('plastic', panel(outline('327,362 420,378 540,396 700,410 840,412 900,404 970,378 1060,344 1120,334 1132,340 1085,380 1010,406 960,434 905,464 850,468 760,460 640,440 525,418'), 0.24, 0, 0.075), '#1f2022');
  b.add('plastic', panel(outline('632,690 662,690 646,785 632,802'), 0.34, 0, 0.01), BLACK);
  // What is inside: the case the battery and the electronics sit in, so that nobody riding it looks down between its panels at the road.
  { const cover = [[540, 424, 452], [640, 440, 478], [760, 458, 494], [850, 464, 502], [905, 458, 514], [960, 428, 534], [1010, 405, 548], [1065, 380, 520], [1120, 402, 520], [1200, 406, 606], [1255, 400, 540], [1330, 404, 446]], tail_ = [[330, 366, 384], [430, 388, 424], [520, 430, 470], [560, 450, 520]], half = x => 0.2 + 0.22 * (x - 525) / 775 - 0.012;
    const inside = (list, out) => loft(list.map(([x, up, low]) => { const [z, y] = px(x, up + 7), low_ = px(x, low - 5)[1], w = out(x); return [[-w, y, z], [-w * 0.62, y + 0.05, z], [w * 0.62, y + 0.05, z], [w, y, z], [w, low_, z], [w * 0.7, low_ - 0.03, z], [-w * 0.7, low_ - 0.03, z], [-w, low_, z]]; }));
    b.add('plastic', inside(cover, half), '#1a1b1d').add('plastic', inside(tail_, x => 0.17 + 0.13 * (x - 325) / 455 - 0.012), '#1a1b1d');
    for (const s of [1, -1]) { // ribs and screws on the part of it that shows, and the breather hoses
      for (let i = 0; i < 6; i++) { const x = 985 + i * 46, [z, y] = px(x, x < 1065 ? 402 - (x - 985) * 0.18 : 396); b.add('plastic', box(0.13, 0.014, 0.03), '#26282b', at((half(x) - 0.09) * s, y + 0.022, z)); }
      for (const x of [940, 1150, 1290]) { const [z, y] = px(x, x < 1000 ? 434 : 398); b.add('metal', tube([(half(x) - 0.05) * s, y - 0.02, z], [(half(x) - 0.05) * s, y + 0.045, z], 0.018, 0.018, 6), '#8f9398'); }
      hose(b, [[0.13 * s, px(0, 372)[1], px(1140, 0)[0]], [0.24 * s, px(0, 360)[1], px(1190, 0)[0]], [0.25 * s, px(0, 372)[1], px(1240, 0)[0]], [0.17 * s, px(0, 386)[1], px(1300, 0)[0]]], 0.02);
    } }
  // Shock: gold reservoir, black spring
  pipe(b, 0.14, '766,515 764,578', 0.075, max ? RED : GOLD);
  pipe(b, 0, '790,520 750,760', 0.05, METAL);
  for (let i = 0; i < 8; i++) {
    const [z, y] = px(782 - i * 4.5, 570 + i * 25);
    b.add('metal', new THREE.TorusGeometry(0.115, 0.024, 6, 16).rotateX(Math.PI / 2), max ? RED : '#1b1c1e', at(0, y, z, -0.17));
  }
  // Chain, on the left
  for (const run of ['345,848 600,803 790,770', '365,1066 640,935 800,850']) outline(run).forEach((p, i, all) => { if (i) links(arm, -0.2, all[i - 1], p); });
  arm.add('plastic', panel(outline('420,1010 520,965 545,985 520,1030 440,1052'), 0.1, -0.2, 0.01), BLACK); // the guide the chain runs through
  arm.add('plastic', panel(outline('640,808 770,784 790,800 760,816 650,838'), 0.09, -0.2, 0.01), '#26282b');
  // Rear caliper
  arm.add('metal', box(0.1, 0.16, 0.24), '#6d7073', at(0.24, 0.24, -0.22, 0.4));
  details(b, arm, max);
  if (max) gothic(b);
  part(b);
  const [pz, py] = px(792, 838), swing = new THREE.Group(), carried = new THREE.Group();
  swing.position.set(0, py, pz);
  carried.position.set(0, -py, -pz);
  root.add(swing.add(carried));
  part(arm, carried);
  const rear = part(wheel({ radius: 1, width: road ? 0.5 : 0.44, ...road && STREET, ...max && POLISHED, disc: [0.29, 0.19], sprocket: [0.33, -0.2] }), carried);

  // Rear mudguard on its own hinge, so it can bend and snap. Drawn slightly longer than
  // the photo so that it meets the road at the angle the physics expects.
  const hinge = px(335, 380), fender = new THREE.Group(), f = new Mesher();
  fender.position.set(0, hinge[1], hinge[0]);
  const local = ([z, y]) => [z - hinge[0], y - hinge[1]];
  const blade = [[345, 366, 424, 0.19], [270, 360, 404, 0.2], [200, 357, 389, 0.2], [130, 356, 376, 0.175], [70, 361, 371, 0.125], [30, 367, 372, 0.07], [10, 371, 373, 0.02]], back = (x, y) => local(px(x, y));
  f.add(skin[0], guard(blade, back), skin[1]);
  if (max) {
    f.add('paint', guard(blade.slice(0, 6).map(([x, y, , w]) => [x, y - 2.5, y - 1, w * 0.34]), back), '#fff');
    for (const s of [1, -1]) blade.slice(0, 5).forEach(([x, y, low, w], i) => { const [x2, y2, low2, w2] = blade[i + 1], p = back(x, y + (low - y) * 0.45), q = back(x2, y2 + (low2 - y2) * 0.45); f.add('chrome', tube([s * w, p[1], p[0]], [s * w2, q[1], q[0]], 0.012, 0.012, 7), CHROME); });
    const [z, y] = back(66, 382); f.add('plastic', box(0.2, 0.08, 0.05), '#3a0507', at(0, y, z)).add('glow', box(0.17, 0.05, 0.012), '#e0141c', at(0, y, z + 0.024));
  }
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
  const fork = (x, a, c, r, color, r2 = r, m = s) => { const p = S(...a), q = S(...c); m.add(max && m === low ? 'chrome' : 'metal', tube([x, p[1], p[0]], [x, q[1], q[0]], r, r2, 16), color); };
  for (const k of [1, -1]) {
    const x = 0.29 * k;
    fork(x, [1236, 232], [1452, 685], 0.092, max ? '#33363d' : GOLD);
    fork(x, [1440, 660], [1454, 690], 0.108, max ? '#33363d' : GOLD);
    fork(x, [1330, 445], [1600, 945], 0.058, '#d5d7d9', 0.058, low);
    low.add('metal', box(0.13, 0.26, 0.22), '#3a3c40', at(x, -FORK + 0.02, 0.03));
    low.add(skin[0], panel(steerOutline('1487,655 1500,682 1545,765 1592,860 1622,935 1575,952 1548,895 1508,785 1480,705'), 0.05, x + 0.075 * k, 0.02), skin[1]);
    if (max) low.add('paint', panel(steerOutline('1498,700 1512,712 1556,800 1590,884 1578,892 1540,810'), 0.006, x + 0.123 * k, 0.003), '#fff');
    // Bars, grips, levers
    const p = (px1, py1) => S(px1, py1), rise = p(1236, 212), knee = p(1220, 178), inner = p(1212, 172), end = p(1160, 156);
    s.add(bright, tube([0.12 * k, rise[1], rise[0]], [0.4 * k, knee[1], knee[0]], 0.045), max ? CHROME : '#26282b');
    s.add(bright, tube([0.4 * k, knee[1], knee[0]], [0.8 * k, inner[1], inner[0]], 0.045), max ? CHROME : '#26282b');
    s.add('rubber', tube([0.78 * k, inner[1], inner[0]], [1.2 * k, end[1], end[0]], 0.078, 0.078, 14), '#121213');
    s.add('rubber', tube([0.76 * k, inner[1], inner[0]], [0.79 * k, inner[1], inner[0]], 0.13, 0.13, 16), '#121213');
    const l1 = p(1245, 178), l2 = p(1225, 176);
    s.add('metal', tube([0.66 * k, l1[1], l1[0]], [1.12 * k, l2[1], l2[0]], 0.022), METAL);
    s.add('metal', box(0.12, 0.1, 0.14), '#55585c', at(0.64 * k, l1[1], l1[0] + 0.05));
  }
  for (const [x, y, h] of [[1243, 246, 0.17], [1352, 392, 0.13]]) {
    const [z, yy] = S(x, y);
    s.add(bright, box(0.5, h * 0.8, 0.28), pale('#c3c6c8'), at(0, yy, z));
    for (const k of [1, -1]) s.add('metal', tube([0.29 * k, yy - h / 2, z], [0.29 * k, yy + h / 2, z], 0.135, 0.135, 18), max ? '#4e525a' : '#c3c6c8');
  }
  // Hoses and wires: the front brake's down his right fork leg, and the ones from the switches into the frame.
  { const low_ = S(1452, 690), top_ = S(1245, 178), mid = S(1330, 430);
    hose(s, [[0.62, top_[1], top_[0] - 0.05], [0.5, top_[1] - 0.05, top_[0] - 0.24], [0.4, mid[1] + 0.35, mid[0] - 0.2], [0.41, mid[1], mid[0] - 0.12], [0.4, low_[1], low_[0] + 0.02]], 0.02);
    for (const [k, r] of [[1, 0.016], [-1, 0.016], [-1.18, 0.013]]) hose(s, [[0.6 * k, top_[1], top_[0] + 0.05], [0.34 * k, top_[1] - 0.12, top_[0] - 0.12], [0.16 * k, top_[1] - 0.42, top_[0] + 0.1], [0.08 * k, top_[1] - 0.6, top_[0] + 0.2]], r);
    for (const y of [mid[1] + 0.12, mid[1] - 0.22]) s.add('plastic', box(0.05, 0.05, 0.07), BLACK, at(0.4, y, mid[0] - 0.1)); }
  for (const k of [1, -1]) {
    for (const [x, y] of [[1243, 246], [1352, 392]]) { const [z, yy] = S(x, y); for (const d of [0.045, -0.045]) s.add('metal', tube([0.2 * k, yy + d, z - 0.13], [0.2 * k, yy + d, z - 0.155], 0.02, 0.02, 6), '#34373b'); }
    for (const [x, y] of [[1503, 700], [1530, 780], [1590, 915]]) { const [z, yy] = S(x, y); bolt(low, (0.29 + 0.1) * k, z, yy, k, 0.016); }
    const g = S(1184, 163), e = S(1160, 156); for (let i = 0; i < 7; i++) { const t = i / 6; s.add('rubber', tube([(0.84 + t * 0.32) * k, g[1] + 0.012 + (e[1] - g[1]) * (t - 0.4), g[0] + (e[0] - g[0]) * (t - 0.4)], [(0.852 + t * 0.32) * k, g[1] + 0.012 + (e[1] - g[1]) * (t - 0.4), g[0] + (e[0] - g[0]) * (t - 0.4)], 0.086, 0.086, 14), '#1b1c1d'); }
    s.add('metal', tube([1.2 * k, e[1], e[0]], [1.225 * k, e[1], e[0]], 0.07, 0.06, 14), '#8f9398');
  }
  // The number board: a border, and the slots that let air through
  s.add('plastic', panel(steerOutline('1292,216 1300,228 1392,346 1398,348'), 0.36, 0, 0.056), '#26282b');
  for (const [x, y] of [[1318, 236], [1372, 306]]) { const [z, yy] = S(x, y); for (const k of [1, -1]) s.add('metal', tube([0.15 * k, yy, z - 0.02], [0.15 * k, yy + 0.008, z - 0.045], 0.02, 0.018, 8), '#34373b'); }
  const screen = S(1222, 190);
  s.add('plastic', box(0.26, 0.34, 0.05), BLACK, at(0, screen[1] - 0.02, screen[0] - 0.02, -0.75)).add('dash', box(0.21, 0.28, 0.01), '#fff', at(0, screen[1], screen[0] + 0.002, -0.75));
  s.add(skin[0], panel(steerOutline('1272,195 1292,216 1398,348 1400,366 1348,372 1322,318 1284,235'), 0.42, 0, 0.05), skin[1]);
  const beak = [[1350, 380, 436, 0.13], [1400, 367, 432, 0.18], [1500, 375, 426, 0.235], [1600, 382, 424, 0.24], [1680, 405, 430, 0.2], [1740, 434, 447, 0.13], [1785, 461, 464, 0.03]];
  s.add(skin[0], guard(beak, S), skin[1]);
  if (max) {
    s.add('paint', guard(beak.slice(1, 6).map(([x, y, , w]) => [x, y - 2.5, y - 1, w * 0.34]), S), '#fff');
    for (const k of [1, -1]) beak.slice(0, 5).forEach(([x, y, low_, w], i) => { const [x2, y2, low2, w2] = beak[i + 1], p = S(x, y + (low_ - y) * 0.45), q = S(x2, y2 + (low2 - y2) * 0.45); s.add('chrome', tube([k * w, p[1], p[0]], [k * w2, q[1], q[0]], 0.013, 0.013, 7), CHROME); });
    // On the board: a chrome plate with a cross on it, and a lamp in a chrome ring under that
    const [z1, y1] = S(1300, 222), [z2, y2] = S(1394, 342), tilt = Math.atan2(z2 - z1, y1 - y2), face = (u, out) => new THREE.Matrix4().makeRotationX(-tilt).setPosition(0, y1 + (y2 - y1) * u + out * Math.sin(tilt), z1 + (z2 - z1) * u - out * Math.cos(tilt));
    s.add('chrome', new THREE.CylinderGeometry(0.135, 0.12, 0.07, 28).rotateX(-Math.PI / 2), CHROME, face(0.74, 0.07)).add('glow', new THREE.SphereGeometry(0.112, 20, 12).scale(1, 1, 0.45), '#eef4ff', face(0.74, 0.1));
    s.add('chrome', cross(0.24, 0.02).rotateY(Math.PI), CHROME, face(0.25, 0.06));
  }
  low.add('metal', box(0.1, 0.24, 0.16), '#8a6a4a', at(0.24, -FORK + 0.12, 0.27));
  part(s, turn);
  const slider = new THREE.Group();
  turn.add(slider);
  part(low, slider);
  const front = part(wheel({ radius: 1.03, width: road ? 0.4 : 0.34, ...road && STREET, ...max && POLISHED, disc: [0.27, 0.19] }), slider);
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
    radius: 1, near: 1, bright: max ? 3 : 1, // its back wheel, and in the garage how near the camera comes and how strong the light is
    // What meets the road when it tumbles.
    hull: [[0, -1, 0], [0, -0.7, 0.7], [0, -1, -4.4], [0, -0.7, -5.1], [0, 0, -5.4], [0, 0, 1], [1.15, 2.75, -2.85], [-1.15, 2.75, -2.85], [0.55, 0.1, -1.55], [-0.55, 0.1, -1.55], [0, 2, 1], [0, 2.1, -0.4], [0, 2.6, -3.3], [0.4, 1.6, -2.4], [-0.4, 1.6, -2.4], [0.2, 1.8, -4.9], [-0.2, 1.8, -4.9]].map(p => V(...p)),
    fit: { seat: [0, 0], pegs: [0, 0] }, // the rider's poses are made for this bike: see rider.js
  };
}

// The small things that make it a machine: letters, vents, bolts, cables, pegs with teeth, a brake pedal, stitches on the seat.
// A cross with arms that widen to their ends, facing +z.
function cross(tall, thick) {
  const s = new THREE.Shape(), w = tall * 0.075, e = tall * 0.17, up = tall * 0.4, down = tall * 0.6, side = tall * 0.36;
  s.moveTo(w, w);
  for (const [a, c, long] of [[1, 0, side], [0, -1, down], [-1, 0, side], [0, 1, up]]) { // each arm out, a notch at its end, and back
    const p = (u, v) => [a * u + c * v, c * u - a * v], out = [[w, -w], [long * 0.6, -w * 1.1], [long, -e], [long * 0.93, 0], [long, e], [long * 0.6, w * 1.1], [w, w]];
    for (const [u, v] of out) s.lineTo(...p(u, v));
  }
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: tall * 0.012, bevelThickness: tall * 0.015, bevelSegments: 2 });
}
// What makes the Max the Max: chrome plates with crosses, rows of studs, a chrome line round the seat, a rail and a round motor cover.
function gothic(b) {
  for (const s of [1, -1]) {
    const [z, y] = px(1118, 672), turn = s * Math.PI / 2;
    b.add('gloss', panel(outline('1046,590 1172,560 1192,640 1160,772 1098,802 1040,786 1062,690'), 0.03, 0.335 * s, 0.014), '#17181c');
    b.add('chrome', panel(outline('1056,594 1168,568 1184,640 1154,764 1098,792 1054,778 1072,690'), 0.008, 0.357 * s, 0.006), '#b9bec7');
    b.add('gloss', panel(outline('1066,604 1160,582 1174,642 1146,754 1098,780 1066,768 1082,690'), 0.008, 0.364 * s, 0.004), '#0d0e11');
    b.add('chrome', cross(0.5, 0.022), CHROME, at(0.37 * s, y + 0.04, z, 0, turn));
    b.add('chrome', new THREE.SphereGeometry(0.034, 14, 10).scale(1, 1, 0.6), CHROME, at(0.4 * s, y + 0.04, z, 0, turn));
    for (let i = 0; i < 6; i++) { const x = 1000 - i * 46, [zz, yy] = px(x, 486 - i * 4.5); b.add('chrome', new THREE.SphereGeometry(0.026, 12, 8).scale(0.6, 1, 1), CHROME, at((0.2 + 0.22 * (x - 525) / 775 + 0.036) * s, yy, zz)); }
    const seam = [[345, 374, 0.13], [420, 389, 0.15], [540, 407, 0.17], [700, 421, 0.18], [840, 423, 0.18], [900, 415, 0.175]].map(([x, y_, w]) => { const [zz, yy] = px(x, y_); return [w * s * 1.12, yy, zz]; });
    b.add('chrome', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seam.map(p => new THREE.Vector3(...p))), 40, 0.012, 7), CHROME);
    const [mz, my] = px(884, 800); // the motor's cover, in rings
    for (const [r, x] of [[0.17, 0.35], [0.12, 0.362], [0.055, 0.374]]) b.add('chrome', tube([x * s - 0.012 * s, my, mz], [x * s, my, mz], r, r * 0.94, 32), r === 0.12 ? '#6d7178' : CHROME);
  }
}
const LETTERS = { V: '0,1 .24,1 .5,.34 .76,1 1,1 .62,0 .38,0', A: '.38,1 .62,1 1,0 .76,0 .5,.66 .24,0 0,0', M: '0,0 0,1 .22,1 .5,.5 .78,1 1,1 1,0 .78,0 .78,.6 .56,.22 .44,.22 .22,.6 .22,0', X: '0,1 .26,1 .5,.66 .74,1 1,1 .63,.5 1,0 .74,0 .5,.34 .26,0 0,0 .37,.5', R: '0,0 0,1 .86,1 1,.86 1,.52 .86,.4 1,0 .74,0 .6,.4 .3,.4 .3,.58 .76,.58 .76,.8 .24,.8 .24,0', G: '1,1 .14,1 0,.86 0,.14 .14,0 .86,0 1,.14 1,.56 .5,.56 .5,.38 .76,.38 .76,.2 .24,.2 .24,.8 1,.8' };
function details(b, arm, max) {
  // How far out the shroud and the side panel are at a place in the photo, as flare() made them.
  const shroud = x => 0.2 + 0.22 * (x - 525) / 775 + 0.032, tail = x => 0.17 + 0.13 * (x - 325) / 455 + 0.032;
  const flat = (points, side, x, color, set = 'plastic', thick = 0.006) => b.add(set, flare(panel(outline(points), thick, 0, 0.002), side, X(0), x(0), X(1000), x(1000)), color);
  for (const s of [1, -1]) {
    // Its name, slanted along the shroud, the right way round on both sides
    const word = max ? 'MAX' : 'VARG', tall = 58, wide = 46, from = 1010;
    [...word].forEach((c, i) => {
      const n = s > 0 ? i : word.length - 1 - i, points = LETTERS[c].split(' ').map(p => { const [u, v] = p.split(',').map(Number), a = (s > 0 ? u : 1 - u) * wide + n * (wide + 11), y = v * tall; return [from + a + s * y * 0.22, 492 - y + a * -0.08]; });
      flat(points.map(p => p.map(v => v.toFixed(1)).join()).join(' '), s, shroud, max ? CHROME : '#111214', max ? 'chrome' : 'plastic');
    });
    // Creases, a flash of grey, and the slots behind the radiator
    flat('560,432 700,460 850,476 905,470 960,440 965,446 908,480 850,486 700,470 560,440', s, shroud, max ? '#fff' : '#8d9196', max ? 'paint' : 'plastic');
    flat('1240,520 1262,530 1222,628 1212,612', s, x => shroud(x) + 0.012, '#26282b');
    for (let i = 0; i < 4; i++) flat(`${1186 + i * 5},${520 + i * 19} ${1226 - i * 3},${512 + i * 19} ${1224 - i * 3},${521 + i * 19} ${1188 + i * 5},${529 + i * 19}`, s, shroud, '#17181a');
    flat('560,470 640,520 700,590 730,650 724,655 692,598 632,528 556,478', s, tail, max ? '#fff' : '#8d9196', max ? 'paint' : 'plastic');
    flat('640,600 700,618 742,640 748,656 700,640 646,618', s, tail, '#17181a');
    flat('650,628 700,648 746,664 750,678 704,664 654,644', s, tail, '#17181a');
    for (const [x, y] of [[560, 432], [905, 476], [1080, 392], [1345, 408], [1205, 598]]) { const [z, yy] = px(x, y); bolt(b, shroud(x) * s, z, yy, s); }
    for (const [x, y] of [[420, 420], [520, 505], [762, 690], [655, 672], [740, 520]]) { const [z, yy] = px(x, y); bolt(b, tail(x) * s, z, yy, s); }
    // Teeth on the pegs, and their brackets
    for (let i = 0; i < 6; i++) for (const z of [-0.075, 0.075]) b.add('metal', box(0.03, 0.04, 0.03), METAL, at((0.36 + i * 0.058) * s, 0.17, -1.55 + z));
    b.add('metal', tube([0.3 * s, 0.13, -1.55], [0.38 * s, 0.13, -1.55], 0.045, 0.04, 10), '#55585c');
    // Swingarm: axle nut, the marks its adjuster lines up with, and the welds
    arm.add('metal', tube([0.38 * s, 0, 0], [0.43 * s, 0, 0], 0.075, 0.07, 6), '#c9ccd0');
    for (let i = 0; i < 7; i++) { const [z, y] = px(372 + i * 9, 934 - i * 1.4); arm.add('metal', box(0.004, i % 3 ? 0.03 : 0.045, 0.006), '#3a3c40', at(0.379 * s, y, z)); }
    { const [z, y] = px(330, 960); arm.add('metal', tube([0.3 * s, y, z], [0.3 * s, y - 0.01, z + 0.11], 0.016, 0.016, 8), '#6d7073'); }
    // Fine lines pressed into the seat's side
    for (let i = 0; i < 9; i++) { const [z, y] = px(470 + i * 46, 424 + Math.min(i, 6) * 6.5 + (i > 6 ? 2 : 0)); b.add('rubber', box(0.006, 0.07, 0.014), '#3a3c3f', at(0.197 * s, y - 0.02, z, 0.5)); }
  }
  // Ribs across the top of the seat, for grip
  const top = [[420, 378], [540, 396], [700, 410], [840, 412]];
  for (let i = 0; i < 11; i++) { const x = 440 + i * 38, k = x < 540 ? 0 : x < 700 ? 1 : 2, t = (x - top[k][0]) / (top[k + 1][0] - top[k][0]), [z, y] = px(x, top[k][1] + (top[k + 1][1] - top[k][1]) * t); b.add('rubber', box(0.23, 0.014, 0.02), '#2f3033', at(0, y + 0.077, z, -0.09)); }
  // Orange: the thick cables from the battery to the motor, as on every electric machine
  { const [z1, y1] = px(985, 690), [z2, y2] = px(905, 676); for (let i = -1; i < 2; i++) hose(b, [[0.2 + i * 0.05, y1 + 0.05, z1], [0.27 + i * 0.05, y1 + 0.16, z1 + 0.16], [0.25 + i * 0.05, y2 + 0.13, z2 - 0.02], [0.2 + i * 0.05, y2, z2 + 0.02]], 0.024, '#c4500c', 'plastic'); }
  // Rear brake: a pedal by the right peg, and its hose along the swingarm
  { const [z, y] = px(850, 905); hose(b, [[0.37, y + 0.06, z + 0.02], [0.4, y + 0.02, z - 0.15], [0.42, y + 0.06, z - 0.36]], 0.022, METAL, 'metal'); b.add('metal', box(0.13, 0.03, 0.09), METAL, at(0.45, y + 0.08, z - 0.38)); }
  hose(arm, [[0.27, 0.3, -0.24], [0.3, 0.34, -0.5], [0.34, 0.24, -0.95], [0.3, 0.32, -1.35]], 0.016);
  arm.add('metal', box(0.05, 0.03, 0.05), '#26282b', at(0.35, 0.24, -0.9));
  // The plate with its numbers on the frame, and a label by the charging port
  b.add('metal', box(0.004, 0.09, 0.15), '#d5d7d9', at(0.176, px(0, 330)[1], px(1190, 0)[0]));
  { const [z, y] = px(1000, 545); for (const s of [1, -1]) b.add('plastic', box(0.012, 0.1, 0.16), '#e0a81c', at(0.312 * s, y, z)).add('plastic', box(0.016, 0.018, 0.12), BLACK, at(0.312 * s, y + 0.015, z)).add('plastic', box(0.016, 0.012, 0.09), BLACK, at(0.312 * s, y - 0.02, z)); }
}
