/**
 * VibeAmp v3.0 • Hyper-Optimized 24-Band LED Spectrum Analyzer
 * - Fixed v2.1 bug where bars 2-24 rendered solid white instead of palette gradient!
 * - Precomputed logarithmic bin LUT (zero Math.pow per frame)
 * - Batched LED segment mask (16 calls instead of 384)
 * - Pre-rendered peak-cap glow sprite (eliminates 24x shadowBlur per frame)
 * - Full delta-time normalized rise/fall & peak gravity for 60Hz-240Hz displays
 */
class SpectrumAnalyzer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;

    this.numBands = 24;
    this.bands = new Float32Array(this.numBands);
    this.peakCaps = new Float32Array(this.numBands);
    this.peakVelocities = new Float32Array(this.numBands);
    this.smoothedHeights = new Float32Array(this.numBands);

    // Precomputed log bin ranges for 1024-bin FFT
    this.binStart = new Uint16Array(this.numBands);
    this.binEnd = new Uint16Array(this.numBands);
    this.hfBoost = new Float32Array(this.numBands);
    this.precomputeBins(1024);

    this.gravity = 0.008;
    this.idleTime = 0;
    this.lastFrameTime = performance.now();

    // Cached peak glow sprite
    this.peakSprite = null;
    this.lastPeakColorKey = '';
  }

  precomputeBins(maxIndex) {
    for (let i = 0; i < this.numBands; i++) {
      const logMin = Math.floor(Math.pow(maxIndex, i / this.numBands));
      const logMax = Math.floor(Math.pow(maxIndex, (i + 1) / this.numBands));
      const start = Math.max(1, logMin);
      const end = Math.min(maxIndex, Math.max(start + 1, logMax));
      this.binStart[i] = start;
      this.binEnd[i] = end;
      this.hfBoost[i] = 1 + (i / this.numBands) * 0.8;
    }
  }

  ensurePeakSprite(r, g, b) {
    const key = `${r >> 2},${g >> 2},${b >> 2}`;
    if (this.lastPeakColorKey === key && this.peakSprite) return;
    this.lastPeakColorKey = key;
    const c = document.createElement('canvas');
    c.width = 24;
    c.height = 16;
    const gctx = c.getContext('2d');
    const grad = gctx.createRadialGradient(12, 8, 1, 12, 8, 11);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.35, `rgba(${r},${g},${b},0.65)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 24, 16);
    this.peakSprite = c;
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(10, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(10, Math.floor(rect.height * dpr));
  }

  render(audioData, palette, now = performance.now()) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === 0 || h === 0) return;

    const dt = Math.min(0.06, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    const dtScale = dt * 60;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);

    const freqData = audioData ? audioData.freqData : null;
    const isSilent = !audioData || audioData.isSilent;
    const bands = this.bands;

    if (!isSilent && freqData) {
      for (let i = 0; i < this.numBands; i++) {
        const start = this.binStart[i];
        const end = this.binEnd[i];
        let sum = 0;
        for (let j = start; j < end; j++) sum += freqData[j];
        const avg = sum / (end - start);
        bands[i] = Math.min(1.0, (avg / 255) * this.hfBoost[i]);
      }
    } else {
      this.idleTime += 0.03 * dtScale;
      for (let i = 0; i < this.numBands; i++) {
        const wave = Math.sin(this.idleTime + i * 0.35) * 0.15 + 0.18;
        bands[i] = Math.max(0.04, wave);
      }
    }

    const paddingX = w * 0.05;
    const availableWidth = w - paddingX * 2;
    const bandWidth = availableWidth / this.numBands;
    const barWidth = Math.max(3, bandWidth * 0.72);
    const gap = (availableWidth - barWidth * this.numBands) / (this.numBands - 1);
    const maxHeight = h * 0.78;
    const bottomY = h * 0.90;

    const p = palette ? palette.primary : { r: 0, g: 230, b: 118 };
    const v = palette ? palette.vibrant : { r: 255, g: 214, b: 0 };
    const s = palette ? palette.secondary : { r: 255, g: 23, b: 68 };
    const pr = Math.round(p.r), pg = Math.round(p.g), pb = Math.round(p.b);
    const vr = Math.round(v.r), vg = Math.round(v.g), vb = Math.round(v.b);
    const sr = Math.round(s.r), sg = Math.round(s.g), sb = Math.round(s.b);

    this.ensurePeakSprite(vr, vg, vb);

    const grad = ctx.createLinearGradient(0, bottomY, 0, bottomY - maxHeight);
    grad.addColorStop(0.0, `rgba(${pr}, ${pg}, ${pb}, 0.88)`);
    grad.addColorStop(0.62, `rgba(${vr}, ${vg}, ${vb}, 0.94)`);
    grad.addColorStop(1.0, `rgba(${sr}, ${sg}, ${sb}, 1.0)`);

    const riseAlpha = Math.min(1, 0.55 * dtScale);
    const fallAlpha = Math.min(1, 0.12 * dtScale);
    const radius = Math.min(barWidth * 0.5, 4);

    // Pass 1: Draw ALL 24 gradient bars in a single fillStyle pass (fixes v2.1 white-bar bug!)
    ctx.fillStyle = grad;
    ctx.beginPath();
    for (let i = 0; i < this.numBands; i++) {
      const targetHeight = bands[i] * maxHeight;
      if (targetHeight > this.smoothedHeights[i]) {
        this.smoothedHeights[i] += (targetHeight - this.smoothedHeights[i]) * riseAlpha;
      } else {
        this.smoothedHeights[i] += (targetHeight - this.smoothedHeights[i]) * fallAlpha;
      }

      const barHeight = Math.max(4, this.smoothedHeights[i]);
      const x = paddingX + i * (barWidth + gap);
      const y = bottomY - barHeight;

      if (barHeight >= this.peakCaps[i]) {
        this.peakCaps[i] = barHeight;
        this.peakVelocities[i] = 0;
      } else {
        this.peakVelocities[i] += this.gravity * h * 0.025 * dtScale;
        this.peakCaps[i] = Math.max(0, this.peakCaps[i] - this.peakVelocities[i] * dtScale);
      }

      ctx.roundRect(x, y, barWidth, barHeight, [radius, radius, 1, 1]);
    }
    ctx.fill();

    // Pass 2: Hardware LED Segment Cutouts (16 global horizontal slits instead of 384 rects!)
    const numSegments = 16;
    const segmentHeight = maxHeight / numSegments;
    ctx.fillStyle = 'rgba(7, 7, 11, 0.52)';
    for (let sIdx = 1; sIdx < numSegments; sIdx++) {
      const segY = bottomY - sIdx * segmentHeight;
      ctx.fillRect(paddingX, segY, availableWidth, 1.8);
    }

    // Pass 3: Glowing Peak Caps (Pre-rendered sprite halo + crisp white cap, zero shadowBlur!)
    for (let i = 0; i < this.numBands; i++) {
      const x = paddingX + i * (barWidth + gap);
      const peakY = bottomY - this.peakCaps[i] - 2.5;
      if (this.peakSprite) {
        ctx.drawImage(this.peakSprite, x - 4, peakY - 5, barWidth + 8, 13);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, peakY, barWidth, 2.5);
    }

    // Baseline reflection line
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(paddingX, bottomY + 1, availableWidth, 1);
  }
}

window.SpectrumAnalyzer = SpectrumAnalyzer;
