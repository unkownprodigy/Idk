// The pages for the story, the missions, what a mission asks for and how it went.
import { STORY, JOBS, FUN, COINS, MOST, THIRD, find, after, opened, total, today, dayOf } from './missions.js';
import { SHOP } from './garage.js';
import { inDemo } from './demo.js';

const dollars = n => `$${n.toLocaleString('en-US')}`, use = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const LIGHT = ['Sunset', 'Day', 'Night', 'After rain', 'Storm'];
export const stars = (n, of = 3) => `<i class="stars" role="img" aria-label="${n} of ${of} stars">${Array.from({ length: of }, (_, i) => `<svg aria-hidden="true"${i < n ? ' class="on"' : ''}><use href="#i-star"/></svg>`).join('')}</i>`;
export const portrait = name => { const i = SHOP.who.findIndex(w => w.name === name); return `<i class="who" style="--x:${i % 5};--y:${i / 5 | 0}"></i>`; };
const row = (save, j, sub) => {
  if (!inDemo(j.id)) return `<button class="row job" data-go="full"><b>${j.title}<small>In the full game</small></b><span>${use('lock')}</span></button>`;
  const open = opened(save.stars, j.id), n = save.stars[j.id] || 0;
  return `<button class="row job${open && !n && j.id[0] === 's' ? ' next' : ''}" data-job="${j.id}" ${open ? '' : 'disabled'}><b>${j.title}<small>${open ? sub : 'Finish the one before it'}</small></b><span>${open ? n ? stars(n) : dollars(j.cash) : use('lock')}</span></button>`;
};
const whose = j => j.rival || j.say?.[0][0];

