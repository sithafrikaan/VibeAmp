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
        } else if (mode == VisualizerMode.SPECTRUM_LED) {
            SpectrumLedCanvas(audio = audio, palette = palette, isImmersive = isImmersive, hudVisible = hudVisible)
        } else if (mode == VisualizerMode.CRT_SCOPE) {
            CrtOscilloscopeCanvas(audio = audio, palette = palette, isImmersive = isImmersive, hudVisible = hudVisible)
        } else if (mode == VisualizerMode.PARTICLE_VORTEX) {
            ParticleVortexCanvas(audio = audio, palette = palette, touchX = touchX, touchY = touchY)
        } else if (mode == VisualizerMode.MATRIX_RAIN) {
            MatrixRainCanvas(audio = audio, palette = palette)
        } else if (mode == VisualizerMode.ART_FOCUS) {
            ArtFocusStage(track = track, audio = audio, palette = palette, isImmersive = isImmersive)
        } else if (mode == VisualizerMode.SYNCED_LYRICS) {
            SyncedLyricsStage(
                lyrics = lyrics,
                lyricsLoading = lyricsLoading,
                currentPositionMs = currentPositionMs,
                palette = palette,
                audio = audio,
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

private data class VortexParticle(
    var angle: Float,
    val baseRadius: Float,
    val speed: Float,
    val size: Float,
    val bandIdx: Int,
    val useVibrant: Boolean
)

@Composable
private fun ParticleVortexCanvas(audio: AudioFrame, palette: VibePalette, touchX: Float, touchY: Float) {
    val particles = remember {
        List(160) { i ->
            VortexParticle(
                angle = Random.nextFloat() * 6.283f,
                baseRadius = 0.08f + Random.nextFloat() * 0.44f,
                speed = (0.4f + Random.nextFloat() * 1.1f) * if (i % 2 == 0) 1f else -1f,
                size = 3f + Random.nextFloat() * 5.5f,
                bandIdx = i % 24,
                useVibrant = i % 2 == 0
            )
        }
    }

    Canvas(Modifier.fillMaxSize().background(Color(0xFF05050A))) {
        val cx = size.width * 0.5f
        val cy = size.height * 0.5f
        val minDim = size.minDimension
        val bass = audio.bass
        val ft = audio.flowTime

        // Central glowing singularity core
        val coreR = minDim * (0.09f + bass * 0.08f)
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(palette.vibrant.copy(alpha = 0.55f + bass * 0.35f), palette.primary.copy(alpha = 0.15f), Color.Transparent),
                center = Offset(cx, cy),
                radius = coreR * 2.4f
            ),
            radius = coreR * 2.4f,
            center = Offset(cx, cy)
        )

        for (p in particles) {
            val e = audio.bands24.getOrElse(p.bandIdx) { bass }
            val a = p.angle + ft * p.speed * 0.55f
            val r = p.baseRadius * minDim * (1f + bass * 0.32f + e * 0.25f)
            var px = cx + cos(a) * r
            var py = cy + sin(a) * r * 0.72f

            // Touch gravitational pull
            val dx = touchX - px
            val dy = touchY - py
            val distSq = dx * dx + dy * dy
            if (distSq in 10f..(minDim * 0.38f * minDim * 0.38f)) {
                val dist = kotlin.math.sqrt(distSq)
                val pull = (1f - dist / (minDim * 0.38f)) * 42f
                px += (dx / dist) * pull
                py += (dy / dist) * pull
            }

            val c = if (p.useVibrant) palette.vibrant else palette.primary
            val rad = p.size * (1f + e * 1.2f)
            drawCircle(c.copy(alpha = 0.22f), radius = rad * 2.4f, center = Offset(px, py))
            drawCircle(c.copy(alpha = 0.85f), radius = rad, center = Offset(px, py))
        }
    }
}

@Composable
private fun MatrixRainCanvas(audio: AudioFrame, palette: VibePalette) {
    val colCount = 26
    val drops = remember { FloatArray(colCount) { Random.nextFloat() * 30f } }
    val speeds = remember { FloatArray(colCount) { 0.45f + Random.nextFloat() * 0.85f } }

    Canvas(Modifier.fillMaxSize().background(Color(0xFF040508))) {
        val colW = size.width / colCount
        val cellH = 28f
        val ft = audio.flowTime
        val bass = audio.bass

        for (c in 0 until colCount) {
            val yHead = ((drops[c] + ft * speeds[c] * 10f) % ((size.height / cellH) + 12f)) * cellH
            for (t in 0..8) {
                val y = yHead - t * cellH
                if (y < -cellH || y > size.height + cellH) continue
                val alpha = if (t == 0) 0.95f else ((1f - t / 9f) * (0.55f + bass * 0.35f)).coerceIn(0.05f, 0.9f)
                val color = if (t == 0) Color.White else palette.primary.copy(alpha = alpha)
                val x = c * colW + colW * 0.28f
                val w = colW * (if (t == 0) 0.45f else 0.36f)
                val h = cellH * 0.62f
                drawRoundRect(
                    color = color,
                    topLeft = Offset(x, y),
                    size = Size(w, h),
                    cornerRadius = CornerRadius(3f, 3f)
                )
            }
        }
    }
}

@Composable
private fun ArtFocusStage(track: TrackInfo, audio: AudioFrame, palette: VibePalette, isImmersive: Boolean) {
    val pulseScale = 1.0f + (audio.bass * 0.12f)
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(bottom = if (isImmersive) 170.dp else 0.dp),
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
    onSeekLyricMs: (Long) -> Unit
) {
    val listState = rememberLazyListState()
    val hasSynced = remember(lyrics) { lyrics.any { it.timeMs != null } }

    var activeIdx by remember { mutableIntStateOf(-1) }
    val computedIdx = remember(lyrics, currentPositionMs) {
        if (!hasSynced) -1
        else {
            var idx = -1
            for (i in lyrics.indices) {
                val t = lyrics[i].timeMs
                if (t != null && t <= currentPositionMs + 180L) idx = i
                else if (t != null && t > currentPositionMs + 180L) break
            }
            idx
        }
    }

    LaunchedEffect(computedIdx) {
        if (computedIdx >= 0 && computedIdx != activeIdx) {
            activeIdx = computedIdx
            listState.animateScrollToItem((computedIdx - 2).coerceAtLeast(0))
        }
    }

    Box(Modifier.fillMaxSize()) {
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
                    color = Color.White.copy(alpha = 0.60f),
                    fontSize = 14.sp,
                    textAlign = TextAlign.Center,
                    modifier = Modifier.padding(top = 12.dp)
                )
            }
        } else {
            LazyColumn(
                state = listState,
                contentPadding = PaddingValues(top = 110.dp, bottom = 260.dp, start = 24.dp, end = 24.dp),
                verticalArrangement = Arrangement.spacedBy(18.dp),
                modifier = Modifier
                    .fillMaxSize()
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
