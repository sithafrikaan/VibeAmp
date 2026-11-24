package com.vibeamp.android.visualizers

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vibeamp.android.model.ArtStyle
import com.vibeamp.android.model.AudioFrame
import com.vibeamp.android.model.LyricLine
import com.vibeamp.android.model.PlasmaPreset
import com.vibeamp.android.model.TrackInfo
import com.vibeamp.android.model.VibePalette
import com.vibeamp.android.model.VisualizerMode
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

/**
 * Unified 120Hz Native Visualizer Stage
 * Hosts all 10 native visualizers (4 AGSL GPU shaders + 4 native Canvas engines + Art Focus + Synced Lyrics)
 * with touch-first gestures: swipe left/right to cycle presets, double-tap to favorite, tap to toggle HUD!
 */
@Composable
fun VisualizerStage(
    mode: VisualizerMode,
    audio: AudioFrame,
    palette: VibePalette,
    track: TrackInfo,
    preset: PlasmaPreset,
    lyrics: List<LyricLine>,
    lyricsLoading: Boolean,
    currentPositionMs: Long,
    isImmersive: Boolean,
    hudVisible: Boolean = true,
    artStyle: ArtStyle = ArtStyle.HALO,
    milkCommandNonce: Long,
    pendingMilkCommand: MilkDropCommand?,
    onMilkPresetsReady: (List<String>, String) -> Unit,
    onMilkPresetChanged: (String) -> Unit,
    onTapStage: () -> Unit,
    onDoubleTapStage: () -> Unit,
    onSwipeNext: () -> Unit,
    onSwipePrev: () -> Unit,
    onSeekLyricMs: (Long) -> Unit,
    modifier: Modifier = Modifier
) {
    var touchX by remember { mutableFloatStateOf(540f) }
    var touchY by remember { mutableFloatStateOf(960f) }
    var dragAccum by remember { mutableFloatStateOf(0f) }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(Color(0xFF07070B))
    ) {
        // Keep Real Butterchurn MilkDrop 2 mounted when selected (pauses at 0% GPU when hidden)
        if (mode == VisualizerMode.PLASMA_ORGANIC) {
            MilkDropWebViewSurface(
                audio = audio,
                isActive = true,
                commandNonce = milkCommandNonce,
                pendingCommand = pendingMilkCommand,
                onPresetsReady = onMilkPresetsReady,
                onPresetChanged = onMilkPresetChanged,
                modifier = Modifier.fillMaxSize()
            )
        } else if (mode.isAgsl) {
            AgslVisualizerCanvas(
                mode = mode,
                audio = audio,
                palette = palette,
                preset = preset,
                touchX = touchX,
                touchY = touchY
            )
        } else if (mode == VisualizerMode.AURORA_SILK) {
            AuroraSilkCanvas(audio = audio, palette = palette)
        } else if (mode == VisualizerMode.SPECTRUM_LED) {
            SpectrumLedCanvas(audio = audio, palette = palette, isImmersive = isImmersive, hudVisible = hudVisible)
        } else if (mode == VisualizerMode.CRT_SCOPE) {
            CrtOscilloscopeCanvas(audio = audio, palette = palette, isImmersive = isImmersive, hudVisible = hudVisible)
        } else if (mode == VisualizerMode.MATRIX_RAIN) {
            MatrixRainCanvas(audio = audio)
        } else if (mode == VisualizerMode.ART_FOCUS) {
            if (artStyle == ArtStyle.HALO) {
                HaloReactorCanvas(
                    track = track,
                    audio = audio,
                    palette = palette,
                    isImmersive = isImmersive,
                    hudVisible = hudVisible
                )
            } else {
                ArtFocusStage(track = track, audio = audio, palette = palette, isImmersive = isImmersive, hudVisible = hudVisible)
            }
        } else if (mode == VisualizerMode.SYNCED_LYRICS) {
            SyncedLyricsStage(
                lyrics = lyrics,
                lyricsLoading = lyricsLoading,
                currentPositionMs = currentPositionMs,
                palette = palette,
                audio = audio,
                onTapStage = onTapStage,
                onSeekLyricMs = onSeekLyricMs
            )
        }

        // Transparent native gesture layer on top of visualizers (except Lyrics which scrolls itself!)
        if (mode != VisualizerMode.SYNCED_LYRICS) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .pointerInput(mode) {
                        detectTapGestures(
                            onTap = { off ->
                                touchX = off.x
                                touchY = off.y
                                onTapStage()
                            },
                            onDoubleTap = { off ->
                                touchX = off.x
                                touchY = off.y
                                onDoubleTapStage()
                            }
                        )
                    }
                    .pointerInput(mode) {
                        detectHorizontalDragGestures(
                            onDragStart = { dragAccum = 0f },
                            onHorizontalDrag = { change, dragAmount ->
                                touchX = change.position.x
                                touchY = change.position.y
                                dragAccum += dragAmount
                            },
                            onDragEnd = {
                                if (dragAccum < -90f) onSwipeNext()
                                else if (dragAccum > 90f) onSwipePrev()
                                dragAccum = 0f
                            }
                        )
                    }
            )
        }
    }
}

