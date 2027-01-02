// Little Red Bird: ties the world, the bird, the camera and the buttons together.
import * as THREE from '../vendor/three.module.min.js';
import { time, data, loaded, progress } from './nature.js';
import { W, near, heightAt, surfaceAt, floorAt, buildTerrain } from './terrain.js';
import { buildSky } from './sky.js';
import { buildTrees } from './trees.js';
import { buildPlants } from './plants.js';
import { buildWater, buildFences, buildBranch, buildDrift, buildButterflies, buildFlocks } from './scenery.js';
import { Bird, SIZE } from './bird.js';
import { Stars } from './stars.js';
import { Sound } from './audio.js';

const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const mobile = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Things we remember between visits ---------- */
const KEY = 'little-red-bird', save = { music: true, sound: true, obstacles: true, help: true, slow: false, weather: true, total: 0, seen: false };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* private browsing: nothing is remembered */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* as above */ } };

const sound = new Sound(); sound.music = save.music; sound.fx = save.sound;

async function boot(models) {
  const canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, context: canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }) });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .12, 1400);

  const sky = buildSky(scene, renderer, mobile), trees = buildTrees(scene, renderer, mobile), plants = buildPlants(scene, trees, mobile, models);
  const fences = buildFences(scene, trees.all.filter(t => !t.small)), water = buildWater(scene, renderer, mobile, () => plants.floor), tiles = [...buildTerrain(scene, mobile), ...water.list, ...fences]; buildDrift(scene, mobile);
  const butterflies = buildButterflies(scene), flocks = buildFlocks(scene), bird = new Bird(scene), stars = new Stars(scene, trees.open);

  const PERCH = new THREE.Vector3(0, heightAt(0, 0) + 4.3, 0), branch = buildBranch(); branch.position.copy(PERCH); scene.add(branch);
  tiles.push({ mesh: branch, x: 0, z: 0 });

  /* ---------- State ---------- */
  const pos = PERCH.clone(), vel = new THREE.Vector3(), cam = new THREE.Vector3(), aim = new THREE.Vector3();
  let mode = 'menu', yaw = 0, vy = 0, turn = 0, bank = 0, pitch = 0, speed = 0, camYaw = 0, sinceFlap = 9, air = 0, bumped = 0, count = 0, frame = 0, shift = 1, settle = 0;
  const SIT = .53 * SIZE;                       // how high her middle is above the branch
  const input = { left: false, right: false, keyL: false, keyR: false, drag: 0, held: false, again: 0 };

  function applySettings() {
    sound.set(save.music, save.sound); trees.setObstacles(save.obstacles); sky.weather.change = save.weather; stars.obstacles = save.obstacles; for (const f of fences) f.mesh.visible = save.obstacles;
    for (const b of document.querySelectorAll('[data-set]')) b.setAttribute('aria-checked', save[b.dataset.set]);
    $('music').textContent = save.music ? 'Music: on' : 'Music: off'; $('music').setAttribute('aria-pressed', save.music); keep();
  }

  /* ---------- Messages ---------- */
  let sayTimer = 0, hint = -1; const coarse = matchMedia('(pointer: coarse)').matches;
  const say = (text, secs = 3.5) => { $('say').textContent = text; $('say').classList.add('on'); sayTimer = secs; };
  const hush = () => { sayTimer = 0; $('say').classList.remove('on'); };
  const HINTS = [coarse ? 'Tap anywhere to flap your wings' : 'Press SPACE or click to flap your wings', coarse ? 'Hold an arrow to turn' : 'Use the arrow keys to turn', 'Fly to the golden stars!'];
  const PRAISE = ['Lovely flying!', 'Beautiful!', 'What a clever bird!', 'Wonderful!', 'So many stars!'];

  /* ---------- Screens ---------- */
  const show = (id, on) => { $(id).hidden = !on; };
  let sheetFrom = null;
  function sheet(id) { for (const s of ['paused', 'settings']) show(s, s === id); $('menu').inert = $('hud').inert = !!id; if (id) $(id).querySelector('button').focus({ preventScroll: true }); }
  function release() { Object.assign(input, { left: false, right: false, keyL: false, keyR: false, drag: 0, held: false }); $('left').classList.remove('down'); $('right').classList.remove('down'); pointers.clear(); }
  function toMenu() {
    mode = 'menu'; document.body.className = 'menu'; sheet(null); show('hud', false); show('menu', true); hush(); release(); stars.clear();
    pos.copy(PERCH); pos.y += SIT; yaw = camYaw = vy = turn = bank = pitch = speed = 0; shift = 1; settle = 0; vel.set(0, 0, 0); count = 0; $('count').textContent = 0;
    $('total').hidden = !save.total; $('total').textContent = `${save.total} star${save.total === 1 ? '' : 's'} collected so far`; placeMenuCamera();
  }
  function play() {
    mode = 'play'; document.body.className = 'play'; show('menu', false); show('hud', true); air = 0; sinceFlap = 0; vy = 3.4; input.again = .6; bird.flap(); bird.chirp(); sound.chirp(); sound.flap(); settle = 0;
    hint = save.seen ? 2 : 0; say(HINTS[hint], 7); document.activeElement?.blur();
  }
  function pause() { if (mode !== 'play') return; mode = 'paused'; release(); sheet('paused'); }
  function resume() { mode = 'play'; sheet(null); document.activeElement?.blur(); }
  function openSettings(from) { sheetFrom = from; sheet('settings'); }

  const on = (id, f) => $(id).addEventListener('click', () => { sound.start(); sound.click(); f(); });
  on('play', play); on('open-settings', () => openSettings(null)); on('pause-settings', () => openSettings('paused')); on('close-settings', () => sheet(sheetFrom));
  on('pause', pause); on('resume', resume); on('home', toMenu); on('music', () => { save.music = !save.music; applySettings(); });
  for (const b of document.querySelectorAll('[data-set]')) b.addEventListener('click', () => { sound.start(); save[b.dataset.set] = !save[b.dataset.set]; applySettings(); sound.click(); });

  /* ---------- Controls: tap to flap, arrows or a sideways drag to turn ---------- */
  function flap() {
    if (mode !== 'play') return; sinceFlap = 0; input.again = .42; vy = Math.min(4.6, Math.max(vy, -.3) * .45 + 3.3); bird.flap(); sound.flap(); if (hint === 0 && air > .8) nextHint();
  }
  function nextHint() { hint++; if (hint < HINTS.length) say(HINTS[hint], 7); else { hint = -1; hush(); } }
  const pointers = new Map();
  canvas.addEventListener('pointerdown', e => { sound.start(); if (mode === 'menu') { bird.chirp(); sound.chirp(); return; } if (e.button) return; pointers.set(e.pointerId, e.clientX); input.held = true; flap(); });
  addEventListener('pointermove', e => { if (!pointers.has(e.pointerId)) return; const d = e.clientX - pointers.get(e.pointerId), dead = 24; input.drag = Math.abs(d) < dead ? 0 : clamp((d - Math.sign(d) * dead) / 90, -1, 1); if (input.drag) { input.held = false; if (hint === 1) nextHint(); } });
  const lift = e => { if (pointers.delete(e.pointerId) && !pointers.size) { input.drag = 0; input.held = false; } }; addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
  for (const id of ['left', 'right']) {
    const b = $(id), set = v => { input[id] = v; b.classList.toggle('down', v); };
    b.addEventListener('pointerdown', e => { e.preventDefault(); sound.start(); b.setPointerCapture(e.pointerId); set(true); if (hint === 1) nextHint(); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => set(false));
  }
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; sound.start(); const k = e.code;
    if (k === 'Escape') { if (!$('settings').hidden) sheet(sheetFrom); else if (mode === 'play') pause(); else if (mode === 'paused') resume(); return; }
    if (mode === 'menu' && k === 'Space' && $('settings').hidden && document.activeElement === document.body) { e.preventDefault(); if (!e.repeat) play(); return; }
    if (mode !== 'play') return;
    if (k === 'KeyP') pause();
    else if (['Space', 'ArrowUp', 'KeyW'].includes(k)) { e.preventDefault(); if (!e.repeat) { input.held = true; flap(); } }
    else if (k === 'ArrowLeft' || k === 'KeyA') { e.preventDefault(); input.keyL = true; if (hint === 1) nextHint(); }
    else if (k === 'ArrowRight' || k === 'KeyD') { e.preventDefault(); input.keyR = true; if (hint === 1) nextHint(); }
  });
  addEventListener('keyup', e => { const k = e.code; if (['Space', 'ArrowUp', 'KeyW'].includes(k)) input.held = false; if (k === 'ArrowLeft' || k === 'KeyA') input.keyL = false; if (k === 'ArrowRight' || k === 'KeyD') input.keyR = false; });
  // iPhones and iPads only allow sound once a finger lifts.
  for (const e of ['touchend', 'pointerup', 'click']) document.addEventListener(e, () => { if (sound.ctx?.state !== 'running') sound.start(); }, { passive: true });
  addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); sound.sleep(document.hidden); });

  /* ---------- Flying ---------- */
  const close = []; let over = 0;
  function fly(dt) {
    air += dt; sinceFlap += dt; input.again -= dt; if (input.held && input.again <= 0) flap();
    const fx = Math.sin(yaw), fz = Math.cos(yaw), steer = clamp(+(input.right || input.keyR) - +(input.left || input.keyL) + input.drag, -1, 1), goal = stars.target(pos, yaw), help = save.help && air > 1.5;
    let want = -steer * .95;
    if (help && !steer && goal) { let d = Math.atan2(goal.x - pos.x, goal.z - pos.z) - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); want = clamp(d * 1.1, -.5, .5); }
    // Trees: lean away early when helping, and if she does brush one, slide softly round it.
    bumped = Math.max(0, bumped - dt);
    if (save.obstacles) for (const t of trees.near(pos.x, pos.z, close)) {
      const dx = near(t.x, pos.x) - pos.x, dz = near(t.z, pos.z) - pos.z, d = Math.hypot(dx, dz); if (d > 24) continue;
      const h = pos.y - t.y; if (h > t.top + .6) continue; const rad = t.r + 1, side = dx * fz - dz * fx, ahead = dx * fx + dz * fz;
      if (help && ahead > 0 && Math.abs(side) < rad + 1) want += (side > 0 ? -1 : 1) * (1 - ahead / 24) * 1.5 * (1 - Math.abs(side) / (rad + 1) * .6);
      if (d < rad) {
        const k = Math.min((rad - d) * 7, 7) * dt, sx = side > 0 ? -fz : fz, sz = side > 0 ? fx : -fx; pos.x += (-dx / (d || 1) * .5 + sx * .8) * k; pos.z += (-dz / (d || 1) * .5 + sz * .8) * k; want += (side > 0 ? -1 : 1) * .9;
        if (!bumped) { stars.burst(pos, '#6f8f3a', 16, 2.4); sound.rustle(); } bumped = 1.2;
      }
    }
    turn = lerp(turn, clamp(want, -1.15, 1.15), 1 - Math.exp(-3.6 * dt)); yaw += turn * dt; speed = lerp(speed, save.slow ? 6 : 9, 1 - Math.exp(-1.6 * dt));

    // Up and down: a slow glide, a soft cushion over the ground, and a soft ceiling.
    let ground = -1e9; for (const a of [0, 5, 11, 18, 27]) ground = Math.max(ground, floorAt(pos.x + fx * a, pos.z + fz * a) - a * .1);
    const above = over = pos.y - ground; let sink = -1.25;
    if (help && goal && sinceFlap > 1.1) sink = clamp((goal.y - pos.y) * .55, -1.5, 1.7);
    if (above < 3) sink = Math.max(sink, (3 - above) * 1.9);
    if (above > 15) sink = Math.min(sink, (15 - above) * .6);
    vy += clamp(sink - vy, -(above > 17 ? 14 : 3.3) * dt, (above < 1.8 ? 30 : 7) * dt); pos.y += vy * dt;
    const hard = surfaceAt(pos.x, pos.z) + 1.1; if (pos.y < hard) { pos.y = hard; vy = Math.max(vy, 0); }
    if (sink > .35 && vy > .2) bird.p && (bird.energy = Math.max(bird.energy, .42));
    vel.set(Math.sin(yaw) * speed, vy, Math.cos(yaw) * speed); pos.x += vel.x * dt; pos.z += vel.z * dt;
    pitch = lerp(pitch, clamp(vy * .11, -.3, .42), 1 - Math.exp(-5 * dt)); bank = lerp(bank, -turn * .62, 1 - Math.exp(-4 * dt));

    // The world repeats, so now and then hop everything back by one whole world. Nothing visibly moves.
    for (const a of ['x', 'z']) if (Math.abs(pos[a]) > W / 2 + 20) { const s = -Math.sign(pos[a]) * W; pos[a] += s; cam[a] += s; aim[a] += s; stars.shift(a === 'x' ? s : 0, a === 'z' ? s : 0); }
  }
  function collect() {
    count++; save.total++; keep(); $('count').textContent = count; const s = $('score'); s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop'); sound.star();
    if (hint === 2) { nextHint(); save.seen = true; keep(); }
    if (count % 10 === 0) { const big = count % 30 === 0; say(big ? 'Look, a rainbow!' : `${PRAISE[(count / 10 - 1) % PRAISE.length]} ${count} stars`, 4.5); sound.cheer(); bird.chirp(); sound.chirp(); if (big) sky.rainbow(yaw); }
    else if (Math.random() < .25) bird.chirp();
  }

  /* ---------- Camera ---------- */
  let reach = 1;
  /** Is this point among the leaves of a tree? */
  const near2 = [], leafy = (x, y, z, gap = .7) => save.obstacles && trees.near(x, z, near2).find(t => y > t.y + t.low - 1 && y < t.y + t.top + .5 && Math.hypot(near(t.x, x) - x, near(t.z, z) - z) < t.r + gap);
  let tall = false, baseFov = 50;
  function placeMenuCamera() { const k = tall ? 1.28 : 1, sway = calm ? 0 : Math.sin(time.value * .25) * .18; cam.set(PERCH.x - 2.1 * k, PERCH.y + .42 * k + sway * .2, PERCH.z + 1.3 * k + sway * .6); aim.set(PERCH.x, PERCH.y + .3, PERCH.z); }
  function moveCamera(dt) {
    if (mode === 'menu') { placeMenuCamera(); baseFov = tall ? 52 : 42; }
    else {
      settle = Math.min(1, settle + dt * .55); const k = settle * settle * (3 - 2 * settle), back = tall ? 5.1 : 4.2, up = 1.75;
      camYaw = lerp(camYaw, yaw, 1 - Math.exp(-2.6 * dt)); const cx = Math.sin(camYaw), cz = Math.cos(camYaw);
      // Come in closer, rather than look out from inside a tree.
      const clear = [1, .8, .62, .46, .34].find(f => !leafy(pos.x - cx * back * f, pos.y + up * f, pos.z - cz * back * f)) || .34; reach = lerp(reach, clear, 1 - Math.exp(-(clear < reach ? 14 : 2) * dt));
      const x = pos.x - cx * back * reach, z = pos.z - cz * back * reach, y = Math.max(pos.y + up * reach - vy * .12 + (1 - k) * .9, surfaceAt(x, z) + 1, floorAt(x, z) + .6), e = 1 - Math.exp(-lerp(1.6, 9, k) * dt), e2 = 1 - Math.exp(-lerp(2.5, 11, k) * dt);
      cam.x = lerp(cam.x, x, e); cam.z = lerp(cam.z, z, e); cam.y = lerp(cam.y, y, 1 - Math.exp(-lerp(4, 4.5, k) * dt)); cam.y = Math.max(cam.y, surfaceAt(cam.x, cam.z) + .9);
      for (let i = 0; i < 2; i++) { const tree = leafy(cam.x, cam.y, cam.z, .5); if (!tree) break; const dx = cam.x - near(tree.x, cam.x), dz = cam.z - near(tree.z, cam.z), d = Math.hypot(dx, dz) || 1, out = (tree.r + .5 - d) * (1 - Math.exp(-22 * dt)); cam.x += dx / d * out; cam.z += dz / d * out; }
      aim.x = lerp(aim.x, pos.x + cx * 3 * k, e2); aim.z = lerp(aim.z, pos.z + cz * 3 * k, e2); aim.y = lerp(aim.y, pos.y + .5 * k, e2); baseFov = lerp(baseFov, tall ? 68 : 56, 1 - Math.exp(-1.5 * dt)); shift = lerp(shift, 0, 1 - Math.exp(-2 * dt));
    }
    camera.position.copy(cam); camera.lookAt(aim); if (!calm) camera.rotateZ(-bank * .1); camera.fov = baseFov;
    const w = innerWidth, h = innerHeight; if (shift > .002) camera.setViewOffset(w, h, tall ? 0 : -w * .21 * shift, tall ? h * .02 * shift : h * .02 * shift, w, h); else camera.clearViewOffset(); camera.updateProjectionMatrix();
  }

  /* ---------- Size and picture quality: eased down by itself on slower devices ---------- */
  let stale = true, ratio = Math.min(devicePixelRatio || 1, mobile ? 1.6 : 2), slowFor = 0, level = 0;
  function resize() { const w = innerWidth, h = innerHeight; tall = h > w; camera.aspect = w / h; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); stale = true; for (const d of [stars.halo, stars.spark]) d.mat.uniforms.px.value = h * ratio * .9; }
  addEventListener('resize', resize); addEventListener('orientationchange', () => { for (const t of [100, 400, 900]) setTimeout(resize, t); }); canvas.addEventListener('webglcontextrestored', () => { stale = true; });
  function watchSpeed(raw) { if (raw > .2) return; slowFor = raw > 1 / 28 ? slowFor + raw : Math.max(0, slowFor - raw * 2); if (slowFor > 2 && level < 4) { level++; slowFor = 0; ratio = Math.max(.75, ratio * .82); { const f = [1, .75, .55, .4, .28][level]; plants.setDetail(f); trees.setDetail(Math.max(.5, f)); } if (level === 4) renderer.shadowMap.autoUpdate = false, renderer.shadowMap.needsUpdate = true; resize(); } }

  const dir = new THREE.Vector3(); let last = performance.now();
  function step(dt) {
    if (mode !== 'paused') {
      time.value += dt; if (mode === 'play') fly(dt);
      if (mode === 'menu') { pos.copy(PERCH); pos.y += SIT; if (Math.random() < dt * .12) bird.chirp(); }
      bird.group.position.copy(pos); bird.group.rotation.y = yaw; bird.update(dt, { flying: mode === 'play', pitch, bank, turn });
      moveCamera(dt); camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
      for (const t of tiles) { t.mesh.position.x = near(t.x, cam.x); t.mesh.position.z = near(t.z, cam.z); }
      const fx = mode === 'menu' ? dir.x : Math.sin(yaw), fz = mode === 'menu' ? dir.z : Math.cos(yaw);
      trees.update(cam.x, cam.y, cam.z, dir.x, dir.z); plants.update(cam.x, cam.z, dir.x, dir.z); butterflies(pos, fx, fz, dt); flocks(cam); sky.update(cam, dt, pos.x + fx * 26, surfaceAt(pos.x, pos.z), pos.z + fz * 26); sound.rain(sky.weather.rain);
      stars.update(dt, time.value, pos, yaw, vel, mode === 'play' && air > .6, save.help ? 5.2 : 3.4, collect);
      if (sayTimer > 0 && (sayTimer -= dt) <= 0) { if (hint >= 0 && hint < 2) nextHint(); else hush(); }
      // On the slowest devices shadows are redrawn every third frame.
      if (!renderer.shadowMap.autoUpdate && frame % 3 === 0) renderer.shadowMap.needsUpdate = true;
    }
    frame++;
  }
  function draw() { sky.paint(); water.reflect(camera, sky.weather.rain, level < 3); renderer.render(scene, camera); }
  function loop(now) { const raw = (now - last) / 1000; last = now; step(Math.min(raw, .05));
    // A resting game is a still picture, so leave the battery alone.
    if (mode !== 'paused' || stale) { if (mode === 'paused') moveCamera(0); draw(); stale = mode !== 'paused'; } if (mode !== 'paused') watchSpeed(raw); requestAnimationFrame(loop); }

  resize(); applySettings(); toMenu(); await loaded(); trees.ready(); step(.016); draw();
  $('loading').classList.add('gone'); setTimeout(() => $('loading').remove(), 1000); requestAnimationFrame(t => { last = t; loop(t); });
  // Used by the automatic test, and harmless to players.
  window.littleRedBird = { get state() { return { mode, count, x: pos.x, y: pos.y, z: pos.z, yaw, above: pos.y - surfaceAt(pos.x, pos.z), over, stars: stars.list.length, bumped, level, leafy: !!leafy(cam.x, cam.y, cam.z, 0), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }; }, step, trees: trees.open, all: trees.all, sky, put(x, y, z, a) { pos.set(x, y, z); yaw = camYaw = a; vy = turn = 0; speed = 9; stars.clear(); } };
}

// Let the loading message appear before the countryside is built.
progress.call = f => { $('bar').style.width = Math.round(f * 100) + '%'; };
requestAnimationFrame(() => setTimeout(async () => {
  try { const models = await data; await boot(models); } catch (e) { console.error(e); $('loading').querySelector('p').textContent = 'Sorry, this device could not start the 3D picture. Please try another browser, or a newer phone or tablet.'; }
}, 30));
