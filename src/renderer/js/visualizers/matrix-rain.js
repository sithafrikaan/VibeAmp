/**
 * VibeAmp v3.0 • Hyper-Optimized Matrix Digital Rain Visualizer
 * - Renders ONLY on stepped rain ticks (eliminates 85% redundant 144Hz-240Hz fillText redraws!)
 * - Pre-rendered Katakana glyph atlas sprite sheet (fast GPU drawImage blitting instead of CPU fillText!)
 */
class MatrixRainVisualizer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;

    this.fontSize = 15;
    this.cellSize = 20;
    this.columns = [];
    this.characters = 'ｦｱｳｴｵｶｷｹｺｻｼｽｾｿﾀﾂﾃﾅﾆﾇﾈﾊﾋﾎﾏﾐﾑﾒﾓﾔﾕﾗﾘﾜ1234567890ABCDEFXYZ+-*/=<>#@';
    this.lastStepTime = performance.now();
    this.stepInterval = 52;

    // Pre-rendered glyph atlases (white leader row + palette tinted row)
    this.atlasCanvas = null;
    this.lastAtlasColorKey = '';
  }

  ensureAtlas(r, g, b) {
    const qr = r & ~7, qg = g & ~7, qb = b & ~7;
    const key = `${qr},${qg},${qb}`;
    if (this.lastAtlasColorKey === key && this.atlasCanvas) return;
    this.lastAtlasColorKey = key;

    const count = this.characters.length;
    const cell = this.cellSize;
    if (!this.atlasCanvas) {
      this.atlasCanvas = document.createElement('canvas');
      this.atlasCanvas.width = count * cell;
      this.atlasCanvas.height = cell * 2;
    }
    const actx = this.atlasCanvas.getContext('2d');
    actx.clearRect(0, 0, this.atlasCanvas.width, this.atlasCanvas.height);
    actx.font = `bold ${this.fontSize}px monospace`;
    actx.textAlign = 'center';
    actx.textBaseline = 'middle';

    // Row 0: Bright white leader glyphs
    actx.fillStyle = '#ffffff';
    for (let i = 0; i < count; i++) {
      actx.fillText(this.characters[i], i * cell + cell * 0.5, cell * 0.5);
    }

    // Row 1: Primary palette-colored trail glyphs
    actx.fillStyle = `rgb(${qr}, ${qg}, ${qb})`;
    for (let i = 0; i < count; i++) {
      actx.fillText(this.characters[i], i * cell + cell * 0.5, cell * 1.5);
    }
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(10, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(10, Math.floor(rect.height * dpr));

    const numCols = Math.max(1, Math.floor(this.canvas.width / this.fontSize));
    const newCols = [];
    const charLen = this.characters.length;

    for (let i = 0; i < numCols; i++) {
      if (this.columns[i]) {
        newCols[i] = this.columns[i];
      } else {
        newCols[i] = {
          y: Math.floor(Math.random() * -35),
          speed: 0.8 + Math.random() * 0.6,
          charIdx: Math.floor(Math.random() * charLen)
        };
      }
    }
    this.columns = newCols;
    this.lastStepTime = 0; // force immediate draw after resize
  }

  render(audioData, palette, now = performance.now()) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === 0 || h === 0) return;

    if (this.columns.length === 0) this.resize();

    const bass = audioData ? audioData.bassEnergy || 0 : 0;
    const dynamicInterval = Math.max(26, this.stepInterval - bass * 26);

    // Step-only rendering: zero redundant high-refresh CPU work between rain ticks!
    if (this.lastStepTime && (now - this.lastStepTime) < dynamicInterval) {
      return;
    }
    this.lastStepTime = now;

    const primary = palette && palette.primary ? palette.primary : { r: 0, g: 255, b: 128 };
    this.ensureAtlas(Math.round(primary.r), Math.round(primary.g), Math.round(primary.b));

    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(5, 5, 8, 0.22)';
    ctx.fillRect(0, 0, w, h);

    const atlas = this.atlasCanvas;
    const cell = this.cellSize;
    const charLen = this.characters.length;
    const numCols = this.columns.length;
    const fs = this.fontSize;

    for (let i = 0; i < numCols; i++) {
      const col = this.columns[i];
      if (!col) continue;

      col.y += col.speed;
      col.charIdx = Math.floor(Math.random() * charLen);

      if (col.y * fs > h && Math.random() > 0.94) {
        col.y = Math.floor(Math.random() * -10);
        col.speed = 0.8 + Math.random() * 0.7;
      }

      const x = i * fs - 2;
      const y = col.y * fs - fs;
      if (y < -fs || y > h + fs * 2) continue;

      // Blit white leader glyph
      ctx.globalAlpha = 1.0;
      ctx.drawImage(atlas, col.charIdx * cell, 0, cell, cell, x, y, cell, cell);

      // Blit faded trail glyphs (ultra-fast sprite blitting)
      const trailLength = 7;
      for (let t = 1; t <= trailLength; t++) {
        const trailY = y - (t * fs);
        if (trailY > -cell) {
          ctx.globalAlpha = (1 - (t / trailLength)) * 0.68;
          const tIdx = (col.charIdx + t * 7) % charLen;
          ctx.drawImage(atlas, tIdx * cell, cell, cell, cell, x, trailY, cell, cell);
        }
      }
    }
    ctx.globalAlpha = 1.0;
  }
}

window.MatrixRainVisualizer = MatrixRainVisualizer;
