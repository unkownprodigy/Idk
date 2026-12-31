// The Surron: a light electric trail bike, half the weight of the big one. It has the parts and the colours of the owner's
// own model of it, with their shapes traced from photos of the real thing.
// Bike space: origin at the rear axle, forward is -z, right is +x.
import * as THREE from 'three';
import { Mesher, at, box, tube, panel as flat, loft } from './mesher.js';
import { plan, slope, guard, soft, wheel, materials, GOLD } from './parts.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FRAME = '#1c1f24', BLACK = '#16181b', GREY = '#33373e', SILVER = '#a3aab3', BOLT = '#c6cad0';
const RADIUS = 0.936; // of both wheels

const { px, outline, rounded } = plan(313, 783, 311);
const X = a => px(a, 0)[0], P = (x, a, c) => { const [z, y] = px(a, c); return [x, y, z]; }; // a photo point, this far to the right
// The steering turns about the middle of the head tube, a little behind the fork and as steep as it.
const HEAD = px(1154, 240), RAKE = 0.468, steerSpace = slope(HEAD, RAKE), S = (x, a, c) => { const [z, y] = steerSpace(px(a, c)); return [x, y, z]; };
const steerOutline = text => outline(text).map(steerSpace);
const panel = (...a) => soft(flat(...a));

// Brings a flat side panel out to `wide`, and in to `narrow` around the steering head.
function pinch(geometry, side, wide, narrow) {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const near = Math.min(1, Math.hypot(p.getZ(i) - HEAD[0], p.getY(i) - HEAD[1]) / 0.6);
    p.setX(i, p.getX(i) + side * (narrow + (wide - narrow) * near));
  }
  return soft(geometry);
}
// Tube through points, with round corners.
function pipe(m, points, r, color, set = 'metal') {
  for (let i = 1; i < points.length; i++) {
    m.add(set, tube(points[i - 1], points[i], r, r, 10), color);
    if (i > 1) m.add(set, new THREE.SphereGeometry(r, 10, 8).translate(...points[i - 1]), color);
  }
}
// The same, bent smoothly.
const cable = (m, points, r, color, set = 'rubber') => m.add(set, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => V(...p))), points.length * 7, r, 8), color);
// A round thing lying across the bike: a bolt, a cover, a boss.
const boss = (m, x, wide, a, c, r, color, set = 'metal', r2 = r) => m.add(set, tube(P(x, a, c), P(x + wide, a, c), r, r2, r > 0.08 ? 36 : 12), color);

