const { app, BrowserWindow, ipcMain, desktopCapturer, screen, Tray, Menu, nativeImage, globalShortcut, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const smtc = require('./smtc');
const DiscordRPC = require('./discord-rpc');
const SmartLightsBridge = require('./smart-lights');

// Dedicated per-user GPU & shader cache dir (avoids Windows portable lock contention
// while preserving fast compiled WebGL MilkDrop & NEON shaders across launches!)
try {
  const cacheDir = path.join(app.getPath('userData'), 'gpu-cache-v3');
  app.commandLine.appendSwitch('disk-cache-dir', cacheDir);
} catch (e) {}

// Linux / Bazzite Wayland & PipeWire Audio Capture support
if (process.platform === 'linux') {
  app.commandLine.appendSwitch('enable-features', 'WebRTCPipeWireCapturer');
}

let mainWindow = null;
let tray = null;
let isAlwaysOnTop = true;
let isPipMode = false;
let isSnapEnabled = true;
let isSnapping = false;
let globalHotkeysEnabled = false;
let saveBoundsTimer = null;

const discordRpc = new DiscordRPC();
const smartLights = new SmartLightsBridge();

// Persistent Window Bounds Storage (async-debounced to eliminate drag/resize stutter)
const boundsFilePath = path.join(app.getPath('userData'), 'window-bounds.json');

function loadSavedBounds() {
  try {
    if (fs.existsSync(boundsFilePath)) {
      return JSON.parse(fs.readFileSync(boundsFilePath, 'utf8'));
    }
  } catch (e) {}
  return null;
}

function scheduleSaveBounds(bounds) {
  if (!bounds) return;
  clearTimeout(saveBoundsTimer);
  saveBoundsTimer = setTimeout(() => {
    fs.promises.writeFile(boundsFilePath, JSON.stringify(bounds), 'utf8').catch(() => {});
  }, 300);
}

let savedCustomBounds = loadSavedBounds();

function getAppIconPath() {
  const possiblePaths = [
    path.join(__dirname, '../../build/icon.ico'),
    path.join(__dirname, '../../build/icon.png'),
    path.join(__dirname, '../renderer/assets/icon.png'),
    path.join(process.resourcesPath, 'build/icon.ico'),
    path.join(process.resourcesPath, 'build/icon.png')
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function getTrayIcon() {
  const trayPaths = [
    path.join(__dirname, '../renderer/assets/tray.png'),
    path.join(__dirname, '../../build/icon.ico'),
    path.join(__dirname, '../../build/icon.png')
  ];
  for (const p of trayPaths) {
    if (fs.existsSync(p)) {
      return nativeImage.createFromPath(p);
    }
  }
  return null;
}

function notifyVisibility(isVisible) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('window-visibility-change', !!isVisible);
  }
}

function registerGlobalHotkeys(enabled) {
  globalHotkeysEnabled = !!enabled;
  try {
    globalShortcut.unregisterAll();
  } catch (e) {}

  if (!globalHotkeysEnabled) return false;

  const bind = (accel, channel) => {
    try {
      globalShortcut.register(accel, () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('global-hotkey', channel);
        }
      });
    } catch (e) {}
  };

  bind('CommandOrControl+Alt+Space', 'next-preset');
  bind('CommandOrControl+Alt+V', 'toggle-mini');
  bind('CommandOrControl+Alt+F', 'toggle-favorite');
  bind('CommandOrControl+Alt+Right', 'next-track');
  bind('CommandOrControl+Alt+Left', 'prev-track');
  return true;
}

function createTray() {
  if (tray) return;
  const icon = getTrayIcon();
  if (!icon) return;

  tray = new Tray(icon);
  tray.setToolTip('VibeAmp v3.0 NEON • Desktop Audio Visualizer');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show / Hide VibeAmp',
      click: () => {
        if (mainWindow) {
          if (mainWindow.isVisible()) {
            mainWindow.hide();
          } else {
            mainWindow.show();
            mainWindow.focus();
          }
        }
      }
    },
    {
      label: 'Always On Top',
      type: 'checkbox',
      checked: isAlwaysOnTop,
      click: (item) => {
        isAlwaysOnTop = item.checked;
        if (mainWindow) mainWindow.setAlwaysOnTop(isAlwaysOnTop, 'floating');
      }
    },
    { type: 'separator' },
    {
      label: 'Next Visualizer Preset',
      click: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('tray-next-preset');
        }
      }
    },
    { type: 'separator' },
    {
      label: 'Quit VibeAmp',
      click: () => {
        app.quit();
      }
    }
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.focus();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });
}

