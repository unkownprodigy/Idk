// The traffic you see: seven kinds of vehicle, all drawn with one material so a full road costs
// little. Lights, turning wheels and body movement are done on the graphics card.
import * as THREE from 'three';
import { KINDS } from './traffic.js';
import { place, TOTAL } from './track.js';
import { at, box } from './mesher.js';
import { night, dusk, lit, Glows } from './night.js';

// A surface: red, green, blue, [how much of the paint colour it takes, roughness, metalness, lamp]
const PAINT = [1, 1, 1, 1, 0.34, 0.22, 0], PLASTIC = [0.018, 0.018, 0.02, 0, 0.62, 0, 0], RUBBER = [0.016, 0.016, 0.017, 0, 0.92, 0, 0], GAP = [0.004, 0.004, 0.004, 0, 1, 0, 0];
const GLASS = [0.012, 0.016, 0.018, 0, 0.04, 0.55, 0], CHROME = [0.62, 0.63, 0.65, 0, 0.16, 1, 0], ALLOY = [0.42, 0.43, 0.45, 0, 0.3, 0.9, 0], STEEL = [0.13, 0.13, 0.135, 0, 0.55, 0.6, 0];
const WHITE = [0.72, 0.72, 0.7, 0, 0.42, 0.05, 0], PLATE = [0.7, 0.7, 0.66, 0, 0.5, 0, 0], RED = [0.42, 0.012, 0.012, 0, 0.14, 0, 0], TAPE = [0.55, 0.03, 0.02, 0, 0.3, 0, 0];
const BRAKE = [0.2, 0.004, 0.004, 0, 0.12, 0, 1], LEFT = [0.5, 0.17, 0.01, 0, 0.15, 0, 2], RIGHT = [0.5, 0.17, 0.01, 0, 0.15, 0, 3], HEAD = [0.55, 0.58, 0.62, 0, 0.07, 0.2, 4], TAIL = [0.3, 0.008, 0.008, 0, 0.12, 0, 5], MARK = [0.5, 0.2, 0.02, 0, 0.2, 0, 6], FLASH_RED = [0.4, 0.01, 0.01, 0, 0.1, 0, 7], FLASH_BLUE = [0.01, 0.04, 0.45, 0, 0.1, 0, 8];
const blinker = x => x > 0 ? RIGHT : LEFT;

class Builder {
  constructor() { this.position = []; this.normal = []; this.color = []; this.surf = []; this.axle = []; }
  put(p, n, s, hub) {
    this.position.push(...p); this.normal.push(...n); this.color.push(s[0], s[1], s[2]); this.surf.push(s[3], s[4], s[5], s[6]);
    this.axle.push(...(hub || (s === GLASS ? this.seat || [0, 0, 0] : [0, 0, 0])));
  }
  add(geometry, surface, matrix, hub) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (matrix) g.applyMatrix4(matrix);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) this.put(p.slice(i, i + 3), n.slice(i, i + 3), surface, hub);
    return this;
  }
  // Four-cornered faces [a, b, c, d, surface]: smooth across gentle bends, sharp across hard ones, always facing out from `core`.
  faces(list, core, sharp = 0.72) {
    const key = p => p.map(v => Math.round(v * 500)).join(), met = new Map(), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const made = [];
    for (const [a, b, c, d, s] of list) {
      const u = sub(c, a), v = sub(d, b), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], size = Math.hypot(...n);
      if (size < 1e-6) continue;
      const mid = [0, 1, 2].map(i => (a[i] + b[i] + c[i] + d[i]) / 4), flip = dot(n, sub(mid, core(mid))) < 0 ? -1 : 1, unit = n.map(q => q / size * flip);
      const face = { p: flip > 0 ? [a, b, c, d] : [a, d, c, b], unit, size, s };
      made.push(face);
      for (const p of face.p) { const k = key(p); met.has(k) ? met.get(k).push(face) : met.set(k, [face]); }
    }
    for (const f of made) {
      const normals = f.p.map(p => {
        const n = [0, 0, 0];
        for (const o of met.get(key(p))) if (dot(o.unit, f.unit) > sharp) for (let i = 0; i < 3; i++) n[i] += o.unit[i] * o.size;
        const l = Math.hypot(...n);
        return n.map(q => q / l);
      });
      for (const i of [0, 1, 2, 0, 2, 3]) this.put(f.p[i], normals[i], f.s);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['surf', 4], ['axle', 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], size));
    return g;
  }
}

// Reads a value off a list of [z, a, b, ...] stations.
const read = (list, z) => {
  let i = 0;
  while (i < list.length - 2 && z > list[i + 1][0]) i++;
  const a = list[i], b = list[i + 1], t = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0])));
  return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t);
};
const RISE = [0, 0.05, 0.2, 0.42, 0.6, 0.72, 0.86, 0.95, 1], FAT = [0.9, 0.97, 0.995, 1, 1, 0.99, 0.968, 0.935, 0.87];
const ACROSS = [-1, -0.72, -0.27, 0.27, 0.72, 1], FINE = [-1, -0.97, -0.9, -0.81, -0.72, -0.5, -0.27, -0.09, 0.09, 0.27, 0.5, 0.72, 0.81, 0.9, 0.97, 1];
const column = f => f < -0.72 ? -2 : f < -0.27 ? -1 : f < 0.27 ? 0 : f < 0.72 ? 1 : 2;

