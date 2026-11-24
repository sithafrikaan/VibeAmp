package com.vibeamp.android.media

import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.session.LibraryResult
import androidx.media3.session.MediaLibraryService
import androidx.media3.session.MediaSession
import com.google.common.collect.ImmutableList
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import com.vibeamp.android.VibeAmpApp
import com.vibeamp.android.model.RadioStation
import com.vibeamp.android.model.SomaFmStations
import com.vibeamp.android.model.TrackInfo

/**
 * VibeAmp Built-In Lossless & SomaFM Radio Media3 Service + Android Auto Car Dock Browser
 *
 * - Plays local FLAC / WAV / MP3 / OGG / M4A files & SomaFM Live Radio cleanly in background
 * - Exposes browsable SomaFM stations directly to Android Auto / Car Head Units!
 * - Routes ExoPlayer's audioSessionId straight into SystemEqualizerEngine (10-Band EQ)
 *   and AudioCaptureEngine (120Hz Visualizer)!
 */
@OptIn(UnstableApi::class)
class VibePlaybackService : MediaLibraryService() {

    companion object {
        private const val ROOT_ID = "vibeamp_root"
        private const val RADIO_NODE_ID = "vibeamp_somafm"

        @Volatile
        var instance: VibePlaybackService? = null
            private set
    }

    private var player: ExoPlayer? = null
    private var mediaLibrarySession: MediaLibrarySession? = null

    private val libraryCallback = object : MediaLibrarySession.Callback {
        override fun onGetLibraryRoot(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            params: LibraryParams?
        ): ListenableFuture<LibraryResult<MediaItem>> {
            val root = MediaItem.Builder()
                .setMediaId(ROOT_ID)
                .setMediaMetadata(
                    MediaMetadata.Builder()
                        .setTitle("VibeAmp NEON")
                        .setIsBrowsable(true)
                        .setIsPlayable(false)
                        .build()
                ).build()
            return Futures.immediateFuture(LibraryResult.ofItem(root, params))
        }

        override fun onGetChildren(
            session: MediaLibrarySession,
            browser: MediaSession.ControllerInfo,
            parentId: String,
            page: Int,
            pageSize: Int,
            params: LibraryParams?
        ): ListenableFuture<LibraryResult<ImmutableList<MediaItem>>> {
            val items = when (parentId) {
                ROOT_ID -> listOf(
                    MediaItem.Builder()
                        .setMediaId(RADIO_NODE_ID)
                        .setMediaMetadata(
                            MediaMetadata.Builder()
                                .setTitle("SomaFM Live Radio")
                                .setIsBrowsable(true)
                                .setIsPlayable(false)
                                .build()
                        ).build()
                )
                RADIO_NODE_ID -> SomaFmStations.ALL.map { stationToMediaItem(it) }
                else -> emptyList()
            }
            return Futures.immediateFuture(LibraryResult.ofItemList(ImmutableList.copyOf(items), params))
        }
    }

    override fun onCreate() {
        super.onCreate()
        instance = this
        val app = applicationContext as? VibeAmpApp

        val attrs = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build()

        val exo = ExoPlayer.Builder(this)
            .setAudioAttributes(attrs, true)
            .setHandleAudioBecomingNoisy(true)
            .build()

        exo.addListener(object : Player.Listener {
            override fun onAudioSessionIdChanged(audioSessionId: Int) {
                if (audioSessionId > 0) {
                    app?.equalizerEngine?.attachToSession(audioSessionId, "VIBEAMP DECK")
                    app?.audioCaptureEngine?.updateActiveSessionId(audioSessionId)
                }
            }

            override fun onIsPlayingChanged(isPlaying: Boolean) {
                pushLocalTrackState()
            }

            override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                pushLocalTrackState()
            }

            override fun onPlaybackStateChanged(playbackState: Int) {
                pushLocalTrackState()
            }
        })

        player = exo
        mediaLibrarySession = MediaLibrarySession.Builder(this, exo, libraryCallback).build()

