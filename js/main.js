import * as THREE from 'three';
import { DEMO, STORE, inDemo } from './demo.js';
import { shape, RESTORE, BIKES, TUNING, FENDER, WHEELIE, COMBO, PHYSICS, UNITS, mph, per, miles, metric } from './config.js';
import { newRide, stepRide, room, fit, tune, TUNE, STAND, UP, wrapAngle, fenderWear, LIGHT } from './physics.js';
import { TRICKS, HOLD, HANDS, DRAG, LAY, MINE, newScore, stepScore, addMove, multiplier, judge, up, newSwerve, stepSwerve } from './score.js';
import { Body, KNOCK, GIVE } from './rider.js';
import { TOTAL, RADIUS, EDGE, wrap, gap, rampNear, locate } from './track.js';
import * as road from './track.js';
import * as land from './land.js';
import { RAMPS } from './ramps.js';
import { buildBike } from './bike.js';
import { Legs } from './limbs.js';
import { Glide } from './glide.js';
import { loadRider, Figure, pose, FUN } from './figure.js';
import { Gang, away, forget as forgetBike } from './mates.js';
import { Friends, plain } from './friends.js';
import { canPlay, enter, newCode, standings } from './online.js';
import { Battle } from './battle.js';
import { WAIT } from './live.js';
import { polishing, SHOP, drawGarage, outfit, owned, has, give, putOn, list, dressed, keepLook, wearLook, surprise, drawExclusive, tabOf, coin, shop, settleUp, onHim, modsOf } from './garage.js';
import { PACKS, SHORT, TEST, ADULT, WHY, ask, blank, checkout, extra, known, spend, topUp, wallet, welcome } from './ryder.js';
import { dressUp, lightUp, wClock, hue } from './livery.js';
import { PRINT } from './wardrobe.js';
import { buildBmx, buildQuad, buildMini, buildRusty } from './rigs.js';
import { materials } from './parts.js';
import { buildSurron } from './surron.js';
import { buildBee } from './bee.js';
import { Auto } from './auto.js';
import { Stick } from './stick.js';
import { padMenus, readPad, padOn, called, waitFor, assign, buttonOf, ACTIONS } from './pad.js';
import { buildMoped } from './moped.js';
import { buildWorld, groundShadow } from './world.js';
import { buildStudio } from './studio.js';
import { night, dusk, high, flash, dash, Mirror, level as roadLevel } from './night.js';
import { Z, latOf, lonOf } from './atlas.js';
import { Traffic } from './traffic.js';
import { Streets } from './streets.js';
import { Fleet, colourOf } from './vehicles.js';
import { People } from './people.js';
import { CROWD, KERB } from './town.js';
import { UNITS as FRONTS, KIOSKS } from './units.js';
import { Rooms, nearestUnit } from './rooms.js';
import { Ground, Walker, swingOff, roofSpot } from './foot.js';
import { Talk, name, keeper } from './locals.js';
import { GOODS } from './folk.js';
import { Rigid, Ragdoll, setOpen, setFloor } from './bodies.js';
import { startAudio, updateAudio, thud, chime, whoosh, knock, surge, horn, setMuted, pauseAudio, setMusic, nextTrack, around, pour, siren, chopper, thunder, cheer, crashed, surface, cash as kaching, click, whistle, prime, setMotor, sound, sample_, tune as tuneIn, playing as onNow, onTrack, playable } from './audio.js';
import { STATIONS, stationOf, after, songs, loadSongs, addSongs, dropSong } from './radio.js';
import { Lens, FILMS, GRADES } from './post.js';
import { Mods } from './mods.js';
import { drawDash } from './dash.js';
import { pass, wheelie, cityOf, drawPassport, drawCities, weather as weatherAt, GIFT } from './passport.js';
import { Thrills, WORD } from './thrills.js';
import { Finery } from './finery.js';
import { rain, storm, snow, veil, flash as bolt, grime, soak, scuff as scars, Shower, Snowfall } from './nature.js';
import { Round, clockOf, gift, claim, GIFTS, has as step_, improve } from './extras.js';
import { Explore, PLACES_, FIND, ALL_, drawMap, tapped } from './explore.js';
import { Verge, Ghost, underLight } from './verge.js';
import { Tape, CAMERAS } from './tape.js';
import { Phone } from './phone.js';
import { GAME_NAMES } from './config.js';
import { season, collect, left as unfound, CHOICES, SEASONS } from './season.js';
import { Wild, Treats, onRoadAt } from './wild.js';
import { record, recording, stop as cut, keep, canRecord } from './clip.js';
import { Run, FUN as MODES, COINS, find, opened, total, fill, dayOf, levelOf, rank, rankAt } from './missions.js';
import { drawStory, drawJobs, drawBrief, drawResult } from './story.js';
import { Beacons } from './beacons.js';
import { Abroad } from './abroad.js';
import { FAR } from './globe.js';
import { PLACES, Chart } from './maps.js';
import { TROPHIES, earned } from './trophies.js';
import { POWERS, Echoes, Twister, Meteors, Flames, Fireworks, BLAST, UNDER } from './powers.js';
import { SOUTH, NORTH, SIDE as EDGE_OF_TOWN } from './town.js';
import { TUNNEL } from './ramps.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PHONE = matchMedia('(pointer: coarse)').matches;
let touching = false;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- saved progress
const KEY = 'wheelie-highway'; // the game's first name; changing it would lose everyone's progress
const save = { cash: 0, best: 0, bike: 0, map: 0, color: 0, maps: [0], colors: [0, 1], bikes: [0, 1], fit: {}, own: {}, fender: 100, fenders: {}, music: true, radio: 'mix', pad: {}, slowmo: true, looks: 'auto', level: 3, traffic: true, police: true, crew: true, time: 0, muted: false, help: true, learned: false, gas: false, flipped: false, tricked: false, view: 0, tune: {}, stats: {}, name: '', stars: {}, daily: {}, coins: [], fun: {}, points: 0, powers: { rewind: true }, cams: [], up: {}, gift: {}, ghosts: true, kmh: false, lefty: false, clean: false };
// Inside the iPhone and iPad app (ios/) this hands saves, vibration and the screen lock to iOS.
const native = window.webkit?.messageHandlers?.game;
// Inside the Windows app (steam/): keeps the save in a file, and closes the window.
const desktop = window.desktop;
try { Object.assign(save, JSON.parse(window.savedGame || desktop?.saved || localStorage.getItem(KEY)) || {}); } catch {}
save.powers = { rewind: true, ...save.powers };
delete save.night; // from when every ride started at night
if (save.dark) save.time = 2; // and from when it was a switch
delete save.dark;
if (!BIKES[save.bike] || DEMO) save.bike = 0;
save.name = plain(save.name) || `Rider ${10 + Math.floor(Math.random() * 90)}`;
const mine = () => { let t = { ...save.tune, ...save.gears?.[save.bike], turbo: !(job || game) && !!save.fun.turbo }; if (BIKES[save.bike].model === 'rusty') { const w = shape(save.rust || []); t = { ...t }; for (const k in w) t[k] = clamp((t[k] || 1) * w[k], ...TUNING[k]); } return pillion() ? { ...t, mass: Math.min(TUNING.mass[1], (t.mass || 1) * 1.16) } : t; }; // his bike as he has set it up, and somebody on the back if there is
var game = null, pal = null, wail = 0; // a game he is playing, see games.js. pal: who sits behind him. wail: a siren near him
const pillion = () => game?.g.buddy || (pal && mode !== 'foot' ? pal : null);
var job = null; // the mission he is on: a Run, see missions.js
fit(save.bike, mine());
const motors = () => BIKES[save.bike].maps, motor = () => motors()[save.map], span = () => PHYSICS.wheelbase * UNITS; // of the bike he is on
const loading = window.loading; // the loading screen, in index.html
const store = () => {
  native?.postMessage({ save: JSON.stringify(save) });
  desktop?.save(JSON.stringify(save));
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {}
};
// Lifetime numbers for the rider's page. Saved along with the next thing worth saving.
const count = (k, n = 1) => { save.stats[k] = (save.stats[k] || 0) + n; }, top = (k, n) => { if (n > (save.stats[k] || 0)) save.stats[k] = n; };

// ---------------------------------------------------------------- scene
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 2600);
const mirror = new Mirror(renderer), lens = new Lens(renderer);
const [world, clothes] = await Promise.all([buildWorld(renderer, scene, PHONE, mirror), loadRider(PHONE)]).catch(e => { loading.fail(); throw e; });
const rider = new Figure(clothes), abroad = new Abroad({ scene, world, renderer, camera, mirror, phone: PHONE }); // abroad: a real place on the map, when he is in one
const BUILD = { varg: () => buildBike(), supermoto: () => buildBike(true), surron: buildSurron, bee: buildBee, max: () => buildBike(false, true), macfox: () => buildMoped('macfox'), super73: () => buildMoped('super73'), bmx: buildBmx, quad: buildQuad, mini: buildMini, rusty: () => { const b = buildRusty(); b.restore(save.rust || []); return b; } }, shed = [];
// Each bike is built the first time it is wanted.
function wheelOut(i) {
  if (shed[i]) return shed[i];
  const bike = shed[i] = BUILD[BIKES[i].model]();
  bike.root.matrixAutoUpdate = false;
  mirror.show(bike.root);
  return bike;
}
let bike = wheelOut(save.bike); // the one he is on
scene.add(bike.root, rider.group);
mirror.show(rider.group, world.light);
// Puts on what he has, or what he is trying on. The bikes share their materials.
let glow, shine, beneath, fitted_ = {}, wornBefore = '';
function dressAll(trying) {
  const o = outfit(save, trying), look = JSON.stringify(o.look);
  dressUp(materials(), o);
  glow = o.glow; shine = o.trail; beneath = o.under;
  setMotor(SHOP.engine[save.fit.engine || 0]?.kind);
  fitted_ = modsOf(save, trying); { const n = Object.entries(fitted_).filter(([k, o]) => k !== 'back' && o.kind && (k !== 'auto' || save.fit.auto)).length; if (!trying) top('parts', n); }
  if (look !== wornBefore) { wornBefore = look; rider.wear(o.look); }
}
const kit = new Mods(renderer, g => { mirror.show(g); studio?.light(g); });
var studio;
dressAll();
const underBike = groundShadow(2.4, 8, 0.6), underWheel = groundShadow(1.1, 2.6, 0.9);
underBike.matrixAutoUpdate = underWheel.matrixAutoUpdate = false;
scene.add(underBike, underWheel);

const gang = new Gang(scene, clothes, wheelOut, PHONE); // his crew
const echoes = new Echoes(scene, clothes), twister = new Twister(scene), meteors = new Meteors(scene), flames = new Flames(scene), fireworks = new Fireworks(scene);
const kerbside = new Verge(scene), round = new Round(), ghost = new Ghost(scene, clothes), pool = underLight();
scene.add(pool);
fit(save.bike, mine());

const HOURS = [['dusk', 'Sunset'], ['day', 'Day'], ['night', 'Night'], ['rain', 'After rain'], ['storm', 'Storm'], ['snow', 'Snow'], ['fog', 'Fog']];
const hour = i => { world.time(HOURS[i][0]); document.body.classList.toggle('night', i === 2); };
hour(save.time = HOURS[save.time] ? save.time : 0);
studio = buildStudio(renderer, scene, world.light);
studio.show(bike);
studio.light(rider.group); studio.light(pool);
let showroom = false, tab = 0, trying = null; // the garage is open, which of its pages, and what he is trying on: { kind, i }
const wheel = V(0, 0, 0);
// What the lens has to know about lamps and about things that move by themselves.
const beam_ = { lamp: V(0, 0, 0), aim: V(0, 0, -1), lit: 0 }, whirl_ = { movers: Array.from({ length: 6 }, () => new THREE.Vector4()), went: Array.from({ length: 6 }, () => V(0, 0, 0)), wheels: [new THREE.Vector4(), new THREE.Vector4()], axle: V(1, 0, 0), rolled: 0, spun: 0 };
const hazy = () => rooms.inside ? 0 : (veil.value ? 1.7 : storm.value ? 1.25 : 1) * (dusk.value ? 1.15 : night.value ? 0.9 : 0.8);
function speeding() {
  const nose = kit.p?.nose || [2.5, -3], dark = night.value || storm.value || veil.value || dusk.value * 0.35, own = LAMPED.has(BIKES[save.bike].model) ? 0.75 : 0.3;
  bike.turn.updateWorldMatrix(true, false);
  beam_.lamp.set(0, nose[0], nose[1] - 0.25).applyMatrix4(bike.turn.matrixWorld); beam_.aim.set(0, -0.1, -1).applyMatrix4(tmp.extractRotation(bike.root.matrixWorld)); { const y = beam_.aim.y; beam_.aim.y = y * 0.55 - 0.03; beam_.aim.normalize(); }
  beam_.lit = tape.on || mode === 'crash' || save.lights === false ? 0 : dark * (own + kit.lit);
  const list = fleet.moving || []; whirl_.movers.forEach((m, i) => { const c = list[i]; if (c) { m.set(c.x, 2.4, c.z, c.r); whirl_.went[i].copy(c.went); } else m.w = 0; });
  whirl_.axle.set(1, 0, 0).transformDirection(bike.root.matrixWorld); const live = mode === 'ride' && !tape.on;
  for (const [i, o] of [bike.rear, bike.front].entries()) { o.updateWorldMatrix(true, false); wheel.setFromMatrixPosition(o.matrixWorld); whirl_.wheels[i].set(wheel.x, wheel.y, wheel.z, live ? (bike.radius || 1) + 0.12 : 0); }
  whirl_.rolled = spin - whirl_.spun; whirl_.spun = spin;
  return { ...beam_, ...whirl_ };
}
const LAMPED = new Set(['surron', 'bee', 'max', 'macfox', 'super73']);
// His parts, and what hangs from them. In the garage they are on whatever stands there.
function accessorize(dt) {
  const on = showroom && guest || bike; kit.fit(on, fitted_, save.name, rider);
  const v = mode === 'ride' && !showroom ? velocity() : V(0, 0, 0);
  kit.step(dt, showroom ? on.root.parent : scene, { v: v.toArray(), floor: showroom ? null : floor(), clock, rider: rider.group.visible, gas: mode === 'ride' && !showroom ? input.throttle : 0, showroom, air: mode === 'ride' && ride.air > 0.2,
    spark: (x, y, z) => emit(V(x, y, z), velocity().multiplyScalar(0.6), 1, 8), bang: () => { thud(0.35, 420, 0.1); thud(0.2, 900, 0.05); } });
  if (view === EYES || showroom) { drawDash({ mph: showroom ? 0 : mph(ride.speed), unit: per(), up: showroom ? 0 : Math.max(0, ride.rel) * 57.3, limit: ride.balance * 57.3, best: score.active ? score.time : 0, charge: 0.25 + 0.75 * flow, low: 0 });
    const next = free ? 'Downtown' : (g => `${Math.max(0, Math.round(g / UNITS / 10) * 10)} m`)(gap(d, RAMPS.map(r => r.d).filter(r => gap(d, r) > 0).sort((a, b) => gap(d, a) - gap(d, b))[0] ?? d)); kit.phone({ far: d / 60, turn: heading, song: (onNow() || [])[0], next }); }
}
let drawn = 0; // the time of the last picture
const toLight = V(0, 1, 0);
const raised = new THREE.Matrix4().makeTranslation(0, 0.03, 0);
let film_ = 0; // the filter on photos and replays, from FILMS in post.js
const paint = () => {
  flash.value = showroom ? 0 : night.value * (0.4 + 0.6 * Math.max(cine, rush)) + (1 - night.value) * 0.4;
  wClock.value = clock % 3600;
  lightUp(materials(), glow, clock, showroom ? 1 : Math.max(night.value, dusk.value * 0.5));
  grime.value = dirt; scars.value = save.scuffs?.[save.bike] || 0; if (showroom && guest) grime.value = scars.value = 0;
  soak.value = showroom ? washing > 0 ? 1 : 0 : storm.value || rain.value * 0.35; // washed for the garage
  rider.group.visible = !showroom || onHim(tab);
  { // the light under him, which daylight nearly washes out
    const root = (showroom && guest || bike).root, home = showroom ? root.parent : scene;
    if (pool.parent !== home) home.add(pool);
    if (showroom) pool.matrix.makeTranslation(0, 0.05, 1.6); else pool.matrix.copy(underBike.matrix).multiply(raised);
    pool.tint((showroom || mode !== 'crash') && beneath, clock, showroom ? tab === 1 ? 0.95 : 0 : (night.value || dusk.value ? 1 : 0.5) * Math.min(1, underBike.material.opacity / 0.3));
  }
  if (showroom) return studio.draw(clock, tall, 1 - save.fender / 100, calm, onHim(tab) ? sit : null, tab === 2, () => accessorize(Math.min(0.05, Math.max(0, clock - drawn))), page === 'mytrick' ? 1.55 : 1), drawn = clock;
  camera.updateMatrixWorld();
  mirror.draw(scene, camera, wheel.setFromMatrixPosition(bike.root.matrixWorld), free ? 99 : mode === 'crash' ? 0 : (ride.height - UP + 0.24) * UNITS, Math.max(rain.value, storm.value));
  kit.behind(scene, camera, view === EYES && mode === 'ride' && !tape.on);
  const [glow_, floor_] = night.value ? [0.75, 0.62] : dusk.value ? [0.36, 0.86] : [0.26, 0.93];
  if (game?.g?.split && !tape.on && !frame_) { game.g.split.draw(renderer, scene, camera); drawn = clock; return; }
  lens.draw(scene, camera, { bike: V(0, 2.4, -1.6).applyMatrix4((mode === 'crash' || mode === 'foot') && !tape.on ? new THREE.Matrix4().setPosition(doll.now.pelvis) : bike.root.matrixWorld), sun: rooms.inside ? null : free || Math.abs(onRoad().x) > EDGE || d < TUNNEL.from || d > TUNNEL.to ? world.sun() : null, light: rooms.inside || storm.value || veil.value || !world.light.castShadow || !free && d > TUNNEL.from && d < TUNNEL.to ? null : toLight.subVectors(world.light.position, world.light.target.position).normalize(), rain: rain.value, around: mirror.around.value, cast: world.light, haze: hazy(), ...speeding(), grade: save.grade, shutter: [0, 1, 2.2][save.shutter ?? 1], drops: storm.value * (view === EYES || tape.on ? 0.5 : 1) * shower.uniforms.much.value, flash: bolt.value, alarm: alarm(), night: night.value, dt: paused ? 0 : clock - drawn, focus: orbit ? orbit.away : tape.on ? seenFrom : 0, rush: calm || mode !== 'ride' ? 0 : clamp((ride.speed - 60) / 90, 0, 0.6) + rush * 0.7 + (1 - bullet) * 0.6, clock, glow: glow_, floor: floor_, warm: night.value ? 0.4 : 1, neon: tape.on ? neon && 2000 : neon, past: tape.on || paused ? 0 : past, film: orbit || tape.on ? film_ : 0 });
  drawn = clock;
};

// How real it looks against how smooth it runs. Auto starts high and gives things up when a device can't keep up.
const LOOKS = { auto: 'Auto', high: 'Best', low: 'Fast' };
const picture = () => { mirror.whole = save.looks === 'high' || save.looks !== 'low' && !PHONE; lens.level = save.looks === 'low' ? 1 : save.looks === 'high' ? 3 : save.level; };
picture();
let ratio = Math.min(devicePixelRatio, PHONE ? 1.6 : 2);
let tall = false; // panels sit below him on a tall screen, and next to him on a wide one; same rule as in index.html
const TALL = matchMedia('(max-aspect-ratio:5/6),(max-aspect-ratio:1/1) and (max-width:600px)');
let frame_ = null; // [wide, high] in pixels while a film is made in a shape of its own
function resize() {
  const w = frame_ ? frame_[0] : innerWidth, h = frame_ ? frame_[1] : innerHeight;
  tall = TALL.matches;
  renderer.setPixelRatio(frame_ ? 1 : ratio); document.body.classList.toggle('framed', !!frame_);
  renderer.setSize(w, h, false);
  high.value = renderer.domElement.height;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (!window.game) return;
  aside();
  if (!paused) paint(); // resizing wipes the picture, so draw it again at once
}
addEventListener('resize', resize);
resize();

// Phones take the graphics chip away when memory runs short. Usually they give it straight back;
// if not, start over. Progress is already saved.
let lost = false;
$('view').addEventListener('webglcontextlost', () => {
  lost = true;
  if (!window.game) return loading.fail();
  game.halt();
  const wait = () => { if (lost) document.hidden ? setTimeout(wait, 1000) : loading.restart(); };
  setTimeout(wait, 2500);
});
$('view').addEventListener('webglcontextrestored', () => { lost = false; if (!window.game) return; world.again(); studio.again(); resize(); });

// ---------------------------------------------------------------- game state
let mode = 'menu'; // menu, ride, crash, foot
let paused = false;
let ride = newRide(), score = newScore(), swerve = newSwerve();
const START = 700;
let d = START, x = 7, heading = 0, spin = 0, lean = 0, shake = 0, clock = 0, wear = 0, pace = 1;
const input = { throttle: 0, brake: 0, steer: 0, weight: 0, trick: 0, free: 0, hang: 0, palm: 0 };

// ---------------------------------------------------------------- where he is
// On the highway: d along it and x across it, with `heading` the angle he crosses it at.
// In the open world: `here`, and d, x and heading stay 0, as if on a straight road that turns with him.
let free = false;
const here = { ...land.START, bend: 0 };
const place = d => free ? { x: here.x - Math.sin(here.yaw) * d, z: here.z - Math.cos(here.yaw) * d, yaw: here.yaw, bend: 0 } : road.place(d);
const spotAt = (d, x) => { const p = place(d); return [p.x + x * Math.cos(p.yaw), p.z - x * Math.sin(p.yaw), p.yaw]; };
function frame(d, x = 0, y = 0, turn = 0, out = new THREE.Matrix4()) {
  const [px, pz, yaw] = spotAt(d, x);
  return out.makeRotationY(yaw + turn).setPosition(px, y, pz);
}
const ground = (d, x, o) => free ? land.ground(...spotAt(d, x), o) : road.ground(d, x, o);
// The ground he is on, without ramps, and standing still on it.
const floor = () => !free ? 0 : mode === 'foot' ? walker.y : land.height(here.x, here.z);
const feet = () => Math.max(0, Math.round((ride.height - floor() / UNITS - UP + 0.04) * 3.281)); // how high he is over it
const stand = () => { const r = newRide(); r.height += floor() / UNITS; return r; };

// ---------------------------------------------------------------- traffic
const traffic = new Traffic(PHONE ? 18 : 22), cars = traffic.cars, streets = new Streets(PHONE ? 16 : 22), tape = new Tape([...cars, ...streets.cars]);
const fleet = new Fleet(scene, traffic, PHONE, streets);
const people = new People(CROWD, { phone: PHONE }); // who stop to watch him
scene.add(people.group);
const fillTraffic = () => { if (abroad.on) { cars.forEach(c => { c.on = false; }); traffic.cop.siren = false; return streets.fill(here); } traffic.fill({ ...onRoad(), v: 0 }); streets.fill(free ? here : undefined); };
// The same for the other drivers, wherever he is: his place on the highway, and his speed along it.
let nearSide = 1;
function onRoad() {
  if (!free) return { d, x, v: ride.speed };
  if (abroad.on) return { d: START, x: 1e4, v: 0 }; // nowhere near it
  if (Math.abs(here.x) > 70) nearSide = Math.sign(here.x); // in the middle of the field either carriageway is as close
  const mx = here.x - Math.sin(here.yaw) * span() / 2, mz = here.z - Math.cos(here.yaw) * span() / 2;
  const at = locate(mx * nearSide > 0 || Math.abs(mz) > road.HALF ? mx : nearSide * 1e-3, mz);
  if (mx * nearSide <= 0 && Math.abs(mz) <= road.HALF) at.x = -RADIUS;
  return { d: wrap(at.d - span() / 2), x: at.x, v: ride.speed * Math.cos(here.yaw - road.place(at.d).yaw) };
}
fillTraffic();

// ---------------------------------------------------------------- the crew
const been = []; // where he has been in the open world: that way they come after him
const behind = back => { const p = been[been.length - 1 - Math.round(back / 6)]; return p && land.roomy(p[0], p[1]) ? p : null; };
const him = () => ({ free, d, x, speed: mode === 'ride' ? ride.speed : 0, up: mode === 'ride' && up(ride, score), px: here.x, pz: here.z, yaw: here.yaw, trail: behind, motor: save.map });
const riding = () => save.crew && save.learned && mode !== 'foot' && !abroad.arena && (!game || game.def.id === 'bike'); // alone until the first wheelie is learned
const gather = far => { been.length = 0; if (riding() || gang.rival) gang.gather(him(), far); else gang.send(); fit(save.bike, mine()); };
// Friends who have the game open now, where it can find them.
const friends = new Friends((left, why) => { if (why) said = why; if (page) drawPage(); });
let said = '', busy = false; // what the code page has to say, and whether it is waiting
// Start a game with a new code, or join the one somebody else has.
async function together(how) {
  if (busy) return;
  const typed = $('code').value.replace(/\D/g, '');
  if (how === 'join' && typed.length !== 6) { said = 'The code has 6 numbers'; return drawPage(); }
  busy = true; said = how === 'join' ? 'Joining...' : 'Starting...';
  drawPage();
  try {
    for (let i = 0; ; i++) try { const room = await enter(how === 'join' ? typed : newCode(), how); said = ''; friends.card = card(); friends.use(room); $('code').value = ''; break; } catch (e) { if (e.message !== 'taken' || i > 4) throw e; }
  } catch (e) { said = e.message; }
  busy = false;
  if (page) drawPage();
}
// ---- Ryder Tokens. In a test they are only on this device; otherwise the server (server/tokens) keeps them, and this shows what it said last.
const purse = { said: '', busy: false, sure: '', age: false };
if (native) shop.open = false; // Apple sells such things itself or not at all
function tell(text) { purse.said = text; if (page === 'ryd') $('rydsaid').textContent = text; else if (page === 'garage') { drawPage(); if (trying) $('offer').querySelector('small').textContent = text; } }
function bought() { if (settleUp(save, wallet(save).items) && page !== 'garage') dressAll(); }
// One request at a time. done: what to do when it worked, and what to say.
async function deal(what, body, done) {
  if (purse.busy) return;
  purse.busy = true; purse.sure = '';
  try {
    if (!save.rydkey && what !== 'new') { const first = await ask('new'); save.rydkey = first.key; save.ryd = known(first); store(); }
    const said = await ask(what, { key: save.rydkey, ...body });
    save.ryd = known(said);
    purse.said = done?.(said) || purse.said;
    bought(); store();
  } catch (e) { purse.said = WHY[e.message] || WHY.off; if (page === 'garage') { purse.busy = false; return tell(purse.said); } }
  purse.busy = false;
  if (page) { const at = $(page).scrollTop; drawPage(); $(page).scrollTop = at; }
}
function visit() { // he opens the shop
  purse.said = ''; purse.sure = ''; purse.age = false;
  if (!TEST) { if (!save.rydkey) purse.said = 'Opening the shop...'; return deal('me', {}, () => ' '); }
  if (welcome(wallet(save))) { store(); purse.said = 'Welcome! 500 RYD are yours to try things out'; setTimeout(() => { kaching(0.6); chime([523, 659, 784]); }, 200); }
}
let awaited = 0, payTimer = 0; // until when a payment may still come in
async function arrived() { // has it?
  clearTimeout(payTimer);
  if (Date.now() > awaited || !save.rydkey) return;
  if (!document.hidden && !purse.busy) {
    const key = save.rydkey, had = wallet(save).have;
    let w;
    try { w = known(await ask('me', { key })); } catch {}
    if (w && key === save.rydkey && !purse.busy && w.have > had) {
      save.ryd = w; awaited = 0; store(); bought();
      kaching(0.8); chime([523, 659, 784, 1047]); buzz([20, 30, 40]);
      purse.said = `+${(w.have - had).toLocaleString('en-US')} RYD. Thank you!`;
      if (page) { const at = $(page).scrollTop; drawPage(); $(page).scrollTop = page === 'ryd' ? 0 : at; }
      return;
    }
  }
  payTimer = setTimeout(arrived, 5000);
}
function pack(i) {
  if (!TEST) {
    if (save.rydage === undefined) { purse.age = true; purse.want = i; drawPage(); $('years').focus(); return; }
    if (!save.rydage) return tell('Ask a parent or guardian to buy a code for you. Then type it in below');
    if (!PACKS[i].link) return tell('That pack isn\'t for sale yet');
    window.open(checkout(PACKS[i], wallet(save).tag), '_blank', 'noopener');
    awaited = Date.now() + 15 * 6e4; clearTimeout(payTimer); payTimer = setTimeout(arrived, 5000);
    return tell('Pay on the page that opened. Your tokens show up here by themselves');
  }
  const got = topUp(wallet(save), i), at = $('ryd').scrollTop;
  store(); kaching(0.8); chime([523, 659, 784, 1047]); buzz([20, 30, 40]);
  purse.said = `+${got.toLocaleString('en-US')} test tokens. No money was taken`;
  drawPage(); $('ryd').scrollTop = at; $('packs').querySelector(`[data-pack="${i}"]`).focus({ preventScroll: true });
}
function aged() { // only whether he is old enough is kept, and only here
  const n = Math.floor(+$('years').value);
  if (!(n > 0 && n < 120)) return tell('Type your age first');
  save.rydage = n >= ADULT; store(); purse.age = false; $('years').value = '';
  drawPage(); pack(purse.want);
}
function typed() { // one box for both: a code from a receipt, or his own from another device
  const text = $('rydcode').value.trim(), own = /^(RYD[- ]?)?([A-Z2-9]{5}[- ]?){4}$/i.test(text);
  if (!text) return tell('Type your code first');
  const clear = () => { $('rydcode').value = ''; };
  if (!own) { purse.said = 'Checking...'; drawPage(); return deal('redeem', { code: text }, said => { clear(); kaching(0.8); chime([523, 659, 784, 1047]); buzz([20, 30, 40]); return `+${said.got.toLocaleString('en-US')} RYD. Thank you!`; }); }
  const w = wallet(save);
  if (save.rydkey && (w.items.length || w.have > 100) && purse.sure !== text) { purse.sure = text; return tell('This swaps your tokens for those of the other code. Save your own recovery code first, then tap again'); }
  return deal('me', { key: text }, () => { save.rydkey = text.toUpperCase(); clear(); return 'Your tokens are back'; });
}
const card = () => { const o = outfit(save); return { name: save.name, bike: save.bike, ...o, wrap: o.wrap > 12 ? 0 : o.wrap }; }; // a wrap his friends' game may not know stays at home
// Somebody in his game calls a race: everybody who isn't busy with something else is taken to the start.
let call_ = null, raced = 0;
function callRace() { const n = Math.max(raced, ...[...friends.all.values()].map(f => f.race?.n || 0)) + 1; friends.say({ n, call: true }); toRace(n); }
function toRace(n) { raced = n; call_ = { n, at: performance.now() + WAIT }; lineUp(); }
async function lineUp() { const mine_ = call_; while ((play.busy || flying_) && performance.now() < mine_.at) await new Promise(r => setTimeout(r, 200)); if (call_ !== mine_) return; await play('live'); if (game?.def.id === 'live') game.g.begin(friends.room?.seat || 0); }
function listen() { if (!friends.room) return; for (const f of friends.all.values()) if (f.race?.call && f.race.n > raced) { if (job || game && game.def.id !== 'live' || !ready) { raced = f.race.n; toast(`${f.card.name} started a race without you`, '', 2500); continue; } toast(`${f.card.name} calls a race`, 'good', 2500); return toRace(f.race.n); } }
const share = () => friends.send(mode === 'menu' || paused ? null : { ...him(), ...mode === 'foot' && { px: park.x, pz: park.z, yaw: park.yaw }, heading, ride, tricks, down: mode === 'crash', fell: why });
let joined = 0, bumped = 0, why = '';
function rideAlong(dt) {
  share();
  const about = friends.riding;
  if (!riding() && !gang.rival && !about.length && !gang.friends.length) return;
  const me = him(), last = been[been.length - 1];
  if (free && (!last || Math.hypot(here.x - last[0], here.z - last[1]) > 6)) { been.push([here.x, here.z, here.yaw]); if (been.length > 45) been.shift(); }
  gang.update(dt, me, cars, camera, clock, riding(), about);
  for (const m of gang.friends) { // a friend's burnout smokes too, in the colour he has bought
    if (!m.on || m.down || !m.ride || m.ride.air || m.free !== free || (m.ride.rearSpin || 0) - m.ride.speed / UNITS < 9) continue;
    const p = free ? { x: m.px, z: m.pz } : spotAt(m.d, m.x), at = Array.isArray(p) ? { x: p[0], z: p[1] } : p, mine_ = smokeHex;
    if (!Number.isFinite(at.x) || Math.hypot(at.x - camera.position.x, at.z - camera.position.z) > 150) continue;
    smokeHex = /^(#[0-9a-f]{6}|rainbow|miami)$/i.test(m.card?.smoke) ? m.card.smoke : '';
    puff(V(at.x, (free ? land.height(at.x, at.z) : 0) + 0.3, at.z), V(0, 2, 0), 30 * dt, 1.4, true);
    smokeHex = mine_;
  }
  fit(save.bike, mine());
  if (mode !== 'ride') return;
  const side = gang.touch(me, ride.height * UNITS);
  bumped -= dt;
  if (side && bumped < 0) { // handlebar to handlebar
    bumped = 0.6;
    if (!free) x = clamp(x - side * 0.3, -EDGE, EDGE);
    ride.speed *= 0.985;
    scuff();
  }
  const n = me.up && !ride.air && !gang.rival ? gang.together(me) : 0;
  joined = n ? joined + dt : Math.min(joined, 0);
  if (joined > 1.6) { joined = -3.4; move('Crew wheelie', COMBO.crew * n, n > 1 ? ` x${n + 1}` : ''); }
}

// ---------------------------------------------------------------- sparks and debris
function glowDot() {
  const c = document.createElement('canvas'), g = c.getContext('2d'), f = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  c.width = c.height = 32;
  for (const [t, a] of [[0, 1], [0.3, 0.8], [1, 0]]) f.addColorStop(t, `rgba(255,255,255,${a})`);
  g.fillStyle = f;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
const SPARKS = 160;
const sparkPos = new Float32Array(SPARKS * 3).fill(-99), sparkVel = Array.from({ length: SPARKS }, () => V(0, 0, 0)), sparkLife = new Float32Array(SPARKS);
const sparkGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: '#ff9a3c', map: glowDot(), size: 0.3, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
sparks.frustumCulled = false;
scene.add(sparks);
let nextSpark = 0;
function emit(at, velocity, count, spread) {
  if (!tape.on) { const a = at.clone(), v = velocity.clone(); tape.note(() => emit(a, v, count, spread)); }
  for (let i = 0; i < count; i++) {
    const k = nextSpark = (nextSpark + 1) % SPARKS;
    sparkPos.set([at.x, at.y + 0.1, at.z], k * 3);
    sparkVel[k].set((Math.random() - 0.5) * spread, Math.random() * spread * 0.6, (Math.random() - 0.5) * spread).add(velocity);
    sparkLife[k] = 0.25 + Math.random() * 0.45;
  }
}
function moveSparks(dt) {
  for (let k = 0; k < SPARKS; k++) {
    if (sparkLife[k] <= 0) continue;
    sparkLife[k] -= dt;
    const v = sparkVel[k];
    v.y -= 40 * dt;
    sparkPos[k * 3] += v.x * dt;
    sparkPos[k * 3 + 1] = sparkLife[k] <= 0 ? -99 : Math.max(Math.min(0, sparkPos[k * 3 + 1]) + 0.05 * +(sparkPos[k * 3 + 1] >= 0), sparkPos[k * 3 + 1] + v.y * dt);
    sparkPos[k * 3 + 2] += v.z * dt;
  }
  sparkGeo.attributes.position.needsUpdate = true;
}

// Tyre smoke and dust: soft puffs that grow, drift and fade.
const PUFFS = PHONE ? 120 : 190, puffs = Array.from({ length: PUFFS }, () => ({ p: V(0, -99, 0), v: V(0, 0, 0), age: 9, life: 1, size: 1, thick: 0.3 }));
const puffGeo = new THREE.BufferGeometry();
for (const [k, n] of [['position', 3], ['look', 2], ['dye', 4]]) puffGeo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(PUFFS * n), n));
puffGeo.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: PUFFS }, Math.random), 1));
const smoke = new THREE.Points(puffGeo, new THREE.ShaderMaterial({
  uniforms: { high, night }, transparent: true, depthWrite: false,
  vertexShader: `attribute vec2 look; attribute vec4 dye; attribute float seed; uniform float high; varying float a, r; varying vec4 c;
    void main(){ a=look.y; c=dye; r=seed; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(look.x*high*projectionMatrix[1][1]*.5/-m.z,460.); }`,
  fragmentShader: `varying float a, r; varying vec4 c; uniform float night;
    float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
    void main(){ vec2 p=gl_PointCoord-.5; float d=length(p)*2.; if(d>1.||a<.004)discard;
      float t=r*6.28+(1.-a)*.7, w=0.; mat2 m=mat2(cos(t),sin(t),-sin(t),cos(t)); vec2 q=m*p*4.2+r*37.;
      if(c.a>.5){ w=n(q)*.62+n(q*2.3+9.)*.38; } // tyre smoke curls; dust doesn't
      float body=c.a>.5?smoothstep(0.,.62,1.05-d-w*.55):pow(max(0.,1.-d),1.6);
      vec3 day=mix(vec3(.62,.58,.52),vec3(.11,.115,.125),night), dyed=c.rgb*mix(1.,.27,night)*(1.08-.42*gl_PointCoord.y)*(.74+.42*w);
      gl_FragColor=vec4(mix(day,dyed,c.a),a*body);
      #include <colorspace_fragment>
    }`,
}));
smoke.frustumCulled = false;
scene.add(smoke);
const shower = new Shower(scene, PHONE), snowfall = new Snowfall(scene, PHONE);
let nextPuff = 0, puffDebt = 0, smokeHex = '';
const puffDye = new THREE.Color();
// tyre: thick white smoke off a spinning tyre, or the colour he has bought for it.
function puff(at, velocity, amount, size = 1, tyre = false) {
  if (!tape.on) { const a = at.clone(), v = velocity.clone(); tape.note(() => puff(a, v, amount, size, tyre)); }
  for (puffDebt += amount; puffDebt >= 1; puffDebt--) {
    const o = puffs[nextPuff = (nextPuff + 1) % PUFFS];
    o.size = size;
    o.p.copy(at).add(V((Math.random() - 0.5) * 0.6, 0.2, (Math.random() - 0.5) * 0.6).multiplyScalar(size));
    o.v.copy(velocity).add(V((Math.random() - 0.5) * 5, 1.5 + Math.random() * 3, (Math.random() - 0.5) * 5).multiplyScalar(size));
    o.age = 0;
    o.life = tyre ? 1.1 + Math.random() * 1.1 : 0.7 + Math.random() * 0.7;
    o.thick = tyre ? 0.42 : 0.3;
    if (tyre === 'wet') { puffDye.set('#eaf3f6'); o.life = 0.35 + Math.random() * 0.4; } else if (tyre && smokeHex === 'miami') hue('miami', clock * 0.7, puffDye, 0); else if (tyre) puffDye.set(smokeHex === 'rainbow' ? `hsl(${Math.floor(clock * 150 % 360)},90%,62%)` : smokeHex || '#dcdad6');
    puffGeo.attributes.dye.setXYZW(nextPuff, puffDye.r, puffDye.g, puffDye.b, tyre ? 1 : 0);
    puffGeo.attributes.dye.needsUpdate = true;
  }
}
const spray = (at, velocity, amount) => puff(at, velocity, amount, 0.8, 'wet');
function movePuffs(dt) {
  puffs.forEach((o, i) => {
    o.age += dt;
    o.v.multiplyScalar(Math.exp(-2.4 * dt));
    o.p.addScaledVector(o.v, dt);
    const t = o.age / o.life;
    if (o.thick > 0.4 && t < 1) o.v.y += 2.4 * dt; // hot, so it climbs
    puffGeo.attributes.position.setXYZ(i, o.p.x, t < 1 ? o.p.y : -99, o.p.z);
    puffGeo.attributes.look.setXY(i, (0.9 + (o.thick > 0.4 ? 5.6 * Math.sqrt(t) : t * 4.5)) * o.size, t < 1 ? o.thick * (1 - t) : 0);
  });
  puffGeo.attributes.position.needsUpdate = puffGeo.attributes.look.needsUpdate = true;
}
// Wind: faint streaks past the camera, stronger with speed.
const STREAKS = 46, windPos = new Float32Array(STREAKS * 6), windAt = Array.from({ length: STREAKS }, () => ({ a: Math.random() * 6.28, r: 5 + Math.random() * 9, z: -Math.random() * 90 }));
const wind = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(windPos, 3)), new THREE.LineBasicMaterial({ color: '#fff7ef', transparent: true, opacity: 0, depthWrite: false }));
wind.frustumCulled = false;
camera.add(wind);
scene.add(camera);
function blow(dt) {
  const force = calm || mode !== 'ride' ? 0 : clamp((ride.speed - 48) / 70, 0, 1) + kick * 0.3 + rush;
  wind.material.opacity += (force * (night.value ? 0.16 : 0.3) - wind.material.opacity) * Math.min(1, dt * 4);
  wind.visible = wind.material.opacity > 0.01;
  if (!wind.visible) return;
  windAt.forEach((o, i) => {
    o.z += (ride.speed + rush * 50) * 1.5 * dt;
    if (o.z > 0) { o.z = -70 - Math.random() * 30; o.a = Math.random() * 6.28; o.r = 5 + Math.random() * 9; }
    const x = Math.cos(o.a) * o.r * 1.3, y = Math.sin(o.a) * o.r;
    windPos.set([x, y, o.z, x, y, o.z - 2 - ride.speed * 0.045], i * 6);
  });
  wind.geometry.attributes.position.needsUpdate = true;
}
// The streak of light his back wheel leaves in the air once a ramp has thrown him: a thin strip turned to face us.
const TAIL = 46, tail = Array.from({ length: TAIL }, () => ({ p: V(0, -99, 0), on: 0 })), tailPos = new Float32Array(TAIL * 9), tailLit = new Float32Array(TAIL * 9); // bright down the middle, nothing at the edges
const streak = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(tailPos, 3)).setAttribute('color', new THREE.BufferAttribute(tailLit, 3))
  .setIndex(Array.from({ length: TAIL - 1 }, (_, i) => [0, 1, 3, 3, 1, 4, 1, 2, 4, 4, 2, 5].map(k => i * 3 + k)).flat()),
