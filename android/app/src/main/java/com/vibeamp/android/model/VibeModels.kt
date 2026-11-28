package com.vibeamp.android.model

import android.graphics.Bitmap
import androidx.compose.ui.graphics.Color

enum class LayoutMode(val label: String) {
    IMMERSIVE("Immersive"),
    DOCKED("Docked")
}

enum class ArtStyle(val label: String) {
    HALO("Halo Ring"),
    CLASSIC("Classic Art")
}

enum class AmbientVisualMode(val label: String, val desc: String) {
    MILKDROP("MilkDrop", "Psychedelic audio-reactive visuals"),
    ART("Art", "Circular album art & Halo spectrum ring"),
    AURORA("Aurora", "Flowing northern-lights silk ribbons"),
    SPECTRUM("Spectrum", "24-band LED bars with glass reflection")
}

enum class VisualizerMode(val label: String, val fullName: String, val isAgsl: Boolean) {
    PLASMA_ORGANIC("MilkDrop", "MilkDrop 2 (500+ Winamp Presets)", false),
    ART_FOCUS("Art", "Album Art & Halo Reactor", false),
    AURORA_SILK("Aurora", "Volumetric Silk Northern Lights", false),
    SPECTRUM_LED("Spectrum", "24-Band Studio LED Spectrum", false),
    CRT_SCOPE("Scope", "Trigger-Locked CRT Oscilloscope", false),
    SYNCED_LYRICS("Lyrics", "Synced Karaoke Lyrics", false)
}

data class PlasmaPreset(
    val id: String,
    val name: String,
    val author: String,
    val warpScale: Float,
    val cellFreq: Float,
    val swirlStrength: Float,
    val colorShift: Float,
    val paletteTintA: Int,
    val paletteTintB: Int,
    val paletteTintC: Int
)

object PlasmaPresets {
    val ALL = listOf(
        PlasmaPreset("alien_fish_pond", "Flexi - Alien Fish Pond", "VibeAmp AGSL", 2.35f, 4.2f, 1.35f, 0.0f, 0xFFFF2436.toInt(), 0xFF2EFF4A.toInt(), 0xFF7BE3FF.toInt()),
        PlasmaPreset("cyber_singularity", "Antigravity - Cybernetic Singularity", "VibeAmp AGSL", 3.1f, 3.4f, 1.85f, 1.1f, 0xFF00F0FF.toInt(), 0xFFFF007F.toInt(), 0xFF7C3AED.toInt()),
        PlasmaPreset("liquid_prism", "Geiss - Liquid Prism Caustics", "VibeAmp AGSL", 1.9f, 5.1f, 1.10f, 2.2f, 0xFFFF5E3A.toInt(), 0xFFFFD600.toInt(), 0xFF05D9E8.toInt()),
        PlasmaPreset("solar_nebula", "Rovastar - Solar Corona Nebula", "VibeAmp AGSL", 2.6f, 2.8f, 1.60f, 3.4f, 0xFFFF6D00.toInt(), 0xFFFF1744.toInt(), 0xFFFFEA00.toInt()),
        PlasmaPreset("acid_lotus", "Martin - Acid Bioluminescence", "VibeAmp AGSL", 2.8f, 4.8f, 1.45f, 4.5f, 0xFF00E676.toInt(), 0xFF00B0FF.toInt(), 0xFFD500F9.toInt()),
        PlasmaPreset("aurora_drift", "MilkDrop - Nordic Aurora Silk", "VibeAmp AGSL", 1.65f, 3.0f, 0.95f, 5.4f, 0xFF64FFDA.toInt(), 0xFF536DFE.toInt(), 0xFFFF4081.toInt())
    )
}

enum class DeckSkin(val label: String, val desc: String) {
    OBSIDIAN("Obsidian Glass", "Frosted dark glass player card"),
    WINAMP("Winamp Retro", "Classic metallic rack with green LCD"),
    SONY_ES("Sony ES Gold", "Brushed champagne-gold hi-fi deck"),
    STUDIO("OLED Stealth", "Pure pitch-black minimal card")
}