// The same stations with a smooth curve through them, instead of straight lines from one to the next.
function curve(list, between = 3) {
  const out = [], slope = list.map((q, i) => { // never overshoots, so flat parts stay flat
    if (!i || i === list.length - 1) { const [a, b] = i ? [list[i - 1], q] : [q, list[1]]; return q.map((v, k) => (b[k] - a[k]) / (b[0] - a[0])); }
    const a = list[i - 1], b = list[i + 1];
    return q.map((v, k) => { const l = (v - a[k]) / (q[0] - a[0]), r = (b[k] - v) / (b[0] - q[0]); return l * r <= 0 ? 0 : 2 * l * r / (l + r); });
  });
  list.forEach((q, i) => {
    out.push(q);
    const n = list[i + 1];
    if (!n || n[0] - q[0] > 9) return;
    for (let j = 1; j <= between; j++) {
      const t = j / (between + 1), w = n[0] - q[0], t2 = t * t, t3 = t2 * t;
      out.push(q.map((v, k) => k ? (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * w * slope[i][k] + (3 * t2 - 2 * t3) * n[k] + (t3 - t2) * w * slope[i + 1][k] : v + w * t));
    }
  });
  return out;
}

// The lower body, bonnet to boot: stations [z, half width, underside, top, crown], with real holes cut
// for the wheels. `skin(part, row, z, across)` says what each patch is made of.
function hull(b, s, near) {
  const { wheels, r, skin } = s, body = near ? curve(s.body) : s.body, hole = r * 1.17, zs = new Set(body.map(q => q[0]));
  for (const z of wheels) for (const k of near ? [1.001, 1, 0.94, 0.8, 0.6, 0.32, 0] : [1.001, 1, 0.75, 0]) { zs.add(z + k * hole); zs.add(z - k * hole); }
  if (near) for (const z of s.cuts || []) zs.add(z);
  const stations = [...zs].filter(z => z >= body[0][0] && z <= body[body.length - 1][0]).sort((a, c) => a - c);
  const cut = [], half = stations.map(z => {
    const [w, low, top, crown] = read(body, z);
    let arch = 0;
    for (const c of wheels) if (Math.abs(z - c) <= hole * 1.0005) arch = r + Math.sqrt(Math.max(0, hole * hole - (z - c) ** 2));
    const y = RISE.map((t, i) => Math.max(low + (top - low) * t, arch ? Math.min(arch + i * 0.02, top - (8 - i) * 0.02) : 0));
    cut.push(RISE.map((t, i) => arch > 0 && y[i] > low + (top - low) * t + 0.001)); // inside a wheel arch
    return [[0, Math.max(low, arch), z], ...RISE.map((_, i) => [w * FAT[i], y[i], z]), [w * 0.45, top + crown * 0.8, z], [0, top + crown, z]];
  });
  const other = p => [-p[0], p[1], p[2]], list = [];
  for (let i = 0; i < half.length - 1; i++) for (let k = 0; k < half[0].length - 1; k++) {
    const [a, c, d, e] = [half[i][k], half[i + 1][k], half[i + 1][k + 1], half[i][k + 1]], z = (a[2] + c[2]) / 2;
    for (const side of [1, -1]) {
      const m = k === 0 || (k < 9 && cut[i][k] && cut[i + 1][k]) ? GAP : skin(k > 9 ? 'top' : 'side', k - 1, z, side, read(body, z));
      list.push(side > 0 ? [a, c, d, e, m] : [other(a), other(c), other(d), other(e), m]);
    }
  }
  for (const [end, h, bulge] of [['front', half[0], -(s.nose ?? 0.35) * (near ? 1.35 : 1)], ['back', half[half.length - 1], (s.tail ?? 0.14) * (near ? 1.5 : 1)]]) {
    const cols = near ? FINE : ACROSS;
    const point = (k, f) => [h[k][0] * f, h[k][1], h[k][2] + bulge * (1 - Math.abs(f) ** 2.6) * (0.72 + 0.28 * Math.sin(Math.min(1, k / 9) * Math.PI))];
    for (let k = 1; k < h.length - 1; k++) for (let c = 0; c < cols.length - 1; c++) list.push([point(k, cols[c]), point(k, cols[c + 1]), point(k + 1, cols[c + 1]), point(k + 1, cols[c]), skin(end, k - 1, h[0][2], column((cols[c] + cols[c + 1]) / 2), null)]);
  }
  b.faces(list, m => [0, Math.min(m[1] + 0.5, 2.2, read(body, m[2])[2] - 0.5), Math.max(body[0][0] + 1.2, Math.min(body[body.length - 1][0] - 1.2, m[2]))]);
  return half;
}

// The glasshouse: base [z, half width, y], roof [z, half width, y] at matching stations, and what is between them.
function cabin(b, s) {
  const list = [], half = s.cab.map(([z, w, y, top, h]) => {
    const p = (x, q) => [x, q, z];
    return [p(w, y), p(w + (top - w) * 0.1, y + (h - y) * 0.1), p(w + (top - w) * 0.9, y + (h - y) * 0.88), p(top, h - (h - y) * 0.045), p(top * 0.95, h), p(top * 0.86, h + 0.04), p(top * 0.45, h + 0.09), p(0, h + 0.1)];
  });
  for (let i = 0; i < half.length - 1; i++) for (let k = 0; k < 7; k++) for (const side of [1, -1]) {
    const q = [half[i][k], half[i + 1][k], half[i + 1][k + 1], half[i][k + 1]].map(p => [p[0] * side, p[1], p[2]]), part = s.panes[i];
    let m = PAINT;
    if (part === 'screen' || part === 'rear') m = k >= 5 ? GLASS : k === 4 ? (part === 'rear' ? PAINT : PLASTIC) : k < 2 ? PLASTIC : PAINT;
    else if (k === 0) m = part === 'solid' ? PAINT : PLASTIC;
    else if (k === 1) m = part === 'pane' ? GLASS : part === 'post' ? PLASTIC : PAINT;
    else if (k > 4 && s.glassRoof && part !== 'solid') m = GLASS;
    list.push([...q, m]);
  }
  const mid = s.cab[Math.floor(s.cab.length / 2)];
  b.faces(list, m => [0, Math.min(m[1], (mid[2] + mid[4]) / 2), Math.max(s.cab[1][0], Math.min(s.cab[s.cab.length - 2][0], m[2]))], 0.8);
}

function wheel(b, x, z, r, near, style = 0) {
  const side = Math.sign(x), hub = [r, z, 1], w = r * 0.36, turn = side > 0 ? -Math.PI / 2 : Math.PI / 2, spot = at(x, r, z, 0, 0, turn); // the outside is the lathe's top
  const n = near ? 26 : 12, rim = r * 0.68, lathe = p => new THREE.LatheGeometry(p.map(([a, c]) => new THREE.Vector2(a, c)), n);
  b.add(lathe([[rim * 0.6, -w], [r * 0.93, -w], [r, -w * 0.75], [r, w * 0.75], [r * 0.95, w * 0.97], [rim, w]]), RUBBER, spot, hub);
  b.add(lathe([[rim, w], [rim * 0.95, w * 0.98], [rim * 0.9, w * 0.45], [0.001, w * (style ? 0.1 : 0.3)]]), style === 2 ? WHITE : near ? STEEL : ALLOY, spot, hub);
  if (!near) return;
  if (style) { // steel wheel: a dish, a hub and its nuts
    b.add(new THREE.CylinderGeometry(rim * 0.32, rim * 0.42, w * 0.7, 14).translate(0, w * 0.45, 0), style === 2 ? CHROME : STEEL, spot, hub);
    for (let i = 0; i < 8; i++) b.add(new THREE.CylinderGeometry(rim * 0.05, rim * 0.05, w * 0.2, 5).translate(Math.cos(i * 0.785) * rim * 0.58, w * 0.35, Math.sin(i * 0.785) * rim * 0.58), CHROME, spot, hub);
    return;
  }
  for (let i = 0; i < 5; i++) for (const s of [0.13, -0.13]) b.add(new THREE.BoxGeometry(rim * 0.8, w * 0.22, rim * 0.13).rotateZ(-0.08).translate(rim * 0.52, w * 0.72, rim * s).rotateY(i * 1.2566), ALLOY, spot, hub);
  b.add(new THREE.CylinderGeometry(rim * 0.2, rim * 0.24, w * 0.3, 12).translate(0, w * 0.72, 0), ALLOY, spot, hub);
  // The brake disc behind the spokes, the nuts, and a cap in the middle
  b.add(new THREE.CylinderGeometry(rim * 0.7, rim * 0.7, w * 0.05, 22).translate(0, w * 0.42, 0), CHROME, spot, hub);
  for (let i = 0; i < 5; i++) b.add(new THREE.CylinderGeometry(rim * 0.035, rim * 0.035, w * 0.1, 6).translate(Math.cos(i * 1.2566 + 0.63) * rim * 0.14, w * 0.88, Math.sin(i * 1.2566 + 0.63) * rim * 0.14), STEEL, spot, hub);
  b.add(new THREE.CylinderGeometry(rim * 0.07, rim * 0.08, w * 0.08, 10).translate(0, w * 0.9, 0), PLASTIC, spot, hub);
}

// Thin dark line down the side of the body: the edge of a door.
function seam(b, body, z, from = 1, to = 8) {
  const [w, low, top] = read(body, z), p = (i, dz) => [w * FAT[i] + 0.012, low + (top - low) * RISE[i], z + dz];
  for (const s of [1, -1]) { const list = []; for (let i = from; i < to; i++) list.push([...[p(i, -0.02), p(i, 0.02), p(i + 1, 0.02), p(i + 1, -0.02)].map(q => [q[0] * s, q[1], q[2]]), GAP]); b.faces(list, m => [0, m[1], m[2]]); }
}
const block = (b, w, h, l, x, y, z, m, rx = 0, ry = 0, rz = 0) => b.add(box(w, h, l), m, at(x, y, z, rx, ry, rz));
const rod = (b, r, l, x, y, z, m, rx = 0, rz = 0, n = 10) => b.add(new THREE.CylinderGeometry(r, r, l, n), m, at(x, y, z, rx, 0, rz));
// A box with softened edges, for cargo bodies: stations along z.
function crate(b, w, y0, y1, z0, z1, soft, m, ends = m) {
  const ring = [[w, y0], [w, y1 - soft], [w - soft * 0.3, y1 - soft * 0.3], [w - soft, y1], [0, y1 + 0.03]], list = [];
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) list.push([[s * ring[i][0], ring[i][1], z0], [s * ring[i][0], ring[i][1], z1], [s * ring[i + 1][0], ring[i + 1][1], z1], [s * ring[i + 1][0], ring[i + 1][1], z0], m]);
  for (const z of [z0, z1]) for (const s of [1, -1]) for (let i = 0; i < 4; i++) list.push([[0, ring[i][1], z], [s * ring[i][0], ring[i][1], z], [s * ring[i + 1][0], ring[i + 1][1], z], [0, ring[i + 1][1], z], ends]);
  list.push([[-w, y0, z0], [w, y0, z0], [w, y0, z1], [-w, y0, z1], GAP]);
  b.faces(list, q => [0, (y0 + y1) / 2, Math.max(z0 + w, Math.min(z1 - w, q[2]))], 0.8);
}

