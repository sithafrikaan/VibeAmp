/**
 * Live Track Metadata HUD, SMTC Controls, Automatic High-Res Album Art Fetcher,
 * and Modular Hardware LED VU Meter.
 */
class DeckHUD {
  constructor(ultraBlurEngine) {
    this.ultraBlur = ultraBlurEngine;

    // DOM Elements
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

    // High-performance DOM caching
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
      this.btnPrev.addEventListener('click', () => this.sendSMTC('previous'));
    }
    if (this.btnPlayPause) {
      this.btnPlayPause.addEventListener('click', () => this.sendSMTC('toggle'));
    }
    if (this.btnNext) {
      this.btnNext.addEventListener('click', () => this.sendSMTC('next'));
    }

    if (this.vuPanel) {
      this.vuPanel.addEventListener('click', () => {
        this.cycleVUMeterStyle();
      });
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

    const styleCards = document.querySelectorAll('#vu-style-selector .style-card');
    styleCards.forEach(c => {
      c.classList.toggle('active', c.dataset.vuStyle === this.vuStyle);
    });
  }

  async sendSMTC(action) {
    if (window.winampNext && window.winampNext.smtc) {
      await window.winampNext.smtc.sendCommand(action);
    }
  }

  updateTrack(track) {
    if (!track) return;
    this.currentTrack = track;

    // Title & Marquee
    const titleText = track.title || 'System Audio Playing';
    this.titleEl.textContent = titleText;
    
    const parentWidth = this.titleEl.parentElement ? this.titleEl.parentElement.clientWidth : 200;
    if (this.titleEl.scrollWidth > parentWidth) {
      this.titleEl.classList.add('scrolling');
    } else {
      this.titleEl.classList.remove('scrolling');
    }

    // Artist & Album
    this.artistEl.textContent = track.artist || 'Windows Loopback Audio';
    this.albumEl.textContent = track.albumTitle || 'Real-time System Capture';

    // Source App & Stream Detection
    let sourceName = 'WASAPI';
    let isLiveStream = false;

    if (track.sourceApp) {
      const cleanName = track.sourceApp.replace(/\.exe$/i, '').split('!')[0].toLowerCase();
      if (cleanName.includes('spotify')) {
        sourceName = 'SPOTIFY';
      } else if (cleanName.includes('chrome') || cleanName.includes('msedge') || cleanName.includes('brave') || cleanName.includes('firefox')) {
        sourceName = 'WEB STREAM';
        if (titleText.toLowerCase().includes('live') || titleText.toLowerCase().includes('stream') || !track.artist) {
          isLiveStream = true;
        }
      } else if (cleanName.includes('vlc')) {
        sourceName = 'VLC';
      } else {
        sourceName = cleanName.toUpperCase().slice(0, 12);
      }
    }

    if (this.sourceAppBadge) {
      if (isLiveStream) {
        this.sourceAppBadge.textContent = 'LIVE STREAM';
        this.sourceAppBadge.classList.add('live');
      } else {
        this.sourceAppBadge.textContent = sourceName;
        this.sourceAppBadge.classList.remove('live');
      }
    }

    // Adapt Transport Controls
    if (this.btnPrev && this.btnNext) {
      if (isLiveStream) {
        this.btnPrev.disabled = true;
        this.btnNext.disabled = true;
        this.btnPrev.title = 'Track skipping unavailable on live streams';
        this.btnNext.title = 'Track skipping unavailable on live streams';
      } else {
        this.btnPrev.disabled = false;
        this.btnNext.disabled = false;
        this.btnPrev.title = 'Previous Track (WinRT SMTC)';
        this.btnNext.title = 'Next Track (WinRT SMTC)';
      }
    }

    // Playback state
    this.isPlaying = track.status === 'Playing';
    this.updatePlayPauseIcon(this.isPlaying);

    // Album Art Resolution & Automatic High-Res Fetching
    this.resolveAlbumArt(track);
  }

  async resolveAlbumArt(track) {
    // 1. If SMTC WinRT provided a native base64 thumbnail, use it
    if (track.hasThumbnail && track.thumbnail) {
      this.displayArtwork(track.thumbnail);
      return;
    }

    const artist = track.artist ? track.artist.trim() : '';
    const title = track.title ? track.title.trim() : '';

    if (!artist || !title || artist.toLowerCase() === 'windows loopback audio' || artist.toLowerCase() === 'spotify') {
      this.showVinylFallback();
      return;
    }

    // Clean query (strip feat, remastered, lossless tags)
    const cleanTitle = title.replace(/\s*[\(\[](feat|ft|remastered|version|lossless).*?[\)\]]/gi, '').trim();
    const queryKey = `${artist} - ${cleanTitle}`.toLowerCase();

    // Check Memory Cache
    if (this.artworkCache.has(queryKey)) {
      const cachedUrl = this.artworkCache.get(queryKey);
      if (cachedUrl) {
        this.displayArtwork(cachedUrl);
      } else {
        this.showVinylFallback();
      }
      return;
    }

    // 2. Fetch High-Res Cover from iTunes Search API (Fast, Free, Zero-Key)
    try {
      const endpoint = `https://itunes.apple.com/search?term=${encodeURIComponent(artist + ' ' + cleanTitle)}&entity=song&limit=1`;
      const res = await fetch(endpoint);
      if (res.ok) {
        const data = await res.json();
        if (data.resultCount > 0 && data.results[0].artworkUrl100) {
          // Upscale 100x100 thumbnail to 600x600 high-res cover
          const highResUrl = data.results[0].artworkUrl100.replace('100x100bb', '600x600bb');
          this.artworkCache.set(queryKey, highResUrl);
          this.displayArtwork(highResUrl);
          return;
        }
      }
    } catch (e) {
      console.warn('Online artwork fetch failed:', e);
    }

    // 3. Fallback: Vinyl Disc Animation
    this.artworkCache.set(queryKey, null);
    this.showVinylFallback();
  }

