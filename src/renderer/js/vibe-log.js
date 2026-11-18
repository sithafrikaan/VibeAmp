/**
 * VibeAmp • Private Offline "Vibe Log" & Audio DNA Analytics Engine
 * 100% Local, zero network telemetry, continuous real-time audio tracking
 * across all audio sources (YouTube, Spotify, SoundCloud, VLC, WASAPI),
 * precision second-by-second duration tallying, BPM energy distribution histogram,
 * and 1200x1200 high-res card generator.
 */
class VibeLogEngine {
  constructor(ultraBlurEngine) {
    this.ultraBlur = ultraBlurEngine;
    this.storageKey = 'vibeamp_vibe_log_v2';
    this.data = this.loadData();

    // Active session tracking state
    this.sessionStartTime = Date.now();
    this.liveSessionSeconds = 0;
    this.currentTrackKey = null;
    this.bpmSamples = [];
    this.lastTickTime = performance.now();

    // DOM Elements
    this.btnVibeLog = document.getElementById('btn-vibe-log');
    this.drawerVibeLog = document.getElementById('drawer-vibe-log');
    this.btnCloseVibeLog = document.getElementById('btn-close-vibe-log');
    this.vibeLogTabs = document.getElementById('vibe-log-tabs');

    this.statListenTime = document.getElementById('vibe-stat-time');
    this.statTrackCount = document.getElementById('vibe-stat-tracks');
    this.statAvgBpm = document.getElementById('vibe-stat-bpm');
    this.statFocusTime = document.getElementById('vibe-stat-focus');

    this.bpmBarChill = document.getElementById('bpm-bar-chill');
    this.bpmBarGroove = document.getElementById('bpm-bar-groove');
    this.bpmBarEnergy = document.getElementById('bpm-bar-energy');
    this.bpmBarPeak = document.getElementById('bpm-bar-peak');

    this.topTracksContainer = document.getElementById('vibe-top-tracks-list');
    this.topArtistsContainer = document.getElementById('vibe-top-artists-list');
    this.heatmapContainer = document.getElementById('vibe-heatmap-grid');
    this.topVizContainer = document.getElementById('vibe-top-viz-list');

    this.btnGenCard = document.getElementById('btn-gen-summary-card');
    this.cardModal = document.getElementById('modal-vibe-card');
    this.btnCloseCardModal = document.getElementById('btn-close-card-modal');
    this.cardPreviewCanvas = document.getElementById('card-preview-canvas');
    this.cardThemeSelect = document.getElementById('card-theme-selector');
    this.btnCopyCard = document.getElementById('btn-copy-card');
    this.btnSaveCard = document.getElementById('btn-save-card');
    this.btnSaveVideoCard = document.getElementById('btn-save-video-card');

    this.currentPeriod = 'session'; // 'session' | 'today' | 'week' | 'all'
    this.selectedCardTheme = 'obsidian'; // 'obsidian' | 'cyberpunk' | 'vinyl'

    this.initEvents();
  }

