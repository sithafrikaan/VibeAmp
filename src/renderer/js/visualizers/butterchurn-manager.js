/**
 * VibeAmp v3.0 • Butterchurn (MilkDrop 2 WebGL) Visualizer Manager
 * - Configurable WebGL Render Scale (100% / 85% / 75% / 60% — massive GPU relief on 4K displays!)
 * - Mood Collections (All / Favorites / Chill / High Energy / Custom)
 * - BPM-Aware Smart Preset Cycling
 * - Deduplicated resize handling (driven by unified app.js ResizeObserver)
 */
class ButterchurnManager {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.visualizer = null;
    this.presets = {};
    this.presetKeys = [];
    this.customKeys = new Set();
    this.currentPresetIndex = 0;
    this.isLocked = false;
    this.blendTime = 2.5;
    this.renderScale = 1.0; // 1.0 | 0.85 | 0.75 | 0.60
    this.autoCycleSeconds = 0;
    this.bpmSmartCycle = false;
    this.currentBpm = 120;
    this.autoCycleTimer = null;
    this.onPresetChangeCallback = null;

    this.favorites = new Set();
    this.cycleMode = 'all'; // 'all' | 'favorites' | 'chill' | 'energy' | 'custom'
    this.loadFavorites();

    this.chillKeywords = ['chill', 'calm', 'ocean', 'dream', 'cloud', 'soft', 'slow', 'silk', 'aurora', 'zen', 'sunset', 'mist', 'velvet', 'ambient', 'water', 'star'];
    this.energyKeywords = ['rave', 'cyber', 'laser', 'pulse', 'bass', 'neon', 'hyper', 'vortex', 'storm', 'fire', 'warp', 'acid', 'plasma', 'shock', 'fractal', 'reactor', 'singularity'];
  }

  loadFavorites() {
    try {
      const saved = localStorage.getItem('winamp_butterchurn_favorites');
      if (saved) this.favorites = new Set(JSON.parse(saved));
    } catch (e) {
      this.favorites = new Set();
    }
  }

  saveFavorites() {
    try {
      localStorage.setItem('winamp_butterchurn_favorites', JSON.stringify(Array.from(this.favorites)));
    } catch (e) {}
  }

  exportFavorites() {
    return Array.from(this.favorites);
  }

  importFavorites(list) {
    if (Array.isArray(list)) {
      this.favorites = new Set(list);
      this.saveFavorites();
    }
  }

  isFavorite(name) {
    return this.favorites.has(name);
  }

  toggleFavorite(name = this.getCurrentPresetName()) {
    if (this.favorites.has(name)) this.favorites.delete(name);
    else this.favorites.add(name);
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
    this.cycleMode = mode || 'all';
  }

  setBpmSmartCycle(enabled) {
    this.bpmSmartCycle = !!enabled;
  }

  setCurrentBpm(bpm) {
    if (bpm > 40 && bpm < 220) this.currentBpm = bpm;
  }

  setRenderScale(scale) {
    const val = Math.max(0.5, Math.min(1.0, Number(scale) || 1.0));
    if (this.renderScale !== val) {
      this.renderScale = val;
      this.resize();
    }
  }

  getKeysForMood(mood) {
    if (mood === 'favorites') return this.presetKeys.filter(k => this.favorites.has(k));
    if (mood === 'custom') return this.presetKeys.filter(k => this.customKeys.has(k));
    if (mood === 'chill') {
      const matched = this.presetKeys.filter(k => {
        const l = k.toLowerCase();
        return this.chillKeywords.some(w => l.includes(w));
      });
      return matched.length > 0 ? matched : this.presetKeys;
    }
    if (mood === 'energy') {
      const matched = this.presetKeys.filter(k => {
        const l = k.toLowerCase();
        return this.energyKeywords.some(w => l.includes(w));
      });
      return matched.length > 0 ? matched : this.presetKeys;
    }
    return this.presetKeys;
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
        if (bp && typeof bp.getPresets === 'function') Object.assign(allPresets, bp.getPresets());
      }
      if (window.butterchurnPresetsExtra) {
        const bpe = window.butterchurnPresetsExtra.getPresets ? window.butterchurnPresetsExtra : (window.butterchurnPresetsExtra.default || window.butterchurnPresetsExtra);
        if (bpe && typeof bpe.getPresets === 'function') Object.assign(allPresets, bpe.getPresets());
      }

      this.presets = allPresets;
      this.presetKeys = Object.keys(this.presets);

      if (this.presetKeys.length === 0) return false;

      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1) * this.renderScale;
      const width = Math.max(160, Math.floor(rect.width * dpr));
      const height = Math.max(120, Math.floor(rect.height * dpr));

      this.canvas.width = width;
      this.canvas.height = height;

      this.visualizer = bc.createVisualizer(
        audioEngine.audioCtx,
        this.canvas,
        {
          width,
          height,
          pixelRatio: 1 // We manage scaled physical pixels directly via canvas.width/height
        }
      );

      this.visualizer.connectAudio(audioEngine.getAudioNode());

      this.currentPresetIndex = Math.floor(Math.random() * this.presetKeys.length);
      this.loadPresetByIndex(this.currentPresetIndex, 0);
      return true;
    } catch (err) {
      console.error('Failed to initialize Butterchurn:', err);
      return false;
    }
  }

  resize() {
    if (!this.visualizer || !this.canvas) return;
    const rect = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1) * this.renderScale;
    const width = Math.max(160, Math.floor(rect.width * dpr));
    const height = Math.max(120, Math.floor(rect.height * dpr));

    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
      this.visualizer.setRendererSize(width, height);
    }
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
    if (idx !== -1) this.loadPresetByIndex(idx, blendTime);
  }

  loadCustomPreset(name, presetObj, blendTime = this.blendTime) {
    if (!this.visualizer || !presetObj) return;
    this.presets[name] = presetObj;
    this.customKeys.add(name);
    if (!this.presetKeys.includes(name)) {
      this.presetKeys.unshift(name);
    }
    this.loadPresetByIndex(this.presetKeys.indexOf(name), blendTime);
  }

  getActivePool() {
    if (this.bpmSmartCycle && this.cycleMode === 'all') {
      if (this.currentBpm < 102) return this.getKeysForMood('chill');
      if (this.currentBpm > 124) return this.getKeysForMood('energy');
    }
    const pool = this.getKeysForMood(this.cycleMode);
    return pool.length > 0 ? pool : this.presetKeys;
  }

  nextPreset() {
    if (this.isLocked) return;
    const pool = this.getActivePool();
    const curName = this.getCurrentPresetName();
    const idx = pool.indexOf(curName);
    const nextName = pool[(idx + 1) % pool.length];
    this.loadPresetByName(nextName);
  }

  prevPreset() {
    if (this.isLocked) return;
    const pool = this.getActivePool();
    const curName = this.getCurrentPresetName();
    const idx = pool.indexOf(curName);
    const prevName = pool[(idx - 1 + pool.length) % pool.length];
    this.loadPresetByName(prevName);
  }

  randomPreset() {
    if (this.isLocked) return;
    const pool = this.getActivePool();
    if (pool.length === 0) return;
    const curName = this.getCurrentPresetName();
    let pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick === curName && pool.length > 1) {
      pick = pool[(pool.indexOf(curName) + 1) % pool.length];
    }
    this.loadPresetByName(pick);
  }

  setAutoCycleInterval(seconds) {
    this.autoCycleSeconds = seconds;
    if (this.autoCycleTimer) {
      clearInterval(this.autoCycleTimer);
      this.autoCycleTimer = null;
    }
    if (seconds > 0) {
      this.autoCycleTimer = setInterval(() => {
        if (!this.isLocked) this.randomPreset();
      }, seconds * 1000);
    }
  }

  render() {
    if (this.visualizer) {
      try { this.visualizer.render(); } catch (err) {}
    }
  }
}

window.ButterchurnManager = ButterchurnManager;
