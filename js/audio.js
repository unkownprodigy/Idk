// Real recordings and music (assets/sound, credits in licenses.txt), loaded in the background.
// Until a file has arrived, or if it never does, the synthesised sound at the end of this file plays instead.
import WHEN from './when.js';
import { TRACKS, stationOf, titleOf, bytesOf } from './radio.js';

let ctx, out, tapped, master, fx, motor, standIn, voices = 0, muted = false, ground = 'road';

// Loops, and their length in seconds. The files hold a little more at both ends, because an MP3 never starts or stops exactly where it should.
const LOOPS = { 'motor-low': 3.555125, 'motor-high': 3.555125, road: 4, dirt: 5, wind: 6, skid: 2.4, scrape: 1.9, palm: 2.4, crowd: 14, city: 16, sea: 16, country: 16 };
// Single sounds: how many takes a file holds, and the seconds from one to the next.
const SHOTS = { crash: [3, 2.2], thump: [3, 0.7], tap: [5, 0.4], whoosh: [3, 0.85], pass: [4, 1.2], boost: [1, 1.55], horn: [3, 1.1], cheer: [5, 2.5], woo: [3, 1.05], cash: [2, 1.3], bell: [1, 1.2], click: [2, 0.2] };
// What a ride needs first is fetched first.
const ORDER = 'motor-low motor-high tap thump whoosh bell click road crash skid wind scrape palm boost horn cash woo dirt pass cheer crowd city sea country'.split(' ');
const LEVEL = 0.62, MUSIC = 0.42, START = 0.1; // START: where a loop begins in its file

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const vol = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
// Glides to a value. Changes too small to hear are skipped: that saves a phone hundreds of calls a second.
const set = (p, v, ease = 0.05) => { if (Math.abs(v - p.goal) < 0.002 + Math.abs(v) * 0.005) return; p.goal = v; p.setTargetAtTime(v, ctx.currentTime, ease); };

// ---- Loading
const clips = {};
let decoder, loading;
const get = async name => {
  const r = await fetch(new URL(`../assets/sound/${name}.mp3`, import.meta.url));
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return r.arrayBuffer();
};
const decode = bytes => new Promise((ok, no) => {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  // 32 kHz takes a third less memory than 48, and these files hold nothing higher. Old iPhones only know 44.1.
  if (!decoder) try { decoder = new Offline(1, 1, 32000); } catch { decoder = new Offline(1, 1, 44100); }
  decoder.decodeAudioData(bytes, ok, no)?.catch(no); // with callbacks, for old iPhones too
});
// Where the sound really begins: some browsers leave an MP3's silent start in, others cut it off.
const lead = b => { const d = b.getChannelData(0), n = b.sampleRate * 0.09; let i = 0; while (i < n && Math.abs(d[i]) < 0.02) i++; return i < n ? Math.max(0, i / b.sampleRate - 0.003) : 0; };
// Fetches all but the music. May be called before the first ride. What fails is tried again at the next start.
export function prime() {
  return loading ||= (async () => {
    const todo = ORDER.filter(name => !clips[name]);
    const lane = async () => { for (let name; (name = todo.shift());) try { const b = await decode(await get(name)); if (SHOTS[name]) b.lead = lead(b); clips[name] = b; } catch { /* the synthesised sound stays */ } };
    await Promise.all([lane(), lane(), lane()]); // three at a time, so the pictures get through as well
    if (musicOn && !song && !cued && !changing) cue();
    loading = null;
  })();
}
const fetchAll = () => prime().then(() => song || changing || nextTrack());

let hushed = false; // paused on purpose
// A phone call or another app can hold on to the sound. It then comes back at the next touch.
const wake = () => { if (ctx && !hushed && ctx.state !== 'running') ctx.resume().catch(() => {}); };
for (const e of ['touchend', 'pointerup', 'keydown']) addEventListener(e, wake, { passive: true });
export function startAudio() {
  hushed = false;
  if (!ctx) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio();
    // A crash, a crowd and the music at once are too much for a speaker. This holds them down before they crackle.
    const limit = ctx.createDynamicsCompressor();
    for (const [k, v] of Object.entries({ threshold: -9, knee: 6, ratio: 20, attack: 0.002, release: 0.16 })) limit[k].value = v;
    limit.connect(ctx.destination);
    out = limit;
    master = vol(muted ? 0 : LEVEL, limit);
    fx = vol(1, master);
    motor = ctx.createBiquadFilter();
    motor.type = 'lowpass'; motor.connect(fx);
    standIn = synth();
  }
  wake();
  if (!muted) fetchAll(); // someone who plays without sound downloads none
}
export function setMuted(m) {
  muted = m;
  if (!ctx) return;
  master.gain.setTargetAtTime(m ? 0 : LEVEL, ctx.currentTime, 0.02);
  if (!m) fetchAll();
}
// The whole sound as a stream, for a clip.
export function tap() { if (!ctx) return null; if (!tapped) { tapped = ctx.createMediaStreamDestination(); out.connect(tapped); } return tapped.stream; }
export function pauseAudio(p) { hushed = p; if (ctx) p ? ctx.suspend().catch(() => {}) : wake(); }

