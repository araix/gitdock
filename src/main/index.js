import { app, BrowserWindow, Tray, nativeImage, ipcMain, Menu, shell, session, screen, nativeTheme } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import store from './store.js';
import { isSafeExternalUrl } from './utils.js';
import './ipc.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = Boolean(typeof MAIN_WINDOW_VITE_DEV_SERVER_URL !== 'undefined' && MAIN_WINDOW_VITE_DEV_SERVER_URL);

app.setName('GitDock');

let mainWindow = null;
let tray = null;

// Enforce single-instance so two copies don't race on gitdock.json or .git/index.lock
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showOrCreateWindow();
  });
}

// Prevent silent crashes from uncaught main-process errors
process.on('uncaughtException', (err) => {
  console.error('[GitDock] Uncaught exception:', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[GitDock] Unhandled rejection:', reason);
});

/**
 * Generate a crisp 16x16 monochrome PNG icon in-memory for the system tray
 * (git branch node glyph) without relying on external binary files.
 */
function createTrayIcon() {
  const size = 16;
  const raw = Buffer.alloc((size * 4 + 1) * size, 0);

  const setPx = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const offset = y * (size * 4 + 1) + 1 + x * 4;
    raw[offset] = r;
    raw[offset + 1] = g;
    raw[offset + 2] = b;
    raw[offset + 3] = a;
  };

  const drawCircle = (cx, cy, radius, filled = true) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (filled ? d <= radius : Math.abs(d - radius) <= 0.7) {
          setPx(x, y, 255, 255, 255, 255);
        }
      }
    }
  };

  // Vertical trunk line
  for (let y = 4; y <= 11; y++) {
    setPx(4, y, 255, 255, 255, 255);
    setPx(5, y, 255, 255, 255, 255);
  }
  // Curved branch connector from (11,5) down-left to (5,9)
  const branchPoints = [[11, 6], [10, 7], [9, 8], [8, 9], [7, 9], [6, 9], [10, 6], [9, 7], [8, 8], [7, 8]];
  for (const [x, y] of branchPoints) setPx(x, y, 255, 255, 255, 255);

  // Three git nodes
  drawCircle(4.5, 3, 2, true);
  drawCircle(4.5, 12.5, 2, true);
  drawCircle(11.5, 4.5, 2, true);

  // Build valid PNG chunks
  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcTable[i] = c >>> 0;
  }
  const crc32 = (buf) => {
    let c = 0xffffffff;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  };

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw);
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);

  const icon = nativeImage.createFromBuffer(png);
  if (process.platform === 'darwin') {
    icon.setTemplateImage(true);
  }
  return icon;
}

function getValidatedBounds() {
  const saved = store.get('windowBounds', { width: 1080, height: 700 });
  const width = Math.max(760, Math.min(Number(saved?.width) || 1080, 2400));
  const height = Math.max(500, Math.min(Number(saved?.height) || 700, 1600));
  const bounds = { width, height };

  if (typeof saved?.x === 'number' && typeof saved?.y === 'number') {
    const displays = screen.getAllDisplays();
    const visible = displays.some(({ workArea }) =>
      saved.x >= workArea.x - 100 &&
      saved.x < workArea.x + workArea.width - 100 &&
      saved.y >= workArea.y - 40 &&
      saved.y < workArea.y + workArea.height - 100
    );
    if (visible) {
      bounds.x = saved.x;
      bounds.y = saved.y;
    }
  }
  return bounds;
}

function showOrCreateWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    // Apply real GitDock app icon in macOS Dock during dev/runtime
  const iconPath = getAppIconPath();
  if (process.platform === 'darwin' && iconPath && app.dock) {
    try {
      app.dock.setIcon(iconPath);
    } catch {
      // Ignore if icon loading fails
    }
  }

  createWindow();
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function getAppIconPath() {
  const candidates = [
    path.join(app.getAppPath(), 'assets', 'icon.png'),
    path.join(process.resourcesPath || '', 'assets', 'icon.png'),
  ];
  return candidates.find((p) => p && fs.existsSync(p)) || null;
}

function buildApplicationMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac
      ? [
          {
            label: 'GitDock',
            submenu: [
              { role: 'about' },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide' },
              { role: 'hideOthers' },
              { role: 'unhide' },
              { type: 'separator' },
              { role: 'quit' },
            ],
          },
        ]
      : [
          {
            label: 'File',
            submenu: [{ role: 'quit' }],
          },
        ]),
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
    {
      label: 'View',
      submenu: [
        ...(isDev ? [{ role: 'reload' }, { role: 'forceReload' }, { role: 'toggleDevTools' }, { type: 'separator' }] : []),
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: 'Window',
      submenu: isMac
        ? [{ role: 'minimize' }, { role: 'zoom' }, { type: 'separator' }, { role: 'front' }]
        : [{ role: 'minimize' }, { role: 'close' }],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const bounds = getValidatedBounds();
  const isDark = store.get('settings.theme', 'dark') === 'dark' || nativeTheme.shouldUseDarkColors;
  const iconPath = getAppIconPath();

  mainWindow = new BrowserWindow({
    ...bounds,
    minWidth: 760,
    minHeight: 500,
    title: 'GitDock',
    autoHideMenuBar: process.platform !== 'darwin',
    ...(iconPath && process.platform !== 'darwin' ? { icon: iconPath } : {}),
    backgroundColor: isDark ? '#111216' : '#f7f8fa',
    ...(process.platform === 'darwin'
      ? {
          titleBarStyle: 'hiddenInset',
          trafficLightPosition: { x: 12, y: 12 },
        }
      : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  // Save window size/position on resize/move
  let saveBoundsTimer = null;
  const scheduleBoundsSave = () => {
    clearTimeout(saveBoundsTimer);
    saveBoundsTimer = setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isMaximized() && !mainWindow.isMinimized()) {
        store.set('windowBounds', mainWindow.getBounds());
      }
    }, 300);
  };
  mainWindow.on('resize', scheduleBoundsSave);
  mainWindow.on('move', scheduleBoundsSave);

  // Prevent navigation away from app bundle / dev server
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, targetUrl) => {
    const allowedOrigin = isDev ? new URL(MAIN_WINDOW_VITE_DEV_SERVER_URL).origin : 'file://';
    if (!targetUrl.startsWith(allowedOrigin)) {
      event.preventDefault();
      if (isSafeExternalUrl(targetUrl)) {
        shell.openExternal(targetUrl);
      }
    }
  });

  mainWindow.on('closed', () => {
    clearTimeout(saveBoundsTimer);
    mainWindow = null;
  });

  if (isDev) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`));
  }
}

app.whenReady().then(() => {
  if (!gotSingleInstanceLock) return;

  buildApplicationMenu();

  // Apply strict CSP in production builds (skip in dev so Vite HMR works)
  if (!isDev) {
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'none'; font-src 'self' data:; object-src 'none'; base-uri 'self';",
          ],
        },
      });
    });
  }

  // Apply real GitDock app icon & About panel metadata
  const iconPath = getAppIconPath();
  if (process.platform === 'darwin') {
    app.setAboutPanelOptions({
      applicationName: 'GitDock',
      applicationVersion: app.getVersion(),
      copyright: '© Araix Rand · MIT License',
      ...(iconPath ? { iconPath } : {}),
    });
    if (iconPath && app.dock) {
      try {
        app.dock.setIcon(iconPath);
      } catch {
        // Ignore if icon loading fails
      }
    }
  }

  createWindow();

  // Tray icon (visible icon + safe window guards)
  try {
    tray = new Tray(createTrayIcon());
    tray.setToolTip('GitDock — Git Repository Manager');

    const contextMenu = Menu.buildFromTemplate([
      { label: 'Show GitDock', click: () => showOrCreateWindow() },
      { type: 'separator' },
      { label: 'Quit GitDock', click: () => app.quit() },
    ]);

    tray.setContextMenu(contextMenu);
    tray.on('click', () => {
      if (!mainWindow || mainWindow.isDestroyed()) {
        // Apply real GitDock app icon in macOS Dock during dev/runtime
  const iconPath = getAppIconPath();
  if (process.platform === 'darwin' && iconPath && app.dock) {
    try {
      app.dock.setIcon(iconPath);
    } catch {
      // Ignore if icon loading fails
    }
  }

  createWindow();
      } else if (mainWindow.isVisible() && mainWindow.isFocused()) {
        mainWindow.hide();
      } else {
        showOrCreateWindow();
      }
    });
  } catch (err) {
    console.warn('[GitDock] Tray initialization skipped:', err.message);
  }

  ipcMain.handle('tray:setStatus', (_event, status) => {
    try {
      if (!tray || tray.isDestroyed()) return { success: true };
      const text = typeof status === 'string' ? status.slice(0, 60) : '';
      const showTitle = Boolean(store.get('settings.showTrayTitle', true));
      tray.setToolTip(text ? `GitDock — ${text}` : 'GitDock');
      if (process.platform === 'darwin') {
        tray.setTitle(showTitle ? text : '');
      }
      return { success: true };
    } catch (err) {
      return { success: false, error: err.message };
    }
  });

  app.on('activate', () => {
    showOrCreateWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
