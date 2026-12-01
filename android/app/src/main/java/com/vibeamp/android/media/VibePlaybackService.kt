package com.vibeamp.android.media

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Log
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.PlaybackException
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
import com.vibeamp.android.data.LocalAudioTrack
import com.vibeamp.android.model.RadioStation
import com.vibeamp.android.model.SomaFmStations
import com.vibeamp.android.model.TrackInfo

/**
 * VibeAmp Built-In Lossless & SomaFM Radio Media3 Service + Android Auto Car Dock Browser
 *
 * - Plays local FLAC / WAV / MP3 / OGG / M4A files & SomaFM Live Radio cleanly in background
 * - Exposes browsable SomaFM stations directly to Android Auto / Car Head Units!
 * - Auto-recovers transient radio network drops & updates live ICY song metadata!
 */
@OptIn(UnstableApi::class)
class VibePlaybackService : MediaLibraryService() {

    companion object {
        private const val TAG = "VibePlaybackService"
        private const val ROOT_ID = "vibeamp_root"
        private const val RADIO_NODE_ID = "vibeamp_somafm"

        @Volatile
        var instance: VibePlaybackService? = null
            private set
    }

    private var player: ExoPlayer? = null
    private var mediaLibrarySession: MediaLibrarySession? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private var activeStation: RadioStation? = null
    private var reconnectAttempts = 0
    private var cachedArtUri: String = ""
    private var cachedArtBitmap: Bitmap? = null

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
                        .setTitle("VibeAmp")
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
            .setWakeMode(C.WAKE_MODE_NETWORK)
            .build()

        exo.addListener(object : Player.Listener {
            override fun onAudioSessionIdChanged(audioSessionId: Int) {
                if (audioSessionId > 0) {
                    try {
                        app?.equalizerEngine?.attachToSession(audioSessionId, "VIBEAMP DECK")
                        app?.audioCaptureEngine?.updateActiveSessionId(audioSessionId)
                    } catch (e: Exception) {
                        Log.w(TAG, "Audio session bind warning: ${e.message}")
                    }
                }
            }

            override fun onIsPlayingChanged(isPlaying: Boolean) {
                if (isPlaying) reconnectAttempts = 0
                pushLocalTrackState()
            }

            override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                pushLocalTrackState()
            }

            override fun onMediaMetadataChanged(mediaMetadata: MediaMetadata) {
                // Live SomaFM ICY stream track title updates!
                pushLocalTrackState()
            }

            override fun onPlaybackStateChanged(playbackState: Int) {
                pushLocalTrackState()
            }

            override fun onPlayerError(error: PlaybackException) {
                Log.w(TAG, "Playback error on stream: ${error.errorCodeName} - ${error.message}")
                val st = activeStation
                if (st != null && reconnectAttempts < 3) {
                    reconnectAttempts++
                    mainHandler.postDelayed({
                        if (activeStation?.id == st.id) {
                            try {
                                exo.setMediaItem(stationToMediaItem(st))
                                exo.prepare()
                                exo.play()
                            } catch (e: Exception) {
                                Log.w(TAG, "Radio reconnect failed: ${e.message}")
                            }
                        }
                    }, 1800L)
                }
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
        activeStation = station
        reconnectAttempts = 0
        try {
            exo.setMediaItem(stationToMediaItem(station))
            exo.prepare()
            exo.play()
            pushLocalTrackState()
        } catch (e: Exception) {
            Log.e(TAG, "Failed to start station ${station.name}: ${e.message}")
        }
    }

    fun playLocalLibrary(tracks: List<LocalAudioTrack>, startIndex: Int = 0, shuffle: Boolean = false) {
        val exo = player ?: return
        if (tracks.isEmpty()) return
        activeStation = null
        reconnectAttempts = 0
        val queue = if (shuffle) tracks.shuffled() else tracks
        val safeStart = if (shuffle) 0 else startIndex.coerceIn(0, queue.lastIndex)
        val items = queue.map { tr ->
            MediaItem.Builder()
                .setMediaId(tr.uriString)
                .setUri(Uri.parse(tr.uriString))
                .setMediaMetadata(
                    MediaMetadata.Builder()
                        .setTitle(tr.title)
                        .setArtist(tr.artist)
                        .setAlbumTitle(tr.album)
                        .build()
                ).build()
        }
        exo.shuffleModeEnabled = shuffle
        exo.setMediaItems(items, safeStart, 0L)
        exo.prepare()
        exo.play()
        pushLocalTrackState()
    }

    fun playLocalUris(uris: List<Pair<Uri, String>>) {
        val exo = player ?: return
        if (uris.isEmpty()) return
        activeStation = null
        reconnectAttempts = 0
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
        activeStation = null
        reconnectAttempts = 0
        player?.stop()
        player?.clearMediaItems()
        (applicationContext as? VibeAmpApp)?.mediaRepository?.clearLocalPlayer()
    }

    private fun pushLocalTrackState() {
        val exo = player ?: return
        val app = applicationContext as? VibeAmpApp ?: return
        val item = exo.currentMediaItem ?: return
        val itemMeta = item.mediaMetadata
        val liveMeta = exo.mediaMetadata
        val isRadio = item.mediaId.startsWith("somafm_")
        val dur = exo.duration.takeIf { it > 0L && it != C.TIME_UNSET } ?: 0L

        val liveTitle = liveMeta.title?.toString()?.takeIf { it.isNotBlank() }
            ?: itemMeta.title?.toString()
            ?: "VibeAmp Deck"
        val liveArtist = liveMeta.artist?.toString()?.takeIf { it.isNotBlank() }
            ?: itemMeta.artist?.toString()
            ?: activeStation?.let { "SomaFM • ${it.name}" }
            ?: "SomaFM / Local Audio"

        val artBmp = if (!isRadio) loadEmbeddedArtCached(item.mediaId) else null

        app.mediaRepository.updateFromLocalPlayer(
            TrackInfo(
                title = liveTitle,
                artist = liveArtist,
                album = itemMeta.albumTitle?.toString() ?: "Direct 10-Band EQ DSP",
                sourceAppLabel = if (isRadio) "VIBEAMP RADIO" else "LOCAL LIBRARY",
                sourcePackage = packageName,
                isPlaying = exo.isPlaying,
                positionMs = exo.currentPosition.coerceAtLeast(0L),
                durationMs = if (isRadio) 0L else dur,
                positionTimestampMs = System.currentTimeMillis(),
                playbackSpeed = 1f,
                artwork = artBmp,
                isLocalPlayer = true,
                isRadio = isRadio
            )
        )
    }

    private fun loadEmbeddedArtCached(uriString: String): Bitmap? {
        if (uriString.isBlank() || uriString.startsWith("somafm_")) return null
        if (uriString == cachedArtUri) return cachedArtBitmap
        cachedArtUri = uriString
        cachedArtBitmap = null
        val retriever = MediaMetadataRetriever()
        try {
            retriever.setDataSource(this, Uri.parse(uriString))
            val bytes = retriever.embeddedPicture
            if (bytes != null && bytes.isNotEmpty()) {
                val opts = BitmapFactory.Options().apply { inPreferredConfig = Bitmap.Config.ARGB_8888 }
                cachedArtBitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
            }
        } catch (_: Exception) {
        } finally {
            try {
                retriever.release()
            } catch (_: Exception) {
            }
        }
        return cachedArtBitmap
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
