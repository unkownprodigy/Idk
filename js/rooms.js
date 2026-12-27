// Every shop front in the city opens into a real room, exactly where it stands: walls, a counter, furniture, goods, lamps and people.
// They are built one at a time, for the front he is walking up to. night.js lights whatever is inside (see `indoors`).
import * as THREE from 'three';
import { Mesher } from './mesher.js';
import { canvasTexture } from './kit.js';
import { lit, indoors, night, dusk } from './night.js';
import { People } from './people.js';
import { KERB } from './town.js';
import { UNITS } from './units.js';
import { DOOR, PANE } from './frame.js';

export const DEEP = 34, HIGH = 13.2; // how far back a room goes, and how high it is
const FACE = '"Roboto Condensed", "Arial Narrow", Arial, sans-serif';
let seed = 5;
const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647), one = list => list[Math.floor(rnd(0, list.length))];
const at = (x, y, z, turn = 0, tip = 0, roll = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tip, turn, roll, 'YXZ')).setPosition(x, y, z);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), tube = (r, h, n = 12, top = r) => new THREE.CylinderGeometry(top, r, h, n);

// ---------------------------------------------------------------- floors and walls, painted
const speckle = (g, w, h, n, k) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < 0.6 ? '20,14,8' : '255,250,240'},${rnd(0, k)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 5), rnd(1, 5)); } };
const FLOORS = {
  wood: (g, w, h, a = '#8a5c36') => { for (let i = 0; i < 8; i++) for (let j = -1; j < 3; j++) { const y = j * h / 2 + (i * 0.37 % 1) * h / 2, c = new THREE.Color(a).offsetHSL(0, rnd(-0.05, 0.05), rnd(-0.05, 0.05)); g.fillStyle = `#${c.getHexString()}`; g.fillRect(i * w / 8, y, w / 8 - 1.5, h / 2 - 1.5); for (let k = 0; k < 9; k++) { g.fillStyle = `rgba(30,14,4,${rnd(0.03, 0.16)})`; g.fillRect(i * w / 8 + rnd(2, w / 8 - 4), y, rnd(0.6, 2), h / 2 - 2); } } },
  check: (g, w, h, a = '#e9e6de', b = '#1d1e21') => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? a : b; g.fillRect(i * w / 4, j * h / 4, w / 4 - 1, h / 4 - 1); } speckle(g, w, h, 260, 0.1); },
  stone: (g, w, h, a = '#b9b3a8') => { g.fillStyle = '#6d675d'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = `#${new THREE.Color(a).offsetHSL(0, 0, rnd(-0.03, 0.03)).getHexString()}`; g.fillRect(i * w / 2, j * h / 2, w / 2 - 2, h / 2 - 2); } for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '70,60,52' : '255,250,240'},${rnd(0.05, 0.24)})`; g.lineWidth = rnd(0.5, 2.4); g.beginPath(); let x = rnd(0, w), y = rnd(0, h); g.moveTo(x, y); for (let k = 0; k < 6; k++) g.lineTo(x += rnd(-30, 50), y += rnd(-20, 40)); g.stroke(); } speckle(g, w, h, 400, 0.07); },
  concrete: (g, w, h, a = '#8b8a86') => { g.fillStyle = a; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { const x = rnd(0, w), y = rnd(0, h), r = rnd(20, 90), s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(${rnd() < 0.6 ? '30,28,26' : '240,236,228'},.09)`); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2); } speckle(g, w, h, 900, 0.12); },
  carpet: (g, w, h, a = '#1a1430') => { g.fillStyle = a; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { g.strokeStyle = g.fillStyle = one(['#ff3fae', '#38e0ff', '#ffd23f', '#7a4fff', '#38ff9a']); g.globalAlpha = 0.5; g.lineWidth = 4; const x = rnd(0, w), y = rnd(0, h), r = rnd(6, 26); g.beginPath(); if (i % 3 === 0) g.arc(x, y, r, 0, 7); else if (i % 3 === 1) { g.moveTo(x, y); g.lineTo(x + r, y + r * 1.6); g.lineTo(x - r, y + r); g.closePath(); } else { g.moveTo(x, y); g.lineTo(x + r * 1.5, y - r); } i % 2 ? g.stroke() : g.fill(); } g.globalAlpha = 1; speckle(g, w, h, 1500, 0.16); },
};
// A wall from the floor up: a skirting, whatever it is clad with, a rail, and paint.
function wall(g, w, h, { paint, clad, kind = 'tile', to = 0.34 }) {
  const y = p => h - p * h;
  g.fillStyle = paint; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { const x = rnd(0, w), v = rnd(0, h), r = rnd(20, 80), s = g.createRadialGradient(x, v, 0, x, v, r); s.addColorStop(0, `rgba(${rnd() < 0.55 ? '40,30,20' : '255,250,240'},.05)`); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(x - r, v - r, r * 2, r * 2); }
  if (!clad) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, y(0.03), w, h * 0.03); return; }
  g.save(); g.beginPath(); g.rect(0, y(to), w, h); g.clip();
  const high = kind === 'brick' ? 14 : kind === 'board' ? h : 26, wide = kind === 'brick' ? 42 : kind === 'board' ? 32 : 26;
  g.fillStyle = kind === 'brick' ? '#5b4a40' : 'rgba(60,54,46,.9)'; g.fillRect(0, y(to), w, h);
  for (let r = 0, v = y(to); v < h; v += high, r++) for (let x = kind === 'brick' && r % 2 ? -wide / 2 : 0; x < w; x += wide) {
    g.fillStyle = `#${new THREE.Color(clad).offsetHSL(rnd(-0.01, 0.01), rnd(-0.05, 0.05), rnd(-0.045, 0.045)).getHexString()}`; g.fillRect(x + 1, v + 1, wide - 2, high - 2);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 1, v + 1, wide - 2, 1.6);
  }
  g.restore();
  if (to < 0.95) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, y(to) + 2, w, 3); g.fillStyle = 'rgba(255,250,238,.7)'; g.fillRect(0, y(to) - 5, w, 7); }
  g.fillStyle = 'rgba(24,18,14,.75)'; g.fillRect(0, y(0.035), w, h * 0.035);
}
// What hangs on the walls: a menu, four posters, and a sign in neon on black. Cells of a sheet of 1024 by 1024.
const SHEET = { menu: [0, 0, 640, 384], neon: [640, 0, 384, 192], small: [640, 192, 384, 192], p0: [0, 384, 256, 340], p1: [256, 384, 256, 340], p2: [512, 384, 256, 340], p3: [768, 384, 256, 340], screen0: [0, 724, 256, 200], screen1: [256, 724, 256, 200], screen2: [512, 724, 256, 200], screen3: [768, 724, 256, 200], plate: [0, 924, 1024, 100] };
const MENU = {
  coffee: ['COFFEE', 'House coffee 5', 'Flat white 6', 'Cold brew 6', 'Oat latte 7', 'Banana bread 4', 'Almond croissant 5'], tacos: ['TACOS', 'Al pastor 6', 'Carnitas 6', 'Fish and lime 7', 'Mushroom 5', 'Red sauce: careful', 'Horchata 4'],
  pizza: ['PIZZA', 'Cheese slice 5', 'Pepperoni 5', 'Garden 6', 'White garlic 6', 'Whole pie 28', 'No pineapple'], barber: ['CUTS', 'Haircut 30', 'Fade 35', 'Beard 20', 'Hot towel 15', 'Kids 20', 'Cash or card'], bikes: ['SERVICE', 'Full repair 60', 'Fender 60', 'Wheel true 25', 'Brakes 30', 'Tires 45', 'You broke it? Yes'],
  diner: ['ALL DAY', 'Burger 9', 'Patty melt 10', 'Pancakes 8', 'Eggs any way 7', 'Pie of the day 5', 'Coffee 2'], tattoo: ['FLASH DAY', 'Small 60', 'Medium 120', 'Large, ask', 'No names', 'No faces', 'Sit still'], ice: ['SCOOPS', 'One scoop 4', 'Two scoops 6', 'Waffle cone 1', 'Mango', 'Pistachio', 'Blue'],
  arcade: ['HIGH SCORES', 'KIK 999990', 'KIK 871200', 'KIK 790050', 'ZOE 12400', 'DAD 300', 'Play 2'], market: ['TODAY', 'Milk 3', 'Eggs 4', 'Water 1', 'Dog treats 5', 'Batteries 6', 'Open all night'], lobby: ['WELCOME', 'Breakfast 7 to 10', 'Pool 8 to 8', 'Roof always open', 'Bar until late', 'Quiet after 11', ''], surf: ['BOARDS', 'Short board 380', 'Long board 520', 'Rent a day 25', 'Wax 4', 'Wetsuit 140', 'Tide low 4 pm'],
};
const NEON = { coffee: 'good coffee', tacos: 'hot hot hot', pizza: 'hot slice', barber: 'fresh cuts', bikes: 'we fix it', diner: 'eat here', tattoo: 'be brave', ice: 'stay cool', arcade: 'play', market: 'open 24 h', lobby: 'hotel', surf: 'salt life' };
function paintSheet(g, name, [ink, paper, accent]) {
  const cell = (k, f) => { const [x, y, w, h] = SHEET[k]; g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); f(w, h); g.restore(); }, say = (s, x, y, size, c, align = 'left', style = '700') => { g.font = `${style} ${size}px ${FACE}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y); };
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024);
  cell('menu', (w, h) => {
    g.fillStyle = '#17181a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 500, 0.05); g.strokeStyle = '#6a4b30'; g.lineWidth = 16; g.strokeRect(0, 0, w, h);
    const [title, ...rows] = MENU[name]; say(title, w / 2, 56, 58, accent, 'center', 'italic 800');
    rows.forEach((r, i) => { const [, what, cost] = /^(.*?)(?: (\d+))?$/.exec(r), y = 122 + i * 40; say(what, 60, y, 32, '#ece6da'); if (cost) say(cost, w - 60, y, 32, accent, 'right'); });
  });
  cell('neon', (w, h) => { for (const [blur, c, n] of [[34, ink, 2], [12, ink, 2], [0, '#fff', 1]]) for (let i = 0; i < n; i++) { g.shadowColor = ink; g.shadowBlur = blur; g.lineWidth = blur ? 7 : 2.4; g.strokeStyle = c; g.font = `italic 700 ${Math.min(96, 640 / NEON[name].length)}px ${FACE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(NEON[name], w / 2, h / 2, w - 50); } });
  cell('small', (w, h) => { g.fillStyle = paper; g.fillRect(0, 0, w, h); say(NEON[name].toUpperCase(), w / 2, h / 2, 52, accent, 'center', 'italic 800'); speckle(g, w, h, 100, 0.08); });
  for (let k = 0; k < 4; k++) cell('p' + k, (w, h) => {
    const tones = [ink, paper, accent, '#1d2228', '#e9e2d2', '#d9512c', '#2f6f7f'], sky = tones[(k + 1) % 7];
    g.fillStyle = '#e8e1d2'; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(14, 14, w - 28, h - 74); g.clip();
    g.fillStyle = sky; g.fillRect(0, 0, w, h); g.fillStyle = tones[(k + 3) % 7]; g.beginPath(); g.arc(w * (0.3 + k * 0.13), h * 0.34, 46, 0, 7); g.fill();
    for (let i = 0; i < 3; i++) { g.fillStyle = tones[(k + i * 2 + 4) % 7]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * (0.5 + i * 0.1) + Math.sin(x * 0.02 * (1 + i) + k * 2) * 22); g.lineTo(w, h); g.fill(); }
    g.restore(); say(['LONG BEACH ROAD', 'NIGHT RIDERS', 'SUNSET PIER', 'ONE WHEEL CLUB'][k], w / 2, h - 34, 25, '#22242a', 'center', '800'); speckle(g, w, h, 120, 0.08);
  });
  for (let k = 0; k < 4; k++) cell('screen' + k, (w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, ['#1a0838', '#04182c', '#2c0818', '#06281c'][k]); s.addColorStop(1, ['#ff4fae', '#28c8ff', '#ffb02c', '#4fff9a'][k]); g.fillStyle = s; g.fillRect(0, 0, w, h);
    if (k === 0) { g.strokeStyle = '#38e0ff'; g.lineWidth = 2; for (let i = -9; i < 10; i++) { g.beginPath(); g.moveTo(w / 2 + i * 8, h * 0.5); g.lineTo(w / 2 + i * 46, h); g.stroke(); } for (let i = 0; i < 7; i++) { const y = h * (0.5 + 0.5 * (i / 7) ** 2); g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(w / 2, h * 0.4, 34, 0, 7); g.fill(); }
    else if (k === 1) for (let i = 0; i < 30; i++) { g.fillStyle = ['#fff', '#ffe14f', '#ff4f7b'][i % 3]; g.fillRect(24 + i % 8 * 27, 26 + (i >> 3) * 26, 16, 12); } else if (k === 2) for (let i = 0; i < 40; i++) { g.fillStyle = ['#ff4f7b', '#38e0ff', '#ffe14f', '#7dff6a'][rnd(0, 4) | 0]; g.fillRect(48 + (i % 8) * 20, h - 24 - (i >> 3) * 20 * (0.6 + rnd(0, 0.6)), 18, 18); } else { g.fillStyle = '#0a1a12'; g.fillRect(30, h * 0.6, w - 60, 30); g.fillStyle = '#ff4f4f'; g.fillRect(w * 0.4, h * 0.62, 60, 22); }
    say(['REAR UP', 'STAR ROW', 'STACKS', 'BIG RIG'][k], w / 2, 22, 30, '#fff', 'center', 'italic 800');
  });
  cell('plate', (w, h) => { g.fillStyle = accent; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 46) { g.fillStyle = paper; g.fillRect(x, 0, 23, h); } });
}
const cell = (g, name) => { const [x, y, w, h] = SHEET[name], uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + 2 + uv.getX(i) * (w - 4)) / 1024, 1 - (y + 2 + (1 - uv.getY(i)) * (h - 4)) / 1024); return g; };

