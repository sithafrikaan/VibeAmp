package com.vibeamp.android.wallpaper

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.service.wallpaper.WallpaperService
import android.view.MotionEvent
import android.view.SurfaceHolder
import com.vibeamp.android.VibeAmpApp
import com.vibeamp.android.model.AmbientVisualMode
import com.vibeamp.android.visualizers.AmbientSurfaceRenderer

/**
 * VibeAmp Live Wallpaper Service (Home & Lock Screen)
 *
 * Defaults to MilkDrop (native GPU warp + live audio waveform ribbons) and switches INSTANTLY
 * whenever you pick MilkDrop / Art (Halo Ring) / Aurora / Spectrum in VibeAmp Settings!
 * Automatically pauses at 0% GPU whenever the Home/Lock screen is hidden.
 */
class VibeLiveWallpaperService : WallpaperService() {

    override fun onCreateEngine(): Engine = VibeWallpaperEngine()

    inner class VibeWallpaperEngine : Engine() {

        private val handler = Handler(Looper.getMainLooper())
        private val renderer = AmbientSurfaceRenderer()
        private val prefs by lazy {
            applicationContext.getSharedPreferences("vibeamp_settings_v1", Context.MODE_PRIVATE)
        }

        private var visible = false
        private var touchX = 540f
        private var touchY = 960f

        private val drawRunnable = object : Runnable {
            override fun run() {
                if (!visible) return
                drawFrame()
                handler.postDelayed(this, 16L) // Silky ~60fps battery-friendly cadence
            }
        }

        override fun onVisibilityChanged(visible: Boolean) {
            this.visible = visible
            val app = applicationContext as? VibeAmpApp
            if (visible) {
                app?.audioCaptureEngine?.acquire("wallpaper")
                handler.removeCallbacks(drawRunnable)
                handler.post(drawRunnable)
            } else {
                handler.removeCallbacks(drawRunnable)
                app?.audioCaptureEngine?.release("wallpaper")
            }
        }

        override fun onTouchEvent(event: MotionEvent?) {
            if (event != null) {
                touchX = event.x
                touchY = event.y
            }
            super.onTouchEvent(event)
        }

        override fun onSurfaceDestroyed(holder: SurfaceHolder?) {
            visible = false
            handler.removeCallbacks(drawRunnable)
            (applicationContext as? VibeAmpApp)?.audioCaptureEngine?.release("wallpaper")
            super.onSurfaceDestroyed(holder)
        }

        private fun resolveVisualMode(): AmbientVisualMode {
            val saved = prefs.getString("wallpaper_visual", null)
            return AmbientVisualMode.entries.firstOrNull { it.name == saved } ?: AmbientVisualMode.MILKDROP
        }

        private fun drawFrame() {
            val holder = surfaceHolder ?: return
            val app = applicationContext as? VibeAmpApp ?: return
            val canvas = try {
                holder.lockHardwareCanvas()
            } catch (_: Exception) {
                null
            } ?: return

            try {
                val w = canvas.width.toFloat().coerceAtLeast(1f)
                val h = canvas.height.toFloat().coerceAtLeast(1f)
                val audio = app.audioCaptureEngine.audioFrame.value
                val palette = app.mediaRepository.activePalette.value
                val track = app.mediaRepository.trackInfo.value

                renderer.draw(
                    canvas = canvas,
                    mode = resolveVisualMode(),
                    width = w,
                    height = h,
                    audio = audio,
                    palette = palette,
                    track = track,
                    touchX = touchX,
                    touchY = touchY
                )
            } finally {
                try {
                    holder.unlockCanvasAndPost(canvas)
                } catch (_: Exception) {
                }
            }
        }
    }
}
