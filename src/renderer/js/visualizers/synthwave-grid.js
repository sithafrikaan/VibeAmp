/**
 * VibeAmp • Hyper-Dynamic Synthwave 3D Outrun Grid Visualizer
 * Audio-reactive multi-layer wireframe terrain, bass-pulsing retro sun with solar flares,
 * streaking cyber starfield, highway velocity acceleration, and specular neon grid reflections.
 * Delta-time normalized for high-refresh rate displays (144Hz-240Hz+).
 */
class SynthwaveGridVisualizer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.gridOffset = 0;
    this.horizonY = 0.52;
    this.lastFrameTime = performance.now();

    // Cosmic starfield
    this.stars = Array.from({ length: 65 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.5,
      size: Math.random() * 2 + 0.5,
      blinkSpeed: Math.random() * 0.05 + 0.02,
      phase: Math.random() * Math.PI * 2
    }));

    // Shooting stars
    this.shootingStars = [];
    this.lastShootingStarTime = 0;

    // Sun flare rotation
    this.sunRayAngle = 0;
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.parentElement ? this.canvas.parentElement.getBoundingClientRect() : this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.floor(rect.width * dpr);
    this.canvas.height = Math.floor(rect.height * dpr);
  }

  render(audioData, palette, now = performance.now()) {
    if (!this.ctx || !this.canvas) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w === 0 || h === 0) return;

    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    const dtScale = dt * 60;

    this.ctx.clearRect(0, 0, w, h);

    const bass = audioData ? audioData.bassEnergy || 0 : 0;
    const treble = audioData ? audioData.trebleEnergy || 0 : 0;
    const freqData = audioData ? audioData.freqData : null;
    const horizon = h * this.horizonY;

    const v = palette && palette.vibrant ? palette.vibrant : { r: 255, g: 0, b: 128 };
    const p = palette && palette.primary ? palette.primary : { r: 0, g: 229, b: 255 };

    // 1. Deep Neon Sky Gradient
    const skyGrad = this.ctx.createLinearGradient(0, 0, 0, horizon);
    skyGrad.addColorStop(0, '#04010a');
    skyGrad.addColorStop(0.5, '#140324');
    skyGrad.addColorStop(0.85, `rgba(${v.r}, ${v.g}, ${v.b}, 0.5)`);
    skyGrad.addColorStop(1, `rgba(${p.r}, ${p.g}, ${p.b}, 0.7)`);
    this.ctx.fillStyle = skyGrad;
    this.ctx.fillRect(0, 0, w, horizon);

    // 2. Retro Starfield
    this.ctx.save();
    this.stars.forEach(star => {
      star.phase += star.blinkSpeed * dtScale;
      const alpha = 0.3 + 0.7 * Math.abs(Math.sin(star.phase));
      this.ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      this.ctx.fillRect(star.x * w, star.y * horizon * 0.9, star.size, star.size);
    });

    // Spawn shooting stars on high treble peaks
    if (treble > 0.6 && now - this.lastShootingStarTime > 1200) {
      this.shootingStars.push({
        x: Math.random() * w * 0.8,
        y: Math.random() * horizon * 0.4,
        vx: (Math.random() * 4 + 6) * (w / 800),
        vy: (Math.random() * 2 + 3) * (h / 600),
        len: Math.random() * 60 + 40,
        alpha: 1.0
      });
      this.lastShootingStarTime = now;
    }

    // Render shooting stars
    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      s.x += s.vx * dtScale;
      s.y += s.vy * dtScale;
      s.alpha -= 0.02 * dtScale;

      if (s.alpha <= 0 || s.x > w || s.y > horizon) {
        this.shootingStars.splice(i, 1);
        continue;
      }

      this.ctx.strokeStyle = `rgba(${p.r}, ${p.g}, ${p.b}, ${s.alpha.toFixed(2)})`;
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.moveTo(s.x, s.y);
      this.ctx.lineTo(s.x - s.vx * (s.len / 10), s.y - s.vy * (s.len / 10));
      this.ctx.stroke();
    }
    this.ctx.restore();

    // 3. Audio-Reactive Outrun Sun with Rotating Solar Rays
    const baseSunR = Math.min(w, h) * 0.17;
    const sunRadius = baseSunR * (1 + bass * 0.22);
    const sunX = w * 0.5;
    const sunY = horizon - baseSunR * 0.15;

    this.sunRayAngle += (0.005 + bass * 0.02) * dtScale;

    // Outer Solar Corona Flares
    this.ctx.save();
    this.ctx.translate(sunX, sunY);
    this.ctx.rotate(this.sunRayAngle);
    const numRays = 12;
    for (let i = 0; i < numRays; i++) {
      const angle = (i / numRays) * Math.PI * 2;
      const rayLen = sunRadius * (1.3 + Math.sin(now * 0.003 + i) * 0.25 + bass * 0.4);
      this.ctx.strokeStyle = `rgba(255, 100, 180, ${(0.12 + bass * 0.15).toFixed(2)})`;
      this.ctx.lineWidth = 4 + bass * 6;
      this.ctx.beginPath();
      this.ctx.moveTo(Math.cos(angle) * sunRadius * 0.8, Math.sin(angle) * sunRadius * 0.8);
      this.ctx.lineTo(Math.cos(angle) * rayLen, Math.sin(angle) * rayLen);
      this.ctx.stroke();
    }
    this.ctx.restore();

    // Sun Outer Volumetric Radial Glow
    this.ctx.save();
    const sunGlow = this.ctx.createRadialGradient(sunX, sunY, sunRadius * 0.1, sunX, sunY, sunRadius * 2.2);
    sunGlow.addColorStop(0, 'rgba(255, 240, 60, 0.95)');
    sunGlow.addColorStop(0.35, `rgba(${v.r}, ${v.g}, ${v.b}, 0.7)`);
    sunGlow.addColorStop(0.7, `rgba(${p.r}, ${p.g}, ${p.b}, 0.25)`);
    sunGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    this.ctx.fillStyle = sunGlow;
    this.ctx.beginPath();
    this.ctx.arc(sunX, sunY, sunRadius * 2.2, 0, Math.PI * 2);
    this.ctx.fill();

    // Clipped Sun Disk with 80s Scanlines
    this.ctx.beginPath();
    this.ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
    this.ctx.clip();

    const sunGrad = this.ctx.createLinearGradient(0, sunY - sunRadius, 0, sunY + sunRadius);
    sunGrad.addColorStop(0, '#fff740');
    sunGrad.addColorStop(0.35, '#ff2a6d');
    sunGrad.addColorStop(0.75, '#9a00ff');
    sunGrad.addColorStop(1, '#05d9e8');
    this.ctx.fillStyle = sunGrad;
    this.ctx.fillRect(sunX - sunRadius, sunY - sunRadius, sunRadius * 2, sunRadius * 2);

    // Dynamic Sound-Modulated Horizontal Sun Cutout Slits
    const numSlits = 9;
    for (let i = 1; i <= numSlits; i++) {
      const slitY = sunY + (i / (numSlits + 1)) * sunRadius;
      const slitHeight = (i / numSlits) * (sunRadius * (0.09 + bass * 0.04));
      this.ctx.fillStyle = '#06010d';
      this.ctx.fillRect(sunX - sunRadius, slitY, sunRadius * 2, slitHeight);
    }
    this.ctx.restore();

    // 4. Live Sound-Reactive Equalizer Mountain Ridges (Left & Right)
    const drawMountainRange = (isLeft) => {
      this.ctx.save();
      const points = 32;
      const rangeW = w * 0.44;

      this.ctx.beginPath();
      if (isLeft) {
        this.ctx.moveTo(0, horizon);
      } else {
        this.ctx.moveTo(w, horizon);
      }

      for (let i = 0; i <= points; i++) {
        const ratio = i / points;
        const x = isLeft ? ratio * rangeW : w - (ratio * rangeW);

        // Map audio frequency bins to mountain peaks
        const bin = Math.min(127, Math.floor(i * 3.8));
        const freqVal = freqData ? (freqData[bin] || 0) / 255 : 0.2;
        const baseShape = Math.sin(ratio * Math.PI * 1.5) * (h * 0.14) + Math.cos(ratio * 7) * (h * 0.03);
        const audioPeak = freqVal * (h * 0.18) * (1 - ratio * 0.7);
        const y = horizon - Math.max(8, baseShape + audioPeak);

        this.ctx.lineTo(x, y);
      }

      if (isLeft) {
        this.ctx.lineTo(rangeW, horizon);
      } else {
        this.ctx.lineTo(w - rangeW, horizon);
      }
      this.ctx.closePath();

      // Mountain Fill
      const mtnGrad = this.ctx.createLinearGradient(0, horizon - h * 0.25, 0, horizon);
      mtnGrad.addColorStop(0, '#0d0218');
      mtnGrad.addColorStop(1, '#05010a');
      this.ctx.fillStyle = mtnGrad;
      this.ctx.fill();

      // Mountain Neon Ridge Outline
      this.ctx.strokeStyle = `rgba(${v.r}, ${v.g}, ${v.b}, 0.85)`;
      this.ctx.lineWidth = 2 + bass * 1.5;
      this.ctx.shadowColor = `rgba(${v.r}, ${v.g}, ${v.b}, 0.9)`;
      this.ctx.shadowBlur = 10;
      this.ctx.stroke();

      // Mountain Grid Gridlines (Wireframe look)
      this.ctx.strokeStyle = `rgba(${p.r}, ${p.g}, ${p.b}, 0.25)`;
      this.ctx.lineWidth = 1;
      this.ctx.shadowBlur = 0;
      for (let g = 1; g < points; g += 4) {
        const gx = isLeft ? (g / points) * rangeW : w - (g / points) * rangeW;
        const bin = Math.min(127, Math.floor(g * 3.8));
        const freqVal = freqData ? (freqData[bin] || 0) / 255 : 0.2;
        const gy = horizon - (Math.sin((g / points) * Math.PI * 1.5) * (h * 0.14) + freqVal * (h * 0.18));
        this.ctx.beginPath();
        this.ctx.moveTo(gx, gy);
        this.ctx.lineTo(gx, horizon);
        this.ctx.stroke();
      }
      this.ctx.restore();
    };

    drawMountainRange(true);
    drawMountainRange(false);

    // 5. Dynamic 3D Outrun Perspective Highway Grid
    const groundH = h - horizon;
    const speed = (0.9 + bass * 2.8) * dtScale;
    this.gridOffset = (this.gridOffset + speed) % 50;

    const roadGrad = this.ctx.createLinearGradient(0, horizon, 0, h);
    roadGrad.addColorStop(0, '#070110');
    roadGrad.addColorStop(0.4, '#040008');
    roadGrad.addColorStop(1, '#000000');
    this.ctx.fillStyle = roadGrad;
    this.ctx.fillRect(0, horizon, w, groundH);

    // Center Sun Glow Reflection on Highway
    this.ctx.save();
    const highwayReflect = this.ctx.createRadialGradient(w * 0.5, horizon, 10, w * 0.5, h, w * 0.4);
    highwayReflect.addColorStop(0, `rgba(255, 42, 109, ${(0.35 + bass * 0.3).toFixed(2)})`);
    highwayReflect.addColorStop(0.5, `rgba(0, 240, 255, ${(0.15 + bass * 0.15).toFixed(2)})`);
    highwayReflect.addColorStop(1, 'rgba(0, 0, 0, 0)');
    this.ctx.fillStyle = highwayReflect;
    this.ctx.fillRect(0, horizon, w, groundH);
    this.ctx.restore();

    // Draw Perspective Horizontal Grid Lines with Audio Undulation (Batched)
    this.ctx.save();
    this.ctx.strokeStyle = `rgba(${p.r}, ${p.g}, ${p.b}, 0.85)`;
    this.ctx.shadowColor = `rgba(${p.r}, ${p.g}, ${p.b}, 0.8)`;
    this.ctx.shadowBlur = 6 + bass * 8;
    this.ctx.lineWidth = 1.3;

    const numHorizontal = 24;
    this.ctx.beginPath();
    for (let i = 1; i <= numHorizontal; i++) {
      const norm = (i + (this.gridOffset / 50)) / numHorizontal;
      const y = horizon + Math.pow(norm, 2.8) * groundH;
      if (y > h) continue;
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(w, y);
    }
    this.ctx.stroke();

    // Draw Perspective Vertical Lines converging at Horizon (Batched)
    const numVertical = 28;
    this.ctx.beginPath();
    this.ctx.strokeStyle = `rgba(${p.r}, ${p.g}, ${p.b}, 0.65)`;
    this.ctx.lineWidth = 1.2;
    for (let i = -numVertical; i <= numVertical; i++) {
      if (Math.abs(i) <= 1) continue;
      const bottomX = (w * 0.5) + (i / numVertical) * (w * 2.2);
      this.ctx.moveTo(w * 0.5, horizon);
      this.ctx.lineTo(bottomX, h);
    }
    this.ctx.stroke();

    // Center Hot-Pink Highway Lane
    this.ctx.beginPath();
    this.ctx.strokeStyle = `rgba(255, 42, 109, ${(0.9 + bass * 0.1).toFixed(2)})`;
    this.ctx.lineWidth = 2.2;
    for (let i = -1; i <= 1; i++) {
      const bottomX = (w * 0.5) + (i / numVertical) * (w * 2.2);
      this.ctx.moveTo(w * 0.5, horizon);
      this.ctx.lineTo(bottomX, h);
    }
    this.ctx.stroke();
    this.ctx.restore();

    // 6. Horizon Neon Laser Beam with Specular Flash
    this.ctx.save();
    this.ctx.strokeStyle = `rgba(255, 255, 255, ${(0.8 + bass * 0.2).toFixed(2)})`;
    this.ctx.lineWidth = 2.5 + bass * 2;
    this.ctx.shadowColor = `rgba(${v.r}, ${v.g}, ${v.b}, 1.0)`;
    this.ctx.shadowBlur = 16 + bass * 15;
    this.ctx.beginPath();
    this.ctx.moveTo(0, horizon);
    this.ctx.lineTo(w, horizon);
    this.ctx.stroke();
    this.ctx.restore();
  }
}

window.SynthwaveGridVisualizer = SynthwaveGridVisualizer;