@Composable
fun AgslVisualizerCanvas(
    mode: VisualizerMode,
    audio: AudioFrame,
    palette: VibePalette,
    preset: PlasmaPreset,
    touchX: Float,
    touchY: Float,
    modifier: Modifier = Modifier
) {
    val shader = remember(mode) { AgslShaders.createShaderForMode(mode) }
    val nativePaint = remember(mode) { android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG) }

    // Drawing via nativeCanvas with fresh Paint.shader guarantees Skia/Vulkan refreshes
    // EVERY audio uniform on EVERY 120Hz frame (fixes Compose ShaderBrush caching!)
    Canvas(modifier = modifier.fillMaxSize()) {
        AgslShaders.updateUniforms(
            shader = shader,
            mode = mode,
            width = size.width,
            height = size.height,
            audio = audio,
            palette = palette,
            touchX = touchX,
            touchY = touchY,
            preset = preset
        )
        nativePaint.shader = shader
        drawIntoCanvas { canvas ->
            canvas.nativeCanvas.drawRect(0f, 0f, size.width, size.height, nativePaint)
        }
    }
}

@Composable
fun UltraBlurBackdrop(
    audio: AudioFrame,
    palette: VibePalette,
    modifier: Modifier = Modifier
) {
    val shader = remember { AgslShaders.createShaderForMode(VisualizerMode.ART_FOCUS) }
    val nativePaint = remember { android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG) }
    Canvas(modifier = modifier.fillMaxSize()) {
        AgslShaders.updateUniforms(
            shader = shader,
            mode = VisualizerMode.ART_FOCUS,
            width = size.width,
            height = size.height,
            audio = audio,
            palette = palette,
            touchX = size.width * 0.5f,
            touchY = size.height * 0.5f
        )
        nativePaint.shader = shader
        drawIntoCanvas { canvas ->
            canvas.nativeCanvas.drawRect(0f, 0f, size.width, size.height, nativePaint)
        }
    }
}

@Composable
private fun SpectrumLedCanvas(
    audio: AudioFrame,
    palette: VibePalette,
    isImmersive: Boolean,
    hudVisible: Boolean
) {
    val peakCaps = remember { FloatArray(24) }
    val peakVels = remember { FloatArray(24) }
    val deckShowing = isImmersive && hudVisible
    val bottomRatio by animateFloatAsState(
        targetValue = if (deckShowing) 0.72f else 0.90f,
        animationSpec = tween(260),
        label = "specBottom"
    )
    val maxHRatio by animateFloatAsState(
        targetValue = if (deckShowing) 0.52f else 0.76f,
        animationSpec = tween(260),
        label = "specMaxH"
    )

    Box(Modifier.fillMaxSize()) {
        UltraBlurBackdrop(audio = audio, palette = palette)
        Canvas(Modifier.fillMaxSize().padding(horizontal = 16.dp, vertical = 14.dp)) {
            val bands = audio.bands24
            val count = bands.size
            val gap = 6.dp.toPx()
            val barW = ((size.width - gap * (count - 1)) / count).coerceAtLeast(4f)
            val maxH = size.height * maxHRatio
            val bottomY = size.height * bottomRatio

            val grad = Brush.verticalGradient(
                colors = listOf(palette.secondary, palette.vibrant, palette.primary),
                startY = bottomY - maxH,
                endY = bottomY
            )
            val reflectionGrad = Brush.verticalGradient(
                colors = listOf(palette.primary.copy(alpha = 0.24f), Color.Transparent),
                startY = bottomY + 3f,
                endY = bottomY + maxH * 0.20f
            )

            // Subtle floor horizon hairline
            drawLine(
                color = Color.White.copy(alpha = 0.14f),
                start = Offset(0f, bottomY + 1.5f),
                end = Offset(size.width, bottomY + 1.5f),
                strokeWidth = 1.5f
            )

            for (i in 0 until count) {
                val h = (bands[i].coerceIn(0.02f, 1f) * maxH).coerceAtLeast(6f)
                val x = i * (barW + gap)
                val y = bottomY - h

                if (h >= peakCaps[i]) {
                    peakCaps[i] = h
                    peakVels[i] = 0f
                } else {
                    peakVels[i] += 0.35f
                    peakCaps[i] = (peakCaps[i] - peakVels[i]).coerceAtLeast(0f)
                }

                // Main LED bar
                drawRoundRect(
                    brush = grad,
                    topLeft = Offset(x, y),
                    size = Size(barW, h),
                    cornerRadius = CornerRadius(barW * 0.35f, barW * 0.35f)
                )

                // Sleek glass floor reflection beneath baseline
                val reflH = (h * 0.18f).coerceAtMost(size.height - bottomY - 4f).coerceAtLeast(0f)
                if (reflH > 2f) {
                    drawRoundRect(
                        brush = reflectionGrad,
                        topLeft = Offset(x, bottomY + 3f),
                        size = Size(barW, reflH),
                        cornerRadius = CornerRadius(barW * 0.25f, barW * 0.25f)
                    )
                }

                // Peak cap glow + white LED cap
                val peakY = bottomY - peakCaps[i] - 5f
                drawRoundRect(
                    color = palette.vibrant.copy(alpha = 0.45f),
                    topLeft = Offset(x - 2f, peakY - 3f),
                    size = Size(barW + 4f, 9f),
                    cornerRadius = CornerRadius(4f, 4f)
                )
                drawRoundRect(
                    color = Color.White,
                    topLeft = Offset(x, peakY),
                    size = Size(barW, 3.5f),
                    cornerRadius = CornerRadius(2f, 2f)
                )
            }

            // Hardware LED horizontal segment slits
            val segments = 20
            val segH = maxH / segments
            for (s in 1 until segments) {
                val sy = bottomY - s * segH
                drawRect(
                    color = Color(0x8807070B),
                    topLeft = Offset(0f, sy),
                    size = Size(size.width, 2.2f)
                )
            }
        }
    }
}

