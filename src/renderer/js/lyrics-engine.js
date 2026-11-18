/**
 * VibeAmp v3.0 • True Timestamp-Synced Kinetic Lyrics Engine
 * - Preserves real [mm:ss.xx] LRC timestamps from LRCLIB for Apple-Music-style active-line glow!
 * - Syncs directly to live SMTC/MPRIS or Local Player timeline position (with smooth fallback pacing)
 * - Click any synced line to jump straight to that timestamp!
 * - Zero background rAF loop when hidden: driven by app.js main loop ONLY when stage or sheet is visible!
 */
class LyricsEngine {
  constructor(ultraBlurEngine) {
    this.ultraBlur = ultraBlurEngine;

    this.stageContainer = document.getElementById('lyrics-stage-view');
    this.stageList = document.getElementById('lyrics-stage-list');
    this.sheetDrawer = document.getElementById('drawer-lyrics-sheet');
    this.sheetList = document.getElementById('lyrics-sheet-list');
    this.btnDeckLyrics = document.getElementById('btn-deck-lyrics');
    this.btnCloseSheet = document.getElementById('btn-close-lyrics-sheet');
    this.trackTitleLabel = document.getElementById('lyrics-sheet-title');
    this.trackArtistLabel = document.getElementById('lyrics-sheet-artist');

    this.currentTrack = null;
    this.lyricsData = null; // Array of { time: number|null, text: string }
    this.hasSyncedTimestamps = false;
    this.activeIndex = -1;

    this.playbackStartTime = 0;
    this.playbackElapsed = 0;
    this.trackDuration = 180;
    this.isPlaying = false;
    this.userScrolledUntil = 0;
    this.cache = new Map();
    this.onSeekRequest = null;

    this.currentStageScrollY = 0;
    this.currentSheetScrollY = 0;

    this.initEvents();
  }

  initEvents() {
    if (this.btnDeckLyrics) {
      this.btnDeckLyrics.addEventListener('click', () => this.toggleSheetDrawer());
    }
    if (this.btnCloseSheet) {
      this.btnCloseSheet.addEventListener('click', () => {
        if (this.sheetDrawer) this.sheetDrawer.classList.remove('open');
        if (this.btnDeckLyrics) this.btnDeckLyrics.classList.remove('active');
      });
    }

    const markUserScrolled = () => {
      this.userScrolledUntil = performance.now() + 4000;
    };

    const handleLineClick = (e) => {
      const lineEl = e.target.closest('.lyric-line');
      if (!lineEl) return;
      const idx = parseInt(lineEl.dataset.idx, 10);
      if (isNaN(idx) || !this.lyricsData || !this.lyricsData[idx]) return;
      const t = this.lyricsData[idx].time;
      if (typeof t === 'number') {
        this.seekTo(t);
        if (this.onSeekRequest) this.onSeekRequest(t);
      }
    };

    if (this.stageContainer) {
      this.stageContainer.addEventListener('wheel', markUserScrolled, { passive: true });
      this.stageContainer.addEventListener('touchstart', markUserScrolled, { passive: true });
      this.stageContainer.addEventListener('click', handleLineClick);
    }
    if (this.sheetList) {
      this.sheetList.addEventListener('wheel', markUserScrolled, { passive: true });
      this.sheetList.addEventListener('touchstart', markUserScrolled, { passive: true });
      this.sheetList.addEventListener('click', handleLineClick);
    }
  }

  toggleSheetDrawer() {
    if (!this.sheetDrawer) return;
    this.sheetDrawer.classList.toggle('open');
    const isOpen = this.sheetDrawer.classList.contains('open');
    if (this.btnDeckLyrics) this.btnDeckLyrics.classList.toggle('active', isOpen);
    if (isOpen) this.scrollToActiveLine(true);
  }

  isVisible() {
    const stageVis = this.stageContainer && this.stageContainer.classList.contains('active');
    const sheetVis = this.sheetDrawer && this.sheetDrawer.classList.contains('open');
    return !!(stageVis || sheetVis);
  }

