// Builds the Windows app: npm install, then npm run build. It ends up in steam/out/Rearbound-win32-x64, and next to it as a zip to upload to Steam.
import { cpSync, rmSync, mkdirSync, writeFileSync, readFileSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { packager } from '@electron/packager';

const here = p => fileURLToPath(new URL(p, import.meta.url)), platform = process.argv[2] || 'win32', out = process.env.OUT || here('out'), stage = out + '/stage';
rmSync(stage, { recursive: true, force: true });
mkdirSync(stage + '/game', { recursive: true });
for (const f of ['index.html', 'js', 'assets', 'vendor', 'icons', 'licenses.txt', 'manifest.webmanifest']) cpSync(here('../' + f), `${stage}/game/${f}`, { recursive: true });
for (const f of ['main.cjs', 'preload.cjs']) copyFileSync(here('app/' + f), `${stage}/${f}`);
copyFileSync(here('../icons/icon-512.png'), stage + '/icon.png');
writeFileSync(stage + '/package.json', JSON.stringify({ name: 'rearbound', productName: 'Rearbound', version: '1.0.0', main: 'main.cjs' }));
const { devDependencies } = JSON.parse(readFileSync(here('package.json')));
const [where] = await packager({
  dir: stage, out, name: 'Rearbound', platform, arch: 'x64', overwrite: true, asar: true, icon: here('icon'), electronVersion: devDependencies.electron, electronZipDir: process.env.ZIPS, prune: false,
  appCopyright: 'Rearbound', win32metadata: { ProductName: 'Rearbound', FileDescription: 'Rearbound', InternalName: 'Rearbound', OriginalFilename: 'Rearbound.exe' },
});
copyFileSync(here('../licenses.txt'), where + '/LICENSES-game.txt');
rmSync(stage, { recursive: true, force: true });
console.log(where);
