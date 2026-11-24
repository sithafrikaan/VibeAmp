package com.vibeamp.android.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.ChevronLeft
import androidx.compose.material.icons.rounded.ChevronRight
import androidx.compose.material.icons.rounded.Equalizer
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.LockOpen
import androidx.compose.material.icons.rounded.Lyrics
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.StarOutline
import androidx.compose.material.icons.rounded.Timer
import androidx.compose.material.icons.rounded.ViewAgenda
import androidx.compose.material3.Icon
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vibeamp.android.R
import com.vibeamp.android.model.AudioFrame
import com.vibeamp.android.model.DeckSkin
import com.vibeamp.android.model.EqState
import com.vibeamp.android.model.PlasmaPreset
import com.vibeamp.android.model.TrackInfo
import com.vibeamp.android.model.VibePalette
import com.vibeamp.android.model.VisualizerMode
import com.vibeamp.android.model.VuStyle
import kotlin.math.log10

/**
 * Top Obsidian Glass Header Bar (matches VibeAmp v3.0 desktop pill strip & quick icons!)
 */
@Composable
fun VibeTopHeader(
    ui: VibeUiState,
    audio: AudioFrame,
    palette: VibePalette,
    eqState: EqState,
    onSelectVisualizer: (VisualizerMode) -> Unit,
    onToggleAutoVibe: () -> Unit,
    onOpenDeck: () -> Unit,
    onOpenEq: () -> Unit,
    onOpenVibeLog: () -> Unit,
    onToggleLayout: () -> Unit,
    onOpenSettings: () -> Unit,
    modifier: Modifier = Modifier
) {
    val headerBg = when (ui.deckSkin) {
        DeckSkin.WINAMP -> Color(0xE81C1E2A)
        DeckSkin.SONY_ES -> Color(0xE8211F24)
        DeckSkin.STUDIO -> Color(0xF20C0C10)
        DeckSkin.OBSIDIAN -> Color(0xB80A0A12)
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .background(headerBg)
            .border(width = 0.5.dp, color = Color.White.copy(alpha = 0.08f))
            .padding(horizontal = 10.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        // Row 1: Brand + BPM Metronome Pill + Action Icons
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Image(
                    painter = painterResource(id = R.drawable.ic_vibeamp_logo),
                    contentDescription = "VibeAmp",
                    modifier = Modifier.size(20.dp).clip(RoundedCornerShape(5.dp))
                )
                Text(
                    text = "VIBEAMP",
                    color = if (ui.deckSkin == DeckSkin.SONY_ES) Color(0xFFE9CFA0) else Color.White,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = 1.4.sp
                )
                // Live BPM Metronome Pill
                val bpmBg by animateColorAsState(
                    if (audio.isBeat) Color(0x4005D9E8) else Color(0x66000000),
                    label = "bpmFlash"
                )
                Row(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(bpmBg)
                        .border(0.75.dp, if (audio.isBeat) Color(0xFF05D9E8) else Color.White.copy(alpha = 0.1f), CircleShape)
                        .padding(horizontal = 7.dp, vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Box(Modifier.size(5.dp).clip(CircleShape).background(Color(0xFF05D9E8)))
                    Text(
                        text = "${audio.bpm} BPM",
                        color = Color(0xFF05D9E8),
                        fontSize = 9.5.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(2.dp), verticalAlignment = Alignment.CenterVertically) {
                HeaderIconButton(Icons.Rounded.AutoAwesome, "Auto-Vibe", ui.autoVibeEnabled, palette.primary, onToggleAutoVibe)
                HeaderIconButton(Icons.Rounded.LibraryMusic, "Deck", ui.activeSheet == ActiveSheet.PLAYER, palette.primary, onOpenDeck)
                HeaderIconButton(Icons.Rounded.Equalizer, "10-Band EQ", eqState.enabled || ui.activeSheet == ActiveSheet.EQ, palette.primary, onOpenEq)
                HeaderIconButton(Icons.Rounded.BarChart, "Vibe Log", ui.activeSheet == ActiveSheet.VIBE_LOG, palette.primary, onOpenVibeLog)
                HeaderIconButton(Icons.Rounded.ViewAgenda, "Layout", ui.layoutMode == com.vibeamp.android.model.LayoutMode.DOCKED, palette.primary, onToggleLayout)
                HeaderIconButton(Icons.Rounded.Settings, "Settings", ui.activeSheet == ActiveSheet.SETTINGS, palette.primary, onOpenSettings)
            }
        }

        // Row 2: Smooth Scrollable Visualizer Pill Strip
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(CircleShape)
                .background(Color(0x66000000))
                .border(0.75.dp, Color.White.copy(alpha = 0.08f), CircleShape)
                .horizontalScroll(rememberScrollState())
                .padding(3.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            ui.enabledVisualizers.forEach { mode ->
                val selected = mode == ui.visualizerMode
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(if (selected) Color(0xE01C1C2A) else Color.Transparent)
                        .border(
                            width = if (selected) 0.75.dp else 0.dp,
                            color = if (selected) palette.primary.copy(alpha = 0.55f) else Color.Transparent,
                            shape = CircleShape
                        )
                        .clickable { onSelectVisualizer(mode) }
                        .padding(horizontal = 11.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = mode.label,
                        color = if (selected) Color.White else Color.White.copy(alpha = 0.65f),
                        fontSize = 10.5.sp,
                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
                    )
                }
            }
        }
    }
}

@Composable
private fun HeaderIconButton(
    icon: ImageVector,
    contentDesc: String,
    active: Boolean,
    accent: Color,
    onClick: () -> Unit
) {
    Box(
        modifier = Modifier
            .size(30.dp)
            .clip(RoundedCornerShape(8.dp))
            .background(if (active) accent.copy(alpha = 0.18f) else Color.Transparent)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(
            imageVector = icon,
            contentDescription = contentDesc,
            tint = if (active) accent else Color.White.copy(alpha = 0.72f),
            modifier = Modifier.size(16.dp)
        )
    }
}

/**
 * Floating MilkFlow Preset HUD Pill (directly mirrors the top-left badge & top-right pill from user's screenshot!)
 */
@Composable
fun PresetOverlayHud(
    preset: PlasmaPreset,
    isFavorite: Boolean,
    isLocked: Boolean,
    autoCycleSeconds: Int,
    onOpenPresets: () -> Unit,
    onToggleFav: () -> Unit,
    onPrev: () -> Unit,
    onNext: () -> Unit,
    onRandom: () -> Unit,
    onCycleTimer: () -> Unit,
    onToggleLock: () -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        // Left Preset Name Pill
        Box(
            modifier = Modifier
                .weight(1f, fill = false)
                .clip(CircleShape)
                .background(Color(0x990A0A12))
                .border(0.75.dp, Color.White.copy(alpha = 0.14f), CircleShape)
                .clickable(onClick = onOpenPresets)
                .padding(horizontal = 12.dp, vertical = 5.dp)
        ) {
            Text(
                text = preset.name,
                color = Color.White.copy(alpha = 0.92f),
                fontSize = 10.5.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }

        Spacer(Modifier.width(8.dp))

        // Right Preset Control Capsule
        Row(
            modifier = Modifier
                .clip(CircleShape)
                .background(Color(0x990A0A12))
                .border(0.75.dp, Color.White.copy(alpha = 0.14f), CircleShape)
                .padding(horizontal = 6.dp, vertical = 3.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            HudMiniBtn(if (isFavorite) Icons.Rounded.Star else Icons.Rounded.StarOutline, if (isFavorite) Color(0xFFFFD600) else Color.White.copy(0.8f), onToggleFav)
            HudMiniBtn(Icons.Rounded.ChevronLeft, Color.White.copy(0.85f), onPrev)
            HudMiniBtn(Icons.Rounded.ChevronRight, Color.White.copy(0.85f), onNext)
            HudMiniBtn(Icons.Rounded.Shuffle, Color.White.copy(0.85f), onRandom)

            // Auto-cycle timer pill
            Row(
                modifier = Modifier
                    .clip(CircleShape)
                    .clickable(onClick = onCycleTimer)
                    .padding(horizontal = 4.dp, vertical = 2.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(2.dp)
            ) {
                Icon(
                    Icons.Rounded.Timer,
                    contentDescription = "Auto-Cycle",
                    tint = if (autoCycleSeconds > 0) Color(0xFF00E676) else Color.White.copy(0.75f),
                    modifier = Modifier.size(13.dp)
                )
                if (autoCycleSeconds > 0) {
                    Text(
                        text = "${autoCycleSeconds / 60}m",
                        color = Color(0xFF00E676),
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold,
                        fontFamily = FontFamily.Monospace
                    )
                }
            }

            HudMiniBtn(if (isLocked) Icons.Rounded.Lock else Icons.Rounded.LockOpen, if (isLocked) Color(0xFFFF5E3A) else Color.White.copy(0.8f), onToggleLock)
            HudMiniBtn(Icons.Rounded.Search, Color.White.copy(0.85f), onOpenPresets)
        }
    }
}

@Composable
private fun HudMiniBtn(icon: ImageVector, tint: Color, onClick: () -> Unit) {
    Box(
        modifier = Modifier.size(24.dp).clip(CircleShape).clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(14.dp))
    }
}

/**
 * Floating Obsidian Glass Media Deck Card
 * Faithfully brings the exact floating deck card from the user's screenshot to Android!
 */
@Composable
fun FloatingObsidianDeck(
    track: TrackInfo,
    audio: AudioFrame,
    palette: VibePalette,
    skin: DeckSkin,
    vuStyle: VuStyle,
    currentPositionMs: Long,
    floatingStyle: Boolean,
    onPrev: () -> Unit,
    onPlayPause: () -> Unit,
    onNext: () -> Unit,
    onSeekMs: (Long) -> Unit,
    onOpenLyrics: () -> Unit,
    onToggleVuStyle: () -> Unit,
    modifier: Modifier = Modifier
) {
    val cardBg = when (skin) {
        DeckSkin.WINAMP -> Color(0xEB151822)
        DeckSkin.SONY_ES -> Color(0xEB1D1C21)
        DeckSkin.STUDIO -> Color(0xF5111116)
        DeckSkin.OBSIDIAN -> if (floatingStyle) Color(0xD40F0F18) else Color(0xE00C0C14)
    }
    val cardBorder = when (skin) {
        DeckSkin.SONY_ES -> Color(0x40E2C696)
        DeckSkin.WINAMP -> Color(0x3039FF14)
        else -> Color.White.copy(alpha = 0.13f)
    }

    val shape = if (floatingStyle) RoundedCornerShape(22.dp) else RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp)

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(cardBg)
            .border(1.dp, cardBorder, shape)
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        // Track Info Row
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            // Album Art Thumbnail
            Box(
                modifier = Modifier
                    .size(56.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(Color(0xFF1A1A28))
                    .border(0.75.dp, palette.primary.copy(alpha = 0.35f), RoundedCornerShape(12.dp)),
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
                    Icon(Icons.Rounded.MusicNote, contentDescription = null, tint = Color.White.copy(0.45f), modifier = Modifier.size(26.dp))
                }
            }

            // Title, Artist, Sample Rate & Source App
            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = track.title,
                    color = if (skin == DeckSkin.WINAMP) Color(0xFF39FF14) else Color.White,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                    fontFamily = if (skin == DeckSkin.WINAMP) FontFamily.Monospace else FontFamily.SansSerif,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Text(
                    text = track.artist,
                    color = Color.White.copy(alpha = 0.72f),
                    fontSize = 12.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.padding(top = 2.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .clip(CircleShape)
                            .background(Color(0x66000000))
                            .border(0.5.dp, Color.White.copy(0.12f), CircleShape)
                            .padding(horizontal = 7.dp, vertical = 2.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Box(
                            Modifier
                                .size(6.dp)
                                .clip(CircleShape)
                                .background(if (audio.isSilent) Color(0xFFFFAB00) else Color(0xFF00E676))
                        )
                        Text(
                            text = "${audio.sampleRateHz / 1000f} KHZ • ${audio.activeEngineLabel.uppercase()}",
                            color = Color.White.copy(0.8f),
                            fontSize = 8.5.sp,
                            fontWeight = FontWeight.Bold,
                            fontFamily = FontFamily.Monospace,
                            maxLines = 1
                        )
                    }
                    Text(
                        text = track.sourceAppLabel,
                        color = palette.vibrant,
                        fontSize = 8.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                        fontFamily = FontFamily.Monospace,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }

            // Quick Synced Lyrics Button
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .clip(CircleShape)
                    .background(Color.White.copy(alpha = 0.08f))
                    .border(0.75.dp, Color.White.copy(0.12f), CircleShape)
                    .clickable(onClick = onOpenLyrics),
                contentAlignment = Alignment.Center
            ) {
                Icon(Icons.Rounded.Lyrics, contentDescription = "Synced Lyrics", tint = Color.White.copy(0.85f), modifier = Modifier.size(17.dp))
            }
        }

        // Interactive Track Progress Scrubber (shown when track has real duration)
        if (track.durationMs > 1000L) {
            val fraction = (currentPositionMs.toFloat() / track.durationMs.toFloat()).coerceIn(0f, 1f)
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = formatDurationMs(currentPositionMs),
                    color = Color.White.copy(0.55f),
                    fontSize = 9.5.sp,
                    fontFamily = FontFamily.Monospace
                )
                Slider(
                    value = fraction,
                    onValueChange = { f -> onSeekMs((f * track.durationMs).toLong()) },
                    modifier = Modifier.weight(1f).height(20.dp),
                    colors = SliderDefaults.colors(
                        thumbColor = Color.White,
                        activeTrackColor = palette.primary,
                        inactiveTrackColor = Color.White.copy(alpha = 0.14f)
                    )
                )
                Text(
                    text = formatDurationMs(track.durationMs),
                    color = Color.White.copy(0.55f),
                    fontSize = 9.5.sp,
                    fontFamily = FontFamily.Monospace
                )
            }
        }

        // Transport Controls Row (Matches Screenshot Centered White Play Circle)
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(Color.White.copy(alpha = 0.09f))
                    .clickable(onClick = onPrev),
                contentAlignment = Alignment.Center
            ) {
                Icon(Icons.Rounded.SkipPrevious, contentDescription = "Previous", tint = Color.White, modifier = Modifier.size(20.dp))
            }
            Spacer(Modifier.width(20.dp))
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clip(CircleShape)
                    .background(Color.White)
                    .clickable(onClick = onPlayPause),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = if (track.isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                    contentDescription = "Play/Pause",
                    tint = Color(0xFF07070B),
                    modifier = Modifier.size(28.dp)
                )
            }
            Spacer(Modifier.width(20.dp))
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(CircleShape)
                    .background(Color.White.copy(alpha = 0.09f))
                    .clickable(onClick = onNext),
                contentAlignment = Alignment.Center
            ) {
                Icon(Icons.Rounded.SkipNext, contentDescription = "Next", tint = Color.White, modifier = Modifier.size(20.dp))
            }
        }

        // Hardware Stereo LED VU Meters (Tap to toggle Segmented / Classic!)
        StereoLedVuPanel(
            audio = audio,
            vuStyle = vuStyle,
            onClick = onToggleVuStyle
        )
    }
}

