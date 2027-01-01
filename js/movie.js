// His own film: which stretch of the replay, through which cameras, how fast, and in what shape. tape.js plays it, main.js records it.
const RATE = 30, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), SPEEDS = [['Slow', 0.35], ['Film', 0], ['Real', 1]], SHAPES = [['Screen', ''], ['Upright', 'up'], ['Square', 'square'], ['Wide', 'wide']];
export class Movie {
  constructor(M) {
    this.M = M; this.open = false; this.shots = null; this.speed = 1; this.shape = 'up'; this.at = 0;
    M.$('replay').insertAdjacentHTML('beforeend', `<div id="bench" hidden><div id="reel" role="group" aria-label="The film"><i id="cutin" role="slider" tabindex="0" aria-label="Start"></i><i id="cutout" role="slider" tabindex="0" aria-label="End"></i><i id="head"></i><div id="strip"></div></div>
      <div class="chips" id="cams">${M.CAMERAS.map(([k, n]) => `<button data-cam="${k}">${n}</button>`).join('')}</div>
      <div class="chips" id="cutter"><button data-cut="less">Fewer cuts</button><button data-cut="more">More cuts</button>${SPEEDS.map(([n], i) => `<button data-speed="${i}">${n}</button>`).join('')}${SHAPES.map(([n, k]) => `<button data-shape="${k}">${n}</button>`).join('')}</div></div>`);
    const bench = M.$('bench'), reel = M.$('reel'); let held = null;
    bench.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); this.press(b); });
    const move = e => { const r = reel.getBoundingClientRect(), k = clamp((e.clientX - r.left) / r.width, 0, 1) * (this.long - 1); if (held === 'in') this.from = Math.min(k, this.to - RATE); else if (held === 'out') this.to = Math.max(k, this.from + RATE); else return; this.from = Math.max(0, this.from); this.to = Math.min(this.long - 1, this.to); this.draw(); };
    reel.addEventListener('pointerdown', e => { const r = reel.getBoundingClientRect(), k = (e.clientX - r.left) / r.width * (this.long - 1); held = e.target.id === 'cutin' ? 'in' : e.target.id === 'cutout' ? 'out' : Math.abs(k - this.from) < this.long * 0.05 ? 'in' : Math.abs(k - this.to) < this.long * 0.05 ? 'out' : null; if (held) { reel.setPointerCapture(e.pointerId); move(e); } });
    reel.addEventListener('pointermove', move); for (const n of ['pointerup', 'pointercancel']) reel.addEventListener(n, () => { if (held) { held = null; this.run(); } });
    for (const [id, k] of [['cutin', 'from'], ['cutout', 'to']]) M.$(id).addEventListener('keydown', e => { const s = e.key === 'ArrowLeft' ? -6 : e.key === 'ArrowRight' ? 6 : 0; if (!s) return; e.preventDefault(); e.stopPropagation(); this[k] = k === 'from' ? clamp(this[k] + s, 0, this.to - RATE) : clamp(this[k] + s, this.from + RATE, this.long - 1); this.run(); });
  }
  get long() { return this.M.tape.reel.length; }
  start() { const { tape, $ } = this.M; this.open = true; this.from = 0; this.to = this.long - 1; this.at = 0; this.shots = tape.shots.map(s => s.kind); $('bench').hidden = false; $('replay').classList.add('cutting'); $('cutown').textContent = 'Done'; this.run(); }
  end(play) { const { $, tape, free } = this.M; if (!this.open) return; this.open = false; $('bench').hidden = true; $('replay').classList.remove('cutting'); $('cutown').textContent = 'Make a movie'; if (play) tape.play(free(), this.plan()); }
  plan() { return { frames: this.M.tape.reel, in: this.from, out: this.to, shots: this.shots, speed: SPEEDS[this.speed][1] }; }
  run() { this.M.tape.play(this.M.free(), this.plan()); this.draw(); }
  press(b) {
    const { cam, cut, speed, shape, shot } = b.dataset; this.M.click();
    if (shot !== undefined) { this.at = +shot; const s = this.M.tape.shots[this.at]; this.M.tape.t = s.from; this.M.tape.played = Math.floor(s.from) - 1; return this.draw(); }
    if (cam) this.shots[this.at] = cam; else if (cut === 'more' && this.shots.length < 10) this.shots.splice(this.at + 1, 0, this.M.CAMERAS[(this.M.CAMERAS.findIndex(c => c[0] === this.shots[this.at]) + 3) % this.M.CAMERAS.length][0]); else if (cut === 'less' && this.shots.length > 1) { this.shots.splice(this.at, 1); this.at = Math.min(this.at, this.shots.length - 1); }
    if (speed !== undefined) this.speed = +speed; if (shape !== undefined) { this.shape = shape; return this.draw(); }
    this.run();
  }
  draw() {
    const { $, CAMERAS } = this.M, p = v => `${(v / (this.long - 1) * 100).toFixed(2)}%`; $('cutin').style.left = p(this.from); $('cutout').style.left = p(this.to); Object.assign($('strip').style, { left: p(this.from), width: p(this.to - this.from) });
    $('strip').innerHTML = this.shots.map((s, i) => `<button data-shot="${i}" aria-pressed="${i === this.at}">${CAMERAS.find(c => c[0] === s)?.[1] || s}</button>`).join('');
    for (const b of $('bench').querySelectorAll('[data-cam],[data-speed],[data-shape]')) b.setAttribute('aria-pressed', b.dataset.cam ? b.dataset.cam === this.shots[this.at] : b.dataset.speed !== undefined ? +b.dataset.speed === this.speed : b.dataset.shape === this.shape);
  }
  tick() { if (this.open) this.M.$('head').style.left = `${this.M.tape.t / (this.long - 1) * 100}%`; }
}
