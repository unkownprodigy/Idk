// Controllers. This reads them, knows what each button does and is called, and moves through the menus with one:
// cross or left stick moves between the buttons, A presses, B goes back, the right stick scrolls, Menu pauses.
// Riding with one is in readInput, in main.js.

// What the player can put on another button: [what it does, its name in the list, its button]. Buttons are counted the way browsers do, as on an Xbox controller.
export const ACTIONS = [
  ['gas', 'Gas', 7], ['brake', 'Brake', 6], ['nitro', 'Nitro', 5], ['slow', 'Slow motion', 10], ['t0', 'Trick 1', 2], ['t1', 'Trick 2', 3], ['t2', 'Trick 3', 1], ['t3', 'Trick 4', 0],
  ['more', 'Tap: horn. Hold: other tricks', 4], ['last', 'Last trick', 12], ['rewind', 'Rewind', 14], ['off', 'Get off the bike', 13], ['radio', 'Next radio station', 15], ['view', 'Camera', 8], ['eyes', 'First person', 11],
];
const usual = Object.fromEntries(ACTIONS.map(([id, , b]) => [id, b]));
export const buttonOf = (map, id) => map?.[id] ?? usual[id];
// Puts an action on a button. Whatever was there gets this action's old button, so nothing is ever without one.
export function assign(map, id, button) {
  const now = Object.fromEntries(ACTIONS.map(([a]) => [a, buttonOf(map, a)])), other = ACTIONS.find(([a]) => a !== id && now[a] === button)?.[0];
  if (other) now[other] = now[id];
  now[id] = button;
  return Object.fromEntries(Object.entries(now).filter(([a, b]) => b !== usual[a]));
}
const CROSS = ['D-pad up', 'D-pad down', 'D-pad left', 'D-pad right'];
const CALLED = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', ...CROSS, 'Home'],
  ps: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', ...CROSS, 'PS'],
  switch: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', 'Minus', 'Plus', 'L3', 'R3', ...CROSS, 'Home'],
};
export const kindOf = id => /054c|sony|playstation|dualsense|dualshock|^wireless controller/i.test(id) ? 'ps' : /057e|nintendo|switch|joy-con|^pro controller/i.test(id) ? 'switch' : 'xbox';
let kind = 'xbox', using = false;
export const called = i => CALLED[kind][i] || `Button ${i + 1}`;
export const padOn = () => using; // whether the last thing he touched was a controller

// Some controllers are not known to the browser. Most of those count their buttons like this, and have the cross on an axis.
const LOOSE = [1, 2, 0, 3];
export function plainly(p) {
  const known = p.mapping === 'standard', rest = v => !v || Math.abs(v) > 0.999 ? 0 : v, b = p.buttons.map(x => x.pressed ? Math.max(x.value, 0.5) : x.value > 0.05 ? x.value : 0), a = p.axes;
  if (known) return { buttons: b, axes: [a[0] || 0, a[1] || 0, a[2] || 0, a[3] || 0] };
  const buttons = b.map((v, i) => b[LOOSE[i] ?? i]), hat = a[9];
  if (hat !== undefined && hat <= 1.01) { const way = Math.round((hat + 1) * 3.5); [[12, [7, 0, 1]], [15, [1, 2, 3]], [13, [3, 4, 5]], [14, [5, 6, 7]]].forEach(([i, ways]) => { buttons[i] = ways.includes(way) ? 1 : 0; }); }
  return { buttons: Array.from(buttons, v => v || 0), axes: [a[0] || 0, a[1] || 0, rest(a[2]), rest(a[a.length > 5 ? 5 : 3])] };
}
const NONE = { buttons: [], axes: [0, 0, 0, 0], any: false };
// Two players: the second controller is his, or the only one there is, and the first player keeps what is left.
let two = null, apart = false;
export const share = on => { apart = on; two = null; };
export const secondPad = () => two;
// All connected controllers as one.
export function readPad() {
  let pads = [], all = null;
  try { pads = navigator.getGamepads?.() || []; } catch {}
  const all_ = [...pads].filter(p => p && p.connected !== false && (p.mapping === 'standard' || p.buttons.length >= 8 && p.axes.length >= 2)), his = apart ? all_[all_.length > 1 ? 1 : 0] : null; if (apart) two = his ? plainly(his) : null;
  for (const p of pads) {
    if (p === his && p) { if (his.buttons[9]?.pressed) { all ||= { ...NONE, buttons: [] }; all.buttons[9] = 1; } continue; } // either can pause
    if (!p || p.connected === false || p.mapping !== 'standard' && (p.buttons.length < 8 || p.axes.length < 2)) continue; // a headset or a wheel's extra box
    const now = plainly(p), busy = now.buttons.some(v => v > 0.4) || now.axes.some(v => Math.abs(v) > 0.4);
    if (busy) { kind = kindOf(p.id || ''); if (!using) { using = true; document.body.classList.add('gamepad'); dispatchEvent(new Event('padswap')); } }
    if (!all) all = { ...now, any: true };
    else { now.buttons.forEach((v, i) => { all.buttons[i] = Math.max(all.buttons[i] || 0, v); }); now.axes.forEach((v, i) => { if (Math.abs(v) > Math.abs(all.axes[i])) all.axes[i] = v; }); }
  }
  return all || NONE;
}
const away = () => { if (using) { using = false; document.body.classList.remove('gamepad'); dispatchEvent(new Event('padswap')); } };
if (typeof addEventListener === 'function') for (const e of ['keydown', 'pointerdown']) addEventListener(e, x => { if (x.isTrusted) away(); }, { capture: true });
let waiting = null;
export const waitFor = got => { waiting = got; }; // the next button he presses goes to got(), or null if he presses Menu

