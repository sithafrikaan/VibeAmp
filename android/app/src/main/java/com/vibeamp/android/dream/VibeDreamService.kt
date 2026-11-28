package com.vibeamp.android.dream

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.os.Handler
import android.os.Looper
import android.service.dreams.DreamService
import android.util.Base64
import android.view.View
import android.view.ViewGroup
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import com.vibeamp.android.VibeAmpApp
import com.vibeamp.android.model.AmbientVisualMode
import com.vibeamp.android.visualizers.AmbientSurfaceRenderer
import org.json.JSONObject
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import kotlin.math.cos
import kotlin.math.sin

/**
 * VibeAmp Charging Stand / "While Docked" Android Screen Saver (DreamService)
 *
 * - Defaults to REAL Butterchurn MilkDrop 2 (500+ Winamp presets synced live to your audio!)
 * - Switchable in VibeAmp Settings to Art (Halo Ring), Aurora, or Spectrum!
 * - Floating OLED burn-in-safe drifting Digital Clock + Live Now Playing Track overlay
 */
class VibeDreamService : DreamService() {

    private var dreamHost: VibeDreamHostView? = null

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        isInteractive = false
        isFullscreen = true
        isScreenBright = false // Nightstand-friendly OLED dimming

        val prefs = applicationContext.getSharedPreferences("vibeamp_settings_v1", Context.MODE_PRIVATE)
        val savedMode = prefs.getString("dream_visual", null)
        val mode = AmbientVisualMode.entries.firstOrNull { it.name == savedMode } ?: AmbientVisualMode.MILKDROP
        val lastPreset = prefs.getString("last_milk_preset", null)

