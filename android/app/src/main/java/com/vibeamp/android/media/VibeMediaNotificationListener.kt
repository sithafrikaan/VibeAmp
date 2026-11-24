package com.vibeamp.android.media

import android.content.ComponentName
import android.content.Context
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.util.Log
import com.vibeamp.android.VibeAmpApp
import com.vibeamp.android.audio.AudioSessionBroadcastReceiver
import com.vibeamp.android.model.TrackInfo

/**
 * VibeAmp Event-Driven Android MediaSession Bridge (Zero Polling!)
 *
 * Automatically picks up real-time track metadata, high-res album art, playback timeline,
 * and transport controls from:
 * Spotify, YouTube Music, Apple Music, Tidal, Amazon Music, SoundCloud, Plexamp,
 * Poweramp, VLC, Chrome, Firefox, and Podcast apps.
 */
class VibeMediaNotificationListener : NotificationListenerService() {

    companion object {
        private const val TAG = "VibeMediaListener"

        private val PRIORITY_MUSIC_PACKAGES = setOf(
            "com.spotify.music",
            "com.google.android.apps.youtube.music",
            "com.apple.android.music",
            "com.aspiro.tidal",
            "com.amazon.mp3",
            "com.soundcloud.android",
            "tv.plex.labs.plexamp",
            "com.maxmpz.audioplayer",
            "org.videolan.vlc",
            "au.com.shiftyjelly.pocketcasts",
            "com.bambuna.podcastaddict",
            "com.deezer.android.app",
            "com.qobuz.music",
            "com.android.chrome",
            "org.mozilla.firefox",
            "com.google.android.youtube"
        )

        fun isNotificationAccessEnabled(context: Context): Boolean {
            val flat = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners")
                ?: return false
            return flat.contains(context.packageName)
        }
    }

    private var mediaSessionManager: MediaSessionManager? = null
    private var activeController: MediaController? = null

    private val sessionsChangedListener = MediaSessionManager.OnActiveSessionsChangedListener { controllers ->
        bindBestController(controllers.orEmpty())
    }

    private val controllerCallback = object : MediaController.Callback() {
        override fun onMetadataChanged(metadata: MediaMetadata?) {
            pushControllerState(activeController)
        }

        override fun onPlaybackStateChanged(state: PlaybackState?) {
            pushControllerState(activeController)
        }

        override fun onSessionDestroyed() {
            refreshSessions()
        }
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        try {
            val mgr = getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
            mediaSessionManager = mgr
            val cn = ComponentName(this, VibeMediaNotificationListener::class.java)
            mgr.addOnActiveSessionsChangedListener(sessionsChangedListener, cn)
            bindBestController(mgr.getActiveSessions(cn))
            Log.i(TAG, "MediaSession listener connected successfully")
        } catch (e: Exception) {
            Log.w(TAG, "Failed to attach MediaSessionManager: ${e.message}")
        }
    }

    override fun onListenerDisconnected() {
        detachCurrentController()
        try {
            mediaSessionManager?.removeOnActiveSessionsChangedListener(sessionsChangedListener)
        } catch (_: Exception) {
        }
        super.onListenerDisconnected()
    }

    private fun refreshSessions() {
        try {
            val mgr = mediaSessionManager ?: return
            val cn = ComponentName(this, VibeMediaNotificationListener::class.java)
            bindBestController(mgr.getActiveSessions(cn))
        } catch (_: Exception) {
        }
    }

    private fun bindBestController(controllers: List<MediaController>) {
        val app = applicationContext as? VibeAmpApp ?: return
        val filter = app.mediaRepository.preferredAppFilter.value

        val external = controllers.filter { it.packageName != packageName }
        if (external.isEmpty()) {
            detachCurrentController()
            return
        }

        val best = external.firstOrNull { ctrl ->
            filter.isNotBlank() && ctrl.packageName.lowercase().contains(filter) && isPlaying(ctrl)
        } ?: external.firstOrNull { ctrl ->
            filter.isNotBlank() && ctrl.packageName.lowercase().contains(filter)
        } ?: external.firstOrNull { ctrl ->
            isPlaying(ctrl) && isMusicPackage(ctrl.packageName)
        } ?: external.firstOrNull { ctrl ->
            isPlaying(ctrl)
        } ?: external.firstOrNull { ctrl ->
            isMusicPackage(ctrl.packageName)
        } ?: external.first()

        if (activeController?.sessionToken != best.sessionToken) {
            detachCurrentController()
            activeController = best
            try {
                best.registerCallback(controllerCallback)
            } catch (_: Exception) {
            }
        }
        pushControllerState(best)
    }

    private fun isPlaying(ctrl: MediaController): Boolean {
        return ctrl.playbackState?.state == PlaybackState.STATE_PLAYING
    }

    private fun isMusicPackage(pkg: String): Boolean {
        val p = pkg.lowercase()
        return p in PRIORITY_MUSIC_PACKAGES ||
            "music" in p || "spotify" in p || "tidal" in p || "plexamp" in p || "podcast" in p
    }

    private fun detachCurrentController() {
        try {
            activeController?.unregisterCallback(controllerCallback)
        } catch (_: Exception) {
        }
        activeController = null
    }

    private fun pushControllerState(ctrl: MediaController?) {
        val app = applicationContext as? VibeAmpApp ?: return
        if (ctrl == null) return

        val meta = ctrl.metadata ?: return
        val pb = ctrl.playbackState
        val title = meta.getString(MediaMetadata.METADATA_KEY_TITLE)
            ?: meta.getString(MediaMetadata.METADATA_KEY_DISPLAY_TITLE)
            ?: return
        val artist = meta.getString(MediaMetadata.METADATA_KEY_ARTIST)
            ?: meta.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST)
            ?: AudioSessionBroadcastReceiver.friendlyAppLabel(ctrl.packageName)
        val album = meta.getString(MediaMetadata.METADATA_KEY_ALBUM)
            ?: AudioSessionBroadcastReceiver.friendlyAppLabel(ctrl.packageName)
        val duration = meta.getLong(MediaMetadata.METADATA_KEY_DURATION).coerceAtLeast(0L)
        val art = meta.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART)
            ?: meta.getBitmap(MediaMetadata.METADATA_KEY_ART)
            ?: meta.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON)

        val playing = pb?.state == PlaybackState.STATE_PLAYING
        val pos = pb?.position?.coerceAtLeast(0L) ?: 0L
        val speed = pb?.playbackSpeed?.takeIf { it > 0f } ?: 1f

        val info = TrackInfo(
            title = title.trim(),
            artist = artist.trim(),
            album = album.trim(),
            sourceAppLabel = AudioSessionBroadcastReceiver.friendlyAppLabel(ctrl.packageName),
            sourcePackage = ctrl.packageName,
            isPlaying = playing,
            positionMs = pos,
            durationMs = duration,
            positionTimestampMs = System.currentTimeMillis(),
            playbackSpeed = speed,
            artwork = art,
            isLocalPlayer = false,
            isRadio = duration <= 0L
        )
        app.mediaRepository.updateFromExternalSession(ctrl, info)
    }
}
