package com.vibeamp.android.data

import androidx.compose.ui.graphics.Color
import com.vibeamp.android.model.SmartLightConfig
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.HttpURLConnection
import java.net.InetAddress
import java.net.URL
import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * Pure Kotlin Local LAN Smart Lighting Bridge (WLED UDP / Govee LAN / Philips Hue)
 * Streams live UltraBlur accent color + bass pulse over Wi-Fi (~15 FPS throttle, zero overhead when off).
 */
class SmartLightsBridge {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val _config = MutableStateFlow(SmartLightConfig())
    val config: StateFlow<SmartLightConfig> = _config.asStateFlow()

    private var socket: DatagramSocket? = null
    private var cachedHost: String = ""
    private var cachedAddr: InetAddress? = null
    private var lastPushMs = 0L
    private var lastR = -1
    private var lastG = -1
    private var lastB = -1

    fun updateConfig(next: SmartLightConfig) {
        _config.value = next
        if (!next.enabled) close()
    }

    fun pushColor(color: Color, bass: Float) {
        val cfg = _config.value
        if (!cfg.enabled || cfg.host.isBlank()) return
        val now = System.currentTimeMillis()
        if (now - lastPushMs < 66L) return

        val dynBri = (cfg.brightness * (1f - cfg.bassReactivity * 0.4f + bass.coerceIn(0f, 1f) * cfg.bassReactivity * 0.6f))
            .coerceIn(0.08f, 1f)
        val r = (color.red * 255f * dynBri).roundToInt().coerceIn(0, 255)
        val g = (color.green * 255f * dynBri).roundToInt().coerceIn(0, 255)
        val b = (color.blue * 255f * dynBri).roundToInt().coerceIn(0, 255)

        if (abs(r - lastR) < 4 && abs(g - lastG) < 4 && abs(b - lastB) < 4) return
        lastPushMs = now
        lastR = r
        lastG = g
        lastB = b

        scope.launch { sendPacket(cfg, r, g, b, (dynBri * 254f).roundToInt().coerceIn(1, 254)) }
    }

    fun sendTestPulse() {
        val cfg = _config.value
        if (cfg.host.isBlank()) return
        scope.launch { sendPacket(cfg, 5, 217, 232, 230) }
    }

    private fun sendPacket(cfg: SmartLightConfig, r: Int, g: Int, b: Int, bri: Int) {
        try {
            val host = cfg.host.trim()
            val addr = if (host == cachedHost && cachedAddr != null) {
                cachedAddr!!
            } else {
                InetAddress.getByName(host).also {
                    cachedHost = host
                    cachedAddr = it
                }
            }
            when (cfg.protocol) {
                "wled" -> {
                    val sock = socket ?: DatagramSocket().also { socket = it }
                    val leds = 60
                    val buf = ByteArray(2 + leds * 3)
                    buf[0] = 2 // DRGB
                    buf[1] = 2 // 2s timeout
                    for (i in 0 until leds) {
                        val off = 2 + i * 3
                        buf[off] = r.toByte()
                        buf[off + 1] = g.toByte()
                        buf[off + 2] = b.toByte()
                    }
                    sock.send(DatagramPacket(buf, buf.size, addr, 21324))
                }
                "govee" -> {
                    val sock = socket ?: DatagramSocket().also { socket = it }
                    val json = """{"msg":{"cmd":"colorwc","data":{"color":{"r":$r,"g":$g,"b":$b},"colorTemInKelvin":0}}}"""
                    val buf = json.toByteArray()
                    sock.send(DatagramPacket(buf, buf.size, addr, 4003))
                }
                "hue" -> {
                    if (cfg.hueApiKey.isBlank()) return
                    val rn = r / 255f; val gn = g / 255f; val bn = b / 255f
                    val xBig = rn * 0.664511f + gn * 0.154324f + bn * 0.162028f
                    val yBig = rn * 0.283881f + gn * 0.668433f + bn * 0.047685f
                    val zBig = rn * 0.000088f + gn * 0.072310f + bn * 0.986039f
                    val sum = (xBig + yBig + zBig).coerceAtLeast(0.001f)
                    val cx = xBig / sum; val cy = yBig / sum
                    val body = """{"on":true,"bri":$bri,"xy":[$cx,$cy],"transitiontime":1}"""
                    val url = URL("http://$host/api/${cfg.hueApiKey}/groups/1/action")
                    (url.openConnection() as HttpURLConnection).apply {
                        requestMethod = "PUT"
                        connectTimeout = 400
                        readTimeout = 400
                        doOutput = true
                        setRequestProperty("Content-Type", "application/json")
                        outputStream.use { it.write(body.toByteArray()) }
                        responseCode
                        disconnect()
                    }
                }
            }
        } catch (_: Exception) {
        }
    }

    fun close() {
        try {
            socket?.close()
        } catch (_: Exception) {
        }
        socket = null
    }
}
