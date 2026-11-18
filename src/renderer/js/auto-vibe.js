/**
 * VibeAmp v3.0 • Auto-Vibe Director
 * Analyzes rolling 8-second audio DNA (BPM, bass energy, spectral centroid brightness)
 * and automatically adapts the active visualizer & ambient drift speed to match the music!
 * Built-in 25s anti-flap cooldown so transitions feel curated, never frantic.
 */
class AutoVibeDirector {
  constructor(ultraBlur, onSwitchVisualizer) {
    this.ultraBlur = ultraBlur;
    this.onSwitchVisualizer = onSwitchVisualizer;
    this.isEnabled = false;
    this.lastSwitchTime = 0;
    this.cooldownMs = 25000;
    this.lastSampleTime = 0;
    this.currentMood = 'groove'; // 'chill' | 'groove' | 'energy' | 'rave'

    this.energySamples = [];
    this.centroidSamples = [];
    this.maxSamples = 16; // 8 seconds at 2Hz
  }

  setEnabled(flag) {
    this.isEnabled = !!flag;
    this.energySamples = [];
    this.centroidSamples = [];
    return this.isEnabled;
  }

  getMoodLabel() {
    const map = {
      chill: '🌊 Deep Chill',
      groove: '✨ Smooth Groove',
      energy: '⚡ High Energy',
      rave: '🔥 Peak Rave'
    };
    return map[this.currentMood] || '✨ Smooth Groove';
  }

  tick(audioData, bpm, enabledVisualizers, currentVisualizer, now = performance.now()) {
    if (!this.isEnabled || !audioData || audioData.isSilent) return;
    if (now - this.lastSampleTime < 500) return; // 2Hz lightweight sampling
    this.lastSampleTime = now;

    const energy = (audioData.bassEnergy * 0.6) + (audioData.midEnergy * 0.25) + (audioData.trebleEnergy * 0.15);
    this.energySamples.push(energy);
    this.centroidSamples.push(audioData.spectralCentroid || 0.35);
    if (this.energySamples.length > this.maxSamples) this.energySamples.shift();
    if (this.centroidSamples.length > this.maxSamples) this.centroidSamples.shift();

    if (this.energySamples.length < 8) return;

    const avgEnergy = this.energySamples.reduce((a, b) => a + b, 0) / this.energySamples.length;
    const avgBright = this.centroidSamples.reduce((a, b) => a + b, 0) / this.centroidSamples.length;

    let detectedMood = 'groove';
    if (avgEnergy < 0.20 && bpm < 105) detectedMood = 'chill';
    else if (avgEnergy > 0.44 || bpm >= 132) detectedMood = 'rave';
    else if (avgEnergy > 0.31 || bpm >= 118 || avgBright > 0.55) detectedMood = 'energy';

    this.currentMood = detectedMood;

    // Smoothly adapt UltraBlur drift velocity to energy
    if (this.ultraBlur) {
      const targetSpeed = detectedMood === 'chill' ? 0.14 : (detectedMood === 'groove' ? 0.26 : (detectedMood === 'energy' ? 0.45 : 0.68));
      this.ultraBlur.setSpeed(targetSpeed);
    }

    if (now - this.lastSwitchTime < this.cooldownMs) return;

    // Pick best matching visualizer from user's enabled visualizers
    const preferences = {
      chill: ['neon-fluid', 'art', 'particles', 'oscilloscope', 'milkdrop'],
      groove: ['neon-fluid', 'spectrum', 'milkdrop', 'particles', 'neon-singularity'],
      energy: ['neon-outrun', 'neon-singularity', 'milkdrop', 'grid', 'spectrum'],
      rave: ['milkdrop', 'neon-singularity', 'neon-outrun', 'matrix', 'grid']
    };

    const candidates = (preferences[detectedMood] || []).filter(m => enabledVisualizers.includes(m));
    if (candidates.length === 0) return;

    // If current visualizer is already one of the top 2 fits for this mood, stay steady
    if (candidates.slice(0, 2).includes(currentVisualizer)) return;

    const chosen = candidates[0];
    if (chosen && chosen !== currentVisualizer && this.onSwitchVisualizer) {
      this.lastSwitchTime = now;
      this.onSwitchVisualizer(chosen, detectedMood);
    }
  }
}

window.AutoVibeDirector = AutoVibeDirector;
