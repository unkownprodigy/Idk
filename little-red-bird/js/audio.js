// All sound is made on the spot: a slow piano lullaby over soft strings, birdsong, a breeze, rain, wing beats and star chimes.
const midi = n => 440 * 2 ** ((n - 69) / 12);
const BEAT = .98, RATE = 24000;
// Two verses of eight bars, four slow beats each: [left hand, low to high] and a tune of [beat, note]. G major, like the star chimes.
const G = [43, 50, 59, 62], DF = [42, 50, 57, 62], EM = [40, 52, 59, 62], CM = [48, 55, 59, 64], GB = [47, 55, 59, 67], AM = [45, 52, 60, 64], D = [50, 57, 62, 66];
const VERSE = [[G, [[0, 74], [3, 76]]], [DF, [[0, 74], [2, 69]]], [EM, [[0, 71], [3, 74]]], [CM, [[0, 67]]], [GB, [[0, 74], [2, 79]]], [CM, [[0, 76], [3, 74]]], [AM, [[0, 72], [2, 71]]], [D, [[0, 69]]]];
const REPLY = [[EM, [[0, 79], [2, 76]]], [CM, [[0, 74], [2, 76]]], [G, [[0, 74], [3, 71]]], [DF, [[0, 69]]], [CM, [[0, 72], [1, 74], [2, 76]]], [GB, [[0, 74], [2, 71]]], [AM, [[0, 69], [2, 71]]], [D, [[0, 69], [2, 66]]]];
const SONG = [[VERSE, 1, 0], [REPLY, 1, 0], [VERSE, .45, 12], [REPLY, .9, 0], [VERSE, 0, 0]];   // verse, loudness of the tune, how much higher

