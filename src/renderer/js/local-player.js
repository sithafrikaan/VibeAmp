/**
 * VibeAmp v3.0 • Built-In Local Lossless & Curated Internet Radio Player
 * - Plays local FLAC, WAV, MP3, OGG, M4A, OPUS files AND curated SomaFM / Lofi streams
 * - Routes directly into AudioEngine's Live Speaker DSP + 10-Band EQ chain (zero loopback echo!)
 * - Seamless handoff with Deck HUD, Lyrics, Progress Scrubber, and Vibe Log
 */
class LocalPlayerEngine {
  constructor(audioEngine) {
    this.audioEngine = audioEngine;
    this.audioEl = new Audio();
    this.audioEl.crossOrigin = 'anonymous';
    this.audioEl.preload = 'metadata';

    this.playlist = []; // { id, title, artist, album, url, isRadio, duration }
    this.currentIndex = -1;
    this.isActive = false;
    this.isShuffle = false;
    this.isRepeat = false;

    this.onTrackUpdate = null;
    this.onStateChange = null;

    // Curated Zero-Key Audiophile Internet Radio Stations (SomaFM — open CORS/HTTP)
    this.radioStations = [
      { id: 'radio-groovesalad', title: 'Groove Salad', artist: 'SomaFM Ambient / Downtempo', album: 'Internet Radio • 128k AAC', url: 'https://ice2.somafm.com/groovesalad-128-mp3', isRadio: true },
      { id: 'radio-defcon', title: 'DEF CON Radio', artist: 'SomaFM Cyber / Electronic', album: 'Internet Radio • Live', url: 'https://ice2.somafm.com/defcon-128-mp3', isRadio: true },
      { id: 'radio-spacestation', title: 'Space Station Soma', artist: 'SomaFM Deep Space Electronica', album: 'Internet Radio • Live', url: 'https://ice2.somafm.com/spacestation-128-mp3', isRadio: true },
      { id: 'radio-vaporwaves', title: 'Vaporwaves', artist: 'SomaFM Synthwave / Retro', album: 'Internet Radio • Live', url: 'https://ice2.somafm.com/vaporwaves-128-mp3', isRadio: true },
      { id: 'radio-lush', title: 'Lush', artist: 'SomaFM Sensuous Vocals & Chill', album: 'Internet Radio • Live', url: 'https://ice2.somafm.com/lush-128-mp3', isRadio: true },
      { id: 'radio-dronezone', title: 'Drone Zone', artist: 'SomaFM Atmospheric Focus', album: 'Internet Radio • Live', url: 'https://ice2.somafm.com/dronezone-128-mp3', isRadio: true }
    ];

    this.bindAudioEvents();
  }

  bindAudioEvents() {
    this.audioEl.addEventListener('ended', () => {
      if (this.isRepeat) {
        this.audioEl.currentTime = 0;
        this.audioEl.play().catch(() => {});
      } else {
        this.next();
      }
    });

    this.audioEl.addEventListener('play', () => this.emitTrackState());
    this.audioEl.addEventListener('pause', () => this.emitTrackState());
    this.audioEl.addEventListener('loadedmetadata', () => this.emitTrackState());
    this.audioEl.addEventListener('error', () => {
      if (this.onStateChange) this.onStateChange('error');
    });
  }

  init() {
    if (this.audioEngine && this.audioEngine.audioCtx) {
      this.audioEngine.bindPlayerElement(this.audioEl);
    }
  }

  parseFilename(filename) {
    const clean = filename.replace(/\.[^/.]+$/, '').replace(/^\d+[\s._-]+/, '').trim();
    const parts = clean.split(/\s+[-–]\s+/);
    if (parts.length >= 2) {
      return { artist: parts[0].trim(), title: parts.slice(1).join(' - ').trim() };
    }
    return { artist: 'Local Lossless Deck', title: clean || 'Audio Track' };
  }

  addLocalFiles(fileEntries = []) {
    let added = 0;
    fileEntries.forEach(entry => {
      let url = '';
      let name = '';
      if (entry instanceof File) {
        url = URL.createObjectURL(entry);
        name = entry.name;
      } else if (entry && entry.path) {
        const normalized = entry.path.replace(/\\/g, '/');
        url = encodeURI(`file:///${normalized.replace(/^\/+/, '')}`);
        name = entry.name || entry.path.split(/[\\/]/).pop();
      }
      if (!url || !name) return;

      const meta = this.parseFilename(name);
      const ext = (name.split('.').pop() || 'AUDIO').toUpperCase();
      this.playlist.push({
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: meta.title,
        artist: meta.artist,
        album: `Local ${ext} • Direct Speaker EQ`,
        url,
        isRadio: false
      });
      added++;
    });

    if (added > 0 && this.currentIndex === -1) {
      this.playIndex(0);
    }
    if (this.onStateChange) this.onStateChange('playlist');
    return added;
  }