new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
streak.frustumCulled = false;
scene.add(streak);
function trace(dt) {
  const on = mode === 'ride' && view !== EYES && ride.air ? rush * rush : 0, side = V(0, 0, 0), to = V(0, 0, 0);
  if (!(streak.visible = on > 0.02 || tail.some(o => o.on > 0.02))) return;
  bike.rear.getWorldPosition(spot);
  if (tail[1].p.distanceTo(spot) > 1.6) tail.unshift(tail.pop());
  tail[0].p.copy(spot);
  tail[0].on = tail[1].p.distanceTo(spot) < 12 ? on : 0; // not across a jump back after a crash
  tail.forEach((o, i) => {
    if (i) o.on *= Math.exp(-2.2 * dt);
    const next = tail[Math.min(i + 1, TAIL - 1)].p, last = tail[Math.max(i - 1, 0)].p, thin = 1 - i / TAIL, k = o.on * thin * thin * 2.2;
    side.subVectors(last, next).cross(to.subVectors(camera.position, o.p)).setLength(0.12 + 0.3 * thin);
    tailPos.set([o.p.x + side.x, o.p.y + side.y, o.p.z + side.z, o.p.x, o.p.y, o.p.z, o.p.x - side.x, o.p.y - side.y, o.p.z - side.z], i * 9);
    tailLit.set([k * 0.86, k * 0.93, k], i * 9 + 3);
  });
  streak.geometry.attributes.position.needsUpdate = streak.geometry.attributes.color.needsUpdate = true;
}
// Black marks left by a sliding rear tyre.
const MARKS = 420;
const marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0c0b0b', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), MARKS);
marks.frustumCulled = false;
for (let i = 0; i < MARKS; i++) marks.setMatrixAt(i, new THREE.Matrix4().makeTranslation(0, -99, 0));
scene.add(marks);
let nextMark = 0, lastMark = null;
function mark(on) {
  const p = rearSpot(0.04);
  if (!on) { lastMark = null; return; }
  if (!lastMark) { lastMark = p; return; }
  const run = p.clone().sub(lastMark), l = run.length();
  if (l < 0.8) return;
  if (l < 12) {
    marks.setMatrixAt(nextMark = (nextMark + 1) % MARKS, new THREE.Matrix4().compose(lastMark.lerp(p, 0.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.asin(run.y / l), Math.atan2(run.x, run.z), 0, 'YXZ')), V(1, 1, l * 1.03))); // along the slope too
    marks.instanceMatrix.needsUpdate = true;
  }
  lastMark = p;
}

// Everything moving under crash physics.
const loose = new Set();
function tumble(dt) {
  for (const b of loose) {
    b.step(dt);
    if (b.hit > 7) { thud(Math.min(0.6, b.hit / 60), 240, 0.22); if (b.object === bikeHolder) emit(bikeHolder.position.clone().setY(0.2), b.velocity.clone().multiplyScalar(0.7), 12, 14); }
  }
}

// ---------------------------------------------------------------- fender
let looseFender = null;
function snapFender() {
  const f = bike.fender;
  looseFender = f.clone();
  f.matrixWorld.decompose(looseFender.position, looseFender.quaternion, looseFender.scale);
  scene.add(looseFender);
  f.visible = false;
  const tail = bike.fenderTip, old = new Rigid(looseFender, [V(0, 0, 0), tail, V(0.2, tail.y / 2, tail.z / 2), V(-0.2, tail.y / 2, tail.z / 2)], velocity().multiplyScalar(0.7).add(V(0, 9, 0)), V(7, 3, 5), 0.5, 0.4, 0.4);
  loose.add(old);
  setTimeout(() => { loose.delete(old); scene.remove(old.object); }, 7000);
  thud(0.6, 900, 0.25);
  buzz(80);
  toast('Fender snapped', 'hot');
}
bike.fender.visible = save.fender > 0;

const velocity = () => {
  const yaw = place(d).yaw - heading;
  return V(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(ride.speed);
};

// ---------------------------------------------------------------- crash and recovery
let crashTimer = 0, bikeBody, doll, loosen = 0.1;
const legs = new Legs(), LIMP = [1, 1];
const bikeHolder = new THREE.Group();
scene.add(bikeHolder);
let guard = 0, grace = 0; // when his shield is ready again, and until when nothing can hurt him
function shielded(message) {
  const again = clock < grace; if (!again && (!power('shield') || clock < guard || /lava|void|buried|fell off/i.test(message))) return false;
  const v = ride.speed, high = ride.height, wall = /^Into|^Hit a (?!car|meteor)/.test(message); ride = stand(); ride.height = Math.max(ride.height, high); ride.speed = wall ? 0 : Math.max(12, v * 0.8); G.ride = ride; glide.forget(); body = new Body(); tricks.forEach(k => { k.on = false; });
  if (again) return true;
  guard = clock + 20; grace = clock + 1.8; bubble.t = 1; toast('Shield held', 'good', 1400); thud(0.6, 300, 0.3); whoosh(0.8, 500); buzz([40, 30, 60]); return true;
}
const bubble = new THREE.Mesh(new THREE.SphereGeometry(4.6, 40, 26), new THREE.ShaderMaterial({ uniforms: { much: { value: 0 }, t: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec3 n,e,p;void main(){p=position;vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float much,t;varying vec3 n,e,p;void main(){float r=pow(1.-abs(dot(normalize(n),normalize(e))),3.),h=.7+.3*sin(p.y*5.+sin(p.x*4.+t*2.)+t*3.);gl_FragColor=vec4(vec3(.25,.75,1.)*r*h*much,1.);}' }));
bubble.visible = false; bubble.t = 0; bubble.frustumCulled = false; scene.add(bubble);
function crash(message, out) { // out: into the wall, if it was one
  scratch(0.03 + Math.min(0.07, ride.speed * 0.0006));
  if (mode !== 'ride') return;
  if (shielded(message)) return;
  mode = 'crash';
  why = message;
  job?.tell('crash'); game?.done === undefined && game?.g.crash?.(message);
  count('crashes'); phone.tell('crash');
  crashTimer = 3;
  if (!calm) pace = 0.3; // the hit in slow motion
  const lost = Math.floor(score.cash), kept = job || game ? 0 : Math.floor(lost * 0.2 * step_(save, 'cover'));
  if (kept) { save.cash += kept; store(); }
  toast(kept ? `${message}. Insurance saved $${kept}` : lost ? `${message}. Lost $${lost}` : message, 'hot');
  score = newScore();
  swerve = newSwerve();
  tricks.forEach(k => { k.on = false; });
  const v = velocity(), side = V(1, 0, 0).applyAxisAngle(V(0, 1, 0), place(d).yaw - heading - ride.turn), car = message === 'Hit a car';
  // Both bodies start with exactly the motion the ride had; the crash does the rest.
  const turning = side.clone().multiplyScalar(ride.pitchVel).setY(-ride.turnVel), riderV = v.clone().setY(ride.rise * UNITS), bikeV = riderV.clone(), centre = bike.root.localToWorld(bike.middle.clone());
  const before = riderV.clone();
  if (car) { bikeV.multiplyScalar(-0.15).y += 6; turning.addScaledVector(side, -5).y += 3; riderV.multiplyScalar(0.8).y += 17; }
  if (out) { bikeV.addScaledVector(out, -1.35 * bikeV.dot(out)); turning.addScaledVector(v.clone().normalize(), (Math.sign(out.dot(side)) || 1) * 5); riderV.y += 8; }
  if (ride.endo) riderV.y += 4;
  if (ride.slide > 0.5) turning.addScaledVector(v.clone().normalize(), Math.sign(ride.lean) * 5); // down on the side he was leaning to
  // No crash is perfectly straight.
  turning.addScaledVector(v.lengthSq() ? v.clone().normalize() : V(0, 0, -1), (Math.random() < 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.6)).y += (Math.random() - 0.5) * 2;
  bikeHolder.position.copy(centre);
  bikeHolder.quaternion.setFromRotationMatrix(bike.root.matrixWorld);
  bikeHolder.updateMatrixWorld(true);
  bike.root.matrixAutoUpdate = true;
  bike.root.matrix.decompose(bike.root.position, bike.root.quaternion, bike.root.scale);
  bikeHolder.attach(bike.root);
  bikeBody = new Rigid(bikeHolder, bike.hull.map(p => p.clone().sub(bike.middle)), bikeV, turning.clone(), bike.gyre, 0.6);
  doll.release(riderV.sub(before)); // he keeps every bit of motion he had
  loose.add(bikeBody).add(doll);
  emit(centre, v.clone().multiplyScalar(0.4), 60, 22);
  shake = 1;
  buzz([90, 40, 140]);
  crashed(ride.speed);
}
function recover(lane = 7) {
  loose.delete(bikeBody);
  loose.delete(doll);
  bike.root.matrixAutoUpdate = false;
  scene.add(bike.root);
  stick.off(); if (abroad.arena) abroad.globe.level = safe.level; if (free) Object.assign(here, safe); else x = lane;
  ride = stand();
  body = new Body();
  loosen = 0.1;
  camLift = floor();
  cine = heading = lean = 0;
  const at = onRoad();
  // Whoever stopped right where he gets back on is moved along; the rest wait for him to go.
  // In the open world he may set off in any direction, so there it is every lane.
  const [wide, long] = free ? [Math.abs(at.x) < 100 ? 99 : 0, 110] : [3, 45];
  for (const c of cars) if (c.on && Math.abs(c.x - at.x) < c.wide + wide && Math.abs(gap(at.d, c.d)) < c.len + long) traffic.send(c, { ...at, v: 60 });
  if (free) for (const c of streets.cars) if (c.on && Math.hypot(c.fx - here.x, c.fz - here.z) < 60) streets.send(c, here);
  mode = 'ride';
  gather(50); // they waited for him
}

// ---------------------------------------------------------------- input
const keys = {}, touch = { throttle: 0, brake: 0, steer: 0, weight: 0, nitro: 0, burn: 0, drift: 0, tricks: TRICKS.map(() => 0) };
let padAuto = false, padHorn = 0; // how long the horn's button has been down. Below 0: it was for a trick
const TRICK_KEYS = ['KeyJ', 'KeyK', 'KeyL', 'KeyH', 'KeyU', 'KeyI', 'KeyO', 'KeyY', 'KeyN', 'Digit2', 'Digit3', 'Digit4'];
const PAGES = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 10, 11]]; // which tricks the round buttons have
let deck = 0;
addEventListener('keydown', e => {
  if (e.target.id === 'nick' || e.target.id === 'code') { if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.target.blur(); if (e.target.id === 'code') together('join'); } return; }
  if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter') && page) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && !paused && e.target.type !== 'range') e.preventDefault();
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'KeyC') look((view + 1) % (EYES + 1));
  if (e.code === 'KeyV') look();
  if (e.code === 'KeyF' && !paused) getOff();
  if (mode === 'foot' && !paused) { if (talk.on) { const n = /^(?:Digit|Numpad)([1-4])$/.exec(e.code); if (n) talk.pick(n[1] - 1); } else if (e.code === 'KeyE') near?.go(); }
  if (e.code === 'KeyB' && !paused && mode === 'ride') honk();
  if (e.code === 'KeyZ' && !paused) switchAuto();
  if (e.code === 'Digit1' && !e.repeat && !paused && mode === 'ride') stick.hop();
  if (e.code === 'KeyM') mute();
  if (e.code === 'KeyT' && !paused && mode !== 'menu') dialOn();
  if (e.code === 'KeyP' && mode !== 'menu') { save.clean = !save.clean; store(); suit(); }
  if (e.code === 'KeyG' || e.code === 'Escape') {
    if (page && page !== 'title' && page !== 'pause') back();
    else if (mode === 'menu') { if (e.code === 'KeyG') show('garage'); } else pause(!paused);
  }
  if (e.code === 'Enter' && page === 'title' && ready) begin();
  hurry();
});
addEventListener('keyup', e => { keys[e.code] = false; });
const release = () => { for (const k in keys) keys[k] = false; sticks.forEach(stop => stop()); };
addEventListener('blur', release);
// A call or an app switch pauses the ride instead of crashing it.
document.addEventListener('visibilitychange', () => {
  release();
  if (document.hidden && mode !== 'menu' && !paused) pause(true);
  else pauseAudio(document.hidden || paused);
  if (!document.hidden && mode !== 'menu') stayAwake();
  if (!document.hidden) arrived(); // back from paying
});
const stayAwake = () => { try { navigator.wakeLock?.request('screen').catch(() => {}); } catch {} };

// Left thumb: a joystick that appears where the thumb lands. Sideways steers, back lifts the front,
// forward drops it, and hard forward brakes. Slide too far and it follows, so turning back is instant.
const buzz = pattern => {
  rumble([pattern].flat().filter((_, i) => i % 2 === 0).reduce((a, n) => a + n, 0));
  if (!touching) return;
  if (native) native.postMessage({ buzz: [pattern].flat() });
  else try { navigator.vibrate?.(pattern); } catch {}
};
// A gamepad shakes in his hands: longer means harder.
const rumble = ms => { if (!padOn() || save.pad.still) return; try { for (const p of navigator.getGamepads?.() || []) p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: Math.min(500, ms * 2), strongMagnitude: Math.min(1, ms / 130), weakMagnitude: Math.min(1, 0.2 + ms / 90) })?.catch?.(() => {}); } catch {} };
const curve = (t, dead) => Math.sign(t) * clamp((Math.abs(t) - dead) / (0.86 - dead), 0, 1);
function joystick() {
  const zone = $('steer'), base = zone.querySelector('.stick'), knob = $('knob');
  let id = null, x0 = 0, y0 = 0;
  const move = (px, py) => {
    const reach = base.offsetWidth * 0.36;
    let dx = px - x0, dy = py - y0;
    const far = Math.hypot(dx, dy);
    if (far > reach) { const over = 1 - reach / far; x0 += dx * over; y0 += dy * over; dx *= reach / far; dy *= reach / far; }
    const r = zone.getBoundingClientRect();
    base.style.transform = `translate(${x0 - r.left - base.offsetWidth / 2}px,${y0 - r.top - base.offsetHeight / 2}px)`;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const sx = dx / reach, sy = dy / reach;
    // Pulling mostly back shouldn't steer, and steering hard shouldn't tip him.
    const s = curve(sx, 0.1 + Math.abs(sy) * 0.16);
    touch.steer = s * (0.45 + 0.55 * Math.abs(s)); // gentle near the middle
    touch.weight = curve(sy, 0.16 + Math.abs(sx) * 0.12);
    touch.brake = sy < -0.88 ? 1 : 0;
    touch.drift = sy < -0.5 && Math.abs(sx) > 0.55 ? 1 : 0; // into a top corner
  };
  zone.addEventListener('pointerdown', e => {
    if (id !== null) return;
    e.preventDefault();
    hurry();
    id = e.pointerId;
    try { zone.setPointerCapture(id); } catch {}
    x0 = e.clientX; y0 = e.clientY;
    base.classList.add('on');
    move(x0, y0);
  });
  zone.addEventListener('pointermove', e => { if (e.pointerId === id) move(e.clientX, e.clientY); });
  const stop = e => {
    if (e && e.pointerId !== id) return;
    id = null;
    base.removeAttribute('style');
    knob.removeAttribute('style');
    base.classList.remove('on');
    touch.steer = touch.weight = touch.brake = touch.drift = 0;
  };
  zone.addEventListener('pointerup', stop);
  zone.addEventListener('pointercancel', stop);
  return () => stop();
}
// Right thumb: anywhere is gas. Slide on to a trick (or tap it) and the gas stays on.
function buttons() {
  const zone = $('gas'), thumbs = new Map(), circles = [...zone.querySelectorAll('.trick')];
  const turn = () => { deck = (deck + 1) % PAGES.length; shownAir = null; buzz(8); click(0.4); $('flip').setAttribute('aria-pressed', !!deck); circles.forEach((c, i) => { c.hidden = PAGES[deck][i] === undefined; }); };
  $('flip').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); turn(); });
  let wasBlue = false;
  const read = () => {
    touch.throttle = thumbs.size ? 1 : 0;
    const on = circles.map(() => 0), blue = $('nitro');
    touch.nitro = 0;
    for (const p of thumbs.values()) {
      let best = -1, near = circles[0].offsetWidth * 0.66;
      circles.forEach((c, i) => { if (c.hidden) return; const r = c.getBoundingClientRect(), away = Math.hypot(p.x - r.left - r.width / 2, p.y - r.top - r.height / 2); if (away < near) { near = away; best = i; } });
      { const r = blue.getBoundingClientRect(); if (r.width && Math.hypot(p.x - r.left - r.width / 2, p.y - r.top - r.height / 2) < Math.min(near, r.width * 0.72)) { best = -1; touch.nitro = 1; } }
      if (best >= 0) on[best] = 1;
    }
    circles.forEach((c, i) => { if (on[i] && !touch.tricks[PAGES[deck][i]]) buzz(10); c.classList.toggle('on', !!on[i]); });
    touch.tricks = TRICKS.map((_, i) => on[PAGES[deck].indexOf(i)] || 0);
    $('go').classList.toggle('on', thumbs.size > 0);
    if (!touch.nitro) touch.burn = 0; else if (!wasBlue) touch.burn = slowly() ? 1 : 0; // when he is hardly moving, the same button is for burnouts
    wasBlue = !!touch.nitro;
    blue.classList.toggle('on', !!touch.nitro);
  };
  zone.addEventListener('pointerdown', e => {
    e.preventDefault();
    hurry();
    try { zone.setPointerCapture(e.pointerId); } catch {}
    thumbs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    read();
  });
  zone.addEventListener('pointermove', e => { if (thumbs.has(e.pointerId)) { thumbs.set(e.pointerId, { x: e.clientX, y: e.clientY }); read(); } });
  const stop = e => { if (thumbs.delete(e.pointerId)) read(); };
  zone.addEventListener('pointerup', stop);
  zone.addEventListener('pointercancel', stop);
  return () => { thumbs.clear(); read(); };
}
const hurry = () => { if (mode === 'crash' && crashTimer < 2 && !wants()) crashTimer = 0; }; // any press gets him straight back up
addEventListener('contextmenu', e => { if (touching) e.preventDefault(); });
// On foot: a finger or the mouse anywhere right of the stick looks round.
function roam() {
  const zone = $('gaze'); let id = null, px = 0, py = 0;
  zone.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; px = e.clientX; py = e.clientY; try { zone.setPointerCapture(id); } catch {} document.activeElement?.blur(); });
  zone.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const k = 3.4 / Math.min(innerWidth, innerHeight * 1.4); walker.drag((e.clientX - px) * k, (e.clientY - py) * k * 0.8); px = e.clientX; py = e.clientY; });
  for (const k of ['pointerup', 'pointercancel']) zone.addEventListener(k, e => { if (e.pointerId === id) id = null; });
  $('jump').addEventListener('pointerdown', e => { e.preventDefault(); touch.jump = 1; buzz(8); });
  $('act').addEventListener('click', e => { e.currentTarget.blur(); near?.go(); });
  for (const k of ['hop', 'ridebtn']) $(k).addEventListener('click', e => { e.currentTarget.blur(); if (!paused) getOff(); });
  return () => { id = null; };
}
{ // held down, like nitro
  const b = $('rewind'), off = () => { touch.rewind = 0; };
  b.addEventListener('pointerdown', e => { e.preventDefault(); touch.rewind = 1; try { b.setPointerCapture(e.pointerId); } catch {} });
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(k, off);
  addEventListener('blur', off);
}
const sticks = [joystick(), buttons(), roam()];
const showTouch = () => { touching = true; document.body.classList.add('touch'); };
if (PHONE) showTouch();
addEventListener('touchstart', showTouch, { once: true, passive: true });
// The ring around the chosen button shows for keys only
addEventListener('keydown', () => document.body.classList.add('typing'), true);
addEventListener('pointerdown', () => document.body.classList.remove('typing'), true);

// ---------------------------------------------------------------- powers
// In the full game, and not on a mission: those are to be ridden as they are. See powers.js.
const power = id => !DEMO && !job && !game && save.learned && !!save.powers[id];
let neon = 0, past = 0, charge = 1, back_ = 0, banked = 0; // neon: how far the world of light has spread. past: how much time is running backwards. charge: what is left to rewind on. banked: how many combos were paid
// What the ride was at a step of the tape, so that it can go on from there.
const snap = () => mode !== 'ride' ? null : { ride: { ...ride, trick: null }, score: { ...score, recent: [...score.recent] }, banked, swerve: { ...swerve }, d, x, heading, free, here: { ...here }, spin, frontSpin, wear, camYaw, camX };
const remembered = () => { const f = tape.frames.at(-1); if (f && f.now === undefined) f.now = snap(); };
const wants = () => !!(keys.KeyR || touch.rewind || readPad().buttons[buttonOf(save.pad.map, 'rewind')] > 0.4);
const canRewind = () => power('rewind') && charge > 0.08 && (mode === 'ride' || mode === 'crash') && tape.frames.some(f => f.now && f.now.free === free);
// Runs time backwards for as long as it is held: him, his bike and the traffic, off the same tape the replay plays. True while it does.
function rewind(real) {
  const on = !paused && wants() && !rewind.spent && canRewind();
  if (!wants()) rewind.spent = false;
  if (!on) {
    past = Math.max(0, past - real * 4);
    charge = Math.min(1, charge + real / 22);
    if (rewind.on) { rewind.on = false; surge(); buzz(30); been.length = 0; }
    return false;
  }
  if (!rewind.on) { rewind.on = true; back_ = 0; whoosh(0.8, 380); buzz([12, 20, 12]); echoes.hide(); }
  past = Math.min(1, past + real * 7);
  charge = Math.max(0, charge - real / 5);
  if (charge <= 0.08) { rewind.spent = true; toast('Rewind is filling up again', '', 1600); }
  if (mode === 'crash') { // up off the road, bike and all
    while (tape.frames.length && !tape.frames.at(-1).now) tape.frames.pop();
    loose.delete(bikeBody); loose.delete(doll);
    bike.root.matrixAutoUpdate = false; scene.add(bike.root);
    mode = 'ride'; doll = null; body = new Body(); loosen = 0.1;
  }
  back_ += real * 45; // half as fast again as it went forwards
  let f = null;
  while (back_ >= 1 && tape.frames.length > 1) { back_--; const last = tape.frames.pop(); if (last.now && last.now.free === free) f = last; }
  if (!f) return true;
  const n = f.now;
  ride = { ...n.ride };
  score = n.banked === banked ? { ...n.score, recent: [...n.score.recent] } : newScore(); // what has been paid isn't paid twice
  swerve = { ...n.swerve };
  ({ d, x, heading, spin, frontSpin, wear, camYaw, camX } = n);
  Object.assign(here, n.here);
  tape.cars.forEach((c, i) => { const was = f.cars[i]; if (was) Object.assign(c, was); });
  tricks.forEach(k => { k.on = false; k.paid = false; });
  glide.forget(); spare = 0; wasAir = ride.air; boosted = false;
  return true;
}
// Thrown up off the ground, by the wind or a blast: metres a second.
function launch(up_, spin_ = 0) {
  ride.rise = Math.max(ride.rise, up_); ride.height += 0.12; ride.hill = false;
  ride.pitchVel += spin_;
  rush = 1; shake = Math.max(shake, 0.6);
  thud(0.7, 260, 0.5); whoosh(0.9, 700); buzz([30, 20, 60]);
}
const way_ = (far, across) => { const p = free ? { x: here.x - Math.sin(here.yaw) * far + Math.cos(here.yaw) * across, z: here.z - Math.cos(here.yaw) * far - Math.sin(here.yaw) * across } : (([px, pz]) => ({ x: px, z: pz }))(spotAt(d + far, clamp(x + across, -30, 30))); return p; };
let howl = 0;
let sky = null; // js/sky.js, once the game has started
function overhead(dt, out, o) {
  const swap = power('flip') && (mode === 'ride' || mode === 'crash') && !page; if (swap !== overhead.swap) { overhead.swap = swap; renderer.domElement.style.transform = swap ? 'scaleX(-1)' : ''; }
  const on = power('shield') && mode === 'ride', ready_ = clock >= guard, hit = bubble.t = Math.max(0, bubble.t - dt * 0.7); bubble.visible = on && (ready_ || hit > 0); if (bubble.visible) { bike.root.localToWorld(bubble.position.copy(bike.middle)).y += 1.2; bubble.material.uniforms.much.value = (ready_ ? 0.42 : 0) + hit * 2; bubble.material.uniforms.t.value = clock; bubble.scale.setScalar(1 + (1 - hit) * (ready_ ? 0 : 0.9)); }
  if (!sky) return; const p = o.from, open_ = out && !(abroad.arena && (abroad.arena.spec.sky || abroad.arena.spec.dark));
  sky.step(dt, { x: p.x, y: floor(), z: p.z, yaw: free ? here.yaw : place(d).yaw }, open_, { banner: save.best > 1 ? `${(save.name || 'BEST WHEELIE').toUpperCase()}: ${save.best.toFixed(1)} SECONDS ON ONE WHEEL` : 'GET THAT FRONT WHEEL UP', speed: `${mph(ride.speed)} ${per().toUpperCase()}`, line: score.active && score.time > 1 ? `${score.time.toFixed(0)}S UP` : `BEST ${save.best.toFixed(0)}S` }); sky.tumble(dt);
  if (power('saucer') && out) { if (sky.hunt(dt, o)) { launch(27, 0.25); flow = 1; move('Beamed up', 200); } } else if (sky.ufo.visible) sky.away();
}
// The horn as a weapon: everything ahead of him that drives is thrown out of the way.
function blast() {
  if (!sky || mode !== 'ride' || clock < blast.next) return; blast.next = clock + 1.2; let n = 0; const at_ = free ? V(here.x, floor(), here.z) : axle(), f = V(way_(20, 0).x - at_.x, 0, way_(20, 0).z - at_.z).normalize();
  const go = (c, px, py, pz, yaw) => { const dx = px - at_.x, dz = pz - at_.z, far = Math.hypot(dx, dz), on = dx * f.x + dz * f.z; if (on < -4 || on > 150 || far > 155 || Math.abs(dx * f.z - dz * f.x) > 26 || n > 7) return false; n++; sky.fling({ kind: c.kind, paint: colourOf(c, (free ? streets.cars : cars).indexOf(c)), x: px, y: py, z: pz, yaw }, V(dx, 0, dz).normalize().lerp(f, 0.5)); return true; };
  if (free) { for (const c of streets.cars) if (c.on && go(c, (c.fx + c.bx) / 2, c.fy || floor(), (c.fz + c.bz) / 2, Math.atan2(c.bx - c.fx, c.bz - c.fz))) streets.send(c, here); } else for (const c of cars) if (c.on) { const g = gap(d, c.d); if (Math.abs(g) > 200) continue; const q = spotAt(c.d, c.x); if (go(c, q[0], 0, q[1], q[2] + (c.dir < 0 ? Math.PI : 0))) c.on = false; }
  thud(1, 70, 0.7); whoosh(1, 260); shake = Math.max(shake, 0.6); buzz([60, 30, 90]); puff(axle(1), f.clone().multiplyScalar(60), 12, 2); if (n) { earn(n * 4); move(n > 1 ? `${n} cars blown away` : 'Car blown away', n * 15); }
}
blast.next = 0;
function empower(dt) {
  neon = power('neon') && mode !== 'menu' ? Math.min(2000, neon + dt * (90 + neon * 1.6)) : 0;
  const riding_ = mode === 'ride', p = axle(), up_ = floor(), o = { ahead: way_, height: (px, pz) => free ? land.height(px, pz) : 0, from: p, eye: camera.position, neon: neon > 0, speed: riding_ ? ride.speed : 0, dark: night.value ? 1 : dusk.value * 0.4 + storm.value * 0.4, loose: riding_ && ride.height * UNITS - up_ < 26 };
  if (power('echo') && riding_ && !rewind.on) { const yaw = place(d).yaw - heading; echoes.step(dt, { bike, figure: rider, look: outfit(save).look, floor: ground(d, x, under).h * UNITS, right: V(Math.cos(yaw), 0, -Math.sin(yaw)), on: V(-Math.sin(yaw), 0, -Math.cos(yaw)), clock }); } else if (echoes.all) echoes.hide();
  const deep = !free && d > TUNNEL.from - 200 && d < TUNNEL.to + 60, out = mode !== 'menu' && !(mode === 'foot' && rooms.inside) && !deep;
  if (power('twister') && out) {
    const { near, throws } = twister.step(dt, o);
    if (near > 0 && riding_) { // it draws him in, and round
      const go = V(twister.at.x - p.x, 0, twister.at.z - p.z).normalize(), yaw = place(d).yaw - heading, side = go.x * Math.cos(yaw) - go.z * Math.sin(yaw), pull = near * near * 15 * dt;
      if (free) { const nx = here.x + go.x * pull, nz = here.z + go.z * pull; if (land.roomy(nx, nz)) { here.x = nx; here.z = nz; } } else x += clamp(side, -1, 1) * pull;
      shake = Math.max(shake, near * 0.22);
    }
    if (near > 0.05 && clock > howl) { howl = clock + 0.5; whoosh(0.2 + near * 0.6, 160 + near * 240); }
    if (throws) { launch(21, 0.6); ride.turnVel += (Math.random() < 0.5 ? -1 : 1) * 5; move('Tornado', 150); }
  } else if (twister.group.visible) twister.hide();
  if (power('meteors') && out) {
    for (const m of meteors.step(dt, o)) {
      const far = Math.hypot(m.at.x - p.x, m.at.z - p.z), wide = BLAST * m.size, loud = clamp(1.2 - far / 230, 0, 1);
      thud(loud, 90, 0.8); shake = Math.max(shake, loud * 0.7);
      emit(m.at, V(0, 16, 0), 40, 46); puff(m.at, V(0, 7, 0), 12, 2.6);
      if (!riding_ || ride.air > 0.5) continue;
      if (far < UNDER * m.size) { crash('Hit by a meteor'); break; }
      if (far < wide) { launch(9 + 9 * (1 - far / wide)); move('Meteor blast', 90); }
    }
  } else if (meteors.all.some(m => m.on)) meteors.hide();
  if (power('flames') && riding_) flames.step(dt, clock, rearSpot(0.02), !ride.air && (ride.speed > 14 || ride.burn > 0.5), ride.burn > 0.5); else if (flames.mesh.visible) flames.step(0, clock, p, false);
  overhead(dt, out, o);
  smokeHex = SHOP.smoke[save.fit.smoke || 0]?.hex || '';
  fireworks.high.value = high.value;
  for (const b of fireworks.step(dt)) { const far = Math.hypot(b.x - p.x, b.z - p.z); setTimeout(() => thud(clamp(0.75 - far / 700, 0.12, 0.6), 130, 0.9), far * 1.2); }
}