export class Sound {
  constructor() { this.music = true; this.fx = true; this.run = 0; this.lastStar = 0; }
  /** Browsers only allow sound after a touch or a key, so this is called from the first one. */
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { navigator.audioSession.type = 'playback'; } catch { /* only on iPhone and iPad: lets the music play even with the silent switch on */ }
    const c = this.ctx = new A(), out = c.createDynamicsCompressor(); out.connect(c.destination);
    const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.mus = gain(this.music ? .5 : 0, out); this.sfx = gain(this.fx ? .8 : 0, out);
    const len = c.sampleRate * 3.2 | 0, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    const wet = (v, to) => { const r = c.createConvolver(); r.buffer = ir; r.connect(gain(v, to)); return r; };
    this.musRoom = wet(.35, this.mus); this.fxRoom = wet(.3, this.sfx);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), nd = nb.getChannelData(0); let b = 0; for (let i = 0; i < nd.length; i++) { b = b * .97 + (Math.random() * 2 - 1) * .2; nd[i] = b; }
    // Breeze: soft noise whose loudness drifts.
    const w = c.createBufferSource(), f = c.createBiquadFilter(), g = gain(.035, this.sfx), lfo = c.createOscillator(); w.buffer = nb; w.loop = true; f.type = 'lowpass'; f.frequency.value = 520; w.connect(f).connect(g); lfo.frequency.value = .09; lfo.connect(gain(.018, g.gain)); lfo.start(); w.start();
    // Rain: brighter noise, silent until a shower comes.
    const rs = c.createBufferSource(), rf = c.createBiquadFilter(); this.wet = gain(0, this.sfx); rs.buffer = nb; rs.loop = true; rs.playbackRate.value = 1.7; rf.type = 'highpass'; rf.frequency.value = 900; rs.connect(rf).connect(this.wet); rs.start();
    this.bar = 0; this.at = c.currentTime + .25; this.nextSong = c.currentTime + 3; this.timer = setInterval(() => { if (c.state === 'running') this.plan(); }, 120);
  }
  set(music, fx) { this.music = music; this.fx = fx; if (this.ctx) { const t = this.ctx.currentTime; this.mus.gain.setTargetAtTime(music ? .5 : 0, t, .15); this.sfx.gain.setTargetAtTime(fx ? .8 : 0, t, .1); } }
  rain(v) { if (this.ctx && Math.abs(v - (this.rainy || 0)) > .03) { this.rainy = v; this.wet.gain.setTargetAtTime(v * .16, this.ctx.currentTime, .8); } }
  sleep(yes) { if (this.ctx) (yes ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }
  tone(f, t, len, vol, type, to, room, attack = .006) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0004, t + len);
    o.connect(g); g.connect(to); if (room) g.connect(room); o.start(t); o.stop(t + len + .05); return o;
  }
  /** One soft piano note: a few harmonics of a felt-covered string, worked out once for every fourth key and then reused. */
  piano(n, t, v) {
    const c = this.ctx, key = Math.round(n / 4) * 4, keys = this.keys ||= {};
    if (!keys[key]) {
      const len = RATE * 4.5 | 0, b = keys[key] = c.createBuffer(1, len, RATE), d = b.getChannelData(0), f = midi(key), soft = key > 66 ? 2.3 : 1.75;
      for (let h = 1; h < 9 && f * h < 5000; h++) for (const off of [.9997, 1.0004]) { const w = 2 * Math.PI * f * h * off * Math.sqrt(1 + .0004 * h * h) / RATE, fall = Math.exp(-(.55 + h * .42 + f / 900) / RATE), k = 2 * Math.cos(w); let amp = .5 * h ** -soft, y1 = 0, y0 = -Math.sin(w); for (let i = 0; i < len; i++) { const y = k * y1 - y0; d[i] += y1 * amp; y0 = y1; y1 = y; amp *= fall; } }
      for (let i = 0; i < len; i++) d[i] *= Math.min(1, i / (RATE * .009)) * Math.min(1, (len - i) / (RATE * .5));
    }
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = keys[key]; s.playbackRate.value = 2 ** ((n - key) / 12); g.gain.value = v; s.connect(g); g.connect(this.mus); g.connect(this.musRoom); s.start(t);
  }
  /** Write out the music a little ahead of time. */
  plan(until = this.ctx.currentTime + .8) {
    const c = this.ctx; if (this.at < c.currentTime) this.at = c.currentTime + .1;
    while (this.at < until) {
      const [verse, loud, up] = SONG[(this.bar >> 3) % SONG.length], [hand, tune] = verse[this.bar & 7], t = this.at, loose = () => Math.random() * .022;
      [0, 1, 2, 3, 2, 1].forEach((k, i) => this.piano(hand[k], t + i * BEAT / 2 + loose(), (i ? .15 : .26) * (.88 + Math.random() * .2)));
      for (const n of hand.slice(1)) this.tone(midi(n), t, BEAT * 5.4, .017, 'triangle', this.mus, this.musRoom, BEAT * 1.6);
      if (loud) for (const [b, n] of tune) this.piano(n + up, t + b * BEAT + loose(), .46 * loud * (b ? .85 : 1));
      if (!loud && this.bar % 2) this.piano(hand[3] + 12, t + 3 * BEAT + loose(), .2);
      this.at += BEAT * 4; this.bar++;
    }
    if (c.currentTime > this.nextSong) { this.nextSong = c.currentTime + 4 + Math.random() * 8; this.song(.035, 2600 + Math.random() * 1400); }
  }
  bell(n, t, v, to, room) { const f = midi(n); this.tone(f, t, 2.2, v, 'sine', to, room); this.tone(f * 2, t, 1.1, v * .28, 'sine', to, room); this.tone(f * 4.07, t, .35, v * .12, 'sine', to, room); }
  song(v, f) { const t = this.ctx.currentTime, n = 2 + Math.random() * 3 | 0; for (let i = 0; i < n; i++) { const s = t + i * .15, o = this.tone(f, s, .12, v, 'sine', this.sfx, this.fxRoom, .012), k = Math.random() < .5 ? 1.35 : .78; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f * k, s + .05); o.frequency.exponentialRampToValueAtTime(f * 1.05, s + .11); } }
  chirp() { if (this.ctx) this.song(.13, 2500); }
  puff(f, len, v) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; q.type = 'bandpass'; q.Q.value = .8; q.frequency.setValueAtTime(f, t); q.frequency.exponentialRampToValueAtTime(f * .45, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + len * .25); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(q).connect(g).connect(this.sfx); s.start(t, Math.random() * 2); s.stop(t + len + .02); }
  flap() { this.puff(800, .22, .75); }
  rustle() { this.puff(3200, .3, 1.1); setTimeout(() => this.puff(2500, .25, .8), 90); }
  star() { if (!this.ctx) return; const t = this.ctx.currentTime; this.run = t - this.lastStar < 4 ? this.run + 1 : 0; this.lastStar = t; const n = [67, 71, 74, 76, 79, 83, 86][Math.min(6, this.run % 8)]; this.bell(n + 12, t, .2, this.sfx, this.fxRoom); this.bell(n + 19, t + .08, .1, this.sfx, this.fxRoom); }
  cheer() { if (this.ctx) [67, 71, 74, 79, 83].forEach((n, i) => this.bell(n + 12, this.ctx.currentTime + .25 + i * .13, .16, this.sfx, this.fxRoom)); }
  click() { if (this.ctx) this.tone(620, this.ctx.currentTime, .12, .12, 'sine', this.sfx); }
}
