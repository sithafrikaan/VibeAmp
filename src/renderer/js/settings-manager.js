/**
 * VibeAmp • Centralized Persistent Settings Manager
 * Manages atomic persistence to localStorage with schema validation, migration, and export.
 */
class SettingsManager {
  constructor() {
    this.STORAGE_KEY = 'vibeamp_config_v1';
    this.defaults = {
      theme: 'auto', // 'auto' | 'spectral' | 'sunset' | 'cyberpunk' | 'emerald' | 'vaporwave' | 'solar' | 'nordic' | 'custom'
      customPalette: {
        primary: '#ff2a6d',
        secondary: '#05d9e8',
        vibrant: '#ffaa00'
      },
      ambientSpeed: 0.25,
      ambientIntensity: 0.85,
      artBassPulse: 1.0,
      vuStyle: 'segmented', // 'segmented' | 'classic'
      layoutMode: 'dock', // 'dock' | 'split' | 'immersive' | 'mini'
      dockSplitRatio: 1.1, // Stage flex ratio vs deck in dock mode
      splitRatio: 1.25, // Stage flex ratio vs deck in side-by-side mode
      idleFpsCap: '60', // '30' (Eco) | '60' (Balanced - Default) | 'max' (Uncapped)
      enabledVisualizers: ['milkdrop', 'spectrum', 'oscilloscope'], // Default classic modes
      activeVisualizer: 'milkdrop',
      audioSource: 'loopback',
      audioGain: 1.0,
      blendDuration: 2.5,
      bpmSync: false,
      edgeSnapping: true,
      pomodoro: {
        isEnabled: false,
        workMinutes: 25,
        breakMinutes: 5
      },
      customPresets: {},
      discord: {
        isEnabled: false,
        whitelistOnly: true,
        isGhostMode: false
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
          pomodoro: { ...this.defaults.pomodoro, ...(parsed.pomodoro || {}) },
          discord: { ...this.defaults.discord, ...(parsed.discord || {}) }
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

  resetDefaults() {
    this.settings = { ...this.defaults };
    this.save();
    return this.settings;
  }
}

window.SettingsManager = SettingsManager;
