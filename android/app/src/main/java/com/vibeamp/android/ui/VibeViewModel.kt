package com.vibeamp.android.ui

import android.app.Application
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.vibeamp.android.VibeAmpApp
import com.vibeamp.android.media.VibeMediaNotificationListener
import com.vibeamp.android.media.VibePlaybackService
import com.vibeamp.android.model.AudioCaptureSource
import com.vibeamp.android.model.DeckSkin
import com.vibeamp.android.model.LayoutMode
import com.vibeamp.android.model.LyricLine
import com.vibeamp.android.model.PlasmaPreset
import com.vibeamp.android.model.PlasmaPresets
import com.vibeamp.android.model.RadioStation
import com.vibeamp.android.model.SmartLightConfig
import com.vibeamp.android.model.ThemePaletteMode
import com.vibeamp.android.model.VisualizerMode
import com.vibeamp.android.model.VuStyle
import com.vibeamp.android.visualizers.MilkDropCommand
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

enum class ActiveSheet { NONE, EQ, PLAYER, LYRICS, VIBE_LOG, SETTINGS, PRESETS }

enum class PermissionDialogType { NONE, AUDIO, MEDIA_ACCESS }

data class VibeUiState(
    val layoutMode: LayoutMode = LayoutMode.IMMERSIVE,
    val visualizerMode: VisualizerMode = VisualizerMode.PLASMA_ORGANIC,
    val enabledVisualizers: List<VisualizerMode> = listOf(
        VisualizerMode.PLASMA_ORGANIC,
        VisualizerMode.HALO_REACTOR,
        VisualizerMode.AURORA_SILK,
        VisualizerMode.SPECTRUM_LED,
        VisualizerMode.CRT_SCOPE,
        VisualizerMode.MATRIX_RAIN,
        VisualizerMode.OUTRUN_3D,
        VisualizerMode.ART_FOCUS,
        VisualizerMode.SYNCED_LYRICS
    ),
    val currentPresetIndex: Int = 0,
    val favoritePresetIds: Set<String> = emptySet(),
    val milkDropPresets: List<String> = emptyList(),
    val currentMilkPresetName: String = "Flexi - alien fish pond",
    val favoriteMilkPresets: Set<String> = emptySet(),
    val milkCommandNonce: Long = 0L,
    val pendingMilkCommand: MilkDropCommand? = null,
    val presetLocked: Boolean = false,
    val autoCycleSeconds: Int = 0, // 0, 60, 180, 600
    val hudAutoHideSeconds: Int = 5, // 0 (Off), 3, 5, 8, 15
    val deckSkin: DeckSkin = DeckSkin.OBSIDIAN,
    val vuStyle: VuStyle = VuStyle.SEGMENTED,
    val themeMode: ThemePaletteMode = ThemePaletteMode.DYNAMIC_ART,
    val autoVibeEnabled: Boolean = false,
    val hudVisible: Boolean = true,
    val keepScreenOn: Boolean = true,
    val activeSheet: ActiveSheet = ActiveSheet.NONE,
    val pendingPermissionDialog: PermissionDialogType = PermissionDialogType.NONE,
    val hasAudioPermission: Boolean = false,
    val hasNotificationAccess: Boolean = false,
    val lyrics: List<LyricLine> = emptyList(),
    val lyricsLoading: Boolean = false,
    val currentPositionMs: Long = 0L,
    val dockStageWeight: Float = 0.56f,
    val toastMessage: String? = null
) {
    val currentPreset: PlasmaPreset
        get() = PlasmaPresets.ALL[currentPresetIndex.coerceIn(0, PlasmaPresets.ALL.lastIndex)]
}

class VibeViewModel(application: Application) : AndroidViewModel(application) {

    private val app: VibeAmpApp = application as VibeAmpApp
    private val milkPrefs = application.getSharedPreferences("vibeamp_milk_prefs", android.content.Context.MODE_PRIVATE)

    val audioFrame = app.audioCaptureEngine.audioFrame
    val captureSource = app.audioCaptureEngine.captureSource
    val trackInfo = app.mediaRepository.trackInfo
    val activePalette = app.mediaRepository.activePalette
    val eqState = app.equalizerEngine.eqState
    val vibeLog = app.vibeLogRepository.snapshot
    val smartLightConfig = app.smartLightsBridge.config