// ---- Loops
const looped = (buffer, seconds, to) => { const s = ctx.createBufferSource(); s.buffer = buffer; s.loop = true; s.loopStart = START; s.loopEnd = START + seconds; s.connect(to); return s; };
const live = {};
// Keeps a loop at this level and speed. It only runs while it can be heard, so there is little for a phone to do.
function hold(name, level, rate = 1, to = fx, ease = 0.05) {
  const t = ctx.currentTime, heard = level > 0.003;
  let l = live[name];
  if (!l) {
    if (!heard || !clips[name]) return;
    const gain = vol(0, to), src = looped(clips[name], LOOPS[name], gain);
    src.playbackRate.value = rate;
    src.start(t, START + Math.random() * LOOPS[name]);
    l = live[name] = { gain, src };
  }
  if (heard) l.last = t;
  else if (t > l.last + ease * 12) { l.src.stop(); l.src.disconnect(); l.gain.disconnect(); delete live[name]; return; }
  set(l.gain.gain, level, ease);
  set(l.src.playbackRate, rate, ease);
}
// ---- Other motors. Each is a second of its own strokes, made here; how fast it plays is how fast it turns.
// strokes: how many a second at rest, and at full revs. at: where in a turn each cylinder fires. ring, fade: the note of one bang, and how soon it is over.
const MOTORS = {
  two: { idle: 24, full: 178, at: [0], ring: 310, fade: 0.0042, noise: 0.55, dull: 3600, level: 0.33 },
  twin: { idle: 7, full: 46, at: [0, 0.4375], ring: 78, fade: 0.021, noise: 0.4, dull: 1500, level: 0.26 },
  four: { idle: 11, full: 112, at: [0, 0.25, 0.5, 0.75], ring: 190, fade: 0.0062, noise: 0.35, dull: 4200, level: 0.2 },
  v8: { idle: 6, full: 41, at: [0, 0.21, 0.5, 0.69], ring: 58, fade: 0.026, noise: 0.42, dull: 1500, level: 0.2 },
  jet: { idle: 60, full: 150, at: [0], ring: 0, fade: 0, noise: 1, dull: 5200, level: 0.28, smooth: true },
  hover: { idle: 30, full: 96, at: [0], ring: 0, fade: 0, noise: 0.06, dull: 2600, level: 0.18, smooth: true },
};
const GEARS = [19, 34, 53, 78, 118, 175], made = {};
let kind = null, gear = 0, running = null;
function strokes(name) {
  if (made[name]) return made[name];
  const m = MOTORS[name], turns = m.smooth ? 40 : 24, rate = ctx.sampleRate, n = Math.round(rate * turns / m.idle / 2), b = ctx.createBuffer(1, n, rate), d = b.getChannelData(0), per = n / turns;
  if (m.smooth) {
    const whole = k => Math.max(1, Math.round(k * turns)) / n * Math.PI * 2; // each voice fits the loop exactly
    const voices = name === 'jet' ? [[7.3, 0.16], [7.55, 0.13], [14.7, 0.09], [22.1, 0.05], [3.1, 0.1]] : [[1, 0.42], [1.05, 0.36], [2.025, 0.2], [3.1, 0.14], [0.5, 0.36]];
    let y = 0;
    const hiss = Array.from({ length: n }, () => Math.random() * 2 - 1);
    for (let i = 0; i < n; i++) { y += (hiss[i] - y) * 0.32; d[i] = voices.reduce((a, [k, v]) => a + v * Math.sin(i * whole(k)), 0) + y * m.noise * 0.7; }
  } else for (let t = 0; t < turns; t++) for (const at of m.at) { // no two bangs are quite alike
    const from = Math.round((t + at + (Math.random() - 0.5) * 0.012) * per), loud = 0.82 + Math.random() * 0.36, long = Math.round(m.fade * rate * 7);
    let y = 0;
    for (let i = 0; i < long; i++) { const s = i / rate; y += (Math.random() * 2 - 1 - y) * 0.5; d[(from + i + n) % n] += loud * Math.exp(-s / m.fade) * Math.min(1, i / 9) * (Math.sin(2 * Math.PI * m.ring * s) + 0.5 * Math.sin(2 * Math.PI * m.ring * 2.4 * s + 1) + y * m.noise); }
  }
  for (let i = 0; i < n; i++) d[i] = Math.tanh(d[i] * 1.5);
  return made[name] = b; // at a rate of 1 it turns at twice its idle
}
// Which motor he hears: one of those above, or nothing for the bike's own.
export function setMotor(name) { kind = MOTORS[name] ? name : null; }
function rev(on, spin, throttle) {
  if (running && (running.name !== kind || !on)) { const r = running; running = null; r.gain.gain.cancelScheduledValues(ctx.currentTime); r.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.06); r.src.stop(ctx.currentTime + 0.5); r.src.onended = () => r.gain.disconnect(); }
  if (!kind || !on) return;
  const m = MOTORS[kind];
  if (!running) { const gain = vol(0, fx), tone = sieve('lowpass', 900, 0.7, gain), src = ctx.createBufferSource(); src.buffer = strokes(kind); src.loop = true; src.connect(tone); src.start(); running = { name: kind, gain, tone, src }; gear = 0; }
  if (spin > GEARS[gear] * 0.97 && gear < GEARS.length - 1) gear++; else if (gear && spin < GEARS[gear - 1] * 0.7) gear--;
  const up = m.smooth ? clamp(spin / 120) : clamp(spin / GEARS[gear], 0, 1.04), cut = !m.smooth && up > 1 && Math.random() < 0.5 ? 0.35 : 1; // it stutters at the most it can do
  set(running.src.playbackRate, (m.idle + (m.full - m.idle) * Math.max(up, throttle * 0.12)) / m.idle / 2, 0.055);
  set(running.tone.frequency, m.dull * (0.22 + 0.4 * up + 0.38 * throttle));
  set(running.gain.gain, m.level * (0.34 + 0.36 * throttle + 0.3 * up) * cut, 0.03);
}
// The other horns. Each is a few notes: [waveform, pitch, loudness, from, length, bend].
const HORNS = {
  truck: () => { for (const f of [147, 185, 220, 294]) beep('sawtooth', f, 0.1, 0, 0.95, 0.985); },
  train: () => { for (const [from, long] of [[0, 0.35], [0.45, 1.3]]) for (const f of [311, 370, 415, 494, 622]) beep('sawtooth', f, 0.055, from, long, 0.99); },
  ahooga: () => { beep('sawtooth', 190, 0.2, 0, 0.3, 2.5); beep('square', 188, 0.07, 0, 0.3, 2.5); beep('sawtooth', 470, 0.2, 0.3, 0.55, 0.42); beep('square', 466, 0.07, 0.3, 0.55, 0.42); },
  tune: () => { [[392, 0], [392, 0.13], [392, 0.26], [523, 0.39], [659, 0.65], [392, 0.91], [392, 1.04], [392, 1.17], [523, 1.3], [659, 1.56]].forEach(([f, from], i) => { const long = f > 500 ? 0.22 : 0.1; beep('sawtooth', f, 0.12, from, long, 0.99); beep('square', f * 1.5, 0.05, from, long, 0.99); }); }, // La Cucaracha: nobody owns it
  duck: () => { for (const from of [0, 0.2]) { beep('sawtooth', 620, 0.17, from, 0.14, 0.62); beep('square', 930, 0.07, from, 0.13, 0.6); } },
  stadium: () => { for (const [from, long] of [[0, 0.12], [0.17, 0.12], [0.34, 0.12], [0.51, 0.85]]) for (const f of [466, 470, 587, 698]) beep('sawtooth', f, 0.075, from, long, 0.985); },
  police: () => { for (let i = 0; i < 3; i++) { beep('sawtooth', 620, 0.1, i * 0.34, 0.18, 2.1); beep('sawtooth', 1300, 0.1, i * 0.34 + 0.17, 0.18, 0.48); } },
  ice: () => { [[1319, 0], [1568, 0.16], [1319, 0.32], [1047, 0.48], [1175, 0.64], [1319, 0.8], [1047, 0.96]].forEach(([f, from]) => { beep('sine', f, 0.2, from, 0.3, 0.998); beep('sine', f * 2, 0.07, from, 0.16, 0.998); }); },
  ship: () => { for (const f of [73, 110, 147, 185]) beep('sawtooth', f, 0.13, 0, 1.7, 0.985); beep('sine', 55, 0.3, 0, 1.7, 0.98); },
  robot: () => { [[220, 1.6], [440, 0.5], [330, 2], [880, 0.4], [587, 1.3]].forEach(([f, bend], i) => beep('square', f, 0.11, i * 0.11, 0.1, bend)); },
  laser: () => { for (const from of [0, 0.13, 0.26]) beep('square', 1900, 0.12, from, 0.12, 0.09); },
};
export function sound(name) { if (!ctx || !HORNS[name]) return false; HORNS[name](); return true; }
// In the garage: a few seconds of a horn or a motor, with everything else held quiet.
let side = null, listening = 0;
export function sample_(what, name) {
  const was = hushed;
  startAudio();
  if (!ctx || muted) { if (was) pauseAudio(true); return; }
  const t = ctx.currentTime, mine = ++listening;
  hushed = false; wake();
  master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(0, t, 0.01);
  side?.disconnect(); const to = side = vol(LEVEL, out);
  if (what === 'horn') { if (!sound(name) && !shot('horn', 0.5, { last: 1, length: 0.4 })) beep('sawtooth', 420, 0.08, 0, 0.4); }
  else {
    const m = MOTORS[name], g = vol(0, to), f = sieve('lowpass', m ? m.dull : 3000, 0.7, g), src = m ? ctx.createBufferSource() : clips['motor-low'] && looped(clips['motor-low'], LOOPS['motor-low'], f);
    if (src) {
      if (m) { src.buffer = strokes(name); src.loop = true; src.connect(f); }
      const low = m ? 0.5 : 0.5, high = m ? m.full / m.idle / 2 : 2.4;
      src.playbackRate.setValueAtTime(low, t);
      for (const [at, v] of [[0.35, low], [0.75, low + (high - low) * 0.6], [1.05, low + (high - low) * 0.25], [1.8, low + (high - low) * 0.95], [2.5, low]]) src.playbackRate.linearRampToValueAtTime(v, t + at);
      g.gain.setValueAtTime(0.001, t); g.gain.linearRampToValueAtTime(m ? m.level * 1.5 : 0.8, t + 0.1); g.gain.setValueAtTime(m ? m.level * 1.5 : 0.8, t + 2.2); g.gain.linearRampToValueAtTime(0.001, t + 2.7);
      src.start(t, 0.1); src.stop(t + 2.8);
    }
  }
  setTimeout(() => { if (mine !== listening) return; side?.disconnect(); side = null; if (!ctx) return; master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(muted ? 0 : LEVEL, ctx.currentTime, 0.05); if (was && document.body.classList.contains('stopped')) pauseAudio(true); }, 2900);
}
export function updateAudio(speed, throttle, scraping, riding, sliding = 0, turning = speed, palm = 0, whine = 1) { // turning: how fast the motor spins the back wheel. palm: a hand on the road. whine: how high this motor sings
  if (!ctx) return;
  const on = riding ? 1 : 0, spin = Math.abs(turning), dirt = ground === 'dirt', skid = riding && (speed > 3 || spin > 12) ? Math.min(0.9, sliding) : 0;
  // Two recordings of the motor, exactly an octave apart in pitch, change places on the way up. Throttle opens it up.
  const own = whine ? 1 : 0, rate = (6 + spin * whine ** 0.6) / 26, // whine 0: no motor at all
    mix = clamp((spin - 22) / 26) * Math.PI / 2, load = own * on * (0.3 + 0.54 * throttle) * Math.min(1, 0.25 + spin / 10 + throttle);
  set(motor.frequency, 400 + spin * 8 + throttle * (1300 + spin * 9));
  rev(on * own, spin, throttle);
  hold('motor-low', kind ? 0 : load * Math.cos(mix), rate, motor);
  hold('motor-high', kind ? 0 : load * Math.sin(mix), rate / 2, motor);
  hold('road', ground === 'road' ? on * 0.3 * clamp(speed / 75) : 0, 0.75 + speed / 170);
  hold('dirt', dirt ? on * (0.45 * clamp(speed / 45) + skid * 0.45) : 0, 0.7 + speed / 130);
  hold('wind', on * 0.62 * clamp((speed / 105) ** 2), 0.8 + speed / 350);
  hold('skid', dirt ? 0 : skid * 0.8, 0.88 + speed / 500);
  hold('scrape', scraping ? 0.35 + Math.min(0.35, speed / 140) : 0, 0.82 + speed / 220);
  hold('palm', palm * (0.28 + Math.min(0.35, speed / 170)), 0.75 + speed / 160);
  if (standIn) standIn(speed, throttle, scraping, riding, sliding, spin, palm, whine);
  // Each track plays twice through. The next one is fetched just in time.
  if (song && ctx.currentTime > song.end - 25 && !cued) cue();
  if (song && ctx.currentTime > song.end) nextTrack();
}
// What the tyres roll on: 'road' or 'dirt'. Anything else, such as null in the air, is silent.
export function surface(kind) { ground = kind; }

