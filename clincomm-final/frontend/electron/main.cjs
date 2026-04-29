// ─────────────────────────────────────────────────────────────
// ClinComm — Electron main process
// ─────────────────────────────────────────────────────────────
// Loaded by `electron .` at dev time, or bundled by electron-builder for
// production. Creates a single BrowserWindow and loads the React app.
// ─────────────────────────────────────────────────────────────

const { app, BrowserWindow, shell } = require('electron');
const path = require('path');

const isDev = !app.isPackaged;

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: 'ClinComm',
    backgroundColor: '#ffffff',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      // Needed so the app can call getUserMedia for voice input
      devTools: isDev,
    },
    show: false, // show once ready-to-show to avoid white flash
  });

  win.once('ready-to-show', () => {
    win.show();
  });

  if (isDev) {
    win.loadURL('http://localhost:5173');
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  // External links open in the default browser; reject anything that isn't a
  // plain https:// URL (or http://localhost in dev). Protocol-relative URLs,
  // javascript:, data:, file:, etc. fall through to the default deny.
  win.webContents.setWindowOpenHandler(({ url }) => {
    let parsed;
    try { parsed = new URL(url); } catch { return { action: 'deny' }; }
    const isHttps = parsed.protocol === 'https:';
    const isLocalhostHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (isHttps || (isDev && isLocalhostHttp)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    // macOS: re-create window when dock icon clicked with no windows open
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  // Quit the app when all windows close (except macOS, where apps stay open)
  if (process.platform !== 'darwin') app.quit();
});
