// One big painted sheet with everything the city has written on it: shop fronts, awnings, hoardings, neon and murals,
// and a second sheet for what shines after dark. All the names are made up.
import * as THREE from 'three';
import { random } from './kit.js';

const W = 2048, H = 1536, w = 512, h = 256;
export const CELLS = {};
const lay = (name, x, y, cw = w, ch = h) => { CELLS[name] = { px: x, py: y, cw, ch, x: (x + 1.5) / W, y: 1 - (y + ch - 1.5) / H, w: (cw - 3) / W, h: (ch - 3) / H }; };
['surf', 'tacos', 'coffee', 'pizza', 'barber', 'bikes', 'diner', 'tattoo', 'ice', 'arcade', 'market', 'lobby', 'shutter', 'posters', 'brick'].forEach((n, i) => lay(n, i % 4 * w, (i >> 2) * h));
for (let i = 0; i < 4; i++) { lay('awning' + i, 3 * w + i * 128, 3 * h, 128); lay('board' + i, i * w, 4 * h); lay('blade' + i, w + i * 72, 5 * h, 68); }
lay('court', 0, 5 * h); lay('tunnel', w + 292, 5 * h, 216, 124); lay('beach', w + 292, 5 * h + 128, 216, 124); lay('mural', 2 * w, 5 * h, 2 * w);
export const ALL_SIGNS = Object.keys(CELLS);

