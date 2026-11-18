/**
 * VibeAmp • Pure Paced Kinetic Lyrics Engine
 * All lyrics share uniform studio typography with a slow, steady,
 * continuous teleprompter scroll spread across the song duration.
 * Interactive manual scroll override and zero-scrollbar gradient fade masking.
 */
class LyricsEngine {
  constructor(ultraBlurEngine) {
    this.ultraBlur = ultraBlurEngine;

    // DOM Elements
    this.stageContainer = document.getElementById('lyrics-stage-view');
    this.stageList = document.getElementById('lyrics-stage-list');
    this.sheetDrawer = document.getElementById('drawer-lyrics-sheet');
    this.sheetList = document.getElementById('lyrics-sheet-list');
    this.btnDeckLyrics = document.getElementById('btn-deck-lyrics');
    this.btnCloseSheet = document.getElementById('btn-close-lyrics-sheet');
    this.trackTitleLabel = document.getElementById('lyrics-sheet-title');
    this.trackArtistLabel = document.getElementById('lyrics-sheet-artist');

    this.currentTrack = null;
    this.lyricsData = null; // Array of { time: number, text: string }
    this.playbackStartTime = 0;
    this.playbackElapsed = 0;
    this.trackDuration = 180; // Default 3 mins fallback
    this.isPlaying = false;
    this.userScrolledUntil = 0;
    this.animFrameId = null;
    this.cache = new Map();

    this.currentStageScrollY = 0;
    this.currentSheetScrollY = 0;

    this.initEvents();
  }

  initEvents() {
    if (this.btnDeckLyrics) {
      this.btnDeckLyrics.addEventListener('click', () => {
        this.toggleSheetDrawer();
      });
    }

    if (this.btnCloseSheet) {
      this.btnCloseSheet.addEventListener('click', () => {
        if (this.sheetDrawer) this.sheetDrawer.classList.remove('open');
        if (this.btnDeckLyrics) this.btnDeckLyrics.classList.remove('active');
      });
    }

    // User manual scroll listener - pause auto teleprompter for 4s
    const markUserScrolled = () => {
      this.userScrolledUntil = performance.now() + 4000;
    };

    if (this.stageContainer) {
      this.stageContainer.addEventListener('wheel', markUserScrolled, { passive: true });
      this.stageContainer.addEventListener('touchstart', markUserScrolled, { passive: true });
    }
    if (this.sheetList) {
      this.sheetList.addEventListener('wheel', markUserScrolled, { passive: true });
      this.sheetList.addEventListener('touchstart', markUserScrolled, { passive: true });
    }
  }

  toggleSheetDrawer() {
    if (!this.sheetDrawer) return;
    this.sheetDrawer.classList.toggle('open');
    const isOpen = this.sheetDrawer.classList.contains('open');
    if (this.btnDeckLyrics) this.btnDeckLyrics.classList.toggle('active', isOpen);
  }

  async updateTrack(track) {
    if (!track) return;
    const title = track.title ? track.title.trim() : '';
    const artist = track.artist ? track.artist.trim() : '';

    if (!title || !artist || artist.toLowerCase() === 'windows loopback audio' || artist.toLowerCase() === 'spotify') {
      return;
    }

    if (track.duration && track.duration > 10) {
      this.trackDuration = track.duration;
    }

    if (this.currentTrack && this.currentTrack.title === title && this.currentTrack.artist === artist) {
      this.setPlaybackState(track.status === 'Playing');
      return;
    }

    this.currentTrack = track;
    this.setPlaybackState(track.status === 'Playing');

    if (this.trackTitleLabel) this.trackTitleLabel.textContent = title;
    if (this.trackArtistLabel) this.trackArtistLabel.textContent = artist;

    this.renderLoading();
    await this.fetchLyrics(artist, title, track.albumTitle);
  }

