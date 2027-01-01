// Writes the list of modules that index.html asks for right away: node tools/preload.mjs, after adding or removing one. With --check it only says whether the list is right.
import { readFileSync as read, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..'), at = p => path.join(root, p), seen = ['js/main.js'];
for (const f of seen) for (const [, a, b] of read(at(f), 'utf8').matchAll(/^(?:import|export)[^'"\n]*?(?:from )?'(\.[^']+)'|^\} from '(\.[^']+)'/gm)) { const d = path.posix.join(path.posix.dirname(f), a || b); if (!seen.includes(d) && existsSync(at(d))) seen.push(d); }
const html = read(at('index.html'), 'utf8'), want = seen.filter(f => f.startsWith('js/')).map(f => f.slice(3, -3)).join(' '), rest = [...seen.filter(f => !f.startsWith('js/')), 'vendor/three/three.module.min.js', 'vendor/three/addons/utils/BufferGeometryUtils.js'].join(' ');
let i = 0; const next = html.replace(/(for\(const f of ')([^']*)('\.split\(' '\)\)add\((?:`js\/|f,\{rel:'modulepreload))/g, (_, a, b, c) => a + [want, rest][i++] + c);
if (i !== 2) throw new Error('the lists are not there');
if (process.argv[2] === '--check') { console.log(next === html ? 'ok   the preload list' : 'FAIL the preload list: node tools/preload.mjs'); process.exit(next === html ? 0 : 1); }
writeFileSync(at('index.html'), next); console.log(seen.length + 2, 'files');
