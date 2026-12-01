package com.vibeamp.android.ui

import android.content.res.Configuration
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vibeamp.android.model.AudioCaptureSource
import com.vibeamp.android.model.AudioFrame
import com.vibeamp.android.model.EqState
import com.vibeamp.android.model.LayoutMode
import com.vibeamp.android.model.TrackInfo
import com.vibeamp.android.model.VibePalette
import com.vibeamp.android.model.VisualizerMode
import com.vibeamp.android.visualizers.UltraBlurBackdrop
import com.vibeamp.android.visualizers.VisualizerStage

@Composable
fun VibeAmpRootScreen(
    viewModel: VibeViewModel,
    isInPipMode: Boolean,
    onRequestAudioPermission: () -> Unit,
    onOpenNotificationAccess: () -> Unit,
    onOpenLiveWallpaperPicker: () -> Unit,
    onOpenDreamSettings: () -> Unit,
    onPickLocalFiles: () -> Unit,
    onPickMusicFolder: () -> Unit,
    onEnterPipMode: () -> Unit
) {
    val ui by viewModel.ui.collectAsState()
    val audio by viewModel.audioFrame.collectAsState()
    val track by viewModel.trackInfo.collectAsState()
    val palette by viewModel.activePalette.collectAsState()
    val eqState by viewModel.eqState.collectAsState()
    val vibeLog by viewModel.vibeLog.collectAsState()
    val captureSource by viewModel.captureSource.collectAsState()
    val lightConfig by viewModel.smartLightConfig.collectAsState()
    val localLibrary by viewModel.localLibrary.collectAsState()

    if (isInPipMode) {
        PipGhostMiniBar(
            ui = ui,
            audio = audio,
            track = track,
            palette = palette
        )
        return
    }

    val isLandscape = LocalConfiguration.current.orientation == Configuration.ORIENTATION_LANDSCAPE

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF07070B))
    ) {
        if (ui.layoutMode == LayoutMode.IMMERSIVE) {
            // =================================================================
            // IMMERSIVE LANDING MODE (Mirrors user's favorite desktop screenshot!)
            // Full-bleed edge-to-edge visualizer + floating Obsidian Glass Deck
            // =================================================================
            VisualizerStage(
                mode = ui.visualizerMode,
                audio = audio,
                palette = palette,
                track = track,
                preset = ui.currentPreset,
                lyrics = ui.lyrics,
                lyricsLoading = ui.lyricsLoading,
                currentPositionMs = ui.currentPositionMs,
                isImmersive = true,
                hudVisible = ui.hudVisible,
                artStyle = ui.artStyle,
                milkCommandNonce = ui.milkCommandNonce,
                pendingMilkCommand = ui.pendingMilkCommand,
                onMilkPresetsReady = viewModel::onMilkPresetsReady,
                onMilkPresetChanged = viewModel::onMilkPresetChanged,
                onTapStage = { viewModel.toggleHudVisible() },
                onDoubleTapStage = { viewModel.toggleFavoriteCurrentPreset() },
                onSwipeNext = { viewModel.nextPreset() },
                onSwipePrev = { viewModel.prevPreset() },
                onSeekLyricMs = { viewModel.seekTo(it) },
                modifier = Modifier.fillMaxSize()
            )

            // Floating Top Header & MilkDrop 2 Preset Capsule
            AnimatedVisibility(
                visible = ui.hudVisible,
                enter = fadeIn() + slideInVertically { -it / 2 },
                exit = fadeOut() + slideOutVertically { -it / 2 },
                modifier = Modifier.align(Alignment.TopCenter)
            ) {
                Column(modifier = Modifier.fillMaxWidth().statusBarsPadding()) {
                    VibeTopHeader(
                        ui = ui,
                        audio = audio,
                        palette = palette,
                        eqState = eqState,
                        isLandscape = isLandscape,
                        onSelectVisualizer = viewModel::setVisualizerMode,
                        onOpenDeck = { viewModel.setActiveSheet(ActiveSheet.PLAYER) },
                        onOpenEq = { viewModel.setActiveSheet(ActiveSheet.EQ) },
                        onOpenVibeLog = { viewModel.setActiveSheet(ActiveSheet.VIBE_LOG) },
                        onToggleLayout = viewModel::toggleLayoutMode,
                        onOpenSettings = { viewModel.setActiveSheet(ActiveSheet.SETTINGS) }
                    )

                    if (ui.visualizerMode == VisualizerMode.PLASMA_ORGANIC) {
                        PresetOverlayHud(
                            presetName = ui.currentMilkPresetName,
                            isFavorite = ui.currentMilkPresetName in ui.favoriteMilkPresets,
                            isShuffleEnabled = ui.milkShuffleEnabled,
                            isLocked = ui.presetLocked,
                            autoCycleSeconds = ui.autoCycleSeconds,
                            onOpenPresets = { viewModel.setActiveSheet(ActiveSheet.PRESETS) },
                            onToggleFav = { viewModel.touchHudInteraction(); viewModel.toggleFavoriteCurrentPreset() },
                            onPrev = { viewModel.touchHudInteraction(); viewModel.prevPreset() },
                            onNext = { viewModel.touchHudInteraction(); viewModel.nextPreset() },
                            onToggleShuffle = { viewModel.touchHudInteraction(); viewModel.toggleMilkShuffle() },
                            onCycleTimer = { viewModel.touchHudInteraction(); viewModel.cycleAutoPresetTimer() },
                            onToggleLock = { viewModel.touchHudInteraction(); viewModel.togglePresetLock() }
                        )
                    } else if (ui.visualizerMode == VisualizerMode.ART_FOCUS) {
                        ArtStyleToggleHud(
                            artStyle = ui.artStyle,
                            accent = palette.primary,
                            onSelectStyle = viewModel::setArtStyle
                        )
                    }

                    // Gentle 1-tap onboarding pill that explains privacy clearly before launching Android's prompt
                    if (!ui.hasAudioPermission || !ui.hasNotificationAccess) {
                        PermissionBannerPill(
                            hasAudio = ui.hasAudioPermission,
                            hasNotif = ui.hasNotificationAccess,
                            accent = palette.primary,
                            onGrantAudio = { viewModel.showPermissionDialog(PermissionDialogType.AUDIO) },
                            onGrantNotif = { viewModel.showPermissionDialog(PermissionDialogType.MEDIA_ACCESS) }
                        )
                    }
                }
            }

            // Floating Obsidian Glass Media Deck Card hovering cleanly at bottom
            AnimatedVisibility(
                visible = ui.hudVisible,
                enter = fadeIn() + slideInVertically { it / 2 },
                exit = fadeOut() + slideOutVertically { it / 2 },
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .navigationBarsPadding()
                    .padding(horizontal = 14.dp, vertical = 12.dp)
            ) {
                FloatingObsidianDeck(
                    track = track,
                    audio = audio,
                    palette = palette,
                    skin = ui.deckSkin,
                    vuStyle = ui.vuStyle,
                    currentPositionMs = ui.currentPositionMs,
                    floatingStyle = true,
                    isCompactLandscape = isLandscape,
                    onPrev = { viewModel.touchHudInteraction(); viewModel.skipPrevious() },
                    onPlayPause = { viewModel.touchHudInteraction(); viewModel.togglePlayPause() },
                    onNext = { viewModel.touchHudInteraction(); viewModel.skipNext() },
                    onSeekMs = { viewModel.touchHudInteraction(); viewModel.seekTo(it) },
                    onOpenLyrics = { viewModel.setActiveSheet(ActiveSheet.LYRICS) },
                    onToggleVuStyle = { viewModel.touchHudInteraction(); viewModel.toggleVuStyle() }
                )
            }
        } else {
            // =================================================================
            // DOCKED MODE (Portrait Split with Draggable Grip / Landscape Desk Stand)
            // =================================================================
            UltraBlurBackdrop(audio = audio, palette = palette)
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .navigationBarsPadding()
            ) {
                VibeTopHeader(
                    ui = ui,
                    audio = audio,
                    palette = palette,
                    eqState = eqState,
                    isLandscape = isLandscape,
                    onSelectVisualizer = viewModel::setVisualizerMode,
                    onOpenDeck = { viewModel.setActiveSheet(ActiveSheet.PLAYER) },
                    onOpenEq = { viewModel.setActiveSheet(ActiveSheet.EQ) },
                    onOpenVibeLog = { viewModel.setActiveSheet(ActiveSheet.VIBE_LOG) },
                    onToggleLayout = viewModel::toggleLayoutMode,
                    onOpenSettings = { viewModel.setActiveSheet(ActiveSheet.SETTINGS) }
                )

                if (isLandscape) {
                    // Landscape Desk-Stand Side-by-Side Split
                    Row(Modifier.weight(1f).fillMaxWidth()) {
                        Box(Modifier.weight(1.25f).fillMaxHeight()) {
                            VisualizerStage(
                                mode = ui.visualizerMode,
                                audio = audio,
                                palette = palette,
                                track = track,
                                preset = ui.currentPreset,
                                lyrics = ui.lyrics,
                                lyricsLoading = ui.lyricsLoading,
                                currentPositionMs = ui.currentPositionMs,
                                isImmersive = false,
                                artStyle = ui.artStyle,
                                milkCommandNonce = ui.milkCommandNonce,
                                pendingMilkCommand = ui.pendingMilkCommand,
                                onMilkPresetsReady = viewModel::onMilkPresetsReady,
                                onMilkPresetChanged = viewModel::onMilkPresetChanged,
                                onTapStage = {},
                                onDoubleTapStage = { viewModel.toggleFavoriteCurrentPreset() },
                                onSwipeNext = { viewModel.nextPreset() },
                                onSwipePrev = { viewModel.prevPreset() },
                                onSeekLyricMs = { viewModel.seekTo(it) }
                            )
                        }
                        Box(
                            modifier = Modifier.weight(0.95f).fillMaxHeight().padding(10.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            FloatingObsidianDeck(
                                track = track,
                                audio = audio,
                                palette = palette,
                                skin = ui.deckSkin,
                                vuStyle = ui.vuStyle,
                                currentPositionMs = ui.currentPositionMs,
                                floatingStyle = true,
                                onPrev = viewModel::skipPrevious,
                                onPlayPause = viewModel::togglePlayPause,
                                onNext = viewModel::skipNext,
                                onSeekMs = viewModel::seekTo,
                                onOpenLyrics = { viewModel.setActiveSheet(ActiveSheet.LYRICS) },
                                onToggleVuStyle = viewModel::toggleVuStyle
                            )
                        }
                    }
                } else {
                    // Portrait Vertical Dock with Interactive Splitter Grip
                    Box(Modifier.weight(ui.dockStageWeight).fillMaxWidth()) {
                        VisualizerStage(
                            mode = ui.visualizerMode,
                            audio = audio,
                            palette = palette,
                            track = track,
                            preset = ui.currentPreset,
                            lyrics = ui.lyrics,
                            lyricsLoading = ui.lyricsLoading,
                            currentPositionMs = ui.currentPositionMs,
                            isImmersive = false,
                            artStyle = ui.artStyle,
                            milkCommandNonce = ui.milkCommandNonce,
                            pendingMilkCommand = ui.pendingMilkCommand,
                            onMilkPresetsReady = viewModel::onMilkPresetsReady,
                            onMilkPresetChanged = viewModel::onMilkPresetChanged,
                            onTapStage = {},
                            onDoubleTapStage = { viewModel.toggleFavoriteCurrentPreset() },
                            onSwipeNext = { viewModel.nextPreset() },
                            onSwipePrev = { viewModel.prevPreset() },
                            onSeekLyricMs = { viewModel.seekTo(it) }
                        )
                        if (ui.visualizerMode == VisualizerMode.PLASMA_ORGANIC) {
                            PresetOverlayHud(
                                presetName = ui.currentMilkPresetName,
                                isFavorite = ui.currentMilkPresetName in ui.favoriteMilkPresets,
                                isShuffleEnabled = ui.milkShuffleEnabled,
                                isLocked = ui.presetLocked,
                                autoCycleSeconds = ui.autoCycleSeconds,
                                onOpenPresets = { viewModel.setActiveSheet(ActiveSheet.PRESETS) },
                                onToggleFav = viewModel::toggleFavoriteCurrentPreset,
                                onPrev = viewModel::prevPreset,
                                onNext = viewModel::nextPreset,
                                onToggleShuffle = viewModel::toggleMilkShuffle,
                                onCycleTimer = viewModel::cycleAutoPresetTimer,
                                onToggleLock = viewModel::togglePresetLock,
                                modifier = Modifier.align(Alignment.TopCenter)
                            )
                        } else if (ui.visualizerMode == VisualizerMode.ART_FOCUS) {
                            ArtStyleToggleHud(
                                artStyle = ui.artStyle,
                                accent = palette.primary,
                                onSelectStyle = viewModel::setArtStyle,
                                modifier = Modifier.align(Alignment.TopCenter)
                            )
                        }
                    }

                    // Draggable Glowing Splitter Handle
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(14.dp)
                            .background(Color(0xAA0A0A12))
                            .pointerInput(Unit) {
                                detectVerticalDragGestures { _, dragAmount ->
                                    viewModel.updateDockSplit(dragAmount / 1800f)
                                }
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        Box(
                            Modifier
                                .width(44.dp)
                                .height(4.dp)
                                .clip(CircleShape)
                                .background(palette.primary.copy(alpha = 0.65f))
                        )
                    }

                    Box(
                        modifier = Modifier
                            .weight(1f - ui.dockStageWeight)
                            .fillMaxWidth()
                            .padding(horizontal = 10.dp, vertical = 6.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        FloatingObsidianDeck(
                            track = track,
                            audio = audio,
                            palette = palette,
                            skin = ui.deckSkin,
                            vuStyle = ui.vuStyle,
                            currentPositionMs = ui.currentPositionMs,
                            floatingStyle = true,
                            onPrev = viewModel::skipPrevious,
                            onPlayPause = viewModel::togglePlayPause,
                            onNext = viewModel::skipNext,
                            onSeekMs = viewModel::seekTo,
                            onOpenLyrics = { viewModel.setActiveSheet(ActiveSheet.LYRICS) },
                            onToggleVuStyle = viewModel::toggleVuStyle
                        )
                    }
                }
            }
        }

        // Sleek Floating Toast Notification
        AnimatedVisibility(
            visible = ui.toastMessage != null,
            enter = fadeIn(),
            exit = fadeOut(),
            modifier = Modifier
                .align(Alignment.TopCenter)
                .statusBarsPadding()
                .padding(top = 102.dp)
        ) {
            Box(
                modifier = Modifier
                    .clip(CircleShape)
                    .background(Color(0xDD0D0D18))
                    .border(0.75.dp, palette.primary.copy(0.6f), CircleShape)
                    .padding(horizontal = 14.dp, vertical = 6.dp)
            ) {
                Text(ui.toastMessage.orEmpty(), color = Color.White, fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold)
            }
        }

        // Modal Bottom Sheets (only feed live 60Hz AudioFrame when EQ sheet is open — cuts sheet recompositions ~70%!)
        val sheetAudio = if (ui.activeSheet == ActiveSheet.EQ) audio else AudioFrame.IDLE
        VibeActiveBottomSheet(
            ui = ui,
            audio = sheetAudio,
            palette = palette,
            eqState = eqState,
            vibeLog = vibeLog,
            captureSource = captureSource,
            lightConfig = lightConfig,
            localLibrary = localLibrary,
            onDismiss = viewModel::closeSheet,
            onSetEqEnabled = viewModel::setEqEnabled,
            onSetEqThreeBand = viewModel::setEqThreeBand,
            onSetEqPreamp = viewModel::setEqPreamp,
            onSetEqBand = viewModel::setEqBand,
            onSetEqSimpleBand = viewModel::setEqSimpleBand,
            onApplyEqPreset = viewModel::applyEqPreset,
            onResetEq = viewModel::resetEqFlat,
            onPickLocalFiles = onPickLocalFiles,
            onPickMusicFolder = onPickMusicFolder,
            onRescanMusicFolder = viewModel::rescanMusicFolder,
            onPlayLocalLibrary = viewModel::playLocalLibraryTracks,
            onLaunchMusicApp = viewModel::launchDetectedMusicApp,
            onPlayStation = viewModel::playRadioStation,
            onReturnToSystemAudio = viewModel::stopLocalDeckAndReturnToSystem,
            onSelectMilkPreset = viewModel::selectMilkPresetByName,
            onToggleFavMilkPreset = viewModel::toggleFavoriteMilkPreset,
            onSetLayout = viewModel::setLayoutMode,
            onSetSkin = viewModel::setDeckSkin,
            onSetTheme = viewModel::setThemeMode,
            onToggleVisualizerEnabled = viewModel::toggleVisualizerEnabled,
            onSetAudioSource = viewModel::setAudioSource,
            onSetHudAutoHideSeconds = viewModel::setHudAutoHideSeconds,
            onSetWallpaperVisual = viewModel::setWallpaperVisualMode,
            onSetDreamVisual = viewModel::setDreamVisualMode,
            onToggleKeepScreenOn = viewModel::toggleKeepScreenOn,
            onRequestAudioPermission = { viewModel.showPermissionDialog(PermissionDialogType.AUDIO) },
            onOpenNotificationAccess = { viewModel.showPermissionDialog(PermissionDialogType.MEDIA_ACCESS) },
            onReopenSetupWizard = viewModel::reopenSetupWizard,
            onOpenLiveWallpaperPicker = onOpenLiveWallpaperPicker,
            onOpenDreamSettings = onOpenDreamSettings,
            onEnterPipMode = onEnterPipMode,
            onUpdateSmartLights = viewModel::updateSmartLights,
            onTestSmartLights = viewModel::testSmartLights,
            onSeekMs = viewModel::seekTo
        )

        // First-Run Consumer Setup Wizard (runs once on fresh install, re-runnable anytime from Settings)
        if (ui.showSetupWizard) {
            FirstRunSetupWizard(
                detectedApps = ui.detectedMusicApps,
                hasAudioPermission = ui.hasAudioPermission,
                hasNotificationAccess = ui.hasNotificationAccess,
                localLibrary = localLibrary,
                palette = palette,
                onRequestAudioPermission = onRequestAudioPermission,
                onOpenNotificationAccess = onOpenNotificationAccess,
                onPickMusicFolder = onPickMusicFolder,
                onComplete = viewModel::completeSetupWizard
            )
        }

        // Crystal-Clear Privacy Explanation Dialog BEFORE triggering Android's system permission prompt
        PermissionPrivacyDialog(
            type = ui.pendingPermissionDialog,
            accent = palette.primary,
            onDismiss = viewModel::dismissPermissionDialog,
            onContinue = {
                val type = ui.pendingPermissionDialog
                viewModel.dismissPermissionDialog()
                when (type) {
                    PermissionDialogType.AUDIO -> onRequestAudioPermission()
                    PermissionDialogType.MEDIA_ACCESS -> onOpenNotificationAccess()
                    PermissionDialogType.NONE -> {}
                }
            }
        )
    }
}

