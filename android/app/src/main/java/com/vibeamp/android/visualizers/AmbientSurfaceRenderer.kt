package com.vibeamp.android.visualizers

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color as AndroidColor
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.RuntimeShader
import android.graphics.Shader
import androidx.compose.ui.graphics.toArgb
import com.vibeamp.android.model.AmbientVisualMode
import com.vibeamp.android.model.AudioFrame
import com.vibeamp.android.model.TrackInfo
import com.vibeamp.android.model.VibePalette
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin
import kotlin.random.Random

/**
 * Shared 60fps Hardware-Accelerated Native Canvas Renderer for:
 *  - Live Wallpaper Service (Home & Lock Screen)
 *  - Charging Stand Screen Saver (DreamService, when Art / Aurora / Spectrum is chosen)
 *
 * Supports:
 *  - MILKDROP : Audio-reactive bioluminescent warp shader + live PCM MilkDrop waveform ribbons & beat rings
 *  - ART      : Circular pulsing Album Art + 64-bar mirrored Halo radial spectrum & beat shockwaves
 *  - AURORA   : 6 layered volumetric Northern Lights silk ribbons + twinkling OLED starfield
 *  - SPECTRUM : 24-band Studio LED bars with floating peak caps & floor glass reflection
 */
class AmbientSurfaceRenderer {

    private val milkWarpShader: RuntimeShader = AgslShaders.createMilkWarpShader()
    private val shaderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { shader = milkWarpShader }

    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val bitmapPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

    // Halo Art Reactor state
    private val haloBars = FloatArray(64)
    private val haloPeaks = FloatArray(64)
    private val swRadii = FloatArray(5)
    private val swAlphas = FloatArray(5)
    private var nextSw = 0
    private var lastBeatMs = 0L
    private var lastBass = 0f

    // Spectrum state
    private val specPeaks = FloatArray(24)
    private val specVels = FloatArray(24)

    // Aurora state
    private val auroraBands = FloatArray(24)
    private val auroraYs = FloatArray(36)
    private val starX = FloatArray(56) { Random.nextFloat() }
    private val starY = FloatArray(56) { Random.nextFloat() * 0.72f }
    private val starR = FloatArray(56) { 1.4f + Random.nextFloat() * 2.2f }
    private val starPhase = FloatArray(56) { Random.nextFloat() * 6.283f }

    // Reusable paths & rects (zero per-frame GC churn!)
    private val pathA = Path()
    private val pathB = Path()
    private val clipPath = Path()
    private val rectF = RectF()

    fun draw(
        canvas: Canvas,
        mode: AmbientVisualMode,
        width: Float,
        height: Float,
        audio: AudioFrame,
        palette: VibePalette,
        track: TrackInfo,
        touchX: Float,
        touchY: Float
    ) {
        when (mode) {
            AmbientVisualMode.MILKDROP -> drawMilkDropNative(canvas, width, height, audio, palette, touchX, touchY)
            AmbientVisualMode.ART -> drawHaloArt(canvas, width, height, audio, palette, track)
            AmbientVisualMode.AURORA -> drawAurora(canvas, width, height, audio, palette)
            AmbientVisualMode.SPECTRUM -> drawSpectrum(canvas, width, height, audio, palette)
        }
    }

