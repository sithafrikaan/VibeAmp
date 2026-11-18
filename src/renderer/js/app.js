/**
 * VibeAmp • Master Application Coordinator
 * High-refresh rate delta-time animation loop, Kinetic Synced Lyrics,
 * Vibe Log Analytics & Card Generator, Gravitational Particles, Screen Snapping,
 * Custom Theme & Palette Studio, Drag-and-Drop .milk Preset Loader, and Album Art Bass Thump.
 */
document.addEventListener('DOMContentLoaded', async () => {
  const appContainer = document.getElementById('app-container');

  // 1. Initialize Settings Manager
  const settings = new SettingsManager();

  // 2. Initialize Subsystems
  const ultraBlur = new UltraBlurEngine('ultrablur-canvas');
  const audioEngine = new AudioEngine();
  const pomodoro = new PomodoroEngine(ultraBlur);
  const bpmEngine = new BPMEngine(ultraBlur);
  const deckHud = new DeckHUD(ultraBlur);
  const lyricsEngine = new LyricsEngine(ultraBlur);
  const vibeLog = new VibeLogEngine(ultraBlur);

  const butterchurnManager = new ButterchurnManager('canvas-butterchurn');
  const spectrumAnalyzer = new SpectrumAnalyzer('canvas-2d');
  const crtOscilloscope = new CRTOscilloscope('canvas-2d');
  const synthwaveGrid = new SynthwaveGridVisualizer('canvas-2d');
  const matrixRain = new MatrixRainVisualizer('canvas-2d');
  const particleVortex = new ParticleVortexVisualizer('canvas-2d');

  let currentVisualizerMode = settings.get('activeVisualizer') || 'milkdrop';
  let currentLayoutMode = settings.get('layoutMode') || 'dock';
  let currentPresetFilterTab = 'all';
  let currentIdleFpsCap = settings.get('idleFpsCap') || '60';
  let lastRenderTime = performance.now();
  let fpsCounter = 0;
  let lastFpsTime = performance.now();
  let userActiveTimeout = null;
  let toastTimeout = null;

  // DOM Elements
  const canvasButterchurn = document.getElementById('canvas-butterchurn');
  const canvas2D = document.getElementById('canvas-2d');
  const artFocusView = document.getElementById('art-focus-view');
  const artFocusCard = document.querySelector('.art-focus-card');
  const lyricsStageView = document.getElementById('lyrics-stage-view');
  const visualizerStage = document.getElementById('visualizer-stage');
  const modeSelector = document.getElementById('mode-selector');
  const fpsDisplay = document.getElementById('fps-display');
  const presetNameLabel = document.getElementById('preset-name-label');
  const presetHud = document.getElementById('preset-hud');
  const miniTrackTitle = document.getElementById('mini-track-title');
  const dragDropOverlay = document.getElementById('drag-drop-overlay');
  const toastEl = document.getElementById('toast-notification');

  // Layout Switcher
  const btnLayoutMode = document.getElementById('btn-layout-mode');
  const layoutModeSelector = document.getElementById('layout-mode-selector');

  // Drawer Modals
  const drawerPreset = document.getElementById('drawer-preset-search');
  const drawerSettings = document.getElementById('drawer-settings');
  const drawerVibeLog = document.getElementById('drawer-vibe-log');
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
  const toggleEdgeSnapping = document.getElementById('toggle-edge-snapping');
  const toggleDiscordRpc = document.getElementById('toggle-discord-rpc');
  const toggleDiscordWhitelist = document.getElementById('toggle-discord-whitelist');
  const toggleDiscordGhost = document.getElementById('toggle-discord-ghost');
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

  // Window Controls
  const btnPin = document.getElementById('btn-pin');
  const btnMin = document.getElementById('btn-minimize');
  const btnMax = document.getElementById('btn-maximize');
  const btnClose = document.getElementById('btn-close');
  const btnSettings = document.getElementById('btn-settings');

  // HUD Buttons
  const btnFavPreset = document.getElementById('hud-fav-preset');
  const btnPrevPreset = document.getElementById('hud-prev-preset');
  const btnNextPreset = document.getElementById('hud-next-preset');
  const btnRandPreset = document.getElementById('hud-rand-preset');
  const btnTimerPreset = document.getElementById('hud-timer-preset');
  const hudTimerBadge = document.getElementById('hud-timer-badge');
  const btnLockPreset = document.getElementById('hud-lock-preset');
  const btnSearchPreset = document.getElementById('hud-search-preset');

  // Toast Notification Helper
  function showToast(message, duration = 3000) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('show');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      toastEl.classList.remove('show');
    }, duration);
  }

  // Available Visualizer Modes Definition
  const ALL_VISUALIZERS = [
    { id: 'milkdrop', label: 'MilkDrop', title: 'MilkDrop 2 (Butterchurn WebGL)' },
    { id: 'spectrum', label: 'Spectrum', title: '16-Band LED Spectrum' },
    { id: 'oscilloscope', label: 'Scope', title: 'Phosphor CRT Oscilloscope' },
    { id: 'lyrics', label: 'Lyrics', title: 'Kinetic Synced Lyrics Studio' },
    { id: 'particles', label: 'Particles', title: 'Gravitational Particle Vortex' },
    { id: 'grid', label: 'Grid', title: 'Synthwave 3D Outrun Grid' },
    { id: 'matrix', label: 'Matrix', title: 'Matrix Digital Rain' },
    { id: 'art', label: 'Art', title: 'Album Art Focus View' }
  ];

  // 3. Responsive Canvas Resize System
  function handleAllResizes() {
    ultraBlur.resize();
    butterchurnManager.resize();
    spectrumAnalyzer.resize();
    crtOscilloscope.resize();
    synthwaveGrid.resize();
    matrixRain.resize();
    particleVortex.resize();
  }

  window.addEventListener('resize', handleAllResizes);
  if (window.ResizeObserver && visualizerStage) {
    const ro = new ResizeObserver(() => handleAllResizes());
    ro.observe(visualizerStage);
    ro.observe(appContainer);
  }

  // 4. Dynamic Visualizer Pill Renderer
  function renderVisualizerPills() {
    if (!modeSelector) return;
    modeSelector.innerHTML = '';
    const enabled = settings.get('enabledVisualizers') || ['milkdrop', 'spectrum', 'oscilloscope'];

    if (!enabled.includes(currentVisualizerMode)) {
      currentVisualizerMode = enabled[0] || 'milkdrop';
      settings.set('activeVisualizer', currentVisualizerMode);
    }

    ALL_VISUALIZERS.forEach(viz => {
      if (enabled.includes(viz.id)) {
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
    const enabled = settings.get('enabledVisualizers') || ['milkdrop', 'spectrum', 'oscilloscope'];
    visualizerToggleList.querySelectorAll('input[data-viz-mode]').forEach(input => {
      input.checked = enabled.includes(input.dataset.vizMode);
    });
  }

  if (visualizerToggleList) {
    visualizerToggleList.addEventListener('change', (e) => {
      const input = e.target.closest('input[data-viz-mode]');
      if (input) {
        let enabled = [...(settings.get('enabledVisualizers') || ['milkdrop', 'spectrum', 'oscilloscope'])];
        const mode = input.dataset.vizMode;
        if (input.checked) {
          if (!enabled.includes(mode)) enabled.push(mode);
        } else {
          if (enabled.length > 1) {
            enabled = enabled.filter(m => m !== mode);
          } else {
            input.checked = true;
            return;
          }
        }
        settings.set('enabledVisualizers', enabled);
        renderVisualizerPills();
      }
    });
  }

  // 5. Visualizer Mode Switcher
  function setVisualizerMode(mode) {
    currentVisualizerMode = mode;
    settings.set('activeVisualizer', mode);

    if (modeSelector) {
      modeSelector.querySelectorAll('.mode-pill').forEach(pill => {
        pill.classList.toggle('active', pill.dataset.mode === mode);
      });
    }

    if (mode === 'milkdrop') {
      canvasButterchurn.style.display = 'block';
      canvas2D.style.display = 'none';
      if (artFocusView) artFocusView.classList.remove('active');
      if (lyricsStageView) lyricsStageView.classList.remove('active');
      presetHud.style.display = 'flex';
      butterchurnManager.resize();
    } else if (['spectrum', 'oscilloscope', 'grid', 'matrix', 'particles'].includes(mode)) {
      canvasButterchurn.style.display = 'none';
      canvas2D.style.display = 'block';
      if (artFocusView) artFocusView.classList.remove('active');
      if (lyricsStageView) lyricsStageView.classList.remove('active');
      presetHud.style.display = 'none';
      if (mode === 'spectrum') spectrumAnalyzer.resize();
      if (mode === 'oscilloscope') crtOscilloscope.resize();
      if (mode === 'grid') synthwaveGrid.resize();
      if (mode === 'matrix') matrixRain.resize();
      if (mode === 'particles') particleVortex.resize();
    } else if (mode === 'lyrics') {
      canvasButterchurn.style.display = 'none';
      canvas2D.style.display = 'none';
      if (artFocusView) artFocusView.classList.remove('active');
      if (lyricsStageView) lyricsStageView.classList.add('active');
      presetHud.style.display = 'none';
      lyricsEngine.scrollToActiveLine(true);
    } else if (mode === 'art') {
      canvasButterchurn.style.display = 'none';
      canvas2D.style.display = 'none';
      if (artFocusView) artFocusView.classList.add('active');
      if (lyricsStageView) lyricsStageView.classList.remove('active');
      presetHud.style.display = 'none';
    }
  }

  // 6. Layout Mode Controller (Dock / Split / Immersive / Ghost Mini-Bar)
  async function setLayoutMode(mode) {
    currentLayoutMode = mode;
    settings.set('layoutMode', mode);

    appContainer.classList.remove('layout-dock', 'layout-split', 'layout-immersive', 'layout-mini');
    appContainer.classList.add(`layout-${mode}`);

    if (mode === 'mini') {
      if (drawerSettings) drawerSettings.classList.remove('open');
      if (drawerPreset) drawerPreset.classList.remove('open');
      if (drawerVibeLog) drawerVibeLog.classList.remove('open');
      if (lyricsEngine && lyricsEngine.sheetDrawer) lyricsEngine.sheetDrawer.classList.remove('open');
      if (vibeLog && vibeLog.cardModal) vibeLog.cardModal.classList.remove('open');
      if (modalThemeStudio) modalThemeStudio.classList.remove('open');
    }

    if (window.winampNext && window.winampNext.window && window.winampNext.window.setPipMode) {
      await window.winampNext.window.setPipMode(mode === 'mini');
    }

    if (layoutModeSelector) {
      layoutModeSelector.querySelectorAll('.style-card').forEach(card => {
        card.classList.toggle('active', card.dataset.layout === mode);
      });
    }

    applySplitRatios();
    setTimeout(handleAllResizes, 60);
  }

  function cycleLayoutMode() {
    const modes = ['dock', 'split', 'immersive', 'mini'];
    const nextIdx = (modes.indexOf(currentLayoutMode) + 1) % modes.length;
    setLayoutMode(modes[nextIdx]);
  }

  if (btnLayoutMode) btnLayoutMode.addEventListener('click', () => cycleLayoutMode());

  const miniBarInfo = document.getElementById('mini-bar-info');
  if (miniBarInfo) {
    miniBarInfo.title = 'Click to Expand Mini Pill to Full Dock [V]';
    miniBarInfo.addEventListener('click', () => {
      if (currentLayoutMode === 'mini') {
        setLayoutMode('dock');
      }
    });
  }

  if (layoutModeSelector) {
    layoutModeSelector.addEventListener('click', (e) => {
      const card = e.target.closest('.style-card');
      if (card && card.dataset.layout) {
        setLayoutMode(card.dataset.layout);
      }
    });
  }

  // 6b. Interactive Drag-to-Resize Layout Splitter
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

    handleAllResizes();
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
      showToast('✓ Reset Layout Proportions to Default');
    });
  }

  window.addEventListener('mousemove', (e) => {
    if (!isDraggingSplitter || !appContent) return;

    const rect = appContent.getBoundingClientRect();

    if (currentLayoutMode === 'dock') {
      const relY = Math.max(0.20, Math.min(0.85, (e.clientY - rect.top) / rect.height));
      const stageRatio = relY * 2.0;
      const deckRatio = (1.0 - relY) * 2.0;

      appContainer.style.setProperty('--dock-stage-ratio', stageRatio.toFixed(3));
      appContainer.style.setProperty('--dock-deck-ratio', deckRatio.toFixed(3));
      handleAllResizes();
    } else if (currentLayoutMode === 'split') {
      const relX = Math.max(0.25, Math.min(0.80, (e.clientX - rect.left) / rect.width));
      const stageRatio = relX * 2.1;
      const deckRatio = (1.0 - relX) * 2.1;

      appContainer.style.setProperty('--split-stage-ratio', stageRatio.toFixed(3));
      appContainer.style.setProperty('--split-deck-ratio', deckRatio.toFixed(3));
      handleAllResizes();
    }
  });

  window.addEventListener('mouseup', () => {
    if (isDraggingSplitter) {
      isDraggingSplitter = false;
      if (layoutSplitter) layoutSplitter.classList.remove('dragging');
      document.body.style.cursor = '';
      document.body.style.userSelect = '';

      if (currentLayoutMode === 'dock') {
        const val = parseFloat(appContainer.style.getPropertyValue('--dock-stage-ratio')) || 1.1;
        settings.set('dockSplitRatio', val);
      } else if (currentLayoutMode === 'split') {
        const val = parseFloat(appContainer.style.getPropertyValue('--split-stage-ratio')) || 1.25;
        settings.set('splitRatio', val);
      }
      showToast('✓ Custom Layout Proportions Saved');
    }
  });

  // Mouse activity timer for Immersive mode auto-fade
  function markUserActive() {
    appContainer.classList.add('user-active');
    clearTimeout(userActiveTimeout);
    userActiveTimeout = setTimeout(() => {
      appContainer.classList.remove('user-active');
    }, 3200);
  }

  window.addEventListener('mousemove', markUserActive);
  window.addEventListener('mousedown', markUserActive);

  // 7. Theme Studio Controller & Live In-App Preview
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
      if (drawerSettings) drawerSettings.classList.remove('open');
      if (modalThemeStudio) {
        modalThemeStudio.classList.add('open');
        updateStudioPreview(false);
      }
    });
  }

  if (btnCloseThemeStudio) {
    btnCloseThemeStudio.addEventListener('click', () => {
      if (modalThemeStudio) modalThemeStudio.classList.remove('open');
      const activeTheme = settings.get('theme') || 'auto';
      ultraBlur.setTheme(activeTheme);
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

      if (swatchCustomPreview) {
        swatchCustomPreview.style.background = `linear-gradient(135deg, ${p}, ${s})`;
      }
      if (customThemeDesc) {
        customThemeDesc.textContent = `${p.toUpperCase()} / ${s.toUpperCase()}`;
      }

      if (themeSelector) {
        themeSelector.querySelectorAll('.style-card').forEach(c => c.classList.toggle('active', c.dataset.theme === 'custom'));
      }

      if (modalThemeStudio) modalThemeStudio.classList.remove('open');
      showToast('✨ Bespoke Custom Theme Applied!');
    });
  }

  // 8. Apply Saved Preferences on Load
  function applyAllSettings() {
    const savedTheme = settings.get('theme') || 'auto';
    const customPal = settings.get('customPalette') || { primary: '#ff2a6d', secondary: '#05d9e8', vibrant: '#ffaa00' };

    if (swatchCustomPreview) {
      swatchCustomPreview.style.background = `linear-gradient(135deg, ${customPal.primary}, ${customPal.secondary})`;
    }
    if (customThemeDesc && savedTheme === 'custom') {
      customThemeDesc.textContent = `${customPal.primary.toUpperCase()} / ${customPal.secondary.toUpperCase()}`;
    }

    if (inputThemePrimary) inputThemePrimary.value = customPal.primary;
    if (inputThemeSecondary) inputThemeSecondary.value = customPal.secondary;
    if (inputThemeVibrant) inputThemeVibrant.value = customPal.vibrant || customPal.secondary;

    ultraBlur.setCustomPalette(customPal.primary, customPal.secondary, customPal.vibrant);
    ultraBlur.setTheme(savedTheme);

    if (themeSelector) {
      themeSelector.querySelectorAll('.style-card').forEach(c => c.classList.toggle('active', c.dataset.theme === savedTheme));
    }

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

    const savedArtPulse = settings.get('artBassPulse') !== undefined ? settings.get('artBassPulse') : 1.0;
    if (sliderArtPulse) {
      sliderArtPulse.value = savedArtPulse;
      artPulseValLabel.textContent = `${savedArtPulse.toFixed(1)}x (${savedArtPulse <= 0.2 ? 'Still' : savedArtPulse <= 1.2 ? 'Dynamic' : 'Bass Thump'})`;
    }

    const savedGain = settings.get('audioGain');
    audioEngine.setGain(savedGain);
    if (sliderGain) {
      sliderGain.value = savedGain;
      gainValLabel.textContent = `${savedGain.toFixed(1)}x`;
    }

    const savedBlend = settings.get('blendDuration');
    butterchurnManager.setBlendTime(savedBlend);
    if (sliderBlendTime) {
      sliderBlendTime.value = savedBlend;
      blendValLabel.textContent = `${savedBlend.toFixed(1)}s`;
    }

    const savedIdleFps = settings.get('idleFpsCap') || '60';
    currentIdleFpsCap = savedIdleFps;
    if (selectIdleFps) {
      selectIdleFps.value = savedIdleFps;
    }

    const isSnap = settings.get('edgeSnapping');
    if (toggleEdgeSnapping) toggleEdgeSnapping.checked = isSnap;
    if (window.winampNext && window.winampNext.window && window.winampNext.window.setSnapEnabled) {
      window.winampNext.window.setSnapEnabled(isSnap);
    }

    const pomoConfig = settings.get('pomodoro');
    pomodoro.init(pomoConfig);
    if (togglePomodoro) togglePomodoro.checked = pomodoro.isEnabled;
    if (sliderPomoWork) {
      sliderPomoWork.value = pomodoro.workMinutes;
      pomoWorkLabel.textContent = `${pomodoro.workMinutes} min`;
    }
    if (sliderPomoBreak) {
      sliderPomoBreak.value = pomodoro.breakMinutes;
      pomoBreakLabel.textContent = `${pomodoro.breakMinutes} min`;
    }

    const bpmState = settings.get('bpmSync');
    bpmEngine.setEnabled(bpmState);
    if (toggleBpmSync) toggleBpmSync.checked = bpmState;

    const discordConfig = settings.get('discord');
    if (toggleDiscordRpc) toggleDiscordRpc.checked = discordConfig.isEnabled;
    if (toggleDiscordWhitelist) toggleDiscordWhitelist.checked = discordConfig.whitelistOnly;
    if (toggleDiscordGhost) toggleDiscordGhost.checked = discordConfig.isGhostMode;
    if (window.winampNext && window.winampNext.discord) {
      window.winampNext.discord.setSettings(discordConfig);
    }

    syncVisualizerCheckboxes();
    renderVisualizerPills();
    setLayoutMode(currentLayoutMode);
  }

  // 9. Initialize Audio Engine & Visualizer
  try {
    await audioEngine.init();
    deckHud.setSampleRate(audioEngine.sampleRate, audioEngine.currentSourceType);
    
    butterchurnManager.init(audioEngine);

    // Restore permanently saved custom presets from local profile
    const savedCustomPresets = settings.get('customPresets') || {};
    Object.entries(savedCustomPresets).forEach(([presetName, presetObj]) => {
      butterchurnManager.presets[presetName] = presetObj;
      if (!butterchurnManager.presetKeys.includes(presetName)) {
        butterchurnManager.presetKeys.unshift(presetName);
      }
    });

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

  // 10. Drag-and-Drop Custom .milk / .json Preset File Loader (Auto-Saved to Profile)
  window.addEventListener('dragenter', (e) => {
    e.preventDefault();
    if (dragDropOverlay) dragDropOverlay.classList.add('active');
  });

  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (dragDropOverlay) dragDropOverlay.classList.add('active');
  });

  window.addEventListener('dragleave', (e) => {
    if (e.relatedTarget === null || e.clientX <= 0 || e.clientY <= 0) {
      if (dragDropOverlay) dragDropOverlay.classList.remove('active');
    }
  });

  window.addEventListener('drop', (e) => {
    e.preventDefault();
    if (dragDropOverlay) dragDropOverlay.classList.remove('active');

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      const name = file.name;
      const cleanName = name.replace(/\.(milk|json)$/i, '');

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const content = event.target.result;
          let presetObj = null;

          try {
            presetObj = JSON.parse(content);
          } catch (jsonErr) {
            presetObj = content;
          }

          if (presetObj) {
            butterchurnManager.loadCustomPreset(cleanName, presetObj);
            // Save permanently in local profile settings
            settings.updateNested('customPresets', cleanName, presetObj);
            setVisualizerMode('milkdrop');
            showToast(`✓ Saved to Profile & Loaded: ${cleanName}`);
            updateCounts();
          }
        } catch (err) {
          showToast(`Error loading preset: ${err.message}`);
        }
      };
      reader.readAsText(file);
    }
  });

  // 11. Connect Windows SMTC Listener & Subsystem Handlers
  function handleTrackUpdate(track) {
    if (!track) return;
    deckHud.updateTrack(track);
    lyricsEngine.updateTrack(track);
    vibeLog.onTrackChange(track, bpmEngine.currentBPM || 120);

    if (miniTrackTitle) {
      miniTrackTitle.textContent = `${track.title} • ${track.artist || 'VibeAmp'}`;
    }
  }

  if (window.winampNext && window.winampNext.smtc) {
    window.winampNext.smtc.onTrackUpdate((track) => {
      handleTrackUpdate(track);
    });

    window.winampNext.smtc.onNoTrack(() => {
      deckHud.setIdleState();
      if (miniTrackTitle) {
        miniTrackTitle.textContent = 'Waiting for audio playback...';
      }
    });

    window.winampNext.smtc.getCurrentTrack().then((track) => {
      if (track) handleTrackUpdate(track);
    });

    setInterval(async () => {
      const track = await window.winampNext.smtc.getCurrentTrack();
      if (track && (!deckHud.currentTrack || deckHud.currentTrack.title !== track.title || deckHud.currentTrack.status !== track.status)) {
        handleTrackUpdate(track);
      }
    }, 1500);

    if (window.winampNext.tray) {
      window.winampNext.tray.onNextPreset(() => {
        butterchurnManager.nextPreset();
      });
    }
  }

  // 12. Preset Navigation, HUD & Favorites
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
    if (drawerPreset.classList.contains('open')) {
      populatePresetList(presetSearchInput.value);
    }
  });

  // Auto-Cycle Preset Interval Engine (Off / 1m / 3m / 10m)
  const autoCycleIntervals = [0, 60, 180, 600];
  const autoCycleLabels = { 0: 'Off', 60: '1m', 180: '3m', 600: '10m' };
  let currentAutoCycle = settings.get('autoCycleInterval') || 0;

  function updateAutoCycleUI(val) {
    currentAutoCycle = val;
    butterchurnManager.setAutoCycleInterval(val);
    if (hudTimerBadge) hudTimerBadge.textContent = autoCycleLabels[val] || 'Off';
    if (btnTimerPreset) {
      btnTimerPreset.classList.toggle('active', val > 0);
      btnTimerPreset.title = `Auto-Change Presets: ${autoCycleLabels[val]} (Click to set 1m / 3m / 10m / Off)`;
    }
  }

  updateAutoCycleUI(currentAutoCycle);

  if (btnTimerPreset) {
    btnTimerPreset.addEventListener('click', () => {
      const curIdx = autoCycleIntervals.indexOf(currentAutoCycle);
      const nextIdx = (curIdx + 1) % autoCycleIntervals.length;
      const nextVal = autoCycleIntervals[nextIdx];
      settings.set('autoCycleInterval', nextVal);
      updateAutoCycleUI(nextVal);
      showToast(`⏱️ Auto-Preset Cycle: ${autoCycleLabels[nextVal] === 'Off' ? 'Disabled' : autoCycleLabels[nextVal]}`);
    });
  }

  const presetBadge = document.querySelector('.preset-info-badge');
  if (presetBadge) {
    presetBadge.addEventListener('click', () => togglePresetDrawer());
  }

  function parseAuthor(presetName) {
    if (presetName.includes(' - ')) return presetName.split(' - ')[0].trim();
    if (presetName.includes('_')) return presetName.split('_')[0].trim();
    return 'MilkDrop 2';
  }

  function populatePresetList(filterText = '') {
    presetListContainer.innerHTML = '';
    let keys = butterchurnManager.presetKeys;

    if (currentPresetFilterTab === 'favorites') {
      keys = keys.filter(k => butterchurnManager.isFavorite(k));
    }

    if (filterText.trim()) {
      keys = keys.filter(k => k.toLowerCase().includes(filterText.toLowerCase()));
    }

    if (keys.length === 0) {
      const emptyMsg = document.createElement('div');
      emptyMsg.style.padding = '24px 12px';
      emptyMsg.style.textAlign = 'center';
      emptyMsg.style.color = 'var(--text-muted)';
      emptyMsg.style.fontSize = '12px';
      emptyMsg.textContent = currentPresetFilterTab === 'favorites'
        ? 'No favorited presets yet. Click ⭐ to add presets to your favorites!'
        : 'No presets match your search query.';
      presetListContainer.appendChild(emptyMsg);
      return;
    }

    keys.slice(0, 150).forEach(key => {
      const item = document.createElement('div');
      const isSelected = key === butterchurnManager.getCurrentPresetName();
      const isFav = butterchurnManager.isFavorite(key);

      item.className = 'preset-list-item' + (isSelected ? ' selected' : '');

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

      const favBtn = item.querySelector('.preset-fav-btn');
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const nextFav = butterchurnManager.toggleFavorite(key);
        favBtn.classList.toggle('favorited', nextFav);
        updateCounts();
        if (currentPresetFilterTab === 'favorites' && !nextFav) {
          populatePresetList(presetSearchInput.value);
        }
      });

      presetListContainer.appendChild(item);
    });
  }

  function togglePresetDrawer() {
    drawerPreset.classList.toggle('open');
    if (drawerPreset.classList.contains('open')) {
      drawerSettings.classList.remove('open');
      if (drawerVibeLog) drawerVibeLog.classList.remove('open');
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
      presetTabs.querySelectorAll('.drawer-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === currentPresetFilterTab);
      });
      butterchurnManager.setCycleMode(currentPresetFilterTab === 'favorites' ? 'favorites' : 'all');
      populatePresetList(presetSearchInput.value);
    }
  });

  presetSearchInput.addEventListener('input', (e) => populatePresetList(e.target.value));

  // 13. Settings Drawer & Tabs
  btnSettings.addEventListener('click', () => {
    drawerSettings.classList.toggle('open');
    if (drawerSettings.classList.contains('open')) {
      drawerPreset.classList.remove('open');
      if (drawerVibeLog) drawerVibeLog.classList.remove('open');
    }
  });

  document.getElementById('btn-close-settings-drawer').addEventListener('click', () => drawerSettings.classList.remove('open'));

  if (settingsCategoryTabs) {
    settingsCategoryTabs.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('.drawer-tab-btn');
      if (tabBtn && tabBtn.dataset.settingsTab) {
        const tabKey = tabBtn.dataset.settingsTab;
        settingsCategoryTabs.querySelectorAll('.drawer-tab-btn').forEach(b => b.classList.toggle('active', b === tabBtn));
        document.querySelectorAll('.settings-tab-panel').forEach(panel => {
          panel.classList.toggle('active', panel.id === `settings-panel-${tabKey}`);
        });
      }
    });
  }

  // Linux / Bazzite Platform Detection & Settings Tips
  async function initLinuxDetection() {
    let osInfo = null;
    const isUrlPreview = window.location.search.includes('linux') || window.location.hash.includes('linux');

    if (window.winampNext && window.winampNext.system && window.winampNext.system.getOsInfo) {
      try {
        osInfo = await window.winampNext.system.getOsInfo();
      } catch (e) {}
    } else {
      const ua = (navigator.userAgent || '').toLowerCase();
      if (ua.includes('linux')) {
        osInfo = { isLinux: true, isBazzite: ua.includes('bazzite'), distroName: 'Linux' };
      }
    }

    if (isUrlPreview && (!osInfo || !osInfo.isLinux)) {
      osInfo = { isLinux: true, isBazzite: true, distroName: 'Bazzite Linux' };
    }

    if (osInfo && osInfo.isLinux) {
      const tabBtnLinux = document.getElementById('tab-btn-linux');
      const bazziteTipCard = document.getElementById('bazzite-quick-tip');
      const bazziteDistroBadge = document.getElementById('bazzite-distro-badge');

      if (tabBtnLinux) {
        tabBtnLinux.style.display = 'inline-flex';
        if (osInfo.isBazzite) {
          tabBtnLinux.innerHTML = '🐧 Bazzite Tips';
        } else {
          tabBtnLinux.innerHTML = `🐧 ${osInfo.distroName || 'Linux'} Tips`;
        }
      }

      if (bazziteDistroBadge) {
        bazziteDistroBadge.textContent = osInfo.isBazzite
          ? 'Detected: Bazzite Linux (PipeWire + Wayland)'
          : `Detected: ${osInfo.distroName || 'Linux'} (PipeWire + MPRIS2)`;
      }

      if (bazziteTipCard) {
        bazziteTipCard.style.display = 'block';
      }
    }
  }

  initLinuxDetection();

  if (btnResetSettings) {
    btnResetSettings.addEventListener('click', () => {
      if (confirm('Reset all VibeAmp customization preferences to factory defaults?')) {
        settings.resetDefaults();
        applyAllSettings();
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

  if (pomodoroHeaderBadge) {
    pomodoroHeaderBadge.addEventListener('click', () => pomodoro.togglePlayPause());
  }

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
    if (window.winampNext && window.winampNext.discord) {
      window.winampNext.discord.setSettings(config);
    }
  }

  if (toggleDiscordRpc) toggleDiscordRpc.addEventListener('change', syncDiscordSettings);
  if (toggleDiscordWhitelist) toggleDiscordWhitelist.addEventListener('change', syncDiscordSettings);
  if (toggleDiscordGhost) toggleDiscordGhost.addEventListener('change', syncDiscordSettings);

  if (vuStyleSelector) {
    vuStyleSelector.addEventListener('click', (e) => {
      const card = e.target.closest('.style-card');
      if (card && card.dataset.vuStyle) {
        const style = card.dataset.vuStyle;
        deckHud.setVUMeterStyle(style);
        settings.set('vuStyle', style);
        vuStyleSelector.querySelectorAll('.style-card').forEach(c => c.classList.toggle('active', c.dataset.vuStyle === style));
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
    let desc = 'Smooth';
    if (val <= 0.1) desc = 'Zen Still';
    else if (val <= 0.35) desc = 'Smooth';
    else desc = 'Dynamic';
    speedValLabel.textContent = `${val.toFixed(2)}x (${desc})`;
  });

  sliderUltraBlur.addEventListener('input', (e) => {
    const val = parseInt(e.target.value, 10);
    ultraBlur.setIntensity(val / 100);
    settings.set('ambientIntensity', val / 100);
    ultrablurValLabel.textContent = `${val}%`;
  });

  if (sliderArtPulse) {
    sliderArtPulse.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      settings.set('artBassPulse', val);
      let desc = 'Dynamic';
      if (val <= 0.2) desc = 'Still';
      else if (val <= 1.2) desc = 'Dynamic';
      else desc = 'Bass Thump';
      artPulseValLabel.textContent = `${val.toFixed(1)}x (${desc})`;
    });
  }

  audioSourceSelect.addEventListener('change', async (e) => {
    const src = e.target.value;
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

  // 14. Window Controls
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

  // 15. Global Keyboard Shortcuts
  window.addEventListener('keydown', (e) => {
    if (document.activeElement === presetSearchInput) return;

    if (e.code === 'Space') {
      e.preventDefault();
      butterchurnManager.nextPreset();
    } else if (e.code === 'Backspace') {
      e.preventDefault();
      butterchurnManager.prevPreset();
    } else if (e.key === 'r' || e.key === 'R') {
      butterchurnManager.randomPreset();
    } else if (e.key === 'l' || e.key === 'L') {
      lyricsEngine.toggleSheetDrawer();
    } else if (e.key === 'g' || e.key === 'G') {
      vibeLog.toggleDrawer();
    } else if (e.key === 'f' || e.key === 'F') {
      const isFav = butterchurnManager.toggleFavorite();
      btnFavPreset.classList.toggle('favorited', isFav);
      updateCounts();
    } else if (e.key === 'v' || e.key === 'V') {
      cycleLayoutMode();
    } else if (e.key === 'p' || e.key === 'P') {
      togglePresetDrawer();
    } else if (['1','2','3','4','5','6','7','8'].includes(e.key)) {
      const idx = parseInt(e.key, 10) - 1;
      const enabled = settings.get('enabledVisualizers') || ['milkdrop', 'spectrum', 'oscilloscope'];
      if (enabled[idx]) {
        setVisualizerMode(enabled[idx]);
      }
    } else if (e.key === 'Escape') {
      drawerPreset.classList.remove('open');
      drawerSettings.classList.remove('open');
      if (drawerVibeLog) drawerVibeLog.classList.remove('open');
      if (lyricsEngine.sheetDrawer) lyricsEngine.sheetDrawer.classList.remove('open');
      if (vibeLog.cardModal) vibeLog.cardModal.classList.remove('open');
      if (modalThemeStudio) modalThemeStudio.classList.remove('open');
    }
  });

  // 16. Main Dynamic High-Refresh Animation Loop (with Smart Low-Power Idle Capping)
  function animate(now) {
    requestAnimationFrame(animate);

    const audioData = audioEngine.update();
    const hasAudio = audioData && !audioData.isSilent && (audioData.rms > 0.002 || (deckHud.currentTrack && deckHud.currentTrack.status === 'Playing'));

    // Configurable idle FPS cap when waiting for audio to save CPU & battery
    if (!hasAudio) {
      let minInterval = 0;
      if (currentIdleFpsCap === '30') minInterval = 32.5; // ~30 FPS
      else if (currentIdleFpsCap === '60') minInterval = 15.5; // ~60 FPS
      if (minInterval > 0 && (now - lastRenderTime < minInterval)) {
        return;
      }
    }
    lastRenderTime = now;

    bpmEngine.process(audioData);

    // Live continuous listening activity tracker (throttled to 1Hz)
    vibeLog.tickLiveAudio(hasAudio, bpmEngine.currentBPM, deckHud.currentTrack, now);

    // Keep mini-pill marquee updated (dirty-checked)
    if (miniTrackTitle) {
      if (deckHud.currentTrack && deckHud.currentTrack.title && deckHud.currentTrack.title !== 'Waiting for audio playback...') {
        const fullTitle = `${deckHud.currentTrack.title} • ${deckHud.currentTrack.artist || 'VibeAmp'}`;
        if (miniTrackTitle.textContent !== fullTitle) {
          miniTrackTitle.textContent = fullTitle;
        }
      } else if (hasAudio) {
        if (miniTrackTitle.textContent === 'Waiting for audio playback...') {
          miniTrackTitle.textContent = 'Active Audio Stream • WASAPI 192kHz';
        }
      } else if (!hasAudio && (!deckHud.currentTrack || deckHud.currentTrack.status !== 'Playing')) {
        if (miniTrackTitle.textContent !== 'Waiting for audio playback...') {
          miniTrackTitle.textContent = 'Waiting for audio playback...';
        }
      }
    }

    if (audioData && !audioData.isSilent) {
      ultraBlur.updateSpectralMood(audioData);
    }
    ultraBlur.update(audioData ? audioData.bassEnergy : 0, now);
    deckHud.updateVUMeter(audioData);

    // Completely bypass visualizer rendering if in Ghost Mini-Bar (PIP) mode (stage is hidden)
    if (currentLayoutMode !== 'mini') {
      // Dynamic Album Art Speaker Bass Pulse
      if (currentVisualizerMode === 'art') {
        const artCard = artFocusCard || document.querySelector('.art-focus-card');
        if (artCard) {
          const pulseSetting = settings.get('artBassPulse') !== undefined ? settings.get('artBassPulse') : 1.0;
          const bass = audioData ? audioData.bassEnergy || 0 : 0;
          const scale = 1.0 + (bass * 0.12 * pulseSetting);
          const glowRadius = Math.round(20 + (bass * 55 * pulseSetting));
          artCard.style.transform = `scale(${scale.toFixed(3)})`;
          artCard.style.boxShadow = `0 16px 45px rgba(0, 0, 0, 0.65), 0 0 ${glowRadius}px var(--accent-glow)`;
        }
      } else if (currentVisualizerMode === 'milkdrop') {
        butterchurnManager.render();
      } else if (currentVisualizerMode === 'spectrum') {
        spectrumAnalyzer.render(audioData, ultraBlur.currentPalette);
      } else if (currentVisualizerMode === 'oscilloscope') {
        crtOscilloscope.render(audioData, ultraBlur.currentPalette);
      } else if (currentVisualizerMode === 'grid') {
        synthwaveGrid.render(audioData, ultraBlur.currentPalette, now);
      } else if (currentVisualizerMode === 'matrix') {
        matrixRain.render(audioData, ultraBlur.currentPalette, now);
      } else if (currentVisualizerMode === 'particles') {
        particleVortex.render(audioData, ultraBlur.currentPalette, now);
      }
    }

    fpsCounter++;
    if (now - lastFpsTime >= 1000) {
      const fps = Math.round((fpsCounter * 1000) / (now - lastFpsTime));
      fpsDisplay.textContent = `${fps} FPS`;
      fpsCounter = 0;
      lastFpsTime = now;
    }
  }

  requestAnimationFrame(animate);
});