// Where the lamps, grille, bumpers and number plate are on a car's skin.
const carSkin = o => (part, row, z, across) => {
  if (part === 'front') {
    if (Math.abs(across) === 2) return row >= 5 && row <= 6 ? HEAD : row === 2 ? PLASTIC : PAINT;
    if (row <= 2) return row === 0 ? PLASTIC : row === 1 ? GAP : o.clad ? PLASTIC : PAINT;
    if (row === 3) return across === 0 ? PLATE : GAP;
    return row <= (o.grille ?? 5) ? (o.shiny && row === 5 ? CHROME : GAP) : PAINT;
  }
  if (part === 'back') {
    if (row <= 1) return PLASTIC;
    if (Math.abs(across) === 2) return row === 4 ? blinker(across) : row >= 5 && row <= (o.lamps ?? 6) ? BRAKE : PAINT;
    if (across === 0 && (row === 4 || (o.plateLow && row === 3))) return PLATE;
    if (row === 5 && o.bar) return TAIL;
    return PAINT;
  }
  if (part === 'side') {
    if (z < o.front && row >= 5 && row <= 6) return row === 5 && z > o.front - 0.3 ? blinker(across) : HEAD;
    if (z > o.back && row >= 5 && row <= (o.lamps ?? 6)) return BRAKE;
    if (row <= (o.clad ? 1 : 0)) return PLASTIC;
  }
  if (part === 'top' && o.bed && z > o.bed[0] && z < o.bed[1]) return PLASTIC;
  return PAINT;
};

// The lines and small parts that make a car look built: the bonnet's edges, lips round the arches, a sill, fog lamps, a fuel flap and an aerial.
function panels(b, s, o) {
  const body = curve(s.body), front = s.body[0], cab = s.cab[0][0], wide = q => q * 0.81;
  const over = (z, dx) => { const [w, , top, crown] = read(body, z); return [wide(w) + dx, top + crown * 0.8 * (0.87 - 0.81) / 0.42 + 0.014, z]; };
  for (const x of [1, -1]) {
    const line = [], from = front[0] + 0.55, n = 14;
    for (let i = 0; i < n; i++) { const z = from + (cab - 0.1 - from) * i / n, y = from + (cab - 0.1 - from) * (i + 1) / n; line.push([...[over(z, -0.02), over(z, 0.02), over(y, 0.02), over(y, -0.02)].map(q => [q[0] * x, q[1], q[2]]), GAP]); }
    b.faces(line, q => [q[0], q[1] - 1, q[2]]);
    for (const z of s.wheels) { const [w] = read(body, z); b.add(new THREE.TorusGeometry(s.r * 1.17, 0.055, 6, 22, Math.PI).rotateY(Math.PI / 2), o.chrome || o.big ? PLASTIC : PAINT, at(x * w * 0.985, s.r, z)); }
    if (s.wheels.length > 1) { const [w, low] = read(body, 0); block(b, 0.1, 0.16, s.wheels[1] - s.wheels[0] - s.r * 2.6, x * w * 0.95, low + 0.06, (s.wheels[0] + s.wheels[1]) / 2, PLASTIC); }
    b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 14).rotateX(Math.PI / 2), HEAD, at(x * front[1] * 0.66, front[2] + 0.3, front[0] - (s.nose ?? 0.35) * 0.95)); // fog lamps
    b.add(new THREE.TorusGeometry(0.14, 0.035, 6, 14), PLASTIC, at(x * front[1] * 0.66, front[2] + 0.3, front[0] - (s.nose ?? 0.35) * 0.97));
    { const z = s.wheels[0] + s.r * 1.17 + 0.32, [w, low, top] = read(body, z); block(b, 0.04, 0.09, 0.26, x * w * 1.0, low + (top - low) * 0.62, z, MARK); } // a side marker
  }
  if (s.wheels.length > 1) { const z = s.wheels[1] + 0.2, [w, low, top] = read(body, z); b.add(new THREE.TorusGeometry(0.24, 0.014, 4, 18).rotateY(Math.PI / 2), GAP, at(w * 0.992 + 0.012, low + (top - low) * 0.8, z)); }
  const roof = s.cab.at(-2); if (!o.big) b.add(new THREE.ConeGeometry(0.13, 0.42, 8).scale(0.4, 1, 1.6).rotateX(0.5), PLASTIC, at(0, roof[4] + 0.2, roof[0] - 0.35));
}

function trim(b, s, o) { // mirrors, handles, door edges, wipers and exhaust
  const [w] = read(s.body, o.mirror);
  for (const z of o.doors) seam(b, s.body, z);
  if (o.tailgate) for (const x of [1, -1]) block(b, 0.03, 0.03, 0.03, x, 2, s.body.at(-1)[0], GAP);
  for (const x of [1, -1]) {
    for (const z of o.handles) { const [hw, low, top] = read(s.body, z); block(b, 0.07, 0.09, 0.5, x * (hw * 0.985 + 0.03), low + (top - low) * 0.79, z, o.chrome ? CHROME : PAINT); }
    b.add(new THREE.SphereGeometry(1, 10, 7).scale(o.big ? 0.3 : 0.27, o.big ? 0.36 : 0.22, 0.2), o.big ? PLASTIC : PAINT, at(x * (w + 0.22), o.mirrorY, o.mirror));
    b.add(new THREE.CircleGeometry(1, 10).scale(o.big ? 0.24 : 0.21, o.big ? 0.29 : 0.16, 1), CHROME, at(x * (w + 0.22), o.mirrorY, o.mirror + 0.2));
    block(b, 0.3, 0.07, 0.1, x * (w * 0.97), o.mirrorY - 0.12, o.mirror, PLASTIC);
    block(b, 1.7, 0.03, 0.05, x * 0.8 + 0.3, o.wiper[1], o.wiper[0], GAP, 0, 0, x * 0.03);
  }
  { // the edge of the boot or tailgate, a frame round each number plate, a badge, and a bright line under the windows
    const end = s.body.at(-1), front = s.body[0], back = z => z + (s.tail ?? 0.14) * 1.45;
    const top = end[3] - 0.12, low = end[2] + (end[3] - end[2]) * 0.4, wide = end[1] * 0.66, z = back(end[0]) * 1 - 0.02;
    if (!o.big) {
      for (const x of [1, -1]) block(b, 0.035, top - low, 0.05, x * wide, (top + low) / 2, z - 0.06, GAP);
      block(b, wide * 2, 0.035, 0.05, 0, low, z, GAP);
      b.add(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 16).rotateX(Math.PI / 2), CHROME, at(0, end[2] + (end[3] - end[2]) * 0.86, z + 0.03));
      for (const x of [1, -1]) rod(b, 0.03, s.cab.at(-2)[0] - s.cab[1][0], x * (read(s.cab, 1)[0] + 0.05), read(s.cab, 1)[1] + 0.03, (s.cab.at(-2)[0] + s.cab[1][0]) / 2, o.chrome ? CHROME : PLASTIC, Math.PI / 2, 0, 5);
    }
    b.add(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 16).rotateX(Math.PI / 2), CHROME, at(0, front[2] + (front[3] - front[2]) * 0.8, front[0] - (s.nose ?? 0.35) * 1.36));
    block(b, front[1] * 1.5, 0.07, 0.22, 0, front[2] + 0.05, front[0] - (s.nose ?? 0.35), PLASTIC); // splitter
  }
  panels(b, s, o);
  for (const x of o.pipes || []) rod(b, 0.13, 0.6, x, s.body[0][2] + 0.12, s.body.at(-1)[0] - 0.12, CHROME, Math.PI / 2);
}

