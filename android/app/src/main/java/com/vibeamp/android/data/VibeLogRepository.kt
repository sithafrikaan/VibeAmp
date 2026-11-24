package com.vibeamp.android.data

import android.content.Context
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONObject
import java.io.File
import java.time.LocalDate

data class VibeLogSnapshot(
    val sessionSeconds: Long = 0L,
    val totalSeconds: Long = 0L,
    val tracksLogged: Int = 0,
    val avgBpm: Int = 120,
    val chillTicks: Int = 0,
    val grooveTicks: Int = 0,
    val energyTicks: Int = 0,
    val peakTicks: Int = 0,
    val topTracks: List<Pair<String, Long>> = emptyList(),
    val topVisualizers: List<Pair<String, Long>> = emptyList(),
    val daily14Heatmap: List<Pair<String, Long>> = emptyList()
)

/**
 * Local-First Offline Vibe Log & Audio DNA 2.0 Repository
 */
class VibeLogRepository(context: Context) {

    private val file = File(context.filesDir, "vibeamp_log_v3.json")
    private val trackDurations = LinkedHashMap<String, Long>()
    private val vizDurations = LinkedHashMap<String, Long>()
    private val dailyDurations = LinkedHashMap<String, Long>()
    private var totalSeconds = 0L
    private var sessionSeconds = 0L
    private var bpmSum = 0L
    private var bpmCount = 0L
    private var chillTicks = 0
    private var grooveTicks = 0
    private var energyTicks = 0
    private var peakTicks = 0
    private var ticksSinceSave = 0

    private val _snapshot = MutableStateFlow(VibeLogSnapshot())
    val snapshot: StateFlow<VibeLogSnapshot> = _snapshot.asStateFlow()

    init {
        load()
        publish()
    }

    @Synchronized
    fun recordSecond(title: String, artist: String, bpm: Int, visualizerName: String) {
        sessionSeconds++
        totalSeconds++

        if (bpm in 50..210) {
            bpmSum += bpm
            bpmCount++
            when {
                bpm < 100 -> chillTicks++
                bpm < 120 -> grooveTicks++
                bpm < 135 -> energyTicks++
                else -> peakTicks++
            }
        }

        if (title.isNotBlank() && !title.startsWith("Waiting for audio")) {
            val key = "$title • $artist"
            trackDurations[key] = (trackDurations[key] ?: 0L) + 1L
        }

        vizDurations[visualizerName] = (vizDurations[visualizerName] ?: 0L) + 1L

        val today = LocalDate.now().toString()
        dailyDurations[today] = (dailyDurations[today] ?: 0L) + 1L

        ticksSinceSave++
        if (ticksSinceSave >= 10) {
            ticksSinceSave = 0
            save()
        }
        publish()
    }

    private fun publish() {
        val avg = if (bpmCount > 0) (bpmSum / bpmCount).toInt() else 120
        val topT = trackDurations.entries.sortedByDescending { it.value }.take(5).map { it.key to it.value }
        val topV = vizDurations.entries.sortedByDescending { it.value }.take(4).map { it.key to it.value }
        val today = LocalDate.now()
        val heat = (13 downTo 0).map { offset ->
            val d = today.minusDays(offset.toLong())
            d.dayOfWeek.name.take(2) to (dailyDurations[d.toString()] ?: 0L)
        }
        _snapshot.value = VibeLogSnapshot(
            sessionSeconds = sessionSeconds,
            totalSeconds = totalSeconds,
            tracksLogged = trackDurations.size,
            avgBpm = avg,
            chillTicks = chillTicks,
            grooveTicks = grooveTicks,
            energyTicks = energyTicks,
            peakTicks = peakTicks,
            topTracks = topT,
            topVisualizers = topV,
            daily14Heatmap = heat
        )
    }

    private fun save() {
        try {
            val root = JSONObject().apply {
                put("totalSeconds", totalSeconds)
                put("chill", chillTicks)
                put("groove", grooveTicks)
                put("energy", energyTicks)
                put("peak", peakTicks)
                put("tracks", JSONObject(trackDurations as Map<*, *>))
                put("viz", JSONObject(vizDurations as Map<*, *>))
                put("daily", JSONObject(dailyDurations as Map<*, *>))
            }
            file.writeText(root.toString())
        } catch (_: Exception) {
        }
    }

    private fun load() {
        try {
            if (!file.exists()) return
            val root = JSONObject(file.readText())
            totalSeconds = root.optLong("totalSeconds", 0L)
            chillTicks = root.optInt("chill", 0)
            grooveTicks = root.optInt("groove", 0)
            energyTicks = root.optInt("energy", 0)
            peakTicks = root.optInt("peak", 0)
            root.optJSONObject("tracks")?.let { obj ->
                obj.keys().forEach { k -> trackDurations[k] = obj.optLong(k, 0L) }
            }
            root.optJSONObject("viz")?.let { obj ->
                obj.keys().forEach { k -> vizDurations[k] = obj.optLong(k, 0L) }
            }
            root.optJSONObject("daily")?.let { obj ->
                obj.keys().forEach { k -> dailyDurations[k] = obj.optLong(k, 0L) }
            }
        } catch (_: Exception) {
        }
    }
}
