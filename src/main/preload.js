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
    setPipMode: (isPip) => ipcRenderer.invoke('window-set-pip-mode', isPip),
    setAmbientBackdrop: (enabled) => ipcRenderer.invoke('window-set-ambient-backdrop', enabled),
    onVisibilityChange: (callback) => {
      const listener = (_event, visible) => callback(visible);
      ipcRenderer.on('window-visibility-change', listener);
      return () => ipcRenderer.removeListener('window-visibility-change', listener);
    }
  },

  // Global Hotkeys
  hotkeys: {
    setEnabled: (enabled) => ipcRenderer.invoke('hotkeys-set-enabled', enabled),
    onTrigger: (callback) => {
      const listener = (_event, action) => callback(action);
      ipcRenderer.on('global-hotkey', listener);
      return () => ipcRenderer.removeListener('global-hotkey', listener);
    }
  },

  // SMTC / MPRIS Media Controls, Timeline & Session Lock
  smtc: {
    onTrackUpdate: (callback) => {
      const listener = (_event, track) => callback(track);
      ipcRenderer.on('smtc-track-update', listener);
      return () => ipcRenderer.removeListener('smtc-track-update', listener);
    },
    onTimelineUpdate: (callback) => {
      const listener = (_event, timeline) => callback(timeline);
      ipcRenderer.on('smtc-timeline-update', listener);
      return () => ipcRenderer.removeListener('smtc-timeline-update', listener);
    },
    onNoTrack: (callback) => {
      const listener = () => callback();
      ipcRenderer.on('smtc-no-track', listener);
      return () => ipcRenderer.removeListener('smtc-no-track', listener);
    },
    sendCommand: (action) => ipcRenderer.invoke('smtc-command', action),
    seek: (seconds) => ipcRenderer.invoke('smtc-seek', seconds),
    getCurrentTrack: () => ipcRenderer.invoke('smtc-get-current'),
    getSessions: () => ipcRenderer.invoke('smtc-get-sessions'),
    setPreferredApp: (appFilter) => ipcRenderer.invoke('smtc-set-preferred-app', appFilter)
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

  // Smart Lighting LAN Bridge (WLED / Govee / Philips Hue)
  lights: {
    setConfig: (config) => ipcRenderer.invoke('lights-set-config', config),
    pushColor: (payload) => ipcRenderer.send('lights-push-color', payload),
    testPulse: () => ipcRenderer.invoke('lights-test-pulse')
  },

  // Local Audio Files & Profile Backup
  files: {
    pickAudioFiles: () => ipcRenderer.invoke('files-pick-audio')
  },
  profile: {
    exportJson: (jsonStr) => ipcRenderer.invoke('profile-export', jsonStr),
    importJson: () => ipcRenderer.invoke('profile-import')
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