@Composable
private fun CrtOscilloscopeCanvas(
    audio: AudioFrame,
    palette: VibePalette,
    isImmersive: Boolean,
    hudVisible: Boolean
) {
    // Persistent temporal smoothing buffer (96 clean samples) for calm, liquid studio CRT phosphor!
    val smoothed = remember { FloatArray(96) }
    val trail = remember { FloatArray(96) }
    val centerRatio by animateFloatAsState(
        targetValue = if (isImmersive && hudVisible) 0.42f else 0.50f,
        animationSpec = tween(260),
        label = "scopeCenter"
    )

    Canvas(Modifier.fillMaxSize().background(Color(0xFF06060B))) {
        val w = size.width
        val h = size.height
        val cy = h * centerRatio

        // Studio CRT Reticle Grid
        val gridColor = Color.White.copy(alpha = 0.06f)
        for (i in 1 until 6) {
            val y = (h / 6f) * i
            drawLine(gridColor, Offset(0f, y), Offset(w, y), strokeWidth = 1f)
        }
        for (j in 1 until 8) {
            val x = (w / 8f) * j
            drawLine(gridColor, Offset(x, 0f), Offset(x, h), strokeWidth = 1f)
        }
        drawLine(Color.White.copy(alpha = 0.14f), Offset(0f, cy), Offset(w, cy), strokeWidth = 1.5f)
        drawLine(Color.White.copy(alpha = 0.14f), Offset(w * 0.5f, 0f), Offset(w * 0.5f, h), strokeWidth = 1.5f)

        // 1. Rising-edge zero-crossing trigger lock on raw 1024-byte PCM -> stops frantic phase jumping!
        val raw = audio.rawWave1024
        var triggerIdx = 0
        var bestSlope = -1f
        val searchLimit = (raw.size - 400).coerceAtLeast(1)
        for (i in 8 until searchLimit) {
            val prev = ((raw[i - 1].toInt() and 0xFF) - 128) / 128f
            val cur = ((raw[i].toInt() and 0xFF) - 128) / 128f
            if (prev <= 0f && cur > 0f) {
                val slope = cur - prev
                if (slope > bestSlope) {
                    bestSlope = slope
                    triggerIdx = i
                }
            }
        }

        // 2. Sample 384 PCM points (4x oversampled into 96 screen points) + 5-tap Gaussian low-pass filter
        val pts = smoothed.size
        val windowSamples = 384
        val rawDown = FloatArray(pts)
        for (i in 0 until pts) {
            val srcStart = triggerIdx + (i * windowSamples) / pts
            var sum = 0f
            for (k in 0 until 4) {
                val idx = (srcStart + k).coerceIn(0, raw.lastIndex)
                sum += ((raw[idx].toInt() and 0xFF) - 128) / 128f
            }
            rawDown[i] = sum * 0.25f
        }

        for (i in 0 until pts) {
            val m2 = rawDown[(i - 2).coerceAtLeast(0)]
            val m1 = rawDown[(i - 1).coerceAtLeast(0)]
            val c0 = rawDown[i]
            val p1 = rawDown[(i + 1).coerceAtMost(pts - 1)]
            val p2 = rawDown[(i + 2).coerceAtMost(pts - 1)]
            val spatial = m2 * 0.10f + m1 * 0.20f + c0 * 0.40f + p1 * 0.20f + p2 * 0.10f

            // Taper edges gently into the reticle for a polished, readable ribbon
            val edgeTaper = kotlin.math.sin((i.toFloat() / (pts - 1)) * Math.PI).toFloat().coerceIn(0f, 1f)
            val target = spatial * (0.28f + 0.72f * edgeTaper)

            // Phosphor persistence trail + liquid exponential temporal smoothing
            trail[i] += (smoothed[i] - trail[i]) * 0.14f
            smoothed[i] += (target - smoothed[i]) * 0.26f
        }

        val amp = h * if (isImmersive && hudVisible) 0.21f else 0.26f
        val step = w / (pts - 1).coerceAtLeast(1)

        // Build smooth quadratic Bezier path for ghost phosphor trail & main beam
        val trailPath = Path()
        val mainPath = Path()
        for (i in 0 until pts) {
            val x = i * step
            val ty = cy + trail[i] * amp
            val my = cy + smoothed[i] * amp
            if (i == 0) {
                trailPath.moveTo(x, ty)
                mainPath.moveTo(x, my)
            } else {
                val px = (i - 1) * step
                val pty = cy + trail[i - 1] * amp
                val pmy = cy + smoothed[i - 1] * amp
                val mx = (px + x) * 0.5f
                trailPath.quadraticTo(px, pty, mx, (pty + ty) * 0.5f)
                mainPath.quadraticTo(px, pmy, mx, (pmy + my) * 0.5f)
            }
        }
        trailPath.lineTo(w, cy + trail[pts - 1] * amp)
        mainPath.lineTo(w, cy + smoothed[pts - 1] * amp)

        // Authentic 4-pass studio CRT phosphor beam (ghost persistence + wide halo + vibrant core + hot white filament)
        drawPath(trailPath, color = palette.primary.copy(alpha = 0.22f), style = Stroke(width = 10f, cap = StrokeCap.Round, join = StrokeJoin.Round))
        drawPath(mainPath, color = palette.vibrant.copy(alpha = 0.22f), style = Stroke(width = 24f, cap = StrokeCap.Round, join = StrokeJoin.Round))
        drawPath(mainPath, color = palette.vibrant.copy(alpha = 0.88f), style = Stroke(width = 6.5f, cap = StrokeCap.Round, join = StrokeJoin.Round))
        drawPath(mainPath, color = Color.White, style = Stroke(width = 2.2f, cap = StrokeCap.Round, join = StrokeJoin.Round))
    }
}

