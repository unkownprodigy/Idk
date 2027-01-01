// The Surron Ultra Bee, all black, on knobbly tyres: its lines were measured off pictures of it from the side, and the widths off two from above.
// Bike space as in moped.js: origin at the rear axle, forward is -z, right is +x, and places are written [forward, up].
import * as THREE from 'three';
import { Mesher, at, box, tube, panel as flat } from './mesher.js';
import { guard, soft, wheel, ring, links, bolt, hose, slope } from './parts.js';
import { round, pipe, bent, coil, cushion } from './moped.js';
import { rig, bars } from './rigs.js';

const LR = [1, -1], SCALE = 4.14 / 1219, px = (x, y) => [(x - 358) * SCALE, (1097 - y + (x - 358) * 0.0131) * SCALE]; // a place in the side view, to the bike
const list = text => text.split(' ').map(p => px(...p.split(',').map(Number)));
const P = (x, [f, y]) => [x, y, -f], sheet = (pts, r, thick, x, bevel = 0.012, holes = []) => soft(flat(round(pts, r), thick, x, bevel, holes.map(h => round(h, r * 0.7))));
const BLACK = '#121315', SHELL = '#191a1d', PLATE = '#202226', FRAME = '#1b1c1f', ARM = '#232529', STEEL = '#4b4f55', BOLT = '#7f858c', SEAT = '#101112';
// Bends a flat side panel: how far out it stands at each place along the bike, and how much it leans in from `low` to `high`.
function bow(g, k, out, low = 0, high = 1, lean = 0) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const f = -p.getZ(i); let n = 1; while (n < out.length - 1 && f > out[n][0]) n++; const [a, x] = out[n - 1], [b, y] = out[n], t = Math.max(0, Math.min(1, (f - a) / (b - a))), e = t * t * (3 - 2 * t); p.setX(i, p.getX(i) + k * (x + (y - x) * e - lean * Math.max(0, Math.min(1, (p.getY(i) - low) / (high - low))))); }
  return soft(g);
}

