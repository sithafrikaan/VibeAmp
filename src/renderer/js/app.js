/**
 * VibeAmp v3.0 NEON • Master Application Coordinator
 * - Hyper-Performance Loop: 0% GPU pause when minimized/hidden, rAF-coalesced active-canvas resizing,
 *   zero per-frame settings lookups, GPU-only VU/Art/Progress transforms, unified lyrics ticking.
 * - Next-Gen Visualizers: MilkDrop 2 WebGL + NEON WebGL2 Shaders (Ferrofluid, Outrun 3D, Singularity 3D,
 *   Custom .glsl Shadertoy drop) + Hyper-Optimized 2D Suite.
 * - Bulletproof 10-Band Audiophile EQ + Built-In Lossless & SomaFM Radio Deck + Hardware Skins +
 *   Auto-Vibe Director + Smart LAN Lighting + Vibe Log 2.0 + Profile Backup/Restore.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const appContainer = document.getElementById('app-container');

  // 1. Initialize Core Subsystems
  const settings = new SettingsManager();
  const ultraBlur = new UltraBlurEngine('ultrablur-canvas');
  const audioEngine = new AudioEngine();
  const equalizer = new EqualizerEngine(audioEngine, ultraBlur);
  const localPlayer = new LocalPlayerEngine(audioEngine);
  const pomodoro = new PomodoroEngine(ultraBlur);
  const bpmEngine = new BPMEngine(ultraBlur);
  const deckHud = new DeckHUD(ultraBlur);
  const lyricsEngine = new LyricsEngine(ultraBlur);
  const vibeLog = new VibeLogEngine(ultraBlur);

  const butterchurnManager = new ButterchurnManager('canvas-butterchurn');
  const neonShaders = new NeonShaderEngine('canvas-neon-gl');
  const spectrumAnalyzer = new SpectrumAnalyzer('canvas-2d');
  const crtOscilloscope = new CRTOscilloscope('canvas-2d');
  const synthwaveGrid = new SynthwaveGridVisualizer('canvas-2d');
  const matrixRain = new MatrixRainVisualizer('canvas-2d');
  const particleVortex = new ParticleVortexVisualizer('canvas-2d');

  // Hot-loop cached state (zero settings.get() calls inside requestAnimationFrame!)
  let currentVisualizerMode = settings.get('activeVisualizer') || 'milkdrop';
  let currentLayoutMode = settings.get('layoutMode') || 'dock';
  let currentDeckSkin = settings.get('deckSkin') || 'obsidian';
  let currentPresetFilterTab = 'all';
  let currentIdleFpsCap = settings.get('idleFpsCap') || '60';
  let cachedArtPulse = settings.get('artBassPulse') !== undefined ? settings.get('artBassPulse') : 1.0;
  let cachedEnabledVisualizers = settings.get('enabledVisualizers') || ['milkdrop', 'neon-fluid', 'neon-outrun', 'neon-singularity', 'spectrum', 'oscilloscope'];
  let cachedRenderScale = Number(settings.get('renderScale')) || 1.0;

  let isWindowVisible = true;
  let lastRenderTime = performance.now();
  let fpsCounter = 0;
  let lastFpsTime = performance.now();
  let smoothedFrameMs = 0;
  let userActiveTimeout = null;
  let toastTimeout = null;
  let resizeRafPending = false;
  let presetSearchTimer = null;

  // DOM Elements
  const canvasButterchurn = document.getElementById('canvas-butterchurn');
  const canvasNeonGl = document.getElementById('canvas-neon-gl');
  const canvas2D = document.getElementById('canvas-2d');
  const artFocusView = document.getElementById('art-focus-view');
  const artFocusCard = document.querySelector('.art-focus-card');
  const lyricsStageView = document.getElementById('lyrics-stage-view');
  const visualizerStage = document.getElementById('visualizer-stage');
  const modeSelector = document.getElementById('mode-selector');
  const fpsDisplay = document.getElementById('fps-display');
  const perfHudPopover = document.getElementById('perf-hud-popover');
  const perfEngineEl = document.getElementById('perf-engine');
  const perfFrameTimeEl = document.getElementById('perf-frametime');
  const perfScaleEl = document.getElementById('perf-scale');
  const perfBandsEl = document.getElementById('perf-bands');
  const perfStatusEl = document.getElementById('perf-status');
  const presetNameLabel = document.getElementById('preset-name-label');
  const presetHud = document.getElementById('preset-hud');
  const miniTrackTitle = document.getElementById('mini-track-title');
  const dragDropOverlay = document.getElementById('drag-drop-overlay');
  const toastEl = document.getElementById('toast-notification');

  // Header & Layout Buttons
  const btnLayoutMode = document.getElementById('btn-layout-mode');
  const layoutModeSelector = document.getElementById('layout-mode-selector');
  const deckSkinSelector = document.getElementById('deck-skin-selector');
  const btnAutoVibe = document.getElementById('btn-auto-vibe');
  const btnEqualizer = document.getElementById('btn-equalizer');
  const btnLocalPlayer = document.getElementById('btn-local-player');

  // Drawers
  const drawerPreset = document.getElementById('drawer-preset-search');
  const drawerSettings = document.getElementById('drawer-settings');
  const drawerVibeLog = document.getElementById('drawer-vibe-log');
  const drawerEq = document.getElementById('drawer-eq');
  const drawerLocalPlayer = document.getElementById('drawer-local-player');
  const presetSearchInput = document.getElementById('preset-search-input');
  const presetListContainer = document.getElementById('preset-list-container');
  const presetTabs = document.getElementById('preset-tabs');
  const totalPresetCount = document.getElementById('total-preset-count');
  const favPresetCount = document.getElementById('fav-preset-count');

  // Theme Studio Elements
  const btnOpenThemeStudio = document.getElementById('btn-open-theme-studio');
  const modalThemeStudio = document.getElementById('modal-theme-studio');
  const btnCloseThemeStudio = document.getElementById('btn-close-theme-studio');
  const themeStudioPreview = document.getElementById('theme-studio-preview');
  const inputThemePrimary = document.getElementById('input-theme-primary');
  const inputThemeSecondary = document.getElementById('input-theme-secondary');
  const inputThemeVibrant = document.getElementById('input-theme-vibrant');
  const hexPrimary = document.getElementById('hex-primary');
  const hexSecondary = document.getElementById('hex-secondary');
  const hexVibrant = document.getElementById('hex-vibrant');
  const quickDuotones = document.getElementById('quick-duotones');
  const btnSaveCustomTheme = document.getElementById('btn-save-custom-theme');
  const swatchCustomPreview = document.getElementById('swatch-custom-preview');
  const customThemeDesc = document.getElementById('custom-theme-desc');

  // Settings Elements
  const settingsCategoryTabs = document.getElementById('settings-category-tabs');
  const visualizerToggleList = document.getElementById('visualizer-toggle-list');
  const btnResetSettings = document.getElementById('btn-reset-settings');
  const togglePomodoro = document.getElementById('toggle-pomodoro');
  const sliderPomoWork = document.getElementById('slider-pomo-work');
  const pomoWorkLabel = document.getElementById('pomo-work-label');
  const sliderPomoBreak = document.getElementById('slider-pomo-break');
  const pomoBreakLabel = document.getElementById('pomo-break-label');
  const pomodoroHeaderBadge = document.getElementById('pomodoro-header-badge');
  const toggleBpmSync = document.getElementById('toggle-bpm-sync');
  const toggleAutoVibe = document.getElementById('toggle-auto-vibe');
  const toggleBpmSmartCycle = document.getElementById('toggle-bpm-smart-cycle');
  const toggleEdgeSnapping = document.getElementById('toggle-edge-snapping');
  const toggleGlobalHotkeys = document.getElementById('toggle-global-hotkeys');
  const selectRenderScale = document.getElementById('select-render-scale');
  const inputPreferredApp = document.getElementById('input-preferred-app');
  const toggleDiscordRpc = document.getElementById('toggle-discord-rpc');
  const toggleDiscordWhitelist = document.getElementById('toggle-discord-whitelist');
  const toggleDiscordGhost = document.getElementById('toggle-discord-ghost');
  const toggleLightsEnabled = document.getElementById('toggle-lights-enabled');
  const selectLightsProtocol = document.getElementById('select-lights-protocol');
  const inputLightsHost = document.getElementById('input-lights-host');
  const inputLightsHueKey = document.getElementById('input-lights-hue-key');
  const hueExtraRow = document.getElementById('hue-extra-row');
  const btnLightsTest = document.getElementById('btn-lights-test');
  const btnExportProfile = document.getElementById('btn-export-profile');
  const btnImportProfile = document.getElementById('btn-import-profile');

  const themeSelector = document.getElementById('theme-selector');
  const vuStyleSelector = document.getElementById('vu-style-selector');
  const sliderSpeed = document.getElementById('slider-ultrablur-speed');
  const speedValLabel = document.getElementById('speed-val-label');
  const sliderUltraBlur = document.getElementById('slider-ultrablur-intensity');
  const ultrablurValLabel = document.getElementById('ultrablur-val-label');
  const sliderArtPulse = document.getElementById('slider-art-pulse');
  const artPulseValLabel = document.getElementById('art-pulse-val-label');
  const audioSourceSelect = document.getElementById('audio-source-select');
  const selectIdleFps = document.getElementById('select-idle-fps');
  const sliderGain = document.getElementById('slider-gain');
  const gainValLabel = document.getElementById('gain-val-label');
  const sliderBlendTime = document.getElementById('slider-blend-time');
  const blendValLabel = document.getElementById('blend-val-label');

  // Window Controls & MilkDrop HUD
  const btnPin = document.getElementById('btn-pin');
  const btnMin = document.getElementById('btn-minimize');
  const btnMax = document.getElementById('btn-maximize');
  const btnClose = document.getElementById('btn-close');
  const btnSettings = document.getElementById('btn-settings');

  const btnFavPreset = document.getElementById('hud-fav-preset');
  const btnPrevPreset = document.getElementById('hud-prev-preset');
  const btnNextPreset = document.getElementById('hud-next-preset');
  const btnRandPreset = document.getElementById('hud-rand-preset');
  const btnTimerPreset = document.getElementById('hud-timer-preset');
  const hudTimerBadge = document.getElementById('hud-timer-badge');
  const btnLockPreset = document.getElementById('hud-lock-preset');
  const btnSearchPreset = document.getElementById('hud-search-preset');

  function showToast(message, duration = 2800) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toastEl.classList.remove('show'), duration);
  }

  function closeAllDrawers(exceptEl = null) {
    [drawerPreset, drawerSettings, drawerVibeLog, drawerEq, drawerLocalPlayer, lyricsEngine.sheetDrawer, vibeLog.cardModal, modalThemeStudio]
      .forEach(d => {
        if (d && d !== exceptEl) d.classList.remove('open');
      });
  }

  // Available Visualizer Modes (v2.1 Classic + v3.0 NEON WebGL2 Shaders)
  const ALL_VISUALIZERS = [
    { id: 'milkdrop', label: 'MilkDrop', title: 'MilkDrop 2 (Butterchurn WebGL)' },
    { id: 'neon-fluid', label: 'Fluid', title: 'NEON Ferrofluid Liquid Ink (WebGL2)' },
    { id: 'neon-outrun', label: 'Outrun 3D', title: 'NEON Raymarched Outrun 3D Horizon (WebGL2)' },
    { id: 'neon-singularity', label: 'Singularity', title: 'NEON Cybernetic Singularity 3D (WebGL2)' },
    { id: 'spectrum', label: 'Spectrum', title: '24-Band LED Spectrum' },
    { id: 'oscilloscope', label: 'Scope', title: 'Phosphor CRT Oscilloscope' },
    { id: 'lyrics', label: 'Lyrics', title: 'Synced Karaoke Lyrics Studio' },
    { id: 'particles', label: 'Particles', title: 'Gravitational Particle Vortex' },
    { id: 'grid', label: 'Grid', title: 'Synthwave 2D Classic Grid' },
    { id: 'matrix', label: 'Matrix', title: 'Matrix Digital Rain' },
    { id: 'art', label: 'Art', title: 'Album Art Focus View' }
  ];

  const NEON_MODES = ['neon-fluid', 'neon-outrun', 'neon-singularity', 'neon-custom'];
  const CANVAS_2D_MODES = ['spectrum', 'oscilloscope', 'grid', 'matrix', 'particles'];

  // Auto-Vibe Director
  const autoVibe = new AutoVibeDirector(ultraBlur, (chosenMode, mood) => {
    setVisualizerMode(chosenMode);
    showToast(`✨ Auto-Vibe (${mood.toUpperCase()}) ➔ ${chosenMode.toUpperCase()}`, 2200);
  });

  // 2. Unified rAF-Coalesced Resize Coordinator (Zero Duplicate Resizes!)
  function resizeActiveCanvases() {
    resizeRafPending = false;
    ultraBlur.resize();
    if (currentVisualizerMode === 'milkdrop') butterchurnManager.resize();
    else if (NEON_MODES.includes(currentVisualizerMode)) neonShaders.resize();
    else if (currentVisualizerMode === 'spectrum') spectrumAnalyzer.resize();
    else if (currentVisualizerMode === 'oscilloscope') crtOscilloscope.resize();
    else if (currentVisualizerMode === 'grid') synthwaveGrid.resize();
    else if (currentVisualizerMode === 'matrix') matrixRain.resize();
    else if (currentVisualizerMode === 'particles') particleVortex.resize();

    if (drawerEq && drawerEq.classList.contains('open')) {
      equalizer.resizeCanvas();
    }
  }

  function scheduleResize() {
    if (resizeRafPending) return;
    resizeRafPending = true;
    requestAnimationFrame(resizeActiveCanvases);
  }

  if (window.ResizeObserver && visualizerStage) {
    const ro = new ResizeObserver(() => scheduleResize());
    ro.observe(visualizerStage);
    ro.observe(appContainer);
  } else {
    window.addEventListener('resize', scheduleResize);
  }

  // Visibility / Minimize Pause Listener (True 0% GPU when hidden or minimized!)
  function updateVisibilityState(visible) {
    isWindowVisible = !!visible && !document.hidden;
    if (isWindowVisible) {
      lastRenderTime = performance.now();
      scheduleResize();
    }
  }

  document.addEventListener('visibilitychange', () => updateVisibilityState(!document.hidden));
  if (window.winampNext && window.winampNext.window && window.winampNext.window.onVisibilityChange) {
    window.winampNext.window.onVisibilityChange((vis) => updateVisibilityState(vis));
  }

  // 3. Dynamic Visualizer Pill Renderer
  function renderVisualizerPills() {
    if (!modeSelector) return;
    modeSelector.innerHTML = '';
    cachedEnabledVisualizers = settings.get('enabledVisualizers') || ['milkdrop', 'neon-fluid', 'neon-outrun', 'spectrum', 'oscilloscope'];

    if (!cachedEnabledVisualizers.includes(currentVisualizerMode) && currentVisualizerMode !== 'neon-custom') {
      currentVisualizerMode = cachedEnabledVisualizers[0] || 'milkdrop';
      settings.set('activeVisualizer', currentVisualizerMode);
    }

    ALL_VISUALIZERS.forEach(viz => {
      if (cachedEnabledVisualizers.includes(viz.id)) {
        const pill = document.createElement('button');
        pill.className = `mode-pill ${viz.id === currentVisualizerMode ? 'active' : ''}`;
        pill.dataset.mode = viz.id;
        pill.title = viz.title;
        pill.textContent = viz.label;
        pill.addEventListener('click', () => setVisualizerMode(viz.id));
        modeSelector.appendChild(pill);
      }
    });

    setVisualizerMode(currentVisualizerMode);
  }

  function syncVisualizerCheckboxes() {
    if (!visualizerToggleList) return;
    const enabled = settings.get('enabledVisualizers') || [];
    visualizerToggleList.querySelectorAll('input[data-viz-mode]').forEach(input => {
      input.checked = enabled.includes(input.dataset.vizMode);
    });
  }

  if (visualizerToggleList) {
    visualizerToggleList.addEventListener('change', (e) => {
      const input = e.target.closest('input[data-viz-mode]');
      if (!input) return;
      let enabled = [...(settings.get('enabledVisualizers') || ['milkdrop'])];
      const mode = input.dataset.vizMode;
      if (input.checked) {
        if (!enabled.includes(mode)) enabled.push(mode);
      } else {
        if (enabled.length > 1) enabled = enabled.filter(m => m !== mode);
        else { input.checked = true; return; }
      }
      settings.set('enabledVisualizers', enabled);
      renderVisualizerPills();
    });
  }

  // 4. Visualizer Mode Switcher
  function setVisualizerMode(mode) {
    currentVisualizerMode = mode;
    if (mode !== 'neon-custom') settings.set('activeVisualizer', mode);

    if (modeSelector) {
      modeSelector.querySelectorAll('.mode-pill').forEach(pill => {
        pill.classList.toggle('active', pill.dataset.mode === mode);
      });
    }

    const isMilk = mode === 'milkdrop';
    const isNeon = NEON_MODES.includes(mode);
    const is2D = CANVAS_2D_MODES.includes(mode);

    canvasButterchurn.style.display = isMilk ? 'block' : 'none';
    if (canvasNeonGl) canvasNeonGl.style.display = isNeon ? 'block' : 'none';
    canvas2D.style.display = is2D ? 'block' : 'none';
    if (artFocusView) artFocusView.classList.toggle('active', mode === 'art');
    if (lyricsStageView) lyricsStageView.classList.toggle('active', mode === 'lyrics');
    if (presetHud) presetHud.style.display = isMilk ? 'flex' : 'none';

    particleVortex.setActive(mode === 'particles');
    neonShaders.setActive(isNeon);

    if (isNeon) {
      neonShaders.setMode(mode);
      neonShaders.resize();
    } else if (isMilk) {
      butterchurnManager.resize();
    } else if (is2D) {
      if (mode === 'spectrum') spectrumAnalyzer.resize();
      else if (mode === 'oscilloscope') crtOscilloscope.resize();
      else if (mode === 'grid') synthwaveGrid.resize();
      else if (mode === 'matrix') matrixRain.resize();
      else if (mode === 'particles') particleVortex.resize();
    } else if (mode === 'lyrics') {
      lyricsEngine.scrollToActiveLine(true);
    }
  }

  // 5. Hardware Deck Skin Switcher (v3.0)
  function applyDeckSkin(skin) {
    currentDeckSkin = skin || 'obsidian';
    appContainer.classList.remove('skin-obsidian', 'skin-winamp', 'skin-sonyes', 'skin-studio');
    appContainer.classList.add(`skin-${currentDeckSkin}`);
    if (deckSkinSelector) {
      deckSkinSelector.querySelectorAll('.style-card').forEach(c => {
        c.classList.toggle('active', c.dataset.skin === currentDeckSkin);
      });
    }
  }

  if (deckSkinSelector) {
    deckSkinSelector.addEventListener('click', (e) => {
      const card = e.target.closest('.style-card');
      if (card && card.dataset.skin) {
        applyDeckSkin(card.dataset.skin);
        settings.set('deckSkin', card.dataset.skin);
        showToast(`🎛️ Hardware Skin: ${card.querySelector('.style-card-title').textContent}`);
      }
    });
  }

  // 6. Layout Mode Controller (Dock / Split / Immersive / Ghost Mini-Bar)
  async function setLayoutMode(mode) {
    currentLayoutMode = mode;
    settings.set('layoutMode', mode);

    appContainer.classList.remove('layout-dock', 'layout-split', 'layout-immersive', 'layout-mini');
    appContainer.classList.add(`layout-${mode}`);

    if (mode === 'mini') closeAllDrawers();

    if (window.winampNext && window.winampNext.window && window.winampNext.window.setPipMode) {
      await window.winampNext.window.setPipMode(mode === 'mini');
    }

    if (layoutModeSelector) {
      layoutModeSelector.querySelectorAll('.style-card').forEach(card => {
        card.classList.toggle('active', card.dataset.layout === mode);
      });
    }

    applySplitRatios();
    setTimeout(scheduleResize, 60);
  }

  function cycleLayoutMode() {
    const modes = ['dock', 'split', 'immersive', 'mini'];
    setLayoutMode(modes[(modes.indexOf(currentLayoutMode) + 1) % modes.length]);
  }

  if (btnLayoutMode) btnLayoutMode.addEventListener('click', () => cycleLayoutMode());

  const miniBarInfo = document.getElementById('mini-bar-info');
  if (miniBarInfo) {
    miniBarInfo.addEventListener('click', () => {
      if (currentLayoutMode === 'mini') setLayoutMode('dock');
    });
  }

  if (layoutModeSelector) {
    layoutModeSelector.addEventListener('click', (e) => {
      const card = e.target.closest('.style-card');
      if (card && card.dataset.layout) setLayoutMode(card.dataset.layout);
    });
  }

  // Interactive Drag-to-Resize Layout Splitter (rAF-throttled)
  const layoutSplitter = document.getElementById('layout-splitter');
  const appContent = document.querySelector('.app-content');
  let isDraggingSplitter = false;

  function applySplitRatios() {
    const dockRatio = settings.get('dockSplitRatio') || 1.1;
    const splitRatio = settings.get('splitRatio') || 1.25;
    appContainer.style.setProperty('--dock-stage-ratio', dockRatio);
    appContainer.style.setProperty('--dock-deck-ratio', Math.max(0.3, 2.0 - dockRatio).toFixed(3));
    appContainer.style.setProperty('--split-stage-ratio', splitRatio);
    appContainer.style.setProperty('--split-deck-ratio', Math.max(0.3, 2.1 - splitRatio).toFixed(3));
    scheduleResize();
  }

  if (layoutSplitter) {
    layoutSplitter.addEventListener('mousedown', (e) => {
      if (currentLayoutMode !== 'dock' && currentLayoutMode !== 'split') return;
      isDraggingSplitter = true;
      layoutSplitter.classList.add('dragging');
      document.body.style.cursor = currentLayoutMode === 'dock' ? 'row-resize' : 'col-resize';
      document.body.style.userSelect = 'none';
      e.preventDefault();
    });

    layoutSplitter.addEventListener('dblclick', () => {
      settings.set('dockSplitRatio', 1.1);
      settings.set('splitRatio', 1.25);
      applySplitRatios();
      showToast('✓ Reset Layout Proportions');
    });
  }

  window.addEventListener('mousemove', (e) => {
    if (!isDraggingSplitter || !appContent) return;
    const rect = appContent.getBoundingClientRect();
    if (currentLayoutMode === 'dock') {
      const relY = Math.max(0.20, Math.min(0.85, (e.clientY - rect.top) / rect.height));
      appContainer.style.setProperty('--dock-stage-ratio', (relY * 2.0).toFixed(3));
      appContainer.style.setProperty('--dock-deck-ratio', ((1.0 - relY) * 2.0).toFixed(3));
      scheduleResize();
    } else if (currentLayoutMode === 'split') {
      const relX = Math.max(0.25, Math.min(0.80, (e.clientX - rect.left) / rect.width));
      appContainer.style.setProperty('--split-stage-ratio', (relX * 2.1).toFixed(3));
      appContainer.style.setProperty('--split-deck-ratio', ((1.0 - relX) * 2.1).toFixed(3));
      scheduleResize();
    }
  });

  window.addEventListener('mouseup', () => {
    if (!isDraggingSplitter) return;
    isDraggingSplitter = false;
    if (layoutSplitter) layoutSplitter.classList.remove('dragging');
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    if (currentLayoutMode === 'dock') {
      settings.set('dockSplitRatio', parseFloat(appContainer.style.getPropertyValue('--dock-stage-ratio')) || 1.1);
    } else if (currentLayoutMode === 'split') {
      settings.set('splitRatio', parseFloat(appContainer.style.getPropertyValue('--split-stage-ratio')) || 1.25);
    }
    showToast('✓ Layout Proportions Saved');
  });

  function markUserActive() {
    appContainer.classList.add('user-active');
    clearTimeout(userActiveTimeout);
    userActiveTimeout = setTimeout(() => appContainer.classList.remove('user-active'), 3200);
  }
  window.addEventListener('mousemove', markUserActive, { passive: true });
  window.addEventListener('mousedown', markUserActive, { passive: true });

  // 7. Audiophile 10-Band EQ UI Controller (Feedback-Proof!)
  const toggleEqEnabled = document.getElementById('toggle-eq-enabled');
  const eqBandModeSwitch = document.getElementById('eq-band-mode-switch');
  const eqPresetSelect = document.getElementById('eq-preset-select');
  const btnEqSavePreset = document.getElementById('btn-eq-save-preset');
  const btnEqReset = document.getElementById('btn-eq-reset');
  const sliderEqPreamp = document.getElementById('slider-eq-preamp');
  const eqPreampVal = document.getElementById('eq-preamp-val');
  const eqSliders10 = document.getElementById('eq-sliders-10band');
  const eqSliders3 = document.getElementById('eq-sliders-3band');
  const eqDspStatusPill = document.getElementById('eq-dsp-status-pill');
  const eqDspHint = document.getElementById('eq-dsp-hint');

  function updateEqDspBadge(sourceType, isSpeakerDsp) {
    if (!eqDspStatusPill) return;
    if (isSpeakerDsp) {
      eqDspStatusPill.textContent = 'SPEAKER DSP LIVE';
      eqDspStatusPill.classList.add('speaker-live');
      if (eqDspHint) {
        eqDspHint.innerHTML = '<strong>Live Speaker EQ Active:</strong> Sculpting direct audio output with soft-clip protection (zero loopback echo).';
      }
    } else {
      eqDspStatusPill.textContent = 'VISUALIZER SCULPT';
      eqDspStatusPill.classList.remove('speaker-live');
      if (eqDspHint) {
        eqDspHint.innerHTML = '<strong>Loopback Safe Mode:</strong> Shapes FFT &amp; visualizer response with zero speaker echo. Open <strong>Deck [M]</strong> for live speaker EQ DSP!';
      }
    }
  }

  function renderEqSliders() {
    if (!eqSliders10) return;
    eqSliders10.innerHTML = '';
    equalizer.frequencies.forEach((freq, idx) => {
      const col = document.createElement('div');
      col.className = 'eq-band-col';
      const val = equalizer.gains[idx] || 0;
      col.innerHTML = `
        <span class="eq-band-db" id="eq-db-${idx}">${val >= 0 ? '+' : ''}${val.toFixed(1)}</span>
        <div class="eq-slider-track-wrap">
          <input type="range" class="eq-vert-slider" data-band="${idx}" min="-12" max="12" step="0.5" value="${val}">
        </div>
        <span class="eq-band-freq">${equalizer.freqLabels[idx]}</span>
      `;
      const slider = col.querySelector('input');
      slider.addEventListener('input', (e) => {
        const db = parseFloat(e.target.value);
        equalizer.setBandGain(idx, db);
        const lbl = document.getElementById(`eq-db-${idx}`);
        if (lbl) lbl.textContent = `${db >= 0 ? '+' : ''}${db.toFixed(1)}`;
        syncEqPresetDropdown();
      });
      eqSliders10.appendChild(col);
    });
  }

  function syncEqPresetDropdown() {
    if (!eqPresetSelect) return;
    const names = Object.keys(equalizer.presets);
    eqPresetSelect.innerHTML = names.map(n => `<option value="${n}">${n}</option>`).join('') +
      (equalizer.currentPresetName === 'Custom' ? '<option value="Custom">Custom</option>' : '');
    eqPresetSelect.value = equalizer.currentPresetName || 'Flat';
  }

  function syncEqUI() {
    if (toggleEqEnabled) toggleEqEnabled.checked = equalizer.isEnabled;
    if (btnEqualizer) btnEqualizer.classList.toggle('active', equalizer.isEnabled);
    if (sliderEqPreamp) sliderEqPreamp.value = equalizer.preampGain;
    if (eqPreampVal) eqPreampVal.textContent = `${equalizer.preampGain >= 0 ? '+' : ''}${equalizer.preampGain.toFixed(1)} dB`;

    const is3 = equalizer.mode === '3band';
    if (eqSliders10) eqSliders10.style.display = is3 ? 'none' : 'grid';
    if (eqSliders3) eqSliders3.style.display = is3 ? 'flex' : 'none';
    if (eqBandModeSwitch) {
      eqBandModeSwitch.querySelectorAll('.eq-pill-btn').forEach(b => b.classList.toggle('active', b.dataset.eqMode === equalizer.mode));
    }

    equalizer.gains.forEach((db, idx) => {
      const sl = eqSliders10 ? eqSliders10.querySelector(`input[data-band="${idx}"]`) : null;
      const lbl = document.getElementById(`eq-db-${idx}`);
      if (sl) sl.value = db;
      if (lbl) lbl.textContent = `${db >= 0 ? '+' : ''}${db.toFixed(1)}`;
    });

    document.querySelectorAll('.eq-simple-slider').forEach(sl => {
      const idx = parseInt(sl.dataset.simpleIdx, 10);
      const db = equalizer.simpleGains[idx] || 0;
      sl.value = db;
      const lbl = document.getElementById(`eq-3b-val-${idx}`);
      if (lbl) lbl.textContent = `${db >= 0 ? '+' : ''}${db.toFixed(1)} dB`;
    });

    syncEqPresetDropdown();
  }

  renderEqSliders();
  syncEqUI();

  function toggleEqDrawer() {
    if (!drawerEq) return;
    const willOpen = !drawerEq.classList.contains('open');
    closeAllDrawers(drawerEq);
    drawerEq.classList.toggle('open', willOpen);
    if (willOpen) {
      syncEqUI();
      requestAnimationFrame(() => equalizer.resizeCanvas());
    }
  }

  if (btnEqualizer) btnEqualizer.addEventListener('click', toggleEqDrawer);
  const btnCloseEq = document.getElementById('btn-close-eq-drawer');
  if (btnCloseEq) btnCloseEq.addEventListener('click', () => drawerEq.classList.remove('open'));

  if (toggleEqEnabled) {
    toggleEqEnabled.addEventListener('change', (e) => {
      const on = equalizer.toggleEnabled(e.target.checked);
      if (btnEqualizer) btnEqualizer.classList.toggle('active', on);
      showToast(on ? '🎚️ 10-Band EQ Engaged' : '🎚️ EQ Bypassed (Bit-Perfect)');
    });
  }

  if (eqBandModeSwitch) {
    eqBandModeSwitch.addEventListener('click', (e) => {
      const btn = e.target.closest('.eq-pill-btn');
      if (btn && btn.dataset.eqMode) {
        equalizer.setMode(btn.dataset.eqMode);
        syncEqUI();
      }
    });
  }

  if (eqPresetSelect) {
    eqPresetSelect.addEventListener('change', (e) => {
      if (e.target.value !== 'Custom') {
        equalizer.loadPreset(e.target.value);
        if (!equalizer.isEnabled) equalizer.toggleEnabled(true);
        syncEqUI();
        showToast(`🎚️ EQ Preset: ${e.target.value}`);
      }
    });
  }

  if (btnEqSavePreset) {
    btnEqSavePreset.addEventListener('click', () => {
      const name = prompt('Name your custom EQ preset:', 'My NEON Curve');
      if (name && equalizer.saveCustomPreset(name)) {
        syncEqUI();
        showToast(`✓ Saved EQ Preset: ${name.trim()}`);
      }
    });
  }

  if (btnEqReset) {
    btnEqReset.addEventListener('click', () => {
      equalizer.resetFlat();
      syncEqUI();
      showToast('✓ EQ Reset to Flat (0 dB)');
    });
  }

  if (sliderEqPreamp) {
    sliderEqPreamp.addEventListener('input', (e) => {
      const db = parseFloat(e.target.value);
      equalizer.setPreamp(db);
      if (eqPreampVal) eqPreampVal.textContent = `${db >= 0 ? '+' : ''}${db.toFixed(1)} dB`;
    });
  }

  document.querySelectorAll('.eq-simple-slider').forEach(sl => {
    sl.addEventListener('input', (e) => {
      const idx = parseInt(sl.dataset.simpleIdx, 10);
      const db = parseFloat(e.target.value);
      equalizer.setSimpleGain(idx, db);
      const lbl = document.getElementById(`eq-3b-val-${idx}`);
      if (lbl) lbl.textContent = `${db >= 0 ? '+' : ''}${db.toFixed(1)} dB`;
      syncEqUI();
    });
  });

  // 8. Built-In Lossless & SomaFM Radio Deck UI Controller (v3.0)
  const btnPickAudioFiles = document.getElementById('btn-pick-audio-files');
  const btnReturnLoopback = document.getElementById('btn-return-loopback');
  const sliderPlayerVol = document.getElementById('slider-player-volume');
  const playerVolLabel = document.getElementById('player-vol-label');
  const radioStationsGrid = document.getElementById('radio-stations-grid');
  const playerQueueList = document.getElementById('player-queue-list');
  const playlistCountEl = document.getElementById('playlist-count');
  const btnPlayerShuffle = document.getElementById('btn-player-shuffle');
  const btnPlayerRepeat = document.getElementById('btn-player-repeat');
  const btnPlayerClear = document.getElementById('btn-player-clear');

  function renderRadioStations() {
    if (!radioStationsGrid) return;
    radioStationsGrid.innerHTML = '';
    localPlayer.radioStations.forEach(st => {
      const btn = document.createElement('button');
      btn.className = 'radio-station-chip';
      btn.innerHTML = `<strong>📻 ${st.title}</strong><span>${st.artist.replace('SomaFM ', '')}</span>`;
      btn.addEventListener('click', async () => {
        await localPlayer.playStation(st.id);
        if (audioSourceSelect) audioSourceSelect.value = 'player';
        deckHud.setSampleRate(audioEngine.sampleRate, 'player');
        showToast(`📻 Streaming ${st.title} (Live Speaker EQ Ready!)`);
      });
      radioStationsGrid.appendChild(btn);
    });
  }

  function renderPlaylistQueue() {
    if (!playerQueueList) return;
    if (playlistCountEl) playlistCountEl.textContent = localPlayer.playlist.length;
    if (localPlayer.playlist.length === 0) {
      playerQueueList.innerHTML = '<div class="vibe-empty-msg">Drop FLAC/WAV/MP3 files anywhere or click a SomaFM station above for direct live speaker EQ!</div>';
      return;
    }
    const frag = document.createDocumentFragment();
    localPlayer.playlist.forEach((item, idx) => {
      const row = document.createElement('div');
      row.className = `queue-track-row${idx === localPlayer.currentIndex && localPlayer.isActive ? ' playing' : ''}`;
      row.innerHTML = `
        <div class="queue-track-meta">
          <span class="queue-track-title">${item.isRadio ? '📻 ' : '🎵 '}${item.title}</span>
          <span class="queue-track-sub">${item.artist}</span>
        </div>
        <button class="queue-remove-btn" title="Remove">✕</button>
      `;
      row.addEventListener('click', async (e) => {
        if (e.target.closest('.queue-remove-btn')) {
          localPlayer.removeItem(idx);
          return;
        }
        await localPlayer.playIndex(idx);
        if (audioSourceSelect) audioSourceSelect.value = 'player';
        deckHud.setSampleRate(audioEngine.sampleRate, 'player');
      });
      frag.appendChild(row);
    });
    playerQueueList.innerHTML = '';
    playerQueueList.appendChild(frag);
  }

  function toggleLocalPlayerDrawer() {
    if (!drawerLocalPlayer) return;
    const willOpen = !drawerLocalPlayer.classList.contains('open');
    closeAllDrawers(drawerLocalPlayer);
    drawerLocalPlayer.classList.toggle('open', willOpen);
    if (willOpen) renderPlaylistQueue();
  }

  renderRadioStations();
  localPlayer.onStateChange = () => renderPlaylistQueue();
  localPlayer.onTrackUpdate = (track) => handleTrackUpdate(track);

  if (btnLocalPlayer) btnLocalPlayer.addEventListener('click', toggleLocalPlayerDrawer);
  const btnClosePlayer = document.getElementById('btn-close-player-drawer');
  if (btnClosePlayer) btnClosePlayer.addEventListener('click', () => drawerLocalPlayer.classList.remove('open'));

  if (btnPickAudioFiles) {
    btnPickAudioFiles.addEventListener('click', async () => {
      if (window.winampNext && window.winampNext.files) {
        const picked = await window.winampNext.files.pickAudioFiles();
        if (picked && picked.length > 0) {
          const added = localPlayer.addLocalFiles(picked);
          if (audioSourceSelect) audioSourceSelect.value = 'player';
          deckHud.setSampleRate(audioEngine.sampleRate, 'player');
          showToast(`💿 Added ${added} track${added > 1 ? 's' : ''} to Lossless Deck`);
        }
      }
    });
  }

  if (btnReturnLoopback) {
    btnReturnLoopback.addEventListener('click', async () => {
      localPlayer.stopAndReturnToLoopback();
      await audioEngine.setSource('loopback');
      if (audioSourceSelect) audioSourceSelect.value = 'loopback';
      deckHud.setSampleRate(audioEngine.sampleRate, 'loopback');
      showToast('🔊 Returned to System Audio Loopback');
    });
  }

  if (sliderPlayerVol) {
    sliderPlayerVol.addEventListener('input', (e) => {
      const pct = parseInt(e.target.value, 10);
      audioEngine.setPlayerVolume(pct / 100);
      settings.set('playerVolume', pct / 100);
      if (playerVolLabel) playerVolLabel.textContent = `${pct}%`;
    });
  }

  if (btnPlayerShuffle) {
    btnPlayerShuffle.addEventListener('click', () => {
      localPlayer.isShuffle = !localPlayer.isShuffle;
      btnPlayerShuffle.classList.toggle('active', localPlayer.isShuffle);
    });
  }
  if (btnPlayerRepeat) {
    btnPlayerRepeat.addEventListener('click', () => {
      localPlayer.isRepeat = !localPlayer.isRepeat;
      btnPlayerRepeat.classList.toggle('active', localPlayer.isRepeat);
    });
  }
  if (btnPlayerClear) {
    btnPlayerClear.addEventListener('click', () => localPlayer.clearPlaylist());
  }

  // Route Deck transport & seek seamlessly between Local Player and SMTC/MPRIS!
  deckHud.onTransportCommand = async (action) => {
    if (!localPlayer.isActive) return false;
    if (action === 'toggle') await localPlayer.togglePlayPause();
    else if (action === 'next') await localPlayer.next();
    else if (action === 'previous') await localPlayer.previous();
    return true;
  };

  deckHud.onSeekCommand = (seconds) => {
    if (localPlayer.isActive) {
      localPlayer.seek(seconds);
    } else if (window.winampNext && window.winampNext.smtc && window.winampNext.smtc.seek) {
      window.winampNext.smtc.seek(seconds);
    }
    lyricsEngine.seekTo(seconds);
  };

  lyricsEngine.onSeekRequest = (seconds) => {
    deckHud.onSeekCommand(seconds);
    deckHud.setTimeline(seconds, deckHud.timelineDuration, deckHud.isPlaying);
  };

  // 9. Theme Studio Controller
  function updateStudioPreview(applyLive = true) {
    if (!themeStudioPreview) return;
    const p = inputThemePrimary.value;
    const s = inputThemeSecondary.value;
    const v = inputThemeVibrant.value;
    hexPrimary.textContent = p.toUpperCase();
    hexSecondary.textContent = s.toUpperCase();
    hexVibrant.textContent = v.toUpperCase();
    themeStudioPreview.style.background = `radial-gradient(circle at 30% 30%, ${p} 0%, ${s} 60%, #06060a 100%)`;
    if (applyLive) {
      ultraBlur.setCustomPalette(p, s, v);
      ultraBlur.setTheme('custom');
    }
  }

  if (inputThemePrimary) inputThemePrimary.addEventListener('input', () => updateStudioPreview(true));
  if (inputThemeSecondary) inputThemeSecondary.addEventListener('input', () => updateStudioPreview(true));
  if (inputThemeVibrant) inputThemeVibrant.addEventListener('input', () => updateStudioPreview(true));

  if (quickDuotones) {
    quickDuotones.addEventListener('click', (e) => {
      const chip = e.target.closest('.duotone-chip');
      if (chip && chip.dataset.p) {
        inputThemePrimary.value = chip.dataset.p;
        inputThemeSecondary.value = chip.dataset.s;
        inputThemeVibrant.value = chip.dataset.v || chip.dataset.s;
        updateStudioPreview(true);
      }
    });
  }

  if (btnOpenThemeStudio) {
    btnOpenThemeStudio.addEventListener('click', () => {
      closeAllDrawers(modalThemeStudio);
      if (modalThemeStudio) {
        modalThemeStudio.classList.add('open');
        updateStudioPreview(false);
      }
    });
  }

  if (btnCloseThemeStudio) {
    btnCloseThemeStudio.addEventListener('click', () => {
      if (modalThemeStudio) modalThemeStudio.classList.remove('open');
      ultraBlur.setTheme(settings.get('theme') || 'auto');
    });
  }

  if (btnSaveCustomTheme) {
    btnSaveCustomTheme.addEventListener('click', () => {
      const p = inputThemePrimary.value;
      const s = inputThemeSecondary.value;
      const v = inputThemeVibrant.value;
      settings.set('customPalette', { primary: p, secondary: s, vibrant: v });
      ultraBlur.setCustomPalette(p, s, v);
      ultraBlur.setTheme('custom');
      settings.set('theme', 'custom');
      if (swatchCustomPreview) swatchCustomPreview.style.background = `linear-gradient(135deg, ${p}, ${s})`;
      if (customThemeDesc) customThemeDesc.textContent = `${p.toUpperCase()} / ${s.toUpperCase()}`;
      if (themeSelector) {
        themeSelector.querySelectorAll('.style-card').forEach(c => c.classList.toggle('active', c.dataset.theme === 'custom'));
      }
      if (modalThemeStudio) modalThemeStudio.classList.remove('open');
      showToast('✨ Bespoke Custom Theme Applied!');
    });
  }

  // 10. Apply All Saved Preferences on Startup
  function syncSmartLightsSettings() {
    const cfg = {
      enabled: toggleLightsEnabled ? toggleLightsEnabled.checked : false,
      protocol: selectLightsProtocol ? selectLightsProtocol.value : 'wled',
      host: inputLightsHost ? inputLightsHost.value.trim() : '',
      port: (selectLightsProtocol && selectLightsProtocol.value === 'govee') ? 4003 : 21324,
      hueApiKey: inputLightsHueKey ? inputLightsHueKey.value.trim() : '',
      brightness: 0.85,
      bassReactivity: 0.55
    };
    if (hueExtraRow) hueExtraRow.style.display = cfg.protocol === 'hue' ? 'block' : 'none';
    settings.set('smartLights', cfg);
    ultraBlur.setLightsEnabled(cfg.enabled && !!cfg.host);
    if (window.winampNext && window.winampNext.lights) {
      window.winampNext.lights.setConfig(cfg);
    }
  }

  function applyAllSettings() {
    const savedTheme = settings.get('theme') || 'auto';
    const customPal = settings.get('customPalette') || { primary: '#ff2a6d', secondary: '#05d9e8', vibrant: '#ffaa00' };

    if (swatchCustomPreview) swatchCustomPreview.style.background = `linear-gradient(135deg, ${customPal.primary}, ${customPal.secondary})`;
    if (customThemeDesc && savedTheme === 'custom') customThemeDesc.textContent = `${customPal.primary.toUpperCase()} / ${customPal.secondary.toUpperCase()}`;
    if (inputThemePrimary) inputThemePrimary.value = customPal.primary;
    if (inputThemeSecondary) inputThemeSecondary.value = customPal.secondary;
    if (inputThemeVibrant) inputThemeVibrant.value = customPal.vibrant || customPal.secondary;

    ultraBlur.setCustomPalette(customPal.primary, customPal.secondary, customPal.vibrant);
    ultraBlur.setTheme(savedTheme);
    if (themeSelector) {
      themeSelector.querySelectorAll('.style-card').forEach(c => c.classList.toggle('active', c.dataset.theme === savedTheme));
    }

    applyDeckSkin(settings.get('deckSkin') || 'obsidian');

    const savedVu = settings.get('vuStyle');
    deckHud.setVUMeterStyle(savedVu);
    if (vuStyleSelector) {
      vuStyleSelector.querySelectorAll('.style-card').forEach(c => c.classList.toggle('active', c.dataset.vuStyle === savedVu));
    }

    const savedSpeed = settings.get('ambientSpeed');
    ultraBlur.setSpeed(savedSpeed);
    if (sliderSpeed) {
      sliderSpeed.value = savedSpeed;
      speedValLabel.textContent = `${savedSpeed.toFixed(2)}x (${savedSpeed <= 0.1 ? 'Zen Still' : savedSpeed <= 0.35 ? 'Smooth' : 'Dynamic'})`;
    }

    const savedIntensity = settings.get('ambientIntensity');
    ultraBlur.setIntensity(savedIntensity);
    if (sliderUltraBlur) {
      sliderUltraBlur.value = Math.round(savedIntensity * 100);
      ultrablurValLabel.textContent = `${Math.round(savedIntensity * 100)}%`;
    }

    cachedArtPulse = settings.get('artBassPulse') !== undefined ? settings.get('artBassPulse') : 1.0;
    if (sliderArtPulse) {
      sliderArtPulse.value = cachedArtPulse;
      artPulseValLabel.textContent = `${cachedArtPulse.toFixed(1)}x (${cachedArtPulse <= 0.2 ? 'Still' : cachedArtPulse <= 1.2 ? 'Dynamic' : 'Bass Thump'})`;
    }

    const savedGain = settings.get('audioGain');
    audioEngine.setGain(savedGain);
    if (sliderGain) {
      sliderGain.value = savedGain;
      gainValLabel.textContent = `${savedGain.toFixed(1)}x`;
    }

    const savedVol = settings.get('playerVolume') !== undefined ? settings.get('playerVolume') : 0.85;
    audioEngine.setPlayerVolume(savedVol);
    if (sliderPlayerVol) sliderPlayerVol.value = Math.round(savedVol * 100);
    if (playerVolLabel) playerVolLabel.textContent = `${Math.round(savedVol * 100)}%`;

    const savedBlend = settings.get('blendDuration');
    butterchurnManager.setBlendTime(savedBlend);
    if (sliderBlendTime) {
      sliderBlendTime.value = savedBlend;
      blendValLabel.textContent = `${savedBlend.toFixed(1)}s`;
    }

    cachedRenderScale = Number(settings.get('renderScale')) || 1.0;
    butterchurnManager.setRenderScale(cachedRenderScale);
    neonShaders.setRenderScale(cachedRenderScale);
    if (selectRenderScale) selectRenderScale.value = String(cachedRenderScale);

    currentIdleFpsCap = settings.get('idleFpsCap') || '60';
    if (selectIdleFps) selectIdleFps.value = currentIdleFpsCap;

    const isSnap = settings.get('edgeSnapping');
    if (toggleEdgeSnapping) toggleEdgeSnapping.checked = isSnap;
    if (window.winampNext && window.winampNext.window && window.winampNext.window.setSnapEnabled) {
      window.winampNext.window.setSnapEnabled(isSnap);
    }

    const gh = !!settings.get('globalHotkeys');
    if (toggleGlobalHotkeys) toggleGlobalHotkeys.checked = gh;
    if (window.winampNext && window.winampNext.hotkeys) {
      window.winampNext.hotkeys.setEnabled(gh);
    }

    const prefApp = settings.get('preferredApp') || '';
    if (inputPreferredApp) inputPreferredApp.value = prefApp;
    if (window.winampNext && window.winampNext.smtc && window.winampNext.smtc.setPreferredApp) {
      window.winampNext.smtc.setPreferredApp(prefApp);
    }

    const pomoConfig = settings.get('pomodoro');
    pomodoro.init(pomoConfig);
    if (togglePomodoro) togglePomodoro.checked = pomodoro.isEnabled;
    if (sliderPomoWork) { sliderPomoWork.value = pomodoro.workMinutes; pomoWorkLabel.textContent = `${pomodoro.workMinutes} min`; }
    if (sliderPomoBreak) { sliderPomoBreak.value = pomodoro.breakMinutes; pomoBreakLabel.textContent = `${pomodoro.breakMinutes} min`; }

    const bpmState = !!settings.get('bpmSync');
    bpmEngine.setEnabled(bpmState);
    if (toggleBpmSync) toggleBpmSync.checked = bpmState;

    const autoVibeOn = !!settings.get('autoVibe');
    autoVibe.setEnabled(autoVibeOn);
    if (toggleAutoVibe) toggleAutoVibe.checked = autoVibeOn;
    if (btnAutoVibe) btnAutoVibe.classList.toggle('active', autoVibeOn);

    const bpmSmart = !!settings.get('bpmSmartCycle');
    butterchurnManager.setBpmSmartCycle(bpmSmart);
    if (toggleBpmSmartCycle) toggleBpmSmartCycle.checked = bpmSmart;

    const discordConfig = settings.get('discord');
    if (toggleDiscordRpc) toggleDiscordRpc.checked = discordConfig.isEnabled;
    if (toggleDiscordWhitelist) toggleDiscordWhitelist.checked = discordConfig.whitelistOnly;
    if (toggleDiscordGhost) toggleDiscordGhost.checked = discordConfig.isGhostMode;
    if (window.winampNext && window.winampNext.discord) window.winampNext.discord.setSettings(discordConfig);

    const lightsCfg = settings.get('smartLights') || {};
    if (toggleLightsEnabled) toggleLightsEnabled.checked = !!lightsCfg.enabled;
    if (selectLightsProtocol) selectLightsProtocol.value = lightsCfg.protocol || 'wled';
    if (inputLightsHost) inputLightsHost.value = lightsCfg.host || '';
    if (inputLightsHueKey) inputLightsHueKey.value = lightsCfg.hueApiKey || '';
    if (hueExtraRow) hueExtraRow.style.display = (lightsCfg.protocol === 'hue') ? 'block' : 'none';
    ultraBlur.setLightsEnabled(!!lightsCfg.enabled && !!lightsCfg.host);
    if (window.winampNext && window.winampNext.lights) window.winampNext.lights.setConfig(lightsCfg);

    syncVisualizerCheckboxes();
    renderVisualizerPills();
    setLayoutMode(currentLayoutMode);
  }

  // 11. Initialize Audio Engine, Bulletproof EQ Chain & Visualizers
  try {
    await audioEngine.init();
    equalizer.attachToAudioEngine(audioEngine);
    audioEngine.onSourceChange((src, isSpeakerDsp) => updateEqDspBadge(src, isSpeakerDsp));
    updateEqDspBadge(audioEngine.currentSourceType, audioEngine.currentSourceType === 'player' || audioEngine.currentSourceType === 'synth');
    deckHud.setSampleRate(audioEngine.sampleRate, audioEngine.currentSourceType);

    butterchurnManager.init(audioEngine);

    // Restore custom .milk presets
    const savedCustomPresets = settings.get('customPresets') || {};
    Object.entries(savedCustomPresets).forEach(([presetName, presetObj]) => {
      butterchurnManager.presets[presetName] = presetObj;
      butterchurnManager.customKeys.add(presetName);
      if (!butterchurnManager.presetKeys.includes(presetName)) {
        butterchurnManager.presetKeys.unshift(presetName);
      }
    });

    // Restore last custom .glsl shader if present
    const savedShaders = settings.get('customShaders') || {};
    const shaderNames = Object.keys(savedShaders);
    if (shaderNames.length > 0) {
      try {
        neonShaders.loadCustomShader(shaderNames[0], savedShaders[shaderNames[0]]);
      } catch (e) {}
    }

    butterchurnManager.onPresetChangeCallback = (name, isLocked, isFav) => {
      presetNameLabel.textContent = name;
      if (btnLockPreset) btnLockPreset.classList.toggle('locked', isLocked);
      if (btnFavPreset) btnFavPreset.classList.toggle('favorited', !!isFav);
      updateCounts();
    };

    presetNameLabel.textContent = butterchurnManager.getCurrentPresetName();
    updateCounts();
  } catch (e) {
    console.error('Audio/Visualizer initialization error:', e);
  }

  applyAllSettings();

  // 12. Universal Drag-and-Drop (.milk / .json presets, .glsl / .frag shaders, AND .flac/.mp3/.wav audio!)
  window.addEventListener('dragenter', (e) => { e.preventDefault(); if (dragDropOverlay) dragDropOverlay.classList.add('active'); });
  window.addEventListener('dragover', (e) => { e.preventDefault(); if (dragDropOverlay) dragDropOverlay.classList.add('active'); });
  window.addEventListener('dragleave', (e) => {
    if (e.relatedTarget === null || e.clientX <= 0 || e.clientY <= 0) {
      if (dragDropOverlay) dragDropOverlay.classList.remove('active');
    }
  });

  window.addEventListener('drop', (e) => {
    e.preventDefault();
    if (dragDropOverlay) dragDropOverlay.classList.remove('active');
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length === 0) return;

    const audioExts = /\.(flac|wav|mp3|ogg|m4a|aac|opus|webm)$/i;
    const audioFiles = files.filter(f => audioExts.test(f.name));
    if (audioFiles.length > 0) {
      const added = localPlayer.addLocalFiles(audioFiles);
      if (audioSourceSelect) audioSourceSelect.value = 'player';
      deckHud.setSampleRate(audioEngine.sampleRate, 'player');
      showToast(`💿 Queued ${added} audio file${added > 1 ? 's' : ''} (Live Speaker EQ Ready!)`);
      return;
    }

    const file = files[0];
    const name = file.name;
    const reader = new FileReader();

    if (/\.(glsl|frag|fs)$/i.test(name)) {
      reader.onload = (ev) => {
        try {
          const cleanName = name.replace(/\.(glsl|frag|fs)$/i, '');
          neonShaders.loadCustomShader(cleanName, ev.target.result);
          settings.updateNested('customShaders', cleanName, ev.target.result);
          setVisualizerMode('neon-custom');
          showToast(`✨ Compiled & Loaded NEON GLSL Shader: ${cleanName}`);
        } catch (err) {
          showToast(`GLSL Error: ${err.message}`, 4500);
        }
      };
      reader.readAsText(file);
    } else {
      const cleanName = name.replace(/\.(milk|json)$/i, '');
      reader.onload = (ev) => {
        try {
          let presetObj;
          try { presetObj = JSON.parse(ev.target.result); } catch { presetObj = ev.target.result; }
          if (presetObj) {
            butterchurnManager.loadCustomPreset(cleanName, presetObj);
            settings.updateNested('customPresets', cleanName, presetObj);
            setVisualizerMode('milkdrop');
            showToast(`✓ Saved & Loaded Preset: ${cleanName}`);
            updateCounts();
          }
        } catch (err) {
          showToast(`Error loading preset: ${err.message}`);
        }
      };
      reader.readAsText(file);
    }
  });

  // 13. Connect Ultra-Lean Dirty-Checked SMTC / MPRIS Listener (Zero Redundant Polling!)
  function handleTrackUpdate(track) {
    if (!track) return;
    // If Built-In Local Player is actively playing, ignore background external SMTC noise
    if (localPlayer.isActive && !track.isLocalPlayer) return;

    deckHud.updateTrack(track);
    lyricsEngine.updateTrack(track);
    vibeLog.onTrackChange(track, bpmEngine.currentBPM || 120);

    if (miniTrackTitle) {
      const nextText = `${track.title} • ${track.artist || 'VibeAmp'}`;
      if (miniTrackTitle.textContent !== nextText) miniTrackTitle.textContent = nextText;
    }
  }

  if (window.winampNext && window.winampNext.smtc) {
    window.winampNext.smtc.onTrackUpdate((track) => handleTrackUpdate(track));

    if (window.winampNext.smtc.onTimelineUpdate) {
      window.winampNext.smtc.onTimelineUpdate((timeline) => {
        if (localPlayer.isActive) return;
        deckHud.updateTimelineDelta(timeline);
        lyricsEngine.setPlaybackState(timeline.status === 'Playing');
        if (typeof timeline.position === 'number') {
          lyricsEngine.syncTimelinePosition(timeline.position, timeline.duration);
        }
      });
    }

    window.winampNext.smtc.onNoTrack(() => {
      if (localPlayer.isActive) return;
      deckHud.setIdleState();
      if (miniTrackTitle) miniTrackTitle.textContent = 'Waiting for audio playback...';
    });

    window.winampNext.smtc.getCurrentTrack().then((track) => {
      if (track) handleTrackUpdate(track);
    });

    if (window.winampNext.tray) {
      window.winampNext.tray.onNextPreset(() => butterchurnManager.nextPreset());
    }

    if (window.winampNext.hotkeys && window.winampNext.hotkeys.onTrigger) {
      window.winampNext.hotkeys.onTrigger((action) => {
        if (action === 'next-preset') butterchurnManager.nextPreset();
        else if (action === 'toggle-mini') setLayoutMode(currentLayoutMode === 'mini' ? 'dock' : 'mini');
        else if (action === 'toggle-favorite') {
          const isFav = butterchurnManager.toggleFavorite();
          if (btnFavPreset) btnFavPreset.classList.toggle('favorited', isFav);
          updateCounts();
        } else if (action === 'next-track') deckHud.dispatchTransport('next');
        else if (action === 'prev-track') deckHud.dispatchTransport('previous');
      });
    }
  }

  // 14. Preset Navigation, Mood Collections & Fragment-Rendered Search
  function updateCounts() {
    if (totalPresetCount) totalPresetCount.textContent = butterchurnManager.presetKeys.length;
    if (favPresetCount) favPresetCount.textContent = butterchurnManager.getFavoritesCount();
  }

  btnPrevPreset.addEventListener('click', () => butterchurnManager.prevPreset());
  btnNextPreset.addEventListener('click', () => butterchurnManager.nextPreset());
  btnRandPreset.addEventListener('click', () => butterchurnManager.randomPreset());
  btnLockPreset.addEventListener('click', () => {
    const locked = butterchurnManager.toggleLock();
    btnLockPreset.classList.toggle('locked', locked);
  });
  btnFavPreset.addEventListener('click', () => {
    const isFav = butterchurnManager.toggleFavorite();
    btnFavPreset.classList.toggle('favorited', isFav);
    updateCounts();
    if (drawerPreset.classList.contains('open')) populatePresetList(presetSearchInput.value);
  });

  const autoCycleIntervals = [0, 60, 180, 600];
  const autoCycleLabels = { 0: 'Off', 60: '1m', 180: '3m', 600: '10m' };
  let currentAutoCycle = settings.get('autoCycleInterval') || 0;

  function updateAutoCycleUI(val) {
    currentAutoCycle = val;
    butterchurnManager.setAutoCycleInterval(val);
    if (hudTimerBadge) hudTimerBadge.textContent = autoCycleLabels[val] || 'Off';
    if (btnTimerPreset) btnTimerPreset.classList.toggle('active', val > 0);
  }
  updateAutoCycleUI(currentAutoCycle);

  if (btnTimerPreset) {
    btnTimerPreset.addEventListener('click', () => {
      const nextVal = autoCycleIntervals[(autoCycleIntervals.indexOf(currentAutoCycle) + 1) % autoCycleIntervals.length];
      settings.set('autoCycleInterval', nextVal);
      updateAutoCycleUI(nextVal);
      showToast(`⏱️ Auto-Preset Cycle: ${autoCycleLabels[nextVal] === 'Off' ? 'Disabled' : autoCycleLabels[nextVal]}`);
    });
  }

  const presetBadge = document.querySelector('.preset-info-badge');
  if (presetBadge) presetBadge.addEventListener('click', () => togglePresetDrawer());

  function parseAuthor(presetName) {
    if (presetName.includes(' - ')) return presetName.split(' - ')[0].trim();
    if (presetName.includes('_')) return presetName.split('_')[0].trim();
    return 'MilkDrop 2';
  }

  function populatePresetList(filterText = '') {
    presetListContainer.innerHTML = '';
    let keys = butterchurnManager.getKeysForMood(currentPresetFilterTab);

    if (filterText.trim()) {
      const q = filterText.toLowerCase();
      keys = keys.filter(k => k.toLowerCase().includes(q));
    }

    if (keys.length === 0) {
      const emptyMsg = document.createElement('div');
      emptyMsg.style.cssText = 'padding:24px 12px;text-align:center;color:var(--text-muted);font-size:12px;';
      emptyMsg.textContent = currentPresetFilterTab === 'favorites'
        ? 'No favorited presets yet. Click ⭐ to favorite!'
        : (currentPresetFilterTab === 'custom' ? 'Drop a .milk or .json file to add custom presets!' : 'No presets match your search.');
      presetListContainer.appendChild(emptyMsg);
      return;
    }

    const frag = document.createDocumentFragment();
    const curName = butterchurnManager.getCurrentPresetName();
    keys.slice(0, 150).forEach(key => {
      const item = document.createElement('div');
      const isFav = butterchurnManager.isFavorite(key);
      item.className = 'preset-list-item' + (key === curName ? ' selected' : '');
      item.innerHTML = `
        <div class="preset-item-info">
          <span class="preset-item-name">${key}</span>
          <span class="preset-item-author">${parseAuthor(key)}</span>
        </div>
        <button class="preset-fav-btn ${isFav ? 'favorited' : ''}" title="${isFav ? 'Remove from favorites' : 'Add to favorites'}">
          <svg viewBox="0 0 24 24"><path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"/></svg>
        </button>
      `;
      item.addEventListener('click', (e) => {
        if (e.target.closest('.preset-fav-btn')) return;
        butterchurnManager.loadPresetByName(key);
        drawerPreset.classList.remove('open');
      });
      item.querySelector('.preset-fav-btn').addEventListener('click', (e) => {
        e.stopPropagation();
        const nextFav = butterchurnManager.toggleFavorite(key);
        e.currentTarget.classList.toggle('favorited', nextFav);
        updateCounts();
        if (currentPresetFilterTab === 'favorites' && !nextFav) populatePresetList(presetSearchInput.value);
      });
      frag.appendChild(item);
    });
    presetListContainer.appendChild(frag);
  }

  function togglePresetDrawer() {
    const willOpen = !drawerPreset.classList.contains('open');
    closeAllDrawers(drawerPreset);
    drawerPreset.classList.toggle('open', willOpen);
    if (willOpen) {
      updateCounts();
      populatePresetList(presetSearchInput.value);
      presetSearchInput.focus();
    }
  }

  btnSearchPreset.addEventListener('click', () => togglePresetDrawer());
  document.getElementById('btn-close-preset-drawer').addEventListener('click', () => drawerPreset.classList.remove('open'));

  presetTabs.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('.drawer-tab-btn');
    if (tabBtn && tabBtn.dataset.tab) {
      currentPresetFilterTab = tabBtn.dataset.tab;
      presetTabs.querySelectorAll('.drawer-tab-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.tab === currentPresetFilterTab));
      butterchurnManager.setCycleMode(currentPresetFilterTab);
      populatePresetList(presetSearchInput.value);
    }
  });

  presetSearchInput.addEventListener('input', (e) => {
    clearTimeout(presetSearchTimer);
    presetSearchTimer = setTimeout(() => populatePresetList(e.target.value), 120);
  });

  // 15. Settings Drawer & v3.0 Controls Wiring
  btnSettings.addEventListener('click', () => {
    const willOpen = !drawerSettings.classList.contains('open');
    closeAllDrawers(drawerSettings);
    drawerSettings.classList.toggle('open', willOpen);
  });
  document.getElementById('btn-close-settings-drawer').addEventListener('click', () => drawerSettings.classList.remove('open'));

  if (settingsCategoryTabs) {
    settingsCategoryTabs.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('.drawer-tab-btn');
      if (tabBtn && tabBtn.dataset.settingsTab) {
        const tabKey = tabBtn.dataset.settingsTab;
        settingsCategoryTabs.querySelectorAll('.drawer-tab-btn').forEach(b => b.classList.toggle('active', b === tabBtn));
        document.querySelectorAll('.settings-tab-panel').forEach(panel => panel.classList.toggle('active', panel.id === `settings-panel-${tabKey}`));
      }
    });
  }

  // Clickable Performance Telemetry HUD Toggle
  if (fpsDisplay && perfHudPopover) {
    fpsDisplay.addEventListener('click', () => perfHudPopover.classList.toggle('open'));
  }

  // Auto-Vibe Director header button & settings toggle
  function setAutoVibeState(on) {
    autoVibe.setEnabled(on);
    settings.set('autoVibe', on);
    if (toggleAutoVibe) toggleAutoVibe.checked = on;
    if (btnAutoVibe) btnAutoVibe.classList.toggle('active', on);
    showToast(on ? '✨ Auto-Vibe Director Active' : 'Auto-Vibe Director Paused');
  }
  if (btnAutoVibe) btnAutoVibe.addEventListener('click', () => setAutoVibeState(!autoVibe.isEnabled));
  if (toggleAutoVibe) toggleAutoVibe.addEventListener('change', (e) => setAutoVibeState(e.target.checked));

  if (toggleBpmSmartCycle) {
    toggleBpmSmartCycle.addEventListener('change', (e) => {
      butterchurnManager.setBpmSmartCycle(e.target.checked);
      settings.set('bpmSmartCycle', e.target.checked);
    });
  }

  if (toggleGlobalHotkeys) {
    toggleGlobalHotkeys.addEventListener('change', async (e) => {
      settings.set('globalHotkeys', e.target.checked);
      if (window.winampNext && window.winampNext.hotkeys) {
        await window.winampNext.hotkeys.setEnabled(e.target.checked);
      }
      showToast(e.target.checked ? '⌨️ Global Hotkeys Enabled' : 'Global Hotkeys Disabled');
    });
  }

  if (selectRenderScale) {
    selectRenderScale.addEventListener('change', (e) => {
      cachedRenderScale = parseFloat(e.target.value) || 1.0;
      settings.set('renderScale', cachedRenderScale);
      butterchurnManager.setRenderScale(cachedRenderScale);
      neonShaders.setRenderScale(cachedRenderScale);
      showToast(`⚡ WebGL Render Scale: ${Math.round(cachedRenderScale * 100)}%`);
    });
  }

  if (inputPreferredApp) {
    let appFilterTimer = null;
    inputPreferredApp.addEventListener('input', (e) => {
      clearTimeout(appFilterTimer);
      appFilterTimer = setTimeout(() => {
        const val = e.target.value.trim();
        settings.set('preferredApp', val);
        if (window.winampNext && window.winampNext.smtc && window.winampNext.smtc.setPreferredApp) {
          window.winampNext.smtc.setPreferredApp(val);
        }
        showToast(val ? `🎯 Media HUD Pinned to: ${val}` : '🎯 Media HUD: Auto (All Apps)');
      }, 450);
    });
  }

  // Smart Lighting LAN Bridge bindings
  if (toggleLightsEnabled) toggleLightsEnabled.addEventListener('change', syncSmartLightsSettings);
  if (selectLightsProtocol) selectLightsProtocol.addEventListener('change', syncSmartLightsSettings);
  if (inputLightsHost) inputLightsHost.addEventListener('change', syncSmartLightsSettings);
  if (inputLightsHueKey) inputLightsHueKey.addEventListener('change', syncSmartLightsSettings);
  if (btnLightsTest) {
    btnLightsTest.addEventListener('click', async () => {
      syncSmartLightsSettings();
      if (window.winampNext && window.winampNext.lights) {
        await window.winampNext.lights.testPulse();
        showToast('💡 Sent Test NEON Cyan Pulse over LAN!');
      }
    });
  }

  // Profile Export / Import Backup (v3.0)
  if (btnExportProfile) {
    btnExportProfile.addEventListener('click', async () => {
      if (!window.winampNext || !window.winampNext.profile) return;
      const bundle = {
        version: '3.0.0',
        exportedAt: new Date().toISOString(),
        settings: settings.settings,
        equalizer: equalizer.exportSettings(),
        favorites: butterchurnManager.exportFavorites(),
        vibeLog: vibeLog.exportData()
      };
      const res = await window.winampNext.profile.exportJson(JSON.stringify(bundle, null, 2));
      if (res && res.ok) showToast('📦 Profile Backup Exported!');
    });
  }

  if (btnImportProfile) {
    btnImportProfile.addEventListener('click', async () => {
      if (!window.winampNext || !window.winampNext.profile) return;
      const res = await window.winampNext.profile.importJson();
      if (res && res.ok && res.content) {
        try {
          const bundle = JSON.parse(res.content);
          if (bundle.settings) settings.importAll(bundle.settings);
          if (bundle.equalizer) equalizer.importSettings(bundle.equalizer);
          if (bundle.favorites) butterchurnManager.importFavorites(bundle.favorites);
          if (bundle.vibeLog) vibeLog.importData(bundle.vibeLog);
          applyAllSettings();
          syncEqUI();
          updateCounts();
          showToast('✓ Profile Backup Restored!');
        } catch (err) {
          showToast(`Import failed: ${err.message}`);
        }
      }
    });
  }

  // Linux / Bazzite Detection
  async function initLinuxDetection() {
    let osInfo = null;
    if (window.winampNext && window.winampNext.system && window.winampNext.system.getOsInfo) {
      try { osInfo = await window.winampNext.system.getOsInfo(); } catch (e) {}
    }
    if (osInfo && osInfo.isLinux) {
      const tabBtnLinux = document.getElementById('tab-btn-linux');
      const bazziteTipCard = document.getElementById('bazzite-quick-tip');
      const bazziteDistroBadge = document.getElementById('bazzite-distro-badge');
      if (tabBtnLinux) {
        tabBtnLinux.style.display = 'inline-flex';
        tabBtnLinux.innerHTML = osInfo.isBazzite ? '🐧 Bazzite Tips' : `🐧 ${osInfo.distroName || 'Linux'} Tips`;
      }
      if (bazziteDistroBadge) {
        bazziteDistroBadge.textContent = osInfo.isBazzite
          ? 'Detected: Bazzite Linux (PipeWire + Wayland)'
          : `Detected: ${osInfo.distroName || 'Linux'} (PipeWire + MPRIS2)`;
      }
      if (bazziteTipCard) bazziteTipCard.style.display = 'block';
    }
  }
  initLinuxDetection();

  if (btnResetSettings) {
    btnResetSettings.addEventListener('click', () => {
      if (confirm('Reset all VibeAmp customization preferences to factory defaults?')) {
        settings.resetDefaults();
        equalizer.resetFlat();
        applyAllSettings();
        syncEqUI();
      }
    });
  }

  if (toggleEdgeSnapping) {
    toggleEdgeSnapping.addEventListener('change', (e) => {
      settings.set('edgeSnapping', e.target.checked);
      if (window.winampNext && window.winampNext.window && window.winampNext.window.setSnapEnabled) {
        window.winampNext.window.setSnapEnabled(e.target.checked);
      }
    });
  }

  if (togglePomodoro) {
    togglePomodoro.addEventListener('change', (e) => {
      pomodoro.toggleEnabled(e.target.checked);
      settings.updateNested('pomodoro', 'isEnabled', e.target.checked);
    });
  }
  if (sliderPomoWork) {
    sliderPomoWork.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      pomodoro.setWorkDuration(val);
      pomoWorkLabel.textContent = `${val} min`;
      settings.updateNested('pomodoro', 'workMinutes', val);
    });
  }
  if (sliderPomoBreak) {
    sliderPomoBreak.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      pomodoro.setBreakDuration(val);
      pomoBreakLabel.textContent = `${val} min`;
      settings.updateNested('pomodoro', 'breakMinutes', val);
    });
  }
  if (pomodoroHeaderBadge) pomodoroHeaderBadge.addEventListener('click', () => pomodoro.togglePlayPause());

  if (toggleBpmSync) {
    toggleBpmSync.addEventListener('change', (e) => {
      bpmEngine.setEnabled(e.target.checked);
      settings.set('bpmSync', e.target.checked);
    });
  }

  function syncDiscordSettings() {
    const config = {
      isEnabled: toggleDiscordRpc ? toggleDiscordRpc.checked : false,
      whitelistOnly: toggleDiscordWhitelist ? toggleDiscordWhitelist.checked : true,
      isGhostMode: toggleDiscordGhost ? toggleDiscordGhost.checked : false
    };
    settings.set('discord', config);
    if (window.winampNext && window.winampNext.discord) window.winampNext.discord.setSettings(config);
  }
  if (toggleDiscordRpc) toggleDiscordRpc.addEventListener('change', syncDiscordSettings);
  if (toggleDiscordWhitelist) toggleDiscordWhitelist.addEventListener('change', syncDiscordSettings);
  if (toggleDiscordGhost) toggleDiscordGhost.addEventListener('change', syncDiscordSettings);

  if (vuStyleSelector) {
    vuStyleSelector.addEventListener('click', (e) => {
      const card = e.target.closest('.style-card');
      if (card && card.dataset.vuStyle) {
        deckHud.setVUMeterStyle(card.dataset.vuStyle);
        settings.set('vuStyle', card.dataset.vuStyle);
        vuStyleSelector.querySelectorAll('.style-card').forEach(c => c.classList.toggle('active', c.dataset.vuStyle === card.dataset.vuStyle));
      }
    });
  }

  if (themeSelector) {
    themeSelector.addEventListener('click', (e) => {
      const card = e.target.closest('.style-card');
      if (card && card.dataset.theme) {
        const theme = card.dataset.theme;
        if (theme === 'custom') {
          const customPal = settings.get('customPalette') || { primary: '#ff2a6d', secondary: '#05d9e8', vibrant: '#ffaa00' };
          ultraBlur.setCustomPalette(customPal.primary, customPal.secondary, customPal.vibrant);
        }
        ultraBlur.setTheme(theme);
        settings.set('theme', theme);
        themeSelector.querySelectorAll('.style-card').forEach(c => c.classList.toggle('active', c.dataset.theme === theme));
      }
    });
  }

  sliderSpeed.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    ultraBlur.setSpeed(val);
    settings.set('ambientSpeed', val);
    speedValLabel.textContent = `${val.toFixed(2)}x (${val <= 0.1 ? 'Zen Still' : val <= 0.35 ? 'Smooth' : 'Dynamic'})`;
  });

  sliderUltraBlur.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    ultraBlur.setIntensity(val / 100);
    settings.set('ambientIntensity', val / 100);
    ultrablurValLabel.textContent = `${val}%`;
  });

  if (sliderArtPulse) {
    sliderArtPulse.addEventListener('input', (e) => {
      cachedArtPulse = parseFloat(e.target.value);
      settings.set('artBassPulse', cachedArtPulse);
      artPulseValLabel.textContent = `${cachedArtPulse.toFixed(1)}x (${cachedArtPulse <= 0.2 ? 'Still' : cachedArtPulse <= 1.2 ? 'Dynamic' : 'Bass Thump'})`;
    });
  }

  audioSourceSelect.addEventListener('change', async (e) => {
    const src = e.target.value;
    if (src !== 'player') localPlayer.stopAndReturnToLoopback();
    await audioEngine.setSource(src);
    settings.set('audioSource', src);
    deckHud.setSampleRate(audioEngine.sampleRate, src);
  });

  if (selectIdleFps) {
    selectIdleFps.addEventListener('change', (e) => {
      currentIdleFpsCap = e.target.value;
      settings.set('idleFpsCap', currentIdleFpsCap);
      const labels = { '30': '30 FPS (Eco)', '60': '60 FPS (Balanced)', 'max': 'Display Max' };
      showToast(`⚡ Idle FPS: ${labels[currentIdleFpsCap] || currentIdleFpsCap}`);
    });
  }

  sliderGain.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    audioEngine.setGain(val);
    settings.set('audioGain', val);
    gainValLabel.textContent = `${val.toFixed(1)}x`;
  });

  sliderBlendTime.addEventListener('input', (e) => {
    const val = parseFloat(e.target.value);
    butterchurnManager.setBlendTime(val);
    settings.set('blendDuration', val);
    blendValLabel.textContent = `${val.toFixed(1)}s`;
  });

  // 16. Window Controls
  if (window.winampNext && window.winampNext.window) {
    btnMin.addEventListener('click', () => window.winampNext.window.minimize());
    btnMax.addEventListener('click', () => window.winampNext.window.maximize());
    btnClose.addEventListener('click', () => window.winampNext.window.close());
    btnPin.addEventListener('click', async () => {
      const isTop = await window.winampNext.window.getAlwaysOnTop();
      const newTop = await window.winampNext.window.setAlwaysOnTop(!isTop);
      btnPin.classList.toggle('active', newTop);
    });
  }

  // 17. Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    const activeTag = document.activeElement ? document.activeElement.tagName : '';
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;

    if (e.code === 'Space') { e.preventDefault(); butterchurnManager.nextPreset(); }
    else if (e.code === 'Backspace') { e.preventDefault(); butterchurnManager.prevPreset(); }
    else if (e.key === 'r' || e.key === 'R') butterchurnManager.randomPreset();
    else if (e.key === 'e' || e.key === 'E') toggleEqDrawer();
    else if (e.key === 'm' || e.key === 'M') toggleLocalPlayerDrawer();
    else if (e.key === 'l' || e.key === 'L') lyricsEngine.toggleSheetDrawer();
    else if (e.key === 'g' || e.key === 'G') { closeAllDrawers(drawerVibeLog); vibeLog.toggleDrawer(); }
    else if (e.key === 'f' || e.key === 'F') {
      const isFav = butterchurnManager.toggleFavorite();
      btnFavPreset.classList.toggle('favorited', isFav);
      updateCounts();
    }
    else if (e.key === 'v' || e.key === 'V') cycleLayoutMode();
    else if (e.key === 'p' || e.key === 'P') togglePresetDrawer();
    else if (['1','2','3','4','5','6','7','8','9'].includes(e.key)) {
      const idx = parseInt(e.key, 10) - 1;
      if (cachedEnabledVisualizers[idx]) setVisualizerMode(cachedEnabledVisualizers[idx]);
    }
    else if (e.key === 'Escape') {
      closeAllDrawers();
      if (perfHudPopover) perfHudPopover.classList.remove('open');
    }
  });

  // 18. Master Hyper-Optimized Animation Loop (0% GPU Pause When Minimized!)
  function animate(now) {
    requestAnimationFrame(animate);

    // Always keep lightweight 1Hz audio analytics alive even when minimized,
    // while completely skipping ALL WebGL / 2D Canvas / DOM rendering at 0% GPU!
    if (!isWindowVisible) {
      if (now - lastRenderTime >= 1000) {
        lastRenderTime = now;
        const bgAudio = audioEngine.update(now);
        const bgHasAudio = bgAudio && !bgAudio.isSilent && (bgAudio.rms > 0.002 || (deckHud.currentTrack && deckHud.currentTrack.status === 'Playing'));
        vibeLog.tickLiveAudio(bgHasAudio, bpmEngine.currentBPM, deckHud.currentTrack, now, currentVisualizerMode);
      }
      return;
    }

    const frameStart = performance.now();
    const audioData = audioEngine.update(now);
    const hasAudio = audioData && !audioData.isSilent && (audioData.rms > 0.002 || (deckHud.currentTrack && deckHud.currentTrack.status === 'Playing'));

    // Configurable idle FPS cap when waiting for audio
    if (!hasAudio) {
      let minInterval = 0;
      if (currentIdleFpsCap === '30') minInterval = 32.5;
      else if (currentIdleFpsCap === '60') minInterval = 15.5;
      if (minInterval > 0 && (now - lastRenderTime < minInterval)) return;
    }
    lastRenderTime = now;

    bpmEngine.process(audioData);
    butterchurnManager.setCurrentBpm(bpmEngine.currentBPM);

    // 1Hz listening activity tracker (with active visualizer attribution)
    vibeLog.tickLiveAudio(hasAudio, bpmEngine.currentBPM, deckHud.currentTrack, now, currentVisualizerMode);

    // Auto-Vibe Director (2Hz lightweight mood evaluation)
    autoVibe.tick(audioData, bpmEngine.currentBPM, cachedEnabledVisualizers, currentVisualizerMode, now);

    // Mini-pill marquee dirty-checked update
    if (miniTrackTitle && currentLayoutMode === 'mini') {
      if (deckHud.currentTrack && deckHud.currentTrack.title && deckHud.currentTrack.title !== 'Waiting for audio playback...') {
        const fullTitle = `${deckHud.currentTrack.title} • ${deckHud.currentTrack.artist || 'VibeAmp'}`;
        if (miniTrackTitle.textContent !== fullTitle) miniTrackTitle.textContent = fullTitle;
      } else if (hasAudio && miniTrackTitle.textContent === 'Waiting for audio playback...') {
        miniTrackTitle.textContent = 'Active Audio Stream • WASAPI 192kHz';
      } else if (!hasAudio && (!deckHud.currentTrack || deckHud.currentTrack.status !== 'Playing')) {
        if (miniTrackTitle.textContent !== 'Waiting for audio playback...') miniTrackTitle.textContent = 'Waiting for audio playback...';
      }
    }

    if (audioData && !audioData.isSilent) ultraBlur.updateSpectralMood(audioData);
    ultraBlur.update(audioData ? audioData.bassEnergy : 0, now);

    if (currentLayoutMode !== 'mini') {
      deckHud.updateVUMeter(audioData);
      deckHud.updateProgressUI(now);

      // Synced Karaoke Lyrics (ONLY runs when lyrics stage or sheet is visible!)
      if (lyricsEngine.isVisible()) {
        const livePos = deckHud.timelineDuration > 0 ? deckHud.getCurrentPosition(now) : null;
        lyricsEngine.tick(now, livePos);
      }

      // Live EQ Frequency Response Curve (ONLY draws when EQ drawer is open!)
      if (drawerEq && drawerEq.classList.contains('open')) {
        equalizer.renderCurve(audioData);
      }

      // Active Visualizer Stage Render
      if (currentVisualizerMode === 'art') {
        if (artFocusCard) {
          const bass = audioData ? audioData.bassEnergy || 0 : 0;
          const scale = 1.0 + (bass * 0.12 * cachedArtPulse);
          const glowOpacity = Math.min(1.0, 0.28 + bass * 0.72 * cachedArtPulse);
          artFocusCard.style.transform = `scale(${scale.toFixed(3)})`;
          artFocusCard.style.setProperty('--art-pulse-glow', glowOpacity.toFixed(2));
        }
      } else if (currentVisualizerMode === 'milkdrop') {
        butterchurnManager.render();
      } else if (NEON_MODES.includes(currentVisualizerMode)) {
        neonShaders.render(audioData, ultraBlur.currentPalette, now);
      } else if (currentVisualizerMode === 'spectrum') {
        spectrumAnalyzer.render(audioData, ultraBlur.currentPalette, now);
      } else if (currentVisualizerMode === 'oscilloscope') {
        crtOscilloscope.render(audioData, ultraBlur.currentPalette, now);
      } else if (currentVisualizerMode === 'grid') {
        synthwaveGrid.render(audioData, ultraBlur.currentPalette, now);
      } else if (currentVisualizerMode === 'matrix') {
        matrixRain.render(audioData, ultraBlur.currentPalette, now);
      } else if (currentVisualizerMode === 'particles') {
        particleVortex.render(audioData, ultraBlur.currentPalette, now);
      }
    }

    const frameDur = performance.now() - frameStart;
    smoothedFrameMs = smoothedFrameMs * 0.9 + frameDur * 0.1;

    fpsCounter++;
    if (now - lastFpsTime >= 1000) {
      const fps = Math.round((fpsCounter * 1000) / (now - lastFpsTime));
      if (fpsDisplay) fpsDisplay.textContent = `${fps} FPS`;

      if (perfHudPopover && perfHudPopover.classList.contains('open')) {
        if (perfEngineEl) perfEngineEl.textContent = currentVisualizerMode.toUpperCase();
        if (perfFrameTimeEl) perfFrameTimeEl.textContent = `${smoothedFrameMs.toFixed(2)} ms`;
        if (perfScaleEl) perfScaleEl.textContent = `${Math.round(cachedRenderScale * 100)}%`;
        if (perfBandsEl && audioData) {
          perfBandsEl.textContent = `${Math.round(audioData.bassEnergy * 100)}% / ${Math.round(audioData.midEnergy * 100)}% / ${Math.round(audioData.trebleEnergy * 100)}%`;
        }
        if (perfStatusEl) perfStatusEl.textContent = hasAudio ? (autoVibe.isEnabled ? autoVibe.getMoodLabel() : 'Active Audio') : `Idle (${currentIdleFpsCap} cap)`;
      }

      fpsCounter = 0;
      lastFpsTime = now;
    }
  }

  requestAnimationFrame(animate);
});
