// Puts the whole game into one index.html that opens by itself, with no server and no connection.
// node tools/one-file.mjs OUT.html (needs esbuild: ESBUILD=path to it, or installed)
// DEMO=1 STORE=https://where-it-is-sold makes the free demo instead: see js/demo.js. It leaves out the voices, as nobody can be talked to in it.
import { readFileSync as read, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), at = p => path.join(root, p);
const esbuild = createRequire(import.meta.url)(process.env.ESBUILD || 'esbuild');
const TYPE = { jpg: 'image/jpeg', png: "image/png", webp: "image/webp", svg: 'image/svg+xml', woff2: 'font/woff2', mp3: 'audio/mpeg' };
const data = p => `data:${TYPE[p.split('.').pop()]};base64,${read(at(p)).toString('base64')}`;
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('not found: ' + a); return s.split(a).join(b); };
let html = read(at('index.html'), 'utf8');

const photos = {};
for (const f of readdirSync(at('assets'))) if (/\.(jpg|png|webp)$/.test(f) && f !== 'menu.jpg') photos[f] = data('assets/' + f);
const sounds = Object.fromEntries(readdirSync(at('assets/sound')).map(f => [f.slice(0, -4), data('assets/sound/' + f)]));
const tokens = process.env.TOKENS || ''; // 'test': the token shop with free packs. Or the address of its server
const demo = !!process.env.DEMO, store = process.env.STORE || '';
if (store && !/^https:\/\/[^\s"'<>]+$/.test(store)) throw new Error('STORE has to be an https address');
const voices = demo ? {} : Object.fromEntries(readdirSync(at('assets/voices')).map(f => [f.slice(0, -4), data('assets/voices/' + f)]));
// The builder of the real maps runs beside the game: it is carried along as text.
const beside = (await esbuild.build({ entryPoints: [at('js/atlas-worker.js')], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'none', charset: 'utf8' })).outputFiles[0].text;
const out = await esbuild.build({
  entryPoints: [at('js/main.js')], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, legalComments: 'none', charset: 'utf8',
  alias: { three: at('vendor/three/three.module.min.js') },
  plugins: [{ name: 'inside', setup(b) {
    b.onResolve({ filter: /^three\/addons\// }, a => ({ path: at('vendor/' + a.path) }));
    b.onLoad({ filter: /js[\\/]kit\.js$/ }, a => ({ contents: `const PHOTOS=${JSON.stringify(photos)};\n` + swap(read(a.path, 'utf8'), 'new URL(`../assets/${name}.${kind}`, import.meta.url).href', 'PHOTOS[`${name}.${kind}`]') }));
    b.onLoad({ filter: /js[\\/]audio\.js$/ }, a => ({ contents: `const SOUNDS=${JSON.stringify(sounds)},VOICES=${JSON.stringify(voices)};\n` + swap(swap(read(a.path, 'utf8'), 'new URL(`../assets/sound/${name}.mp3`, import.meta.url)', 'SOUNDS[name]'), 'new URL(`../assets/voices/${who}.mp3`, import.meta.url)', 'VOICES[who]') }));
    b.onLoad({ filter: /js[\\/]abroad\.js$/ }, a => ({ contents: `const BESIDE=${JSON.stringify(beside)};\n` + swap(read(a.path, 'utf8'), "new Worker(new URL('./atlas-worker.js', import.meta.url), { type: 'module' })", "new Worker(URL.createObjectURL(new Blob([BESIDE], { type: 'text/javascript' })))") }));
    if (tokens) b.onLoad({ filter: /js[\\/]ryder\.js$/ }, a => ({ contents: tokens === 'test' ? swap(read(a.path, 'utf8'), 'TEST = false', 'TEST = true') : read(a.path, 'utf8').replace(/SERVER = '[^']*'/, () => 'SERVER = ' + JSON.stringify(tokens)) }));
    if (demo) b.onLoad({ filter: /js[\\/]demo\.js$/ }, a => ({ contents: swap(swap(read(a.path, 'utf8'), 'DEMO = false', 'DEMO = true'), "STORE = ''", 'STORE = ' + JSON.stringify(store)) }));
    b.onLoad({ filter: /js[\\/]main\.js$/ }, a => ({ contents: swap(swap(read(a.path, 'utf8'), 'self === window.top', 'false'), "fetch('licenses.txt').then(r => r.text())", `Promise.resolve(${JSON.stringify(read(at('licenses.txt'), 'utf8'))})`) }));
  } }],
});
html = html.replace(/<link rel="preload"[^>]*>/g, '').replace(/<script>\/\/ Every file of the start.*?<\/script>\n/s, '').replace(/<link[^>]*(?:manifest\.webmanifest|icons\/)[^>]*>/g, '').replace(/<script type="importmap">.*?<\/script>\n?/s, '');
for (const p of ['assets/menu.jpg', 'assets/logo.svg', 'assets/roboto-condensed.woff2', 'assets/roboto-condensed-italic.woff2']) html = swap(html, p, data(p));
html = swap(html, 'let shown=0,ended=false', "for(const k in size)if(k!=='build'&&k!=='warm')got[k]=size[k];\nlet shown=0,ended=false"); // it is all here already
html = swap(html, '<script type="module" src="js/main.js"></script>', `<script type="module">${out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}</script>`);
if (demo) html = swap(html, '<title>Rearbound</title>', '<title>Rearbound: free demo</title>');
writeFileSync(process.argv[2], html);
console.log((html.length / 1e6).toFixed(1), 'MB; still outside:', html.match(/(?:src|href)="(?!data:|#)[^"]{1,80}"/g) || 'nothing');
