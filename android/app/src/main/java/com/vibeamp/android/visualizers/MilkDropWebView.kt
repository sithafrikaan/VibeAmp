package com.vibeamp.android.visualizers

import android.annotation.SuppressLint
import android.graphics.Color as AndroidColor
import android.os.SystemClock
import android.util.Base64
import android.util.Log
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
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
 * (Spotify, YouTube Music, Apple Music, Tidal, Plexamp, etc.) with ZERO WebAudio suspension,
 * explicit MATCH_PARENT hardware-accelerated WebView layout, and touch pass-through to Compose!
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
    var lastHandledNonce by remember { mutableLongStateOf(0L) }
    var lastWavePushMs by remember { mutableLongStateOf(0L) }
    var milkError by remember { mutableStateOf<String?>(null) }

    // Push live 1024-byte native Spotify/YTM PCM waveform into Butterchurn (~42Hz / 24ms matches 1024@48kHz window cleanly!)
    LaunchedEffect(audio.rawWave1024, isActive, isPageReady) {
        val wv = webViewRef ?: return@LaunchedEffect
        if (!isActive || !isPageReady) return@LaunchedEffect
        val now = SystemClock.uptimeMillis()
        if (now - lastWavePushMs < 24L) return@LaunchedEffect
        lastWavePushMs = now
        val b64 = Base64.encodeToString(audio.rawWave1024, Base64.NO_WRAP)
        wv.evaluateJavascript("window.pushNativeWave && window.pushNativeWave('$b64')", null)
    }

    // Pause WebGL render loop immediately (0% GPU) whenever another visualizer is selected
    LaunchedEffect(isActive, isPageReady) {
        val wv = webViewRef ?: return@LaunchedEffect
        if (!isPageReady) return@LaunchedEffect
        if (isActive) {
            wv.onResume()
            wv.resumeTimers()
        }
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

    Box(modifier = modifier.fillMaxSize()) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { ctx ->
                WebView(ctx).apply {
                    // CRITICAL: Explicit MATCH_PARENT prevents Compose AndroidView WRAP_CONTENT 0px height collapse!
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                    setLayerType(View.LAYER_TYPE_HARDWARE, null)
                    setBackgroundColor(AndroidColor.parseColor("#07070B"))
                    isVerticalScrollBarEnabled = false
                    isHorizontalScrollBarEnabled = false
                    overScrollMode = View.OVER_SCROLL_NEVER

                    // Pass all touches cleanly up to Compose's swipe/tap/double-tap gesture layer!
                    setOnTouchListener { _, _: MotionEvent -> false }

                    settings.apply {
                        javaScriptEnabled = true
                        domStorageEnabled = true
                        useWideViewPort = true
                        loadWithOverviewMode = true
                        allowFileAccess = true
                        @Suppress("DEPRECATION")
                        allowFileAccessFromFileURLs = true
                        @Suppress("DEPRECATION")
                        allowUniversalAccessFromFileURLs = true
                        cacheMode = WebSettings.LOAD_NO_CACHE
                        mediaPlaybackRequiresUserGesture = false
                    }

                    webChromeClient = object : WebChromeClient() {
                        override fun onConsoleMessage(cm: ConsoleMessage?): Boolean {
                            cm?.let { Log.d("VibeMilk", "${it.message()} (${it.sourceId()}:${it.lineNumber()})") }
                            return true
                        }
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
                                    milkError = null
                                    onPresetsReady(list, initialName)
                                }
                            }

                            @JavascriptInterface
                            fun onPresetChanged(name: String) {
                                post { onPresetChanged(name) }
                            }

                            @JavascriptInterface
                            fun onError(msg: String) {
                                Log.e("VibeMilk", "MilkDrop WebGL error: $msg")
                                post { milkError = msg }
                            }
                        },
                        "AndroidMilkBridge"
                    )

                    webViewClient = object : WebViewClient() {
                        override fun onPageFinished(view: WebView?, url: String?) {
                            super.onPageFinished(view, url)
                            isPageReady = true
                            view?.evaluateJavascript("window.vibeMilk && window.vibeMilk.forceResize()", null)
                        }
                    }

                    onResume()
                    resumeTimers()
                    loadUrl("file:///android_asset/milkdrop/index.html")
                    webViewRef = this
                }
            },
            update = { wv ->
                if (wv.layoutParams?.width != ViewGroup.LayoutParams.MATCH_PARENT ||
                    wv.layoutParams?.height != ViewGroup.LayoutParams.MATCH_PARENT
                ) {
                    wv.layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    )
                    wv.requestLayout()
                }
            }
        )

        if (milkError != null) {
            Text(
                text = "MilkDrop WebGL: $milkError",
                color = Color(0xFFFF8A80),
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace,
                modifier = Modifier
                    .align(Alignment.Center)
                    .padding(24.dp)
            )
        }
    }
}
