const { app, BrowserWindow, Menu, Tray, nativeImage, shell, ipcMain, screen } = require('electron');
const fs = require('fs');
const path = require('path');
const http = require('http');
const net = require('net');

let mainWindow = null;
let tray = null;
let logFile = null;
let backendServer = null;
let shutdownBackendSessions = null;
let backendPort = 0;

function isDev() {
  return !app.isPackaged;
}

function initLogging() {
  try {
    const userData = app.getPath('userData');
    fs.mkdirSync(userData, { recursive: true });
    logFile = path.join(userData, 'steam-idler.log');
    fs.appendFileSync(logFile, `\n\n=== Steam Idler start ${new Date().toISOString()} ===\n`);
  } catch {
    // ignore
  }
}

function log(msg) {
  try {
    const line = `[${new Date().toISOString()}] ${msg}\n`;
    if (logFile) fs.appendFileSync(logFile, line);
  } catch {
    // ignore
  }
}

function resolveAppIconPath() {
  const candidates = [
    path.join(__dirname, '..', 'build', 'icon.png'),
    path.join(__dirname, '..', 'steamidlelogo.png'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}

function waitForBackend(url, timeoutMs = 15000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode >= 200 && res.statusCode < 500) return resolve();
        if (Date.now() - started > timeoutMs) return reject(new Error(`Backend status ${res.statusCode}`));
        setTimeout(tick, 250);
      });
      req.on('error', (err) => {
        if (Date.now() - started > timeoutMs) return reject(err);
        setTimeout(tick, 250);
      });
    };
    tick();
  });
}

function isPortFree(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port, host);
  });
}

async function pickPort({ start = 38123, tries = 200 } = {}) {
  for (let i = 0; i < tries; i++) {
    const p = start + i;
    if (p < 1024 || p > 65535) continue;
    const free = await isPortFree(p);
    if (free) return p;
  }
  throw new Error(`No free port found starting at ${start}`);
}

function createTray() {
  try {
    const iconPath = resolveAppIconPath();
    if (!iconPath) return;
    const img = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.setToolTip('Steam Idler');

    const menu = Menu.buildFromTemplate([
      {
        label: 'Uygulamayı Göster',
        click: () => {
          if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      { type: 'separator' },
      {
        label: 'Çıkış',
        click: () => app.quit(),
      },
    ]);

    tray.setContextMenu(menu);
    tray.on('double-click', () => {
      if (mainWindow) {
        if (mainWindow.isMinimized()) mainWindow.restore();
        mainWindow.show();
        mainWindow.focus();
      }
    });
  } catch (e) {
    log(`Tray init skipped: ${e?.message || e}`);
  }
}

function registerWindowIpc() {
  ipcMain.handle('window:minimize', () => {
    mainWindow?.minimize();
  });

  ipcMain.handle('window:toggle-maximize', () => {
    if (!mainWindow) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
      return false;
    }
    mainWindow.maximize();
    return true;
  });

  ipcMain.handle('window:close', () => {
    mainWindow?.close();
  });

  ipcMain.handle('window:is-maximized', () => {
    return Boolean(mainWindow?.isMaximized());
  });
}

function createWindow() {
  const workArea = screen.getPrimaryDisplay().workAreaSize || { width: 1366, height: 768 };

  // Arayüz düzeninin hiçbir zaman bozulmaması için sabit minimum genişlik/yükseklik
  // (küçük ekranlarda taşmaması için çalışma alanına göre güvenli kırpma)
  const minW = Math.min(1160, Math.max(960, workArea.width));
  const minH = Math.min(700, Math.max(600, workArea.height));
  const defaultW = Math.max(minW, Math.min(1380, workArea.width - 40));
  const defaultH = Math.max(minH, Math.min(860, workArea.height - 40));
  const iconPath = resolveAppIconPath();

  // Yerel Windows menü çubuğunu (Görünüm / Uygulama) tamamen kaldır
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: defaultW,
    height: defaultH,
    minWidth: minW,
    minHeight: minH,
    center: true,
    frame: false,
    backgroundColor: '#1b1b1b',
    icon: iconPath,
    show: false,
    autoHideMenuBar: true,
    resizable: true,
    maximizable: true,
    minimizable: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  mainWindow.removeMenu();
  try { mainWindow.setMinimumSize(minW, minH); } catch { /* ignore */ }

  const notifyMaximized = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('window:maximized-changed', mainWindow.isMaximized());
    }
  };
  mainWindow.on('maximize', notifyMaximized);
  mainWindow.on('unmaximize', notifyMaximized);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    notifyMaximized();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url && /^https?:\/\//i.test(url)) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  mainWindow.webContents.on('did-fail-load', (_e, code, desc, validatedURL) => {
    log(`did-fail-load code=${code} desc=${desc} url=${validatedURL}`);
    try { mainWindow.show(); } catch { /* ignore */ }
  });

  const url = isDev()
    ? 'http://127.0.0.1:5173'
    : `http://127.0.0.1:${backendPort}`;

  mainWindow.loadURL(url);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

async function startBackend() {
  if (!isDev()) {
    backendPort = await pickPort({ start: 38123, tries: 200 });
  } else {
    backendPort = 3001;
  }

  process.env.PORT = String(backendPort);
  process.env.STEAM_IDLER_DATA_DIR = process.env.STEAM_IDLER_DATA_DIR || app.getPath('userData');
  log(`Starting backend PORT=${process.env.PORT} DATA_DIR=${process.env.STEAM_IDLER_DATA_DIR}`);
  const { startServer, shutdownAllSessions } = require(path.join(__dirname, '..', 'server.js'));
  shutdownBackendSessions = shutdownAllSessions;
  backendServer = startServer(parseInt(process.env.PORT, 10));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    initLogging();
    process.on('uncaughtException', (err) => log(`uncaughtException: ${err?.stack || err}`));
    process.on('unhandledRejection', (reason) => log(`unhandledRejection: ${reason?.stack || reason}`));

    registerWindowIpc();
    await startBackend();
    createTray();
    if (!isDev()) {
      try {
        await waitForBackend(`http://127.0.0.1:${backendPort}/api/state`, 15000);
        log('Backend ready');
      } catch (e) {
        log(`Backend not ready: ${e?.message || e}`);
      }
    }
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', () => {
    try {
      if (shutdownBackendSessions) shutdownBackendSessions();
    } catch { /* ignore */ }
    try {
      if (backendServer) backendServer.close();
      backendServer = null;
    } catch { /* ignore */ }
    try {
      if (tray) tray.destroy();
      tray = null;
    } catch { /* ignore */ }
  });
}
