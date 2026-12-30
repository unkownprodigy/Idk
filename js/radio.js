// The radio: its stations, what they play, and the player's own songs. js/audio.js plays it, credits are in licenses.txt.

// Tracks are in assets/sound. [seconds of the loop, title, by whom, true if somebody talks and it plays once instead of twice]
export const TRACKS = {
  sunset: [80.84213, 'Unwind', 'HoliznaCC0'], phonk: [84.3956, 't4k3 d0p3', 'DJ HU15051'], trap: [93.91306, 'GT3', '1000 Handz'],
  block: [68.57145, 'Who da Illest', 'Ketsa'], kicks: [70.2439, 'Dope Beatz', 'Ketsa'], slowburn: [76.8, 'Soul Trap', 'Ketsa'],
  velvet: [74.66667, 'West Coast', 'Ketsa'], nightcall: [70, 'Neo Soul', 'Mr Smith'],
  northside: [60.8593, 'Leverage (Northside mix)', '1000 Handz'], blockwork: [60.86222, 'Hurdlez (Northside mix)', '1000 Handz'],
  backroad: [71.10782, 'Southern Soul', 'JMHBM'], twomiles: [76.80512, 'Two Miles to Nowhere', 'Vlad Annenkov'],
  honey: [69.82136, 'Honey', 'JMHBM'], escapada: [70.74057, 'Escapada', 'JMHBM'],
  kickstand1: [90.208, 'How to hold it', 'Ray and Bev', true], kickstand2: [81.86667, 'Gas or electric', 'Ray and Bev', true],
};
// said: where this station's announcer is in assets/sound/djs.mp3, and for how long
export const STATIONS = [
  { id: 'mix', name: 'Rearbound FM', kind: 'A bit of everything', said: [15.21, 2.3], tracks: Object.keys(TRACKS).filter(t => !TRACKS[t][3]) },
  { id: 'hiphop', name: 'Block 95', kind: 'Hip-hop', said: [0.1, 2.92], tracks: ['block', 'kicks', 'trap'] },
  { id: 'rnb', name: 'Velvet', kind: 'R&B', said: [3.32, 3.09], tracks: ['velvet', 'nightcall'] },
  { id: 'drill', name: 'Northside', kind: 'Drill', said: [6.72, 1.73], tracks: ['northside', 'blockwork'] },
  { id: 'country', name: 'Dirt Road 102', kind: 'Country', said: [8.74, 3.31], tracks: ['backroad', 'twomiles'] },
  { id: 'latin', name: 'Calor', kind: 'Latin', said: [12.35, 2.56], tracks: ['honey', 'escapada'] },
  { id: 'late', name: 'Nightdrive', kind: 'Phonk and chill', tracks: ['phonk', 'slowburn', 'sunset'] },
  { id: 'talk', name: 'The Kickstand', kind: 'Podcast', tracks: ['kickstand1', 'kickstand2'] },
  { id: 'mine', name: 'My music', kind: 'Your own songs', tracks: [] },
];
export const stationOf = id => STATIONS.find(s => s.id === id) || STATIONS[0];
const own = STATIONS.find(s => s.id === 'mine');
// The station after this one, then off (null), then the first again. An empty one is passed over.
export function after(id, on = true) {
  if (!on) return STATIONS[0].id;
  const all = STATIONS.filter(s => s.tracks.length), next = all[all.findIndex(s => s.id === id) + 1];
  return next ? next.id : null;
}
export const titleOf = name => name.startsWith('mine:') ? [songs.find(s => 'mine:' + s.id === name)?.title || 'Your song', ''] : TRACKS[name].slice(1, 3);

// ---- His own songs. They stay in this browser and are never sent anywhere.
export let songs = []; // { id, title }
const kept = new Map(); // where a browser keeps nothing, such as in a private window, they last until the page is closed
const listed = () => { own.tracks = songs.map(s => 'mine:' + s.id); };
let base;
const open = () => base ||= new Promise((ok, no) => { const r = indexedDB.open('rearbound-songs', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error); });
const ask = async (how, what) => { const store = (await open()).transaction('songs', how === 'get' || how === 'getAll' ? 'readonly' : 'readwrite').objectStore('songs'), r = store[how](what); return new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.transaction.onabort = () => no(r.transaction.error); }); };
export async function loadSongs() {
  try { songs = (await ask('getAll')).map(({ id, title }) => ({ id, title })).sort((a, b) => a.id - b.id); } catch { songs = []; }
  listed();
}
export async function bytesOf(name) {
  const id = +name.slice(5);
  return (kept.get(id) || (await ask('get', id)).bytes).slice(0); // decoding uses the bytes up
}
const MOST = 30, BIG = 15e6, LONG = 480;
export const tidy = name => name.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_\s]+/g, ' ').trim().slice(0, 60) || 'Song';
const lengthOf = file => new Promise(done => { const a = document.createElement('audio'), url = URL.createObjectURL(file), end = s => { clearTimeout(late); URL.revokeObjectURL(url); done(s); }, late = setTimeout(() => end(0), 4000); a.preload = 'metadata'; a.onloadedmetadata = () => end(a.duration); a.onerror = () => end(0); a.src = url; });
// works: a promise that fails if the bytes can't be played. Gives back what to tell the player.
export async function addSongs(files, works) {
  let added = 0, why = '';
  for (const file of files) {
    if (songs.length >= MOST) { why = `There is room for ${MOST} songs.`; break; }
    if (file.size > BIG || await lengthOf(file) > LONG) { why = 'Songs can be up to 8 minutes and 15 MB.'; continue; }
    try {
      const bytes = await file.arrayBuffer();
      await works(bytes.slice(0));
      const song = { id: Math.max(Date.now(), (songs.at(-1)?.id || 0) + 1), title: tidy(file.name) };
      await ask('put', { ...song, bytes }).catch(() => kept.set(song.id, bytes));
      songs.push(song); listed(); added++;
    } catch { why = `${tidy(file.name)} can't be played here.`; }
  }
  return [added && `${added} ${added === 1 ? 'song' : 'songs'} added.`, why].filter(Boolean).join(' ');
}
export async function dropSong(id) {
  songs = songs.filter(s => s.id !== id); listed(); kept.delete(id);
  await ask('delete', id).catch(() => {});
}
