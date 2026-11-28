package com.vibeamp.android.audio

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import android.media.audiofx.Visualizer
import android.os.SystemClock
import android.util.Log
import androidx.core.content.ContextCompat
import com.vibeamp.android.model.AudioCaptureSource
import com.vibeamp.android.model.AudioFrame
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * VibeAmp Native Audio Capture & Real-Time Spectral Analysis Engine
 *
 * - Primary Mode (SYSTEM_MIX): Attaches android.media.audiofx.Visualizer to active player session
 *   or global output mix (session 0) -> transparently captures Spotify, YouTube Music, Apple Music,
 *   Tidal, Plexamp, SoundCloud, VLC, Chrome, Podcasts with ZERO screen-recording popup!
 * - Secondary Mode (AMBIENT_MIC): Captures live room audio via AudioRecord (for vinyl/speakers).
 * - Demo Mode (DEMO_SYNTH): Organic harmonic envelope when silent or permission not yet granted.
 * - Zero-jitter monotonic flowTime + damped Bass/Mid/Treble + real-time BPM beat onset detector.
 */
class AudioCaptureEngine(private val context: Context) {

    companion object {
        private const val TAG = "VibeAudioCapture"
        private const val NUM_BANDS = 24
        private const val WAVE_POINTS = 128
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    private val _audioFrame = MutableStateFlow(AudioFrame())
    val audioFrame: StateFlow<AudioFrame> = _audioFrame.asStateFlow()

    private val _captureSource = MutableStateFlow(AudioCaptureSource.SYSTEM_MIX)
    val captureSource: StateFlow<AudioCaptureSource> = _captureSource.asStateFlow()

    @Volatile
    var inputGain: Float = 1.0f

    @Volatile
    private var activeSessionId: Int = 0

    @Volatile
    private var isRunning = false

    private val vizLock = Any()
    private val activeClients = mutableSetOf<String>()
    private var visualizer: Visualizer? = null
    private var boundSessionId: Int = -1
    private var audioRecord: AudioRecord? = null
    private var pumpJob: Job? = null

    // Reusable analysis buffers (zero per-frame GC churn!)
    private val rawFft = ByteArray(1024)
    private val rawWave = ByteArray(1024)
    private val mags = FloatArray(256)
    private val smoothedBands = FloatArray(NUM_BANDS)
    private val waveOut = FloatArray(WAVE_POINTS)
    private val micBuffer = ShortArray(1024)

    // Smoothed envelopes & monotonic flowTime
    private var smoothBass = 0f
    private var smoothMid = 0f
    private var smoothTreble = 0f
    private var peakLeft = 0f
    private var peakRight = 0f
    private var peakLeftVel = 0f
    private var peakRightVel = 0f
    private var flowTime = 0f
    private var lastTickMs = SystemClock.elapsedRealtime()

    // BPM onset tracker (circular energy buffer)
    private val energyHistory = FloatArray(75)
    private var historyIdx = 0
    private var historySum = 0f
    private var historyCount = 0
    private var lastBeatMs = 0L
    private var currentBpm = 120

    // Precomputed logarithmic band edges for 512 FFT magnitudes
    private val bandStart = IntArray(NUM_BANDS)
    private val bandEnd = IntArray(NUM_BANDS)

    init {
        val maxBin = 256
        for (i in 0 until NUM_BANDS) {
            val s = maxBin.toDouble().pow(i.toDouble() / NUM_BANDS).toInt().coerceIn(1, maxBin - 1)
            val e = maxBin.toDouble().pow((i + 1).toDouble() / NUM_BANDS).toInt().coerceIn(s + 1, maxBin)
            bandStart[i] = s
            bandEnd[i] = e
        }
    }

    fun hasRecordPermission(): Boolean {
        return ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED
    }

    fun setSource(source: AudioCaptureSource) {
        if (_captureSource.value == source && isRunning) return
        _captureSource.value = source
        if (isRunning) {
            stop()
            start()
        }
    }

    fun updateActiveSessionId(sessionId: Int) {
        if (sessionId == activeSessionId) return
        activeSessionId = sessionId
        // If Visualizer is already bound to session 0 (global AudioFlinger mix), it ALREADY captures
        // every app + SomaFM Radio without tearing down or risking a JNI race!
        if (isRunning && _captureSource.value == AudioCaptureSource.SYSTEM_MIX && boundSessionId != 0) {
            rebindVisualizer()
        }
    }

    fun acquire(clientTag: String) {
        val shouldStart = synchronized(activeClients) {
            activeClients.add(clientTag)
            !isRunning
        }
        if (shouldStart) start()
    }

    fun release(clientTag: String) {
        val shouldStop = synchronized(activeClients) {
            activeClients.remove(clientTag)
            activeClients.isEmpty()
        }
        if (shouldStop) stop()
    }

    fun start() {
        if (isRunning) return
        isRunning = true
        lastTickMs = SystemClock.elapsedRealtime()

        when (_captureSource.value) {
            AudioCaptureSource.SYSTEM_MIX -> {
                if (hasRecordPermission()) {
                    rebindVisualizer()
                }
            }
            AudioCaptureSource.AMBIENT_MIC -> {
                if (hasRecordPermission()) {
                    startMicCapture()
                }
            }
            AudioCaptureSource.DEMO_SYNTH -> {
                // Handled directly inside pump loop
            }
        }

        pumpJob?.cancel()
        pumpJob = scope.launch {
            while (isActive && isRunning) {
                val now = SystemClock.elapsedRealtime()
                val dt = ((now - lastTickMs) / 1000f).coerceIn(0.004f, 0.05f)
                lastTickMs = now

                val frame = when (_captureSource.value) {
                    AudioCaptureSource.SYSTEM_MIX -> {
                        if (visualizer != null && hasRecordPermission()) {
                            sampleVisualizer(dt, now)
                        } else {
                            sampleDemoSynth(dt, now, "Grant Audio Permission")
                        }
                    }
                    AudioCaptureSource.AMBIENT_MIC -> {
                        if (audioRecord != null && hasRecordPermission()) {
                            sampleMic(dt, now)
                        } else {
                            sampleDemoSynth(dt, now, "Mic Permission Needed")
                        }
                    }
                    AudioCaptureSource.DEMO_SYNTH -> sampleDemoSynth(dt, now, "Demo Synth")
                }

                _audioFrame.value = frame
                delay(16L) // ~60Hz ultra-clean audio analysis stream (UI renders at native 120Hz!)
            }
        }
    }

    fun stop() {
        isRunning = false
        pumpJob?.cancel()
        pumpJob = null
        releaseVisualizer()
        releaseMic()
    }

    private fun rebindVisualizer() {
        synchronized(vizLock) {
            releaseVisualizerLocked()
            if (!hasRecordPermission()) return
            // Prefer global mix (0) so ALL apps (Spotify, YTM, Apple, Tidal, Plexamp, Radio) work seamlessly;
            // if a specific session is open and session 0 fails, fall back to activeSessionId.
            val sessionsToTry = if (activeSessionId > 0) listOf(0, activeSessionId) else listOf(0)
            for (sid in sessionsToTry) {
                try {
                    val viz = Visualizer(sid).apply {
                        enabled = false
                        captureSize = Visualizer.getCaptureSizeRange()[1].coerceAtMost(1024)
                        scalingMode = Visualizer.SCALING_MODE_NORMALIZED
                        enabled = true
                    }
                    visualizer = viz
                    boundSessionId = sid
                    Log.i(TAG, "Bound Visualizer to audio session $sid (captureSize=${viz.captureSize})")
                    return
                } catch (e: Exception) {
                    Log.w(TAG, "Visualizer bind failed for session $sid: ${e.message}")
                }
            }
        }
    }

    private fun releaseVisualizer() {
        synchronized(vizLock) {
            releaseVisualizerLocked()
        }
    }

    private fun releaseVisualizerLocked() {
        try {
            visualizer?.enabled = false
            visualizer?.release()
        } catch (_: Exception) {
        }
        visualizer = null
        boundSessionId = -1
    }

    private fun startMicCapture() {
        releaseMic()
        if (!hasRecordPermission()) return
        try {
            val sr = 44100
            val minBuf = AudioRecord.getMinBufferSize(sr, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
            val rec = AudioRecord(
                MediaRecorder.AudioSource.MIC,
                sr,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
                max(minBuf, 2048)
            )
            if (rec.state == AudioRecord.STATE_INITIALIZED) {
                rec.startRecording()
                audioRecord = rec
            } else {
                rec.release()
            }
        } catch (e: Exception) {
            Log.w(TAG, "Mic capture start failed: ${e.message}")
        }
    }

    private fun releaseMic() {
        try {
            audioRecord?.stop()
            audioRecord?.release()
        } catch (_: Exception) {
        }
        audioRecord = null
    }

    private fun sampleVisualizer(dt: Float, now: Long): AudioFrame {
        var fftOk = false
        var waveOk = false
        var sr = 48000
        synchronized(vizLock) {
            val viz = visualizer ?: return sampleDemoSynth(dt, now, "AudioFlinger")
            fftOk = try {
                viz.getFft(rawFft) == Visualizer.SUCCESS
            } catch (_: Exception) {
                false
            }
            waveOk = try {
                viz.getWaveForm(rawWave) == Visualizer.SUCCESS
            } catch (_: Exception) {
                false
            }
            sr = try {
                (viz.samplingRate / 1000).coerceAtLeast(44100)
            } catch (_: Exception) {
                48000
            }
        }

        if (!fftOk && !waveOk) {
            return sampleDemoSynth(dt, now, "AudioFlinger Idle")
        }

        val gain = inputGain
        mags.fill(0f)
        if (fftOk) {
            // Android Visualizer FFT format: [DC, Nyq, Re1, Im1, Re2, Im2, ...]
            mags[0] = abs(rawFft[0].toInt()) / 128f
            val limit = min(255, (rawFft.size / 2) - 1)
            for (k in 1..limit) {
                val re = rawFft[2 * k].toFloat()
                val im = rawFft[2 * k + 1].toFloat()
                val mag = (hypot(re, im) / 128f) * gain
                mags[k] = mag.coerceIn(0f, 1.5f)
            }
        }

        // Compute punchy bass, mid, treble (calibrated for Android Visualizer normalized FFT)
        var bassSum = 0f
        for (i in 1..7) bassSum += mags[i]
        val rawBass = ((bassSum / 7f) * 2.25f).coerceIn(0f, 1f)

        var midSum = 0f
        for (i in 8..42) midSum += mags[i]
        val rawMid = ((midSum / 35f) * 2.65f).coerceIn(0f, 1f)

        var trebSum = 0f
        for (i in 43..150) trebSum += mags[i]
        val rawTreble = ((trebSum / 108f) * 3.4f).coerceIn(0f, 1f)

        // Waveform & RMS
        var sqSumL = 0f
        var sqSumR = 0f
        if (waveOk) {
            val step = max(1, rawWave.size / WAVE_POINTS)
            for (i in 0 until WAVE_POINTS) {
                val idx = (i * step).coerceAtMost(rawWave.size - 1)
                val v = ((rawWave[idx].toInt() and 0xFF) - 128) / 128f * gain
                waveOut[i] = v.coerceIn(-1f, 1f)
                if ((i and 1) == 0) sqSumL += v * v else sqSumR += v * v
            }
        }

        val rmsL = sqrt(sqSumL / (WAVE_POINTS / 2f)).coerceIn(0f, 1f)
        val rmsR = sqrt(sqSumR / (WAVE_POINTS / 2f)).coerceIn(0f, 1f)
        val silent = (rawBass + rawMid + rmsL) < 0.015f

        // 24 logarithmic LED spectrum bands
        val bandsCopy = FloatArray(NUM_BANDS)
        val dtScale = dt * 60f
        val rise = (0.55f * dtScale).coerceAtMost(1f)
        val fall = (0.14f * dtScale).coerceAtMost(1f)
        for (b in 0 until NUM_BANDS) {
            var sum = 0f
            val s = bandStart[b]
            val e = bandEnd[b]
            for (j in s until e) sum += mags[j]
            val hfBoost = 1f + (b.toFloat() / NUM_BANDS) * 1.15f
            val target = ((sum / max(1, e - s)) * hfBoost * 1.35f).coerceIn(0f, 1f)
            val cur = smoothedBands[b]
            smoothedBands[b] = cur + (target - cur) * (if (target > cur) rise else fall)
            bandsCopy[b] = smoothedBands[b]
        }

        // Apply inputGain cleanly to the 1024-byte waveform fed into MilkDrop 2 Butterchurn
        val milkWave = ByteArray(1024)
        for (i in 0 until 1024) {
            val centered = ((rawWave[i].toInt() and 0xFF) - 128) * gain * 1.35f
            milkWave[i] = (128 + centered.toInt()).coerceIn(0, 255).toByte()
        }
        return buildSmoothedFrame(
            dt = dt,
            now = now,
            rawBass = rawBass,
            rawMid = rawMid,
            rawTreble = rawTreble,
            rmsL = rmsL,
            rmsR = rmsR,
            silent = silent,
            bands = bandsCopy,
            wave = waveOut.copyOf(),
            rawWave1024 = milkWave,
            sampleRate = sr,
            engineLabel = "AudioFlinger Mix"
        )
    }

    private fun sampleMic(dt: Float, now: Long): AudioFrame {
        val rec = audioRecord ?: return sampleDemoSynth(dt, now, "Mic Standby")
        val read = rec.read(micBuffer, 0, micBuffer.size, AudioRecord.READ_NON_BLOCKING)
        if (read <= 0) {
            return _audioFrame.value
        }

        var sqSum = 0f
        var diffSum = 0f
        val step = max(1, read / WAVE_POINTS)
        val milkWave = ByteArray(1024)
        for (i in 0 until 1024) {
            val s = micBuffer[i % read] / 32768f * inputGain * 2.4f
            milkWave[i] = (128 + (s * 127f).toInt()).coerceIn(0, 255).toByte()
        }
        for (i in 0 until WAVE_POINTS) {
            val idx = (i * step).coerceAtMost(read - 1)
            val norm = (micBuffer[idx] / 32768f) * inputGain * 2.2f
            waveOut[i] = norm.coerceIn(-1f, 1f)
            sqSum += norm * norm
            if (i > 0) diffSum += abs(waveOut[i] - waveOut[i - 1])
        }
        val rms = sqrt(sqSum / WAVE_POINTS).coerceIn(0f, 1f)
        val zcr = (diffSum / WAVE_POINTS).coerceIn(0f, 1f)
        val rawBass = (rms * 1.9f * (1f - zcr * 0.4f)).coerceIn(0f, 1f)
        val rawMid = (rms * 1.6f).coerceIn(0f, 1f)
        val rawTreble = (rms * zcr * 2.8f).coerceIn(0f, 1f)

        val bandsCopy = FloatArray(NUM_BANDS)
        for (b in 0 until NUM_BANDS) {
            val ratio = b.toFloat() / NUM_BANDS
            val shaped = ((1f - ratio) * rawBass + sin(ratio * Math.PI).toFloat() * rawMid + ratio * rawTreble) *
                (0.75f + 0.25f * abs(sin(flowTime * 3f + b * 0.6f)))
            smoothedBands[b] = smoothedBands[b] * 0.65f + shaped.coerceIn(0f, 1f) * 0.35f
            bandsCopy[b] = smoothedBands[b]
        }

        return buildSmoothedFrame(
            dt = dt,
            now = now,
            rawBass = rawBass,
            rawMid = rawMid,
            rawTreble = rawTreble,
            rmsL = rms,
            rmsR = (rms * 0.96f),
            silent = rms < 0.01f,
            bands = bandsCopy,
            wave = waveOut.copyOf(),
            rawWave1024 = milkWave,
            sampleRate = 44100,
            engineLabel = "Ambient Mic"
        )
    }

    private fun sampleDemoSynth(dt: Float, now: Long, label: String): AudioFrame {
        val t = now * 0.001f
        val pulse = (0.5f + 0.5f * sin(t * 2.1f * Math.PI.toFloat())).pow(3f)
        val rawBass = (0.16f + pulse * 0.42f).coerceIn(0f, 1f)
        val rawMid = (0.14f + 0.18f * (0.5f + 0.5f * sin(t * 1.3f))).coerceIn(0f, 1f)
        val rawTreble = (0.08f + 0.15f * (0.5f + 0.5f * cos(t * 2.7f))).coerceIn(0f, 1f)

        val bandsCopy = FloatArray(NUM_BANDS)
        for (i in 0 until NUM_BANDS) {
            val v = (0.14f + 0.22f * abs(sin(t * 1.8f + i * 0.32f)) * (1f - i * 0.02f) + pulse * 0.22f * (1f - i.toFloat() / NUM_BANDS))
                .coerceIn(0.03f, 0.92f)
            smoothedBands[i] = v
            bandsCopy[i] = v
        }

        val wave = FloatArray(WAVE_POINTS)
        for (i in 0 until WAVE_POINTS) {
            val ph = (i.toFloat() / WAVE_POINTS) * 4f * Math.PI.toFloat()
            wave[i] = (sin(ph + t * 3.2f) * cos(ph * 0.5f - t * 1.7f) * (0.28f + pulse * 0.32f))
        }
        val milkWave = ByteArray(1024)
        for (i in 0 until 1024) {
            val ph = (i.toFloat() / 1024f) * 8f * Math.PI.toFloat()
            val s = sin(ph + t * 5.2f) * (0.35f + pulse * 0.45f)
            milkWave[i] = (128 + (s * 110f).toInt()).coerceIn(0, 255).toByte()
        }

        return buildSmoothedFrame(
            dt = dt,
            now = now,
            rawBass = rawBass,
            rawMid = rawMid,
            rawTreble = rawTreble,
            rmsL = rawBass * 0.55f,
            rmsR = rawBass * 0.52f,
            silent = label != "Demo Synth",
            bands = bandsCopy,
            wave = wave,
            rawWave1024 = milkWave,
            sampleRate = 48000,
            engineLabel = label
        )
    }

    private fun buildSmoothedFrame(
        dt: Float,
        now: Long,
        rawBass: Float,
        rawMid: Float,
        rawTreble: Float,
        rmsL: Float,
        rmsR: Float,
        silent: Boolean,
        bands: FloatArray,
        wave: FloatArray,
        rawWave1024: ByteArray,
        sampleRate: Int,
        engineLabel: String
    ): AudioFrame {
        // Exponential attack / liquid release envelopes (zero strobing!)
        val atk = 1f - exp(-dt * 11f)
        val rel = 1f - exp(-dt * 3.8f)
        smoothBass += (rawBass - smoothBass) * (if (rawBass > smoothBass) atk else rel)
        smoothMid += (rawMid - smoothMid) * (if (rawMid > smoothMid) atk else rel)
        smoothTreble += (rawTreble - smoothTreble) * (if (rawTreble > smoothTreble) atk else rel)

        // Strictly monotonic flow clock (accelerates smoothly on drops, NEVER jumps backward!)
        flowTime += dt * (0.28f + smoothBass * 0.68f + smoothMid * 0.34f)

        // Delta-time normalized VU peak gravity
        val dtScale = dt * 60f
        val gravity = 0.012f * dtScale
        if (rmsL >= peakLeft) {
            peakLeft = rmsL
            peakLeftVel = 0f
        } else {
            peakLeftVel += gravity
            peakLeft = (peakLeft - peakLeftVel * dtScale).coerceAtLeast(0f)
        }
        if (rmsR >= peakRight) {
            peakRight = rmsR
            peakRightVel = 0f
        } else {
            peakRightVel += gravity
            peakRight = (peakRight - peakRightVel * dtScale).coerceAtLeast(0f)
        }

        // O(1) circular buffer BPM beat onset detector
        var isBeat = false
        if (!silent) {
            val old = energyHistory[historyIdx]
            energyHistory[historyIdx] = rawBass
            historySum += rawBass - old
            historyIdx = (historyIdx + 1) % energyHistory.size
            if (historyCount < energyHistory.size) historyCount++
            val avg = historySum / max(1, historyCount)
            val sinceLast = now - lastBeatMs
            if (rawBass > avg * 1.32f && rawBass > 0.28f && sinceLast > 290L) {
                isBeat = true
                lastBeatMs = now
                val instBpm = (60000f / sinceLast).toInt()
                if (instBpm in 65..195) {
                    currentBpm = (currentBpm * 0.78f + instBpm * 0.22f).toInt()
                }
            }
        }

        return AudioFrame(
            bass = smoothBass,
            mid = smoothMid,
            treble = smoothTreble,
            rmsLeft = rmsL,
            rmsRight = rmsR,
            peakLeft = peakLeft,
            peakRight = peakRight,
            isSilent = silent,
            bpm = currentBpm,
            isBeat = isBeat,
            flowTime = flowTime,
            bands24 = bands,
            waveform = wave,
            rawWave1024 = rawWave1024,
            sampleRateHz = sampleRate,
            activeEngineLabel = engineLabel
        )
    }
}
