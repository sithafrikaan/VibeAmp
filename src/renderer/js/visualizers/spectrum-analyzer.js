/**
 * Modern Winamp & Plexamp-styled 16/32-Band LED Spectrum Analyzer
 * Features logarithmic frequency bin grouping, rounded pill blocks, and gravity-decay peak caps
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
    
    this.gravity = 0.008;
    this.idleTime = 0;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.floor(rect.width * dpr);
    this.canvas.height = Math.floor(rect.height * dpr);
  }

  render(audioData, palette) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    this.ctx.clearRect(0, 0, w, h);

    const freqData = audioData ? audioData.freqData : null;
    const isSilent = !audioData || audioData.isSilent;

    // Logarithmic frequency bands mapping (reusing static buffer)
    const bands = this.bands;
    if (!isSilent && freqData) {
      const maxIndex = freqData.length;
      for (let i = 0; i < this.numBands; i++) {
        // Logarithmic distribution from 20Hz to 18kHz
        const logMin = Math.floor(Math.pow(maxIndex, i / this.numBands));
        const logMax = Math.floor(Math.pow(maxIndex, (i + 1) / this.numBands));
        const start = Math.max(1, logMin);
        const end = Math.min(maxIndex, Math.max(start + 1, logMax));

        let sum = 0;
        for (let j = start; j < end; j++) {
          sum += freqData[j];
        }
        const avg = sum / (end - start);
        // Normalize with slight high-frequency boost for aesthetic balance
        const hfBoost = 1 + (i / this.numBands) * 0.8;
        bands[i] = Math.min(1.0, (avg / 255) * hfBoost);
      }
    } else {
      // Idle breathing ambient pattern
      this.idleTime += 0.03;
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

    // Hoist gradient creation outside the loop (created once per frame)
    const grad = this.ctx.createLinearGradient(0, bottomY, 0, bottomY - maxHeight);
    const p = palette ? palette.primary : { r: 0, g: 230, b: 118 };
    const v = palette ? palette.vibrant : { r: 255, g: 214, b: 0 };
    const s = palette ? palette.secondary : { r: 255, g: 23, b: 68 };

    grad.addColorStop(0, `rgba(${p.r}, ${p.g}, ${p.b}, 0.85)`);
    grad.addColorStop(0.65, `rgba(${v.r}, ${v.g}, ${v.v || v.b}, 0.90)`);
    grad.addColorStop(1.0, `rgba(${s.r}, ${s.g}, ${s.b}, 1.0)`);
    this.ctx.fillStyle = grad;

    for (let i = 0; i < this.numBands; i++) {
      // Smooth bar rise and fall
      const targetHeight = bands[i] * maxHeight;
      if (targetHeight > this.smoothedHeights[i]) {
        this.smoothedHeights[i] = this.smoothedHeights[i] * 0.4 + targetHeight * 0.6;
      } else {
        this.smoothedHeights[i] = this.smoothedHeights[i] * 0.88 + targetHeight * 0.12;
      }

      const barHeight = Math.max(4, this.smoothedHeights[i]);
      const x = paddingX + i * (barWidth + gap);
      const y = bottomY - barHeight;

      // Peak cap gravity physics
      if (barHeight >= this.peakCaps[i]) {
        this.peakCaps[i] = barHeight;
        this.peakVelocities[i] = 0;
      } else {
        this.peakVelocities[i] += this.gravity * h;
        this.peakCaps[i] = Math.max(0, this.peakCaps[i] - this.peakVelocities[i]);
      }

      // Draw Main Bar
      this.ctx.beginPath();
      const radius = Math.min(barWidth / 2, 4);
      this.ctx.roundRect(x, y, barWidth, barHeight, [radius, radius, 1, 1]);
      this.ctx.fill();

      // Draw Subtle Segment Lines (Hardware LED effect)
      const numSegments = 16;
      const segmentHeight = maxHeight / numSegments;
      this.ctx.fillStyle = 'rgba(7, 7, 11, 0.45)';
      for (let sIdx = 1; sIdx < numSegments; sIdx++) {
        const segY = bottomY - sIdx * segmentHeight;
        if (segY > y && segY < bottomY) {
          this.ctx.fillRect(x, segY, barWidth, 1.5);
        }
      }

      // Draw Peak Cap Floating Indicator
      const peakY = bottomY - this.peakCaps[i] - 2;
      this.ctx.fillStyle = '#ffffff';
      this.ctx.shadowColor = `rgba(${v.r}, ${v.g}, ${v.b}, 0.8)`;
      this.ctx.shadowBlur = 6;
      this.ctx.beginPath();
      this.ctx.roundRect(x, peakY, barWidth, 2.5, [1, 1, 1, 1]);
      this.ctx.fill();
      this.ctx.shadowBlur = 0; // reset
    }

    // Baseline reflection / glow line
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    this.ctx.fillRect(paddingX, bottomY + 1, availableWidth, 1);
  }
}

window.SpectrumAnalyzer = SpectrumAnalyzer;