// ---------------------------------------------------------------- what each kind of shop is like
// floor and wall: how they are painted. tones: neon, paper and a strong colour. light: the lamps' colour.
export const STYLE = {
  coffee: { floor: ['wood', '#7d5231'], wall: { paint: '#e4d8c4', clad: '#8d5742', kind: 'brick', to: 0.99 }, tones: ['#ffb35c', '#efe6d8', '#d98f3f'], light: '#ffd9a8', wood: '#6d4a30', top: '#d9cdbb' },
  tacos: { floor: ['check', '#e8d9b8', '#b5502f'], wall: { paint: '#e0a83a', clad: '#2f7f86' }, tones: ['#ff5a3c', '#ffe9b0', '#ffd34f'], light: '#ffe0b0', wood: '#8a3a28', top: '#e6d6b4' },
  pizza: { floor: ['check', '#efe9dd', '#8f2b24'], wall: { paint: '#f0e4cc', clad: '#a8322a' }, tones: ['#ff4a3a', '#f6eedd', '#ff6a4a'], light: '#ffddaa', wood: '#7a2a22', top: '#cfd3d4' },
  barber: { floor: ['check'], wall: { paint: '#dfe5e6', clad: '#f2f0ea' }, tones: ['#5ec8ff', '#ffffff', '#c8413a'], light: '#fff1de', wood: '#27323f', top: '#e6e3dc' },
  bikes: { floor: ['concrete'], wall: { paint: '#c9c8c2', clad: '#50565d', kind: 'board' }, tones: ['#ffd02e', '#22252a', '#f2c521'], light: '#f4f3ea', wood: '#4a3a2c', top: '#7a5b3a' },
  diner: { floor: ['check'], wall: { paint: '#d8e4e2', clad: '#b3232b' }, tones: ['#ff5f8a', '#fff3e0', '#ff6a5c'], light: '#ffeccb', wood: '#b3232b', top: '#e8e8e4' },
  tattoo: { floor: ['wood', '#3a2a22'], wall: { paint: '#2b2529', clad: '#191a1e', kind: 'board' }, tones: ['#ff3f74', '#e6dccb', '#ff4f7b'], light: '#ffd2c0', wood: '#1d1b1e', top: '#5a2030' },
  ice: { floor: ['check', '#fff3ea', '#f3b0c0'], wall: { paint: '#fdf0e6', clad: '#a8dcd2' }, tones: ['#ff8fb4', '#fff7ee', '#ff86a6'], light: '#fff0df', wood: '#f2f0ea', top: '#f6b8c8' },
  arcade: { floor: ['carpet'], wall: { paint: '#241a44', clad: '#120d26', kind: 'board' }, tones: ['#38e0ff', '#14102a', '#ff4fc0'], light: '#b48cff', wood: '#1c1636', top: '#38e0ff' },
  market: { floor: ['stone', '#d6d4cc'], wall: { paint: '#eef0e8', clad: '#cfe0cf' }, tones: ['#4fff8a', '#ffffff', '#57c878'], light: '#f4fff4', wood: '#2c6a45', top: '#dcdcd4' },
  lobby: { floor: ['stone', '#d9cbb2'], wall: { paint: '#ead9b8', clad: '#6a452a', kind: 'board', to: 0.42 }, tones: ['#ffcf7a', '#f3e6cc', '#e0b25c'], light: '#ffe0ae', wood: '#5a3820', top: '#e8dcc6' },
  surf: { floor: ['wood', '#b48d62'], wall: { paint: '#d6ebe8', clad: '#4b9aa0', kind: 'board' }, tones: ['#38ffd8', '#f4ead2', '#ff9a5c'], light: '#fff0d6', wood: '#8a6a48', top: '#e9dcc0' },
};
const GOODS = { surf: ['#e9c43b', '#d9512c', '#f4ead2', '#39a0c8'], coffee: ['#c9a27a', '#6d4a30', '#efe6d8', '#2f3a34'], market: ['#e0a81c', '#c9391f', '#3f8f4a', '#f2efe6', '#2f6fb0', '#e8622c', '#7a3f8f'], barber: ['#b8322c', '#ffffff', '#27507a', '#c9a24f'], tattoo: ['#7a2438', '#c9c2b8', '#30303a'], arcade: ['#ff4fc0', '#5ef0ff', '#ffe14f', '#7a4fff'], bikes: ['#d9512c', '#c9ccd0', '#2f6f9a', '#f2c521', '#16171a'], ice: ['#f7d9a8', '#f39ab0', '#a8dcc8', '#8a5a3c', '#8fb8ff', '#fff4d8'], tacos: ['#5fae4e', '#d9512c', '#f0d9a0'], pizza: ['#e0b04a', '#c8402c', '#f2ead8'], diner: ['#c02c2c', '#efe6d8', '#6f8f96'], lobby: ['#4c7a4a', '#c9a24f', '#8a5a34'] };