enum class ThemePaletteMode(val label: String, val desc: String) {
    DYNAMIC_ART("Dynamic Art", "Syncs with active album artwork"),
    SPECTRAL("Spectral Mood", "Warm amber & crimson glow"),
    CYBER_NEON("Cyber Neon", "Electric cyan & magenta"),
    DEEP_EMERALD("Deep Emerald", "Lush jade & aurora"),
    MIDNIGHT_VAPOR("Midnight Vapor", "80s hot pink & aqua"),
    SOLAR_FLARE("Solar Flare", "Molten gold & magma"),
    NORDIC_ICE("Nordic Ice", "Glacial frost & steel blue")
}

enum class AudioCaptureSource(val label: String) {
    SYSTEM_MIX("System Audio Mix (Spotify / YTM / Tidal)"),
    AMBIENT_MIC("Ambient Room Mic (Vinyl / Speakers)"),
    DEMO_SYNTH("Offline Ambient Synth")
}

enum class VuStyle(val label: String) {
    SEGMENTED("LED Micro-Blocks"),
    CLASSIC("Continuous Strip")
}

data class VibePalette(
    val primary: Color = Color(0xFFFF5E3A),
    val secondary: Color = Color(0xFFFF2A6D),
    val tertiary: Color = Color(0xFF05D9E8),
    val vibrant: Color = Color(0xFFFFAA00)
) {
    companion object {
        fun forMode(mode: ThemePaletteMode): VibePalette = when (mode) {
            ThemePaletteMode.DYNAMIC_ART, ThemePaletteMode.SPECTRAL -> VibePalette(
                primary = Color(0xFFFF5E3A),
                secondary = Color(0xFFE61450),
                tertiary = Color(0xFFFFAA00),
                vibrant = Color(0xFFFFC832)
            )
            ThemePaletteMode.CYBER_NEON -> VibePalette(
                primary = Color(0xFF00F0FF),
                secondary = Color(0xFFFF0080),
                tertiary = Color(0xFF7000FF),
                vibrant = Color(0xFF00FFB4)
            )
            ThemePaletteMode.DEEP_EMERALD -> VibePalette(
                primary = Color(0xFF00E676),
                secondary = Color(0xFF00B4D8),
                tertiary = Color(0xFF80FF00),
                vibrant = Color(0xFF00FFC8)
            )
            ThemePaletteMode.MIDNIGHT_VAPOR -> VibePalette(
                primary = Color(0xFFFF71CE),
                secondary = Color(0xFF01CDFE),
                tertiary = Color(0xFF05FFA1),
                vibrant = Color(0xFFB967FF)
            )
            ThemePaletteMode.SOLAR_FLARE -> VibePalette(
                primary = Color(0xFFFFD700),
                secondary = Color(0xFFFF4500),
                tertiary = Color(0xFFFF8C00),
                vibrant = Color(0xFFFFEB3B)
            )
            ThemePaletteMode.NORDIC_ICE -> VibePalette(
                primary = Color(0xFF88C0D0),
                secondary = Color(0xFF5E81AC),
                tertiary = Color(0xFF81A1C1),
                vibrant = Color(0xFFECEFF4)
            )
        }
    }
}

data class TrackInfo(
    val title: String = "Waiting for audio playback...",
    val artist: String = "Play Spotify, YouTube Music, Tidal, or Radio",
    val album: String = "Android AudioFlinger Mix Active",
    val sourceAppLabel: String = "SYSTEM AUDIO",
    val sourcePackage: String = "",
    val isPlaying: Boolean = false,
    val positionMs: Long = 0L,
    val durationMs: Long = 0L,
    val positionTimestampMs: Long = System.currentTimeMillis(),
    val playbackSpeed: Float = 1f,
    val artwork: Bitmap? = null,
    val isLocalPlayer: Boolean = false,
    val isRadio: Boolean = false
) {
    fun interpolatedPositionMs(nowMs: Long = System.currentTimeMillis()): Long {
        if (!isPlaying) return positionMs.coerceAtLeast(0L)
        val delta = ((nowMs - positionTimestampMs).coerceAtLeast(0L) * playbackSpeed).toLong()
        val pos = positionMs + delta
        return if (durationMs > 0L) pos.coerceIn(0L, durationMs) else pos
    }
}

