// All sound is synthesised, so there are no audio files.
let ctx, master, motor, low, tone, motorGain, windGain, scrapeGain, skidGain, palmGain, noise, muted = false;

let hushed = false; // paused on purpose
// A phone call or another app can hold on to the sound. It then comes back at the next touch.
const wake = () => { if (ctx && !hushed && ctx.state !== 'running') ctx.resume().catch(() => {}); };
for (const e of ['touchend', 'pointerup', 'keydown']) addEventListener(e, wake, { passive: true });
export function startAudio() {
  hushed = false;
  if (ctx) return wake();
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  ctx = new Audio();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.6;
  master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const gain = v => { const g = ctx.createGain(); g.gain.value = v; return g; };
  motorGain = gain(0);
  tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.connect(motorGain).connect(master);
  const wire = (type, v) => { const o = ctx.createOscillator(), g = gain(v); o.type = type; o.connect(g); g.connect(tone); o.start(); return o; };
  motor = [wire('sawtooth', 0.16), wire('triangle', 0.4), wire('sine', 0.14)];
  low = wire('square', 0.05);
  const hiss = (type, f, q) => {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = gain(0);
    s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q;
    s.connect(b); b.connect(g); g.connect(master); s.start();
    return g;
  };
  windGain = hiss('bandpass', 500, 0.5);
  scrapeGain = hiss('bandpass', 2600, 1.6);
  skidGain = hiss('bandpass', 950, 5);
  palmGain = hiss('bandpass', 1500, 0.8);
}
export function updateAudio(speed, throttle, scraping, riding, sliding = 0, turning = speed, palm = 0, whine = 1) { // turning: how fast the motor spins the back wheel. palm: a hand on the road. whine: how high this motor sings
  if (!ctx) return;
  const t = ctx.currentTime, f = 70 + turning * 6.5 * whine;
  const set = (p, v) => p.setTargetAtTime(v, t, 0.05);
  [1, 2, 5.02].forEach((k, i) => set(motor[i].frequency, f * k));
  set(low.frequency, 38 + turning * 0.9);
  set(tone.frequency, 500 + throttle * 1800 + turning * 14);
  set(motorGain.gain, riding ? 0.07 + throttle * 0.2 : 0);
  set(windGain.gain, riding ? Math.min(0.3, (speed / 110) ** 2 * 0.35) : 0);
  set(scrapeGain.gain, scraping ? 0.32 : 0);
  set(palmGain.gain, palm * (0.1 + Math.min(0.2, speed / 400)) * (0.75 + Math.random() * 0.5));
  set(skidGain.gain, riding && speed > 3 ? Math.min(0.9, sliding) : 0);
}
export function thud(volume = 0.5, freq = 260, length = 0.35) {
  if (!ctx) return;
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
  s.buffer = noise; b.type = 'lowpass'; b.frequency.value = freq;
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + length);
  s.connect(b); b.connect(g); g.connect(master);
  s.start(t, Math.random()); s.stop(t + length);
}
export function chime(notes) {
  if (!ctx) return;
  notes.forEach((f, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.08;
    o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.32);
  });
}
// Air rushing past: a swerve, a car, a leg.
export function whoosh(volume = 0.4, freq = 600) {
  if (!ctx) return;
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
  s.buffer = noise; b.type = 'bandpass'; b.Q.value = 1.4;
  b.frequency.setValueAtTime(freq * 0.6, t);
  b.frequency.linearRampToValueAtTime(freq * 1.5, t + 0.1);
  b.frequency.exponentialRampToValueAtTime(freq * 0.45, t + 0.34);
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.1);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
  s.connect(b); b.connect(g); g.connect(master);
  s.start(t, Math.random()); s.stop(t + 0.38);
}
// A ramp's booster: a howl that climbs all the way to the lip.
export function surge() {
  if (!ctx) return;
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
  s.buffer = noise; b.type = 'bandpass'; b.Q.value = 2.2;
  b.frequency.setValueAtTime(260, t);
  b.frequency.exponentialRampToValueAtTime(2600, t + 0.7);
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(0.7, t + 0.45);
  g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
  s.connect(b); b.connect(g); g.connect(master);
  s.start(t, Math.random()); s.stop(t + 1.1);
  beep('triangle', 105, 0.34, 0, 0.9, 4.2);
  beep('sawtooth', 52, 0.1, 0, 0.9, 4.2);
}
const beep = (type, f, volume, from, length, bend = 1) => {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + from;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * bend, t + length);
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.006);
  g.gain.setValueAtTime(volume, t + length * 0.5);
  g.gain.exponentialRampToValueAtTime(0.001, t + length);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + length + 0.02);
};
export function knock(n = 1) { if (ctx) { beep('sine', 210 + Math.min(n, 12) * 14, 0.5, 0, 0.09, 0.5); thud(0.35, 1400, 0.05); } }
export function horn(coming, volume = 1, lorry = false, length = 0.38) {
  if (ctx && volume > 0.03) for (const f of lorry ? [147, 185, 220] : [370, 466]) beep('sawtooth', f * (coming ? 1.08 : 1), 0.05 * volume, 0.04, length * (lorry ? 1.5 : 1), coming ? 0.84 : 0.94);
}
export function setMuted(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.6, ctx.currentTime, 0.02); }
export function pauseAudio(p) { hushed = p; if (ctx) p ? ctx.suspend().catch(() => {}) : wake(); }