class Plan {
  constructor(name, w) {
    Object.assign(this, { name, w, m: new Mesher(), solid: [], folk: [], style: STYLE[name], half: w / 2, lift: null });
    this.keeper = [-w * 0.12, -DEEP + 4.2, Math.PI];
  }
  put(set, g, c, ...a) { this.m.add(set, g, c, a[0]?.isMatrix4 ? a[0] : at(...a)); return this; }
  block(x, z, w, d, tall = 99) { this.solid.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, tall }); }
  // Turned a quarter, everything of it is worked out in its own place and then moved.
  group(x, z, turn, f) {
    const real = this.m, own = new Mesher(), m = at(x, 0, z, turn), n = this.solid.length;
    this.m = own; f(); this.m = real;
    for (const k in own.sets) for (const [g, c] of own.sets[k]) { g.applyMatrix4(m); (real.sets[k] ||= []).push([g, c]); }
    for (const b of this.solid.slice(n)) { const p = [[b.x0, b.z0], [b.x1, b.z1]].map(([px, pz]) => new THREE.Vector3(px, 0, pz).applyMatrix4(m)); Object.assign(b, { x0: Math.min(p[0].x, p[1].x), x1: Math.max(p[0].x, p[1].x), z0: Math.min(p[0].z, p[1].z), z1: Math.max(p[0].z, p[1].z) }); }
  }
  counter(x, z, long, { front = this.style.wood, top = this.style.top, deep = 2.6, high = 3.2, ribs = true } = {}) {
    this.put('prop', box(long, high - 0.2, deep - 0.4), front, x, high / 2 - 0.1, z).put('shine', box(long + 0.3, 0.24, deep), top, x, high, z).put('prop', box(long - 0.2, 0.4, deep - 0.7), '#141416', x, 0.2, z);
    if (ribs) for (let k = 0; k < long / 1.6; k++) this.put('prop', box(0.12, high - 0.7, 0.1), front, x - long / 2 + 0.8 + k * 1.6, high / 2, z + deep / 2 - 0.17);
    this.block(x, z, long + 0.3, deep, high);
  }
  // Shelves full of things, against a wall. The back is at z, and it faces +z.
  shelf(x, z, long, { high = 8.6, rows = 4, goods = GOODS[this.name], frame = this.style.wood, kind = 'mix', from = 1.2, deep = 1.4 } = {}) {
    for (const s of [1, -1]) this.put('prop', box(0.18, high, deep), frame, x + s * long / 2, high / 2, z + deep / 2);
    this.put('prop', box(long, high, 0.12), frame, x, high / 2, z + 0.06);
    for (let r = 0; r <= rows; r++) {
      const y = from + r * (high - from) / rows; this.put('prop', box(long, 0.14, deep), frame, x, y, z + deep / 2);
      if (r === rows) break;
      const room = (high - from) / rows - 0.35;
      for (let q = -long / 2 + 0.3; q < long / 2 - 0.4;) {
        const c = one(goods), h = room * rnd(0.45, 0.95), t = rnd(0.28, 0.75), n = 1 + rnd(0, 3) | 0;
        for (let k = 0; k < n && q < long / 2 - 0.4; k++) {
          const px = x + q + t / 2, pz = z + deep * 0.55 + rnd(-0.1, 0.1);
          if (kind === 'cup' || kind === 'mix' && t < 0.42) { this.put('shine', tube(t * 0.46, h, 9), c, px, y + 0.07 + h / 2, pz); if (h > 1) this.put('prop', tube(t * 0.2, 0.2, 7), '#e9e6de', px, y + 0.17 + h, pz); }
          else { this.put('prop', box(t, h, deep * 0.6), c, px, y + 0.07 + h / 2, pz); this.put('prop', box(t * 0.7, h * 0.34, 0.02), '#f2eee4', px, y + 0.07 + h * 0.58, pz + deep * 0.3 + 0.012); }
          q += t + rnd(0.04, 0.12);
        }
      }
    }
    this.block(x, z + deep / 2, long, deep, high);
  }
  table(x, z, { r = 1.5, high = 2.6, top = this.style.top, leg = '#2a2b2e', chairs = 2, turn = 0, seat = this.style.wood } = {}) {
    this.put('shine', tube(r, 0.16, 28), top, x, high, z).put('prop', tube(0.13, high, 8), leg, x, high / 2, z).put('prop', tube(0.8, 0.12, 20), leg, x, 0.07, z);
    this.put('prop', tube(0.24, 0.5, 9), one(GOODS[this.name]), x + rnd(-0.5, 0.5), high + 0.33, z + rnd(-0.5, 0.5));
    this.block(x, z, r * 1.7, r * 1.7, high);
    for (let k = 0; k < chairs; k++) { const a = turn + k / chairs * Math.PI * 2, cx = x + Math.sin(a) * (r + 1.15), cz = z + Math.cos(a) * (r + 1.15); this.chair(cx, cz, a, seat); }
  }
  chair(x, z, turn, c = this.style.wood) { // looks at whatever is behind +z turned round
    const m = at(x, 0, z, turn), p = (g, col, ...a) => this.put('prop', g, col, m.clone().multiply(at(...a)));
    p(box(1.35, 0.16, 1.3), c, 0, 1.5, 0); p(box(1.3, 1.2, 0.13), c, 0, 2.7, 0.62, 0, 0.12);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) p(box(0.1, 1.5, 0.1), '#232427', sx * 0.58, 0.75, sz * 0.55);
    for (const s of [1, -1]) p(box(0.1, 1.2, 0.1), '#232427', s * 0.55, 2.1, 0.6, 0, 0.12);
    this.block(x, z, 1.2, 1.2, 1.6);
  }
  stool(x, z, c, high = 2.3) { this.put('shine', tube(0.66, 0.34, 20), c, x, high, z).put('shine', tube(0.68, 0.1, 20), '#d9dbdd', x, high - 0.18, z).put('shine', tube(0.13, high, 8), '#c4c7ca', x, high / 2, z).put('shine', tube(0.62, 0.1, 18), '#c4c7ca', x, 0.06, z); this.block(x, z, 1.1, 1.1, high); }
  booth(x, z, c) { // two benches with a table between them, along x
    for (const s of [1, -1]) { this.put('shine', box(1.6, 0.6, 4), c, x + s * 2.5, 1.45, z).put('shine', box(0.6, 2.6, 4), c, x + s * 3.4, 2.7, z).put('prop', box(1.9, 1.2, 4), '#26262a', x + s * 2.6, 0.6, z); for (let k = -1; k < 2; k++) this.put('prop', box(0.05, 2.3, 0.06), '#5a1016', x + s * 3.09, 2.75, z + k * 1.1); }
    this.put('shine', box(2.7, 0.18, 3.7), '#eceae4', x, 2.55, z).put('shine', box(2.76, 0.12, 3.76), '#b9bdc0', x, 2.42, z).put('prop', tube(0.16, 2.5, 8), '#8d9094', x, 1.25, z).put('prop', tube(0.14, 0.7, 8), '#b3231b', x + 0.3, 2.98, z - 1.4).put('prop', tube(0.14, 0.7, 8), '#e2b32c', x - 0.1, 2.98, z - 1.4).put('shine', box(0.5, 0.5, 0.34), '#d9dbdd', x - 0.6, 2.88, z - 1.4);
    this.block(x, z, 7.6, 4, 2.6);
  }
  plant(x, z, size = 1) {
    this.put('prop', tube(0.55 * size, 1.4 * size, 14, 0.75 * size), '#b9653f', x, 0.7 * size, z).put('prop', tube(0.68 * size, 0.1, 14), '#2a1d14', x, 1.36 * size, z);
    for (let k = 0; k < 13; k++) { const a = k * 2.4, l = rnd(1.8, 3.4) * size, g = new THREE.PlaneGeometry(0.62 * size, l, 1, 3).translate(0, l / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getY(i) / l; p.setX(i, p.getX(i) * Math.sin(0.35 + v * 2.6)); p.setZ(i, v * v * l * 0.42); } g.computeVertexNormals(); this.put('prop', g, one(['#3f6b34', '#4f7f3c', '#2f5a30', '#6a9448']), at(x, 1.3 * size, z, a, rnd(0.1, 0.65))); }
    this.block(x, z, 1.3 * size, 1.3 * size, 3);
  }
  poster(name, x, y, z, w, h, turn = 0) { const m = at(x, y, z, turn); this.put('print', cell(new THREE.PlaneGeometry(w, h), name), '#fff', m.clone().multiply(at(0, 0, 0.09))).put('prop', box(w + 0.3, h + 0.3, 0.12), '#2a2320', m); }
  neon(x, y, z, w, turn = 0) { this.put('neon', cell(new THREE.PlaneGeometry(w, w / 2), 'neon'), '#fff', x, y, z, turn); }
  pendant(x, z, y = 8.6, c = '#1f2022') { this.put('prop', tube(0.03, HIGH - y, 4), '#111', x, (HIGH + y) / 2, z).put('prop', new THREE.CylinderGeometry(0.18, 0.95, 0.8, 18, 1, true), c, x, y, z).put('glow', new THREE.SphereGeometry(0.36, 12, 8), this.style.light, x, y - 0.3, z); }
  seat3(x, z, turn, c) { this.group(x, z, turn, () => { this.put('prop', box(6.4, 1, 2.6), c, 0, 1.1, 0).put('prop', box(6.4, 2.2, 0.7), c, 0, 2.2, -1.1); for (const s of [1, -1]) this.put('prop', box(0.6, 1.7, 2.6), c, s * 3.1, 1.5, 0); for (let k = -1; k < 2; k++) this.put('prop', box(1.8, 0.4, 1.9), new THREE.Color(c).offsetHSL(0, 0, 0.04), k * 1.85, 1.75, 0.2); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) this.put('prop', box(0.2, 0.6, 0.2), '#2a1a10', a * 2.9, 0.3, b); this.block(0, 0, 6.6, 2.8, 2.4); }); }
  boards(n = 1) { for (let i = 0; i < n; i++) this.poster('menu', this.keeper[0] + (i - (n - 1) / 2) * 9, 9.2, -DEEP + 0.25, 8.6, 5.2); }
  someone(x, z, yaw, act = 'stand') { this.folk.push({ x, z, yaw, act }); }
}
const LAY = {
  coffee(p, w, h) {
    const x = p.keeper[0]; p.counter(x, -DEEP + 7.5, w * 0.56); p.boards(1);
    for (const s of [1, -1]) p.shelf(x + s * w * 0.27, -DEEP + 0.3, 4.4, { high: 7.4, rows: 3, kind: 'cup', from: 3.6 });
    p.counter(x - w * 0.16, -DEEP + 1.6, 6, { high: 3 });
    p.put('shine', box(3.2, 1.8, 1.6), '#c9ccd0', x - w * 0.2, 4.2, -DEEP + 7.4).put('shine', box(3.3, 0.2, 1.7), '#2a2b2e', x - w * 0.2, 5.15, -DEEP + 7.4); for (const s of [-0.9, 0.1, 1.1]) p.put('shine', tube(0.12, 0.9, 8), '#1c1c1e', x - w * 0.2 + s, 4.1, -DEEP + 6.4).put('prop', tube(0.22, 0.4, 10), '#f0ece4', x - w * 0.2 + s, 5.4, -DEEP + 7.4);
    p.put('glass', box(5, 1.8, 1.8), '#dfeaec', x + w * 0.13, 4.25, -DEEP + 7.5); for (let k = 0; k < 10; k++) p.put('prop', new THREE.SphereGeometry(0.34, 9, 6).scale(1.2, 0.6, 1), one(['#b8763a', '#8a4f28', '#d9a35c']), x + w * 0.13 - 2 + (k % 5), 3.6 + (k > 4 ? 0.8 : 0), -DEEP + 7.5);
    for (const [tx, tz] of [[-0.3, -9], [-0.32, -16.5], [0.02, -12.5]]) p.table(tx * w, tz, { turn: rnd(0, 3) }); p.table(w * 0.33, -17, { chairs: 2 });
    for (let k = -1; k < 2; k++) p.pendant(x + k * 3.6, -DEEP + 8, 9.4); p.pendant(-0.3 * w, -9); p.pendant(-0.32 * w, -16.5); p.plant(-h + 1.2, -3); p.plant(h - 1.4, -DEEP + 10, 1.2); p.neon(h - 0.3, 8.6, -14, 8, -Math.PI / 2); p.poster('p0', -h + 0.25, 7.4, -12, 3.4, 4.4, Math.PI / 2); p.poster('p1', -h + 0.25, 7.4, -17.5, 3.4, 4.4, Math.PI / 2);
    p.someone(x + 1.5, -DEEP + 11.6, 0.1, 'film'); p.someone(-0.3 * w + 3, -9, 1.5);
  },
  tacos(p, w, h) {
    const x = p.keeper[0]; p.counter(x, -DEEP + 7.5, w * 0.6, { front: '#2f7f86' }); p.boards(1); p.counter(x + w * 0.2, -DEEP + 1.7, w * 0.3, { front: '#a9adb0', top: '#5a5d60', ribs: false });
    p.put('shine', box(w * 0.3, 1.2, 3.4), '#c3c6c9', x + w * 0.2, 8.6, -DEEP + 1.9).put('shine', box(w * 0.14, 4, 2), '#c3c6c9', x + w * 0.2, 11, -DEEP + 1.4); for (let k = 0; k < 6; k++) p.put('prop', new THREE.SphereGeometry(0.5, 10, 5).scale(1, 0.3, 1), one(['#7a3a1e', '#c98a3a', '#5a8a3a']), x + w * 0.09 + k * 1.1, 3.4, -DEEP + 1.8);
    for (let k = 0; k < 5; k++) p.put('shine', tube(0.42, 0.7, 14), one(['#c9391f', '#4f9a3a', '#f0e2c0', '#e0a81c']), x - 5 + k * 1.1, 3.6, -DEEP + 7.4);
    for (let r = 0; r < 4; r++) for (let k = 0; k < w / 1.7; k++) p.put('prop', new THREE.PlaneGeometry(1.3, 1.3), ['#ff4f7b', '#ffd23f', '#38b8a8', '#ff8a3c', '#7a5fd0'][(k + r * 2) % 5], -h + 1 + k * 1.7, 11.2 + 0.7 * Math.cos(k / w * 8 + r), -6 - r * 6);
    for (const [tx, tz] of [[-0.3, -8], [-0.3, -15.5], [0.08, -12], [0.36, -18]]) p.table(tx * w, tz, { chairs: 2, turn: 1.57, top: one(['#38b8a8', '#e8622c', '#f0c23a']), seat: one(['#2f7f86', '#d9512c']) });
    p.plant(-h + 1.2, -2.6); p.neon(-h + 0.3, 8.8, -13, 9, Math.PI / 2); p.poster('p2', h - 0.25, 7.6, -14, 3.4, 4.4, -Math.PI / 2); for (let k = -1; k < 2; k++) p.pendant(x + k * 4, -DEEP + 8, 9.2, '#d9512c');
    p.someone(x - 1.2, -DEEP + 11.4, 0); p.someone(0.08 * w + 2.8, -12.4, 1.4, 'film'); p.someone(-0.3 * w + 2.6, -15.5, 1.5);
  },
  pizza(p, w, h) {
    const x = p.keeper[0]; p.counter(x, -DEEP + 7.5, w * 0.58); p.boards(1);
    const ox = x + w * 0.3; p.put('prop', new THREE.SphereGeometry(3.4, 20, 12, 0, 6.283, 0, 1.57), '#b0573a', ox, 2.6, -DEEP + 3).put('prop', box(6.8, 2.7, 5.4), '#8f3a28', ox, 1.35, -DEEP + 2.8).put('prop', box(2.6, 1.7, 0.6), '#140a06', ox, 3.5, -DEEP + 5.9).put('glow', box(2, 1, 0.1), '#ff8a2c', ox, 3.3, -DEEP + 6.22).put('prop', tube(0.7, 8, 12), '#7a3324', ox, 9, -DEEP + 2.4); p.block(ox, -DEEP + 3, 7, 6, 9);
    for (let k = 0; k < 3; k++) { const px = x - 4 + k * 3.4; p.put('shine', tube(1.4, 0.1, 24), '#c9ccd0', px, 3.42, -DEEP + 7.5).put('prop', tube(1.28, 0.16, 24), '#d9a04a', px, 3.52, -DEEP + 7.5).put('prop', tube(1.1, 0.18, 24), '#c8402c', px, 3.54, -DEEP + 7.5); for (let i = 0; i < 9; i++) p.put('prop', tube(0.17, 0.05, 9), i % 3 ? '#f2dc9a' : '#7a1c14', px + Math.cos(i * 2.4) * 0.2 * Math.sqrt(i) * 1.6, 3.65, -DEEP + 7.5 + Math.sin(i * 2.4) * 0.2 * Math.sqrt(i) * 1.6); }
    for (let k = 0; k < 9; k++) p.put('prop', box(2.4, 0.26, 2.4), k % 4 ? '#d8c2a0' : '#c9b08a', x - w * 0.24 + rnd(-0.08, 0.08), 3.4 + k * 0.27, -DEEP + 1.8, rnd(-0.05, 0.05)); p.counter(x - w * 0.2, -DEEP + 1.7, 5);
    for (const z of [-6, -11.6, -17.2]) p.booth(-h + 4.2, z, '#a3262a'); p.table(0.16 * w, -16, { top: '#eceae4' }); for (const z of [-6, -11.6, -17.2]) p.pendant(-h + 4.2, z, 7.8, '#a3262a');
    p.neon(h - 0.3, 8.6, -14, 8, -Math.PI / 2); p.poster('p3', -h + 0.25, 8.4, -8.8, 3.2, 4.2, Math.PI / 2); p.poster('p1', -h + 0.25, 8.4, -14.4, 3.2, 4.2, Math.PI / 2); p.someone(x + 1, -DEEP + 11.4, 0.2); p.someone(x + 4.2, -DEEP + 12.4, 0.5, 'film');
  },
  barber(p, w, h) {
    p.keeper = [-h + 6.8, -15, Math.PI / 2 + 0.4]; p.counter(w * 0.12, -DEEP + 6, w * 0.4); p.poster('menu', w * 0.12, 9, -DEEP + 0.25, 8.6, 5.2); p.shelf(w * 0.12, -DEEP + 0.3, w * 0.36, { high: 5.6, rows: 2 });
    for (let k = 0; k < 4; k++) {
      const z = -6 - k * 6.4; p.put('mirror', new THREE.PlaneGeometry(3.6, 5), '#fff', -h + 0.32, 6.6, z, Math.PI / 2).put('prop', box(0.2, 5.4, 4), '#1f2a36', -h + 0.2, 6.6, z).put('shine', box(1.3, 0.2, 4.2), '#e8e6e0', -h + 0.9, 3.6, z).put('prop', box(1.1, 1.2, 4), '#27323f', -h + 0.8, 2.9, z); for (const s of [1, -1]) p.put('glow', box(0.12, 4.8, 0.14), '#fff4e0', -h + 0.36, 6.6, z + s * 2.1); for (let i = 0; i < 5; i++) p.put('shine', tube(0.14, rnd(0.5, 0.9), 8), one(GOODS.barber), -h + 0.9, 4.05, z - 1.6 + i * 0.7);
      const c = '#7a1f22', x = -h + 4.4; p.put('shine', tube(1, 0.18, 22), '#c9ccd0', x, 0.1, z).put('shine', tube(0.3, 1.6, 12), '#c9ccd0', x, 0.9, z).put('shine', box(2, 0.6, 2.1), c, x, 1.95, z).put('shine', box(0.5, 2.9, 2), c, x + 1, 3.5, z, 0, 0, -0.14).put('shine', box(0.5, 0.8, 1.1), c, x + 1.25, 5.3, z, 0, 0, -0.14).put('shine', box(0.16, 1.3, 1.3), '#c9ccd0', x - 1.2, 0.9, z, 0, 0, 0.5); for (const s of [1, -1]) p.put('shine', box(1.7, 0.24, 0.32), '#e6e3dc', x, 2.9, z + s * 1.12).put('shine', box(0.16, 1, 0.2), '#c9ccd0', x - 0.6, 2.4, z + s * 1.12); p.block(x + 0.1, z, 2.8, 2.5, 3);
    }
    p.group(h - 1.8, -14, -Math.PI / 2, () => { for (let k = -1; k < 2; k++) p.chair(k * 2.1, 0, Math.PI, '#26333f'); }); p.poster('p1', h - 0.25, 7.6, -11, 3.4, 4.4, -Math.PI / 2); p.poster('p3', h - 0.25, 7.6, -17, 3.4, 4.4, -Math.PI / 2); p.neon(w * 0.18, 10.6, -DEEP + 9, 7); p.plant(h - 1.3, -DEEP + 9);
    p.put('shine', tube(0.4, 4.6, 18), '#fff', -h + 1, 6, -1.4); for (let k = 0; k < 9; k++) p.put('shine', new THREE.TorusGeometry(0.4, 0.07, 6, 24), k % 2 ? '#c8302c' : '#27507a', -h + 1, 4 + k * 0.5, -1.4, 0, 1.35); for (const y of [3.6, 8.4]) p.put('shine', tube(0.52, 0.3, 18), '#c9ccd0', -h + 1, y, -1.4); p.someone(h - 4, -16.6, -1.5, 'film');
  },
  bikes(p, w, h) {
    const x = p.keeper[0]; p.counter(x, -DEEP + 8, w * 0.42, { front: '#33373c', top: '#8a6440' }); p.poster('menu', x, 9.4, -DEEP + 0.25, 7.4, 4.6); p.counter(x + w * 0.02, -DEEP + 1.6, w * 0.6, { front: '#4a3a2c', top: '#8a6440' });
    for (let k = 0; k < 26; k++) { const l = rnd(0.9, 2); p.put('shine', box(0.13, l, 0.1), one(['#c9ccd0', '#8d9094', '#d9512c', '#f2c521']), x - w * 0.42 + k * 0.42, 5.6, -DEEP + 0.42).put('shine', tube(0.17, 0.1, 8), '#c9ccd0', x - w * 0.42 + k * 0.42, 5.6 + l / 2, -DEEP + 0.42, 0, 1.57); }
    const tyre = (px, y, z, turn) => p.put('prop', new THREE.TorusGeometry(0.92, 0.22, 9, 24), '#141416', px, y, z, turn).put('shine', new THREE.TorusGeometry(0.74, 0.06, 6, 24), one(['#c9ccd0', '#c9a24f', '#d9512c']), px, y, z, turn);
    for (let r = 0; r < 3; r++) { for (let k = 0; k < 6; k++) tyre(-h + 1.4, 1.3 + r * 2.7, -5 - k * 1.5, 0.12); p.put('prop', box(1.6, 0.14, 10), '#3a3f45', -h + 1.3, 0.3 + r * 2.7, -8.8); } p.block(-h + 1.2, -8.8, 2.4, 10.4, 8);
    for (let k = 0; k < 5; k++) tyre(h - 0.5, 8.4, -8 - k * 3, Math.PI / 2); p.shelf(h - 4.2, -DEEP + 0.3, 5.6, { high: 9, rows: 4 }); p.put('prop', box(5.4, 0.4, 9.6), '#d8d5cc', 0.02 * w, 0.2, -10.5); p.put('prop', box(5.4, 0.4, 9.6), '#d8d5cc', w * 0.27, 0.2, -15.5, 0.25); p.block(0.02 * w, -10.5, 3, 7.4, 4); p.block(w * 0.27, -15.5, 3, 7.4, 4); p.show = [[0.02 * w, 0.42, -10.5 + 2.6, 0], [w * 0.27 + 0.6, 0.42, -15.5 + 2.6, 0.25]];
    p.put('prop', box(2.6, 3.4, 1.6), '#c8302c', -h + 1.6, 1.9, -17); for (let k = 0; k < 5; k++) p.put('shine', box(0.06, 0.1, 1.2), '#e6e3dc', -h + 2.93, 0.8 + k * 0.6, -17); p.block(-h + 1.6, -17, 2.7, 1.7, 3.6); p.neon(-h + 0.3, 9.6, -20, 8, Math.PI / 2); p.poster('p3', h - 0.25, 5.4, -14, 3, 3.9, -Math.PI / 2); p.someone(x + 5.4, -DEEP + 13, -0.4);
  },
  diner(p, w, h) {
    const x = p.keeper[0]; p.counter(x, -DEEP + 8, w * 0.7, { front: '#b3232b', deep: 2.8 }); for (let k = 0; k < 6; k++) p.stool(x - w * 0.3 + k * w * 0.12, -DEEP + 10.9, '#c02c34'); p.put('shine', box(w * 0.71, 0.3, 0.1), '#dfe2e4', x, 2.8, -DEEP + 9.42);
    p.boards(1); p.counter(x, -DEEP + 1.7, w * 0.7, { front: '#c3c6c9', top: '#dfe2e4', ribs: false }); for (let k = 0; k < 2; k++) p.put('shine', tube(0.7, 1.7, 16), '#c9ccd0', x - 6 + k * 2, 4.1, -DEEP + 1.7).put('glow', box(0.2, 0.2, 0.05), '#ff4a3a', x - 6 + k * 2, 4, -DEEP + 2.42); p.put('glass', box(3.4, 2.2, 1.7), '#e4eef0', x + w * 0.22, 4.4, -DEEP + 8); for (let k = 0; k < 3; k++) p.put('prop', tube(0.6, 0.35, 16, 0.7), one(['#c9813a', '#8a2f3a', '#e6c06a']), x + w * 0.22 - 1 + k, 3.6 + (k % 2) * 0.9, -DEEP + 8);
    for (const z of [-5.4, -11, -16.6]) p.booth(-h + 4.2, z, '#c02c34'); for (const z of [-5.4, -11, -16.6]) p.pendant(-h + 4.2, z, 8, '#e8e8e4');
    const jx = h - 1.7, jz = -15; p.put('shine', box(2.2, 5, 3.4), '#5a2a1c', jx, 2.5, jz).put('shine', new THREE.CylinderGeometry(1.7, 1.7, 2.2, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), '#5a2a1c', jx, 5, jz); for (const [r, c] of [[1.55, '#ff4fa0'], [1.25, '#ffd23f'], [0.95, '#38e0ff']]) p.put('glow', new THREE.TorusGeometry(r, 0.09, 6, 24, Math.PI), c, jx - 1.14, 5, jz, Math.PI / 2); for (const s of [1, -1]) p.put('glow', box(0.1, 3.4, 0.16), '#ff4fa0', jx - 1.13, 3, jz + s * 1.5); p.put('glow', box(0.08, 1, 2), '#ffe6b0', jx - 1.13, 4, jz); p.block(jx, jz, 2.4, 3.6, 7); p.neon(x + 1, 11, -DEEP + 9.6, 7);
    p.poster('p2', -h + 0.25, 8.6, -8.2, 3, 3.9, Math.PI / 2); p.poster('p0', -h + 0.25, 8.6, -13.8, 3, 3.9, Math.PI / 2); p.someone(x + w * 0.36, -DEEP + 12.5, 0.6); p.someone(w * 0.2, -9, 1.2, 'film');
  },
  tattoo(p, w, h) {
    p.keeper = [-w * 0.2, -19, -1.7]; p.counter(w * 0.16, -DEEP + 6.4, w * 0.42); p.poster('menu', w * 0.16, 9, -DEEP + 0.25, 8, 4.8);
    for (let i = 0; i < 15; i++) p.poster('p' + i % 4, -h + 0.25, i % 3 * 2.9 + 4.4, -5 - (i / 3 | 0) * 2.7, 2, 2.6, Math.PI / 2);
    for (const z of [-18, -26]) { const x = -h + 4.4; p.put('shine', box(2.4, 0.5, 6.4), '#26262a', x, 2.5, z).put('shine', box(2.3, 0.5, 2.2), '#26262a', x, 3.1, z - 2.6, 0, 0.5).put('shine', tube(0.24, 2.2, 10), '#c9ccd0', x, 1.2, z).put('shine', tube(1.1, 0.2, 18), '#c9ccd0', x, 0.1, z).put('shine', tube(0.05, 5, 6), '#c9ccd0', x - 1.7, 5, z + 1).put('shine', tube(0.7, 0.4, 14, 0.3), '#1c1c1e', x - 0.9, 7.3, z + 1).put('glow', tube(0.58, 0.06, 14), '#fff4e4', x - 0.9, 7.08, z + 1); p.block(x, z, 2.6, 6.8, 3); }
    p.stool(-w * 0.2 - 1.4, -21.6, '#1f1f23'); p.shelf(h - 4.6, -DEEP + 0.3, 5.4, { high: 7, rows: 3 }); p.neon(h - 0.3, 8.6, -13, 10, -Math.PI / 2); p.seat3(h - 1.7, -12, -Math.PI / 2, '#5a1c28'); p.pendant(w * 0.16, -DEEP + 7, 9); p.pendant(0, -10, 9); p.plant(-h + 1.2, -DEEP + 3, 1.1); p.put('prop', box(9, 0.06, 6), '#6a1f2c', w * 0.1, 0.05, -11.5); p.someone(w * 0.14, -13, -0.6);
  },
  ice(p, w, h) {
    const x = p.keeper[0], z = -DEEP + 8, long = w * 0.62; p.counter(x, z, long, { front: '#f6b8c8', top: '#fdfaf4', high: 3 }); p.boards(1); p.put('glass', box(long * 0.8, 1.5, 2.2), '#e4f0f2', x, 3.95, z); for (let k = 0; k < 14; k++) p.put('shine', tube(0.5, 0.3, 14), '#d9dbdd', x - long * 0.36 + (k % 7) * long * 0.12, 3.3, z - 0.55 + (k > 6 ? 1.1 : 0)).put('prop', new THREE.SphereGeometry(0.46, 12, 7).scale(1, 0.6, 1), GOODS.ice[k % 6], x - long * 0.36 + (k % 7) * long * 0.12, 3.5, z - 0.55 + (k > 6 ? 1.1 : 0));
    for (let k = 0; k < 6; k++) p.put('prop', new THREE.ConeGeometry(0.34, 1.1, 10).rotateX(Math.PI), '#d9a35c', x + long * 0.45, 3.9 + k * 0.3, z); p.shelf(x - w * 0.24, -DEEP + 0.3, 5, { high: 7, rows: 3, kind: 'cup' });
    const cx = h - 2.2, cz = -DEEP + 13; p.put('prop', new THREE.ConeGeometry(1.2, 4, 16).rotateX(Math.PI), '#d9a35c', cx, 3.4, cz); GOODS.ice.slice(1, 4).forEach((c, k) => p.put('prop', new THREE.SphereGeometry(1.35 - k * 0.2, 16, 12), c, cx, 6 + k * 1.5, cz)); p.put('prop', tube(1.2, 0.3, 18), '#f2f0ea', cx, 0.15, cz).put('prop', tube(0.2, 1.6, 8), '#f2f0ea', cx, 0.9, cz); p.block(cx, cz, 2.4, 2.4, 9);
    for (const [tx, tz] of [[-0.3, -7], [-0.3, -14], [0.06, -11]]) p.table(tx * w, tz, { top: '#fff', seat: one(['#f39ab0', '#a8dcc8']), turn: rnd(0, 3) }); for (let k = 0; k < 4; k++) p.pendant(-w * 0.34 + k * w * 0.2, -11, 9.6, ['#f39ab0', '#a8dcc8', '#f7d9a8', '#8fb8ff'][k]); p.neon(-h + 0.3, 9, -13, 9, Math.PI / 2); p.poster('p2', h - 0.25, 7.6, -11, 3.4, 4.4, -Math.PI / 2); p.someone(x + 2, z + 4, 0.1); p.someone(x - 0.8, z + 4.6, -0.2, 'film');
  },
  arcade(p, w, h) {
    const cab = (x, z, turn, k) => p.group(x, z, turn, () => { const c = one(['#c8302c', '#2a62c8', '#f2c521', '#1c1c22', '#7a2fb0']); p.put('prop', box(2.3, 5.6, 2.2), c, 0, 2.8, -0.4).put('prop', box(2.3, 1.5, 2.6), c, 0, 6.6, -0.2).put('prop', box(2.3, 2.6, 2.4), c, 0, 1.4, 0.3).put('screen', cell(new THREE.PlaneGeometry(1.9, 1.6), 'screen' + k % 4), '#fff', 0, 4.7, 0.76, 0, -0.18).put('screen', cell(new THREE.PlaneGeometry(2.1, 0.9), 'screen' + (k + 1) % 4), '#fff', 0, 6.7, 1.12).put('shine', box(2.2, 0.16, 1.1), '#141416', 0, 3.2, 1.2, 0, 0.16); for (let i = 0; i < 4; i++) p.put('glow', tube(0.09, 0.1, 8), one(['#ff4f4f', '#4fff8a', '#ffe14f', '#4fc8ff']), 0.1 + i * 0.24, 3.36, 1.25); p.put('shine', tube(0.05, 0.5, 6), '#c9ccd0', -0.6, 3.5, 1.2).put('shine', new THREE.SphereGeometry(0.14, 8, 6), '#c8302c', -0.6, 3.8, 1.2); for (const s of [1, -1]) p.put('glow', box(0.05, 7.2, 0.08), one(['#ff4fc0', '#38e0ff']), s * 1.18, 3.7, 0.72); p.block(0, 0.2, 2.4, 3.2, 7); });
    let k = 0; for (const z of [-5, -8, -11, -14, -17, -20]) cab(-h + 1.8, z, Math.PI / 2, k++); for (const z of [-12.5, -15.5, -18.5]) cab(h - 1.8, z, -Math.PI / 2, k++); for (let i = 0; i < 3; i++) { cab(-2.4 + i * 2.6, -13, 0, k++); cab(-2.4 + i * 2.6, -16.2, Math.PI, k++); }
    const x = p.keeper[0]; p.counter(x, -DEEP + 7, w * 0.5, { front: '#2a1f55', top: '#38e0ff' }); p.poster('menu', x, 9.4, -DEEP + 0.25, 8, 4.8); p.shelf(x + w * 0.3, -DEEP + 0.3, 5.6, { high: 8, rows: 4 }); for (const s of [1, -1]) p.put('glow', box(0.14, 0.14, DEEP - 1), s > 0 ? '#ff4fc0' : '#38e0ff', s * (h - 0.3), 11.6, -DEEP / 2); p.put('glow', box(w - 1, 0.14, 0.14), '#7a4fff', 0, 11.6, -DEEP + 0.4); p.neon(h - 0.35, 9.4, -7, 7, -Math.PI / 2); p.someone(-h + 4.6, -8, Math.PI / 2); p.someone(-h + 4.7, -17.2, Math.PI / 2 + 0.1); p.someone(0.4, -10, 0, 'cheer');
  },
  market(p, w, h) {
    p.keeper = [h - 2.4, -10, Math.PI / 2 + 0.9]; p.group(h - 5.2, -10.4, Math.PI / 2, () => { p.counter(0, 0, 7, { front: '#2c6a45' }); p.put('prop', box(1.5, 0.9, 1.2), '#26282c', 1.4, 3.8, 0).put('screen', cell(new THREE.PlaneGeometry(1.2, 0.8), 'screen1'), '#fff', 1.4, 4.7, -0.3, Math.PI, -0.2); for (let i = 0; i < 14; i++) p.put('prop', box(0.3, 0.5, 0.2), one(GOODS.market), -2.8 + i * 0.26, 3.6, 0.7 + (i % 2) * 0.24); });
    p.group(h - 0.35, -10.4, -Math.PI / 2, () => p.shelf(0, 0, 7, { high: 9, rows: 4 }));
    for (const x of [-h + 7.6, -h + 14.4]) if (x < h - 9) for (const s of [0, Math.PI]) p.group(x, -14, Math.PI / 2 + s, () => p.shelf(0, 0, 14, { high: 5.8, rows: 3, frame: '#d9dbdd' })); p.group(-h + 0.35, -13, Math.PI / 2, () => p.shelf(0, 0, 17, { high: 8.4, rows: 4, frame: '#d9dbdd' }));
    for (let k = 0; k < Math.floor(w / 4.4); k++) { const x = -h + 2.6 + k * 4.2; p.put('prop', box(4.1, 9.4, 2.6), '#e8eae6', x, 4.7, -DEEP + 1.4).put('glow', box(3.6, 0.2, 0.2), '#e8fff8', x, 8.9, -DEEP + 2.8).put('prop', box(3.7, 7.4, 0.1), '#2a3236', x, 4.6, -DEEP + 2.72); for (let r = 0; r < 4; r++) { p.put('prop', box(3.6, 0.1, 0.6), '#c9ccd0', x, 1.3 + r * 1.8, -DEEP + 3); for (let i = 0; i < 9; i++) p.put('shine', tube(0.17, 1.2, 8), one(['#2f6fb0', '#c9391f', '#3f8f4a', '#f2efe6', '#e0a81c']), x - 1.6 + i * 0.4, 1.95 + r * 1.8, -DEEP + 3); } p.put('glass', box(3.8, 7.6, 0.08), '#dcecee', x, 4.7, -DEEP + 3.5); } p.block(0, -DEEP + 1.8, w, 3.8, 9.6);
    p.neon(h - 0.4, 10.8, -10.4, 7, -Math.PI / 2); p.put('prop', box(2, 3, 2), '#c9391f', w * 0.08, 1.5, -3); p.block(w * 0.08, -3, 2, 2, 3); p.someone(-h + 11, -20, 0.6); p.someone(-h + 4, -14, -Math.PI / 2, 'film');
  },
  lobby(p, w, h) {
    const x = p.keeper[0]; p.counter(x, -DEEP + 7.5, w * 0.44, { front: '#5a3820', top: '#efe6d6', high: 3.6, deep: 2.8 }); p.poster('small', x, 9, -DEEP + 0.25, 6, 3); for (let r = 0; r < 3; r++) for (let k = 0; k < 8; k++) p.put('prop', box(0.8, 0.7, 0.3), '#3a2412', x - 3.4 + k * 0.96, 4.6 + r * 0.86, -DEEP + 0.4).put('shine', box(0.1, 0.4, 0.06), '#d9b25c', x - 3.4 + k * 0.96, 4.6 + r * 0.86, -DEEP + 0.6);
    p.put('shine', new THREE.SphereGeometry(0.3, 12, 6, 0, 6.3, 0, 1.57), '#e0b25c', x + 2.4, 3.74, -DEEP + 7.8).put('prop', box(1.6, 0.1, 1.1), '#f2eee4', x - 1.4, 3.76, -DEEP + 7.6);
    const lx = h - 4.4; p.put('shine', box(5.4, 9.4, 0.3), '#c9a860', lx, 4.7, -DEEP + 0.3).put('shine', box(2.2, 8.4, 0.2), '#d6d8da', lx - 1.14, 4.3, -DEEP + 0.5).put('shine', box(2.2, 8.4, 0.2), '#d6d8da', lx + 1.14, 4.3, -DEEP + 0.5).put('glow', box(1.4, 0.5, 0.1), '#ffd27a', lx, 9.9, -DEEP + 0.4).put('glow', tube(0.16, 0.08, 10), '#ffb347', lx - 3.3, 4.2, -DEEP + 0.4, 0, 1.57); p.lift = [lx, -DEEP + 2.6];
    for (const s of [1, -1]) for (const z of [-9, -22]) { const cx = s * (h - 1.5); p.put('shine', tube(0.85, HIGH, 20), '#efe6d6', cx, HIGH / 2, z).put('prop', box(2.2, 0.8, 2.2), '#d9c9a8', cx, 0.4, z).put('prop', box(2.2, 0.7, 2.2), '#d9c9a8', cx, HIGH - 0.4, z); p.block(cx, z, 2, 2, 99); }
    p.put('prop', box(12, 0.05, 11), '#6a1f2c', -w * 0.1, 0.04, -12).put('prop', box(11, 0.06, 10), '#8a2f38', -w * 0.1, 0.05, -12); p.seat3(-w * 0.3, -12, Math.PI / 2, '#2f4a42'); p.seat3(-w * 0.1, -17, 0, '#2f4a42'); p.put('shine', box(3.6, 0.2, 2.6), '#efe6d6', -w * 0.1, 1.5, -12).put('prop', box(3, 1.4, 2), '#5a3820', -w * 0.1, 0.7, -12); p.block(-w * 0.1, -12, 3.6, 2.6, 1.6);
    const cz = -12, cx = 0; for (let r = 0; r < 3; r++) { p.put('shine', new THREE.TorusGeometry(2.6 - r * 0.8, 0.09, 6, 30).rotateX(Math.PI / 2), '#d9b25c', cx, 10.6 + r * 0.8, cz); for (let k = 0; k < 14 - r * 3; k++) { const a = k / (14 - r * 3) * 6.283; p.put('glow', new THREE.SphereGeometry(0.16, 8, 6), '#ffe9c0', cx + Math.cos(a) * (2.6 - r * 0.8), 10.8 + r * 0.8, cz + Math.sin(a) * (2.6 - r * 0.8)); } }
    p.plant(-h + 1.6, -3.4, 1.4); p.plant(x - w * 0.27, -DEEP + 6, 1.4); p.plant(h - 1.6, -DEEP + 9.4, 1.3); p.poster('p2', -h + 0.25, 8.4, -16, 3.6, 4.6, Math.PI / 2); p.poster('p0', h - 0.25, 8.4, -15.5, 3.6, 4.6, -Math.PI / 2); p.someone(w * 0.12, -DEEP + 12, 0.4); p.someone(-w * 0.1 + 3.4, -9, 1, 'film');
  },
  surf(p, w, h) {
    const x = p.keeper[0], plank = (px, y, z, turn, tip, c) => p.put('shine', new THREE.SphereGeometry(1, 16, 12).scale(0.92, 4.2, 0.1), c, at(px, y, z, turn, tip)).put('prop', new THREE.SphereGeometry(1, 14, 10).scale(0.12, 4, 0.115), '#fff', at(px, y, z, turn, tip)); p.counter(x, -DEEP + 7, w * 0.44, { front: '#4b9aa0' }); p.poster('menu', x, 9.2, -DEEP + 0.25, 8, 4.8);
    const TONE = ['#f4ead2', '#d9512c', '#39a0c8', '#e9c43b', '#ffffff', '#ff8fa8', '#2f8f93']; for (let k = 0; k < 7; k++) plank(-h + 0.8, 4.6, -5 - k * 2.3, Math.PI / 2, -0.09, TONE[k]); p.put('prop', box(1.6, 0.3, 17), '#8a6a48', -h + 0.9, 0.5, -12).put('prop', box(0.3, 0.3, 17), '#8a6a48', -h + 0.4, 7, -12); p.block(-h + 0.9, -12, 1.9, 17, 9); for (let k = 0; k < 3; k++) p.put('shine', new THREE.SphereGeometry(1, 16, 10).scale(0.9, 0.1, 4.4), TONE[k + 1], -4 + k * 4.4, 11, -13, 0.1);
    const rail = (rx, z) => { p.put('shine', box(6, 0.12, 0.12), '#c9ccd0', rx, 5, z); for (const s of [1, -1]) p.put('shine', box(0.12, 5, 0.12), '#c9ccd0', rx + s * 2.9, 2.5, z).put('shine', box(0.2, 0.1, 2.2), '#c9ccd0', rx + s * 2.9, 0.08, z); for (let k = 0; k < 13; k++) p.put('prop', box(0.24, rnd(2, 2.7), 1.5), one([...TONE, '#26365a', '#1d1e22']), rx - 2.5 + k * 0.42, 3.55, z, rnd(-0.12, 0.12)); p.block(rx, z, 6, 1.6, 5); }; rail(-0.5, -10); rail(0.5, -16.5); p.shelf(x + w * 0.31, -DEEP + 0.3, 5.6, { high: 8.4, rows: 4 }); p.shelf(x - w * 0.3, -DEEP + 0.3, 4.4, { high: 8.4, rows: 4 });
    p.neon(h - 0.3, 8.8, -14, 9, -Math.PI / 2); p.poster('p2', h - 0.25, 5, -19.6, 3, 3.9, -Math.PI / 2); p.plant(h - 1.4, -22); for (let k = -1; k < 2; k++) p.pendant(x + k * 3.6, -DEEP + 7.4, 9.4, '#e9dcc0'); p.someone(3.6, -13.4, 0.8); p.someone(x - 1, -DEEP + 11, 0.1, 'film');
  },
};

