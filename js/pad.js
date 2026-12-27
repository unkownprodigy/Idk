// The menus with a gamepad: cross or left stick moves between the buttons, A presses, B goes back, Start pauses.
// Riding with one is in readInput, in main.js.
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
export function padMenus({ page, back, pause, view, eyes }) {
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
    let pads = [];
    try { pads = navigator.getGamepads?.() || []; } catch {}
    const down = {};
    for (const p of pads) {
      if (p?.mapping !== 'standard') continue;
      p.buttons.forEach((b, i) => { down[i] ||= b.pressed; });
      const [x, y] = p.axes;
      if (Math.max(Math.abs(x), Math.abs(y)) > 0.6) down[Math.abs(x) > Math.abs(y) ? x < 0 ? 14 : 15 : y < 0 ? 12 : 13] = true;
    }
    const hit = i => down[i] && !was[i], open = page();
    if (hit(9)) pause();
    else if (!open) { if (hit(8)) view(); if (hit(11)) eyes(); }
    else {
      for (const i in WAYS) if (hit(i)) { step(WAYS[i]); again = time + 420; } else if (down[i] && time > again) { step(WAYS[i]); again = time + 130; }
      if (hit(0)) { const e = document.activeElement; list.add('pad'); things().includes(e) ? e.click() : step([0, 1]); }
      if (hit(1)) back();
      if (hit(4) || hit(5)) { const tabs = things().filter(e => e.getAttribute('role') === 'tab'), i = tabs.findIndex(e => e.getAttribute('aria-selected') === 'true'); tabs[(i + (hit(5) ? 1 : -1) + tabs.length) % tabs.length]?.click(); }
    }
    for (let i = 0; i < 17; i++) was[i] = down[i];
  }
  requestAnimationFrame(look);
}
