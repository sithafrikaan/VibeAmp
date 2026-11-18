/**
 * Butterchurn (MilkDrop 2 WebGL) Visualizer Manager & Preset Favorites System
 */
class ButterchurnManager {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.visualizer = null;
    this.presets = {};
    this.presetKeys = [];
    this.currentPresetIndex = 0;
    this.isLocked = false;
    this.blendTime = 2.5;
    this.autoCycleSeconds = 0; // 0 = off, 60 = 1m, 180 = 3m, 600 = 10m
    this.autoCycleTimer = null;
    this.onPresetChangeCallback = null;

    // Persistent Favorites
    this.favorites = new Set();
    this.cycleMode = 'all'; // 'all' | 'favorites'
    this.loadFavorites();
  }

  loadFavorites() {
    try {
      const saved = localStorage.getItem('winamp_butterchurn_favorites');
      if (saved) {
        this.favorites = new Set(JSON.parse(saved));
      }
    } catch (e) {
      this.favorites = new Set();
    }
  }

  saveFavorites() {
    try {
      localStorage.setItem('winamp_butterchurn_favorites', JSON.stringify(Array.from(this.favorites)));
    } catch (e) {}
  }

  isFavorite(name) {
    return this.favorites.has(name);
  }

  toggleFavorite(name = this.getCurrentPresetName()) {
    if (this.favorites.has(name)) {
      this.favorites.delete(name);
    } else {
      this.favorites.add(name);
    }
    this.saveFavorites();
    if (this.onPresetChangeCallback) {
      this.onPresetChangeCallback(this.getCurrentPresetName(), this.isLocked, this.isFavorite(this.getCurrentPresetName()));
    }
    return this.isFavorite(name);
  }

  getFavoritesCount() {
    return this.favorites.size;
  }

  setCycleMode(mode) {
    this.cycleMode = mode;
  }

  init(audioEngine) {
    if (!this.canvas) return false;

    let bc = window.butterchurn;
    if (bc && bc.default && typeof bc.createVisualizer !== 'function') {
      bc = bc.default;
    }

    if (!bc || typeof bc.createVisualizer !== 'function') {
      console.warn('Butterchurn WebGL factory not found');
      return false;
    }

    try {
      const allPresets = {};

      if (window.butterchurnPresets) {
        const bp = window.butterchurnPresets.getPresets ? window.butterchurnPresets : (window.butterchurnPresets.default || window.butterchurnPresets);
        if (bp && typeof bp.getPresets === 'function') {
          Object.assign(allPresets, bp.getPresets());
        }
      }

      if (window.butterchurnPresetsExtra) {
        const bpe = window.butterchurnPresetsExtra.getPresets ? window.butterchurnPresetsExtra : (window.butterchurnPresetsExtra.default || window.butterchurnPresetsExtra);
        if (bpe && typeof bpe.getPresets === 'function') {
          Object.assign(allPresets, bpe.getPresets());
        }
      }

      this.presets = allPresets;
      this.presetKeys = Object.keys(this.presets);

      if (this.presetKeys.length === 0) {
        console.warn('No Butterchurn presets found');
        return false;
      }

      const rect = this.canvas.parentElement.getBoundingClientRect();
      const width = Math.max(200, Math.floor(rect.width));
      const height = Math.max(150, Math.floor(rect.height));

      this.canvas.width = width;
      this.canvas.height = height;

      this.visualizer = bc.createVisualizer(
        audioEngine.audioCtx,
        this.canvas,
        {
          width: width,
          height: height,
          pixelRatio: window.devicePixelRatio || 1
        }
      );

      this.visualizer.connectAudio(audioEngine.getAudioNode());

      // Load initial preset
      this.currentPresetIndex = Math.floor(Math.random() * this.presetKeys.length);
      this.loadPresetByIndex(this.currentPresetIndex, 0);

      window.addEventListener('resize', () => this.resize());
      return true;
    } catch (err) {
      console.error('Failed to initialize Butterchurn:', err);
      return false;
    }
  }

  resize() {
    if (!this.visualizer || !this.canvas) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const width = Math.max(200, Math.floor(rect.width));
    const height = Math.max(150, Math.floor(rect.height));

    this.canvas.width = width;
    this.canvas.height = height;
    this.visualizer.setRendererSize(width, height);
  }

  setBlendTime(seconds) {
    this.blendTime = Math.max(0.2, Math.min(10.0, seconds));
  }

  toggleLock() {
    this.isLocked = !this.isLocked;
    if (this.onPresetChangeCallback) {
      this.onPresetChangeCallback(this.getCurrentPresetName(), this.isLocked, this.isFavorite(this.getCurrentPresetName()));
    }
    return this.isLocked;
  }

  getCurrentPresetName() {
    if (this.presetKeys.length === 0) return 'No Presets Loaded';
    return this.presetKeys[this.currentPresetIndex] || 'Unknown Preset';
  }

  loadPresetByIndex(index, blendTime = this.blendTime) {
    if (!this.visualizer || this.presetKeys.length === 0) return;
    this.currentPresetIndex = (index + this.presetKeys.length) % this.presetKeys.length;
    const name = this.presetKeys[this.currentPresetIndex];
    const preset = this.presets[name];

    try {
      this.visualizer.loadPreset(preset, blendTime);
      if (this.onPresetChangeCallback) {
        this.onPresetChangeCallback(name, this.isLocked, this.isFavorite(name));
      }
    } catch (e) {
      console.warn('Error loading preset:', name, e);
    }
  }

  loadPresetByName(name, blendTime = this.blendTime) {
    const idx = this.presetKeys.indexOf(name);
    if (idx !== -1) {
      this.loadPresetByIndex(idx, blendTime);
    }
  }

  loadCustomPreset(name, presetObj, blendTime = this.blendTime) {
    if (!this.visualizer || !presetObj) return;
    this.presets[name] = presetObj;
    if (!this.presetKeys.includes(name)) {
      this.presetKeys.unshift(name);
    }
    const idx = this.presetKeys.indexOf(name);
    this.loadPresetByIndex(idx, blendTime);
  }

  nextPreset() {
    if (this.isLocked) return;

    if (this.cycleMode === 'favorites' && this.favorites.size > 0) {
      const favArray = Array.from(this.favorites);
      const currentName = this.getCurrentPresetName();
      let favIdx = favArray.indexOf(currentName);
      favIdx = (favIdx + 1) % favArray.length;
      this.loadPresetByName(favArray[favIdx]);
    } else {
      this.loadPresetByIndex(this.currentPresetIndex + 1);
    }
  }

  prevPreset() {
    if (this.isLocked) return;

    if (this.cycleMode === 'favorites' && this.favorites.size > 0) {
      const favArray = Array.from(this.favorites);
      const currentName = this.getCurrentPresetName();
      let favIdx = favArray.indexOf(currentName);
      favIdx = (favIdx - 1 + favArray.length) % favArray.length;
      this.loadPresetByName(favArray[favIdx]);
    } else {
      this.loadPresetByIndex(this.currentPresetIndex - 1);
    }
  }

  randomPreset() {
    if (this.isLocked) return;

    if (this.cycleMode === 'favorites' && this.favorites.size > 0) {
      const favArray = Array.from(this.favorites);
      const nextName = favArray[Math.floor(Math.random() * favArray.length)];
      this.loadPresetByName(nextName);
    } else {
      let nextIdx = Math.floor(Math.random() * this.presetKeys.length);
      if (nextIdx === this.currentPresetIndex && this.presetKeys.length > 1) {
        nextIdx = (nextIdx + 1) % this.presetKeys.length;
      }
      this.loadPresetByIndex(nextIdx);
    }
  }

  setAutoCycleInterval(seconds) {
    this.autoCycleSeconds = seconds;
    if (this.autoCycleTimer) {
      clearInterval(this.autoCycleTimer);
      this.autoCycleTimer = null;
    }

    if (seconds > 0) {
      this.autoCycleTimer = setInterval(() => {
        if (!this.isLocked) {
          this.randomPreset();
        }
      }, seconds * 1000);
    }
  }

  render() {
    if (this.visualizer) {
      try {
        this.visualizer.render();
      } catch (err) {}
    }
  }
}

window.ButterchurnManager = ButterchurnManager;
