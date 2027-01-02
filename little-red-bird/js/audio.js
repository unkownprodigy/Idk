// All sound is made on the spot: a small music-box waltz, birdsong, a breeze, wing beats and star chimes.
const midi = n => 440 * 2 ** ((n - 69) / 12);
const BEAT = .74;
// Sixteen bars in three-time: a chord for each bar, and a tune as [beat, note].
const CHORDS = [[43, 59, 62, 67], [40, 59, 64, 67], [48, 60, 64, 67], [50, 57, 62, 66], [43, 59, 62, 67], [40, 59, 64, 67], [45, 57, 60, 64], [50, 57, 62, 66], [43, 59, 62, 67], [40, 59, 64, 67], [48, 60, 64, 69], [47, 59, 62, 67], [48, 60, 64, 67], [43, 59, 62, 67], [50, 57, 60, 66], [43, 55, 59, 62]];
const TUNE = [[[0, 74], [1, 71], [2, 74]], [[0, 76], [2, 74]], [[0, 72], [1, 76], [2, 79]], [[0, 78]], [[0, 79], [1, 74], [2, 71]], [[0, 76], [2, 71]], [[0, 69], [1, 72], [2, 71]], [[0, 69]], [[0, 74], [1, 71], [2, 74]], [[0, 76], [2, 79]], [[0, 81], [1, 79], [2, 76]], [[0, 74]], [[0, 76], [1, 79], [2, 76]], [[0, 74], [2, 71]], [[0, 69], [1, 71], [2, 69]], [[0, 67]]];

export class Sound {
  constructor() { this.music = true; this.fx = true; this.run = 0; this.lastStar = 0; }
  /** Browsers only allow sound after a touch or a key, so this is called from the first one. */
  start() {
    if (this.ctx) { if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    const c = this.ctx = new A(), out = c.createDynamicsCompressor(); out.connect(c.destination);
    const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.mus = gain(this.music ? .85 : 0, out); this.sfx = gain(this.fx ? .8 : 0, out);
    const len = c.sampleRate * 2.4 | 0, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3.2; }
    const wet = (v, to) => { const r = c.createConvolver(); r.buffer = ir; r.connect(gain(v, to)); return r; };
    this.musRoom = wet(.35, this.mus); this.fxRoom = wet(.3, this.sfx);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), nd = nb.getChannelData(0); let b = 0; for (let i = 0; i < nd.length; i++) { b = b * .97 + (Math.random() * 2 - 1) * .2; nd[i] = b; }
    // Breeze: soft noise whose loudness drifts.
    const w = c.createBufferSource(), f = c.createBiquadFilter(), g = gain(.035, this.sfx), lfo = c.createOscillator(); w.buffer = nb; w.loop = true; f.type = 'lowpass'; f.frequency.value = 520; w.connect(f).connect(g); lfo.frequency.value = .09; lfo.connect(gain(.018, g.gain)); lfo.start(); w.start();
    // Rain: brighter noise, silent until a shower comes.
    const rs = c.createBufferSource(), rf = c.createBiquadFilter(); this.wet = gain(0, this.sfx); rs.buffer = nb; rs.loop = true; rs.playbackRate.value = 1.7; rf.type = 'highpass'; rf.frequency.value = 900; rs.connect(rf).connect(this.wet); rs.start();
    this.bar = 0; this.at = c.currentTime + .25; this.nextSong = c.currentTime + 3; this.timer = setInterval(() => this.plan(), 120);
  }
  set(music, fx) { this.music = music; this.fx = fx; if (this.ctx) { const t = this.ctx.currentTime; this.mus.gain.setTargetAtTime(music ? .85 : 0, t, .15); this.sfx.gain.setTargetAtTime(fx ? .8 : 0, t, .1); } }
  rain(v) { if (this.ctx && Math.abs(v - (this.rainy || 0)) > .03) { this.rainy = v; this.wet.gain.setTargetAtTime(v * .16, this.ctx.currentTime, .8); } }
  sleep(yes) { if (this.ctx) (yes ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}); }
  tone(f, t, len, vol, type, to, room, attack = .006) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0004, t + len);
    o.connect(g); g.connect(to); if (room) g.connect(room); o.start(t); o.stop(t + len + .05); return o;
  }
  plan() {
    const c = this.ctx; if (c.state !== 'running') return; if (this.at < c.currentTime) this.at = c.currentTime + .1;
    while (this.at < c.currentTime + .6) {
      const k = this.bar % 16, round = (this.bar / 16 | 0) % 3, t = this.at, [bass, ...up] = CHORDS[k];
      this.tone(midi(bass), t, 2.3, .2, 'sine', this.mus, null, .03);
      for (const n of up) this.tone(midi(n), t, BEAT * 3.4, .022, 'triangle', this.mus, this.musRoom, .7);
      up.forEach((n, i) => { this.tone(midi(n + (round === 1 ? 12 : 0)), t + i * BEAT, 1.5, .06, 'sine', this.mus, this.musRoom); if (round === 1) this.tone(midi(up[(i + 1) % 3] + 12), t + (i + .5) * BEAT, 1.2, .035, 'sine', this.mus, this.musRoom); });
      if (round !== 1) for (const [b, n] of TUNE[k]) this.bell(n + (round === 2 && k > 7 ? 12 : 0), t + b * BEAT + Math.random() * .012, .15, this.mus, this.musRoom);
      this.at += BEAT * 3; this.bar++;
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