export function drawStory($, save) {
  $('starred').innerHTML = `${total(save.stars)} ${use('star')}`;
  $('chapters').innerHTML = STORY.map((c, i) => {
    const open = opened(save.stars, c.jobs[0].id), done = c.jobs.filter(j => save.stars[j.id]).length;
    return `<div class="chapter${open ? '' : ' shut_'}"><div class="faces">${[...new Set(c.jobs.map(whose))].slice(0, 3).map(portrait).join('')}</div><div><h3>Chapter ${i + 1}</h3><h4>${c.name}</h4><small>${done === c.jobs.length ? 'Done' : open ? c.about : inDemo(c.jobs[0].id) ? `After chapter ${i}` : 'In the full game'}</small></div></div>${open ? `<div class="rows">${c.jobs.map(j => row(save, j, j.text)).join('')}</div>` : ''}`;
  }).join('') + (save.stars.s16 ? '<p>The road is yours. Kane rides for you now, and every mission can be played again for more stars.</p>' : '');
}
export function drawJobs($, save) {
  const day = dayOf(new Date()), fresh = save.daily.day === day ? save.daily : { n: [0, 0, 0], done: [], row: save.daily.row }, have = total(save.stars);
  $('starred2').innerHTML = `${have} ${use('star')}`;
  $('today').innerHTML = today(day).map((t, i) => `<li class="${fresh.done[i] ? 'done' : ''}"><b>${t.text}</b><span>${fresh.done[i] ? 'Done' : dollars(t.cash)}</span><em style="--w:${Math.round((fresh.done[i] ? 1 : fresh.n[i] / t.n) * 100)}%"></em></li>`).join('');
  $('streak').textContent = fresh.row > 1 ? `${fresh.row} days in a row` : 'They fill up while you ride. New ones tomorrow';
  $('jobs').innerHTML = JOBS.map(j => row(save, j, `${j.text}`)).join('');
  $('hidden').innerHTML = `<b>Hidden tokens<small>${save.coins.length === COINS ? 'You found them all' : 'In the open world. Some need a jump'}</small></b><span>${save.coins.length} / ${COINS}</span>`;
  $('fun').innerHTML = FUN.map(f => { const open = have >= f.stars; return `<button class="row switch" role="switch" data-fun="${f.id}" aria-checked="${!!(open && save.fun[f.id])}" ${open ? '' : 'disabled'}><b>${f.name}<small>${open ? f.about : `Opens at ${f.stars} stars`}</small></b>${open ? '<em></em>' : `<span>${use('lock')}</span>`}</button>`; }).join('');
}
// How to do the newer things, with keys and with thumbs.
const HOW = {
  burnout: ['Stop, then hold W and S together. Steer to spin round', 'Stop, then hold the Burnout button. Steer to spin round'],
  stoppie: ['At speed, hold S and Shift together', 'At speed, let go of Gas and push the stick all the way forward'],
  drift: ['At speed, hold W and S and steer', 'At speed, hold Gas and push the stick into a top corner'],
  drag: ['While it counts down, hold W and S to warm the tire. Let go of S on Go', 'While it counts down, hold the Burnout button to warm the tire. Slide to Gas on Go'],
};
export function drawBrief($, save, id) {
  const j = find(id), n = save.stars[id] || 0, gift = j.gift && !n && `${j.gift[1]} joins your riders`;
  $('briefed').textContent = j.title;
  $('talk').innerHTML = (j.say || []).map(([who, what], i, all) => `<li class="${i && all[i - 1][0] === who ? 'more' : ''}">${i && all[i - 1][0] === who ? '' : portrait(who)}<div>${i && all[i - 1][0] === who ? '' : `<b>${who}</b>`}<p>${what}</p></div></li>`).join('');
  $('asked').innerHTML = `<b>${j.text}</b><small>${[LIGHT[j.hour], j.open ? 'Open world' : 'Highway', j.time && j.goal[0] !== 'duel' && `${j.time} seconds`, j.whole && 'No crashing'].filter(Boolean).join(', ')}</small>${j.tip || j.drag ? `<small>${HOW[j.tip || 'drag'][document.body.classList.contains('touch') ? 1 : 0]}</small>` : ''}`;
  $('worth').innerHTML = [['Finish it', true], ['Without a crash'], [THIRD(j)]].map(([t]) => `<li>${use('star')}${t}</li>`).join('') + `<li class="pay">${n ? `Best so far: ${n} of 3 stars` : `Pays ${dollars(j.cash)}${gift ? `. ${gift}` : ''}`}</li>`;
}
// how: { id, won, why, stars: [three], cash, gifts: [text], ended: how long it took }
export function drawResult($, save, how) {
  const j = find(how.id), next = how.won && after(how.id), ready = next && opened(save.stars, next.id);
  $('went').textContent = how.won ? 'Mission done' : 'Not this time';
  $('gained').innerHTML = how.won ? `<div class="big">${how.stars.map(on => `<svg aria-hidden="true"${on ? ' class="on"' : ''}><use href="#i-star"/></svg>`).join('')}</div><ul>${['Finished', 'No crash', THIRD(j)].map((t, i) => `<li class="${how.stars[i] ? 'on' : ''}">${t}</li>`).join('')}</ul>` : `<p class="why">${how.why}</p>`;
  $('last').innerHTML = how.won && j.end ? `<li>${portrait(j.end[0])}<div><b>${j.end[0]}</b><p>${j.end[1]}</p></div></li>` : '';
  $('paid').innerHTML = [how.cash && `+${dollars(how.cash)}`, ...how.gifts || []].filter(Boolean).map(t => `<li>${t}</li>`).join('');
  $('onward').hidden = !ready; $('onward').dataset.job = ready ? next.id : '';
  if (ready) $('onward').querySelector('small').textContent = inDemo(next.id) ? next.title : 'In the full game';
  if (ready && !inDemo(next.id)) $('onward').dataset.go = 'full'; else delete $('onward').dataset.go;
  $('retry').dataset.go_ = how.id; $('retry').querySelector('span').textContent = how.won ? 'Play again' : 'Try again';
  $('retry').classList.toggle('lit', !ready); $('onward').classList.toggle('lit', !!ready);
}