  async updateTrack(track) {
    if (!track) return;
    const title = track.title ? track.title.trim() : '';
    const artist = track.artist ? track.artist.trim() : '';

    if (!title || !artist || track.isRadio || artist.toLowerCase() === 'windows loopback audio' || artist.toLowerCase() === 'spotify') {
      return;
    }

    if (track.duration && track.duration > 10) {
      this.trackDuration = track.duration;
    }

    if (this.currentTrack && this.currentTrack.title === title && this.currentTrack.artist === artist) {
      this.setPlaybackState(track.status === 'Playing');
      if (typeof track.position === 'number' && track.position >= 0) {
        this.syncTimelinePosition(track.position, track.duration);
      }
      return;
    }

    this.currentTrack = track;
    this.activeIndex = -1;
    this.playbackElapsed = typeof track.position === 'number' ? track.position : 0;
    this.playbackStartTime = performance.now() - (this.playbackElapsed * 1000);
    this.setPlaybackState(track.status === 'Playing');

    if (this.trackTitleLabel) this.trackTitleLabel.textContent = title;
    if (this.trackArtistLabel) this.trackArtistLabel.textContent = artist;

    this.renderLoading();
    await this.fetchLyrics(artist, title, track.albumTitle);
  }

  syncTimelinePosition(positionSec, durationSec) {
    if (typeof durationSec === 'number' && durationSec > 10) {
      this.trackDuration = durationSec;
    }
    if (typeof positionSec === 'number' && positionSec >= 0) {
      this.playbackElapsed = positionSec;
      this.playbackStartTime = performance.now() - (positionSec * 1000);
    }
  }

