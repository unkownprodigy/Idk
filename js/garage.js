// Everything his money buys besides motors, and the garage page that sells it. A tap tries a thing on; what he doesn't own yet he can then buy.
// Saves remember things by their place in these lists, so new ones go at the end.
import { RESTORE, BIKES, COLORS, FENDER, mph, per } from './config.js';
import { UPGRADES, has as step, price } from './extras.js';
import { DEMO } from './demo.js';
import { OPEN, PRICES, dear, short as lacking } from './ryder.js';

const shades = (own, cost, list) => [{ name: own, cost: 0 }, ...list.map(([name, hex, price = cost]) => ({ name, hex, cost: price }))];
const parts = list => [{ name: 'None', cost: 0 }, ...list.map(([name, cost, kind, hex]) => ({ name, cost, kind, hex }))];
export const SHOP = {
  bike: BIKES, color: COLORS,
  wrap: [['None', 0], ['Stripes', 900], ['Checkers', 1400], ['Camo', 2200], ['Tiger', 3000], ['Retro', 3500], ['Carbon', 4500], ['Flames', 6000], ['Splash', 8000], ['Galaxy', 14000]].map(([name, cost]) => ({ name, cost })),
  rim: shades('Stock', 500, [['Silver', '#b9bec4', 300], ['White', '#ecebe7', 300], ['Red', '#c0161e'], ['Blue', '#1f5fd0'], ['Orange', '#ee6a1a', 800], ['Volt', '#c3ea2c', 1200], ['Purple', '#7a35d6', 1200], ['Chrome', '#dfe3e8', 4000], ['Gold', '#d9a62e', 7000]]),
  glow: shades('Off', 2500, [['White', '#e8f0ff', 2000], ['Red', '#ff1a12'], ['Amber', '#ff8a00'], ['Green', '#25ff3a'], ['Ice', '#19d8ff'], ['Blue', '#1a3cff'], ['Purple', '#8c1aff'], ['Pink', '#ff1a9c'], ['Rainbow', 'rainbow', 12000]]),
  head: [['Hair', 0], ['Beanie', 250, 'beanie'], ['Cap', 300, 'cap'], ['Ski mask', 500, 'mask'], ['Helmet', 1200, 'helmet'], ['Motocross', 2500, 'cross']].map(([name, cost, kind]) => ({ name, cost, kind })),
  shell: [{ name: 'White', hex: '#e9e7e2', cost: 0 }, ...shades('', 300, [['Black', '#17181b'], ['Grey', '#6b6f75'], ['Red', '#c01a20'], ['Blue', '#1c56c4'], ['Orange', '#ee6a1a'], ['Volt', '#c3ea2c', 600], ['Purple', '#6a33c4', 600], ['Pink', '#e8408f', 600], ['Gold', '#c9962a', 3000]]).slice(1)],
  top: shades('Black', 350, [['White', '#d9d8d4'], ['Grey', '#7c8187'], ['Red', '#b3161c'], ['Navy', '#1b2b55'], ['Forest', '#1f4a31'], ['Sand', '#b79a6d'], ['Orange', '#e2611c', 600], ['Purple', '#5b2fae', 600], ['Volt', '#b9e02a', 900]]),
  legs: shades('Black', 300, [['Denim', '#33507f'], ['Grey', '#8a8d92'], ['Sand', '#a88f66'], ['White', '#d6d5d0', 500]]),
  shoes: shades('White', 400, [['Black', '#141517'], ['Red', '#c0161e'], ['Blue', '#1f5fd0'], ['Volt', '#c3ea2c', 700]]),
  gloves: shades('None', 200, [['Black', '#141517'], ['White', '#dcdbd7'], ['Red', '#b3161c'], ['Volt', '#b9e02a', 400]]),
  // Who is riding. Most of it costs nothing: anybody should be able to look like themselves.
  skin: shades('Own', 0, [['Ebony', '#3f2417'], ['Espresso', '#55301f'], ['Cocoa', '#7d482b'], ['Bronze', '#a8683f'], ['Honey', '#c1855a'], ['Tan', '#d39c74'], ['Peach', '#dfac8b'], ['Fair', '#ecc2a5']]),
  hair: [['Twists'], ['Bald', 'bald'], ['Buzz cut', 'buzz'], ['Flat top', 'flat'], ['Afro', 'afro'], ['Braids', 'rows'], ['Locs', 'locs'], ['Mohawk', 'mohawk'], ['Top bun', 'bun'], ['Ponytail', 'pony'], ['Long', 'long']].map(([name, kind]) => ({ name, kind, cost: 0 })),
  dye: shades('Black', 0, [['Brown', '#4a2814'], ['Auburn', '#7a2f14'], ['Blond', '#c89a55'], ['Silver', '#b9bcc2'], ['Red', '#d01a1e', 200], ['Pink', '#ff2a8a', 200], ['Blue', '#1f6bff', 200], ['Purple', '#7a2be0', 200], ['Volt', '#b9e02a', 200]]),
  beard: [['None'], ['Goatee', 'goatee'], ['Full beard', 'full']].map(([name, kind]) => ({ name, kind, cost: 0 })),
  face: [['None', 0], ['Shades', 250, 'shades'], ['Round', 400, 'round'], ['Speed', 700, 'wrap'], ['Bandana', 300, 'bandana']].map(([name, cost, kind]) => ({ name, cost, kind })),
  build: [['Regular'], ['Slim', 'slim'], ['Strong', 'strong'], ['Big', 'big'], ['Petite', 'petite']].map(([name, kind]) => ({ name, kind, cost: 0 })),
  // Whole riders: who they are and all they wear, by the names above. Those without a price come from the story.
  who: [
    ['Zay', 0, {}],
    ['Lena', 0, { skin: 'Tan', hair: 'Ponytail', dye: 'Brown', build: 'Petite', top: 'White', legs: 'Denim' }],
    ['Dre', 0, { skin: 'Espresso', hair: 'Flat top', beard: 'Goatee', build: 'Strong', top: 'Grey' }],
    ['Sky', 0, { skin: 'Fair', hair: 'Long', dye: 'Blond', build: 'Slim', top: 'Navy' }],
    ['Marco', 600, { skin: 'Honey', hair: 'Buzz cut', beard: 'Full beard', build: 'Big', face: 'Shades', top: 'Forest', legs: 'Sand' }],
    ['Roxy', 900, { skin: 'Peach', hair: 'Mohawk', dye: 'Pink', build: 'Petite', face: 'Round', top: 'Black', legs: 'White', gloves: 'Black' }],
    ['Kofi', 1200, { skin: 'Ebony', hair: 'Locs', build: 'Slim', face: 'Speed', top: 'Orange', shoes: 'Black' }],
    ['Yuki', 1500, { skin: 'Fair', hair: 'Top bun', dye: 'Silver', build: 'Petite', face: 'Bandana', shell: 'Red', top: 'Purple', gloves: 'White' }],
    ['Jay', null, { skin: 'Peach', hair: 'Twists', dye: 'Blond', build: 'Slim', face: 'Round', top: 'Forest', legs: 'Sand', shoes: 'Black' }],
    ['Rico', null, { skin: 'Honey', hair: 'Flat top', beard: 'Goatee', top: 'Navy', legs: 'Denim', gloves: 'Black' }],
    ['Ace', null, { hair: 'Braids', beard: 'Goatee', build: 'Strong', top: 'Red', shoes: 'Red', gloves: 'Black' }],
    ['Nova', null, { skin: 'Bronze', hair: 'Afro', dye: 'Purple', build: 'Petite', face: 'Speed', top: 'Volt', shoes: 'Volt' }],
    ['Kane', null, { skin: 'Cocoa', hair: 'Bald', beard: 'Full beard', build: 'Big', face: 'Shades', top: 'Purple', shoes: 'Black', gloves: 'Black' }],
  ].map(([name, cost, wears]) => ({ name, cost, wears })),
  trail: shades('Off', 1500, [['White', '#ffffff'], ['Red', '#ff2a1a'], ['Orange', '#ff8a14'], ['Green', '#2aff4a'], ['Ice', '#19d8ff'], ['Purple', '#9a2aff'], ['Pink', '#ff2a9c'], ['Rainbow', 'rainbow', 6000]]),
  smoke: shades('Natural', 900, [['Red', '#ff3a2a'], ['Orange', '#ff9330'], ['Yellow', '#ffe14a'], ['Green', '#4dff6a'], ['Ice', '#4fdcff'], ['Blue', '#3d6bff'], ['Purple', '#a54dff'], ['Pink', '#ff5fb8'], ['Black', '#1b1c1f'], ['Rainbow', 'rainbow', 5000]]),
  under: shades('Off', 1800, [['White', '#eaf1ff'], ['Red', '#ff2418'], ['Amber', '#ff9a14'], ['Green', '#2dff52'], ['Ice', '#22d6ff'], ['Blue', '#2b49ff'], ['Purple', '#9a2bff'], ['Pink', '#ff2f9f'], ['Rainbow', 'rainbow', 8000]]),
  engine: [['Electric', 0], ['Two-stroke', 1500, 'two'], ['V-twin', 2500, 'twin'], ['Superbike', 4000, 'four'], ['Jet', 6000, 'jet'], ['Hover', 7500, 'hover']].map(([name, cost, kind]) => ({ name, cost, kind })),
  horn: [['Stock', 0], ['Truck', 400, 'truck'], ['Duck', 500, 'duck'], ['Ahooga', 900, 'ahooga'], ['Laser', 1200, 'laser'], ['Tune', 1500, 'tune'], ['Train', 2500, 'train']].map(([name, cost, kind]) => ({ name, cost, kind })),
  // Parts for any bike (mods.js), and what he wears on his back.
  flag: parts([['Checkered', 600, 'check'], ['Rearbound', 600, 'black'], ['Sunset', 900, 'sunset'], ['Red star', 600, 'red'], ['Whip light', 2800, 'light']]),
  guards: parts([['Black', 500, 'hand', '#17181b'], ['White', 500, 'hand', '#eceae5'], ['Red', 500, 'hand', '#c0161e'], ['Blue', 500, 'hand', '#1f5fd0'], ['Volt', 700, 'hand', '#c3ea2c']]),
  mirrors: parts([['Chrome', 900, 'round'], ['Sport', 900, 'wing'], ['Bar end', 1200, 'end']]),
  screen: parts([['Clear', 700, 'clear'], ['Smoked', 700, 'smoke'], ['Touring', 1100, 'tall']]),
  lamps: parts([['Twin lamps', 1200, 'twin'], ['Light bar', 2600, 'bar'], ['Gold lamps', 3200, 'gold']]).map((o, i) => i ? { ...o, power: [0, 1, 1.7, 1.2][i] } : o),
  phone: parts([['Live map', 800, 'map'], ['Action cam', 600, 'cam'], ['Speaker', 700, 'box']]),
  bags: parts([['Leather', 1100, 'leather', '#5f3a1f'], ['Hard cases', 1500, 'hard', '#202226'], ['Bar roll', 600, 'front']]),
  plate: parts([['White plate', 400, 'white'], ['Black plate', 600, 'black']]),
  crash: parts([['Black', 700, 'bars', '#1d1f22'], ['Chrome', 1400, 'bars', '#e2e5ea'], ['Red', 900, 'bars', '#b3161c']]),
  pegs: parts([['Chrome', 500, 'pegs', '#e2e5ea'], ['Gold', 1800, 'pegs', '#d9a62e'], ['Red', 600, 'pegs', '#c0161e']]),
  pipe: parts([['Single', 1600, 'one', '#c9ccd1'], ['Twin', 2600, 'twin', '#c9ccd1'], ['Burnt blue', 3400, 'twin', '#4d6fb8']]),
  charm: parts([['Dice', 300, 'dice'], ['Tassels', 300, 'tassels'], ['Rag', 200, 'rag'], ['Drag chain', 1500, 'chain']]),
  auto: parts([['Wheelie controller', 10000, 'box']]),
  back: parts([['Backpack', 400, 'pack', '#2a3b52'], ['Black cape', 1500, 'cape', '#141418'], ['Red cape', 1500, 'cape', '#a80f18'], ['Scarf', 500, 'scarf', '#b3161c'], ['Wings', 9000, 'wings']]),
};
// Only for Ryder Tokens (ryder.js), never for cash. They stand at the end of their lists, and show only where the token shop is open.
export const shop = { open: OPEN && !DEMO };
export const EXCLUSIVE = [
  ['wrap', 'Lava', 'It flows and glows'], ['wrap', 'Circuit', 'Light runs along it'], ['wrap', 'Chameleon', 'A new color from every side'],
  ['head', 'Crown', 'Gold, worn over any hair', { kind: 'crown' }], ['engine', 'V8', 'Deep and lumpy', { kind: 'v8' }],
  ['trail', 'Miami', 'Pink runs into blue', { hex: 'miami' }], ['smoke', 'Miami', 'Pink and blue burnouts', { hex: 'miami' }],
  ['glow', 'Siren', 'Red to blue and back', { hex: 'siren' }], ['under', 'Fire', 'It flickers like a flame', { hex: 'fire' }], ['horn', 'Stadium', 'The one from the game', { kind: 'stadium' }],
].map(([kind, name, about, more]) => { const item = { name, cost: null, ryd: PRICES[`${kind}:${name}`], about, ...more }; return { kind, item, i: SHOP[kind].push(item) - 1 }; });
export const PAINTED = SHOP.wrap.push({ name: 'Your own', cost: 0 }) - 1; // the wrap he painted: see make.js
for (const name of ['Yellow cab', 'Tricolore', 'Rising sun', 'Stars', 'Riviera']) SHOP.wrap.push({ name, cost: null, how: 'Stamps' }); // for finishing a city: see passport.js
for (const [name, kind, how] of [['Santa hat', 'santa', 'Christmas'], ['Witch hat', 'witch', 'Halloween'], ['Straw hat', 'straw', 'Summer']]) SHOP.head.push({ name, kind, cost: null, how }); // for finding all that a season laid out: see season.js
for (const [name, kind, cost] of [['Cowboy hat', 'cowboy', 900], ['Bucket hat', 'bucket', 450], ['Party hat', 'party', 300]]) SHOP.head.push({ name, kind, cost });
for (const [name, kind, cost] of [['Police', 'police', 1400], ['Ice cream van', 'ice', 800], ['Ship', 'ship', 2000], ['Robot', 'robot', 700]]) SHOP.horn.push({ name, kind, cost });
SHOP.pegs.push(...parts([['Training wheels', 800, 'training', '#c0161e']]).slice(1));
SHOP.rack = parts([['Pizza box', 300, 'pizza'], ['Surf board', 1200, 'surf'], ['Boom box', 1500, 'boom'], ['Taxi sign', 900, 'taxi'], ['Teddy bear', 700, 'teddy'], ['Rocket', 5000, 'rocket']]);
SHOP.cover = parts([['Carbon', 1400, 'carbon'], ['Chrome', 2200, 'chrome'], ['Hypno', 1200, 'hypno'], ['Smiley', 900, 'smile'], ['Pizza', 1100, 'pizza'], ['Saw blade', 2600, 'saw']]);
export const coin = '<svg class="ryd" aria-hidden="true"><use href="#i-ryd"/></svg>';
const PARTS = ['skin', 'hair', 'dye', 'beard', 'face', 'build', 'head', 'shell', 'top', 'legs', 'shoes', 'gloves']; // what a whole rider changes
const placeOf = (kind, name) => Math.max(0, SHOP[kind].findIndex(o => o.name === name));
const TABS = [
  ['Bike', [['bike', 'Bike'], ['map', 'Power'], ['engine', 'Motor sound'], ['horn', 'Horn']]],
  ['Style', [['color', 'Paint'], ['wrap', 'Wrap'], ['rim', 'Rims'], ['glow', 'Wheel lights'], ['under', 'Light underneath'], ['trail', 'Light trail'], ['smoke', 'Tire smoke']]],
  ['Rider', [['who', 'Riders'], ['skin', 'Skin'], ['hair', 'Hair'], ['dye', 'Hair color'], ['beard', 'Beard'], ['face', 'Face'], ['build', 'Build']]],
  ['Clothes', [['head', 'Headwear'], ['shell', 'Its color'], ['top', 'Hoodie'], ['legs', 'Pants'], ['shoes', 'Shoes'], ['gloves', 'Gloves'], ['back', 'On his back']]],
  ['Looks', []],
  ['Upgrades', []],
  ['Parts', [['flag', 'Flag and whip'], ['mirrors', 'Mirrors'], ['lamps', 'Extra lamps'], ['screen', 'Windscreen'], ['guards', 'Hand guards'], ['auto', 'Auto wheelie'], ['phone', 'On the bars'], ['pipe', 'Pipes'], ['crash', 'Crash bars'], ['pegs', 'Axle pegs'], ['cover', 'Wheel covers'], ['rack', 'On the tail'], ['bags', 'Bags'], ['plate', 'Number plate'], ['charm', 'Hang something']]],
];
const ORDER = [0, 1, 6, 2, 3, 4, 5]; // as they stand along the top
export const onHim = tab => tab >= 2 && tab < 6; // pages where he is what one looks at
export const MODS = [...TABS[6][1].map(([k]) => k), 'back'];
export const comes = (save, trying) => !!BIKES[trying?.kind === 'bike' ? trying.i : save.bike]?.auto; // the wheelie controller is built into this bike
export const modsOf = (save, trying) => Object.fromEntries(MODS.map(k => [k, SHOP[k][trying?.kind === k ? trying.i : fitted(save, k) || (k === 'auto' && comes(save, trying) ? 1 : 0)] || SHOP[k][0]]));
const LISTS = { color: 'colors', map: 'maps', bike: 'bikes' }; // the first things there were to buy keep their own places in a save