const WAYS = { 12: [0, -1], 13: [0, 1], 14: [-1, 0], 15: [1, 0] };
const box = e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width / 2, h: r.height / 2 }; };
// The nearest thing that way: how far along counts once, how far to the side three times.
export function nearest(from, all, [dx, dy]) {
  let best = null, least = Infinity;
  for (const e of all) {
    const gap = dx ? Math.max(0, Math.abs(e.y - from.y) - e.h) : Math.max(0, Math.abs(e.x - from.x) - e.w), on = (e.x - from.x) * dx + (e.y - from.y) * dy;
    if (on < 4) continue;
    const far = on + gap * 3;
    if (far < least) { least = far; best = e; }
  }
  return best;
}
// page: the name of the open page, or null on the road. back, pause, view, eyes: what those buttons do.
export function padMenus({ page, back, pause, view, eyes, map, turn }) {
  const was = {};
  let again = 0, idle = 0;
  const list = document.body.classList;
  addEventListener('mousemove', () => { list.remove('pad', 'still'); clearTimeout(idle); idle = setTimeout(() => { if (!page()) list.add('still'); }, 2000); });
  addEventListener('keydown', () => list.remove('pad'));
  const things = () => [...document.getElementById(page()).querySelectorAll('button,input,a[href]')].filter(e => !e.disabled && e.offsetParent);
  function step(way) {
    const all = things(), now = document.activeElement;
    list.add('pad', 'still');
    if (!all.length) return;
    if (!all.includes(now)) return (all.find(e => e.classList.contains('lit')) || all[0]).focus();
    if (now.type === 'range' && way[0]) { way[0] > 0 ? now.stepUp() : now.stepDown(); for (const k of ['input', 'change']) now.dispatchEvent(new Event(k, { bubbles: true })); return; }
    const to = nearest(box(now), all.filter(e => e !== now).map(e => ({ e, ...box(e) })), way)?.e;
    if (to) { to.focus({ preventScroll: true }); to.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  }
  function look(time) {
    requestAnimationFrame(look);
    const { buttons, axes: [x, y, rx, ry] } = readPad(), down = buttons.map(v => v > 0.4), spare = v => Math.abs(v) > 0.2 ? v : 0;
    if (page() && !waiting && Math.max(Math.abs(x), Math.abs(y)) > 0.6) down[Math.abs(x) > Math.abs(y) ? x < 0 ? 14 : 15 : y < 0 ? 12 : 13] = true;
    const hit = i => down[i] && !was[i], open = page();
    if (waiting) { const i = down.findIndex((_, i) => hit(i)); if (i >= 0) { const got = waiting; waiting = null; got(i === 9 ? null : i); } }
    else if (hit(9)) pause();
    else if (!open) { if (hit(buttonOf(map(), 'view'))) view(); if (hit(buttonOf(map(), 'eyes'))) eyes(); }
    else {
      if (open === 'photo') { const near = (buttons[7] || 0) - (buttons[6] || 0); if (spare(rx) || spare(ry) || Math.abs(near) > 0.1) turn(spare(rx), spare(ry), near); }
      else if (spare(ry)) document.getElementById(open).scrollTop += ry * 16;
      for (const i in WAYS) if (hit(i)) { step(WAYS[i]); again = time + 420; } else if (down[i] && time > again) { step(WAYS[i]); again = time + 130; }
      if (hit(0)) { const e = document.activeElement; list.add('pad'); things().includes(e) ? e.click() : step([0, 1]); }
      if (hit(1)) back();
      if (hit(4) || hit(5)) { const tabs = things().filter(e => e.getAttribute('role') === 'tab'), i = tabs.findIndex(e => e.getAttribute('aria-selected') === 'true'); tabs[(i + (hit(5) ? 1 : -1) + tabs.length) % tabs.length]?.click(); }
    }
    for (let i = 0; i < 32; i++) was[i] = down[i];
  }
  requestAnimationFrame(look);
}
