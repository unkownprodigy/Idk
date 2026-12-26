// The small things a road collects: reflectors, signs, power lines, bushes and flowers on the verge, cabinets, stones, rubbish by the kerb.
// All of it is copies of a few shapes, near him only, so it costs next to nothing.
import * as THREE from 'three';
import { Mesher, at, box, tube } from './mesher.js';
import { TOTAL } from './track.js';
import { TUNNEL } from './ramps.js';
import { canvasTexture, scatter } from './kit.js';
import { lit } from './night.js';
import { leafy } from './nature.js';

let seed = 97; // dice of its own, so that nothing else in the world moves
const random = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);
const one = new THREE.Vector3(), sized = (m, k, tall = k) => m.multiply(new THREE.Matrix4().makeScale(k, tall, k));

// Every sign on one sheet, 4 across and 4 down.
const GREEN = '#0d5a3a', sheet = () => canvasTexture(1024, 1024, (g, w) => {
  const c = w / 4, F = 'system-ui,Arial,sans-serif';
  const cell = (i, draw) => { g.save(); g.translate(i % 4 * c, (i >> 2) * c); g.beginPath(); g.rect(0, 0, c, c); g.clip(); draw(); g.restore(); };
  const text = (t, x, y, size, color, weight = 800) => { g.fillStyle = color; g.font = `${weight} ${size}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  const plate = (color, edge, inset = 8, r = 22) => { g.fillStyle = color; g.beginPath(); g.roundRect(2, 2, c - 4, c - 4, r); g.fill(); g.strokeStyle = edge; g.lineWidth = 7; g.beginPath(); g.roundRect(inset + 4, inset + 4, c - 2 * inset - 8, c - 2 * inset - 8, r - 4); g.stroke(); };
  ['45', '55', '65'].forEach((n, i) => cell(i, () => { plate('#f1efe8', '#17181a'); text('SPEED', c / 2, 50, 44, '#17181a'); text('LIMIT', c / 2, 94, 44, '#17181a'); text(n, c / 2, 178, 118, '#17181a', 900); }));
  cell(3, () => { g.fillStyle = '#e8b21a'; g.fillRect(0, 0, c, c); g.fillStyle = '#121314'; g.beginPath(); g.moveTo(70, 18); g.lineTo(130, 18); g.lineTo(200, c / 2); g.lineTo(130, c - 18); g.lineTo(70, c - 18); g.lineTo(140, c / 2); g.fill(); }); // the way a bend goes
  const warn = draw => { plate('#e8b21a', '#17181a'); g.strokeStyle = g.fillStyle = '#17181a'; g.lineWidth = 17; g.lineCap = g.lineJoin = 'round'; draw(); };
  cell(4, () => warn(() => { g.beginPath(); g.moveTo(110, 212); g.lineTo(110, 150); g.quadraticCurveTo(112, 96, 168, 92); g.stroke(); g.beginPath(); g.moveTo(158, 58); g.lineTo(206, 92); g.lineTo(158, 126); g.fill(); }));
  cell(5, () => warn(() => { g.beginPath(); g.arc(88, 178, 30, 0, 7); g.stroke(); g.beginPath(); g.arc(150, 98, 30, 0, 7); g.stroke(); g.lineWidth = 12; g.beginPath(); g.moveTo(88, 178); g.lineTo(120, 118); g.lineTo(150, 98); g.moveTo(120, 118); g.lineTo(96, 96); g.stroke(); g.beginPath(); g.arc(98, 66, 15, 0, 7); g.fill(); text('AHEAD', 178, 208, 34, '#17181a'); })); // a wheelie
  cell(6, () => warn(() => { g.lineWidth = 13; for (const x of [88, 158]) { g.beginPath(); g.moveTo(x, 214); g.bezierCurveTo(x - 34, 176, x + 34, 154, x, 118); g.stroke(); } g.beginPath(); g.roundRect(78, 58, 100, 46, 14); g.fill(); }));
  cell(7, () => { plate('#1f4f9a', '#f1efe8'); text('P', c / 2, 122, 176, '#f1efe8', 900); });
  for (let i = 0; i < 4; i++) cell(8 + i, () => { plate(GREEN, '#eef2ee'); text('MILE', c / 2, 62, 54, '#eef2ee'); text(String(i * 3 + 2), c / 2, 160, 124, '#eef2ee', 900); });
  // Two wide ones, each over two cells
  [['Downtown', 'Pier', '1/2 mile'], ['Hills', 'Beach', 'Next right']].forEach(([a, b, d], i) => { g.save(); g.translate(i * 2 * c, 3 * c); g.fillStyle = GREEN; g.beginPath(); g.roundRect(2, 2, 2 * c - 4, c - 4, 20); g.fill(); g.strokeStyle = '#eef2ee'; g.lineWidth = 6; g.beginPath(); g.roundRect(12, 12, 2 * c - 24, c - 24, 14); g.stroke(); text(a, c, 60, 66, '#eef2ee', 700); text(b, c, 130, 66, '#eef2ee', 700); text(d, c, 204, 44, '#eef2ee', 600); g.restore(); });
  // What weather leaves on them
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(40,34,26,${random(0, 0.07)})`; g.fillRect(random(0, w), random(0, w), random(1, 5), random(6, 60)); }
});
const face = (wide, tall, i, across = 1) => { // one cell of the sheet
  const g = new THREE.PlaneGeometry(wide, tall), uv = g.attributes.uv, u = i % 4, v = 3 - (i >> 2);
  for (let k = 0; k < 4; k++) uv.setXY(k, (u + uv.getX(k) * across) / 4, (v + uv.getY(k)) / 4);
  return g;
};

