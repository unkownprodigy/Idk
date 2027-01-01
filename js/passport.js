// His travels on the real map: a stamp for each famous spot he rides past, the longest wheelie in each city, a wrap for whoever finishes one, and the weather there now.
import { PLACES } from './maps.js';

const rad = Math.PI / 180;
export const apart = (a, b) => { const x = (a.lon - b.lon) * Math.cos((a.lat + b.lat) / 2 * rad), y = a.lat - b.lat; return Math.hypot(x, y) * 111320; }; // metres, near enough
export const GIFT = { ny: 'Yellow cab', paris: 'Tricolore', tokyo: 'Rising sun', usa: 'Stars', france: 'Riviera' };
const NEAR = 260, ALL = PLACES.flatMap(p => p.spots.map((s, k) => ({ p, s, id: `${p.id}${k}` })));
// The city he is in, by the nearest spot.
export function cityOf(at) {
  let best = null, far = 30000; for (const o of ALL) { const d = apart(at, o.s); if (d < far) { far = d; best = o; } } if (!best) return null;
  return ['ny', 'paris', 'tokyo'].includes(best.p.id) ? best.p.name : best.s.name;
}
// Is there something new to stamp? Returns { name, place, done }.
export function pass(save, at) {
  const have = save.stamps ||= []; for (const { p, s, id } of ALL) { if (have.includes(id) || apart(at, s) > NEAR) continue; have.push(id); const left = p.spots.filter((_, k) => !have.includes(`${p.id}${k}`)).length; return { name: s.name, place: p, left, of: p.spots.length }; } return null;
}
export function wheelie(save, at, seconds) { const city = cityOf(at); if (!city || seconds < 1) return null; const all = save.cities ||= {}; if ((all[city] || 0) >= seconds) return null; const first = !all[city]; all[city] = Math.round(seconds * 10) / 10; return { city, first }; }
export const drawPassport = save => PLACES.map(p => { const n = p.spots.filter((_, k) => save.stamps?.includes(`${p.id}${k}`)).length; return `<h3>${p.name} <small>${n} of ${p.spots.length}${n === p.spots.length ? `. ${GIFT[p.id]} wrap is yours` : `. Prize: ${GIFT[p.id]} wrap`}</small></h3><div class="stamps">${p.spots.map((s, k) => `<button data-spot="${PLACES.indexOf(p)}-${k}" class="${save.stamps?.includes(`${p.id}${k}`) ? 'got' : ''}"><b>${s.name}</b></button>`).join('')}</div>`; }).join('');
export const drawCities = save => { const all = Object.entries(save.cities || {}).sort((a, b) => b[1] - a[1]); return all.length ? all.map(([c, s], i) => `<li><i>${i + 1}</i><span>${c}</span><b>${s.toFixed(1)} s</b></li>`).join('') : '<li><span>Ride a wheelie in a real city and it shows up here</span></li>'; };
// What it is like there now, as one of HOURS: 0 sunset, 1 day, 2 night, 3 after rain, 4 storm, 5 snow, 6 fog. Only the place on the map is sent.
export async function weather({ lat, lon }, fetch_ = fetch) {
  const stop = AbortSignal.timeout?.(3500), r = await fetch_(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=is_day,weather_code,temperature_2m&daily=sunrise,sunset&timezone=auto&forecast_days=1`, { signal: stop, referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) return null;
  return skyOf(await r.json());
}
export function skyOf({ current: c, daily: d }) {
  if (!c) return null; const k = c.weather_code, mins = s => +s.slice(11, 13) * 60 + +s.slice(14, 16), now = mins(c.time), edge = d ? Math.min(Math.abs(now - mins(d.sunrise[0])), Math.abs(now - mins(d.sunset[0]))) : 999;
  const hour = k >= 95 || [65, 67, 82].includes(k) ? 4 : k >= 71 && k <= 77 || k === 85 || k === 86 ? 5 : k === 45 || k === 48 ? 6 : k >= 51 ? 3 : edge < 45 ? 0 : c.is_day ? 1 : 2;
  return { hour, text: `${c.time.slice(11, 16)}, ${Math.round(c.temperature_2m)}°C` };
}
