// The story, the side jobs and the three things to do today: what each one asks for, and how it is going. Riding around without one stays
// free of all this. No graphics in here, so tests/ can run it.
import { AVENUES, CROSS } from './town.js';
import { TRAIL } from './land.js';
import { CLIMB, TRACK, ROUND } from './outlands.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const [WEST, EAST] = AVENUES, LANE = 7; // riders keep to the right, as everybody does
const turn = (x, row) => [x, CROSS[row]]; // the middle of a crossing
const north = (x, z) => [x + LANE, z], south = (x, z) => [x - LANE, z];
const trail = (from, to, by = 14) => Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, i) => TRAIL[(from + i * by) % TRAIL.length]);
const facing = ([ax, az], [bx, bz]) => Math.atan2(ax - bx, az - bz);
const onTrail = i => [...TRAIL[i], facing(TRAIL[i], TRAIL[i + 4])];

// goal: [kind, how many, names]. What each kind counts:
//   wheelie: seconds in one go.  total: seconds up, all together.  speed: mph, on one wheel.  paid: cash from one combo.  mult: the combo's x.
//   moves: any of these moves, so many times.  each: every one of these moves.  flips, clean: flips landed, and landed on one wheel.
//   air: jumps this many seconds long (names is how many of them).  far: metres on one wheel in one go.
//   gates: through every gate.  race: first to the last gate.  duel: more seconds on one wheel than the rival when the time is up.  escape: get away.
// time: how long there is. par: finishing within this is the third star. whole: a crash ends it. open: in the open world.
// from: where it starts: how far along the highway, or [x, z, which way]. gates: [x, z] in the open world, [how much further, x] on the highway.
export const STORY = [
  { name: 'New in town', about: 'Show the crew you can ride', jobs: [
    { id: 's1', title: 'First impression', hour: 1, goal: ['wheelie', 5], text: 'Hold a wheelie for 5 seconds', par: 45, cash: 200,
      say: [['Ace', 'So you are the new one. Everybody says they can ride.'], ['Ace', 'Get the front wheel up and keep it there for five seconds. Then we talk.']], end: ['Ace', 'Okay. You can balance. Meet the crew.'] },
    { id: 's2', title: 'Show some knees', hour: 1, goal: ['each', 2, ['Knee knocker', 'One leg']], text: 'Knee knocker and One leg on one wheel', par: 50, cash: 250,
      say: [['Jay', 'A straight wheelie is nice. Style is better.'], ['Jay', 'Knock your knees, then ride on one leg. Slide your thumb from Gas on to a trick.']], end: ['Jay', 'Ha! The people on the beach loved that.'] },
    { id: 's3', title: 'Through traffic', hour: 0, goal: ['moves', 4, ['Close pass', 'Inches away']], text: 'Pass 4 cars really close', par: 60, cash: 300,
      say: [['Rico', 'You ride like the road is empty. It is not.'], ['Rico', 'Pass four cars close enough to touch. The closer, the more it pays.']], end: ['Rico', 'I could not look. Good.'] },
    { id: 's4', title: 'A package for Nova', hour: 1, open: true, from: [EAST + LANE, -395, 0], goal: ['gates', 6], text: 'Ride through every light', time: 75, par: 42, cash: 400, gift: ['who', 'Jay'],
      gates: [north(EAST, -545), turn(EAST, 2), turn(0, 2), turn(WEST, 2), turn(WEST, 3), turn(0, 3)],
      say: [['Nova', 'I am Nova. I build the bikes you lot keep breaking.'], ['Nova', 'I need this part across town, quick. Follow the lights and do not drop it.']], end: ['Nova', 'Still warm. Come by whenever you want something faster.'] },
  ] },
  { name: 'Air time', about: 'Leave the ground', jobs: [
    { id: 's5', title: 'Off the ground', hour: 1, open: true, from: [42, 330, 0], goal: ['air', 1.6, 2], text: 'Two jumps of 1.6 seconds', par: 45, cash: 450,
      say: [['Jay', 'See the hills? That is where I learned to fly.'], ['Jay', 'Line up with a ramp and give it full gas. Two big jumps.']], end: ['Jay', 'You came down on your wheels. That is more than I did.'] },
    { id: 's6', title: 'Upside down', hour: 1, goal: ['flips', 1], text: 'Land a flip off a ramp', par: 50, cash: 550,
      say: [['Jay', 'Now the big one.'], ['Jay', 'Pull the stick back as you leave the ramp, and let go to land it. Commit. Halfway is the only way it hurts.']], end: ['Jay', 'Did you see that? Somebody tell me they filmed it!'] },
    { id: 's7', title: 'Trail run', hour: 0, open: true, from: onTrail(4), goal: ['gates', 9], text: 'Follow the trail through every light', gates: trail(20, 132), time: 80, par: 46, cash: 650,
      say: [['Nova', 'New suspension. I have to know if it holds.'], ['Nova', 'Take it down the dirt trail as fast as you dare.']], end: ['Nova', 'Not one bolt loose. I am good. You are not bad either.'] },
    { id: 's8', title: 'Rico\'s bet', hour: 0, goal: ['race', 1], text: 'Beat Rico to the finish', gates: [[2300, 0]], rival: 'Rico', pace: 0.86, cash: 800, gift: ['who', 'Rico'],
      say: [['Rico', 'Fast is easy to say. Down to the big tunnel bend, you and me.'], ['Rico', 'If I win, you wash my bike for a month.']], end: ['Rico', 'Fine. I will wash yours.'] },
  ] },
  { name: 'Night shift', about: 'Someone else rides here after dark', jobs: [
    { id: 's9', title: 'Blue lights', hour: 2, cops: true, goal: ['escape', 1], text: 'Lose the police', par: 45, cash: 900,
      say: [['Kane', 'Cute little crew. This road is ours after dark.'], ['Kane', 'I called some friends for you. The ones with the blue lights.'], ['Ace', 'That is Kane. Go, go, go! Get far ahead, or get off the road.']], end: ['Ace', 'You lost them? Kane is not going to like that.'] },
    { id: 's10', title: 'Downtown loop', hour: 2, open: true, from: [WEST + LANE, -395, 0], goal: ['gates', 9], text: 'Every light in the city, before the time runs out', time: 100, par: 62, cash: 1000,
      gates: [north(WEST, -545), turn(WEST, 2), north(WEST, -1100), turn(WEST, 4), turn(0, 4), turn(EAST, 4), south(EAST, -1100), turn(EAST, 2), turn(0, 2)],
      say: [['Kane', 'Lucky. Let us see if you know the city.'], ['Kane', 'My crew does this loop in a hundred seconds.']], end: ['Nova', 'I had a watch on you. Kane has never been that quick.'] },
    { id: 's11', title: 'Storm rider', hour: 4, goal: ['wheelie', 12], text: 'Hold a wheelie for 12 seconds in the storm', par: 50, cash: 1100,
      say: [['Rico', 'Nobody rides in this.'], ['Ace', 'Exactly. So nobody will forget it. Twelve seconds, on wet road.']], end: ['Rico', 'Lightning behind you and everything. Unreal.'] },
    { id: 's12', title: 'Roxy\'s rules', hour: 2, goal: ['duel', 1], text: 'More time on one wheel than Roxy', time: 50, rival: 'Roxy', cash: 1300, gift: ['who', 'Ace'],
      say: [['Roxy', 'I am Roxy. Kane rides fast. I ride up.'], ['Roxy', 'Fifty seconds. Whoever has the front wheel off the ground longest.']], end: ['Roxy', 'Huh. Maybe I picked the wrong crew.'] },
  ] },
  { name: 'Rearbound', about: 'Take the road back', jobs: [
    { id: 's13', title: 'Make some noise', hour: 1, goal: ['mult', 10], text: 'Build a combo up to x10', par: 60, cash: 1500,
      say: [['Ace', 'Kane wants a last ride. Everybody will be watching.'], ['Ace', 'You need to be loud. Mix tricks, swerves and close passes until the combo hits ten.']], end: ['Ace', 'They heard that at the pier.'] },
    { id: 's14', title: 'The Rearbound', hour: 0, goal: ['clean', 2], text: 'Land two flips on the back wheel', par: 100, cash: 1800, gift: ['who', 'Nova'],
      say: [['Roxy', 'Kane has one trick nobody else does. A flip that lands on one wheel.'], ['Nova', 'Hold the stick back a little as you come down. Do it twice so I know it was not luck.']], end: ['Nova', 'They should name the game after that.'] },
    { id: 's15', title: 'Kane\'s road', hour: 3, goal: ['race', 1], text: 'Beat Kane to the finish', gates: [[3300, 0]], rival: 'Kane', pace: 0.93, cash: 2200,
      say: [['Kane', 'No friends, no lights. Just the road.'], ['Kane', 'First to the finish keeps it.']], end: ['Kane', 'Best of two.'] },
    { id: 's16', title: 'One wheel left', hour: 0, goal: ['duel', 1], text: 'More time on one wheel than Kane', time: 75, rival: 'Kane', keen: 1, cash: 5000, gift: ['who', 'Kane'], bonus: ['rim', 'Gold'],
      say: [['Kane', 'Sunset. The whole beach is out there.'], ['Ace', 'You came here not knowing a soul. Look behind you.'], ['Kane', 'Seventy-five seconds. Longest on one wheel takes the road.']], end: ['Kane', 'It is your road. Need one more in that crew?'] },
  ] },
];
// Whenever there is time for one.
export const JOBS = [
  { id: 'j1', title: 'Ten seconds', hour: 1, goal: ['wheelie', 10], text: 'Hold a wheelie for 10 seconds', par: 30, cash: 200 },
  { id: 'j2', title: 'Knock knock', hour: 0, goal: ['moves', 5, ['Knee knocker']], text: '5 knee knockers', par: 45, cash: 250 },
  { id: 'j3', title: 'Needle', hour: 1, goal: ['moves', 10, ['Close pass', 'Inches away']], text: '10 close passes', par: 75, cash: 400 },
  { id: 'j4', title: 'Slalom', hour: 0, goal: ['moves', 8, ['Swerve']], text: '8 swerves on one wheel', par: 40, cash: 350 },
  { id: 'j5', title: 'Look, no hands', hour: 1, goal: ['each', 3, ['No hands', 'Lay back', 'Hand drag']], text: 'No hands, Lay back and Hand drag', par: 60, cash: 500 },
  { id: 'j6', title: 'Night courier', hour: 2, open: true, from: [EAST + LANE, -395, 0], goal: ['gates', 7], text: 'Seven drops across the city', time: 85, par: 50, cash: 600, gates: [turn(EAST, 1), turn(0, 1), turn(WEST, 1), turn(WEST, 3), turn(0, 3), turn(EAST, 3), north(EAST, -1100)] },
  { id: 'j7', title: 'Flip school', hour: 1, goal: ['flips', 3], text: 'Land 3 flips', par: 90, cash: 700 },
  { id: 'j8', title: 'Hang time', hour: 0, goal: ['air', 2.6, 1], text: 'One jump of 2.6 seconds', par: 45, cash: 600 },
  { id: 'j9', title: 'Whole trail', hour: 3, open: true, from: onTrail(228), goal: ['gates', 12], text: 'The far side of the trail, in the wet', gates: trail(244, 398), time: 100, par: 62, cash: 800 },
  { id: 'j10', title: 'Getaway', hour: 0, cops: true, goal: ['escape', 1], whole: true, text: 'Lose the police without crashing', par: 40, cash: 800 },
  { id: 'j11', title: 'Ace\'s race', hour: 2, goal: ['race', 1], text: 'Beat Ace to the finish', gates: [[2900, 0]], rival: 'Ace', pace: 0.9, cash: 900 },
  { id: 'j12', title: 'Half a minute', hour: 4, goal: ['wheelie', 30], text: '30 seconds on one wheel, in the storm', par: 75, cash: 1500 },
  { id: 'j13', title: 'Quarter mile', hour: 1, goal: ['far', 400], text: 'A quarter mile on the back wheel', par: 45, cash: 700 },
  { id: 'j14', title: 'Payday', hour: 0, goal: ['paid', 1500], text: 'One combo worth $1,500', par: 90, cash: 1500 },
  { id: 'j15', title: 'Storm run', hour: 4, open: true, from: [EAST + LANE, -395, 0], goal: ['gates', 10], text: 'Ten lights through the storm', time: 90, par: 56, cash: 1000,
    gates: [north(EAST, -545), turn(EAST, 2), turn(EAST, 3), turn(0, 3), turn(0, 2), turn(WEST, 2), turn(WEST, 3), turn(WEST, 4), turn(0, 4), turn(EAST, 4)] },
  { id: 'j16', title: 'Roxy\'s race', hour: 1, goal: ['race', 1], text: 'Beat Roxy to the finish', gates: [[3000, 0]], rival: 'Roxy', pace: 0.88, cash: 1000 },
  { id: 'j17', title: 'Rico\'s minute', hour: 0, goal: ['duel', 1], text: 'More time on one wheel than Rico', time: 60, rival: 'Rico', keen: 0.45, cash: 1100 },
  { id: 'j18', title: 'Night flight', hour: 2, goal: ['air', 2, 3], text: 'Three jumps of 2 seconds', par: 90, cash: 900 },
  { id: 'j19', title: 'Show off', hour: 0, goal: ['each', 4, ['Knee knocker', 'One leg', 'Seat stand', 'High chair']], text: 'Knee knocker, One leg, Seat stand and High chair', par: 80, cash: 900 },
  { id: 'j20', title: 'Rush hour', hour: 3, goal: ['moves', 15, ['Close pass', 'Inches away']], text: '15 close passes in the wet', par: 110, cash: 1200 },
  { id: 'j21', title: 'Clean getaway', hour: 4, cops: true, goal: ['escape', 1], whole: true, text: 'Lose the police in the storm without crashing', par: 50, cash: 1400 },
  { id: 'j22', title: 'Three clean ones', hour: 0, goal: ['clean', 3], text: 'Land three flips on the back wheel', par: 150, cash: 2500 },
  { id: 'j23', title: 'Smoke show', hour: 1, goal: ['moves', 3, ['Donut']], text: 'Three donuts in a burnout', par: 25, cash: 500, tip: 'burnout' },
  { id: 'j24', title: 'Burn it down', hour: 2, goal: ['moves', 1, ['Tire pop']], text: 'Burn the back tire until it pops', par: 14, cash: 600, tip: 'burnout' },
  { id: 'j25', title: 'Other end up', hour: 0, goal: ['moves', 3, ['Stoppie']], text: 'Three stoppies', par: 45, cash: 600, tip: 'stoppie' },
  { id: 'j26', title: 'Sideways', hour: 3, goal: ['moves', 5, ['Drift']], text: 'Five drifts in the wet', par: 50, cash: 800, tip: 'drift' },
  { id: 'j27', title: 'Whole menu', hour: 1, goal: ['each', 4, ['Burnout', 'Donut', 'Stoppie', 'Drift']], text: 'Burnout, Donut, Stoppie and Drift', par: 50, cash: 1200, tip: 'burnout' },
  { id: 'j28', title: 'Drag night: Rico', hour: 2, drag: true, goal: ['race', 1], text: 'Quarter mile. Burn the tire warm before the green light', gates: [[1207, 0]], rival: 'Rico', pace: 0.9, cash: 900 },
  { id: 'j29', title: 'Drag night: Roxy', hour: 0, drag: true, goal: ['race', 1], text: 'Quarter mile. A hot tire pulls away harder', gates: [[1207, 0]], rival: 'Roxy', pace: 0.96, cash: 1400 },
  { id: 'j30', title: 'Drag night: Kane', hour: 4, drag: true, goal: ['race', 1], text: 'Quarter mile in the storm. Make the start count', gates: [[1207, 0]], rival: 'Kane', pace: 1.01, cash: 2500 },
  { id: 'j31', title: 'To the top', hour: 1, open: true, from: [...CLIMB[2], facing(CLIMB[2], CLIMB[6])], goal: ['gates', 9], text: 'Up the mountain trail to the summit', gates: Array.from({ length: 9 }, (_, i) => CLIMB[16 + i * 19]), time: 75, par: 50, cash: 1200 },
  { id: 'j32', title: 'Moto', hour: 0, open: true, from: [...TRACK[4], facing(TRACK[4], TRACK[8])], goal: ['gates', 15], text: 'One lap of the motocross park', gates: Array.from({ length: 15 }, (_, i) => TRACK[(28 + i * 27) % TRACK.length]), time: 110, par: Math.ceil(ROUND / 40), cash: 1200 },
  { id: 'j33', title: 'Island hopping', hour: 0, open: true, from: [420, 600, -Math.PI / 2], goal: ['gates', 5], text: 'Out to the lighthouse island, over the sea', gates: [[640, 600], [840, 650], [1180, 650], [1390, 640], [1540, 640]], time: 50, par: 32, cash: 1500 },
];
const TALE = STORY.flatMap(c => c.jobs);
export const find = id => TALE.find(j => j.id === id) || JOBS.find(j => j.id === id);
export const after = id => TALE[TALE.findIndex(j => j.id === id) + 1];
// save.stars: { id: how many }. A story job opens once the one before it is done.
export const opened = (stars, id) => { const i = TALE.findIndex(j => j.id === id); return i < 1 || !!stars[TALE[i - 1].id]; };
export const total = stars => Object.values(stars).reduce((a, n) => a + n, 0);
export const MOST = (TALE.length + JOBS.length) * 3;
export const THIRD = j => j.goal[0] === 'race' ? 'Win by a clear gap' : j.goal[0] === 'duel' ? 'Win by 8 seconds' : `Under ${j.par} seconds`;

