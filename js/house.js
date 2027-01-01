// His own place: the page with its rooms and what he can buy for it, his other bikes standing in the garage, and what there is to do there on foot.
import * as THREE from 'three';
import { BIKES, UNITS } from './config.js';
import { DECOR, ROOMS, WALLS, FLOORS } from './places.js';
import { Copy, shapesOf } from './mates.js';
import { outfit, has } from './garage.js';

const money = n => `$${n.toLocaleString('en-US')}`, UP = new THREE.Vector3(0, 1, 0), LEAN = new THREE.Vector3(0, 0, 1);
const ABOUT = { Garage: 'Where your bikes stand', 'Living room': 'Sofas, TV and a kitchen', Pool: 'In the garden', 'Second floor': 'Your bedroom and a terrace', 'Ramp park': 'Ramps behind the house', 'Rooftop deck': 'And people who come to the party', 'Gold gate': 'So everybody knows' };
const SAYS = { garage: 'Work on the bike', games: 'Play a game', house: 'Change the house', replay: 'Watch the replay', radio: 'Turn up the music' };
export class House {
  constructor(M) { this.M = M; this.at = false; this.copies = []; M.save.home ||= { decor: [], wall: 0, deck: 0 }; }
  others() { const { save } = this.M; return BIKES.map((_, i) => i).filter(i => i !== save.bike && has(save, 'bike', i)).slice(0, 10); }
  plan() { const { save, level } = this.M, h = save.home; return { level: level(), decor: h.decor, wall: h.wall, deck: h.deck, bikes: this.others().length, crew: save.crewname || '' }; }
  go() { return this.M.fly({ arena: 'home', name: 'Your place', o: this.plan() }); }
  draw() {
    const { $, save, level, abroad } = this.M, h = save.home, now = level(), cash = Math.floor(save.cash), home = abroad.arena && abroad.place.arena === 'home', more = this.others().length;
    const pick = (list, kind, title) => `<h3>${title}</h3><div class="chips">${list.map(([n], i) => `<button data-home_="${kind}-${i}" aria-pressed="${h[kind] === i}">${n}</button>`).join('')}</div>`;
    $('house').querySelector('div').innerHTML = `<button class="b lit" data-go_home><svg aria-hidden="true"><use href="#i-play"/></svg><span>${home ? 'See the changes' : 'Go home'}<small>${more + 1} bike${more ? 's' : ''} in the garage</small></span></button>
      <h3>Your house <small>grows with your level</small></h3><div class="rows">${ROOMS.map(([n, name]) => `<div class="row"><b>${name}<small>${ABOUT[name]}</small></b><span>${now >= n ? 'Built' : `Level ${n}`}</span></div>`).join('')}</div>
      <h3>Buy for it <small>${money(cash)}</small></h3><div class="rows">${DECOR.map(d => { const got = h.decor.includes(d.id); return `<button class="row" data-decor="${d.id}" ${got || cash < d.cost ? 'disabled' : ''}><b>${d.name}</b><span class="${!got && cash >= d.cost ? 'can' : ''}">${got ? 'Yours' : money(d.cost)}</span></button>`; }).join('')}</div>${pick(WALLS, 'wall', 'Walls')}${pick(FLOORS, 'deck', 'Garage floor')}`;
  }
  click(b) {
    const { save, store, chime, kaching, drawPage, trophy } = this.M, h = save.home;
    if (b.dataset.decor) { const d = DECOR.find(d => d.id === b.dataset.decor); if (h.decor.includes(d.id) || save.cash < d.cost) return true; save.cash -= d.cost; h.decor.push(d.id); kaching(0.6); chime([523, 784]); trophy('decor', h.decor.length); store(); drawPage(); return true; }
    if (b.dataset.home_) { const [k, i] = b.dataset.home_.split('-'); h[k] = +i; store(); drawPage(); return true; }
    return false;
  }
  // His bikes, on their stands. Called when he arrives somewhere.
  stand() {
    const { abroad, save, wheelOut } = this.M; this.clear(); this.at = !!abroad.arena && abroad.place.arena === 'home'; if (!this.at) return;
    const o = outfit(save), look = { paint: o.paint, wrap: o.wrap === 13 ? 0 : o.wrap, rim: o.rim, glow: o.glow }; this.owns = this.others();
    this.owns.forEach((i, n) => {
      const spot = abroad.arena.spec.spots[n]; if (!spot) return; const { own, model } = BIKES[i], c = new Copy(shapesOf(wheelOut(i)), look), up = (own?.wheelRadius || 1 / 3) * UNITS, half = (own?.wheelbase || 4.4 / 3) * UNITS / 2, yaw = spot[2];
      c.root.matrix.makeRotationFromQuaternion(new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(LEAN, model === 'quad' ? 0 : 0.16))).setPosition(spot[0] + Math.sin(yaw) * half, up + 0.3, spot[1] + Math.cos(yaw) * half);
      c.detail(true); c.turn.rotation.y = 0.3; abroad.stage.group.add(c.root); c.root.updateMatrixWorld(true); c.spot = spot; this.copies.push(c);
    });
  }
  clear() { for (const c of this.copies) { c.root.removeFromParent(); c.paint.dispose?.(); } this.copies = []; }
  leave() { this.clear(); this.at = false; }
  // What he can do where he stands. see(x, z, how near, what): see lookAround in main.js.
  reach(see) {
    const { M } = this, h = M.save.home, Z = 20000, to = name => () => ({ text: SAYS[name], go: () => { M.pause(); M.show(name); } });
    this.owns.forEach((i, n) => { const c = this.copies[n]; if (c) see(c.spot[0], c.spot[1] + Z, 9, () => ({ text: `Ride the ${BIKES[i].name}`, go: () => this.take(i) })); });
    see(-60, Z - 36, 9, to('garage')); see(-20, Z + 40, 8, to('house')); see(-98, Z + 40, 8, () => ({ text: 'Wash the bike', go: () => { M.wash(); M.toast('Clean', 'good', 1400); } }));
    if (h.decor.includes('arcade')) see(-95, Z + 26, 7, to('games')); if (h.decor.includes('sofa')) see(-30, Z + 24, 9, to('replay')); if (h.decor.includes('speakers')) for (const a of [-1, 1]) see(-60 + a * 34, Z - 35, 7, to('radio'));
  }
  // He rides that one out; the one he came on goes on a stand.
  take(i) { this.M.park(-60, 20020, Math.PI); this.M.ride(i); this.stand(); }
}