// Nitro and slow motion run on flow: riding on one wheel and doing tricks fills it.
const want = { nitro: false, slow: false };
let flow = 0.6, nitro = 0, moment = 0, calmed = 0, surged = 0; // moment: what is left of a close call in slow motion. calmed: until the next one may come
function flowing(dt) {
  if (flow <= 0) want.dry = true; else if (!want.nitro && !want.slow) want.dry = false; // empty: let go before it works again
  const ready = save.learned && !want.dry && mode === 'ride', push = want.nitro && ready && ride.speed > 6, slowed = want.slow && ready;
  if (push && nitro < 0.05 && clock - surged > 0.8) { surged = clock; surge(); buzz([30, 30, 40]); }
  nitro += ((push ? 1 : 0) - nitro) * Math.min(1, dt * 9);
  if (!push && nitro < 0.02) nitro = 0;
  if (push && !ride.air) flow -= 0.3 * dt / (1 + 0.25 * step_(save, 'tank'));
  if (slowed) flow -= 0.2 * dt;
  if (!push && !slowed) flow += (mode === 'ride' && up(ride, score) ? 0.035 : 0.006) * (1 + 0.5 * step_(save, 'fill')) * dt;
  flow = clamp(flow, 0, 1);
  want.on = slowed;
}
// Points towards his next level, and a present for reaching it.
function earn(points) {
  const was = levelOf(save.points);
  save.points += points;
  const now = levelOf(save.points);
  if (now <= was) return;
  setTimeout(() => phone.tell('level'), 6000);
  let gift = 0;
  for (let n = was + 1; n <= now; n++) gift += 100 * n;
  save.cash += gift;
  store();
  setTimeout(() => { toast(`Level ${now}: ${rank(now)}  +$${gift}`, 'good', 3000); chime([523, 659, 784, 1047]); kaching(0.5); }, 2200);
}
// The auto wheelie controller, once he has bought it and has it on the bike.
const auto = new Auto(), hasAuto = () => !!(save.fit.auto || BIKES[save.bike].auto) && !DEMO, autoOn = () => hasAuto() && save.auto !== false;
function switchAuto() { if (!hasAuto()) return; save.auto = save.auto === false; store(); chime(save.auto ? [523, 784] : [523, 392]); toast(save.auto ? 'Auto wheelie on. Give it gas' : 'Auto wheelie off', save.auto ? 'good' : '', 1800); }
function readInput(dt) {
  want.nitro = want.slow = false;
  const held_ = job?.wait > 0 && !job.job.drag, line = job?.wait > 0 && job.job.drag; // line: at the start of a drag race he may warm his tyre
  if (held_ || game?.g.hold?.()) { for (const k of ['throttle', 'steer', 'weight', 'burn', 'drift']) input[k] = 0; input.brake = 1; return; }
  const on = (...c) => c.some(k => keys[k]) ? 1 : 0;
  let gas = Math.max(on('KeyW', 'ArrowUp'), touch.throttle), stop = Math.max(on('KeyS', 'ArrowDown'), touch.brake);
  let steer = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + touch.steer + (save.tilt ? tilted : 0);
  let weight = on('Space') - on('ShiftLeft', 'ShiftRight') + touch.weight;
  const held = TRICK_KEYS.map((k, i) => on(k) || touch.tricks[i]);
  want.nitro = !!on('KeyE') || !!touch.nitro; want.slow = !!on('KeyQ');
  const P = readPad(), at_ = id => P.buttons[buttonOf(save.pad.map, id)] || 0, down_ = id => at_(id) > 0.4, more = down_('more');
  if (P.any) {
    gas = Math.max(gas, at_('gas')); stop = Math.max(stop, at_('brake'));
    steer += curve(P.axes[0], 0.14); weight += curve(P.axes[1], 0.18) * (save.pad.flip ? -1 : 1);
    want.nitro ||= down_('nitro'); want.slow ||= down_('slow');
    if (more && down_('last')) { if (!padAuto) switchAuto(); padAuto = true; } else { padAuto = false; held[8] ||= down_('last'); }
    const last = !more && down_('last'); for (let i = 0; i < 4; i++) if (down_('t' + i)) { held[last && i < 3 ? 9 + i : i + (more ? 4 : 0)] = 1; if (last && i < 3) held[8] = 0; padHorn = -1; }
    if (more && padHorn >= 0) padHorn += dt; else if (!more) { if (padHorn > 0 && padHorn < 0.3) honk(); padHorn = 0; } // a tap, with no trick
  }
  const ease = k => 1 - Math.exp(-k * dt);
  // Gas and brake together, or the one key or button for it: a burnout when he is slow, a drift if he steers at speed, and otherwise it slows him down.
  const both = on('KeyX') || touch.burn || Math.min(gas, stop) > 0.4 ? 1 : 0, slow = ride.speed < (ride.burn > 0.4 ? 30 : 22), pushy = clamp(steer, -1, 1);
  input.burn = both && slow && !ride.air ? 1 : 0;
  input.drift = !input.burn && ride.speed > 22 && !ride.air && ride.airborne < 0.1 && (both && Math.abs(pushy) > 0.3 || touch.drift && gas > 0.5) ? 1 : 0;
  if (input.burn) { gas = 1; stop = 0; weight = 0; } else if (input.drift) { gas = 1; stop = 0; weight = Math.min(0, weight) * 0.3; steer = Math.sign(pushy) * Math.max(0.75, Math.abs(pushy)); } else if (on('KeyX')) { gas = 0; stop = 1; }
  if (touch.burn || input.burn) want.nitro = false;
  if (line) { steer = weight = 0; if (!input.burn) { gas = 0; stop = 1; } }
  const robot = autoOn() && !input.burn && !input.drift && !line && touch.brake < 0.3;
  if (robot) { const o = auto.step(dt, ride, { gas, stop, weight: clamp(weight, -1, 1) }, motor().top); gas = o.gas; stop = Math.max(stop, o.stop); weight = o.weight; } else auto.rest();
  input.throttle += (gas * (1 - stop) - input.throttle) * ease(12);
  input.brake += (stop - input.brake) * ease(12);
  if (overhead.swap) steer = -steer;
  input.steer += (clamp(steer, -1, 1) - input.steer) * ease(14);
  input.weight += (clamp(weight, -1, 1) - input.weight) * ease(18);
  const off = buttonOf(save.pad.map, 'off'), dial = buttonOf(save.pad.map, 'radio');
  if (down_('off') && !padWas[off]) { if (more) { stick.hop(); padHorn = -1; } else getOff(); }
  if (down_('radio') && !padWas[dial]) dialOn();
  for (let i = 0; i < 32; i++) padWas[i] = P.buttons[i] > 0.4;
  tricks.forEach((k, i) => { k.held = !leaving && !!held[i]; });
  pullUp(dt);
}

// ---------------------------------------------------------------- tricks
const tricks = TRICKS.map((_, i) => ({ i, on: false, held: false, air: false, t: 0, side: 1, paid: false, knocks: 0 }));
function doTricks(dt) {
  const lifted = up(ride, score) && !ride.air;
  // In the air a trick needs time to get back on the pegs; with riding help he sees to that himself.
  const flying = ride.air > 0.18, room = ride.left > (save.help ? 0.42 : 0.05);
  // The last one pressed wins.
  for (const k of tricks) {
    const can = flying ? room : !ride.air && ride.speed > 8;
    if (k.on && (!k.held || !can || k.air !== flying)) {
      k.on = false;
    }
    if (!k.held) k.spent = false;
    if (k.on || k.spent || !k.held || !can) continue;
    for (const o of tricks) if (o !== k && o.on) { o.on = false; o.spent = true; }
    // He hangs off to the side he is steering for, or else keeps his right hand on the gas. Watched from the side, it is this side.
    const side = k.i !== DRAG || flying ? -k.side : Math.abs(input.steer) > 0.25 ? Math.sign(input.steer) : view === 2 ? 1 : -1;
    Object.assign(k, { on: true, air: flying, t: 0, side, paid: false, seen: false, knocks: 0 });
    whoosh(0.25, 700);
  }
  let paying = 0;
  for (const k of tricks) {
    if (!k.on) continue;
    const before = k.t, { name } = TRICKS[k.i][k.air ? 'air' : 'ground'];
    k.t += dt;
    if (game && k.t > HOLD && !k.seen) { k.seen = true; game.tried = name; } // what he did, on one wheel or two
    if (!k.air && (!lifted || k.i === DRAG && !input.palm)) continue; // on two wheels it is only practice, and a drag needs his hand on the road
    if (!k.paid && k.t > HOLD) {
      k.paid = true;
      move(name, (k.air ? 45 : 18) * (TRICKS[k.i].hard ? 1.5 : 1));
      if (!save.tricked) { save.tricked = true; store(); }
    }
    if (k.air) continue;
    if (k.paid) paying++;
    if (k.i === 0 && Math.floor(k.t * KNOCK) > Math.floor(before * KNOCK)) { // the moment they meet
      knock(++k.knocks); buzz(9);
      score.cash += COMBO.knock * multiplier(score);
      if (k.knocks > 1) label(`${name} x${k.knocks}`);
    }
  }
  input.trick = Math.min(1, paying);
  input.free = [HANDS, LAY].some(i => tricks[i].on && !tricks[i].air) ? 1 : 0;
  input.hang = clamp(body.amount(DRAG, false), 0, 1);
  return paying;
}
// Scores a move, and shows and sounds it.
function move(name, cash, times = '') {
  told(name);
  earn(2);
  flow = Math.min(1, flow + 0.05);
  if (name === 'Inches away' && save.slowmo && !calm && !traffic.cop.siren && clock > calmed) { moment = 0.55; calmed = clock + 6; buzz(25); }
  const worth = addMove(score, name, cash), m = multiplier(score);
  label(name + times, worth);
  const scale = [0, 2, 4, 7, 9], n = Math.min(m - 1, 14), f = 392 * 2 ** ((scale[n % 5] + 12 * Math.floor(n / 5)) / 12);
  chime([f, f * 1.5]);
  return worth;
}

// ---------------------------------------------------------------- one fixed step of riding
const STEP = 1 / 120;
const ramps = RAMPS, under = {}, under2 = {};
// How far he will fly from here, and then ride in `more` seconds. A ramp's boost speeds him up on the way down.
const reaching = more => { const fast = Math.max(ride.speed, ride.owed * UNITS); return (ride.speed + fast) / 2 * ride.left + fast * more; };
// Where riding help would have him go: into line with a ramp just ahead, unless he steers away from it. Held to the road, never off it.
const gaps = [0, 0], next = {};
function guide() {
  const eager = save.help && save.learned && !ride.air && Math.abs(input.steer) < 0.2;
  input.pull = 0;
  input.heading = free ? undefined : heading;
  input.room = null;
  if (free) {
    if (eager && ride.speed > 10 && land.ahead(here.x, here.z, here.yaw, next)) input.pull = clamp((clamp(-next.w / 26, -0.4, 0.4) - next.a) * 3.4, -1, 1);
    return;
  }
  if (save.help && held_()) {
    gaps[0] = room((EDGE - 0.6 + x) / UNITS); gaps[1] = room((EDGE - 0.6 - x) / UNITS); // a hard swerve ends beside it and not in it
    input.room = gaps;
  }
  const r = eager && ramps.find(r => { const a = gap(d, r.d); return a > -r.kind.whole * 3 && a < Math.max(130, ride.speed * 2) && Math.abs(x - r.x) < 6.8; });
  if (r) input.pull = clamp((r.x - x) / UNITS * 1.8, -4, 4);
}
// Races and missions on the highway stay on it, and the tunnel has walls. Otherwise he may ride off it wherever he likes.
const deep_ = () => d > TUNNEL.from - 12 && d < TUNNEL.to + 12, held_ = () => !!job || !!game || deep_();
let strayed = 0; // seconds off the highway since he left it, or 0 if he did not come from it
function offRoad() {
  const [px, pz] = spotAt(d, x), yaw = place(d).yaw, cam = wrapAngle(yaw - camHeading), rest = camX - x;
  for (const m of gang.crew.mates) if (m.on && !m.free) { const [mx, mz] = spotAt(m.d, m.x); Object.assign(m, { free: true, px: mx, pz: mz, yaw: wrapAngle(place(m.d).yaw - m.heading), heading: 0 }); }
  free = true; world.open(true); setOpen(true); strayed = STEP; been.length = 0;
  Object.assign(here, { x: px, z: pz, yaw: wrapAngle(yaw - heading), bend: 0 }); Object.assign(safe, here, { level: 0 });
  d = x = heading = 0; camX = rest; camYaw = cam;
}
// Back on it, and going its way for a moment: laps, zones and all the rest of it go on.
let lined = 0;
function backOn() {
  const at = locate(here.x, here.z), yaw = road.place(at.d).yaw, off = wrapAngle(yaw - here.yaw);
  lined = Math.abs(at.x) < EDGE - 4 && Math.abs(off) < 0.3 && !ride.air && ride.speed > 12 && land.height(here.x, here.z) > -0.1 ? lined + STEP : 0;
  if (lined < 1.2) return;
  const rest = camX, cam = wrapAngle(yaw - camYaw);
  for (const m of gang.crew.mates) if (m.on && m.free) { const q = locate(m.px, m.pz); if (Math.abs(q.x) < EDGE - 1) Object.assign(m, { free: false, d: q.d, x: q.x, line: q.x, heading: wrapAngle(road.place(q.d).yaw - m.yaw) }); }
  free = false; setOpen(false); strayed = lined = 0; d = at.d; x = at.x; heading = off; camX = x + rest; camHeading = cam;
}
// Along the highway. True if that ended in a crash.
function followRoad() {
  if (!ride.air) heading += ride.yaw * STEP;
  else if (ride.air > 0.1) {
    // He can't steer up there, so a long flight bends back to come down on the road, and riding help straightens it out. Not if he jumps off it on purpose.
    if (held_() || save.help && Math.abs(input.steer) < 0.25) {
    const out = Math.sign(heading), most = Math.asin(clamp(Math.max(0, EDGE - 5 - x * out) / Math.max(reaching(0), 1), 0, 1));
    heading -= out * Math.max(0, Math.abs(heading) - most) * STEP * 4;
    if (save.help) heading *= 1 - STEP * 3;
    }
  }
  const bend = place(d).bend;
  d = wrap(d + ride.speed * Math.cos(heading) * STEP * (bend ? RADIUS / (RADIUS + x) : 1));
  const beside = x;
  x += ride.speed * Math.sin(heading) * STEP;
  if (stick.rail) { x = stick.rail.x; heading *= 0.9; return; }
  // Riding into the side of a ramp.
  if (Math.abs(x - beside) > 1e-5) {
    const at = d + PHYSICS.cgAhead * UNITS, foot = ride.height - STAND - 0.125;
    if (ground(at, x, under).h > Math.max(foot + 0.4, ground(at, beside, under2).h + 0.3)) {
      x = beside; heading *= -0.3; ride.speed *= 0.96; shake = Math.max(shake, 0.25); thud(0.35, 500, 0.18);
    }
  }
  if (Math.abs(x) > EDGE) {
    if (!held_()) { offRoad(); return; }
    const into = ride.speed * Math.sin(heading) * Math.sign(x);
    x = Math.sign(x) * EDGE;
    if (!deep_()) { if (into > 0) heading *= 1 - Math.min(1, STEP * 14); return; } // he is only kept beside it
    if (into > 24) { crash('Into the wall', V(Math.sign(x), 0, 0).applyAxisAngle(V(0, 1, 0), place(d).yaw)); return true; }
    if (into > 1) { heading *= -0.25; ride.speed *= 0.94; scuff(); }
  }
}
const scuff = () => { shake = Math.max(shake, 0.25); thud(0.35, 700, 0.18); emit(axle(1.2 + floor()), velocity().multiplyScalar(0.5), 14, 12); };
// Across open country, wherever he points it.
const safe = { x: 0, z: 0, yaw: 0 }, hit = {};
let sinceSafe = 0, turned = 0;
function followLand() {
  if (!abroad.on) { land.level((ride.height - STAND) * UNITS); if (strayed && !job && !game) { strayed += STEP; backOn(); if (!free) return; } }
  if (!abroad.on && land.ends(here.x, here.z)) { // nothing further out: he comes round
    const home = Math.atan2(here.x, here.z), off = wrapAngle(home - here.yaw); here.yaw = wrapAngle(here.yaw + clamp(off, -1, 1) * STEP * 2.4);
    if (clock > turned) { turned = clock + 12; toast('End of the map. Turning back', '', 2200); }
  }
  if (!ride.air || ride.hill) here.yaw = wrapAngle(here.yaw - ride.yaw * STEP);
  else {
    // In the air he can't steer, so if he would come down past the highway's far side, the air slows him in time.
    const far = reaching(1.3), over = part => land.beyond(here.x - Math.sin(here.yaw) * far * part, here.z - Math.cos(here.yaw) * far * part);
    let part = 1;
    while (part > 0.15 && over(part)) part -= 0.1;
    if (part < 1) { ride.speed *= 1 - STEP * 2.5 * (1 - part); ride.owed = Math.min(ride.owed, ride.speed / UNITS); }
  }
  const s = Math.sin(here.yaw), c = Math.cos(here.yaw), run = ride.speed * STEP;
  // What the front wheel, then the middle of the bike, is about to touch.
  const above = ride.height - STAND - 0.005 - floor() / UNITS, sole = ride.height - STAND - 0.125;
  for (const [far, foot] of [[span() * Math.cos(ride.pitch) + 1.2, sole + 0.75 * Math.sin(ride.pitch)], [PHYSICS.cgAhead * UNITS, sole]]) {
    const ax = here.x - s * far, az = here.z - c * far, bx = ax - s * run, bz = az - c * run;
    const what = land.meets(ax, az, bx, bz, foot, above * UNITS, hit);
    if (!what) continue;
    if (stick.cling(what, hit, s, c)) return;
    const into = ride.speed * (s * hit.x + c * hit.z);
    if (into > 24) { crash(what, V(-hit.x, 0, -hit.z)); return true; }
    // Slowly enough to glance off: turned along it, and a little away.
    if (into > 0) {
      const fx = -s + hit.x * (s * hit.x + c * hit.z) * 1.15, fz = -c + hit.z * (s * hit.x + c * hit.z) * 1.15;
      if (Math.hypot(fx, fz) > 0.05) here.yaw = Math.atan2(-fx, -fz); else here.yaw += 0.6;
      if (into > 3) { ride.speed *= 0.9; scuff(); }
    }
    here.x += hit.x * 0.35; here.z += hit.z * 0.35;
    return;
  }
  if (stick.rail && stick.go(run)) return;
  here.x -= s * run; here.z -= c * run;
  // Where to put him back after a crash: somewhere he was riding with a clear way on.
  if ((sinceSafe += STEP) > 0.4 && !ride.air && ride.speed > 12) {
    sinceSafe = 0;
    for (let far = 6; far < 60; far += 6) { const px = here.x - s * far, pz = here.z - c * far; if (!land.roomy(px, pz)) return; }
    Object.assign(safe, { x: here.x, z: here.z, yaw: here.yaw, level: floor() });
  }
}
// Slow enough for a burnout, and on both wheels.
const slowly = () => mode === 'ride' && !ride.air && ride.rel < 0.2 && ride.speed < (ride.burn ? 30 : 17) && !(nitro > 0.1);
// In a burnout the front tyre is what holds still, so the back goes round it.
function swingRound(wasH, wasYaw) {
  const long = span();
  if (free) {
    const nx = here.x + long * (Math.sin(here.yaw) - Math.sin(wasYaw)), nz = here.z + long * (Math.cos(here.yaw) - Math.cos(wasYaw));
    if (land.roomy(nx, nz)) { here.x = nx; here.z = nz; } else { here.yaw = wasYaw; ride.swing = 0; }
    return;
  }
  const nx = x - long * (Math.sin(heading) - Math.sin(wasH)), nd = wrap(d - long * (Math.cos(heading) - Math.cos(wasH)));
  if (Math.abs(nx) > EDGE - 0.5 || ground(nd, nx, under).h > floor() / UNITS + 0.15) { heading = wasH; ride.swing = 0; return; }
  x = nx; d = nd; heading = wrapAngle(heading);
}
// Burnouts, donuts, stoppies and drifts: what they pay, and what he hears of them.
const act = { burn: 0, round: 0, donuts: 0, nose: 0, drift: 0, over: 0, warm: 0, paid: false };
let kickoff = 0; // what is left of the push off a hot tyre
function stunts() {
  const dt = STEP, burning = ride.burn > 0.5 && ride.slip > 0.3;
  if (burning) {
    if (!act.burn) { act.round = act.donuts = 0; act.paid = false; buzz(30); }
    act.burn += dt; act.over = 0; act.warm = ride.heat;
    count('burnt', dt);
    if (!act.paid && act.burn > 1) { act.paid = true; count('burnouts'); move('Burnout', COMBO.burnout); }
    act.round += ride.yaw * dt;
    if (Math.abs(act.round) >= Math.PI * 2) {
      act.round -= Math.sign(act.round) * Math.PI * 2; act.donuts++;
      count('donuts'); daily('donuts', 1); move('Donut', COMBO.donut + 10 * Math.min(act.donuts - 1, 5), act.donuts > 1 ? ` x${act.donuts}` : ''); buzz(25); celebrate(1);
    }
    if (!calm) shake = Math.max(shake, 0.1 + 0.12 * ride.heat);
    if ((act.beat = (act.beat || 0) + dt) > 0.16) { act.beat = 0; buzz(Math.round(8 + ride.heat * 14)); }
    if ((act.told = (act.told || 0) + dt) > 1) { act.told = 0; daily('burnt', 1); }
  } else if (act.burn && !ride.pop) {
    if (!act.over) act.lasted = act.burn;
    // Off the brake and on the gas while the tyre is still hot: it hooks up and throws him forward.
    if ((act.over += dt) < 0.8 && act.lasted > 0.9 && input.throttle > 0.7 && !input.burn && ride.speed > 9 && job?.wait > 0 !== true) { kickoff = 0.35 + act.warm; count('launches'); surge(); buzz([30, 20, 70]); move('Hot launch', COMBO.launch * (1 + act.warm)); act.burn = 0; }
    else if (act.over >= 0.8) { act.burn = 0; store(); }
  }
  if (ride.pop) { // the tyre has had enough
    act.burn = act.over = 0;
    count('pops'); shake = 1; kick = calm ? 0 : 1;
    thud(1, 420, 0.5); thud(0.9, 90, 0.7); buzz([80, 30, 120]);
    const at = rearSpot(0.4); emit(at, V(0, 9, 0), 46, 40); puff(at, V(0, 6, 0), 26, 2, true);
    move('Tire pop', COMBO.pop); cheer(0.8); celebrate(3); store();
    toast('Tire popped! A new one is on its way', 'good', 2200);
  }
  if (act.flat && !ride.flat) { toast('New tire on', 'good', 1300); knock(3); }
  act.flat = ride.flat > 0;
  const nosing = ride.nose > 0.5 && ride.rel < -0.14 && ride.speed > 5;
  if (nosing) { if (act.nose < 0.45 && act.nose + dt >= 0.45) { count('stoppies'); daily('stoppies', 1); move('Stoppie', COMBO.stoppie); } act.nose += dt; act.held = act.nose; }
  else if (act.nose) { act.nose = 0; act.held = 0; }
  const sideways = ride.drift > 0.5 && ride.slide > 0.17;
  if (sideways) { act.gap = 0; if (act.drift < 0.45 && act.drift + dt >= 0.45) { count('drifts'); daily('drifts', 1); move('Drift', COMBO.drift); } act.drift += dt; }
  else if (act.drift && (act.gap += dt) > 0.35) act.drift = 0;
  ride.show = burning && act.burn > 0.4 || nosing || sideways;
  if (kickoff) { kickoff = Math.max(0, kickoff - dt * 0.9); if (!ride.air && input.throttle > 0.5 && ride.speed < motor().top * TUNE.top / TUNE.gear) { ride.speed += 15 * Math.min(1, kickoff * 1.6) * dt; rush = Math.max(rush, 0.5 * Math.min(1, kickoff * 1.5)); } else if (input.throttle < 0.3) kickoff = 0; }
}
// Fireworks, if he has them on.
function celebrate(n, always = false) { if ((always || power('fireworks')) && mode !== 'menu') fireworks.send(n, V(way_(150, 0).x, Math.max(0, floor()), way_(150, 0).z)); }
// The horn. People nearby like it.
let honked = 0;
$('dash').addEventListener('pointerdown', e => { e.preventDefault(); if (!paused && mode === 'ride') honk(); });
function honk() {
  if (clock - honked < 0.25) return;
  honked = clock; if (power('blast')) blast();
  if (!sound(SHOP.horn[save.fit.horn || 0]?.kind)) { horn(false, 0.9, false, 0.22); setTimeout(() => horn(false, 0.9, false, 0.4), 170); }
  buzz(20);
  if ((abroad.on ? abroad : people).nearest < 60) { cheer(0.45); if (Math.random() < 0.6) whistle(0.4); }
  const v = traffic; // and now and then somebody answers
  if (busy_() && Math.random() < 0.5 && v.cars?.some(c => c.on && Math.abs(gap(onRoad().d, c.d)) < 130)) setTimeout(() => horn(true, 0.5, Math.random() < 0.3, 0.3), 700 + Math.random() * 500);
}
function step() {
  const near = free || rampNear(d, x, ride.air ? 900 : 420);
  guide();
  if (abroad.arena && built_()) return;
  stepRide(ride, input, motor(), save.fender, STEP, save.help, stick.rail ? (u, o) => stick.under(u, o) : near ? (u, o) => ground(d + u * UNITS, x, o) : undefined);
  stick.step(STEP, input, ride);
  if (drawnIn && !ride.air) { const most = motor().top * TUNE.top / TUNE.gear * 1.12; if (ride.speed < most) ride.speed = Math.min(most, ride.speed + 9 * drawnIn * STEP); }
  if (game?.g.push && !ride.air) { const v = game.g.push(); if (ride.speed < v) ride.speed = Math.min(v, ride.speed + 30 * STEP); }
  if (nitro && !ride.air) { const most = motor().top * TUNE.top / TUNE.gear * 1.28; if (ride.speed < most) ride.speed = Math.min(most, ride.speed + 17 * (1 + 0.2 * step_(save, 'push')) * nitro * STEP); }
  const wasH = heading, wasYaw = here.yaw;
  if (free ? followLand() : followRoad()) return;
  if (ride.burn) swingRound(wasH, wasYaw);
  else if (!free && Math.abs(heading) > 0.5 && !ride.air && ride.speed < 75) heading -= Math.sign(heading) * Math.min(Math.abs(heading) - 0.45, STEP * (3 + ride.speed * 0.12)); // out of a donut and back to facing the way the road goes
  stunts();

  // A ramp's booster cuts in, and then throws him off the lip.
  if (ride.boost && !boosted) { boosted = true; surge(); buzz([10, 45, 12, 40, 16, 35, 20, 30, 30]); }
  else if (boosted && !ride.boost && (ride.air || !ride.lift)) {
    boosted = false;
    if (ride.air) { thud(0.7, 320, 0.4); whoosh(0.8, 950); buzz(60); puff(bike.rear.getWorldPosition(V(0, 0, 0)), velocity().multiplyScalar(0.2), 14); }
  }
  if (ride.scraping && ride.speed > 3) {
    wear += fenderWear(ride, STEP);
    if (wear >= 1) {
      save.fender = Math.max(0, save.fender - 1);
      wear -= 1;
      if (save.fender % 4 === 0) buzz(12);
      if (!save.fender) { snapFender(); store(); }
    }
  }
  if (ride.landing > 0.5) {
    const hard = Math.min(ride.landing, 9);
    shake = Math.max(shake, Math.min(0.9, hard * 0.12)); thud(Math.min(0.7, hard * 0.16), 180, 0.22 + hard * 0.02); buzz(25);
    loosen = Math.max(loosen, Math.min(0.8, hard * 0.1)); // the blow goes through him
    body.land(hard);
    if (hard > 2) puff(rearSpot(), velocity().multiplyScalar(0.4), 10);
  }
  if (ride.looped) return crash('Looped out');
  if (ride.endo) return crash('Over the bars');
  if (ride.crashed) return crash(ride.crashed);
  if (!ride.air && wasAir > 0.3 && tricks.some(k => body.amount(k.i, true) > 0.55)) return crash('Landed mid-trick');
  if (ride.trick) {
    const { cash, name } = judge(ride.trick), { clean, flips, spins } = ride.trick;
    earn(Math.abs(flips) * 25 + Math.abs(spins) * 15 + (clean && (flips || spins) ? 15 : 0));
    if (flips) flow = Math.min(1, flow + 0.2);
    if (flips < 0 || flips > 0) talk.saw('flip');
    if (flips) { job?.tell('flips', Math.abs(flips), clean); daily('flips', Math.abs(flips)); count('flips', Math.abs(flips)); save.flipped = true; store(); }
    if (spins) { daily('spins', spins); count('spins', spins); store(); }
    if (cash > 5) {
      if (clean) ride.speed = Math.max(ride.speed, Math.min(motor().top * TUNE.top / TUNE.gear * 0.85, ride.speed + WHEELIE.boost * (1 + Math.abs(flips))));
      if (name) move(name, cash, clean ? ' to wheelie' : ''); else if (score.active) { score.cash += cash; score.down = 0; }
      if (clean && name && !calm) kick = 1;
      if (flips) celebrate(1 + Math.min(4, Math.abs(flips)));
      if (name) goodOne(cash * 2, name);
    }
  }
  if (!ride.air && wasAir) { top('air', wasAir); job?.tell('air', wasAir); }
  if (ride.air > 0.35) top('high', feet());
  wasAir = ride.air;
  count('far', ride.speed * STEP);
  if (up(ride, score) && !ride.air) count('up', ride.speed * STEP);
  top('fast', ride.speed);

  const paying = doTricks(STEP);
  if (stepSwerve(swerve, ride, STEP)) {
    whoosh(0.5, 520 + Math.min(swerve.row, 8) * 60);
    if (up(ride, score)) move('Swerve', COMBO.swerve + swerve.row * 2, swerve.row > 1 ? ` x${swerve.row}` : '');
  }
  if (!up(ride, score)) swerve.row = 0;
  const done = stepScore(score, ride, STEP, paying);
  if (talk.errand) talk.saw('wheelie', Math.max(score.time, done?.longest || 0));
  if (done) {
    if (!job) done.cash = Math.round(done.cash * (1 + 0.1 * step_(save, 'sponsor')));
    banked++;
    const record = done.longest > save.best;
    save.cash += done.cash;
    earn(done.cash * 0.2);
    job?.tell('paid', done.cash);
    daily('paid', done.cash); daily('long', done.longest); daily('top', done.mult);
    top('paid', done.cash);
    top('mult', done.mult);
    if (record) { save.best = done.longest; phone.tell('best', { time: done.longest }); }
    if (abroad.on && !abroad.arena && !abroad.dunes) { const w = wheelie(save, abroad.whereabouts(here.x, here.z), done.longest); if (w && !w.first) setTimeout(() => toast(`Your best in ${w.city}: ${done.longest.toFixed(1)}s`, 'good', 2200), 1900); }
    toast(`${record ? `New best ${done.longest.toFixed(1)}s` : done.count > 1 ? `x${done.mult} combo` : 'Landed'}  +$${done.cash.toLocaleString('en-US')}`, 'good');
    chime(record ? [523, 659, 784, 1047] : [523, 784]);
    if (done.cash > 40) goodOne(done.cash, done.count > 1 ? `x${done.mult} combo` : `${done.longest.toFixed(1)}s wheelie`);
    if (done.cash > 60) kaching(0.5);
    if (done.cash > 150) celebrate(Math.min(6, 1 + Math.floor(done.cash / 250)));
    store();
  }
}
// In a place that was built: how high his wheels are decides which floor he is on, things move, and some of it is deadly.
const carry = { x: 0, z: 0, air: false };
function built_() {
  const a = abroad.globe, low = (ride.height - STAND - 0.125) * UNITS; a.level = low + Math.max(0, Math.sin(ride.pitch)) * 1.5;
  carry.x = here.x; carry.z = here.z; carry.air = ride.air > 0; a.tick(STEP, carry); here.x = carry.x; here.z = carry.z;
  const end = a.spec.deadly?.(here.x, low, here.z - 20000); if (end) { crash(end); return true; }
  for (const p of a.movers) if (p.train && low < p.H - 2 && Math.abs(here.x - p.x) < p.W / 2 + 1 && Math.abs(here.z - 20000 - p.z) < p.L / 2 + 2) { crash('Hit by a train', V(Math.sign(here.x - p.x) || 1, 0, 0)); return true; }
  return false;
}
// Rails, walls, hops, spinning bars: see stick.js.
const stick = new Stick({ land, here, UNITS, UP, STAND, ride: () => ride, free: () => free, x: () => x, abroad: () => abroad, sparks: n => emit(rearSpot(0.3).setY((ride.height - UP) * UNITS + 0.2), velocity().multiplyScalar(0.7), n, 10), move: (...a) => move(...a), buzz, thud, whoosh, count, help: () => save.help });
let bullet = 1; // how fast time runs
let wasAir = 0, kick = 0, boosted = false, rush = 0, shown = 0; // rush: how much of a ramp's boost is still in the air
// Where the rear tyre touches (or would): it swings round the centre of mass as the bike turns over.
const reach = () => (PHYSICS.cgAhead - ride.ahead * Math.cos(ride.pitch) + ride.above * Math.sin(ride.pitch)) * UNITS;
const rearSpot = (y = 0) => { const at = d + reach() * Math.cos(heading), p = place(at), side = x + reach() * Math.sin(heading); return V(p.x + side * Math.cos(p.yaw), y + ground(at, side, under).h * UNITS, p.z - side * Math.sin(p.yaw)); };
const axle = (y = 0) => { const p = place(d); return V(p.x + x * Math.cos(p.yaw), y, p.z - x * Math.sin(p.yaw)); };

