/**
 * VibeAmp v3.0 • Bulletproof Audiophile 10-Band & 3-Band Equalizer Engine
 * - Non-destructive insert via AudioEngine.insertEQChain (never breaks visualizers!)
 * - Zero acoustic feedback: Speaker DSP automatically active for Built-In Local/Radio Player
 *   & Demo Synth; Visualizer-Sculpt Safe Mode during WASAPI System Loopback.
 * - Click-free setTargetAtTime parameter ramping + zero-GC live frequency response curve.
 */
class EqualizerEngine {
  constructor(audioEngine, ultraBlurEngine) {
    this.audioEngine = audioEngine;
    this.ultraBlur = ultraBlurEngine;

    this.isEnabled = false;
    this.mode = '10band'; // '10band' | '3band'
    this.preampGain = 0; // dB (-12 to +12)

    // 10 ISO Center Frequencies (Hz)
    this.frequencies = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
    this.freqLabels = ['31', '62', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'];
    this.gains = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    this.simpleGains = [0, 0, 0]; // Bass, Mid, Treble

    this.filters = [];
    this.preampNode = null;
    this.isAttached = false;

    this.presets = {
      'Flat': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      'Bass Boost': [6.5, 5.0, 3.5, 1.5, 0, 0, 0, 0, 0, 0],
      'EDM / Club': [5.5, 4.0, 1.0, -1.0, -0.5, 1.5, 3.0, 4.5, 5.0, 4.0],
      'Rock / Metal': [4.5, 3.0, -1.0, -2.5, -1.0, 1.0, 3.5, 4.5, 5.0, 4.5],
      'Vocal Clarity': [-2.0, -1.0, 0, 2.0, 4.5, 4.0, 3.0, 1.5, 0, -1.0],
      'Lofi / Warm Vinyl': [4.0, 3.5, 2.0, 1.0, 0, -1.0, -2.5, -4.0, -6.0, -8.0],
      'Acoustic / Studio': [3.0, 2.0, 1.0, 0.5, 1.0, 1.5, 2.5, 3.5, 3.0, 2.5],
      'Cyberpunk Overdrive': [7.0, 5.5, 2.0, -1.5, -2.0, 1.0, 3.5, 5.5, 7.0, 6.0]
    };
    this.defaultPresetKeys = Object.keys(this.presets);
    this.currentPresetName = 'Flat';

    // Pre-allocated curve buffers (zero GC per frame)
    this.numCurvePoints = 100;
    this.curveFreqs = new Float32Array(this.numCurvePoints);
    for (let i = 0; i < this.numCurvePoints; i++) {
      this.curveFreqs[i] = 20 * Math.pow(1000, i / (this.numCurvePoints - 1));
    }
    this.totalMag = new Float32Array(this.numCurvePoints);
    this.magResp = new Float32Array(this.numCurvePoints);
    this.phaseResp = new Float32Array(this.numCurvePoints);
    this.curveDirty = true;

    this.canvas = document.getElementById('eq-curve-canvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;

    this.loadSettings();
  }

  loadSettings() {
    try {
      const saved = localStorage.getItem('vibeamp_eq_settings_v3') || localStorage.getItem('vibeamp_eq_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        this.isEnabled = parsed.isEnabled === true;
        this.mode = parsed.mode || '10band';
        this.preampGain = typeof parsed.preampGain === 'number' ? parsed.preampGain : 0;
        if (Array.isArray(parsed.gains) && parsed.gains.length === 10) this.gains = parsed.gains;
        if (Array.isArray(parsed.simpleGains) && parsed.simpleGains.length === 3) this.simpleGains = parsed.simpleGains;
        if (parsed.currentPresetName) this.currentPresetName = parsed.currentPresetName;
        if (parsed.userPresets) Object.assign(this.presets, parsed.userPresets);
      }
    } catch (e) {}
  }

  exportSettings() {
    const userPresets = {};
    for (const k in this.presets) {
      if (!this.defaultPresetKeys.includes(k)) userPresets[k] = this.presets[k];
    }
    return {
      isEnabled: this.isEnabled,
      mode: this.mode,
      preampGain: this.preampGain,
      gains: [...this.gains],
      simpleGains: [...this.simpleGains],
      currentPresetName: this.currentPresetName,
      userPresets
    };
  }

  importSettings(parsed) {
    if (!parsed || typeof parsed !== 'object') return;
    if (typeof parsed.isEnabled === 'boolean') this.isEnabled = parsed.isEnabled;
    if (parsed.mode) this.mode = parsed.mode;
    if (typeof parsed.preampGain === 'number') this.preampGain = parsed.preampGain;
    if (Array.isArray(parsed.gains) && parsed.gains.length === 10) this.gains = [...parsed.gains];
    if (Array.isArray(parsed.simpleGains) && parsed.simpleGains.length === 3) this.simpleGains = [...parsed.simpleGains];
    if (parsed.currentPresetName) this.currentPresetName = parsed.currentPresetName;
    if (parsed.userPresets) Object.assign(this.presets, parsed.userPresets);
    this.applyAllGains();
    this.applyPreamp();
    this.saveSettings();
  }

  saveSettings() {
    try {
      localStorage.setItem('vibeamp_eq_settings_v3', JSON.stringify(this.exportSettings()));
    } catch (e) {}
  }

  attachToAudioEngine(audioEngine = this.audioEngine) {
    this.audioEngine = audioEngine;
    if (!audioEngine || !audioEngine.audioCtx || this.isAttached) return false;
    const ctx = audioEngine.audioCtx;

    this.preampNode = ctx.createGain();
    this.filters = this.frequencies.map((freq, index) => {
      const filter = ctx.createBiquadFilter();
      if (index === 0) filter.type = 'lowshelf';
      else if (index === this.frequencies.length - 1) filter.type = 'highshelf';
      else {
        filter.type = 'peaking';
        filter.Q.value = 1.414;
      }
      filter.frequency.value = freq;
      filter.gain.value = this.isEnabled ? this.gains[index] : 0;
      return filter;
    });

    // Wire preamp -> filter[0] -> ... -> filter[9]
    let prev = this.preampNode;
    for (let i = 0; i < this.filters.length; i++) {
      prev.connect(this.filters[i]);
      prev = this.filters[i];
    }

    const ok = audioEngine.insertEQChain(this.preampNode, prev);
    if (ok) {
      this.isAttached = true;
      this.applyPreamp();
      this.applyAllGains();
      this.resizeCanvas();
    }
    return ok;
  }

  resizeCanvas() {
    if (!this.canvas) this.canvas = document.getElementById('eq-curve-canvas');
    if (!this.canvas) return;
    if (!this.ctx) this.ctx = this.canvas.getContext('2d');
    const rect = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(100, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(60, Math.floor(rect.height * dpr));
    this.curveDirty = true;
  }

  applyPreamp() {
    if (!this.preampNode || !this.audioEngine || !this.audioEngine.audioCtx) return;
    const linear = this.isEnabled ? Math.pow(10, this.preampGain / 20) : 1.0;
    this.preampNode.gain.setTargetAtTime(linear, this.audioEngine.audioCtx.currentTime, 0.015);
    this.curveDirty = true;
  }

  applyAllGains() {
    if (!this.audioEngine || !this.audioEngine.audioCtx) return;
    const now = this.audioEngine.audioCtx.currentTime;
    for (let i = 0; i < this.filters.length; i++) {
      const target = this.isEnabled ? this.gains[i] : 0;
      this.filters[i].gain.setTargetAtTime(target, now, 0.015);
    }
    this.curveDirty = true;
  }

  setBandGain(index, db) {
    if (index < 0 || index >= 10) return;
    db = Math.max(-12, Math.min(12, Number(db) || 0));
    this.gains[index] = db;
    if (this.filters[index] && this.audioEngine && this.audioEngine.audioCtx) {
      this.filters[index].gain.setTargetAtTime(this.isEnabled ? db : 0, this.audioEngine.audioCtx.currentTime, 0.015);
    }
    this.simpleGains[0] = (this.gains[0] + this.gains[1]) / 2;
    this.simpleGains[1] = this.gains[5];
    this.simpleGains[2] = (this.gains[8] + this.gains[9]) / 2;
    this.currentPresetName = 'Custom';
    this.curveDirty = true;
    this.saveSettings();
  }

  setSimpleGain(bandIndex, db) {
    db = Math.max(-12, Math.min(12, Number(db) || 0));
    this.simpleGains[bandIndex] = db;

    if (bandIndex === 0) {
      this.gains[0] = db;
      this.gains[1] = +(db * 0.9).toFixed(1);
      this.gains[2] = +(db * 0.6).toFixed(1);
      this.gains[3] = +(db * 0.3).toFixed(1);
    } else if (bandIndex === 1) {
      this.gains[4] = +(db * 0.7).toFixed(1);
      this.gains[5] = db;
      this.gains[6] = +(db * 0.7).toFixed(1);
    } else if (bandIndex === 2) {
      this.gains[7] = +(db * 0.4).toFixed(1);
      this.gains[8] = +(db * 0.8).toFixed(1);
      this.gains[9] = db;
    }

    this.applyAllGains();
    this.currentPresetName = 'Custom';
    this.saveSettings();
  }

  setPreamp(db) {
    this.preampGain = Math.max(-12, Math.min(12, Number(db) || 0));
    this.applyPreamp();
    this.saveSettings();
  }

  toggleEnabled(forcedState) {
    this.isEnabled = forcedState !== undefined ? !!forcedState : !this.isEnabled;
    this.applyAllGains();
    this.applyPreamp();
    this.saveSettings();
    return this.isEnabled;
  }

  setMode(mode) {
    this.mode = (mode === '3band') ? '3band' : '10band';
    this.saveSettings();
  }

  loadPreset(name) {
    if (!this.presets[name]) return false;
    this.currentPresetName = name;
    this.gains = [...this.presets[name]];
    this.simpleGains[0] = (this.gains[0] + this.gains[1]) / 2;
    this.simpleGains[1] = this.gains[5];
    this.simpleGains[2] = (this.gains[8] + this.gains[9]) / 2;
    this.applyAllGains();
    this.saveSettings();
    return true;
  }

  saveCustomPreset(name) {
    if (!name || !name.trim()) return false;
    const clean = name.trim().slice(0, 28);
    this.presets[clean] = [...this.gains];
    this.currentPresetName = clean;
    this.saveSettings();
    return true;
  }

  resetFlat() {
    this.loadPreset('Flat');
    this.setPreamp(0);
  }

  recomputeCurve() {
    this.totalMag.fill(1.0);
    if (this.filters.length > 0 && this.isEnabled) {
      for (let f = 0; f < this.filters.length; f++) {
        try {
          this.filters[f].getFrequencyResponse(this.curveFreqs, this.magResp, this.phaseResp);
          for (let i = 0; i < this.numCurvePoints; i++) {
            this.totalMag[i] *= this.magResp[i];
          }
        } catch (e) {}
      }
    }
    this.curveDirty = false;
  }

  renderCurve(audioData) {
    if (!this.canvas) this.canvas = document.getElementById('eq-curve-canvas');
    if (!this.canvas) return;
    if (!this.ctx) this.ctx = this.canvas.getContext('2d');
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w <= 0 || h <= 0) return;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);

    // Subtle dB Grid
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const dbSteps = [12, 6, -6, -12];
    for (let s = 0; s < dbSteps.length; s++) {
      const y = ((12 - dbSteps[s]) / 24) * h;
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // 0dB center line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.5);
    ctx.lineTo(w, h * 0.5);
    ctx.stroke();

    // Ghosted live FFT spectrum behind curve
    if (audioData && audioData.freqData && !audioData.isSilent) {
      const freqData = audioData.freqData;
      const numBars = 40;
      const barW = w / numBars;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      for (let i = 0; i < numBars; i++) {
        const bin = Math.min(freqData.length - 1, Math.floor(Math.pow(freqData.length, i / numBars)));
        const val = freqData[bin] / 255;
        const barH = val * h * 0.78;
        ctx.fillRect(i * barW, h - barH, Math.max(1, barW - 2), barH);
      }
    }

    if (!this.isEnabled) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.font = `600 ${Math.round(11 * (window.devicePixelRatio || 1))}px -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EQ BYPASSED • BIT-PERFECT SIGNAL PATH', w * 0.5, h * 0.5 - 10);
      return;
    }

    if (this.curveDirty) this.recomputeCurve();

    const palette = this.ultraBlur ? this.ultraBlur.currentPalette : null;
    const v = palette ? palette.vibrant : { r: 255, g: 170, b: 0 };
    const p = palette ? palette.primary : { r: 255, g: 94, b: 58 };
    const vr = Math.round(v.r), vg = Math.round(v.g), vb = Math.round(v.b);
    const pr = Math.round(p.r), pg = Math.round(p.g), pb = Math.round(p.b);
    const preampLinear = Math.pow(10, this.preampGain / 20);

    // Build path once
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let i = 0; i < this.numCurvePoints; i++) {
      const totalDb = 20 * Math.log10(Math.max(0.0001, this.totalMag[i] * preampLinear));
      const clampedDb = Math.max(-13.5, Math.min(13.5, totalDb));
      const x = (i / (this.numCurvePoints - 1)) * w;
      const y = ((12 - clampedDb) / 24) * h;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, `rgba(${vr}, ${vg}, ${vb}, 0.25)`);
    grad.addColorStop(1, `rgba(${pr}, ${pg}, ${pb}, 0.0)`);
    ctx.fillStyle = grad;
    ctx.fill();

    // 2-Pass Additive Neon Spline (Zero shadowBlur cost!)
    const drawSpline = () => {
      ctx.beginPath();
      for (let i = 0; i < this.numCurvePoints; i++) {
        const totalDb = 20 * Math.log10(Math.max(0.0001, this.totalMag[i] * preampLinear));
        const clampedDb = Math.max(-13.5, Math.min(13.5, totalDb));
        const x = (i / (this.numCurvePoints - 1)) * w;
        const y = ((12 - clampedDb) / 24) * h;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };

    ctx.strokeStyle = `rgba(${vr}, ${vg}, ${vb}, 0.30)`;
    ctx.lineWidth = 6;
    drawSpline();

    ctx.strokeStyle = `rgb(${vr}, ${vg}, ${vb})`;
    ctx.lineWidth = 2.2;
    drawSpline();
  }
}

window.EqualizerEngine = EqualizerEngine;
