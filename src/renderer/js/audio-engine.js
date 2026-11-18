/**
 * VibeAmp v3.0 • High-Performance Real-Time Audio Engine
 * - Clean EQ Insert Point (eqInputNode -> [10-Band Biquad EQ] -> eqOutputNode)
 * - Feedback-Proof Speaker Bus (active ONLY for Built-In Local/Radio Player & Synth;
 *   physically disconnected during WASAPI Loopback & Mic capture!)
 * - Full Zero-GC Spectral Extraction: rms, rmsLeft/Right, bassEnergy, midEnergy,
 *   trebleEnergy, spectralCentroid, peakLeft/Right with delta-time gravity.
 */
class AudioEngine {
  constructor() {
    this.audioCtx = null;
    this.sourceNode = null;
    this.gainNode = null;
    this.eqInputNode = null;
    this.eqOutputNode = null;
    this.speakerLimiter = null;
    this.speakerGainNode = null;
    this.speakerConnected = false;

    this.analyserMaster = null;
    this.analyserLeft = null;
    this.analyserRight = null;
    this.splitter = null;

    this.currentSourceType = 'loopback'; // 'loopback' | 'player' | 'synth' | 'mic'
    this.currentStream = null;
    this.synthInterval = null;
    this.playerAudioEl = null;
    this.playerMediaSource = null;
    this.playerVolume = 0.85;

    this.fftSize = 2048;
    this.freqData = new Uint8Array(1024);
    this.timeData = new Uint8Array(2048);
    this.timeDataLeft = new Uint8Array(1024);
    this.timeDataRight = new Uint8Array(1024);

    this.gain = 1.0;
    this.bassEnergy = 0;
    this.midEnergy = 0;
    this.trebleEnergy = 0;
    this.spectralCentroid = 0.35;
    this.isSilent = true;

    // Peak meter states with delta-time gravity physics
    this.peakLeft = 0;
    this.peakRight = 0;
    this.peakLeftDecay = 0;
    this.peakRightDecay = 0;
    this.lastUpdateTime = performance.now();

    this.sampleRate = 48000;
    this.sourceChangeListeners = [];

    // Reusable static result object (zero GC pressure per frame)
    this.updateResult = {
      freqData: this.freqData,
      timeData: this.timeData,
      rms: 0,
      bassEnergy: 0,
      midEnergy: 0,
      trebleEnergy: 0,
      spectralCentroid: 0.35,
      isSilent: true,
      rmsLeft: 0,
      rmsRight: 0,
      peakLeft: 0,
      peakRight: 0,
      currentPeakLeft: 0,
      currentPeakRight: 0
    };
  }

  onSourceChange(cb) {
    if (typeof cb === 'function') this.sourceChangeListeners.push(cb);
  }

  notifySourceChange() {
    const isSpeakerDsp = (this.currentSourceType === 'player' || this.currentSourceType === 'synth');
    this.sourceChangeListeners.forEach(cb => {
      try { cb(this.currentSourceType, isSpeakerDsp); } catch (e) {}
    });
  }

  async init() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.audioCtx = new AudioContextClass({ latencyHint: 'interactive' });
    this.sampleRate = this.audioCtx.sampleRate || 48000;

    // Input Gain -> EQ Insert Bus -> Master Analysis & Output
    this.gainNode = this.audioCtx.createGain();
    this.gainNode.gain.value = this.gain;

    this.eqInputNode = this.audioCtx.createGain();
    this.eqOutputNode = this.audioCtx.createGain();

    this.gainNode.connect(this.eqInputNode);
    // Default direct bypass wire (replaced seamlessly when EQ attaches)
    this.eqInputNode.connect(this.eqOutputNode);

    // Master Analyser (post-EQ so visualizers see EQ sculpting!)
    this.analyserMaster = this.audioCtx.createAnalyser();
    this.analyserMaster.fftSize = this.fftSize;
    this.analyserMaster.smoothingTimeConstant = 0.8;