// The cars in the city: they drive while he is anywhere near, and see him, his friends, and whatever a crash has left in the road.
const touch2 = {}, NEARBY = 700;
function cityCars(dt) {
  const p = axle();
  if (p.z > SOUTH + NEARBY || p.z < NORTH - NEARBY) return;
  const things = [], v = velocity();
  if (free && mode === 'ride') { if (!ride.air || ride.height * UNITS < 5) things.push({ x: here.x - Math.sin(here.yaw) * span() / 2, z: here.z - Math.cos(here.yaw) * span() / 2, vx: v.x, vz: v.z }); }
  else if (mode === 'foot') { if (walker.y < 6 && !rooms.inside) things.push({ x: walker.x, z: walker.z, vx: walker.vx, vz: walker.vz }); things.push({ x: park.x, z: park.z, vx: 0, vz: 0 }); }
  else if (mode === 'crash') for (const q of [bikeHolder.position, doll.now.pelvis]) things.push({ x: q.x, z: q.z, vx: 0, vz: 0 });
  for (const m of [...gang.crew.mates, ...gang.friends]) if (free && m.on && m.free && Number.isFinite(m.px)) { const go = m.down || !m.ride ? 0 : m.ride.speed; things.push({ x: m.px, z: m.pz, vx: -Math.sin(m.yaw) * go, vz: -Math.cos(m.yaw) * go }); }
  abroad.globe.level = abroad.arena ? abroad.globe.level : floor(); streets.step(dt, things, here); abroad.time = streets.time;
  for (const { car } of streets.events) { const far = Math.hypot(car.fx - p.x, car.fz - p.z); if (far < 200) horn(false, clamp(1.2 - far / 170, 0, 1), false, 0.5); }
  streets.events.length = 0;
}
// Riding into one, or it into him. Slowly, and he is only pushed aside.
function cityHit() {
  if (power('ghost')) return false;
  const s = Math.sin(here.yaw), c = Math.cos(here.yaw), v = velocity();
  for (const car of streets.cars) {
    if (!car.on || Math.hypot(car.fx - here.x, car.fz - here.z) > 26) continue;
    for (const far of [span() * Math.cos(ride.pitch) + 1, span() / 2, 0]) {
      const p = streets.part(car, here.x - s * far, here.z - c * far, touch2);
      if (Math.abs(p.along) > car.len + 0.4 || Math.abs(p.across) > car.wide + 0.5) continue;
      if (ride.air && (ride.height - UP + 0.24) * UNITS > car.tall + 0.2) continue;
      const into = (p.vx - v.x) * p.x + (p.vz - v.z) * p.z;
      if (into > (car.taken && !car.block ? 62 : 20)) { car.hit = 4; crash('Hit a car'); return true; }
      here.x += p.x * 0.4; here.z += p.z * 0.4;
      if (into > 3) { ride.speed *= 0.86; scuff(); }
      return true;
    }
  }
  return false;
}
function cityPass() {
  const s = Math.sin(here.yaw), c = Math.cos(here.yaw), v = velocity(), x = here.x - s * span() / 2, z = here.z - c * span() / 2;
  for (const car of streets.cars) {
    const far = car.on ? Math.hypot(car.fx - x, car.fz - z) : 1e9;
    if (far > 60) { car.passed = false; continue; }
    if (car.passed || far > 26) continue;
    const p = streets.part(car, x, z, touch2), rush = Math.hypot(v.x - p.vx, v.z - p.vz), space = Math.abs(p.across) - car.wide;
    if (Math.abs(p.along) > car.len + 1) continue;
    if (space < 0.55 && ride.air) { car.passed = true; move('Over a car', COMBO.jumpCar); continue; }
    if (space > 14) continue;
    car.passed = true;
    if (rush > 8) whoosh(clamp(rush / 110, 0.15, 0.8) * clamp(1.25 - space / 22, 0.12, 1), 700);
    if (space > 5 || ride.air || rush < 10 || ride.speed < 30 || !score.active && ride.speed < 50) continue;
    move(space < 2.4 ? 'Inches away' : 'Close pass', space < 2.4 ? COMBO.inches : COMBO.close);
  }
}
// Now and then one car is gold. Whoever passes it close is paid.
let goldAt = 25, goldCar = null;
function golden(at) {
  if (goldCar && (!goldCar.gold || job || free)) { goldCar.gold = false; goldCar = null; goldAt = clock + 40; }
  if (job || game || free) return;
  if (!goldCar) {
    if (clock < goldAt || !save.learned) return;
    const c = goldCar = cars.find(c => c.on && !c.heavy && c.kind !== 'cop' && c.dir > 0 && gap(at.d, c.d) > 260 && gap(at.d, c.d) < 1500);
    if (!c) { goldAt = clock + 3; return; }
    c.gold = true;
    toast('Gold car ahead. Pass it close', 'good', 2400); chime([988, 1319]);
    return;
  }
  const c = goldCar, off = gap(at.d, c.d);
  if (off < -60) { c.gold = false; goldCar = null; goldAt = clock + 45 + Math.random() * 40; return; } // he let it go
  if (Math.abs(off - span() / 2) > c.len + 2 || Math.abs(at.x - c.x) - c.wide > 7) return;
  c.gold = false; goldCar = null; goldAt = clock + 60 + Math.random() * 60;
  count('golds'); save.cash += 400; store();
  toast('Gold car  +$400', 'good', 2200); chime([784, 988, 1175, 1568]); kaching(0.8); buzz([20, 30, 40]);
  emit(axle(3), velocity(), 40, 30);
}
// The things along the highway: laps, zones, cameras and rings. See extras.js.
function along_(dt) {
  const playing = !free && !job && save.learned && (mode === 'ride' || mode === 'crash'), dark = !!night.value;
  kerbside.step(dt, clock, d, free, playing, round.rested, dark);
  if (!playing) { round.clear(); return ghost.stop(); }
  if (mode === 'crash') { if (round.lap) round.lap.time += dt; round.zone = null; round.row = 0; }
  else if (!rewind.on) for (const e of round.step(dt, { d, x, y: (ride.height - STAND) * UNITS, up: up(ride, score), mph: ride.speed })) {
    if (e.what === 'ring') { move('Sky ring', 60); count('rings'); buzz([15, 20, 25]); kaching(0.35); emit(axle(ride.height * UNITS), velocity().multiplyScalar(0.8), 36, 30); }
    else if (e.what === 'camera') {
      const fast = Math.round(e.mph), had = save.cams[e.i] || 0;
      if (fast < 60) continue; // nobody flashes a Sunday driver
      kerbside.flash(e.i); click(0.9); count('flashed');
      if (fast > had) { const cash = 100 + (fast - had) * 4; save.cams[e.i] = fast; save.cash += cash; store(); toast(`Camera ${e.i + 1}: ${mph(fast)} ${per()}  +$${cash}`, 'good', 2200); chime([659, 988]); kaching(0.4); }
      else toast(`Camera ${e.i + 1}: ${mph(fast)} ${per()}, best ${mph(had)}`, '', 1700);
    }
    else if (e.what === 'zone') { toast('Wheelie zone. Hold it to the end', 'good', 1500); chime([587]); }
    else if (e.what === 'dropped') toast('Front wheel down. Zone lost', '', 1400);
    else if (e.what === 'cleared') { count('zones'); move('Wheelie zone', 120 + 40 * Math.min(e.row - 1, 4), e.row > 1 ? ` x${e.row}` : ''); cheer(0.6); celebrate(2); buzz([20, 40, 60]); }
    else if (e.what === 'lap') {
      const best = !save.lap || e.time < save.lap, cash = best ? 500 : 150;
      round.last = e.time;
      if (best) save.lap = Math.round(e.time * 100) / 100;
      count('laps'); save.cash += cash; store();
      toast(`${best ? 'Best lap' : 'Lap'} ${clockOf(e.time)}  +$${cash}`, 'good', 3200); chime(best ? [523, 659, 784, 1047] : [523, 784]); kaching(0.5);
      if (best) celebrate(3);
    }
    else if (e.what === 'line') { ghost.line(round.last); round.last = 0; }
  }
  if (!round.lap) return ghost.stop();
  ghost.step(dt, { bike, figure: rider, look: outfit(save).look, clock, show: save.ghosts && mode === 'ride' && !rewind.on });
}
function drive(dt) {
  const at = onRoad();
  const show = busy_(); // an empty road until the first wheelie is learned
  if (show) {
    // What the other drivers see: the bike, or after a crash whatever is lying in the road.
    const seen = [];
    if (mode === 'foot') { for (const q of [walker, park]) if (Math.abs(locate(q.x, q.z).x) < EDGE + 2) seen.push({ ...locate(q.x, q.z), v: 0, len: q === park ? 3 : 1.6, wide: 1.4, wreck: q === park }); }
    else if (mode !== 'crash') { if (!ride.air || ride.height * UNITS < 5) seen.push({ d: wrap(at.d + span() / 2), x: at.x, v: at.v, len: 2.8, wide: 0.6 }); }
    else for (const p of [bikeHolder.position, doll.now.pelvis]) { const spot = locate(p.x, p.z); seen.push({ ...spot, v: 0, len: 3, wide: 1.6, wreck: true }); }
    seen.push(...gang.seen());
    traffic.police = game ? false : job ? !!job.job.cops : save.police;
    if (!abroad.on) traffic.step(dt, { ...at, up: mode === 'ride' && up(ride, score) }, seen);
    cityCars(dt);
    for (const e of traffic.events) if (e.what !== 'horn') police(e); else horn(e.car.dir < 0, clamp(1.5 - Math.abs(gap(at.d, e.car.d)) / 130, 0, 1) * clamp(1.6 - Math.abs(at.x) / 160, 0, 1) * (e.hard ? 1.3 : 0.9), e.car.heavy, e.hard ? 0.8 : 0.3);
    traffic.events.length = 0;
  }
  { const c = traffic.cop, far = Math.hypot(gap(at.d, c.d), at.x - c.x); siren(Math.max(wail, show && c.siren ? clamp(1.15 - far / 190, 0.05, 1) : 0), 1 + clamp((c.v - at.v) * Math.sign(gap(c.d, at.d)) / 1020, -0.1, 0.1)); }
  fleet.eye.copy(camera.position); world.signals(streets.time);
  fleet.draw(dt, at.d, show);
  if (show && free && mode === 'ride' && !cityHit()) cityPass();
  if (!show || mode !== 'ride' || Math.abs(at.x) > EDGE + 6) return;
  golden(at);
  for (const car of cars) {
    if (!car.on) continue;
    const ahead = gap(at.d, car.d), along = Math.abs(ahead - span() / 2);
    if (along > car.len + 30) { car.passed = car.passed && along < 200; continue; }
    const dx = Math.abs(at.x - traffic.middle(car, -car.dir * ahead)), beside = dx < car.wide + 0.55 && along < car.len + 2.2;
    const clear = ride.air && (ride.height - UP + 0.24) * UNITS > car.tall + 0.2; // over the roof
    if (beside && !clear && power('ghost')) { if (!car.passed) { car.passed = true; whoosh(0.5, 300); } continue; }
    if (beside && !clear) { car.hit = 4; crash('Hit a car'); return; }
    if (car.passed) continue;
    const rush = Math.abs(at.v - car.dir * car.v), space = dx - car.wide;
    if (beside) { car.passed = true; move('Over a car', COMBO.jumpCar); }
    else if (along < car.len + 1) {
      car.passed = true;
      if (space < 24 && rush > 8) whoosh(clamp(rush / 110, 0.15, 0.9) * clamp(1.25 - space / 22, 0.12, 1) * (car.heavy ? 1.3 : 1), (car.dir < 0 ? 900 : 600) * (car.heavy ? 0.6 : 1));
      if (space > 6 || ride.air || rush < 10) continue;
      if (space < 3 && car.dir > 0 && Math.random() < 0.4) car.tap = 0.5; // he made them jump
      if (ride.speed < 30 || (!score.active && ride.speed < 50)) continue;
      const near = space < 2.4;
      if (near && Math.random() < 0.6) horn(car.dir < 0, 1, car.heavy);
      move(near ? 'Inches away' : 'Close pass', near ? COMBO.inches : COMBO.close);
    }
  }
}

// ---------------------------------------------------------------- drawing the bike and rider
const REACH = 1.12; // how far round he pulls the bars to hang off the side, radians
// The road beside the back wheel as the bike sees it, for his hand to reach: the ways out, up and back, and how far down it is.
const toBike = new THREE.Quaternion(), going = () => place(d).yaw - heading;
function roadside(side) {
  const yaw = going(), s = Math.sin(yaw), c = Math.cos(yaw), way = (x, y, z) => V(x, y, z).applyQuaternion(toBike);
  toBike.setFromRotationMatrix(bike.root.matrixWorld).invert();
  const at = d + (reach() - 0.7) * Math.cos(heading) - side * 1.3 * Math.sin(heading), across = x + (reach() - 0.7) * Math.sin(heading) + side * 1.3 * Math.cos(heading);
  return { out: way(c * side, 0, -s * side), up: way(0, 1, 0), back: way(s, 0, c), drop: bike.root.matrixWorld.elements[13] - ground(at, across, under2).h * UNITS };
}
const limp = [0, 0], FLUNG = [{ open: 1 }, { open: 1 }]; // how loosely each arm hangs, and his hands in a crash
const tmp = new THREE.Matrix4(), tmp2 = new THREE.Matrix4(), tmpV = V(0, 0, 0);
let corner = 0, counter = 0, body = new Body(), crouch = 0.45, slide = 0, frontSpin = 0, sink = 0, pivot = UP;
const toWorld = new THREE.Matrix4();
const stepOut = () => ride.slide * Math.tanh(ride.lean * 8); // how far a slide has brought the back round, radians
// His feet go round while he pedals, and come to rest level.
function pedal(dt) {
  const c = bike.crank, push = mode === 'ride' && input.throttle > 0.05 && !ride.air && body.most < 0.3 && ride.burn < 0.3, rest = Math.round(c.at / Math.PI) * Math.PI;
  c.turn((push ? c.at + Math.min(13, Math.max(3.5, ride.speed / PHYSICS.wheelRadius / UNITS / 2.6)) * dt : c.at + (rest - c.at) * Math.min(1, dt * 7)) % (Math.PI * 200));
}
function drawBike(dt) {
  if (mode === 'foot') return drawFoot(dt);
  if (mode === 'crash') { ride.rearSpin *= 1 - Math.min(1, dt); ride.frontSpin *= 1 - Math.min(1, dt); }
  spin -= (ride.rearSpin || 0) / PHYSICS.wheelRadius * dt;
  frontSpin -= (ride.frontSpin || 0) / PHYSICS.wheelRadius * dt;
  bike.rear.rotation.x = spin;
  bike.front.rotation.x = frontSpin;
  if (bike.crank) pedal(dt);
  // Steers into the lean, less the faster it goes.
  // On the back wheel the bike still leans into the swerve and tracks under him, but the front
  // wheel and bars, up in the air, turn the other way.
  const lifted = mode === 'ride' && !ride.air ? clamp((ride.rel - 0.22) / 0.3, 0, 1) : 0;
  counter += (lifted - counter) * Math.min(1, dt * 6);
  const hung = clamp(body.amount(DRAG, false), 0, 1), side = tricks[DRAG].side, nobody = body.amount(HANDS, false);
  const bars = (stepOut() * 1.2 - ride.lean * 0.5 / (1 + ride.speed / 40)) * (1 - counter) + clamp(ride.leanVel * 0.035, -0.2, 0.2) * (1 - counter * 0.5) + 0.82 * Math.tanh(ride.lean * 1.9) * counter // and the other way first
    + clamp(ride.shakeVel * 0.05, -0.35, 0.35) // shaking its head after a bad landing
    + nobody * (Math.sin(clock * 6.1) + Math.sin(clock * 9.7) * 0.6) * 0.05 * Math.min(1, ride.speed / 60); // nobody holds them, so the air plays with the wheel
  bike.turn.rotation.y = bars + (side * REACH - bars) * hung; // hanging off, he pulls them round to him
  bike.suspend(ride.squat * UNITS, ride.dive * UNITS);
  const wobble = ride.scraping && mode === 'ride' ? 0.07 + Math.sin(clock * 70) * 0.04 : 0;
  // Bent by past damage, and pushed up further by whatever the road demands right now.
  let fold = (1 - save.fender / 100) * 0.62 + wobble;
  const tail = V(0, 0, 0);
  for (let i = 0; i < 24 && !ride.air; i++, fold += 0.04) {
    tail.copy(bike.fenderTip).applyAxisAngle(V(1, 0, 0), -fold).add(bike.fender.position).applyAxisAngle(V(1, 0, 0), ride.rel);
    if (tail.y > -PHYSICS.wheelRadius * UNITS) break;
  }
  bike.fender.rotation.x = -fold;

  if (mode !== 'crash') {
    // Curves get a natural lean of their own; the first half circle turns left, as does the second.
    const bend = !ride.air && place(d + ride.speed * 0.25).bend ? Math.min(0.4, 0.7 * Math.atan(ride.speed ** 2 / (RADIUS * PHYSICS.gravity * UNITS))) : 0;
    corner += (bend - corner) * Math.min(1, dt * 5);
    lean = ride.lean - corner;
    lean = Math.sign(lean) * (Math.abs(lean) < 0.6 ? Math.abs(lean) : 0.6 + 0.3 * Math.tanh((Math.abs(lean) - 0.6) / 0.3)); // never flat on the road
    // Everything turns about the centre of mass; the lean, on the road, about the tyres.
    const at = d + PHYSICS.cgAhead * UNITS, floor = ground(at, x, under).h, tilt = ride.shake;
    pivot += ((ride.air ? 0.5 : ride.height - floor) - pivot) * Math.min(1, dt * 10);
    const low = (ride.height - pivot) * UNITS;
    frame(d, x, 0, -heading - stepOut(), bike.root.matrix);
    bike.root.matrix.multiply(tmp2.makeTranslation(0, low, -PHYSICS.cgAhead * UNITS)).multiply(tmp.makeRotationZ((-lean - tilt) * (bike.flat || 1) - body.rock + stick.roll)).multiply(tmp2.makeTranslation(0, pivot * UNITS, 0))
      .multiply(tmp.makeRotationY(-ride.turn - tilt * 0.5)).multiply(tmp.makeRotationX(ride.pitch)).multiply(tmp2.makeTranslation(0, -ride.above * UNITS, ride.ahead * UNITS));
    stick.spin(dt, tricks, bike, body);
  }
  bike.root.updateMatrixWorld(true);

  // Rider: back in a wheelie, forward under power, down on his legs in a landing: the weight the physics moves about.
  // That is only where he is trying to be: he is a ragdoll holding on to the bars, so bumps, landings and flips throw him about.
  const high = clamp(ride.rel / ride.balance, 0, 1.3);
  sink += (clamp(-ride.legs * 1.6, -0.12, 0.42) - sink) * Math.min(1, dt * 22);
  const shift = Math.max(ride.body, view === EYES ? -0.12 : -2); // seen from inside he stays back, or the bars would drop out of sight
  slide += (shift * 0.5 + high * 0.14 - slide) * Math.min(1, dt * 14);
  const tall = view === EYES ? 0.42 * clamp(1 - high, 0, 1) : 0; // sits up so the bars come into view
  crouch += (0.46 - tall - shift * 0.24 - high * 0.18 + ride.speed * 0.0016 - crouch) * Math.min(1, dt * 9);
  if (mode === 'crash') {
    rider.draw(legs.apart(doll.now, LIMP), 0, 0, 0, FLUNG);
  } else if (dt > 0 || !doll) {
    const his = stick.whip ? bike.his : bike.root.matrixWorld; toWorld.copy(his).invert();
    const grips = bike.grips.map(g => g.getWorldPosition(V(0, 0, 0)).applyMatrix4(toWorld));
    const p = seatOf = body.step({ ride, crouch, slide, sink, tricks, grips, clock, road: roadside, fit: bike.fit, crank: bike.crank }, dt), want = pose(p.hip, p.bend, p.hands, p.feet, p.tip, p.twist, p.knees, p.trunk, p.turn);
    for (const k in want) want[k].applyMatrix4(his);
    headAim.copy(want.head);
    doll ||= new Ragdoll(want);
    const whirl = Math.abs(ride.pitchVel) + Math.abs(ride.turnVel), big = ride.air > 0.12 && ride.left > 0.35;
    const slack = big ? clamp(0.45 + whirl * 0.06, 0, 0.95) : (0.1 + 0.08 * Math.min(1, high) + Math.min(0.2, ride.slip * 0.4)) * (1 - hung * 0.7);
    loosen += (slack - loosen) * Math.min(1, dt * (slack > loosen ? 9 : 3.2));
    // Seen from inside he holds on tighter, or his own chest would fill the view.
    doll.ride(dt, want, view === EYES ? loosen * 0.25 : loosen, view < EYES && big && whirl > 2.6 && body.most < 0.3 ? [0, 0] : p.free.map(f => 0.55 + f * 0.45), p.arms);
    // Keeps him on top of the bike, not in it.
    const rise = bike.fit.seat[0];
    for (const [k, least] of [['pelvis', 1.95], ['neck', 2.5], ['head', 2.8], ['kneeR', 0.6], ['kneeL', 0.6]]) {
      if (k[0] === 'k' ? body.most > 0.3 : hung > 0.2) continue; // tricks know where the legs go, and how to hang off it
      const p = doll.now[k].clone().applyMatrix4(toWorld), knee = k[0] === 'k', s = k.endsWith('L') ? -1 : 1;
      if (p.z < 1.2 && p.z > -4.6 && p.y > -0.6 && (knee ? p.x * s < 0.42 && p.y < 2.3 + rise : p.y < least + rise)) {
        if (knee) p.x = 0.42 * s; else p.y = least + rise;
        doll.shift(k, p.applyMatrix4(his).sub(doll.now[k]));
      }
    }
    const h = body.head, firm = 1 - loosen, yaw = going(), s = Math.sin(yaw), c = Math.cos(yaw);
    // A hand on the road lies flat, palm down, with its fingers trailing behind.
    const wrist = V(-s * 0.96, 0.28, -c * 0.96), edge = V(-c, 0, s);
    const hands = p.open.map((open, i) => { limp[i] += ((doll.grab[i] ? 0 : 1) - limp[i]) * Math.min(1, dt * 11); return { open, hang: limp[i], flat: p.trunk ? open * open : 0, wrist, edge }; });
    rider.draw(legs.apart(doll.now, p.free.map(f => 1 - f)), clamp((-ride.pitch * 0.85 + 0.05) * firm + h.pitch, -0.95, 0.6), h.yaw, h.roll, hands, { to: V(-s, 0.05, -c), w: h.hung });
  }
  // His hand on the road: dust, and a scuff to hear and feel.
  const down = mode === 'ride' && !ride.air && tricks[DRAG].on && ride.speed > 4 && body.short < (input.palm ? 0.2 : GIVE);
  if (down) {
    const hand = tmpV.copy(doll.now[side > 0 ? 'handR' : 'handL']);
    if (!input.palm) { buzz(16); thud(0.22, 900, 0.08); puff(hand, velocity().multiplyScalar(0.6), 4, 0.4); }
    puff(hand.setY(hand.y - 0.12), velocity().multiplyScalar(0.8), ride.speed * 0.4 * dt, 0.38);
  }
  input.palm = down ? 1 : 0;
  if (ride.scraping && mode === 'ride' && ride.speed > 3) {
    emit(bike.fender.localToWorld(bike.fenderTip.clone()).setY(0.1), velocity().multiplyScalar(0.55), 3, 10);
  }
  const burning = mode === 'ride' && ride.burn > 0.4 ? ride.slip * ride.burn : 0;
  if (burning) { // it pours off the back of the tyre
    const yaw = going(), back = V(Math.sin(yaw), 0, Math.cos(yaw)), much = burning * (0.45 + 0.55 * Math.min(1, ride.heat * 3));
    puff(rearSpot(0.2).addScaledVector(back, 0.5), back.multiplyScalar(5 + 6 * much).add(V(0, 1.6 + 2.6 * ride.heat, 0)), much * (PHONE ? 34 : 58) * dt, 1.25 + 0.5 * ride.heat, true);
    if (ride.heat > 0.75 && Math.random() < dt * 22) emit(rearSpot(0.2), V(Math.sin(yaw) * 14, 5, Math.cos(yaw) * 14), 2, 7);
  }
  const sliding = burning ? 1 : mode === 'ride' && ride.speed > 3 ? Math.max(ride.slip, ride.skid * 0.8, ride.slide * 1.5) : 0;
  if (sliding > 0.12 && !burning) puff(rearSpot(), velocity().multiplyScalar(0.25), sliding * 60 * dt, ride.drift > 0.3 || kickoff ? 1.25 : 1, dry_());
  if (free && mode === 'ride' && !ride.air && ride.speed > 14 && land.loose(here.x, here.z)) {
    if (land.sea(here.x, here.z)) { const v = velocity().multiplyScalar(0.35); for (const s of [1, -1]) spray(rearSpot(0.1), v.clone().add(V(Math.cos(here.yaw) * 9 * s, 4 + ride.speed * 0.09, -Math.sin(here.yaw) * 9 * s)), ride.speed * 0.55 * dt); }
    else puff(rearSpot(), velocity().multiplyScalar(0.12), ride.speed * 0.11 * dt);
  }
  mark(sliding > (lastMark ? 0.05 : 0.2) && !ride.air && (abroad.on || dry_())); // rubber stays on tarmac, not on grass or water
  // Soft shadows: under the frame, fading as the front climbs, and under the rear tyre.
  underBike.visible = underWheel.visible = mode !== 'crash';
  if (underBike.visible) {
    const at = d + reach() * Math.cos(heading), side = x + reach() * Math.sin(heading), spot = ground(at, side, under), high = clamp((ride.height - spot.h - UP + 0.04) / 6, 0, 1);
    frame(at, side, spot.h * UNITS + 0.06, -heading, underWheel.matrix).multiply(tmp.makeRotationX(Math.atan(spot.k)));
    underBike.matrix.copy(underWheel.matrix).multiply(tmp.makeTranslation(0, 0, -span() / 2 * Math.max(0.2, Math.cos(ride.rel))));
    underBike.material.opacity = 0.6 * (1 - 0.6 * clamp(ride.rel, 0, 1)) * (1 - high);
    underWheel.material.opacity = 0.9 * (1 - Math.min(1, high * 5));
  }
}

// On dirt it is dust that comes up, not smoke.
const dry_ = () => !(free && land.loose(here.x, here.z));

