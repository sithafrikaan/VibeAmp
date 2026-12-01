package com.vibeamp.android.data

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable

data class DetectedMusicApp(
    val packageName: String,
    val displayName: String,
    val category: String,
    val icon: Bitmap?
)

/**
 * Play-Store Compliant Installed Music App Scanner
 * Uses Android 11+ explicit <queries> manifest declarations (ZERO QUERY_ALL_PACKAGES!)
 * to detect which streaming & audio apps are installed on the user's phone for zero-fiddle onboarding.
 */
object InstalledMusicScanner {

    private data class KnownApp(val pkg: String, val fallbackName: String, val category: String)

    private val KNOWN_MUSIC_APPS = listOf(
        KnownApp("com.spotify.music", "Spotify", "Streaming"),
        KnownApp("com.google.android.apps.youtube.music", "YouTube Music", "Streaming"),
        KnownApp("com.apple.android.music", "Apple Music", "Streaming"),
        KnownApp("com.aspiro.tidal", "TIDAL", "Hi-Res"),
        KnownApp("com.qobuz.music", "Qobuz", "Hi-Res"),
        KnownApp("com.amazon.mp3", "Amazon Music", "Streaming"),
        KnownApp("com.soundcloud.android", "SoundCloud", "Streaming"),
        KnownApp("com.deezer.android.app", "Deezer", "Streaming"),
        KnownApp("com.pandora.android", "Pandora", "Streaming"),
        KnownApp("com.bandcamp.android", "Bandcamp", "Indie"),
        KnownApp("tv.plex.labs.plexamp", "Plexamp", "Hi-Res"),
        KnownApp("com.maxmpz.audioplayer", "Poweramp", "Player"),
        KnownApp("org.videolan.vlc", "VLC", "Player"),
        KnownApp("com.sec.android.app.music", "Samsung Music", "Player"),
        KnownApp("com.foobar2000.foobar2000", "foobar2000", "Player"),
        KnownApp("com.neutroncode.mp", "Neutron", "Hi-Res"),
        KnownApp("com.hiby.music", "HiBy Music", "Hi-Res"),
        KnownApp("com.extreamsd.usbaudioplayerpro", "USB Audio Player", "Hi-Res"),
        KnownApp("au.com.shiftyjelly.pocketcasts", "Pocket Casts", "Podcasts"),
        KnownApp("com.bambuna.podcastaddict", "Podcast Addict", "Podcasts")
    )

    fun scanInstalledApps(context: Context): List<DetectedMusicApp> {
        val pm = context.packageManager
        val found = ArrayList<DetectedMusicApp>()
        for (item in KNOWN_MUSIC_APPS) {
            try {
                val appInfo = pm.getApplicationInfo(item.pkg, PackageManager.ApplicationInfoFlags.of(0))
                val label = pm.getApplicationLabel(appInfo)?.toString()?.takeIf { it.isNotBlank() } ?: item.fallbackName
                val iconBmp = try {
                    drawableToBitmap(pm.getApplicationIcon(appInfo), 96)
                } catch (_: Exception) {
                    null
                }
                found.add(
                    DetectedMusicApp(
                        packageName = item.pkg,
                        displayName = label,
                        category = item.category,
                        icon = iconBmp
                    )
                )
            } catch (_: PackageManager.NameNotFoundException) {
                // Not installed — skip cleanly
            } catch (_: Exception) {
            }
        }
        return found
    }

    fun launchApp(context: Context, packageName: String): Boolean {
        return try {
            val intent = context.packageManager.getLaunchIntentForPackage(packageName) ?: return false
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun drawableToBitmap(drawable: Drawable, sizePx: Int): Bitmap {
        if (drawable is BitmapDrawable && drawable.bitmap != null) {
            return Bitmap.createScaledBitmap(drawable.bitmap, sizePx, sizePx, true)
        }
        val bmp = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bmp)
        drawable.setBounds(0, 0, sizePx, sizePx)
        drawable.draw(canvas)
        return bmp
    }
}
