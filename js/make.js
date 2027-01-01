// What he makes himself: a trick, a wrap, a park, a crew; who comes along on the bike; and links that bring all that to a friend.
// M: what main.js lets these pages do. They are put into the document the first time one of them is wanted.
import * as THREE from 'three';
import { MAKE } from './rider.js';
import { TRICKS, MINE } from './score.js';
import { wOwn, OWN } from './livery.js';
import { PARK, BITS, PARKS, parkOk } from './places.js';
import { Buddy, Dog, DOGS } from './actors.js';
import { SHOP, PAINTED } from './garage.js';
import { W, H, INKS, pack, unpack, trim, fill } from './links.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), plain = s => String(s).replace(/[^\p{L}\p{N} .,'!?&#-]/gu, '').trim();
export const LINK = 'https://unkownprodigy.github.io/Idk/';

// ---------------------------------------------------------------- the wrap, on the bike
let sheet = null;
function wear(px) { // on to the bike
  if (!sheet) { const c = document.createElement('canvas'); c.width = W * 4; c.height = H * 4; sheet = new THREE.CanvasTexture(c); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 8; sheet.premultiplyAlpha = false; }
  const g = sheet.image.getContext('2d'), small = document.createElement('canvas'); small.width = W; small.height = H; ink(small.getContext('2d'), px); g.clearRect(0, 0, W * 4, H * 4); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, W * 4, H * 4); sheet.needsUpdate = true; wOwn.value = sheet;
}
const RGB = INKS.map(c => c ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : [0, 0, 0]);
function ink(g, px) { const d = g.createImageData(W, H); for (let i = 0; i < px.length; i++) { const c = RGB[px[i]]; d.data[i * 4] = c[0]; d.data[i * 4 + 1] = c[1]; d.data[i * 4 + 2] = c[2]; d.data[i * 4 + 3] = px[i] ? 255 : 0; } g.putImageData(d, 0, 0); }

// ---------------------------------------------------------------- the trick
const PARTS = [['high', 'Stand up'], ['back', 'Lean back'], ['bend', 'Fold over'], ['twist', 'Turn'], ['legR', 'Right leg up'], ['outR', 'Right leg out'], ['backR', 'Right leg back'], ['legL', 'Left leg up'], ['outL', 'Left leg out'], ['backL', 'Left leg back'], ['hands', 'Hands'], ['beat', 'Movement']];
const IDEAS = { 'Flamingo': { high: 0.95, back: 0.3, bend: 0.15, twist: 0.5, legR: 0.95, outR: 0.1, backR: 0.1, legL: 0, outL: 0, backL: 0, hands: 0.6, beat: 0.3 }, 'Superstar': { high: 1, back: 0.5, bend: 0.1, twist: 0.5, legR: 0.55, outR: 1, backR: 0.3, legL: 0.55, outL: 1, backL: 0.3, hands: 0.9, beat: 0.2 }, 'Arabesque': { high: 0.75, back: 0.35, bend: 0.85, twist: 0.5, legR: 0.7, outR: 0.1, backR: 1, legL: 0, outL: 0, backL: 0, hands: 0.1, beat: 0.15 }, 'Side kick': { high: 0.5, back: 0.4, bend: 0.2, twist: 0.15, legR: 0.6, outR: 1, backR: 0.2, legL: 0, outL: 0, backL: 0, hands: 0.35, beat: 0.9 } };

