package com.vibeamp.android.media

import android.content.Context
import android.graphics.Bitmap
import android.media.session.MediaController
import androidx.compose.ui.graphics.Color
import androidx.palette.graphics.Palette
import com.vibeamp.android.model.ThemePaletteMode
import com.vibeamp.android.model.TrackInfo
import com.vibeamp.android.model.VibePalette
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/**
 * Unified Media State Repository
 * Bridges both external Android MediaSessions (Spotify, YTM, Apple Music, Tidal, Plexamp, etc.)
 * AND VibeAmp's built-in Media3 Lossless/Radio Deck, plus real-time UltraBlur Palette extraction.
 */
class MediaStateRepository(private val context: Context) {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    private val _trackInfo = MutableStateFlow(TrackInfo())
    val trackInfo: StateFlow<TrackInfo> = _trackInfo.asStateFlow()

    private val _extractedPalette = MutableStateFlow(VibePalette())
    val extractedPalette: StateFlow<VibePalette> = _extractedPalette.asStateFlow()

    private val _themeMode = MutableStateFlow(ThemePaletteMode.DYNAMIC_ART)
    val themeMode: StateFlow<ThemePaletteMode> = _themeMode.asStateFlow()

    private val _activePalette = MutableStateFlow(VibePalette())
    val activePalette: StateFlow<VibePalette> = _activePalette.asStateFlow()

    private val _preferredAppFilter = MutableStateFlow("")
    val preferredAppFilter: StateFlow<String> = _preferredAppFilter.asStateFlow()

    @Volatile
    private var activeExternalController: MediaController? = null

    @Volatile
    var isLocalPlayerActive: Boolean = false

    @Volatile
    var onLocalTransport: ((String) -> Unit)? = null

    @Volatile
    var onLocalSeek: ((Long) -> Unit)? = null

    @Volatile
    var onWidgetRefreshNeeded: (() -> Unit)? = null

    private var lastArtHash: Int = 0

    fun setThemeMode(mode: ThemePaletteMode) {
        _themeMode.value = mode
        _activePalette.value = if (mode == ThemePaletteMode.DYNAMIC_ART) {
            _extractedPalette.value
        } else {
            VibePalette.forMode(mode)
        }
    }

    fun setPreferredAppFilter(filter: String) {
        _preferredAppFilter.value = filter.trim().lowercase()
    }

    fun updateFromExternalSession(controller: MediaController?, info: TrackInfo) {
        activeExternalController = controller
        if (isLocalPlayerActive) return
        applyTrackUpdate(info)
    }

    fun updateFromLocalPlayer(info: TrackInfo) {
        isLocalPlayerActive = true
        applyTrackUpdate(info)
    }

    fun clearLocalPlayer() {
        isLocalPlayerActive = false
    }

    private fun applyTrackUpdate(info: TrackInfo) {
        val prev = _trackInfo.value
        _trackInfo.value = info

        val art = info.artwork
        if (art != null) {
            val hash = art.width * 31 + art.height * 17 + art.getPixel(art.width / 2, art.height / 2)
            if (hash != lastArtHash) {
                lastArtHash = hash
                extractPaletteAsync(art)
            }
        }

        if (prev.title != info.title || prev.artist != info.artist || prev.isPlaying != info.isPlaying) {
            onWidgetRefreshNeeded?.invoke()
        }
    }

    private fun extractPaletteAsync(bitmap: Bitmap) {
        scope.launch {
            try {
                val p = Palette.from(bitmap).maximumColorCount(12).generate()
                val pri = p.vibrantSwatch?.rgb
                    ?: p.lightVibrantSwatch?.rgb
                    ?: p.dominantSwatch?.rgb
                    ?: 0xFFFF5E3A.toInt()
                val sec = p.darkVibrantSwatch?.rgb
                    ?: p.mutedSwatch?.rgb
                    ?: p.dominantSwatch?.rgb
                    ?: 0xFFFF2A6D.toInt()
                val vib = p.lightVibrantSwatch?.rgb
                    ?: p.vibrantSwatch?.rgb
                    ?: 0xFFFFAA00.toInt()
                val ter = p.lightMutedSwatch?.rgb
                    ?: p.mutedSwatch?.rgb
                    ?: 0xFF05D9E8.toInt()

                val pal = VibePalette(
                    primary = liftColorForDarkUi(pri, minVal = 0.78f, minSat = 0.45f),
                    secondary = liftColorForDarkUi(sec, minVal = 0.68f, minSat = 0.50f),
                    tertiary = liftColorForDarkUi(ter, minVal = 0.72f, minSat = 0.38f),
                    vibrant = liftColorForDarkUi(vib, minVal = 0.88f, minSat = 0.55f)
                )
                _extractedPalette.value = pal
                if (_themeMode.value == ThemePaletteMode.DYNAMIC_ART) {
                    _activePalette.value = pal
                }
            } catch (_: Exception) {
            }
        }
    }

    /**
     * Ensures accents extracted from moody/dark album art (e.g., After Hours) stay luminous and readable
     * on Obsidian Glass UI buttons, borders, and sliders while preserving the cover's exact hue.
     */
    private fun liftColorForDarkUi(argb: Int, minVal: Float, minSat: Float): Color {
        val hsv = FloatArray(3)
        android.graphics.Color.colorToHSV(argb, hsv)
        if (hsv[1] > 0.08f) {
            hsv[1] = hsv[1].coerceAtLeast(minSat).coerceAtMost(0.92f)
        }
        hsv[2] = hsv[2].coerceAtLeast(minVal).coerceAtMost(0.96f)
        return Color(android.graphics.Color.HSVToColor(hsv))
    }

    fun togglePlayPause() {
        if (isLocalPlayerActive) {
            onLocalTransport?.invoke("toggle")
            return
        }
        val ctrl = activeExternalController ?: return
        val playing = _trackInfo.value.isPlaying
        try {
            if (playing) ctrl.transportControls.pause() else ctrl.transportControls.play()
        } catch (_: Exception) {
        }
    }

    fun skipNext() {
        if (isLocalPlayerActive) {
            onLocalTransport?.invoke("next")
            return
        }
        try {
            activeExternalController?.transportControls?.skipToNext()
        } catch (_: Exception) {
        }
    }

    fun skipPrevious() {
        if (isLocalPlayerActive) {
            onLocalTransport?.invoke("previous")
            return
        }
        try {
            activeExternalController?.transportControls?.skipToPrevious()
        } catch (_: Exception) {
        }
    }

    fun seekTo(positionMs: Long) {
        val target = positionMs.coerceAtLeast(0L)
        if (isLocalPlayerActive) {
            onLocalSeek?.invoke(target)
            return
        }
        try {
            activeExternalController?.transportControls?.seekTo(target)
            _trackInfo.value = _trackInfo.value.copy(
                positionMs = target,
                positionTimestampMs = System.currentTimeMillis()
            )
        } catch (_: Exception) {
        }
    }
}
