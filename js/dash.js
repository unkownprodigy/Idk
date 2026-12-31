// The little screen between the bars. It works: speed, how high the front is, charge, and what he is doing. One picture for every bike.
import * as THREE from 'three';
const W = 168, H = 224, still = document.createElement('canvas'), wide = document.createElement('canvas');
still.width = W; still.height = H; wide.width = 256; wide.height = 160;
const maps = [];
const screen = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; maps.push(t); return new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); };
let tall_, flat_;
export const dashes = () => tall_ ||= screen(still); // upright, on the STARKs
export const dashFlat = () => flat_ ||= screen(wide); // lying down, on the others
let said = '';
const font = (g, size, weight = 800) => { g.font = `italic ${weight} ${size}px "Roboto Condensed",sans-serif`; };
// o: { mph, unit, up: degrees, best: seconds so far, charge 0..1, limit: degrees it balances at, name }
export function drawDash(o) {
  const speed = Math.round(o.mph), angle = Math.round(o.up), key = [speed, angle, Math.round(o.charge * 20), Math.floor(o.best * 10), o.unit, o.low].join();
  if (key === said) return;
  said = key;
  const live = angle > 8, close = live && Math.abs(o.up - o.limit) < 7, tone = !live ? '#e9eef2' : close ? '#53ff8f' : o.up > o.limit ? '#ff4a3d' : '#ffd24a';
  if (tall_) {
    const g = still.getContext('2d'); g.fillStyle = '#05080b'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#17212a'; g.fillRect(10, 10, W - 20, 12); g.fillStyle = o.charge < 0.2 ? '#ff4a3d' : '#35d6ff'; g.fillRect(10, 10, (W - 20) * o.charge, 12);
    g.textAlign = 'center'; g.fillStyle = '#fff'; font(g, 92); g.fillText(speed, W / 2 - 4, 108); g.fillStyle = '#7f8c97'; font(g, 22, 600); g.fillText(o.unit.toUpperCase(), W / 2, 134);
    // How high the front is: an arc, with the place it balances at marked on it
    const arc = (a, b, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(W / 2, 214, 62, Math.PI + a, Math.PI + b); g.stroke(); }, turn = d => Math.min(1, Math.max(0, d / 90)) * Math.PI;
    arc(0, Math.PI, '#1b2630', 11); arc(turn(o.limit - 6), turn(o.limit + 6), '#1f6b3d', 11); if (live) arc(0, turn(o.up), tone, 7);
    g.fillStyle = tone; font(g, 34); g.fillText(live ? `${angle}°` : 'READY', W / 2, live ? 210 : 208);
    if (live && o.best > 0.4) { g.fillStyle = '#fff'; font(g, 19, 600); g.fillText(`${o.best.toFixed(1)}s`, W / 2, 178); }
  }
  if (flat_) {
    const g = wide.getContext('2d'); g.fillStyle = '#05080b'; g.fillRect(0, 0, 256, 160);
    g.textAlign = 'left'; g.fillStyle = '#fff'; font(g, 88); g.fillText(speed, 14, 96); g.fillStyle = '#7f8c97'; font(g, 20, 600); g.fillText(o.unit.toUpperCase(), 16, 122);
    g.textAlign = 'right'; g.fillStyle = tone; font(g, 46); g.fillText(live ? `${angle}°` : '0°', 244, 74); if (live && o.best > 0.4) { g.fillStyle = '#fff'; font(g, 24, 600); g.fillText(`${o.best.toFixed(1)}s`, 244, 112); }
    g.fillStyle = '#17212a'; g.fillRect(14, 136, 228, 12); g.fillStyle = o.charge < 0.2 ? '#ff4a3d' : '#35d6ff'; g.fillRect(14, 136, 228 * o.charge, 12);
  }
  for (const t of maps) t.needsUpdate = true;
}
