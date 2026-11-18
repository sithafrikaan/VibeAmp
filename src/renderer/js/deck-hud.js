/**
 * VibeAmp v3.0 • Zero-Reflow Deck HUD, Timeline Scrubber & GPU Compositor VU Meters
 * - GPU transform: scaleX() / translateX() VU meters (zero layout thrash at 60-240Hz!)
 * - Cached lastTrackKey & lastArtUrl (eliminates redundant Base64 image decodes & getImageData!)
 * - Real Track Progress Bar with elapsed/duration readout & click-to-seek (SMTC + Local Player)
 */
class DeckHUD {
  constructor(ultraBlurEngine) {
    this.ultraBlur = ultraBlurEngine;

    this.titleEl = document.getElementById('track-title');
    this.artistEl = document.getElementById('track-artist');
    this.albumEl = document.getElementById('track-album');
    this.albumArtThumb = document.getElementById('album-art-thumb');
    this.albumArtPlaceholder = document.getElementById('album-art-placeholder');
    this.artFocusImg = document.getElementById('art-focus-img');
    this.artFocusVinyl = document.getElementById('art-focus-vinyl');

    this.sampleRateBadge = document.getElementById('stream-sample-rate');
    this.sourceAppBadge = document.getElementById('source-app-name');
    this.statusDot = document.getElementById('audio-status-dot');

    this.btnPrev = document.getElementById('btn-prev');
    this.btnPlayPause = document.getElementById('btn-play-pause');
    this.btnNext = document.getElementById('btn-next');
    this.playPauseIcon = document.getElementById('play-pause-icon');

    // Progress Scrubber Elements (v3.0)
    this.progressWrap = document.getElementById('deck-progress-wrap');
    this.progressTrack = document.getElementById('deck-progress-track');
    this.progressFill = document.getElementById('deck-progress-fill');
    this.timeElapsedEl = document.getElementById('deck-time-elapsed');
    this.timeDurationEl = document.getElementById('deck-time-duration');

    this.vuPanel = document.getElementById('vu-meter-panel');
    this.vuFillL = document.getElementById('vu-fill-l');
    this.vuFillR = document.getElementById('vu-fill-r');
    this.vuPeakL = document.getElementById('vu-peak-l');
    this.vuPeakR = document.getElementById('vu-peak-r');
    this.vuDbL = document.getElementById('vu-db-l');
    this.vuDbR = document.getElementById('vu-db-r');

    this.currentTrack = null;
    this.isPlaying = false;
    this.vuStyle = 'segmented';
    this.artworkCache = new Map();

    // Timeline interpolation state
    this.timelinePosition = 0;
    this.timelineDuration = 0;
    this.timelineAnchorMs = performance.now();
    this.lastProgressDrawMs = 0;
    this.lastElapsedStr = '';
    this.lastDurStr = '';
    this.lastProgressRatio = -1;

    // External transport / seek hook (set by app.js for Local Player routing)
    this.onTransportCommand = null;
    this.onSeekCommand = null;

    // High-performance DOM caching
    this.lastTrackKey = '';
    this.lastArtUrl = '';
    this.lastIsPlayingIcon = null;
    this.lastPctL = -1;
    this.lastPctR = -1;
    this.lastPeakPctL = -1;
    this.lastPeakPctR = -1;
    this.lastDbStrL = '';
    this.lastDbStrR = '';
    this.lastSilentState = null;

    this.initEvents();
  }

  initEvents() {
    if (this.btnPrev) {
      this.btnPrev.addEventListener('click', () => this.dispatchTransport('previous'));
    }
    if (this.btnPlayPause) {
      this.btnPlayPause.addEventListener('click', () => this.dispatchTransport('toggle'));
    }
    if (this.btnNext) {
      this.btnNext.addEventListener('click', () => this.dispatchTransport('next'));
    }
    if (this.vuPanel) {
      this.vuPanel.addEventListener('click', () => this.cycleVUMeterStyle());
    }
    if (this.progressTrack) {
      this.progressTrack.addEventListener('click', (e) => {
        if (this.timelineDuration <= 0) return;
        const rect = this.progressTrack.getBoundingClientRect();
        if (!rect.width) return;
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const targetSec = ratio * this.timelineDuration;
        this.setTimeline(targetSec, this.timelineDuration, this.isPlaying);
        if (this.onSeekCommand) {
          this.onSeekCommand(targetSec);
        } else if (window.winampNext && window.winampNext.smtc && window.winampNext.smtc.seek) {
          window.winampNext.smtc.seek(targetSec);
        }
      });
    }
  }

