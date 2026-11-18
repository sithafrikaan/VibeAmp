const { app, BrowserWindow, ipcMain, desktopCapturer, screen, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const smtc = require('./smtc');
const DiscordRPC = require('./discord-rpc');

// Prevent GPU disk cache lock contention on Windows
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');
app.commandLine.appendSwitch('disable-http-cache');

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
const discordRpc = new DiscordRPC();

// Persistent Window Bounds Storage
const boundsFilePath = path.join(app.getPath('userData'), 'window-bounds.json');

function loadSavedBounds() {
  try {
    if (fs.existsSync(boundsFilePath)) {
      return JSON.parse(fs.readFileSync(boundsFilePath, 'utf8'));
    }
  } catch (e) {}
  return null;
}

function saveBounds(bounds) {
  try {
    fs.writeFileSync(boundsFilePath, JSON.stringify(bounds), 'utf8');
  } catch (e) {}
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

function createTray() {
  if (tray) return;
  const icon = getTrayIcon();
  if (!icon) return;

  tray = new Tray(icon);
  tray.setToolTip('VibeAmp • Desktop Audio Visualizer');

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
    const SNAP_THRESHOLD = 36; // Snappy 36px magnetic attraction

    let targetX = bounds.x;
    let targetY = bounds.y;

    for (const display of displays) {
      const { x: dx, y: dy, width: dw, height: dh } = display.workArea;

      // Snap Left border
      if (Math.abs(bounds.x - dx) <= SNAP_THRESHOLD) {
        targetX = dx;
      }
      // Snap Right border
      if (Math.abs((bounds.x + bounds.width) - (dx + dw)) <= SNAP_THRESHOLD) {
        targetX = dx + dw - bounds.width;
      }
      // Snap Top border
      if (Math.abs(bounds.y - dy) <= SNAP_THRESHOLD) {
        targetY = dy;
      }
      // Snap Bottom / Taskbar border
      if (Math.abs((bounds.y + bounds.height) - (dy + dh)) <= SNAP_THRESHOLD) {
        targetY = dy + dh - bounds.height;
      }
    }

    // Strict boundary resistance: never allow window to be dragged completely off-screen
    const currentDisplay = screen.getDisplayMatching(bounds);
    const work = currentDisplay.workArea;
    targetX = Math.max(work.x, Math.min(work.x + work.width - bounds.width, targetX));
    targetY = Math.max(work.y, Math.min(work.y + work.height - bounds.height, targetY));

    if (targetX !== bounds.x || targetY !== bounds.y) {
      isSnapping = true;
      mainWindow.setPosition(Math.round(targetX), Math.round(targetY));
      setTimeout(() => {
        isSnapping = false;
      }, 60);
    }
  } catch (e) {
    // Graceful fallback for environments like Wayland that disallow arbitrary window positioning
  }
}

function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize;

  const defaultWidth = 380;
  const defaultHeight = Math.min(880, screenHeight - 60);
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
    minWidth: 300,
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

  // Attach magnetic snap on window movement
  mainWindow.on('moved', applyMagneticSnapping);

  const handleBoundsChange = () => {
    if (mainWindow && !isPipMode && !mainWindow.isMinimized() && !mainWindow.isMaximized()) {
      savedCustomBounds = mainWindow.getBounds();
      saveBounds(savedCustomBounds);
    }
  };

  mainWindow.on('resize', handleBoundsChange);
  mainWindow.on('move', handleBoundsChange);

  smtc.on('track', (track) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('smtc-track-update', track);
    }
    discordRpc.updateTrack(track);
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
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.on('window-close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('window-set-always-on-top', (_event, flag) => {
  isAlwaysOnTop = !!flag;
  if (mainWindow) {
    mainWindow.setAlwaysOnTop(isAlwaysOnTop, 'floating');
  }
  return isAlwaysOnTop;
});

ipcMain.handle('window-get-always-on-top', () => {
  return isAlwaysOnTop;
});

ipcMain.handle('window-set-snap-enabled', (_event, flag) => {
  isSnapEnabled = !!flag;
  return isSnapEnabled;
});

ipcMain.handle('window-set-pip-mode', (_event, isPip) => {
  if (!mainWindow) return false;
  isPipMode = !!isPip;

  if (isPip) {
    savedCustomBounds = mainWindow.getBounds();
    saveBounds(savedCustomBounds);
    // Sleek, wide, proportional pill dimensions (480px wide x 48px height)
    mainWindow.setSize(480, 48);
    mainWindow.setResizable(false);
  } else {
    mainWindow.setResizable(true);
    if (savedCustomBounds) {
      mainWindow.setBounds(savedCustomBounds);
    } else {
      mainWindow.setSize(380, 750);
    }
  }
  return isPipMode;
});

// Discord RPC IPC
ipcMain.handle('discord-set-settings', (_event, settings) => {
  discordRpc.setSettings(settings);
  if (smtc.currentTrack) {
    discordRpc.updateTrack(smtc.currentTrack);
  }
  return true;
});

// SMTC IPC commands
ipcMain.handle('smtc-command', async (_event, action) => {
  return await smtc.sendCommand(action);
});

ipcMain.handle('smtc-get-current', () => {
  return smtc.currentTrack;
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

// OS Platform & Distribution Information IPC (Detects Bazzite / Linux)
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
          if (lower.includes('bazzite')) {
            isBazzite = true;
            distroName = 'Bazzite Linux';
            break;
          } else if (lower.includes('steamos')) {
            distroName = 'SteamOS';
            break;
          } else if (lower.includes('fedora')) {
            distroName = 'Fedora Linux';
            break;
          } else if (lower.includes('arch')) {
            distroName = 'Arch Linux';
            break;
          } else if (lower.includes('ubuntu')) {
            distroName = 'Ubuntu Linux';
            break;
          }
        }
      }
    } catch (e) {
      console.warn('Error reading os-release:', e);
    }
  }

  return {
    platform: process.platform,
    isLinux,
    isBazzite,
    distroName
  };
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  smtc.stop();
  discordRpc.disconnect();
  if (tray) {
    tray.destroy();
    tray = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
