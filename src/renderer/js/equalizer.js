/**
 * VibeAmp • Audiophile 10-Band & 3-Band Equalizer Engine
 * Web Audio Biquad Filter Bank, Live Frequency Curve Canvas, and Preset Manager
 */
class EqualizerEngine {
  constructor(audioEngine, ultraBlurEngine) {
    this.audioEngine = audioEngine;
    this.ultraBlur = ultraBlurEngine;

    this.isEnabled = false; // Default off/bypassed for bit-perfect audio
    this.mode = '10band'; // '10band' | '3band'
    this.target = 'visualizer'; // 'visualizer' | 'speaker' (Live Audio DSP)
    this.preampGain = 0; // dB (-12 to +12)
    this.monitorVolume = 0.8; // 0 to 1.0

    // Standard 10 ISO Center Frequencies (Hz)
    this.frequencies = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
    this.gains = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; // dB per band

    // 3-Band Simple Tone Frequencies
    this.simpleFrequencies = [100, 1000, 10000];
    this.simpleGains = [0, 0, 0]; // Bass, Mid, Treble

    this.filters = [];
    this.preampNode = null;
    this.inputNode = null;
    this.outputNode = null;
    this.monitorGainNode = null;

    // Presets
    this.presets = {
      'Flat': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      'Bass Boost': [6.5, 5.0, 3.5, 1.5, 0, 0, 0, 0, 0, 0],
      'EDM / Club': [5.5, 4.0, 1.0, -1.0, -0.5, 1.5, 3.0, 4.5, 5.0, 4.0],
      'Rock / Metal': [4.5, 3.0, -1.0, -2.5, -1.0, 1.0, 3.5, 4.5, 5.0, 4.5],
      'Vocal Clarity': [-2.0, -1.0, 0, 2.0, 4.5, 4.0, 3.0, 1.5, 0, -1.0],
      'Lofi / Warm Vinyl': [4.0, 3.5, 2.0, 1.0, 0, -1.0, -2.5, -4.0, -6.0, -8.0],
      'Acoustic / Classical': [3.5, 2.5, 1.0, 0.5, 1.0, 1.5, 2.5, 3.5, 3.0, 2.5],
      'Cyberpunk Overdrive': [7.0, 5.5, 2.0, -1.5, -2.0, 1.0, 3.5, 5.5, 7.0, 6.0]
    };
    this.currentPresetName = 'Flat';

    // Canvas Curve Visualizer
    this.canvas = document.getElementById('eq-curve-canvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;

    this.loadSettings();
  }

  loadSettings() {
    try {
      const saved = localStorage.getItem('vibeamp_eq_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        this.isEnabled = parsed.isEnabled === true;
        this.mode = parsed.mode || '10band';
        this.target = parsed.target || 'visualizer';
        this.preampGain = parsed.preampGain || 0;
        this.monitorVolume = parsed.monitorVolume !== undefined ? parsed.monitorVolume : 0.8;
        if (parsed.gains) this.gains = parsed.gains;
        if (parsed.simpleGains) this.simpleGains = parsed.simpleGains;
        if (parsed.currentPresetName) this.currentPresetName = parsed.currentPresetName;
        if (parsed.userPresets) Object.assign(this.presets, parsed.userPresets);
      }
    } catch (e) {}
  }

  saveSettings() {
    try {
      const userPresets = {};
      const defaultKeys = ['Flat', 'Bass Boost', 'EDM / Club', 'Rock / Metal', 'Vocal Clarity', 'Lofi / Warm Vinyl', 'Acoustic / Classical', 'Cyberpunk Overdrive'];
      for (const k in this.presets) {
        if (!defaultKeys.includes(k)) userPresets[k] = this.presets[k];
      }

      localStorage.setItem('vibeamp_eq_settings', JSON.stringify({
        isEnabled: this.isEnabled,
        mode: this.mode,
        target: this.target,
        preampGain: this.preampGain,
        monitorVolume: this.monitorVolume,
        gains: this.gains,
        simpleGains: this.simpleGains,
        currentPresetName: this.currentPresetName,
        userPresets
      }));
    } catch (e) {}
  }

  initAudioGraph(audioCtx, sourceGainNode) {
    if (!audioCtx || !sourceGainNode) return;

    this.inputNode = audioCtx.createGain();
    this.preampNode = audioCtx.createGain();
    this.outputNode = audioCtx.createGain();
    this.monitorGainNode = audioCtx.createGain();
    this.monitorGainNode.gain.value = (this.isEnabled && this.target === 'speaker') ? this.monitorVolume : 0.0;

    this.setPreamp(this.preampGain);

    // Build 10 Biquad Peaking/Shelving Filters in series
    this.filters = this.frequencies.map((freq, index) => {
      const filter = audioCtx.createBiquadFilter();
      if (index === 0) {
        filter.type = 'lowshelf';
      } else if (index === this.frequencies.length - 1) {
        filter.type = 'highshelf';
      } else {
        filter.type = 'peaking';
        filter.Q.value = 1.414;
      }
      filter.frequency.value = freq;
      filter.gain.value = this.isEnabled ? this.gains[index] : 0;
      return filter;
    });

    // Audio Graph: input -> preamp -> filter[0] -> ... -> filter[9] -> output
    let prevNode = this.inputNode;
    prevNode.connect(this.preampNode);
    prevNode = this.preampNode;

    this.filters.forEach(filter => {
      prevNode.connect(filter);
      prevNode = filter;
    });

    prevNode.connect(this.outputNode);

    // Monitor output to speakers/headphones if live audio DSP target is enabled
    this.outputNode.connect(this.monitorGainNode);
    this.monitorGainNode.connect(audioCtx.destination);

    // Insert EQ between sourceGainNode and master analysis/output
    sourceGainNode.disconnect();
    sourceGainNode.connect(this.inputNode);

    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
  }

  getOutputNode() {
    return this.outputNode || this.inputNode;
  }

  resizeCanvas() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.floor(rect.width * dpr);
    this.canvas.height = Math.floor(rect.height * dpr);
  }