export const list = (save, kind) => kind === 'map' ? BIKES[save.bike].maps : SHOP[kind];
export const owned = (save, kind) => LISTS[kind] ? save[LISTS[kind]] : save.own[kind] ||= [0];
export const fitted = (save, kind) => (LISTS[kind] ? save[kind] : save.fit[kind]) || 0;
export const shut = (kind, i) => DEMO && kind === 'bike' && i > 0; // only in the full game
export const has = (save, kind, i) => !shut(kind, i) && list(save, kind)[i]?.cost === 0 || owned(save, kind).includes(i);
export const give = (save, kind, name) => { const i = placeOf(kind, name); if (!has(save, kind, i)) owned(save, kind).push(i); return SHOP[kind][i]; }; // a present
export const putOn = (save, kind, i) => {
  if (LISTS[kind]) { save[kind] = i; return; }
  save.fit[kind] = i;
  if (kind !== 'who') { if (PARTS.includes(kind)) save.fit.who = -1; return; } // his own mix from now on
  for (const k of PARTS) { const n = placeOf(k, SHOP.who[i].wears[k]); save.fit[k] = n; if (!has(save, k, n)) owned(save, k).push(n); }
};
// What he and his bike look like now. trying: { kind, i } he has not paid for.
export function outfit(save, trying) {
  const whole = trying?.kind === 'who' && PARTS, at = k => trying?.kind === k ? trying.i : whole && whole.includes(k) ? placeOf(k, SHOP.who[trying.i].wears[k]) : fitted(save, k), pick = k => SHOP[k][at(k)] || SHOP[k][0], { hex: paint } = pick('color');
  const own = BIKES[trying?.kind === 'bike' ? trying.i : save.bike]?.stock; // the color it comes in, until he paints it
  return { paint: own && !at('color') ? own : paint, wrap: at('wrap'), rim: pick('rim').hex, glow: pick('glow').hex, look: { head: pick('head').kind, paint: pick('shell').hex, top: pick('top').hex, legs: pick('legs').hex, shoes: pick('shoes').hex, gloves: pick('gloves').hex, skin: pick('skin').hex, hair: pick('hair').kind, dye: pick('dye').hex, beard: pick('beard').kind, face: pick('face').kind, build: pick('build').kind }, under: pick('under').hex, trail: pick('trail').hex, smoke: pick('smoke').hex };
}