// ---------------------------------------------------------------- the crew
export const MARKS = ['Wheel', 'Crown', 'Bolt', 'Skull', 'Star', 'Flame', 'Wings', 'Diamond'];
function mark(g, name, x, y, r) {
  g.save(); g.translate(x, y); g.scale(r / 50, r / 50); g.lineWidth = 9; g.lineJoin = g.lineCap = 'round'; const P = s => new Path2D(s);
  if (name === 'Wheel') { g.beginPath(); g.arc(0, 0, 42, 0, 7); g.stroke(); g.lineWidth = 5; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(i * 0.785) * 40, Math.sin(i * 0.785) * 40); g.stroke(); } }
  else if (name === 'Crown') g.fill(P('M-44 30 L-48 -26 L-22 2 L0 -40 L22 2 L48 -26 L44 30Z'));
  else if (name === 'Bolt') g.fill(P('M12 -48 L-32 8 L-4 8 L-14 48 L32 -12 L4 -12Z'));
  else if (name === 'Star') { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * 0.6283 - 1.5708, k = i % 2 ? 20 : 48; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.fill(); }
  else if (name === 'Flame') g.fill(P('M0 48 C-34 48 -40 18 -24 -4 C-20 8 -12 8 -12 0 C-14 -20 0 -36 10 -48 C10 -26 38 -8 34 20 C32 38 18 48 0 48Z'));
  else if (name === 'Wings') g.fill(P('M0 18 C-10 -10 -30 -24 -50 -26 C-48 -14 -44 -8 -38 -4 L-44 -2 C-38 8 -32 12 -26 12 L-30 16 C-20 24 -8 24 0 18 C8 24 20 24 30 16 L26 12 C32 12 38 8 44 -2 L38 -4 C44 -8 48 -14 50 -26 C30 -24 10 -10 0 18Z'));
  else if (name === 'Diamond') g.fill(P('M-26 -34 L26 -34 L48 -8 L0 44 L-48 -8Z M-30 -8 L-8 -8 L0 26Z'), 'evenodd');
  else { g.fill(P('M0 -44 C-32 -44 -42 -20 -38 2 C-36 14 -26 16 -24 22 L-22 40 L22 40 L24 22 C26 16 36 14 38 2 C42 -20 32 -44 0 -44Z M-16 -14 A10 11 0 1 0 -16 8 A10 11 0 1 0 -16 -14Z M16 -14 A10 11 0 1 0 16 8 A10 11 0 1 0 16 -14Z M0 10 L-6 22 L6 22Z'), 'evenodd'); }
  g.restore();
}
function jacket(c, { name, mark: m, ink: color = '#f2f2ef' }) { // what stands on the back
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.save(); g.scale(c.width / 512, c.height / 302); g.fillStyle = g.strokeStyle = color; mark(g, m, 108, 151, 84);
  const words = name.toUpperCase().split(' '), lines = words.length > 1 ? [words[0], words.slice(1).join(' ')] : [words[0]]; g.textBaseline = 'middle'; g.transform(1, 0, -0.12, 1, 20, 0);
  lines.forEach((l, i) => { let s = lines.length > 1 ? 84 : 104; do g.font = `900 ${s -= 3}px "Roboto Condensed", sans-serif`; while (g.measureText(l).width > 282 && s > 20); g.fillText(l, 204, lines.length > 1 ? 106 + i * 90 : 151); }); g.restore();
}
const COATS = ['', '#17181b', '#8d1418', '#1f4f9a', '#1f7a44', '#6a33c4', '#c8641a', '#d8d6cf', '#d84a8c'], GOLD = ['#f2f2ef', '#111214', '#d9a62e', '#ff3040', '#19c8e0', '#c3ea2c'];
const PALS = ['Nobody', 'Roxy', 'Ace', 'Rico', 'Jay', 'Kane'];

const back = '<button class="back" data-go="back" aria-label="Back"><svg aria-hidden="true"><use href="#i-back"/></svg></button>';
const page = (id, title, inside) => `<section class="page" id="${id}" hidden><header>${back}<h2>${title}</h2></header>${inside}</section>`;
const go = (id, name, small, icon) => `<button class="b" data-go="${id}"><svg aria-hidden="true"><use href="#i-${icon}"/></svg><span>${name}<small>${small}</small></span><svg aria-hidden="true"><use href="#i-next"/></svg></button>`;

