// Plays the real game in a browser. Run from the little-red-bird folder: node tests/play.cjs [name of one part]
// Needs Playwright with Chromium. Serves the folder itself.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r); });

const parts = {
  async keyboard(open) {
    const p = await open(480, 420); await p.keyboard.press('Space'); assert(await p.isVisible('#hud'), 'SPACE starts the game'); await p.run(1.5);
    const a = await p.state(); await p.keyboard.press('Space'); await p.run(.5); assert((await p.state()).y > a.y + .3, 'SPACE lifts the bird');
    const y0 = (await p.state()).yaw; await p.keyboard.down('ArrowLeft'); await p.run(1); await p.keyboard.up('ArrowLeft'); const y1 = (await p.state()).yaw; assert(y1 > y0 + .3, 'left arrow turns left');
    await p.keyboard.down('ArrowRight'); await p.run(2); await p.keyboard.up('ArrowRight'); assert((await p.state()).yaw < y1 - .5, 'right arrow turns right');
    await p.keyboard.press('Escape'); assert(await p.isVisible('#paused')); const z = (await p.state()).z; await p.run(1); assert.equal((await p.state()).z, z, 'nothing moves while paused');
    await p.click('#resume'); await p.click('#pause'); await p.click('#pause-settings'); await p.click('[data-set=obstacles]'); await p.click('#close-settings'); await p.click('#home'); assert(await p.isVisible('#play'));
    await p.reload(); await p.ready(); await p.click('#open-settings'); assert.equal(await p.getAttribute('[data-set=obstacles]', 'aria-checked'), 'false', 'settings are remembered');
  },
  async touch(open) {
    const p = await open(390, 780, true); await p.tap('#music'); assert.equal(await p.textContent('#music'), 'Music: off'); await p.tap('#play'); await p.run(1.5);
    const a = await p.state(); await p.touchscreen.tap(195, 350); await p.run(.5); assert((await p.state()).y > a.y + .3, 'a tap lifts the bird');
    const y0 = (await p.state()).yaw, b = await p.locator('#right').boundingBox(); assert(b.width >= 90, 'large buttons');
    await p.mouse.move(b.x + 50, b.y + 50); await p.mouse.down(); await p.run(1); await p.mouse.up(); assert((await p.state()).yaw < y0 - .3, 'the arrow button turns'); const y2 = (await p.state()).yaw; await p.run(.1); await p.evaluate(() => 0);
    for (const s of ['#score', '#pause', '#left', '#right', '#say']) { const q = await p.locator(s).boundingBox(); assert(q.x >= 0 && q.x + q.width <= 390, s + ' fits the screen'); } void y2;
  },
  // Nobody touches anything: the game must still be pleasant.
  async hands_off(open) { const p = await open(480, 300); await p.click('#play'); await p.journey(240, 0); const s = await p.state(); assert(s.count > 60, `stars come by themselves (${s.count})`); },
  // No help, and wild random input: never under ground, never lost, never stuck, always stars.
  async wild(open) { const p = await open(480, 300, false, { help: false }); await p.click('#play'); const r = await p.journey(300, 1); assert(r.stars > 5, 'stars are within reach however she flies'); },
  // Straight at the middle of 60 trees, low and high: she must always slide round and carry on.
  async trees(open) {
    const p = await open(480, 300, false, { help: false }); await p.click('#play'); await p.run(1);
    const r = await p.evaluate(() => { const g = littleRedBird; let met = 0, past = 0, tried = 0, jump = 0, leafy = 0; for (const t of g.trees.slice(1, 61)) for (const h of [3, 7]) {
      tried++; const a = tried * 1.7, sx = Math.sin(a), sz = Math.cos(a); g.put(t.x - sx * 20, t.y + h, t.z - sz * 20, a); let hit = 0, prev = g.state;
      for (let i = 0; i < 180; i++) { g.step(1 / 30); const s = g.state, d = Math.hypot(s.x - prev.x, s.z - prev.z); if (s.bumped) hit = 1; if (i > 20 && s.leafy) leafy++; if (d < 300) jump = Math.max(jump, d); prev = s; }
      met += hit; let ex = prev.x - t.x, ez = prev.z - t.z; ex -= 768 * Math.round(ex / 768); ez -= 768 * Math.round(ez / 768); if (Math.hypot(ex, ez) > t.r + 4) past++; } return { tried, met, past, jump, leafy: leafy / tried / 160 }; });
    console.log('   ', JSON.stringify(r)); assert(r.met > r.tried * .5, 'trees are really there'); assert.equal(r.past, r.tried, 'she always gets past'); assert(r.jump < .8, 'no sudden jerks'); assert(r.leafy < .01, 'the camera stays out of the trees');
  },
  async open_skies(open) { const p = await open(480, 300, false, { obstacles: false }); await p.click('#play'); const r = await p.journey(150, 1); assert.equal(r.bumps, 0, 'nothing to bump into'); },
};