data class AudioFrame(
    val bass: Float = 0f,
    val mid: Float = 0f,
    val treble: Float = 0f,
    val rmsLeft: Float = 0f,
    val rmsRight: Float = 0f,
    val peakLeft: Float = 0f,
    val peakRight: Float = 0f,
    val isSilent: Boolean = true,
    val bpm: Int = 120,
    val isBeat: Boolean = false,
    val flowTime: Float = 0f,
    val bands24: FloatArray = FloatArray(24),
    val waveform: FloatArray = FloatArray(128),
    val rawWave1024: ByteArray = ByteArray(1024) { 128.toByte() },
    val sampleRateHz: Int = 48000,
    val activeEngineLabel: String = "AudioFlinger"
) {
    companion object {
        val IDLE = AudioFrame()
    }
}

data class EqState(
    val enabled: Boolean = false,
    val isThreeBandMode: Boolean = false,
    val preampDb: Float = 0f,
    val bandGainsDb: List<Float> = List(10) { 0f },
    val presetName: String = "Flat",
    val attachedSessionId: Int = 0,
    val attachedAppLabel: String = "Global Output Mix",
    val isHardwareActive: Boolean = false
) {
    companion object {
        val FREQUENCIES_HZ = intArrayOf(31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000)
        val FREQ_LABELS = listOf("31", "62", "125", "250", "500", "1K", "2K", "4K", "8K", "16K")
        val PRESETS: Map<String, List<Float>> = linkedMapOf(
            "Flat" to listOf(0f, 0f, 0f, 0f, 0f, 0f, 0f, 0f, 0f, 0f),
            "Bass Boost" to listOf(6.5f, 5.0f, 3.5f, 1.5f, 0f, 0f, 0f, 0f, 0f, 0f),
            "EDM / Club" to listOf(5.5f, 4.0f, 1.0f, -1.0f, -0.5f, 1.5f, 3.0f, 4.5f, 5.0f, 4.0f),
            "Rock / Metal" to listOf(4.5f, 3.0f, -1.0f, -2.5f, -1.0f, 1.0f, 3.5f, 4.5f, 5.0f, 4.5f),
            "Vocal Clarity" to listOf(-2.0f, -1.0f, 0f, 2.0f, 4.5f, 4.0f, 3.0f, 1.5f, 0f, -1.0f),
            "Lofi / Warm Vinyl" to listOf(4.0f, 3.5f, 2.0f, 1.0f, 0f, -1.0f, -2.5f, -4.0f, -6.0f, -8.0f),
            "Acoustic / Studio" to listOf(3.0f, 2.0f, 1.0f, 0.5f, 1.0f, 1.5f, 2.5f, 3.5f, 3.0f, 2.5f),
            "Cyberpunk Overdrive" to listOf(7.0f, 5.5f, 2.0f, -1.5f, -2.0f, 1.0f, 3.5f, 5.5f, 7.0f, 6.0f)
        )
    }
}

data class LyricLine(
    val timeMs: Long?,
    val text: String
)

data class RadioStation(
    val id: String,
    val name: String,
    val genre: String,
    val streamUrl: String
)

object SomaFmStations {
    val ALL = listOf(
        RadioStation("groovesalad", "Groove Salad", "Ambient / Downtempo", "https://ice2.somafm.com/groovesalad-128-mp3"),
        RadioStation("defcon", "DEF CON Radio", "Cyber / Electronic", "https://ice2.somafm.com/defcon-128-mp3"),
        RadioStation("spacestation", "Space Station", "Deep Space Electronica", "https://ice2.somafm.com/spacestation-128-mp3"),
        RadioStation("vaporwaves", "Vaporwaves", "Synthwave / Retro", "https://ice2.somafm.com/vaporwaves-128-mp3"),
        RadioStation("lush", "Lush", "Vocals & Chill", "https://ice2.somafm.com/lush-128-mp3"),
        RadioStation("dronezone", "Drone Zone", "Atmospheric Focus", "https://ice2.somafm.com/dronezone-128-mp3")
    )
}

data class SmartLightConfig(
    val enabled: Boolean = false,
    val protocol: String = "wled", // wled | govee | hue
    val host: String = "",
    val hueApiKey: String = "",
    val brightness: Float = 0.85f,
    val bassReactivity: Float = 0.55f
)