const MODELS = {
  sedan(b, near, livery = s => s) {
    const s = { r: 1, wheels: [-4.5, 4.2], nose: 0.42, tail: 0.2, skin: livery(carSkin({ front: -6.35, back: 6.35 })), cuts: [-6.35, 6.35, -2.35, 4],
      body: [[-7.1, 2.25, 0.72, 1.98, 0.06], [-6.75, 2.6, 0.58, 2.22, 0.12], [-6, 2.74, 0.52, 2.44, 0.16], [-4.4, 2.78, 0.5, 2.68, 0.16], [-2.9, 2.78, 0.5, 2.86, 0.1], [0, 2.76, 0.5, 2.96, 0.04], [3.2, 2.78, 0.5, 3.06, 0.06], [5.2, 2.76, 0.54, 3.12, 0.1], [6.5, 2.66, 0.66, 3.1, 0.06], [7.05, 2.46, 0.8, 2.98, 0.02]],
      cab: [[-3.1, 2.36, 2.84, 2.2, 2.88], [-0.75, 2.42, 2.92, 1.86, 4.18], [-0.45, 2.42, 2.93, 1.86, 4.24], [1.15, 2.42, 2.97, 1.88, 4.3], [1.4, 2.42, 2.97, 1.88, 4.3], [2.9, 2.4, 3.02, 1.84, 4.18], [3.3, 2.4, 3.03, 1.82, 4.12], [5.5, 2.25, 3.1, 2.0, 3.16]], panes: ['screen', 'post', 'pane', 'post', 'pane', 'solid', 'rear'] };
    hull(b, s, near); cabin(b, s);
    if (near) trim(b, s, { doors: [-2.35, 1.28, 4.0], handles: [0.7, 3.3], mirror: -1.9, mirrorY: 3.12, wiper: [-2.85, 2.98], pipes: [-1.6, 1.6] });
    return s;
  },
  cop(b, near) { // the same car with white doors, a bar of lights on the roof and one to push with in front
    const s = MODELS.sedan(b, near, skin => (part, row, z, across) => { const m = skin(part, row, z, across); return m === PAINT && part === 'side' && z > -2.35 && z < 4 ? WHITE : m; });
    block(b, 3.1, 0.1, 0.5, 0, 4.32, 0.5, PLASTIC);
    for (const x of [1, -1]) for (const k of near ? [0.28, 0.72, 1.16] : [0.72]) block(b, near ? 0.4 : 1.3, 0.27, 0.62, x * k, 4.5, 0.5, x > 0 ? FLASH_BLUE : FLASH_RED);
    block(b, 0.16, 0.24, 0.5, 0, 4.48, 0.5, CHROME);
    for (const x of [1, -1]) block(b, 0.16, 1.5, 0.2, x * 0.75, 1.55, -7.72, PLASTIC);
    for (const y of [1.0, 1.6, 2.2]) block(b, y > 2 ? 1.7 : 3.4, 0.14, 0.14, 0, y, -7.76, PLASTIC);
    if (near) { // the word on its doors, a dot at a time
      const LETTERS = ['111101111100100', '111101101101111', '100100100100111', '010010010010010', '111100100100111', '111100111100111'];
      LETTERS.forEach((l, i) => [...l].forEach((on, k) => { if (+on) for (const x of [1, -1]) block(b, 0.03, 0.17, 0.16, x * 2.79, 2.35 - (k / 3 | 0) * 0.165, 0.82 + (x > 0 ? -1 : 1) * ((i - 2.5) * 0.66 + (k % 3 - 1) * 0.155), GAP); }));
    }
    return s;
  },
  hatch(b, near) {
    const s = { r: 0.98, wheels: [-4.1, 3.9], nose: 0.45, tail: 0.15, skin: carSkin({ front: -5.45, back: 5.55, lamps: 7, plateLow: true }), cuts: [-5.45, 5.55],
      body: [[-6.2, 2.2, 0.74, 2.1, 0.06], [-5.85, 2.5, 0.6, 2.36, 0.12], [-5.1, 2.64, 0.54, 2.6, 0.16], [-3.7, 2.68, 0.52, 2.82, 0.14], [-2.6, 2.68, 0.52, 2.94, 0.08], [0, 2.66, 0.52, 3.02, 0.04], [3, 2.68, 0.52, 3.12, 0.04], [5.4, 2.6, 0.6, 3.2, 0.04], [6.15, 2.42, 0.78, 3.16, 0.02]],
      cab: [[-2.9, 2.28, 2.92, 2.14, 2.96], [-0.75, 2.34, 3, 1.84, 4.34], [-0.45, 2.34, 3, 1.84, 4.42], [1.0, 2.34, 3.04, 1.86, 4.52], [1.25, 2.34, 3.04, 1.86, 4.52], [3.1, 2.32, 3.1, 1.82, 4.44], [5.0, 2.28, 3.16, 1.76, 4.28], [6.0, 2.2, 3.18, 1.98, 3.24]], panes: ['screen', 'post', 'pane', 'post', 'pane', 'solid', 'rear'] };
    hull(b, s, near); cabin(b, s);
    block(b, 3.3, 0.09, 0.7, 0, 4.34, 5.1, PAINT, 0.12);
    if (near) trim(b, s, { doors: [-2.1, 1.12, 3.7], handles: [0.55, 3.0], mirror: -1.75, mirrorY: 3.2, wiper: [-2.65, 3.06], pipes: [1.5] });
    return s;
  },
  suv(b, near) {
    const s = { r: 1.12, wheels: [-4.5, 4.2], nose: 0.3, tail: 0.12, skin: carSkin({ front: -6.35, back: 6.4, clad: true, grille: 6, shiny: true, lamps: 7 }), cuts: [-6.35, 6.4],
      body: [[-7, 2.5, 0.95, 2.72, 0.06], [-6.65, 2.75, 0.82, 2.96, 0.12], [-5.8, 2.87, 0.78, 3.14, 0.14], [-4.4, 2.9, 0.76, 3.28, 0.13], [-3, 2.9, 0.76, 3.38, 0.08], [0, 2.88, 0.76, 3.46, 0.03], [3.5, 2.9, 0.76, 3.54, 0.03], [6, 2.84, 0.84, 3.58, 0.03], [6.98, 2.68, 1.0, 3.54, 0.02]],
      cab: [[-3.1, 2.48, 3.36, 2.34, 3.4], [-1.25, 2.54, 3.42, 2.06, 4.98], [-0.95, 2.54, 3.43, 2.06, 5.08], [0.95, 2.54, 3.47, 2.08, 5.2], [1.2, 2.54, 3.47, 2.08, 5.2], [3.5, 2.54, 3.52, 2.06, 5.14], [3.8, 2.54, 3.53, 2.06, 5.12], [5.7, 2.5, 3.56, 2.0, 5.02], [6.05, 2.48, 3.57, 1.98, 4.94], [6.85, 2.42, 3.58, 2.16, 3.66]], panes: ['screen', 'post', 'pane', 'post', 'pane', 'post', 'pane', 'solid', 'rear'] };
    hull(b, s, near); cabin(b, s);
    for (const x of [1, -1]) { rod(b, 0.055, 5.6, x * 1.82, 5.4, 2.3, CHROME, Math.PI / 2, 0, 6); for (const z of [-0.4, 2.3, 5]) block(b, 0.07, 0.24, 0.24, x * 1.82, 5.28, z, PLASTIC); }
    if (near) trim(b, s, { doors: [-2.35, 1.08, 3.9], handles: [0.5, 3.2], mirror: -2.0, mirrorY: 3.72, wiper: [-2.85, 3.5], chrome: true, pipes: [-1.7, 1.7] });
    return s;
  },
  pickup(b, near) {
    const s = { r: 1.2, wheels: [-5.7, 5.3], nose: 0.22, tail: 0.06, skin: carSkin({ front: -7.95, back: 8.1, grille: 6, shiny: true, lamps: 7, bed: [2.4, 8.2] }), cuts: [-7.95, 8.1, 2.4, 8.2, 2.05],
      body: [[-8.6, 2.6, 1.15, 3.22, 0.05], [-8.3, 2.82, 1.02, 3.42, 0.1], [-7.4, 2.92, 0.98, 3.6, 0.14], [-5.6, 2.94, 0.96, 3.72, 0.13], [-4.2, 2.94, 0.96, 3.8, 0.08], [0, 2.92, 0.96, 3.84, 0.02], [2.05, 2.92, 0.96, 3.86, 0.02], [2.4, 2.92, 0.96, 3.88, -0.1], [8.2, 2.9, 1.1, 3.94, -0.1], [8.6, 2.82, 1.2, 3.92, 0]],
      cab: [[-4.2, 2.5, 3.8, 2.36, 3.86], [-2.5, 2.56, 3.82, 2.1, 5.42], [-2.2, 2.56, 3.82, 2.1, 5.54], [-0.5, 2.56, 3.83, 2.12, 5.68], [-0.25, 2.56, 3.83, 2.12, 5.68], [1.3, 2.54, 3.84, 2.1, 5.62], [1.75, 2.54, 3.85, 2.08, 5.52], [2.2, 2.5, 3.86, 2.16, 3.98]], panes: ['screen', 'post', 'pane', 'post', 'pane', 'solid', 'rear'] };
    hull(b, s, near); cabin(b, s);
    block(b, 5.5, 0.5, 0.34, 0, 1.5, 8.7, CHROME).add(box(5.4, 0.42, 0.3), CHROME, at(0, 1.42, -8.78));
    if (near) trim(b, s, { doors: [-3.4, -0.38, 1.9, 2.2], handles: [-0.9, 1.35], mirror: -3.1, mirrorY: 4.16, wiper: [-3.95, 3.92], big: true, pipes: [2] });
    return s;
  },
  van(b, near) {
    const base = carSkin({ front: -8.1, back: 99, grille: 5, clad: true, plateLow: true });
    const s = { r: 1.06, wheels: [-6.3, 5.2], nose: 0.4, tail: 0.04, cuts: [-8.1], skin: (part, row, z, x) => part === 'back' ? (row <= 1 ? PLASTIC : Math.abs(x) === 2 ? (row === 5 ? blinker(x) : row >= 6 ? BRAKE : PAINT) : x === 0 && row === 3 ? PLATE : PAINT) : base(part, row, z, x),
      body: [[-8.8, 2.4, 0.95, 2.7, 0.08], [-8.4, 2.7, 0.82, 3.04, 0.16], [-7.4, 2.88, 0.76, 3.46, 0.2], [-6, 2.92, 0.74, 3.86, 0.14], [-5.4, 2.94, 0.74, 3.98, 0.04], [8.4, 2.94, 0.8, 4.0, 0], [8.85, 2.9, 0.9, 4.0, 0]],
      cab: [[-6.2, 2.56, 3.86, 2.4, 3.94], [-3.9, 2.78, 3.96, 2.4, 6.9], [-3.5, 2.82, 3.98, 2.44, 7.3], [-2.1, 2.84, 3.98, 2.48, 7.66], [-1.8, 2.84, 3.98, 2.48, 7.7], [8.3, 2.84, 4, 2.5, 7.72], [8.8, 2.8, 4, 2.42, 7.56]], panes: ['screen', 'pane', 'pane', 'solid', 'solid', 'solid'] };
    hull(b, s, near); cabin(b, s);
    b.faces([[[-2.8, 3.95, 8.8], [2.8, 3.95, 8.8], [2.4, 7.5, 8.8], [-2.4, 7.5, 8.8], PAINT]], () => [0, 5, 0]);
    for (const x of [1, -1]) { block(b, 1.7, 1.5, 0.05, x * 1.2, 5.6, 8.82, GLASS, 0, 0, x * 0.05); block(b, 0.5, 0.1, 0.06, x * 0.5, 7.5, 8.8, TAIL); }
    block(b, 0.04, 6.4, 0.05, 0, 4.2, 8.86, GAP);
    if (near) {
      trim(b, s, { doors: [-4.6, -1.75, 2.6], handles: [-2.3, -1.2], mirror: -4.6, mirrorY: 4.6, wiper: [-6, 4.1], big: true });
      for (const x of [1, -1]) { block(b, 0.03, 3.4, 0.04, x * 2.72, 5.6, -1.75, GAP, 0, 0, x * 0.095); block(b, 0.03, 3.4, 0.04, x * 2.72, 5.6, 2.6, GAP, 0, 0, x * 0.095); block(b, 0.05, 0.08, 6, x * 2.92, 3.7, 5.4, GAP); }
    }
    return s;
  },
  box(b, near) {
    const base = carSkin({ front: -11.5, back: 99, grille: 6, clad: true });
    const s = { r: 1.35, wheels: [-9], nose: 0.3, tail: 0, cuts: [-11.5], skin: base,
      body: [[-12.3, 2.5, 1.25, 3.4, 0.08], [-11.9, 2.85, 1.1, 3.8, 0.16], [-10.8, 3.0, 1.05, 4.2, 0.16], [-9.6, 3.05, 1.05, 4.6, 0.1], [-9.2, 3.05, 1.05, 4.7, 0.04], [-5.4, 3.05, 1.1, 4.75, 0]],
      cab: [[-10.2, 2.7, 4.5, 2.55, 4.6], [-8.4, 2.86, 4.7, 2.42, 7.3], [-8.0, 2.88, 4.72, 2.44, 7.6], [-6.4, 2.88, 4.74, 2.46, 7.8], [-5.5, 2.88, 4.74, 2.44, 7.76]], panes: ['screen', 'pane', 'pane', 'solid'] };
    hull(b, s, near); cabin(b, s);
    crate(b, 3.55, 2.75, 10.3, -5.1, 12.3, 0.14, WHITE);
    for (const x of [1, -1]) {
      block(b, 0.35, 0.6, 17.5, x * 1.1, 2.3, 3.4, STEEL);
      for (const i of [0, 1]) wheel(b, x * (2.85 - i * 1.05), 6.4, 1.35, near && !i, 1);
      wheel(b, x * 2.6, -9, 1.35, near, 1);
      block(b, 1.7, 1.7, 0.06, x * 2.3, 1.5, 8.1, RUBBER);
      block(b, 0.7, 0.45, 0.1, x * 2.9, 2.4, 12.34, BRAKE); block(b, 0.35, 0.45, 0.1, x * 2.3, 2.4, 12.34, blinker(x));
      block(b, 0.16, 7.4, 0.1, x * 3.42, 6.5, 12.32, STEEL);
      for (const y of [10.05]) block(b, 0.4, 0.14, 0.08, x * 2.9, y, 12.34, TAIL);
      block(b, 0.1, 1.5, 0.35, x * 3.5, 5.5, -9, PLASTIC); block(b, 0.6, 0.08, 0.08, x * 3.2, 6.1, -9, PLASTIC); block(b, 0.6, 0.08, 0.08, x * 3.2, 4.9, -9, PLASTIC);
      block(b, 0.05, 0.1, 17.2, x * 3.57, 2.9, 3.6, STEEL);
      block(b, 0.1, 0.12, 0.4, x * 3.58, 10, -4.8, MARK);
    }
    for (let y = 3.7; y < 9.9; y += 1.05) block(b, 6.5, 0.05, 0.06, 0, y, 12.31, GAP);
    block(b, 1.1, 0.12, 0.1, 0, 3.1, 12.36, CHROME); block(b, 6.4, 0.3, 0.3, 0, 1.75, 12.3, STEEL); block(b, 1.5, 0.5, 0.05, -0.2, 2.35, 12.35, PLATE);
    if (near) trim(b, s, { doors: [-8.5, -5.9], handles: [-6.5], mirror: -9, mirrorY: 4.95, wiper: [-9.9, 4.78], big: true });
    return { ...s, wheels: [], own: true };
  },
  semi(b, near) { // the tractor, its middle halfway along it
    const base = carSkin({ front: -9.7, back: 99, grille: 7, shiny: true, clad: true });
    const s = { r: 1.5, wheels: [-7.1], nose: 0.3, tail: 0, cuts: [-9.7], skin: base,
      body: [[-10.4, 2.7, 1.2, 4.3, 0.12], [-10, 3.1, 1.05, 4.8, 0.2], [-8.8, 3.4, 1.0, 5.3, 0.3], [-6, 3.5, 1.0, 5.9, 0.3], [-4.2, 3.55, 1.0, 6.2, 0.1], [-3.8, 3.55, 1.0, 6.3, 0], [2.4, 3.55, 1.2, 6.3, 0]],
      cab: [[-4.6, 3.0, 6.1, 2.8, 6.2], [-3.4, 3.3, 6.2, 2.9, 8.9], [-3.0, 3.35, 6.25, 3.0, 9.3], [-1.5, 3.4, 6.3, 3.1, 10], [-1.2, 3.4, 6.3, 3.1, 10.2], [0.8, 3.45, 6.3, 3.2, 11.9], [2.4, 3.45, 6.3, 3.3, 12.2]], panes: ['screen', 'pane', 'pane', 'solid', 'solid', 'solid'] };
    hull(b, s, near); cabin(b, s);
    b.faces([[[-3.4, 1.4, 2.4], [3.4, 1.4, 2.4], [3.3, 12, 2.4], [-3.3, 12, 2.4], PLASTIC]], () => [0, 5, 0]);
    for (const x of [1, -1]) {
      wheel(b, x * 3.05, -7.1, 1.5, near, 2);
      for (const z of [4.3, 7.9]) for (const i of [0, 1]) wheel(b, x * (3.15 - i * 1.15), z, 1.5, near && !i, 2);
      block(b, 0.4, 0.8, 12, x * 1.2, 2.9, 4.4, STEEL);
      rod(b, 0.95, 4.2, x * 3.1, 2.1, -1.4, CHROME, Math.PI / 2, 0, near ? 20 : 10);
      rod(b, 0.24, 8.6, x * 3.35, 8.2, 2.75, CHROME); 
      block(b, 1.9, 1.5, 0.06, x * 2.6, 1.6, 9.8, RUBBER);
      block(b, 0.12, 2.1, 0.45, x * 4.0, 7.3, -3.3, CHROME); block(b, 0.7, 0.08, 0.08, x * 3.65, 8.2, -3.3, CHROME); block(b, 0.7, 0.08, 0.08, x * 3.65, 6.4, -3.3, CHROME);
      block(b, 0.5, 0.35, 0.1, x * 1.6, 2.5, 10.2, BRAKE);
    }
    for (const x of [-1.8, -0.9, 0, 0.9, 1.8]) block(b, 0.35, 0.16, 0.2, x, 9.5, -2.9, MARK, 0.4);
    block(b, 6.2, 0.7, 0.3, 0, 1.4, -10.62, CHROME); block(b, 4, 0.3, 2.6, 0, 3.5, 6, GAP);
    if (near) trim(b, s, { doors: [-3.7, -1.4, 1.9], handles: [-1.9], mirror: -8.6, mirrorY: 5.6, wiper: [-4.3, 6.35], big: true });
    return { ...s, wheels: [], own: true };
  },
  trailer(b, near) { // its middle halfway along it; the kingpin is near the front
    crate(b, 3.75, 3.7, 12.3, -22, 22, 0.12, WHITE, WHITE);
    for (const x of [1, -1]) {
      block(b, 0.07, 0.35, 43.8, x * 3.77, 3.85, 0, ALLOY); block(b, 0.07, 0.2, 43.8, x * 3.76, 12.1, 0, ALLOY);
      for (let z = -20; z < 21; z += near ? 3 : 6) { block(b, 0.03, 0.16, 0.7, x * 3.81, 3.85, z, TAPE); }
      if (near) for (let z = -21; z < 22; z += 1.45) block(b, 0.03, 7.9, 0.09, x * 3.765, 8, z, WHITE);
      block(b, 0.1, 1.9, 19, x * 3.5, 2.55, -2.5, WHITE); // side skirt
      for (const z of [13, 16.8]) for (const i of [0, 1]) wheel(b, x * (3.2 - i * 1.15), z, 1.5, near && !i, 2);
      block(b, 1.9, 1.7, 0.06, x * 2.6, 1.7, 18.9, RUBBER);
      block(b, 0.3, 2.8, 0.3, x * 2.2, 2.2, -13.5, STEEL);
      block(b, 0.55, 0.4, 0.1, x * 3.1, 3.3, 22.06, BRAKE); block(b, 0.55, 0.4, 0.1, x * 2.4, 3.3, 22.06, blinker(x));
      block(b, 0.35, 0.14, 0.08, x * 3.2, 12.1, 22.05, TAIL); block(b, 0.08, 0.16, 0.4, x * 3.8, 12, -21.5, MARK); block(b, 0.08, 0.16, 0.4, x * 3.82, 3.5, 0, MARK);
      for (const k of [0.8, 2.6]) { rod(b, 0.07, 8.2, x * k, 7.9, 22.12, STEEL, 0, 0, 6); block(b, 0.6, 0.12, 0.12, x * (k + 0.25), 5.4, 22.16, STEEL); }
      for (const y of [4.8, 7, 9.2, 11.4]) block(b, 0.35, 0.3, 0.12, x * 3.6, y, 22.05, STEEL);
      block(b, 0.2, 2.1, 0.2, x * 1.7, 2.5, 21.6, STEEL);
    }
    for (const x of [-0.35, 0, 0.35]) block(b, 0.25, 0.12, 0.08, x, 12.12, 22.05, TAIL);
    block(b, 0.05, 8.3, 0.06, 0, 8, 22.03, GAP);
    for (let x = -3.2; x < 3.3; x += 0.8) block(b, 0.4, 0.16, 0.05, x, 1.6, 21.8, x * 10 % 16 ? TAPE : WHITE);
    block(b, 7, 0.32, 0.25, 0, 1.6, 21.62, STEEL); block(b, 1.4, 0.45, 0.05, 0, 3.2, 22.05, PLATE); block(b, 7.3, 0.5, 0.2, 0, 3.35, 21.9, STEEL);
    return { r: 1.5, wheels: [], own: true };
  },
};
// Where the driver sits, for the look through the windows: how far back, and how high the roof is.
const SEATS = { sedan: [0.6, 4.3], cop: [0.6, 4.3], hatch: [0.5, 4.52], suv: [0.5, 5.2], pickup: [-0.95, 5.68], van: [-2.7, 7.1], box: [-7.2, 7.3], semi: [-2.1, 9.3] };
export function model(kind, near) {
  const b = new Builder();
  b.seat = SEATS[kind] && [...SEATS[kind], 0];
  const s = MODELS[kind](b, near);
  for (const z of s.wheels) for (const x of [1, -1]) wheel(b, x * (read(s.body, z)[0] - s.r * 0.37 - 0.05), z, s.r, near, kind === 'van' ? 1 : 0);
  return b.geometry();
}

