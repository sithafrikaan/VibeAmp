/**
 * VibeAmp v3.0 • Hyper-Optimized Gravitational Particle Vortex Visualizer
 * - Integer-quantized RGB sprite cache keys (fixes v2.1 per-frame offscreen canvas leak!)
 * - Active-only mouse tracking with cached bounding rect (zero layout reads during mousemove!)
 */
class ParticleVortexVisualizer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;

    this.numParticles = 240;
    this.particles = [];
    this.mouseX = -9999;
    this.mouseY = -9999;
    this.isActive = false;
    this.cachedRect = null;
    this.lastTime = performance.now();
    this.baseAngle = 0;

    this.spriteVibrant = null;
    this.spritePrimary = null;
    this.lastPaletteKey = '';

    this.initParticles();
    this.initMouseListener();
  }

  setActive(flag) {
    this.isActive = !!flag;
    if (this.isActive && this.canvas) {
      this.cachedRect = this.canvas.getBoundingClientRect();
    } else {
      this.mouseX = -9999;
      this.mouseY = -9999;
    }
  }

  initParticles() {
    this.particles = [];
    for (let i = 0; i < this.numParticles; i++) {
      this.particles.push({
        radius: 30 + Math.random() * 220,
        baseRadius: 30 + Math.random() * 220,
        angle: Math.random() * Math.PI * 2,
        speed: (0.008 + Math.random() * 0.02) * (Math.random() > 0.5 ? 1 : -1),
        size: 1.5 + Math.random() * 3.0,
        alpha: 0.3 + Math.random() * 0.7,
        freqBin: Math.floor(Math.random() * 40)
      });
    }
  }

  createGlowSprite(r, g, b) {
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const center = size / 2;
    const grad = ctx.createRadialGradient(center, center, 1, center, center, center);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
    grad.addColorStop(0.3, `rgba(${r}, ${g}, ${b}, 0.75)`);
    grad.addColorStop(0.7, `rgba(${r}, ${g}, ${b}, 0.25)`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    return canvas;
  }

  updateGlowSprites(primary, vibrant) {
    // Quantize to step-4 integers so smooth float lerping does NOT reallocate canvases every frame!
    const pr = Math.round(primary.r) & ~3;
    const pg = Math.round(primary.g) & ~3;
    const pb = Math.round(primary.b) & ~3;
    const vr = Math.round(vibrant.r) & ~3;
    const vg = Math.round(vibrant.g) & ~3;
    const vb = Math.round(vibrant.b) & ~3;

    const key = `${pr},${pg},${pb}_${vr},${vg},${vb}`;
    if (this.lastPaletteKey !== key) {
      this.lastPaletteKey = key;
      this.spritePrimary = this.createGlowSprite(pr, pg, pb);
      this.spriteVibrant = this.createGlowSprite(vr, vg, vb);
    }
  }

  initMouseListener() {
    if (!this.canvas) return;
    window.addEventListener('mousemove', (e) => {
      if (!this.isActive || !this.cachedRect) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.mouseX = (e.clientX - this.cachedRect.left) * dpr;
      this.mouseY = (e.clientY - this.cachedRect.top) * dpr;
    }, { passive: true });

    window.addEventListener('mouseleave', () => {
      this.mouseX = -9999;
      this.mouseY = -9999;
    });
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    this.cachedRect = rect;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(10, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(10, Math.floor(rect.height * dpr));
  }

  render(audioData, palette, now = performance.now()) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === 0 || h === 0) return;

    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const dtScale = dt * 60;

    const ctx = this.ctx;
    const centerX = w * 0.5;
    const centerY = h * 0.5;
    const bass = audioData ? audioData.bassEnergy || 0 : 0;
    const freqData = audioData ? audioData.freqData : null;

    ctx.fillStyle = 'rgba(5, 5, 9, 0.18)';
    ctx.fillRect(0, 0, w, h);

    const primary = palette && palette.primary ? palette.primary : { r: 255, g: 94, b: 58 };
    const vibrant = palette && palette.vibrant ? palette.vibrant : { r: 5, g: 217, b: 232 };
    this.updateGlowSprites(primary, vibrant);

    this.baseAngle += (0.005 + bass * 0.02) * dtScale;

    const vr = Math.round(vibrant.r), vg = Math.round(vibrant.g), vb = Math.round(vibrant.b);
    const pr = Math.round(primary.r), pg = Math.round(primary.g), pb = Math.round(primary.b);
    const coreRadius = (20 + bass * 35) * (w / 600);
    const grad = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, coreRadius * 2);
    grad.addColorStop(0, `rgba(${vr}, ${vg}, ${vb}, ${(0.4 + bass * 0.4).toFixed(2)})`);
    grad.addColorStop(0.5, `rgba(${pr}, ${pg}, ${pb}, 0.15)`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(centerX, centerY, coreRadius * 2, 0, Math.PI * 2);
    ctx.fill();

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const maxDist = 180 * dpr;
    const maxDistSq = maxDist * maxDist;
    const scaleFactor = w / 500;
    const hasMouse = this.mouseX > 0 && this.mouseY > 0;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const energy = freqData && freqData[p.freqBin] ? freqData[p.freqBin] / 255 : bass;
      p.angle += (p.speed + (p.speed > 0 ? energy * 0.03 : -energy * 0.03)) * dtScale;

      const dynamicRadius = p.baseRadius * (1 + bass * 0.4 + energy * 0.3) * scaleFactor;
      let px = centerX + Math.cos(p.angle) * dynamicRadius;
      let py = centerY + Math.sin(p.angle) * (dynamicRadius * 0.65);

      if (hasMouse) {
        const dx = this.mouseX - px;
        const dy = this.mouseY - py;
        const distSq = dx * dx + dy * dy;
        if (distSq < maxDistSq && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / maxDist) * 35;
          px += (dx / dist) * force;
          py += (dy / dist) * force;
        }
      }

      const pSize = Math.max(2, p.size * (1 + energy * 1.3));
      const pAlpha = Math.min(1, p.alpha * (0.6 + energy * 0.8));
      const sprite = (i & 1) === 0 ? this.spriteVibrant : this.spritePrimary;

      if (sprite) {
        ctx.globalAlpha = pAlpha;
        const drawRadius = pSize * 2.2;
        ctx.drawImage(sprite, px - drawRadius, py - drawRadius, drawRadius * 2, drawRadius * 2);
      }
    }

    ctx.globalAlpha = 1.0;
  }
}

window.ParticleVortexVisualizer = ParticleVortexVisualizer;