    private val _ui = MutableStateFlow(
        VibeUiState(
            favoriteMilkPresets = milkPrefs.getStringSet("fav_presets", emptySet())?.toSet() ?: emptySet(),
            hudAutoHideSeconds = milkPrefs.getInt("hud_auto_hide_sec", 5)
        )
    )
    val ui: StateFlow<VibeUiState> = _ui.asStateFlow()

    private var autoCycleJob: Job? = null
    private var hudAutoHideJob: Job? = null
    private var lastLyricsKey = ""
    private var toastJob: Job? = null

    init {
        refreshPermissions()
        startPositionAndLogTicker()
        observeTrackForLyrics()
        observeAudioForLightsAndAutoVibe()
        scheduleHudAutoHide()
    }

    fun showPermissionDialog(type: PermissionDialogType) {
        _ui.update { it.copy(pendingPermissionDialog = type) }
    }

    fun dismissPermissionDialog() {
        _ui.update { it.copy(pendingPermissionDialog = PermissionDialogType.NONE) }
    }

    fun onMilkPresetsReady(presets: List<String>, initialName: String) {
        _ui.update { st ->
            st.copy(
                milkDropPresets = presets,
                currentMilkPresetName = if (initialName.isNotBlank()) initialName else st.currentMilkPresetName
            )
        }
    }

    fun onMilkPresetChanged(name: String) {
        if (name.isBlank()) return
        _ui.update { it.copy(currentMilkPresetName = name) }
    }

    private fun dispatchMilkCommand(cmd: MilkDropCommand) {
        _ui.update { st ->
            st.copy(
                pendingMilkCommand = cmd,
                milkCommandNonce = st.milkCommandNonce + 1L
            )
        }
    }

    fun refreshPermissions() {
        val hasAudio = app.audioCaptureEngine.hasRecordPermission()
        val hasNotif = VibeMediaNotificationListener.isNotificationAccessEnabled(app)
        _ui.update { it.copy(hasAudioPermission = hasAudio, hasNotificationAccess = hasNotif) }
        if (hasAudio) {
            app.audioCaptureEngine.start()
        }
    }

    fun onResume() {
        refreshPermissions()
        app.audioCaptureEngine.start()
    }

    fun onPause() {
        // Keep EQ alive; audio capture pauses cleanly if neither wallpaper nor screen is showing
        app.audioCaptureEngine.stop()
    }

    fun setLayoutMode(mode: LayoutMode) {
        _ui.update { it.copy(layoutMode = mode, hudVisible = true) }
        scheduleHudAutoHide()
    }

    fun toggleLayoutMode() {
        val next = if (_ui.value.layoutMode == LayoutMode.IMMERSIVE) LayoutMode.DOCKED else LayoutMode.IMMERSIVE
        setLayoutMode(next)
        showToast("Layout: ${next.label}")
    }

    fun setVisualizerMode(mode: VisualizerMode) {
        _ui.update { it.copy(visualizerMode = mode) }
        scheduleHudAutoHide()
    }

    fun toggleVisualizerEnabled(mode: VisualizerMode) {
        _ui.update { st ->
            val list = st.enabledVisualizers.toMutableList()
            if (mode in list && list.size > 1) list.remove(mode) else if (mode !in list) list.add(mode)
            val active = if (st.visualizerMode in list) st.visualizerMode else list.first()
            st.copy(enabledVisualizers = list, visualizerMode = active)
        }
    }

    fun nextPreset() {
        val st = _ui.value
        if (st.visualizerMode == VisualizerMode.PLASMA_ORGANIC) {
            if (st.presetLocked) {
                showToast("Preset Locked")
                return
            }
            dispatchMilkCommand(MilkDropCommand.Next)
        } else {
            val modes = st.enabledVisualizers
            val idx = (modes.indexOf(st.visualizerMode) + 1) % modes.size
            setVisualizerMode(modes[idx])
        }
    }

