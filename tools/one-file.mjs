// Puts the whole game into one index.html that opens by itself, with no server and no connection.
// node tools/one-file.mjs OUT.html (needs esbuild: ESBUILD=path to it, or installed)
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
const voices = Object.fromEntries(readdirSync(at('assets/voices')).map(f => [f.slice(0, -4), data('assets/voices/' + f)]));
const out = await esbuild.build({
  entryPoints: [at('js/main.js')], bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, legalComments: 'none', charset: 'utf8',
  alias: { three: at('vendor/three/three.module.min.js') },
  plugins: [{ name: 'inside', setup(b) {
    b.onResolve({ filter: /^three\/addons\// }, a => ({ path: at('vendor/' + a.path) }));
    b.onLoad({ filter: /js[\\/]kit\.js$/ }, a => ({ contents: `const PHOTOS=${JSON.stringify(photos)};\n` + swap(read(a.path, 'utf8'), 'new URL(`../assets/${name}.${kind}`, import.meta.url).href', 'PHOTOS[`${name}.${kind}`]') }));
    b.onLoad({ filter: /js[\\/]audio\.js$/ }, a => ({ contents: `const SOUNDS=${JSON.stringify(sounds)},VOICES=${JSON.stringify(voices)};\n` + swap(swap(read(a.path, 'utf8'), 'new URL(`../assets/sound/${name}.mp3`, import.meta.url)', 'SOUNDS[name]'), 'new URL(`../assets/voices/${who}.mp3`, import.meta.url)', 'VOICES[who]') }));
    b.onLoad({ filter: /js[\\/]main\.js$/ }, a => ({ contents: swap(swap(read(a.path, 'utf8'), 'self === window.top', 'false'), "fetch('licenses.txt').then(r => r.text())", `Promise.resolve(${JSON.stringify(read(at('licenses.txt'), 'utf8'))})`) }));
  } }],
});
html = html.replace(/<link rel="preload"[^>]*>/g, '').replace(/<link[^>]*(?:manifest\.webmanifest|icons\/)[^>]*>/g, '').replace(/<script type="importmap">.*?<\/script>\n?/s, '');
for (const p of ['assets/menu.jpg', 'assets/logo.svg', 'assets/roboto-condensed.woff2', 'assets/roboto-condensed-italic.woff2']) html = swap(html, p, data(p));
html = swap(html, 'let shown=0,ended=false', "for(const k in size)if(k!=='build'&&k!=='warm')got[k]=size[k];\nlet shown=0,ended=false"); // it is all here already
html = swap(html, '<script type="module" src="js/main.js"></script>', `<script type="module">${out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}</script>`);
writeFileSync(process.argv[2], html);
console.log((html.length / 1e6).toFixed(1), 'MB; still outside:', html.match(/(?:src|href)="(?!data:|#)[^"]{1,80}"/g) || 'nothing');