export function buildBee() {
  const R = 0.99, B = 4.14, HEAD = [3.2, 1.96], PIVOT = px(816, 983), o = rig({ base: B, head: HEAD, radius: R, pivot: PIVOT, hinge: [0.3, 1.78], tip: [-0.6, 1.96] });
  const b = new Mesher(), arm = new Mesher(), s = new Mesher(), low = new Mesher(), f = new Mesher(), g1 = o.fork, turned = slope([-HEAD[0], HEAD[1]], o.rake);
  const steer = text => list(text).map(([q, y]) => { const [z, h] = turned([-q, y]); return [-z, h]; }); // the same, for what turns with the bars
  // ---- Frame: on each side one forged loop round the battery, from the head down to the motor and the swingarm
  b.add('metal', tube(P(0, px(1222, 480)), P(0, px(1302, 640)), 0.12, 0.12, 28), FRAME);
  const loop = '1060,645 1228,512 1262,560 1250,606 1180,697 1140,835 1110,866 975,936 885,948 846,975 846,1040 872,1082 945,1092 938,1106 850,1098 808,1062 800,985 845,840 900,736', eye = '1116,662 1098,828 958,904 876,893 918,768';
  const spread = [[1.3, 0.3], [2.1, 0.27], [2.55, 0.23], [3.1, 0.1]], stand = f_ => { let n = 1; while (n < 3 && f_ > spread[n][0]) n++; const [a, x] = spread[n - 1], [c, y] = spread[n], t = Math.max(0, Math.min(1, (f_ - a) / (c - a))); return x + (y - x) * t * t * (3 - 2 * t); };
  for (const k of LR) {
    b.add('metal', bow(sheet(list(loop), 0.06, 0.055, 0, 0.026, [list(eye)]), k, spread), FRAME);
    b.add('metal', bow(sheet(list('1062,655 1226,530 1244,560 1236,592 1166,690 1128,822 1112,838 1124,668 1100,650'), 0.04, 0.02, 0.045 * k, 0.014), k, spread), PLATE); // the raised face on the beam
    b.add('metal', bow(sheet(list('928,782 962,750 975,757 1100,826 1094,842 1076,846 985,792 945,786'), 0.03, 0.035, 0.02 * k, 0.014), k, spread), PLATE); // the brace across
    for (const [x, y] of [[1099, 637], [830, 1026], [848, 1080], [1050, 957], [1048, 922]]) { const q = px(x, y); bolt(b, (stand(q[0]) + 0.05) * k, -q[0], q[1], k, 0.03); }
    b.add('metal', tube(P((0.3) * k, PIVOT), P(0.375 * k, PIVOT), 0.07, 0.065, 26), PLATE).add('metal', tube(P(0.375 * k, PIVOT), P(0.385 * k, PIVOT), 0.038, 0.036, 6), BOLT);
    // Battery: its case ribbed from top to bottom
    for (const [x, y] of [[942, 690], [984, 668], [1022, 655], [1066, 650]]) b.add('plastic', tube(P(0.175 * k, px(x - 10, 908)), P(0.175 * k, px(x + 12, y)), 0.018, 0.018, 8), PLATE);
    b.add('plastic', sheet(list('950,700 984,672 974,900 934,900'), 0.02, 0.016, 0.172 * k, 0.006), SHELL).add('plastic', sheet(list('1030,660 1060,655 1050,905 1016,905'), 0.02, 0.016, 0.172 * k, 0.006), SHELL);
    // The rail that carries the seat, its strut, and the block the mudflap hangs on
    b.add('metal', sheet(list('728,703 822,692 888,718 882,730 818,711 746,724 750,786 838,856 826,868 738,798'), 0.03, 0.05, 0.19 * k, 0.014), FRAME); for (const [x, y] of [[876, 720], [826, 858]]) { const q = px(x, y); b.add('metal', tube(P(0.18 * k, q), P(0.25 * k, q), 0.034, 0.032, 18), PLATE); bolt(b, 0.25 * k, -q[0], q[1], k, 0.018); }
    b.add('plastic', sheet(list('640,738 724,735 750,790 740,818 690,824 664,780'), 0.04, 0.04, 0.13 * k, 0.014), BLACK); { const q = px(682, 774); b.add('metal', tube(P(0.13 * k, q), P(0.19 * k, q), 0.045, 0.042, 20), PLATE); bolt(b, 0.19 * k, -q[0], q[1], k, 0.02); }
    // Side panels: the long one from the tail to under the seat, and the shroud from the seat up to the head
    b.add('paint', bow(sheet(list('384,560 560,606 742,658 862,661 944,702 934,714 832,694 728,704 722,738 648,738 505,652'), 0.05, 0.022, 0, 0.012), k, [[0.1, 0.17], [1.1, 0.235], [1.9, 0.26]]), '#fff');
    b.add('gloss', bow(sheet(list('560,612 742,664 862,667 930,702 832,684 722,694 640,690'), 0.05, 0.014, 0.02 * k, 0.012), k, [[0.1, 0.17], [1.1, 0.235], [1.9, 0.26]]), BLACK);
    b.add('paint', bow(sheet(list('866,656 1062,558 1116,540 1150,546 1214,520 1196,560 1172,590 1148,608 1010,622 908,680'), 0.05, 0.03, 0, 0.016), k, [[1.7, 0.24], [2.3, 0.3], [2.9, 0.16]], 1.5, 2.0, 0.07), '#fff');
    b.add('gloss', bow(sheet(list('960,634 1084,572 1164,590 1142,602 1008,616'), 0.04, 0.014, 0.022 * k, 0.012), k, [[1.7, 0.24], [2.3, 0.3], [2.9, 0.16]], 1.5, 2.0, 0.07), BLACK);
    // Motor: round covers, one inside the other, with its bolts; the cables to it
    const M = px(942, 1005); b.add('metal', tube(P(0.1 * k, M), P(0.25 * k, M), 0.235, 0.235, 44), PLATE).add('metal', tube(P(0.25 * k, M), P(0.275 * k, M), 0.215, 0.19, 44), ARM).add('metal', soft(ring(0.145, 0.022, 0.02, 0).translate(0.28 * k, M[1], -M[0])), FRAME).add('metal', tube(P(0.27 * k, M), P(0.292 * k, M), 0.115, 0.105, 36), PLATE);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.3, c = Math.cos(a), n = Math.sin(a); b.add('metal', tube(P(0.12 * k, [M[0] + c * 0.235, M[1] + n * 0.235]), P(0.262 * k, [M[0] + c * 0.235, M[1] + n * 0.235]), 0.034, 0.032, 12), PLATE); bolt(b, 0.262 * k, -(M[0] + c * 0.235), M[1] + n * 0.235, k, 0.014); }
    for (let i = 0; i < 3; i++) hose(b, [P(0.14 * k, px(1004, 978 + i * 14)), P(0.17 * k, px(1030, 968 + i * 16)), P(0.12 * k, px(1062, 962 + i * 16))], 0.016);
    // Under it: the guard, folded round the front of the motor
    b.add('plastic', bow(sheet(list('1122,934 1142,972 1086,1060 1006,1104 942,1102 1034,1030 1046,966'), 0.03, 0.022, 0, 0.012), k, [[1.9, 0.26], [2.5, 0.2], [2.7, 0.12]]), BLACK);
    b.add('plastic', bow(sheet(list('1118,950 1134,974 1080,1052 1006,1094 1046,1034 1064,972'), 0.03, 0.012, 0.018 * k, 0.01), k, [[1.9, 0.26], [2.5, 0.2], [2.7, 0.12]]), SHELL);
    // Pegs, open, with teeth
    const Y = 0.07, F = 1.72, oval = new THREE.Shape(); oval.absellipse(0, 0, 0.165, 0.095, 0, Math.PI * 2); for (const [x, w] of [[-0.075, 0.06], [0.065, 0.065]]) { const h = new THREE.Path(); h.absellipse(x, 0, w, 0.062, 0, Math.PI * 2); oval.holes.push(h); }
    b.add('metal', sheet([[F - 0.1, Y + 0.23], [F + 0.06, Y + 0.23], [F + 0.06, Y - 0.06], [F - 0.06, Y - 0.06]], 0.03, 0.04, 0.34 * k, 0.01), PLATE).add('metal', box(0.14, 0.07, 0.07), STEEL, at(0.4 * k, Y, -F)).add('metal', soft(new THREE.ExtrudeGeometry(oval, { depth: 0.05, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 20 }).rotateX(Math.PI / 2)), STEEL, at(0.6 * k, Y + 0.025, -F));
    for (let i = 0; i < 7; i++) { const x = -0.14 + i * 0.047, z = 0.093 * Math.sqrt(1 - (x / 0.168) ** 2); for (const q of [z, -z]) b.add('metal', box(0.018, 0.03, 0.018), BOLT, at((0.6 + x) * k, Y + 0.045, -F + q)); }
  }
  // Between the sides: battery, the tank's lid, the guard's belly and the charger with its fins behind the front wheel
  b.add('plastic', sheet(list('878,898 1096,916 1122,652 1000,638 916,724'), 0.04, 0.33, 0, 0.02), BLACK).add('metal', sheet(list('870,936 1040,930 1040,1030 950,1090 870,1070 850,1000'), 0.06, 0.24, 0, 0.02), BLACK).add('plastic', sheet(list('1118,944 1138,972 1084,1058 1006,1102 946,1102 1004,1086 1066,1046'), 0.02, 0.26, 0, 0.01), BLACK);
  b.add('gloss', sheet(list('900,655 1062,560 1116,542 1150,549 1208,526 1160,604 1010,620'), 0.05, 0.3, 0, 0.05), BLACK).add('metal', tube([0, px(1130, 540)[1] + 0.02, -px(1130, 540)[0]], [0, px(1130, 540)[1] + 0.06, -px(1130, 540)[0]], 0.07, 0.065, 24), STEEL);
  { const a = px(1158, 752), c = px(1148, 942), mid = [(a[0] + c[0]) / 2 - 0.0, (a[1] + c[1]) / 2], tall = a[1] - c[1], lean = Math.atan2(a[0] - c[0], tall), M = at(0, mid[1], -mid[0], -lean);
    b.add('metal', soft(box(0.5, tall, 0.1)), BLACK, M); for (let i = 0; i < 19; i++) b.add('metal', box(0.011, tall * 0.9, 0.055), PLATE, M.clone().multiply(at(-0.216 + i * 0.024, 0, -0.072))); for (const k of LR) { b.add('metal', soft(box(0.05, tall * 1.02, 0.14)), SHELL, M.clone().multiply(at(0.25 * k, 0, -0.02))); for (const y of [0.3, -0.3]) b.add('metal', tube([0.2 * k, mid[1] + y * tall, -mid[0] + 0.05], [0.16 * k, mid[1] + y * tall, -mid[0] + 0.16], 0.024, 0.024, 10), STEEL); } }
  hose(b, [P(0.1, px(1205, 668)), P(0.16, px(1240, 640)), P(0.13, px(1275, 600)), P(0.05, px(1290, 575))], 0.022); hose(b, [P(-0.1, px(1205, 672)), P(-0.17, px(1236, 655)), P(-0.13, px(1275, 615))], 0.022);
  // Seat: long, dished in the middle, its back edge round
  { const top = (x, y) => px(x, y), row = (x, t, l, half) => [px(x, t)[0], px(x, t)[1], px(x, l)[1], half]; b.add('rubber', cushion([row(360, 541, 548, 0.1), row(372, 532, 553, 0.17), row(420, 535, 568, 0.2), row(560, 560, 606, 0.215), row(700, 577, 646, 0.225), row(800, 582, 660, 0.225), row(880, 575, 652, 0.21), row(970, 558, 608, 0.18), row(1040, 544, 574, 0.15), row(1062, 545, 562, 0.11), row(1068, 549, 556, 0.05)]), SEAT); }
  // Shock: spring below, body above, on its links to the swingarm
  { const a = P(0, px(772, 930)), c = P(0, px(852, 730)), on = t => a.map((v, i) => v + (c[i] - v) * t); b.add('metal', tube(a, on(0.6), 0.032, 0.032, 14), BOLT).add('metal', tube(on(0.5), c, 0.072, 0.072, 24), ARM).add('metal', tube(on(0.9), on(0.95), 0.086, 0.086, 24), STEEL); coil(b, on(0.06), on(0.62), 0.098, 0.019, 7, STEEL); b.add('metal', tube(on(0.62), on(0.66), 0.118, 0.118, 24), PLATE).add('metal', tube(on(0.02), on(0.06), 0.112, 0.112, 24), PLATE).add('metal', tube([-0.15, c[1] - 0.05, c[2] + 0.02], [-0.15, c[1] - 0.34, c[2] + 0.1], 0.055, 0.055, 18), ARM);
    for (const k of LR) { const link = (p, q, r) => { b.add('metal', sheet((() => { const [x1, y1] = px(...p), [x2, y2] = px(...q), l = Math.hypot(x2 - x1, y2 - y1), u = (x2 - x1) / l * r, v = (y2 - y1) / l * r; return [[x1 - u - v, y1 - v + u], [x2 + u - v, y2 + v + u], [x2 + u + v, y2 + v - u], [x1 - u + v, y1 - v - u]]; })(), r * 0.8, 0.03, 0.15 * k, 0.008), ARM); for (const e of [p, q]) { const m = px(...e); bolt(b, 0.17 * k, -m[0], m[1], k, 0.022); } }; link([700, 888], [810, 888], 0.034); link([702, 890], [718, 937], 0.04); link([718, 937], [776, 952], 0.034); } }
  { const m = new THREE.PlaneGeometry(0.36, 0.78, 8, 14), p = m.attributes.position, line = new THREE.CatmullRomCurve3(['668,742', '684,800', '683,880', '666,960'].map(t => { const [q, y] = px(...t.split(',').map(Number)); return new THREE.Vector3(0, y, -q); })); for (let i = 0; i < p.count; i++) { const q = line.getPoint(0.5 - p.getY(i) / 0.78), x = p.getX(i); p.setXYZ(i, x, q.y, q.z + x * x * 1.1); } m.computeVertexNormals(); const back = m.clone(); back.index.array.reverse(); back.computeVertexNormals(); b.add('plastic', m, BLACK).add('plastic', back, BLACK); } // the flap in front of the wheel
  o.add(b, o.root);
  // ---- Swingarm, and what guards the chain: on the right, as on the real one
  for (const k of LR) {
    arm.add('metal', bow(sheet(list('834,958 690,964 440,1060 352,1068 330,1078 330,1112 344,1120 440,1096 700,1022 834,1012'), 0.04, 0.06, 0, 0.026), k, [[0, 0.33], [1.6, 0.27]]), ARM); arm.add('metal', bow(sheet(list('700,980 480,1062 470,1074 690,1008'), 0.03, 0.01, 0.045 * k, 0.005), k, [[0, 0.33], [1.6, 0.27]]), PLATE);
    arm.add('metal', soft(box(0.05, 0.13, 0.24)), PLATE, at(0.375 * k, 0.0, 0.02)).add('metal', tube([0.38 * k, 0, 0], [0.43 * k, 0, 0], 0.06, 0.056, 6), BOLT).add('metal', tube([0.2 * k, 0, 0], [0.34 * k, 0, 0], 0.07, 0.07, 22), STEEL); bolt(arm, 0.4 * k, 0.1, 0, k, 0.018);
  }
  pipe(arm, [P(-0.27, px(690, 996)), P(0.27, px(690, 996))], 0.06, ARM);
  arm.add('plastic', sheet(list('250,968 522,945 552,1004 446,1034 420,1056 398,1058 384,1020 250,986'), 0.03, 0.03, 0.4, 0.01, [list('330,982 392,976 398,996 378,1004'), list('424,968 504,960 508,972 432,980')]), BLACK).add('plastic', sheet(list('452,1098 482,1138 518,1132 556,1076 582,1076 522,1166 444,1186'), 0.03, 0.03, 0.4, 0.01, [list('476,1158 510,1152 506,1162 474,1172')]), BLACK);
  { const x = 0.3, r = 0.35, e = px(800, 1000), t = [-e[0], e[1] + 0.07], u = [-e[0], e[1] - 0.13]; links(arm, x, [0.03, r], t, '#3c4046', STEEL); links(arm, x, [0.03, -r], u, '#3c4046', STEEL); for (let i = 0; i <= 17; i++) { const a = i / 17 * Math.PI; for (const q of LR) arm.add('metal', box(0.008, 0.036, 0.058), i % 2 ? '#3c4046' : STEEL, new THREE.Matrix4().makeRotationX(-a).setPosition(x + q * (i % 2 ? 0.03 : 0.018), Math.cos(a) * r, Math.sin(a) * r)); } }
  arm.add('metal', soft(box(0.1, 0.19, 0.27)), PLATE, at(-0.25, 0.22, -0.28, 0.6)); hose(arm, [[-0.28, 0.26, -0.38], [-0.3, 0.34, -0.7], [-0.29, 0.44, -1.2], [-0.24, 0.5, -1.6]], 0.013); o.add(arm, o.carried);
  // ---- Tail: one long blade with a cut-off end, that the side panels run into. Its places are counted from the hinge
  { const spot = (q, y) => { const [u, v] = px(q, y); return [-u + 0.3, v - 1.78]; }, ends = [[700, 640, 668, 0.21], [560, 600, 640, 0.21], [420, 562, 604, 0.2], [380, 545, 590, 0.198], [300, 533, 562, 0.175], [215, 520, 539, 0.14], [184, 517, 531, 0.1], [179, 522, 528, 0.085]]; f.add('paint', guard(ends, spot), '#fff').add('gloss', guard(ends.map(([q, a, c, h]) => [q, a + 5, c, h * 0.97]).reverse(), spot), BLACK);
    f.add('plastic', box(0.2, 0.05, 0.1), BLACK, at(0, 0.055, 0.62, 0.14)).add('glow', box(0.17, 0.028, 0.012), '#b81219', at(0, 0.052, 0.676, 0.14)); o.add(f, o.fender); }
  // ---- Fork: thick tubes above, guards below; clamps, mask with its lamp, mudguard
  const top = turned([-px(1255, 440)[0], px(1255, 440)[1]])[1], mid = turned([-px(1462, 870)[0], px(1462, 870)[1]])[1];
  for (const k of LR) {
    s.add('metal', tube([0.33 * k, top, 0], [0.33 * k, -0.36, 0], 0.08, 0.08, 28), FRAME).add('metal', tube([0.33 * k, -0.36, 0], [0.33 * k, mid, 0], 0.074, 0.07, 28), ARM).add('metal', tube([0.33 * k, top, 0], [0.33 * k, top + 0.03, 0], 0.062, 0.05, 18), STEEL).add('metal', tube([0.33 * k, mid + 0.04, 0], [0.33 * k, mid - 0.03, 0], 0.085, 0.085, 26), PLATE);
    low.add('metal', tube([0.33 * k, mid + 0.3, 0], [0.33 * k, -g1 + 0.05, 0], 0.056, 0.056, 20), BOLT).add('metal', sheet([[-0.08, -g1 - 0.08], [0.1, -g1 - 0.08], [0.1, -g1 + 0.3], [-0.06, -g1 + 0.3]], 0.05, 0.08, 0.33 * k, 0.02), PLATE).add('metal', tube([0.33 * k, -g1, 0], [0.42 * k, -g1, 0], 0.055, 0.05, 6), BOLT);
    const skin = new THREE.CylinderGeometry(0.095, 0.085, mid + g1 - 0.12, 18, 1, false, -0.3, Math.PI + 0.6); low.add('plastic', soft(skin), BLACK, at(0.335 * k, (mid - g1) / 2 + 0.04, -0.005, 0, k > 0 ? 0 : Math.PI));
  }
  for (const y of [0.24, -0.3]) { s.add('metal', soft(box(0.6, 0.085, 0.2)), PLATE, at(0, y, 0.05)); for (const k of LR) { s.add('metal', tube([0.33 * k, y - 0.065, 0], [0.33 * k, y + 0.065, 0], 0.108, 0.108, 28), PLATE); bolt(s, 0.435 * k, 0.02, y, k, 0.016); } }
  for (const k of LR) { // the mask, in two folds on each side, that meet in front
    const face = (pts, set, color, lift = 0) => { const pos = []; for (const t of pts) for (const [x, q, y] of t) { const [z, h] = turned([-px(q, y)[0], px(q, y)[1]]); pos.push(x * k, h, z - lift); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); s.add(set, g, color); const r = new THREE.BufferGeometry(), a = []; for (let i = 0; i < pos.length; i += 9) a.push(...pos.slice(i, i + 3), ...pos.slice(i + 6, i + 9), ...pos.slice(i + 3, i + 6)); r.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); r.computeVertexNormals(); s.add(set, r, color); };
    const A = [0.0, 1312, 402], B1 = [0.23, 1293, 372], C = [0.29, 1282, 455], D = [0.16, 1366, 462], E = [0, 1374, 458], F2 = [0.27, 1312, 512], G2 = [0.17, 1340, 532], H = [0.16, 1380, 486];
    face([[A, D, E], [A, B1, D], [B1, C, D], [C, F2, D], [F2, G2, D], [D, G2, H]], 'paint', '#fff');
    const L1 = [0.16, 1368, 464], L0 = [0, 1377, 460], M1 = [0.165, 1386, 494], M0 = [0, 1392, 494], N1 = [0.1, 1374, 536], N0 = [0, 1376, 538]; face([[L0, L1, M1], [L0, M1, M0]], 'plastic', BLACK); face([[M0, M1, N1], [M0, N1, N0]], 'plastic', BLACK); face([[L1, M1, H], [M1, N1, G2], [M1, G2, H]], 'plastic', BLACK);
    face([[[0, 1389, 498], [0.13, 1384, 498], [0.085, 1375, 528]], [[0, 1389, 498], [0.085, 1375, 528], [0, 1377, 530]]], 'glow', '#eef3ff', 0.012);
    const [z, y] = turned([-px(1314, 482)[0], px(1314, 482)[1]]); s.add('plastic', tube([0.26 * k, y, z], [0.34 * k, y, z], 0.036, 0.034, 20), PLATE);
    pipe(s, [[0.2 * k, 0.14, -0.06], [0.2 * k, 0.1, -0.24]], 0.02, STEEL); // what holds the mask
  }
  { const place = (q, y) => turned([-px(q, y)[0], px(q, y)[1]]), blade = [[1322, 572, 640, 0.12], [1345, 560, 640, 0.15], [1400, 567, 634, 0.17], [1490, 582, 627, 0.185], [1580, 598, 636, 0.18], [1660, 634, 655, 0.15], [1712, 664, 672, 0.1], [1726, 671, 674, 0.085]];
    s.add('paint', guard(blade, place), '#fff').add('gloss', guard(blade.map(([q, a, c, h]) => [q, a + 5, c, h * 0.97]).reverse(), place), BLACK); const tongue = [[1322, 640, 662, 0.13], [1290, 662, 690, 0.14], [1255, 702, 722, 0.13], [1226, 748, 752, 0.11]]; s.add('paint', guard(tongue.map(r => [...r]).reverse(), place), '#fff').add('gloss', guard(tongue.map(([q, a, c, h]) => [q, a + 5, c, h * 0.97]), place), BLACK);
    for (const k of LR) s.add('paint', bow(sheet(steer('1342,562 1420,572 1500,586 1580,602 1500,628 1440,632 1372,640 1338,612'), 0.03, 0.014, 0, 0.008), k, [[0, 0.165], [0.5, 0.18]]), '#fff'); }
  const y0 = turned([-px(1230, 360)[0], px(1230, 360)[1]])[1], z0 = turned([-px(1230, 360)[0], px(1230, 360)[1]])[0];
  const grips = bars(s, [[0.06, y0 - 0.14, 0.03], [0.24, y0 - 0.13, 0.03], [0.5, y0 - 0.03, z0 - 0.05], [0.72, y0 + 0.01, z0 - 0.02], [1.17, y0, z0 + 0.1]], 0.042, FRAME, 'metal', '#0c0d0e', STEEL);
  for (const k of LR) { s.add('metal', soft(box(0.085, y0 - 0.32, 0.12)), PLATE, at(0.13 * k, (y0 + 0.12) / 2, 0.03)).add('metal', soft(box(0.1, 0.1, 0.13)), PLATE, at(0.13 * k, y0 - 0.14, 0.03)).add('metal', soft(box(0.13, 0.1, 0.1)), PLATE, at(0.62 * k, y0, z0 - 0.1));
    // Hand guards: two faces that meet in an edge
    const g = new THREE.BufferGeometry(), v = [[0.66, 0.06, -0.16], [0.9, 0.13, -0.3], [1.2, 0.1, -0.2], [0.7, -0.05, -0.2], [0.94, 0.0, -0.36], [1.24, -0.0, -0.22], [0.8, -0.15, -0.22], [1.1, -0.14, -0.22]].map(([x, y, z]) => [x * k, y0 + 0.02 + y * 0.8 + z * 0.55, z0 + z * 0.9]), t = [[0, 1, 4], [0, 4, 3], [1, 2, 5], [1, 5, 4], [3, 4, 6], [4, 7, 6], [4, 5, 7]], pos = []; for (const q of t) for (const w of [q, [q[0], q[2], q[1]]]) for (const i of w) pos.push(...v[i]); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); s.add('plastic', g, SHELL); }
  s.add('plastic', soft(box(0.2, 0.05, 0.15)), BLACK, at(0, y0 - 0.02, 0.02, 0.45)).add('dash2', box(0.16, 0.012, 0.11), '#fff', at(0, y0 + 0.008, 0.032, 0.45));
  hose(s, [[-0.6, y0 - 0.02, z0 - 0.1], [-0.3, y0 + 0.02, -0.2], [0.1, y0 - 0.02, -0.26], [0.3, y0 - 0.3, -0.22], [0.27, -0.2, -0.12]], 0.013); hose(s, [[0.6, y0 - 0.02, z0 - 0.1], [0.42, y0 - 0.16, -0.14], [0.36, 0.3, -0.13]], 0.013);
  low.add('metal', soft(box(0.09, 0.24, 0.16)), PLATE, at(-0.22, -g1 + 0.1, 0.3)); hose(low, [[-0.4, mid + 0.1, 0.02], [-0.42, -g1 + 0.6, 0.06], [-0.34, -g1 + 0.34, 0.24], [-0.24, -g1 + 0.2, 0.3]], 0.013); hose(s, [[0.3, 0.2, -0.12], [-0.3, -0.36, -0.12], [-0.4, mid + 0.1, 0.02]], 0.013);
  o.add(s, o.turn); o.add(low, o.slider);
  const look = { radius: R, rim: 0.73, rimColor: '#17181a', hubColor: ['#1d1f22', '#2a2c30'], discColor: '#85898e', spokes: '#6c7176' };
  const rear = o.add(wheel({ ...look, width: 0.44, wall: 0.145, disc: [0.3, -0.21], reach: 0.27, sprocket: [0.34, 0.3], sprocketColor: '#26282c', chain: '#34373c' }), o.carried), front = o.add(wheel({ ...look, width: 0.38, wall: 0.14, disc: [0.34, -0.22], reach: 0.3 }), o.slider); front.position.y = -g1;
  return o.done(rear, front, grips, { middle: new THREE.Vector3(0, 0.75, -2.1), gyre: 1.28, near: 0.95, bright: 2.1, fit: { seat: [-0.25, 0.1], pegs: [-0.03, 0.12] } });
}