        val host = VibeDreamHostView(this, mode, lastPreset)
        dreamHost = host
        setContentView(host)
    }

    override fun onDreamingStarted() {
        super.onDreamingStarted()
        (applicationContext as? VibeAmpApp)?.audioCaptureEngine?.acquire("dream")
        dreamHost?.startLoop()
    }

    override fun onDreamingStopped() {
        dreamHost?.stopLoop()
        (applicationContext as? VibeAmpApp)?.audioCaptureEngine?.release("dream")
        super.onDreamingStopped()
    }

    override fun onDetachedFromWindow() {
        dreamHost?.destroyResources()
        dreamHost = null
        super.onDetachedFromWindow()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private class VibeDreamHostView(
        context: Context,
        private val mode: AmbientVisualMode,
        private val initialMilkPreset: String?
    ) : FrameLayout(context) {

        private val handler = Handler(Looper.getMainLooper())
        private var milkWebView: WebView? = null
        private var milkPageReady = false
        private val overlayView: DreamOverlayView
        private var running = false
        private var frameCount = 0

        init {
            setBackgroundColor(Color.parseColor("#040408"))

            if (mode == AmbientVisualMode.MILKDROP) {
                val wv = WebView(context).apply {
                    layoutParams = LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
                    setLayerType(View.LAYER_TYPE_HARDWARE, null)
                    setBackgroundColor(Color.parseColor("#07070B"))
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
                    webViewClient = object : WebViewClient() {
                        override fun onPageFinished(view: WebView?, url: String?) {
                            super.onPageFinished(view, url)
                            milkPageReady = true
                            view?.evaluateJavascript("window.vibeMilk && window.vibeMilk.forceResize()", null)
                            if (!initialMilkPreset.isNullOrBlank()) {
                                val q = JSONObject.quote(initialMilkPreset)
                                view?.evaluateJavascript("window.vibeMilk && window.vibeMilk.loadPresetByName($q, 0.0)", null)
                            }
                        }
                    }
                    loadUrl("file:///android_asset/milkdrop/index.html")
                }
                milkWebView = wv
                addView(wv)
            }

            overlayView = DreamOverlayView(context, mode)
            overlayView.layoutParams = LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            addView(overlayView)
        }

        private val ticker = object : Runnable {
            override fun run() {
                if (!running) return
                frameCount++
                val app = context.applicationContext as? VibeAmpApp
                val wv = milkWebView
                if (wv != null && milkPageReady && app != null) {
                    val wave = app.audioCaptureEngine.audioFrame.value.rawWave1024
                    val b64 = Base64.encodeToString(wave, Base64.NO_WRAP)
                    wv.evaluateJavascript("window.pushNativeWave && window.pushNativeWave('$b64')", null)
                    // Gentle auto-shuffle every ~90s on the charging stand so OLED stays fresh!
                    if (frameCount % 3600 == 0) {
                        wv.evaluateJavascript("window.vibeMilk && window.vibeMilk.randomPreset()", null)
                    }
                }
                overlayView.invalidate()
                handler.postDelayed(this, 24L) // ~42fps ultra-low-heat charging stand cadence
            }
        }

        fun startLoop() {
            running = true
            milkWebView?.onResume()
            milkWebView?.resumeTimers()
            handler.removeCallbacks(ticker)
            handler.post(ticker)
        }

        fun stopLoop() {
            running = false
            handler.removeCallbacks(ticker)
            milkWebView?.onPause()
        }

        fun destroyResources() {
            stopLoop()
            milkWebView?.apply {
                loadUrl("about:blank")
                destroy()
            }
            milkWebView = null
        }
    }

    private class DreamOverlayView(
        context: Context,
        private val mode: AmbientVisualMode
    ) : View(context) {

        private val renderer = if (mode != AmbientVisualMode.MILKDROP) AmbientSurfaceRenderer() else null
        private val veilPaint = Paint().apply {
            color = if (mode == AmbientVisualMode.MILKDROP) Color.argb(110, 4, 4, 8) else Color.argb(65, 4, 4, 8)
        }
        private val clockPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(240, 255, 255, 255)
            textSize = 148f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create("sans-serif-thin", Typeface.BOLD)
            setShadowLayer(18f, 0f, 4f, Color.argb(180, 0, 0, 0))
        }
        private val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(235, 255, 255, 255)
            textSize = 42f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.DEFAULT_BOLD
            setShadowLayer(12f, 0f, 3f, Color.argb(190, 0, 0, 0))
        }
        private val artistPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(190, 220, 225, 240)
            textSize = 30f
            textAlign = Paint.Align.CENTER
            setShadowLayer(10f, 0f, 2f, Color.argb(180, 0, 0, 0))
        }
        private val timeFmt = DateTimeFormatter.ofPattern("HH:mm")

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val app = context.applicationContext as? VibeAmpApp ?: return
            val w = width.toFloat().coerceAtLeast(1f)
            val h = height.toFloat().coerceAtLeast(1f)
            val audio = app.audioCaptureEngine.audioFrame.value
            val palette = app.mediaRepository.activePalette.value
            val track = app.mediaRepository.trackInfo.value

            renderer?.draw(
                canvas = canvas,
                mode = mode,
                width = w,
                height = h,
                audio = audio,
                palette = palette,
                track = track,
                touchX = w * 0.5f,
                touchY = h * 0.5f
            )

            canvas.drawRect(0f, 0f, w, h, veilPaint)

            // Slow AMOLED burn-in pixel-orbit drift (imperceptible, protects OLED display all night!)
            val driftSec = (System.currentTimeMillis() / 1000.0) * 0.05
            val driftX = (sin(driftSec) * 26.0).toFloat()
            val driftY = (cos(driftSec * 0.7) * 22.0).toFloat()

            // When Art Halo Ring is centered, tuck the clock gracefully above it!
            val clockY = if (mode == AmbientVisualMode.ART) h * 0.18f + driftY else h * 0.44f + driftY
            val trackBaseY = if (mode == AmbientVisualMode.ART) h * 0.84f + driftY else h * 0.56f + driftY

            val timeStr = LocalTime.now().format(timeFmt)
            canvas.drawText(timeStr, w * 0.5f + driftX, clockY, clockPaint)

            if (track.title.isNotBlank() && !track.title.startsWith("Waiting")) {
                canvas.drawText(track.title.take(32), w * 0.5f + driftX, trackBaseY, titlePaint)
                canvas.drawText(track.artist.take(38), w * 0.5f + driftX, trackBaseY + 46f, artistPaint)
            } else {
                canvas.drawText("VibeAmp • Audio-Reactive Stand", w * 0.5f + driftX, trackBaseY, artistPaint)
            }
        }
    }
}