// ---------------------------------------------------------------- off the bike
// mode 'foot': he walks (foot.js), the bike stands where he left it, `here` is where he is. rooms.js builds the shop he is near, locals.js does the talking.
const rooms = new Rooms({ phone: PHONE, exhibit: i => { const b = wheelOut([2, 5, 0, 4, 1, 3][i % 6]).root.clone(); b.visible = true; b.userData.up = PHYSICS.wheelRadius * UNITS; return b; } });
const walls = new Ground(rooms), walker = new Walker(walls);
scene.add(rooms.group);
const footShadow = groundShadow(1.7, 1.7, 0.6), prop = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.75, 8), new THREE.MeshStandardMaterial({ color: '#22252a', roughness: 0.4, metalness: 0.8 })); // the bike's side stand
footShadow.matrixAutoUpdate = prop.matrixAutoUpdate = footShadow.visible = prop.visible = false;
scene.add(footShadow, prop);
name(people.folk);
let leaving = 0, park = null, hop = null, fallen = null, rising = null, seatOf = null, near = null, looked = 0, upstairs = null, glideFrom = null, coached = 0, sore = 0, dropAt = 0;
const go = { x: 0, y: 0, run: false, jump: false }, padWas = [], spot2 = {};
const talk = new Talk($, {
  pay(n, who) { save.cash += n; earn(40); store(); kaching(0.8); toast(`${who} gave you $${n}`, 'good', 2600); },
  buy(n) { if (save.cash < n) return false; save.cash -= n; store(); kaching(0.5); return true; },
  said(text) { toast(text, 'good', 2600); },
  did() { chime([659, 988]); },
  got(does, what) {
    what = what[0].toUpperCase() + what.slice(1);
    if (does === 'boost') { flow = 1; toast(`${what}: nitro is full`, 'good', 2200); }
    else if (does === 'repair') { save.fender = 100; bike.fender.visible = true; store(); toast('The bike is fixed', 'good', 2200); }
    else if (does === 'rider') { talk.end(); tab = 2; pause(true); trail = ['pause']; show('garage'); tab = 2; drawPage(); }
    else if (does === 'play') { const n = 1200 + Math.floor(Math.random() ** 2 * 60000), best = n > (save.stats.arcade || 0); top('arcade', n); store(); chime(best ? [523, 659, 784, 1047, 1319] : [523, 392, 330]); toast(`${best ? 'Your best score' : 'You scored'}: ${n.toLocaleString('en-US')}`, 'good', 2600); }
    else if (does === 'roof') lift(true);
  },
});
const canLeave = () => mode === 'ride' && save.learned && !job && !game && !traffic.cop.siren && !ride.air && (abroad.on || !(free && land.sea(here.x, here.z)));
function getOff() {
  if (mode === 'foot') return getOn();
  if (DEMO) { if (canLeave()) { pause(true); trail = ['pause']; show('full'); } return; }
  if (!canLeave()) { if (mode === 'ride' && traffic.cop.siren) toast('Not with the police behind you', 'hot'); return; }
  leaving = leaving ? 0 : 4;
}
// Slows down by himself first, and gets off once he stands.
function pullUp(dt) {
  if (!leaving) return;
  if (!canLeave() && !ride.air || (leaving -= dt) <= 0 && ride.speed > 8) { leaving = 0; return; }
  Object.assign(input, { throttle: 0, brake: 1, steer: 0, weight: ride.rel > 0.15 ? -0.6 : 0 });
  if (ride.speed < 1.4 && ride.rel < 0.12 && !ride.air) {
    if (ground(d, x, under).h * UNITS > floor() + 0.3) { leaving = 0; return toast('Not on a ramp', 'hot'); }
    dismount();
  }
}
function dismount() {
  leaving = 0;
  save.cash += Math.floor(score.cash);
  score = newScore(); swerve = newSwerve(); tricks.forEach(k => { k.on = false; });
  if (!free) { // the highway runs through the open world: from here on he is in that
    const [px, pz] = spotAt(d, x), yaw = place(d).yaw - heading;
    free = true; world.open(true); setOpen(true); land.survey();
    Object.assign(here, { x: px, z: pz, yaw, bend: 0 }); Object.assign(safe, here);
    d = x = heading = 0; camX = 0;
  }
  ride = stand(); lean = 0; body = new Body();
  drawBike(1 / 60);
  const root = bike.root.matrix.clone();
  park = { x: here.x, z: here.z, yaw: here.yaw, root, low: floor() - root.elements[13] };
  const free_ = side => { const p = V(side, 0, -0.3).applyMatrix4(root), q = { x: p.x, z: p.z }; walls.clear(q, floor(), floor()); return Math.hypot(q.x - p.x, q.z - p.z) < 0.3; };
  const side = !free_(-2.5) && free_(2.5) ? 1 : -1;
  mode = 'foot'; hop = { t: 0, dir: 1, side };
  walker.stand(park.x, park.z, park.yaw, floor()); walker.tilt = 0.16; walker.hip = 2.7; walker.touched = 9;
  loosen = 0.12; upstairs = near = null; looked = 0;
  gang.send(); tape.clear(); lastMark = null; people.uniforms.berth.value = 0.34;
  changeOver();
  document.body.classList.add('onfoot');
  Object.assign(input, { throttle: 0, brake: 0, steer: 0, weight: 0 });
  if (!coached) { coached = 1; setTimeout(() => { if (mode === 'foot') toast(touching || padOn() ? abroad.on ? 'Have a look round. Your bike waits here' : 'Walk up to people to talk. Every shop is open' : `WASD to walk, Shift to run, drag to look${abroad.on ? '' : '. Every shop is open'}`, 'coach', 5200); }, 1200); }
}
const changeOver = () => { glideFrom = { p: camera.position.clone(), q: camera.quaternion.clone(), t: 0 }; };
function getOn() {
  if (mode !== 'foot' || hop || fallen || rising) return;
  talk.end();
  const far = Math.hypot(park.x - walker.x, park.z - walker.z);
  if (far > 9 || Math.abs(walker.y - floorOf(park)) > 4) return bring();
  const p = V(0, 0, 0).set(walker.x, 0, walker.z).applyMatrix4(toWorld.copy(park.root).invert()), side = p.x > 0 ? 1 : -1, to = V(side * 2.5, 0, -0.3).applyMatrix4(park.root);
  hop = { t: 1, dir: -1, side, wait: 1.6, to };
}
const floorOf = p => land.height(p.x, p.z);
// Too far to walk back: it is brought to him, if there is room for it where he is.
function bring() {
  const s = Math.sin(walker.yaw), c = Math.cos(walker.yaw), at = locate(walker.x, walker.z);
  if (rooms.inside || walker.y > land.height(walker.x, walker.z) + 2 || !abroad.on && at.x > EDGE + 1) return toast('Go back to the street to get your bike', 'hot', 2200);
  const to = [[4, 0], [3, 4], [3, -4], [7, 0], [6, 6], [6, -6], [-6, 0], [12, 0], [0, 8], [0, -8], [16, 5], [16, -5]].map(([f, r]) => [walker.x - s * f + c * r, walker.z - c * f - s * r]).find(q => land.roomy(...q));
  if (!to) return toast('No room for the bike here', 'hot');
  const old = { x: here.x, z: here.z, yaw: here.yaw };
  Object.assign(here, { x: to[0], z: to[1], yaw: walker.yaw });
  mode = 'ride'; ride = stand(); lean = 0; const keep = doll; doll = null; drawBike(1 / 60); doll = keep; mode = 'foot';
  Object.assign(park, { x: to[0], z: to[1], yaw: walker.yaw, root: bike.root.matrix.clone(), low: land.height(...to) - bike.root.matrix.elements[13] });
  Object.assign(here, old);
  whoosh(0.4, 500); toast('Here is your bike', 'good');
}
// Back in the saddle, at once.
function saddle() {
  if (mode !== 'foot') return;
  talk.end(); rooms.clear(); setFloor(null);
  if (fallen) loose.delete(doll);
  hop = fallen = rising = near = upstairs = null;
  mode = 'ride';
  Object.assign(here, { x: park.x, z: park.z, yaw: park.yaw, bend: 0 }); Object.assign(safe, here);
  ride = stand(); body = new Body(); lean = heading = 0; loosen = 0.1; spare = 0;
  camLift = floor(); camYaw = here.yaw; camX = x; crashRise = 6; seated = false;
  footShadow.visible = prop.visible = false; people.uniforms.berth.value = 1;
  rooms.update(0);
  changeOver();
  document.body.classList.remove('onfoot');
  gather(40);
}
function knocked(kick) {
  if (fallen || hop) return;
  talk.end();
  fallen = { t: 0 }; rising = null;
  setFloor((x, z, y) => walls.height(x, z, y + 1));
  doll.release(kick);
  thud(0.6, 200, 0.3); buzz([60, 30, 60]); shake = 0.6;
}
// A lift in a hotel, up to its roof and down again.
function lift(up) {
  const u = up ? rooms.unit : upstairs; if (!u || glideFrom?.dark) return;
  talk.end(); glideFrom = { dark: true }; $('fade').classList.add('on');
  setTimeout(() => {
    $('fade').classList.remove('on'); glideFrom = null;
    if (mode !== 'foot') return;
    if (up) { const r = roofSpot(u); walker.stand(r.x, r.z, u.face + Math.PI, r.y); upstairs = u; chime([880, 1175]); }
    else { const q = Rooms.world(u, u.w / 2 - 4.4, -28.5); if (rooms.unit !== u) furnish(u); walker.stand(q.x, q.z, u.face + Math.PI, KERB); walker.y = KERB + 0.02; upstairs = null; chime([1175, 880]); }
    walker.back = 6; walker.tilt = up ? 0.05 : 0.16; walker.high = walker.y; walker.reach = 1; doll = null;
  }, 480);
}
function furnish(u) {
  const who = keeper(u); u.man = who.man;
  rooms.build(u);
  name(rooms.people.folk, 40 + FRONTS.indexOf(u) * 3); rooms.people.folk[0].who = who;
}
const facing = (ax, az, bx, bz) => Math.atan2(ax - bx, az - bz); // which way to look from a to see b
function greet(f, crowd) {
  const o = crowd.where(f, spot2);
  walker.yaw = facing(walker.x, walker.z, o.x, o.z);
  talk.begin(f, crowd, facing(o.x, o.z, walker.x, walker.z)); talk.since = 0;
  count('talks');
}
// What is within reach: somebody to talk to, a stall, a lift.
function lookAround(dt) {
  if ((looked -= dt) > 0) return; looked = 0.12;
  const w = walker, fx = -Math.sin(w.yaw), fz = -Math.cos(w.yaw), y = w.y; let least = 1e9, best = null, person = null, close = 1e9;
  const see = (x, z, reach, make) => { const dx = x - w.x, dz = z - w.z, far = Math.hypot(dx, dz); if (far > reach) return; const s = far * (1.6 - (dx * fx + dz * fz) / (far || 1)); if (s < least) { least = s; best = make; } };
  for (const crowd of rooms.inside ? [rooms.people] : [people]) for (const f of crowd.folk) {
    if (Math.abs(f.spot[0] - w.x) > 24 || Math.abs(f.spot[2] - w.z) > 24 || Math.abs(f.spot[1] - y) > 3) continue;
    const o = crowd.where(f, spot2), far = Math.hypot(o.x - w.x, o.z - w.z);
    if (far < close) { close = far; person = f; }
    see(o.x, o.z, f.who.shop ? 9 : 6.6, () => ({ text: `Talk to ${f.who.name}`, go: () => greet(f, crowd) }));
  }
  if (close < 26) talk.near(person);
  if (close < 1.7 && w.speed > 4 && clock > sore) { sore = clock + 5; talk.ouch(person, 1); }
  if (rooms.inside && rooms.plan.lift) { const q = Rooms.world(rooms.unit, ...rooms.plan.lift); see(q.x, q.z, 4.5, () => ({ text: 'Elevator to the roof', go: () => lift(true) })); }
  if (upstairs) { const r = roofSpot(upstairs); see(r.x, r.z, 9, () => ({ text: 'Elevator down', go: () => lift(false) })); }
  else if (!rooms.inside) for (const k of KIOSKS) if (Math.abs(k.z - w.z) < 12) { const [what, cost, does] = GOODS[k.name], n = cost || 10; see(k.x - 5.4, k.z, 7, () => ({ text: `Buy ${what}  $${n}`, go: () => { const e = talk.errand; if (!talk.hooks.buy(n)) return toast('Not enough cash', 'hot'); if (e && !e.done && e.kind === 'fetch' && e.what === k.name) talk.finish(); else talk.hooks.got(does === 'roof' || does === 'rider' ? 'boost' : does, what); } })); }
  if (house?.at) house.reach(see);
  near = best && best();
}
function readFeet() {
  const on = (...c) => c.some(k => keys[k]) ? 1 : 0;
  let gx = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + touch.steer, gy = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp') + touch.weight, run = !!on('ShiftLeft', 'ShiftRight') || Math.hypot(touch.steer, touch.weight) > 0.95, jump = keys.Space && !go.held;
  go.held = !!keys.Space;
  if (touch.jump) { jump = true; touch.jump = 0; }
  const P = readPad(), dial = buttonOf(save.pad.map, 'radio');
  if (P.any) {
    gx += curve(P.axes[0], 0.14); gy += curve(P.axes[1], 0.14);
    const lx = curve(P.axes[2], 0.14), ly = curve(P.axes[3], 0.14), b = i => P.buttons[i] > 0.4, fresh = i => b(i) && !padWas[i];
    if (lx || ly) walker.drag(lx * 0.045, ly * 0.028);
    run ||= b(10) || b(5) || b(7);
    if (talk.on) { SAYS.forEach((k, i) => { if (fresh(k)) talk.pick(i); }); if (fresh(1)) talk.bye(true); }
    else { if (fresh(0)) jump = true; if (fresh(2)) near?.go(); if (fresh(3)) getOn(); if (fresh(dial)) dialOn(); }
    for (let i = 0; i < 32; i++) padWas[i] = b(i);
  }
  const most = Math.max(1, Math.hypot(gx, gy));
  Object.assign(go, { x: gx / most, y: gy / most, run, jump });
}
function onFoot(dt) {
  const w = walker;
  readFeet();
  if (hop) {
    if (hop.wait > 0) { // walks up to it first
      const way = facing(w.x, w.z, hop.to.x, hop.to.z) - w.turn, far = Math.hypot(hop.to.x - w.x, hop.to.z - w.z);
      hop.wait -= dt;
      if (far > 0.5) w.move(dt, { x: -Math.sin(way) * 0.8, y: -Math.cos(way) * 0.8 }); else hop.wait = 0;
      if (hop.wait <= 0) hop.wait = 0;
      w.x += (hop.to.x - w.x) * Math.min(1, dt * 4); w.z += (hop.to.z - w.z) * Math.min(1, dt * 4);
    } else {
      hop.t += hop.dir * dt / 0.95;
      w.yaw += wrapAngle(park.yaw - w.yaw) * Math.min(1, dt * 9); w.turn += wrapAngle(park.yaw - w.turn) * Math.min(1, dt * 3); w.speed = 0;
      const e = clamp(hop.t, 0, 1), p = tmpV.set(hop.side * 2.5 * e * e * (3 - 2 * e), 0, -0.3).applyMatrix4(park.root);
      w.x = p.x; w.z = p.z; w.y = floorOf(park);
      if (hop.dir > 0 && hop.t >= 1) { hop = null; w.stand(p.x, p.z, w.yaw, w.y); thud(0.15, 500, 0.1); }
      else if (hop?.dir < 0 && hop.t <= 0) return saddle();
    }
  } else if (fallen) {
    fallen.t += dt;
    const before = doll.hit; doll.step(dt); if (doll.hit > 9 && doll.hit > (before || 0)) thud(Math.min(0.5, doll.hit / 70), 220, 0.2);
    const p = doll.now.pelvis; w.x = p.x; w.z = p.z; w.y = Math.min(w.y, p.y);
    if (fallen.t > 2.3 || p.y < -20) {
      fallen = null; setFloor(null);
      const q = { x: w.x, z: w.z }, h = walls.height(w.x, w.z, Math.max(p.y, 0)); walls.clear(q, h, h); w.stand(q.x, q.z, w.yaw, h);
      rising = { t: 0, from: Object.fromEntries(Object.entries(doll.now).map(([k, v]) => [k, v.clone()])) };
    }
  } else if (rising) { if ((rising.t += dt / 1.1) >= 1) rising = null; }
  else if (talk.on) {
    talk.since += dt;
    if (talk.since > 0.5 && Math.hypot(go.x, go.y) > 0.5) talk.end();
    w.move(dt, { x: 0, y: 0 });
    const o = talk.on && talk.people.where(talk.f, spot2);
    if (o) { const to = facing(w.x, w.z, o.x, o.z); w.yaw += wrapAngle(to - w.yaw) * Math.min(1, dt * 8); if (w.touched > 1.5) { w.turn += wrapAngle(to + 0.55 - w.turn) * Math.min(1, dt * 3); w.tilt += (0.08 - w.tilt) * Math.min(1, dt * 3); } }
  } else {
    for (const e of w.move(dt, go)) {
      if (e === 'step') thud(0.1 + w.run * 0.12, w.y < -1 ? 300 : 520, 0.09);
      else if (e === 'land') { thud(clamp(w.hard / 50, 0.12, 0.6), 240, 0.2); if (w.hard > 16) { shake = 0.25; buzz(20); } }
      else if (e === 'jump' || e === 'climb') whoosh(0.18, 500);
      else if (e === 'fall') knocked(V(w.vx, -w.hard * 0.3, w.vz));
    }
    // Round the bike, not through it.
    const a = V(w.x, 0, w.z).applyMatrix4(toWorld.copy(park.root).invert()), nz = clamp(a.z, -4.4, 0.6), off = Math.hypot(a.x, a.z - nz);
    if (off < 1.25 && w.y < floorOf(park) + 2.5) { const p = V(a.x / (off || 1) * 1.25, 0, nz + (a.z - nz) / (off || 1) * 1.25).applyMatrix4(park.root); w.x = p.x; w.z = p.z; }
    footHit();
  }
  if (mode !== 'foot') return;
  Object.assign(here, { x: w.x, z: w.z, yaw: w.yaw });
  // The shop he is close to.
  const u = nearestUnit(w.x, w.z), far = u ? Math.hypot(u.x - w.x, u.z - w.z) : 1e9, q = rooms.unit && Rooms.local(rooms.unit, w.x, w.z, spot2);
  rooms.inside = !!q && w.y < 12 && q.z < 0.2 && q.z > -34 && Math.abs(q.x) < rooms.unit.w / 2;
  if (!rooms.inside && w.y < 9) { if (far < 30 && u !== rooms.unit && (!rooms.unit || Math.hypot(rooms.unit.x - w.x, rooms.unit.z - w.z) > far + 4)) furnish(u); else if (rooms.unit && Math.hypot(rooms.unit.x - w.x, rooms.unit.z - w.z) > 60) rooms.clear(); }
  rooms.update(dt, w.x, w.z, scene, camera.position);
  rooms.people?.update(dt, clock, { x: w.x, y: w.y, z: w.z, up: false });
  talk.update(dt, clock);
  if (!hop && !fallen && !talk.on) lookAround(dt); else near = null;
}
// Cars see him and stop, mostly. One that can't throws him over.
function footHit() {
  const w = walker;
  if (w.y > 7) return;
  for (const car of streets.cars) {
    if (!car.on || Math.hypot(car.fx - w.x, car.fz - w.z) > 20) continue;
    const p = streets.part(car, w.x, w.z, touch2);
    if (Math.abs(p.along) > car.len + 0.5 || Math.abs(p.across) > car.wide + 0.6 || w.y > car.tall - 0.3) continue;
    const into = (p.vx - w.vx) * p.x + (p.vz - w.vz) * p.z;
    if (into > 14) { car.hit = 4; return knocked(V(p.vx * 0.8, 13, p.vz * 0.8)); }
    w.x += p.x * 0.35; w.z += p.z * 0.35;
  }
  const at = locate(w.x, w.z); if (Math.abs(at.x) > EDGE) return;
  const yaw = road.place(at.d).yaw;
  for (const car of cars) {
    if (!car.on) continue;
    const ahead = gap(at.d, car.d), off = at.x - traffic.middle(car, -car.dir * ahead);
    if (Math.abs(ahead) > car.len + 0.5 || Math.abs(off) > car.wide + 0.6 || w.y > car.tall - 0.3) continue;
    if (car.v > 14) { car.hit = 4; const v = car.dir * car.v * 0.8; return knocked(V(-Math.sin(yaw) * v, 14, -Math.cos(yaw) * v)); }
    const s = Math.sign(off) * 0.4; w.x += Math.cos(yaw) * s; w.z -= Math.sin(yaw) * s;
  }
}
const OFFHAND = [{ open: 0.4, hang: 1 }, { open: 0.4, hang: 1 }], leant = new THREE.Matrix4();
function drawFoot(dt) {
  if (dt <= 0 && doll) return;
  const w = walker, t = hop && !(hop.wait > 0) ? clamp(hop.t, 0, 1) : 1;
  // The bike, over on its stand as soon as he is off it.
  const over = clamp((t - 0.35) / 0.5, 0, 1);
  leant.copy(park.root).multiply(tmp.makeTranslation(0, park.low, 0)).multiply(tmp2.makeRotationZ(0.15 * over * over * (3 - 2 * over))).multiply(tmp.makeTranslation(0, -park.low, 0));
  bike.root.matrix.copy(leant); bike.root.updateMatrixWorld(true);
  prop.visible = over > 0.5;
  prop.matrix.copy(leant).multiply(tmp.makeTranslation(-0.62, park.low + 0.92, -1.5)).multiply(tmp2.makeRotationZ(-0.42)); prop.matrixWorldNeedsUpdate = true;
  underWheel.visible = false; underBike.visible = true; underBike.material.opacity = 0.6;
  let want;
  if (fallen) { footShadow.visible = false; return rider.draw(legs.apart(doll.now, LIMP), 0, 0, 0, FLUNG); }
  w.hand = (w.hand || 0) + ((talk.on ? 0.55 * clamp(Math.sin(clock * 0.9) * 1.6, 0, 1) : 0) - (w.hand || 0)) * Math.min(1, dt * 4);
  if (t < 1 && seatOf) { want = swingOff(seatOf, t, hop.side, park.low); for (const k in want) want[k].applyMatrix4(park.root); }
  else want = w.joints(clock, dt);
  if (rising) { const e = rising.t * rising.t * (3 - 2 * rising.t); for (const k in want) want[k].lerpVectors(rising.from[k], want[k], e); }
  headAim.copy(want.head);
  doll ||= new Ragdoll(want);
  loosen += (0.1 + w.run * 0.08 - loosen) * Math.min(1, dt * 4);
  doll.ride(dt, want, view === EYES ? loosen * 0.4 : loosen, [1, 1], [1, 1]);
  const o = talk.on && talk.people.where(talk.f, spot2), bent = clamp(w.run + w.hand + (w.air ? 0.5 : 0), 0, 1);
  for (const h of OFFHAND) { h.hang = 1 - bent * 0.75; h.open = 0.4 - w.run * 0.3; }
  const idle = clamp(w.idle / 4 - 0.5, 0, 1);
  rider.draw(legs.apart(doll.now, [0.5, 0.5]), -0.04 - w.run * 0.05, (o ? 0 : Math.sin(clock * 0.37) * Math.sin(clock * 0.23) * 0.5 * idle), 0, OFFHAND, o ? { to: V(o.x - w.x, 0, o.z - w.z).normalize(), w: 0.8 } : null);
  const h = walls.height(w.x, w.z, w.y);
  footShadow.visible = true; footShadow.matrix.makeTranslation(doll.now.pelvis.x, h + 0.05, doll.now.pelvis.z); footShadow.material.opacity = 0.6 * clamp(1 - (w.y - h) / 5, 0, 1); footShadow.matrixWorldNeedsUpdate = true;
}
// From how he left the bike, or got on it, to where the camera is now, in one sweep.
function sweep(dt) {
  if (!glideFrom?.p) return;
  if ((glideFrom.t += dt / 0.9) >= 1) { glideFrom = null; return; }
  const t = glideFrom.t, e = 1 - t * t * (3 - 2 * t);
  camera.position.lerp(glideFrom.p, e); camera.quaternion.slerp(glideFrom.q, e);
}

// ---------------------------------------------------------------- camera
const VIEWS = [
  { from: [0.5, 4.5, 9.9], to: [0, 3.2, -7] },
  { from: [3.4, 1.5, 8.5], to: [-0.4, 3.9, -3] },
  { from: [13.5, 2.8, -2.6], to: [0, 2.7, -1.8] },
];
const SHOW = { from: [4.1, 3.1, 7.4], to: [-0.6, 3.6, -4.5] }; // drops in closer while he is doing a trick
const LOW = { from: [2.9, 1.45, 5.7], to: [0.55, 2.35, -1.6] }; // down beside the hand he is dragging, on that side
const SIDE = { from: [10.5, 1.2, 9.5], to: [0, 4.6, -2.2] }; // swings round to show off a big jump
const BURN = { from: [4.4, 2.7, 8.6], to: [-0.2, 2.5, -2.2] }; // off to the side of a burnout, where the smoke shows
const EYES = VIEWS.length, NAMES = ['Behind', 'Low', 'Side', 'First person'];
let view = clamp(save.view | 0, 0, EYES), outside = view < EYES ? view : 0; // the last view from outside, to go back to
function look(to = view === EYES ? outside : EYES) {
  if (to < EYES) outside = to;
  view = save.view = to;
  store();
  $('eyes').setAttribute('aria-pressed', view === EYES);
  follow();
}
// First person: the camera rides where his eyes are. He looks where he is going, so the horizon
// stays put through a wheelie, but a flip takes the view right round with it.
const seat = V(0, 4, -1.8), spot = V(0, 0, 0), headAim = V(0, 0, 0), turnBy = new THREE.Quaternion();
let level = 0, glance = 0, bank = 0, seated = false;
function placeEyes(dt, narrow) {
  // Mostly where he means to hold his head, so a hard knock jolts the view without throwing it.
  spot.copy(doll.now.head).lerp(headAim, 0.68).applyMatrix4(toWorld.copy(bike.root.matrixWorld).invert());
  if (seated) seat.lerp(spot, Math.min(1, dt * 16)); else { seat.copy(spot); level = ride.rel; glance = heading; bank = ride.lean; }
  seated = true;
  const flying = ride.air > 0.1;
  if (!flying) level += (Math.min(ride.rel * (ride.rel < 0 ? 0.45 : 0.96), 0.95) - level) * Math.min(1, dt * 9); // his neck makes up for the bike's angle
  else if (calm) level = ride.pitch;
  glance += wrapAngle((Math.abs(heading) > 0.6 ? heading : heading * 0.75) - glance) * Math.min(1, dt * 7);
  bank += (ride.lean * (calm ? 0 : 0.42) - bank) * Math.min(1, dt * 7);
  const pitch = ride.pitch - level - 0.16 - 0.27 * clamp(1 - level / 0.6, 0, 1) - (flying ? 0 : ride.slope * 0.35);
  frame(d, x, 0, -glance - (calm ? 0 : ride.turn), tmp);
  camera.quaternion.setFromRotationMatrix(tmp).multiply(turnBy.setFromAxisAngle(V(0, 0, 1), -bank)).multiply(turnBy.setFromAxisAngle(V(1, 0, 0), pitch));
  camera.position.copy(seat).applyMatrix4(bike.root.matrixWorld).add(V(0, 0.22, -0.12 + 0.3 * clamp(1 - level / 0.6, 0, 1)).applyQuaternion(camera.quaternion));
  if (shake > 0.01 && !calm) camera.position.y += Math.sin(clock * 93) * shake * 0.07;
  shake *= Math.exp(-6 * dt);
  kick *= Math.exp(-4 * dt);
  camera.near = 0.14;
  camera.fov = 74 + narrow * 16 + (calm ? 0 : ride.speed * 0.1 + kick * 6 + rush * 9);
  camera.updateProjectionMatrix();
}
let smoky = 0, camLoose = 3.4;
let camYaw = 0, camHeading = 0, camX = x, camUp = 0, crashRise = 5, camLift = 0, cine = 0, close = 0, beside = 0, roll = 0, push = 0, clear = 1;
const eye = V(0, 0, 0), aim = V(0, 0, 0), hit2 = {}; let tight = 1;
// For a photo: round him, wherever the finger has taken it, never under the ground.
function lensRound() {
  const p = bike.root.matrixWorld.elements, mid = mode === 'foot' ? V(walker.x, walker.y + 3.2, walker.z) : V(0, 2.6, -2).applyMatrix4(bike.root.matrixWorld), { turn, tilt } = orbit, far = orbit.far * (1 + clamp(1 - camera.aspect, 0, 0.6) * 1.1);
  eye.set(mid.x + Math.sin(turn) * Math.cos(tilt) * far, mid.y + Math.sin(tilt) * far, mid.z + Math.cos(turn) * Math.cos(tilt) * far);
  eye.y = Math.max(eye.y, (free ? land.height(eye.x, eye.z) : 0) + 0.5, p[13] - far);
  rider.showHead(true);
  camera.near = 0.3; camera.fov = 50;
  orbit.away = eye.distanceTo(mid);
  camera.position.copy(eye); camera.up.set(0, 1, 0); camera.lookAt(mid);
  camera.updateProjectionMatrix();
}
// The right stick looks round him while he rides.
let sight = 0, sightUp = 0;
const SKYWARD = V(0, 1, 0);
function glances(dt) {
  const [, , rx, ry] = padOn() && !paused ? readPad().axes : [0, 0, 0, 0], e = Math.min(1, dt * 7);
  sight += (curve(rx, 0.16) * 1.9 - sight) * e; sightUp += (curve(ry, 0.16) - sightUp) * e;
  if (Math.abs(sight) < 0.002) sight = 0; if (Math.abs(sightUp) < 0.002) sightUp = 0;
}
function placeCamera(dt) {
  if (tape.on) return;
  glances(dt);
  if (orbit) return lensRound();
  const narrow = clamp(1.25 - camera.aspect, 0, 0.75);
  if (mode === 'foot') {
    const eyes = view === EYES && !fallen;
    rider.showHead(!eyes);
    walker.camera(camera, dt, { eyes, narrow, head: fallen ? doll.now.pelvis.clone().setY(doll.now.pelvis.y + 2) : headAim, calm, clock, talk: talk.on });
    if (shake > 0.01 && !calm) camera.position.y += Math.sin(clock * 93) * shake * 0.2;
    shake *= Math.exp(-6 * dt); cine = 0;
    return sweep(dt);
  }
  const inside = view === EYES && mode === 'ride'; // a crash is watched from outside
  rider.showHead(!inside);
  if (inside) { camX = x; camHeading = heading * 0.4; camYaw = here.yaw; roll = cine = close = 0; crashRise = 6; placeEyes(dt, narrow); if (sight || sightUp) { camera.rotateOnWorldAxis(SKYWARD, -sight); camera.rotateX(-sightUp * 0.5); } return; }
  seated = false;
  camera.near = 0.3;
  {
    smoky += ((mode === 'ride' && ride.burn > 0.4 && view < 2 ? 1 : 0) - smoky) * Math.min(1, dt * 2.4);
    camLoose += ((ride.burn > 0.3 ? 0.12 : 3.4) - camLoose) * Math.min(1, dt * (ride.burn > 0.3 ? 8 : 1.6)); // in a donut the bike goes round, not the world
    if (free) { camYaw += wrapAngle(here.yaw - camYaw) * Math.min(1, dt * camLoose);  camHeading = wrapAngle(here.yaw - camYaw); }
    else camHeading += ((ride.burn > 0.3 || Math.abs(heading) > 0.6 ? 0 : heading * 0.4) - camHeading) * Math.min(1, dt * 4);
    camX += (x - camX) * Math.min(1, dt * (9 + narrow * 26)); // a tall screen has no room to lag
    roll += ((mode === 'ride' && !calm ? -ride.lean * 0.1 : 0) - roll) * Math.min(1, dt * 5);
    push += (input.throttle * (ride.air ? 0 : 1) - push) * Math.min(1, dt * 3);
    kick *= Math.exp(-4 * dt);
    close += ((mode === 'ride' && !(view % EYES) && !ride.air && tricks.some(k => k.on && k.t > 0.15) ? 1 : 0) - close) * Math.min(1, dt * 2.6);
    const hanging = tricks[DRAG];
    beside += ((mode === 'ride' && view < 2 && !ride.air && hanging.on && hanging.t > 0.1 ? hanging.side : 0) - beside) * Math.min(1, dt * 3);
    camUp += ((ride.air ? 0 : ride.rel) - camUp) * Math.min(1, dt * 3);
    if (mode === 'ride') {
      camLift += (Math.max(free ? -3 : 0, ride.height - UP + (ride.air ? ride.rise / 9 : 0)) * UNITS - camLift) * Math.min(1, dt * 9);
      cine += ((ride.air > 0.1 && ride.air + ride.left > 1.3 && ride.left > 0.8 && !calm && view < 2 ? 1 : 0) - cine) * Math.min(1, dt * 3.2);
    } else cine *= Math.exp(-3 * dt);
    const base = VIEWS[view] || VIEWS[0], mix = (a, b, w) => a.map((n, i) => n + (b[i] - n) * w), drag = Math.abs(beside), over = ([x, ...rest]) => [x * Math.sign(beside), ...rest];
    const v = { from: mix(mix(mix(mix(base.from, SHOW.from, close * (1 - drag)), over(LOW.from), drag), BURN.from, smoky), SIDE.from, cine), to: mix(mix(mix(mix(base.to, SHOW.to, close * (1 - drag)), over(LOW.to), drag), BURN.to, smoky), SIDE.to, cine) };
    // Tucks in behind him when a ramp he is passing would block the view.
    const at = camX + v.from[0], blocked = !free && ramps.some(r => Math.abs(at - r.x) < 5.5 && Math.abs(x - r.x) > 4 && gap(d - 14, r.d) < 26 && gap(d - 14, r.d) > -r.kind.whole * 3 - 4);
    clear += ((blocked ? 0 : 1) - clear) * Math.min(1, dt * (blocked ? 7 : 2));
    v.from[0] *= clear;
    if (mode === 'ride') crashRise = v.from[1] + camLift;
    frame(d, camX, 0, -camHeading, tmp);
    const pull = 1 + narrow * 0.32;
    eye.set(v.from[0] * pull, v.from[1] - (view % EYES ? 0 : camUp * 0.9), v.from[2] * pull).applyMatrix4(tmp);
    aim.set(...v.to).applyMatrix4(tmp);
    if (mode === 'ride') {
      const behind = free ? Math.max(land.height(eye.x, eye.z), land.rampAt(eye.x, eye.z, under) ? under.h * UNITS : 0) : ground(d - v.from[2] * pull, camX + v.from[0], under).h * UNITS;
      // From the side: looking up at him off the lip, then from above as he climbs, so the road is far below him.
      const over = clamp((camLift - 24) / 36, 0, 1);
      eye.y = Math.max(eye.y + camLift + cine * (over * 11 - Math.min(3, camLift * 0.12)), behind + 1.6);
      aim.y += camLift - cine * over * 1.6;
    }
    if (mode === 'crash') { // chase the tumbling rider
      const away = doll.now.pelvis.clone().sub(axle()).setY(0);
      eye.add(away);
      crashRise += (9.5 - crashRise) * Math.min(1, dt * 9); // high enough to clear a van
      eye.y = crashRise;
      aim.copy(doll.now.pelvis);
      aim.y = Math.max(2, aim.y);
      eye.y = Math.max(eye.y, aim.y + 4);
    }
    camera.fov = 57 + narrow * 16 + (calm ? 0 : ride.speed * 0.14 + push * 2.5 + kick * 7 + rush * 11);
  }
  if ((sight || sightUp) && mode === 'ride') {
    const p = bike.root.matrixWorld.elements, s = Math.sin(-sight), c = Math.cos(-sight);
    for (const v of [eye, aim]) { const ax = v.x - p[12], az = v.z - p[14]; v.x = p[12] + ax * c + az * s; v.z = p[14] - ax * s + az * c; }
    eye.y = Math.max(eye.y + sightUp * 5, (free ? land.height(eye.x, eye.z) : 0) + 0.9);
  }
  if (abroad.on && mode === 'ride') { // never on the other side of a wall
    const p = bike.root.matrixWorld.elements; let far = 1; for (let k = 0.25; k <= 1.01; k += 0.15) if (abroad.globe.wall(p[12] + (eye.x - p[12]) * k, p[14] + (eye.z - p[14]) * k, 1.2, eye.y, hit2)) { far = Math.max(0.2, k - 0.15); break; }
    tight += (far - tight) * Math.min(1, dt * (far < tight ? 14 : 2.5)); if (tight < 0.99) { eye.x = p[12] + (eye.x - p[12]) * tight; eye.z = p[14] + (eye.z - p[14]) * tight; eye.y += (1 - tight) * 1.6; }
  }
  camera.position.copy(eye);
  if (shake > 0.01 && !calm) camera.position.add(V(Math.sin(clock * 71), Math.sin(clock * 93), Math.sin(clock * 57)).multiplyScalar(shake * 0.35));
  shake *= Math.exp(-6 * dt);
  camera.lookAt(aim);
  camera.rotateZ(roll);
  if (!calm && mode === 'ride') { // somebody is filming this, from something that is moving: the picture drifts a little, and trembles with speed and rough ground
    const t = clock, fast = clamp(ride.speed / 110, 0, 1), drift = 0.0016 + 0.0016 * fast, buzz_ = (0.0003 + 0.0011 * fast * fast) * (ride.air ? 0.3 : 1);
    camera.rotateX((Math.sin(t * 1.13) + 0.6 * Math.sin(t * 2.71 + 1)) * drift + (Math.sin(t * 41) + Math.sin(t * 67.3 + 2)) * buzz_);
    camera.rotateY((Math.sin(t * 0.87 + 2) + 0.6 * Math.sin(t * 2.23)) * drift + Math.sin(t * 53.7) * buzz_ * 0.6);
    camera.rotateZ((Math.sin(t * 0.71) + 0.5 * Math.sin(t * 1.9 + 4)) * drift * 1.5);
  }
  camera.updateProjectionMatrix();
  sweep(dt);
}

