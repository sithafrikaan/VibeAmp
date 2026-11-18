/**
 * VibeAmp v3.0 • UltraBlur™ Hyper-Efficient Ambient Canvas Lighting Engine
 * - Renders soft multi-stop radial orbs onto a compact 128x128 surface stretched via
 *   hardware bilinear filtering (eliminates the massive fullscreen CSS blur(55px) pass
 *   while looking identically lush and even smoother with zero color banding!)
 * - Capped at 30 FPS ambient drift (imperceptible for slow ambient orbs; saves 4-8x GPU on 144-240Hz)
 * - Throttled CSS variable updates + optional Local LAN Smart Lighting color streaming.
 */
class UltraBlurEngine {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas ? this.canvas.getContext('2d', { alpha: false }) : null;

    this.themeMode = 'auto';
    this.intensity = 0.85;
    this.driftSpeed = 0.25;
    this.lightsEnabled = false;

    this.customColors = {
      primary: { r: 255, g: 42, b: 109 },
      secondary: { r: 5, g: 217, b: 232 },
      vibrant: { r: 255, g: 170, b: 0 }
    };

    this.currentPalette = {
      primary: { r: 255, g: 94, b: 58 },
      secondary: { r: 255, g: 42, b: 109 },
      tertiary: { r: 5, g: 217, b: 232 },
      vibrant: { r: 255, g: 170, b: 0 },
      glow: 'rgba(255, 94, 58, 0.35)'
    };

    this.targetPalette = {
      primary: { ...this.currentPalette.primary },
      secondary: { ...this.currentPalette.secondary },
      tertiary: { ...this.currentPalette.tertiary },
      vibrant: { ...this.currentPalette.vibrant },
      glow: this.currentPalette.glow
    };

    this.orbs = [
      { x: 0.2, y: 0.2, vx: 0.0006, vy: 0.0004, r: 0.72, colorKey: 'primary' },
      { x: 0.8, y: 0.3, vx: -0.0004, vy: 0.0008, r: 0.82, colorKey: 'secondary' },
      { x: 0.3, y: 0.8, vx: 0.0007, vy: -0.0005, r: 0.78, colorKey: 'tertiary' },
      { x: 0.7, y: 0.7, vx: -0.0005, vy: -0.0004, r: 0.86, colorKey: 'vibrant' }
    ];

    this.lastFrameTime = performance.now();
    this.lastDrawTime = 0;
    this.drawIntervalMs = 33; // ~30 FPS ambient canvas cadence
    this.bpmPulse = 0;
    this.lastCssUpdate = 0;
    this.lastLightsPush = 0;
    this.cachedPrimaryRgb = '';
    this.cachedVibrantRgb = '';

    // Offscreen 32x32 reusable color extractor canvas (zero DOM allocation per track)
    this.sampleCanvas = document.createElement('canvas');
    this.sampleCanvas.width = 32;
    this.sampleCanvas.height = 32;
    this.sampleCtx = this.sampleCanvas.getContext('2d', { willReadFrequently: true });