(async () => {
  await new Promise(r => server.listen(0, r)); const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pick = process.argv[2]; let bad = 0;
  for (const [name, part] of Object.entries(parts)) {
    if (pick && pick !== name) continue; const errors = [], t = Date.now(), contexts = [];
    try {
      await part(async (width, height, hasTouch = false, saved) => {
        const c = await browser.newContext({ viewport: { width, height }, hasTouch, isMobile: hasTouch }); contexts.push(c); if (saved) await c.addInitScript(s => localStorage.getItem('little-red-bird') || localStorage.setItem('little-red-bird', s), JSON.stringify(saved));
        const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text()));
        p.ready = async () => { await p.waitForFunction('window.littleRedBird'); await p.waitForSelector('#loading', { state: 'detached' }); }; p.state = () => p.evaluate('littleRedBird.state'); p.run = s => p.evaluate(n => { for (let i = 0; i < n; i++) littleRedBird.step(1 / 60); }, s * 60 | 0);
        p.journey = async (secs, wild) => { const r = await p.evaluate(([secs, wild]) => {
          const g = littleRedBird, key = (t, code) => dispatchEvent(new KeyboardEvent(t, { code })); let low = 99, high = 0, bumps = 0, was = 0, far = 0, seen = 0, fail = '', up = 0, aloft = 0, prev = g.state, t0 = performance.now(), n = secs * 30;
          for (let i = 0; i < n; i++) {
            if (wild && i % 20 === 0) { const r = Math.random(); key('keyup', 'ArrowLeft'); key('keyup', 'ArrowRight'); if (r < .3) key('keydown', 'ArrowLeft'); else if (r < .6) key('keydown', 'ArrowRight'); if (Math.random() < (i < n / 2 ? .5 : .12)) { key('keydown', 'Space'); key('keyup', 'Space'); } }
            g.step(1 / 30); const s = g.state; if (![s.x, s.y, s.z, s.yaw].every(Number.isFinite)) { fail = 'lost the bird'; break; }
            low = Math.min(low, s.above); high = Math.max(high, s.over); up = s.over > 20 ? up + 1 / 30 : 0; aloft = Math.max(aloft, up); if (s.bumped && !was) bumps++; was = s.bumped; const d = Math.hypot(s.x - prev.x, s.z - prev.z); if (d < 300) { far += d; } prev = s; if (i > 60 && s.stars) seen++;
          }
          return { low, high, aloft, bumps, far, stars: g.state.count, starry: seen / (n - 60), fail, msPerStep: (performance.now() - t0) / n };
        }, [secs, wild]); console.log('   ', JSON.stringify(r)); assert(!r.fail, r.fail); assert(r.low > .9, 'never touches the ground'); assert(r.high < 45 && r.aloft < 6, 'never lost in the clouds: past the edge of a wood she soon glides down'); assert(r.far > secs * 6, 'never stuck'); assert(r.starry > .98, 'always stars about'); return r; };
        await p.goto(`http://localhost:${server.address().port}/`); await p.ready(); return p;
      });
      assert.deepEqual(errors, []); console.log('ok  ', name, Date.now() - t, 'ms');
    } catch (e) { bad++; console.log('FAIL', name, e.message, errors.slice(0, 2)); }
    for (const c of contexts) await c.close();
  }
  await browser.close(); server.close(); process.exit(bad ? 1 : 0);
})();
