// Where every joint is in each pose. Facing -z, +x is their right, y up. Turns are [lean back, left, right side up] in radians.
import * as THREE from '../../vendor/three/three.module.min.js';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const turnTo = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
export { clamp, smooth };
const side = k => (k === 'R' ? 1 : -1);
// Both arms do the same, one the mirror of the other.
const both = f => ({ R: f(1), L: f(-1) });
const hang = (J, s, out, fwd, far = 0.972) => { // an arm that hangs, a little bent
  const l = J.reach * far, w = V(out * s, -Math.sqrt(1 - out * out - fwd * fwd), -fwd).multiplyScalar(l);
  return { w: J.shoulder[s > 0 ? 'R' : 'L'].clone().add(w), pole: V(0.32 * s, 0, 1), d: V(-0.03 * s, -1, -0.2), p: V(-s, 0, 0.22), shape: 'loose' };
};
// Feet are planted at the same places in all standing poses, so that nobody slides from one to the other.
const plant = B => ({ R: { x: 0.21 * B.stance, z: 0.05, yaw: -0.16 }, L: { x: -0.37 * B.stance, z: -0.13, yaw: 0.36 } });
const relaxed = B => ({ pelvis: { at: [0.1 * B.stance, 0, 0], turn: [0, 0.07, 0.075 * B.sway] }, feet: plant(B), knee: { L: [-0.5, 0, -1] } });
const phoneIn = (J, s) => ({ hand: s > 0 ? 'R' : 'L' });
export const POSES = {
  // Weight on the right leg, arms down
  stand: B => ({ ...relaxed(B), chest: [0.02, 0.1, -0.05 * B.sway], head: [0.0, -0.1, 0.04],
    arms: J => ({ R: hang(J, 1, 0.075, 0.07), L: { ...hang(J, -1, 0.09, 0.17, 0.955), p: V(1, 0, 0.35) } }), phone: J => phoneIn(J, 1) }),
  // Hands put away: in the hoodie's pocket, in the shorts' pockets, arms folded, or a hand on the hip
  easy: B => ({ ...relaxed(B), chest: [{ hoodie: 0.05, tee: 0.04, long: 0.05, skirt: 0.02 }[B.name], 0.06, -0.045 * B.sway], head: [-0.02, 0.1, -0.03],
    arms: J => ({
      hoodie: both(s => ({ w: J.hips.clone().add(V(0.27 * s, 0.34, -0.235)), pole: V(1.2 * s, -0.3, 0.35), d: V(-0.95 * s, -0.2, 0.1), p: V(0, 0, 1), shape: 'flat' })),
      tee: both(s => ({ w: J.hips.clone().add(V(0.475 * s, 0.03, -0.05)), pole: V(0.75 * s, 0, 1), d: V(-0.22 * s, -0.9, -0.3), p: V(-s, 0.2, 0.1), shape: 'flat' })),
      long: { R: { w: J.chest(V(-0.17, 3.42, -0.4)), pole: V(0.9, -0.9, 0.25), d: V(-1, 0.16, 0.3), p: V(0.25, 0.1, 1), shape: 'loose' }, L: { w: J.chest(V(0.13, 3.58, -0.46)), pole: V(-0.9, -0.9, 0.25), d: V(1, 0.1, 0.12), p: V(-0.1, -0.5, 1), shape: 'loose' } },
      skirt: { R: { w: J.hips.clone().add(V(0.47, 0.32, 0.02)), pole: V(1, 0.1, 0.45), d: V(-0.42, -0.62, -0.62), p: V(-0.85, 0, 0.5), shape: 'loose' }, L: hang(J, -1, 0.1, 0.12, 0.962) },
    }[B.name]), phone: J => phoneIn(J, -1) }),
  // Looking at a phone in both hands
  text: B => ({ ...relaxed(B), chest: [-0.05, 0.02, -0.03 * B.sway], head: [-0.42, 0, 0],
    phone: J => ({ c: J.chest(V(0.02, 3.72, -0.86)), q: turnTo(-0.75, 0, 0) }),
    arms: J => both(s => ({ w: J.chest(V(0.17 * s + 0.02, 3.5, -0.69)), pole: V(0.62 * s, -1, 0.35), d: V(-0.34 * s, 0.62, -0.62), p: V(-0.72 * s, 0.3, 0.5), shape: 'grip' })) }),
  // Clapping, hands apart and together
  clap: B => ({ ...relaxed(B), chest: [0, 0.03, -0.03 * B.sway], head: [0.03, 0, 0], phone: J => phoneIn(J, 1),
    arms: J => both(s => ({ w: J.chest(V(0.27 * s, 3.78, -0.74)), pole: V(0.75 * s, -1, 0.3), d: V(-0.12 * s, 0.62, -0.75), p: V(-1 * s, 0, 0.05), shape: 'flat' })) }),
  clapped: B => ({ ...relaxed(B), chest: [-0.02, 0.03, -0.03 * B.sway], head: [0.02, 0, 0], phone: J => phoneIn(J, 1),
    arms: J => both(s => ({ w: J.chest(V(0.075 * s, 3.8, -0.78)), pole: V(0.75 * s, -1, 0.3), d: V(-0.05 * s, 0.62, -0.75), p: V(-1 * s, 0, 0), shape: 'flat' })) }),
  // Filming, the phone at eye level. The one in shorts holds it sideways.
  film: B => ({ ...relaxed(B), chest: [0.03, 0.02, -0.02 * B.sway], head: [0.0, 0, 0],
    phone: J => ({ c: J.eye.clone().add(V(0, -0.05, -1.06)), q: B.name === 'tee' ? turnTo(0, 0, Math.PI / 2) : turnTo(0, 0, 0) }),
    arms: J => both(s => (B.name === 'tee'
      ? { w: J.eye.clone().add(V(0.31 * s, -0.31, -0.93)), pole: V(0.75 * s, -1, 0.1), d: V(-0.2 * s, 0.93, -0.3), p: V(-0.75 * s, 0.1, 0.65), shape: 'grip' }
      : { w: J.eye.clone().add(V(0.17 * s, -0.37 - (s < 0 ? 0.04 : 0), -0.94)), pole: V(0.6 * s, -1, 0.1), d: V(-0.2 * s, 0.93, -0.26), p: V(-0.85 * s, 0.1, 0.5), shape: 'grip' })) }),
  // Cheering: knees bent and fists by the head, then stretched up on the toes
  crouch: B => ({ ...relaxed(B), pelvis: { at: [-0.02, -0.24, 0.12], turn: [-0.16, 0, 0.01] }, chest: [-0.16, 0, 0], head: [0.05, 0, 0], phone: J => phoneIn(J, 1),
    arms: J => both(s => ({ w: J.chest(V(0.72 * s, 4.92 + 0.05 * s, -0.5)), pole: V(1 * s, -0.75, 0.1), d: V(-0.08 * s, 1, -0.12), p: V(-0.35 * s, 0, -1), shape: 'fist' })) }),
  cheer: B => ({ ...relaxed(B), pelvis: { at: [-0.05, 0.12, 0], turn: [0.05, 0, 0.02] }, chest: [0.1, 0, 0.02], head: [0.14, 0, 0], shrug: 0.13, phone: J => phoneIn(J, 1),
    feet: { R: { ...plant(B).R, pitch: -0.42 }, L: { ...plant(B).L, pitch: -0.42 } },
    arms: J => both(s => ({ w: J.shoulder[s > 0 ? 'R' : 'L'].clone().add(V(0.37 * s, 0.965 + 0.012 * s, -0.12).normalize().multiplyScalar(J.reach * (s > 0 ? 0.975 : 0.95))), pole: V(0.9 * s, 0.1, 0.35), d: V(0.08 * s, 1, -0.05), p: V(-0.2 * s, 0, -1), shape: 'fist' })) }),
  // Walking: the right heel comes down, then the left leg swings past. Their mirror images are the other half of the stride.
  step: B => ({ pelvis: { at: [0, -0.02, 0], turn: [-0.03, 0.1, 0] }, chest: [-0.05, -0.14, 0], head: [-0.02, 0.05, 0], phone: J => phoneIn(J, 1),
    feet: { R: { x: 0.12 * B.stance, z: -0.86, yaw: -0.08, pitch: 0.3 }, L: { x: -0.12 * B.stance, z: 0.86, yaw: 0.08, pitch: -0.72 } }, knee: { L: [-0.15, 0, -1] },
    arms: J => ({ R: hang(J, 1, 0.09, -0.24, 0.985), L: { ...hang(J, -1, 0.05, 0.36, 0.94), d: V(0.05, -0.9, -0.45) } }) }),
  pass: B => ({ pelvis: { at: [0.05, 0, 0], turn: [-0.03, 0, 0.03 * B.sway] }, chest: [-0.05, 0, -0.02], head: [-0.02, 0, 0], phone: J => phoneIn(J, 1),
    feet: { R: { x: 0.1 * B.stance, z: 0, yaw: -0.08 }, L: { x: -0.11 * B.stance, z: 0.2, yaw: 0.06, pitch: -0.5, lift: 0.17 } }, knee: { L: [-0.1, 0, -1] },
    arms: J => ({ R: hang(J, 1, 0.085, 0.03), L: hang(J, -1, 0.085, 0.11) }) }),
};
// Two bones from a to t: where the joint between them is, bent towards pole, and where the end gets to.
function ik(a, t, l1, l2, pole) {
  const dir = t.clone().sub(a), d = clamp(dir.length(), Math.abs(l1 - l2) + 0.05, (l1 + l2) * 0.9985); dir.normalize();
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), out = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  return { mid: a.clone().addScaledVector(dir, x).addScaledVector(out, h), end: a.clone().addScaledVector(dir, d), dir, out, short: t.distanceTo(a) - d };
}
// lowest(foot turn): how far below the ankle the lowest point of a shoe turned like that is
export function solve(B, name, lowest) {
  const P = POSES[name](B), warn = [], pelvisQ = turnTo(...P.pelvis.turn), chestQ = turnTo(...P.chest), headQ = turnTo(...P.head), at = V(...P.pelvis.at).add(V(0, B.hipY, 0));
  const feet = {};
  for (const k of 'RL') { const f = P.feet[k], q = turnTo(f.pitch || 0, f.yaw, 0); feet[k] = { q, a: V(f.x, lowest(q) + (f.lift || 0), f.z), free: !!f.lift }; }
  // Down until both legs reach the ground
  for (let i = 0; i < 40; i++) for (const k of 'RL') { const h = V(B.hipX * side(k), 0, 0).applyQuaternion(pelvisQ).add(at), over = h.distanceTo(feet[k].a) - (B.thigh + B.shin) * 0.9965; if (over > 0) at.y -= over; }
  const spine = [], c = at.clone(), N = 48, dy = (B.neckY - B.hipY) / N;
  for (let i = 0; i <= N; i++) { const q = pelvisQ.clone().slerp(chestQ, smooth(2.85, 4.0, B.hipY + i * dy)); spine.push({ c: c.clone(), q }); c.add(V(0, dy, 0).applyQuaternion(q)); }
  const onSpine = p => { const i = clamp((p.y - B.hipY) / dy, 0, N), a = spine[Math.floor(i)], b = spine[Math.min(N, Math.floor(i) + 1)], t = i - Math.floor(i), q = a.q.clone().slerp(b.q, t); return a.c.clone().lerp(b.c, t).add(V(p.x, p.y - B.hipY - i * dy, p.z).applyQuaternion(q)); };
  const NAPE = V(0, 4.56, 0.03), nape = onSpine(NAPE), onHead = p => p.clone().sub(NAPE).applyQuaternion(headQ).add(nape);
  const lift = V(-0.03, 1, 0).multiplyScalar(P.shrug || 0), shoulder = {}, hip = {};
  const shrugged = p => { const w = smooth(0.1, 0.42, Math.abs(p.x)) * smooth(3.55, 4.12, p.y), s = Math.sign(p.x); return onSpine(p).add(V(lift.x * s, lift.y, 0).applyQuaternion(chestQ).multiplyScalar(w)); };
  for (const k of 'RL') { const s = side(k); shoulder[k] = onSpine(V(B.shoulder[0] * s, B.shoulder[1], B.shoulder[2])).add(V(lift.x * s, lift.y, 0).applyQuaternion(chestQ)); hip[k] = V(B.hipX * s, 0, 0).applyQuaternion(pelvisQ).add(at); }
  const J = { shoulder, hips: at, reach: B.upper + B.fore, chest: onSpine, eye: onHead(V(0, 4.86, -0.32)) }, targets = P.arms(J), arms = {}, legs = {};
  for (const k of 'RL') {
    const t = targets[k], i = ik(shoulder[k], t.w, B.upper, B.fore, t.pole), d = t.d.clone().normalize(), p = t.p.clone().addScaledVector(d, -t.p.dot(d)).normalize();
    if (i.short > 0.06) warn.push(`${k} hand ${i.short.toFixed(2)} short`);
    const bend = i.end.clone().sub(i.mid).normalize().angleTo(d); if (bend > 1.35) warn.push(`${k} wrist bent ${(bend * 57.3) | 0}`);
    arms[k] = { a: shoulder[k], m: i.mid, e: i.end, hinge: i.out.clone().cross(i.dir).normalize(), d, p, shape: t.shape };
    const pole = V(...(P.knee?.[k] || [side(k) * 0.1, 0, -1])), l = ik(hip[k], feet[k].a, B.thigh, B.shin, pole);
    if (l.short > 0.02) warn.push(`${k} foot ${l.short.toFixed(2)} short`);
    legs[k] = { a: hip[k], m: l.mid, e: l.end, hinge: l.dir.clone().cross(l.out).normalize(), q: feet[k].q };
  }
  const ph = P.phone(J);
  return { onSpine, shrugged, onHead, headQ, nape, pelvisQ, at, arms, legs, phone: ph, warn };
}
