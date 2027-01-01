// The trick school: one thing at a time, from the first wheelie to a whole run. What he has passed is kept, and he goes on from there.
// Each: what to do, how ([with the thumbs, the keys, a controller]), and how one sees that he has done it. w keeps what a lesson needs to remember.
const did = name => (G, w) => G.did(name), held = s => G => G.wheel >= s;
export const LESSONS = [
  { name: 'Lift it', how: 'Hold Gas and pull back', test: held(0.6) },
  { name: 'Find the balance', how: 'Front too high: lean forward. Dropping: more gas. Hold 4 seconds', test: held(4) },
  { name: 'Steer on one wheel', how: 'Swerve left and right during a wheelie', test: (G, w) => { if (!G.up) return w.l = w.r = 0; if (G.ride.lean > 0.16) w.l = 1; if (G.ride.lean < -0.16) w.r = 1; return w.l && w.r; } },
  { name: 'Knee knocker', how: 'Wheelie, then Knees', test: did('Knee knocker') },
  { name: 'One leg', how: 'Wheelie, then One leg', test: did('One leg') },
  { name: 'No hands', how: 'Wheelie, then No hands. Let go before it drops', test: did('No hands') },
  { name: 'Hand drag', how: 'Wheelie, then Hand drag', test: did('Hand drag') },
  { name: 'Burnout', how: 'Stand still. Hold Burnout for a second', test: did('Burnout') },
  { name: 'Ten seconds', how: 'Small moves. Breathe', test: held(10) },
  { name: 'Combo', how: 'Three different tricks in one wheelie', test: (G, w) => { if (!G.up) { w.set = new Set(); return false; } for (const n of G.moves()) if (TRICK.has(n)) (w.set ||= new Set()).add(n); return w.set?.size >= 3; } },
  { name: 'Stoppie', how: 'Ride, let go of Gas, then brake hard and lean forward', test: did('Stoppie') },
  { name: 'Graduation', how: 'Hold it 15 seconds', test: held(15) },
];
const TRICK = new Set(['Knee knocker', 'One leg', 'No hands', 'Hand drag', 'Seat stand', 'High chair', 'Side saddle', 'Lay back', 'Knee ride', 'Crowd wave', 'Heel drag']);
export const school = G => {
  const S = G.save, all = LESSONS.length; let i = (S.school || 0) % all, w = {}, wait = 1.2, t = 0, passed = 0, tell = true; const from = S.school || 0;
  return { goal: { text: '', left: '' },
    step(dt) {
      const L = LESSONS[i]; if (!L) return; t += dt;
      if (wait > 0) { wait -= dt; this.goal.text = L.name; this.goal.left = `${i + 1} of ${all}`; if (wait <= 0) { tell = true; w = {}; G.forget(); } return; }
      if (tell) { tell = false; t = 0; G.toast(L.how, '', 4200); }
      this.goal.text = `${L.name}: ${L.how}`; this.goal.left = G.wheel > 0.5 ? `${G.wheel.toFixed(1)} s` : `${i + 1} of ${all}`;
      if (!L.test(G, w)) return;
      passed++; i++; const first = (S.school || 0) < from + passed && (S.school || 0) < all; if (first) S.school = (S.school || 0) + 1;
      G.pay(first ? 100 + i * 25 : 40, `${L.name} passed`); G.chime([659, 880, 1175]); G.cheer(); wait = 2.6;
      if (i === all) G.over({ title: 'You graduated', won: true, score: all, lines: [['Lessons', `${all} of ${all}`]], cash: first ? 2500 : 300 });
    },
    stop() {} };
};
