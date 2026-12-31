// Things that hang, trail and flap, worked out with Verlet integration: every point remembers where it was, so its speed is simply how far it
// came, and the links between points are put right again and again until they fit. Nothing here is played back. No graphics, so tests/ can run it.
const STEP = 1 / 120, FALL = 29.4; // the game's units are a third of a metre

export class Web {
  constructor(count) {
    this.n = count;
    this.at = new Float32Array(count * 3); this.was = new Float32Array(count * 3);
    this.held = new Uint8Array(count); // these go where they are put
    this.links = []; // [a, b, length, give]
    this.sheets = []; // corners of the pieces of cloth the wind pushes on: [a, b, c]
    this.drag = 0.6; this.catch = 0.02; this.rest = 0; this.fresh = true;
    this.touched = []; // the points that met the ground this step, and how fast
  }
  link(a, b, long, give = 1) { this.links.push([a, b, long, give]); }
  cut(test) { this.links = this.links.filter(l => !test(l[0], l[1])); this.sheets = this.sheets.filter(s => !(test(s[0], s[1]) || test(s[1], s[2]) || test(s[0], s[2]))); }
  put(i, x, y, z) { this.at.set([x, y, z], i * 3); this.held[i] = 1; }
  free(i) { this.held[i] = 0; }
  // All of it at once, standing still.
  lay(points) { points.forEach((p, i) => { this.at.set(p, i * 3); this.was.set(p, i * 3); }); this.fresh = false; }
  move(dx, dy, dz) { const d = [dx, dy, dz]; for (let i = 0; i < this.n * 3; i++) { this.at[i] += d[i % 3]; this.was[i] += d[i % 3]; } }
  // o: { wind: [x, y, z] in units a second, floor: height or null, balls: [[x, y, z, r]] it can't go into }
  step(dt, o = {}) {
    this.rest = Math.min(this.rest + dt, STEP * 6);
    this.touched.length = 0;
    // Held points were moved for the whole picture at once: spread that over the steps, or they would be yanked.
    const steps = Math.floor(this.rest / STEP); if (!steps) return;
    const go = this.goal ||= new Float32Array(this.n * 3), from = this.from ||= new Float32Array(this.n * 3);
    for (let i = 0; i < this.n; i++) if (this.held[i]) for (let k = i * 3; k < i * 3 + 3; k++) { go[k] = this.at[k]; from[k] = this.last ? this.last[k] : this.at[k]; }
    for (let s = 1; s <= steps; s++) {
      for (let i = 0; i < this.n; i++) if (this.held[i]) for (let k = i * 3; k < i * 3 + 3; k++) this.at[k] = this.was[k] = from[k] + (go[k] - from[k]) * s / steps;
      this.#one(o);
    }
    this.rest -= steps * STEP;
    this.last = go.slice();
  }
  #one({ wind = [0, 0, 0], floor = null, balls = [] }) {
    const { at, was, held, n } = this, h = STEP, push = this.push ||= new Float32Array(n * 3);
    push.fill(0);
    for (const [a, b, c] of this.sheets) { // wind on a sheet pushes along the way it faces, which is what makes a flag ripple
      const A = a * 3, B = b * 3, C = c * 3, ux = at[B] - at[A], uy = at[B + 1] - at[A + 1], uz = at[B + 2] - at[A + 2], vx = at[C] - at[A], vy = at[C + 1] - at[A + 1], vz = at[C + 2] - at[A + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, size = Math.hypot(nx, ny, nz) || 1e-6;
      let f = 0; for (let k = 0; k < 3; k++) f += (wind[k] - ((at[A + k] - was[A + k]) + (at[B + k] - was[B + k]) + (at[C + k] - was[C + k])) / 3 / h) * [nx, ny, nz][k];
      f = Math.max(-1, Math.min(1, f * this.catch / size)) * 260; // never more than would throw it a link's length at once
      for (const k of [A, B, C]) { push[k] += nx / size * f; push[k + 1] += ny / size * f; push[k + 2] += nz / size * f; }
    }
    const keep = Math.exp(-this.drag * h), slow = 1 - keep;
    for (let i = 0; i < n; i++) if (!held[i]) for (let k = 0; k < 3; k++) {
      const j = i * 3 + k, now = at[j], v = (now - was[j]) * keep + wind[k] * h * slow;
      at[j] = now + v + (push[j] - (k === 1 ? FALL : 0)) * h * h; was[j] = now;
    }
    for (let pass = 0; pass < 5; pass++) for (const [a, b, long, give] of this.links) {
      const A = a * 3, B = b * 3, dx = at[B] - at[A], dy = at[B + 1] - at[A + 1], dz = at[B + 2] - at[A + 2], far = Math.hypot(dx, dy, dz) || 1e-6;
      if (give < 0 && far > long) continue; // these only keep two points apart
      const off = (far - long) / far * Math.abs(give), wa = held[a] ? 0 : held[b] ? 1 : 0.5, wb = held[b] ? 0 : held[a] ? 1 : 0.5;
      at[A] += dx * off * wa; at[A + 1] += dy * off * wa; at[A + 2] += dz * off * wa; at[B] -= dx * off * wb; at[B + 1] -= dy * off * wb; at[B + 2] -= dz * off * wb;
    }
    for (let i = 0; i < n; i++) if (!held[i]) {
      const j = i * 3;
      for (const [x, y, z, r] of balls) { const dx = at[j] - x, dy = at[j + 1] - y, dz = at[j + 2] - z, far = Math.hypot(dx, dy, dz) || 1e-6; if (far < r) { const k = r / far; at[j] = x + dx * k; at[j + 1] = y + dy * k; at[j + 2] = z + dz * k; } }
      if (floor !== null && at[j + 1] < floor + 0.03) { at[j + 1] = floor + 0.03; const speed = Math.hypot(at[j] - was[j], at[j + 2] - was[j + 2]) / h; if (speed > 6) this.touched.push([i, speed]); was[j] += (at[j] - was[j]) * 0.12; was[j + 2] += (at[j + 2] - was[j + 2]) * 0.12; was[j + 1] = at[j + 1]; }
    }
  }
}
// A string of n points, `long` from end to end.
export function strand(n, long, drag = 0.9) {
  const w = new Web(n); w.drag = drag;
  for (let i = 1; i < n; i++) { w.link(i - 1, i, long / (n - 1)); if (i > 1) w.link(i - 2, i, long / (n - 1) * 1.7, -0.12); } // the second kind keeps it from folding flat
  return w;
}
// A sheet: cols points across, rows down; point (c, r) is r * cols + c.
export function sheet(cols, rows, wide, tall, drag = 0.35) {
  const w = new Web(cols * rows), at = (c, r) => r * cols + c, dx = wide / (cols - 1), dy = tall / (rows - 1); w.drag = drag;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (c) w.link(at(c - 1, r), at(c, r), dx); if (r) w.link(at(c, r - 1), at(c, r), dy);
    if (c && r) { w.link(at(c - 1, r - 1), at(c, r), Math.hypot(dx, dy), 0.5); w.link(at(c, r - 1), at(c - 1, r), Math.hypot(dx, dy), 0.5); w.sheets.push([at(c - 1, r - 1), at(c - 1, r), at(c, r - 1)], [at(c, r - 1), at(c - 1, r), at(c, r)]); }
    if (c > 1) w.link(at(c - 2, r), at(c, r), dx * 1.9, -0.08); if (r > 1) w.link(at(c, r - 2), at(c, r), dy * 1.9, -0.08); // stiff enough not to crumple
  }
  return w;
}
