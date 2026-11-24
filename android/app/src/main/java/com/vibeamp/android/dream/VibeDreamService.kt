package com.vibeamp.android.dream

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RuntimeShader
import android.graphics.Typeface
import android.service.dreams.DreamService
import android.view.View
import com.vibeamp.android.VibeAmpApp
import com.vibeamp.android.model.VisualizerMode
import com.vibeamp.android.visualizers.AgslShaders
import java.time.LocalTime
import java.time.format.DateTimeFormatter
import kotlin.math.cos
import kotlin.math.sin

/**
 * VibeAmp Charging Stand / "While Docked" Android Screen Saver (DreamService)
 *
 * Activates automatically whenever your Samsung S24 Ultra is charging or on a desk stand
 * (Settings -> Display -> Screen saver -> VibeAmp Charging Stand Visualizer).
 * Features:
 *  - Live audio-reactive Obsidian Ferrofluid AGSL GPU shader
 *  - Minimalist Digital Clock + Live Now Playing Track & Artist
 *  - Subtle AMOLED burn-in pixel-orbit shifting & dim night-safe veil
 */
class VibeDreamService : DreamService() {

    private var dreamView: VibeDreamCanvasView? = null

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        isInteractive = false
        isFullscreen = true
        isScreenBright = false // Nightstand-friendly OLED dimming!

        val view = VibeDreamCanvasView(this)
        dreamView = view
        setContentView(view)
    }

    override fun onDreamingStarted() {
        super.onDreamingStarted()
        (applicationContext as? VibeAmpApp)?.audioCaptureEngine?.start()
        dreamView?.startLoop()
    }

    override fun onDreamingStopped() {
        dreamView?.stopLoop()
        super.onDreamingStopped()
    }

    private class VibeDreamCanvasView(context: Context) : View(context) {
        private val shader: RuntimeShader = AgslShaders.createShaderForMode(VisualizerMode.OBSIDIAN_FLUID)
        private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.shader = this@VibeDreamCanvasView.shader }
        private val veilPaint = Paint().apply { color = Color.argb(120, 4, 4, 8) }

        private val clockPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(235, 255, 255, 255)
            textSize = 156f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create("sans-serif-thin", Typeface.BOLD)
        }
        private val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(225, 255, 255, 255)
            textSize = 44f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.DEFAULT_BOLD
        }
        private val artistPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(175, 220, 225, 240)
            textSize = 32f
            textAlign = Paint.Align.CENTER
        }

        private val timeFmt = DateTimeFormatter.ofPattern("HH:mm")
        private var running = false
        private val ticker = object : Runnable {
            override fun run() {
                if (!running) return
                invalidate()
                postDelayed(this, 24L) // ~42fps ultra-low-heat charging stand cadence
            }
        }

        fun startLoop() {
            running = true
            removeCallbacks(ticker)
            post(ticker)
        }

        fun stopLoop() {
            running = false
            removeCallbacks(ticker)
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            val app = context.applicationContext as? VibeAmpApp ?: return
            val w = width.toFloat().coerceAtLeast(1f)
            val h = height.toFloat().coerceAtLeast(1f)
            val audio = app.audioCaptureEngine.audioFrame.value
            val palette = app.mediaRepository.activePalette.value
            val track = app.mediaRepository.trackInfo.value

            AgslShaders.updateUniforms(
                shader = shader,
                mode = VisualizerMode.OBSIDIAN_FLUID,
                width = w,
                height = h,
                audio = audio,
                palette = palette,
                touchX = w * 0.5f,
                touchY = h * 0.5f
            )
            canvas.drawRect(0f, 0f, w, h, bgPaint)
            canvas.drawRect(0f, 0f, w, h, veilPaint)

            // Slow AMOLED burn-in protection orbit (±28px over ~2 minutes)
            val orbitT = System.currentTimeMillis() * 0.00005
            val shiftX = (sin(orbitT) * 28.0).toFloat()
            val shiftY = (cos(orbitT * 0.7) * 24.0).toFloat()

            val cx = w * 0.5f + shiftX
            val cy = h * 0.44f + shiftY

            canvas.drawText(LocalTime.now().format(timeFmt), cx, cy, clockPaint)
            if (!track.title.startsWith("Waiting")) {
                canvas.drawText(track.title.take(36), cx, cy + 88f, titlePaint)
                canvas.drawText("${track.artist.take(32)} • ${track.sourceAppLabel}", cx, cy + 136f, artistPaint)
            } else {
                canvas.drawText("VIBEAMP NEON • CHARGING STAND", cx, cy + 88f, artistPaint)
            }
        }
    }
}