// What it costs to get the scratches out of the bike he is on.
export const polishing = save => Math.ceil((save.scuffs?.[save.bike] || 0) * 60) * 10;
const dollars = n => `$${n.toLocaleString('en-US')}`;
const MOD = { sunset: '#ff8a3a', red: '#d01a24', light: '#8c5bff', gold: '#d9a62e', smoke: '#6d747c', chain: '#b9bec4', tassels: '#ff5fb8', rag: '#c0262e', wings: '#f3f1ea' };
const WRAP = ['#e9e7e2', 'linear-gradient(115deg,#e2e0da 26%,#111 27% 50%,#e2e0da 51% 58%,#111 59% 69%,#e2e0da 70%)', 'conic-gradient(#111 25%,#e2e0da 0 50%,#111 0 75%,#e2e0da 0) 0 0/16px 16px',
  'radial-gradient(circle at 28% 30%,#2b2f2c 0 25%,#0000 27%),radial-gradient(circle at 74% 58%,#14171a 0 26%,#0000 28%),radial-gradient(circle at 30% 82%,#59625c 0 22%,#0000 24%),#939c95',
  'repeating-linear-gradient(104deg,#ef8f2f 0 6px,#111 7px 10px)', 'linear-gradient(160deg,#e9e7e2 30%,#d8501a 31% 43%,#e88a1c 44% 56%,#efbe55 57% 69%,#e9e7e2 70%)', 'conic-gradient(#15171a 25%,#33373c 0 50%,#15171a 0 75%,#33373c 0) 0 0/8px 8px',
  'linear-gradient(80deg,#ffd23f 12%,#ff7a14 38%,#c21807 60%,#111 66%)', 'radial-gradient(circle at 28% 30%,#f0186b 0 24%,#0000 26%),radial-gradient(circle at 74% 38%,#12b5ea 0 20%,#0000 22%),radial-gradient(circle at 52% 76%,#c3ea2c 0 24%,#0000 26%),#f0efec',
  'radial-gradient(circle at 70% 26%,#fff 0 4%,#0000 6%),radial-gradient(circle at 30% 34%,#8a35e0,#0000 58%),radial-gradient(circle at 74% 72%,#1f88d2,#0000 55%),#070a1c',
  'radial-gradient(circle at 34% 40%,#0000 0 17%,#ffb020 19% 23%,#e02a00 27%,#0000 34%),radial-gradient(circle at 78% 72%,#0000 0 14%,#ff9a10 17% 22%,#c81e00 27%,#0000 35%),#140807', 'linear-gradient(90deg,#0000 47%,#28e0ff 48% 53%,#0000 54%),linear-gradient(#0000 30%,#1590a8 31% 36%,#0000 37% 66%,#28e0ff 67% 72%,#0000 73%),#03090c', 'linear-gradient(120deg,#0a9aa8,#5a22d0 38%,#e02a90 66%,#ffa030)'];
