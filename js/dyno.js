// A test run on paper: the same sums that move the bike on the road, full gas from standing. No graphics, so tests/ can run it.
import { mph, metric } from './config.js';
import { newRide, stepRide } from './physics.js';
const none = { throttle: 1, brake: 0, steer: 0, weight: -0.5 }, DT = 1 / 120, MPH = 3 / 2.237;
export function run(map, seconds = 26) {
  const s = newRide(), out = { line: [], to30: 0, to60: 0, quarter: 0, trap: 0, top: 0 };
  for (let t = 0, n = 0; t < seconds; t += DT, n++) {
    stepRide(s, none, map, 100, DT, true); if (n % 24 === 0) out.line.push(s.speed); const v = s.speed / MPH, far = s.dist;
    if (!out.to30 && v >= 30) out.to30 = t; if (!out.to60 && v >= 60) out.to60 = t; if (!out.quarter && far >= 402.3) { out.quarter = t; out.trap = s.speed; } out.top = Math.max(out.top, s.speed);
  }
  return out;
}
const secs = t => t ? `${t.toFixed(2)} s` : 'Never';
// The graph: speed against time. now: as it is set up; stock: as it left the shop.
export function graph(c, now, stock) {
  const g = c.getContext('2d'), w = c.width, h = c.height, most = Math.max(now.top, stock.top) * 1.08, at = (line, i) => [44 + (w - 60) * i / (line.length - 1), h - 26 - (h - 44) * line[i] / most]; g.clearRect(0, 0, w, h); g.font = '600 15px "Roboto Condensed",sans-serif'; g.lineWidth = 1; g.fillStyle = '#9a9fa5'; g.strokeStyle = '#ffffff1f';
  const step = metric.on ? 40 : 20; for (let v = 0; mph(most) >= v; v += step) { const y = h - 26 - (h - 44) * v / (mph(most) || 1); g.beginPath(); g.moveTo(44, y); g.lineTo(w - 16, y); g.stroke(); g.fillText(v, 8, y + 5); } for (let t = 0; t <= 25; t += 5) g.fillText(`${t}s`, 40 + (w - 60) * t / 26, h - 6);
  for (const [line, color, wide] of [[stock.line, '#6d7278', 2.5], [now.line, '#ffffff', 4]]) { g.strokeStyle = color; g.lineWidth = wide; g.beginPath(); line.forEach((_, i) => g.lineTo(...at(line, i))); g.stroke(); }
}
export const rows = (now, stock) => [[metric.on ? '0 to 48 km/h' : '0 to 30 mph', secs(now.to30), secs(stock.to30)], [metric.on ? '0 to 97 km/h' : '0 to 60 mph', secs(now.to60), secs(stock.to60)], ['Quarter mile', secs(now.quarter), secs(stock.quarter)], ['Top speed', mph(now.top), mph(stock.top)]];
