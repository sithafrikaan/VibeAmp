package com.vibeamp.android.data

import com.vibeamp.android.model.LyricLine
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/**
 * LRCLIB Synced Karaoke Lyrics Engine (True [mm:ss.xx] Timestamps + LRU Cache)
 */
class LyricsRepository {

    private val cache = object : LinkedHashMap<String, List<LyricLine>>(32, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, List<LyricLine>>?): Boolean = size > 48
    }

    private val timeRegex = Regex("""^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?](.*)$""")

    suspend fun fetchLyrics(artist: String, title: String, album: String = ""): List<LyricLine> {
        val cleanArtist = artist.trim()
        val cleanTitle = title.replace(Regex("""\s*[\(\[](feat|ft|remastered|version|lossless).*?[\)\]]""", RegexOption.IGNORE_CASE), "").trim()
        if (cleanArtist.isBlank() || cleanTitle.isBlank()) return emptyList()

        val key = "${cleanArtist.lowercase()}|${cleanTitle.lowercase()}"
        synchronized(cache) {
            cache[key]?.let { return it }
        }

        val fetched = withContext(Dispatchers.IO) {
            try {
                val encA = URLEncoder.encode(cleanArtist, "UTF-8")
                val encT = URLEncoder.encode(cleanTitle, "UTF-8")
                val albumParam = if (album.isNotBlank()) "&album_name=${URLEncoder.encode(album.trim(), "UTF-8")}" else ""
                val url = URL("https://lrclib.net/api/get?artist_name=$encA&track_name=$encT$albumParam")
                val conn = (url.openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 5000
                    readTimeout = 5000
                    setRequestProperty("User-Agent", "VibeAmpAndroid/3.0")
                }
                if (conn.responseCode == 200) {
                    val body = conn.inputStream.bufferedReader().use { it.readText() }
                    val json = JSONObject(body)
                    val synced = json.optString("syncedLyrics", "")
                    val plain = json.optString("plainLyrics", "")
                    val raw = synced.ifBlank { plain }
                    if (raw.isNotBlank()) parseLrc(raw) else emptyList()
                } else {
                    emptyList()
                }
            } catch (_: Exception) {
                emptyList()
            }
        }

        synchronized(cache) {
            cache[key] = fetched
        }
        return fetched
    }

    private fun parseLrc(raw: String): List<LyricLine> {
        val out = ArrayList<LyricLine>()
        for (line in raw.lineSequence()) {
            val trimmed = line.trim()
            if (trimmed.isEmpty() || trimmed.startsWith("[ti:", true) || trimmed.startsWith("[ar:", true) || trimmed.startsWith("[al:", true)) {
                continue
            }
            val match = timeRegex.matchEntire(trimmed)
            if (match != null) {
                val min = match.groupValues[1].toLongOrNull() ?: 0L
                val sec = match.groupValues[2].toLongOrNull() ?: 0L
                val msStr = match.groupValues[3].padEnd(3, '0').take(3)
                val ms = msStr.toLongOrNull() ?: 0L
                val text = match.groupValues[4].trim()
                if (text.isNotEmpty()) {
                    out.add(LyricLine(timeMs = (min * 60_000L) + (sec * 1_000L) + ms, text = text))
                }
            } else {
                out.add(LyricLine(timeMs = null, text = trimmed))
            }
        }
        return out
    }
}
