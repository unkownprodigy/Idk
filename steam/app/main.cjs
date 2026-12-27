// The Windows app: one window with the game in it. Nothing in here goes online.
const { app, BrowserWindow, ipcMain, protocol, session, shell, Menu } = require('electron');
const fs = require('fs'), path = require('path');

const GAME = path.join(__dirname, 'game'), HOME = 'app://rearbound/';
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', woff2: 'font/woff2', mp3: 'audio/mpeg', txt: 'text/plain; charset=utf-8', webmanifest: 'application/manifest+json' };

app.setName('Rearbound');
app.setPath('userData', process.env.REARBOUND_HOME || path.join(app.getPath('appData'), 'Rearbound'));
app.commandLine.appendSwitch('force_high_performance_gpu'); // laptops: the fast graphics chip, not the one that saves power
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // so sound works for someone who only touches a gamepad
if (!app.requestSingleInstanceLock()) app.quit();
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

// The save is a plain file, which Steam Cloud can copy between computers. The last good one is kept beside it.
const SAVES = path.join(app.getPath('userData'), 'saves'), FILE = path.join(SAVES, 'save.json');
const read = () => { for (const f of [FILE, FILE + '.old']) try { const s = fs.readFileSync(f, 'utf8'); JSON.parse(s); return s; } catch {} return ''; };
function write(s) {
  try {
    JSON.parse(s);
    fs.mkdirSync(SAVES, { recursive: true });
    fs.writeFileSync(FILE + '.new', s);
    if (fs.existsSync(FILE)) fs.copyFileSync(FILE, FILE + '.old');
    fs.renameSync(FILE + '.new', FILE);
  } catch (e) { console.error('save', e.message); }
}

let win, waiting = null, timer = 0;
const flush = () => { clearTimeout(timer); timer = 0; if (waiting) write(waiting); waiting = null; };
const LOOK = path.join(app.getPath('userData'), 'window.json');
const wasFull = () => { try { return JSON.parse(fs.readFileSync(LOOK, 'utf8')).full !== false; } catch { return true; } };

function open() {
  win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 800, minHeight: 450, fullscreen: wasFull(), backgroundColor: '#000000', autoHideMenuBar: true, title: 'Rearbound', icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: false },
  });
  const told = full => { win.webContents.send('filled', full); try { fs.writeFileSync(LOOK, JSON.stringify({ full })); } catch {} };
  win.on('enter-full-screen', () => told(true)); win.on('leave-full-screen', () => told(false));
  win.webContents.on('before-input-event', (e, k) => {
    if (k.type === 'keyDown' && (k.key === 'F11' || k.key === 'Enter' && k.alt)) { e.preventDefault(); win.setFullScreen(!win.isFullScreen()); }
  });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(HOME)) e.preventDefault(); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.loadURL(HOME);
}
const ours = e => e.senderFrame?.url.startsWith(HOME);
ipcMain.on('start', e => { e.returnValue = ours(e) ? { saved: read(), filled: win.isFullScreen() } : {}; });
ipcMain.on('save', (e, s) => { if (ours(e) && typeof s === 'string' && s.length < 1e6) { waiting = s; timer ||= setTimeout(flush, 400); } });
ipcMain.on('quit', e => { if (ours(e)) app.quit(); });
ipcMain.handle('fill', (e, on) => { if (ours(e)) win.setFullScreen(!!on); return !!on; });

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((_, what, done) => done(what === 'fullscreen' || what === 'screen-wake-lock'));
  protocol.handle('app', async q => {
    const name = decodeURIComponent(new URL(q.url).pathname).replace(/^\/+/, '') || 'index.html', file = path.normalize(path.join(GAME, name));
    if (!file.startsWith(GAME + path.sep)) return new Response('', { status: 403 });
    try { return new Response(await fs.promises.readFile(file), { headers: { 'content-type': TYPE[path.extname(file).slice(1)] || 'application/octet-stream' } }); } catch { return new Response('', { status: 404 }); }
  });
  open();
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('before-quit', flush);
app.on('window-all-closed', () => { flush(); app.quit(); });