// One go at a job.
export class Run {
  constructor(job) { Object.assign(this, { job, state: 'on', why: '', time: 0, n: 0, need: job.goal[0] === 'gates' ? job.gates.length : job.goal[0] === 'race' || job.goal[0] === 'duel' || job.goal[0] === 'escape' ? 1 : job.goal[0] === 'air' ? job.goal[2] : job.goal[1], gate: 0, crashes: 0, mine: 0, theirs: 0, gapped: 0, names: new Set() }); }
  get left() { return this.job.time ? Math.max(0, this.job.time - this.time) : null; }
  finish(won, why = '') { if (this.state !== 'on') return; this.state = won ? 'won' : 'lost'; this.why = why; }
  reach(n) { this.n = Math.max(this.n, n); if (this.n >= this.need) this.finish(true); }
  // Something that happened: 'move', 'flips', 'air', 'paid', 'crash', 'police'
  tell(what, a, b) {
    if (this.state !== 'on') return;
    const [kind, n, names] = this.job.goal;
    if (what === 'crash') { this.crashes++; if (this.job.whole) this.finish(false, 'You crashed'); }
    else if (what === 'move') { if (kind === 'moves' && names.includes(a)) this.reach(this.n + 1); else if (kind === 'each' && names.includes(a)) { this.names.add(a); this.reach(this.names.size); } }
    else if (what === 'flips') { if (kind === 'flips') this.reach(this.n + a); else if (kind === 'clean' && b) this.reach(this.n + a); }
    else if (what === 'air') { if (kind === 'air' && a >= n) this.reach(this.n + 1); }
    else if (what === 'paid') { if (kind === 'paid') this.reach(a); }
    else if (what === 'police' && kind === 'escape') { if (a === 'busted') this.finish(false, 'Busted'); else if (a === 'lost' || a === 'wreck') this.reach(1); }
  }
  // now: { up, wheel (seconds of this wheelie), cash (of this combo), mult, run (metres of this wheelie), x, z or gone (how far along the highway since the start), rival: { up, gone } }
  step(dt, now) {
    if (this.state !== 'on') return;
    this.time += dt;
    const { job } = this, [kind] = job.goal, { rival } = now;
    if (kind === 'wheelie') this.reach(now.wheel); else if (kind === 'paid') this.reach(now.cash); else if (kind === 'mult') this.reach(now.mult); else if (kind === 'far') this.reach(now.run);
    if (kind === 'gates' || kind === 'race') {
      const g = job.gates[this.gate];
      if (g && (job.open ? Math.hypot(now.x - g[0], now.z - g[1]) < 15 : now.gone >= g[0])) { this.gate++; this.passed = true; }
      if (kind === 'gates') this.reach(this.gate);
      else {
        this.gapped = now.gone - (rival?.gone ?? 0);
        if (this.gate >= job.gates.length) this.finish(this.gapped >= 0 || !rival, 'You came second'); else if (rival && rival.gone >= job.gates.at(-1)[0]) this.finish(false, `${job.rival} got there first`);
      }
    }
    if (kind === 'duel') {
      if (now.up) this.mine += dt;
      if (rival?.up) this.theirs += dt;
      if (this.left <= 0) this.finish(this.mine > this.theirs, `${job.rival} stayed up longer`);
    } else if (this.left === 0) this.finish(false, 'Out of time');
  }
  // One for doing it, one for doing it without a crash, one for doing it well.
  get stars() {
    if (this.state !== 'won') return [false, false, false];
    const kind = this.job.goal[0], well = kind === 'race' ? this.gapped >= (this.job.drag ? 25 : 60) : kind === 'duel' ? this.mine - this.theirs >= 8 : this.time <= this.job.par;
    return [true, !this.crashes, well];
  }
  // What to put on the screen while riding: a few words, and no more.
  get line() {
    const { job, n, need } = this, [kind] = job.goal, s = v => v.toFixed(1);
    return kind === 'wheelie' ? `Wheelie ${s(n)} / ${need}s` : kind === 'gates' ? `Lights ${n} / ${need}` : kind === 'race' ? (this.gapped >= 0 ? '1st' : '2nd') : kind === 'duel' ? `You ${s(this.mine)}  ${job.rival} ${s(this.theirs)}`
      : kind === 'escape' ? 'Lose the police' : kind === 'air' ? `Jumps ${n} / ${need}` : kind === 'flips' || kind === 'clean' ? `Flips ${n} / ${need}` : kind === 'mult' ? `Combo x${n} / x${need}` : kind === 'paid' ? `Combo $${Math.floor(n)} / $${need}` : kind === 'far' ? `${Math.floor(n)} / ${need} m`
        : kind === 'each' ? job.goal[2].filter(k => !this.names.has(k)).join(' + ') || 'Done' : `${job.goal[2][0]} ${n} / ${need}`;
  }
}

