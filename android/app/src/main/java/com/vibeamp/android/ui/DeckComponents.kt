package com.vibeamp.android.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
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
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.CheckCircle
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
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.ViewAgenda
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vibeamp.android.R
import com.vibeamp.android.model.ArtStyle
import com.vibeamp.android.model.AudioFrame
import com.vibeamp.android.model.DeckSkin
import com.vibeamp.android.model.EqState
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
    isLandscape: Boolean = false,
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
        DeckSkin.WINAMP -> Color(0xF21A1F2B)
        DeckSkin.SONY_ES -> Color(0xF0252019)
        DeckSkin.STUDIO -> Color(0xFA020204)
        DeckSkin.OBSIDIAN -> Color(0xB80A0A12)
    }

    val bpmBg by animateColorAsState(
        if (audio.isBeat) Color(0x4005D9E8) else Color(0x66000000),
        label = "bpmFlash"
    )

    if (isLandscape) {
        // Ultra-slim 1-row Landscape Header (~42dp) so zero elements overlap the deck!
        Row(
            modifier = modifier
                .fillMaxWidth()
                .background(headerBg)
                .border(width = 0.5.dp, color = Color.White.copy(alpha = 0.08f))
                .padding(horizontal = 10.dp, vertical = 5.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                Image(
                    painter = painterResource(id = R.drawable.ic_vibeamp_logo),
                    contentDescription = "VibeAmp",
                    modifier = Modifier.size(18.dp).clip(RoundedCornerShape(4.dp))
                )
                Text(
                    text = "VIBEAMP",
                    color = if (ui.deckSkin == DeckSkin.SONY_ES) Color(0xFFE9CFA0) else Color.White,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = 1.2.sp
                )
                Row(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(bpmBg)
                        .border(0.75.dp, if (audio.isBeat) Color(0xFF05D9E8) else Color.White.copy(alpha = 0.1f), CircleShape)
                        .padding(horizontal = 6.dp, vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(3.dp)
                ) {
                    Box(Modifier.size(4.dp).clip(CircleShape).background(Color(0xFF05D9E8)))
                    Text("${audio.bpm}", color = Color(0xFF05D9E8), fontSize = 9.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold)
                }
            }

            Row(
                modifier = Modifier
                    .weight(1f)
                    .clip(CircleShape)
                    .background(Color(0x66000000))
                    .border(0.75.dp, Color.White.copy(alpha = 0.08f), CircleShape)
                    .horizontalScroll(rememberScrollState())
                    .padding(2.dp),
                horizontalArrangement = Arrangement.spacedBy(3.dp)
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
                            .padding(horizontal = 9.dp, vertical = 3.dp)
                    ) {
                        Text(
                            text = mode.label,
                            color = if (selected) Color.White else Color.White.copy(alpha = 0.65f),
                            fontSize = 10.sp,
                            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
                        )
                    }
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(1.dp), verticalAlignment = Alignment.CenterVertically) {
                HeaderIconButton(Icons.Rounded.AutoAwesome, "Auto-Vibe", ui.autoVibeEnabled, palette.primary, onToggleAutoVibe)
                HeaderIconButton(Icons.Rounded.LibraryMusic, "Deck", ui.activeSheet == ActiveSheet.PLAYER, palette.primary, onOpenDeck)
                HeaderIconButton(Icons.Rounded.Equalizer, "10-Band EQ", eqState.enabled || ui.activeSheet == ActiveSheet.EQ, palette.primary, onOpenEq)
                HeaderIconButton(Icons.Rounded.BarChart, "Vibe Log", ui.activeSheet == ActiveSheet.VIBE_LOG, palette.primary, onOpenVibeLog)
                HeaderIconButton(Icons.Rounded.ViewAgenda, "Layout", ui.layoutMode == com.vibeamp.android.model.LayoutMode.DOCKED, palette.primary, onToggleLayout)
                HeaderIconButton(Icons.Rounded.Settings, "Settings", ui.activeSheet == ActiveSheet.SETTINGS, palette.primary, onOpenSettings)
            }
        }
        return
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
 * Floating MilkDrop 2 Preset HUD Pill (directly mirrors the top-left badge & top-right pill from desktop VibeAmp!)
 */
@Composable
fun PresetOverlayHud(
    presetName: String,
    isFavorite: Boolean,
    isShuffleEnabled: Boolean,
    isLocked: Boolean,
    autoCycleSeconds: Int,
    onOpenPresets: () -> Unit,
    onToggleFav: () -> Unit,
    onPrev: () -> Unit,
    onNext: () -> Unit,
    onToggleShuffle: () -> Unit,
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
                text = presetName,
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
            HudMiniBtn(if (isFavorite) Icons.Rounded.Star else Icons.Rounded.StarOutline, if (isFavorite) Color(0xFFFFD600) else Color.White.copy(0.8f), false, onToggleFav)
            HudMiniBtn(Icons.Rounded.ChevronLeft, Color.White.copy(0.85f), false, onPrev)
            HudMiniBtn(Icons.Rounded.ChevronRight, Color.White.copy(0.85f), false, onNext)
            HudMiniBtn(
                icon = Icons.Rounded.Shuffle,
                tint = if (isShuffleEnabled) Color(0xFF05D9E8) else Color.White.copy(0.70f),
                highlighted = isShuffleEnabled,
                onClick = onToggleShuffle
            )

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

            HudMiniBtn(if (isLocked) Icons.Rounded.Lock else Icons.Rounded.LockOpen, if (isLocked) Color(0xFFFF5E3A) else Color.White.copy(0.8f), isLocked, onToggleLock)
            HudMiniBtn(Icons.Rounded.Search, Color.White.copy(0.85f), false, onOpenPresets)
        }
    }
}