// Magnetic Screen Edge Snapping & Boundary Resistance Handler
function applyMagneticSnapping() {
  if (!mainWindow || !isSnapEnabled || mainWindow.isMaximized() || mainWindow.isMinimized() || isSnapping) {
    return;
  }

  try {
    const bounds = mainWindow.getBounds();
    const displays = screen.getAllDisplays();
    const SNAP_THRESHOLD = 36;

    let targetX = bounds.x;
    let targetY = bounds.y;

    for (const display of displays) {
      const { x: dx, y: dy, width: dw, height: dh } = display.workArea;

      if (Math.abs(bounds.x - dx) <= SNAP_THRESHOLD) targetX = dx;
      if (Math.abs((bounds.x + bounds.width) - (dx + dw)) <= SNAP_THRESHOLD) targetX = dx + dw - bounds.width;
      if (Math.abs(bounds.y - dy) <= SNAP_THRESHOLD) targetY = dy;
      if (Math.abs((bounds.y + bounds.height) - (dy + dh)) <= SNAP_THRESHOLD) targetY = dy + dh - bounds.height;
    }

    const currentDisplay = screen.getDisplayMatching(bounds);
    const work = currentDisplay.workArea;
    targetX = Math.max(work.x, Math.min(work.x + work.width - bounds.width, targetX));
    targetY = Math.max(work.y, Math.min(work.y + work.height - bounds.height, targetY));

    if (targetX !== bounds.x || targetY !== bounds.y) {
      isSnapping = true;
      mainWindow.setPosition(Math.round(targetX), Math.round(targetY));
      setTimeout(() => { isSnapping = false; }, 60);
    }
  } catch (e) {}
}

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;

  const defaultWidth = 400;
  const defaultHeight = Math.min(890, screenHeight - 50);
  const defaultX = screenWidth - defaultWidth - 20;
  const defaultY = Math.round((screenHeight - defaultHeight) / 2);

  const initialBounds = savedCustomBounds || {
    width: defaultWidth,
    height: defaultHeight,
    x: defaultX,
    y: defaultY
  };

  savedCustomBounds = { ...initialBounds };
  const iconPath = getAppIconPath();

  mainWindow = new BrowserWindow({
    width: initialBounds.width,
    height: initialBounds.height,
    x: initialBounds.x,
    y: initialBounds.y,
    minWidth: 320,
    minHeight: 46,
    frame: false,
    transparent: false,
    backgroundColor: '#07070b',
    hasShadow: true,
    alwaysOnTop: isAlwaysOnTop,
    icon: iconPath || undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      backgroundThrottling: false,
      webSecurity: true
    }
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  createTray();

  mainWindow.on('moved', applyMagneticSnapping);

  const handleBoundsChange = () => {
    if (mainWindow && !isPipMode && !mainWindow.isMinimized() && !mainWindow.isMaximized()) {
      savedCustomBounds = mainWindow.getBounds();
      scheduleSaveBounds(savedCustomBounds);
    }
  };

  mainWindow.on('resize', handleBoundsChange);
  mainWindow.on('move', handleBoundsChange);

  // True 0% GPU pause when minimized or hidden to tray!
  mainWindow.on('minimize', () => notifyVisibility(false));
  mainWindow.on('hide', () => notifyVisibility(false));
  mainWindow.on('restore', () => notifyVisibility(true));
  mainWindow.on('show', () => notifyVisibility(true));

  smtc.on('track', (track) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('smtc-track-update', track);
    }
    discordRpc.updateTrack(track);
  });

  smtc.on('timeline', (timeline) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('smtc-timeline-update', timeline);
    }
  });

  smtc.on('no-track', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('smtc-no-track');
    }
    discordRpc.clearActivity();
  });

  smtc.start();

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Window control handlers
ipcMain.on('window-minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window-maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  }
});

ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('window-set-always-on-top', (_event, flag) => {
  isAlwaysOnTop = !!flag;
  if (mainWindow) mainWindow.setAlwaysOnTop(isAlwaysOnTop, 'floating');
  return isAlwaysOnTop;
});

ipcMain.handle('window-get-always-on-top', () => isAlwaysOnTop);

ipcMain.handle('window-set-snap-enabled', (_event, flag) => {
  isSnapEnabled = !!flag;
  return isSnapEnabled;
});

ipcMain.handle('window-set-pip-mode', (_event, isPip) => {
  if (!mainWindow) return false;
  isPipMode = !!isPip;

  if (isPip) {
    savedCustomBounds = mainWindow.getBounds();
    scheduleSaveBounds(savedCustomBounds);
    mainWindow.setSize(480, 48);
    mainWindow.setResizable(false);
  } else {
    mainWindow.setResizable(true);
    if (savedCustomBounds) {
      mainWindow.setBounds(savedCustomBounds);
    } else {
      mainWindow.setSize(400, 760);
    }
  }
  return isPipMode;
});

// Desktop Ambient / Fullscreen Backdrop Mode
ipcMain.handle('window-set-ambient-backdrop', (_event, enabled) => {
  if (!mainWindow) return false;
  if (enabled) {
    savedCustomBounds = mainWindow.getBounds();
    scheduleSaveBounds(savedCustomBounds);
    mainWindow.setAlwaysOnTop(false);
    mainWindow.setFullScreen(true);
    mainWindow.setSkipTaskbar(false);
  } else {
    mainWindow.setFullScreen(false);
    mainWindow.setAlwaysOnTop(isAlwaysOnTop, 'floating');
    if (savedCustomBounds) mainWindow.setBounds(savedCustomBounds);
  }
  return !!enabled;
});