let material;
export const carPaint = () => material ||= paintwork(); // one for every car there is
const paintwork = () => {
  material = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.25 });
  material.onBeforeCompile = s => {
    s.uniforms.dusk_ = dusk;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 surf; attribute vec3 axle; attribute vec3 paint; attribute vec4 lamps; attribute vec4 motion;
      varying vec4 vSurf; varying vec4 vLamps; varying vec4 vPaint; varying float vHigh; varying vec3 vBody; varying vec3 vFacing; varying vec3 vFrom; varying vec2 vSeat;
      vec3 roll(vec3 p){ float c=cos(motion.x), s=sin(motion.x); return vec3(p.x, p.y*c-p.z*s, p.y*s+p.z*c); }`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif(axle.z>.5) objectNormal=roll(objectNormal);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      if(axle.z>.5) transformed=roll(transformed-vec3(0.,axle.xy))+vec3(0.,axle.xy);
      else transformed.y+=motion.y*transformed.z+motion.z*transformed.x;
      vSurf=surf; vLamps=lamps; vPaint=vec4(paint,motion.w); vHigh=transformed.y; vBody=position; vFacing=normal; vSeat=axle.xy;
      vFrom=(cameraPosition-instanceMatrix[3].xyz)*mat3(instanceMatrix);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vSurf; varying vec4 vLamps; varying vec4 vPaint; varying float vHigh; varying vec3 vBody; varying vec3 vFacing; varying vec3 vFrom; varying vec2 vSeat;\nuniform float dusk_; float bulb, bars, pane_;\nfloat ball(vec3 o, vec3 d, vec3 c, vec3 r, out vec3 n){ o=(o-c)/r; d/=r; float a=dot(d,d), b=dot(o,d), e=b*b-a*(dot(o,o)-1.); if(e<0.) return 1e3; float t=(-b-sqrt(e))/a; n=normalize((o+d*t)/r); return t<0.?1e3:t; }')
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb*=mix(vec3(1.),vPaint.rgb,vSurf.x);
      { // What is inside the lamps and the grille, drawn on: reflector bowls, light strips and slats.
        float sharp=1.-smoothstep(.05,.25,max(fwidth(vBody.x),fwidth(vBody.y)));
        vec2 bowl=fract(vec2(max(abs(vBody.x),abs(vBody.z)*.5)*2.6,vBody.y*2.9))-.5; bulb=mix(.6,smoothstep(.42,.12,length(bowl)),sharp);
        float strip=mix(.6,smoothstep(.2,.32,abs(fract(vBody.y*4.6)-.5)),sharp);
        if(vSurf.w>3.5&&vSurf.w<4.5) diffuseColor.rgb*=.25+.9*bulb; else if(vSurf.w>.5) { bulb=strip; diffuseColor.rgb*=.45+.8*strip; }
        bars=step(.95,vSurf.y)*step(.55,-vFacing.z)*step(vBody.z,-5.2)*smoothstep(.26,.34,abs(fract(vBody.y*4.2)-.5))*sharp;
        diffuseColor.rgb+=bars*vec3(.055);
        pane_=step(vSurf.y,.045)*step(.5,vSurf.z);
        // Through the glass: whoever is driving, the seats and the wheel, found by following the look into the car.
        if(pane_>.5&&vSeat.y>1.&&distance(vFrom,vBody)<130.){
          vec3 d=normalize(vBody-vFrom), n=vec3(0.), m, c=vec3(.012,.013,.015); float best=1e3, t, y=vSeat.y, z=vSeat.x;
          vec3 skin=mix(vec3(.3,.17,.1),vec3(.09,.045,.025),step(.5,fract(vPaint.r*17.+vPaint.b*31.))), shirt=.12+.3*fract(vPaint.grb*vec3(41.,23.,57.)+.3);
          #define SEEN(C,R,K) t=ball(vBody,d,vec3 C,vec3 R,m); if(t<best){ best=t; n=m; c=K; }
          SEEN((-1.05,y-.86,z-.1),(.27,.36,.3),skin) SEEN((-1.05,y-.72,z+.02),(.29,.3,.3),vec3(.016,.012,.01)) SEEN((-1.05,y-2.,z),(.62,.85,.4),shirt)
          SEEN((-1.05,y-.92,z+.52),(.36,.28,.14),vec3(.045,.045,.05)) SEEN((1.05,y-.92,z+.52),(.36,.28,.14),vec3(.045,.045,.05)) SEEN((-1.05,y-2.05,z+.62),(.72,1.02,.24),vec3(.035,.035,.04)) SEEN((1.05,y-2.05,z+.62),(.72,1.02,.24),vec3(.035,.035,.04))
          SEEN((-1.05,y-1.5,z-1.5),(.5,.5,.09),vec3(.02))
          diffuseColor.rgb=best<9.?1.15*c*(.35+.65*clamp(.55*n.y+.35*abs(n.x)+.3,0.,1.)):c*.8;
        }
      }
      float grime=vPaint.a*(1.-smoothstep(.5,3.4,vHigh))*step(vSurf.w,.5)*step(vSurf.y,.95);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.135,.105),grime*.5);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(vSurf.y,.8,grime*.7);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { // flakes in the paint, each lying a little differently, until they are too small to tell apart
        vec3 q=vBody*60.; float far=max(fwidth(q.x),max(fwidth(q.y),fwidth(q.z))), k=vSurf.x*(1.-smoothstep(.5,1.2,far));
        if(k>0.){ vec3 h=fract(sin(vec3(dot(floor(q),vec3(12.99,78.23,37.72)),dot(floor(q),vec3(39.35,11.14,83.16)),dot(floor(q),vec3(73.16,52.24,9.15))))*43758.5453)-.5; normal=normalize(normal+h*.035*k); }
      }`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.z*(1.-grime*.6)*(1.-pane_);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=vSurf.x*(1.-grime*.7); if(pane_>.5){ material.specularColor=vec3(.075,.08,.085); material.clearcoat=.35; } if(vSurf.y>.95&&bars<.3){ material.specularColor=vec3(0.); material.specularF90=0.; }')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      int lamp=int(vSurf.w+.5);
      if(lamp==1) totalEmissiveRadiance+=vec3(1.,.012,.012)*(.3+1.1*bulb)*(.03+.5*max(night,dusk_)+1.5*vLamps.x);
      else if(lamp==2) totalEmissiveRadiance+=vec3(1.,.34,.015)*4.*vLamps.y;
      else if(lamp==3) totalEmissiveRadiance+=vec3(1.,.34,.015)*4.*vLamps.z;
      else if(lamp==4) totalEmissiveRadiance+=mix(vec3(1.,.95,.86),vec3(.94,.97,1.),night)*(.05+1.7*bulb)*(.1+2.6*vLamps.w+(4.+6.*vLamps.w)*max(night,dusk_));
      else if(lamp==7) totalEmissiveRadiance+=vec3(1.,.02,.02)*9.*vLamps.y;
      else if(lamp==8) totalEmissiveRadiance+=vec3(.03,.16,1.)*11.*vLamps.z;
      else if(lamp==5) totalEmissiveRadiance+=vec3(1.,.012,.012)*(.35+.5*night);
      else if(lamp==6) totalEmissiveRadiance+=vec3(1.,.38,.03)*.9;`);
  };
  material.defines = { ...material.defines, CLEAN: '' }; // it moves: marks fixed to the street would slide over it
  return lit(material);
};

// The dark patch on the road under a vehicle: a soft-edged rectangle.
function underneath() {
  const n = 64, data = new Uint8Array(n * n * 4), edge = (v, from) => { const t = clamp((1 - v) / (1 - from), 0, 1); return t * t * (3 - 2 * t); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) data[(y * n + x) * 4 + 3] = 235 * edge(Math.abs(x + 0.5 - n / 2) / (n / 2), 0.42) * edge(Math.abs(y + 0.5 - n / 2) / (n / 2), 0.76);
  const t = new THREE.DataTexture(data, n, n);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// The patch of light in front of a vehicle: two cones that run together, bright close up.
function ahead() {
  const w = 64, h = 128, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const far = 1 - (y + 0.5) / h, a = ((x + 0.5) / w - 0.5) * 2, wide = 0.2 + far * 0.55; // far: 0 at the bumper
    let v = 0;
    for (const s of [0.28, -0.28]) v += Math.exp(-(((a - s * (1 + far * 0.4)) / wide) ** 2) * 3.2);
    v *= Math.min(1, far * 9) * (1 - far) ** 1.4 * 0.34 * clamp((1 - Math.abs(a)) * 5, 0, 1);
    data.set([255 * v, 255 * v, 255 * v, 255], (y * w + x) * 4);
  }
  const t = new THREE.DataTexture(data, w, h);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const LAMPS = { sedan: 2.1, cop: 2.1, hatch: 2.2, suv: 2.7, pickup: 3, van: 2.7, box: 2.9, semi: 3.4, trailer: 3.2 }; // how high they sit

// Colours as they turn up on a real road: mostly white, black, grey and silver.
export const COLOURS = ['#e9e8e4', '#e4e4e0', '#0d0e10', '#121316', '#3a3d42', '#55585c', '#9fa3a6', '#8b9094', '#1b2c4a', '#6e1216', '#24447a', '#c9c7bf', '#4b4a42', '#17191c', '#a8221c', '#2f4238'];
const FLEET = { cop: ['#0b0c0e'], van: ['#e9e8e4', '#e9e8e4', '#dcdcd8', '#23262b'], box: ['#e9e8e4', '#d8a21c', '#e9e8e4'], semi: ['#8f1418', '#14264c', '#e4e4e0', '#1a1b1e'] };
const NEAR = 150; // units; the simpler models take over past this

const GOLD = new THREE.Color('#ffae17'); // worth finding, see main.js
// The colour of the car that is number i.
export const colourOf = (c, i) => { const list = FLEET[c.kind] || COLOURS; return new THREE.Color(list[(i * 7 + 3) % list.length]); };
export class Fleet {
  constructor(scene, traffic, phone, streets) { // streets: the cars about in the city
    const cars = this.cars = [...traffic.cars, ...streets.cars];
    this.eye = new THREE.Vector3(); // where it is all seen from
    this.near = phone ? 105 : NEAR;
    carPaint();
    this.sets = {};
    const n = cars.length;
    for (const kind of [...Object.keys(KINDS), 'trailer']) this.sets[kind] = [true, false].map(near => {
      const m = new THREE.InstancedMesh(model(kind, near), material, n);
      for (const [name, size] of [['paint', 3], ['lamps', 4], ['motion', 4]]) m.geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage));
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.castShadow = near; m.receiveShadow = true;
      scene.add(m);
      return m;
    });
    this.shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: underneath(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), n * 2);
    this.shade.frustumCulled = false; this.shade.renderOrder = 1; this.shade.position.y = 0.04;
    // At night: the light their headlamps throw on the road, and the glow of the lamps themselves.
    this.beam = new THREE.InstancedMesh(this.shade.geometry, new THREE.MeshBasicMaterial({ map: ahead(), color: '#dfe7f5', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), n);
    this.beam.frustumCulled = false; this.beam.renderOrder = 1; this.beam.position.y = 0.05;
    this.glows = new Glows(scene, n * 4);
    scene.add(this.shade, this.beam);
    this.looks = cars.map((c, i) => { return { paint: colourOf(c, i), dip: 0, dipV: 0, roll: 0, brake: 0, left: 0, right: 0, old: 0 }; });
    this.clock = 0;
  }
  draw(dt, d, show, heading) {
    this.clock += dt; this.held ||= new Map(); this.moving = [];
    const all = Object.values(this.sets).flat();
    for (const m of all) m.count = 0;
    this.shade.count = this.beam.count = 0;
    this.glows.clear();
    if (show) this.cars.forEach((c, i) => {
      if (!c.on || c.street && Math.hypot(c.fx - this.eye.x, c.fz - this.eye.z) > 1100) return;
      const look = this.looks[i], ease = (k, to, speed) => { look[k] += (to - look[k]) * Math.min(1, dt * speed); };
      // The body squats and dives on its springs, and the lamps warm up and cool down.
      look.dipV += ((clamp(-c.a, -8, 16) * (c.heavy ? 0.0007 : 0.0016) - look.dip) * 90 - look.dipV * 9) * Math.min(dt, 0.03);
      look.dip += look.dipV * Math.min(dt, 0.03);
      const blink = (this.clock * 1.45 + c.mood) % 1 < 0.52, side = c.hazard > 0 ? 0 : c.signal;
      ease('brake', c.brake ? 1 : 0, 26);
      ease('left', blink && (c.hazard > 0 || side < 0) ? 1 : 0, 22);
      ease('right', blink && (c.hazard > 0 || side > 0) ? 1 : 0, 22);
      if (c.siren) { const t = this.clock * 2.6 % 1; look.left = t < 0.5 && t * 8 % 1 < 0.6 ? 1 : 0; look.right = t >= 0.5 && t * 8 % 1 < 0.6 ? 1 : 0; }
      const across = (c.x - look.old) / Math.max(dt, 1e-3); look.old = c.x;
      ease('roll', clamp(across * 0.0022, -0.02, 0.02) * c.dir, 3);
      const beam = c.flash > 0 ? (this.clock * 7 % 1 < 0.6 ? 1 : 0.05) : 0.18;
      const lamps = [look.brake, look.left, look.right, beam], motion = [-c.rolled, look.dip, look.roll, 0.25 + c.dust * 0.75];
      if (!c.tow) this.put(c.kind, look, lamps, motion, c, d, c.front, c.x, -c.rear, c.xr, -c.front, c.wide, c.len);
      else {
        const nose = c.len - 10.5; // the tractor's own middle, from the rig's
        this.put('semi', look, lamps, motion, c, d, c.front, c.x, c.rear, c.xr, -(c.front - nose), c.wide, 11);
        const pin = c.rear, end = pin - c.tow; // trailer: from the hitch over the drive axles to its own
        this.put('trailer', look, lamps, motion, c, d, pin, c.xr, end, c.xt, -(pin - (22 - c.len)), c.wide, 23);
      }
    });
    this.moving.sort((a, b) => a.away - b.away); this.moving.length = Math.min(6, this.moving.length);
    this.glows.done();
    for (const m of [...all, this.shade, this.beam]) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.geometry.attributes.paint) for (const k of ['paint', 'lamps', 'motion']) m.geometry.attributes[k].needsUpdate = true;
    }
  }
  // Stands a model on the road with one point of it (front, frontX) and another (rear, rearX) in place.
  put(kind, look, lamps, motion, c, d, front, frontX, rear, rearX, frontZ, wide, len) {
    const spot = (to, x) => { const p = place(c.d + c.dir * to); return [p.x + x * Math.cos(p.yaw), p.z - x * Math.sin(p.yaw)]; };
    const [ax, az] = c.street ? [c.fx, c.fz] : spot(front, frontX), [bx, bz] = c.street ? [c.bx, c.bz] : spot(rear, rearX), l = Math.hypot(ax - bx, az - bz), fx = (ax - bx) / l, fz = (az - bz) / l;
    M.set(-fz, 0, -fx, ax + fx * frontZ, 0, 1, 0, 0, fx, 0, -fz, az + fz * frontZ, 0, 0, 0, 1);
    if (c.fy !== undefined && c.street) { // on a hill: as high as its axles are, and tilted
      const up = (c.fy - c.by) / l, k = 1 / Math.hypot(1, up), e = M.elements; e[8] = -fx * k; e[9] = -up * k; e[10] = -fz * k; e[4] = -fx * up * k; e[5] = k; e[6] = -fz * up * k; e[13] = c.fy + up * frontZ; }
    const lie = M.elements[13];
    const middle = c.d + c.dir * (front + frontZ), far = c.street ? Math.hypot(ax - this.eye.x, az - this.eye.z) : Math.abs(((middle - d) % TOTAL + TOTAL * 1.5) % TOTAL - TOTAL / 2);
    const m = this.sets[kind][far < this.near + len ? 0 : 1], i = m.count++, a = m.geometry.attributes;
    m.setMatrixAt(i, M);
    { // how far each has come since the last picture, for the blur
      const px = M.elements[12], pz = M.elements[14], key = c.id * 2 + (kind === 'trailer' ? 1 : 0), was = this.held.get(key), away = Math.hypot(px - this.eye.x, pz - this.eye.z);
      if (away < 130) this.moving.push({ x: px, z: pz, r: len + 1.4, away, y: lie, went: new THREE.Vector3(was && Math.hypot(px - was[0], pz - was[1]) < 12 ? px - was[0] : 0, 0, was && Math.hypot(px - was[0], pz - was[1]) < 12 ? pz - was[1] : 0) });
      this.held.set(key, [px, pz]); }
    (c.gold ? GOLD : look.paint).toArray(a.paint.array, i * 3);
    a.lamps.array.set(lamps, i * 4);
    a.motion.array.set(motion, i * 4);
    this.shade.setMatrixAt(this.shade.count++, AT.copy(M).scale(S.set(wide * 3, 1, len * 2 + wide * 1.1)));
    if (c.siren) for (const [on, s, r, g, k] of [[look.left, -1, 1, 0.03, 0.04], [look.right, 1, 0.05, 0.2, 1]]) if (on) for (const f of [1, -1])
      this.glows.add(M.elements[12] - fz * s * 0.8, 4.6 + lie, M.elements[14] + fx * s * 0.8, fx * f, 0, fz * f, r * 1.3, g * 1.3, k * 1.3, night.value || dusk.value ? 11 : 6);
    if (!night.value && !dusk.value) return;
    const x = M.elements[12], z = M.elements[14], y = LAMPS[kind] + lie;
    if (kind !== 'trailer') {
      if (night.value) this.beam.setMatrixAt(this.beam.count++, AT.copy(M).scale(S.set(wide * 5, 1, 34)).setPosition(x + fx * (len + 17), lie + M.elements[9] * -(len + 17), z + fz * (len + 17)));
      const on = 0.55 + lamps[3];
      for (const s of [1, -1]) this.glows.add(x + fx * (len + 0.3) - fz * s * wide * 0.72, y, z + fz * (len + 0.3) + fx * s * wide * 0.72, fx, 0, fz, on, on * 1.02, on * 1.08, 5);
    }
    if (kind !== 'semi' || !c.tow) for (const s of [1, -1]) {
      const on = 0.4 + 0.75 * look.brake;
      this.glows.add(x - fx * (len + 0.3) - fz * s * wide * 0.76, y + 0.3, z - fz * (len + 0.3) + fx * s * wide * 0.76, -fx, 0, -fz, on, on * 0.05, on * 0.04, 3.6);
    }
  }
}
const M = new THREE.Matrix4(), AT = M.clone(), S = new THREE.Vector3(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