// =============================================================================
// NEW FLAGSHIP VISUALIZER #1: HALO — 3D RADIAL AUDIO REACTOR & BEAT SHOCKWAVES
// =============================================================================
private data class BeatShockwave(
    var radiusFraction: Float = 0.22f,
    var alpha: Float = 0f,
    var useVibrant: Boolean = true
)

@Composable
private fun HaloReactorCanvas(
    track: TrackInfo,
    audio: AudioFrame,
    palette: VibePalette,
    isImmersive: Boolean,
    hudVisible: Boolean
) {
    val smoothedBars = remember { FloatArray(64) }
    val peakBars = remember { FloatArray(64) }
    val shockwaves = remember { Array(6) { BeatShockwave() } }
    var nextWaveIdx by remember { mutableIntStateOf(0) }
    var lastBeatTimeMs by remember { mutableLongStateOf(0L) }
    var lastBass by remember { mutableFloatStateOf(0f) }

    val centerYRatio by animateFloatAsState(
        targetValue = if (isImmersive && hudVisible) 0.42f else 0.50f,
        animationSpec = tween(260),
        label = "haloCenter"
    )

    val artBitmap = remember(track.artwork) { track.artwork?.asImageBitmap() }

    Box(Modifier.fillMaxSize().background(Color(0xFF040409))) {
        Canvas(Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val cx = w * 0.5f
            val cy = h * centerYRatio
            val minDim = size.minDimension
            val bass = audio.bass
            val mid = audio.mid
            val treble = audio.treble
            val ft = audio.flowTime

            // Trigger expanding shockwave rings on sharp bass kicks / beat events
            val nowMs = System.currentTimeMillis()
            val bassJump = bass - lastBass
            lastBass = bass
            if ((audio.isBeat || bassJump > 0.14f) && bass > 0.20f && (nowMs - lastBeatTimeMs) > 220L) {
                lastBeatTimeMs = nowMs
                val sw = shockwaves[nextWaveIdx % shockwaves.size]
                sw.radiusFraction = 0.23f
                sw.alpha = (0.72f + bass * 0.28f).coerceAtMost(1f)
                sw.useVibrant = nextWaveIdx % 2 == 0
                nextWaveIdx++
            }

            // 1. Deep Ambient Radial Halo Glow (pulsing with subwoofer bass)
            val ambientR = minDim * (0.48f + bass * 0.18f)
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        palette.primary.copy(alpha = 0.34f + bass * 0.28f),
                        palette.secondary.copy(alpha = 0.14f + mid * 0.12f),
                        Color.Transparent
                    ),
                    center = Offset(cx, cy),
                    radius = ambientR
                ),
                radius = ambientR,
                center = Offset(cx, cy)
            )

            // 2. Expanding Beat Shockwave Rings
            for (sw in shockwaves) {
                if (sw.alpha > 0.01f) {
                    sw.radiusFraction += 0.012f + bass * 0.010f
                    sw.alpha *= 0.94f
                    val r = minDim * sw.radiusFraction
                    val col = if (sw.useVibrant) palette.vibrant else palette.tertiary
                    drawCircle(
                        color = col.copy(alpha = sw.alpha * 0.28f),
                        radius = r,
                        center = Offset(cx, cy),
                        style = Stroke(width = 14f)
                    )
                    drawCircle(
                        color = Color.White.copy(alpha = sw.alpha * 0.78f),
                        radius = r,
                        center = Offset(cx, cy),
                        style = Stroke(width = 2.6f)
                    )
                }
            }

            // 3. Orbiting High-Speed Light-Streak Comets
            val orbitR = minDim * (0.37f + bass * 0.045f)
            val cometCount = 8
            for (c in 0 until cometCount) {
                val speed = (if (c % 2 == 0) 0.55f else -0.42f) * (1f + mid * 0.6f)
                val baseAngleDeg = ((ft * speed * 52f + c * (360f / cometCount)) % 360f)
                val sweepDeg = 18f + treble * 26f
                val rOffset = orbitR + (c % 3) * minDim * 0.035f
                val arcCol = if (c % 2 == 0) palette.vibrant else palette.tertiary
                drawArc(
                    color = arcCol.copy(alpha = 0.24f + treble * 0.35f),
                    startAngle = baseAngleDeg,
                    sweepAngle = sweepDeg,
                    useCenter = false,
                    topLeft = Offset(cx - rOffset, cy - rOffset),
                    size = Size(rOffset * 2f, rOffset * 2f),
                    style = Stroke(width = 5f, cap = StrokeCap.Round)
                )
            }

            // 4. 64-Bar Mirrored Radial Spectrum Ring (instantaneous audio lock!)
            val barCount = 64
            val baseR = minDim * (0.215f + bass * 0.032f)
            val maxSpike = minDim * 0.21f
            val bands = audio.bands24

            for (i in 0 until barCount) {
                // Mirror left/right halves smoothly for hypnotic symmetry
                val sym = if (i < barCount / 2) i else (barCount - 1 - i)
                val bandF = (sym.toFloat() / (barCount / 2f)) * (bands.size - 1)
                val b0 = bandF.toInt().coerceIn(0, bands.lastIndex)
                val b1 = (b0 + 1).coerceIn(0, bands.lastIndex)
                val frac = bandF - b0
                val rawE = (bands[b0] * (1f - frac) + bands[b1] * frac).coerceIn(0f, 1f)

                // Fast attack, graceful release
                val cur = smoothedBars[i]
                val next = if (rawE > cur) cur + (rawE - cur) * 0.58f else cur + (rawE - cur) * 0.18f
                smoothedBars[i] = next
                if (next >= peakBars[i]) peakBars[i] = next else peakBars[i] = (peakBars[i] - 0.012f).coerceAtLeast(0f)

                val angleRad = ((i.toFloat() / barCount) * 2.0 * Math.PI - Math.PI * 0.5 + ft * 0.08).toFloat()
                val cosA = cos(angleRad)
                val sinA = sin(angleRad)

                val spikeOut = (0.04f + next * 0.96f) * maxSpike
                val spikeIn = next * minDim * 0.028f

                val startX = cx + cosA * (baseR - spikeIn)
                val startY = cy + sinA * (baseR - spikeIn)
                val endX = cx + cosA * (baseR + spikeOut)
                val endY = cy + sinA * (baseR + spikeOut)

                val tColor = sym.toFloat() / (barCount / 2f)
                val barColor = Color(
                    red = palette.primary.red * (1f - tColor) + palette.vibrant.red * tColor,
                    green = palette.primary.green * (1f - tColor) + palette.vibrant.green * tColor,
                    blue = palette.primary.blue * (1f - tColor) + palette.vibrant.blue * tColor,
                    alpha = 1f
                )

                // Soft bloom stroke + crisp inner neon stroke
                drawLine(barColor.copy(alpha = 0.28f), Offset(startX, startY), Offset(endX, endY), strokeWidth = 10f, cap = StrokeCap.Round)
                drawLine(barColor.copy(alpha = 0.95f), Offset(startX, startY), Offset(endX, endY), strokeWidth = 4.2f, cap = StrokeCap.Round)

                // Floating white-hot peak dot
                val peakR = baseR + (0.04f + peakBars[i] * 0.96f) * maxSpike + 6f
                drawCircle(
                    color = Color.White.copy(alpha = (0.4f + peakBars[i] * 0.6f).coerceIn(0f, 1f)),
                    radius = 2.4f,
                    center = Offset(cx + cosA * peakR, cy + sinA * peakR)
                )
            }

            // 5. Crisp Glowing Reactor Bezel Ring
            drawCircle(
                color = palette.vibrant.copy(alpha = 0.35f + bass * 0.45f),
                radius = baseR,
                center = Offset(cx, cy),
                style = Stroke(width = 8f)
            )
            drawCircle(
                color = Color.White.copy(alpha = 0.85f),
                radius = baseR,
                center = Offset(cx, cy),
                style = Stroke(width = 2f)
            )
        }

        // Centerpiece Circular Album Art (or Glowing Core) sized to minDimension so Portrait AND Landscape match the ring!
        BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
            val minD = minOf(maxWidth, maxHeight)
            val artSize = minD * 0.40f
            val yOffset = maxHeight * centerYRatio - artSize * 0.5f
            val xOffset = maxWidth * 0.5f - artSize * 0.5f
            val pulse = 1.0f + audio.bass * 0.10f

            Box(
                modifier = Modifier
                    .padding(start = xOffset.coerceAtLeast(0.dp), top = yOffset.coerceAtLeast(0.dp))
                    .size(artSize)
                    .graphicsLayer {
                        scaleX = pulse
                        scaleY = pulse
                    }
                    .clip(CircleShape)
                    .background(
                        Brush.radialGradient(
                            listOf(palette.vibrant.copy(alpha = 0.65f), palette.primary.copy(alpha = 0.35f), Color(0xFF0A0A12))
                        )
                    ),
                contentAlignment = Alignment.Center
            ) {
                if (artBitmap != null) {
                    Image(
                        bitmap = artBitmap,
                        contentDescription = track.title,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier.fillMaxSize().clip(CircleShape)
                    )
                } else {
                    Icon(
                        imageVector = Icons.Rounded.MusicNote,
                        contentDescription = null,
                        tint = Color.White.copy(alpha = 0.9f),
                        modifier = Modifier.size(36.dp)
                    )
                }
            }
        }
    }
}

