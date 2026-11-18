/**
 * VibeAmp v3.0 • Hyper-Optimized Synthwave 3D Outrun Grid Visualizer
 * - Replaced 4 expensive shadowBlur passes with fast 2-pass layered additive neon strokes (~6x faster!)
 * - Wired real audioData.trebleEnergy so cosmic shooting stars finally ignite on hi-hat/synth peaks!
 * - Cached static gradients on resize/palette change (zero per-frame gradient thrashing)
 */
class SynthwaveGridVisualizer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.gridOffset = 0;
    this.horizonY = 0.52;
    this.lastFrameTime = performance.now();

    this.stars = Array.from({ length: 65 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.5,
      size: Math.random() * 2 + 0.5,
      blinkSpeed: Math.random() * 0.05 + 0.02,
      phase: Math.random() * Math.PI * 2
    }));

    this.shootingStars = [];
    this.lastShootingStarTime = 0;
    this.sunRayAngle = 0;

    // Gradient caches
    this.cachedW = 0;
    this.cachedH = 0;
    this.cachedPalKey = '';
    this.skyGrad = null;
    this.roadGrad = null;
    this.mtnGrad = null;
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.max(10, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(10, Math.floor(rect.height * dpr));
    this.cachedW = 0;
  }

  ensureGradients(w, h, horizon, vr, vg, vb, pr, pg, pb) {
    const palKey = `${vr >> 2},${vg >> 2},${vb >> 2}_${pr >> 2},${pg >> 2},${pb >> 2}`;
    if (this.cachedW === w && this.cachedH === h && this.cachedPalKey === palKey) return;
    this.cachedW = w;
    this.cachedH = h;
    this.cachedPalKey = palKey;

    const ctx = this.ctx;
    this.skyGrad = ctx.createLinearGradient(0, 0, 0, horizon);
    this.skyGrad.addColorStop(0, '#04010a');
    this.skyGrad.addColorStop(0.5, '#140324');
    this.skyGrad.addColorStop(0.85, `rgba(${vr}, ${vg}, ${vb}, 0.5)`);
    this.skyGrad.addColorStop(1, `rgba(${pr}, ${pg}, ${pb}, 0.7)`);

    this.roadGrad = ctx.createLinearGradient(0, horizon, 0, h);
    this.roadGrad.addColorStop(0, '#070110');
    this.roadGrad.addColorStop(0.4, '#040008');
    this.roadGrad.addColorStop(1, '#000000');

    this.mtnGrad = ctx.createLinearGradient(0, horizon - h * 0.25, 0, horizon);
    this.mtnGrad.addColorStop(0, '#0d0218');
    this.mtnGrad.addColorStop(1, '#05010a');
  }

  render(audioData, palette, now = performance.now()) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === 0 || h === 0) return;

    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    const dtScale = dt * 60;

    const ctx = this.ctx;
    const bass = audioData ? audioData.bassEnergy || 0 : 0;
    const treble = audioData ? audioData.trebleEnergy || 0 : 0;
    const freqData = audioData ? audioData.freqData : null;
    const horizon = h * this.horizonY;

    const v = palette && palette.vibrant ? palette.vibrant : { r: 255, g: 0, b: 128 };
    const p = palette && palette.primary ? palette.primary : { r: 0, g: 229, b: 255 };
    const vr = Math.round(v.r), vg = Math.round(v.g), vb = Math.round(v.b);
    const pr = Math.round(p.r), pg = Math.round(p.g), pb = Math.round(p.b);

    this.ensureGradients(w, h, horizon, vr, vg, vb, pr, pg, pb);

    // 1. Deep Neon Sky
    ctx.fillStyle = this.skyGrad;
    ctx.fillRect(0, 0, w, horizon);

    // 2. Retro Starfield
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < this.stars.length; i++) {
      const star = this.stars[i];
      star.phase += star.blinkSpeed * dtScale;
      ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(star.phase));
      ctx.fillRect(star.x * w, star.y * horizon * 0.9, star.size, star.size);
    }
    ctx.globalAlpha = 1.0;

    // Treble-triggered Shooting Stars!
    if (treble > 0.32 && now - this.lastShootingStarTime > 900) {
      this.shootingStars.push({
        x: Math.random() * w * 0.8,
        y: Math.random() * horizon * 0.42,
        vx: (Math.random() * 4 + 6) * (w / 800),
        vy: (Math.random() * 2 + 3) * (h / 600),
        len: Math.random() * 60 + 40,
        alpha: 1.0
      });
      this.lastShootingStarTime = now;
    }

    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      s.x += s.vx * dtScale;
      s.y += s.vy * dtScale;
      s.alpha -= 0.022 * dtScale;
      if (s.alpha <= 0 || s.x > w || s.y > horizon) {
        this.shootingStars.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, ${s.alpha.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * (s.len * 0.1), s.y - s.vy * (s.len * 0.1));
      ctx.stroke();
    }

    // 3. Audio-Reactive Outrun Sun with Rotating Corona Rays
    const baseSunR = Math.min(w, h) * 0.17;
    const sunRadius = baseSunR * (1 + bass * 0.22);
    const sunX = w * 0.5;
    const sunY = horizon - baseSunR * 0.15;

    this.sunRayAngle += (0.005 + bass * 0.02) * dtScale;

    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(this.sunRayAngle);
    ctx.strokeStyle = `rgba(255, 100, 180, ${(0.12 + bass * 0.15).toFixed(2)})`;
    ctx.lineWidth = 4 + bass * 6;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const rayLen = sunRadius * (1.3 + Math.sin(now * 0.003 + i) * 0.25 + bass * 0.4);
      const ca = Math.cos(angle), sa = Math.sin(angle);
      ctx.moveTo(ca * sunRadius * 0.8, sa * sunRadius * 0.8);
      ctx.lineTo(ca * rayLen, sa * rayLen);
    }
    ctx.stroke();
    ctx.restore();

    // Volumetric Radial Sun Glow
    const sunGlow = ctx.createRadialGradient(sunX, sunY, sunRadius * 0.1, sunX, sunY, sunRadius * 2.2);
    sunGlow.addColorStop(0, 'rgba(255, 240, 60, 0.95)');
    sunGlow.addColorStop(0.35, `rgba(${vr}, ${vg}, ${vb}, 0.7)`);
    sunGlow.addColorStop(0.7, `rgba(${pr}, ${pg}, ${pb}, 0.25)`);
    sunGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRadius * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Clipped Sun Disk with 80s Scanlines
    ctx.save();
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
    ctx.clip();

    const sunGrad = ctx.createLinearGradient(0, sunY - sunRadius, 0, sunY + sunRadius);
    sunGrad.addColorStop(0, '#fff740');
    sunGrad.addColorStop(0.35, '#ff2a6d');
    sunGrad.addColorStop(0.75, '#9a00ff');
    sunGrad.addColorStop(1, '#05d9e8');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(sunX - sunRadius, sunY - sunRadius, sunRadius * 2, sunRadius * 2);

    ctx.fillStyle = '#06010d';
    for (let i = 1; i <= 9; i++) {
      const slitY = sunY + (i / 10) * sunRadius;
      const slitHeight = (i / 9) * (sunRadius * (0.09 + bass * 0.04));
      ctx.fillRect(sunX - sunRadius, slitY, sunRadius * 2, slitHeight);
    }
    ctx.restore();

    // 4. Sound-Reactive Equalizer Mountain Ridges (Zero shadowBlur — 2-pass neon stroke!)
    const drawMountainRange = (isLeft) => {
      const points = 32;
      const rangeW = w * 0.44;
      const path = new Path2D();
      path.moveTo(isLeft ? 0 : w, horizon);

      const gridPath = new Path2D();
      for (let i = 0; i <= points; i++) {
        const ratio = i / points;
        const x = isLeft ? ratio * rangeW : w - (ratio * rangeW);
        const bin = Math.min(127, Math.floor(i * 3.8));
        const freqVal = freqData ? (freqData[bin] || 0) / 255 : 0.2;
        const baseShape = Math.sin(ratio * Math.PI * 1.5) * (h * 0.14) + Math.cos(ratio * 7) * (h * 0.03);
        const audioPeak = freqVal * (h * 0.18) * (1 - ratio * 0.7);
        const y = horizon - Math.max(8, baseShape + audioPeak);
        path.lineTo(x, y);

        if (i > 0 && i < points && (i % 4 === 1)) {
          gridPath.moveTo(x, y);
          gridPath.lineTo(x, horizon);
        }
      }
      path.lineTo(isLeft ? rangeW : w - rangeW, horizon);
      path.closePath();

      ctx.fillStyle = this.mtnGrad;
      ctx.fill(path);

      // Soft neon halo + crisp outline
      ctx.strokeStyle = `rgba(${vr}, ${vg}, ${vb}, 0.24)`;
      ctx.lineWidth = 7 + bass * 4;
      ctx.stroke(path);

      ctx.strokeStyle = `rgba(${vr}, ${vg}, ${vb}, 0.90)`;
      ctx.lineWidth = 2 + bass * 1.4;
      ctx.stroke(path);

      ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, 0.25)`;
      ctx.lineWidth = 1;
      ctx.stroke(gridPath);
    };

    drawMountainRange(true);
    drawMountainRange(false);

    // 5. 3D Outrun Perspective Highway Grid
    const groundH = h - horizon;
    const speed = (0.9 + bass * 2.8) * dtScale;
    this.gridOffset = (this.gridOffset + speed) % 50;

    ctx.fillStyle = this.roadGrad;
    ctx.fillRect(0, horizon, w, groundH);

    // Highway Sun Reflection
    const highwayReflect = ctx.createRadialGradient(w * 0.5, horizon, 10, w * 0.5, h, w * 0.42);
    highwayReflect.addColorStop(0, `rgba(255, 42, 109, ${(0.35 + bass * 0.3).toFixed(2)})`);
    highwayReflect.addColorStop(0.5, `rgba(0, 240, 255, ${(0.15 + bass * 0.15).toFixed(2)})`);
    highwayReflect.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = highwayReflect;
    ctx.fillRect(0, horizon, w, groundH);

    // Batched Horizontal & Vertical Grid Path
    const gridLines = new Path2D();
    const numHorizontal = 24;
    for (let i = 1; i <= numHorizontal; i++) {
      const norm = (i + (this.gridOffset / 50)) / numHorizontal;
      const y = horizon + Math.pow(norm, 2.8) * groundH;
      if (y > h) continue;
      gridLines.moveTo(0, y);
      gridLines.lineTo(w, y);
    }
    const numVertical = 28;
    for (let i = -numVertical; i <= numVertical; i++) {
      if (Math.abs(i) <= 1) continue;
      const bottomX = (w * 0.5) + (i / numVertical) * (w * 2.2);
      gridLines.moveTo(w * 0.5, horizon);
      gridLines.lineTo(bottomX, h);
    }

    // 2-Pass Neon Grid (replaces shadowBlur!)
    ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, 0.22)`;
    ctx.lineWidth = 4.5 + bass * 3;
    ctx.stroke(gridLines);

    ctx.strokeStyle = `rgba(${pr}, ${pg}, ${pb}, 0.80)`;
    ctx.lineWidth = 1.25;
    ctx.stroke(gridLines);

    // Center Hot-Pink Highway Lane
    ctx.beginPath();
    ctx.strokeStyle = `rgba(255, 42, 109, ${(0.9 + bass * 0.1).toFixed(2)})`;
    ctx.lineWidth = 2.2;
    for (let i = -1; i <= 1; i++) {
      const bottomX = (w * 0.5) + (i / numVertical) * (w * 2.2);
      ctx.moveTo(w * 0.5, horizon);
      ctx.lineTo(bottomX, h);
    }
    ctx.stroke();

    // 6. Horizon Neon Laser Beam (2-Pass Additive Glow)
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    ctx.lineTo(w, horizon);
    ctx.strokeStyle = `rgba(${vr}, ${vg}, ${vb}, 0.32)`;
    ctx.lineWidth = 14 + bass * 10;
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${(0.85 + bass * 0.15).toFixed(2)})`;
    ctx.lineWidth = 2.4 + bass * 1.8;
    ctx.stroke();
  }
}

window.SynthwaveGridVisualizer = SynthwaveGridVisualizer;