export function buildSurron() {
  const root = new THREE.Group();
  const part = (mesher, parent = root) => { const g = mesher.group(materials()); parent.add(g); return g; };
  const b = new Mesher(), arm = new Mesher(); // arm: everything that moves with the swingarm

  // Battery box, and the finned box in front of it
  b.add('plastic', panel(outline('892,402 1030,350 1062,352 1066,480 1036,640 1000,652 860,652 812,650 838,590 870,520'), 0.37, 0, 0.03), BLACK);
  b.add('plastic', panel(rounded('1070,446 1084,452 1090,472 1076,570 1062,664 1050,676 1032,676 1036,560 1058,470'), 0.28, 0, 0.03), BLACK);
  for (let i = -3; i < 4; i++) b.add('plastic', tube(P(i * 0.045, 1098, 476), P(i * 0.045, 1070, 662), 0.014, 0.014, 6), GREY);
  // Motor, and the plate that guards it from below
  b.add('metal', panel(rounded('800,692 850,664 912,664 952,692 958,735 925,785 865,804 812,792 788,745'), 0.4, 0, 0.04), '#24272c');
  b.add('plastic', panel(outline('816,819 816,806 872,808 925,790 956,740 950,692 1032,678 1027,694 962,772 893,817'), 0.36, 0, 0.03), BLACK);
  // Head tube, and the lid over the battery
  b.add('metal', tube(P(0, 1136, 190), P(0, 1204, 324), 0.115, 0.115, 20), FRAME);
  b.add('plastic', panel(rounded('850,330 860,312 884,298 932,283 990,268 1040,270 1070,280 1074,290 1042,302 985,298 908,316 894,332 880,348 856,344'), 0.27, 0, 0.045), GREY);
  b.add('plastic', panel(outline('880,320 985,292 1050,300 1030,352 900,398 872,380'), 0.26, 0, 0.02), BLACK);
  for (const s of [1, -1]) {
    // Frame: a loop of metal round each side of the battery
    b.add('metal', pinch(flat(outline('1150,222 1180,240 1190,300 1176,322 1140,338 1104,372 1086,430 1066,500 1048,590 1030,642 998,662 930,668 872,680 820,700 790,738 752,752 716,742 720,672 744,648 762,606 802,540 850,442 886,390 912,378 960,346 1050,290 1110,246'),
      0.05, 0, 0.022, [outline('940,404 906,446 870,524 838,594 810,648 870,642 942,625 984,600 1006,566 1018,510 1027,440 1032,368 988,386')]), s, 0.25, 0.1), FRAME);
    // The battery's side: colour, with dark ribs over it
    const side = 0.225 * s;
    b.add('paint', panel(outline('934,416 1010,440 1016,505 986,500 936,484 890,498 912,448'), 0.016, side, 0.006), '#fff');
    b.add('paint', panel(outline('858,556 902,590 950,614 978,597 1000,566 1010,532 960,536 912,556 872,530'), 0.016, side, 0.006), '#fff');
    b.add('plastic', panel(outline('884,508 936,494 1016,514 1012,526 958,528 910,548 876,522'), 0.012, side, 0.004), '#8d939b');
    for (const [a1, c1, a2, c2, w] of [[938, 404, 904, 636, 0.03], [984, 386, 954, 626, 0.022], [1014, 374, 990, 600, 0.022], [900, 462, 866, 640, 0.02]]) b.add('plastic', tube(P(side + 0.004 * s, a1, c1), P(side + 0.004 * s, a2, c2), w, w, 8), BLACK);
    b.add('paint', panel(outline('884,404 903,416 866,498 838,494'), 0.01, 0.302 * s, 0.004), '#fff');
    b.add('paint', panel(outline('832,506 860,514 846,546 812,540'), 0.01, 0.302 * s, 0.004), '#fff');
    // Motor covers
    boss(b, 0.235 * s, 0.05 * s, 851, 730, 0.205, '#2b2e33', 'metal', 0.19);
    boss(b, 0.28 * s, 0.03 * s, 851, 730, 0.16, s > 0 ? '#565b63' : '#3b3f45', 'metal', 0.148);
    boss(b, 0.308 * s, 0.006 * s, 851, 730, 0.1, '#2b2e33');
    for (let i = 0; i < 6; i++) { const t = i / 6 * Math.PI * 2 + 0.3; boss(b, 0.27 * s, 0.025 * s, 851 + Math.cos(t) * 57, 730 + Math.sin(t) * 57, 0.013, BOLT); }
    // Plate at the swingarm's pivot, and the footpeg on it
    b.add('metal', panel(rounded('724,660 752,652 774,700 802,746 838,792 830,810 786,808 764,770 752,792 706,794 692,772 706,706'), 0.05, 0.285 * s, 0.02), '#2a2d33');
    for (const [a, c, r] of [[739, 674, 0.05], [722, 708, 0.028], [748, 752, 0.036], [823, 801, 0.024], [787, 776, 0.03], [856, 360, 0.034], [1006, 648, 0.018], [1028, 606, 0.018], [826, 632, 0.018]]) boss(b, (a < 800 || c > 800 ? 0.31 : c < 400 ? 0.2 : 0.27) * s, 0.035 * s, a, c, r, BOLT);
    b.add('metal', box(0.38, 0.05, 0.17), SILVER, at(0.5 * s, px(0, 772)[1], X(722)));
    b.add('metal', tube(P(0.28 * s, 730, 780), P(0.36 * s, 722, 776), 0.05, 0.045, 10), SILVER);
    for (let i = 0; i < 5; i++) for (const z of [-0.07, 0.07]) b.add('metal', box(0.028, 0.035, 0.028), SILVER, at((0.36 + i * 0.075) * s, px(0, 772)[1] + 0.036, X(722) + z));
    // What holds the seat up
    b.add('plastic', panel(rounded('642,354 700,362 738,370 750,400 790,452 834,506 820,524 800,516 752,464 696,404'), 0.045, 0.13 * s, 0.016), BLACK);
    b.add('metal', panel(outline('740,344 800,356 868,388 906,396 892,412 858,408 798,390 738,380'), 0.03, 0.17 * s, 0.012), GREY);
    b.add('paint', panel(outline('770,358 800,364 862,392 854,403 802,386'), 0.006, 0.202 * s, 0.003), '#fff');
    b.add('metal', panel(rounded('802,346 822,338 850,341 906,350 927,360 922,378 884,390 850,382'), 0.03, 0.185 * s, 0.014), '#3b4047');
    boss(b, 0.2 * s, 0.03 * s, 913, 364, 0.022, BOLT);
    // Shock linkage
    pipe(b, [P(0.11 * s, 770, 592), P(0.11 * s, 652, 540)], 0.034, FRAME);
    boss(b, 0.1 * s, 0.06 * s, 770, 592, 0.045, BOLT);
    // Swingarm: a beam that rises from the axle and drops to its pivot, and a strut under it
    arm.add('metal', panel(rounded('292,776 338,754 420,700 520,640 560,612 588,600 622,606 700,632 748,652 752,688 702,680 644,664 606,650 566,664 482,712 402,762 352,796 304,808 286,796'), 0.075, 0.27 * s, 0.03), SILVER);
    arm.add('metal', panel(outline('384,776 460,742 600,690 690,662 694,674 604,706 472,756 392,784'), 0.05, 0.265 * s, 0.014), SILVER);
    arm.add('paint', panel(outline('432,706 520,652 556,630 560,644 524,668 440,720'), 0.006, 0.338 * s, 0.003), '#fff');
    arm.add('metal', box(0.03, 0.17, 0.2), BOLT, at(0.33 * s, 0, 0));
    arm.add('metal', tube([0.3 * s, 0, 0], [0.4 * s, 0, 0], 0.06, 0.05, 12), BOLT);
    pipe(arm, [P(0.1 * s, 652, 540), P(0.12 * s, 648, 596)], 0.032, FRAME);
    boss(arm, 0.08 * s, 0.07 * s, 652, 540, 0.045, BOLT);
    boss(arm, 0.1 * s, 0.06 * s, 648, 594, 0.04, BOLT);
  }
  arm.add('metal', tube(P(-0.27, 632, 632), P(0.27, 632, 632), 0.09, 0.09, 16), SILVER);
  b.add('metal', tube(P(-0.3, 739, 674), P(0.3, 739, 674), 0.07, 0.07, 14), FRAME);

  // Shock: gold, with a pale spring
  const top = P(0, 786, 416), foot = P(0, 690, 612), along = k => top.map((v, i) => v + (foot[i] - v) * k), tilt = -0.456;
  b.add('metal', tube(top, along(0.5), 0.062, 0.062, 16), GOLD).add('metal', tube(along(0.4), foot, 0.032, 0.032, 10), BOLT);
  b.add('metal', tube(along(0.3), along(0.36), 0.12, 0.12, 20), GOLD).add('metal', tube(along(0.92), along(0.97), 0.12, 0.12, 20), GOLD);
  const coil = [];
  for (let i = 0; i <= 84; i++) { const p = V(...along(0.37 + 0.54 * i / 84)), t = i / 84 * Math.PI * 2 * 6.5; coil.push(p.add(V(Math.cos(t) * 0.102, Math.sin(t) * 0.102 * Math.sin(-tilt), Math.sin(t) * 0.102 * Math.cos(tilt)))); }
  b.add('metal', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil), 170, 0.021, 7), '#c3c7cd');
  b.add('metal', tube(P(0.12, 778, 424), P(0.12, 736, 484), 0.05, 0.05, 14), GOLD).add('metal', tube(P(0, 784, 420), P(0.12, 776, 426), 0.035, 0.035, 10), GOLD);

  // Seat, its base, and the red light under it
  const cushion = [[417, 256, 264, 0.05], [424, 249, 270, 0.1], [450, 247, 283, 0.14], [510, 253, 304, 0.165], [600, 268, 336, 0.185], [660, 280, 356, 0.2], [710, 287, 367, 0.205], [750, 285, 361, 0.2], [785, 282, 342, 0.18], [808, 285, 328, 0.15], [824, 296, 317, 0.1], [829, 304, 311, 0.05]];
  b.add('rubber', loft(cushion.map(([a, up, low, half]) => Array.from({ length: 20 }, (_, k) => {
    const t = k / 20 * Math.PI * 2, c = Math.cos(t), n = Math.sin(t), high = Math.sign(n) * Math.abs(n) ** 0.62;
    return P(half * Math.sign(c) * Math.abs(c) ** 0.5 * (n < 0 ? 1 + n * 0.22 : 1), a, (up + low) / 2 - (low - up) / 2 * high);
  }))), '#2b2f35');
  b.add('plastic', panel(outline('432,274 480,292 540,316 612,342 650,358 702,372 734,372 700,362 612,330 480,282'), 0.24, 0, 0.012), BLACK);
  b.add('plastic', box(0.26, 0.085, 0.045), '#a3151c', at(0, px(0, 378)[1], X(616))).add('plastic', box(0.16, 0.13, 0.03), BLACK, at(0, px(0, 364)[1], X(622)));
  part(b);

  // Rear wheel and everything that swings with it
  arm.add('plastic', guard([[474, 487, 489, 0.03], [486, 497, 520, 0.075], [510, 520, 560, 0.105], [545, 556, 604, 0.125], [580, 592, 630, 0.13], [606, 618, 646, 0.12]], px), BLACK);
  arm.add('plastic', guard([[474, 489, 491, 0.026], [486, 501, 520, 0.07], [510, 525, 560, 0.1], [545, 561, 604, 0.12], [580, 597, 630, 0.125], [606, 623, 646, 0.115]].reverse(), px), BLACK); // and its inside
  arm.add('plastic', panel(outline('204,671 300,660 420,648 498,642 474,668 440,690 400,692 346,702 332,744 300,748 238,704 214,688'), 0.012, 0.225, 0.006, [outline('272,700 280,696 322,728 316,734'), outline('292,696 300,692 336,718 330,724')]), BLACK);
  pipe(arm, [P(0.19, 296, 686), P(0.19, 520, 668), P(0.19, 722, 650)], 0.024, GOLD);
  pipe(arm, [P(0.19, 332, 879), P(0.19, 520, 800), P(0.19, 726, 700)], 0.024, GOLD);
  arm.add('metal', tube(P(0.17, 732, 674), P(0.21, 732, 674), 0.08, 0.08, 16), SILVER);
  arm.add('metal', box(0.09, 0.17, 0.22), '#3a3e45', at(-0.21, 0.24, -0.2, 0.5));
  const [pz, py] = px(739, 674), swing = new THREE.Group(), carried = new THREE.Group();
  swing.position.set(0, py, pz);
  carried.position.set(0, -py, -pz);
  root.add(swing.add(carried));
  part(arm, carried);
  const look = { radius: RADIUS, wall: 0.108, rim: 0.69, rimColor: '#8b929b', hub: 0.085, hubColor: ['#24272c', '#30343a'], knob: 0.72, reach: 0.28, discColor: '#9aa0a8' };
  const rear = part(wheel({ ...look, width: 0.28, disc: [0.29, -0.17], sprocket: [0.27, 0.19], sprocketColor: '#a9b0b8' }), carried);

  // Rear mudguard on its own hinge, so it can bend and snap. It reaches out behind the wheel as in the owner's model, to meet
  // the road when he is right over the back.
  const hinge = px(430, 272), fender = new THREE.Group(), f = new Mesher(), local = (a, c) => { const [z, y] = px(a, c); return [z - hinge[0], y - hinge[1]]; };
  fender.position.set(0, hinge[1], hinge[0]);
  const blade = [[468, 288, 304, 0.13], [400, 264, 294, 0.16], [320, 253, 291, 0.185], [240, 252, 291, 0.195], [160, 260, 294, 0.185], [90, 273, 301, 0.16], [30, 289, 308, 0.12], [-10, 304, 314, 0.075], [-24, 313, 315, 0.02]];
  f.add('plastic', guard(blade, local), BLACK).add('plastic', guard(blade.map(([a, up, low, half]) => [a, up + 5, low, half * 0.97]).reverse(), local), BLACK);
  f.add('paint', guard(blade.slice(2, 8).map(([a, up, low, half], i) => [a, up - 3 + (i ? 0 : 3), up + 1 + (low - up) * 0.02, half * 0.62]), local), '#fff');
  part(f, fender);
  root.add(fender);
  const [tipZ, tipY] = local(-24, 314), fenderTip = V(0, tipY, tipZ);

  // Steering
  const steer = new THREE.Group(), turn = new THREE.Group();
  steer.position.set(0, HEAD[1], HEAD[0]);
  steer.rotation.x = RAKE;
  steer.add(turn);
  root.add(steer);
  const s = new Mesher(), low = new Mesher();
  for (const k of [1, -1]) {
    const x = 0.24 * k;
    s.add('metal', tube(S(x, 1144, 152), S(x, 1348, 562), 0.066, 0.066, 18), SILVER);
    s.add('metal', tube(S(x, 1181, 226), S(x, 1197, 258), 0.08, 0.08, 18), BLACK).add('metal', tube(S(x, 1341, 548), S(x, 1350, 566), 0.074, 0.074, 18), SILVER);
    s.add('metal', tube(S(x, 1141, 146), S(x, 1145, 154), 0.045, 0.045, 14), GOLD);
    low.add('metal', tube(S(x, 1344, 554), S(x, 1466, 796), 0.056, 0.058, 16), BLACK);
    low.add('paint', panel(steerOutline('1356,556 1380,542 1402,586 1438,676 1462,748 1448,762 1420,708 1384,640 1366,604'), 0.03, x + 0.066 * k, 0.014), '#fff');
    low.add('plastic', panel(steerOutline('1384,600 1402,590 1432,668 1452,734 1442,744 1410,672'), 0.004, x + 0.098 * k, 0.003), BLACK);
    low.add('metal', panel(steerOutline('1444,776 1470,764 1506,770 1512,790 1502,806 1452,808'), 0.09, x, 0.016), '#8b9199');
    // Bars, grips, levers
    const mid = S(0.13 * k, 1141, 121), bend = S(0.44 * k, 1147, 96), far = S(0.8 * k, 1144, 76), end = S(1.18 * k, 1130, 58), beyond = far.map((v, i) => v + (end[i] - v) * 1.02);
    cable(s, [S(0, 1141, 122), mid, S(0.28 * k, 1145, 110), bend, S(0.62 * k, 1147, 83), far], 0.042, '#202328', 'metal');
    s.add('rubber', tube(far, end, 0.062, 0.062, 16), '#121213').add('rubber', tube(far.map((v, i) => v + (end[i] - v) * 0.02), far.map((v, i) => v + (end[i] - v) * 0.07), 0.1, 0.1, 18), '#121213').add('rubber', tube(end, beyond, 0.068, 0.06, 16), '#121213');
    s.add('metal', tube(S(0.6 * k, 1174, 90), S(1.08 * k, 1164, 74), 0.02, 0.016, 8), SILVER).add('metal', new THREE.SphereGeometry(0.026, 10, 8).translate(...S(1.08 * k, 1164, 74)), SILVER);
    s.add('metal', box(0.17, 0.09, 0.13), BLACK, at(...S(0.61 * k, 1160, 88)));
  }
  // Clamps
  const clamp = (a, c, high, deep) => {
    const [, y, z] = S(0, a, c);
    s.add('metal', box(0.42, high * 0.85, deep), SILVER, at(0, y, z + 0.03));
    for (const k of [1, -1]) s.add('metal', tube([0.24 * k, y - high / 2, z], [0.24 * k, y + high / 2, z], 0.098, 0.098, 20), SILVER);
  };
  clamp(1153, 170, 0.1, 0.2);
  clamp(1233, 331, 0.15, 0.22);
  s.add('metal', box(0.3, 0.15, 0.15), '#24272c', at(...S(0, 1140, 132)));
  { const m = at(...S(0, 1140, 132), 0.62).multiply(at(0, 0.115, 0)); s.add('plastic', box(0.26, 0.04, 0.18), BLACK, m).add('dash2', box(0.215, 0.012, 0.135), '#fff', m.clone().multiply(at(0, 0.02, 0))); }
  // Light and number plate
  const [, ly, lz] = S(0, 1230, 126), eye = new THREE.Matrix4().makeRotationX(-RAKE).setPosition(0, ly, lz), oval = (r, r2, deep, z) => new THREE.CylinderGeometry(r, r2, deep, 36).rotateX(-Math.PI / 2).scale(1, 0.62, 1).translate(0, 0, z);
  s.add('plastic', oval(0.185, 0.14, 0.2, 0), BLACK, eye).add('glow', oval(0.15, 0.15, 0.012, -0.1), '#f4f7fb', eye);
  const plate = [[1196, 156, 0.23], [1218, 186, 0.255], [1242, 226, 0.25], [1264, 262, 0.215], [1284, 296, 0.15]], face = (cut, wide, on) => { // a curved shield
    const pos = [], idx = [], n = 7;
    plate.slice(...cut).forEach(([a, c, half], i) => {
      for (let j = 0; j < n; j++) { const t = j / (n - 1) * 2 - 1, [, y, z] = S(0, a, c); pos.push(t * half * wide, y, z - on + 0.13 * t * t * wide * wide); }
      if (i) for (let j = 0; j < n - 1; j++) { const p = (i - 1) * n + j; idx.push(p, p + 1, p + n, p + 1, p + n + 1, p + n); }
    });
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const back = face([0], 1, -0.012);
  back.setIndex([...back.index.array].reverse());
  back.computeVertexNormals();
  s.add('plastic', face([0], 1, 0), BLACK).add('plastic', back, BLACK).add('paint', face([1, 4], 0.72, 0.01), '#fff');
  // Front mudguard, and the flap behind the fork
  const front2 = [[1258, 316, 350, 0.09], [1300, 309, 346, 0.15], [1360, 303, 334, 0.185], [1430, 299, 326, 0.19], [1490, 307, 328, 0.165], [1530, 317, 327, 0.11], [1553, 322, 324, 0.03]], fork = (a, c) => steerSpace(px(a, c));
  s.add('plastic', guard(front2, fork), BLACK).add('plastic', guard(front2.map(([a, up, l, half]) => [a, up + 5, l, half * 0.97]).reverse(), fork), BLACK);
  s.add('paint', guard(front2.slice(1, 6).map(([a, up, l, half], i) => [a, up - 3 + (i ? 0 : 3), up + 1 + (l - up) * 0.02, half * 0.6]), fork), '#fff');
  s.add('plastic', panel(steerOutline('1206,356 1238,350 1240,378 1146,458 1124,452'), 0.2, 0, 0.012), BLACK);
  // Cables
  cable(s, [S(-0.56, 1164, 92), S(-0.34, 1216, 92), S(-0.16, 1244, 170), S(-0.2, 1292, 330), S(-0.22, 1352, 470)], 0.014, '#0f1011');
  cable(s, [S(0.56, 1164, 92), S(0.36, 1196, 104), S(0.2, 1172, 170), S(0.1, 1150, 220)], 0.014, '#0f1011');
  cable(low, [S(-0.22, 1352, 470), S(-0.25, 1392, 580), S(-0.27, 1400, 680), S(-0.24, 1412, 752)], 0.014, '#0f1011');
  low.add('metal', box(0.09, 0.22, 0.15), '#3a3e45', at(...S(-0.2, 1408, 790)));
  part(s, turn);
  const slider = new THREE.Group();
  turn.add(slider);
  part(low, slider);
  const front = part(wheel({ ...look, width: 0.25, disc: [0.27, -0.17], reach: 0.26 }), slider);
  front.position.set(...S(0, 1488, 778));

  const hold = S(1, 1137, 67);
  const grips = [1, -1].map(k => { const o = new THREE.Object3D(); o.position.set(1 * k, hold[1], hold[2]); turn.add(o); return o; });
  // How far each wheel has moved up from its resting place, in units: the back one with the swingarm, the front one along the fork.
  const reach = Math.hypot(pz, py), droop = Math.asin(py / reach);
  const suspend = (squat, dive) => {
    swing.rotation.x = Math.asin(Math.max(-0.6, Math.min(0.6, (py - squat) / reach))) - droop;
    slider.position.y = dive;
  };
  return {
    root, rear, front, turn, suspend, fender, fenderTip, grips, paint: materials().paint,
    middle: V(0, 0.62, -1.95), gyre: 1.28, radius: RADIUS, near: 0.87, bright: 2.1,
    hull: [[0, -0.94, 0], [0, -0.66, 0.66], [0, -0.94, -3.78], [0, -0.66, -4.44], [0, 0, -4.71], [0, 0, 0.94], [1.18, 2.34, -2.63], [-1.18, 2.34, -2.63], [0.68, 0.04, -1.31], [-0.68, 0.04, -1.31], [0, 1.5, 1.08], [0, 1.7, -0.36], [0, 2.1, -3.04], [0.27, 1, -2.3], [-0.27, 1, -2.3], [0.19, 1.52, -3.6], [-0.19, 1.52, -3.6]].map(p => V(...p)),
    fit: { seat: [-0.3, 0.2], pegs: [-0.085, 0.235] },
  };
}