// =============================================================================
// NEW FLAGSHIP VISUALIZER #2: AURORA — VOLUMETRIC SILK NORTHERN LIGHTS
// =============================================================================
private data class AuroraStar(val xFrac: Float, val yFrac: Float, val radius: Float, val phase: Float)

@Composable
private fun AuroraSilkCanvas(audio: AudioFrame, palette: VibePalette) {
    val stars = remember {
        List(70) {
            AuroraStar(
                xFrac = Random.nextFloat(),
                yFrac = Random.nextFloat() * 0.72f,
                radius = 1.2f + Random.nextFloat() * 2.4f,
                phase = Random.nextFloat() * 6.283f
            )
        }
    }
    val smoothBands = remember { FloatArray(24) }

    Canvas(Modifier.fillMaxSize().background(Color(0xFF03040A))) {
        val w = size.width
        val h = size.height
        val ft = audio.flowTime
        val bass = audio.bass
        val mid = audio.mid
        val treble = audio.treble

        // Smooth bands gently so silk ribbons flow like liquid northern lights
        for (i in 0 until 24) {
            val target = audio.bands24[i].coerceIn(0f, 1f)
            smoothBands[i] += (target - smoothBands[i]) * 0.22f
        }

        // Deep OLED Night Sky subtle top gradient
        drawRect(
            brush = Brush.verticalGradient(
                0.0f to Color(0xFF050814),
                0.55f to Color(0xFF03050C),
                1.0f to Color(0xFF020206)
            )
        )

        // Twinkling starfield responding to treble sparkle
        for (st in stars) {
            val tw = 0.35f + 0.65f * (0.5f + 0.5f * sin(ft * 2.4f + st.phase))
            val alpha = (tw * (0.35f + treble * 0.65f)).coerceIn(0.08f, 0.95f)
            drawCircle(
                color = Color.White.copy(alpha = alpha),
                radius = st.radius * (1f + treble * 0.35f),
                center = Offset(st.xFrac * w, st.yFrac * h)
            )
        }

        // 6 Volumetric Silk Northern-Light Ribbons sculpted by real FFT bands
        val ribbonColors = listOf(
            Color(0xFF00F5D4), // Aurora Emerald-Cyan
            palette.tertiary,
            palette.primary,
            Color(0xFF7B2CBF), // Deep Borealis Violet
            palette.vibrant,
            palette.secondary
        )

        val ribbonCount = 6
        val pts = 40
        val stepX = w / (pts - 1).toFloat()

        for (r in 0 until ribbonCount) {
            val baseColor = ribbonColors[r % ribbonColors.size]
            val yAnchor = h * (0.28f + r * 0.105f)
            val speed = 0.65f + r * 0.18f
            val freq = 2.4f + r * 0.55f
            val ribbonH = h * (0.19f + bass * 0.11f + (r % 2) * 0.05f)

            val topPath = Path()
            val fillPath = Path()
            val ys = FloatArray(pts)

            for (i in 0 until pts) {
                val u = i.toFloat() / (pts - 1)
                val bandIdx = ((u * 23f).toInt() + r * 3) % 24
                val e = smoothBands[bandIdx]
                val env = kotlin.math.sin(u * Math.PI).toFloat() // smooth taper at edges
                val wave1 = sin(u * freq * 3.14159f + ft * speed + r * 1.3f)
                val wave2 = cos(u * (freq * 1.8f) * 3.14159f - ft * (speed * 0.72f) + r * 2.1f)
                val audioLift = (e * h * 0.16f + bass * h * 0.055f) * (0.35f + 0.65f * env)
                val y = yAnchor + (wave1 * 34f + wave2 * 22f) * (0.7f + mid * 0.9f) - audioLift
                ys[i] = y
            }

            // Build smooth quadratic curves for both luminous top filament & downward volumetric curtain
            topPath.moveTo(0f, ys[0])
            fillPath.moveTo(0f, ys[0])
            for (i in 1 until pts) {
                val px = (i - 1) * stepX
                val py = ys[i - 1]
                val x = i * stepX
                val y = ys[i]
                val mx = (px + x) * 0.5f
                val my = (py + y) * 0.5f
                topPath.quadraticTo(px, py, mx, my)
                fillPath.quadraticTo(px, py, mx, my)
            }
            topPath.lineTo(w, ys[pts - 1])
            fillPath.lineTo(w, ys[pts - 1])
            fillPath.lineTo(w, yAnchor + ribbonH)
            fillPath.lineTo(0f, yAnchor + ribbonH)
            fillPath.close()

            // Volumetric vertical light curtain
            drawPath(
                path = fillPath,
                brush = Brush.verticalGradient(
                    0.0f to baseColor.copy(alpha = (0.34f + bass * 0.24f).coerceAtMost(0.65f)),
                    0.45f to baseColor.copy(alpha = 0.14f + mid * 0.10f),
                    1.0f to Color.Transparent,
                    startY = yAnchor - h * 0.18f,
                    endY = yAnchor + ribbonH
                )
            )

            // Razor-sharp glowing silk edge filament (2-pass halo + crisp rim)
            drawPath(
                path = topPath,
                color = baseColor.copy(alpha = 0.35f + treble * 0.35f),
                style = Stroke(width = 14f, cap = StrokeCap.Round, join = StrokeJoin.Round)
            )
            drawPath(
                path = topPath,
                color = Color.White.copy(alpha = 0.55f + treble * 0.40f),
                style = Stroke(width = 2.4f, cap = StrokeCap.Round, join = StrokeJoin.Round)
            )
        }
    }
}