        app?.mediaRepository?.onLocalTransport = { action ->
            when (action) {
                "toggle" -> if (exo.isPlaying) exo.pause() else exo.play()
                "next" -> if (exo.hasNextMediaItem()) exo.seekToNextMediaItem()
                "previous" -> if (exo.currentPosition > 3500L) exo.seekTo(0L) else if (exo.hasPreviousMediaItem()) exo.seekToPreviousMediaItem()
            }
            pushLocalTrackState()
        }
        app?.mediaRepository?.onLocalSeek = { posMs ->
            exo.seekTo(posMs)
            pushLocalTrackState()
        }
    }

    fun playStation(station: RadioStation) {
        val exo = player ?: return
        exo.setMediaItem(stationToMediaItem(station))
        exo.prepare()
        exo.play()
        pushLocalTrackState()
    }

    fun playLocalUris(uris: List<Pair<Uri, String>>) {
        val exo = player ?: return
        if (uris.isEmpty()) return
        val items = uris.map { (uri, displayName) ->
            val clean = displayName.substringBeforeLast('.').trim()
            val parts = clean.split(" - ", " – ")
            val artist = if (parts.size >= 2) parts[0].trim() else "Local Lossless Deck"
            val title = if (parts.size >= 2) parts.drop(1).joinToString(" - ").trim() else clean
            MediaItem.Builder()
                .setMediaId(uri.toString())
                .setUri(uri)
                .setMediaMetadata(
                    MediaMetadata.Builder()
                        .setTitle(title)
                        .setArtist(artist)
                        .setAlbumTitle("VibeAmp Local Lossless")
                        .build()
                ).build()
        }
        exo.setMediaItems(items, true)
        exo.prepare()
        exo.play()
        pushLocalTrackState()
    }

    fun stopLocalPlayback() {
        player?.stop()
        player?.clearMediaItems()
        (applicationContext as? VibeAmpApp)?.mediaRepository?.clearLocalPlayer()
    }

    private fun pushLocalTrackState() {
        val exo = player ?: return
        val app = applicationContext as? VibeAmpApp ?: return
        val item = exo.currentMediaItem ?: return
        val meta = item.mediaMetadata
        val isRadio = item.mediaId.startsWith("somafm_")
        val dur = exo.duration.takeIf { it > 0L && it != C.TIME_UNSET } ?: 0L

        app.mediaRepository.updateFromLocalPlayer(
            TrackInfo(
                title = meta.title?.toString() ?: "VibeAmp Deck",
                artist = meta.artist?.toString() ?: "SomaFM / Local Audio",
                album = meta.albumTitle?.toString() ?: "Direct 10-Band EQ DSP",
                sourceAppLabel = if (isRadio) "VIBEAMP RADIO" else "VIBEAMP DECK",
                sourcePackage = packageName,
                isPlaying = exo.isPlaying,
                positionMs = exo.currentPosition.coerceAtLeast(0L),
                durationMs = if (isRadio) 0L else dur,
                positionTimestampMs = System.currentTimeMillis(),
                playbackSpeed = 1f,
                artwork = null,
                isLocalPlayer = true,
                isRadio = isRadio
            )
        )
    }

    private fun stationToMediaItem(st: RadioStation): MediaItem {
        return MediaItem.Builder()
            .setMediaId("somafm_${st.id}")
            .setUri(st.streamUrl)
            .setMediaMetadata(
                MediaMetadata.Builder()
                    .setTitle(st.name)
                    .setArtist("SomaFM • ${st.genre}")
                    .setAlbumTitle("SomaFM Live Radio")
                    .setIsBrowsable(false)
                    .setIsPlayable(true)
                    .build()
            ).build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaLibrarySession? {
        return mediaLibrarySession
    }

    override fun onDestroy() {
        instance = null
        mediaLibrarySession?.release()
        mediaLibrarySession = null
        player?.release()
        player = null
        super.onDestroy()
    }
}
