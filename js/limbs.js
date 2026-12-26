// Legs are as thick as they look. This keeps one from going into the other, whatever a trick asks of them:
// knees swing aside and loose feet move over, while hips stay where they are, a planted foot stays planted, and no bone changes its length.
import * as THREE from 'three';

const V = () => new THREE.Vector3();
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const THIGH = 1.3, SHIN = 1.25, ROOM = 0.5; // the bones, and how far apart the middles of two trouser legs have to be
const FROM = 0.42; // the tops of his thighs do meet
const p = V(), q = V(), n = V(), line = V(), out = V(), a0 = V(), b0 = V(), ab = V(), cd = V(), ac = V();
// The nearest places on two bones, as shares of the way along each.
function nearest(a, b, c, d) {
  ab.subVectors(b, a); cd.subVectors(d, c); ac.subVectors(a, c);
  const A = ab.lengthSq(), E = cd.lengthSq(), F = cd.dot(ac), C = ab.dot(ac), B = ab.dot(cd), D = A * E - B * B;
  let s = D > 1e-5 ? clamp((B * F - C * E) / D, 0, 1) : 0.5, t = (B * s + F) / E;
  if (t < 0) { t = 0; s = clamp(-C / A, 0, 1); } else if (t > 1) { t = 1; s = clamp((B - C) / A, 0, 1); }
  return [s, t];
}
// The knee goes back to where both bones reach, on the side it is on now.
function bend(hip, knee, ankle, fallback) {
  line.subVectors(ankle, hip);
  let far = line.length();
  const most = (THIGH + SHIN) * 0.999, least = 0.62;
  line.divideScalar(far || 1);
  if (far > most || far < least) { far = clamp(far, least, most); ankle.copy(hip).addScaledVector(line, far); }
  const x = (THIGH * THIGH - SHIN * SHIN + far * far) / (2 * far), h = Math.sqrt(Math.max(0, THIGH * THIGH - x * x));
  out.subVectors(knee, hip); out.addScaledVector(line, -out.dot(line));
  if (out.lengthSq() < 1e-6) out.copy(fallback).addScaledVector(line, -fallback.dot(line));
  knee.copy(hip).addScaledVector(line, x).addScaledVector(out.normalize(), h);
}

export class Legs {
  constructor() { this.way = [V(), V(), V(), V()]; this.known = [false, false, false, false]; this.j = {}; this.gave = [V(), V(), V(), V()]; }
  // now: his joints. loose: how free each foot is to move, 0..1, right then left.
  // Gives back a copy with the legs put right.
  apart(now, loose) {
    const { j, way, known } = this;
    for (const k in now) (j[k] ||= V()).copy(now[k]);
    const legs = ['R', 'L'].map((s, i) => ({ hip: j['hip' + s], knee: j['knee' + s], ankle: j['ankle' + s], loose: clamp(loose[i], 0, 1) }));
    const [r, l] = legs;
    // Begins from how they were put right a moment ago, so nothing jumps.
    legs.forEach((g, i) => { g.knee.addScaledVector(this.gave[i * 2], 0.86); g.ankle.addScaledVector(this.gave[i * 2 + 1], 0.86 * g.loose); bend(g.hip, g.knee, g.ankle, a0); });
    a0.subVectors(r.hip, l.hip).normalize();
    for (let round = 0; round < 7; round++) {
      let worst = 0;
      for (let k = 0; k < 4; k++) { // thighs, thigh and shin, shin and thigh, shins
        const rs = k > 1, ls = k & 1;
        const [A, B, C, D] = [rs ? r.knee : p.lerpVectors(r.hip, r.knee, FROM), rs ? r.ankle : r.knee, ls ? l.knee : q.lerpVectors(l.hip, l.knee, FROM), ls ? l.ankle : l.knee];
        const [s, t] = nearest(A, B, C, D);
        n.copy(A).lerp(B, s).sub(b0.copy(C).lerp(D, t));
        const far = n.length();
        if (far > 1e-4) n.divideScalar(far); else n.copy(a0);
        // Deep inside each other they still know which side they came from, and go back there.
        const crossed = known[k] && n.dot(way[k]) < -0.2 && far < ROOM * 0.9;
        if (crossed) n.negate();
        const short = ROOM - (crossed ? -far : far);
        if (!round) { if (short > -0.5 && known[k]) way[k].lerp(n, 0.5).normalize(); else way[k].copy(n); known[k] = true; }
        if (short <= 0.004) continue;
        worst = Math.max(worst, short);
        // Each end of a bone gives as much as it can: a knee always, a foot only when nothing is under it.
        const push = (leg, shin, at, sign) => {
          if (!shin) { const u = FROM + (1 - FROM) * at; leg.knee.addScaledVector(n, sign * short * 0.5 / Math.max(u, 0.45)); return; }
          leg.knee.addScaledVector(n, sign * short * 0.55 * (1 - at * 0.5 * leg.loose));
          leg.ankle.addScaledVector(n, sign * short * 0.55 * at * leg.loose);
        };
        push(r, rs, s, 1); push(l, ls, t, -1);
      }
      if (worst < 0.004) break;
      for (const g of legs) bend(g.hip, g.knee, g.ankle, a0);
    }
    legs.forEach((g, i) => { const s = i ? 'L' : 'R'; this.gave[i * 2].subVectors(g.knee, now['knee' + s]); this.gave[i * 2 + 1].subVectors(g.ankle, now['ankle' + s]); });
    return j;
  }
}
