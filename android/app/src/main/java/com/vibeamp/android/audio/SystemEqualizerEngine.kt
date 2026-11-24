package com.vibeamp.android.audio

import android.media.audiofx.DynamicsProcessing
import android.util.Log
import com.vibeamp.android.model.EqState
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

/**
 * VibeAmp Native System-Wide 10-Band Audiophile Equalizer (API 28+ DynamicsProcessing)
 *
 * Unlike Windows WASAPI loopback, Android's official DynamicsProcessing API attaches directly to
 * Spotify, YouTube Music, Apple Music, Tidal, Plexamp, Poweramp, VLC, AND VibeAmp's own Media3
 * player sessions (or global output session 0 as fallback) for genuine, zero-echo live speaker/
 * headphone 10-band EQ + Preamp + Soft-Clip Limiter!
 */
class SystemEqualizerEngine {

    companion object {
        private const val TAG = "VibeSystemEQ"
        private const val NUM_BANDS = 10
        // Upper cutoff frequencies covering the 10 ISO bands (31Hz -> 16kHz)
        private val CUTOFF_HZ = floatArrayOf(
            44f, 88f, 177f, 355f, 710f, 1420f, 2840f, 5680f, 11360f, 20000f
        )
    }

    private val _eqState = MutableStateFlow(EqState())
    val eqState: StateFlow<EqState> = _eqState.asStateFlow()

    private var dynamicsProcessing: DynamicsProcessing? = null
    private var boundSessionId: Int = -1

    fun attachToSession(sessionId: Int, appLabel: String = "Global Output Mix") {
        val targetId = sessionId.coerceAtLeast(0)
        if (targetId == boundSessionId && dynamicsProcessing != null) {
            _eqState.update { it.copy(attachedAppLabel = appLabel) }
            return
        }

        release()
        try {
            val config = DynamicsProcessing.Config.Builder(
                DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION,
                2, // Stereo
                true, NUM_BANDS, // Pre-EQ 10 bands
                false, 0,        // MBC off
                false, 0,        // Post-EQ off
                true             // Soft Limiter ON to prevent +12dB clipping!
            ).build()

            val dp = DynamicsProcessing(0, targetId, config)
            val preEq = DynamicsProcessing.Eq(true, true, NUM_BANDS)
            for (i in 0 until NUM_BANDS) {
                val band = preEq.getBand(i)
                band.isEnabled = true
                band.cutoffFrequency = CUTOFF_HZ[i]
                band.gain = 0f
                preEq.setBand(i, band)
            }
            dp.setPreEqAllChannelsTo(preEq)

            // Gentle audiophile soft-clip protection limiter (-0.8 dB ceiling)
            val limiter = DynamicsProcessing.Limiter(
                true, true, 0,
                1.5f, 45f, 10f, -0.8f, 0f
            )
            dp.setLimiterAllChannelsTo(limiter)

            dynamicsProcessing = dp
            boundSessionId = targetId

            _eqState.update {
                it.copy(
                    attachedSessionId = targetId,
                    attachedAppLabel = appLabel,
                    isHardwareActive = true
                )
            }
            applyCurrentSettingsToHardware()
            Log.i(TAG, "DynamicsProcessing 10-Band EQ attached to session $targetId ($appLabel)")
        } catch (e: Exception) {
            Log.w(TAG, "DynamicsProcessing attach failed on session $targetId: ${e.message}")
            _eqState.update {
                it.copy(
                    attachedSessionId = targetId,
                    attachedAppLabel = "$appLabel (Standby)",
                    isHardwareActive = false
                )
            }
        }
    }

    fun setEnabled(enabled: Boolean) {
        _eqState.update { it.copy(enabled = enabled) }
        if (enabled && dynamicsProcessing == null) {
            attachToSession(_eqState.value.attachedSessionId, _eqState.value.attachedAppLabel)
        }
        applyCurrentSettingsToHardware()
    }

    fun setThreeBandMode(threeBand: Boolean) {
        _eqState.update { it.copy(isThreeBandMode = threeBand) }
    }

    fun setPreampDb(db: Float) {
        val clamped = db.coerceIn(-12f, 12f)
        _eqState.update { it.copy(preampDb = clamped) }
        applyCurrentSettingsToHardware()
    }

    fun setBandGain(index: Int, db: Float) {
        if (index !in 0 until NUM_BANDS) return
        val clamped = db.coerceIn(-12f, 12f)
        _eqState.update { st ->
            val next = st.bandGainsDb.toMutableList()
            next[index] = clamped
            st.copy(bandGainsDb = next, presetName = "Custom")
        }
        applyCurrentSettingsToHardware()
    }

    fun setSimpleBandGain(groupIdx: Int, db: Float) {
        val clamped = db.coerceIn(-12f, 12f)
        _eqState.update { st ->
            val next = st.bandGainsDb.toMutableList()
            when (groupIdx) {
                0 -> { // Bass
                    next[0] = clamped
                    next[1] = clamped * 0.9f
                    next[2] = clamped * 0.6f
                    next[3] = clamped * 0.3f
                }
                1 -> { // Mid
                    next[4] = clamped * 0.7f
                    next[5] = clamped
                    next[6] = clamped * 0.7f
                }
                2 -> { // Treble
                    next[7] = clamped * 0.4f
                    next[8] = clamped * 0.8f
                    next[9] = clamped
                }
            }
            st.copy(bandGainsDb = next, presetName = "Custom")
        }
        applyCurrentSettingsToHardware()
    }

    fun applyPreset(name: String) {
        val gains = EqState.PRESETS[name] ?: return
        _eqState.update {
            it.copy(
                bandGainsDb = gains,
                presetName = name,
                enabled = if (name != "Flat") true else it.enabled
            )
        }
        if (dynamicsProcessing == null && _eqState.value.enabled) {
            attachToSession(_eqState.value.attachedSessionId, _eqState.value.attachedAppLabel)
        }
        applyCurrentSettingsToHardware()
    }

    fun resetFlat() {
        _eqState.update {
            it.copy(
                preampDb = 0f,
                bandGainsDb = List(NUM_BANDS) { 0f },
                presetName = "Flat"
            )
        }
        applyCurrentSettingsToHardware()
    }

    private fun applyCurrentSettingsToHardware() {
        val dp = dynamicsProcessing ?: return
        val st = _eqState.value
        try {
            dp.enabled = st.enabled
            dp.setInputGainAllChannelsTo(if (st.enabled) st.preampDb else 0f)
            for (i in 0 until NUM_BANDS) {
                val band = DynamicsProcessing.EqBand(true, CUTOFF_HZ[i], if (st.enabled) st.bandGainsDb[i] else 0f)
                dp.setPreEqBandAllChannelsTo(i, band)
            }
        } catch (e: Exception) {
            Log.w(TAG, "EQ parameter update warning: ${e.message}")
        }
    }

    fun release() {
        try {
            dynamicsProcessing?.enabled = false
            dynamicsProcessing?.release()
        } catch (_: Exception) {
        }
        dynamicsProcessing = null
        boundSessionId = -1
    }
}
