const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('winampNext', {
  // Window management
  window: {
    minimize: () => ipcRenderer.send('window-minimize'),
    maximize: () => ipcRenderer.send('window-maximize'),
    close: () => ipcRenderer.send('window-close'),
    setAlwaysOnTop: (flag) => ipcRenderer.invoke('window-set-always-on-top', flag),
    getAlwaysOnTop: () => ipcRenderer.invoke('window-get-always-on-top'),
    setSnapEnabled: (flag) => ipcRenderer.invoke('window-set-snap-enabled', flag),
    setPipMode: (isPip) => ipcRenderer.invoke('window-set-pip-mode', isPip)
  },

  // SMTC Windows Media Controls & Track Metadata
  smtc: {
    onTrackUpdate: (callback) => {
      const listener = (_event, track) => callback(track);
      ipcRenderer.on('smtc-track-update', listener);
      return () => ipcRenderer.removeListener('smtc-track-update', listener);
    },
    onNoTrack: (callback) => {
      const listener = () => callback();
      ipcRenderer.on('smtc-no-track', listener);
      return () => ipcRenderer.removeListener('smtc-no-track', listener);
    },
    sendCommand: (action) => ipcRenderer.invoke('smtc-command', action),
    getCurrentTrack: () => ipcRenderer.invoke('smtc-get-current')
  },

  // Tray events
  tray: {
    onNextPreset: (callback) => {
      const listener = () => callback();
      ipcRenderer.on('tray-next-preset', listener);
      return () => ipcRenderer.removeListener('tray-next-preset', listener);
    }
  },

  // Discord RPC
  discord: {
    setSettings: (settings) => ipcRenderer.invoke('discord-set-settings', settings)
  },

  // Audio system capture
  audio: {
    getDesktopSources: () => ipcRenderer.invoke('get-desktop-sources')
  },

  // OS Platform & Distribution Information
  system: {
    platform: process.platform,
    getOsInfo: () => ipcRenderer.invoke('get-os-info')
  }
});