const metal = hex => ({ '#dfe3e8': 'linear-gradient(160deg,#fff,#8d949c 45%,#f4f6f8 55%,#a3aab2)', '#d9a62e': 'linear-gradient(160deg,#ffe9a6,#a8741a 45%,#ffdf86 55%,#c08a24)', '#c9962a': 'linear-gradient(160deg,#ffe9a6,#a8741a 45%,#ffdf86 55%,#c08a24)' })[hex] || hex;
const TWO = { siren: ['#ff1420', '#1f3cff'], fire: ['#ff3a08', '#ffa11e'], miami: ['#ff2a9c', '#19d8ff'] };
const RAINBOW = 'conic-gradient(#f33,#fb3,#3f4,#3cf,#53f,#f3a,#f33)', OWN = { skin: '#6b4027', dye: '#141517', rim: '#26282b', top: '#17181a', legs: '#17181a', shoes: '#dcdbd7', smoke: '#d9d9d6' };
// assets/looks.jpg: the pictures of these, six to a row
const LOOKS = ['hair', 'beard', 'face', 'build'].flatMap(k => SHOP[k].map((_, i) => k + i));
// The little picture on a tile
function sample(kind, i, { hex, kind: gear }) {
  const two = TWO[hex];
  if (kind === 'head') return `<svg class="hat" aria-hidden="true"><use href="#h-${gear || 'hair'}"/></svg>`;
  if (kind === 'who') return `<i class="who" style="--x:${i % 5};--y:${i / 5 | 0}"></i>`;
  if (['hair', 'beard', 'face', 'build'].includes(kind)) return `<i class="look" style="--x:${LOOKS.indexOf(kind + i) % 6};--y:${LOOKS.indexOf(kind + i) / 6 | 0}"></i>`;
  if (kind === 'engine' || kind === 'horn') return `<svg class="wave" viewBox="0 0 44 26" aria-hidden="true"><path d="${Array.from({ length: 11 }, (_, k) => { const h = 2 + 10 * Math.abs(Math.sin((k + 1) * (1.3 + i * 0.83) + i * 2 + (kind === 'horn' ? 1 : 0))); return `M${2 + k * 4} ${(13 - h).toFixed(1)}v${(2 * h).toFixed(1)}`; }).join('')}"/></svg>`;
  if (kind === 'under') return hex ? `<i style="border-radius:50%;width:54px;height:20px;margin:7px 0;box-shadow:none;background:radial-gradient(closest-side,${two ? `#fff,${two[1]} 30%,${two[0]} 62%` : hex === 'rainbow' ? '#fff,#f3a 30%,#53f 55%,#0ff8 75%' : `#fff,${hex} 45%`},#0000)"></i>` : '<i class="none"></i>';
  if (MODS.includes(kind)) return i ? `<svg class="mod" aria-hidden="true" style="color:${hex ? metal(hex)[0] === '#' ? hex : '#d9a62e' : MOD[gear] || '#cfd4da'}"><use href="#m-${kind === 'back' ? gear : kind === 'charm' ? gear : kind}"/></svg>` : '<i class="none"></i>';
  if (kind === 'wrap') return `<i style="background:${WRAP[i] || ['conic-gradient(#f33,#fb3,#3f4,#3cf,#a3f,#f33)', 'conic-gradient(#111 25%,#f2b318 0 50%,#111 0 75%,#f2b318 0) 0 0/18px 18px', 'linear-gradient(90deg,#14308a 33%,#f2f2ee 33% 66%,#c8102e 66%)', 'radial-gradient(circle at 50% 60%,#c8102e 0 28%,#0000 30%),repeating-conic-gradient(from 0deg at 50% 60%,#c8102e 0 11deg,#f4f2ee 11deg 22deg)', 'linear-gradient(90deg,#14245c 45%,#0000 45%),repeating-linear-gradient(0deg,#b8142c 0 5px,#f2f2ee 5px 10px)', 'linear-gradient(0deg,#0b5c8a 25%,#f2f2ee 25% 32%,#2ba7b8 32% 55%,#f59a5a 55% 78%,#e8484e 78%)'][i - PAINTED]}"></i>`;
  const own = OWN[kind], c = metal(hex || own || '#0000');
  if (!hex && !own) return '<i class="none"></i>';
  if (kind === 'rim') return `<i class="ring" style="background:${c}"></i>`;
  if (kind === 'trail') return `<i style="border-radius:12px 40px 40px 12px;height:16px;margin:9px 0;width:52px;background:linear-gradient(90deg,#0000,${two ? `${two[0]},${two[1]},${two[0]}` : hex === 'rainbow' ? '#f33,#fb3,#3f4,#3cf,#a3f' : hex})"></i>`;
  if (kind === 'smoke') { const c = two ? [two[0], two[1], two[0]] : hex === 'rainbow' ? ['#ff5a5a', '#59ff8a', '#5aa8ff'] : Array(3).fill(hex || own); return `<i style="background:radial-gradient(circle at 30% 62%,${c[0]},#0000 38%),radial-gradient(circle at 56% 38%,${c[1]},#0000 42%),radial-gradient(circle at 76% 66%,${c[2]},#0000 34%),#0b0c0e"></i>`; }
  if (kind === 'glow') return `<i class="ring lamp" style="background:${two ? `linear-gradient(90deg,${two[0]} 35%,${two[1]} 65%)` : hex === 'rainbow' ? RAINBOW : hex};--c:${two ? two[1] : hex === 'rainbow' ? '#fff8' : hex}"></i>`;
  return `<i style="background:${c}"></i>`;
}

