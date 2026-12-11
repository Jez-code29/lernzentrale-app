// Lernzentrale – Desktop-App (Electron)
const { app, BrowserWindow, ipcMain, shell, dialog, Menu, session } = require('electron');
const path = require('path');
const fs = require('fs');
const { autoUpdater } = require('electron-updater');

const SITE = 'https://lernzentrale-dxo.pages.dev';
const SITE_HOST = new URL(SITE).host;
let win = null, splash = null, quitting = false, updState = { state: '', msg: '' };

if (!app.requestSingleInstanceLock()) { app.quit(); }
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
app.setAppUserModelId('de.jesper.lernzentrale');

/* Fenstergröße merken */
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function loadState() { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch (e) { return { width: 1280, height: 860 }; } }
function saveState() { try { if (!win) return; const b = win.getNormalBounds(); fs.writeFileSync(stateFile(), JSON.stringify({ ...b, max: win.isMaximized() })); } catch (e) {} }

function sendUpd(state, msg) {
  updState = { state, msg };
  if (win && !win.isDestroyed()) win.webContents.send('lz-upd', updState);
  if (splash && !splash.isDestroyed()) splash.webContents.send('lz-splash', msg);
}

function createSplash() {
  splash = new BrowserWindow({
    width: 560, height: 360, frame: false, resizable: false, movable: true, center: true, show: false,
    backgroundColor: '#0b1020', skipTaskbar: false, icon: path.join(__dirname, 'icon.ico'),
    webPreferences: { preload: path.join(__dirname, 'splash-preload.js'), contextIsolation: true, sandbox: true }
  });
  splash.loadFile(path.join(__dirname, 'splash.html'), { query: { v: app.getVersion() } });
  splash.once('ready-to-show', () => splash.show());
}

function createMain() {
  const st = loadState();
  win = new BrowserWindow({
    width: st.width || 1280, height: st.height || 860, x: st.x, y: st.y, minWidth: 380, minHeight: 560,
    show: false, backgroundColor: '#f2f2f7', title: 'Lernzentrale', icon: path.join(__dirname, 'icon.ico'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: true }
  });
  win.setMenu(null);
  if (st.max) win.maximize();
  const t0 = Date.now(); let shown = false;
  const reveal = () => {
    if (shown) return; shown = true;
    const wait = Math.max(0, 1800 - (Date.now() - t0));
    setTimeout(() => { win.show(); if (splash && !splash.isDestroyed()) { splash.close(); splash = null; } }, wait);
  };
  win.webContents.on('did-finish-load', reveal);
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (!isMain || code === -3) return;
    win.loadFile(path.join(__dirname, 'offline.html')); reveal();
  });
  setTimeout(reveal, 15000);
  win.loadURL(SITE, { userAgent: win.webContents.getUserAgent() + ' LernzentraleApp/' + app.getVersion() });

  /* Links nach außen im normalen Browser öffnen */
  win.webContents.setWindowOpenHandler(({ url }) => {
    try { if (new URL(url).host !== SITE_HOST) { shell.openExternal(url); return { action: 'deny' }; } } catch (e) {}
    return { action: 'allow' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    try { const u = new URL(url); if (u.protocol.startsWith('http') && u.host !== SITE_HOST) { e.preventDefault(); shell.openExternal(url); } } catch (e2) {}
  });
  /* Nicht aus Versehen schließen: die Seite fragt beim Lernen nach */
  win.webContents.on('will-prevent-unload', (e) => {
    if (quitting) { e.preventDefault(); return; }
    const c = dialog.showMessageBoxSync(win, { type: 'question', buttons: ['Weiterlernen', 'Verlassen'], defaultId: 0, cancelId: 0,
      title: 'Lernzentrale', message: 'Du lernst gerade. Willst du die App wirklich schließen?', detail: 'Dein Fortschritt ist gespeichert.' });
    if (c === 1) e.preventDefault();
  });
  /* Tasten: F5 neu laden, Strg+Mausrad/Strg+Plus zoomen, Strg+Umschalt+I Entwickler */
  win.webContents.on('before-input-event', (e, inp) => {
    if (inp.type !== 'keyDown') return;
    if (inp.key === 'F5' || (inp.control && inp.key.toLowerCase() === 'r')) { win.webContents.reload(); e.preventDefault(); }
    if (inp.control && inp.shift && inp.key.toLowerCase() === 'i') { win.webContents.toggleDevTools(); e.preventDefault(); }
    if (inp.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  ['resize', 'move', 'close'].forEach(ev => win.on(ev, saveState));
  win.on('closed', () => { win = null; });
}

/* ---------- Auto-Update über GitHub-Releases ---------- */
function setupUpdates() {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => sendUpd('checking', 'Suche nach Updates …'));
  autoUpdater.on('update-available', (i) => sendUpd('downloading', `Version ${i.version} wird geladen …`));
  autoUpdater.on('update-not-available', () => sendUpd('none', `Du hast die neueste Version (${app.getVersion()}).`));
  autoUpdater.on('download-progress', (p) => sendUpd('downloading', `Update wird geladen … ${Math.round(p.percent || 0)} %`));
  autoUpdater.on('update-downloaded', (i) => sendUpd('ready', `Version ${i.version} ist bereit. Tippe auf „Updaten“ oder starte die App neu.`));
  autoUpdater.on('error', (err) => sendUpd('error', 'Update-Suche hat nicht geklappt. Bist du online?'));
  const check = () => { if (app.isPackaged) autoUpdater.checkForUpdates().catch(() => {}); else sendUpd('none', 'Entwicklungs-Version: keine Updates.'); };
  setTimeout(check, 4000);
  setInterval(check, 60 * 60 * 1000);
  ipcMain.handle('lz-check', () => { check(); return true; });
  ipcMain.handle('lz-install', () => { if (updState.state === 'ready') { quitting = true; autoUpdater.quitAndInstall(false, true); } return updState.state === 'ready'; });
  ipcMain.handle('lz-version', () => app.getVersion());
  ipcMain.handle('lz-state', () => updState);
}

ipcMain.handle('lz-retry', () => { if (win) win.loadURL(SITE); });

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  createSplash();
  createMain();
  setupUpdates();
});
app.on('before-quit', () => { saveState(); });
app.on('window-all-closed', () => app.quit());
