package com.vibeamp.android.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoFixHigh
import androidx.compose.material.icons.rounded.BatteryChargingFull
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.PictureInPictureAlt
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Radio
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.StarOutline
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.Wallpaper
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vibeamp.android.data.LocalAudioTrack
import com.vibeamp.android.data.LocalLibraryState
import com.vibeamp.android.data.VibeLogSnapshot
import com.vibeamp.android.model.AmbientVisualMode
import com.vibeamp.android.model.AudioCaptureSource
import com.vibeamp.android.model.AudioFrame
import com.vibeamp.android.model.DeckSkin
import com.vibeamp.android.model.EqState
import com.vibeamp.android.model.LayoutMode
import com.vibeamp.android.model.PlasmaPresets
import com.vibeamp.android.model.RadioStation
import com.vibeamp.android.model.SmartLightConfig
import com.vibeamp.android.model.SomaFmStations
import com.vibeamp.android.model.ThemePaletteMode
import com.vibeamp.android.model.VibePalette
import com.vibeamp.android.model.VisualizerMode

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun VibeActiveBottomSheet(
    ui: VibeUiState,
    audio: AudioFrame,
    palette: VibePalette,
    eqState: EqState,
    vibeLog: VibeLogSnapshot,
    captureSource: AudioCaptureSource,
    lightConfig: SmartLightConfig,
    localLibrary: LocalLibraryState,
    onDismiss: () -> Unit,
    onSetEqEnabled: (Boolean) -> Unit,
    onSetEqThreeBand: (Boolean) -> Unit,
    onSetEqPreamp: (Float) -> Unit,
    onSetEqBand: (Int, Float) -> Unit,
    onSetEqSimpleBand: (Int, Float) -> Unit,
    onApplyEqPreset: (String) -> Unit,
    onResetEq: () -> Unit,
    onPickLocalFiles: () -> Unit,
    onPickMusicFolder: () -> Unit,
    onRescanMusicFolder: () -> Unit,
    onPlayLocalLibrary: (List<LocalAudioTrack>, Int, Boolean) -> Unit,
    onLaunchMusicApp: (String) -> Unit,
    onPlayStation: (RadioStation) -> Unit,
    onReturnToSystemAudio: () -> Unit,
    onSelectMilkPreset: (String) -> Unit,
    onToggleFavMilkPreset: (String) -> Unit,
    onSetLayout: (LayoutMode) -> Unit,
    onSetSkin: (DeckSkin) -> Unit,
    onSetTheme: (ThemePaletteMode) -> Unit,
    onToggleVisualizerEnabled: (VisualizerMode) -> Unit,
    onSetAudioSource: (AudioCaptureSource) -> Unit,
    onSetHudAutoHideSeconds: (Int) -> Unit,
    onSetWallpaperVisual: (AmbientVisualMode) -> Unit,
    onSetDreamVisual: (AmbientVisualMode) -> Unit,
    onToggleKeepScreenOn: () -> Unit,
    onRequestAudioPermission: () -> Unit,
    onOpenNotificationAccess: () -> Unit,
    onReopenSetupWizard: () -> Unit,
    onOpenLiveWallpaperPicker: () -> Unit,
    onOpenDreamSettings: () -> Unit,
    onEnterPipMode: () -> Unit,
    onUpdateSmartLights: (SmartLightConfig) -> Unit,
    onTestSmartLights: () -> Unit,
    onSeekMs: (Long) -> Unit
) {
    if (ui.activeSheet == ActiveSheet.NONE) return
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = Color(0xF50E0E18),
        contentColor = Color.White,
        dragHandle = null
    ) {
        if (ui.activeSheet == ActiveSheet.PRESETS || ui.activeSheet == ActiveSheet.LYRICS || ui.activeSheet == ActiveSheet.PLAYER) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .fillMaxHeight(0.84f)
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                when (ui.activeSheet) {
                    ActiveSheet.PRESETS -> PresetsSheetContent(
                        ui = ui,
                        palette = palette,
                        onClose = onDismiss,
                        onSelectPreset = onSelectMilkPreset,
                        onToggleFav = onToggleFavMilkPreset
                    )
                    ActiveSheet.LYRICS -> LyricsSheetContent(
                        ui = ui,
                        palette = palette,
                        onClose = onDismiss,
                        onSeekMs = onSeekMs
                    )
                    ActiveSheet.PLAYER -> LocalPlayerSheetContent(
                        ui = ui,
                        localLibrary = localLibrary,
                        palette = palette,
                        onClose = onDismiss,
                        onPickLocalFiles = onPickLocalFiles,
                        onPickMusicFolder = onPickMusicFolder,
                        onRescanMusicFolder = onRescanMusicFolder,
                        onPlayLocalLibrary = onPlayLocalLibrary,
                        onLaunchMusicApp = onLaunchMusicApp,
                        onPlayStation = onPlayStation,
                        onReturnToSystem = onReturnToSystemAudio
                    )
                    else -> {}
                }
            }
        } else {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 14.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                when (ui.activeSheet) {
                    ActiveSheet.EQ -> EqualizerSheetContent(
                        eqState = eqState,
                        audio = audio,
                        palette = palette,
                        onClose = onDismiss,
                        onSetEnabled = onSetEqEnabled,
                        onSetThreeBand = onSetEqThreeBand,
                        onSetPreamp = onSetEqPreamp,
                        onSetBand = onSetEqBand,
                        onSetSimpleBand = onSetEqSimpleBand,
                        onApplyPreset = onApplyEqPreset,
                        onReset = onResetEq
                    )
                    ActiveSheet.VIBE_LOG -> VibeLogSheetContent(
                        log = vibeLog,
                        palette = palette,
                        onClose = onDismiss
                    )
                    ActiveSheet.SETTINGS -> SettingsSheetContent(
                        ui = ui,
                        palette = palette,
                        captureSource = captureSource,
                        lightConfig = lightConfig,
                        localLibrary = localLibrary,
                        onClose = onDismiss,
                        onSetLayout = onSetLayout,
                        onSetSkin = onSetSkin,
                        onSetTheme = onSetTheme,
                        onToggleVisualizerEnabled = onToggleVisualizerEnabled,
                        onSetAudioSource = onSetAudioSource,
                        onSetHudAutoHideSeconds = onSetHudAutoHideSeconds,
                        onSetWallpaperVisual = onSetWallpaperVisual,
                        onSetDreamVisual = onSetDreamVisual,
                        onToggleKeepScreenOn = onToggleKeepScreenOn,
                        onRequestAudioPermission = onRequestAudioPermission,
                        onOpenNotificationAccess = onOpenNotificationAccess,
                        onPickMusicFolder = onPickMusicFolder,
                        onReopenSetupWizard = onReopenSetupWizard,
                        onOpenLiveWallpaperPicker = onOpenLiveWallpaperPicker,
                        onOpenDreamSettings = onOpenDreamSettings,
                        onEnterPipMode = onEnterPipMode,
                        onUpdateSmartLights = onUpdateSmartLights,
                        onTestSmartLights = onTestSmartLights
                    )
                    ActiveSheet.PLAYER, ActiveSheet.PRESETS, ActiveSheet.LYRICS, ActiveSheet.NONE -> {}
                }
                Spacer(Modifier.height(16.dp))
            }
        }
    }
}

