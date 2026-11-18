/**
 * VibeAmp v3.0 • Centralized Persistent Settings Manager
 * Seamless backward-compatible migration from v2.1 profiles + full JSON Backup/Restore.
 */
class SettingsManager {
  constructor() {
    this.STORAGE_KEY = 'vibeamp_config_v1';
    this.defaults = {
      theme: 'auto',
      deckSkin: 'obsidian', // 'obsidian' | 'winamp' | 'sonyes' | 'studio'
      customPalette: {
        primary: '#ff2a6d',
        secondary: '#05d9e8',
        vibrant: '#ffaa00'
      },
      ambientSpeed: 0.25,
      ambientIntensity: 0.85,
      artBassPulse: 1.0,
      vuStyle: 'segmented',
      layoutMode: 'dock',
      dockSplitRatio: 1.1,
      splitRatio: 1.25,
      idleFpsCap: '60',
      renderScale: 1.0, // WebGL resolution scale: 1.0 | 0.85 | 0.75 | 0.60
      enabledVisualizers: ['milkdrop', 'neon-fluid', 'neon-outrun', 'neon-singularity', 'spectrum', 'oscilloscope'],
      activeVisualizer: 'milkdrop',
      audioSource: 'loopback',
      audioGain: 1.0,
      playerVolume: 0.85,
      blendDuration: 2.5,
      autoCycleInterval: 0,
      bpmSmartCycle: false,
      bpmSync: false,
      autoVibe: false,
      edgeSnapping: true,
      globalHotkeys: false,
      preferredApp: '',
      pomodoro: {
        isEnabled: false,
        workMinutes: 25,
        breakMinutes: 5
      },
      customPresets: {},
      customShaders: {},
      discord: {
        isEnabled: false,
        whitelistOnly: true,
        isGhostMode: false
      },
      smartLights: {
        enabled: false,
        protocol: 'wled',
        host: '',
        port: 21324,
        hueApiKey: '',
        hueGroupId: '1',
        brightness: 0.85,
        bassReactivity: 0.5
      }
    };

    this.settings = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...this.defaults,
          ...parsed,
          customPalette: { ...this.defaults.customPalette, ...(parsed.customPalette || {}) },
          customPresets: { ...(parsed.customPresets || {}) },
          customShaders: { ...(parsed.customShaders || {}) },
          pomodoro: { ...this.defaults.pomodoro, ...(parsed.pomodoro || {}) },
          discord: { ...this.defaults.discord, ...(parsed.discord || {}) },
          smartLights: { ...this.defaults.smartLights, ...(parsed.smartLights || {}) }
        };
      }
    } catch (e) {
      console.warn('Failed to parse saved settings, using defaults:', e);
    }
    return { ...this.defaults };
  }

  save() {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.settings));
    } catch (e) {
      console.error('Failed to persist settings:', e);
    }
  }

  get(key) {
    return this.settings[key] !== undefined ? this.settings[key] : this.defaults[key];
  }

  set(key, value) {
    this.settings[key] = value;
    this.save();
  }

  updateNested(parentKey, childKey, value) {
    if (!this.settings[parentKey]) {
      this.settings[parentKey] = { ...this.defaults[parentKey] };
    }
    this.settings[parentKey][childKey] = value;
    this.save();
  }

  importAll(importedSettings) {
    if (!importedSettings || typeof importedSettings !== 'object') return false;
    this.settings = {
      ...this.defaults,
      ...importedSettings,
      customPalette: { ...this.defaults.customPalette, ...(importedSettings.customPalette || {}) },
      customPresets: { ...(importedSettings.customPresets || {}) },
      customShaders: { ...(importedSettings.customShaders || {}) },
      pomodoro: { ...this.defaults.pomodoro, ...(importedSettings.pomodoro || {}) },
      discord: { ...this.defaults.discord, ...(importedSettings.discord || {}) },
      smartLights: { ...this.defaults.smartLights, ...(importedSettings.smartLights || {}) }
    };
    this.save();
    return true;
  }

  resetDefaults() {
    this.settings = JSON.parse(JSON.stringify(this.defaults));
    this.save();
    return this.settings;
  }
}

window.SettingsManager = SettingsManager;