  displayArtwork(url) {
    if (this.albumArtThumb) {
      this.albumArtThumb.src = url;
      this.albumArtThumb.style.display = 'block';
    }
    if (this.albumArtPlaceholder) {
      this.albumArtPlaceholder.style.display = 'none';
    }

    if (this.artFocusImg) {
      this.artFocusImg.src = url;
      this.artFocusImg.style.display = 'block';
    }
    if (this.artFocusVinyl) {
      this.artFocusVinyl.style.display = 'none';
    }

    // Extract dynamic colors for UltraBlur
    const tempImg = new Image();
    tempImg.crossOrigin = 'Anonymous';
    tempImg.onload = () => {
      if (this.ultraBlur) {
        this.ultraBlur.extractPaletteFromImage(tempImg);
      }
    };
    tempImg.src = url;
  }

  showVinylFallback() {
    if (this.albumArtThumb) this.albumArtThumb.style.display = 'none';
    if (this.albumArtPlaceholder) this.albumArtPlaceholder.style.display = 'flex';

    if (this.artFocusImg) this.artFocusImg.style.display = 'none';
    if (this.artFocusVinyl) this.artFocusVinyl.style.display = 'flex';
  }

  updatePlayPauseIcon(isPlaying) {
    if (!this.playPauseIcon) return;
    if (isPlaying) {
      this.playPauseIcon.innerHTML = '<path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>';
    } else {
      this.playPauseIcon.innerHTML = '<path d="M8 5v14l11-7z"/>';
    }
  }

  setIdleState() {
    this.statusDot.classList.add('idle');
    this.updatePlayPauseIcon(false);
  }

  setActiveState() {
    this.statusDot.classList.remove('idle');
  }

  setSampleRate(rate, sourceType) {
    const khz = (rate / 1000).toFixed(1);
    const sourceLabel = sourceType === 'synth' ? 'SYNTH' : (sourceType === 'mic' ? 'MIC' : 'WASAPI');
    this.sampleRateBadge.textContent = `${khz} kHz • 24-bit • ${sourceLabel}`;
  }

  updateVUMeter(audioData) {
    if (!audioData) return;

    const rmsL = audioData.rmsLeft || 0;
    const rmsR = audioData.rmsRight || 0;
    const peakL = audioData.peakLeft || 0;
    const peakR = audioData.peakRight || 0;

    const toDb = (val) => {
      if (val <= 0.0001) return -Infinity;
      return 20 * Math.log10(val);
    };

    const dbL = toDb(rmsL);
    const dbR = toDb(rmsR);

    const dbToPercent = (db) => {
      if (db === -Infinity || db < -40) return 0;
      return Math.min(100, Math.max(0, ((db + 40) / 40) * 100));
    };

    const pctL = dbToPercent(dbL);
    const pctR = dbToPercent(dbR);

    const peakDbL = toDb(peakL);
    const peakDbR = toDb(peakR);
    const peakPctL = dbToPercent(peakDbL);
    const peakPctR = dbToPercent(peakDbR);

    // Dirty-check style updates (skip unchanged sub-pixels)
    if (this.vuFillL && Math.abs(pctL - this.lastPctL) >= 0.5) {
      this.lastPctL = pctL;
      this.vuFillL.style.width = `${pctL.toFixed(1)}%`;
    }
    if (this.vuFillR && Math.abs(pctR - this.lastPctR) >= 0.5) {
      this.lastPctR = pctR;
      this.vuFillR.style.width = `${pctR.toFixed(1)}%`;
    }

    if (this.vuPeakL && Math.abs(peakPctL - this.lastPeakPctL) >= 0.5) {
      this.lastPeakPctL = peakPctL;
      this.vuPeakL.style.left = `${peakPctL.toFixed(1)}%`;
    }
    if (this.vuPeakR && Math.abs(peakPctR - this.lastPeakPctR) >= 0.5) {
      this.lastPeakPctR = peakPctR;
      this.vuPeakR.style.left = `${peakPctR.toFixed(1)}%`;
    }

    const formatDb = (db) => {
      if (db === -Infinity || db < -40) return '-∞ dB';
      if (db >= -0.5) return '0.0 dB';
      return `${db.toFixed(1)} dB`;
    };

    const strL = formatDb(dbL);
    const strR = formatDb(dbR);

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
      if (audioData.isSilent) {
        this.setIdleState();
      } else {
        this.setActiveState();
      }
    }
  }
}

window.DeckHUD = DeckHUD;
