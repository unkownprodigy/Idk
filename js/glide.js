// The physics goes in fixed steps and the screen has a beat of its own, so a picture falls somewhere between two steps, most of all in slow motion.
// This shows everything where it was at that very moment: it remembers the step before, and eases between the two while the picture is made.
const RIDE = ['height', 'pitch', 'rel', 'lean', 'turn', 'squat', 'dive', 'shake', 'legs', 'body'], PLACE = ['d', 'x', 'px', 'pz', 'z', 'yaw', 'heading'];
const JUMP = 6; // further than this in one step, or turned more than this, and he has been put somewhere else

export class Glide {
  constructor() { this.was = null; this.true = null; }
  forget() { this.was = null; }
  // Before each step. o: { ride, … } and where he is, in any of the ways above.
  note(o) {
    const w = this.was ||= {};
    for (const k of PLACE) w[k] = o[k];
    for (const k of RIDE) w['ride ' + k] = o.ride[k];
    w.ride = o.ride;
  }
  // share: how far into the next step this picture is, 0..1. Ends with back().
  to(o, share) {
    const { was } = this, kept = this.true = {};
    if (!was || was.ride !== o.ride) { this.true = null; return o; }
    const ease = (from, now) => typeof from !== 'number' || typeof now !== 'number' || !(Math.abs(now - from) < JUMP) ? now : from + (now - from) * share;
    for (const k of PLACE) if (o[k] !== undefined) { kept[k] = o[k]; o[k] = ease(was[k], o[k]); }
    for (const k of RIDE) { kept['ride ' + k] = o.ride[k]; o.ride[k] = ease(was['ride ' + k], o.ride[k]); }
    return o;
  }
  back(o) {
    const kept = this.true;
    if (!kept) return o;
    for (const k of PLACE) if (k in kept) o[k] = kept[k];
    for (const k of RIDE) o.ride[k] = kept['ride ' + k];
    this.true = null;
    return o;
  }
}
