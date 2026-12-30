const { app, BrowserWindow, dialog, ipcMain, net, protocol, safeStorage, screen, shell } = require('electron');
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url');
const lb = require('./letterboxd');

const UI = path.join(__dirname, 'ui');
const CSP = "default-src 'self'; img-src 'self' data: https://image.tmdb.org; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";
const LINKS = /^https:\/\/((www\.)?themoviedb\.org|letterboxd\.com)\//i;
let win = null;

app.commandLine.appendSwitch('lang', 'fr');
if (process.env.FILM_DATA) app.setPath('userData', process.env.FILM_DATA);
protocol.registerSchemesAsPrivileged([{ scheme: 'film', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });

async function serve(req) {
  const p = decodeURIComponent(new URL(req.url).pathname), file = path.join(UI, p === '/' ? 'index.html' : p);
  if (!file.startsWith(UI + path.sep)) return new Response('', { status: 403 });
  try {
    const r = await net.fetch(pathToFileURL(file).toString()), h = new Headers(r.headers);
    h.set('Content-Security-Policy', CSP);
    return new Response(r.body, { status: r.status, headers: h });
  } catch { return new Response('', { status: 404 }); }
}

const boundsFile = () => path.join(app.getPath('userData'), 'fenetre.json');
function bounds() {
  const a = screen.getPrimaryDisplay().workArea, d = { width: Math.min(1600, Math.round(a.width * .9)), height: Math.min(960, Math.round(a.height * .9)) };
  try {
    const s = JSON.parse(fs.readFileSync(boundsFile(), 'utf8'));
    const on = screen.getAllDisplays().some(({ workArea: q }) => s.x + s.width > q.x + 80 && s.x < q.x + q.width - 80 && s.y >= q.y - 10 && s.y < q.y + q.height - 60);
    return on && s.width > 300 && s.height > 200 ? s : { ...d, max: s.max };
  } catch { return d; }
}

function open() {
  const { max, ...b } = bounds();
  win = new BrowserWindow({ ...b, minWidth: 1000, minHeight: 640, frame: false, show: false, backgroundColor: '#000000', title: 'Film du jour', icon: path.join(UI, 'logo.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: false } });
  win.once('ready-to-show', () => { if (max) win.maximize(); win.show(); });
  win.on('close', () => { try { fs.writeFileSync(boundsFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch {} });
  win.on('closed', () => { win = null; });
  win.webContents.setWindowOpenHandler(({ url }) => { if (LINKS.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.loadURL('film://app/');
}

ipcMain.on('win', (e, a) => {
  if (!win) return;
  if (a === 'min') win.minimize();
  if (a === 'max') win.isFullScreen() ? win.setFullScreen(false) : win.isMaximized() ? win.unmaximize() : win.maximize();
  if (a === 'close') win.close();
});

/* clé fournie par la compilation (cle.json), remplacée par la clé personnelle s'il y en a une ; celle-ci est chiffrée par Windows. Aucune des deux ne quitte ce processus */
const keyFile = () => path.join(app.getPath('userData'), 'tmdb.cle');
let key = null, fournie = '';
try { fournie = require('./cle.json'); } catch {}
const readKey = () => { if (key === null) try { key = safeStorage.decryptString(fs.readFileSync(keyFile())); } catch { key = ''; } return key || fournie; };

const get = async (url, opt = {}) => {
  let r;
  try { r = await net.fetch(url, { ...opt, signal: AbortSignal.timeout(15000) }); } catch { throw new Error('HORS_LIGNE'); }
  if (!r.ok) throw new Error(r.status === 401 ? 'CLE' : r.status === 404 ? 'INTROUVABLE' : r.status === 429 ? 'TROP' : 'INDISPONIBLE');
  return r;
};
async function tmdb(p, q = {}, k = readKey()) {
  if (!/^(configuration|search\/movie|trending\/movie\/week|movie\/\d{1,9})$/.test(p)) throw new Error('INDISPONIBLE');
  if (!k) throw new Error('CLE');
  const u = new URL('https://api.themoviedb.org/3/' + p);
  for (const [a, b] of Object.entries({ language: 'fr-FR', ...q })) u.searchParams.set(a, String(b));
  const v4 = k.length > 40;
  if (!v4) u.searchParams.set('api_key', k);
  const ask = () => get(u.toString(), { headers: { accept: 'application/json', ...(v4 && { Authorization: 'Bearer ' + k }) } });
  try { return await (await ask()).json(); }
  catch (e) { if (e.message !== 'TROP') throw e; await new Promise(r => setTimeout(r, 2500)); return (await ask()).json(); }
}

/* l'erreur voyage dans la réponse pour garder un message propre */
const handle = (name, f) => ipcMain.handle(name, async (e, ...a) => { try { return { v: await f(...a) }; } catch (x) { return { e: x.message }; } });
handle('cle', async k => {
  if (k === undefined) return !!readKey();
  k = String(k).trim();
  if (!/^[\w.-]{20,600}$/.test(k)) throw new Error('CLE');
  await tmdb('configuration', {}, k);
  if (safeStorage.isEncryptionAvailable()) fs.writeFileSync(keyFile(), safeStorage.encryptString(k));
  key = k;
  return true;
});
handle('tmdb', (p, q) => tmdb(String(p), q));
handle('rss', async u => {
  if (!/^\w{2,30}$/.test(u)) throw new Error('INTROUVABLE');
  return lb.rss(await (await get(`https://letterboxd.com/${u.toLowerCase()}/rss/`)).text());
});
handle('zip', async file => {
  if (!file) {
    const r = await dialog.showOpenDialog(win, { title: 'Ton export Letterboxd', filters: [{ name: 'Export Letterboxd', extensions: ['zip'] }], properties: ['openFile'] });
    if (r.canceled) return null;
    file = r.filePaths[0];
  }
  if (fs.statSync(file).size > 60e6) throw new Error('ZIP');
  return lb.zip(fs.readFileSync(file));
});

app.whenReady().then(() => { protocol.handle('film', serve); open(); });
app.on('window-all-closed', () => app.quit());