export class Maker {
  constructor(M) {
    Object.assign(this, { M, px: null, color: 4, size: 3, past: [], bit: 'k', cells: null, lastHole: -1, undoing: [] }); const { $, save } = M;
    $('create').querySelector('div').innerHTML = `<nav class="menu">${go('house', 'Your place', 'Your garage and house', 'flag')}</nav><h3>Make</h3><nav class="menu">${go('mytrick', 'Your own trick', 'Pose the rider and name it', 'rider')}${go('mywrap', 'Paint a wrap', 'Draw it straight on the bike', 'photo')}${go('mypark', 'Build a skatepark', 'Ramps, rails, walls. Then ride it', 'flag')}${go('mycrew', 'Your crew', 'Name, logo and jackets', 'rider')}</nav><h3>Who comes along</h3><div class="rows"><button class="row" id="palnext"><b>On the back seat</b><span></span></button><button class="row" id="dognext"><b>Dog</b><span></span></button></div><h3>Friends</h3><nav class="menu"><button class="b" id="sendspot"><svg aria-hidden="true"><use href="#i-flag"/></svg><span>Challenge a friend<small id="sentspot">A link to where you are and your best wheelie</small></span></button></nav>`;
    $('panel').insertAdjacentHTML('beforeend', page('mytrick', 'Your trick', `<input id="trickname" maxlength="16" aria-label="Name of your trick" autocomplete="off" spellcheck="false"><div class="chips" id="ideas">${Object.keys(IDEAS).map(k => `<button data-idea="${k}">${k}</button>`).join('')}</div><div id="joints">${PARTS.map(([k, n]) => `<label>${n}<input type="range" min="0" max="1" step="0.02" data-part="${k}"></label>`).join('')}</div><p class="fine">On the road: the third set of trick buttons, or key 4.</p>`)
      + page('mywrap', 'Your wrap', `<canvas id="easel" width="${W * 6}" height="${H * 6}" aria-label="Draw on the side of the bike"></canvas><div id="inks">${INKS.map((c, i) => `<button data-ink="${i}" aria-label="${i ? `Colour ${i}` : 'Eraser'}" style="background:${c || 'repeating-conic-gradient(#555 0 25%,#222 0 50%) 0 0/12px 12px'}"></button>`).join('')}</div><div class="chips"><button data-brush="1">Thin</button><button data-brush="3">Medium</button><button data-brush="7">Thick</button><button id="fillit">Fill</button><button id="undoit">Undo</button><button id="wipeit">Clear</button></div><button class="b lit foot" id="wearit"><svg aria-hidden="true"><use href="#i-play"/></svg><span>Put it on</span></button><button class="wide" id="sendwrap">Send it to a friend</button><p id="sentwrap" class="fine" role="status"></p>`)
      + page('mypark', 'Your park', `<canvas id="plan" width="720" height="720" aria-label="The park from above. Tap a square to put a piece there, tap again to turn it"></canvas><div class="chips" id="bits">${BITS.map(([k, n]) => `<button data-bit="${k}">${k === '.' ? 'Erase' : n}</button>`).join('')}</div><div class="chips">${PARKS.map(([n], i) => `<button data-plan="${i}">${n}</button>`).join('')}<button data-plan="-1">Empty</button></div><button class="b lit foot" id="ridepark"><svg aria-hidden="true"><use href="#i-play"/></svg><span>Ride it</span></button><button class="wide" id="sendpark">Send it to a friend</button><p id="sentpark" class="fine" role="status"></p>`)
      + page('mycrew', 'Your crew', `<input id="crewname" maxlength="18" aria-label="Name of your crew" autocomplete="off" spellcheck="false"><canvas id="badge" width="512" height="302" aria-label="The back of the jackets"></canvas><div class="chips" id="marks">${MARKS.map(k => `<button data-mark="${k}">${k}</button>`).join('')}</div><h3>Print</h3><div id="golds" class="dots">${GOLD.map(c => `<button data-gold="${c}" aria-label="Colour of the print" style="background:${c}"></button>`).join('')}</div><h3>Crew jackets</h3><div id="coats" class="dots">${COATS.map(c => `<button data-coat="${c}" aria-label="${c ? 'Jackets in this colour' : 'Everyone wears their own'}" style="background:${c || 'repeating-conic-gradient(#555 0 25%,#222 0 50%) 0 0/12px 12px'}"></button>`).join('')}</div>`)
      + page('foryou', 'For you', `<p id="whatshared"></p><div class="menu"><button class="b lit" id="takeshared"><svg aria-hidden="true"><use href="#i-play"/></svg><span></span></button><button class="b" id="notshared"><svg aria-hidden="true"><use href="#i-back"/></svg><span>No thanks</span></button></div>`));
    $('joints').addEventListener('input', e => { const k = e.target.dataset.part; if (k) { this.trick[k] = +e.target.value; this.use(); M.store(); } });
    $('trickname').addEventListener('input', e => { save.mine.name = plain(e.target.value).slice(0, 16); this.use(); M.store(); });
    $('crewname').addEventListener('input', e => { save.crewname = plain(e.target.value).slice(0, 18); this.dressCrew(); M.store(); });
    this.easel($('easel')); $('plan').addEventListener('pointerdown', e => this.lay(e)); this.use(); if (save.paint) { this.px = unpack(save.paint); if (this.px) wear(this.px); } if (save.crewname || save.crewcoat) this.dressCrew(); this.along();
  }
  get trick() { const { save } = this.M; return (save.mine ||= { name: 'My trick', parts: { ...MAKE } }).parts; }
  use() { const { save } = this.M; if (!save.mine) return; Object.assign(MAKE, this.trick); const n = save.mine.name || 'My trick'; TRICKS[MINE].ground.name = n; TRICKS[MINE].air.name = `${n} air`; this.M.named?.(MINE, n); }