@Composable
private fun HudMiniBtn(icon: ImageVector, tint: Color, highlighted: Boolean = false, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .size(24.dp)
            .clip(CircleShape)
            .background(if (highlighted) tint.copy(alpha = 0.22f) else Color.Transparent)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(icon, contentDescription = null, tint = tint, modifier = Modifier.size(14.dp))
    }
}

/**
 * Floating 1-Tap Art Mode Toggle Capsule (Halo Ring vs Classic Art)
 */
@Composable
fun ArtStyleToggleHud(
    artStyle: ArtStyle,
    accent: Color,
    onSelectStyle: (ArtStyle) -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.Center
    ) {
        Row(
            modifier = Modifier
                .clip(CircleShape)
                .background(Color(0x990A0A12))
                .border(0.75.dp, Color.White.copy(alpha = 0.14f), CircleShape)
                .padding(3.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            ArtStyle.entries.forEach { st ->
                val selected = st == artStyle
                Box(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(if (selected) accent.copy(alpha = 0.28f) else Color.Transparent)
                        .border(
                            width = if (selected) 0.75.dp else 0.dp,
                            color = if (selected) accent else Color.Transparent,
                            shape = CircleShape
                        )
                        .clickable { onSelectStyle(st) }
                        .padding(horizontal = 12.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = st.label,
                        color = if (selected) Color.White else Color.White.copy(alpha = 0.65f),
                        fontSize = 10.5.sp,
                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
                    )
                }
            }
        }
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
    isCompactLandscape: Boolean = false,
    onPrev: () -> Unit,
    onPlayPause: () -> Unit,
    onNext: () -> Unit,
    onSeekMs: (Long) -> Unit,
    onOpenLyrics: () -> Unit,
    onToggleVuStyle: () -> Unit,
    modifier: Modifier = Modifier
) {
    val cardBg = when (skin) {
        DeckSkin.WINAMP -> Color(0xF51A1F2C)
        DeckSkin.SONY_ES -> Color(0xF2272119)
        DeckSkin.STUDIO -> Color(0xFC020204)
        DeckSkin.OBSIDIAN -> if (floatingStyle) Color(0xD40F0F18) else Color(0xE00C0C14)
    }
    val cardBorder = when (skin) {
        DeckSkin.SONY_ES -> Color(0x99E5C994)
        DeckSkin.WINAMP -> Color(0xBB39FF14)
        DeckSkin.STUDIO -> Color.White.copy(alpha = 0.08f)
        DeckSkin.OBSIDIAN -> Color.White.copy(alpha = 0.14f)
    }
    val cardBorderWidth = when (skin) {
        DeckSkin.WINAMP -> 1.6.dp
        DeckSkin.SONY_ES -> 1.25.dp
        else -> 1.dp
    }
    val playBtnBg = when (skin) {
        DeckSkin.WINAMP -> Color(0xFF39FF14)
        DeckSkin.SONY_ES -> Color(0xFFE6C88F)
        DeckSkin.STUDIO -> Color(0xFFEDEDFA)
        DeckSkin.OBSIDIAN -> Color.White
    }
    val titleColor = when (skin) {
        DeckSkin.WINAMP -> Color(0xFF39FF14)
        DeckSkin.SONY_ES -> Color(0xFFF3DEC0)
        else -> Color.White
    }

    val cornerRadius = when {
        skin == DeckSkin.WINAMP -> 6.dp
        isCompactLandscape -> 18.dp
        else -> 22.dp
    }
    val shape = if (floatingStyle) RoundedCornerShape(cornerRadius) else RoundedCornerShape(topStart = cornerRadius, topEnd = cornerRadius)

    if (isCompactLandscape) {
        // Sleek wide Horizontal Console (~118dp tall) — NEVER overlaps top header or preset capsule in Landscape!
        Column(
            modifier = modifier
                .widthIn(max = 660.dp)
                .fillMaxWidth()
                .clip(shape)
                .background(cardBg)
                .border(cardBorderWidth, cardBorder, shape)
                .padding(horizontal = 14.dp, vertical = 9.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                // Compact Album Art
                Box(
                    modifier = Modifier
                        .size(40.dp)
                        .clip(RoundedCornerShape(9.dp))
                        .background(Color(0xFF1A1A28))
                        .border(0.75.dp, palette.primary.copy(alpha = 0.35f), RoundedCornerShape(9.dp)),
                    contentAlignment = Alignment.Center
                ) {
                    val bmp = track.artwork
                    if (bmp != null) {
                        Image(bitmap = bmp.asImageBitmap(), contentDescription = track.title, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
                    } else {
                        Icon(Icons.Rounded.MusicNote, contentDescription = null, tint = Color.White.copy(0.45f), modifier = Modifier.size(20.dp))
                    }
                }

                // Title & Artist + Source
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(1.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            text = track.title,
                            color = if (skin == DeckSkin.WINAMP) Color(0xFF39FF14) else Color.White,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f, fill = false)
                        )
                        Text(
                            text = track.sourceAppLabel,
                            color = palette.vibrant,
                            fontSize = 8.sp,
                            fontWeight = FontWeight.ExtraBold,
                            fontFamily = FontFamily.Monospace
                        )
                    }
                    Text(
                        text = track.artist,
                        color = Color.White.copy(alpha = 0.70f),
                        fontSize = 11.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                // Inline Transport Controls + Lyrics Button
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Box(
                        modifier = Modifier.size(32.dp).clip(CircleShape).background(Color.White.copy(0.09f)).clickable(onClick = onPrev),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Rounded.SkipPrevious, contentDescription = "Previous", tint = Color.White, modifier = Modifier.size(18.dp))
                    }
                    Box(
                        modifier = Modifier.size(38.dp).clip(CircleShape).background(playBtnBg).clickable(onClick = onPlayPause),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (track.isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                            contentDescription = "Play/Pause",
                            tint = Color(0xFF07070B),
                            modifier = Modifier.size(22.dp)
                        )
                    }
                    Box(
                        modifier = Modifier.size(32.dp).clip(CircleShape).background(Color.White.copy(0.09f)).clickable(onClick = onNext),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Rounded.SkipNext, contentDescription = "Next", tint = Color.White, modifier = Modifier.size(18.dp))
                    }
                    Box(
                        modifier = Modifier
                            .size(32.dp)
                            .clip(CircleShape)
                            .background(Color.White.copy(0.08f))
                            .border(0.75.dp, Color.White.copy(0.12f), CircleShape)
                            .clickable(onClick = onOpenLyrics),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Rounded.Lyrics, contentDescription = "Synced Lyrics", tint = Color.White.copy(0.85f), modifier = Modifier.size(15.dp))
                    }
                }
            }

            // Sleek hairline progress bar
            if (track.durationMs > 1000L) {
                val fraction = (currentPositionMs.toFloat() / track.durationMs.toFloat()).coerceIn(0f, 1f)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(formatDurationMs(currentPositionMs), color = Color.White.copy(0.55f), fontSize = 9.sp, fontFamily = FontFamily.Monospace)
                    ObsidianProgressScrubber(
                        fraction = fraction,
                        accent = palette.primary,
                        vibrant = palette.vibrant,
                        onSeekFraction = { f -> onSeekMs((f * track.durationMs).toLong()) },
                        modifier = Modifier.weight(1f)
                    )
                    Text(formatDurationMs(track.durationMs), color = Color.White.copy(0.55f), fontSize = 9.sp, fontFamily = FontFamily.Monospace)
                }
            }

            // Compact Stereo LED VU Strip
            StereoLedVuPanel(audio = audio, vuStyle = vuStyle, compact = true, onClick = onToggleVuStyle)
        }
        return
    }

    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(shape)
            .background(cardBg)
            .border(cardBorderWidth, cardBorder, shape)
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
                    color = titleColor,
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

        // Sleek Glowing Hairline Progress Scrubber (matches Obsidian Glass desktop deck)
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
                ObsidianProgressScrubber(
                    fraction = fraction,
                    accent = palette.primary,
                    vibrant = palette.vibrant,
                    onSeekFraction = { f -> onSeekMs((f * track.durationMs).toLong()) },
                    modifier = Modifier.weight(1f)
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
                    .background(playBtnBg)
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
    compact: Boolean = false,
    onClick: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(if (compact) 8.dp else 10.dp))
            .background(Color(0x8806060C))
            .border(0.75.dp, Color.White.copy(alpha = 0.07f), RoundedCornerShape(if (compact) 8.dp else 10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = if (compact) 4.dp else 7.dp),
        verticalArrangement = Arrangement.spacedBy(if (compact) 3.dp else 5.dp)
    ) {
        VuChannelRow("L", audio.rmsLeft, audio.peakLeft, vuStyle, compact)
        VuChannelRow("R", audio.rmsRight, audio.peakRight, vuStyle, compact)
        if (!compact) {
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
}

@Composable
private fun VuChannelRow(label: String, rms: Float, peak: Float, vuStyle: VuStyle, compact: Boolean = false) {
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
        Text(label, color = Color.White.copy(0.55f), fontSize = if (compact) 8.5.sp else 9.5.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, modifier = Modifier.width(12.dp))
        Canvas(
            modifier = Modifier
                .weight(1f)
                .height(if (compact) 6.dp else 9.dp)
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

/**
 * Sleek 4dp Glowing Hairline Scrubber (replaces chunky Material3 Slider on the Obsidian Deck)
 */
@Composable
fun ObsidianProgressScrubber(
    fraction: Float,
    accent: Color,
    vibrant: Color,
    onSeekFraction: (Float) -> Unit,
    modifier: Modifier = Modifier
) {
    Canvas(
        modifier = modifier
            .height(22.dp)
            .pointerInput(Unit) {
                detectTapGestures { offset ->
                    val f = (offset.x / size.width.coerceAtLeast(1)).coerceIn(0f, 1f)
                    onSeekFraction(f)
                }
            }
            .pointerInput(Unit) {
                detectHorizontalDragGestures { change, _ ->
                    change.consume()
                    val f = (change.position.x / size.width.coerceAtLeast(1)).coerceIn(0f, 1f)
                    onSeekFraction(f)
                }
            }
    ) {
        val trackH = 3.5.dp.toPx()
        val cy = size.height * 0.5f
        val top = cy - trackH * 0.5f
        val fillW = (size.width * fraction.coerceIn(0f, 1f)).coerceAtLeast(0f)

        // Subtle glass rail
        drawRoundRect(
            color = Color.White.copy(alpha = 0.15f),
            topLeft = Offset(0f, top),
            size = Size(size.width, trackH),
            cornerRadius = CornerRadius(trackH, trackH)
        )

        // Glowing active gradient fill
        if (fillW > 1f) {
            drawRoundRect(
                brush = Brush.horizontalGradient(listOf(accent, vibrant)),
                topLeft = Offset(0f, top),
                size = Size(fillW, trackH),
                cornerRadius = CornerRadius(trackH, trackH)
            )
        }

        // Precision thumb dot + soft halo
        val thumbX = fillW.coerceIn(4.dp.toPx(), (size.width - 4.dp.toPx()).coerceAtLeast(4.dp.toPx()))
        drawCircle(color = vibrant.copy(alpha = 0.28f), radius = 8.dp.toPx(), center = Offset(thumbX, cy))
        drawCircle(color = Color.White, radius = 4.dp.toPx(), center = Offset(thumbX, cy))
    }
}

/**
 * Play-Store Friendly Privacy & Transparency Disclosure Dialog
 * Shown BEFORE Android's scary system permission screens so users understand VibeAmp captures ZERO personal data.
 */
@Composable
fun PermissionPrivacyDialog(
    type: PermissionDialogType,
    accent: Color,
    onDismiss: () -> Unit,
    onContinue: () -> Unit
) {
    if (type == PermissionDialogType.NONE) return

    val isAudio = type == PermissionDialogType.AUDIO
    val title = if (isAudio) "How Audio Sync Works" else "How Track & Album Art Sync Works"
    val intro = if (isAudio) {
        "Android uses the \"Audio\" permission to let VibeAmp read the live music beat from Spotify, YouTube Music, Apple Music, and Tidal."
    } else {
        "Android places active music players inside \"Notification Access\" so VibeAmp can display song titles, album art, synced lyrics, and play/skip buttons."
    }
    val bullets = if (isAudio) {
        listOf(
            "Zero recording — VibeAmp never records, saves, or stores any sound.",
            "Zero microphone spying — only live frequency numbers (FFT) are read in memory to drive MilkDrop & Spectrum.",
            "100% private & on-device — nothing is ever sent over the internet."
        )
    } else {
        listOf(
            "Zero message reading — VibeAmp completely ignores your texts, emails, chats, and personal alerts.",
            "Media-only access — only active music sessions (Song, Artist, Cover Art, Play/Pause) are read.",
            "100% private & on-device — zero personal data is ever collected, logged, or uploaded."
        )
    }
    val ctaLabel = if (isAudio) "Continue" else "Open Media Access"

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = Color(0xFA11111C),
        titleContentColor = Color.White,
        textContentColor = Color.White,
        shape = RoundedCornerShape(22.dp),
        icon = {
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .clip(CircleShape)
                    .background(Color(0x2400E676))
                    .border(1.dp, Color(0x8800E676), CircleShape),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Rounded.VerifiedUser,
                    contentDescription = "Privacy Guarantee",
                    tint = Color(0xFF00E676),
                    modifier = Modifier.size(24.dp)
                )
            }
        },
        title = {
            Text(
                text = title,
                fontSize = 17.sp,
                fontWeight = FontWeight.ExtraBold,
                color = Color.White
            )
        },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = intro,
                    fontSize = 12.5.sp,
                    lineHeight = 17.5.sp,
                    color = Color.White.copy(alpha = 0.80f)
                )
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(Color.White.copy(alpha = 0.05f))
                        .border(0.75.dp, Color(0x4400E676), RoundedCornerShape(14.dp))
                        .padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "PRIVACY GUARANTEE",
                        fontSize = 9.5.sp,
                        fontWeight = FontWeight.ExtraBold,
                        fontFamily = FontFamily.Monospace,
                        letterSpacing = 1.2.sp,
                        color = Color(0xFF00E676)
                    )
                    bullets.forEach { b ->
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.CheckCircle,
                                contentDescription = null,
                                tint = Color(0xFF00E676),
                                modifier = Modifier.padding(top = 2.dp).size(14.dp)
                            )
                            Text(
                                text = b,
                                fontSize = 11.5.sp,
                                lineHeight = 16.sp,
                                color = Color.White.copy(alpha = 0.90f)
                            )
                        }
                    }
                }
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("Not Now", color = Color.White.copy(alpha = 0.65f), fontWeight = FontWeight.SemiBold)
            }
        },
        confirmButton = {
            Button(
                onClick = onContinue,
                colors = ButtonDefaults.buttonColors(
                    containerColor = accent.copy(alpha = 0.34f),
                    contentColor = Color.White
                ),
                border = androidx.compose.foundation.BorderStroke(1.dp, accent),
                shape = CircleShape
            ) {
                Text(ctaLabel, fontWeight = FontWeight.Bold, color = Color.White)
            }
        }
    )
}
