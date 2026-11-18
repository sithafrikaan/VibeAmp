/**
 * VibeAmp • Matrix Digital Rain Visualizer
 * Fully responsive across window resizes, stepped update rate,
 * authentic Japanese Katakana glyphs, and audio pulse reactivity.
 */
class MatrixRainVisualizer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;

    this.fontSize = 15;
    this.columns = [];
    this.characters = 'ｦｱｳｴｵｶｷｹｺｻｼｽｾｿﾀﾂﾃﾅﾆﾇﾈﾊﾋﾎﾏﾐﾑﾒﾓﾔﾕﾗﾘﾜ1234567890ABCDEFXYZ+-*/=<>#@';
    this.lastStepTime = performance.now();
    this.stepInterval = 55; // ~18fps authentic movie rain speed
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(10, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(10, Math.floor(rect.height * dpr));

    const numCols = Math.max(1, Math.floor(this.canvas.width / this.fontSize));
    const newCols = [];

    for (let i = 0; i < numCols; i++) {
      if (this.columns[i]) {
        newCols[i] = this.columns[i];
      } else {
        newCols[i] = {
          y: Math.floor(Math.random() * -35),
          speed: 0.8 + Math.random() * 0.6,
          char: this.characters.charAt(Math.floor(Math.random() * this.characters.length))
        };
      }
    }
    this.columns = newCols;
  }

  render(audioData, palette, now = performance.now()) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === 0 || h === 0) return;

    if (this.columns.length === 0) {
      this.resize();
    }

    const bass = audioData ? audioData.bassEnergy || 0 : 0;
    const freqData = audioData ? audioData.freqData : null;

    // Time-based stepped update to ensure silky-smooth film rain speed on 180Hz displays
    const timeSinceStep = now - this.lastStepTime;
    const dynamicInterval = Math.max(28, this.stepInterval - bass * 25);
    const shouldStep = timeSinceStep >= dynamicInterval;

    if (shouldStep) {
      this.lastStepTime = now;
    }

    // Semi-transparent background creates phosphor decay trails
    this.ctx.fillStyle = 'rgba(5, 5, 8, 0.14)';
    this.ctx.fillRect(0, 0, w, h);

    const primary = palette && palette.primary ? palette.primary : { r: 0, g: 255, b: 128 };
    const vibrant = palette && palette.vibrant ? palette.vibrant : { r: 210, g: 255, b: 230 };

    this.ctx.font = `bold ${this.fontSize}px monospace`;

    const primaryRgb = `${primary.r}, ${primary.g}, ${primary.b}`;
    const vibrantRgb = `rgb(${vibrant.r}, ${vibrant.g}, ${vibrant.b})`;

    const numCols = this.columns.length;
    for (let i = 0; i < numCols; i++) {
      const col = this.columns[i];
      if (!col) continue;

      const x = i * this.fontSize;

      if (shouldStep) {
        col.y += col.speed;
        col.char = this.characters.charAt(Math.floor(Math.random() * this.characters.length));

        if (col.y * this.fontSize > h && Math.random() > 0.94) {
          col.y = Math.floor(Math.random() * -10);
          col.speed = 0.8 + Math.random() * 0.7;
        }
      }

      const y = col.y * this.fontSize;
      if (y < 0 || y > h + this.fontSize * 2) continue;

      // Draw glowing leader glyph (crisp bright core without CPU shadowBlur)
      this.ctx.fillStyle = '#ffffff';
      this.ctx.fillText(col.char, x, y);

      // Tail characters with gentle tint
      const trailLength = 8;
      for (let t = 1; t <= trailLength; t++) {
        const trailY = y - (t * this.fontSize);
        if (trailY > 0) {
          const alpha = ((1 - (t / trailLength)) * 0.65).toFixed(2);
          this.ctx.fillStyle = `rgba(${primaryRgb}, ${alpha})`;
          const trailChar = this.characters.charAt((col.char.charCodeAt(0) + t * 7) % this.characters.length);
          this.ctx.fillText(trailChar, x, trailY);
        }
      }
    }
  }
}

window.MatrixRainVisualizer = MatrixRainVisualizer;