  setBandGain(index, db) {
    db = Math.max(-12, Math.min(12, db));
    this.gains[index] = db;
    if (this.filters[index]) {
      this.filters[index].gain.value = this.isEnabled ? db : 0;
    }
    this.currentPresetName = 'Custom';
    this.saveSettings();
  }

  setSimpleGain(bandIndex, db) {
    db = Math.max(-12, Math.min(12, db));
    this.simpleGains[bandIndex] = db;

    if (bandIndex === 0) {
      this.gains[0] = db;
      this.gains[1] = db * 0.9;
      this.gains[2] = db * 0.6;
      this.gains[3] = db * 0.3;
    } else if (bandIndex === 1) {
      this.gains[4] = db * 0.7;
      this.gains[5] = db;
      this.gains[6] = db * 0.7;
    } else if (bandIndex === 2) {
      this.gains[7] = db * 0.4;
      this.gains[8] = db * 0.8;
      this.gains[9] = db;
    }

    this.applyAllGains();
    this.currentPresetName = 'Custom';
    this.saveSettings();
  }

  setPreamp(db) {
    this.preampGain = Math.max(-12, Math.min(12, db));
    if (this.preampNode && this.audioEngine && this.audioEngine.audioCtx) {
      const linear = Math.pow(10, this.preampGain / 20);
      this.preampNode.gain.setValueAtTime(this.isEnabled ? linear : 1.0, this.audioEngine.audioCtx.currentTime);
    }
    this.saveSettings();
  }

  setTarget(target) {
    this.target = target;
    this.updateMonitoring();
    this.saveSettings();
  }

  setMonitorVolume(vol) {
    this.monitorVolume = Math.max(0, Math.min(1.0, vol));
    this.updateMonitoring();
    this.saveSettings();
  }

  updateMonitoring() {
    if (this.monitorGainNode && this.audioEngine && this.audioEngine.audioCtx) {
      const targetGain = (this.isEnabled && this.target === 'speaker') ? this.monitorVolume : 0.0;
      this.monitorGainNode.gain.setValueAtTime(targetGain, this.audioEngine.audioCtx.currentTime);
    }
  }

  applyAllGains() {
    this.filters.forEach((filter, i) => {
      filter.gain.value = this.isEnabled ? this.gains[i] : 0;
    });
  }

  toggleEnabled(forcedState) {
    if (forcedState !== undefined) {
      this.isEnabled = forcedState;
    } else {
      this.isEnabled = !this.isEnabled;
    }
    this.applyAllGains();
    this.setPreamp(this.preampGain);
    this.updateMonitoring();
    this.saveSettings();
    return this.isEnabled;
  }

  setMode(mode) {
    this.mode = mode;
    this.saveSettings();
  }

  loadPreset(name) {
    if (this.presets[name]) {
      this.currentPresetName = name;
      this.gains = [...this.presets[name]];
      this.applyAllGains();

      this.simpleGains[0] = (this.gains[0] + this.gains[1]) / 2;
      this.simpleGains[1] = this.gains[5];
      this.simpleGains[2] = (this.gains[8] + this.gains[9]) / 2;

      this.saveSettings();
    }
  }

  saveCustomPreset(name) {
    if (!name || !name.trim()) return false;
    this.presets[name.trim()] = [...this.gains];
    this.currentPresetName = name.trim();
    this.saveSettings();
    return true;
  }