// =============================================================================
// REBUILT AUTHENTIC MOVIE-ACCURATE MATRIX KATAKANA DIGITAL RAIN
// =============================================================================
private const val MATRIX_GLYPHS =
    "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789:=*+-<>¦｜"

private class MatrixStream(
    var headRow: Float,
    val speed: Float,
    val trailLen: Int,
    val isForeground: Boolean,
    val glyphs: IntArray
)

@Composable
private fun MatrixRainCanvas(audio: AudioFrame) {
    val bgCols = 38
    val fgCols = 24
    val maxRows = 72

    val bgStreams = remember {
        Array(bgCols) {
            MatrixStream(
                headRow = Random.nextFloat() * maxRows,
                speed = 0.24f + Random.nextFloat() * 0.26f,
                trailLen = 12 + Random.nextInt(12),
                isForeground = false,
                glyphs = IntArray(maxRows) { Random.nextInt(MATRIX_GLYPHS.length) }
            )
        }
    }
    val fgStreams = remember {
        Array(fgCols) {
            MatrixStream(
                headRow = Random.nextFloat() * maxRows,
                speed = 0.48f + Random.nextFloat() * 0.52f,
                trailLen = 16 + Random.nextInt(14),
                isForeground = true,
                glyphs = IntArray(maxRows) { Random.nextInt(MATRIX_GLYPHS.length) }
            )
        }
    }

    val bgPaint = remember {
        android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
            typeface = android.graphics.Typeface.MONOSPACE
            textAlign = android.graphics.Paint.Align.CENTER
        }
    }
    val fgPaint = remember {
        android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
            typeface = android.graphics.Typeface.create(android.graphics.Typeface.MONOSPACE, android.graphics.Typeface.BOLD)
            textAlign = android.graphics.Paint.Align.CENTER
        }
    }
    val headGlowPaint = remember {
        android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
            color = android.graphics.Color.argb(95, 0, 255, 70)
        }
    }

    var lastTickFlow by remember { mutableFloatStateOf(0f) }

    Canvas(Modifier.fillMaxSize().background(Color(0xFF010402))) {
        val w = size.width
        val h = size.height
        val bass = audio.bass
        val treble = audio.treble
        val ft = audio.flowTime
        val dt = ((ft - lastTickFlow).coerceIn(0f, 0.12f)).let { if (it <= 0f) 0.016f else it }
        lastTickFlow = ft

        // Subtle CRT green ambient floor haze on bass hits
        if (bass > 0.08f) {
            drawRect(
                brush = Brush.verticalGradient(
                    0.0f to Color.Transparent,
                    0.65f to Color(0xFF00240A).copy(alpha = bass * 0.25f),
                    1.0f to Color(0xFF003B11).copy(alpha = bass * 0.35f)
                )
            )
        }

        drawIntoCanvas { canvas ->
            val nc = canvas.nativeCanvas

            // 1. Background Parallax Depth Layer (smaller, dimmer emerald streams)
            val bgColW = w / bgCols
            val bgCellH = (bgColW * 1.18f).coerceIn(22f, 40f)
            val bgRowsOnScreen = (h / bgCellH).toInt() + 4
            bgPaint.textSize = bgCellH * 0.86f

            for (c in 0 until bgCols) {
                val st = bgStreams[c]
                val bandBoost = audio.bands24[c % 24]
                st.headRow += dt * (st.speed * 16f + bass * 8f + bandBoost * 4f)
                if (st.headRow - st.trailLen > bgRowsOnScreen) {
                    st.headRow = -Random.nextFloat() * 14f
                }

                // Live character flickering
                if (Random.nextFloat() < 0.08f + treble * 0.15f) {
                    st.glyphs[Random.nextInt(maxRows)] = Random.nextInt(MATRIX_GLYPHS.length)
                }

                val headIdx = st.headRow.toInt()
                val cx = (c + 0.5f) * bgColW
                for (t in 0 until st.trailLen) {
                    val row = headIdx - t
                    if (row < 0 || row > bgRowsOnScreen) continue
                    val y = row * bgCellH
                    val fade = (1f - t.toFloat() / st.trailLen).coerceIn(0f, 1f)
                    val alpha = (fade * fade * (105f + bass * 55f)).toInt().coerceIn(8, 165)
                    bgPaint.color = android.graphics.Color.argb(alpha, 0, (130 + fade * 85).toInt(), 38)
                    val ch = MATRIX_GLYPHS[st.glyphs[row % maxRows]].toString()
                    nc.drawText(ch, cx, y, bgPaint)
                }
            }

            // 2. Foreground Hero Layer (crisp bold Katakana, blinding white-mint lead glyph + bloom!)
            val fgColW = w / fgCols
            val fgCellH = (fgColW * 1.12f).coerceIn(30f, 54f)
            val fgRowsOnScreen = (h / fgCellH).toInt() + 4
            fgPaint.textSize = fgCellH * 0.90f

            for (c in 0 until fgCols) {
                val st = fgStreams[c]
                val bandBoost = audio.bands24[(c * 2) % 24]
                st.headRow += dt * (st.speed * 18f + bass * 13f + bandBoost * 7f)
                if (st.headRow - st.trailLen > fgRowsOnScreen) {
                    st.headRow = -Random.nextFloat() * 12f
                }

                // Mutate head + random mid-stream glyphs like live Matrix decoding
                val headIdx = st.headRow.toInt()
                if (headIdx in 0 until maxRows && Random.nextFloat() < 0.35f) {
                    st.glyphs[headIdx % maxRows] = Random.nextInt(MATRIX_GLYPHS.length)
                }
                if (Random.nextFloat() < 0.12f + treble * 0.25f) {
                    st.glyphs[Random.nextInt(maxRows)] = Random.nextInt(MATRIX_GLYPHS.length)
                }

                val cx = (c + 0.5f) * fgColW
                for (t in 0 until st.trailLen) {
                    val row = headIdx - t
                    if (row < 0 || row > fgRowsOnScreen) continue
                    val y = row * fgCellH
                    val ch = MATRIX_GLYPHS[st.glyphs[row % maxRows]].toString()

                    if (t == 0) {
                        // Soft emerald bloom halo behind lead glyph
                        headGlowPaint.alpha = (65 + (bass * 95).toInt()).coerceIn(65, 165)
                        nc.drawCircle(cx, y - fgCellH * 0.30f, fgCellH * 0.62f, headGlowPaint)
                        // Blinding white-mint lead character!
                        fgPaint.color = android.graphics.Color.argb(255, 232, 255, 238)
                        nc.drawText(ch, cx, y, fgPaint)
                    } else if (t <= 2) {
                        // Electric neon Matrix green right behind lead
                        fgPaint.color = android.graphics.Color.argb(245, 70, 255, 115)
                        nc.drawText(ch, cx, y, fgPaint)
                    } else {
                        val fade = (1f - t.toFloat() / st.trailLen).coerceIn(0f, 1f)
                        val curve = fade * fade
                        val alpha = (curve * (215f + bass * 40f)).toInt().coerceIn(10, 245)
                        val g = (85 + fade * 170).toInt().coerceIn(85, 255)
                        val b = (18 + fade * 45).toInt().coerceIn(18, 70)
                        fgPaint.color = android.graphics.Color.argb(alpha, 0, g, b)
                        nc.drawText(ch, cx, y, fgPaint)
                    }
                }
            }
        }
    }
}