// ---------------------------------------------------------------- on-screen display
let toastTimer, toastUp = false;
function toast(text, tone, time = 1700) {
  const t = $('toast');
  t.textContent = text;
  t.className = `show ${tone}`;
  clearTimeout(toastTimer);
  toastUp = true;
  toastTimer = setTimeout(() => { t.className = ''; toastUp = false; }, time);
}
// ---- The radio
let airTimer;
function tuneTo(id) { // null is off
  if (id && save.muted) mute();
  save.music = !!id;
  if (id) tuneIn(save.radio = id); else setMusic(false);
  store();
  if (page) drawPage();
}
function dialOn() { // the next station, while riding
  tuneTo(after(save.radio, save.music && !save.muted));
  const s = stationOf(save.radio), sign = $('onair');
  sign.firstElementChild.textContent = save.music ? s.name : 'Radio off'; sign.lastElementChild.textContent = save.music ? s.kind : '';
  sign.classList.add('on');
  clearTimeout(airTimer); airTimer = setTimeout(() => sign.classList.remove('on'), 2600);
  click(0.4);
}
const unhtml = text => text.replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`);
function drawRadio() {
  const s = stationOf(save.radio), on = save.music && !save.muted, now = on && onNow();
  $('tuned').textContent = on ? `${s.name}, ${s.id === 'mine' ? 'your own songs' : s.kind}` : 'Off';
  if (page !== 'radio') return;
  $('onnow').textContent = now ? now[0] : on ? 'Tuning in...' : 'Radio off'; $('song').lastElementChild.textContent = on ? 'Next' : 'On'; $('onby').textContent = now ? now[1] || s.name : on ? s.name : 'Tap to turn it on';
  const row = (id, name, kind, lit) => `<button class="row" data-station="${id}" aria-pressed="${lit}"><b>${name}<small>${kind}</small></b></button>`;
  const had = document.activeElement?.dataset?.station;
  $('dial').innerHTML = STATIONS.map(t => row(t.id, t.name, unhtml(t.id === 'mine' ? songs.length ? `${songs.length} ${songs.length === 1 ? 'song' : 'songs'}` : 'Add your own songs' : t.kind), on && t === s)).join('') + row('off', 'Off', 'Only the ride', !on);
  $('tapes').innerHTML = songs.map(t => `<button class="row" data-drop="${t.id}" aria-label="Remove ${unhtml(t.title)}"><b>${unhtml(t.title)}</b><span>Remove</span></button>`).join('');
  $('tapes').hidden = !songs.length;
  if (had) $('dial').querySelector(`[data-station=${had}]`)?.focus({ preventScroll: true });
}
onTrack(() => { if (page === 'radio') drawRadio(); });
$('dialup').addEventListener('click', dialOn); $('hopper').addEventListener('pointerdown', e => { e.preventDefault(); if (mode === 'ride' && !paused) stick.hop(); }); $('robot').addEventListener('click', e => { switchAuto(); e.currentTarget.blur(); });
$('songfile').addEventListener('change', async e => {
  const files = [...e.target.files]; e.target.value = '';
  if (!files.length) return;
  startAudio(); $('songsaid').textContent = 'Adding...'; $('addsong').disabled = true;
  const before = songs.length, said = await addSongs(files, playable);
  $('songsaid').textContent = said; $('addsong').disabled = false;
  if (songs.length > before) tuneTo('mine'); else drawRadio();
});
// The last move, under the combo.
const restart = (e, name) => { e.classList.remove(name); void e.offsetWidth; e.classList.add(name); };
function label(text, worth) {
  $('move').textContent = worth ? `${text}  +$${worth}` : text;
  if (worth) { restart($('move'), 'pop'); restart($('times'), 'pop'); }
}
// First ride: one instruction at a time, moving on when the player has done it.
let lesson = 0;
const B = id => called(buttonOf(save.pad.map, id)); // what that button is called on his controller
const told_ = l => padOn() ? l.pad() : l[touching ? 'touch' : 'keys'];
const LESSONS = [
  { touch: 'Hold Gas', keys: 'Hold W for gas', pad: () => `Hold ${B('gas')} for gas`, done: () => ride.speed > 22 },
  { touch: 'Pull the stick back to lift the front', keys: 'Hold Space too, to lift the front', pad: () => 'Pull the left stick back to lift the front', done: () => ride.pitch > 0.6 },
  { touch: 'Stay in the white zone: Gas lifts it, letting go of Gas drops it', keys: 'Let go of Space and stay in the white zone: W lifts it, letting go of W drops it', pad: () => `Stay in the white zone: ${B('gas')} lifts it, letting go drops it`, done: () => score.time > 3 },
  { touch: 'Slide your thumb from Gas up to Knees', keys: 'Hold J for a trick', pad: () => `Hold ${B('t0')} for a trick`, done: () => save.tricked },
  { touch: 'Stick forward to set it down and get paid', keys: 'Hold Shift to set it down and get paid', pad: () => 'Stick forward to set it down and get paid', done: () => save.best > 0 },
];
function teach() {
  if (mode !== 'ride') return;
  if (save.learned) { // then, until the first flip, a word before each ramp
    const t = $('toast'), soon = !save.flipped && (ride.air ? ride.left > 0.9 : free ? land.ahead(here.x, here.z, here.yaw, next, 190) : ramps.some(r => { const a = gap(d, r.d); return a > -r.kind.whole * 3 && a < 190 && Math.abs(x - r.x) < 9; }));
    if (!save.gas && score.time > 3) { save.gas = true; store(); } // whoever learned to ride before the gas worked the wheelie is told that once
    if (toastUp) return;
    if (soon) t.textContent = touching || padOn() ? 'Ramp! Pull the stick back to flip, let go to land it' : 'Ramp! Hold Space to backflip, let go to land it';
    else if (!save.gas && !ride.air && up(ride, score)) t.textContent = told_(LESSONS[2]);
    else { if (t.className) t.className = ''; return; }
    t.className = 'show coach';
    return;
  }
  if (LESSONS[lesson].done()) {
    if (++lesson === LESSONS.length) { save.learned = save.gas = true; store(); fillTraffic(); setTimeout(() => toast('Mix tricks, swerves and ramps for bigger combos. Watch for traffic', 'good', 3200), 1800); return; }
  }
  if (toastUp) return;
  const t = $('toast'), text = told_(LESSONS[lesson]);
  if (t.textContent !== text) t.textContent = text;
  t.className = 'show coach';
}
// The balance bar: front wheel down at the left, on your back at the right.
// The white zone is where it balances, and that comes down as he speeds up.
const along = a => clamp(a / PHYSICS.loopAngle, 0, 1) * 100;
let sweet = 0, zone = '';
$('danger').style.left = `${along(FENDER.scrapeAngle)}%`;
const texts = {};
const write = (id, text) => { if (texts[id] !== text) $(id).textContent = texts[id] = text; }; // touching the page costs time
let shownAir = null;
// The nearest friend, and how far off they are. A tap goes there.
function drawMate() {
  let f = null, near = Infinity;
  for (const o of gang.friends) if (o.on && o.free === free) { const far = away({ free, d, px: here.x, pz: here.z }, o); if (far < near) { near = far; f = o; } }
  const show = !!f && near > 60, pill = $('mate');
  if (pill.classList.contains('on') !== show) pill.classList.toggle('on', show);
  if (!show) return;
  if (pill.dataset.peer !== f.peer || pill.firstElementChild.textContent !== f.card.name) { pill.dataset.peer = f.peer; pill.firstElementChild.textContent = f.card.name; }
  const feet = near / UNITS * 3.281, far = feet < 1000 ? `${Math.round(feet / 10) * 10} ft` : `${(feet / 5280).toFixed(1)} mi`;
  if (pill.lastElementChild.textContent !== far) pill.lastElementChild.textContent = far;
}
function draw() {
  { const can = power('rewind') && (mode === 'ride' || mode === 'crash'), b = $('rewind'); if (b.hidden === can) b.hidden = !can; if (can) { const n = Math.round(charge * 40) / 40; if (texts.charge !== n) b.style.setProperty('--full', texts.charge = n); b.classList.toggle('now', mode === 'crash'); b.classList.toggle('on', !!rewind.on); } }
  document.body.classList.toggle('learned', !!save.learned);
  drawGoal();
  { const b = $('hopper'), off = mode !== 'ride' || !save.learned; if (b.hidden !== off) b.hidden = off; }
  { const b = $('robot'), off = !hasAuto() || mode !== 'ride', on = String(autoOn()); if (b.hidden !== off) b.hidden = off; if (b.getAttribute('aria-pressed') !== on) b.setAttribute('aria-pressed', on); }
  { const off = !canLeave(); if ($('hop').hidden !== off) $('hop').hidden = off; if (mode === 'foot') { const act = !!near && !talk.on; $('act').hidden = !act; if (act) write('do', near.text); const by = Math.hypot(park.x - walker.x, park.z - walker.z) < 9; write('mount', by ? 'Ride' : 'Get bike'); } }
  if (recording()) write('tape', `0:${String(Math.floor(recording())).padStart(2, '0')}`);
  drawMate();
  write('cash', `$${save.cash.toLocaleString('en-US')}`);
  { const c = traffic.cop, on = c.siren && mode !== 'menu'; write('cops', on ? `Police ${Math.max(0, Math.round(Math.hypot(gap(onRoad().d, c.d), onRoad().x - c.x) / UNITS - 3))} m` : ''); }
  write('speed', `${mph(mode === 'ride' ? shown : ride.speed)}`); write('per', per());
  write('fender', save.fender >= 40 ? '' : save.fender ? `Fender ${save.fender}%` : 'No fender');
  const angle = ride.rel * 180 / Math.PI, flying = mode === 'ride' && ride.air > 0.35, m = multiplier(score);
  $('run').classList.toggle('show', score.active);
  $('bar').classList.toggle('show', mode === 'ride' && !flying && (angle > 6 || !save.learned));
  $('needle').style.left = `${along(angle).toFixed(1)}%`;
  if (!ride.air) sweet += (ride.balance * 180 / Math.PI - sweet) * (sweet ? 0.1 : 1);
  const at = `${along(sweet - 9).toFixed(1)}%`;
  if (at !== zone) { $('sweet').style.left = zone = at; $('sweet').style.width = `${along(18)}%`; }
  $('bar').classList.toggle('good', Math.abs(angle - sweet) < 9);
  if (score.active) {
    write('earn', `$${Math.floor(score.cash).toLocaleString('en-US')}`);
    write('times', `x${m}`);
    write('time', score.time > 0.5 ? `${score.time.toFixed(1)}s` : '');
    $('run').style.setProperty('--left', 1 - clamp(score.down / COMBO.link, 0, 1));
  } else if (texts.move !== '') { $('move').textContent = ''; }
  const flips = Math.floor(Math.abs(ride.flip) / (Math.PI * 2) + 0.35), spins = Math.floor(Math.abs(ride.turned) / (Math.PI * 2) + 0.15);
  write('trick', flying ? [flips && `${flips > 1 ? flips + 'x ' : ''}${ride.flip < 0 ? 'Frontflip' : 'Backflip'}`, spins && spins * 360].filter(Boolean).join('  ') || `${ride.air.toFixed(1)}s  ${feet()} ft` : mode === 'ride' && ride.burn > 0.4 && act.burn > 0.2 ? ride.heat >= 1 ? 'Tire about to pop!' : `Tire heat ${Math.round(ride.heat * 100)}%` : act.nose > 0.45 ? `Stoppie ${act.nose.toFixed(1)}s` : act.drift > 0.45 ? `Drift ${act.drift.toFixed(1)}s` : kickoff > 0.3 ? 'Hot launch' : mode === 'ride' && rush > 0.55 ? nitro > 0.4 ? 'Nitro' : 'Boost' : '');
  { const n = Math.round(flow * 50) / 50; if (texts.flow !== n) $('wallet').style.setProperty('--flow', texts.flow = n), $('nitro').style.setProperty('--flow', n); }
  { const b = slowly() || !!touch.burn || ride.burn > 0.3; if (texts.blue !== b) { texts.blue = b; $('nitro').textContent = b ? 'Burnout' : 'Nitro'; $('nitro').classList.toggle('burn', b); } }
  if (shownAir !== flying) { shownAir = flying; PAGES[deck].forEach((n, i) => { $(`t${i}`).textContent = TRICKS[n][flying ? 'air' : 'ground'].short; }); }
}

// ---------------------------------------------------------------- menus
// One panel with pages: the title and pause pages, and the garage, settings and how to ride off either.
let page = 'title', ready = false, listening = false, trail = []; // trail: the pages to go back through
const dollars = n => `$${n.toLocaleString('en-US')}`, home = () => mode === 'menu' ? 'title' : 'pause';
function show(name) {
  page = name;
  if (!name || name === home()) trail = [];
  for (const p of document.querySelectorAll('.page')) p.hidden = p.id !== name;
  const list = document.body.classList;
  list.toggle('stopped', !!name && mode !== 'menu');
  list.toggle('snapping', name === 'photo' || name === 'replay');
  if (name === 'replay' && !tape.on) { tape.play(free); pauseAudio(false); updateAudio(0, 0, false, false, 0, 0, 0, BIKES[save.bike].whine); }
  else if (name !== 'replay' && tape.on) { movie?.end(); tape.stop(); filming = false; if (paused) pauseAudio(true); follow(); }
  if (name === 'radio') { startAudio(); updateAudio(0, 0, false, false, 0, 0, 0, BIKES[save.bike].whine); } // so he can listen while he chooses
  else if (listening && (paused || mode === 'menu') && name !== 'replay') pauseAudio(true);
  listening = name === 'radio';
  if (name === 'title' || name === 'pause') { phone.dawn(); setTimeout(() => page === name && phone.tell('menu'), 1500); }
  if (name !== 'gamepad' && asking) { asking = null; waitFor(null); }
  $('watch').hidden = tape.seconds < 2; $('bestclip').hidden = !tape.best || !canRecord(); if (tape.best) $('bestclip').querySelector('small').textContent = tape.best.name;
  orbit = name === 'photo' ? orbit || { turn: going() + 0.9, tilt: 0.12, far: 13 } : null;
  if (name === 'ryd') visit();
  if (name !== 'clip') $('footage').pause();
  if (name !== 'photo' && shade !== null) { shade = null; hour(job ? job.job.hour : save.time); follow(); }
  if (name === 'photo') $('snapped').textContent = '';
  list.toggle('shut', !name || name === 'title' || name === 'bye'); // no panel
  const stage_ = name === 'garage' || name === 'mytrick' || name === 'mywrap';
  if (stage_) tab = name === 'mytrick' ? 3 : 0;
  if (showroom !== stage_) {
    showroom = !showroom;
    list.toggle('studio', showroom);
    if (showroom) studio.open(clock); else { tryOn(null); studio.close(); follow(); drawBike(1e-3); }
  }
  native?.postMessage({ awake: !name });
  if (name) share();
  if (name) { drawPage(); $(name).scrollTop = 0; $(name).querySelector('.lit, button.back')?.focus({ preventScroll: true }); }
  aside();
}
const back = () => show(trail.pop() || home());
const SAYS = [0, 2, 3, 5]; // the buttons for his answers
const signs = () => { const on = padOn(); for (const [id, i, key] of [['act', 2, 'E'], ['ridebtn', 3, 'F']]) $(id).querySelector('kbd').textContent = on ? called(i) : key; $('picks').querySelectorAll('i').forEach((e, i) => { e.textContent = on ? called(SAYS[i]) : i + 1; }); if (page === 'gamepad') drawPad(); };
addEventListener('padswap', signs);
addEventListener('gamepadconnected', () => { if (page === 'gamepad') drawPad(); else if (mode !== 'menu' && !paused) toast('Controller connected', 'good'); });
addEventListener('gamepaddisconnected', () => { release(); if (page === 'gamepad') drawPad(); if (padOn() && mode !== 'menu' && !paused) pause(true); });
let asking = null; // what he is choosing a button for
function drawPad() {
  const has_ = readPad().any, had = document.activeElement?.id;
  $('padsaid').textContent = asking ? `Press a button for ${ACTIONS.find(a => a[0] === asking)[1].replace(/^Tap: horn.*/, 'horn and other tricks')}. ${called(9)} cancels.` : has_ ? 'Controller ready. Pick a line, then press the button you want.' : 'Connect a controller by Bluetooth or cable, then press any button on it.';
  $('binds').innerHTML = ACTIONS.map(([id, name]) => `<button class="row" id="bind-${id}" data-bind="${id}" aria-pressed="${asking === id}" ${has_ ? '' : 'disabled'}><b>${name}</b><span>${asking === id ? 'Press...' : B(id)}</span></button>`).join('');
  $('padflip').setAttribute('aria-checked', !!save.pad.flip); $('padshake').setAttribute('aria-checked', !save.pad.still);
  $('padreset').hidden = !Object.keys(save.pad.map || {}).length;
  if (had) $(had)?.focus({ preventScroll: true });
}
function bind(id) {
  asking = id; drawPad();
  waitFor(i => { asking = null; if (i !== null) { save.pad.map = assign(save.pad.map, id, i); store(); click(0.6); } drawPad(); });
}
padMenus({ page: () => page, map: () => save.pad.map, turn: (x, y, near) => { if (!orbit) return; orbit.turn -= x * 0.04; orbit.tilt = clamp(orbit.tilt + y * 0.025, -0.25, 1.4); orbit.far = clamp(orbit.far * (1 - near * 0.025), 5, 40); placeCamera(0); paint(); }, view: () => look((view + 1) % (EYES + 1)), eyes: () => look(),
  back: () => { if (page !== home()) back(); else if (page === 'pause') pause(false); },
  pause: () => { if (mode !== 'menu') pause(!paused); else if (page === 'title' && ready) begin(); } });
$('near_').addEventListener('click', e => { const r = $('near_').getBoundingClientRect(), p = tapped((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); if (p) { click(0.5); goNear(p.id); } });
if (desktop) { document.body.classList.add('desktop'); $('filled').hidden = false; $('filled').setAttribute('aria-checked', desktop.filled); desktop.onfill(on => $('filled').setAttribute('aria-checked', on)); }
// Keeps the light and its shadows on him.
const follow = dt => world.follow(mode === 'crash' ? doll.now.pelvis : axle(floor()), free ? here.yaw : road.place(d).yaw, free ? dt : undefined, view === 2 ? Math.PI / 2 + 0.09 : cine * 0.55); // seen from the side, it moves round behind him
// While a panel is open the frozen ride moves over into the space beside it.
function aside() {
  const w = innerWidth, h = innerHeight;
  if (paused && page && page !== 'photo' && page !== 'replay') tall ? camera.setViewOffset(w, h, 0, h * 0.24, w, h) : camera.setViewOffset(w, h, w * -0.19, 0, w, h);
  else camera.clearViewOffset();
  if (showroom) paint();
  else if (paused) { placeCamera(0); paint(); }
}
function drawPage() {
  if (page === 'maps') drawMaps(); else if (page === 'nearmap') drawNear();
  const n = save.stats;
  $('rydpill').hidden = $('ryds').hidden = !shop.open;
  { const n = wallet(save).have.toLocaleString('en-US'); for (const id of ['rydpill', 'ryds', 'ryds2']) $(id).querySelector('b').textContent = n; for (const id of ['rydpill', 'ryds']) $(id).setAttribute('aria-label', `${n} Ryder Tokens. Open the shop`); }
  if (page === 'ryd') {
    $('rydsaid').textContent = purse.said; $('rydtest').hidden = !TEST; $('rydreal').hidden = $('bycard').hidden = TEST; $('rydkey').textContent = save.rydkey || 'You get one when the shop answers'; $('parent').hidden = !purse.age;
    $('only').innerHTML = drawExclusive(save);
    $('packs').innerHTML = PACKS.map((p, i) => `<button class="pack" data-pack="${i}"><i class="stack s${i}">${coin}${coin}${coin}</i><b>${p.ryd.toLocaleString('en-US')}<small>${SHORT}</small></b><em>${extra(p) ? `${extra(p)}% extra` : '&nbsp;'}</em><span>$${p.usd}</span></button>`).join('');
    $('rydlog').innerHTML = wallet(save).log.slice(0, 6).map(({ what, ryd }) => `<li><b>${what}</b><span>${ryd > 0 ? '+' : ''}${ryd.toLocaleString('en-US')} ${SHORT}</span></li>`).join('');
  }
  $('menucash').textContent = $('money').textContent = $('money2').textContent = dollars(save.cash);
  { const n = levelOf(save.points), from = n && rankAt(n), to = rankAt(n + 1); $('rank').innerHTML = `<b>Level ${n}</b><span>${rank(n)}</span><i style="--done:${n < 30 ? ((save.points - from) / (to - from)).toFixed(3) : 1}"></i><small>${n < 30 ? `${Math.ceil(to - save.points).toLocaleString('en-US')} points to level ${n + 1}: ${dollars(100 * (n + 1))}` : 'As high as it goes'}</small>`; }
  $('numbers').innerHTML = [['Best wheelie', `${save.best.toFixed(1)}s`], ['Best payout', dollars(n.paid || 0)], ['Best combo', `x${n.mult || 1}`], ['Cash', dollars(save.cash)],
    ['Ridden', miles(n.far || 0)], ['On one wheel', miles(n.up || 0)], ['Top speed', `${mph(n.fast || 0)} ${per()}`], ['Best lap', save.lap ? clockOf(save.lap) : 'None'], ['Zones cleared', n.zones || 0], ['Rings', n.rings || 0], ['Called tricks', n.calls || 0], ['Slipstreams', n.wakes || 0], ['Gold cars', n.golds || 0], ['Longest air', `${(n.air || 0).toFixed(1)}s`], ['Highest jump', `${n.high || 0} ft`], ['Flips landed', n.flips || 0], ['360s landed', n.spins || 0], ['Police escaped', n.escapes || 0], ['Crashes', n.crashes || 0], ['Donuts', n.donuts || 0], ['Tires popped', n.pops || 0], ['Stoppies', n.stoppies || 0], ['Drifts', n.drifts || 0]].map(([k, v]) => `<li><b>${v}</b>${k}</li>`).join('');
  { const won = save.won || []; $('cups').innerHTML = `<h3>Trophies <small>${won.length} of ${TROPHIES.length}</small></h3>` + TROPHIES.map(t => { const has = won.includes(t.id), part = clamp(t.has(save) / t.need, 0, 1); return `<li class="${has ? 'won' : ''}" style="--done:${has ? 1 : part.toFixed(3)}"><svg aria-hidden="true"><use href="#i-cup"/></svg><div><b>${t.name}</b><small>${t.about}</small><i></i></div><span>${has ? 'Won' : dollars(t.cash)}</span></li>`; }).join(''); }
  $('prices').innerHTML = [['Wheelie', `$${COMBO.cashPerSecond} a second`], ['Holding a trick', `+$${COMBO.trickPerSecond} a second`], ['Swerve', `from $${COMBO.swerve + 2}`], ['Close pass', `$${COMBO.close}`], ['Inches away', `$${COMBO.inches}`], ['Over a car', `$${COMBO.jumpCar}`], ['360 spin', `$${COMBO.spin}`], ['Backflip', `$${COMBO.backflip}`], ['Frontflip', `$${COMBO.frontflip}`], ['Landing on one wheel', 'pays double'], ['Burnout', `$${COMBO.burnout}, then $${COMBO.showPerSecond} a second`], ['Donut', `from $${COMBO.donut}`], ['Popping the tire', `$${COMBO.pop}`], ['Hot launch', `from $${COMBO.launch}`], ['Stoppie', `$${COMBO.stoppie}, then $${COMBO.showPerSecond} a second`], ['Drift', `$${COMBO.drift}, then $${COMBO.showPerSecond} a second`]].map(([k, v]) => `<li><b>${k}</b><span>${v}</span></li>`).join('');
  $('stake').textContent = score.cash >= 1 ? `Loses ${dollars(Math.floor(score.cash))}` : '';
  drawPhone();
  if (page === 'garage') drawGarage($, save, tab, trying); else if (page === 'story') drawStory($, save); else if (page === 'missions') drawJobs($, save); else if (page === 'brief') drawBrief($, save, asked); else if (page === 'result') drawResult($, save, outcome); else if (page === 'games') drawGames(); else if (page === 'dyno') drawDyno(); else if (page === 'passport') { $('stamps').innerHTML = drawPassport(save); $('cityboard').innerHTML = drawCities(save); }
  maker?.draw(page); if (page === 'create' && !maker) making(); if (page === 'house') house ? house.draw() : homing();
  else if (page === 'over') drawOver();
  if (page === 'powers') $('switches').innerHTML = POWERS.map(p => `<button class="row switch" role="switch" data-power="${p.id}" aria-checked="${!DEMO && !!save.powers[p.id]}"><b>${p.name}<small>${p.about}</small></b>${DEMO ? '<svg aria-hidden="true"><use href="#i-lock"/></svg>' : '<em></em>'}</button>`).join('');
  $('onjob').hidden = !job && !game; $('story_').textContent = save.stars.s16 ? 'Done' : save.stars.s1 ? 'Carry on' : 'Start here';
  $('mute').setAttribute('aria-checked', !save.muted);
  $('music').setAttribute('aria-checked', save.music);
  drawRadio();
  if (page === 'gamepad') drawPad();
  $('season').lastElementChild.textContent = { auto: now_ ? now_.name : 'By date', off: 'Off' }[save.season_ || 'auto'] || SEASONS[save.season_].name;
  $('looks').lastElementChild.textContent = LOOKS[save.looks] || LOOKS.auto;
  $('grade').lastElementChild.textContent = GRADES[save.grade || 0][0]; $('shutter').lastElementChild.textContent = ['Off', 'Film', 'Strong'][save.shutter ?? 1];
  $('slowmo').setAttribute('aria-checked', save.slowmo);
  $('traffic').setAttribute('aria-checked', save.traffic);
  $('police').setAttribute('aria-checked', save.police);
  $('crew').setAttribute('aria-checked', save.crew);
  for (const [id, on] of [['ghosts', save.ghosts], ['kmh', save.kmh], ['lefty', save.lefty], ['tilt', save.tilt], ['clean', save.clean], ['lights', save.lights !== false], ['moving', save.moving]]) $(id).setAttribute('aria-checked', !!on);
  drawGift(); drawLab();
  $('help').setAttribute('aria-checked', save.help);
  $('hour').querySelector('span').textContent = HOURS[save.time][1];
  $('cam').lastElementChild.textContent = NAMES[view];
  drawSliders();
  drawFriends();
  draw();
}
// How he likes the screen.
function suit() {
  metric.on = !!save.kmh;
  document.body.classList.toggle('lefty', !!save.lefty);
  document.body.classList.toggle('clean', !!save.clean);
}
function drawGift() {
  const { n, open } = gift(save, stamp());
  $('present_').hidden = !open; $('version').hidden = open;
  $('week').innerHTML = GIFTS.map((cash, i) => { const got = open ? i < n : i < (n || GIFTS.length); return `<li class="${got ? 'got' : i === n && open ? 'now' : ''}"><small>Day ${i + 1}</small>${dollars(cash)}</li>`; }).join('');
  $('open_').hidden = !open; $('open_').querySelector('span').textContent = `Open ${dollars(GIFTS[n])}`;
  if (page === 'gift' && open) $('gifted').textContent = 'Come back every day. Miss one and it starts again';
}
let shade = null; // the light for a photo, if he has changed it
function drawLab() {
  for (const b of document.querySelectorAll('[data-film] b')) b.textContent = FILMS[film_];
  $('shade').querySelector('b').textContent = HOURS[shade ?? (job ? job.job.hour : save.time)][1];
}
// Who else is here, and where. Their names came from somebody else, so they are only ever set as text.
function drawFriends() {
  const all = [...friends.all.values()], on = friends.room;
  const web = canPlay(), code = on?.code;
  $('mates').hidden = $('party').hidden = DEMO || !on && !web;
  $('mates').querySelector('small').textContent = web ? 'Start a game or type a code' : 'Ride with whoever has the game open';
  $('party').lastElementChild.textContent = code ? `Code ${code.slice(0, 3)} ${code.slice(3)}` : 'Ride together';
  $('lobby').hidden = !web || !!code;
  $('room').hidden = !code;
  $('pin').textContent = code ? `${code.slice(0, 3)} ${code.slice(3)}` : '';
  $('said').textContent = said;
  $('host').disabled = $('join').disabled = busy;
  $('present').hidden = web && !code;
  $('shared').hidden = !on; $('callrace').hidden = !code; $('callrace').disabled = !all.length;
  $('online').hidden = !all.length;
  $('online').lastElementChild.textContent = all.length;
  $('online').setAttribute('aria-label', `${all.length} online`);
  if (document.activeElement !== $('nick')) $('nick').value = save.name;
  $('here').replaceChildren(...(all.length ? all : [null]).map(f => {
    const row = document.createElement(f ? 'button' : 'div'), b = document.createElement('b'), small = document.createElement('small'), go = document.createElement('span'), out = f?.past.length > 0;
    row.className = 'row';
    b.textContent = f ? f.card.name : 'Nobody else yet';
    small.textContent = f ? `${out ? f.past.at(-1).world > 1 ? f.past.at(-1).world > 2 ? 'In the desert' : 'On the real map' : f.past.at(-1).world ? 'In the open world' : 'On the highway' : 'In the menu'}, ${BIKES[f.card.bike].name}` : 'You ride with the crew until they come';
    b.append(small);
    if (f) { row.dataset.peer = f.peer; row.disabled = !out; go.textContent = out ? 'Join' : ''; }
    row.append(b, go);
    return row;
  }));
}
$('nick').addEventListener('input', () => { const name = plain($('nick').value); if (name) { save.name = name; friends.tell(card()); } });
$('nick').addEventListener('change', () => { $('nick').value = save.name; store(); });
if (DEMO) { $('getfull').hidden = false; $('leave').hidden = true; $('version').lastChild.textContent = 'Demo'; if (STORE) { $('store').href = STORE; $('store').hidden = false; } $('soon').hidden = !!STORE; }
// The Bike physics page: a slider for each, and what it says beside it.
const SLIDERS = {
  mass: ['Bike weight', n => `${Math.round(PHYSICS.bike * n * 2.2046)} lb`], power: ['Acceleration'], top: ['Top speed', n => `${mph(motor().top * n)} ${per()}`],
  spring: ['Suspension stiffness'], damp: ['Suspension damping'], grip: ['Tire grip'], wheelie: ['Wheelie sensitivity'], steer: ['Steering sensitivity'],
};
$('sliders').innerHTML = Object.entries(TUNING).map(([k, [least, most]]) => `<label class="row slide"><b>${SLIDERS[k][0]}</b><span></span><input type="range" name="${k}" min="${least * 100}" max="${most * 100}" step="5" style="--n:${(1 - least) / (most - least)}"></label>`).join('');
function drawSliders() {
  tune(mine());
  for (const i of $('sliders').querySelectorAll('input')) {
    const k = i.name, [least, most] = TUNING[k], n = TUNE[k], text = SLIDERS[k][1]?.(n) ?? `${Math.round(n * 100)}%`;
    i.value = Math.round(n * 100);
    i.style.setProperty('--v', (n - least) / (most - least));
    i.setAttribute('aria-valuetext', i.previousElementSibling.textContent = text);
  }
  $('normal').disabled = Object.keys(TUNING).every(k => TUNE[k] === 1);
}
$('sliders').addEventListener('input', e => { save.tune[e.target.name] = e.target.value / 100; drawSliders(); });
$('sliders').addEventListener('change', store);
// Gearing and power band, for the bike he is on, and a test run on paper.
let dyno = null;
async function drawDyno() {
  dyno ||= await import('./dyno.js'); if (page !== 'dyno') return; const own = save.gears?.[save.bike] || {}, all = mine(), bare = { ...all }; delete bare.gear; delete bare.band;
  tune(bare); const stock = dyno.run(motor()); tune(all); const now = dyno.run(motor());
  for (const i of $('gears').querySelectorAll('input')) { i.value = (own[i.name] || 1) * 100; }
  dyno.graph($('curve'), now, stock); $('runs').innerHTML = `<tr><th></th><th>Yours</th><th>Stock</th></tr>${dyno.rows(now, stock).map(([a, b, c]) => `<tr><th>${a}</th><td>${b}</td><td>${c}</td></tr>`).join('')}`; $('dynobike').textContent = `${BIKES[save.bike].name}, ${motor().name}`;
}
$('gears').addEventListener('input', e => { ((save.gears ||= {})[save.bike] ||= {})[e.target.name] = e.target.value / 100; drawDyno(); });
$('gears').addEventListener('change', store);
let wanted = null;
// One thing in the garage: on, if it is his, or tried on.
function lookAt(kind, i) {
  tab = tabOf(kind);
  if (has(save, kind, i)) { take(kind, i); store(); friends.tell(card()); } else tryOn({ kind, i });
  drawPage();
  const tile = $(`${kind}-${i}`);
  tile.scrollIntoView({ block: 'center' }); tile.focus({ preventScroll: true });
}
$('menus').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  click(0.35);
  if (b.dataset.phone !== undefined) { click(0.35); if (phone.press(b.dataset.phone)) drawPage(); return; }
  if (b.dataset.go === 'back') {
    back();
    if (page === 'garage' && wanted) { const { kind, i } = wanted; wanted = null; lookAt(kind, i); } // back from getting tokens, to what he got them for
    return;
  }
  if (b.dataset.go) { wanted = page === 'garage' && b.dataset.go === 'ryd' ? trying : null; trail.push(page); return show(b.dataset.go); }
  if (b.id === 'host') return together('start');
  if (b.id === 'join') return together('join');
  if (b.id === 'callrace') return callRace();
  if (b.id === 'part') { said = ''; return friends.leave(); }
  if (b.dataset.peer) return meet(friends.all.get(b.dataset.peer));
  if (b.id === 'oversend') return making().then(() => maker.send(`g=${game.def.id},${game.said.score}`, `I got ${game.def.read(game.said.score)} in ${game.def.name} on Rearbound. Beat it`, 'oversent'));
  if (b.id === 'realsky') { save.sky = save.sky === false; store(); return drawMaps(); }
  if (b.id === 'tilt') return tiltOn(!save.tilt);
  if (b.id === 'bestclip') return bestClip();
  if (b.id === 'cutown') return movie?.open ? movie.end(true) : cutting();
  if (b.id === 'onward') { asked = b.dataset.job; trail = []; return show('brief'); }
  if (b.id === 'accept') return take_(asked);
  if (b.id === 'retry') return take_(b.dataset.go_);
  if (b.dataset.play === 'live') { if (friends.room && friends.all.size) return callRace(); trail.push(page); return show('friends'); }
  if (b.dataset.play) { if (dare && dare.id !== b.dataset.play) dare = null; return b.dataset.play === 'beat' ? beat_(lastBeat[0], lastBeat[1]) : play(b.dataset.play); }
  if (b.dataset.go_home !== undefined) return homing().then(() => house.go());
  if (house?.click(b)) return;
  if (maker?.click(b)) return;
  if (b.id === 'again3') return game ? play(game.def.id) : take_(job.job.id);
  if (b.id === 'drop' || b.id === 'rideon' || b.id === 'override') { drop(); return pause(false); }
  if (b.dataset.job) { asked = b.dataset.job; if (page !== 'result') trail.push(page); return show('brief'); }
  if (b.dataset.power) { if (DEMO) { trail.push(page); return show('full'); } save.powers[b.dataset.power] = !save.powers[b.dataset.power]; store(); drawPage(); $('powers').querySelector(`[data-power=${b.dataset.power}]`).focus({ preventScroll: true }); if (paused) { empower(0); paint(); } return; }
  if (b.dataset.fun) { save.fun[b.dataset.fun] = !save.fun[b.dataset.fun]; modes(); store(); return drawPage(); }
  if (b.dataset.near) return goNear(b.dataset.near);
  if (b.id === 'start') return begin();
  if (b.id === 'roam' && DEMO) { trail.push(page); return show('full'); }
  if (b.id === 'roam') { trail.push(page); return show('maps'); }
  if (b.id === 'coast') return elsewhere(() => begin(true));
  if (b.id === 'dunes_') return fly({ dunes: true, x: 0.5, y: 0.5, name: 'The Dunes' });
  if (b.dataset.arena) return fly({ arena: b.dataset.arena, name: b.firstChild.firstChild.textContent, o: { park: save.park } });
  if (b.dataset.place) { const p = PLACES.find(p => p.id === b.dataset.place); chosen = p; if (p.view) { chart.show(...p.view); drawMaps(); return $('chart').scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); } return fly(p.spots[0]); }
  if (b.dataset.spot) { const [i, k] = b.dataset.spot.split('-'); return fly(PLACES[i].spots[k]); }
  if (b.id === 'there') return fly({ ...pinned });
  if (b.id === 'nearer') return chart.scale(1);
  if (b.id === 'wider') return chart.scale(-1);
  if (b.id === 'leave') { if (desktop) { store(); return desktop.quit(); } return leave(); }
  if (b.id === 'filled') { desktop.fill(b.getAttribute('aria-checked') !== 'true').then(on => b.setAttribute('aria-checked', on)); return; }
  if (b.id === 'again2') return show('title');
  if (b.id === 'resume') return pause(false);
  if (b.id === 'quit') return quit();
  if (b.id === 'film') { film(); return pause(false); }
  if (b.id === 'keep') return keep(filmed).then(t => { $('kept').textContent = t; });
  if (b.id === 'shoot') return shoot();
  if (b.dataset.pack) return pack(+b.dataset.pack);
  if (b.id === 'agreed') return aged();
  if (b.id === 'usecode') return typed();
  if (b.id === 'copykey') { if (save.rydkey) navigator.clipboard?.writeText(save.rydkey).then(() => tell('Copied. Keep it somewhere safe'), () => tell('Write it down: it is right here')); return; }
  if (b.id === 'forget') { if (!save.rydkey) return tell('There is nothing to delete'); if (purse.sure !== 'forget') { purse.sure = 'forget'; return tell('This deletes your tokens and everything bought with them, for good. Tap again to do it'); } return deal('forget', {}, () => { delete save.rydkey; store(); return 'Deleted'; }); }
  if (b.dataset.show) { // in the garage, on the bike
    const [kind, n] = b.dataset.show.split('-'), i = +n;
    wanted = null; trail.push(page); show('garage'); lookAt(kind, i);
    if (kind === 'horn' || kind === 'engine') sample_(kind, SHOP[kind][i].kind);
    return;
  }
  if (b.dataset.film) { film_ = (film_ + 1) % FILMS.length; drawLab(); return paint(); }
  if (b.id === 'shade') { shade = ((shade ?? (job ? job.job.hour : save.time)) + 1) % HOURS.length; hour(shade); follow(); fleet.draw(0, onRoad().d, busy_()); weather(0.02); drawLab(); return paint(); }
  if (b.id === 'open_') { const cash = claim(save, stamp()); if (!cash) return; store(); kaching(0.8); chime([523, 659, 784, 1047]); buzz([20, 30, 40]); drawPage(); $('gifted').textContent = `${dollars(cash)} is yours. The next one is ready tomorrow`; $('gift').querySelector('.back').focus({ preventScroll: true }); return; }
  if (b.id === 'dice' || b.dataset.wear) { tryOn(null); if (b.id === 'dice') surprise(save); else wearLook(save, +b.dataset.wear); dressAll(); click(0.6); store(); friends.tell(card()); drawPage(); $(b.id || 'dice').focus({ preventScroll: true }); return; }
  if (b.dataset.keep) { keepLook(save, +b.dataset.keep); store(); click(0.6); drawPage(); $('garage').querySelector(`[data-keep="${b.dataset.keep}"]`).focus({ preventScroll: true }); return; }
  if (b.dataset.up) { if (!improve(save, b.dataset.up)) return; store(); kaching(0.7); chime([523, 784]); reckon(); drawPage(); $('garage').querySelector(`[data-up=${b.dataset.up}]`).focus({ preventScroll: true }); return; }
  if (b.id === 'song') return save.music && !save.muted ? nextTrack(0.5) : tuneTo(save.radio);
  if (b.dataset.bind) return bind(b.dataset.bind);
  if (b.id === 'padflip' || b.id === 'padshake' || b.id === 'padreset') { if (b.id === 'padflip') save.pad.flip = !save.pad.flip; else if (b.id === 'padshake') { save.pad.still = !save.pad.still; rumble(120); } else save.pad.map = {}; store(); drawPad(); return; }
  if (b.id === 'addsong') return $('songfile').click();
  if (b.dataset.station === 'mine' && !songs.length) return $('songfile').click();
  if (b.dataset.station) return tuneTo(b.dataset.station === 'off' ? null : b.dataset.station);
  if (b.dataset.drop) { const id = +b.dataset.drop; dropSong(id); if (save.radio === 'mine') tuneTo(songs.length ? 'mine' : 'mix'); else drawRadio(); $('addsong').focus({ preventScroll: true }); return; }
  if (b.id === 'legal') return fetch('licenses.txt').then(r => r.text()).then(t => { $('licenses').textContent = t; $('licenses').hidden = !$('licenses').hidden; });
  if (b.dataset.tab) { tryOn(null); tab = +b.dataset.tab; $('garage').scrollTop = 0; }
  else if (b.dataset.kind) {
    const { kind } = b.dataset, i = +b.dataset.i;
    if (kind === 'horn' || kind === 'engine') sample_(kind, SHOP[kind][i].kind);
    if (has(save, kind, i)) take(kind, i); else tryOn(trying?.kind === kind && trying.i === i ? null : { kind, i });
  } else if (b.id === 'buy') {
    const { kind, i } = trying, item = list(save, kind)[i], { cost } = item;
    if (item.ryd) {
      const id = `${kind}:${item.name}`, got = () => { chime([523, 659, 784, 1047]); kaching(0.7); buzz([20, 30, 40]); if (trying?.kind === kind && trying.i === i) take(kind, i); friends.tell(card()); };
      if (!TEST) { b.disabled = true; b.textContent = 'Buying...'; return deal('buy', { item: id }, got); }
      if (spend(wallet(save), id)) { bought(); got(); store(); drawPage(); }
      return;
    }
    if (cost === null || save.cash < cost) return;
    save.cash -= cost;
    owned(save, kind).push(i);
    kaching(0.7);
    take(kind, i);
  } else if (b.id === 'wash') { if (save.cash < 20 || washing > 0) return; save.cash -= 20; washing = 1.6; startAudio(); pour(0.9); count('washes'); drawPage(); return;
  } else if (b.id === 'polish') { const n = polishing(save); if (save.cash < n) return; save.cash -= n; save.scuffs[save.bike] = 0; chime([523, 659, 988]);
  } else if (b.dataset.part_ !== undefined) { const i = +b.dataset.part_, cost = RESTORE[i][2]; if (save.cash < cost || (save.rust ||= []).includes(i)) return; save.cash -= cost; save.rust.push(i); bike.restore?.(save.rust); forgetBike(bike); fit(save.bike, mine()); kaching(0.7); chime([392, 523, 659]); if (save.rust.length === RESTORE.length) { top('restored', 1); toast('Good as new. Nobody will believe it was in a barn', 'good', 3600); }
  } else if (b.id === 'repair') { save.cash -= FENDER.cost; save.fender = 100; bike.fender.visible = true; chime([392, 523]); }
  else if (b.id === 'mute') mute();
  else if (b.id === 'music') { save.music = !save.music; setMusic(save.music); }
  else if (b.id === 'season') { save.season_ = CHOICES[(CHOICES.indexOf(save.season_ || 'auto') + 1) % CHOICES.length]; now_ = season(new Date(), save.season_); hinted = false; }
  else if (b.id === 'looks') { const k = Object.keys(LOOKS); save.looks = k[(k.indexOf(save.looks) + 1) % k.length]; save.level = 3; picture(); aside(); }
  else if (b.id === 'slowmo') save.slowmo = !save.slowmo;
  else if (b.id === 'normal') save.tune = {};
  else if (b.id === 'help') save.help = !save.help;
  else if (b.id === 'hour') { save.time = (save.time + 1) % HOURS.length; hour(save.time); follow(); fleet.draw(0, onRoad().d, busy_()); aside(); }
  else if (b.id === 'cam') look((view + 1) % (EYES + 1));
  else if (b.id === 'traffic') { save.traffic = !save.traffic; if (save.traffic) fillTraffic(); }
  else if (b.id === 'police') { save.police = !save.police; }
  else if (b.id === 'grade') { save.grade = ((save.grade || 0) + 1) % GRADES.length; aside(); } else if (b.id === 'shutter') save.shutter = ((save.shutter ?? 1) + 1) % 3;
  else if (b.id === 'lights') save.lights = save.lights === false; else if (b.id === 'moving') { save.moving = !save.moving; turning = 0; }
  else if (['ghosts', 'kmh', 'lefty', 'clean'].includes(b.id)) { save[b.id] = !save[b.id]; suit(); }
  else if (b.id === 'crew') { save.crew = !save.crew; gather(); }
  else return;
  store();
  if (b.dataset.kind || b.id === 'buy') friends.tell(card());
  const at = $(page).scrollTop;
  drawPage();
  $(b.id)?.focus({ preventScroll: true });
  $(page).scrollTop = at;
});
// How strongly the patrol car's lamps light up the picture: x red, y blue.
const cast = new THREE.Vector2();
function alarm() {
  const c = traffic.cop, look = fleet.looks[c.id], at = onRoad();
  if (!c.siren || mode === 'menu' || !save.traffic) return cast.set(0, 0);
  const near = clamp(1.15 - Math.hypot(gap(at.d, c.d), at.x - c.x) / 110, 0, 1) * (night.value ? 0.8 : dusk.value ? 0.6 : 0.16) * (calm ? 0.4 : 1);
  return cast.set(0.12 + 0.88 * look.left, 0.12 + 0.88 * look.right).multiplyScalar(near);
}
function police(e) {
  job?.tell('police', e.what);
  const paid = Math.round((60 + e.time * 5) / 10) * 10;
  if (e.what === 'chase') { toast('Police! Get away', 'hot', 2600); buzz([40, 60, 40]); }
  else if (e.what === 'busted') { phone.tell('busted'); const lost = Math.floor(score.cash); score = newScore(); toast(lost ? `Busted. Lost $${lost}` : 'Busted', 'hot', 2600); buzz([120, 60, 120]); }
  else { save.cash += paid; earn(60); count('escapes'); store(); toast(`${e.what === 'wreck' ? 'They crashed' : 'Lost them'}  +$${paid}`, 'good', 2600); kaching(0.5); if (e.what === 'wreck') { const p = place(e.car.d); thud(clamp(1.3 - Math.abs(gap(onRoad().d, e.car.d)) / 160, 0, 1), 190, 0.6); emit(V(p.x + e.car.x * Math.cos(p.yaw), 2, p.z - e.car.x * Math.sin(p.yaw)), V(0, 6, 0), 40, 20); } }
}
function pause(stop) {
  if (!stop && (job?.over === Infinity || game?.done === Infinity)) drop();
  paused = stop;
  release();
  pauseAudio(stop);
  show(stop ? 'pause' : null);
  if (!stop) document.activeElement?.blur();
}
// In the garage: something he doesn't own yet, to see how it looks, or nothing.
let guest = null; // another bike standing where his was
function tryOn(what) {
  trying = what;
  const other = what?.kind === 'bike' ? wheelOut(what.i) : null;
  if (other !== guest) {
    if (showroom) studio.close();
    guest?.root.removeFromParent();
    if (other) scene.add(other.root);
    bike.root.visible = !other;
    guest = other;
    studio.show(other || bike);
    if (showroom) studio.open(clock, true);
  }
  dressAll(what);
}
// Something of his own.
function take(kind, i) {
  tryOn(null);
  if (kind === 'bike') swap(i); else putOn(save, kind, i);
  dressAll();
}
// Him on the bike in there, up on the back wheel like it, to see what he wears.
const seated2 = { body: new Body(), last: 0 };
function sit() {
  const b = guest || bike, dt = clamp(clock - seated2.last, 0, 0.05), { body } = seated2, still = { ...stand(), rel: 0.52, pitch: 0.52, body: 0.4, speed: 0 };
  seated2.last = clock;
  const grips = b.grips.map(g => b.root.worldToLocal(g.getWorldPosition(V(0, 0, 0)))), none = tricks.map((k, i) => ({ ...k, on: page === 'mytrick' ? i === MINE : tab === 2 && i === HANDS, t: clock % 60 })); // his arms out of the way when it is his face we look at
  const p = body.step({ ride: still, crouch: 0.3, slide: 0.2, sink: 0, tricks: none, grips, clock, road: () => null, fit: b.fit, crank: b.crank }, dt || 1 / 60), want = pose(p.hip, p.bend, p.hands, p.feet, p.tip, p.twist, p.knees, p.trunk, p.turn);
  for (const k in want) want[k].applyMatrix4(b.root.matrixWorld);
  const turnedTo = Math.sin(clock * 0.32 + 0.6);
  rider.draw(want, -0.2 + 0.05 * Math.sin(clock * 0.9), (0.35 + 0.25 * turnedTo) * (tab === 2 ? -1 : 1), 0);
  return want.head;
}
// On to another bike. Each keeps the wear on its own fender. Out on the road he sets off again from where he was.
function swap(i) {
  if (i === save.bike) return;
  saddle();
  save.fenders[save.bike] = save.fender;
  save.fender = save.fenders[i] ?? 100;
  save.bike = i;
  studio.close();
  bike.root.removeFromParent();
  bike = wheelOut(i);
  scene.add(bike.root);
  bike.fender.visible = save.fender > 0;
  fit(i, mine());
  studio.show(bike);
  score = newScore();
  swerve = newSwerve();
  tricks.forEach(k => { k.on = false; });
  if (mode === 'menu') settle(); else recover();
  doll = null;
  drawBike(1 / 60);
  studio.open(clock, true);
}
// Parked, upright, where he is.
function settle() {
  if (free && land.rampAt(here.x, here.z, under)) Object.assign(here, safe);
  ride = stand();
  body = new Body();
  loosen = 0.1;
  heading = lean = spin = 0;
  x = free ? 0 : 7;
  camLift = floor();
  camYaw = here.yaw;
  follow();
}
// Into the open world, or back on to the highway.
function travel(open) {
  if (abroad.on) { goHome(); Object.assign(here, land.START, { bend: 0 }); }
  free = open; strayed = 0;
  world.open(open);
  setOpen(open);
  d = open ? 0 : START;
  if (open) { land.survey(); Object.assign(safe, here); }
  settle();
  fillTraffic();
}
// ---- Real places: the maps page, going there, and coming back.
let chart = null, chosen = PLACES[0], pinned = null, flying_ = 0;
function drawMaps() {
  if (!chart) {
    chart = new Chart($('chart'), m => abroad.ask(m), (lat, lon) => { pinned = { lat, lon, yaw: 0, name: 'Dropped pin' }; click(0.35); drawMaps(); });
    chart.lost = () => { $('mapsaid').textContent = navigator.onLine === false ? 'The real maps need the internet' : 'The map is slow to answer. Trying again'; };
    chart.show(39.5, -98.35, 3); addEventListener('resize', () => page === 'maps' && chart.draw());
    $('cities').innerHTML = PLACES.map(p => `<button class="b" data-place="${p.id}"><svg aria-hidden="true"><use href="#i-globe"/></svg><span>${p.name}<small>${p.small}</small></span><svg aria-hidden="true"><use href="#i-next"/></svg></button>`).join('');
    $('spots').innerHTML = PLACES.map((p, i) => `<h3>${p.name}</h3><div class="chips">${p.spots.map((s, k) => `<button data-spot="${i}-${k}">${s.name}</button>`).join('')}</div>`).join('');
  }
  $('there').hidden = !pinned; chart.draw(); $('realsky').setAttribute('aria-checked', save.sky !== false);
  if (!$('made').childElementCount && !DEMO) import('./places.js').then(({ ARENAS }) => { $('made').innerHTML = ARENAS.filter(a => a.id !== 'home').map(a => `<button class="b" data-arena="${a.id}"><span>${a.name}<small>${a.small}</small></span></button>`).join(''); }).catch(() => {});
  if (abroad.on && !flying_) { const { lat, lon } = abroad.whereabouts(here.x, here.z); if (lat !== undefined && !pinned) { chart.mark(lat, lon); if (!drawMaps.seen) { drawMaps.seen = 1; chart.show(lat, lon, 12); } } }
}
// Leaves whatever he is doing, wherever he is: a mission, a walk, a fall.
function elsewhere(then) {
  drop(true); saddle(); if (mode === 'crash') recover();
  save.cash += Math.floor(score.cash); score = newScore(); swerve = newSwerve(); tricks.forEach(k => { k.on = false; });
  if (mode !== 'menu') { mode = 'menu'; if (paused) pause(false); }
  return then();
}
// where: { lat, lon, yaw, name } or { dunes }. to: a friend who is there.
async function fly(where, to) {
  if (!ready || flying_) return;
  if (DEMO) { trail.push(page); return show('full'); }
  if (navigator.onLine === false && !where.dunes && !where.arena) { if (page !== 'maps') show('maps'); $('mapsaid').textContent = 'The real maps need the internet'; return; }
  flying_ = 1; $('flying').hidden = false; $('flyname').textContent = where.name || 'On the way'; $('flybar').style.setProperty('--done', 0); $('flywhat').textContent = where.arena ? 'Putting it all together' : where.dunes ? 'Shaping the dunes' : 'Building the real streets';
  startAudio(); await new Promise(ok => setTimeout(ok, 60));
  let at = null;
  try {
    elsewhere(() => {}); show('maps');
    if (abroad.on) goHome();
    abroad.progress = p => $('flybar').style.setProperty('--done', p);
    const sky = where.lat !== undefined && save.sky !== false && !DEMO ? weatherAt(where).catch(() => null) : null;
    at = await abroad.go(where); const now = await sky; if (now) { at.hour = now.hour; at.now = now.text; }
    land.abroad(abroad.globe); streets.net = abroad.dunes ? NOBODY : abroad.drive; if (at.hour !== undefined) hour(at.hour);
    people.group.visible = false; free = true; strayed = 0; world.open(true); setOpen(true); d = x = heading = 0;
    Object.assign(here, { x: at.x, z: at.z, yaw: at.yaw, bend: 0 }); Object.assign(safe, here, { level: at.y }); been.length = 0; nitro = 0; modes(); glide.forget(); tape.clear();
    settle(); fillTraffic(); abroad.tick(0.2, { x: here.x, y: floor(), z: here.z }, clock); world.tick(1 / 60, camera, axle(floor())); roadLevel.value = floor(); follow();
    if (!abroad.arena) wild.ready(abroad.dunes ? 'camel' : 'deer'); await abroad.warm(renderer, scene, camera);
  } catch (e) {
    if (e?.message !== 'map' && e?.message !== 'stopped') console.error(e);
    goHome(); Object.assign(here, land.START, { bend: 0 }); travel(true); at = null;
  }
  flying_ = 0; $('flying').hidden = true;
  if (!at) { show('maps'); $('mapsaid').textContent = navigator.onLine === false ? 'The real maps need the internet' : 'The map server did not answer. Try again in a moment'; return; }
  $('mapsaid').textContent = ''; pinned = null; streetNow = ''; last = performance.now();
  setOff(to);
  house?.stand(); toast(`${where.name || 'Here you are'}${at.now ? `. ${at.now}` : ''}`, 'good', 2400);
}
const NOBODY = { chart() {}, send() {}, step(all) { for (const c of all.cars) c.on = false; } }; // no traffic between the dunes
function goHome() {
  if (!abroad.on) return;
  const built = !!abroad.arena; house?.leave(); abroad.leave(); land.abroad(null); stick.off(); if (built) { hour(save.time); modes(); } streets.net = null; roadLevel.value = 0; people.group.visible = true; been.length = 0; glide.forget(); tape.clear(); for (const c of streets.cars) c.fy = c.by = 0;
}
// So far from where he began that numbers get coarse: everything is moved back together.
function recentre() {
  if (mode !== 'ride' || ride.air || Math.hypot(here.x, here.z - 20000) < FAR) return;
  const from = { x: here.x, z: here.z }, [dx, dz] = abroad.recentre(from.x, from.z), by = o => { o.x += dx; o.z += dz; }; wild.move(dx, dz); for (const o of treats.all) by(o.position);
  by(here); by(safe); by(camera.position); by(eye); by(aim); for (const p of been) { p[0] += dx; p[1] += dz; }
  for (const m of [...gang.crew.mates, ...gang.friends]) if (Number.isFinite(m.px)) { m.px += dx; m.pz += dz; }
  for (const c of streets.cars) { c.fx += dx; c.fz += dz; if (c.bx !== undefined) { c.bx += dx; c.bz += dz; } }
  glide.forget(); tape.clear(); lastMark = null; body = new Body(); loosen = 0.1;
}
// The name of the street he is on, for a moment, when it changes.
let streetNow = '', streetAt = 0;
function street_() {
  if (!abroad.on || abroad.dunes || clock < streetAt && streetAt - clock < 2) return;
  streetAt = clock + 0.8; const name = abroad.globe.called(here.x, here.z) || ''; if (name) streetNow = name;
}
// Back to the title, parked where he was. An unpaid combo is lost.
function quit() {
  drop();
  saddle();
  if (mode === 'crash') recover();
  score = newScore();
  swerve = newSwerve();
  tricks.forEach(k => { k.on = false; });
  mode = 'menu';
  gang.send();
  settle();
  if (!free && (rampNear(d, 14, 60, 30) || rampNear(d, 0, 60, 30))) d = START;
  fillTraffic();
  document.body.classList.remove('riding');
  $('toast').className = '';
  paused = false;
  pauseAudio(false);
  show('title');
}
// The Quit button. A page may only close itself if a script opened it, and phone apps never should,
// so otherwise: everything is saved, and here is the way back in.
function leave() {
  store();
  try { if (document.fullscreenElement) document.exitFullscreen(); if (window.opener) window.close(); } catch {}
  show('bye');
}
function mute() {
  save.muted = !save.muted;
  setMuted(save.muted);
  store();
  if (page === 'settings') drawPage();
}
setMuted(save.muted);
tuneIn(save.radio, false); setMusic(save.music);
loadSongs().then(() => { if (save.radio === 'mine' && !songs.length) { save.radio = 'mix'; tuneIn('mix', false); } if (page === 'radio') drawRadio(); });
// His phone (phone.js): who writes, the videos, the blocks. Calls ring in the corner.
const battle = new Battle({ save, store, now: () => Date.now(), toast: (...a) => toast(...a), kaching, server: standings, changed: () => drawPhone() });
const phone = new Phone({ save, store, now: () => Date.now(), toast: (...a) => toast(...a), kaching, trophy: top, named: id => GAME_NAMES[id] || id, buzz: () => { buzz([30, 50, 30]); chime([988, 1319]); }, ring: () => { buzz([200]); chime([784, 988, 784, 988].slice(0, 2)); setTimeout(() => phone.call?.line === -1 && chime([784, 988]), 320); },
  battle, state: () => ({ battle: battle.on, level: levelOf(save.points), cash: save.cash, dirt: save.dirt || 0, scuffs: save.scuffs?.[save.bike] || 0, bikes: new Set(save.bikes).size, bike: BIKES[save.bikes.at(-1)]?.name || 'bike' }),
  open(a) { const i = a.indexOf(':'), k = a.slice(0, i), v = a.slice(i + 1); if (!ready) return; if (k === 'game') play(v); else { if (mode !== 'menu' && !paused) pause(true); trail.push(page); show(v); } },
  changed(m) { if (m && mode !== 'menu') setTimeout(() => mode !== 'menu' && !paused && toast(`${m.w}: ${m.t[0]}`, '', 3200), 2400); drawCall(); drawPhone(); } });
function drawCall() {
  const c = phone.call, box = $('call'); box.hidden = !c; if (!c) return;
  const said = c.line >= 0; box.querySelector('b').textContent = c.m.w; box.querySelector('p').textContent = said ? c.m.t[c.line] : 'is calling';
  box.querySelector('div').innerHTML = said ? `${c.line === c.m.t.length - 1 && c.m.a ? `<button data-call="go">${c.m.a[0]}</button>` : ''}<button data-call="no">Hang up</button>` : '<button data-call="yes">Answer</button><button data-call="no">Later</button>';
}
$('call').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; b.blur(); const k = b.dataset.call, c = phone.call; if (k === 'yes') phone.answer(); else { phone.hang(); if (k === 'go') { c.m.read = true; if (c.m.a[1] === 'blocks' || c.m.a[1] === 'feed') { phone.tab = c.m.a[1]; phone.who = null; if (mode !== 'menu' && !paused) pause(true); trail.push(page); show('phone'); } else phone.open_(c.m.a[1]); } } });
function drawPhone() { for (const id of ['phonepill', 'phonerow']) { const n = phone.unread, el = $(id); el.querySelector('em').textContent = n || ''; el.setAttribute('aria-label', n ? `Phone, ${n} new` : 'Phone'); } if (page === 'phone') $('phone').querySelector('div').innerHTML = phone.html(); }
// Clips and photos.
var filmed = null, orbit = null; // the file, and where the camera stands for a photo
function film() {
  record($('view'), 30, file => {
    document.body.classList.remove('filming'); if (frame_) { frame_ = null; resize(); }
    if (!file) return toast('That clip didn\'t work', 'hot');
    filmed = file;
    if (mode === 'menu') return;
    pause(true); trail.push('pause'); show('clip');
    const v = $('footage');
    URL.revokeObjectURL(v.src); v.src = URL.createObjectURL(file); v.play().catch(() => {});
    $('kept').textContent = '';
  });
  document.body.classList.add('filming');
}
// plan: see tape.js. shape: 'up' for a phone held upright, 'square', or nothing for the screen as it is.
const SHAPES = { up: [720, 1280], square: [960, 960], wide: [1280, 720] };
function shootFilm(plan, shape) { if (filming || recording()) return; frame_ = SHAPES[shape] || null; if (frame_) resize(); tape.play(free, plan); startAudio(); filming = true; film(); }
$('save').onclick = e => { e.currentTarget.blur(); shootFilm(movie?.open ? movie.plan() : {}, movie?.open ? movie.shape : ''); };
// One tap: the best thing he did, upright, with the music, ready to post.
function bestClip() { if (!tape.best || !canRecord()) return; const { frames } = tape.best; trail.push(page); show('replay'); shootFilm({ frames, in: 0, out: frames.length - 1 }, 'up'); }
// Cutting his own film: js/movie.js, fetched the first time.
let movie = null;
const cutting = () => import('./movie.js').then(m => { movie ||= new m.Movie({ $, tape, CAMERAS, free: () => free, click: () => click(0.35) }); movie.start(); }).catch(e => console.error(e));
$('save').hidden = !canRecord();
$('tape').onclick = e => { cut(); e.currentTarget.blur(); };
$('film').hidden = !canRecord();
function shoot() {
  paint();
  $('view').toBlob(b => b && keep(new File([b], 'rearbound-photo.png', { type: 'image/png' })).then(t => { $('snapped').textContent = t; }), 'image/png');
}
{ // One finger goes round him, two (or the wheel) come nearer.
  const pad = $('photo'), at = new Map();
  let apart = 0;
  pad.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; pad.setPointerCapture(e.pointerId); at.set(e.pointerId, [e.clientX, e.clientY]); apart = 0; });
  pad.addEventListener('pointermove', e => {
    const was = at.get(e.pointerId);
    if (!was || !orbit) return;
    at.set(e.pointerId, [e.clientX, e.clientY]);
    if (at.size > 1) { const [a, b] = [...at.values()], far = Math.hypot(a[0] - b[0], a[1] - b[1]); if (apart) orbit.far = clamp(orbit.far * apart / far, 5, 40); apart = far; }
    else { orbit.turn -= (e.clientX - was[0]) * 0.008; orbit.tilt = clamp(orbit.tilt + (e.clientY - was[1]) * 0.006, -0.25, 1.4); }
    placeCamera(0); paint();
  });
  for (const k of ['pointerup', 'pointercancel']) pad.addEventListener(k, e => { at.delete(e.pointerId); apart = 0; });
  pad.addEventListener('wheel', e => { if (orbit) { orbit.far = clamp(orbit.far * (1 + e.deltaY * 0.001), 5, 40); placeCamera(0); paint(); } }, { passive: true });
}
$('shop').onclick = () => pause(true);
$('mate').onclick = e => { const f = friends.all.get(e.currentTarget.dataset.peer); if (f && mode === 'ride') catchUp(f); e.currentTarget.blur(); };
$('eyes').onclick = e => { look(); e.currentTarget.blur(); };
$('eyes').setAttribute('aria-pressed', view === EYES);

// Off to where a friend is riding, in whichever world that is.
function meet(f) {
  if (!f?.past.length) return;
  const at = f.past.at(-1), open = !!at.world;
  if (at.world > 1) return fly(at.world === 3 ? { dunes: true, x: at.a, y: at.b } : { lat: latOf(at.b / 2 ** Z), lon: lonOf(at.a / 2 ** Z), yaw: at.yaw }, f);
  saddle();
  if (mode === 'menu') return begin(open, f);
  drop();
  if (open !== free || abroad.on) { if (mode === 'crash') recover(); travel(open); }
  pause(false);
  catchUp(f);
}
// Right beside him, at his speed.
function catchUp(f) {
  f.step(0, performance.now());
  if (!f.on || f.free !== free) return;
  if (free) {
    const s = Math.sin(f.yaw), c = Math.cos(f.yaw), to = [[14, 5], [20, -5], [26, 0], [9, 7], [34, 3], [0, 9], [0, -9]].map(([back, side]) => [f.px + s * back + c * side, f.pz + c * back - s * side]).find(p => land.roomy(...p)) || [f.px, f.pz];
    Object.assign(safe, { x: to[0], z: to[1], yaw: f.yaw });
  } else d = wrap(f.d - 18);
  score = newScore();
  recover(clamp(f.x + (f.x > 0 ? -7 : 7), -24, 24));
  ride.speed = Math.min(f.ride.speed, 50);
  camX = x;
  camYaw = here.yaw;
  doll = null;
}
// ---------------------------------------------------------------- missions
const beacons = new Beacons(scene);
let asked = 's1', outcome = null, second = { up: 0, far: 0, t: 0 };
const busy_ = () => save.learned && (job ? !job.job.drag : game ? !game.g.closed : save.traffic) /* a drag strip is closed to traffic */, stamp = () => dayOf(new Date());
// Something that counts towards today's three.
function daily(kind, n) {
  for (const t of fill(save.daily, stamp(), kind, n)) { save.cash += t.cash; store(); setTimeout(() => { toast(`Today: ${t.text}  +$${t.cash}`, 'good', 2600); kaching(0.5); }, 1500); }
}
function told(name) { // a move
  game?.moves.push(name);
  job?.tell('move', name);
  if (name === 'Close pass' || name === 'Inches away') daily('near', 1); else if (name === 'Swerve') daily('swerves', 1); else if (TRICKS.some(t => t.ground.name === name || t.air.name === name)) daily('tricks', 1);
}
// thrills.js: what is out there, and what he gets for it.
const thrills = new Thrills(), finery = new Finery(scene); let drawnIn = 0, taped = false;
// Animals, and what the season laid out.
const wild = new Wild(scene), treats = new Treats(scene); let lives = '', livesAt = 0, now_ = season(new Date(), save.season_), hinted = false;
function nature_(dt) {
  const out = mode === 'ride' || mode === 'foot' || mode === 'crash', on = out && !rooms.inside && !(abroad.on && abroad.arena), p = mode === 'foot' ? { x: walker.x, y: walker.y, z: walker.z, yaw: walker.yaw || 0, v: 0 } : free ? { x: here.x, y: floor() + ride.height * UNITS - 2, z: here.z, yaw: here.yaw, v: ride.speed } : (q => ({ x: q.x, y: q.y, z: q.z, yaw: 0, v: ride.speed }))(axle(ride.height * UNITS - 2));
  if (clock > livesAt || clock < livesAt - 3) { livesAt = clock + 2; lives = !on || !free || game && !game.def.id.startsWith('ride') ? '' : !abroad.on ? 'city' : abroad.dunes ? 'camel' : cityOf(abroad.whereabouts(here.x, here.z)) && !land.loose(here.x, here.z) ? 'city' : 'deer'; }
  if (wild.step(dt, on ? lives : '', p, clock)) whoosh(0.5, 900);
  treats.use(now_ && unfound(save, now_) ? now_.key : ''); const play_ = on && mode === 'ride' && !game && !job && save.learned; if (!now_ || !play_ || !unfound(save, now_)) return treats.clear();
  const place = free ? `f${abroad.on ? abroad.place?.id || 'a' : ''}` : 'r'; if (place !== treats.place) { treats.place = place; treats.clear(); treats.wait = 1.5; }
  const got = treats.step(dt, clock, p, n => { if (!free) return [0, 1, 2].slice(0, n).map(i => onRoadAt(wrap(d + 330 + i * 260 + Math.random() * 120), [-11, -4, 4, 11][Math.random() * 4 | 0])); const w = (abroad.on ? abroad.drive : streets).path?.(here, 900); return w && [0, 1, 2].map(i => w[Math.min(w.length - 1, 24 + i * 22)]).filter((q, i, l) => q && l.indexOf(q) === i); });
  if (got) { const { n, all } = collect(save, now_); save.cash += now_.cash; if (all) { const h = give(save, 'head', now_.hat); save.cash += 1500; toast(`All ${now_.of}! The ${h.name} is in your garage  +$1,500`, 'good', 5000); celebrate(4); cheer(1); } else toast(`${now_.thing[0].toUpperCase() + now_.thing.slice(1)} ${n} of ${now_.of}  +$${now_.cash}`, 'good', 2000); emit(got, velocity(), 20, 20); chime(all ? [523, 659, 784, 1047, 1319] : [988, 1319]); store(); }
  else if (!hinted && !toastUp && clock > 8) { hinted = true; toast(`${now_.name}: find ${unfound(save, now_)} ${now_.thing}s, win a ${now_.hat}`, 'good', 3400); }
}
function thrill(dt) {
  const playing = !free && !job && save.learned && mode === 'ride' && !rewind.on, got = save.word ||= [], lifted = up(ride, score), p = axle(ride.height * UNITS - 2);
  if (round.lap && round.lap.far > TOTAL * 0.5) taped = true; if (!round.lap || free || job) taped = false;
  const tape_ = taped && Math.abs(gap(d, 760)) < 520 && gap(d, 760) > -4;
  if (finery.step(dt, clock, { got, on: playing || mode === 'crash' && !free && !job && save.learned, taped: tape_, me: { d, x, v: ride.speed, at: p, way: velocity().normalize(), high: (ride.height - UP) * UNITS } })) { taped = false; count('tapes'); move('Tape', 50); cheer(0.7); celebrate(2); whoosh(0.7, 1200); }
  if (!playing) { drawnIn = 0; if (mode !== 'crash') thrills.clear(); return; }
  const doing = tricks.find(k => k.on && !k.air && (k.i !== DRAG || input.palm)), { events, pull } = thrills.step(dt, { d, x, up: lifted, air: ride.air > 0.1, speed: ride.speed, rel: ride.rel, balance: ride.balance, got, cars: save.traffic ? cars : [], trick: doing ? doing.i : -1, skilled: save.tricked });
  drawnIn = pull; if (lifted && x < -2 && !ride.air) count('wrong', dt);
  for (const e of events) {
    if (e.what === 'letter') { got.push(e.i); const all = got.length === WORD.length; save.cash += all ? 2500 : 75; earn(all ? 150 : 10); emit(axle(3), velocity(), 26, 24); chime(all ? [523, 659, 784, 1047, 1319] : [880, 1175]); kaching(all ? 0.9 : 0.3); buzz(all ? [30, 40, 60] : 20);
      toast(all ? 'REARBOUND!  +$2,500' : `${[...WORD].map((c, i) => got.includes(i) ? c : '_').join(' ')}  +$75`, 'good', all ? 4000 : 2000); if (all) { save.word = []; count('words'); celebrate(4); cheer(1); } store(); }
    else if (e.what === 'wake') { count('wakes'); move('Slipstream', 15); whoosh(0.5, 500); }
    else if (e.what === 'wrong') move('Wrong way', 25 + 10 * Math.min(e.n, 5), e.n > 1 ? ` x${e.n}` : '');
    else if (e.what === 'sweet') { top('sweet', [2, 4, 7, 11, 16][e.n - 1]); move('Perfect balance', 20 * e.n); }
    else if (e.what === 'call') { toast(`Do this: ${TRICKS[e.i].ground.name}`, 'good', 3000); chime([659, 880]); }
    else if (e.what === 'called') { const cash = 100 + Math.round(e.left) * 10; count('calls'); save.cash += cash; earn(15); store(); toast(`You got it  +$${cash}`, 'good', 2000); chime([784, 988, 1319]); kaching(0.5); }
  }
}
let turning = 0; // seconds until the next hour, when the day moves by itself
function passing(dt) { if (!save.moving || job || shade !== null) return; if ((turning += dt) < 150) return; turning = 0; const next = { 1: 0, 0: 2, 2: 1 }[save.time] ?? 1; save.time = next; hour(next); follow(); store(); }
// The fun ones, which missions are played without.
const reckon = () => { LIGHT.rubber = 1 + 0.3 * step_(save, 'rubber'); };
function modes() {
  for (const m of MODES) if (total(save.stars) < m.stars) save.fun[m.id] = false;
  FUN.head = save.fun.heads ? 1.8 : 1;
  LIGHT.air = abroad.arena?.spec.air ?? (save.fun.moon && !job ? 0.42 : 1);
  fit(save.bike, mine());
}
// Off on a mission, from wherever he is.
function take_(id) {
  const j = find(id);
  if (!j || !ready || !opened(save.stars, id) || !inDemo(id)) return;
  drop(true);
  saddle();
  if (mode === 'crash') recover();
  save.cash += Math.floor(score.cash);
  score = newScore(); swerve = newSwerve();
  tricks.forEach(k => { k.on = false; });
  startAudio();
  if (PHONE && !native) { try { document.documentElement.requestFullscreen?.().catch(() => {}); } catch {} stayAwake(); }
  hour(j.hour);
  if (!!j.open !== free || abroad.on) travel(!!j.open);
  if (free) { Object.assign(here, { x: j.from[0], z: j.from[1], yaw: j.from[2], bend: 0 }); Object.assign(safe, here); } else d = j.from ?? START;
  settle();
  job = new Run(j);
  Object.assign(job, { wait: j.drag ? 6.4 : j.rival || j.time ? 3 : 0, was: d, gone: 0, run: 0, over: 0, said: '' });
  modes();
  mode = 'ride';
  camX = x; camYaw = here.yaw; doll = null; toastUp = false; $('toast').className = '';
  fillTraffic();
  if (j.rival) {
    const [paint, bikeIs, wrap, light] = { Rico: ['#2a62a8', 1, 0, '#19d8ff'], Roxy: ['#e8408f', 1, 8, '#ff1a9c'], Ace: ['#b3121f', 0, 1], Kane: ['#17181b', 0, 6, '#8c1aff'] }[j.rival];
    const pace = j.pace && (ahead => job?.wait > 0 ? 0 : motor().top * TUNE.top / TUNE.gear * j.pace * (1 - clamp(ahead / 1100, -0.1, 0.16)));
    job.rival = gang.against({ name: j.rival, bike: bikeIs, paint, wrap, glow: light, look: dressed(j.rival) }, him(), pace, j.keen || 0);
    if (job.rival && !j.pace) job.rival.plan.left = 0.4;
    fit(save.bike, mine());
  } else gather();
  document.body.classList.add('riding');
  pointOut();
  paused = false; pauseAudio(false);
  show(null);
  document.activeElement?.blur();
}
// No mission any more. quick: straight on to another.
function drop(quick) {
  if (game) stopGame();
  if (!job) return;
  job = null;
  gang.against(null);
  beacons.mark([]);
  modes();
  if (quick) return;
  hour(save.time);
  if (mode !== 'menu') gather();
}
// Where the next light stands, and the one after.
function pointOut() {
  const { gates, open, goal } = job.job;
  if (!gates || goal[0] !== 'gates' && goal[0] !== 'race') return beacons.mark([]);
  const at = open ? gates.slice(job.gate, job.gate + 2).map(([x, z]) => [x, land.height(x, z), z, 0]) : gates.slice(job.gate, job.gate + 1).map(([u]) => { const p = road.place(wrap(job.was - job.gone + u)); return [p.x, 0, p.z, p.yaw]; });
  job.spots = at;
  beacons.mark(at, !open && at.length);
}
// ---------------------------------------------------------------- games: other ways to play, see games.js
const RIVALS = { Rico: ['#2a62a8', 1, 0, '#19d8ff'], Roxy: ['#e8408f', 1, 8, '#ff1a9c'], Ace: ['#b3121f', 0, 1], Kane: ['#17181b', 0, 6, '#8c1aff'] };
let arcade = null, lastGame = null; // games.js, once it is here
const games_ = () => arcade ? Promise.resolve(arcade) : import('./games.js').then(m => arcade = m);
const G = {
  save, keys, him: () => him(), cars: () => cars, clock: () => clock, refit: () => fit(save.bike, mine()), scene, world, camera, fleet, streets, abroad, here, ride: null, clothes, wheelOut, dressed, night, calm, phone: PHONE,
  get d() { return d; }, get x() { return x; }, get floor() { return floor(); }, get up() { return mode === 'ride' && up(ride, score); }, get wheel() { return up(ride, score) ? score.time : 0; }, get riding() { return mode === 'ride'; },
  get top() { return motor().top * TUNE.top / TUNE.gear; }, get high() { return (ride.height - UP) * UNITS; }, high_: () => renderer.domElement.height,
  toast, chime, buzz, thud, siren: v => { wail = v; }, chopper, cheer: (v = 0.6) => cheer(v), fireworks: n => celebrate(n, true), mph: v => `${mph(v)} ${per()}`,
  pay(cash, text) { save.cash += Math.round(cash); toast(`${text}  +$${Math.round(cash).toLocaleString('en-US')}`, 'good', 1500); kaching(0.35); },
  rumble(v) { if (!calm) shake = Math.max(shake, v * 0.45); }, burn(dt) { if (Math.random() < dt * 30) emit(axle(0.2), V(0, 9, 0), 3, 10); if (!calm) shake = Math.max(shake, 0.25); },
  shove(c) { thud(0.6, 190, 0.2); buzz(40); if (!calm) shake = Math.max(shake, 0.5); scuff(); ride.speed *= 0.93; },
  put(px, pz, yaw) { Object.assign(here, { x: px, z: pz, yaw, bend: 0 }); Object.assign(safe, here, { level: floor() }); been.length = 0; glide.forget(); settle(); fillTraffic(); camYaw = yaw; },
  forget() { if (game) { game.moves.length = 0; game.tried = null; } }, did: name => game.moves.includes(name), moves: () => game.moves.splice(0),
  lastTrick: () => { const n = game.tried; game.tried = null; return n; },
  mate: i => gang.crew.mates[i], best: v => record_(v),
  at(to, side) { d = to; glide.forget(); settle(); x = camX = side; fillTraffic(); follow(); }, race: o => friends.say(o), racers: n => [...friends.all.values()].filter(f => f.race?.n === n).map(f => ({ name: f.card.name, far: f.race.far + (f.race.time || f.race.out || !f.on || !f.race.far ? 0 : f.ride.speed * clamp((performance.now() - f.heard) / 1000, 0, 1)), time: f.race.time, out: f.race.out })), get call() { return call_; },
  rival(name, pace, ahead = 0) {
    if (!name) { gang.against(null); return null; }
    const [paint, kind, wrap_, light] = RIVALS[name], m = gang.against({ name, bike: kind, paint, wrap: wrap_, glow: light, look: dressed(name) }, him(), pace);
    if (ahead) { m.d = m.was = wrap(d + ahead); m.ride.speed = 60; } fit(save.bike, mine()); return m;
  },
  over(r) { if (!game || game.done !== undefined) return; game.done = 1.4; { const b = phone.over(game.def.id, game.def.name, r.won); if (b) r = { ...r, lines: [b, ...r.lines] }; } const d_ = dare?.id === game.def.id && r.score > 0 && dare; if (d_) { const won = game.def.less ? r.score < d_.n : r.score > d_.n; r = { ...r, title: won ? 'You beat your friend' : r.title, lines: [...r.lines, ['Your friend', game.def.read(d_.n)]] }; } game.said = { ...r, best: r.score !== null && r.score > 0 && record_(r.score) }; save.cash += r.cash || 0; store(); if (r.won) { chime([523, 659, 784, 1047]); cheer(0.7); } else thud(0.4, 160, 0.4); toast(r.title, r.won ? 'good' : 'hot', 1600); },
};
// Whether it is better than he ever did.
function record_(v) { const { id, less } = game.def, had = (save.records ||= {})[id]; if (had !== undefined && (less ? v >= had : v <= had)) return false; save.records[id] = v; store(); return true; }
let dare = null, lastBeat = [null, 5]; // a friend's score to beat, from a link
function beat_(where, sec) { lastBeat = [where, sec]; return play('beat'); }
async function play(id) {
  if (!ready || flying_ || play.busy) return;
  if (DEMO) { trail.push(page); return show('full'); }
  play.busy = true;
  try {
    const { gameOf, beatIt } = await games_(), def = id === 'beat' ? beatIt(lastBeat[1], lastBeat[0]) : gameOf(id), w = def.where;
    elsewhere(() => {}); lastGame = id;
    if (w === 'road' || w === 'coast') begin(w === 'coast', null); else { await fly(w.arena ? { ...w, name: def.name } : w, null); if (!abroad.on) return; }
    if (def.hour !== undefined) hour(def.hour);
    G.ride = ride; const at = (w === 'coast' || w.lat !== undefined && !w.exact && id !== 'bridge') && (abroad.on ? abroad.drive : streets).path(here, 40);
    if (at?.length > 1) G.put(at[0].x, at[0].z, Math.atan2(at[0].x - at[1].x, at[0].z - at[1].z));
    G.ride = ride; game = { def, moves: [] }; game.g = def.make(G); modes(); gather(); fillTraffic(); toast(def.name, 'good', 2200);
  } catch (e) { console.error(e); game = null; } finally { play.busy = false; }
}
function stopGame() { const g = game; game = null; wail = 0; chopper(0); g.g?.stop?.(); beacons.mark([]); drawGoal.lit = ''; $('tree').className = ''; gang.against(null); modes(); if (!abroad.arena) hour(save.time); if (mode !== 'menu') gather(); }
function playOn(dt) {
  const { g } = game; G.ride = ride;
  if (game.done !== undefined) { if (game.done !== Infinity && (game.done -= dt) <= 0) { $('tree').className = ''; game.done = Infinity; pause(true); show('over'); } return; }
  g.step(dt); if (!game) return;
  if (mode === 'ride' && free && g.things) for (const o of g.things()) { const dx = o.x - here.x, dz = o.z - here.z, far = Math.hypot(dx, dz); if (far < 2.6 && far > 0.01) { o.x += dx / far * (2.6 - far); o.z += dz / far * (2.6 - far); if (clock > (game.rub || 0)) { game.rub = clock + 0.5; scuff(); buzz(15); } } }
  const t = `n${g.tree || 0}`; if ($('tree').className !== t) $('tree').className = t;
}
function drawGame() {
  const { goal } = game.g, { at } = goal, way = free && !!at, id = way ? `${Math.round(at[0] / 6)},${Math.round(at[1] / 6)}` : '';
  if (id !== drawGoal.lit) { drawGoal.lit = id; beacons.mark(way ? [[at[0], land.height(at[0], at[1]), at[1], 0]] : [], goal.finish); }
  $('way').style.display = way ? '' : 'none'; if (way) $('way').style.transform = `rotate(${(wrapAngle(here.yaw - Math.atan2(here.x - at[0], here.z - at[1])) * 57.3).toFixed(0)}deg)`;
  write('aim', goal.text); write('left', [way && `${Math.round(Math.hypot(here.x - at[0], here.z - at[1]) / UNITS)} m`, goal.left].filter(Boolean).join('  ')); $('left').classList.toggle('late', !!goal.late);
}
function drawGames() {
  if (!arcade) { games_().then(() => page === 'games' && drawGames()); return; }
  const groups = [...new Set(arcade.GAMES.map(g => g.group))];
  $('arcade').innerHTML = groups.map(n => `<h3>${n}</h3><nav class="menu made">${arcade.GAMES.filter(g => g.group === n).map(g => { const best = save.records?.[g.id]; return `<button class="b" data-play="${g.id}"><span>${g.name}<small>${g.about}</small>${best !== undefined ? `<em>Best ${g.read(best)}</em>` : ''}</span></button>`; }).join('')}</nav>`).join('');
}
function drawOver() {
  const r = game?.said; if (!r) return; const best = save.records?.[game.def.id];
  $('overt').textContent = r.title; $('overs').innerHTML = r.lines.map(([a, b]) => `<li><span>${a}</span><b>${b}</b></li>`).join('') + (best !== undefined ? `<li class="best"><span>${r.best ? 'New best' : 'Your best'}</span><b>${game.def.read(best)}</b></li>` : '');
  $('overpaid').textContent = r.cash ? `+$${r.cash.toLocaleString('en-US')}` : ''; $('overagain').dataset.play = game.def.id; $('oversend').hidden = r.score === null || !(r.score > 0) || game.def.id === 'beat'; $('oversent').textContent = '';
}
// ---- What he makes himself, and who comes along: make.js, fetched when it is first wanted.
var maker = null; let making_ = null;
// His place: js/house.js, fetched the first time.
let house = null, homing_ = null;
function homing() {
  return homing_ ||= import('./house.js').then(({ House }) => { house = new House({ $, save, store, show, fly, abroad, wheelOut, swap, toast, drawPage, trophy: top, level: () => levelOf(save.points), chime, kaching,
    park: (x, z, yaw) => Object.assign(park, { x, z, yaw }), ride(i) { swap(i); store(); pause(false); follow(); }, pause: () => pause(true), wash() { dirt = save.dirt = 0; pour(0.5); setTimeout(() => pour(0), 900); store(); } }); if (page) drawPage(); return house; }).catch(e => { homing_ = null; console.error(e); });
}
function making() {
  return making_ ||= import('./make.js').then(({ Maker }) => {
    maker = new Maker({ $, save, store, show, back, phone: PHONE, games: true, bike: () => bike, G, click: () => click(0.4), fly, draw: drawPage,
      pal: b => { pal = b; fit(save.bike, mine()); }, wrapOn: i => { give(save, 'wrap', SHOP.wrap[i].name); putOn(save, 'wrap', i); dressAll(); if (showroom) paint(); },
      named(i, n) { TRICKS[i].ground.short = TRICKS[i].air.short = n; shownAir = null; },
print(c) { PRINT.image.value ||= new THREE.CanvasTexture(c); PRINT.image.value.colorSpace = THREE.SRGBColorSpace; PRINT.image.value.anisotropy = 8; PRINT.image.value.needsUpdate = true; PRINT.on.value = 1; },
      coats(hex) { gang.riders.forEach((who, i) => { const look = { ...dressed(who.name), ...hex && { top: hex } }; if (JSON.stringify(look) !== JSON.stringify(who.look)) { gang.riders[i] = { ...who, look }; gang.puppets[i].change(wheelOut(who.bike), gang.riders[i]); } }); },
      spot() { const at = abroad.on && !abroad.arena && !abroad.dunes ? abroad.whereabouts(here.x, here.z) : null, best = Math.max(1, (at && Object.values(save.cities || {}).length && wheelieAt(at)) || save.best || 1).toFixed(1); return at ? { hash: `s=${at.lat.toFixed(5)},${at.lon.toFixed(5)},${here.yaw.toFixed(2)},${best}`, text: `Beat my ${best} second wheelie on this street in Rearbound` } : { hash: `b=${best}`, text: `Beat my ${best} second wheelie in Rearbound` }; },
      beat: beat_, dare(id, n) { const g = arcade?.gameOf(id); return g && n > 0 && n < 1e6 ? { text: `A friend got ${g.read(n)} in ${g.name}. Beat it.`, do: 'Play', take: () => { dare = { id, n }; play(id); } } : null; } });
    if (page) drawPage(); return maker;
  }).catch(e => { making_ = null; console.error(e); });
}
const wheelieAt = at => { const o = { cities: { ...save.cities } }; const w = wheelie(o, at, 1); return w ? 0 : Object.entries(save.cities).find(([c]) => c === cityOf(at))?.[1]; };
// What a friend's link brought.
async function unfold() { const hash = location.hash; if (!/^#[a-z]=/.test(hash)) return; history.replaceState(null, '', location.pathname + location.search); if (DEMO) return; if (hash[1] === 'g') await games_(); await making(); if (page === 'title') maker.open(hash); }
// Steering by leaning the phone. iPhones ask him first.
let tilted = 0, tiltOff = null;
const lean_ = e => { const a = (screen.orientation?.angle ?? window.orientation ?? 0), v = a === 90 ? e.beta : a === 270 || a === -90 ? -e.beta : e.gamma; if (v === null || v === undefined) return; const t = clamp(v / 27, -1, 1), s = Math.sign(t) * Math.max(0, Math.abs(t) - 0.07) / 0.93; tilted += (s - tilted) * 0.4; };
async function tiltOn(on) { try { if (on && typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission && await DeviceOrientationEvent.requestPermission() !== 'granted') on = false; } catch { on = false; } save.tilt = on; store(); tilted = 0; removeEventListener('deviceorientation', lean_); if (on) addEventListener('deviceorientation', lean_); if (page) drawPage(); }
// A trophy he has just won: one at a time, and not in the middle of something.
let stampAt = 0, cupAt = 0; const cups = [];
function trophies() {
  if (clock < cupAt && cupAt - clock < 3) return;
  cupAt = clock + 1;
  const now = earned(save);
  if (now.length) { for (const t of now) { save.cash += t.cash; cups.push(t); } store(); }
  if (!cups.length || toastUp || mode !== 'ride' || ride.air || job?.over) return;
  const t = cups.shift();
  toast(`Trophy: ${t.name}  +$${t.cash.toLocaleString('en-US')}`, 'good', 2800); chime([523, 659, 784, 1047, 1319]); kaching(0.5); buzz([20, 30, 40]);
  celebrate(2, !DEMO);
}
function watch(dt) {
  trophies(); street_(); { const on = abroad.on && mode !== 'menu'; write('street', on ? abroad.trouble && abroad.edge(here.x, here.z) ? 'Loading the road ahead' : streetNow : mode === 'ride' ? explore.line : ''); }
  if (!abroad.on && mode === 'ride' && !job && !game) exploring(dt); else explore.lap = null;
  along_(dt); thrill(dt); nature_(dt);
  const spot = rearSpot(0.9);
  if (mode === 'ride' && !ride.air) spot.y = floor() + 0.95; else spot.copy(bike.rear.getWorldPosition(V(0, 0, 0)));
  beacons.group.visible = true;
  beacons.draw(spot, mode === 'ride' && view !== EYES ? shine : null, clock, ride.speed, camera.position);
  const got = beacons.step(clock, axle(ride.height * UNITS - 2), free && !abroad.on && mode === 'ride' && !job, save.coins, night.value);
  if (got >= 0) found(got);
  if (mode === 'ride') {
    if (up(ride, score)) second.up += dt;
    second.far += ride.speed * dt;
    if ((second.t += dt) > 1) { daily('up', second.up); daily('miles', second.far / UNITS / 1609.34); second = { up: 0, far: 0, t: 0 }; }
  }
  if (game) playOn(dt);
  if (abroad.on && !abroad.arena && !abroad.dunes && clock > stampAt) { stampAt = clock + 1; const s = pass(save, abroad.whereabouts(here.x, here.z)); if (s) { save.cash += 500; if (!s.left) { give(save, 'wrap', GIFT[s.place.id]); save.cash += 5000; celebrate(6, true); } store(); toast(s.left ? `Stamp: ${s.name}. ${s.of - s.left} of ${s.of}  +$500` : `${s.place.name} finished. ${GIFT[s.place.id]} wrap is yours  +$5,500`, 'good', 3200); chime([659, 784, 988, 1319]); kaching(0.5); } } else if (!abroad.on) stampAt = 0;
  if (!job) return;
  if (job.over) { if ((job.over -= dt) <= 0) { job.over = Infinity; settled(); } return; }
  if (job.wait > 0) {
    const n = Math.ceil(job.wait); job.wait -= dt;
    if (n !== job.beep) { job.beep = n; toast(job.job.drag && n > 3 ? 'Burn it: warm the tire' : `${n}`, 'good', job.job.drag && n > 3 ? 1100 : 900); if (n <= 3) chime([392]); }
    if (job.wait > 0) return;
    toast('Go!', 'good', 900); chime([784, 1047]);
  }
  job.gone += gap(job.was, d); job.was = d;
  const lifted = mode === 'ride' && up(ride, score), m = job.rival;
  job.run = lifted ? job.run + ride.speed * dt / UNITS : score.time > 0 ? job.run : 0;
  if (job.job.cops && !job.called && job.time > 2.5 && mode === 'ride') { job.called = true; traffic.summon(onRoad()); }
  job.passed = false;
  const before = job.n;
  job.step(dt, { up: lifted, wheel: lifted ? score.time : 0, cash: score.cash, mult: multiplier(score), run: job.run, gone: job.gone, x: free ? here.x - Math.sin(here.yaw) * 3 : 0, z: free ? here.z - Math.cos(here.yaw) * 3 : 0, rival: m && { up: m.lifted, gone: m.gone + 14 * !!m.race } });
  if (job.passed) { pointOut(); chime([659, 988]); buzz(20); }
  else if (job.n > before && !['wheelie', 'mult', 'paid', 'far', 'race'].includes(job.job.goal[0])) chime([880]);
  if (job.state !== 'on') {
    job.over = job.state === 'won' ? 1.5 : 1.1;
    if (job.state === 'won') { toast('Mission done!', 'good', 2000); chime([523, 659, 784, 1047]); cheer(0.7); if (!calm) kick = 1; } else { toast(job.why, 'hot', 2000); thud(0.4, 160, 0.4); }
  }
}
// It is over: what he gets for it.
function settled() {
  const { job: j, stars, time } = job, won = job.state === 'won', had = save.stars[j.id] || 0, n = stars.filter(Boolean).length, gifts = [];
  let cash = 0;
  if (won) {
    cash = had ? Math.round(j.cash / 4) + Math.max(0, n - had) * Math.round(j.cash / 4) : j.cash + (n - 1) * Math.round(j.cash / 4);
    save.cash += cash;
    const before = total(save.stars);
    save.stars[j.id] = Math.max(had, n);
    if (!had) for (const [kind, name] of [j.gift, j.bonus].filter(Boolean)) { give(save, kind, name); gifts.push(kind === 'who' ? `New rider: ${name}` : `New ${{ rim: 'rims', trail: 'light trail' }[kind]}: ${name}`); }
    for (const m of MODES) if (before < m.stars && total(save.stars) >= m.stars) gifts.push(`New for fun: ${m.name}`);
    if (!save.learned) { save.learned = save.gas = true; }
    count('jobs'); daily('jobs', 1);
    kaching(0.8);
  }
  outcome = { id: j.id, won, why: job.why, stars, cash, gifts, ended: time };
  store();
  pause(true);
  show('result');
}
// Places to find round the city, and laps of the motocross park.
const explore = new Explore(save);
function exploring(dt) {
  const [px, pz] = free ? [here.x, here.z] : spotAt(d, x), p = explore.look(dt, px, pz);
  if (p) {
    const all = !explore.left; save.cash += FIND + (all ? ALL_ : 0); store();
    toast(all ? `${p.name}. You found every place!  +$${(ALL_ + FIND).toLocaleString('en-US')}` : `Found: ${p.name}  +$${FIND}`, 'good', all ? 5000 : 2800); if (all) celebrate(6, true); chime([523, 659, 784, 1047]); kaching(0.5); buzz([20, 30, 20]);
  }
  const r = free && explore.race(dt, px, pz); if (!r) return;
  if (r.medal) { save.cash += r.medal.cash; celebrate(4, true); kaching(0.8); } store();
  toast(r.medal ? `${r.medal.name}! ${clockOf(r.lap)}  +$${r.medal.cash.toLocaleString('en-US')}` : r.best ? `New best lap ${clockOf(r.lap)}` : `Lap ${clockOf(r.lap)}`, 'good', 3600); chime(r.best ? [659, 784, 988, 1319] : [784, 988]);
}
function drawNear() {
  const c = $('near_'), w = innerWidth * Math.min(2, devicePixelRatio) < 900 ? 600 : 760; if (c.width !== w) { c.width = w; c.height = Math.round(w * 4800 / 3800); }
  const [px, pz, yaw] = free ? [here.x, here.z, here.yaw] : [...spotAt(d, x), wrapAngle(place(d).yaw - heading)];
  drawMap(c, save, abroad.on ? null : { x: px, z: pz, yaw });
  $('nearsaid').textContent = `${save.spots.length} of ${PLACES_.length} places found. $${FIND} each for riding there${save.mx.best ? `. Best lap of the park ${clockOf(save.mx.best)}` : ''}`;
  $('nearby').innerHTML = PLACES_.map(p => `<button data-near="${p.id}"${save.spots.includes(p.id) ? ' class="on"' : ''}>${p.name}</button>`).join('');
}
function goNear(id) {
  const p = PLACES_.find(p => p.id === id); if (!p) return; if (DEMO) { trail.push(page); return show('full'); }
  elsewhere(() => { begin(true); const [gx, gz, yaw] = p.go; Object.assign(here, { x: gx, z: gz, yaw, bend: 0 }); Object.assign(safe, here, { level: 0 }); settle(); gang.send(); explore.send(id); toast(p.name, '', 1800); });
}
function found(i) {
  save.coins.push(i);
  const n = save.coins.length, prize = { 10: ['rim', 'Chrome', 'Chrome rims'], 20: ['trail', 'Rainbow', 'a rainbow trail'], 30: ['glow', 'Rainbow', 'rainbow wheel lights'] }[n];
  save.cash += 100;
  if (prize) give(save, prize[0], prize[1]);
  toast(prize ? `Hidden coin ${n} of ${COINS}: ${prize[2]}!` : `Hidden coin ${n} of ${COINS}  +$100`, 'good', prize ? 4000 : 2200);
  chime(prize ? [523, 659, 784, 1047] : [988, 1319]); kaching(0.4); buzz([20, 30, 20]);
  store();
}
// One line in the corner: which way, how it is going, and how long is left.
function drawGoal() {
  const e = !job && !game && mode !== 'menu' && talk.errand, on = (!!job || !!game) && mode !== 'menu' || !!e, el = $('goal');
  if (el.classList.contains('on') !== on) el.classList.toggle('on', on);
  if (!job && !game && drawGoal.lit && !e) { drawGoal.lit = ''; beacons.mark([]); }
  if (!on) return;
  if (e) { // somebody's errand
    if (e.people.mate !== e.f) e.people.where(e.f, e.at);
    const { text, at } = talk.goal(here.x, here.z), look = mode === 'foot' ? walker.turn : here.yaw, id = at ? `${text}${Math.round(at[0] / 6)},${Math.round(at[1] / 6)}` : '';
    if (id !== drawGoal.lit) { drawGoal.lit = id; beacons.mark(at ? [[at[0], Math.max(0, land.height(at[0], at[1])), at[1], 0]] : []); }
    $('way').style.display = at && free ? '' : 'none';
    if (at) $('way').style.transform = `rotate(${(wrapAngle(look - Math.atan2(here.x - at[0], here.z - at[1])) * 57.3).toFixed(0)}deg)`;
    write('aim', text); write('left', at ? `${Math.round(Math.hypot(here.x - at[0], here.z - at[1]) / UNITS)} m` : ''); $('left').classList.remove('late');
    return;
  }
  if (game) return drawGame();
  const g = job.spots?.[0], way = free && g && job.state === 'on';
  $('way').style.display = way ? '' : 'none';
  if (way) $('way').style.transform = `rotate(${(wrapAngle(here.yaw - Math.atan2(here.x - g[0], here.z - g[2])) * 57.3).toFixed(0)}deg)`;
  const kind = job.job.goal[0], far = way ? Math.hypot(here.x - g[0], here.z - g[2]) / UNITS : kind === 'race' ? (job.job.gates[0][0] - job.gone) / UNITS : 0;
  write('aim', job.state === 'won' ? 'Done' : job.line);
  write('left', [far > 0 && `${Math.round(far)} m`, job.left !== null && `${Math.floor(job.left / 60)}:${String(Math.floor(job.left % 60)).padStart(2, '0')}`].filter(Boolean).join('  '));
  $('left').classList.toggle('late', job.left !== null && job.left < 10);
}
modes(); reckon(); suit();
$('rydnote').hidden = !shop.open;
if (shop.open && !TEST && save.rydkey) deal('me', {});
function begin(open = false, to = friends.riding.find(f => f.past.at(-1).world === +open)) {
  if (!ready) return;
  drop();
  if (open !== free || abroad.on) travel(open);
  setOff(to);
}
function setOff(to) {
  startAudio();
  if (PHONE && !native) { try { document.documentElement.requestFullscreen?.().catch(() => {}); } catch {} stayAwake(); }
  mode = 'ride';
  gather();
  document.body.classList.add('riding');
  show(null);
  camX = x;
  if (to) catchUp(to); // a friend is out there already
  else if (friends.room?.seat) { // or may be just now: not on the same spot
    const n = friends.room.seat % 8, s = Math.sin(here.yaw), c = Math.cos(here.yaw), side = [0, -7, 7, 0][n % 4], back = n * 7, to = [here.x + s * back + c * side, here.z + c * back - s * side];
    if (!free) { d = wrap(d - back); camX = x = 7 + (side > 0 ? 7 : side); } else if (land.roomy(...to)) [here.x, here.z] = to;
  }
  document.activeElement?.blur();
}

// ---------------------------------------------------------------- main loop
// What he hears around him: the sea, the city, open country, the crowd, and the tunnel's walls.
let hum = 0;
function surroundings() {
  if (clock < hum) { if (clock > hum - 1) return; }
  hum = clock + 0.15;
  const p = axle(), at = onRoad(), riding = mode === 'ride', deep = Math.abs(at.x) < EDGE && at.d > TUNNEL.from && at.d < TUNNEL.to;
  surface(ride.air || !riding ? null : free && land.loose(p.x, p.z) ? 'dirt' : 'road');
  const sea = abroad.on ? 0 : clamp((p.x - 200) / 160, 0, 1), city = abroad.on ? abroad.busy(p.x, p.z) : clamp(1 - Math.max(p.z - SOUTH, NORTH - p.z, Math.abs(p.x) - EDGE_OF_TOWN - 60) / 120, 0, 1), fans = clamp(1 - (abroad.on ? abroad : people).nearest / 90, 0, 1), seen = riding && (ride.air > 0.3 || ride.show || up(ride, score));
  const in_ = mode === 'foot' && rooms.inside ? 0.25 : 1;
  around({ sea: deep ? 0 : sea * in_, city: deep ? 0 : city * in_, country: deep ? 0 : clamp(1 - sea - city, 0, 1), crowd: fans * (seen ? 1 : 0.35), tunnel: deep ? 1 : 0 });
  if (seen && fans > 0.45 && !cheered) { cheered = true; cheer(0.35 + fans * 0.4); if (Math.random() < 0.5) whistle(0.35); } else if (!seen || fans < 0.1) cheered = false;
}
let cheered = false;
let last = performance.now(), spare = 0, slow = 0;

let dirt = clamp(save.dirt ?? 0.22, 0, 1), washing = 0; // 0 to 1, on the bike. washing: seconds left of the hose
// Every crash leaves its marks on that bike.
const scratch = much => { (save.scuffs ||= {})[save.bike] = clamp((save.scuffs[save.bike] || 0) + much, 0, 1); save.dirt = Math.round(dirt * 100) / 100; };
function weather(dt) {
  { // it gathers as he rides, quickest off the road, and rain washes most of it off again
    const off = free && !ride.air && mode === 'ride' && land.loose(here.x, here.z), goal = off ? 1 : storm.value ? 0.3 : 0.75;
    dirt += (goal - dirt) * Math.min(1, dt * ride.speed * (off ? 0.0011 : storm.value ? 0.0009 : 0.00012));
  }
  snowfall.uniforms.night.value = night.value;
  const at = onRoad(), dry = mode === 'foot' && !!rooms.inside || Math.abs(at.x) < EDGE && at.d > TUNNEL.from && at.d < TUNNEL.to, strike = shower.update(dt, camera, dry, !free || Math.abs(at.x) < EDGE + 4, renderer.domElement.height);
  snowfall.update(dt, camera, dry, renderer.domElement.height);
  if (strike) thunder(strike, 0.4 + (1 - strike) * 3);
  pour(storm.value && mode !== 'menu' ? dry ? 0.12 : 0.75 + clamp(ride.speed / 300, 0, 0.25) : 0);
}
// Where he is, for the picture: see glide.js.
const glide = new Glide(), spot_ = () => ({ ride, d, x, heading, px: here.x, pz: here.z, yaw: here.yaw });
const sit_ = o => { d = o.d; x = o.x; heading = o.heading; here.x = o.px; here.z = o.pz; here.yaw = o.yaw; };
function between(draw) {
  if (mode !== 'ride') { glide.forget(); return draw(); }
  const o = glide.to(spot_(), clamp(spare / STEP, 0, 1));
  sit_(o);
  try { draw(); } finally { sit_(glide.back(o)); }
}
const watched_ = () => { const e = bike.root.matrixWorld.elements; return { x: e[12], y: e[13], z: e[14], up: mode === 'ride' && (ride.air > 0.3 || ride.show || up(ride, score) || clock - honked < 2) }; };
function tick(dt, undoing = false) {
  clock += dt; roadLevel.value = abroad.on ? floor() : 0; if (abroad.on) recentre();
  if (undoing) nitro = 0; else if (mode === 'ride') {
    readInput(dt);
    flowing(dt);
    spare = Math.min(spare + dt, 0.1);
    while (spare >= STEP && mode === 'ride') { spare -= STEP; glide.note(spot_()); step(); }
  } else if (nitro = 0, want.on = false, mode === 'crash' && (crashTimer -= dt) <= 0) recover(); else if (mode === 'foot') onFoot(dt);
  const pushed = mode === 'ride' && (ride.boost || ride.air && ride.lift > 0.01);
  rush += ((pushed ? 1 : 0) - rush) * Math.min(1, dt * (pushed ? 8 : 1.1));
  rush = Math.max(rush, 0.75 * nitro);
  dash.value = (dash.value + dt * (0.9 + rush * 3)) % 1000;
  shown += (Math.max(ride.speed, ride.owed * UNITS) - shown) * Math.min(1, dt * 10); // the speed he is being given, not what the climb leaves him
  empower(undoing ? 0 : dt);
  if (undoing) fleet.draw(0, onRoad().d, busy_()); else drive(dt);
  tumble(dt);
  between(() => { drawBike(dt); accessorize(dt); const b = pillion(); if (b) { if (mode === 'ride') b.draw(dt, bike.root.matrixWorld, ride, clock); else b.figure.group.visible = false; } maker?.ride(dt, bike.root.matrixWorld, ride, clock, mode === 'ride' && !game?.g.buddy, !!pal); });
  rideAlong(dt);
  watch(dt);
  if (abroad.on) abroad.tick(dt, mode === 'foot' ? { x: walker.x, y: walker.y, z: walker.z, up: false } : watched_(), clock); else
  if (mode === 'foot') people.update(dt, clock, rooms.inside || walker.y > 8 ? { x: walker.x, y: -99, z: walker.z, up: false } : { x: walker.x, y: walker.y, z: walker.z, up: false }); else
  people.update(dt, clock, watched_());
  if ((rain.value || snow.value) && mode === 'ride' && !ride.air && ride.speed > 22 && !(free && Math.abs(onRoad().x) > EDGE)) puff(axle(0.3), velocity().multiplyScalar(0.55).add(V(0, 3 + ride.speed * 0.05, 0)), dt * ride.speed * (storm.value ? 0.5 : 0.28), 0.5);
  moveSparks(dt);
  movePuffs(dt);
  blow(dt);
  between(() => { placeCamera(dt); follow(dt); });
  weather(dt); passing(dt);
  trace(dt);
  surroundings();
  updateAudio(ride.speed, input.throttle, ride.scraping && mode === 'ride', mode === 'ride', ride.burn > 0.4 ? 0.7 + 0.3 * ride.heat : Math.max(ride.slip, ride.skid, ride.slide * 1.6), (ride.rearSpin || 0) * UNITS, input.palm, BIKES[save.bike].whine);
  draw();
  teach();
}
// Watching the last few seconds again.
// Something worth keeping: put aside a moment later, so that how it ended is on it too.
let keep_ = null; const goodOne = (worth, name) => { phone.post(worth, name); battle.add(worth); if (!keep_ || worth > keep_.worth) keep_ = { worth, name, at: clock + 0.9 }; };
const remember = dt => { if (keep_ && clock > keep_.at) { tape.mark(keep_.worth, keep_.name); keep_ = null; } tapeOn(dt); };
const tapeOn = dt => tape.take(dt, [bike.root, rider.group, underBike, underWheel, ...gang.shown()], { d: onRoad().d, air: ride.air > 0.12 || mode === 'crash', middle: V(0, 2.4, -1.6).applyMatrix4(bike.root.matrixWorld) });
let seenFrom = 0, filming = false; // how far off the camera is focused, if it is, and whether it is being saved
function again(real) {
  const o = tape.step(real, camera); movie?.tick();
  if (o.over && filming) { filming = false; return cut(); }
  clock += o.dt;
  seenFrom = o.focus;
  if (o.cut) lens.was.set(1e9, 0, 0);
  rider.showHead(true); beacons.group.visible = false; if (ghost.group) ghost.group.visible = false; echoes.hide(); twister.hide(); meteors.hide(); flames.hide(); fireworks.points.visible = false;
  world.tick(o.dt, camera);
  world.follow(o.middle, Math.atan2(-o.way.x, -o.way.z), free ? o.dt : undefined);
  fleet.eye.copy(camera.position);
  fleet.draw(o.dt, o.d, busy_());
  { const him = { x: o.middle.x, y: o.middle.y, z: o.middle.z, up: true }; if (abroad.on) abroad.tick(o.dt, him, clock); else people.update(o.dt, clock, him); }
  moveSparks(o.dt); movePuffs(o.dt);
  weather(o.dt); siren(0);
  wind.material.opacity = 0;
  paint();
}
function loop(now) {
  requestAnimationFrame(loop);
  const real = (now - last) / 1000;
  last = now;
  if (document.hidden || lost) return;
  phone.tick(Math.min(real, 0.05)); listen();
  if (tape.on) return again(Math.min(real, 0.05));
  if (showroom) { clock += Math.min(real, 0.05); if (washing > 0) { washing -= real; dirt = Math.max(0, dirt - real * 0.75); if (washing <= 0) { dirt = save.dirt = 0; pour(0); store(); drawPage(); } } return paint(); }
  if (paused || mode === 'menu') return; // the picture on the main menu doesn't move
  pace += (1 - pace) * Math.min(1, real * 1.6);
  const undoing = rewind(Math.min(real, 0.05));
  world.tick(Math.min(real, 0.05), camera, axle(floor()));
  // Time stretches at the top of a big jump, while he is up to something.
  const apex = save.slowmo && !calm && mode === 'ride' && ride.air > 0.35 && ride.air + ride.left > 1.5 && Math.abs(ride.rise) < 3.4 && (Math.abs(ride.flip) > 1 || Math.abs(ride.turned) > 1 || tricks.some(k => k.on));
  moment = mode === 'ride' ? Math.max(0, moment - Math.min(real, 0.05)) : 0;
  const crawl = want.on ? 0.32 : apex ? 0.42 : moment > 0 ? 0.45 : 1;
  bullet += (crawl - bullet) * Math.min(1, real * (crawl < 1 ? 9 : 5));
  tick(Math.min(real, 0.05) * (mode === 'crash' ? pace : bullet), undoing);
  paint();
  if (mode !== 'foot' && !undoing) { remember(Math.min(real, 0.05) * (mode === 'crash' ? pace : bullet)); remembered(); }
  // Drop the bike's reflection, then resolution, then shadows, if the device can't keep up. A steady 30 fps
  // (low power mode) is left alone.
  // One very long frame is a hiccup, but several in a row are not.
  slow = real > 1 / 27 ? slow + (real < 0.5 ? 1 : 8) : Math.max(0, slow - 0.5);
  if (slow > 45) {
    slow = 0;
    if (mirror.around.value) mirror.whole = false; else if (save.looks !== 'high' && lens.on && !recording()) { lens.level--; if (lens.level) save.level = lens.level; }
    else if (mirror.used) mirror.on = false;
    else if (ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.8); resize(); } else world.cheaper();
  }
}
// Prepare every material and draw one frame behind the loading screen, so the first second is smooth. A few at a time:
// all at once can keep a slow graphics chip busy for so long that the phone takes it away.
loading.part('build', 900);
tick(1 / 60);
world.tick(1, camera);
furnish(FRONTS[0]); rooms.update(1, FRONTS[0].x, FRONTS[0].z, scene); footShadow.visible = prop.visible = true; // so that a shop's paint is ready too
const looks = new Map(), batches = [];
scene.traverse(o => { if (o.material) looks.set([[o.material].flat().map(m => m.userData.same || m.uuid), o.isInstancedMesh, !!o.instanceColor, o.isSkinnedMesh, mirror.shows(o)].join(), o); });
for (const [target, list] of [[null, [...looks.values()]], [mirror.target, [...looks.values()].filter(o => mirror.whole && (night.value || rain.value) || night.value && mirror.shows(o))]]) while (list.length) batches.push([target, list.splice(0, 6)]);
for (const [i, [target, list]] of batches.entries()) {
  renderer.setRenderTarget(target); // the reflection on the road needs its own version of a material
  const done = renderer.compileAsync({ traverse: each => list.forEach(each), traverseVisible() {} }, camera, scene).catch(() => {}); // as much of a scene as it looks at
  renderer.setRenderTarget(null);
  await Promise.race([done, new Promise(ok => setTimeout(ok, 8000))]);
  renderer.getContext().getError(); // waits for the chip to catch up
  loading.part('warm', 700 * (i + 1) / batches.length);
}
gang.rehearse(true);
paint();
gang.rehearse(false);
rooms.clear(); rooms.update(0); footShadow.visible = prop.visible = false;
show('title');
ready = true;
$('start').disabled = false;
loading.done();
if (!save.muted) prime();
last = performance.now();
requestAnimationFrame(loop);
import('./sky.js').then(m => { sky = new m.Sky(scene); sky.step(0, { x: 0, y: 0, z: 0, yaw: 0 }, false, {}); });
friends.card = card();
if (save.tilt) tiltOn(typeof DeviceOrientationEvent !== 'undefined' && !DeviceOrientationEvent.requestPermission);
if (!DEMO && (save.mine || save.paint || save.crewname || save.crewcoat || save.pal || save.dog)) making();
unfold(); addEventListener('hashchange', () => { if (page === 'title') unfold(); });

// The picture on the main menu stands still, so the garage and the open world are made ready behind it, a bit at a time.
// That way neither stutters the first time he goes there.
const ahead = [
  () => { studio.open(clock); studio.draw(clock, tall, 0, true); studio.close(); },
  () => BIKES.forEach((_, i) => wheelOut(i)),
  () => {
    const whole = renderer.getViewport(new THREE.Vector4());
    renderer.setViewport(0, 0, 48, 48);
    world.rehearse(() => renderer.render(scene, camera));
    renderer.setViewport(whole);
  },
];
setTimeout(function next() {
  if (mode === 'menu' && page === 'title' && !document.hidden && !lost) try { ahead.shift()(); } catch {} // it all happens again, for real, when he goes there
  if (ahead.length) setTimeout(next, 500);
}, 1500);

// Used by tests/browser.js
window.game = { world, get sky() { return sky; }, blast, crash, hat: n => { give(save, 'head', n); putOn(save, 'head', SHOP.head.findIndex(o => o.name === n)); dressAll(); }, wild, treats, phone, show, stick, play, get playing() { return game; }, G, abroad, fly, get chart() { return chart; }, dressAll, kit, thrills, finery, begin, round, kerbside, ghost, pool, suit, hour, get gold() { return goldCar; }, set goldAt(v) { goldAt = v; }, set film(n) { film_ = n; }, act, honk, flames, fireworks, puffs, trophies, get heading() { return heading; }, set heading(v) { heading = v; }, get kickoff() { return kickoff; }, rewind, remembered, launch, echoes, twister, meteors, get powers() { return { neon, past, charge }; }, paint, walker, rooms, walls, talk, people, furnish, getOff, getOn, dismount, saddle, lift, greet, knocked, FRONTS, get near() { return near; }, get hop() { return hop; }, get fallen() { return fallen; }, get park() { return park; }, fleet, streets, tape, lens, scene, remember, again, rider, gang, friends, take: take_, drop, get job() { return job; }, get flow() { return { flow, nitro, moment, bullet }; }, set flow(n) { flow = n; }, beacons, get state() { return { mode, d, x, heading, ride, score, save, cars, ratio, free, here, safe, bike }; }, land, input, world, camera, tick(dt, back) { world.tick(dt, camera); tick(dt, back); }, set(o) { if ('d' in o) d = o.d; if ('x' in o) x = camX = o.x; if ('view' in o) view = o.view; }, render: paint, get page() { return page; }, get body() { return body; }, get doll() { return doll; }, legs, tricks, pause(p) { paused = p; }, halt() { if (mode !== 'menu' && !paused) pause(true); }, info: renderer.info };

// Installable, and playable offline, when hosted on its own site.
if (self === window.top && 'serviceWorker' in navigator && location.protocol === 'https:') {
  document.head.insertAdjacentHTML('beforeend', '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icons/icon-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">');
  navigator.serviceWorker.register('sw.js').catch(() => {});
  // A button in the settings, unless he has opened it from there already. Android asks by itself; on an iPhone he has to do it by hand.
  const row = $('install'), apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  if (!navigator.standalone && !matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches) {
    let offer = null;
    row.hidden = !(PHONE || apple);
    addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; row.hidden = false; });
    addEventListener('appinstalled', () => { row.hidden = true; });
    row.addEventListener('click', () => {
      if (offer) { offer.prompt(); offer = null; return; }
      row.querySelector('small').textContent = apple ? 'Tap the Share button (the square with an arrow), then Add to Home Screen' : 'Open the browser menu, then tap Add to Home screen or Install app';
    });
  }
}
