// Takes the world, the bikes and the cars out of the web game and writes them to unreal/Plugins/Rearbound/Import. node export.cjs world|bikes|gear|rider
// Needs Playwright with a Chromium.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..'), OUT = path.join(__dirname, '../Plugins/Rearbound/Import'), what = process.argv[2];
const TYPES = { js: 'text/javascript', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', mp3: 'audio/mpeg' };
const server = http.createServer((q, r) => { const u = q.url.split('?')[0]; try { const b = fs.readFileSync(path.join(ROOT, u === '/' ? 'index.html' : u)); r.setHeader('content-type', TYPES[u.split('.').pop()] || 'text/html'); r.end(b); } catch { r.statusCode = 404; r.end(); } }).listen(0);
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ viewport: { width: 200, height: 120 } })).newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.addInitScript(() => localStorage.setItem('wheelie-highway', JSON.stringify({ learned: true, gas: true, looks: 'high', time: 1, crew: false, traffic: false })));
  await p.goto(`http://localhost:${server.address().port}/`);
  await p.waitForFunction(() => window.game && !document.getElementById('load'), null, { timeout: 80000 });
  await p.evaluate(() => { document.getElementById('start').click(); game.pause(true); });
  await p.addScriptTag({ type: 'module', url: '/unreal/tools/page.js' });
  await p.waitForFunction(() => window.port);
  const meshes = {}, save = async (start, file, whole) => { const r = await p.evaluate(([s, w]) => port.glb(s, w), [start, whole]); fs.writeFileSync(path.join(OUT, file + '.glb'), Buffer.from(r.data, 'base64')); for (const k in r.list) meshes[k] = { file, ...r.list[k] }; console.log(file, (r.data.length * 0.75 / 1e6).toFixed(1) + ' MB', Object.keys(r.list).length, 'meshes'); };
  const more = {};
  if (what === 'world') {
    console.log((await p.evaluate(() => port.world())).filter((l, i, a) => a.findIndex(k => k.split(' ')[1] === l.split(' ')[1]) === i).join('\n'));
    for (const n of ['north', 'middle', 'south']) await save('world_' + n, 'world_' + n);
  } else if (what === 'gear') {
    await p.evaluate(() => port.gear()); await save('gear', 'gear', true);
  } else if (what === 'rider') {
    const log = await p.evaluate(() => {
      port.dressed();
      const wheelie = (...more) => s => { const r = s.ride, e = (r.rel + r.pitchVel * .3) * 57.3 - 44, k = [...more]; if (!r.air && e < 2) k.push('KeyW'); if (e < -4 && r.speed > 18) k.push('Space'); if (e > 4) k.push('ShiftLeft'); return k; };
      const up = s => s.ride.rel > .62 && s.ride.airborne > 1, out = [], T = ['KeyJ', 'KeyK', 'KeyL', 'KeyH', 'KeyU', 'KeyI', 'KeyO', 'KeyY'], N = ['Knees', 'OneLeg', 'NoHands', 'HandDrag', 'SeatStand', 'HighChair', 'SideSaddle', 'LayBack'], A = ['HeelClicker', 'CanCan', 'Superman', 'NoHander', 'Tsunami', 'Cliffhanger', 'NacNac', 'RockSolid'];
      out.push(port.film('Ride', s => s.ride.speed < 30 ? ['KeyW'] : [], 2, 2, 3900, 25));
      out.push(port.film('Fast', () => ['KeyW'], 2, 1.5, 3900, 60));
      out.push(port.film('Brake', () => ['KeyS'], .25, .6, 3900, 60));
      out.push(port.film('Wheelie', wheelie(), up, 2, 3900, 25));
      T.forEach((k, i) => { let on = 0; out.push(port.film(N[i], s => { if (up(s)) on = 1; return wheelie(...on ? [k] : [])(s); }, s => up(s), 2.2, 3900, 25)); });
      const jump = more => s => s.ride.air > .15 ? more : ['KeyW'], off = s => s.ride.air > .15;
      out.push(port.film('Air', jump([]), off, 1.2, 1220, 60));
      T.forEach((k, i) => out.push(port.film('Air' + A[i], jump([k]), off, 1.2, 1220, 60)));
      out.push(port.film('Flip', jump(['Space']), off, 1.2, 1220, 60));
      return out; });
    console.log(log.join('\n'));
    const data = Buffer.from(await p.evaluate(() => port.rider()), 'base64'); fs.writeFileSync(path.join(OUT, 'rider.glb'), data); console.log('rider', (data.length / 1e6).toFixed(1), 'MB');
  } else {
    more.hinges = await p.evaluate(async () => { const { buildBike } = await import('/js/bike.js'), o = { varg: port.machine(buildBike(), 'varg') }; const { buildSurron } = await import('/js/surron.js'); o.surron = port.machine(buildSurron(), 'surron'); await port.cars(); return o; });
    await save('varg', 'varg', true); await save('surron', 'surron', true); await save('car_', 'cars', true);
  }
  const { materials, pictures } = await p.evaluate(() => ({ materials: port.materials, pictures: port.pictures }));
  const used = what === 'rider' ? new Set(Object.keys(materials).filter(k => k.startsWith('RB_rider_'))) : new Set(Object.values(meshes).flatMap(m => m.materials)), dir = path.join(OUT, 'Textures'); fs.mkdirSync(dir, { recursive: true });
  for (const k in materials) if (!used.has(k)) delete materials[k];
  for (const m of Object.values(materials)) for (const t of [m.map, m.normal]) if (t) { if (/^facade-/.test(t)) continue; else if (pictures[t]) fs.writeFileSync(path.join(dir, t), Buffer.from(pictures[t], 'base64')); else fs.copyFileSync(path.join(ROOT, 'assets', t), path.join(dir, t)); }
  fs.writeFileSync(path.join(OUT, what + '.json'), JSON.stringify({ meshes, materials, ...more }, null, 1));
  await b.close(); process.exit();
})().catch(e => { console.log(e.message.slice(0, 600)); process.exit(1); });