// Global Hotkeys IPC
ipcMain.handle('hotkeys-set-enabled', (_event, enabled) => {
  return registerGlobalHotkeys(enabled);
});

// Discord RPC IPC
ipcMain.handle('discord-set-settings', (_event, settings) => {
  discordRpc.setSettings(settings);
  if (smtc.currentTrack) {
    discordRpc.updateTrack(smtc.currentTrack);
  }
  return true;
});

// Smart Lighting LAN Bridge IPC
ipcMain.handle('lights-set-config', (_event, config) => {
  return smartLights.setConfig(config);
});

ipcMain.on('lights-push-color', (_event, payload) => {
  smartLights.pushColor(payload);
});

ipcMain.handle('lights-test-pulse', () => {
  return smartLights.testPulse();
});

// SMTC IPC commands & session pinning
ipcMain.handle('smtc-command', async (_event, action) => {
  return await smtc.sendCommand(action);
});

ipcMain.handle('smtc-seek', async (_event, seconds) => {
  return await smtc.seek(seconds);
});

ipcMain.handle('smtc-get-current', () => smtc.currentTrack);

ipcMain.handle('smtc-get-sessions', () => smtc.getActiveSessions());

ipcMain.handle('smtc-set-preferred-app', (_event, appFilter) => {
  return smtc.setPreferredApp(appFilter);
});

// Local Lossless Audio File Picker IPC
ipcMain.handle('files-pick-audio', async () => {
  if (!mainWindow) return [];
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Add Audio Files to VibeAmp Deck',
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Audio Files', extensions: ['flac', 'wav', 'mp3', 'ogg', 'm4a', 'aac', 'opus', 'webm'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });
  if (res.canceled || !res.filePaths) return [];
  return res.filePaths.map((fp) => ({
    path: fp,
    name: path.basename(fp)
  }));
});

// Profile Backup & Restore IPC
ipcMain.handle('profile-export', async (_event, jsonStr) => {
  if (!mainWindow) return { ok: false };
  const res = await dialog.showSaveDialog(mainWindow, {
    title: 'Export VibeAmp v3.0 Profile Backup',
    defaultPath: `VibeAmp_Profile_${new Date().toISOString().slice(0, 10)}.json`,
    filters: [{ name: 'VibeAmp Profile JSON', extensions: ['json'] }]
  });
  if (res.canceled || !res.filePath) return { ok: false };
  await fs.promises.writeFile(res.filePath, jsonStr, 'utf8');
  return { ok: true, filePath: res.filePath };
});

ipcMain.handle('profile-import', async () => {
  if (!mainWindow) return { ok: false };
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Import VibeAmp Profile Backup',
    properties: ['openFile'],
    filters: [{ name: 'VibeAmp Profile JSON', extensions: ['json'] }]
  });
  if (res.canceled || !res.filePaths || !res.filePaths[0]) return { ok: false };
  const content = await fs.promises.readFile(res.filePaths[0], 'utf8');
  return { ok: true, content };
});

// Desktop loopback sources provider
ipcMain.handle('get-desktop-sources', async () => {
  try {
    const sources = await desktopCapturer.getSources({
      types: ['screen'],
      thumbnailSize: { width: 0, height: 0 }
    });
    return sources.map(s => ({ id: s.id, name: s.name }));
  } catch (err) {
    console.error('Failed to get desktop sources:', err);
    return [];
  }
});

// OS Platform & Distribution Information IPC
ipcMain.handle('get-os-info', () => {
  const isLinux = process.platform === 'linux';
  let isBazzite = false;
  let distroName = process.platform === 'win32' ? 'Windows' : (process.platform === 'darwin' ? 'macOS' : 'Linux');

  if (isLinux) {
    try {
      const paths = ['/etc/os-release', '/usr/lib/os-release'];
      for (const p of paths) {
        if (fs.existsSync(p)) {
          const content = fs.readFileSync(p, 'utf8');
          const lower = content.toLowerCase();
          if (lower.includes('bazzite')) { isBazzite = true; distroName = 'Bazzite Linux'; break; }
          else if (lower.includes('steamos')) { distroName = 'SteamOS'; break; }
          else if (lower.includes('fedora')) { distroName = 'Fedora Linux'; break; }
          else if (lower.includes('arch')) { distroName = 'Arch Linux'; break; }
          else if (lower.includes('ubuntu')) { distroName = 'Ubuntu Linux'; break; }
        }
      }
    } catch (e) {}
  }

  return { platform: process.platform, isLinux, isBazzite, distroName };
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('will-quit', () => {
  try { globalShortcut.unregisterAll(); } catch (e) {}
  smartLights.close();
});

app.on('window-all-closed', () => {
  smtc.stop();
  discordRpc.disconnect();
  smartLights.close();
  if (tray) {
    tray.destroy();
    tray = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