    private fun drawMilkDropNative(
        canvas: Canvas,
        w: Float,
        h: Float,
        audio: AudioFrame,
        palette: VibePalette,
        touchX: Float,
        touchY: Float
    ) {
        // 1. Vibrant audio-reactive MilkDrop cellular plasma GPU shader
        AgslShaders.updateMilkWarpUniforms(milkWarpShader, w, h, audio, palette, touchX, touchY)
        shaderPaint.shader = milkWarpShader
        canvas.drawRect(0f, 0f, w, h, shaderPaint)

        // 2. Classic MilkDrop glowing circular + horizon live PCM waveform ribbons!
        val cx = w * 0.5f
        val cy = h * 0.5f
        val minDim = min(w, h)
        val raw = audio.rawWave1024
        val ft = audio.flowTime
        val bass = audio.bass
        val vibArgb = palette.vibrant.toArgb()
        val priArgb = palette.primary.toArgb()

        // Circular warped MilkDrop audio loop
        val pts = 96
        val baseR = minDim * (0.24f + bass * 0.08f)
        pathA.reset()
        for (i in 0..pts) {
            val idx = (i % pts) * (raw.size / pts)
            val s = (((raw[idx.coerceIn(0, raw.lastIndex)].toInt() and 0xFF) - 128) / 128f)
            val angle = (i.toFloat() / pts) * 6.283185f + ft * 0.45f
            val r = baseR + s * minDim * (0.12f + bass * 0.14f) + sin(angle * 3f - ft * 2f) * minDim * 0.025f
            val x = cx + cos(angle) * r
            val y = cy + sin(angle) * r
            if (i == 0) pathA.moveTo(x, y) else pathA.lineTo(x, y)
        }
        pathA.close()

        strokePaint.color = withAlpha(vibArgb, (90 + (bass * 110).toInt()).coerceIn(60, 210))
        strokePaint.strokeWidth = 18f
        canvas.drawPath(pathA, strokePaint)

        strokePaint.color = withAlpha(priArgb, 225)
        strokePaint.strokeWidth = 6f
        canvas.drawPath(pathA, strokePaint)

        strokePaint.color = AndroidColor.argb(230, 255, 255, 255)
        strokePaint.strokeWidth = 2.2f
        canvas.drawPath(pathA, strokePaint)

        // Subtle secondary counter-rotating symmetry wave
        pathB.reset()
        val r2Base = minDim * (0.35f + audio.mid * 0.06f)
        for (i in 0..pts) {
            val idx = ((pts - (i % pts)) % pts) * (raw.size / pts)
            val s = (((raw[idx.coerceIn(0, raw.lastIndex)].toInt() and 0xFF) - 128) / 128f)
            val angle = (i.toFloat() / pts) * 6.283185f - ft * 0.30f
            val r = r2Base + s * minDim * 0.08f
            val x = cx + cos(angle) * r
            val y = cy + sin(angle) * r
            if (i == 0) pathB.moveTo(x, y) else pathB.lineTo(x, y)
        }
        pathB.close()
        strokePaint.color = withAlpha(palette.tertiary.toArgb(), (75 + (audio.treble * 110).toInt()).coerceIn(55, 195))
        strokePaint.strokeWidth = 4.5f
        canvas.drawPath(pathB, strokePaint)
    }

