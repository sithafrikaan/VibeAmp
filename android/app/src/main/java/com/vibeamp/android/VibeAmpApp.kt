package com.vibeamp.android

import android.app.Application
import com.vibeamp.android.audio.AudioCaptureEngine
import com.vibeamp.android.audio.SystemEqualizerEngine
import com.vibeamp.android.data.LocalMusicLibraryRepository
import com.vibeamp.android.data.LyricsRepository
import com.vibeamp.android.data.SmartLightsBridge
import com.vibeamp.android.data.VibeLogRepository
import com.vibeamp.android.media.MediaStateRepository
import com.vibeamp.android.widget.VibeGlanceWidget
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch

/**
 * VibeAmp Android Native Application Root
 * Shares a single lightweight audio capture, system 10-band EQ, MediaSession repository,
 * and Vibe Log across the Main Activity, Live Wallpaper, Charging DreamService, and Glance Widget!
 */
class VibeAmpApp : Application() {

    private val appScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    lateinit var audioCaptureEngine: AudioCaptureEngine
        private set
    lateinit var equalizerEngine: SystemEqualizerEngine
        private set
    lateinit var mediaRepository: MediaStateRepository
        private set
    lateinit var lyricsRepository: LyricsRepository
        private set
    lateinit var vibeLogRepository: VibeLogRepository
        private set
    lateinit var smartLightsBridge: SmartLightsBridge
        private set
    lateinit var localMusicLibrary: LocalMusicLibraryRepository
        private set

    override fun onCreate() {
        super.onCreate()
        audioCaptureEngine = AudioCaptureEngine(this)
        equalizerEngine = SystemEqualizerEngine()
        mediaRepository = MediaStateRepository(this)
        lyricsRepository = LyricsRepository()
        vibeLogRepository = VibeLogRepository(this)
        smartLightsBridge = SmartLightsBridge()
        localMusicLibrary = LocalMusicLibraryRepository(this)

        // Bind Glance Home Screen Widget live updates whenever TrackInfo changes
        mediaRepository.onWidgetRefreshNeeded = {
            appScope.launch {
                try {
                    VibeGlanceWidget.refreshAll(this@VibeAmpApp)
                } catch (_: Exception) {
                }
            }
        }
    }
}
