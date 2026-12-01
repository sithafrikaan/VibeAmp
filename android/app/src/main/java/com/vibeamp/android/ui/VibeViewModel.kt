package com.vibeamp.android.ui

import android.app.Application
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.OpenableColumns
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.vibeamp.android.VibeAmpApp
import com.vibeamp.android.data.DetectedMusicApp
import com.vibeamp.android.data.InstalledMusicScanner
import com.vibeamp.android.data.LocalAudioTrack
import com.vibeamp.android.media.VibeMediaNotificationListener
import com.vibeamp.android.media.VibePlaybackService
import com.vibeamp.android.model.AmbientVisualMode
import com.vibeamp.android.model.ArtStyle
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
import kotlinx.coroutines.Dispatchers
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
import kotlinx.coroutines.withContext

enum class ActiveSheet { NONE, EQ, PLAYER, LYRICS, VIBE_LOG, SETTINGS, PRESETS }

enum class PermissionDialogType { NONE, AUDIO, MEDIA_ACCESS }

data class VibeUiState(
    val layoutMode: LayoutMode = LayoutMode.IMMERSIVE,
    val visualizerMode: VisualizerMode = VisualizerMode.PLASMA_ORGANIC,
    val artStyle: ArtStyle = ArtStyle.HALO,
    val wallpaperVisualMode: AmbientVisualMode = AmbientVisualMode.MILKDROP,
    val dreamVisualMode: AmbientVisualMode = AmbientVisualMode.MILKDROP,
    val enabledVisualizers: List<VisualizerMode> = VisualizerMode.entries.toList(),
    val currentPresetIndex: Int = 0,
    val favoritePresetIds: Set<String> = emptySet(),
    val milkDropPresets: List<String> = emptyList(),
    val currentMilkPresetName: String = "Flexi - alien fish pond",
    val favoriteMilkPresets: Set<String> = emptySet(),
    val milkShuffleEnabled: Boolean = false,
    val milkCommandNonce: Long = 0L,
    val pendingMilkCommand: MilkDropCommand? = null,
    val presetLocked: Boolean = false,
    val autoCycleSeconds: Int = 0, // 0, 60, 180, 600
    val hudAutoHideSeconds: Int = 5, // 0 (Off), 3, 5, 8, 15
    val deckSkin: DeckSkin = DeckSkin.OBSIDIAN,
    val vuStyle: VuStyle = VuStyle.SEGMENTED,
    val themeMode: ThemePaletteMode = ThemePaletteMode.DYNAMIC_ART,
    val hudVisible: Boolean = true,
    val keepScreenOn: Boolean = true,
    val activeSheet: ActiveSheet = ActiveSheet.NONE,
    val pendingPermissionDialog: PermissionDialogType = PermissionDialogType.NONE,
    val showSetupWizard: Boolean = false,
    val detectedMusicApps: List<DetectedMusicApp> = emptyList(),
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
    private val prefs = application.getSharedPreferences("vibeamp_settings_v1", Context.MODE_PRIVATE)
    private val legacyMilkPrefs = application.getSharedPreferences("vibeamp_milk_prefs", Context.MODE_PRIVATE)

    val audioFrame = app.audioCaptureEngine.audioFrame
    val captureSource = app.audioCaptureEngine.captureSource
    val trackInfo = app.mediaRepository.trackInfo
    val activePalette = app.mediaRepository.activePalette
    val eqState = app.equalizerEngine.eqState
    val vibeLog = app.vibeLogRepository.snapshot
    val smartLightConfig = app.smartLightsBridge.config
    val localLibrary = app.localMusicLibrary.state

    private var savedMilkPresetToRestore: String? = null
    private val _ui: MutableStateFlow<VibeUiState>
    val ui: StateFlow<VibeUiState>

    private var autoCycleJob: Job? = null
    private var hudAutoHideJob: Job? = null
    private var lastLyricsKey = ""
    private var toastJob: Job? = null

    init {
        val initial = loadPersistedUiState()
        _ui = MutableStateFlow(initial)
        ui = _ui.asStateFlow()

        // Immediately restore saved Theme, Audio Source & Smart Lights config into app repositories!
        app.mediaRepository.setThemeMode(initial.themeMode)
        val savedSource = enumByNameOrDefault(prefs.getString("audio_source", null), AudioCaptureSource.SYSTEM_MIX)
        app.audioCaptureEngine.setSource(savedSource)
        val savedLightHost = prefs.getString("light_host", "") ?: ""
        val savedLightProto = prefs.getString("light_proto", "wled") ?: "wled"
        val savedLightEnabled = prefs.getBoolean("light_enabled", false)
        if (savedLightHost.isNotBlank() || savedLightEnabled) {
            app.smartLightsBridge.updateConfig(
                SmartLightConfig(enabled = savedLightEnabled, protocol = savedLightProto, host = savedLightHost)
            )
        }

        refreshPermissions()
        scanInstalledMusicAppsAsync()
        startPositionAndLogTicker()
        observeTrackForLyrics()
        observeAudioForLights()
        restartAutoCycleJob(initial.autoCycleSeconds)
        scheduleHudAutoHide()
    }

    private fun scanInstalledMusicAppsAsync() {
        viewModelScope.launch {
            val found = withContext(Dispatchers.IO) {
                InstalledMusicScanner.scanInstalledApps(app)
            }
            _ui.update { it.copy(detectedMusicApps = found) }
        }
    }

    private fun loadPersistedUiState(): VibeUiState {
        val layout = enumByNameOrDefault(prefs.getString("layout_mode", null), LayoutMode.IMMERSIVE)
        val savedVis = enumByNameOrDefault(prefs.getString("visualizer_mode", null), VisualizerMode.PLASMA_ORGANIC)
        val artStyle = enumByNameOrDefault(prefs.getString("art_style", null), ArtStyle.HALO)
        val wallpaperVisual = enumByNameOrDefault(prefs.getString("wallpaper_visual", null), AmbientVisualMode.MILKDROP)
        val dreamVisual = enumByNameOrDefault(prefs.getString("dream_visual", null), AmbientVisualMode.MILKDROP)
        val skin = enumByNameOrDefault(prefs.getString("deck_skin", null), DeckSkin.OBSIDIAN)
        val vu = enumByNameOrDefault(prefs.getString("vu_style", null), VuStyle.SEGMENTED)
        val theme = enumByNameOrDefault(prefs.getString("theme_mode", null), ThemePaletteMode.DYNAMIC_ART)

        val enabledCsv = prefs.getString("enabled_visualizers", null)
        val enabledList = if (!enabledCsv.isNullOrBlank()) {
            enabledCsv.split(",")
                .mapNotNull { name -> VisualizerMode.entries.firstOrNull { it.name == name } }
                .ifEmpty { VisualizerMode.entries.toList() }
        } else {
            VisualizerMode.entries.toList()
        }
        val activeVis = if (savedVis in enabledList) savedVis else enabledList.first()

        val favs = prefs.getStringSet("fav_presets", null)?.toSet()
            ?: legacyMilkPrefs.getStringSet("fav_presets", emptySet())?.toSet()
            ?: emptySet()

        val savedPreset = prefs.getString("last_milk_preset", null)
        savedMilkPresetToRestore = savedPreset?.takeIf { it.isNotBlank() }

        val hudSec = if (prefs.contains("hud_auto_hide_sec")) {
            prefs.getInt("hud_auto_hide_sec", 5)
        } else {
            legacyMilkPrefs.getInt("hud_auto_hide_sec", 5)
        }

        val onboardingDone = prefs.getBoolean("onboarding_completed", false)
        val alreadySetUp = app.audioCaptureEngine.hasRecordPermission() &&
            VibeMediaNotificationListener.isNotificationAccessEnabled(app)
        if (!onboardingDone && alreadySetUp) {
            // Existing v3.0 upgraders who already connected permissions don't get nagged on upgrade
            prefs.edit().putBoolean("onboarding_completed", true).apply()
        }

        return VibeUiState(
            layoutMode = layout,
            visualizerMode = activeVis,
            artStyle = artStyle,
            wallpaperVisualMode = wallpaperVisual,
            dreamVisualMode = dreamVisual,
            enabledVisualizers = enabledList,
            currentMilkPresetName = savedPreset ?: "Flexi - alien fish pond",
            favoriteMilkPresets = favs,
            milkShuffleEnabled = prefs.getBoolean("milk_shuffle", false),
            presetLocked = prefs.getBoolean("preset_locked", false),
            autoCycleSeconds = prefs.getInt("auto_cycle_sec", 0),
            hudAutoHideSeconds = hudSec,
            deckSkin = skin,
            vuStyle = vu,
            themeMode = theme,
            keepScreenOn = prefs.getBoolean("keep_screen_on", true),
            showSetupWizard = !onboardingDone && !alreadySetUp,
            dockStageWeight = prefs.getFloat("dock_stage_weight", 0.56f).coerceIn(0.32f, 0.72f)
        )
    }

    private inline fun <reified T : Enum<T>> enumByNameOrDefault(name: String?, fallback: T): T {
        if (name.isNullOrBlank()) return fallback
        return enumValues<T>().firstOrNull { it.name == name } ?: fallback
    }

    fun showPermissionDialog(type: PermissionDialogType) {
        hudAutoHideJob?.cancel()
        _ui.update { it.copy(pendingPermissionDialog = type) }
    }

    fun dismissPermissionDialog() {
        _ui.update { it.copy(pendingPermissionDialog = PermissionDialogType.NONE) }
        scheduleHudAutoHide()
    }

    fun completeSetupWizard() {
        prefs.edit().putBoolean("onboarding_completed", true).apply()
        _ui.update { it.copy(showSetupWizard = false, hudVisible = true) }
        scheduleHudAutoHide()
    }

    fun reopenSetupWizard() {
        hudAutoHideJob?.cancel()
        scanInstalledMusicAppsAsync()
        _ui.update { it.copy(activeSheet = ActiveSheet.NONE, showSetupWizard = true) }
    }

    fun onMusicFolderPicked(treeUri: Uri) {
        app.localMusicLibrary.setMusicFolder(treeUri)
        showToast("Scanning local music folder...")
    }

    fun rescanMusicFolder() {
        app.localMusicLibrary.rescanCurrentFolder()
        showToast("Rescanning music folder...")
    }

    fun launchDetectedMusicApp(packageName: String) {
        val ok = InstalledMusicScanner.launchApp(app, packageName)
        if (!ok) showToast("Could not open app")
    }

    fun onMilkPresetsReady(presets: List<String>, initialName: String) {
        val targetRestore = savedMilkPresetToRestore
        savedMilkPresetToRestore = null
        if (targetRestore != null && targetRestore in presets && targetRestore != initialName) {
            _ui.update { st ->
                st.copy(
                    milkDropPresets = presets,
                    currentMilkPresetName = targetRestore,
                    pendingMilkCommand = MilkDropCommand.LoadByName(targetRestore),
                    milkCommandNonce = st.milkCommandNonce + 1L
                )
            }
        } else {
            _ui.update { st ->
                st.copy(
                    milkDropPresets = presets,
                    currentMilkPresetName = if (initialName.isNotBlank()) initialName else st.currentMilkPresetName
                )
            }
        }
    }

    fun onMilkPresetChanged(name: String) {
        if (name.isBlank()) return
        prefs.edit().putString("last_milk_preset", name).apply()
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
            app.audioCaptureEngine.acquire("activity")
        }
    }

    fun onResume() {
        refreshPermissions()
        app.audioCaptureEngine.acquire("activity")
    }

    fun onPause() {
        // Release only the main activity lease so Live Wallpaper & Charging Stand never lose audio!
        app.audioCaptureEngine.release("activity")
    }

    fun setLayoutMode(mode: LayoutMode) {
        prefs.edit().putString("layout_mode", mode.name).apply()
        _ui.update { it.copy(layoutMode = mode, hudVisible = true) }
        scheduleHudAutoHide()
    }

    fun toggleLayoutMode() {
        val next = if (_ui.value.layoutMode == LayoutMode.IMMERSIVE) LayoutMode.DOCKED else LayoutMode.IMMERSIVE
        setLayoutMode(next)
        showToast("Layout: ${next.label}")
    }

    fun setVisualizerMode(mode: VisualizerMode) {
        prefs.edit().putString("visualizer_mode", mode.name).apply()
        _ui.update { it.copy(visualizerMode = mode) }
        scheduleHudAutoHide()
    }

    fun setArtStyle(style: ArtStyle) {
        prefs.edit().putString("art_style", style.name).apply()
        _ui.update { it.copy(artStyle = style) }
        touchHudInteraction()
        showToast("Art View: ${style.label}")
    }

    fun setWallpaperVisualMode(mode: AmbientVisualMode) {
        prefs.edit().putString("wallpaper_visual", mode.name).apply()
        _ui.update { it.copy(wallpaperVisualMode = mode) }
        showToast("Live Wallpaper: ${mode.label}")
    }

    fun setDreamVisualMode(mode: AmbientVisualMode) {
        prefs.edit().putString("dream_visual", mode.name).apply()
        _ui.update { it.copy(dreamVisualMode = mode) }
        showToast("Charging Stand: ${mode.label}")
    }

    fun toggleArtStyle() {
        val next = if (_ui.value.artStyle == ArtStyle.HALO) ArtStyle.CLASSIC else ArtStyle.HALO
        setArtStyle(next)
    }

    fun toggleVisualizerEnabled(mode: VisualizerMode) {
        _ui.update { st ->
            val list = st.enabledVisualizers.toMutableList()
            if (mode in list && list.size > 1) list.remove(mode) else if (mode !in list) list.add(mode)
            val active = if (st.visualizerMode in list) st.visualizerMode else list.first()
            prefs.edit()
                .putString("enabled_visualizers", list.joinToString(",") { it.name })
                .putString("visualizer_mode", active.name)
                .apply()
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
            if (st.milkShuffleEnabled) {
                dispatchMilkCommand(MilkDropCommand.Random)
            } else {
                dispatchMilkCommand(MilkDropCommand.Next)
            }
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

    fun toggleMilkShuffle() {
        val next = !_ui.value.milkShuffleEnabled
        prefs.edit().putBoolean("milk_shuffle", next).apply()
        _ui.update { it.copy(milkShuffleEnabled = next) }
        showToast(if (next) "Shuffle: On" else "Shuffle: Off")
        if (next && !_ui.value.presetLocked) {
            dispatchMilkCommand(MilkDropCommand.Random)
        }
    }

    fun selectMilkPresetByName(name: String) {
        prefs.edit()
            .putString("last_milk_preset", name)
            .putString("visualizer_mode", VisualizerMode.PLASMA_ORGANIC.name)
            .apply()
        _ui.update { st ->
            st.copy(
                visualizerMode = VisualizerMode.PLASMA_ORGANIC,
                currentMilkPresetName = name,
                activeSheet = ActiveSheet.NONE,
                pendingMilkCommand = MilkDropCommand.LoadByName(name),
                milkCommandNonce = st.milkCommandNonce + 1L
            )
        }
        scheduleHudAutoHide()
    }

    fun toggleFavoriteMilkPreset(name: String) {
        if (name.isBlank()) return
        _ui.update { st ->
            val favs = st.favoriteMilkPresets.toMutableSet()
            val added = if (name in favs) { favs.remove(name); false } else { favs.add(name); true }
            prefs.edit().putStringSet("fav_presets", favs).apply()
            showToast(if (added) "Favorited $name" else "Removed from Favorites")
            st.copy(favoriteMilkPresets = favs)
        }
    }

    fun toggleFavoriteCurrentPreset() {
        toggleFavoriteMilkPreset(_ui.value.currentMilkPresetName)
    }

    fun togglePresetLock() {
        val next = !_ui.value.presetLocked
        prefs.edit().putBoolean("preset_locked", next).apply()
        _ui.update { it.copy(presetLocked = next) }
        showToast(if (next) "Preset Locked" else "Preset Unlocked")
    }

    fun cycleAutoPresetTimer() {
        val options = listOf(0, 60, 180, 600)
        val cur = _ui.value.autoCycleSeconds
        val next = options[(options.indexOf(cur) + 1) % options.size]
        prefs.edit().putInt("auto_cycle_sec", next).apply()
        _ui.update { it.copy(autoCycleSeconds = next) }
        restartAutoCycleJob(next)
        val label = when (next) { 60 -> "1m"; 180 -> "3m"; 600 -> "10m"; else -> "Off" }
        showToast("Auto-Cycle: $label")
    }

    private fun restartAutoCycleJob(seconds: Int) {
        autoCycleJob?.cancel()
        if (seconds > 0) {
            autoCycleJob = viewModelScope.launch {
                while (isActive) {
                    delay(seconds * 1000L)
                    val cur = _ui.value
                    if (!cur.presetLocked && cur.visualizerMode == VisualizerMode.PLASMA_ORGANIC) {
                        if (cur.milkShuffleEnabled) {
                            dispatchMilkCommand(MilkDropCommand.Random)
                        } else {
                            dispatchMilkCommand(MilkDropCommand.Next)
                        }
                    }
                }
            }
        }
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
        prefs.edit().putInt("hud_auto_hide_sec", clamped).apply()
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
            st.pendingPermissionDialog != PermissionDialogType.NONE ||
            st.showSetupWizard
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
        prefs.edit().putString("deck_skin", skin.name).apply()
        _ui.update { it.copy(deckSkin = skin) }
        showToast("Player Card: ${skin.label}")
    }

    fun setThemeMode(mode: ThemePaletteMode) {
        prefs.edit().putString("theme_mode", mode.name).apply()
        _ui.update { it.copy(themeMode = mode) }
        app.mediaRepository.setThemeMode(mode)
    }

    fun toggleVuStyle() {
        val next = if (_ui.value.vuStyle == VuStyle.SEGMENTED) VuStyle.CLASSIC else VuStyle.SEGMENTED
        prefs.edit().putString("vu_style", next.name).apply()
        _ui.update { it.copy(vuStyle = next) }
    }

    fun setAudioSource(source: AudioCaptureSource) {
        prefs.edit().putString("audio_source", source.name).apply()
        app.audioCaptureEngine.setSource(source)
        showToast("Audio Source: ${source.label}")
    }

    fun setInputGain(gain: Float) {
        app.audioCaptureEngine.inputGain = gain.coerceIn(0.3f, 3.0f)
    }

    fun setPreferredAppFilter(filter: String) {
        app.mediaRepository.setPreferredAppFilter(filter)
    }

    fun toggleKeepScreenOn() {
        val next = !_ui.value.keepScreenOn
        prefs.edit().putBoolean("keep_screen_on", next).apply()
        _ui.update { it.copy(keepScreenOn = next) }
    }

    fun updateDockSplit(deltaFraction: Float) {
        _ui.update { st ->
            val w = (st.dockStageWeight + deltaFraction).coerceIn(0.32f, 0.72f)
            prefs.edit().putFloat("dock_stage_weight", w).apply()
            st.copy(dockStageWeight = w)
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

    // Local Lossless & SomaFM Radio Deck (starts Media3 Service cleanly without ForegroundService timeout crash!)
    fun playRadioStation(station: RadioStation) {
        ensurePlaybackServiceStarted()
        viewModelScope.launch {
            var retries = 0
            while (VibePlaybackService.instance == null && retries < 40) {
                delay(50)
                retries++
            }
            VibePlaybackService.instance?.playStation(station)
            showToast("Streaming ${station.name}")
        }
    }

    fun playLocalLibraryTracks(tracks: List<LocalAudioTrack>, startIndex: Int = 0, shuffle: Boolean = false) {
        if (tracks.isEmpty()) return
        ensurePlaybackServiceStarted()
        viewModelScope.launch {
            var retries = 0
            while (VibePlaybackService.instance == null && retries < 40) {
                delay(50)
                retries++
            }
            VibePlaybackService.instance?.playLocalLibrary(tracks, startIndex, shuffle)
            val label = if (shuffle) "Shuffling ${tracks.size} local tracks" else tracks.getOrNull(startIndex)?.title ?: "Playing local track"
            showToast(label)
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
            while (VibePlaybackService.instance == null && retries < 40) {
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
        // Use standard startService() while app is foreground — Media3 promotes to foreground automatically
        // once playback begins, completely preventing Android 14-17 ForegroundServiceDidNotStartInTimeException!
        try {
            app.startService(Intent(app, VibePlaybackService::class.java))
        } catch (_: Exception) {
        }
    }

    // Smart Lights (persisted across launches!)
    fun updateSmartLights(config: SmartLightConfig) {
        prefs.edit()
            .putBoolean("light_enabled", config.enabled)
            .putString("light_proto", config.protocol)
            .putString("light_host", config.host)
            .apply()
        app.smartLightsBridge.updateConfig(config)
    }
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
                // Skip redundant StateFlow emissions when paused so idle UI does 0 work!
                if (_ui.value.currentPositionMs != pos) {
                    _ui.update { it.copy(currentPositionMs = pos) }
                }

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

    private fun observeAudioForLights() {
        viewModelScope.launch {
            audioFrame.collect { frame ->
                if (smartLightConfig.value.enabled) {
                    app.smartLightsBridge.pushColor(activePalette.value.primary, frame.bass)
                }
            }
        }
    }
}