@Composable
private fun ArtFocusStage(
    track: TrackInfo,
    audio: AudioFrame,
    palette: VibePalette,
    isImmersive: Boolean,
    hudVisible: Boolean
) {
    val pulseScale = 1.0f + (audio.bass * 0.12f)
    val bottomPad by animateFloatAsState(
        targetValue = if (isImmersive && hudVisible) 170f else 0f,
        animationSpec = tween(260),
        label = "artPad"
    )
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(bottom = bottomPad.dp),
        contentAlignment = Alignment.Center
    ) {
        UltraBlurBackdrop(audio = audio, palette = palette)
        Box(
            modifier = Modifier
                .fillMaxWidth(0.66f)
                .aspectRatio(1f)
                .graphicsLayer {
                    scaleX = pulseScale
                    scaleY = pulseScale
                }
                .shadow(
                    elevation = (22 + audio.bass * 24).dp,
                    shape = RoundedCornerShape(22.dp),
                    ambientColor = palette.primary,
                    spotColor = palette.vibrant
                )
                .clip(RoundedCornerShape(22.dp))
                .background(Color(0xFF12121B)),
            contentAlignment = Alignment.Center
        ) {
            val bmp = track.artwork
            if (bmp != null) {
                Image(
                    bitmap = bmp.asImageBitmap(),
                    contentDescription = track.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize()
                )
            } else {
                // Offline Vinyl Disc Fallback
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(
                            Brush.radialGradient(
                                listOf(Color(0xFF1F1F2E), Color(0xFF0D0D14), Color(0xFF06060A))
                            )
                        ),
                    contentAlignment = Alignment.Center
                ) {
                    Box(
                        modifier = Modifier
                            .size(84.dp)
                            .clip(CircleShape)
                            .background(Brush.radialGradient(listOf(palette.vibrant, palette.primary))),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.MusicNote,
                            contentDescription = null,
                            tint = Color.White,
                            modifier = Modifier.size(34.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun SyncedLyricsStage(
    lyrics: List<LyricLine>,
    lyricsLoading: Boolean,
    currentPositionMs: Long,
    palette: VibePalette,
    audio: AudioFrame,
    onTapStage: () -> Unit,
    onSeekLyricMs: (Long) -> Unit
) {
    val listState = rememberLazyListState()
    val hasSynced = remember(lyrics) { lyrics.any { it.timeMs != null } }

    var activeIdx by remember(lyrics) { mutableIntStateOf(-1) }
    val computedIdx = remember(lyrics, currentPositionMs) {
        if (!hasSynced) -1
        else {
            var idx = -1
            for (i in lyrics.indices) {
                val t = lyrics[i].timeMs
                if (t != null && t <= currentPositionMs + 220L) idx = i
                else if (t != null && t > currentPositionMs + 220L) break
            }
            idx
        }
    }

    LaunchedEffect(computedIdx, lyrics) {
        if (computedIdx >= 0 && computedIdx != activeIdx && !listState.isScrollInProgress) {
            activeIdx = computedIdx
            listState.animateScrollToItem((computedIdx - 2).coerceAtLeast(0))
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .pointerInput(Unit) {
                detectTapGestures(onTap = { onTapStage() })
            }
    ) {
        UltraBlurBackdrop(audio = audio, palette = palette)
        if (lyrics.isEmpty()) {
            Column(
                modifier = Modifier.fillMaxSize().padding(bottom = 170.dp, start = 32.dp, end = 32.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center
            ) {
                Icon(Icons.Rounded.MusicNote, contentDescription = null, tint = Color.White.copy(alpha = 0.45f), modifier = Modifier.size(40.dp))
                Text(
                    text = if (lyricsLoading) "Synchronizing lyrics via LRCLIB..." else "No synced lyrics found for this track",
                    color = Color.White.copy(alpha = 0.70f),
                    fontSize = 14.sp,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(top = 12.dp)
                )
                Text(
                    text = "Tap anywhere to show controls",
                    color = Color.White.copy(alpha = 0.40f),
                    fontSize = 11.5.sp,
                    modifier = Modifier.padding(top = 8.dp)
                )
            }
        } else {
            LazyColumn(
                state = listState,
                contentPadding = PaddingValues(top = 120.dp, bottom = 260.dp, start = 24.dp, end = 24.dp),
                verticalArrangement = Arrangement.spacedBy(18.dp),
                modifier = Modifier
                    .fillMaxSize()
                    .pointerInput(Unit) {
                        detectTapGestures(onTap = { onTapStage() })
                    }
                    .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
                    .drawWithContent {
                        drawContent()
                        drawRect(
                            brush = Brush.verticalGradient(
                                0f to Color.Transparent,
                                0.14f to Color.Black,
                                0.84f to Color.Black,
                                1f to Color.Transparent
                            ),
                            blendMode = BlendMode.DstIn
                        )
                    }
            ) {
                itemsIndexed(lyrics) { index, line ->
                    val isActive = hasSynced && index == computedIdx
                    val alpha = when {
                        !hasSynced -> 0.90f
                        isActive -> 1.0f
                        index < computedIdx -> 0.42f
                        else -> 0.34f
                    }
                    Text(
                        text = line.text,
                        color = if (isActive) Color.White else Color.White.copy(alpha = alpha),
                        fontSize = if (isActive) 24.sp else 19.sp,
                        fontWeight = if (isActive) FontWeight.ExtraBold else FontWeight.SemiBold,
                        lineHeight = 30.sp,
                        textAlign = TextAlign.Center,
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .clickable(enabled = line.timeMs != null) {
                                line.timeMs?.let(onSeekLyricMs)
                            }
                            .padding(vertical = 4.dp, horizontal = 8.dp)
                    )
                }
            }
        }
    }
}