    private fun drawHaloArt(
        canvas: Canvas,
        w: Float,
        h: Float,
        audio: AudioFrame,
        palette: VibePalette,
        track: TrackInfo
    ) {
        canvas.drawColor(AndroidColor.rgb(4, 4, 9))

        val cx = w * 0.5f
        val cy = h * 0.5f
        val minDim = min(w, h)
        val bass = audio.bass
        val mid = audio.mid
        val treble = audio.treble
        val ft = audio.flowTime
        val priArgb = palette.primary.toArgb()
        val secArgb = palette.secondary.toArgb()
        val vibArgb = palette.vibrant.toArgb()
        val terArgb = palette.tertiary.toArgb()

        // Trigger expanding shockwaves on kicks
        val nowMs = System.currentTimeMillis()
        val bassJump = bass - lastBass
        lastBass = bass
        if ((audio.isBeat || bassJump > 0.14f) && bass > 0.18f && (nowMs - lastBeatMs) > 220L) {
            lastBeatMs = nowMs
            val idx = nextSw % swRadii.size
            swRadii[idx] = 0.23f
            swAlphas[idx] = (0.75f + bass * 0.25f).coerceAtMost(1f)
            nextSw++
        }

        // 1. Ambient radial halo glow behind center
        val ambR = (minDim * (0.48f + bass * 0.18f)).coerceAtLeast(10f)
        fillPaint.shader = RadialGradient(
            cx, cy, ambR,
            intArrayOf(
                withAlpha(priArgb, (85 + (bass * 75).toInt()).coerceIn(60, 175)),
                withAlpha(secArgb, (35 + (mid * 35).toInt()).coerceIn(25, 95)),
                AndroidColor.TRANSPARENT
            ),
            floatArrayOf(0f, 0.55f, 1f),
            Shader.TileMode.CLAMP
        )
        canvas.drawCircle(cx, cy, ambR, fillPaint)
        fillPaint.shader = null

        // 2. Expanding beat shockwave rings
        for (i in swRadii.indices) {
            if (swAlphas[i] > 0.01f) {
                swRadii[i] += 0.012f + bass * 0.01f
                swAlphas[i] *= 0.94f
                val r = minDim * swRadii[i]
                strokePaint.color = withAlpha(if (i % 2 == 0) vibArgb else terArgb, (swAlphas[i] * 75f).toInt())
                strokePaint.strokeWidth = 14f
                canvas.drawCircle(cx, cy, r, strokePaint)
                strokePaint.color = AndroidColor.argb((swAlphas[i] * 200f).toInt().coerceIn(0, 255), 255, 255, 255)
                strokePaint.strokeWidth = 2.6f
                canvas.drawCircle(cx, cy, r, strokePaint)
            }
        }

        // 3. Orbiting high-speed light comets
        val orbitR = minDim * (0.37f + bass * 0.045f)
        for (c in 0 until 8) {
            val speed = (if (c % 2 == 0) 0.55f else -0.42f) * (1f + mid * 0.6f)
            val startDeg = ((ft * speed * 52f + c * 45f) % 360f)
            val sweepDeg = 18f + treble * 26f
            val ro = orbitR + (c % 3) * minDim * 0.032f
            rectF.set(cx - ro, cy - ro, cx + ro, cy + ro)
            strokePaint.color = withAlpha(if (c % 2 == 0) vibArgb else terArgb, (65 + (treble * 95).toInt()).coerceIn(50, 175))
            strokePaint.strokeWidth = 5f
            canvas.drawArc(rectF, startDeg, sweepDeg, false, strokePaint)
        }

        // 4. 64-bar mirrored radial spectrum spikes
        val barCount = 64
        val baseR = minDim * (0.215f + bass * 0.030f)
        val maxSpike = minDim * 0.20f
        val bands = audio.bands24
        for (i in 0 until barCount) {
            val sym = if (i < barCount / 2) i else (barCount - 1 - i)
            val bandF = (sym.toFloat() / (barCount / 2f)) * (bands.size - 1)
            val b0 = bandF.toInt().coerceIn(0, bands.lastIndex)
            val b1 = (b0 + 1).coerceIn(0, bands.lastIndex)
            val frac = bandF - b0
            val rawE = (bands[b0] * (1f - frac) + bands[b1] * frac).coerceIn(0f, 1f)

            val cur = haloBars[i]
            val next = if (rawE > cur) cur + (rawE - cur) * 0.58f else cur + (rawE - cur) * 0.18f
            haloBars[i] = next
            if (next >= haloPeaks[i]) haloPeaks[i] = next else haloPeaks[i] = (haloPeaks[i] - 0.012f).coerceAtLeast(0f)

            val angle = ((i.toFloat() / barCount) * 6.283185f - 1.570796f + ft * 0.08f)
            val ca = cos(angle)
            val sa = sin(angle)
            val spikeOut = (0.04f + next * 0.96f) * maxSpike
            val spikeIn = next * minDim * 0.024f

            val sx = cx + ca * (baseR - spikeIn)
            val sy = cy + sa * (baseR - spikeIn)
            val ex = cx + ca * (baseR + spikeOut)
            val ey = cy + sa * (baseR + spikeOut)

            val barColor = lerpArgb(priArgb, vibArgb, sym.toFloat() / (barCount / 2f))
            strokePaint.color = withAlpha(barColor, 72)
            strokePaint.strokeWidth = 10f
            canvas.drawLine(sx, sy, ex, ey, strokePaint)

            strokePaint.color = withAlpha(barColor, 242)
            strokePaint.strokeWidth = 4.2f
            canvas.drawLine(sx, sy, ex, ey, strokePaint)

            val peakR = baseR + (0.04f + haloPeaks[i] * 0.96f) * maxSpike + 6f
            fillPaint.color = AndroidColor.argb((100 + haloPeaks[i] * 155f).toInt().coerceIn(90, 255), 255, 255, 255)
            canvas.drawCircle(cx + ca * peakR, cy + sa * peakR, 2.4f, fillPaint)
        }

        // 5. Centerpiece Circular Album Art (or luminous core if no artwork)
        val artR = baseR * 0.92f
        val bmp: Bitmap? = track.artwork
        canvas.save()
        clipPath.reset()
        clipPath.addCircle(cx, cy, artR, Path.Direction.CW)
        canvas.clipPath(clipPath)
        if (bmp != null && !bmp.isRecycled) {
            rectF.set(cx - artR, cy - artR, cx + artR, cy + artR)
            canvas.drawBitmap(bmp, null, rectF, bitmapPaint)
        } else {
            fillPaint.shader = RadialGradient(
                cx, cy, artR.coerceAtLeast(10f),
                intArrayOf(withAlpha(vibArgb, 185), withAlpha(priArgb, 110), AndroidColor.rgb(10, 10, 18)),
                floatArrayOf(0f, 0.55f, 1f),
                Shader.TileMode.CLAMP
            )
            canvas.drawCircle(cx, cy, artR, fillPaint)
            fillPaint.shader = null
        }
        canvas.restore()

        // Glowing Bezel Ring
        strokePaint.color = withAlpha(vibArgb, (95 + (bass * 115).toInt()).coerceIn(90, 225))
        strokePaint.strokeWidth = 7.5f
        canvas.drawCircle(cx, cy, baseR, strokePaint)
        strokePaint.color = AndroidColor.argb(215, 255, 255, 255)
        strokePaint.strokeWidth = 2f
        canvas.drawCircle(cx, cy, baseR, strokePaint)
    }