const FACE = '"Roboto Condensed", "Arial Narrow", Arial, sans-serif';
let sheet = null;
export function paintSigns() {
  if (sheet) return sheet;
  const [a, b] = [1, 2].map(k => { const c = document.createElement('canvas'); c.width = W / k; c.height = H / k; const g = c.getContext('2d'); g.scale(1 / k, 1 / k); return g; });
  b.fillStyle = '#000'; b.fillRect(0, 0, W, H);
  const both = f => { f(a); f(b); };
  const text = (g, s, x, y, size, color, font = `italic 700 ${size}px ${FACE}`, most = 1e4) => { g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y, most); };
  const start = name => { const c = CELLS[name]; for (const g of [a, b]) { g.save(); g.translate(c.px, c.py); g.beginPath(); g.rect(0, 0, c.cw, c.ch); g.clip(); } return c; };
  const end = () => both(g => g.restore());
  const grain = (g, cw, ch, n, k = 0.07) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${random() < 0.6 ? '0,0,0' : '255,255,255'},${random(0, k)})`; g.fillRect(random(0, cw), random(0, ch), random(2, 60), random(2, 40)); } };

  // A shop: wall, sign, a lit window with things in it, and a door.
  function shop(name, title, { wall, sign, ink, frame = '#22242a', inside = ['#ffcf8a', '#7a4320'], goods = [], neon = false, tile = '#5d5a55', door = 1 }) {
    start(name);
    a.fillStyle = wall; a.fillRect(0, 0, w, h); grain(a, w, h, 70);
    a.fillStyle = tile; a.fillRect(0, 218, w, 38); a.fillStyle = 'rgba(0,0,0,.35)'; for (let x = 0; x < w; x += 24) a.fillRect(x, 218, 1.5, 38);
    a.fillStyle = 'rgba(0,0,0,.4)'; a.fillRect(10, 6, w - 20, 62); a.fillStyle = sign; a.fillRect(12, 6, w - 24, 57);
    text(a, title, w / 2, 37, 50, ink, undefined, w - 60);
    if (neon) { b.shadowColor = ink; b.shadowBlur = 14; text(b, title, w / 2, 37, 50, ink, undefined, w - 60); b.shadowBlur = 0; } else { b.globalAlpha = 0.34; text(b, title, w / 2, 37, 50, ink, undefined, w - 60); b.globalAlpha = 1; }
    const openings = door ? [[20, 78, 316, 142], [368, 78, 112, 178]] : [[20, 78, 472, 142]];
    for (const [x, y, ow, oh] of openings) {
      both((g) => { const s = g.createLinearGradient(0, y, 0, y + oh); s.addColorStop(0, inside[0]); s.addColorStop(1, inside[1]); g.globalAlpha = g === b ? 0.62 : 1; g.fillStyle = s; g.fillRect(x, y, ow, oh); g.globalAlpha = 1; });
      const far = (cx, cy, cw2, ch2, c) => { a.fillStyle = c; a.fillRect(cx, cy, cw2, ch2); b.fillStyle = 'rgba(0,0,0,.62)'; b.fillRect(cx, cy, cw2, ch2); };
      if (ow > 200) {
        far(x, y + oh - 46, ow, 46, 'rgba(48,30,20,.85)');
        for (const shelf of [0.34, 0.6]) far(x + 14, y + oh * shelf, ow - 28, 4, 'rgba(50,34,24,.9)');
        for (let i = 0; i < 46; i++) { const c = goods[random(0, goods.length) | 0] || '#7a5a3a', sx = x + random(12, ow - 24), row = [0.34, 0.6, 0.86][random(0, 3) | 0], tall = random(8, 30); far(sx, y + oh * row - tall, random(5, 18), tall, c); }
        for (let i = 0; i < 4; i++) both(g => { g.fillStyle = '#fff3d8'; g.beginPath(); g.arc(x + ow * (i + 0.5) / 4, y + 14, 6, 0, 7); g.fill(); });
        if (random() < 0.7) { const px = x + random(40, ow - 60); far(px, y + oh - 84, 26, 84, '#241c1c'); a.fillStyle = b.fillStyle = '#1e1716'; both(g => { g.beginPath(); g.arc(px + 13, y + oh - 94, 11, 0, 7); g.fill(); }); }
      }
      a.fillStyle = 'rgba(210,230,255,.09)'; a.beginPath(); a.moveTo(x + ow * 0.2, y); a.lineTo(x + ow * 0.45, y); a.lineTo(x + ow * 0.18, y + oh); a.lineTo(x - ow * 0.07, y + oh); a.fill();
      both(g => { g.strokeStyle = g === a ? frame : '#000'; g.lineWidth = 7; g.strokeRect(x, y, ow, oh); if (ow > 200) { g.lineWidth = 4; for (const t of [1 / 3, 2 / 3]) { g.beginPath(); g.moveTo(x + ow * t, y); g.lineTo(x + ow * t, y + oh); g.stroke(); } } else { g.fillStyle = g === a ? '#d8d4c8' : '#000'; g.fillRect(x + ow - 22, y + 84, 5, 26); } });
    }
    end();
  }
  shop('surf', 'SURF SHOP', { wall: '#2f8f93', sign: '#f4ead2', ink: '#d9512c', goods: ['#e9c43b', '#d9512c', '#f4ead2', '#39a0c8'], inside: ['#ffe0a8', '#5d6a4e'] });
  shop('tacos', 'TACOS', { wall: '#d99a2b', sign: '#5a1f1a', ink: '#ffd34f', goods: ['#5fae4e', '#d9512c', '#f0d9a0'], neon: true });
  shop('coffee', 'COFFEE', { wall: '#33302d', sign: '#1c1a19', ink: '#f0dcc0', goods: ['#c9a27a', '#6d4a30', '#efe6d8'], inside: ['#ffd9a0', '#6a4526'] });
  shop('pizza', 'PIZZA BY THE SLICE', { wall: '#a8322a', sign: '#f3ecdc', ink: '#a8221c', goods: ['#e0b04a', '#c8402c', '#4c8a4a'] });
  shop('barber', 'BARBER', { wall: '#e7e2d6', sign: '#17324d', ink: '#ffffff', goods: ['#b8322c', '#ffffff', '#27507a'], inside: ['#fff0d8', '#6b6259'] });
  shop('bikes', 'BIKE REPAIR', { wall: '#3b3f45', sign: '#f2c521', ink: '#16171a', goods: ['#d9512c', '#c9ccd0', '#2f6f9a', '#f2c521'], door: 0 });
  shop('diner', 'DINER', { wall: '#b9c4c8', sign: '#b3232b', ink: '#fff3e0', goods: ['#c02c2c', '#efe6d8', '#6f8f96'], neon: true, door: 0 });
  shop('tattoo', 'TATTOO', { wall: '#1d1d21', sign: '#101013', ink: '#ff4f7b', goods: ['#7a2438', '#c9c2b8', '#30303a'], neon: true, inside: ['#ff9ab0', '#3a1c2e'] });
  shop('ice', 'ICE CREAM', { wall: '#f3b9c6', sign: '#fff7ee', ink: '#e0577a', goods: ['#f7d9a8', '#f39ab0', '#a8dcc8', '#8a5a3c'], inside: ['#fff4e0', '#c98a94'] });
  shop('arcade', 'ARCADE', { wall: '#262042', sign: '#14102a', ink: '#5ef0ff', goods: ['#ff4fc0', '#5ef0ff', '#ffe14f', '#7a4fff'], neon: true, inside: ['#b07cff', '#1c1238'], door: 0 });
  shop('market', 'MINI MARKET', { wall: '#d8d3c6', sign: '#1f7a46', ink: '#ffffff', goods: ['#e0a81c', '#c9391f', '#3f8f4a', '#f2efe6', '#2f6fb0'], inside: ['#f6fff0', '#7d8a72'] });
  shop('lobby', 'HOTEL', { wall: '#efe4d0', sign: '#e9dcc4', ink: '#8a5a24', goods: ['#4c7a4a', '#c9a24f', '#8a5a34'], inside: ['#ffe2ad', '#8a5a30'], neon: true });

  start('shutter');
  a.fillStyle = '#6a655e'; a.fillRect(0, 0, w, h); grain(a, w, h, 90);
  for (const x of [26, 272]) { for (let y = 40; y < 250; y += 9) { a.fillStyle = y % 2 ? '#9a9c9e' : '#8b8d90'; a.fillRect(x, y, 214, 8); a.fillStyle = 'rgba(0,0,0,.35)'; a.fillRect(x, y + 7, 214, 1.5); } }
  a.save(); a.translate(134, 150); a.rotate(-0.08); a.lineJoin = 'round'; a.lineWidth = 16; a.strokeStyle = '#141417'; a.font = `italic 900 84px ${FACE}`; a.textAlign = 'center'; a.strokeText('UP!', 0, 20); a.fillStyle = '#ff6a2e'; a.fillText('UP!', 0, 20); a.restore();
  a.save(); a.translate(380, 160); a.rotate(0.06); a.lineWidth = 12; a.strokeText('12 OC', 0, 14); a.lineJoin = 'round'; a.font = `italic 900 62px ${FACE}`; a.textAlign = 'center'; a.strokeStyle = '#141417'; a.strokeText('ONE WHEEL', 0, 14, 200); a.fillStyle = '#4fd0c8'; a.fillText('ONE WHEEL', 0, 14, 200); a.restore();
  end();
  start('posters');
  a.fillStyle = '#8d7f70'; a.fillRect(0, 0, w, h); grain(a, w, h, 160);
  for (let i = 0; i < 9; i++) { const x = 14 + i * 55, y = 70 + random(-6, 6); a.fillStyle = ['#e8d9b0', '#d9512c', '#2f6f7f', '#f0c23a', '#e9e4da'][i % 5]; a.fillRect(x, y, 48, 72); a.fillStyle = ['#d9512c', '#f4ead2', '#f0c23a', '#22242a', '#2f6f9a'][i % 5]; a.beginPath(); a.arc(x + 24, y + 28, 15, 0, 7); a.fill(); a.fillRect(x + 6, y + 52, 36, 5); a.fillRect(x + 10, y + 61, 28, 4); }
  end();
  start('brick');
  a.fillStyle = '#6f4a3a'; a.fillRect(0, 0, w, h);
  for (let y = 0, r = 0; y < h; y += 10, r++) for (let x = r % 2 ? -14 : 0; x < w; x += 28) { a.fillStyle = `hsl(${random(10, 20)} ${random(24, 38)}% ${random(24, 40)}%)`; a.fillRect(x + 1, y + 1, 26, 8); }
  a.fillStyle = '#3c3f44'; a.fillRect(210, 90, 92, 166); a.fillStyle = '#26282c'; a.fillRect(218, 98, 76, 158); a.fillStyle = '#c9c2b0'; a.fillRect(284, 176, 5, 18); a.fillStyle = '#ffdca0'; a.fillRect(238, 72, 36, 10); b.fillStyle = '#ffcf8a'; b.fillRect(238, 72, 36, 10);
  end();
  [['#c8322a', '#f4efe6'], ['#1f5f7a', '#f4efe6'], ['#2f7a55', '#f1e4c4'], ['#e8b32c', '#f7f2e4']].forEach((c, i) => { start('awning' + i); for (let k = 0; k < 10; k++) { a.fillStyle = c[k % 2]; a.fillRect(k * 12.8, 0, 13, h); } const s = a.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(0,0,0,.3)'); s.addColorStop(1, 'rgba(0,0,0,0)'); a.fillStyle = s; a.fillRect(0, 0, 128, h); end(); });

  const board = (i, f) => { start('board' + i); f(a); b.globalAlpha = 0.5; f(b); b.globalAlpha = 1; end(); };
  board(0, g => { const s = g.createLinearGradient(0, 0, w, h); s.addColorStop(0, '#0c0d10'); s.addColorStop(1, '#2b2e35'); g.fillStyle = s; g.fillRect(0, 0, w, h); text(g, 'REARBOUND', w / 2, 112, 104, '#f2f4f7', undefined, 470); text(g, 'KEEP THE FRONT UP', w / 2, 196, 34, '#aeb4bd'); });
  board(1, g => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#ff8a3c'); s.addColorStop(1, '#d92f5a'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#ffe08a'; g.beginPath(); g.arc(388, 150, 78, 0, 7); g.fill(); text(g, "12 O'CLOCK", 180, 92, 66, '#fff', undefined, 330); text(g, 'COLD BREW', 180, 160, 48, '#3a1020', undefined, 300); });
  board(2, g => { g.fillStyle = '#1a6f78'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2d69a'; g.fillRect(0, 186, w, 70); g.fillStyle = '#f7f3e8'; for (let x = -20; x < w; x += 64) { g.beginPath(); g.arc(x + 32, 188, 32, Math.PI, 0); g.fill(); } text(g, 'SUNSET BEACH', w / 2, 74, 74, '#fff', undefined, 460); text(g, 'NEXT RIGHT', w / 2, 134, 36, '#f2d69a'); });
  board(3, g => { g.fillStyle = '#f2c521'; g.fillRect(0, 0, w, h); text(g, 'LOOK MUM,', w / 2, 82, 74, '#16171a', undefined, 460); text(g, 'NO HANDS', w / 2, 168, 100, '#16171a', undefined, 470); });

  start('court');
  a.fillStyle = '#2f6f63'; a.fillRect(0, 0, w, h); a.fillStyle = '#b5523a'; a.fillRect(24, 20, w - 48, h - 40); grain(a, w, h, 120, 0.05);
  a.strokeStyle = '#efe9dc'; a.lineWidth = 4; a.strokeRect(24, 20, w - 48, h - 40); a.beginPath(); a.moveTo(w / 2, 20); a.lineTo(w / 2, h - 20); a.moveTo(w / 2 + 34, h / 2); a.arc(w / 2, h / 2, 34, 0, 7); a.stroke();
  for (const s of [1, -1]) { a.strokeRect(s > 0 ? 24 : w - 24 - 96, h / 2 - 40, 96, 80); a.beginPath(); a.arc(s > 0 ? 44 : w - 44, h / 2, 128, s > 0 ? -1.0 : Math.PI - 1.0, s > 0 ? 1.0 : Math.PI + 1.0); a.stroke(); }
  end();
  [['HOTEL', '#ff5f8a', '#1c1420'], ['MOTEL', '#58e0ff', '#101a24'], ['BAR', '#ffb03a', '#20160c'], ['ROOMS', '#8affb0', '#0f1c18']].forEach(([s, c, back], i) => {
    start('blade' + i);
    a.fillStyle = back; a.fillRect(0, 0, 68, h);
    both(g => { g.strokeStyle = c; g.lineWidth = 4; g.strokeRect(6, 6, 56, h - 12); });
    b.shadowColor = c; b.shadowBlur = 8;
    [...s].forEach((l, k) => both(g => text(g, l, 34, 24 + (k + 0.5) * (h - 48) / s.length, Math.min(58, (h - 40) / s.length), c, `700 ${Math.min(58, (h - 40) / s.length)}px ${FACE}`)));
    b.shadowBlur = 0;
    end();
  });
  start('tunnel'); a.fillStyle = '#0f6b3f'; a.fillRect(0, 0, 216, 124); a.strokeStyle = '#f4f6f4'; a.lineWidth = 4; a.strokeRect(6, 6, 204, 112); text(a, 'TUNNEL', 108, 44, 44, '#f4f6f4'); text(a, 'LIGHTS ON', 108, 90, 26, '#f4f6f4'); end();
  start('beach'); a.fillStyle = '#17508f'; a.fillRect(0, 0, 216, 124); a.strokeStyle = '#f4f6f4'; a.lineWidth = 4; a.strokeRect(6, 6, 204, 112); text(a, 'BEACH', 108, 44, 46, '#f4f6f4'); text(a, 'PIER 1/2 MI', 108, 90, 28, '#ffd34f'); end();
  // A long mural for the tunnel's outer wall.
  const m = start('mural');
  const s = a.createLinearGradient(0, 0, m.cw, 0); ['#e2572b', '#f0a53a', '#d93f6c', '#5a3fa0', '#1f7f8f'].forEach((c, i) => s.addColorStop(i / 4, c)); a.fillStyle = s; a.fillRect(0, 0, m.cw, m.ch);
  for (let i = 0; i < 26; i++) { a.fillStyle = `rgba(${i % 2 ? '255,240,210' : '20,16,40'},.13)`; a.beginPath(); const x = random(0, m.cw), r = random(30, 120); a.moveTo(x, m.ch); a.lineTo(x + r, m.ch - r * 1.6); a.lineTo(x + 2 * r, m.ch); a.fill(); }
  a.lineJoin = 'round'; a.font = `italic 900 176px ${FACE}`; a.textAlign = 'center'; a.textBaseline = 'middle'; a.lineWidth = 26; a.strokeStyle = '#14121c'; a.strokeText('REARBOUND', m.cw / 2, 136, 960); a.lineWidth = 9; a.strokeStyle = '#fff'; a.strokeText('REARBOUND', m.cw / 2, 136, 960); a.fillStyle = '#fff3dc'; a.fillText('REARBOUND', m.cw / 2, 136, 960);
  grain(a, m.cw, m.ch, 90, 0.06);
  end();

  const [colour, light] = [a, b].map(g => { const t = new THREE.CanvasTexture(g.canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
  return sheet = { colour, light };
}