// The world around the bike. Every value is 0 to 1.
export function around({ sea = 0, city = 0, country = 0, crowd = 0, tunnel = 0 } = {}) {
  if (!ctx) return;
  hold('sea', sea * 0.5, 1, master, 0.4);
  hold('city', city * 0.44, 1, master, 0.4);
  hold('country', country * 0.28, 1, master, 0.4);
  hold('crowd', crowd * 0.5, 1, master, 0.4);
  echo(tunnel);
}
// Rain: hiss for the air, and a lower rattle for whatever it falls on. A siren: one tone swept up and down, in two voices. Both only run while heard.
const beds = {};
function bed(name, level, make) {
  if (!ctx) return;
  let b = beds[name];
  const t = ctx.currentTime;
  if (!b) { if (level < 0.004) return; const gain = vol(0, master); b = beds[name] = { gain, ...make(gain) }; }
  if (level >= 0.004) b.last = t;
  else if (t > b.last + 1.5) { b.stop.forEach(s => s.stop()); b.gain.disconnect(); delete beds[name]; return; }
  set(b.gain.gain, level, 0.12);
  return b;
}
export function pour(level) {
  bed('rain', level * 0.34, to => { const a = white(), b = white(); a.connect(sieve('highpass', 2600, 0.4, vol(0.3, to))); b.connect(sieve('bandpass', 640, 0.5, vol(0.55, to))); a.start(0, 0.3); b.start(0, 1.1); return { stop: [a, b] }; });
}
export function siren(level, pitch = 1) {
  const b = bed('siren', level * 0.2, to => {
    const tone = sieve('bandpass', 1300, 0.7, to), sweep = ctx.createOscillator(), depth = vol(340, tone.detune), voices = [1, 1.007].map(k => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.k = k; o.frequency.value = 980 * k; o.connect(tone); o.start(); return o; });
    depth.disconnect(); for (const o of voices) depth.connect(o.frequency);
    sweep.type = 'triangle'; sweep.frequency.value = 0.42; sweep.connect(depth); sweep.start();
    return { voices, sweep, stop: [...voices, sweep] };
  });
  if (!b) return;
  for (const o of b.voices) set(o.frequency, 980 * o.k * pitch, 0.1);
  set(b.sweep.frequency, Math.floor(ctx.currentTime / 5) % 2 ? 3.1 : 0.42, 0.01); // a long wail, then a quick yelp
}
// A helicopter: air chopped by the blades, and its turbine above it.
export function chopper(level) {
  bed('chopper', level * 0.5, to => {
    const air = white(), low = sieve('lowpass', 210, 0.8, to), chop = vol(0.55, low), beat = ctx.createOscillator(), deep = vol(0.5, chop.gain), whine = ctx.createOscillator(), high = vol(0.014, to);
    beat.type = 'sawtooth'; beat.frequency.value = 11.5; beat.connect(deep); air.connect(chop); whine.type = 'triangle'; whine.frequency.value = 1180; whine.connect(high);
    air.start(0, 0.4); beat.start(); whine.start(); return { stop: [air, beat, whine] };
  });
}
export function thunder(power, wait) {
  if (!ctx) return;
  const t = ctx.currentTime + wait, s = white(), f = sieve('lowpass', 500, 0.6, vol(1, master)), g = vol(0, f);
  s.loop = true; s.connect(g); s.start(t); s.stop(t + 6);
  f.frequency.setValueAtTime(300 + power * 1500, t); f.frequency.exponentialRampToValueAtTime(70, t + 2.4);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2 + power * 0.55, t + 0.05);
  for (let i = 1; i < 7; i++) g.gain.linearRampToValueAtTime((0.12 + Math.random() * 0.4) * (0.3 + power * 0.7) * (1 - i / 8), t + i * 0.42 + Math.random() * 0.2);
  g.gain.linearRampToValueAtTime(0, t + 5.6);
}
let hall;
// A tunnel's walls: noise that dies away in 1.6 s, duller as it goes. It is only wired in while there is a tunnel.
function echo(amount) {
  const t = ctx.currentTime, heard = amount > 0.01;
  if (heard && !hall) {
    const n = Math.round(ctx.sampleRate * 1.6), b = ctx.createBuffer(2, n, ctx.sampleRate), walls = ctx.createConvolver();
    for (const c of [0, 1]) { const d = b.getChannelData(c); for (let i = 0, y = 0; i < n; i++) { y += (Math.random() * 2 - 1 - y) * (0.5 - 0.38 * i / n); d[i] = y * Math.exp(-6 * i / n); } }
    walls.buffer = b; walls.connect(master);
    hall = { send: vol(0, walls), last: t };
  }
  if (!hall) return;
  if (heard) { hall.last = t; if (!hall.on) { hall.on = true; fx.connect(hall.send); } }
  else if (hall.on && t > hall.last + 2.5) { hall.on = false; fx.disconnect(hall.send); }
  set(hall.send.gain, amount * 1.7, 0.15);
}

