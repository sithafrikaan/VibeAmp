package com.vibeamp.android.data

import com.vibeamp.android.model.LyricLine
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/**
 * LRCLIB Synced Karaoke Lyrics Engine
 * 1. Fast exact lookup without strict album mismatch
 * 2. Automatic fuzzy search fallback (/api/search) prioritizing synced [mm:ss.xx] LRC lines!
 */
class LyricsRepository {

    private val cache = object : LinkedHashMap<String, List<LyricLine>>(32, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, List<LyricLine>>?): Boolean = size > 64
    }

    private val timeRegex = Regex("""^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?](.*)$""")

    suspend fun fetchLyrics(artist: String, title: String, album: String = ""): List<LyricLine> {
        val cleanArtist = artist.split(",", "&", "feat.", "ft.", ignoreCase = true).first().trim()
        val cleanTitle = title
            .replace(Regex("""\s*[\(\[](feat|ft|remastered|version|lossless|explicit|deluxe|radio edit).*?[\)\]]""", RegexOption.IGNORE_CASE), "")
            .trim()
        if (cleanArtist.isBlank() || cleanTitle.isBlank()) return emptyList()

        val key = "${cleanArtist.lowercase()}|${cleanTitle.lowercase()}"
        synchronized(cache) {
            cache[key]?.let { if (it.isNotEmpty()) return it }
        }

        val fetched = withContext(Dispatchers.IO) {
            // Attempt 1: Exact artist + track without strict album mismatch
            val exact = queryGetEndpoint(cleanArtist, cleanTitle)
            if (exact.isNotEmpty()) return@withContext exact

            // Attempt 2: Fuzzy LRCLIB search (handles Deluxe albums, collaborations, punctuation)
            querySearchEndpoint("$cleanArtist $cleanTitle")
        }

        if (fetched.isNotEmpty()) {
            synchronized(cache) { cache[key] = fetched }
        }
        return fetched
    }

    private fun queryGetEndpoint(artist: String, title: String): List<LyricLine> {
        return try {
            val encA = URLEncoder.encode(artist, "UTF-8")
            val encT = URLEncoder.encode(title, "UTF-8")
            val body = httpGet("https://lrclib.net/api/get?artist_name=$encA&track_name=$encT") ?: return emptyList()
            val json = JSONObject(body)
            val raw = json.optString("syncedLyrics", "").ifBlank { json.optString("plainLyrics", "") }
            if (raw.isNotBlank()) parseLrc(raw) else emptyList()
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun querySearchEndpoint(query: String): List<LyricLine> {
        return try {
            val encQ = URLEncoder.encode(query, "UTF-8")
            val body = httpGet("https://lrclib.net/api/search?q=$encQ") ?: return emptyList()
            val arr = JSONArray(body)
            var fallbackPlain = ""
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val synced = obj.optString("syncedLyrics", "")
                if (synced.isNotBlank()) return parseLrc(synced)
                if (fallbackPlain.isBlank()) fallbackPlain = obj.optString("plainLyrics", "")
            }
            if (fallbackPlain.isNotBlank()) parseLrc(fallbackPlain) else emptyList()
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun httpGet(urlStr: String): String? {
        var conn: HttpURLConnection? = null
        return try {
            conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 6000
                readTimeout = 6000
                setRequestProperty("User-Agent", "VibeAmp/3.0 (Android)")
            }
            if (conn.responseCode == 200) {
                conn.inputStream.bufferedReader().use { it.readText() }
            } else {
                null
            }
        } catch (_: Exception) {
            null
        } finally {
            conn?.disconnect()
        }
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