@Composable
fun StereoLedVuPanel(
    audio: AudioFrame,
    vuStyle: VuStyle,
    onClick: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(10.dp))
            .background(Color(0x8806060C))
            .border(0.75.dp, Color.White.copy(alpha = 0.07f), RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 7.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp)
    ) {
        VuChannelRow("L", audio.rmsLeft, audio.peakLeft, vuStyle)
        VuChannelRow("R", audio.rmsRight, audio.peakRight, vuStyle)
        Row(
            modifier = Modifier.fillMaxWidth().padding(start = 18.dp, end = 48.dp),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            listOf("-40", "-20", "-12", "-6", "-3", "0 dB").forEach { tick ->
                Text(tick, color = Color.White.copy(0.38f), fontSize = 7.5.sp, fontFamily = FontFamily.Monospace)
            }
        }
    }
}

@Composable
private fun VuChannelRow(label: String, rms: Float, peak: Float, vuStyle: VuStyle) {
    val db = if (rms <= 0.0002f) Float.NEGATIVE_INFINITY else 20f * log10(rms)
    val peakDb = if (peak <= 0.0002f) Float.NEGATIVE_INFINITY else 20f * log10(peak)
    val pct = if (db == Float.NEGATIVE_INFINITY || db < -40f) 0f else ((db + 40f) / 40f).coerceIn(0f, 1f)
    val peakPct = if (peakDb == Float.NEGATIVE_INFINITY || peakDb < -40f) 0f else ((peakDb + 40f) / 40f).coerceIn(0f, 1f)
    val dbText = if (db == Float.NEGATIVE_INFINITY || db < -40f) "-∞ dB" else String.format("%.1f dB", db.coerceAtMost(0f))

    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(7.dp)
    ) {
        Text(label, color = Color.White.copy(0.55f), fontSize = 9.5.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, modifier = Modifier.width(12.dp))
        Canvas(
            modifier = Modifier
                .weight(1f)
                .height(9.dp)
                .clip(RoundedCornerShape(3.dp))
                .background(Color(0xFF0E0E18))
        ) {
            val fillW = size.width * pct
            val grad = Brush.horizontalGradient(
                0f to Color(0xFF00E676),
                0.68f to Color(0xFF00E676),
                0.84f to Color(0xFFFFD600),
                1.0f to Color(0xFFFF1744)
            )
            if (fillW > 1f) {
                drawRoundRect(grad, size = Size(fillW, size.height), cornerRadius = CornerRadius(2f, 2f))
            }
            if (vuStyle == VuStyle.SEGMENTED) {
                val segPitch = 6.dp.toPx()
                var x = 4.dp.toPx()
                while (x < size.width) {
                    drawRect(Color(0xFF0B0B12), topLeft = Offset(x, 0f), size = Size(2.dp.toPx(), size.height))
                    x += segPitch
                }
            }
            if (peakPct > 0.01f) {
                val px = (size.width * peakPct).coerceIn(0f, size.width - 3.dp.toPx())
                drawRect(Color.White, topLeft = Offset(px, 0f), size = Size(2.5.dp.toPx(), size.height))
            }
        }
        Text(
            text = dbText,
            color = Color.White.copy(0.70f),
            fontSize = 9.5.sp,
            fontFamily = FontFamily.Monospace,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.width(44.dp)
        )
    }
}

fun formatDurationMs(ms: Long): String {
    val totalSec = (ms / 1000L).coerceAtLeast(0L)
    val mins = totalSec / 60L
    val secs = totalSec % 60L
    return "$mins:${secs.toString().padStart(2, '0')}"
}
