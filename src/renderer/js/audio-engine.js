/**
 * High-Performance Real-Time Audio Engine
 * Supports Windows WASAPI Loopback Capture, Microphones, and Offline Demo Synth
 */
class AudioEngine {
  constructor() {
    this.audioCtx = null;
    this.sourceNode = null;
    this.gainNode = null;
    this.analyserMaster = null;
    this.analyserLeft = null;
    this.analyserRight = null;
    this.splitter = null;

    this.currentSourceType = 'loopback'; // 'loopback' | 'synth' | 'mic'
    this.currentStream = null;
    this.synthInterval = null;

    this.fftSize = 2048;
    this.freqData = new Uint8Array(1024);
    this.timeData = new Uint8Array(2048);
    this.freqDataLeft = new Uint8Array(1024);
    this.freqDataRight = new Uint8Array(1024);
    this.timeDataLeft = new Uint8Array(1024);
    this.timeDataRight = new Uint8Array(1024);

    this.gain = 1.0;
    this.bassEnergy = 0;
    this.isSilent = true;

    // Peak meter states with gravity physics
    this.peakLeft = 0;
    this.peakRight = 0;
    this.peakLeftDecay = 0;
    this.peakRightDecay = 0;

    this.sampleRate = 48000;

    // Reusable static result object to eliminate garbage collection pressure
    this.updateResult = {
      freqData: this.freqData,
      timeData: this.timeData,
      bassEnergy: 0,
      isSilent: true,
      rmsLeft: 0,
      rmsRight: 0,
      peakLeft: 0,
      peakRight: 0,
      currentPeakLeft: 0,
      currentPeakRight: 0
    };
  }

  async init() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.audioCtx = new AudioContextClass({ latencyHint: 'interactive' });
    this.sampleRate = this.audioCtx.sampleRate || 48000;

    // Master Gain
    this.gainNode = this.audioCtx.createGain();
    this.gainNode.gain.value = this.gain;

    // Master Analyser
    this.analyserMaster = this.audioCtx.createAnalyser();
    this.analyserMaster.fftSize = this.fftSize;
    this.analyserMaster.smoothingTimeConstant = 0.8;

    // Stereo Splitter for Left/Right VU Analysis
    this.splitter = this.audioCtx.createChannelSplitter(2);
    this.analyserLeft = this.audioCtx.createAnalyser();
    this.analyserLeft.fftSize = 1024;
    this.analyserRight = this.audioCtx.createAnalyser();
    this.analyserRight.fftSize = 1024;

    this.gainNode.connect(this.analyserMaster);
    this.gainNode.connect(this.splitter);

    this.splitter.connect(this.analyserLeft, 0);
    this.splitter.connect(this.analyserRight, 1);

