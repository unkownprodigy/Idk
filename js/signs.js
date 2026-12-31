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
// The same shops as they are called in Paris and in Tokyo.
const ABROAD = {
  paris: { surf: 'BOULANGERIE', tacos: 'BRASSERIE', coffee: 'CAFÉ', pizza: 'PÂTISSERIE', barber: 'COIFFEUR', bikes: 'QUINCAILLERIE', diner: 'BISTROT', tattoo: 'TABAC', ice: 'FLEURISTE', arcade: 'LIBRAIRIE', market: 'PHARMACIE', lobby: 'HÔTEL' },
  tokyo: { surf: '寿司', tacos: 'ラーメン', coffee: '喫茶店', pizza: '焼肉', barber: '理容室', bikes: '自転車', diner: '食堂', tattoo: '居酒屋', ice: '花屋', arcade: 'ゲームセンター', market: 'コンビニ', lobby: 'ホテル' },
}, FRENCH = { surf: ['#1f3d33', '#17302a', '#e8c76a'], tacos: ['#6e1a1c', '#54100f', '#f3dfae'], coffee: ['#2a2420', '#1d1815', '#f0dcc0'], pizza: ['#d9c3a0', '#f5ead2', '#7b3b26'], bikes: ['#28415e', '#1c2f45', '#f1e7d3'], diner: ['#7a2f20', '#f0e4cb', '#7a2f20'], tattoo: ['#8c1f1a', '#c02a20', '#ffffff'], ice: ['#5f7a52', '#e9efe0', '#3d5a34'], arcade: ['#1e3b4c', '#152c39', '#e9d9b4'] };
const sheets = {};
export function paintSigns(place = '') {
  if (sheets[place]) return sheets[place];
  const [a, b] = [1, 2].map(k => { const c = document.createElement('canvas'); c.width = W / k; c.height = H / k; const g = c.getContext('2d'); g.scale(1 / k, 1 / k); return g; });
  b.fillStyle = '#000'; b.fillRect(0, 0, W, H);
  const both = f => { f(a); f(b); };
  const text = (g, s, x, y, size, color, font = `italic 700 ${size}px ${FACE}`, most = 1e4) => { g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y, most); };
  const start = name => { const c = CELLS[name]; for (const g of [a, b]) { g.save(); g.translate(c.px, c.py); g.beginPath(); g.rect(0, 0, c.cw, c.ch); g.clip(); } return c; };
  const end = () => both(g => g.restore());
  // Weather on a wall: soft blots, runs of dirt from the top and a darker foot.
  const grain = (g, cw, ch, n, k = 0.07) => {
    for (let i = 0; i < n; i++) {
      const dark = random() < 0.65 ? '20,16,12' : '255,250,240', x = random(0, cw), y = random(0, ch), r = random(8, 46), s = g.createRadialGradient(x, y, 0, x, y, r);
      s.addColorStop(0, `rgba(${dark},${random(0, k * 1.5)})`); s.addColorStop(1, `rgba(${dark},0)`); g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < cw / 12; i++) { const x = random(0, cw), y = random(0, ch * 0.5), t = random(20, ch * 0.7), s = g.createLinearGradient(0, y, 0, y + t); s.addColorStop(0, `rgba(24,18,12,${random(0, k * 2.4)})`); s.addColorStop(1, 'rgba(24,18,12,0)'); g.fillStyle = s; g.fillRect(x, y, random(1, 6), t); }
    const s = g.createLinearGradient(0, ch * 0.7, 0, ch); s.addColorStop(0, 'rgba(20,16,12,0)'); s.addColorStop(1, `rgba(20,16,12,${Math.min(0.4, k * 5)})`); g.fillStyle = s; g.fillRect(0, ch * 0.7, cw, ch * 0.3);
  };
  // How smooth each part is: glass is dark here, everything else pale.
  const smooth = document.createElement('canvas').getContext('2d'); smooth.canvas.width = W / 4; smooth.canvas.height = H / 4; smooth.fillStyle = '#dcdcdc'; smooth.fillRect(0, 0, W / 4, H / 4); smooth.scale(0.25, 0.25);
  // The inside of a shop is painted small and drawn large, which leaves it as soft as things behind glass are.
  const room = document.createElement('canvas').getContext('2d'); room.canvas.width = 256; room.canvas.height = 96;
  const inner = (goods, [top, low], wide) => {
    const g = room, cw = 256, ch = 96, tone = (c, l) => { const k = new THREE.Color(c).offsetHSL(0, -0.18, 0).multiplyScalar(l); return `#${k.getHexString()}`; };
    const s = g.createLinearGradient(0, 0, 0, ch); s.addColorStop(0, tone(top, 0.75)); s.addColorStop(0.55, tone(low, 0.9)); s.addColorStop(1, tone(low, 0.35)); g.fillStyle = s; g.fillRect(0, 0, cw, ch);
    for (let i = 0; i < 5; i++) { const x = random(0, cw), r = random(26, 60), q = g.createRadialGradient(x, 12, 0, x, 12, r); q.addColorStop(0, 'rgba(255,236,200,.55)'); q.addColorStop(1, 'rgba(255,220,170,0)'); g.fillStyle = q; g.fillRect(x - r, 0, r * 2, ch); }
    for (const [y, big] of [[40, 0.7], [58, 0.85], [78, 1]]) { // shelves, further ones smaller and dimmer
      const x0 = random(0, 24), x1 = cw - random(0, 24);
      for (let x = x0; x < x1;) { const t = random(4, 13) * big, l = random(2, 7) * big; if (random() < 0.86) { g.fillStyle = tone(goods[random(0, goods.length) | 0] || '#7a5a3a', random(0.25, 0.75) * big); g.fillRect(x, y - t, l, t); g.fillStyle = 'rgba(255,240,215,.16)'; g.fillRect(x, y - t, l, 1.2); } x += l + random(0.2, 1.6); }
      g.fillStyle = 'rgba(26,18,12,.8)'; g.fillRect(x0, y, x1 - x0, 1.6);
    }
    g.fillStyle = 'rgba(18,13,10,.78)'; g.fillRect(0, 84, cw, 12);
    for (let i = 0; i < 2; i++) if (random() < 0.7) { // somebody in there
      const x = random(20, cw - 20), y = 34; g.fillStyle = tone(['#2a2a30', '#5a3430', '#38485a', '#6a6258'][random(0, 4) | 0], 0.5);
      g.beginPath(); g.ellipse(x, y, 4, 5, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y + 24, 8, 19, 0, 0, 7); g.fill(); g.fillRect(x - 6, y + 34, 12, 30);
    }
    return room.canvas;
  };

  // A shop: wall, sign, a window with a room behind it, and a door. By day the glass is dark and mirrors the street; the light in the room is on the second sheet.
  function shop(name, title, { wall, sign, ink, frame = '#22242a', inside = ['#ffcf8a', '#7a4320'], goods = [], neon = false, tile = '#5d5a55' }) {
    if (ABROAD[place]) title = ABROAD[place][name] || title; if (place === 'paris' && FRENCH[name]) { [wall, sign, ink] = FRENCH[name]; neon = false; } if (place === 'tokyo') neon = true;
    const c = start(name), dull = new THREE.Color(wall).offsetHSL(0, -0.12, -0.03);
    a.fillStyle = `#${dull.getHexString()}`; a.fillRect(0, 0, w, h); grain(a, w, h, 60, 0.09);
    a.fillStyle = tile; a.fillRect(0, 220, w, 36); a.fillStyle = 'rgba(0,0,0,.4)'; for (let x = 0; x < w; x += 16) a.fillRect(x, 220, 1.2, 36); for (const y of [220, 238]) a.fillRect(0, y, w, 1.2); grain(a, w, h, 12, 0.08);
    // The sign: a box with a shaded edge, letters standing off it.
    a.fillStyle = 'rgba(0,0,0,.5)'; a.fillRect(12, 14, w - 24, 52); a.fillStyle = sign; a.fillRect(14, 10, w - 28, 48);
    { const s = a.createLinearGradient(0, 10, 0, 58); s.addColorStop(0, 'rgba(255,255,255,.12)'); s.addColorStop(0.2, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(0,0,0,.28)'); a.fillStyle = s; a.fillRect(14, 10, w - 28, 48); }
    text(a, title, w / 2 + 2, 38, 36, 'rgba(0,0,0,.45)', `700 36px ${FACE}`, w - 90); text(a, title, w / 2, 35, 36, ink, `700 36px ${FACE}`, w - 90);
    if (neon) { b.shadowColor = ink; b.shadowBlur = 12; text(b, title, w / 2, 35, 36, ink, `700 36px ${FACE}`, w - 90); b.shadowBlur = 0; }
    else for (let i = 0; i < 4; i++) { const x = (i + 0.5) * w / 4, s = b.createRadialGradient(x, 10, 0, x, 10, 62); s.addColorStop(0, 'rgba(255,214,150,.6)'); s.addColorStop(1, 'rgba(255,190,120,0)'); b.save(); b.beginPath(); b.rect(14, 10, w - 28, 48); b.clip(); b.fillStyle = s; b.fillRect(x - 64, 6, 128, 60); b.restore(); a.fillStyle = '#1b1b1d'; a.fillRect(x - 9, 2, 18, 7); }
    grain(a, w, 66, 8, 0.08);
    for (const [x, y, ow, oh] of [[20, 78, 316, 142], [368, 78, 112, 174]]) { // the same places as DOOR and PANE in frame.js
      const pic = inner(goods, inside), part = ow / 472;
      b.globalAlpha = 0.8; b.drawImage(pic, 0, 0, 256 * part, 96, x, y, ow, oh); b.globalAlpha = 1;
      a.fillStyle = '#07080a'; a.fillRect(x, y, ow, oh); a.globalAlpha = 0.2; a.drawImage(pic, 0, 0, 256 * part, 96, x, y, ow, oh); a.globalAlpha = 1;
      smooth.fillStyle = '#121212'; smooth.fillRect(c.px + x + 5, c.py + y + 5, ow - 10, oh - 10);
      for (let i = 0; i < (ow > 200 ? 4 : 1); i++) { const px = x + random(16, ow - 46), py = y + oh - random(34, 60), pw = random(16, 30), ph = random(18, 30); a.fillStyle = b.fillStyle = ['#d8d2c4', '#b9402f', '#e6c98a', '#4d6a78'][random(0, 4) | 0]; b.globalAlpha = 0.25; both(g => g.fillRect(px, py, pw, ph)); b.globalAlpha = 1; } // notices stuck to the glass
      { const s = a.createLinearGradient(0, y, 0, y + 22); s.addColorStop(0, 'rgba(0,0,0,.75)'); s.addColorStop(1, 'rgba(0,0,0,0)'); a.fillStyle = s; a.fillRect(x, y, ow, 22); }
      both(g => { g.strokeStyle = g === a ? frame : '#000'; g.lineWidth = 6; g.strokeRect(x, y, ow, oh); if (ow > 200) { g.lineWidth = 4; for (const t of [1 / 3, 2 / 3]) { g.beginPath(); g.moveTo(x + ow * t, y); g.lineTo(x + ow * t, y + oh); g.stroke(); } } else { g.fillStyle = g === a ? frame : '#000'; g.fillRect(x, y + 118, ow, 5); g.fillStyle = g === a ? '#b9b6ac' : '#000'; g.fillRect(x + ow - 18, y + 76, 4, 34); } });
      a.strokeStyle = 'rgba(255,255,255,.22)'; a.lineWidth = 1; a.strokeRect(x - 3, y - 3, ow + 6, oh + 6);
      a.fillStyle = 'rgba(205,200,190,.8)'; a.fillRect(x - 6, y + oh + 2, ow + 12, 4);
    }
    end();
  }
  shop('surf', 'SURF SHOP', { wall: '#2f8f93', sign: '#f4ead2', ink: '#d9512c', goods: ['#e9c43b', '#d9512c', '#f4ead2', '#39a0c8'], inside: ['#ffe0a8', '#5d6a4e'] });
  shop('tacos', 'TACOS', { wall: '#d99a2b', sign: '#5a1f1a', ink: '#ffd34f', goods: ['#5fae4e', '#d9512c', '#f0d9a0'], neon: true });
  shop('coffee', 'COFFEE', { wall: '#33302d', sign: '#1c1a19', ink: '#f0dcc0', goods: ['#c9a27a', '#6d4a30', '#efe6d8'], inside: ['#ffd9a0', '#6a4526'] });
  shop('pizza', 'PIZZA BY THE SLICE', { wall: '#a8322a', sign: '#f3ecdc', ink: '#a8221c', goods: ['#e0b04a', '#c8402c', '#4c8a4a'] });
  shop('barber', 'BARBER', { wall: '#e7e2d6', sign: '#17324d', ink: '#ffffff', goods: ['#b8322c', '#ffffff', '#27507a'], inside: ['#fff0d8', '#6b6259'] });
  shop('bikes', 'BIKE REPAIR', { wall: '#3b3f45', sign: '#f2c521', ink: '#16171a', goods: ['#d9512c', '#c9ccd0', '#2f6f9a', '#f2c521'] });
  shop('diner', 'DINER', { wall: '#b9c4c8', sign: '#b3232b', ink: '#fff3e0', goods: ['#c02c2c', '#efe6d8', '#6f8f96'], neon: true });
  shop('tattoo', 'TATTOO', { wall: '#1d1d21', sign: '#101013', ink: '#ff4f7b', goods: ['#7a2438', '#c9c2b8', '#30303a'], neon: true, inside: ['#ff9ab0', '#3a1c2e'] });
  shop('ice', 'ICE CREAM', { wall: '#f3b9c6', sign: '#fff7ee', ink: '#e0577a', goods: ['#f7d9a8', '#f39ab0', '#a8dcc8', '#8a5a3c'], inside: ['#fff4e0', '#c98a94'] });
  shop('arcade', 'ARCADE', { wall: '#262042', sign: '#14102a', ink: '#5ef0ff', goods: ['#ff4fc0', '#5ef0ff', '#ffe14f', '#7a4fff'], neon: true, inside: ['#b07cff', '#1c1238'] });
  shop('market', 'MINI MARKET', { wall: '#d8d3c6', sign: '#1f7a46', ink: '#ffffff', goods: ['#e0a81c', '#c9391f', '#3f8f4a', '#f2efe6', '#2f6fb0'], inside: ['#f6fff0', '#7d8a72'] });
  shop('lobby', 'HOTEL', { wall: '#efe4d0', sign: '#e9dcc4', ink: '#8a5a24', goods: ['#4c7a4a', '#c9a24f', '#8a5a34'], inside: ['#ffe2ad', '#8a5a30'], neon: true });

  start('shutter');
  a.fillStyle = '#6a655e'; a.fillRect(0, 0, w, h); grain(a, w, h, 90, 0.1);
  for (const x of [26, 272]) {
    a.fillStyle = '#4a4744'; a.fillRect(x - 5, 20, 224, 236); a.fillStyle = '#75736e'; a.fillRect(x - 5, 18, 224, 24);
    for (let y = 42; y < 250; y += 6) { const s = a.createLinearGradient(0, y, 0, y + 6); s.addColorStop(0, '#a3a29d'); s.addColorStop(0.55, '#85847f'); s.addColorStop(1, '#4b4a47'); a.fillStyle = s; a.fillRect(x, y, 214, 6); }
    a.save(); a.translate(x, 0); grain(a, 214, h, 26, 0.14); a.restore();
    a.lineCap = a.lineJoin = 'round'; // tags: a quick scrawl, half faded
    for (let k = 0; k < 2; k++) { let px = x + random(24, 90), py = random(110, 200); a.strokeStyle = ['rgba(24,26,34,.62)', 'rgba(120,36,40,.5)', 'rgba(38,70,104,.5)', 'rgba(226,224,216,.42)'][random(0, 4) | 0]; a.lineWidth = random(2, 4.5); a.beginPath(); a.moveTo(px, py); for (let i = 0; i < 9; i++) { const nx = px + random(4, 14), ny = py + random(-26, 26) * (i % 2 ? 1 : -1) * 0.8; a.quadraticCurveTo(px + random(-12, 16), ny, nx, py + random(-9, 9)); px = nx; } a.stroke(); }
  }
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
  const gloss = new THREE.CanvasTexture(smooth.canvas);
  return sheets[place] = { colour, light, gloss };
}