    // Stereo Splitter for Left/Right VU Analysis
    this.splitter = this.audioCtx.createChannelSplitter(2);
    this.analyserLeft = this.audioCtx.createAnalyser();
    this.analyserLeft.fftSize = 1024;
    this.analyserRight = this.audioCtx.createAnalyser();
    this.analyserRight.fftSize = 1024;

    this.eqOutputNode.connect(this.analyserMaster);
    this.eqOutputNode.connect(this.splitter);
    this.splitter.connect(this.analyserLeft, 0);
    this.splitter.connect(this.analyserRight, 1);

    // Feedback-Proof Speaker Output Chain (Soft-Limiter + Volume)
    // Physically connected ONLY for 'player' and 'synth', NEVER for 'loopback' or 'mic'!
    this.speakerLimiter = this.audioCtx.createDynamicsCompressor();
    this.speakerLimiter.threshold.value = -1.5;
    this.speakerLimiter.knee.value = 6;
    this.speakerLimiter.ratio.value = 12;
    this.speakerLimiter.attack.value = 0.003;
    this.speakerLimiter.release.value = 0.12;

    this.speakerGainNode = this.audioCtx.createGain();
    this.speakerGainNode.gain.value = this.playerVolume;

    this.eqOutputNode.connect(this.speakerLimiter);
    this.speakerLimiter.connect(this.speakerGainNode);
    this.speakerConnected = false;