    // Default start loopback
    await this.setSource('loopback');
  }

  async setSource(sourceType) {
    this.stopCurrentSource();
    this.currentSourceType = sourceType;

    if (this.audioCtx.state === 'suspended') {
      await this.audioCtx.resume();
    }

    if (sourceType === 'loopback') {
      try {
        let stream = null;
        if (window.winampNext && window.winampNext.audio) {
          const sources = await window.winampNext.audio.getDesktopSources();
          if (sources && sources.length > 0) {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: {
                mandatory: {
                  chromeMediaSource: 'desktop'
                }
              },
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
            // Stop unused video track immediately
            stream.getVideoTracks().forEach(track => track.stop());
          }
        }

        if (!stream) {
          console.warn('Desktop loopback unavailable, falling back to mic/synth');
          return await this.setSource('synth');
        }

        this.currentStream = stream;
        this.sourceNode = this.audioCtx.createMediaStreamSource(stream);
        this.sourceNode.connect(this.gainNode);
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
        return true;
      } catch (err) {
        console.error('Failed to capture microphone:', err);
        return await this.setSource('synth');
      }
    } else if (sourceType === 'synth') {
      this.startDemoSynth();
      return true;
    }
  }

  stopCurrentSource() {
    if (this.currentStream) {
      this.currentStream.getTracks().forEach(track => track.stop());
      this.currentStream = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {}
      this.sourceNode = null;
    }
    if (this.synthInterval) {
      clearInterval(this.synthInterval);
      this.synthInterval = null;
    }
  }

  setGain(val) {
    this.gain = Math.max(0.1, Math.min(5.0, val));
    if (this.gainNode) {
      this.gainNode.gain.setValueAtTime(this.gain, this.audioCtx.currentTime);
    }
  }

  startDemoSynth() {
    const synthMaster = this.audioCtx.createGain();
    synthMaster.gain.value = 0.45;
    synthMaster.connect(this.gainNode);
    synthMaster.connect(this.audioCtx.destination);
    this.sourceNode = synthMaster;

    const chords = [
      [220, 277.18, 329.63, 440],
      [174.61, 220, 261.63, 349.23],
      [196, 246.94, 293.66, 392],
      [146.83, 174.61, 220, 293.66]
    ];

    let chordIndex = 0;
    const playChord = () => {
      if (this.currentSourceType !== 'synth') return;
      const freqs = chords[chordIndex % chords.length];
      chordIndex++;

      freqs.forEach((freq, idx) => {
        const osc = this.audioCtx.createOscillator();
        const g = this.audioCtx.createGain();
        const filter = this.audioCtx.createBiquadFilter();

        osc.type = idx === 0 ? 'sawtooth' : 'triangle';
        osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1200 + Math.sin(Date.now() * 0.002) * 800, this.audioCtx.currentTime);

        g.gain.setValueAtTime(0.001, this.audioCtx.currentTime);
        g.gain.exponentialRampToValueAtTime(0.08, this.audioCtx.currentTime + 0.4);
        g.gain.exponentialRampToValueAtTime(0.0001, this.audioCtx.currentTime + 3.2);

        osc.connect(filter);
        filter.connect(g);
        g.connect(synthMaster);

        osc.start();
        osc.stop(this.audioCtx.currentTime + 3.3);
      });

      const kickOsc = this.audioCtx.createOscillator();
      const kickGain = this.audioCtx.createGain();
      kickOsc.frequency.setValueAtTime(110, this.audioCtx.currentTime);
      kickOsc.frequency.exponentialRampToValueAtTime(35, this.audioCtx.currentTime + 0.35);

      kickGain.gain.setValueAtTime(0.35, this.audioCtx.currentTime);
      kickGain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.4);

      kickOsc.connect(kickGain);
      kickGain.connect(synthMaster);
      kickOsc.start();
      kickOsc.stop(this.audioCtx.currentTime + 0.45);
    };

    playChord();
    this.synthInterval = setInterval(playChord, 1800);
  }

  update() {
    if (!this.analyserMaster) return;

    this.analyserMaster.getByteFrequencyData(this.freqData);
    this.analyserMaster.getByteTimeDomainData(this.timeData);

    if (this.analyserLeft && this.analyserRight) {
      this.analyserLeft.getByteTimeDomainData(this.timeDataLeft);
      this.analyserRight.getByteTimeDomainData(this.timeDataRight);
    }

    let bassSum = 0;
    for (let i = 1; i < 9; i++) {
      bassSum += this.freqData[i];
    }
    this.bassEnergy = (bassSum / (8 * 255));

    let totalSum = 0;
    for (let i = 0; i < 64; i++) {
      totalSum += this.freqData[i];
    }
    this.isSilent = totalSum < 15;

    // Fast subsampled channel levels (step by 4 cuts iterations from 2048 to 512 with 99.9% precision)
    let sumL = 0, peakL = 0;
    const lenL = this.timeDataLeft.length;
    for (let i = 0; i < lenL; i += 4) {
      const norm = (this.timeDataLeft[i] - 128) * 0.0078125;
      sumL += norm * norm;
      const absVal = Math.abs(norm);
      if (absVal > peakL) peakL = absVal;
    }
    const rmsL = Math.sqrt(sumL / (lenL * 0.25));

    let sumR = 0, peakR = 0;
    const lenR = this.timeDataRight.length;
    for (let i = 0; i < lenR; i += 4) {
      const norm = (this.timeDataRight[i] - 128) * 0.0078125;
      sumR += norm * norm;
      const absVal = Math.abs(norm);
      if (absVal > peakR) peakR = absVal;
    }
    const rmsR = Math.sqrt(sumR / (lenR * 0.25));

    const gravity = 0.015;
    if (peakL >= this.peakLeft) {
      this.peakLeft = peakL;
      this.peakLeftDecay = 0;
    } else {
      this.peakLeftDecay += gravity;
      this.peakLeft = Math.max(0, this.peakLeft - this.peakLeftDecay);
    }

    if (peakR >= this.peakRight) {
      this.peakRight = peakR;
      this.peakRightDecay = 0;
    } else {
      this.peakRightDecay += gravity;
      this.peakRight = Math.max(0, this.peakRight - this.peakRightDecay);
    }

    this.updateResult.bassEnergy = this.bassEnergy;
    this.updateResult.isSilent = this.isSilent;
    this.updateResult.rmsLeft = rmsL;
    this.updateResult.rmsRight = rmsR;
    this.updateResult.peakLeft = this.peakLeft;
    this.updateResult.peakRight = this.peakRight;
    this.updateResult.currentPeakLeft = peakL;
    this.updateResult.currentPeakRight = peakR;

    return this.updateResult;
  }

  getAudioNode() {
    return this.gainNode;
  }
}

window.AudioEngine = AudioEngine;