    private fun drawAurora(
        canvas: Canvas,
        w: Float,
        h: Float,
        audio: AudioFrame,
        palette: VibePalette
    ) {
        val ft = audio.flowTime
        val bass = audio.bass
        val mid = audio.mid
        val treble = audio.treble

        for (i in 0 until 24) {
            val target = audio.bands24[i].coerceIn(0f, 1f)
            auroraBands[i] += (target - auroraBands[i]) * 0.22f
        }

        // Deep OLED night sky
        fillPaint.shader = LinearGradient(
            0f, 0f, 0f, h,
            intArrayOf(AndroidColor.rgb(5, 8, 20), AndroidColor.rgb(3, 5, 12), AndroidColor.rgb(2, 2, 6)),
            floatArrayOf(0f, 0.55f, 1f),
            Shader.TileMode.CLAMP
        )
        canvas.drawRect(0f, 0f, w, h, fillPaint)
        fillPaint.shader = null

        // Twinkling starfield
        for (i in starX.indices) {
            val tw = 0.35f + 0.65f * (0.5f + 0.5f * sin(ft * 2.4f + starPhase[i]))
            val a = (tw * (0.35f + treble * 0.65f) * 255f).toInt().coerceIn(20, 240)
            fillPaint.color = AndroidColor.argb(a, 255, 255, 255)
            canvas.drawCircle(starX[i] * w, starY[i] * h, starR[i] * (1f + treble * 0.3f), fillPaint)
        }

        val ribbonColors = intArrayOf(
            AndroidColor.rgb(0, 245, 212),
            palette.tertiary.toArgb(),
            palette.primary.toArgb(),
            AndroidColor.rgb(123, 44, 191),
            palette.vibrant.toArgb(),
            palette.secondary.toArgb()
        )
        val pts = auroraYs.size
        val stepX = w / (pts - 1)
        val ys = auroraYs

        for (r in 0 until 6) {
            val cArgb = ribbonColors[r % ribbonColors.size]
            val yAnchor = h * (0.28f + r * 0.105f)
            val speed = 0.65f + r * 0.18f
            val freq = 2.4f + r * 0.55f
            val ribbonH = h * (0.19f + bass * 0.11f + (r % 2) * 0.05f)

            for (i in 0 until pts) {
                val u = i.toFloat() / (pts - 1)
                val e = auroraBands[((u * 23f).toInt() + r * 3) % 24]
                val env = sin(u * 3.1415926f)
                val w1 = sin(u * freq * 3.14159f + ft * speed + r * 1.3f)
                val w2 = cos(u * freq * 1.8f * 3.14159f - ft * speed * 0.72f + r * 2.1f)
                val lift = (e * h * 0.15f + bass * h * 0.05f) * (0.35f + 0.65f * env)
                ys[i] = yAnchor + (w1 * 32f + w2 * 20f) * (0.7f + mid * 0.9f) - lift
            }

            pathA.reset()
            pathB.reset()
            pathA.moveTo(0f, ys[0])
            pathB.moveTo(0f, ys[0])
            for (i in 1 until pts) {
                val px = (i - 1) * stepX
                val py = ys[i - 1]
                val x = i * stepX
                val y = ys[i]
                val mx = (px + x) * 0.5f
                val my = (py + y) * 0.5f
                pathA.quadTo(px, py, mx, my)
                pathB.quadTo(px, py, mx, my)
            }
            pathA.lineTo(w, ys[pts - 1])
            pathB.lineTo(w, ys[pts - 1])
            pathB.lineTo(w, yAnchor + ribbonH)
            pathB.lineTo(0f, yAnchor + ribbonH)
            pathB.close()

            fillPaint.shader = LinearGradient(
                0f, yAnchor - h * 0.16f, 0f, yAnchor + ribbonH,
                intArrayOf(
                    withAlpha(cArgb, (85 + (bass * 65).toInt()).coerceIn(60, 165)),
                    withAlpha(cArgb, (35 + (mid * 25).toInt()).coerceIn(25, 80)),
                    AndroidColor.TRANSPARENT
                ),
                floatArrayOf(0f, 0.45f, 1f),
                Shader.TileMode.CLAMP
            )
            canvas.drawPath(pathB, fillPaint)
            fillPaint.shader = null

            strokePaint.color = withAlpha(cArgb, (90 + (treble * 90).toInt()).coerceIn(75, 190))
            strokePaint.strokeWidth = 13f
            canvas.drawPath(pathA, strokePaint)

            strokePaint.color = AndroidColor.argb((140 + (treble * 105).toInt()).coerceIn(130, 245), 255, 255, 255)
            strokePaint.strokeWidth = 2.4f
            canvas.drawPath(pathA, strokePaint)
        }
    }