    // Default start loopback
    await this.setSource('loopback');
  }

  /**
   * Non-destructively insert a series DSP chain (like the 10-Band EQ)
   * between eqInputNode and eqOutputNode without ever touching analysers or Butterchurn.
   */
  insertEQChain(firstNode, lastNode) {
    if (!this.eqInputNode || !this.eqOutputNode || !firstNode || !lastNode) return false;
    try {
      this.eqInputNode.disconnect();
      this.eqInputNode.connect(firstNode);
      lastNode.connect(this.eqOutputNode);
      return true;
    } catch (e) {
      console.error('EQ chain insert failed, restoring direct bypass:', e);
      try { this.eqInputNode.connect(this.eqOutputNode); } catch {}
      return false;
    }
  }

  setSpeakerOutputEnabled(enabled) {
    if (!this.speakerGainNode || !this.audioCtx) return;
    if (enabled && !this.speakerConnected) {
      try {
        this.speakerGainNode.connect(this.audioCtx.destination);
        this.speakerConnected = true;
      } catch (e) {}
    } else if (!enabled && this.speakerConnected) {
      try {
        this.speakerGainNode.disconnect(this.audioCtx.destination);
        this.speakerConnected = false;
      } catch (e) {}
    }
  }

  setPlayerVolume(vol) {
    this.playerVolume = Math.max(0, Math.min(1.0, vol));
    if (this.speakerGainNode && this.audioCtx) {
      this.speakerGainNode.gain.setTargetAtTime(this.playerVolume, this.audioCtx.currentTime, 0.015);
    }
  }

  /**
   * Bind an HTMLAudioElement once for the Built-In Local Lossless & Radio Player
   */
  bindPlayerElement(audioEl) {
    if (!audioEl || !this.audioCtx) return;
    if (this.playerAudioEl === audioEl && this.playerMediaSource) return;
    this.playerAudioEl = audioEl;
    try {
      this.playerMediaSource = this.audioCtx.createMediaElementSource(audioEl);
    } catch (e) {
      console.warn('MediaElementSource bind warning:', e);
    }
  }

  async setSource(sourceType) {
    this.stopCurrentSource();
    this.currentSourceType = sourceType;

    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      try { await this.audioCtx.resume(); } catch (e) {}
    }

    // Strict feedback protection: ONLY built-in player & demo synth may drive audioCtx.destination
    this.setSpeakerOutputEnabled(sourceType === 'player' || sourceType === 'synth');

    if (sourceType === 'player') {
      if (this.playerMediaSource) {
        try {
          this.playerMediaSource.connect(this.gainNode);
          this.sourceNode = this.playerMediaSource;
        } catch (e) {}
      }
      this.notifySourceChange();
      return true;
    }

    if (sourceType === 'loopback') {
      try {
        let stream = null;
        if (window.winampNext && window.winampNext.audio) {
          const sources = await window.winampNext.audio.getDesktopSources();
          if (sources && sources.length > 0) {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: { mandatory: { chromeMediaSource: 'desktop' } },
              video: {
                mandatory: {
                  chromeMediaSource: 'desktop',
                  minWidth: 1,
                  maxWidth: 1,
                  minHeight: 1,
                  maxHeight: 1
                }
              }
            });
            stream.getVideoTracks().forEach(track => track.stop());
          }
        }

        if (!stream) {
          console.warn('Desktop loopback unavailable, falling back to demo synth');
          return await this.setSource('synth');
        }

        this.currentStream = stream;
        this.sourceNode = this.audioCtx.createMediaStreamSource(stream);
        this.sourceNode.connect(this.gainNode);
        this.notifySourceChange();
        return true;
      } catch (err) {
        console.warn('Failed to start loopback stream:', err);
        return await this.setSource('synth');
      }
    } else if (sourceType === 'mic') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        this.currentStream = stream;
        this.sourceNode = this.audioCtx.createMediaStreamSource(stream);
        this.sourceNode.connect(this.gainNode);
        this.notifySourceChange();
        return true;
      } catch (err) {
        console.error('Failed to capture microphone:', err);
        return await this.setSource('synth');
      }
    } else if (sourceType === 'synth') {
      this.startDemoSynth();
      this.notifySourceChange();
      return true;
    }

    this.notifySourceChange();
    return false;
  }

  stopCurrentSource() {
    if (this.currentStream) {
      this.currentStream.getTracks().forEach(track => track.stop());
      this.currentStream = null;
    }
    if (this.sourceNode) {
      try { this.sourceNode.disconnect(this.gainNode); } catch {}
      this.sourceNode = null;
    }
    if (this.synthInterval) {
      clearInterval(this.synthInterval);
      this.synthInterval = null;
    }
  }

  setGain(val) {
    this.gain = Math.max(0.1, Math.min(5.0, val));
    if (this.gainNode && this.audioCtx) {
      this.gainNode.gain.setTargetAtTime(this.gain, this.audioCtx.currentTime, 0.015);
    }
  }

  startDemoSynth() {
    const synthMaster = this.audioCtx.createGain();
    synthMaster.gain.value = 0.45;
    synthMaster.connect(this.gainNode);
    this.sourceNode = synthMaster;

    const chords = [
      [220, 277.18, 329.63, 440],
      [174.61, 220, 261.63, 349.23],
      [196, 246.94, 293.66, 392],
      [146.83, 174.61, 220, 293.66]
    ];

    let chordIndex = 0;
    const playChord = () => {
      if (this.currentSourceType !== 'synth' || !this.audioCtx) return;
      const freqs = chords[chordIndex % chords.length];
      chordIndex++;
      const now = this.audioCtx.currentTime;

      freqs.forEach((freq, idx) => {
        const osc = this.audioCtx.createOscillator();
        const g = this.audioCtx.createGain();
        const filter = this.audioCtx.createBiquadFilter();

        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1200 + Math.sin(Date.now() * 0.002) * 800, now);

        g.gain.setValueAtTime(0.001, now);
        g.gain.exponentialRampToValueAtTime(0.08, now + 0.4);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

        osc.connect(filter);
        filter.connect(g);
        g.connect(synthMaster);

        osc.start();
        osc.stop(now + 3.3);
      });

      const kickOsc = this.audioCtx.createOscillator();
      const kickGain = this.audioCtx.createGain();
      kickOsc.frequency.setValueAtTime(110, now);
      kickOsc.frequency.exponentialRampToValueAtTime(35, now + 0.35);
      kickGain.gain.setValueAtTime(0.35, now);
      kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

      kickOsc.connect(kickGain);
      kickGain.connect(synthMaster);
      kickOsc.start();
      kickOsc.stop(now + 0.45);
    };

    playChord();
    this.synthInterval = setInterval(playChord, 1800);
  }

  update(now = performance.now()) {
    if (!this.analyserMaster) return this.updateResult;

    const dt = Math.min(0.08, (now - this.lastUpdateTime) / 1000);
    this.lastUpdateTime = now;
    const dtScale = dt * 60;

    this.analyserMaster.getByteFrequencyData(this.freqData);
    this.analyserMaster.getByteTimeDomainData(this.timeData);

    if (this.analyserLeft && this.analyserRight) {
      this.analyserLeft.getByteTimeDomainData(this.timeDataLeft);
      this.analyserRight.getByteTimeDomainData(this.timeDataRight);
    }

    // Bass (bins 1..9: ~23Hz-210Hz), Mid (9..48: ~210Hz-1.1kHz), Treble (48..180: ~1.1kHz-4.2kHz)
    let bassSum = 0;
    for (let i = 1; i < 9; i++) bassSum += this.freqData[i];
    this.bassEnergy = bassSum / (8 * 255);

    let midSum = 0;
    for (let i = 9; i < 48; i++) midSum += this.freqData[i];
    this.midEnergy = midSum / (39 * 255);

    let trebleSum = 0;
    for (let i = 48; i < 180; i++) trebleSum += this.freqData[i];
    this.trebleEnergy = trebleSum / (132 * 255);

    // Fast spectral centroid (brightness 0..1 for Auto-Vibe Director)
    let weightedSum = 0;
    let magSum = 0;
    for (let i = 1; i < 160; i += 2) {
      const mag = this.freqData[i];
      weightedSum += i * mag;
      magSum += mag;
    }
    this.spectralCentroid = magSum > 10 ? Math.min(1, (weightedSum / magSum) / 100) : 0.25;
    this.isSilent = (bassSum + midSum) < 18;

    // Fast subsampled stereo RMS & Peak
    let sumL = 0, peakL = 0;
    const lenL = this.timeDataLeft.length;
    for (let i = 0; i < lenL; i += 4) {
      const norm = (this.timeDataLeft[i] - 128) * 0.0078125;
      sumL += norm * norm;
      const absVal = norm < 0 ? -norm : norm;
      if (absVal > peakL) peakL = absVal;
    }
    const rmsL = Math.sqrt(sumL / (lenL * 0.25));

    let sumR = 0, peakR = 0;
    const lenR = this.timeDataRight.length;
    for (let i = 0; i < lenR; i += 4) {
      const norm = (this.timeDataRight[i] - 128) * 0.0078125;
      sumR += norm * norm;
      const absVal = norm < 0 ? -norm : norm;
      if (absVal > peakR) peakR = absVal;
    }
    const rmsR = Math.sqrt(sumR / (lenR * 0.25));

    // Delta-time normalized peak gravity (consistent across 60Hz, 144Hz, 240Hz)
    const gravity = 0.014 * dtScale;
    if (peakL >= this.peakLeft) {
      this.peakLeft = peakL;
      this.peakLeftDecay = 0;
    } else {
      this.peakLeftDecay += gravity;
      this.peakLeft = Math.max(0, this.peakLeft - this.peakLeftDecay * dtScale);
    }

    if (peakR >= this.peakRight) {
      this.peakRight = peakR;
      this.peakRightDecay = 0;
    } else {
      this.peakRightDecay += gravity;
      this.peakRight = Math.max(0, this.peakRight - this.peakRightDecay * dtScale);
    }

    const r = this.updateResult;
    r.rms = rmsL > rmsR ? rmsL : rmsR;
    r.bassEnergy = this.bassEnergy;
    r.midEnergy = this.midEnergy;
    r.trebleEnergy = this.trebleEnergy;
    r.spectralCentroid = this.spectralCentroid;
    r.isSilent = this.isSilent;
    r.rmsLeft = rmsL;
    r.rmsRight = rmsR;
    r.peakLeft = this.peakLeft;
    r.peakRight = this.peakRight;
    r.currentPeakLeft = peakL;
    r.currentPeakRight = peakR;

    return r;
  }

  getAudioNode() {
    return this.eqOutputNode || this.gainNode;
  }
}

window.AudioEngine = AudioEngine;
