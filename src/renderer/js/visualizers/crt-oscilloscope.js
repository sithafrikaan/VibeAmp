/**
 * Phosphor CRT Vector Oscilloscope
 * Features vector glow bloom, phosphor persistence decay, and oscilloscope grid reticle
 */
class CRTOscilloscope {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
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

    // Phosphor persistence decay (fade previous frame slightly)
    this.ctx.fillStyle = 'rgba(7, 7, 11, 0.22)';
    this.ctx.fillRect(0, 0, w, h);

    // Draw CRT Grid Reticle
    this.drawGrid(w, h);

    const timeData = audioData ? audioData.timeData : null;
    const isSilent = !audioData || audioData.isSilent;

    const accent = palette ? palette.vibrant : { r: 5, g: 217, b: 232 };
    const strokeColor = `rgb(${accent.r}, ${accent.g}, ${accent.b})`;

    this.ctx.save();
    this.ctx.lineWidth = 2.2;
    this.ctx.strokeStyle = strokeColor;
    this.ctx.shadowColor = `rgba(${accent.r}, ${accent.g}, ${accent.b}, 0.8)`;
    this.ctx.shadowBlur = 10;
    this.ctx.beginPath();

    const centerY = h / 2;

    if (!isSilent && timeData) {
      const sliceWidth = w / (timeData.length - 1);
      for (let i = 0; i < timeData.length; i++) {
        const v = (timeData[i] - 128) / 128; // -1.0 to 1.0
        const y = centerY + v * (h * 0.42);
        const x = i * sliceWidth;

        if (i === 0) {
          this.ctx.moveTo(x, y);
        } else {
          this.ctx.lineTo(x, y);
        }
      }
    } else {
      // Idle Lissajous harmonic sine wave
      this.idleTime += 0.025;
      const numPoints = 180;
      const sliceWidth = w / numPoints;
      for (let i = 0; i <= numPoints; i++) {
        const x = i * sliceWidth;
        const norm = (i / numPoints) * Math.PI * 4;
        const y = centerY + Math.sin(norm + this.idleTime) * Math.cos(norm * 0.5 - this.idleTime * 0.6) * (h * 0.25);
        if (i === 0) {
          this.ctx.moveTo(x, y);
        } else {
          this.ctx.lineTo(x, y);
        }
      }
    }

    this.ctx.stroke();

    // Secondary bright core line
    this.ctx.lineWidth = 1.0;
    this.ctx.strokeStyle = '#ffffff';
    this.ctx.shadowBlur = 4;
    this.ctx.stroke();

    this.ctx.restore();
  }

  drawGrid(w, h) {
    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    this.ctx.lineWidth = 1;

    // Horizontal center and divisions
    const numDivsY = 6;
    for (let i = 1; i < numDivsY; i++) {
      const y = (h / numDivsY) * i;
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(w, y);
      this.ctx.stroke();
    }

    // Vertical divisions
    const numDivsX = 8;
    for (let j = 1; j < numDivsX; j++) {
      const x = (w / numDivsX) * j;
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, h);
      this.ctx.stroke();
    }

    // Center Crosshair ticks
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    this.ctx.beginPath();
    this.ctx.moveTo(0, h / 2);
    this.ctx.lineTo(w, h / 2);
    this.ctx.moveTo(w / 2, 0);
    this.ctx.lineTo(w / 2, h);
    this.ctx.stroke();

    this.ctx.restore();
  }
}

window.CRTOscilloscope = CRTOscilloscope;