  resetFlat() {
    this.loadPreset('Flat');
    this.setPreamp(0);
  }

  /**
   * Render Live Frequency Response Curve Canvas
   */
  renderCurve(audioData) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;

    this.ctx.clearRect(0, 0, w, h);

    // Draw Grid & Scale Lines
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    this.ctx.lineWidth = 1;

    const dbSteps = [12, 6, 0, -6, -12];
    dbSteps.forEach(db => {
      const y = ((12 - db) / 24) * h;
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(w, y);
      this.ctx.stroke();

      if (db === 0) {
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        this.ctx.stroke();
        this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      }
    });

    // If disabled, show subtle bypass message on canvas
    if (!this.isEnabled) {
      this.ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      this.ctx.font = '600 11px -apple-system, BlinkMacSystemFont, sans-serif';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText('EQ BYPASSED • BIT-PERFECT DIRECT AUDIO', w / 2, h / 2);

      // Draw flat line
      this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      this.ctx.lineWidth = 1.5;
      this.ctx.beginPath();
      this.ctx.moveTo(0, h / 2);
      this.ctx.lineTo(w, h / 2);
      this.ctx.stroke();
      return;
    }

    // Underlying Ghosted Live Spectrum Bars
    if (audioData && audioData.freqData && !audioData.isSilent) {
      const freqData = audioData.freqData;
      const numBars = 48;
      const barW = w / numBars;

      this.ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      for (let i = 0; i < numBars; i++) {
        const bin = Math.floor(Math.pow(freqData.length, i / numBars));
        const val = freqData[bin] / 255;
        const barH = val * h * 0.7;
        this.ctx.fillRect(i * barW, h - barH, barW - 1, barH);
      }
    }

    // Calculate Composite Frequency Response Curve (20Hz to 20kHz log)
    const numPoints = 120;
    const curvePoints = [];
    const freqs = new Float32Array(numPoints);
    for (let i = 0; i < numPoints; i++) {
      freqs[i] = 20 * Math.pow(1000, i / (numPoints - 1));
    }

    const totalMag = new Float32Array(numPoints).fill(1.0);

    if (this.filters.length > 0) {
      const magResponse = new Float32Array(numPoints);
      const phaseResponse = new Float32Array(numPoints);

      this.filters.forEach(filter => {
        try {
          filter.getFrequencyResponse(freqs, magResponse, phaseResponse);
          for (let i = 0; i < numPoints; i++) {
            totalMag[i] *= magResponse[i];
          }
        } catch (e) {}
      });
    }

    const preampLinear = Math.pow(10, this.preampGain / 20);

    for (let i = 0; i < numPoints; i++) {
      const totalDb = 20 * Math.log10(totalMag[i] * preampLinear);
      const clampedDb = Math.max(-14, Math.min(14, totalDb));
      const x = (i / (numPoints - 1)) * w;
      const y = ((12 - clampedDb) / 24) * h;
      curvePoints.push({ x, y });
    }

    // Draw Smooth Glowing Spline
    const palette = this.ultraBlur ? this.ultraBlur.currentPalette : { vibrant: { r: 255, g: 170, b: 0 } };
    const v = palette.vibrant || { r: 255, g: 170, b: 0 };
    const p = palette.primary || { r: 255, g: 94, b: 58 };

    // Fill under curve
    this.ctx.save();
    const grad = this.ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, `rgba(${v.r}, ${v.g}, ${v.b}, 0.22)`);
    grad.addColorStop(1, `rgba(${p.r}, ${p.g}, ${p.b}, 0.0)`);

    this.ctx.fillStyle = grad;
    this.ctx.beginPath();
    this.ctx.moveTo(0, h);
    curvePoints.forEach((pt, idx) => {
      if (idx === 0) this.ctx.lineTo(pt.x, pt.y);
      else this.ctx.lineTo(pt.x, pt.y);
    });
    this.ctx.lineTo(w, h);
    this.ctx.closePath();
    this.ctx.fill();

    // Curve Line Stroke with Neon Bloom
    this.ctx.strokeStyle = `rgb(${v.r}, ${v.g}, ${v.b})`;
    this.ctx.lineWidth = 2.4;
    this.ctx.shadowColor = `rgba(${v.r}, ${v.g}, ${v.b}, 0.8)`;
    this.ctx.shadowBlur = 10;

    this.ctx.beginPath();
    curvePoints.forEach((pt, idx) => {
      if (idx === 0) this.ctx.moveTo(pt.x, pt.y);
      else this.ctx.lineTo(pt.x, pt.y);
    });
    this.ctx.stroke();
    this.ctx.restore();
  }
}

window.EqualizerEngine = EqualizerEngine;