@Composable
private fun SheetHeader(title: String, badge: String? = null, badgeGreen: Boolean = false, onClose: () -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(title, fontSize = 16.sp, fontWeight = FontWeight.ExtraBold, color = Color.White)
            if (badge != null) {
                Text(
                    text = badge,
                    fontSize = 9.sp,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.ExtraBold,
                    color = if (badgeGreen) Color(0xFF00E676) else Color(0xFF05D9E8),
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(if (badgeGreen) Color(0x2800E676) else Color(0x2805D9E8))
                        .border(0.75.dp, if (badgeGreen) Color(0x8800E676) else Color(0x8805D9E8), CircleShape)
                        .padding(horizontal = 8.dp, vertical = 2.dp)
                )
            }
        }
        Box(
            modifier = Modifier.size(30.dp).clip(CircleShape).background(Color.White.copy(0.08f)).clickable(onClick = onClose),
            contentAlignment = Alignment.Center
        ) {
            Icon(Icons.Rounded.Close, contentDescription = "Close", tint = Color.White, modifier = Modifier.size(16.dp))
        }
    }
}

@Composable
private fun EqualizerSheetContent(
    eqState: EqState,
    audio: AudioFrame,
    palette: VibePalette,
    onClose: () -> Unit,
    onSetEnabled: (Boolean) -> Unit,
    onSetThreeBand: (Boolean) -> Unit,
    onSetPreamp: (Float) -> Unit,
    onSetBand: (Int, Float) -> Unit,
    onSetSimpleBand: (Int, Float) -> Unit,
    onApplyPreset: (String) -> Unit,
    onReset: () -> Unit
) {
    SheetHeader(
        title = "10-Band Audiophile EQ",
        badge = if (eqState.isHardwareActive) "SYSTEM DSP: ${eqState.attachedAppLabel}" else "DYNAMICS PROCESSING",
        badgeGreen = eqState.enabled && eqState.isHardwareActive,
        onClose = onClose
    )

    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Switch(
                checked = eqState.enabled,
                onCheckedChange = onSetEnabled,
                colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = palette.primary)
            )
            Text(if (eqState.enabled) "Live Speaker EQ Active" else "Bypassed (Bit-Perfect)", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        }
        Row(
            modifier = Modifier.clip(CircleShape).background(Color(0x66000000)).padding(2.dp),
            horizontalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            SmallPill("10-Band", !eqState.isThreeBandMode, palette.primary) { onSetThreeBand(false) }
            SmallPill("3-Band", eqState.isThreeBandMode, palette.primary) { onSetThreeBand(true) }
        }
    }

    // Glowing Frequency Response Spline Curve + Ghost Live FFT
    Canvas(
        modifier = Modifier
            .fillMaxWidth()
            .height(106.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(Color(0xFF07070D))
            .border(0.75.dp, Color.White.copy(0.10f), RoundedCornerShape(14.dp))
    ) {
        val w = size.width
        val h = size.height
        // Grid lines
        for (i in 1..3) {
            val y = h * i / 4f
            drawLine(Color.White.copy(if (i == 2) 0.16f else 0.06f), Offset(0f, y), Offset(w, y), 1f)
        }
        // Ghost FFT bars
        val bands = audio.bands24
        val bw = w / bands.size
        for (i in bands.indices) {
            val bh = bands[i] * h * 0.72f
            drawRect(Color.White.copy(0.06f), topLeft = Offset(i * bw, h - bh), size = androidx.compose.ui.geometry.Size(bw - 2f, bh))
        }
        // Smooth EQ Curve Spline
        val path = Path()
        val gains = eqState.bandGainsDb
        val pre = if (eqState.enabled) eqState.preampDb else 0f
        for (i in gains.indices) {
            val x = (i.toFloat() / (gains.size - 1)) * w
            val db = if (eqState.enabled) (gains[i] + pre).coerceIn(-12f, 12f) else 0f
            val y = ((12f - db) / 24f) * h
            if (i == 0) path.moveTo(x, y) else {
                val prevX = ((i - 1).toFloat() / (gains.size - 1)) * w
                val prevDb = if (eqState.enabled) (gains[i - 1] + pre).coerceIn(-12f, 12f) else 0f
                val prevY = ((12f - prevDb) / 24f) * h
                val cx = (prevX + x) * 0.5f
                path.cubicTo(cx, prevY, cx, y, x, y)
            }
        }
        drawPath(path, color = palette.vibrant.copy(0.28f), style = Stroke(12f, cap = StrokeCap.Round))
        drawPath(path, color = if (eqState.enabled) palette.vibrant else Color.White.copy(0.35f), style = Stroke(3.2f, cap = StrokeCap.Round))
    }

    // Preset Chips
    Row(
        modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(6.dp)
    ) {
        EqState.PRESETS.keys.forEach { preset ->
            SmallPill(preset, eqState.presetName == preset, palette.primary) { onApplyPreset(preset) }
        }
        SmallPill("Reset Flat", false, Color.Gray, onClick = onReset)
    }

    // Preamp Slider
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Preamp", fontSize = 11.sp, color = Color.White.copy(0.75f), modifier = Modifier.width(52.dp))
        Slider(
            value = eqState.preampDb,
            onValueChange = onSetPreamp,
            valueRange = -12f..12f,
            modifier = Modifier.weight(1f),
            colors = SliderDefaults.colors(thumbColor = Color.White, activeTrackColor = palette.primary)
        )
        Text(
            text = String.format("%+.1f dB", eqState.preampDb),
            fontSize = 10.5.sp,
            fontFamily = FontFamily.Monospace,
            color = palette.vibrant,
            modifier = Modifier.width(54.dp)
        )
    }

    if (!eqState.isThreeBandMode) {
        // 10-Band Tactile Sliders
        Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
            for (i in 0 until 10) {
                val db = eqState.bandGainsDb[i]
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "${EqState.FREQ_LABELS[i]} Hz",
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        color = Color.White.copy(0.7f),
                        modifier = Modifier.width(48.dp)
                    )
                    Slider(
                        value = db,
                        onValueChange = { onSetBand(i, it) },
                        valueRange = -12f..12f,
                        modifier = Modifier.weight(1f).height(26.dp),
                        colors = SliderDefaults.colors(thumbColor = Color.White, activeTrackColor = palette.primary)
                    )
                    Text(
                        text = String.format("%+.1f", db),
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        color = if (db != 0f) palette.vibrant else Color.White.copy(0.45f),
                        modifier = Modifier.width(38.dp),
                        textAlign = TextAlign.End
                    )
                }
            }
        }
    } else {
        val bass = (eqState.bandGainsDb[0] + eqState.bandGainsDb[1]) * 0.5f
        val mid = eqState.bandGainsDb[5]
        val treb = (eqState.bandGainsDb[8] + eqState.bandGainsDb[9]) * 0.5f
        listOf("Bass (31–250 Hz)" to bass, "Midrange (500–2K Hz)" to mid, "Treble (4K–16K Hz)" to treb)
            .forEachIndexed { idx, (label, v) ->
                Column {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text(label, fontSize = 11.5.sp, color = Color.White.copy(0.8f))
                        Text(String.format("%+.1f dB", v), fontSize = 11.sp, fontFamily = FontFamily.Monospace, color = palette.vibrant)
                    }
                    Slider(
                        value = v,
                        onValueChange = { onSetSimpleBand(idx, it) },
                        valueRange = -12f..12f,
                        colors = SliderDefaults.colors(thumbColor = Color.White, activeTrackColor = palette.primary)
                    )
                }
            }
    }
}