  async dispatchTransport(action) {
    if (this.onTransportCommand) {
      const handled = await this.onTransportCommand(action);
      if (handled) return;
    }
    if (window.winampNext && window.winampNext.smtc) {
      await window.winampNext.smtc.sendCommand(action);
    }
  }

  setVUMeterStyle(style) {
    this.vuStyle = style;
    if (this.vuPanel) {
      this.vuPanel.classList.remove('style-segmented', 'style-classic', 'style-minimal');
      this.vuPanel.classList.add(`style-${style}`);
    }
  }

  cycleVUMeterStyle() {
    const styles = ['segmented', 'classic'];
    const nextIdx = (styles.indexOf(this.vuStyle) + 1) % styles.length;
    this.setVUMeterStyle(styles[nextIdx]);
    document.querySelectorAll('#vu-style-selector .style-card').forEach(c => {
      c.classList.toggle('active', c.dataset.vuStyle === this.vuStyle);
    });
  }

  static formatTime(sec) {
    if (!isFinite(sec) || sec < 0) return '0:00';
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, '0')}`;
  }

  setTimeline(position, duration, isPlaying) {
    if (typeof position === 'number' && isFinite(position) && position >= 0) {
      this.timelinePosition = position;
      this.timelineAnchorMs = performance.now();
    }
    if (typeof duration === 'number' && isFinite(duration) && duration >= 0) {
      this.timelineDuration = duration;
    }
    if (typeof isPlaying === 'boolean') {
      this.isPlaying = isPlaying;
      this.updatePlayPauseIcon(isPlaying);
    }
    this.updateProgressUI(performance.now(), true);
  }

  getCurrentPosition(now = performance.now()) {
    let pos = this.timelinePosition;
    if (this.isPlaying) {
      pos += Math.max(0, (now - this.timelineAnchorMs) / 1000);
    }
    if (this.timelineDuration > 0 && pos > this.timelineDuration) {
      pos = this.timelineDuration;
    }
    return pos;
  }

  updateProgressUI(now = performance.now(), force = false) {
    if (!this.progressWrap) return;
    if (!force && (now - this.lastProgressDrawMs < 200)) return;
    this.lastProgressDrawMs = now;

    const dur = this.timelineDuration;
    if (dur <= 1) {
      if (this.progressWrap.classList.contains('active')) {
        this.progressWrap.classList.remove('active');
      }
      return;
    }

    if (!this.progressWrap.classList.contains('active')) {
      this.progressWrap.classList.add('active');
    }

    const pos = this.getCurrentPosition(now);
    const ratio = Math.max(0, Math.min(1, pos / dur));

    if (this.progressFill && (force || Math.abs(ratio - this.lastProgressRatio) >= 0.002)) {
      this.lastProgressRatio = ratio;
      this.progressFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    const elapsedStr = DeckHUD.formatTime(pos);
    const durStr = DeckHUD.formatTime(dur);
    if (this.timeElapsedEl && elapsedStr !== this.lastElapsedStr) {
      this.lastElapsedStr = elapsedStr;
      this.timeElapsedEl.textContent = elapsedStr;
    }
    if (this.timeDurationEl && durStr !== this.lastDurStr) {
      this.lastDurStr = durStr;
      this.timeDurationEl.textContent = durStr;
    }
  }

  updateTimelineDelta(timeline) {
    if (!timeline) return;
    if (this.currentTrack && timeline.status) {
      this.currentTrack.status = timeline.status;
    }
    const playing = timeline.status ? (timeline.status === 'Playing') : this.isPlaying;
    this.setTimeline(
      typeof timeline.position === 'number' ? timeline.position : this.timelinePosition,
      typeof timeline.duration === 'number' ? timeline.duration : this.timelineDuration,
      playing
    );
  }

  updateTrack(track) {
    if (!track) return;
    this.currentTrack = track;

    const playing = track.status === 'Playing';
    this.isPlaying = playing;
    this.updatePlayPauseIcon(playing);

    if (typeof track.position === 'number' || typeof track.duration === 'number') {
      this.setTimeline(track.position || 0, track.duration || 0, playing);
    }

    const trackKey = `${track.title || ''}|${track.artist || ''}|${track.albumTitle || ''}|${track.sourceApp || ''}`;
    const isSameTrack = (trackKey === this.lastTrackKey);
    this.lastTrackKey = trackKey;

    // Only update text/marquee/artwork DOM when the track actually changed!
    if (!isSameTrack) {
      const titleText = track.title || 'System Audio Playing';
      this.titleEl.textContent = titleText;

      // Schedule marquee check in next rAF to avoid forced sync reflow right after DOM write
      requestAnimationFrame(() => {
        if (!this.titleEl || !this.titleEl.parentElement) return;
        const parentWidth = this.titleEl.parentElement.clientWidth || 200;
        this.titleEl.classList.toggle('scrolling', this.titleEl.scrollWidth > parentWidth);
      });

      this.artistEl.textContent = track.artist || 'Windows Loopback Audio';
      this.albumEl.textContent = track.albumTitle || 'Real-time System Capture';

      let sourceName = 'WASAPI';
      let isLiveStream = !!track.isRadio;

      if (track.sourceApp) {
        const cleanName = track.sourceApp.replace(/\.exe$/i, '').split('!')[0].toLowerCase();
        if (cleanName.includes('vibeamp radio')) sourceName = 'VIBEAMP RADIO';
        else if (cleanName.includes('vibeamp deck')) sourceName = 'VIBEAMP DECK';
        else if (cleanName.includes('spotify')) sourceName = 'SPOTIFY';
        else if (cleanName.includes('chrome') || cleanName.includes('msedge') || cleanName.includes('brave') || cleanName.includes('firefox')) {
          sourceName = 'WEB STREAM';
          if (titleText.toLowerCase().includes('live') || titleText.toLowerCase().includes('stream') || !track.artist) {
            isLiveStream = true;
          }
        } else if (cleanName.includes('vlc')) sourceName = 'VLC';
        else sourceName = cleanName.toUpperCase().slice(0, 14);
      }

      if (this.sourceAppBadge) {
        this.sourceAppBadge.textContent = isLiveStream ? 'LIVE STREAM' : sourceName;
        this.sourceAppBadge.classList.toggle('live', isLiveStream);
      }

      if (this.btnPrev && this.btnNext) {
        const disableSkip = isLiveStream && !track.isLocalPlayer;
        this.btnPrev.disabled = disableSkip;
        this.btnNext.disabled = disableSkip;
      }

      this.resolveAlbumArt(track);
    } else if (track.hasThumbnail && track.thumbnail && track.thumbnail !== this.lastArtUrl) {
      this.displayArtwork(track.thumbnail);
    }
  }

  async resolveAlbumArt(track) {
    if (track.hasThumbnail && track.thumbnail) {
      this.displayArtwork(track.thumbnail);
      return;
    }

    const artist = track.artist ? track.artist.trim() : '';
    const title = track.title ? track.title.trim() : '';

    if (!artist || !title || track.isRadio || artist.toLowerCase() === 'windows loopback audio' || artist.toLowerCase() === 'spotify' || artist.toLowerCase() === 'local lossless deck') {
      this.showVinylFallback();
      return;
    }

    const cleanTitle = title.replace(/\s*[\(\[](feat|ft|remastered|version|lossless).*?[\)\]]/gi, '').trim();
    const queryKey = `${artist} - ${cleanTitle}`.toLowerCase();

    if (this.artworkCache.has(queryKey)) {
      const cachedUrl = this.artworkCache.get(queryKey);
      if (cachedUrl) this.displayArtwork(cachedUrl);
      else this.showVinylFallback();
      return;
    }

    try {
      const endpoint = `https://itunes.apple.com/search?term=${encodeURIComponent(artist + ' ' + cleanTitle)}&entity=song&limit=1`;
      const res = await fetch(endpoint);
      if (res.ok) {
        const data = await res.json();
        if (data.resultCount > 0 && data.results[0].artworkUrl100) {
          const highResUrl = data.results[0].artworkUrl100.replace('100x100bb', '600x600bb');
          this.artworkCache.set(queryKey, highResUrl);
          this.displayArtwork(highResUrl);
          return;
        }
      }
    } catch (e) {}

    this.artworkCache.set(queryKey, null);
    this.showVinylFallback();
  }

  displayArtwork(url) {
    if (!url || url === this.lastArtUrl) return;
    this.lastArtUrl = url;

    if (this.albumArtThumb) {
      this.albumArtThumb.src = url;
      this.albumArtThumb.style.display = 'block';
    }
    if (this.albumArtPlaceholder) this.albumArtPlaceholder.style.display = 'none';
    if (this.artFocusImg) {
      this.artFocusImg.src = url;
      this.artFocusImg.style.display = 'block';
    }
    if (this.artFocusVinyl) this.artFocusVinyl.style.display = 'none';

    const tempImg = new Image();
    tempImg.crossOrigin = 'Anonymous';
    tempImg.onload = () => {
      if (this.ultraBlur) this.ultraBlur.extractPaletteFromImage(tempImg);
    };
    tempImg.src = url;
  }

  showVinylFallback() {
    this.lastArtUrl = '';
    if (this.albumArtThumb) this.albumArtThumb.style.display = 'none';
    if (this.albumArtPlaceholder) this.albumArtPlaceholder.style.display = 'flex';
    if (this.artFocusImg) this.artFocusImg.style.display = 'none';
    if (this.artFocusVinyl) this.artFocusVinyl.style.display = 'flex';
  }

  updatePlayPauseIcon(isPlaying) {
    if (!this.playPauseIcon || this.lastIsPlayingIcon === isPlaying) return;
    this.lastIsPlayingIcon = isPlaying;
    this.playPauseIcon.innerHTML = isPlaying
      ? '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>'
      : '<path d="M8 5v14l11-7z"/>';
  }

  setIdleState() {
    if (this.statusDot) this.statusDot.classList.add('idle');
    this.updatePlayPauseIcon(false);
  }

  setActiveState() {
    if (this.statusDot) this.statusDot.classList.remove('idle');
  }

  setSampleRate(rate, sourceType) {
    if (!this.sampleRateBadge) return;
    const khz = (rate / 1000).toFixed(1);
    const labelMap = { synth: 'SYNTH', mic: 'MIC', player: 'DIRECT DSP', loopback: 'WASAPI' };
    this.sampleRateBadge.textContent = `${khz} kHz • 24-bit • ${labelMap[sourceType] || 'WASAPI'}`;
  }

  updateVUMeter(audioData) {
    if (!audioData) return;

    const rmsL = audioData.rmsLeft || 0;
    const rmsR = audioData.rmsRight || 0;
    const peakL = audioData.peakLeft || 0;
    const peakR = audioData.peakRight || 0;

    const dbL = rmsL <= 0.0001 ? -Infinity : 20 * Math.log10(rmsL);
    const dbR = rmsR <= 0.0001 ? -Infinity : 20 * Math.log10(rmsR);
    const peakDbL = peakL <= 0.0001 ? -Infinity : 20 * Math.log10(peakL);
    const peakDbR = peakR <= 0.0001 ? -Infinity : 20 * Math.log10(peakR);

    const pctL = (dbL === -Infinity || dbL < -40) ? 0 : Math.min(100, Math.max(0, ((dbL + 40) / 40) * 100));
    const pctR = (dbR === -Infinity || dbR < -40) ? 0 : Math.min(100, Math.max(0, ((dbR + 40) / 40) * 100));
    const peakPctL = (peakDbL === -Infinity || peakDbL < -40) ? 0 : Math.min(100, Math.max(0, ((peakDbL + 40) / 40) * 100));
    const peakPctR = (peakDbR === -Infinity || peakDbR < -40) ? 0 : Math.min(100, Math.max(0, ((peakDbR + 40) / 40) * 100));

    // GPU Compositor-only transform: scaleX() / left-free transforms (ZERO layout reflow!)
    if (this.vuFillL && Math.abs(pctL - this.lastPctL) >= 0.5) {
      this.lastPctL = pctL;
      this.vuFillL.style.transform = `scaleX(${(pctL * 0.01).toFixed(3)})`;
    }
    if (this.vuFillR && Math.abs(pctR - this.lastPctR) >= 0.5) {
      this.lastPctR = pctR;
      this.vuFillR.style.transform = `scaleX(${(pctR * 0.01).toFixed(3)})`;
    }
    if (this.vuPeakL && Math.abs(peakPctL - this.lastPeakPctL) >= 0.5) {
      this.lastPeakPctL = peakPctL;
      this.vuPeakL.style.left = `${peakPctL.toFixed(1)}%`;
    }
    if (this.vuPeakR && Math.abs(peakPctR - this.lastPeakPctR) >= 0.5) {
      this.lastPeakPctR = peakPctR;
      this.vuPeakR.style.left = `${peakPctR.toFixed(1)}%`;
    }

    const strL = (dbL === -Infinity || dbL < -40) ? '-∞ dB' : (dbL >= -0.5 ? '0.0 dB' : `${dbL.toFixed(1)} dB`);
    const strR = (dbR === -Infinity || dbR < -40) ? '-∞ dB' : (dbR >= -0.5 ? '0.0 dB' : `${dbR.toFixed(1)} dB`);

    if (this.vuDbL && strL !== this.lastDbStrL) {
      this.lastDbStrL = strL;
      this.vuDbL.textContent = strL;
    }
    if (this.vuDbR && strR !== this.lastDbStrR) {
      this.lastDbStrR = strR;
      this.vuDbR.textContent = strR;
    }

    if (this.lastSilentState !== audioData.isSilent) {
      this.lastSilentState = audioData.isSilent;
      if (audioData.isSilent) this.setIdleState();
      else this.setActiveState();
    }
  }
}

window.DeckHUD = DeckHUD;