@Composable
private fun PermissionBannerPill(
    hasAudio: Boolean,
    hasNotif: Boolean,
    accent: Color,
    onGrantAudio: () -> Unit,
    onGrantNotif: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 4.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        if (!hasAudio) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(CircleShape)
                    .background(accent.copy(0.24f))
                    .border(0.75.dp, accent, CircleShape)
                    .clickable(onClick = onGrantAudio)
                    .padding(horizontal = 10.dp, vertical = 6.dp),
                contentAlignment = Alignment.Center
            ) {
                Text("Sync Live Beat", color = Color.White, fontSize = 10.5.sp, fontWeight = FontWeight.Bold)
            }
        }
        if (!hasNotif) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .clip(CircleShape)
                    .background(Color(0x3805D9E8))
                    .border(0.75.dp, Color(0xFF05D9E8), CircleShape)
                    .clickable(onClick = onGrantNotif)
                    .padding(horizontal = 10.dp, vertical = 6.dp),
                contentAlignment = Alignment.Center
            ) {
                Text("Sync Song & Art", color = Color.White, fontSize = 10.5.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

/**
 * Android Picture-in-Picture (PiP) Ghost Mini-Bar View
 */
@Composable
private fun PipGhostMiniBar(
    ui: VibeUiState,
    audio: AudioFrame,
    track: TrackInfo,
    palette: VibePalette
) {
    Box(Modifier.fillMaxSize().background(Color(0xFF07070B))) {
        VisualizerStage(
            mode = ui.visualizerMode,
            audio = audio,
            palette = palette,
            track = track,
            preset = ui.currentPreset,
            lyrics = emptyList(),
            lyricsLoading = false,
            currentPositionMs = 0L,
            isImmersive = false,
            artStyle = ui.artStyle,
            milkCommandNonce = ui.milkCommandNonce,
            pendingMilkCommand = ui.pendingMilkCommand,
            onMilkPresetsReady = { _, _ -> },
            onMilkPresetChanged = {},
            onTapStage = {},
            onDoubleTapStage = {},
            onSwipeNext = {},
            onSwipePrev = {},
            onSeekLyricMs = {}
        )
        Box(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .background(Color(0xB80A0A12))
                .padding(horizontal = 8.dp, vertical = 5.dp)
        ) {
            Text(
                text = "${track.title} • ${track.artist}",
                color = Color.White,
                fontSize = 10.sp,
                fontWeight = FontWeight.SemiBold,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Preview(showBackground = true, widthDp = 412, heightDp = 915, backgroundColor = 0xFF07070B)
@Composable
fun VibeAmpImmersivePreview() {
    Box(Modifier.fillMaxSize().background(Color(0xFF07070B))) {
        FloatingObsidianDeck(
            track = TrackInfo(
                title = "Midnight City (Lossless)",
                artist = "M83",
                sourceAppLabel = "SPOTIFY",
                isPlaying = true,
                positionMs = 74_000L,
                durationMs = 243_000L
            ),
            audio = AudioFrame(rmsLeft = 0.58f, rmsRight = 0.54f, peakLeft = 0.72f, peakRight = 0.69f, isSilent = false, bpm = 105),
            palette = VibePalette(),
            skin = com.vibeamp.android.model.DeckSkin.OBSIDIAN,
            vuStyle = com.vibeamp.android.model.VuStyle.SEGMENTED,
            currentPositionMs = 74_000L,
            floatingStyle = true,
            onPrev = {},
            onPlayPause = {},
            onNext = {},
            onSeekMs = {},
            onOpenLyrics = {},
            onToggleVuStyle = {},
            modifier = Modifier.align(Alignment.BottomCenter).padding(14.dp)
        )
    }
}