  async playStation(stationId) {
    const st = this.radioStations.find(s => s.id === stationId);
    if (!st) return false;
    let idx = this.playlist.findIndex(item => item.id === st.id);
    if (idx === -1) {
      this.playlist.unshift({ ...st });
      idx = 0;
    }
    return await this.playIndex(idx);
  }

  async playIndex(index) {
    if (index < 0 || index >= this.playlist.length) return false;
    this.currentIndex = index;
    const item = this.playlist[index];

    this.init();
    if (this.audioEngine.currentSourceType !== 'player') {
      await this.audioEngine.setSource('player');
    }

    this.isActive = true;
    this.audioEl.src = item.url;
    try {
      await this.audioEl.play();
    } catch (e) {
      console.warn('Local player play error:', e);
    }
    this.emitTrackState();
    if (this.onStateChange) this.onStateChange('playlist');
    return true;
  }

  async togglePlayPause() {
    if (!this.isActive && this.playlist.length > 0) {
      return await this.playIndex(Math.max(0, this.currentIndex));
    }
    if (!this.isActive) return false;
    if (this.audioEl.paused) {
      if (this.audioEngine.currentSourceType !== 'player') {
        await this.audioEngine.setSource('player');
      }
      await this.audioEl.play().catch(() => {});
    } else {
      this.audioEl.pause();
    }
    this.emitTrackState();
    return true;
  }

  async next() {
    if (this.playlist.length === 0) return;
    let nextIdx;
    if (this.isShuffle && this.playlist.length > 1) {
      nextIdx = Math.floor(Math.random() * this.playlist.length);
      if (nextIdx === this.currentIndex) nextIdx = (nextIdx + 1) % this.playlist.length;
    } else {
      nextIdx = (this.currentIndex + 1) % this.playlist.length;
    }
    await this.playIndex(nextIdx);
  }

  async previous() {
    if (this.playlist.length === 0) return;
    if (this.audioEl.currentTime > 3.5) {
      this.audioEl.currentTime = 0;
      this.emitTrackState();
      return;
    }
    const prevIdx = (this.currentIndex - 1 + this.playlist.length) % this.playlist.length;
    await this.playIndex(prevIdx);
  }

  seek(seconds) {
    if (!this.isActive) return;
    const dur = this.audioEl.duration;
    if (isFinite(dur) && dur > 0) {
      this.audioEl.currentTime = Math.max(0, Math.min(dur, seconds));
      this.emitTrackState();
    }
  }

  stopAndReturnToLoopback() {
    this.audioEl.pause();
    this.isActive = false;
    if (this.onStateChange) this.onStateChange('stopped');
  }

  removeItem(index) {
    if (index < 0 || index >= this.playlist.length) return;
    this.playlist.splice(index, 1);
    if (this.currentIndex === index) {
      this.audioEl.pause();
      this.currentIndex = -1;
      this.isActive = false;
    } else if (this.currentIndex > index) {
      this.currentIndex--;
    }
    if (this.onStateChange) this.onStateChange('playlist');
  }

  clearPlaylist() {
    this.audioEl.pause();
    this.playlist = [];
    this.currentIndex = -1;
    this.isActive = false;
    if (this.onStateChange) this.onStateChange('playlist');
  }

  getCurrentTrackPayload() {
    if (!this.isActive || this.currentIndex < 0 || !this.playlist[this.currentIndex]) return null;
    const item = this.playlist[this.currentIndex];
    const dur = isFinite(this.audioEl.duration) ? this.audioEl.duration : 0;
    const pos = isFinite(this.audioEl.currentTime) ? this.audioEl.currentTime : 0;
    return {
      type: 'track_update',
      title: item.title,
      artist: item.artist,
      albumTitle: item.album,
      status: this.audioEl.paused ? 'Paused' : 'Playing',
      sourceApp: item.isRadio ? 'VIBEAMP RADIO' : 'VIBEAMP DECK',
      position: pos,
      duration: item.isRadio ? 0 : dur,
      receivedAt: Date.now(),
      isLocalPlayer: true,
      isRadio: !!item.isRadio,
      hasThumbnail: false,
      thumbnail: ''
    };
  }

  emitTrackState() {
    if (!this.isActive) return;
    const payload = this.getCurrentTrackPayload();
    if (payload && this.onTrackUpdate) {
      this.onTrackUpdate(payload);
    }
  }
}

window.LocalPlayerEngine = LocalPlayerEngine;