// ---- Single sounds
// Plays one take of a recording, never the same one twice running. False means there is no recording yet.
function shot(name, volume, { rate = 1, loose = 0.04, first = 0, last = SHOTS[name][0] - 1, wait = 0, length = 9, fade = 0.03, bend = 1, dull = 0 } = {}) {
  const b = clips[name], slot = SHOTS[name][1];
  if (!b) return false;
  if (voices > 22 || volume < 0.01) return true;
  let i; do i = first + Math.floor(Math.random() * (last - first + 1)); while (i === b.take && last > first);
  b.take = i;
  const s = ctx.createBufferSource(), g = vol(volume, side || fx), t = ctx.currentTime + wait;
  rate *= 1 + (Math.random() * 2 - 1) * loose;
  length = Math.min(length, (slot - 0.05) / rate);
  s.buffer = b;
  s.playbackRate.setValueAtTime(rate, t);
  if (bend !== 1) s.playbackRate.exponentialRampToValueAtTime(rate * bend, t + length);
  g.gain.setTargetAtTime(0, t + length, fade);
  let to = g;
  if (dull) { to = ctx.createBiquadFilter(); to.type = 'lowpass'; to.frequency.value = dull; to.connect(g); }
  s.connect(to);
  s.start(t, b.lead + i * slot, slot - 0.03); s.stop(t + length + fade * 6);
  voices++;
  s.onended = () => { voices--; g.disconnect(); };
  return true;
}
// ---- Voices: assets/voices/<who>.mp3 holds all his lines, and when.js says where each one is.
const said = new Map();
let voice = null, listen = null;
const sample = new Float32Array(256);
// Fetches somebody's voice; may be called as he comes near.
export function fetchVoice(who) {
  if (!ctx || muted || said.has(who)) return;
  if (said.size > 9) said.delete(said.keys().next().value);
  said.set(who, fetch(new URL(`../assets/voices/${who}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(decode).catch(() => { said.delete(who); }));
}
// Somebody says a line. rate: higher makes him younger and quicker. Gives back how long it takes, in seconds, whether or not it can be heard.
export function speak(who, line, { rate = 1, volume = 1, pan = 0 } = {}) {
  const [from, long] = WHEN[who]?.[line] || [0, 1.5];
  hush();
  if (!ctx) return long / rate;
  const mine = voice = { over: false };
  fetchVoice(who);
  said.get(who)?.then(b => {
    if (!b || mine.over) return;
    const s = ctx.createBufferSource(), g = vol(volume * 1.7, master), body = ctx.createBiquadFilter();
    if (!listen) { listen = ctx.createAnalyser(); listen.fftSize = 256; }
    body.type = 'highpass'; body.frequency.value = 90; s.buffer = b; s.playbackRate.value = rate;
    let end = g; if (ctx.createStereoPanner) { end = ctx.createStereoPanner(); end.pan.value = clamp(pan, -0.7, 0.7); end.connect(g); }
    s.connect(body); body.connect(end); body.connect(listen);
    s.start(0, from, long + 0.1); mine.source = s;
  });
  return long / rate;
}
export function hush() { if (voice) { voice.over = true; try { voice.source?.stop(); } catch {} voice = null; } }
// How loud he is at this moment, 0..1, for his mouth. Null when there is nothing to go by.
export function mouth() { if (!listen || !voice?.source || muted) return null; listen.getFloatTimeDomainData(sample); let e = 0; for (const v of sample) e += v * v; return clamp(Math.sqrt(e / 256) * 5.5); }
export function thud(volume = 0.5, freq = 260, length = 0.35) { // low: something heavy. High: a scuff, a slap
  if (!ctx) return;
  if (freq < 400 ? shot('thump', volume * 1.3, { rate: (freq / 240) ** 0.5, length: length * 0.7, fade: length * 0.25 })
    : shot('tap', volume * 2, { first: 3, rate: (freq / 700) ** 0.4, length: length * 0.8, fade: length * 0.25 })) return;
  puff(volume, freq, length);
}
export function chime(notes) {
  if (!ctx) return;
  notes.forEach((f, i) => {
    while (f > 2100) f /= 2; // a long combo climbs until it would hurt
    shot('bell', 0.42 * Math.min(1, (900 / f) ** 0.5), { rate: f / 659.25, loose: 0, wait: i * 0.085 }) || beep('triangle', f, 0.18, i * 0.08, 0.3);
  });
  if (notes.length > 2) cash(0.45);
}
// Air rushing past: a swerve, a leg.
export function whoosh(volume = 0.4, freq = 600) { if (ctx) shot('whoosh', volume * 1.6, { rate: clamp((freq / 700) ** 0.7, 0.6, 1.4) }) || rush(volume, freq * 0.6, freq * 1.5, freq * 0.45); }
// A car going by. coming: towards you, so it is quicker.
export function passBy(volume = 0.5, coming = false, heavy = false) { if (ctx) shot('pass', volume, { rate: (coming ? 1.2 : 0.92) * (heavy ? 0.68 : 1), loose: 0.07 }) || whoosh(volume, (coming ? 900 : 600) * (heavy ? 0.6 : 1)); }
// A ramp's booster.
export function surge() { if (ctx) shot('boost', 0.95) || howl(); }
export function knock(n = 1) { if (ctx) shot('tap', 1, { last: 2, rate: 0.9 + Math.min(n, 12) * 0.035, loose: 0.01 }) || (beep('sine', 210 + Math.min(n, 12) * 14, 0.5, 0, 0.09, 0.5), puff(0.35, 1400, 0.05)); }
export function horn(coming, volume = 1, lorry = false, length = 0.38) {
  if (!ctx || volume <= 0.03) return;
  length *= lorry ? 1.5 : 1;
  // Far away it is duller, and its pitch drops as it goes by.
  if (shot('horn', volume * (lorry ? 0.48 : 0.5), { first: lorry ? 2 : 0, last: lorry ? 2 : 1, rate: coming ? 1.08 : 1, loose: 0.02, wait: 0.04, length, bend: coming ? 0.84 : 0.94, dull: 900 + 4500 * Math.min(1, volume) })) return;
  for (const f of lorry ? [147, 185, 220] : [370, 466]) beep('sawtooth', f * (coming ? 1.08 : 1), 0.05 * volume, 0.04, length, coming ? 0.84 : 0.94);
}
let cheered = -9;
export function cheer(volume = 0.6) { // a crowd draws breath: once in two seconds at most
  if (!ctx || ctx.currentTime < cheered + 2) return;
  if (shot('cheer', volume * 0.8, { loose: 0.05 })) cheered = ctx.currentTime;
}
export function whistle(volume = 0.5) { if (ctx) shot('woo', volume); }
export function cash(volume = 0.6) { if (ctx) shot('cash', volume, { loose: 0.02 }); }
export function click(volume = 0.5) { if (ctx) shot('click', volume); }
export function crashed(speed = 40) { // speed in game units, 0 to about 120
  if (!ctx) return;
  const hard = clamp(speed / 80);
  shot('crash', 0.4 + 0.6 * hard, { rate: 1.12 - 0.2 * hard }) || puff(0.8, 1400, 0.3);
  if (!song) return;
  const g = song.gain.gain, t = ctx.currentTime; // the music ducks, then comes back
  g.cancelScheduledValues(t); g.setTargetAtTime(MUSIC * 0.3, t, 0.04); g.setTargetAtTime(MUSIC, t + 1.4, 0.7);
}

// ---- The radio. Not an <audio> element: that would stop the music already playing on a phone, ignore its silent switch and leave a gap at the loop.
let musicOn = true, song = null, cued = null, changing = false, retuned = false, last, list = [], station = stationOf(), told = () => {};
// Draws the next track of this station and starts its download.
function cue() {
  const all = station.tracks;
  list = list.filter(name => all.includes(name));
  if (!list.length) list = all.length > 1 ? all.filter(name => name !== last) : [...all];
  if (!list.length) return null;
  last = list.splice(Math.floor(Math.random() * list.length), 1)[0];
  return cued = { name: last, bytes: (last.startsWith('mine:') ? bytesOf(last) : get(last)).catch(() => null) };
}
function endSong(seconds) {
  const g = song.gain.gain, t = ctx.currentTime;
  g.cancelScheduledValues(t); g.setTargetAtTime(0, t, seconds / 5); song.src.stop(t + seconds);
  song = null;
}
export async function nextTrack(fade = 1.4) {
  if (!ctx || !musicOn) return;
  if (changing) { retuned = true; return; }
  changing = true;
  let buffer, name;
  do {
    retuned = false;
    if (song) { endSong(fade); await new Promise(done => setTimeout(done, fade * 1000)); } // a track takes 25 MB, so the old one goes before the new one comes
    const next = cued || cue();
    cued = null;
    if (!next) { changing = false; return told(); } // a station with nothing on it
    name = next.name;
    buffer = await next.bytes.then(b => b && decode(b)).catch(() => null);
  } while (retuned && musicOn);
  changing = false;
  if (!musicOn) return;
  if (!buffer) { setTimeout(() => song || changing || nextTrack(), 20000); return; } // no connection, perhaps
  const [seconds, , , once] = TRACKS[name] || [buffer.duration - START - 0.05, , , true];
  const gain = vol(0, master), src = looped(buffer, seconds, gain), t = ctx.currentTime;
  src.start(t, START);
  gain.gain.setTargetAtTime(MUSIC, t, 0.3);
  song = { name, gain, src, end: t + seconds * (once ? 1 : 2) - (once ? 1.4 : 1) };
  told();
}
export function setMusic(on) {
  musicOn = on;
  if (!ctx) return;
  if (!on && song) endSong(0.5);
  else if (on && !song && !muted) fetchAll();
}
// To another station: a crackle, the song, and the first time somebody says where you are. by: false when nobody turned the dial.
const heard = new Set();
export function tune(id, by = true) {
  station = stationOf(id); musicOn = true;
  cued = null; list = [];
  if (!ctx || !by || muted) return;
  crackle();
  nextTrack(0.35);
  if (station.said && !heard.has(id)) { heard.add(id); announce(station); }
}
function crackle() {
  const t = ctx.currentTime, g = vol(0, master), f = sieve('bandpass', 900, 0.7, g), n = white();
  f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(3200, t + 0.3);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.03); g.gain.setValueAtTime(0.07, t + 0.22); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
  n.connect(f); n.start(t); n.stop(t + 0.4);
}
let djs;
async function announce(who) {
  const b = await (djs ||= get('djs').then(decode).catch(() => { djs = null; }));
  if (!b) return;
  for (let i = 0; i < 40 && !(song && !changing) && who === station; i++) await new Promise(done => setTimeout(done, 100)); // over the first bars
  if (who !== station || !song || !musicOn) return;
  const [from, long] = who.said, s = ctx.createBufferSource(), g = song.gain.gain, t = ctx.currentTime + 0.5;
  s.buffer = b; s.connect(vol(0.75, master)); s.start(t, from, long + 0.1);
  g.setTargetAtTime(MUSIC * 0.35, t - 0.1, 0.1); g.setTargetAtTime(MUSIC, t + long, 0.4);
}
export const playing = () => song && musicOn ? titleOf(song.name) : null;
export const onTrack = f => { told = f; };
export const playable = bytes => decode(bytes); // fails if it can't be

// ---- The synthesised sounds
let hiss;
const white = () => { if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ctx.createBufferSource(); s.buffer = hiss; s.loop = true; return s; };
const sieve = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; };
// The whole ride. Each part goes quiet once its recording is there, and with the last one all of it is taken away.
function synth() {
  const box = vol(1, fx), hum = vol(0, box), tone = sieve('lowpass', 500, 1, hum), runs = [];
  const wire = (type, v) => { const o = ctx.createOscillator(); o.type = type; o.connect(vol(v, tone)); o.start(); runs.push(o); return o; };
  const notes = [wire('sawtooth', 0.16), wire('triangle', 0.4), wire('sine', 0.14)], low = wire('square', 0.05);
  const air = (f, q) => { const g = vol(0, box), s = white(); s.connect(sieve('bandpass', f, q, g)); s.start(); runs.push(s); return g; };
  const wind = air(500, 0.5), scrape = air(2600, 1.6), skid = air(950, 5), hand = air(1500, 0.8);
  return (speed, throttle, scraping, riding, sliding, spin, palm, whine) => {
    const real = clips['motor-low'] && clips['motor-high'];
    if (real && clips.wind && clips.scrape && clips.skid && clips.palm) { standIn = null; box.gain.setTargetAtTime(0, ctx.currentTime, 0.05); for (const o of runs) o.stop(ctx.currentTime + 0.4); runs[0].onended = () => box.disconnect(); return; }
    [1, 2, 5.02].forEach((k, i) => set(notes[i].frequency, (70 + spin * 6.5 * whine) * k));
    set(low.frequency, 38 + spin * 0.9);
    set(tone.frequency, 500 + throttle * 1800 + spin * 14);
    set(hum.gain, riding && !real && !kind ? 0.07 + throttle * 0.2 : 0);
    set(wind.gain, riding && !clips.wind ? Math.min(0.3, (speed / 110) ** 2 * 0.35) : 0);
    set(scrape.gain, scraping && !clips.scrape ? 0.32 : 0);
    set(hand.gain, clips.palm ? 0 : palm * (0.1 + Math.min(0.2, speed / 400)) * (0.75 + Math.random() * 0.5));
    set(skid.gain, riding && speed > 3 && !clips.skid ? Math.min(0.9, sliding) : 0);
  };
}
const puff = (volume, freq, length) => {
  const s = white(), g = vol(volume, fx), t = ctx.currentTime;
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + length);
  s.connect(sieve('lowpass', freq, 1, g));
  s.start(t, Math.random()); s.stop(t + length);
};
const rush = (volume, from, top, end, q = 1.4, rise = 0.1, length = 0.36) => {
  const g = vol(0.001, fx), t = ctx.currentTime, b = sieve('bandpass', from, q, g), s = white();
  b.frequency.setValueAtTime(from, t);
  b.frequency.linearRampToValueAtTime(top, t + rise);
  b.frequency.exponentialRampToValueAtTime(end, t + length);
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(volume, t + rise);
  g.gain.exponentialRampToValueAtTime(0.001, t + length);
  s.connect(b); s.start(t, Math.random()); s.stop(t + length);
};
const howl = () => { rush(0.7, 260, 2600, 2600, 2.2, 0.6, 1.1); beep('triangle', 105, 0.34, 0, 0.9, 4.2); beep('sawtooth', 52, 0.1, 0, 0.9, 4.2); };
const beep = (type, f, volume, from, length, bend = 1) => {
  const o = ctx.createOscillator(), g = vol(0.001, side || fx), t = ctx.currentTime + from;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * bend, t + length);
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.006);
  g.gain.setValueAtTime(volume, t + length * 0.5);
  g.gain.exponentialRampToValueAtTime(0.001, t + length);
  o.connect(g); o.start(t); o.stop(t + length + 0.02);
};
