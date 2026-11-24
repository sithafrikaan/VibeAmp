package com.vibeamp.android.wallpaper

import android.graphics.Paint
import android.graphics.RuntimeShader
import android.os.Handler
import android.os.Looper
import android.service.wallpaper.WallpaperService
import android.view.MotionEvent
import android.view.SurfaceHolder
import com.vibeamp.android.VibeAmpApp
import com.vibeamp.android.model.VisualizerMode
import com.vibeamp.android.visualizers.AgslShaders

/**
 * VibeAmp NEON Native Live Wallpaper Service
 * Renders our GPU AGSL Obsidian Ferrofluid shader directly onto the Android Home & Lock Screen
 * via hardware-accelerated Canvas (lockHardwareCanvas) — automatically pauses at 0% GPU when hidden!
 */
class VibeLiveWallpaperService : WallpaperService() {

    override fun onCreateEngine(): Engine = VibeWallpaperEngine()

    inner class VibeWallpaperEngine : Engine() {

        private val handler = Handler(Looper.getMainLooper())
        private val shader: RuntimeShader = AgslShaders.createShaderForMode(VisualizerMode.OBSIDIAN_FLUID)
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            this.shader = this@VibeWallpaperEngine.shader
        }

        private var visible = false
        private var touchX = 540f
        private var touchY = 960f

        private val drawRunnable = object : Runnable {
            override fun run() {
                if (!visible) return
                drawFrame()
                handler.postDelayed(this, 16L) // Silky ~60fps wallpaper cap to protect battery
            }
        }

        override fun onVisibilityChanged(visible: Boolean) {
            this.visible = visible
            val app = applicationContext as? VibeAmpApp
            if (visible) {
                app?.audioCaptureEngine?.start()
                handler.removeCallbacks(drawRunnable)
                handler.post(drawRunnable)
            } else {
                handler.removeCallbacks(drawRunnable)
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
            super.onSurfaceDestroyed(holder)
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
                val w = canvas.width.toFloat()
                val h = canvas.height.toFloat()
                val audio = app.audioCaptureEngine.audioFrame.value
                val palette = app.mediaRepository.activePalette.value

                AgslShaders.updateUniforms(
                    shader = shader,
                    mode = VisualizerMode.OBSIDIAN_FLUID,
                    width = w,
                    height = h,
                    audio = audio,
                    palette = palette,
                    touchX = touchX,
                    touchY = touchY
                )
                canvas.drawRect(0f, 0f, w, h, paint)
            } finally {
                try {
                    holder.unlockCanvasAndPost(canvas)
                } catch (_: Exception) {
                }
            }
        }
    }
}