  async fetchLyrics(artist, title, album = '') {
    const cleanTitle = title.replace(/\s*[\(\[](feat|ft|remastered|version|lossless).*?[\)\]]/gi, '').trim();
    const cacheKey = `${artist} - ${cleanTitle}`.toLowerCase();

    if (this.cache.has(cacheKey)) {
      this.applyLyrics(this.cache.get(cacheKey));
      return;
    }

    try {
      const url = `https://lrclib.net/api/get?artist_name=${encodeURIComponent(artist)}&track_name=${encodeURIComponent(cleanTitle)}${album ? `&album_name=${encodeURIComponent(album)}` : ''}`;
      const res = await fetch(url, { headers: { 'User-Agent': 'VibeAmp/3.0 (https://github.com/vibeamp)' } });

      if (res.ok) {
        const data = await res.json();
        if (data.duration && data.duration > 10) {
          this.trackDuration = data.duration;
        }
        const rawText = data.syncedLyrics || data.plainLyrics;
        if (rawText) {
          const parsed = this.parseLines(rawText);
          const payload = { lines: parsed, synced: !!data.syncedLyrics };
          this.cache.set(cacheKey, payload);
          this.applyLyrics(payload);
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
    const timeRegex = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)$/;

    for (const raw of rawLines) {
      const trimmed = raw.trim();
      if (!trimmed || /^\[(ti|ar|al|by|offset):/i.test(trimmed)) continue;

      const match = trimmed.match(timeRegex);
      if (match) {
        const mins = parseInt(match[1], 10);
        const secs = parseInt(match[2], 10);
        const fracStr = (match[3] || '0').padEnd(3, '0').slice(0, 3);
        const timeSec = mins * 60 + secs + parseInt(fracStr, 10) / 1000;
        const lineText = match[4].trim();
        if (lineText) {
          result.push({ time: timeSec, text: lineText });
        }
      } else {
        result.push({ time: null, text: trimmed });
      }
    }
    return result;
  }

  applyLyrics(data) {
    if (!data || !data.lines || data.lines.length === 0) {
      this.lyricsData = null;
      this.hasSyncedTimestamps = false;
      this.renderEmpty();
      return;
    }

    this.lyricsData = data.lines;
    this.hasSyncedTimestamps = !!data.synced && data.lines.some(l => typeof l.time === 'number');
    this.activeIndex = -1;
    this.currentStageScrollY = 0;
    this.currentSheetScrollY = 0;

    this.renderDOM();
  }

  escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  renderDOM() {
    const syncedClass = this.hasSyncedTimestamps ? ' synced-mode' : '';
    const html = this.lyricsData.map((item, idx) => {
      const clickable = typeof item.time === 'number' ? ' clickable' : '';
      return `<div class="lyric-line${syncedClass}${clickable}" data-idx="${idx}"><span class="lyric-text">${this.escapeHtml(item.text)}</span></div>`;
    }).join('');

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
    this.isPlaying = !!isPlaying;
    if (this.isPlaying) {
      this.playbackStartTime = performance.now() - (this.playbackElapsed * 1000);
    }
  }

  /**
   * Called from app.js main loop ONLY when lyrics stage or sheet drawer is visible!
   */
  tick(now = performance.now(), externalPositionSec = null) {
    if (!this.lyricsData || this.lyricsData.length === 0 || !this.isVisible()) return;

    if (typeof externalPositionSec === 'number' && externalPositionSec >= 0) {
      this.playbackElapsed = externalPositionSec;
    } else if (this.isPlaying) {
      this.playbackElapsed = (now - this.playbackStartTime) / 1000;
    }

    if (this.hasSyncedTimestamps) {
      // Find active timestamped line
      let nextIdx = -1;
      for (let i = 0; i < this.lyricsData.length; i++) {
        const t = this.lyricsData[i].time;
        if (typeof t === 'number' && t <= this.playbackElapsed + 0.15) {
          nextIdx = i;
        } else if (typeof t === 'number' && t > this.playbackElapsed + 0.15) {
          break;
        }
      }

      if (nextIdx !== this.activeIndex) {
        this.activeIndex = nextIdx;
        this.highlightActiveLine(nextIdx);
        if (now >= this.userScrolledUntil) {
          this.scrollToActiveLine(false);
        }
      }
    } else if (this.isPlaying && now >= this.userScrolledUntil) {
      // Fallback smooth continuous teleprompter for plain unsynced lyrics
      const dur = Math.max(30, this.trackDuration || 180);
      const progress = Math.min(1.0, Math.max(0, this.playbackElapsed / dur));

      const glide = (container, currentY) => {
        if (!container) return 0;
        const maxScroll = container.scrollHeight - container.clientHeight;
        if (maxScroll <= 0) return 0;
        const targetY = progress * maxScroll;
        const nextY = currentY + (targetY - currentY) * 0.05;
        container.scrollTop = nextY;
        return nextY;
      };

      if (this.stageContainer && this.stageContainer.classList.contains('active')) {
        this.currentStageScrollY = glide(this.stageContainer, this.currentStageScrollY);
      }
      if (this.sheetDrawer && this.sheetDrawer.classList.contains('open')) {
        this.currentSheetScrollY = glide(this.sheetList, this.currentSheetScrollY);
      }
    }
  }

  highlightActiveLine(activeIdx) {
    const updateList = (listEl) => {
      if (!listEl) return;
      const nodes = listEl.children;
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        el.classList.toggle('active', i === activeIdx);
        el.classList.toggle('past', activeIdx >= 0 && i < activeIdx);
      }
    };
    updateList(this.stageList);
    updateList(this.sheetList);
  }

  scrollToActiveLine(instant = false) {
    const idx = Math.max(0, this.activeIndex);
    const scrollIn = (container, listEl) => {
      if (!container || !listEl) return;
      const lineEl = listEl.children[idx];
      if (!lineEl) return;
      const targetTop = Math.max(0, lineEl.offsetTop - (container.clientHeight * 0.42) + (lineEl.offsetHeight * 0.5));
      container.scrollTo({ top: targetTop, behavior: instant ? 'auto' : 'smooth' });
    };

    if (this.stageContainer && this.stageContainer.classList.contains('active')) {
      scrollIn(this.stageContainer, this.stageList);
    }
    if (this.sheetDrawer && this.sheetDrawer.classList.contains('open')) {
      scrollIn(this.sheetList, this.sheetList);
    }
  }

  seekTo(seconds) {
    this.playbackElapsed = seconds;
    this.playbackStartTime = performance.now() - (seconds * 1000);
    this.userScrolledUntil = 0;
  }
}

window.LyricsEngine = LyricsEngine;
