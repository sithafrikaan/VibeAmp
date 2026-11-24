package com.vibeamp.android.visualizers

import android.annotation.SuppressLint
import android.graphics.Color as AndroidColor
import android.util.Base64
import android.view.MotionEvent
import android.webkit.JavascriptInterface
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.viewinterop.AndroidView
import com.vibeamp.android.model.AudioFrame
import org.json.JSONArray
import org.json.JSONObject

sealed interface MilkDropCommand {
    data object Next : MilkDropCommand
    data object Prev : MilkDropCommand
    data object Random : MilkDropCommand
    data class LoadByName(val name: String) : MilkDropCommand
}

/**
 * Real MilkDrop 2 (Butterchurn WebGL2 — 500+ Classic Winamp Presets) Surface
 *
 * Receives live 1024-byte PCM waveform directly from Android's native AudioCaptureEngine
 * (Spotify, YouTube Music, Apple Music, Tidal, Plexamp, etc.) with ZERO WebAudio suspension
 * and ZERO UI chrome — touch events pass cleanly through to Jetpack Compose gestures!
 */
@SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
@Composable
fun MilkDropWebViewSurface(
    audio: AudioFrame,
    isActive: Boolean,
    commandNonce: Long,
    pendingCommand: MilkDropCommand?,
    onPresetsReady: (List<String>, String) -> Unit,
    onPresetChanged: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    var webViewRef by remember { mutableStateOf<WebView?>(null) }
    var isPageReady by remember { mutableStateOf(false) }
    var lastHandledNonce by remember { mutableStateOf(0L) }

    // Push live 1024-byte native Spotify/YTM PCM waveform into Butterchurn at 60Hz!
    LaunchedEffect(audio.rawWave1024, isActive, isPageReady) {
        val wv = webViewRef ?: return@LaunchedEffect
        if (!isActive || !isPageReady) return@LaunchedEffect
        val b64 = Base64.encodeToString(audio.rawWave1024, Base64.NO_WRAP)
        wv.evaluateJavascript("window.pushNativeWave && window.pushNativeWave('$b64')", null)
    }

    // Pause WebGL render loop immediately (0% GPU) whenever another visualizer is selected!
    LaunchedEffect(isActive, isPageReady) {
        val wv = webViewRef ?: return@LaunchedEffect
        if (!isPageReady) return@LaunchedEffect
        wv.evaluateJavascript("window.vibeMilk && window.vibeMilk.setPaused(${!isActive})", null)
    }

    // Dispatch preset commands (Next / Prev / Random / LoadByName) even if queued before page finished loading
    LaunchedEffect(commandNonce, isPageReady) {
        val wv = webViewRef ?: return@LaunchedEffect
        val cmd = pendingCommand ?: return@LaunchedEffect
        if (!isPageReady || commandNonce == 0L || commandNonce == lastHandledNonce) return@LaunchedEffect
        lastHandledNonce = commandNonce
        when (cmd) {
            is MilkDropCommand.Next -> wv.evaluateJavascript("window.vibeMilk && window.vibeMilk.nextPreset()", null)
            is MilkDropCommand.Prev -> wv.evaluateJavascript("window.vibeMilk && window.vibeMilk.prevPreset()", null)
            is MilkDropCommand.Random -> wv.evaluateJavascript("window.vibeMilk && window.vibeMilk.randomPreset()", null)
            is MilkDropCommand.LoadByName -> {
                val quoted = JSONObject.quote(cmd.name)
                wv.evaluateJavascript("window.vibeMilk && window.vibeMilk.loadPresetByName($quoted)", null)
            }
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            webViewRef?.apply {
                loadUrl("about:blank")
                destroy()
            }
            webViewRef = null
        }
    }

    AndroidView(
        modifier = modifier.fillMaxSize(),
        factory = { ctx ->
            WebView(ctx).apply {
                setBackgroundColor(AndroidColor.parseColor("#07070B"))
                // Pass all touches cleanly up to Compose's swipe/tap/double-tap gesture layer!
                setOnTouchListener { _, _: MotionEvent -> false }
                settings.apply {
                    javaScriptEnabled = true
                    domStorageEnabled = true
                    allowFileAccess = true
                    allowFileAccessFromFileURLs = true
                    allowUniversalAccessFromFileURLs = true
                    cacheMode = WebSettings.LOAD_NO_CACHE
                    mediaPlaybackRequiresUserGesture = false
                }
                addJavascriptInterface(
                    object {
                        @JavascriptInterface
                        fun onPresetsReady(jsonArrayStr: String, initialName: String) {
                            val list = ArrayList<String>()
                            try {
                                val arr = JSONArray(jsonArrayStr)
                                for (i in 0 until arr.length()) list.add(arr.getString(i))
                            } catch (_: Exception) {
                            }
                            post {
                                isPageReady = true
                                onPresetsReady(list, initialName)
                            }
                        }

                        @JavascriptInterface
                        fun onPresetChanged(name: String) {
                            post { onPresetChanged(name) }
                        }
                    },
                    "AndroidMilkBridge"
                )
                webViewClient = object : WebViewClient() {
                    override fun onPageFinished(view: WebView?, url: String?) {
                        super.onPageFinished(view, url)
                        isPageReady = true
                    }
                }
                loadUrl("file:///android_asset/milkdrop/index.html")
                webViewRef = this
            }
        }
    )
}