// tab: which of the three. trying: as above.
export function drawGarage($, save, tab, trying) {
  const { cash } = save;
  $('tabs').innerHTML = ORDER.map(i => [TABS[i][0], i]).map(([name, i]) => `<button role="tab" id="tab-${i}" data-tab="${i}" aria-selected="${tab === i}">${name}</button>`).join('');
  const button = (kind, i, look, inside) => `<button class="${look}${trying?.kind === kind && trying.i === i ? ' try' : ''}" id="${kind}-${i}" data-kind="${kind}" data-i="${i}" aria-pressed="${fitted(save, kind) === i}">${inside}</button>`;
  const tag = (kind, i, item, on = 'On', off = '') => fitted(save, kind) === i ? on : shut(kind, i) ? 'Full game' : has(save, kind, i) ? off : item.ryd ? `<span class="ryds">${coin}${item.ryd}</span>` : item.cost === null ? item.how || 'Story' : `<span class="${cash >= item.cost ? 'can' : ''}">${dollars(item.cost)}</span>`;
  const all = kind => list(save, kind).map((item, i) => item.ryd && !shop.open && !has(save, kind, i) || kind === 'wrap' && i === PAINTED && !save.paint ? '' : kind === 'bike' ? button(kind, i, 'row bike', `<div><b>${item.name}</b><small>${item.about}</small></div><span>${tag(kind, i, item, 'Riding', 'Ride')}</span>`)
    : kind === 'map' ? button(kind, i, 'row hp', `<b>${item.hp}<small>hp</small></b><div><b>${item.name}</b><small>${mph(item.top)} ${per()}</small><i style="--w:${item.hp / 0.8}%"></i></div><span>${tag(kind, i, item, 'Fitted', 'Fit')}</span>`)
      : button(kind, i, 'tile', `${sample(kind, i, item)}${item.name}<span>${tag(kind, i, item) || '&nbsp;'}</span>`)).join('');
  $('shelf').innerHTML = TABS[tab][1].map(([kind, title]) => kind === 'shell' && !['beanie', 'cap', 'helmet', 'cross'].includes(outfit(save, trying).look.head) ? '' : `<h3>${title}${kind === 'auto' && comes(save) ? ', built into this bike' : ''}</h3><div class="${kind === 'bike' || kind === 'map' ? 'rows' : ['head', 'hair', 'beard', 'face', 'build', 'who'].includes(kind) ? 'tiles few' : 'tiles'}">${all(kind)}</div>`).join('')
    + (tab ? '' : `${BIKES[save.bike].model === 'rusty' ? `<h3>Restore it</h3><div class="rows">${RESTORE.map(([n, t, cost], i) => { const on = save.rust?.includes(i); return `<button class="row" data-part_="${i}" ${on || cash < cost ? 'disabled' : ''}><b>${n}<small>${t}</small></b><span class="${!on && cash >= cost ? 'can' : ''}">${on ? 'Done' : dollars(cost)}</span></button>`; }).join('')}</div>` : ''}<h3>Condition</h3><div class="rows"><button class="row" data-go="dyno"><b>Tune and test run<small>Gearing, power band, 0 to 60</small></b><span>Open</span></button><button class="row" id="wash" ${cash < 20 ? 'disabled' : ''}><b>Bike wash<small>Mud and dust off</small></b><span class="${cash >= 20 ? 'can' : ''}">$20</span></button>${polishing(save) ? `<button class="row" id="polish" ${cash < polishing(save) ? 'disabled' : ''}><b>Polish out the scratches<small>${Math.round(save.scuffs[save.bike] * 100)}% scratched</small></b><span class="${cash >= polishing(save) ? 'can' : ''}">${dollars(polishing(save))}</span></button>` : ''}</div><h3>Rear fender</h3><button class="row" id="repair" ${save.fender >= 100 || cash < FENDER.cost ? 'disabled' : ''}><b>${save.fender >= 100 ? 'Like new' : save.fender ? `${save.fender}% left` : 'Worn away'}</b><span>${save.fender >= 100 ? '' : cash >= FENDER.cost ? `<span class="buy">Replace, ${dollars(FENDER.cost)}</span>` : `Replace, ${dollars(FENDER.cost)}`}</span></button>`);
  if (tab === 4) $('shelf').innerHTML = drawLooks(save); else if (tab === 5) $('shelf').innerHTML = drawUpgrades(save);
  $('offer').hidden = !trying;
  if (!trying) return;
  const item = list(save, trying.kind)[trying.i], short = item.cost === null ? 1 : item.cost - cash, title = TABS.flatMap(t => t[1]).find(([k]) => k === trying.kind)[1];
  const want = item.ryd && lacking(save, item.ryd);
  const sell = item.ryd ? (want ? `<button id="buy" data-go="ryd">Get ${coin}${want} more</button>` : `<button id="buy">Buy ${coin}${item.ryd}</button>`) : shut(trying.kind, trying.i) && '<button id="buy" data-go="full">Full game</button>';
  $('offer').innerHTML = `<div><b>${item.name}</b><small>${trying.kind === 'bike' ? item.about : trying.kind === 'map' ? `${item.hp} hp, ${mph(item.top)} ${per()}` : item.ryd ? `${title}. ${dear(item.ryd)} in tokens` : title}</small></div>${sell || `<button id="buy" ${short > 0 ? 'disabled' : ''}>${item.cost === null ? 'From the story' : short > 0 ? `${dollars(short)} short` : `Buy ${dollars(item.cost)}`}</button>`}`;
}
// The shop for Ryder Tokens: the ten things, and under them the packs.
export const drawExclusive = save => EXCLUSIVE.map(({ kind, i, item }) => `<button class="only" data-show="${kind}-${i}">${sample(kind, i, item)}<b>${item.name}<small>${TABS.flatMap(t => t[1]).find(([k]) => k === kind)[1]}</small></b><span>${has(save, kind, i) ? (fitted(save, kind) === i ? 'On' : 'Yours') : `${coin}${item.ryd}<small>${dear(item.ryd)}</small>`}</span><em>${item.about}</em></button>`).join('');
// What the server says he owns, in the garage: true when something he wore is no longer his.
export function settleUp(save, items) {
  let lost = false;
  for (const { kind, i, item } of EXCLUSIVE) {
    const mine = owned(save, kind), at = mine.indexOf(i), his = items.includes(`${kind}:${item.name}`);
    if (his && at < 0) mine.push(i);
    if (!his && at >= 0) { mine.splice(at, 1); if (fitted(save, kind) === i) { save.fit[kind] = 0; lost = true; } }
  }
  return lost;
}
export const tabOf = kind => TABS.findIndex(t => t[1].some(([k]) => k === kind));
// Three places to keep a whole look, and one button for something nobody chose.
const LOOK = Object.keys(SHOP).filter(k => !['bike', 'who', 'engine', 'horn'].includes(k)), SLOTS = 3;
const drawLooks = save => `<button class="row" id="dice"><b>Surprise me<small>A new look out of everything you own</small></b><span>Mix</span></button><h3>Saved looks</h3><div class="rows">${Array.from({ length: SLOTS }, (_, i) => { const l = save.looks_?.[i]; return `<div class="row kept"><b>Look ${i + 1}<small>${l ? l.name : 'Empty'}</small></b><button data-wear="${i}" ${l ? '' : 'disabled'}>Wear</button><button data-keep="${i}">Save</button></div>`; }).join('')}</div>`;
export function keepLook(save, i) {
  const fit = Object.fromEntries(LOOK.filter(k => k !== 'color').map(k => [k, fitted(save, k)])), item = k => SHOP[k][k === 'color' ? save.color : fit[k]]?.name;
  (save.looks_ ||= [])[i] = { fit, color: save.color, name: `${item('color')} bike, ${item('top').toLowerCase()} hoodie, ${item('head').toLowerCase()}` };
}
export function wearLook(save, i) { const l = save.looks_?.[i]; if (!l) return false; for (const k in l.fit) if (LOOK.includes(k) && has(save, k, l.fit[k])) save.fit[k] = l.fit[k]; if (has(save, 'color', l.color)) save.color = l.color; save.fit.who = -1; return true; }
export function surprise(save, random = Math.random) {
  for (const k of LOOK) { const mine = SHOP[k].map((_, i) => i).filter(i => has(save, k, i) && !(k === 'wrap' && i === PAINTED && !save.paint)), i = mine[Math.floor(random() * mine.length)]; if (k === 'color') save.color = i; else save.fit[k] = i; }
  save.fit.who = -1;
}
// What the workshop can do to any bike.
const drawUpgrades = save => `<h3>For every bike</h3><div class="rows">${UPGRADES.map(u => { const n = step(save, u.id), cost = price(save, u); return `<button class="row step" data-up="${u.id}" ${cost === null || save.cash < cost ? 'disabled' : ''}><b>${u.name}<small>${u.about[Math.min(n, u.about.length - 1)]}</small><em>${u.about.map((_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</em></b><span class="${cost !== null && save.cash >= cost ? 'can' : ''}">${cost === null ? 'Full' : dollars(cost)}</span></button>`; }).join('')}</div>`;
// What one of the ready-made riders wears, for the crew and whoever he races.
export const dressed = name => outfit({ color: 0, colors: [0], own: {}, fit: {} }, { kind: 'who', i: placeOf('who', name) }).look;