    fun prevPreset() {
        val st = _ui.value
        if (st.visualizerMode == VisualizerMode.PLASMA_ORGANIC) {
            if (st.presetLocked) {
                showToast("Preset Locked")
                return
            }
            dispatchMilkCommand(MilkDropCommand.Prev)
        } else {
            val modes = st.enabledVisualizers
            val idx = (modes.indexOf(st.visualizerMode) - 1 + modes.size) % modes.size
            setVisualizerMode(modes[idx])
        }
    }

    fun randomPreset() {
        if (_ui.value.presetLocked) {
            showToast("Preset Locked")
            return
        }
        dispatchMilkCommand(MilkDropCommand.Random)
    }

    fun selectMilkPresetByName(name: String) {
        _ui.update { st ->
            st.copy(
                visualizerMode = VisualizerMode.PLASMA_ORGANIC,
                currentMilkPresetName = name,
                activeSheet = ActiveSheet.NONE,
                pendingMilkCommand = MilkDropCommand.LoadByName(name),
                milkCommandNonce = st.milkCommandNonce + 1L
            )
        }
    }

    fun toggleFavoriteMilkPreset(name: String) {
        if (name.isBlank()) return
        _ui.update { st ->
            val favs = st.favoriteMilkPresets.toMutableSet()
            val added = if (name in favs) { favs.remove(name); false } else { favs.add(name); true }
            milkPrefs.edit().putStringSet("fav_presets", favs).apply()
            showToast(if (added) "Favorited $name" else "Removed from Favorites")
            st.copy(favoriteMilkPresets = favs)
        }
    }

    fun toggleFavoriteCurrentPreset() {
        toggleFavoriteMilkPreset(_ui.value.currentMilkPresetName)
    }

    fun togglePresetLock() {
        _ui.update { it.copy(presetLocked = !it.presetLocked) }
        showToast(if (_ui.value.presetLocked) "Preset Locked" else "Preset Unlocked")
    }

    fun cycleAutoPresetTimer() {
        val options = listOf(0, 60, 180, 600)
        val cur = _ui.value.autoCycleSeconds
        val next = options[(options.indexOf(cur) + 1) % options.size]
        _ui.update { it.copy(autoCycleSeconds = next) }
        autoCycleJob?.cancel()
        if (next > 0) {
            autoCycleJob = viewModelScope.launch {
                while (isActive) {
                    delay(next * 1000L)
                    if (!_ui.value.presetLocked && _ui.value.visualizerMode == VisualizerMode.PLASMA_ORGANIC) {
                        randomPreset()
                    }
                }
            }
        }
        val label = when (next) { 60 -> "1m"; 180 -> "3m"; 600 -> "10m"; else -> "Off" }
        showToast("Auto-Cycle: $label")
    }

    fun toggleHudVisible() {
        if (_ui.value.layoutMode == LayoutMode.IMMERSIVE) {
            val nextVisible = !_ui.value.hudVisible
            _ui.update { it.copy(hudVisible = nextVisible) }
            if (nextVisible) scheduleHudAutoHide() else hudAutoHideJob?.cancel()
        }
    }

    fun touchHudInteraction() {
        if (_ui.value.layoutMode == LayoutMode.IMMERSIVE && _ui.value.hudVisible) {
            scheduleHudAutoHide()
        }
    }

    fun setHudAutoHideSeconds(seconds: Int) {
        val clamped = seconds.coerceIn(0, 60)
        milkPrefs.edit().putInt("hud_auto_hide_sec", clamped).apply()
        _ui.update { it.copy(hudAutoHideSeconds = clamped) }
        scheduleHudAutoHide()
        showToast(if (clamped == 0) "HUD Auto-Hide: Off" else "HUD Auto-Hide: ${clamped}s")
    }