// ---------------------------------------------------------------- one room, standing
export class Rooms {
  constructor({ phone, exhibit }) {
    this.phone = phone; this.exhibit = exhibit;
    this.group = new THREE.Group(); this.group.matrixAutoUpdate = false; this.group.visible = false;
    const std = (o, grey = 0.2) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), grey), blank = () => canvasTexture(8, 8, g => { g.fillStyle = '#888'; g.fillRect(0, 0, 8, 8); });
    const sheet = blank();
    this.stuff = {
      floor: std({ map: blank(), roughness: 0.34 }), wall: std({ map: blank(), roughness: 0.85 }), prop: std({ roughness: 0.72, side: THREE.DoubleSide }), shine: std({ roughness: 0.22 }), print: std({ map: sheet, roughness: 0.6 }), mirror: std({ roughness: 0.02, metalness: 1 }),
      neon: new THREE.MeshBasicMaterial({ map: sheet, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), screen: new THREE.MeshBasicMaterial({ map: sheet }), glow: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.4, 2.4, 2.4) }),
      glass: new THREE.MeshStandardMaterial({ color: '#cfe0e4', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false }),
    };
    this.leaf = new THREE.Group(); // the door
    this.unit = null; this.swing = 0; this.people = null; this.shown = 0; this.sheets = {};
  }
  // Where a point is in a front's own terms: x along it, z out of it.
  static local(u, x, z, o = {}) { const dx = x - u.x, dz = z - u.z; o.x = dx * u.nz - dz * u.nx; o.z = dx * u.nx + dz * u.nz; return o; }
  static world(u, x, z, o = {}) { o.x = u.x + x * u.nz + z * u.nx; o.z = u.z - x * u.nx + z * u.nz; return o; }
  build(u) {
    this.clear();
    seed = 11 + (Math.abs(Math.round(u.x * 7 + u.z * 13)) % 9973);
    const p = new Plan(u.name, u.w), { style, m } = p, w = u.w, h = w / 2, S = this.stuff;
    LAY[u.name](p, w, h);
    // The shell. The front has a hole for the door and one for the window.
    const face = (g, ru, rv) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ru, uv.getY(i) * rv); return g; };
    p.put('floor', face(new THREE.PlaneGeometry(w, DEEP).rotateX(-Math.PI / 2), w / 9, DEEP / 9), '#fff', 0, 0, -DEEP / 2);
    p.put('prop', new THREE.PlaneGeometry(w, DEEP).rotateX(Math.PI / 2), u.name === 'arcade' || u.name === 'tattoo' ? '#1c1a20' : '#dcd7cc', 0, HIGH, -DEEP / 2);
    p.put('wall', face(new THREE.PlaneGeometry(w, HIGH), w / 13, 1), '#fff', 0, HIGH / 2, -DEEP).put('wall', face(new THREE.PlaneGeometry(DEEP, HIGH), DEEP / 13, 1), '#fff', -h, HIGH / 2, -DEEP / 2, Math.PI / 2).put('wall', face(new THREE.PlaneGeometry(DEEP, HIGH), DEEP / 13, 1), '#fff', h, HIGH / 2, -DEEP / 2, -Math.PI / 2);
    const d0 = DOOR[0] * w, d1 = DOOR[1] * w, p0 = PANE[0] * w, p1 = PANE[1] * w, solid = style.wall.paint, front = (x0, x1, y0, y1) => p.put('prop', box(x1 - x0, y1 - y0, 0.4), solid, (x0 + x1) / 2, (y0 + y1) / 2, -0.24);
    front(-h, p0, 0, HIGH); front(p0, p1, 0, PANE[2]); front(p0, p1, PANE[3], HIGH); front(p1, d0, 0, HIGH); front(d0, d1, DOOR[2], HIGH); front(d1, h, 0, HIGH);
    for (const t of [0, 1 / 3, 2 / 3, 1]) p.put('prop', box(0.22, PANE[3] - PANE[2], 0.5), '#22242a', p0 + (p1 - p0) * t, (PANE[2] + PANE[3]) / 2, -0.2); for (const y of [PANE[2], PANE[3]]) p.put('prop', box(p1 - p0 + 0.2, 0.24, 0.7), '#22242a', (p0 + p1) / 2, y, -0.24);
    p.put('glass', new THREE.PlaneGeometry(p1 - p0, PANE[3] - PANE[2]), '#fff', (p0 + p1) / 2, (PANE[2] + PANE[3]) / 2, -0.1);
    for (const x of [d0, d1]) p.put('prop', box(0.24, DOOR[2], 0.6), '#22242a', x, DOOR[2] / 2, -0.24); p.put('prop', box(d1 - d0 + 0.2, 0.24, 0.6), '#22242a', (d0 + d1) / 2, DOOR[2], -0.24).put('prop', box(d1 - d0 - 0.6, 0.07, 3), '#26262a', (d0 + d1) / 2, 0.04, -2.4);
    // Lamps in the ceiling, where indoors() has its lights.
    for (let i = 0; i < 6; i++) { const x = (i & 1 ? 1 : -1) * w / 4, z = -DEEP * ((i >> 1) * 2 + 1) / 6; p.put('glow', box(w * 0.2, 0.08, 1.1), style.light, x, HIGH - 0.06, z).put('prop', box(w * 0.2 + 0.4, 0.16, 1.5), '#8d8f90', x, HIGH - 0.04, z); }
    p.solid.push({ x0: -h - 3, x1: d0 + 0.1, z0: -0.45, z1: 0.05, tall: 99 }, { x0: d1 - 0.1, x1: h + 3, z0: -0.45, z1: 0.05, tall: 99 }, { x0: -h - 3, x1: -h, z0: -DEEP - 3, z1: 0, tall: 99 }, { x0: h, x1: h + 3, z0: -DEEP - 3, z1: 0, tall: 99 }, { x0: -h - 3, x1: h + 3, z0: -DEEP - 3, z1: -DEEP, tall: 99 });
    // Paint for this kind of shop, kept for the next one of its kind.
    const old = this.sheets[u.name] ||= (() => { const [kind, ...tones] = style.floor; return { floor: canvasTexture(512, 512, (g, a, b) => FLOORS[kind](g, a, b, ...tones)), wall: canvasTexture(512, 512, (g, a, b) => wall(g, a, b, style.wall)), sheet: canvasTexture(1024, 1024, g => paintSheet(g, u.name, style.tones)) }; })();
    S.floor.map = old.floor; S.wall.map = old.wall; S.print.map = S.neon.map = S.screen.map = old.sheet; S.floor.roughness = { wood: 0.36, check: 0.2, stone: 0.16, concrete: 0.5, carpet: 0.95 }[style.floor[0]];
    for (const k in m.sets) { const o = new THREE.Mesh(m.geometry(k), S[k]); o.matrixAutoUpdate = false; if (k === 'neon' || k === 'glass') o.renderOrder = 2; this.group.add(o); }
    // The door leaf: a frame, glass, and a bar to push. Its hinge is on the right.
    { const q = new Mesher(), W = d1 - d0 - 0.3, H = DOOR[2] - 0.2; for (const [a, b, x, y] of [[0.4, H, -0.2, H / 2], [0.4, H, -W + 0.2, H / 2], [W, 0.7, -W / 2, 0.35], [W, 0.45, -W / 2, H - 0.22], [W, 0.24, -W / 2, 4.1]]) q.add('prop', box(a, b, 0.2), '#22242a', at(x, y + 0.08, 0)); q.add('shine', box(0.12, 2.6, 0.5), '#c9ccd0', at(-W + 0.5, 4.2, 0)); q.add('glass', new THREE.PlaneGeometry(W, H), '#fff', at(-W / 2, H / 2, 0)); this.leaf.clear(); for (const k in q.sets) this.leaf.add(new THREE.Mesh(q.geometry(k), S[k])); this.leaf.position.set(d1 - 0.15, 0, -0.24); this.leaf.rotation.y = 0; this.swing = 0; this.group.add(this.leaf); }
    this.group.matrix.makeRotationY(u.face).setPosition(u.x, KERB + 0.02, u.z); this.group.updateMatrixWorld(true);
    if (p.show && this.exhibit) p.show.forEach(([x, y, z, turn], i) => { const b = this.exhibit(i + Math.abs(Math.round(u.z))); if (b) { b.matrixAutoUpdate = false; b.matrix.copy(this.group.matrix).multiply(at(x, y + b.userData.up, z, turn)); b.matrixWorldNeedsUpdate = true; (this.guests ||= []).push(b); } });
    // Whoever is in there.
    const spots = [[...p.keeper, 'stand'], ...p.folk.map(f => [f.x, f.z, f.yaw, f.act])].map(([x, z, yaw, act], i) => { const o = Rooms.world(u, x, z); return { x: o.x, y: KERB + 0.02, z: o.z, yaw: u.face + yaw, act, seed: rnd(), man: i ? undefined : u.man, room: u }; });
    this.people = new People(spots, { phone: this.phone }); this.spots = spots;
    Object.assign(this, { unit: u, plan: p, solid: p.solid });
    return this;
  }
  clear() {
    for (const o of [...this.group.children]) { this.group.remove(o); if (o !== this.leaf) o.geometry?.dispose(); }
    this.leaf.traverse(o => o.geometry?.dispose());
    this.people?.group.removeFromParent(); this.people?.dispose(); this.people = null;
    for (const b of this.guests || []) b.removeFromParent(); this.guests = null;
    this.unit = null; this.group.visible = false;
  }
  // near: whether he is on foot and close enough. Fades the painted front out and the room in behind it.
  update(dt, x, z, scene, eye) {
    const { at: A, size, lamp, day, open } = indoors, u = this.unit;
    if (!u) { this.inside = false; this.shown = 0; open.value = 0; size.value.x = 0; return; }
    this.shown = Math.min(1, this.shown + dt * 3);
    if (!this.group.visible) { this.group.visible = true; scene.add(this.people.group, ...this.guests || []); }
    open.value = this.shown; A.value.set(u.x, u.z, u.nx, u.nz); size.value.set(u.w, DEEP, HIGH, KERB + 0.02);
    lamp.value.set(STYLE[u.name].light).lerp(WHITE, 0.55).multiplyScalar({ arcade: 0.5, tattoo: 0.9 }[u.name] || 1.04); day.value.setRGB(...night.value ? [0.03, 0.035, 0.05] : dusk.value ? [0.75, 0.5, 0.32] : [1, 1, 1]);
    const q = Rooms.local(u, x, z, spot), mid = (DOOR[0] + DOOR[1]) / 2 * u.w, near = Math.hypot(q.x - mid, q.z) < 6.5;
    this.swing += ((near ? 1 : 0) - this.swing) * (1 - Math.exp(-dt * 6));
    this.leaf.rotation.y = -this.swing * 1.75; this.leaf.updateMatrixWorld(true);
    this.leaf.visible = !eye || Math.hypot(eye.x - this.leaf.matrixWorld.elements[12], eye.z - this.leaf.matrixWorld.elements[14]) > 4.6; // not in front of the camera
    this.inside = q.z < 0.2 && q.z > -DEEP && Math.abs(q.x) < u.w / 2;
  }
}
const spot = {}, WHITE = new THREE.Color(1, 1, 1);
export const nearestUnit = (x, z, name) => { let best = null, least = 1e9; for (const u of UNITS) { const far = Math.hypot(u.x + u.nx * 3 - x, u.z + u.nz * 3 - z); if ((!name || u.name === name) && far < least) { least = far; best = u; } } return best; };
