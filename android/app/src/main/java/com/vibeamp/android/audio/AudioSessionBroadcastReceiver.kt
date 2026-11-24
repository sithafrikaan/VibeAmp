package com.vibeamp.android.audio

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.audiofx.AudioEffect
import com.vibeamp.android.VibeAmpApp

/**
 * Listens for Android audio effect session broadcasts emitted by Spotify, YouTube Music,
 * Apple Music, Tidal, Plexamp, Poweramp, VLC, etc., so VibeAmp's 10-Band DynamicsProcessing EQ
 * and Visualizer(0) attach directly to the active player stream!
 */
class AudioSessionBroadcastReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val app = context.applicationContext as? VibeAmpApp ?: return
        val sessionId = intent.getIntExtra(AudioEffect.EXTRA_AUDIO_SESSION, 0)
        val pkg = intent.getStringExtra(AudioEffect.EXTRA_PACKAGE_NAME).orEmpty()
        if (sessionId <= 0) return

        val friendly = friendlyAppLabel(pkg)
        when (intent.action) {
            AudioEffect.ACTION_OPEN_AUDIO_EFFECT_CONTROL_SESSION -> {
                app.equalizerEngine.attachToSession(sessionId, friendly)
                app.audioCaptureEngine.updateActiveSessionId(sessionId)
            }
            AudioEffect.ACTION_CLOSE_AUDIO_EFFECT_CONTROL_SESSION -> {
                if (app.equalizerEngine.eqState.value.attachedSessionId == sessionId) {
                    app.equalizerEngine.attachToSession(0, "Global Output Mix")
                    app.audioCaptureEngine.updateActiveSessionId(0)
                }
            }
        }
    }

    companion object {
        fun friendlyAppLabel(pkg: String): String {
            val p = pkg.lowercase()
            return when {
                "spotify" in p -> "SPOTIFY"
                "youtube.music" in p -> "YOUTUBE MUSIC"
                "youtube" in p -> "YOUTUBE"
                "apple" in p -> "APPLE MUSIC"
                "tidal" in p -> "TIDAL"
                "amazon.mp3" in p || "amazon.music" in p -> "AMAZON MUSIC"
                "soundcloud" in p -> "SOUNDCLOUD"
                "plexamp" in p -> "PLEXAMP"
                "poweramp" in p || "maxmpz" in p -> "POWERAMP"
                "vlc" in p -> "VLC"
                "chrome" in p -> "CHROME"
                "firefox" in p -> "FIREFOX"
                "pocketcasts" in p || "podcast" in p -> "PODCASTS"
                "vibeamp" in p -> "VIBEAMP DECK"
                pkg.isNotBlank() -> pkg.substringAfterLast('.').uppercase().take(14)
                else -> "SYSTEM AUDIO"
            }
        }
    }
}