    private fun scheduleHudAutoHide() {
        hudAutoHideJob?.cancel()
        val st = _ui.value
        if (st.layoutMode != LayoutMode.IMMERSIVE ||
            !st.hudVisible ||
            st.hudAutoHideSeconds <= 0 ||
            st.activeSheet != ActiveSheet.NONE ||
            st.pendingPermissionDialog != PermissionDialogType.NONE
        ) {
            return
        }
        val waitMs = st.hudAutoHideSeconds * 1000L
        hudAutoHideJob = viewModelScope.launch {
            delay(waitMs)
            val cur = _ui.value
            if (cur.layoutMode == LayoutMode.IMMERSIVE &&
                cur.hudVisible &&
                cur.activeSheet == ActiveSheet.NONE &&
                cur.pendingPermissionDialog == PermissionDialogType.NONE
            ) {
                _ui.update { it.copy(hudVisible = false) }
            }
        }
    }

    fun setActiveSheet(sheet: ActiveSheet) {
        _ui.update { it.copy(activeSheet = if (it.activeSheet == sheet) ActiveSheet.NONE else sheet) }
        if (_ui.value.activeSheet == ActiveSheet.NONE) scheduleHudAutoHide() else hudAutoHideJob?.cancel()
    }

    fun closeSheet() {
        _ui.update { it.copy(activeSheet = ActiveSheet.NONE) }
        scheduleHudAutoHide()
    }

    fun setDeckSkin(skin: DeckSkin) {
        _ui.update { it.copy(deckSkin = skin) }
        showToast("Skin: ${skin.label}")
    }

    fun setThemeMode(mode: ThemePaletteMode) {
        _ui.update { it.copy(themeMode = mode) }
        app.mediaRepository.setThemeMode(mode)
    }

    fun toggleVuStyle() {
        val next = if (_ui.value.vuStyle == VuStyle.SEGMENTED) VuStyle.CLASSIC else VuStyle.SEGMENTED
        _ui.update { it.copy(vuStyle = next) }
    }

    fun setAudioSource(source: AudioCaptureSource) {
        app.audioCaptureEngine.setSource(source)
        showToast("Audio Source: ${source.label}")
    }

    fun setInputGain(gain: Float) {
        app.audioCaptureEngine.inputGain = gain.coerceIn(0.3f, 3.0f)
    }

    fun setPreferredAppFilter(filter: String) {
        app.mediaRepository.setPreferredAppFilter(filter)
    }

    fun toggleAutoVibe() {
        val next = !_ui.value.autoVibeEnabled
        _ui.update { it.copy(autoVibeEnabled = next) }
        showToast(if (next) "Auto-Vibe Director Active" else "Auto-Vibe Paused")
    }

    fun toggleKeepScreenOn() {
        _ui.update { it.copy(keepScreenOn = !it.keepScreenOn) }
    }

    fun updateDockSplit(deltaFraction: Float) {
        _ui.update { st ->
            st.copy(dockStageWeight = (st.dockStageWeight + deltaFraction).coerceIn(0.32f, 0.72f))
        }
    }

    // Transport Controls
    fun togglePlayPause() = app.mediaRepository.togglePlayPause()
    fun skipNext() = app.mediaRepository.skipNext()
    fun skipPrevious() = app.mediaRepository.skipPrevious()
    fun seekTo(ms: Long) = app.mediaRepository.seekTo(ms)

    // System 10-Band EQ Controls
    fun setEqEnabled(enabled: Boolean) = app.equalizerEngine.setEnabled(enabled)
    fun setEqThreeBand(threeBand: Boolean) = app.equalizerEngine.setThreeBandMode(threeBand)
    fun setEqPreamp(db: Float) = app.equalizerEngine.setPreampDb(db)
    fun setEqBand(idx: Int, db: Float) = app.equalizerEngine.setBandGain(idx, db)
    fun setEqSimpleBand(group: Int, db: Float) = app.equalizerEngine.setSimpleBandGain(group, db)
    fun applyEqPreset(name: String) = app.equalizerEngine.applyPreset(name)
    fun resetEqFlat() = app.equalizerEngine.resetFlat()

    // Local Lossless & SomaFM Radio Deck (starts Media3 Foreground Service)
    fun playRadioStation(station: RadioStation) {
        ensurePlaybackServiceStarted()
        viewModelScope.launch {
            var retries = 0
            while (VibePlaybackService.instance == null && retries < 20) {
                delay(50)
                retries++
            }
            VibePlaybackService.instance?.playStation(station)
            showToast("Streaming ${station.name}")
        }
    }