    this.resize();
  }

  static hexToRgb(hex) {
    if (!hex) return { r: 255, g: 94, b: 58 };
    hex = hex.replace('#', '');
    if (hex.length === 3) {
      hex = hex.split('').map(c => c + c).join('');
    }
    const num = parseInt(hex, 16);
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  resize() {
    if (!this.canvas) return;
    // Compact aspect-matched low-res buffer (max 144px) for buttery bilinear ambient diffusion
    const rect = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const aspect = (rect.width && rect.height) ? (rect.width / rect.height) : 1;
    const base = 128;
    const w = aspect >= 1 ? base : Math.max(48, Math.round(base * aspect));
    const h = aspect >= 1 ? Math.max(48, Math.round(base / aspect)) : base;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.lastDrawTime = 0;
    }
  }

  setSpeed(speed) {
    this.driftSpeed = Math.max(0.05, Math.min(1.0, speed));
  }

  setIntensity(val) {
    this.intensity = Math.max(0, Math.min(1, val));
    if (this.canvas) {
      this.canvas.style.opacity = (this.intensity * 0.90).toFixed(2);
    }
  }

  setLightsEnabled(flag) {
    this.lightsEnabled = !!flag;
  }

  triggerBeatPulse() {
    this.bpmPulse = 1.0;
  }

  setCustomPalette(hexPrimary, hexSecondary, hexVibrant) {
    const p = UltraBlurEngine.hexToRgb(hexPrimary);
    const s = UltraBlurEngine.hexToRgb(hexSecondary);
    const v = hexVibrant ? UltraBlurEngine.hexToRgb(hexVibrant) : s;

    this.customColors = { primary: p, secondary: s, vibrant: v };
    if (this.themeMode === 'custom') {
      this.targetPalette = {
        primary: p,
        secondary: s,
        tertiary: { r: Math.round((p.r + s.r) / 2), g: Math.round((p.g + s.g) / 2), b: Math.round((p.b + s.b) / 2) },
        vibrant: v,
        glow: `rgba(${p.r}, ${p.g}, ${p.b}, 0.45)`
      };
    }
  }

  setTheme(themeName) {
    this.themeMode = themeName;
    if (themeName === 'sunset') {
      this.targetPalette = {
        primary: { r: 255, g: 90, b: 40 },
        secondary: { r: 230, g: 20, b: 80 },
        tertiary: { r: 255, g: 170, b: 0 },
        vibrant: { r: 255, g: 200, b: 50 },
        glow: 'rgba(255, 90, 40, 0.45)'
      };
    } else if (themeName === 'cyberpunk') {
      this.targetPalette = {
        primary: { r: 0, g: 240, b: 255 },
        secondary: { r: 255, g: 0, b: 128 },
        tertiary: { r: 112, g: 0, b: 255 },
        vibrant: { r: 0, g: 255, b: 180 },
        glow: 'rgba(0, 240, 255, 0.45)'
      };
    } else if (themeName === 'emerald') {
      this.targetPalette = {
        primary: { r: 0, g: 230, b: 118 },
        secondary: { r: 0, g: 180, b: 216 },
        tertiary: { r: 128, g: 255, b: 0 },
        vibrant: { r: 0, g: 255, b: 200 },
        glow: 'rgba(0, 230, 118, 0.45)'
      };
    } else if (themeName === 'vaporwave') {
      this.targetPalette = {
        primary: { r: 255, g: 113, b: 206 },
        secondary: { r: 1, g: 205, b: 254 },
        tertiary: { r: 5, g: 255, b: 161 },
        vibrant: { r: 185, g: 103, b: 255 },
        glow: 'rgba(255, 113, 206, 0.45)'
      };
    } else if (themeName === 'solar') {
      this.targetPalette = {
        primary: { r: 255, g: 215, b: 0 },
        secondary: { r: 255, g: 69, b: 0 },
        tertiary: { r: 255, g: 140, b: 0 },
        vibrant: { r: 255, g: 235, b: 59 },
        glow: 'rgba(255, 140, 0, 0.45)'
      };
    } else if (themeName === 'nordic') {
      this.targetPalette = {
        primary: { r: 136, g: 192, b: 208 },
        secondary: { r: 94, g: 129, b: 172 },
        tertiary: { r: 129, g: 161, b: 193 },
        vibrant: { r: 236, g: 239, b: 244 },
        glow: 'rgba(136, 192, 208, 0.45)'
      };
    } else if (themeName === 'custom') {
      const p = this.customColors.primary;
      const s = this.customColors.secondary;
      const v = this.customColors.vibrant;
      this.targetPalette = {
        primary: p,
        secondary: s,
        tertiary: { r: Math.round((p.r + s.r) / 2), g: Math.round((p.g + s.g) / 2), b: Math.round((p.b + s.b) / 2) },
        vibrant: v,
        glow: `rgba(${p.r}, ${p.g}, ${p.b}, 0.45)`
      };
    }
  }

  updateSpectralMood(audioData) {
    if (!audioData || audioData.isSilent || this.themeMode !== 'spectral') return;
    const subBass = audioData.bassEnergy || 0;
    const mids = audioData.midEnergy || 0;
    const highs = audioData.trebleEnergy || 0;

    this.targetPalette.primary.r = Math.floor(180 + subBass * 75);
    this.targetPalette.primary.g = Math.floor(20 + mids * 80);
    this.targetPalette.primary.b = Math.floor(80 + subBass * 140);

    this.targetPalette.secondary.r = Math.floor(20 + mids * 200);
    this.targetPalette.secondary.g = Math.floor(120 + highs * 100);
    this.targetPalette.secondary.b = Math.floor(200 + highs * 55);

    this.targetPalette.tertiary.r = Math.floor(255 * highs);
    this.targetPalette.tertiary.g = Math.floor(150 + mids * 100);
    this.targetPalette.tertiary.b = Math.floor(50 + subBass * 100);

    this.targetPalette.vibrant.r = Math.floor(255 - subBass * 50);
    this.targetPalette.vibrant.g = Math.floor(100 + highs * 155);
    this.targetPalette.vibrant.b = Math.floor(200 + highs * 55);
  }

  extractPaletteFromImage(imgElement) {
    if (this.themeMode !== 'auto' || !imgElement || !this.sampleCtx) return;

    try {
      this.sampleCtx.clearRect(0, 0, 32, 32);
      this.sampleCtx.drawImage(imgElement, 0, 0, 32, 32);

      const imgData = this.sampleCtx.getImageData(0, 0, 32, 32).data;
      let rTotal = 0, gTotal = 0, bTotal = 0, count = 0;
      let maxVibrancy = 0, vibrantColor = { r: 255, g: 94, b: 58 };

      for (let i = 0; i < imgData.length; i += 16) {
        const r = imgData[i];
        const g = imgData[i + 1];
        const b = imgData[i + 2];
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const saturation = max === 0 ? 0 : (max - min) / max;

        if (saturation > 0.25 && max > 40) {
          rTotal += r;
          gTotal += g;
          bTotal += b;
          count++;
          if (saturation > maxVibrancy) {
            maxVibrancy = saturation;
            vibrantColor = { r, g, b };
          }
        }
      }

      if (count > 0) {
        const avgR = Math.floor(rTotal / count);
        const avgG = Math.floor(gTotal / count);
        const avgB = Math.floor(bTotal / count);

        this.targetPalette = {
          primary: vibrantColor,
          secondary: { r: avgR, g: avgG, b: avgB },
          tertiary: { r: Math.floor(vibrantColor.r * 0.7), g: Math.floor(vibrantColor.g * 0.9), b: Math.min(255, Math.floor(vibrantColor.b * 1.2)) },
          vibrant: { r: Math.min(255, vibrantColor.r + 30), g: Math.min(255, vibrantColor.g + 30), b: Math.min(255, vibrantColor.b + 30) },
          glow: `rgba(${vibrantColor.r}, ${vibrantColor.g}, ${vibrantColor.b}, 0.5)`
        };
      }
    } catch (e) {}
  }

  update(bassEnergy = 0, now = performance.now()) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === 0 || h === 0) return;

    // 30 FPS ambient cap — visually identical slow drift, 4-8x less GPU work on 144Hz-240Hz displays
    if (this.lastDrawTime && (now - this.lastDrawTime < this.drawIntervalMs)) {
      return;
    }

    const dt = Math.min(0.1, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.lastDrawTime = now;
    const dtScale = dt * 60;

    this.bpmPulse = Math.max(0, this.bpmPulse - (0.04 * dtScale));

    const lerpSpeed = Math.min(1, 0.045 * dtScale);
    const keys = ['primary', 'secondary', 'tertiary', 'vibrant'];
    for (let k = 0; k < keys.length; k++) {
      const key = keys[k];
      this.currentPalette[key].r += (this.targetPalette[key].r - this.currentPalette[key].r) * lerpSpeed;
      this.currentPalette[key].g += (this.targetPalette[key].g - this.currentPalette[key].g) * lerpSpeed;
      this.currentPalette[key].b += (this.targetPalette[key].b - this.currentPalette[key].b) * lerpSpeed;
    }

    // Throttled CSS custom property updates (~12 FPS with dirty check)
    if (!this.lastCssUpdate || (now - this.lastCssUpdate >= 80)) {
      this.lastCssUpdate = now;
      const pr = Math.round(this.currentPalette.primary.r);
      const pg = Math.round(this.currentPalette.primary.g);
      const pb = Math.round(this.currentPalette.primary.b);
      const vr = Math.round(this.currentPalette.vibrant.r);
      const vg = Math.round(this.currentPalette.vibrant.g);
      const vb = Math.round(this.currentPalette.vibrant.b);

      const primaryRgb = `${pr}, ${pg}, ${pb}`;
      const vibrantRgb = `${vr}, ${vg}, ${vb}`;

      if (this.cachedPrimaryRgb !== primaryRgb || this.cachedVibrantRgb !== vibrantRgb) {
        this.cachedPrimaryRgb = primaryRgb;
        this.cachedVibrantRgb = vibrantRgb;
        const rootStyle = document.documentElement.style;
        rootStyle.setProperty('--accent-primary', `rgb(${primaryRgb})`);
        rootStyle.setProperty('--accent-vibrant', `rgb(${vibrantRgb})`);
        rootStyle.setProperty('--accent-glow', `rgba(${primaryRgb}, 0.45)`);
      }

      // Optional Local LAN Smart Lighting push (~15 FPS, 0 overhead when disabled)
      if (this.lightsEnabled && window.winampNext && window.winampNext.lights && (now - this.lastLightsPush >= 66)) {
        this.lastLightsPush = now;
        window.winampNext.lights.pushColor({ r: pr, g: pg, b: pb, bass: bassEnergy });
      }
    }

    // Soft Gaussian-like multi-stop radial orbs on 128x128 canvas (zero CSS blur needed!)
    const ctx = this.ctx;
    ctx.fillStyle = '#06060a';
    ctx.fillRect(0, 0, w, h);

    const speedMul = this.driftSpeed * (1 + bassEnergy * 0.65 + this.bpmPulse * 0.45) * dtScale;
    const minDim = Math.min(w, h);

    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.orbs.length; i++) {
      const orb = this.orbs[i];
      orb.x += orb.vx * speedMul;
      orb.y += orb.vy * speedMul;

      if (orb.x < 0.08 || orb.x > 0.92) orb.vx *= -1;
      if (orb.y < 0.08 || orb.y > 0.92) orb.vy *= -1;

      const px = orb.x * w;
      const py = orb.y * h;
      const radius = (orb.r * minDim) * (1 + bassEnergy * 0.25 + this.bpmPulse * 0.2);

      const color = this.currentPalette[orb.colorKey];
      const cr = Math.round(color.r);
      const cg = Math.round(color.g);
      const cb = Math.round(color.b);

      const grad = ctx.createRadialGradient(px, py, 0, px, py, radius);
      grad.addColorStop(0.0, `rgba(${cr}, ${cg}, ${cb}, 0.72)`);
      grad.addColorStop(0.35, `rgba(${cr}, ${cg}, ${cb}, 0.42)`);
      grad.addColorStop(0.7, `rgba(${cr}, ${cg}, ${cb}, 0.14)`);
      grad.addColorStop(1.0, 'rgba(6, 6, 10, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
}

window.UltraBlurEngine = UltraBlurEngine;