  async fetchLyrics(artist, title, album = '') {
    const cleanTitle = title.replace(/\s*[\(\[](feat|ft|remastered|version|lossless).*?[\)\]]/gi, '').trim();
    const cacheKey = `${artist} - ${cleanTitle}`.toLowerCase();

    if (this.cache.has(cacheKey)) {
      const cached = this.cache.get(cacheKey);
      this.applyLyrics(cached);
      return;
    }

    try {
      const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(cleanTitle)}${album ? `&album_name=${encodeURIComponent(album)}` : ''}`;
      const res = await fetch(url, { headers: { 'User-Agent': 'VibeAmp/2.0 (https://github.com/vibeamp)' } });

      if (res.ok) {
        const data = await res.json();
        if (data.duration && data.duration > 10) {
          this.trackDuration = data.duration;
        }

        const rawText = data.syncedLyrics || data.plainLyrics;
        if (rawText) {
          const parsed = this.parseLines(rawText);
          this.cache.set(cacheKey, { lines: parsed });
          this.applyLyrics({ lines: parsed });
          return;
        }
      }
    } catch (e) {
      console.warn('LRCLIB fetch failed:', e);
    }

    this.cache.set(cacheKey, null);
    this.renderEmpty();
  }

  parseLines(text) {
    const rawLines = text.split('\n');
    const result = [];
    const timeRegex = /\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/;

    for (const raw of rawLines) {
      let line = raw.trim();
      const match = line.match(timeRegex);
      if (match) {
        line = match[4].trim();
      }
      if (line && !line.startsWith('[ti:') && !line.startsWith('[ar:') && !line.startsWith('[al:')) {
        result.push(line);
      }
    }
    return result;
  }

  applyLyrics(data) {
    if (!data || !data.lines || data.lines.length === 0) {
      this.renderEmpty();
      return;
    }

    this.lyricsData = data.lines;
    this.playbackElapsed = 0;
    this.playbackStartTime = performance.now();
    this.currentStageScrollY = 0;
    this.currentSheetScrollY = 0;

    this.renderDOM();
    this.startTracking();
  }

  renderDOM() {
    const buildHTML = () => {
      return this.lyricsData.map((text, idx) => {
        return `<div class="lyric-line" data-idx="${idx}">
          <span class="lyric-text">${text}</span>
        </div>`;
      }).join('');
    };

    const html = buildHTML();
    if (this.stageList) this.stageList.innerHTML = html;
    if (this.sheetList) this.sheetList.innerHTML = html;

    if (this.stageContainer) this.stageContainer.scrollTop = 0;
    if (this.sheetList) this.sheetList.scrollTop = 0;
  }

  renderLoading() {
    const loadingHTML = '<div class="lyrics-status-msg"><div class="lyrics-spinner"></div><span>Synchronizing lyrics...</span></div>';
    if (this.stageList) this.stageList.innerHTML = loadingHTML;
    if (this.sheetList) this.sheetList.innerHTML = loadingHTML;
  }

  renderEmpty() {
    const emptyHTML = '<div class="lyrics-status-msg"><svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg><span>Instrumental or lyrics unavailable for this track</span></div>';
    if (this.stageList) this.stageList.innerHTML = emptyHTML;
    if (this.sheetList) this.sheetList.innerHTML = emptyHTML;
  }

  setPlaybackState(isPlaying) {
    this.isPlaying = isPlaying;
    if (isPlaying) {
      this.playbackStartTime = performance.now() - (this.playbackElapsed * 1000);
      this.startTracking();
    } else {
      this.stopTracking();
    }
  }

  startTracking() {
    this.stopTracking();
    if (!this.lyricsData || this.lyricsData.length === 0) return;

    const tick = () => {
      if (this.isPlaying) {
        this.playbackElapsed = (performance.now() - this.playbackStartTime) / 1000;
        this.animateSmoothPacedScroll();
      }

      this.animFrameId = requestAnimationFrame(tick);
    };

    this.animFrameId = requestAnimationFrame(tick);
  }

  stopTracking() {
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  animateSmoothPacedScroll() {
    const isUserScrolling = performance.now() < this.userScrolledUntil;
    if (isUserScrolling) return;

    // Calculate progress fraction [0.0 -> 1.0] across the track duration
    const dur = Math.max(30, this.trackDuration || 180);
    const progress = Math.min(1.0, Math.max(0, this.playbackElapsed / dur));

    const glideContainer = (container, currentY) => {
      if (!container) return 0;
      const maxScroll = container.scrollHeight - container.clientHeight;
      if (maxScroll <= 0) {
        container.scrollTop = 0;
        return 0;
      }
      const targetY = progress * maxScroll;
      const nextY = currentY + (targetY - currentY) * 0.04;
      container.scrollTop = nextY;
      return nextY;
    };

    this.currentStageScrollY = glideContainer(this.stageContainer, this.currentStageScrollY);
    this.currentSheetScrollY = glideContainer(this.sheetList, this.currentSheetScrollY);
  }

  seekTo(seconds) {
    this.playbackElapsed = seconds;
    this.playbackStartTime = performance.now() - (seconds * 1000);
    this.userScrolledUntil = 0;
  }
}

window.LyricsEngine = LyricsEngine;