  loadData() {
    try {
      // Try loading v2 or migrate from v1
      const raw = localStorage.getItem(this.storageKey) || localStorage.getItem('vibeamp_vibe_log_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          history: Array.isArray(parsed.history) ? parsed.history : [],
          totalSessionSeconds: parsed.totalSessionSeconds || 0,
          pomodoroFocusMinutes: parsed.pomodoroFocusMinutes || 0,
          dailySeconds: (parsed.dailySeconds && typeof parsed.dailySeconds === 'object') ? parsed.dailySeconds : {},
          visualizerSeconds: (parsed.visualizerSeconds && typeof parsed.visualizerSeconds === 'object') ? parsed.visualizerSeconds : {}
        };
      }
    } catch (e) {}
    return {
      history: [],
      totalSessionSeconds: 0,
      pomodoroFocusMinutes: 0,
      dailySeconds: {},
      visualizerSeconds: {}
    };
  }

  exportData() {
    return JSON.parse(JSON.stringify(this.data));
  }

  importData(imported) {
    if (!imported || typeof imported !== 'object') return;
    this.data = {
      history: Array.isArray(imported.history) ? imported.history : [],
      totalSessionSeconds: imported.totalSessionSeconds || 0,
      pomodoroFocusMinutes: imported.pomodoroFocusMinutes || 0,
      dailySeconds: imported.dailySeconds || {},
      visualizerSeconds: imported.visualizerSeconds || {}
    };
    this.saveData();
    this.refreshUI();
  }

  saveData() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.data));
    } catch (e) {}
  }

  initEvents() {
    if (this.btnVibeLog) {
      this.btnVibeLog.addEventListener('click', () => this.toggleDrawer());
    }

    if (this.btnCloseVibeLog) {
      this.btnCloseVibeLog.addEventListener('click', () => {
        if (this.drawerVibeLog) this.drawerVibeLog.classList.remove('open');
      });
    }

    if (this.vibeLogTabs) {
      this.vibeLogTabs.addEventListener('click', (e) => {
        const btn = e.target.closest('.drawer-tab-btn');
        if (btn && btn.dataset.period) {
          this.currentPeriod = btn.dataset.period;
          this.vibeLogTabs.querySelectorAll('.drawer-tab-btn').forEach(b => b.classList.toggle('active', b === btn));
          this.refreshUI();
        }
      });
    }

    if (this.btnGenCard) {
      this.btnGenCard.addEventListener('click', () => this.openCardModal());
    }

    if (this.btnCloseCardModal) {
      this.btnCloseCardModal.addEventListener('click', () => {
        if (this.cardModal) this.cardModal.classList.remove('open');
      });
    }

    if (this.cardThemeSelect) {
      this.cardThemeSelect.addEventListener('click', (e) => {
        const card = e.target.closest('.style-card');
        if (card && card.dataset.cardTheme) {
          this.selectedCardTheme = card.dataset.cardTheme;
          this.cardThemeSelect.querySelectorAll('.style-card').forEach(c => c.classList.toggle('active', c === card));
          this.renderSummaryCard();
        }
      });
    }

    if (this.btnCopyCard) {
      this.btnCopyCard.addEventListener('click', () => this.copyCardToClipboard());
    }

    if (this.btnSaveCard) {
      this.btnSaveCard.addEventListener('click', () => this.saveCardToFile());
    }
    if (this.btnSaveVideoCard) {
      this.btnSaveVideoCard.addEventListener('click', () => this.exportAnimatedVideoCard());
    }
  }

  toggleDrawer() {
    if (!this.drawerVibeLog) return;
    this.drawerVibeLog.classList.toggle('open');
    if (this.drawerVibeLog.classList.contains('open')) {
      this.refreshUI();
    }
  }

  /**
   * Continuous Live Audio Activity Ticker
   * Throttled to 1Hz to eliminate main-thread and array-scanning overhead.
   */
  tickLiveAudio(isPlaying, currentBpm, activeTrack, now = performance.now(), activeVisualizer = 'milkdrop') {
    if (!this.lastTickTime) this.lastTickTime = now;
    const elapsedSecs = (now - this.lastTickTime) / 1000;
    if (elapsedSecs < 1.0 && isPlaying) return; // Process at 1Hz instead of 144Hz!
    this.lastTickTime = now;

    if (!isPlaying) return;

    this.liveSessionSeconds += elapsedSecs;

    // Track 14-day listening heatmap & top paired visualizers (v3.0 Audio DNA 2.0)
    const todayKey = new Date().toISOString().slice(0, 10);
    if (!this.data.dailySeconds) this.data.dailySeconds = {};
    this.data.dailySeconds[todayKey] = (this.data.dailySeconds[todayKey] || 0) + elapsedSecs;

    if (activeVisualizer) {
      if (!this.data.visualizerSeconds) this.data.visualizerSeconds = {};
      this.data.visualizerSeconds[activeVisualizer] = (this.data.visualizerSeconds[activeVisualizer] || 0) + elapsedSecs;
    }

    if (currentBpm > 40 && currentBpm < 240) {
      this.bpmSamples.push(currentBpm);
      if (this.bpmSamples.length > 60) this.bpmSamples.shift();
    }

    // Determine current track / stream title
    let title = 'Active Audio Stream';
    let artist = 'YouTube / Web Media';
    let album = 'WASAPI System Loopback';
    let thumbnail = '';

    if (activeTrack && activeTrack.title && activeTrack.title !== 'Waiting for audio playback...') {
      title = activeTrack.title.trim();
      artist = activeTrack.artist ? activeTrack.artist.trim() : 'Various Artists';
      album = activeTrack.albumTitle || '';
      thumbnail = activeTrack.thumbnail || '';
    }

    const trackKey = `${title}___${artist}`;

    // Cache active entry lookup instead of 500-item array scan on every tick
    if (this.lastTrackKey !== trackKey || !this.activeEntry) {
      this.lastTrackKey = trackKey;
      this.activeEntry = this.data.history.find(item => item.title === title && item.artist === artist);
      if (!this.activeEntry) {
        this.activeEntry = {
          title,
          artist,
          album,
          thumbnail,
          timestamp: Date.now(),
          durationSec: 0,
          bpm: currentBpm || 120
        };
        this.data.history.unshift(this.activeEntry);
        if (this.data.history.length > 500) {
          this.data.history = this.data.history.slice(0, 500);
        }
      }
    }

    // Accumulate duration
    this.activeEntry.durationSec = (this.activeEntry.durationSec || 0) + elapsedSecs;
    this.activeEntry.timestamp = Date.now();
    if (currentBpm) this.activeEntry.bpm = currentBpm;
    if (thumbnail && !this.activeEntry.thumbnail) this.activeEntry.thumbnail = thumbnail;

    // Clean auto-save every 10 seconds (eliminates frame-loop disk I/O thrashing)
    if (!this.lastSaveTime) this.lastSaveTime = now;
    if (now - this.lastSaveTime >= 10000) {
      this.lastSaveTime = now;
      this.saveData();
    }

    // If Vibe Log drawer is open, refresh UI at 1Hz (not 144Hz)
    if (this.drawerVibeLog && this.drawerVibeLog.classList.contains('open')) {
      if (!this.lastUiRefreshTime || (now - this.lastUiRefreshTime >= 1000)) {
        this.lastUiRefreshTime = now;
        this.refreshUI();
      }
    }
  }

  onTrackChange(track, currentBpm = 120) {
    // Handled smoothly by tickLiveAudio key-based upsert without wiping durations
  }

  static formatDuration(totalSeconds) {
    const sec = Math.round(totalSeconds);
    if (sec < 60) return `${sec}s`;
    const mins = Math.floor(sec / 60);
    const remSec = sec % 60;
    if (mins < 60) {
      return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
    }
    const hrs = (sec / 3600).toFixed(1);
    return `${hrs} hrs`;
  }

  getFilteredHistory(period = this.currentPeriod) {
    const now = Date.now();
    if (period === 'session') {
      return this.data.history.filter(item => item.timestamp >= this.sessionStartTime);
    } else if (period === 'today') {
      const startOfDay = new Date().setHours(0, 0, 0, 0);
      return this.data.history.filter(item => item.timestamp >= startOfDay);
    } else if (period === 'week') {
      const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);
      return this.data.history.filter(item => item.timestamp >= sevenDaysAgo);
    }
    return this.data.history;
  }

  refreshUI() {
    const items = this.getFilteredHistory();

    // Use continuous liveSessionSeconds for session, or sum of entries for historical periods
    let totalSeconds = 0;
    if (this.currentPeriod === 'session') {
      totalSeconds = Math.max(this.liveSessionSeconds, items.reduce((acc, i) => acc + (i.durationSec || 0), 0));
    } else {
      totalSeconds = items.reduce((acc, i) => acc + (i.durationSec || 0), 0);
    }

    const totalMinutes = Math.round(totalSeconds / 60);
    const hours = (totalSeconds / 3600).toFixed(1);

    const trackCount = items.length;
    const avgBpm = this.bpmSamples.length > 0
      ? Math.round(this.bpmSamples.reduce((a, b) => a + b, 0) / this.bpmSamples.length)
      : (items.length > 0 ? Math.round(items.reduce((acc, i) => acc + (i.bpm || 120), 0) / items.length) : 120);

    if (this.statListenTime) {
      if (totalSeconds < 60) {
        this.statListenTime.textContent = `${Math.round(totalSeconds)} secs`;
      } else if (totalMinutes < 60) {
        this.statListenTime.textContent = `${totalMinutes} mins`;
      } else {
        this.statListenTime.textContent = `${hours} hrs`;
      }
    }

    if (this.statTrackCount) this.statTrackCount.textContent = `${trackCount}`;
    if (this.statAvgBpm) this.statAvgBpm.textContent = `${avgBpm}`;
    if (this.statFocusTime) this.statFocusTime.textContent = `${this.data.pomodoroFocusMinutes || 0} m`;

    // BPM Breakdown
    let chill = 0, groove = 0, energy = 0, peak = 0;
    items.forEach(i => {
      const bpm = i.bpm || 120;
      if (bpm < 100) chill++;
      else if (bpm < 120) groove++;
      else if (bpm < 135) energy++;
      else peak++;
    });

    const totalBpm = Math.max(1, chill + groove + energy + peak);
    if (this.bpmBarChill) this.bpmBarChill.style.width = `${(chill / totalBpm) * 100}%`;
    if (this.bpmBarGroove) this.bpmBarGroove.style.width = `${(groove / totalBpm) * 100}%`;
    if (this.bpmBarEnergy) this.bpmBarEnergy.style.width = `${(energy / totalBpm) * 100}%`;
    if (this.bpmBarPeak) this.bpmBarPeak.style.width = `${(peak / totalBpm) * 100}%`;

    // Top Tracks & Artists
    const trackCounts = {};
    const artistCounts = {};

    items.forEach(i => {
      const tKey = `${i.title} • ${i.artist}`;
      trackCounts[tKey] = (trackCounts[tKey] || 0) + (i.durationSec || 0);
      artistCounts[i.artist] = (artistCounts[i.artist] || 0) + (i.durationSec || 0);
    });

    const sortedTracks = Object.entries(trackCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const sortedArtists = Object.entries(artistCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

    if (this.topTracksContainer) {
      this.topTracksContainer.innerHTML = sortedTracks.length > 0
        ? sortedTracks.map(([t, sec], idx) => {
            const timeStr = VibeLogEngine.formatDuration(sec);
            return `
              <div class="vibe-item-row">
                <span class="vibe-item-rank">#${idx + 1}</span>
                <span class="vibe-item-name">${t}</span>
                <span class="vibe-item-badge">${timeStr}</span>
              </div>
            `;
          }).join('')
        : '<div class="vibe-empty-msg">Waiting for audio playback stream...</div>';
    }

    if (this.topArtistsContainer) {
      this.topArtistsContainer.innerHTML = sortedArtists.length > 0
        ? sortedArtists.map(([a, sec], idx) => {
            const timeStr = VibeLogEngine.formatDuration(sec);
            return `
              <div class="vibe-item-row">
                <span class="vibe-item-rank">#${idx + 1}</span>
                <span class="vibe-item-name">${a}</span>
                <span class="vibe-item-badge">${timeStr}</span>
              </div>
            `;
          }).join('')
        : '<div class="vibe-empty-msg">Waiting for audio playback stream...</div>';
    }

    // 14-Day Listening Activity Heatmap (v3.0)
    if (this.heatmapContainer) {
      const daily = this.data.dailySeconds || {};
      const days = [];
      let maxSec = 60;
      for (let d = 13; d >= 0; d--) {
        const dt = new Date(Date.now() - d * 86400000);
        const key = dt.toISOString().slice(0, 10);
        const sec = daily[key] || 0;
        if (sec > maxSec) maxSec = sec;
        days.push({ key, label: dt.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2), sec });
      }
      this.heatmapContainer.innerHTML = days.map(day => {
        const level = day.sec <= 0 ? 0 : Math.min(4, Math.ceil((day.sec / maxSec) * 4));
        return `<div class="heatmap-cell level-${level}" title="${day.key}: ${VibeLogEngine.formatDuration(day.sec)}"><span>${day.label}</span></div>`;
      }).join('');
    }

    // Top Visualizers Paired (v3.0)
    if (this.topVizContainer) {
      const vizMap = this.data.visualizerSeconds || {};
      const sortedViz = Object.entries(vizMap).sort((a, b) => b[1] - a[1]).slice(0, 4);
      this.topVizContainer.innerHTML = sortedViz.length > 0
        ? sortedViz.map(([v, sec]) => `<span class="viz-stat-chip">${v.toUpperCase()} • ${VibeLogEngine.formatDuration(sec)}</span>`).join('')
        : '<span class="vibe-empty-msg">Play audio to record visualizer pairings</span>';
    }
  }

  openCardModal() {
    if (!this.cardModal) return;
    this.cardModal.classList.add('open');
    this.renderSummaryCard();
  }

  async renderSummaryCard() {
    if (!this.cardPreviewCanvas) return;
    const canvas = this.cardPreviewCanvas;
    const ctx = canvas.getContext('2d');
    const size = 1200;
    canvas.width = size;
    canvas.height = size;

    const items = this.getFilteredHistory();
    let totalSeconds = 0;
    if (this.currentPeriod === 'session') {
      totalSeconds = Math.max(this.liveSessionSeconds, items.reduce((acc, i) => acc + (i.durationSec || 0), 0));
    } else {
      totalSeconds = items.reduce((acc, i) => acc + (i.durationSec || 0), 0);
    }

    let timeHeroNumber = '0.0';
    let timeHeroUnit = 'HOURS OF IMMERSIVE AUDIO';

    if (totalSeconds < 60) {
      timeHeroNumber = `${Math.round(totalSeconds)}`;
      timeHeroUnit = 'SECONDS OF IMMERSIVE AUDIO';
    } else if (totalSeconds < 3600) {
      timeHeroNumber = `${(totalSeconds / 60).toFixed(1)}`;
      timeHeroUnit = 'MINUTES OF IMMERSIVE AUDIO';
    } else {
      timeHeroNumber = `${(totalSeconds / 3600).toFixed(1)}`;
      timeHeroUnit = 'HOURS OF IMMERSIVE AUDIO';
    }

    const trackCount = Math.max(1, items.length);

    // Compute Dynamic Tempo Spectrum & Peak
    let allBpms = this.bpmSamples.slice();
    items.forEach(i => { if (i.bpm) allBpms.push(i.bpm); });
    allBpms = allBpms.filter(b => b >= 50 && b <= 220);

    let minBpm = 95;
    let maxBpm = 135;
    let avgBpm = 118;
    if (allBpms.length > 0) {
      minBpm = Math.min(...allBpms);
      maxBpm = Math.max(...allBpms);
      avgBpm = Math.round(allBpms.reduce((a, b) => a + b, 0) / allBpms.length);
    }
    const tempoRangeText = minBpm === maxBpm ? `${minBpm} BPM` : `${minBpm} - ${maxBpm} BPM`;
    const peakEnergyLabel = maxBpm >= 140 ? 'Peak Rave 🔥' : (maxBpm >= 120 ? 'High Energy ⚡' : 'Deep Chill 🌊');

    // Compute Top 3 Tracks & Artists
    const trackTotals = {};
    items.forEach(i => {
      const k = `${i.title}___${i.artist}`;
      if (!trackTotals[k]) {
        trackTotals[k] = { title: i.title, artist: i.artist, durationSec: 0 };
      }
      trackTotals[k].durationSec += (i.durationSec || 0);
    });

    let top3Tracks = Object.values(trackTotals)
      .sort((a, b) => b.durationSec - a.durationSec)
      .slice(0, 3);

    if (top3Tracks.length === 0) {
      top3Tracks = [{ title: 'Active System Stream', artist: 'Windows Audio', durationSec: totalSeconds }];
    }

    const periodLabel = this.currentPeriod === 'session' ? 'LIVE SESSION' : (this.currentPeriod === 'today' ? 'DAILY RECAP' : (this.currentPeriod === 'week' ? 'WEEKLY VIBE' : 'ALL-TIME STATS'));

    if (this.selectedCardTheme === 'obsidian') {
      // 1. Obsidian Glass Poster Theme
      ctx.fillStyle = '#0a0a0f';
      ctx.fillRect(0, 0, size, size);

      const grad = ctx.createRadialGradient(size / 2, size / 3, 50, size / 2, size / 2, size * 0.7);
      grad.addColorStop(0, 'rgba(255, 94, 58, 0.25)');
      grad.addColorStop(0.5, 'rgba(5, 217, 232, 0.15)');
      grad.addColorStop(1, 'rgba(10, 10, 15, 0.95)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 4;
      ctx.strokeRect(36, 36, size - 72, size - 72);

      // Header Brand
      ctx.font = '800 38px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('⚡ VIBEAMP', 80, 115);

      ctx.font = '600 24px monospace';
      ctx.fillStyle = '#ffaa00';
      ctx.fillText(`• ${periodLabel}`, size - 320, 115);

      // Hero Playtime
      ctx.font = '800 120px sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${timeHeroNumber}`, 80, 260);

      ctx.font = '700 32px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillText(timeHeroUnit, 80, 310);

      // 3 Stat Badges Grid
      ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
      ctx.fillRect(80, 360, size - 160, 200);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.strokeRect(80, 360, size - 160, 200);

      ctx.font = '700 52px sans-serif';
      ctx.fillStyle = '#05d9e8';
      ctx.fillText(`${trackCount}`, 120, 445);
      ctx.font = '600 20px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillText('TRACKS & SESSIONS', 120, 485);

      ctx.font = '700 52px sans-serif';
      ctx.fillStyle = '#ff5e3a';
      ctx.fillText(tempoRangeText, 440, 445);
      ctx.font = '600 20px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillText(`TEMPO SPECTRUM (${peakEnergyLabel})`, 440, 485);

      ctx.font = '700 52px sans-serif';
      ctx.fillStyle = '#00e676';
      ctx.fillText(`${this.data.pomodoroFocusMinutes || 0}m`, 900, 445);
      ctx.font = '600 20px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillText('FOCUS TIME', 900, 485);

      // Top 3 Heavy Rotations Box
      ctx.fillStyle = 'rgba(255, 94, 58, 0.08)';
      ctx.fillRect(80, 600, size - 160, 440);
      ctx.strokeStyle = 'rgba(255, 94, 58, 0.35)';
      ctx.strokeRect(80, 600, size - 160, 440);

      ctx.font = '700 22px sans-serif';
      ctx.fillStyle = '#ffaa00';
      ctx.fillText('🏆 TOP 3 HEAVY ROTATIONS', 120, 650);

      const rankColors = ['#ffd600', '#00f0ff', '#ff8c00'];
      top3Tracks.forEach((t, idx) => {
        const rowY = 720 + idx * 105;
        const durStr = VibeLogEngine.formatDuration(t.durationSec);

        // Rank Badge
        ctx.fillStyle = rankColors[idx] || '#ffffff';
        ctx.font = '800 28px monospace';
        ctx.fillText(`#0${idx + 1}`, 120, rowY);

        // Track Title
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 32px sans-serif';
        const displayTitle = t.title.length > 32 ? t.title.slice(0, 32) + '...' : t.title;
        ctx.fillText(displayTitle, 200, rowY - 5);

        // Artist & Playtime Subtitle
        ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.font = '500 22px sans-serif';
        const displayArtist = t.artist.length > 28 ? t.artist.slice(0, 28) + '...' : t.artist;
        ctx.fillText(`${displayArtist} • ${durStr}`, 200, rowY + 28);
      });

      // Footer
      ctx.font = '600 22px sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillText('Crafted with VibeAmp • Pure 192kHz Desktop Audio Visualizer', 80, 1120);

    } else if (this.selectedCardTheme === 'cyberpunk') {
      // 2. Cyberpunk Theme
      ctx.fillStyle = '#07040d';
      ctx.fillRect(0, 0, size, size);

      ctx.strokeStyle = 'rgba(255, 0, 128, 0.2)';
      ctx.lineWidth = 2;
      for (let y = 600; y < size; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }

      ctx.font = '900 48px monospace';
      ctx.fillStyle = '#00f0ff';
      ctx.fillText('// VIBEAMP_AUDIO_DNA', 80, 120);

      ctx.font = '700 24px monospace';
      ctx.fillStyle = '#ff007f';
      ctx.fillText(`STATUS: ${periodLabel}`, size - 360, 120);

      // Hero Tempo Range & Playtime
      ctx.font = '900 110px monospace';
      ctx.fillStyle = '#ff007f';
      ctx.fillText(tempoRangeText, 80, 260);

      ctx.font = '700 30px monospace';
      ctx.fillStyle = '#00f0ff';
      ctx.fillText(`TEMPO_RANGE // PEAK: ${maxBpm} BPM [${peakEnergyLabel}]`, 80, 310);

      // Cyber Stat Block
      ctx.fillStyle = 'rgba(0, 240, 255, 0.06)';
      ctx.fillRect(80, 360, size - 160, 680);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 3;
      ctx.strokeRect(80, 360, size - 160, 680);

      ctx.font = '800 26px monospace';
      ctx.fillStyle = '#ff007f';
      ctx.fillText(`SESSION_HOURS:  ${timeHeroNumber} ${timeHeroUnit.split(' ')[0]}`, 120, 430);
      ctx.fillText(`TRACK_CYCLES:   ${trackCount} SESSIONS LOGGED`, 120, 480);
      ctx.fillText('------------------------------------------------', 120, 520);
      ctx.fillText('>> TOP_3_HEAVY_ROTATION_STREAM_QUEUE:', 120, 565);

      top3Tracks.forEach((t, idx) => {
        const rowY = 640 + idx * 110;
        const durStr = VibeLogEngine.formatDuration(t.durationSec);
        ctx.fillStyle = '#00f0ff';
        ctx.font = '800 28px monospace';
        ctx.fillText(`[0${idx + 1}] ${t.title.slice(0, 28)}`, 120, rowY);

        ctx.fillStyle = '#ffffff';
        ctx.font = '600 22px monospace';
        ctx.fillText(`     ARTIST: ${t.artist.slice(0, 24)} | DURATION: ${durStr}`, 120, rowY + 32);
      });

      ctx.font = '600 22px monospace';
      ctx.fillStyle = '#ff007f';
      ctx.fillText('// SYSTEM WASAPI 192.0KHZ 24-BIT BITPERFECT', 80, 1120);

    } else {
      // 3. Vintage Vinyl Theme
      ctx.fillStyle = '#f4efe6';
      ctx.fillRect(0, 0, size, size);

      // Japanese Left Obi Banner
      ctx.fillStyle = '#1c1b1a';
      ctx.fillRect(0, 0, 180, size);

      ctx.font = '900 32px serif';
      ctx.fillStyle = '#f4efe6';
      ctx.save();
      ctx.translate(100, size - 120);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText('VIBEAMP • オーディオ レコード • 2026', 0, 0);
      ctx.restore();

      ctx.font = '800 64px serif';
      ctx.fillStyle = '#1c1b1a';
      ctx.fillText('SESSION REPORT', 240, 150);

      ctx.font = '600 26px serif';
      ctx.fillStyle = '#8c8275';
      ctx.fillText(`CATALOG: VA-2026 • ${periodLabel} • ${tempoRangeText}`, 240, 200);

      ctx.strokeStyle = '#1c1b1a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(240, 230);
      ctx.lineTo(size - 80, 230);
      ctx.stroke();

      ctx.font = '700 96px serif';
      ctx.fillStyle = '#1c1b1a';
      ctx.fillText(`${timeHeroNumber} ${timeHeroUnit.split(' ')[0].toLowerCase()}`, 240, 350);

      ctx.font = '600 30px serif';
      ctx.fillStyle = '#5c5449';
      ctx.fillText(`${trackCount} Sessions • Tempo Spectrum ${tempoRangeText} (${peakEnergyLabel})`, 240, 405);

      // Top 3 Tracklist on Vinyl Jacket
      ctx.font = '800 34px serif';
      ctx.fillStyle = '#1c1b1a';
      ctx.fillText('SIDE A • HEAVY ROTATION TRACKS', 240, 520);

      top3Tracks.forEach((t, idx) => {
        const rowY = 600 + idx * 115;
        const durStr = VibeLogEngine.formatDuration(t.durationSec);

        ctx.font = '700 32px serif';
        ctx.fillStyle = '#1c1b1a';
        ctx.fillText(`Track 0${idx + 1}.  ${t.title.slice(0, 28)}`, 240, rowY);

        ctx.font = '500 24px serif';
        ctx.fillStyle = '#8c8275';
        ctx.fillText(`by ${t.artist.slice(0, 24)} — ${durStr}`, 390, rowY + 36);
      });

      ctx.font = '500 22px serif';
      ctx.fillStyle = '#8c8275';
      ctx.fillText('Stereo Mastered WASAPI Session • Tokyo & London Edition', 240, 1120);
    }
  }

  async copyCardToClipboard() {
    if (!this.cardPreviewCanvas) return;
    try {
      this.cardPreviewCanvas.toBlob(async (blob) => {
        if (blob && navigator.clipboard && navigator.clipboard.write) {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          alert('✓ Vibe Card copied to clipboard!');
        }
      });
    } catch (e) {
      alert('Could not write to clipboard: ' + e.message);
    }
  }

  saveCardToFile() {
    if (!this.cardPreviewCanvas) return;
    const link = document.createElement('a');
    link.download = `VibeAmp_${this.currentPeriod}_${Date.now()}.png`;
    link.href = this.cardPreviewCanvas.toDataURL('image/png');
    link.click();
  }

  async exportAnimatedVideoCard() {
    if (!this.cardPreviewCanvas || typeof MediaRecorder === 'undefined') {
      alert('Animated WebM export is unavailable in this environment.');
      return;
    }

    const btn = this.btnSaveVideoCard;
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Recording 5s Loop...';
    }

    try {
      // Snapshot static poster first
      await this.renderSummaryCard();
      const baseSnap = document.createElement('canvas');
      baseSnap.width = 1200;
      baseSnap.height = 1200;
      baseSnap.getContext('2d').drawImage(this.cardPreviewCanvas, 0, 0);

      const canvas = this.cardPreviewCanvas;
      const ctx = canvas.getContext('2d');
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4500000 });
      const chunks = [];

      recorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `VibeAmp_v3_Animated_${this.currentPeriod}_${Date.now()}.webm`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        // Restore clean static poster
        ctx.drawImage(baseSnap, 0, 0);
        if (btn) {
          btn.disabled = false;
          btn.textContent = '🎬 Export 5s Video';
        }
      };

      recorder.start();
      const start = performance.now();
      const durationMs = 5000;

      const animatePoster = (now) => {
        const elapsed = now - start;
        const t = elapsed * 0.001;
        ctx.drawImage(baseSnap, 0, 0);

        // Animated neon kinetic equalizer wave along bottom edge + subtle breathing aura
        const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
        const aura = ctx.createRadialGradient(600, 320, 40, 600, 320, 520);
        aura.addColorStop(0, `rgba(5, 217, 232, ${(0.06 + pulse * 0.09).toFixed(3)})`);
        aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aura;
        ctx.fillRect(0, 0, 1200, 1200);

        const bars = 42;
        const barW = 1040 / bars;
        for (let i = 0; i < bars; i++) {
          const wave = Math.abs(Math.sin(t * 4.5 + i * 0.35) * Math.cos(t * 2.2 - i * 0.18));
          const bh = 8 + wave * 38;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(5, 217, 232, 0.72)' : 'rgba(255, 42, 109, 0.72)';
          ctx.fillRect(80 + i * barW, 1182 - bh, barW - 6, bh);
        }

        if (elapsed < durationMs) {
          requestAnimationFrame(animatePoster);
        } else {
          recorder.stop();
        }
      };

      requestAnimationFrame(animatePoster);
    } catch (e) {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '🎬 Export 5s Video';
      }
      alert('Animated video export error: ' + e.message);
    }
  }
}

window.VibeLogEngine = VibeLogEngine;