@Composable
private fun ColumnScope.LocalPlayerSheetContent(
    ui: VibeUiState,
    localLibrary: LocalLibraryState,
    palette: VibePalette,
    onClose: () -> Unit,
    onPickLocalFiles: () -> Unit,
    onPickMusicFolder: () -> Unit,
    onRescanMusicFolder: () -> Unit,
    onPlayLocalLibrary: (List<LocalAudioTrack>, Int, Boolean) -> Unit,
    onLaunchMusicApp: (String) -> Unit,
    onPlayStation: (RadioStation) -> Unit,
    onReturnToSystem: () -> Unit
) {
    var activeTab by remember { mutableStateOf(if (localLibrary.tracks.isNotEmpty() || !localLibrary.folderUri.isNullOrBlank()) 0 else 1) }
    var searchQuery by remember { mutableStateOf("") }

    SheetHeader("Music Library & Radio", badge = "ANDROID AUTO READY", badgeGreen = true, onClose = onClose)

    // Quick-Launch Detected Streaming Apps Strip
    if (ui.detectedMusicApps.isNotEmpty()) {
        Row(
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            ui.detectedMusicApps.forEach { app ->
                Row(
                    modifier = Modifier
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.07f))
                        .border(0.75.dp, Color.White.copy(alpha = 0.14f), CircleShape)
                        .clickable { onLaunchMusicApp(app.packageName) }
                        .padding(horizontal = 10.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    if (app.icon != null) {
                        Image(
                            bitmap = app.icon.asImageBitmap(),
                            contentDescription = app.displayName,
                            modifier = Modifier.size(18.dp).clip(CircleShape)
                        )
                    } else {
                        Icon(Icons.Rounded.MusicNote, contentDescription = null, tint = palette.vibrant, modifier = Modifier.size(14.dp))
                    }
                    Text(app.displayName, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                }
            }
        }
    }

    // 2-Tab Switcher: Local Music Folder vs SomaFM Radio
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        SmallPill(
            label = if (localLibrary.tracks.isNotEmpty()) "Local Music (${localLibrary.tracks.size})" else "Local Music",
            selected = activeTab == 0,
            accent = palette.primary,
            modifier = Modifier.weight(1f)
        ) { activeTab = 0 }
        SmallPill(
            label = "SomaFM Radio (${SomaFmStations.ALL.size})",
            selected = activeTab == 1,
            accent = palette.primary,
            modifier = Modifier.weight(1f)
        ) { activeTab = 1 }
    }

    if (activeTab == 0) {
        val hasFolder = !localLibrary.folderUri.isNullOrBlank()
        // Folder status + quick actions
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Button(
                onClick = onPickMusicFolder,
                modifier = Modifier.weight(1f),
                border = BorderStroke(1.dp, palette.vibrant.copy(alpha = 0.85f)),
                colors = ButtonDefaults.buttonColors(
                    containerColor = palette.primary.copy(alpha = 0.28f),
                    contentColor = Color.White
                )
            ) {
                Icon(Icons.Rounded.FolderOpen, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(6.dp))
                Text(
                    text = if (hasFolder) localLibrary.folderName else "Choose Music Folder",
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            if (hasFolder) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(Color.White.copy(alpha = 0.08f))
                        .border(0.75.dp, Color.White.copy(alpha = 0.16f), CircleShape)
                        .clickable(onClick = onRescanMusicFolder),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(Icons.Rounded.Refresh, contentDescription = "Rescan Folder", tint = Color.White, modifier = Modifier.size(18.dp))
                }
            }
            OutlinedButton(
                onClick = onPickLocalFiles,
                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.28f))
            ) {
                Icon(Icons.Rounded.Add, contentDescription = null, tint = Color.White, modifier = Modifier.size(14.dp))
                Spacer(Modifier.width(3.dp))
                Text("Files", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
            }
        }

        if (localLibrary.isScanning) {
            Box(modifier = Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    CircularProgressIndicator(color = palette.vibrant, modifier = Modifier.size(30.dp), strokeWidth = 2.5.dp)
                    Text(
                        "Scanning \"${localLibrary.folderName}\"... (${localLibrary.scanProgressCount} tracks)",
                        color = Color.White.copy(0.85f),
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }
            }
        } else if (localLibrary.tracks.isEmpty()) {
            Box(modifier = Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.padding(horizontal = 20.dp)
                ) {
                    Icon(Icons.Rounded.FolderOpen, contentDescription = null, tint = Color.White.copy(0.35f), modifier = Modifier.size(38.dp))
                    Text(
                        text = if (hasFolder) "No audio files found inside \"${localLibrary.folderName}\"." else "Choose your Music folder once to scan your FLAC, MP3, WAV & M4A tracks automatically.",
                        color = Color.White.copy(0.65f),
                        fontSize = 12.5.sp,
                        textAlign = TextAlign.Center
                    )
                }
            }
        } else {
            val filtered = remember(localLibrary.tracks, searchQuery) {
                val q = searchQuery.trim()
                if (q.isEmpty()) localLibrary.tracks
                else localLibrary.tracks.filter {
                    it.title.contains(q, ignoreCase = true) ||
                        it.artist.contains(q, ignoreCase = true) ||
                        it.album.contains(q, ignoreCase = true)
                }
            }

            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                SmallPill("Play All", false, palette.primary, Modifier.weight(1f)) {
                    onPlayLocalLibrary(filtered, 0, false)
                }
                SmallPill("Shuffle All", false, Color(0xFF05D9E8), Modifier.weight(1f)) {
                    onPlayLocalLibrary(filtered, 0, true)
                }
                SmallPill("System Mix", false, Color.White.copy(0.5f), Modifier.weight(1f)) {
                    onReturnToSystem()
                }
            }

            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Search tracks, artists, albums...", fontSize = 11.5.sp, color = Color.White.copy(0.45f)) },
                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, tint = Color.White.copy(0.6f), modifier = Modifier.size(17.dp)) },
                trailingIcon = if (searchQuery.isNotEmpty()) {
                    { Icon(Icons.Rounded.Close, contentDescription = "Clear", tint = Color.White.copy(0.6f), modifier = Modifier.size(16.dp).clickable { searchQuery = "" }) }
                } else null,
                singleLine = true,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedTextColor = Color.White,
                    unfocusedTextColor = Color.White,
                    focusedBorderColor = palette.primary,
                    unfocusedBorderColor = Color.White.copy(0.16f)
                )
            )

            LazyColumn(
                modifier = Modifier.fillMaxWidth().weight(1f),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                itemsIndexed(filtered, key = { _, tr -> tr.uriString }) { idx, tr ->
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(Color.White.copy(alpha = 0.05f))
                            .border(0.5.dp, Color.White.copy(alpha = 0.09f), RoundedCornerShape(12.dp))
                            .clickable { onPlayLocalLibrary(filtered, idx, false) }
                            .padding(horizontal = 12.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Rounded.PlayArrow, contentDescription = null, tint = palette.vibrant, modifier = Modifier.size(18.dp))
                            Column(Modifier.weight(1f)) {
                                Text(tr.title, fontSize = 12.5.sp, fontWeight = FontWeight.Bold, color = Color.White, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(tr.artist, fontSize = 10.5.sp, color = Color.White.copy(0.58f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                        }
                        if (tr.durationMs > 0L) {
                            Text(
                                text = formatDurationMs(tr.durationMs),
                                fontSize = 10.sp,
                                fontFamily = FontFamily.Monospace,
                                color = Color.White.copy(0.50f),
                                modifier = Modifier.padding(start = 8.dp)
                            )
                        }
                    }
                }
            }
        }
    } else {
        // SomaFM Live Radio Tab
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
            Text("Curated SomaFM Live Radio", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(0.80f))
            OutlinedButton(
                onClick = onReturnToSystem,
                border = BorderStroke(1.dp, Color.White.copy(alpha = 0.28f))
            ) {
                Text("Return to System Mix", fontSize = 10.5.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
            }
        }
        LazyColumn(
            modifier = Modifier.fillMaxWidth().weight(1f),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(SomaFmStations.ALL.chunked(2)) { pair ->
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    pair.forEach { st ->
                        Column(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(12.dp))
                                .background(Color.White.copy(0.06f))
                                .border(0.75.dp, Color.White.copy(0.10f), RoundedCornerShape(12.dp))
                                .clickable { onPlayStation(st) }
                                .padding(11.dp),
                            verticalArrangement = Arrangement.spacedBy(2.dp)
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                                Icon(Icons.Rounded.Radio, contentDescription = null, tint = palette.vibrant, modifier = Modifier.size(14.dp))
                                Text(st.name, fontSize = 12.5.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            }
                            Text(st.genre, fontSize = 10.sp, color = Color.White.copy(0.55f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun VibeLogSheetContent(log: VibeLogSnapshot, palette: VibePalette, onClose: () -> Unit) {
    SheetHeader("Vibe Log & Audio DNA", badge = "100% LOCAL", onClose = onClose)

    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        StatCard(formatPlaytime(log.sessionSeconds), "Session", palette.primary, Modifier.weight(1f))
        StatCard("${log.tracksLogged}", "Tracks", Color(0xFF05D9E8), Modifier.weight(1f))
        StatCard("${log.avgBpm}", "Avg BPM", palette.vibrant, Modifier.weight(1f))
    }

    // 14-Day Activity Heatmap
    Text("14-Day Listening Heatmap", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(0.75f))
    val maxDay = (log.daily14Heatmap.maxOfOrNull { it.second } ?: 60L).coerceAtLeast(60L)
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(4.dp)) {
        log.daily14Heatmap.forEach { (dayLabel, sec) ->
            val ratio = (sec.toFloat() / maxDay.toFloat()).coerceIn(0f, 1f)
            val bg = when {
                sec <= 0L -> Color.White.copy(0.06f)
                ratio < 0.35f -> Color(0x4405D9E8)
                ratio < 0.7f -> Color(0x99FF5E3A)
                else -> Color(0xEEFF2A6D)
            }
            Box(
                modifier = Modifier
                    .weight(1f)
                    .aspectRatio(1f)
                    .clip(RoundedCornerShape(4.dp))
                    .background(bg),
                contentAlignment = Alignment.Center
            ) {
                Text(dayLabel, fontSize = 7.sp, fontFamily = FontFamily.Monospace, color = Color.White.copy(0.75f))
            }
        }
    }

    if (log.topTracks.isNotEmpty()) {
        Text("Top Rotations", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(0.75f))
        log.topTracks.forEachIndexed { idx, (name, sec) ->
            Row(
                Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(10.dp))
                    .background(Color.White.copy(0.05f))
                    .padding(horizontal = 10.dp, vertical = 8.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("#${idx + 1}  $name", fontSize = 11.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                Text(formatPlaytime(sec), fontSize = 10.5.sp, fontFamily = FontFamily.Monospace, color = palette.vibrant)
            }
        }
    }
}

@Composable
private fun StatCard(value: String, label: String, color: Color, modifier: Modifier) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(12.dp))
            .background(Color.White.copy(0.05f))
            .border(0.75.dp, Color.White.copy(0.08f), RoundedCornerShape(12.dp))
            .padding(12.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Text(value, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = color)
        Text(label, fontSize = 10.sp, color = Color.White.copy(0.55f))
    }
}

@Composable
private fun ColumnScope.PresetsSheetContent(
    ui: VibeUiState,
    palette: VibePalette,
    onClose: () -> Unit,
    onSelectPreset: (String) -> Unit,
    onToggleFav: (String) -> Unit
) {
    var query by remember { mutableStateOf("") }
    var favoritesOnly by remember { mutableStateOf(false) }

    val allPresets = ui.milkDropPresets
    val filtered = remember(allPresets, ui.favoriteMilkPresets, query, favoritesOnly) {
        val base = if (favoritesOnly) allPresets.filter { it in ui.favoriteMilkPresets } else allPresets
        val q = query.trim()
        if (q.isEmpty()) base else base.filter { it.contains(q, ignoreCase = true) }
    }

    SheetHeader(
        title = "MilkDrop 2 Presets",
        badge = "${allPresets.size} WINAMP",
        badgeGreen = allPresets.isNotEmpty(),
        onClose = onClose
    )

    OutlinedTextField(
        value = query,
        onValueChange = { query = it },
        placeholder = { Text("Search Flexi, Geiss, Martin, Rovastar, Fish Pond...", fontSize = 11.5.sp, color = Color.White.copy(0.45f)) },
        leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null, tint = Color.White.copy(0.6f), modifier = Modifier.size(18.dp)) },
        trailingIcon = if (query.isNotEmpty()) {
            {
                Icon(
                    Icons.Rounded.Close,
                    contentDescription = "Clear",
                    tint = Color.White.copy(0.6f),
                    modifier = Modifier.size(16.dp).clickable { query = "" }
                )
            }
        } else null,
        singleLine = true,
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier.fillMaxWidth(),
        colors = OutlinedTextFieldDefaults.colors(
            focusedTextColor = Color.White,
            unfocusedTextColor = Color.White,
            focusedBorderColor = palette.primary,
            unfocusedBorderColor = Color.White.copy(0.16f)
        )
    )

    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        SmallPill("All (${allPresets.size})", !favoritesOnly, palette.primary, Modifier.weight(1f)) { favoritesOnly = false }
        SmallPill("Favorites (${ui.favoriteMilkPresets.size})", favoritesOnly, Color(0xFFFFD600), Modifier.weight(1f)) { favoritesOnly = true }
    }

    if (filtered.isEmpty()) {
        Box(
            modifier = Modifier.fillMaxWidth().weight(1f),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = if (allPresets.isEmpty()) "Initializing MilkDrop 2 WebGL2 library..." else if (favoritesOnly) "No favorite presets yet. Tap any star to save one." else "No presets matched \"$query\".",
                color = Color.White.copy(0.55f),
                fontSize = 12.5.sp,
                textAlign = TextAlign.Center
            )
        }
    } else {
        LazyColumn(
            modifier = Modifier.fillMaxWidth().weight(1f),
            verticalArrangement = Arrangement.spacedBy(7.dp)
        ) {
            items(filtered, key = { it }) { presetName ->
                val selected = presetName == ui.currentMilkPresetName && ui.visualizerMode == VisualizerMode.PLASMA_ORGANIC
                val fav = presetName in ui.favoriteMilkPresets
                val dashIdx = presetName.indexOf(" - ")
                val author = if (dashIdx > 0) presetName.substring(0, dashIdx) else "MilkDrop 2"
                val title = if (dashIdx > 0) presetName.substring(dashIdx + 3) else presetName

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (selected) palette.primary.copy(0.20f) else Color.White.copy(0.05f))
                        .border(0.75.dp, if (selected) palette.primary else Color.White.copy(0.08f), RoundedCornerShape(12.dp))
                        .clickable { onSelectPreset(presetName) }
                        .padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(Modifier.weight(1f).padding(end = 8.dp)) {
                        Text(title, fontSize = 12.5.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(author, fontSize = 10.sp, color = Color.White.copy(0.55f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                    Box(
                        modifier = Modifier
                            .size(30.dp)
                            .clip(CircleShape)
                            .clickable { onToggleFav(presetName) },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (fav) Icons.Rounded.Star else Icons.Rounded.StarOutline,
                            contentDescription = "Favorite",
                            tint = if (fav) Color(0xFFFFD600) else Color.White.copy(0.4f),
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ColumnScope.LyricsSheetContent(
    ui: VibeUiState,
    palette: VibePalette,
    onClose: () -> Unit,
    onSeekMs: (Long) -> Unit
) {
    val listState = rememberLazyListState()
    val hasSynced = remember(ui.lyrics) { ui.lyrics.any { it.timeMs != null } }

    val activeIdx = remember(ui.lyrics, ui.currentPositionMs) {
        if (!hasSynced) -1
        else {
            var idx = -1
            for (i in ui.lyrics.indices) {
                val t = ui.lyrics[i].timeMs
                if (t != null && t <= ui.currentPositionMs + 220L) idx = i
                else if (t != null && t > ui.currentPositionMs + 220L) break
            }
            idx
        }
    }

    // Smoothly auto-scroll to keep the active lyric centered as the track plays (pauses while user drags!)
    LaunchedEffect(activeIdx, ui.lyrics) {
        if (activeIdx >= 0 && !listState.isScrollInProgress) {
            listState.animateScrollToItem((activeIdx - 2).coerceAtLeast(0))
        }
    }

    SheetHeader(
        title = "Synced Karaoke Lyrics",
        badge = if (hasSynced) "LRC AUTO-SYNC" else if (ui.lyricsLoading) "SYNCING..." else "LRCLIB",
        badgeGreen = ui.lyrics.isNotEmpty(),
        onClose = onClose
    )
    if (ui.lyrics.isEmpty()) {
        Box(modifier = Modifier.fillMaxWidth().weight(1f), contentAlignment = Alignment.Center) {
            Text(
                text = if (ui.lyricsLoading) "Fetching synced lyrics via LRCLIB..." else "No lyrics found for this track yet. Play any track in Spotify, YouTube Music, Apple Music, or Tidal.",
                color = Color.White.copy(0.65f),
                fontSize = 13.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = 16.dp)
            )
        }
    } else {
        LazyColumn(
            state = listState,
            modifier = Modifier.fillMaxWidth().weight(1f),
            contentPadding = PaddingValues(top = 8.dp, bottom = 40.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            itemsIndexed(ui.lyrics) { index, line ->
                val isActive = hasSynced && index == activeIdx
                val isPast = hasSynced && index < activeIdx
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(if (isActive) palette.primary.copy(alpha = 0.22f) else Color.Transparent)
                        .border(
                            width = if (isActive) 0.75.dp else 0.dp,
                            color = if (isActive) palette.vibrant.copy(alpha = 0.6f) else Color.Transparent,
                            shape = RoundedCornerShape(12.dp)
                        )
                        .clickable(enabled = line.timeMs != null) { line.timeMs?.let(onSeekMs) }
                        .padding(horizontal = 12.dp, vertical = 7.dp)
                ) {
                    Text(
                        text = line.text,
                        fontSize = if (isActive) 18.sp else 14.5.sp,
                        fontWeight = if (isActive) FontWeight.ExtraBold else FontWeight.Medium,
                        lineHeight = if (isActive) 24.sp else 20.sp,
                        color = when {
                            isActive -> Color.White
                            isPast -> Color.White.copy(0.45f)
                            else -> Color.White.copy(0.76f)
                        }
                    )
                }
            }
        }
    }
}

@Composable
private fun SettingsSheetContent(
    ui: VibeUiState,
    palette: VibePalette,
    captureSource: AudioCaptureSource,
    lightConfig: SmartLightConfig,
    localLibrary: LocalLibraryState,
    onClose: () -> Unit,
    onSetLayout: (LayoutMode) -> Unit,
    onSetSkin: (DeckSkin) -> Unit,
    onSetTheme: (ThemePaletteMode) -> Unit,
    onToggleVisualizerEnabled: (VisualizerMode) -> Unit,
    onSetAudioSource: (AudioCaptureSource) -> Unit,
    onSetHudAutoHideSeconds: (Int) -> Unit,
    onSetWallpaperVisual: (AmbientVisualMode) -> Unit,
    onSetDreamVisual: (AmbientVisualMode) -> Unit,
    onToggleKeepScreenOn: () -> Unit,
    onRequestAudioPermission: () -> Unit,
    onOpenNotificationAccess: () -> Unit,
    onPickMusicFolder: () -> Unit,
    onReopenSetupWizard: () -> Unit,
    onOpenLiveWallpaperPicker: () -> Unit,
    onOpenDreamSettings: () -> Unit,
    onEnterPipMode: () -> Unit,
    onUpdateSmartLights: (SmartLightConfig) -> Unit,
    onTestSmartLights: () -> Unit
) {
    SheetHeader("VibeAmp Settings", badge = "v3.1", onClose = onClose)

    // 1. Android Permissions & Privacy Promise
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        Icon(Icons.Rounded.VerifiedUser, contentDescription = null, tint = Color(0xFF00E676), modifier = Modifier.size(15.dp))
        Text("100% On-Device • Zero Audio Recording • Zero Data Capture", fontSize = 10.5.sp, fontWeight = FontWeight.Bold, color = Color(0xFF00E676))
    }
    Text("Mainstream App Audio & Library Setup", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.vibrant)
    ActionTile(
        icon = Icons.Rounded.Mic,
        title = if (ui.hasAudioPermission) "System Audio Tap Connected" else "Enable Live Audio Beat Sync",
        subtitle = "Reads live FFT frequencies from Spotify, YouTube Music, Apple Music & Tidal (never records)",
        highlight = !ui.hasAudioPermission,
        accent = palette.primary,
        onClick = onRequestAudioPermission
    )
    ActionTile(
        icon = Icons.Rounded.NotificationsActive,
        title = if (ui.hasNotificationAccess) "Media Access Connected" else "Enable Track Art & Media Controls",
        subtitle = "Reads Now Playing track title, cover art & lyrics only (ignores all personal messages)",
        highlight = !ui.hasNotificationAccess,
        accent = palette.primary,
        onClick = onOpenNotificationAccess
    )
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        ActionTile(
            icon = Icons.Rounded.FolderOpen,
            title = if (!localLibrary.folderUri.isNullOrBlank()) localLibrary.folderName else "Music Folder",
            subtitle = if (localLibrary.tracks.isNotEmpty()) "${localLibrary.tracks.size} local tracks" else "Pick FLAC/MP3 folder",
            highlight = false,
            accent = palette.primary,
            onClick = onPickMusicFolder,
            modifier = Modifier.weight(1f)
        )
        ActionTile(
            icon = Icons.Rounded.AutoFixHigh,
            title = "Setup Wizard",
            subtitle = "Re-run quick setup",
            highlight = false,
            accent = palette.primary,
            onClick = onReopenSetupWizard,
            modifier = Modifier.weight(1f)
        )
    }
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        ActionTile(
            icon = Icons.Rounded.Wallpaper,
            title = "Live Wallpaper",
            subtitle = "Using: ${ui.wallpaperVisualMode.label}",
            highlight = false,
            accent = palette.primary,
            onClick = onOpenLiveWallpaperPicker,
            modifier = Modifier.weight(1f)
        )
        ActionTile(
            icon = Icons.Rounded.BatteryChargingFull,
            title = "Charging Stand",
            subtitle = "Using: ${ui.dreamVisualMode.label}",
            highlight = false,
            accent = palette.primary,
            onClick = onOpenDreamSettings,
            modifier = Modifier.weight(1f)
        )
    }

    // Live Wallpaper & Charging Stand Visual Pickers (default: MilkDrop!)
    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
        Text("Live Wallpaper Visual", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(0.82f))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            AmbientVisualMode.entries.forEach { vm ->
                SmallPill(vm.label, ui.wallpaperVisualMode == vm, palette.primary, Modifier.weight(1f)) {
                    onSetWallpaperVisual(vm)
                }
            }
        }
        Text("Charging Stand (Always-On) Visual", fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(0.82f), modifier = Modifier.padding(top = 4.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            AmbientVisualMode.entries.forEach { vm ->
                SmallPill(vm.label, ui.dreamVisualMode == vm, palette.primary, Modifier.weight(1f)) {
                    onSetDreamVisual(vm)
                }
            }
        }
    }

    ActionTile(
        icon = Icons.Rounded.PictureInPictureAlt,
        title = "Floating Ghost Mini-Bar (Android PiP)",
        subtitle = "Float VibeAmp over Spotify, Chrome, or games",
        highlight = false,
        accent = palette.primary,
        onClick = onEnterPipMode
    )

    // 2. Landing Layout Mode (Immersive vs Docked)
    Text("Layout Mode", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(0.85f))
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        LayoutMode.entries.forEach { m ->
            SmallPill(m.label, ui.layoutMode == m, palette.primary, Modifier.weight(1f)) { onSetLayout(m) }
        }
    }

    // 2b. Immersive HUD Auto-Hide Timer (mirrors desktop VibeAmp!)
    Text("Immersive Player Auto-Hide", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(0.85f))
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        listOf(0 to "Off", 3 to "3s", 5 to "5s", 8 to "8s", 15 to "15s").forEach { (sec, lbl) ->
            SmallPill(lbl, ui.hudAutoHideSeconds == sec, palette.primary, Modifier.weight(1f)) {
                onSetHudAutoHideSeconds(sec)
            }
        }
    }

    // 3. Player Card Style (Floating Deck Chassis)
    Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text("Player Card Style", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(0.85f))
        Text("Changes the floating player card frame, play button & typography", fontSize = 10.sp, color = Color.White.copy(0.55f))
    }
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        DeckSkin.entries.forEach { sk ->
            SmallPill(sk.label, ui.deckSkin == sk, palette.primary) { onSetSkin(sk) }
        }
    }

    // 4. UltraBlur Color Palettes
    Text("UltraBlur Color Palette", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(0.8f))
    Row(Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        ThemePaletteMode.entries.forEach { tm ->
            SmallPill(tm.label, ui.themeMode == tm, palette.primary) { onSetTheme(tm) }
        }
    }

    // 5. Audio Capture Source
    Text("Audio Capture Source", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(0.8f))
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        AudioCaptureSource.entries.forEach { src ->
            SmallPill(src.label, captureSource == src, palette.primary, Modifier.fillMaxWidth()) { onSetAudioSource(src) }
        }
    }

    // 6. Keep Screen On (OLED Desk Stand)
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
        Column(Modifier.weight(1f)) {
            Text("Keep Screen Awake (Desk Stand)", fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
            Text("Prevents screen sleep while visualizing", fontSize = 10.5.sp, color = Color.White.copy(0.62f))
        }
        Switch(
            checked = ui.keepScreenOn,
            onCheckedChange = { onToggleKeepScreenOn() },
            colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = palette.primary)
        )
    }

    // 7. Enabled Visualizers
    Text("Header Visualizer Pills", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White.copy(0.85f))
    VisualizerMode.entries.forEach { vm ->
        Row(
            Modifier.fillMaxWidth().clickable { onToggleVisualizerEnabled(vm) }.padding(vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Checkbox(
                checked = vm in ui.enabledVisualizers,
                onCheckedChange = { onToggleVisualizerEnabled(vm) },
                colors = CheckboxDefaults.colors(checkedColor = palette.primary, checkmarkColor = Color.White, uncheckedColor = Color.White.copy(0.5f))
            )
            Text(vm.fullName, fontSize = 12.sp, color = Color.White.copy(0.92f))
        }
    }

    // 8. Local LAN Smart Lights (WLED / Govee / Hue)
    Text("Local Wi-Fi Smart Lights (WLED / Govee / Hue)", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = palette.vibrant)
    var hostDraft by remember(lightConfig.host) { mutableStateOf(lightConfig.host) }
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            Icon(Icons.Rounded.Lightbulb, contentDescription = null, tint = palette.vibrant, modifier = Modifier.size(16.dp))
            Text("Enable Smart Light Sync", fontSize = 12.sp, color = Color.White)
        }
        Switch(
            checked = lightConfig.enabled,
            onCheckedChange = { onUpdateSmartLights(lightConfig.copy(enabled = it, host = hostDraft)) },
            colors = SwitchDefaults.colors(checkedThumbColor = Color.White, checkedTrackColor = palette.primary)
        )
    }
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
        listOf("wled" to "WLED", "govee" to "Govee", "hue" to "Hue").forEach { (id, lbl) ->
            SmallPill(lbl, lightConfig.protocol == id, palette.primary, Modifier.weight(1f)) {
                onUpdateSmartLights(lightConfig.copy(protocol = id, host = hostDraft))
            }
        }
    }
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
        OutlinedTextField(
            value = hostDraft,
            onValueChange = {
                hostDraft = it
                onUpdateSmartLights(lightConfig.copy(host = it))
            },
            placeholder = { Text("Device IP (e.g. 192.168.1.50)", fontSize = 11.sp, color = Color.White.copy(0.45f)) },
            singleLine = true,
            modifier = Modifier.weight(1f),
            colors = OutlinedTextFieldDefaults.colors(
                focusedTextColor = Color.White,
                unfocusedTextColor = Color.White,
                focusedBorderColor = palette.vibrant,
                unfocusedBorderColor = Color.White.copy(0.24f)
            )
        )
        OutlinedButton(
            onClick = onTestSmartLights,
            border = BorderStroke(1.dp, Color.White.copy(0.30f))
        ) {
            Text("Pulse", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
        }
    }
}