  // ---- the wrap
  easel(c) {
    let last = null; const at = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }, dab = (x, y) => { const r = this.size / 2; for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (i >= 0 && j >= 0 && i < W && j < H && Math.hypot(i + 0.5 - x, j + 0.5 - y) <= r + 0.35) this.px[j * W + i] = this.color; };
    c.addEventListener('pointerdown', e => { e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch {} this.keep(); last = at(e); dab(...last); this.paint(); });
    c.addEventListener('pointermove', e => { if (!last) return; const p = at(e), n = Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) * 2) || 1; for (let i = 1; i <= n; i++) dab(last[0] + (p[0] - last[0]) * i / n, last[1] + (p[1] - last[1]) * i / n); last = p; this.paint(); });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => { if (last) { last = null; this.done(); } });
  }
  keep() { this.px ||= new Uint8Array(W * H); this.past.push(this.px.slice()); if (this.past.length > 30) this.past.shift(); }
  done() { wear(this.px); this.M.save.paint = pack(this.px); this.M.store(); this.M.wrapOn(PAINTED); }
  // The sides of the bike, faintly, so that he sees where he paints.
  shape() {
    const { bike } = this.M; if (this.traced === bike()) return this.under; this.traced = bike(); const c = this.under ||= document.createElement('canvas'), g = c.getContext('2d'); c.width = W * 6; c.height = H * 6; g.fillStyle = '#ffffff'; const [z0, long, y0, high] = OWN, p = (a, i) => [(z0 - a.getZ(i)) / long * c.width, (1 - (a.getY(i) - y0) / high) * c.height];
    this.traced.root.traverse(o => { if (!o.material?.userData?.wrap || !o.geometry) return; const a = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : a.count; g.beginPath(); for (let i = 0; i < n; i += 3) { const [q, r, s] = [0, 1, 2].map(k => p(a, ix ? ix.getX(i + k) : i + k)); g.moveTo(...q); g.lineTo(...r); g.lineTo(...s); } g.fill(); }); return c;
  }
  paint() {
    const c = this.M.$('easel'), g = c.getContext('2d'); g.fillStyle = '#15171a'; g.fillRect(0, 0, c.width, c.height); g.globalAlpha = 0.24; g.drawImage(this.shape(), 0, 0); g.globalAlpha = 1;
    if (this.px) { this.small ||= Object.assign(document.createElement('canvas'), { width: W, height: H }); ink(this.small.getContext('2d'), this.px); g.imageSmoothingEnabled = false; g.drawImage(this.small, 0, 0, c.width, c.height); g.globalAlpha = 0.12; g.drawImage(this.under, 0, 0); g.globalAlpha = 1; }
  }

  // ---- the park
  lay(e) {
    const c = e.currentTarget, r = c.getBoundingClientRect(), i = Math.floor((e.clientX - r.left) / r.width * PARK.n), j = Math.floor((e.clientY - r.top) / r.height * PARK.n), k = j * PARK.n + i; if (!(k >= 0 && k < this.cells.length)) return;
    const was = this.cells[k]; this.cells[k] = this.bit !== '.' && was[0] === this.bit ? this.bit + (+was[1] + 1) % 4 : this.bit + (this.bit === '.' ? 0 : this.way || 0); if (was[0] === this.bit) this.way = +this.cells[k][1]; this.M.click(); this.keepPark(); this.plan();
  }
  keepPark() { this.M.save.park = this.cells.join(''); this.M.store(); }
  plan() {
    const c = this.M.$('plan'), g = c.getContext('2d'), s = c.width / PARK.n; g.fillStyle = '#1b1d20'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#ffffff1c'; g.lineWidth = 2; for (let i = 1; i < PARK.n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, c.height); g.moveTo(0, i * s); g.lineTo(c.width, i * s); g.stroke(); }
    const LOOK = { k: '#ff7a1a', b: '#ff5a1a', m: '#e8281a', q: '#c99a5b', f: '#b98543', s: '#a7adb5', r: '#e9eef4', l: '#8f969f', h: '#767c84', p: '#8d949c', n: '#9aa1a9', w: '#b9745a', c: '#2c6d9a', x: '#f4d64a' };
    this.cells.forEach((b, k) => { if (b[0] === '.') return; g.save(); g.translate((k % PARK.n + 0.5) * s, (Math.floor(k / PARK.n) + 0.5) * s); g.rotate(b[1] * Math.PI / 2); const t = b[0], q = s * 0.46; g.fillStyle = LOOK[t]; g.strokeStyle = '#0009';
      if (t === 'r') g.fillRect(-3, -s / 2, 6, s); else if (t === 'l') g.fillRect(-s * 0.1, -s / 2, s * 0.2, s); else if (t === 'w') g.fillRect(-s / 2, -s * 0.08, s, s * 0.16); else if (t === 'c') g.fillRect(-s * 0.17, -s / 2, s * 0.34, s); else if (t === 'x') { for (let i = 0; i < 5; i++) { g.beginPath(); g.arc([-14, 12, 0, -10, 15][i], [-12, -14, 2, 15, 12][i], 5, 0, 7); g.fill(); } } else if (t === 'h') { g.beginPath(); g.arc(0, 0, q, 0, 7); g.fill(); } else { const w = 'kbm'.includes(t) ? q * 0.5 : q; g.fillRect(-w, -q, w * 2, q * 2); }
      if ('kbmqns'.includes(t)) { g.lineWidth = 5; g.strokeStyle = '#fff'; for (let i = t === 'k' ? 1 : t === 'm' ? 3 : 2; i--;) { g.beginPath(); g.moveTo(-9, 6 - i * 11); g.lineTo(0, -4 - i * 11); g.lineTo(9, 6 - i * 11); g.stroke(); } } g.restore(); });
    g.fillStyle = '#ffffff80'; g.font = '600 20px "Roboto Condensed",sans-serif'; g.textAlign = 'center'; g.fillText('You start down here', c.width / 2, c.height - 8);
  }

  // ---- the crew
  dressCrew() { const { save, print, M } = this, c = this.coat ||= Object.assign(document.createElement('canvas'), { width: 512, height: 302 }); const how = { name: save?.crewname || this.M.save.crewname || 'One Wheel', mark: this.M.save.crewmark || 'Wheel', ink: this.M.save.crewink }; jacket(c, how); this.M.print(c, how); this.M.coats(this.M.save.crewcoat || ''); }

  // ---- who comes along
  along() {
    const { save, G } = this.M, who = PALS[save.pal || 0]; if ((this.pal?.who || 'Nobody') !== (who || 'Nobody')) { this.pal?.dispose(); this.pal = null; if (save.pal) { this.pal = new Buddy(G, G.dressed(who)); this.pal.who = who; } this.M.pal(this.pal); }
    const kind = DOGS[(save.dog || 0) - 1]; if (this.dog?.kind !== kind) { this.dog?.dispose(); this.dog = kind ? Object.assign(new Dog(G, kind), { kind }) : null; }
  }
  // Every frame on the bike, after it is drawn.
  ride(dt, root, ride, clock, on, full) { const { dog } = this; if (!dog) return; if (!on) { dog.group.visible = false; return; } dog.draw(dt, root, full ? [0, 2.95, -1.55] : [0, 1.98, -0.38], ride, clock); }

  // ---------------------------------------------------------------- the pages
  draw(name) {
    const { $, save } = this.M, press = (sel, on) => document.querySelectorAll(sel).forEach(b => b.setAttribute('aria-pressed', on(b.dataset)));
    if (name === 'create') { $('palnext').lastChild.textContent = PALS[save.pal || 0]; $('dognext').lastChild.textContent = DOGS[(save.dog || 0) - 1] || 'None'; }
    if (name === 'mytrick') { const t = this.trick; if (document.activeElement !== $('trickname')) $('trickname').value = save.mine.name; document.querySelectorAll('[data-part]').forEach(i => { i.value = t[i.dataset.part]; }); }
    if (name === 'mywrap') { this.px ||= new Uint8Array(W * H); this.paint(); press('[data-ink]', d => +d.ink === this.color); press('[data-brush]', d => +d.brush === this.size); }
    if (name === 'mypark') { this.cells ||= (parkOk(save.park) ? save.park : PARKS[0][1]).match(/../g); this.plan(); press('[data-bit]', d => d.bit === this.bit); }
    if (name === 'mycrew') { if (document.activeElement !== $('crewname')) $('crewname').value = save.crewname || ''; this.dressCrew(); const g = $('badge').getContext('2d'); g.fillStyle = save.crewcoat || '#17181b'; g.fillRect(0, 0, 512, 302); g.drawImage(this.coat, 0, 0); press('[data-mark]', d => d.mark === (save.crewmark || 'Wheel')); press('[data-gold]', d => d.gold === (save.crewink || GOLD[0])); press('[data-coat]', d => d.coat === (save.crewcoat || '')); }
    if (name === 'foryou' && this.gift) { $('whatshared').textContent = this.gift.text; $('takeshared').querySelector('span').textContent = this.gift.do; }
  }
  click(b) { // true: it was one of these
    const { $, save, store, show } = this.M, d = b.dataset, again = () => { store(); this.M.draw(); return true; };
    if (d.idea) { Object.assign(this.trick, IDEAS[d.idea]); save.mine.name = d.idea; this.use(); return again(); }
    if (d.ink) { this.color = +d.ink; return again(); } if (d.brush) { this.size = +d.brush; return again(); }
    if (b.id === 'fillit') { this.keep(); this.px.fill(this.color); this.done(); return again(); } if (b.id === 'undoit') { const p = this.past.pop(); if (p) { this.px = p; this.done(); } return again(); } if (b.id === 'wipeit') { this.keep(); this.px.fill(0); this.done(); return again(); }
    if (b.id === 'wearit') { this.done(); this.M.back(); return true; }
    if (d.bit) { this.bit = d.bit; this.way = 0; return again(); } if (d.plan) { this.cells = (+d.plan < 0 ? PARK.blank : PARKS[+d.plan][1]).match(/../g); this.keepPark(); return again(); }
    if (b.id === 'ridepark') { this.keepPark(); this.M.fly({ arena: 'park', name: 'Your park', o: { park: save.park } }); return true; }
    if (d.mark) { save.crewmark = d.mark; save.crewname ||= 'My crew'; return again(); } if (d.gold) { save.crewink = d.gold; return again(); } if (d.coat !== undefined) { save.crewcoat = d.coat; return again(); }
    if (b.id === 'palnext') { save.pal = ((save.pal || 0) + 1) % PALS.length; this.along(); return again(); } if (b.id === 'dognext') { save.dog = ((save.dog || 0) + 1) % (DOGS.length + 1); this.along(); return again(); }
    if (b.id === 'sendwrap') { this.send(`w=${pack(this.px)}`, 'I painted a wrap in Rearbound. Put it on your bike', 'sentwrap'); return true; } if (b.id === 'sendpark') { this.send(`p=${trim(this.cells.join(''))}`, 'I built a skatepark in Rearbound. Ride it', 'sentpark'); return true; }
    if (b.id === 'sendspot') { const s = this.M.spot(); this.send(s.hash, s.text, 'sentspot'); return true; }
    if (b.id === 'takeshared') { const g = this.gift; this.gift = null; g.take(); return true; } if (b.id === 'notshared') { this.gift = null; show('title'); return true; }
    return false;
  }
  async send(hash, text, say) {
    const url = `${LINK}#${hash}`, tell = t => { const e = this.M.$(say); if (e) e.textContent = t; }; try { if (navigator.share && this.M.phone) { await navigator.share({ title: 'Rearbound', text, url }); tell('Sent'); } else { await navigator.clipboard.writeText(`${text}: ${url}`); tell('Link copied. Paste it to a friend'); } } catch (e) { if (e?.name !== 'AbortError') tell('Could not share from here'); }
  }
  // Somebody's link. Everything in it is checked: it comes from outside.
  open(hash) {
    const [, k, v] = /^#([a-z])=([\w.,-]+)$/.exec(hash) || []; if (!k) return false; const { save, show, store, M } = { ...this.M, M: this.M }; let gift = null;
    if (k === 'w') { const px = unpack(v); if (px) gift = { text: 'A friend painted this wrap for you.', do: 'Put it on', take: () => { this.keep(); this.px = px; this.done(); show('mywrap'); } }; }
    if (k === 'p') { const code = fill(v); if (parkOk(code)) gift = { text: 'A friend built this skatepark.', do: 'Ride it', take: () => M.fly({ arena: 'park', name: "Your friend's park", o: { park: code } }) }; }
    if (k === 'g') { const [id, score] = v.split(','), n = Number(score); if (M.games && Number.isFinite(n)) gift = M.dare(id, n); }
    if (k === 's') { const [lat, lon, yaw, sec] = v.split(',').map(Number); if ([lat, lon, yaw, sec].every(Number.isFinite) && Math.abs(lat) < 80 && Math.abs(lon) <= 180 && sec >= 0 && sec < 1e5) gift = { text: `A friend did a wheelie of ${sec.toFixed(1)} seconds on this street. Beat it.`, do: 'Ride there', take: () => M.beat({ lat, lon, yaw: clamp(yaw, -7, 7), name: "Your friend's street" }, sec) }; }
    if (k === 'b') { const n = Number(v); if (n > 0 && n < 1e5) gift = { text: `A friend did a wheelie of ${n.toFixed(1)} seconds. Beat it.`, do: 'Ride', take: () => M.beat(null, n) }; }
    if (!gift) return false; this.gift = gift; store(); show('foryou'); return true;
  }
}