export function buildRoadside({ X, paved, place, frame, phone }) {
  const group = new THREE.Group(), inside = new THREE.Group(); // inside: what stands in the loop, away in the open world, where it is all grass and trails
  group.add(inside);
  const put = (side, ...a) => { (side < 0 ? inside : group).add(scatter(...a)); };
  const steel = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.4 }), 0.7), things = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), 0.6);
  const map = sheet(), signs = lit(new THREE.MeshStandardMaterial({ map, roughness: 0.42, emissive: '#fff', emissiveMap: map, emissiveIntensity: 0.1 }));
  const clear = d => d < TUNNEL.from - 25 || d > TUNNEL.to + 25;
  const turf = (d, s) => !(paved(d, s) || s > 0 && d < 3120);

  // Reflectors along the top of both barriers: white on his side, amber on the other
  for (const s of [1, -1]) {
    const list = [];
    for (let d = 12; d < TOTAL; d += 26) if (clear(d)) list.push(frame(d, s * (X - 0.32), 2.12));
    const m = new THREE.MeshStandardMaterial({ color: s > 0 ? '#e9ecee' : '#f0a21c', roughness: 0.25, emissive: s > 0 ? '#e9ecee' : '#f08a10', emissiveIntensity: 0.55 });
    put(s, box(0.12, 0.34, 0.42), m, list, false, 26, { until: 330 });
  }

  // Signs on posts. Each shape is a post with its back, and a face from the sheet.
  const post = (wide, tall, high) => { const o = new Mesher(); o.add('s', tube([0, 0, -0.08], [0, high + tall * 0.4, -0.08], 0.13, 0.13, 7), '#8b9094').add('s', box(wide, tall, 0.07), '#7c8286', at(0, high, -0.05)); for (const y of [0.28, -0.28]) o.add('s', box(wide * 0.8, 0.12, 0.1), '#6d7276', at(0, high + y * tall, -0.12)); return o.geometry('s'); };
  const stand = (list, wide, tall, high, cells, diamond) => {
    if (!list.length) return;
    group.add(scatter(post(diamond ? wide * 0.72 : wide, diamond ? tall * 0.72 : tall, high), steel, list, true, 8, { until: 620 }));
    cells.forEach((c, i) => { const own = list.filter((_, k) => k % cells.length === i), g = face(wide, tall, c); g.translate(0, high, 0.02); if (own.length) group.add(scatter(g, signs, own, false, 6, { until: 620 })); });
  };
  const run = (every, from, side, off, y = -0.3) => { const list = []; for (let d = from; d < TOTAL - 40; d += every) if (clear(d)) list.push(frame(d, side * (X + off), y)); return list; };
  stand(run(1180, 420, 1, 2.6), 3.3, 3.9, 7.4, [0, 1, 2]);
  stand(run(1430, 760, 1, 2.6), 3.6, 3.6, 7.2, [5, 6, 4]);
  stand(run(610, 180, 1, 2.2), 1.9, 2.1, 4.6, [8, 9, 10, 11]);
  { const list = []; for (let d = 0; d < TOTAL; d += 34) if (place(d).bend && clear(d) && place(d + 20).bend) list.push(frame(d, X + 2, -0.2, 0)); // arrows round the outside of the bends, pointing left as they go
    const back = post(2.5, 3, 4.6), g = face(2.5, 3, 3); g.scale(-1, 1, 1); g.index.array.reverse(); g.translate(0, 4.6, 0.02);
    if (list.length) group.add(scatter(back, steel, list, true, 6, { until: 520 }), scatter(g, signs, list, false, 6, { until: 520 })); }
  { const list = run(2050, 1050, 1, 7.5), o = new Mesher(); // the big green ones
    for (const s of [1, -1]) o.add('s', tube([s * 5.2, 0, -0.5], [s * 5.2, 19, -0.5], 0.34, 0.28, 9), '#7c8286'); o.add('s', box(15, 7.5, 0.16), '#70767a', at(0, 14.6, -0.1)); for (const y of [12.6, 16.4]) o.add('s', box(14, 0.3, 0.3), '#6d7276', at(0, y, -0.32));
    group.add(scatter(o.geometry('s'), steel, list, true, 5));
    [12, 14].forEach((c, i) => { const own = list.filter((_, k) => k % 2 === i), g = face(15, 7.5, c, 2); g.translate(0, 14.6, 0.02); if (own.length) group.add(scatter(g, signs, own, false, 3)); }); }

  // Power lines, wherever there is grass: wooden poles with sagging wires between them
  for (const s of [1, -1]) {
    const poles = [], o = new Mesher(), STEP = 118, OUT = X + 25, wires = [], arms = [-3, 0, 3];
    o.add('s', tube([0, -1, 0], [0, 33, 0], 0.55, 0.36, 9), '#5d4a39').add('s', box(8, 0.42, 0.42), '#5d4a39', at(0, 30.6, 0)).add('s', box(5, 0.36, 0.36), '#54432f', at(0, 27.4, 0));
    for (const x of arms) o.add('s', new THREE.CylinderGeometry(0.16, 0.24, 0.8, 7), '#c8d0ce', at(x, 31.2, 0)); // glass
    for (const q of [1, -1]) o.add('s', tube([q * 3, 30.4, 0], [0, 28.2, 0], 0.09, 0.09, 5), '#3a3530');
    o.add('s', new THREE.CylinderGeometry(0.8, 0.8, 2.3, 11), '#8a9094', at(0.95, 24.6, 0)).add('s', box(0.05, 1.1, 0.8), '#e0ddd2', at(0.58, 6.4, 0));
    let last = null;
    for (let d = 60; d < TOTAL - 60; d += STEP) {
      if (!turf(d, s) || !turf(d + 4, s) || !clear(d)) { last = null; continue; }
      const m = frame(d, s * OUT, -0.4); poles.push(m);
      if (last) for (const x of arms) { const a = one.set(x, 31.6, 0).applyMatrix4(last).clone(), b = one.set(x, 31.6, 0).applyMatrix4(m).clone(); for (let i = 0; i < 9; i++) for (const t of [i / 9, (i + 1) / 9]) wires.push(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - 4 * 3.1 * t * (1 - t), a.z + (b.z - a.z) * t); }
      last = m;
    }
    if (poles.length) put(s, o.geometry('s'), things, poles, true, 8, { until: 1100 });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wires, 3));
    (s < 0 ? inside : group).add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#17181a', transparent: true, opacity: 0.8 })));
  }

  // Bushes, tall flowers and stones on the grass
  const twigs = (hues, light, blooms) => { const t = canvasTexture(256, 256, (g, w, h) => {
    for (let i = 0; i < 34; i++) { const a = random(-1.25, 1.25); g.strokeStyle = `hsl(${random(28, 60)} 26% ${random(16, 28)}%)`; g.lineWidth = random(1, 3); g.beginPath(); g.moveTo(w / 2 + random(-14, 14), h); g.quadraticCurveTo(w / 2 + a * 30, h * 0.6, w / 2 + a * w * 0.36, h * random(0.12, 0.6)); g.stroke(); }
    for (let i = 0; i < 520; i++) { const a = random(0, 6.28), r = random() ** 0.55, x = w / 2 + Math.cos(a) * r * w * 0.45, y = h * 0.52 + Math.sin(a) * r * h * 0.44; g.fillStyle = `hsl(${random(...hues)} ${random(24, 44)}% ${random(...light)}%)`; g.save(); g.translate(x, y); g.rotate(random(0, 6.28)); g.beginPath(); g.ellipse(0, 0, random(2, 5), random(6, 13), 0, 0, 6.28); g.fill(); g.restore(); }
    if (blooms) for (let i = 0; i < 70; i++) { g.fillStyle = blooms[random(0, blooms.length) | 0]; const x = random(24, w - 24), y = random(14, h * 0.7); for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.257) * 4, y + Math.sin(k * 1.257) * 4, 3.4, 0, 7); g.fill(); } }
  }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
  const bush = new Mesher();
  for (let i = 0; i < 7; i++) { const g = new THREE.PlaneGeometry(4.6, 3.8).translate(0, 1.55, 0), n = g.attributes.normal, p = g.attributes.position, m = at(random(-0.7, 0.7), 0, random(-0.7, 0.7), random(-0.3, 0.3), i * 0.9, 0); g.applyMatrix4(m); for (let k = 0; k < n.count; k++) one.set(p.getX(k), p.getY(k) + 0.4, p.getZ(k)).normalize().toArray(n.array, k * 3); bush.add('l', g, '#fff'); }
  const leaves = bush.geometry('l'), foliage = t => { const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.35, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.9 }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; return leafy(lit(m, 0.8)); };
  const kinds = [[twigs([62, 96], [16, 34]), 0.8, 1.7], [twigs([48, 74], [22, 40]), 0.6, 1.2], [twigs([70, 100], [20, 36], ['#e9d9ee', '#c56ab0', '#f2c53a', '#ffffff']), 0.45, 0.8]].map(([t, a, b]) => [foliage(t), a, b]);
  for (const s of [1, -1]) kinds.forEach(([m, a, b], i) => {
    const list = [];
    for (let k = 0, n = (phone ? 210 : 480) / (i + 1) * (i === 2 ? 2.4 : 1); k < n; k++) { const d = random(0, TOTAL); if (!turf(d, s) || !clear(d)) continue; const g = frame(d, s * (X + random(4, i === 2 ? 14 : 40)), -0.45, random(0, 6)); list.push(sized(g, random(a, b), random(a, b))); }
    list.sort((p, q) => p.elements[14] - q.elements[14]);
    if (list.length) put(s, leaves, m, list, i < 2, 22, { until: 430 });
  });
  const pebble = new THREE.IcosahedronGeometry(0.5, 1), pp = pebble.attributes.position; for (let i = 0; i < pp.count; i++) { one.fromBufferAttribute(pp, i); one.multiplyScalar(0.8 + 0.4 * Math.abs(Math.sin(one.x * 9 + one.y * 5 + one.z * 7))); pp.setXYZ(i, one.x * 1.2, one.y * 0.6, one.z); } pebble.computeVertexNormals();
  const stone = lit(new THREE.MeshStandardMaterial({ color: '#8c847a', roughness: 0.95 }), 0.7);
  for (const s of [1, -1]) { const list = []; for (let k = 0; k < (phone ? 300 : 700); k++) { const d = random(0, TOTAL); if (turf(d, s) && clear(d)) list.push(sized(frame(d, s * (X + random(1, 26)), -0.4, random(0, 6)), random(0.25, 1.5))); } list.sort((p, q) => p.elements[14] - q.elements[14]); if (list.length) put(s, pebble, stone, list, false, 20, { until: 240 }); }

  // Cabinets, and yellow call boxes
  { const o = new Mesher(); o.add('s', box(3, 0.3, 1.7), '#a8a398', at(0, 0.15, 0)).add('s', box(2.7, 3.9, 1.4), '#7f8b80', at(0, 2.2, 0)).add('s', box(2.8, 0.14, 1.55), '#6d786e', at(0, 4.2, 0)); for (const x of [-0.66, 0.66]) { o.add('s', box(1.26, 3.4, 0.05), '#8a968b', at(x, 2.2, 0.72)); for (let i = 0; i < 5; i++) o.add('s', box(0.8, 0.05, 0.03), '#454d46', at(x, 3.3 - i * 0.14, 0.755)); } o.add('s', box(0.06, 0.4, 0.09), '#26282b', at(0.1, 2.3, 0.77)).add('s', box(0.5, 0.42, 0.02), '#e0a81c', at(-0.66, 1.6, 0.755));
    group.add(scatter(o.geometry('s'), things, run(890, 560, 1, 4.4, -0.3), true, 6, { until: 480 })); }
  { const o = new Mesher(); o.add('s', tube([0, 0, 0], [0, 6.4, 0], 0.16, 0.16, 8), '#8b9094').add('s', box(1.1, 1.7, 0.7), '#e0a81c', at(0, 4.4, 0.2)).add('s', box(0.8, 1.2, 0.04), '#17181a', at(0, 4.4, 0.56)).add('s', box(1.5, 1, 0.08), '#1f4f9a', at(0, 6.6, 0)).add('s', box(1.2, 0.24, 0.02), '#eef2ee', at(0, 6.6, 0.05));
    group.add(scatter(o.geometry('s'), things, run(1310, 960, 1, 1.8, -0.2), true, 5, { until: 480 })); }

  // Rubbish the wind has left along the foot of the barriers
  const litter = { cup: [new THREE.CylinderGeometry(0.17, 0.12, 0.46, 9).rotateZ(1.45).translate(0, 0.15, 0), '#e4ded2'], can: [new THREE.CylinderGeometry(0.12, 0.12, 0.4, 9).rotateZ(Math.PI / 2).translate(0, 0.12, 0), '#a82a22'], paper: [new THREE.PlaneGeometry(0.7, 0.5, 2, 2).rotateX(-Math.PI / 2).translate(0, 0.05, 0), '#d8d4c6'], leaf: [new THREE.CircleGeometry(0.2, 5).scale(1, 0.55, 1).rotateX(-Math.PI / 2).translate(0, 0.045, 0), '#7a5a2a'] };
  { const p = litter.paper[0].attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, 0.04 + 0.1 * Math.abs(Math.sin(i * 2.1))); litter.paper[0].computeVertexNormals(); }
  for (const [name, [g, color]] of Object.entries(litter)) {
    const list = [], n = (name === 'leaf' ? 1500 : 190) * (phone ? 0.5 : 1);
    for (let k = 0; k < n; k++) list.push(sized(frame(random(0, TOTAL), (random() < 0.5 ? -1 : 1) * (31.7 - random() ** 2.5 * 5), 0, random(0, 6)), random(0.7, 1.25)));
    list.sort((p, q) => p.elements[14] - q.elements[14]);
    group.add(scatter(g, lit(new THREE.MeshStandardMaterial({ color, roughness: name === 'can' ? 0.35 : 0.9, metalness: name === 'can' ? 0.5 : 0, side: THREE.DoubleSide }), 0.7), list, false, 24, { until: name === 'leaf' ? 150 : 200 }));
  }
  return { group, inside };
}