@Composable
private fun ActionTile(
    icon: ImageVector,
    title: String,
    subtitle: String,
    highlight: Boolean,
    accent: Color,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(if (highlight) accent.copy(0.18f) else Color.White.copy(0.06f))
            .border(0.75.dp, if (highlight) accent else Color.White.copy(0.10f), RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(11.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Icon(icon, contentDescription = null, tint = if (highlight) accent else Color.White.copy(0.85f), modifier = Modifier.size(20.dp))
        Column(Modifier.weight(1f)) {
            Text(title, fontSize = 12.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(subtitle, fontSize = 10.sp, color = Color.White.copy(0.6f), maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
    }
}

@Composable
private fun SmallPill(
    label: String,
    selected: Boolean,
    accent: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Box(
        modifier = modifier
            .clip(CircleShape)
            .background(if (selected) accent.copy(alpha = 0.28f) else Color.White.copy(alpha = 0.06f))
            .border(0.75.dp, if (selected) accent else Color.White.copy(alpha = 0.12f), CircleShape)
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 7.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = label,
            fontSize = 11.sp,
            fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            color = if (selected) Color.White else Color.White.copy(0.78f),
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

private fun formatPlaytime(seconds: Long): String {
    if (seconds < 60) return "${seconds}s"
    val mins = seconds / 60
    return if (mins < 60) "${mins}m" else String.format("%.1fh", seconds / 3600f)
}