    fun playLocalAudioUris(uris: List<Uri>) {
        if (uris.isEmpty()) return
        ensurePlaybackServiceStarted()
        val named = uris.map { uri ->
            var name = uri.lastPathSegment ?: "Local Track"
            try {
                app.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                    if (c.moveToFirst()) name = c.getString(0) ?: name
                }
            } catch (_: Exception) {
            }
            uri to name
        }
        viewModelScope.launch {
            var retries = 0
            while (VibePlaybackService.instance == null && retries < 20) {
                delay(50)
                retries++
            }
            VibePlaybackService.instance?.playLocalUris(named)
            showToast("Playing ${named.size} local track(s)")
        }
    }

    fun stopLocalDeckAndReturnToSystem() {
        VibePlaybackService.instance?.stopLocalPlayback()
        showToast("Returned to System Media Tracking")
    }

    private fun ensurePlaybackServiceStarted() {
        val intent = Intent(app, VibePlaybackService::class.java)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            app.startForegroundService(intent)
        } else {
            app.startService(intent)
        }
    }

    // Smart Lights
    fun updateSmartLights(config: SmartLightConfig) = app.smartLightsBridge.updateConfig(config)
    fun testSmartLights() {
        app.smartLightsBridge.sendTestPulse()
        showToast("Sent NEON Cyan Pulse over LAN")
    }

    fun showToast(msg: String) {
        toastJob?.cancel()
        _ui.update { it.copy(toastMessage = msg) }
        toastJob = viewModelScope.launch {
            delay(2200)
            _ui.update { it.copy(toastMessage = null) }
        }
    }

    private fun observeTrackForLyrics() {
        viewModelScope.launch {
            trackInfo
                .map { Triple(it.artist, it.title, it.album) to it.isRadio }
                .distinctUntilChanged()
                .collectLatest { (meta, isRadio) ->
                    val (artist, title, album) = meta
                    val key = "$artist|$title"
                    if (key != lastLyricsKey && title.isNotBlank() && !title.startsWith("Waiting") && !isRadio) {
                        lastLyricsKey = key
                        _ui.update { it.copy(lyrics = emptyList(), lyricsLoading = true) }
                        val lines = app.lyricsRepository.fetchLyrics(artist, title, album)
                        _ui.update { it.copy(lyrics = lines, lyricsLoading = false) }
                    }
                }
        }
    }

    private fun startPositionAndLogTicker() {
        viewModelScope.launch {
            var tick = 0
            while (isActive) {
                val track = trackInfo.value
                val pos = track.interpolatedPositionMs()
                _ui.update { it.copy(currentPositionMs = pos) }

                tick++
                if (tick % 4 == 0) {
                    val frame = audioFrame.value
                    if (!frame.isSilent || track.isPlaying) {
                        app.vibeLogRepository.recordSecond(
                            title = track.title,
                            artist = track.artist,
                            bpm = frame.bpm,
                            visualizerName = _ui.value.visualizerMode.label
                        )
                    }
                }
                delay(250L)
            }
        }
    }

    private fun observeAudioForLightsAndAutoVibe() {
        viewModelScope.launch {
            var lastAutoSwitchMs = 0L
            audioFrame.collect { frame ->
                app.smartLightsBridge.pushColor(activePalette.value.primary, frame.bass)

                if (_ui.value.autoVibeEnabled && !frame.isSilent) {
                    val now = System.currentTimeMillis()
                    if (now - lastAutoSwitchMs > 25_000L) {
                        val target = when {
                            frame.bass > 0.45f || frame.bpm >= 132 -> VisualizerMode.PLASMA_ORGANIC
                            frame.bass > 0.30f -> VisualizerMode.HALO_REACTOR
                            frame.bass < 0.16f -> VisualizerMode.AURORA_SILK
                            else -> VisualizerMode.OUTRUN_3D
                        }
                        if (target != _ui.value.visualizerMode && target in _ui.value.enabledVisualizers) {
                            lastAutoSwitchMs = now
                            _ui.update { it.copy(visualizerMode = target) }
                        }
                    }
                }
            }
        }
    }
}
