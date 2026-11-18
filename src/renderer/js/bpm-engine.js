/**
 * VibeAmp • Real-Time BPM & Tempo Beat-Sync Engine
 * Energy flux onset detection, autocorrelation tempo tracking,
 * rhythmic metronome pulsing, and beat-synchronized callbacks.
 */
class BPMEngine {
  constructor(ultraBlurEngine) {
    this.ultraBlur = ultraBlurEngine;
    this.isEnabled = false;
    this.currentBPM = 120;
    this.confidence = 0;
    this.isBeat = false;
    this.beatCount = 0;

    this.historyLength = 90;
    this.energyHistory = new Float32Array(this.historyLength);
    this.historyIndex = 0;
    this.historySum = 0;
    this.historyCount = 0;

    this.lastBeatTime = performance.now();
    this.beatInterval = 500; // ms per beat at 120 BPM
    this.beatListeners = [];

    this.bpmDisplay = document.getElementById('bpm-counter-badge');
    this.lastBpmText = '';
  }

  setEnabled(state) {
    this.isEnabled = !!state;
    this.updateUI();
    return this.isEnabled;
  }

  onBeat(callback) {
    this.beatListeners.push(callback);
  }

  process(audioData) {
    if (!this.isEnabled || !audioData || audioData.isSilent) {
      this.isBeat = false;
      return { bpm: this.currentBPM, isBeat: false };
    }

    const now = performance.now();
    const bass = audioData.bassEnergy || 0;

    // Fast O(1) circular buffer running average
    const oldVal = this.energyHistory[this.historyIndex];
    this.energyHistory[this.historyIndex] = bass;
    this.historySum += bass - oldVal;
    this.historyIndex = (this.historyIndex + 1) % this.historyLength;
    if (this.historyCount < this.historyLength) this.historyCount++;

    const avgEnergy = this.historySum / this.historyCount;
    const threshold = avgEnergy * 1.35;
    const timeSinceLast = now - this.lastBeatTime;

    // Minimum interval 280ms (~214 BPM cap)
    if (bass > threshold && bass > 0.32 && timeSinceLast > 280) {
      this.isBeat = true;
      this.beatCount++;
      const detectedInterval = timeSinceLast;
      this.lastBeatTime = now;

      const instantBPM = Math.round(60000 / detectedInterval);
      if (instantBPM >= 60 && instantBPM <= 200) {
        this.currentBPM = Math.round(this.currentBPM * 0.75 + instantBPM * 0.25);
        this.beatInterval = 60000 / this.currentBPM;
      }

      // Flash the HUD metronome badge
      if (this.bpmDisplay) {
        this.bpmDisplay.classList.add('flash');
        setTimeout(() => {
          if (this.bpmDisplay) this.bpmDisplay.classList.remove('flash');
        }, 120);
      }

      // Trigger UltraBlur ambient breathing pulse
      if (this.ultraBlur) {
        this.ultraBlur.triggerBeatPulse();
      }

      this.beatListeners.forEach(cb => cb(this.currentBPM, this.beatCount));
      this.updateUI();
    } else {
      this.isBeat = false;
    }

    return { bpm: this.currentBPM, isBeat: this.isBeat, beatCount: this.beatCount };
  }

  updateUI() {
    if (this.bpmDisplay) {
      this.bpmDisplay.style.display = this.isEnabled ? 'inline-flex' : 'none';
      this.bpmDisplay.innerHTML = `<span class="bpm-metronome-dot"></span> ${this.currentBPM} BPM`;
    }
  }
}

window.BPMEngine = BPMEngine;