    private fun drawSpectrum(
        canvas: Canvas,
        w: Float,
        h: Float,
        audio: AudioFrame,
        palette: VibePalette
    ) {
        canvas.drawColor(AndroidColor.rgb(5, 6, 12))
        val priArgb = palette.primary.toArgb()
        val secArgb = palette.secondary.toArgb()
        val vibArgb = palette.vibrant.toArgb()

        // Subtle ambient glow
        val bgR = (min(w, h) * 0.72f).coerceAtLeast(10f)
        fillPaint.shader = RadialGradient(
            w * 0.5f, h * 0.62f, bgR,
            intArrayOf(withAlpha(priArgb, 65), AndroidColor.TRANSPARENT),
            floatArrayOf(0f, 1f),
            Shader.TileMode.CLAMP
        )
        canvas.drawRect(0f, 0f, w, h, fillPaint)
        fillPaint.shader = null

        val padX = w * 0.055f
        val usableW = w - padX * 2f
        val count = 24
        val gap = (usableW * 0.016f).coerceAtLeast(6f)
        val barW = ((usableW - gap * (count - 1)) / count).coerceAtLeast(6f)
        val bottomY = h * 0.84f
        val maxH = h * 0.56f

        val barGrad = LinearGradient(
            0f, bottomY - maxH, 0f, bottomY,
            intArrayOf(secArgb, vibArgb, priArgb),
            floatArrayOf(0f, 0.45f, 1f),
            Shader.TileMode.CLAMP
        )
        val reflGrad = LinearGradient(
            0f, bottomY + 3f, 0f, bottomY + maxH * 0.22f,
            intArrayOf(withAlpha(priArgb, 75), AndroidColor.TRANSPARENT),
            floatArrayOf(0f, 1f),
            Shader.TileMode.CLAMP
        )

        strokePaint.color = AndroidColor.argb(40, 255, 255, 255)
        strokePaint.strokeWidth = 2f
        canvas.drawLine(padX, bottomY + 2f, w - padX, bottomY + 2f, strokePaint)

        for (i in 0 until count) {
            val bh = (audio.bands24[i].coerceIn(0.02f, 1f) * maxH).coerceAtLeast(8f)
            val x = padX + i * (barW + gap)
            val y = bottomY - bh

            if (bh >= specPeaks[i]) {
                specPeaks[i] = bh
                specVels[i] = 0f
            } else {
                specVels[i] += 0.45f
                specPeaks[i] = (specPeaks[i] - specVels[i]).coerceAtLeast(0f)
            }

            fillPaint.shader = barGrad
            rectF.set(x, y, x + barW, bottomY)
            canvas.drawRoundRect(rectF, barW * 0.3f, barW * 0.3f, fillPaint)

            val reflH = (bh * 0.20f).coerceAtMost(h - bottomY - 6f).coerceAtLeast(0f)
            if (reflH > 2f) {
                fillPaint.shader = reflGrad
                rectF.set(x, bottomY + 4f, x + barW, bottomY + 4f + reflH)
                canvas.drawRoundRect(rectF, barW * 0.25f, barW * 0.25f, fillPaint)
            }
            fillPaint.shader = null

            val py = bottomY - specPeaks[i] - 6f
            fillPaint.color = AndroidColor.WHITE
            rectF.set(x, py, x + barW, py + 4f)
            canvas.drawRoundRect(rectF, 2f, 2f, fillPaint)
        }

        // LED horizontal slits
        fillPaint.color = AndroidColor.argb(135, 5, 6, 12)
        val segs = 18
        val segH = maxH / segs
        for (s in 1 until segs) {
            val sy = bottomY - s * segH
            canvas.drawRect(padX, sy, w - padX, sy + 2.5f, fillPaint)
        }
    }

    private fun withAlpha(argb: Int, alpha: Int): Int {
        return AndroidColor.argb(
            alpha.coerceIn(0, 255),
            AndroidColor.red(argb),
            AndroidColor.green(argb),
            AndroidColor.blue(argb)
        )
    }

    private fun lerpArgb(c0: Int, c1: Int, t: Float): Int {
        val f = t.coerceIn(0f, 1f)
        val r = (AndroidColor.red(c0) + (AndroidColor.red(c1) - AndroidColor.red(c0)) * f).toInt()
        val g = (AndroidColor.green(c0) + (AndroidColor.green(c1) - AndroidColor.green(c0)) * f).toInt()
        val b = (AndroidColor.blue(c0) + (AndroidColor.blue(c1) - AndroidColor.blue(c0)) * f).toInt()
        return AndroidColor.rgb(r, g, b)
    }
}