// ---------------------------------------------------------------- levels
// Points come from combos, flips, spins, tricks and getting away from the police.
const RANKS = ['New in town', 'Curb hopper', 'Front wheel up', 'Street regular', 'Lane splitter', 'Night rider', 'Balance point', 'Block famous', 'Twelve o\'clock', 'City legend', 'Rearbound'];
export const rank = level => RANKS[clamp(Math.floor(level / 3), 0, 10)], rankAt = level => 400 * level + 150 * level * level;
export const levelOf = points => { let n = 0; while (n < 30 && points >= rankAt(n + 1)) n++; return n; };

// ---------------------------------------------------------------- today
// Three things that fill up by themselves while he rides, different every day and the same for everybody.
const POOL = [
  ['paid', 'Bank $# from combos', [600, 1000, 1500], 1], ['flips', 'Land # flips', [3, 5, 8], 1], ['near', 'Pass # cars close', [12, 20, 30], 1], ['up', 'Ride # seconds on one wheel', [60, 100, 150], 1],
  ['tricks', 'Do # tricks', [10, 15, 25], 1], ['long', 'Hold one wheelie for # seconds', [12, 20, 30], 0], ['miles', 'Ride # miles', [2, 3, 4], 1], ['swerves', 'Swerve # times on one wheel', [10, 15, 25], 1], ['spins', 'Land # 360s', [2, 3, 5], 1], ['top', 'Build a combo to x#', [8, 11, 15], 0], ['jobs', 'Finish # missions', [1, 2, 3], 1],
  ['burnt', 'Do burnouts for # seconds', [10, 20, 30], 1], ['donuts', 'Spin # donuts', [3, 5, 8], 1], ['stoppies', 'Do # stoppies', [3, 5, 8], 1], ['drifts', 'Drift # times', [4, 7, 10], 1],
];
export const dayOf = date => date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
export function today(day) {
  let seed = day * 48271 % 2147483647 || 1;
  const roll = n => { seed = seed * 16807 % 2147483647; return seed % n; }, left = [...POOL.keys()];
  return [0, 1, 2].map(hard => { const [kind, text, sizes, adds] = POOL[left.splice(roll(left.length), 1)[0]], n = sizes[hard]; return { kind, n, adds: !!adds, text: text.replace('#', n.toLocaleString('en-US')).replace(/(\b1) (\w+)s\b/, '$1 $2'), cash: [200, 350, 600][hard] }; });
}
// Counts something towards today's. save.daily: { day, n: [], done: [], row }. Returns those it finished.
export function fill(daily, day, kind, amount) {
  if (daily.day !== day) Object.assign(daily, { row: daily.done?.every(Boolean) && daily.done.length === 3 && isNext(daily.day, day) ? daily.row || 0 : 0, day, n: [0, 0, 0], done: [false, false, false] });
  return today(day).filter((t, i) => {
    if (t.kind !== kind || daily.done[i]) return false;
    daily.n[i] = clamp(t.adds ? daily.n[i] + amount : Math.max(daily.n[i], amount), 0, t.n);
    if (daily.n[i] < t.n) return false;
    daily.done[i] = true;
    if (daily.done.every(Boolean)) daily.row = (daily.row || 0) + 1;
    return true;
  });
}
const isNext = (a, b) => { if (!a) return false; const d = new Date(Math.floor(a / 10000), Math.floor(a / 100) % 100 - 1, a % 100 + 1); return dayOf(d) === b; };

// ---------------------------------------------------------------- what is hidden in the open world, and what stars open
export const COINS = 30;
export const FUN = [
  { id: 'heads', name: 'Big heads', about: 'Everybody gets one', stars: 5 },
  { id: 'moon', name: 'Moon gravity', about: 'Jumps go on and on', stars: 12 },
  { id: 'turbo', name: 'Turbo', about: 'Half as fast again', stars: 24 },
];
