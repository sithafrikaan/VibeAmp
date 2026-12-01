package com.vibeamp.android.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.LibraryMusic
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.vibeamp.android.R
import com.vibeamp.android.data.DetectedMusicApp
import com.vibeamp.android.data.LocalLibraryState
import com.vibeamp.android.model.VibePalette

/**
 * 20-Second Consumer-Friendly First-Run Setup Wizard
 *
 * Step 1: Shows installed music streaming apps auto-detected on the phone + Privacy Guarantee
 * Step 2: 1-tap connect for Live Audio Beat Sync & Song Titles/Album Art (live green checkmarks!)
 * Step 3: Optional SAF Local Music Folder picker (zero extra storage permissions, scans FLAC/MP3s automatically)
 */
@Composable
fun FirstRunSetupWizard(
    detectedApps: List<DetectedMusicApp>,
    hasAudioPermission: Boolean,
    hasNotificationAccess: Boolean,
    localLibrary: LocalLibraryState,
    palette: VibePalette,
    onRequestAudioPermission: () -> Unit,
    onOpenNotificationAccess: () -> Unit,
    onPickMusicFolder: () -> Unit,
    onComplete: () -> Unit
) {
    var step by remember { mutableIntStateOf(0) } // 0, 1, 2

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(Color(0xF80A0B14), Color(0xFA06060B), Color(0xFC040408))
                )
            )
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = 20.dp, vertical = 16.dp),
        contentAlignment = Alignment.Center
    ) {
        Column(
            modifier = Modifier
                .widthIn(max = 520.dp)
                .fillMaxSize(),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // Top bar: Step dots + Skip
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    for (i in 0..2) {
                        val active = i == step
                        val done = i < step
                        Box(
                            modifier = Modifier
                                .height(6.dp)
                                .width(if (active) 24.dp else 8.dp)
                                .clip(CircleShape)
                                .background(
                                    when {
                                        active -> palette.vibrant
                                        done -> Color(0xFF00E676)
                                        else -> Color.White.copy(alpha = 0.22f)
                                    }
                                )
                        )
                    }
                    Text(
                        text = "STEP ${step + 1} OF 3",
                        color = Color.White.copy(alpha = 0.50f),
                        fontSize = 10.sp,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(start = 6.dp)
                    )
                }
                TextButton(onClick = onComplete) {
                    Text("Skip", color = Color.White.copy(alpha = 0.65f), fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold)
                }
            }

            // Center Step Content
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(vertical = 12.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                AnimatedContent(targetState = step, label = "wizardStep") { curStep ->
                    when (curStep) {
                        0 -> WizardStepWelcomeApps(detectedApps = detectedApps, palette = palette)
                        1 -> WizardStepPermissions(
                            detectedApps = detectedApps,
                            hasAudio = hasAudioPermission,
                            hasNotif = hasNotificationAccess,
                            palette = palette,
                            onGrantAudio = onRequestAudioPermission,
                            onGrantNotif = onOpenNotificationAccess
                        )
                        else -> WizardStepLocalFolder(
                            localLibrary = localLibrary,
                            palette = palette,
                            onPickFolder = onPickMusicFolder
                        )
                    }
                }
            }

            // Bottom Navigation Buttons
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                when (step) {
                    0 -> {
                        Button(
                            onClick = { step = 1 },
                            modifier = Modifier.fillMaxWidth().height(50.dp),
                            shape = CircleShape,
                            border = BorderStroke(1.dp, palette.vibrant),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = palette.primary.copy(alpha = 0.34f),
                                contentColor = Color.White
                            )
                        ) {
                            Text("Get Started", fontSize = 14.5.sp, fontWeight = FontWeight.ExtraBold, color = Color.White)
                        }
                    }
                    1 -> {
                        val bothConnected = hasAudioPermission && hasNotificationAccess
                        Button(
                            onClick = { step = 2 },
                            modifier = Modifier.fillMaxWidth().height(50.dp),
                            shape = CircleShape,
                            border = BorderStroke(1.dp, if (bothConnected) Color(0xFF00E676) else palette.vibrant),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (bothConnected) Color(0x3800E676) else palette.primary.copy(alpha = 0.34f),
                                contentColor = Color.White
                            )
                        ) {
                            Text(
                                text = if (bothConnected) "All Connected • Continue" else "Continue",
                                fontSize = 14.5.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color.White
                            )
                        }
                    }
                    else -> {
                        val hasFolder = !localLibrary.folderUri.isNullOrBlank()
                        Button(
                            onClick = onComplete,
                            modifier = Modifier.fillMaxWidth().height(50.dp),
                            shape = CircleShape,
                            border = BorderStroke(1.dp, if (hasFolder) Color(0xFF00E676) else palette.vibrant),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (hasFolder) Color(0x3800E676) else palette.primary.copy(alpha = 0.34f),
                                contentColor = Color.White
                            )
                        ) {
                            Text(
                                text = if (hasFolder) "Launch VibeAmp" else "Skip — I Only Stream",
                                fontSize = 14.5.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = Color.White
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun WizardStepWelcomeApps(
    detectedApps: List<DetectedMusicApp>,
    palette: VibePalette
) {
    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Image(
            painter = painterResource(id = R.drawable.ic_vibeamp_logo),
            contentDescription = "VibeAmp",
            modifier = Modifier
                .size(72.dp)
                .clip(RoundedCornerShape(18.dp))
                .border(1.dp, palette.vibrant.copy(alpha = 0.55f), RoundedCornerShape(18.dp))
        )
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("Welcome to VibeAmp", fontSize = 24.sp, fontWeight = FontWeight.ExtraBold, color = Color.White)
            Text(
                text = "Set up once in 20 seconds — then just hit play in your favorite music app and enjoy.",
                fontSize = 13.5.sp,
                lineHeight = 19.sp,
                color = Color.White.copy(alpha = 0.72f),
                textAlign = TextAlign.Center
            )
        }

        // Detected Installed Music Apps Card
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(Color.White.copy(alpha = 0.05f))
                .border(0.75.dp, Color.White.copy(alpha = 0.12f), RoundedCornerShape(18.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = if (detectedApps.isNotEmpty()) {
                    "DETECTED ${detectedApps.size} MUSIC APP${if (detectedApps.size == 1) "" else "S"} ON YOUR PHONE"
                } else {
                    "READY FOR ALL STREAMING & LOCAL MUSIC"
                },
                fontSize = 9.5.sp,
                fontWeight = FontWeight.ExtraBold,
                fontFamily = FontFamily.Monospace,
                letterSpacing = 1.sp,
                color = palette.vibrant
            )

            if (detectedApps.isNotEmpty()) {
                Row(
                    modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    detectedApps.forEach { app ->
                        Column(
                            modifier = Modifier
                                .width(74.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(Color.White.copy(alpha = 0.05f))
                                .border(0.5.dp, Color.White.copy(alpha = 0.10f), RoundedCornerShape(12.dp))
                                .padding(8.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            if (app.icon != null) {
                                Image(
                                    bitmap = app.icon.asImageBitmap(),
                                    contentDescription = app.displayName,
                                    modifier = Modifier.size(34.dp).clip(RoundedCornerShape(8.dp))
                                )
                            } else {
                                Icon(Icons.Rounded.MusicNote, contentDescription = null, tint = palette.vibrant, modifier = Modifier.size(30.dp))
                            }
                            Text(
                                text = app.displayName,
                                color = Color.White,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }
                Text(
                    text = "VibeAmp will link automatically to these apps once you approve sync on the next screen.",
                    fontSize = 11.5.sp,
                    color = Color.White.copy(alpha = 0.65f)
                )
            } else {
                Text(
                    text = "Works out of the box with Spotify, YouTube Music, Apple Music, Tidal, Plexamp, Poweramp, VLC, SomaFM Radio, and your local FLAC/MP3 folder.",
                    fontSize = 12.sp,
                    lineHeight = 17.sp,
                    color = Color.White.copy(alpha = 0.72f)
                )
            }
        }

        // Privacy Guarantee Pill
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(Color(0x1A00E676))
                .border(0.75.dp, Color(0x5500E676), RoundedCornerShape(14.dp))
                .padding(12.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(Icons.Rounded.VerifiedUser, contentDescription = null, tint = Color(0xFF00E676), modifier = Modifier.size(22.dp))
            Text(
                text = "100% private & on-device. VibeAmp never records audio, never reads personal messages, and never uploads your data.",
                fontSize = 11.5.sp,
                lineHeight = 16.sp,
                color = Color.White.copy(alpha = 0.88f)
            )
        }
    }
}

@Composable
private fun WizardStepPermissions(
    detectedApps: List<DetectedMusicApp>,
    hasAudio: Boolean,
    hasNotif: Boolean,
    palette: VibePalette,
    onGrantAudio: () -> Unit,
    onGrantNotif: () -> Unit
) {
    val appNames = if (detectedApps.isNotEmpty()) {
        detectedApps.take(3).joinToString(", ") { it.displayName }
    } else {
        "Spotify, YouTube Music & Apple Music"
    }

    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Connect Your Music", fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, color = Color.White)
        Text(
            text = "Two quick Android toggles so visuals react to your beat and link automatically with $appNames.",
            fontSize = 13.sp,
            lineHeight = 18.sp,
            color = Color.White.copy(alpha = 0.72f),
            textAlign = TextAlign.Center
        )

        WizardPermissionCard(
            icon = Icons.Rounded.GraphicEq,
            title = "1. Live Beat & Visualizer Sync",
            subtitle = "Reads live audio frequencies in memory so MilkDrop, Art Halo & Spectrum pulse to your music. Never records or saves sound.",
            granted = hasAudio,
            ctaLabel = "Allow Audio Sync",
            accent = palette.primary,
            onClick = onGrantAudio
        )

        WizardPermissionCard(
            icon = Icons.Rounded.NotificationsActive,
            title = "2. Song Titles, Art & Controls",
            subtitle = "Links to $appNames for album art, synced lyrics & play/skip controls. Ignores all texts, emails & personal alerts.",
            granted = hasNotif,
            ctaLabel = "Enable Media Link",
            accent = Color(0xFF05D9E8),
            onClick = onGrantNotif
        )

        if (!hasNotif) {
            Text(
                text = "Sideload beta tip: if Android greys out VibeAmp on that screen, tap App Info → ⋮ (top right) → Allow restricted settings.",
                fontSize = 10.5.sp,
                lineHeight = 15.sp,
                color = Color.White.copy(alpha = 0.50f),
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = 8.dp)
            )
        }
    }
}

@Composable
private fun WizardPermissionCard(
    icon: ImageVector,
    title: String,
    subtitle: String,
    granted: Boolean,
    ctaLabel: String,
    accent: Color,
    onClick: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(if (granted) Color(0x1E00E676) else Color.White.copy(alpha = 0.06f))
            .border(
                width = 1.dp,
                color = if (granted) Color(0x8800E676) else accent.copy(alpha = 0.55f),
                shape = RoundedCornerShape(16.dp)
            )
            .clickable(enabled = !granted, onClick = onClick)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.weight(1f)) {
                Icon(icon, contentDescription = null, tint = if (granted) Color(0xFF00E676) else accent, modifier = Modifier.size(22.dp))
                Text(title, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = Color.White)
            }
            if (granted) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = Color(0xFF00E676), modifier = Modifier.size(18.dp))
                    Text("Connected", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color(0xFF00E676))
                }
            }
        }
        Text(subtitle, fontSize = 11.5.sp, lineHeight = 16.sp, color = Color.White.copy(alpha = 0.72f))
        if (!granted) {
            OutlinedButton(
                onClick = onClick,
                border = BorderStroke(1.dp, accent),
                shape = CircleShape,
                modifier = Modifier.align(Alignment.End)
            ) {
                Text(ctaLabel, fontSize = 11.5.sp, fontWeight = FontWeight.Bold, color = Color.White)
            }
        }
    }
}

@Composable
private fun WizardStepLocalFolder(
    localLibrary: LocalLibraryState,
    palette: VibePalette,
    onPickFolder: () -> Unit
) {
    val hasFolder = !localLibrary.folderUri.isNullOrBlank()

    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Box(
            modifier = Modifier
                .size(64.dp)
                .clip(CircleShape)
                .background(palette.primary.copy(alpha = 0.22f))
                .border(1.dp, palette.vibrant.copy(alpha = 0.65f), CircleShape),
            contentAlignment = Alignment.Center
        ) {
            Icon(Icons.Rounded.LibraryMusic, contentDescription = null, tint = palette.vibrant, modifier = Modifier.size(30.dp))
        }

        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Text("Local Music Folder", fontSize = 22.sp, fontWeight = FontWeight.ExtraBold, color = Color.White)
            Text(
                text = "Have FLAC, MP3, or WAV files stored on your phone? Pick your Music folder once and VibeAmp will index it cleanly — skipping voice notes & ringtones.",
                fontSize = 13.sp,
                lineHeight = 18.5.sp,
                color = Color.White.copy(alpha = 0.72f),
                textAlign = TextAlign.Center
            )
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(if (hasFolder) Color(0x1E00E676) else Color.White.copy(alpha = 0.05f))
                .border(
                    width = 1.dp,
                    color = if (hasFolder) Color(0x8800E676) else Color.White.copy(alpha = 0.14f),
                    shape = RoundedCornerShape(18.dp)
                )
                .padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            if (localLibrary.isScanning) {
                CircularProgressIndicator(color = palette.vibrant, modifier = Modifier.size(28.dp), strokeWidth = 2.5.dp)
                Text(
                    text = "Scanning \"${localLibrary.folderName}\"... (${localLibrary.scanProgressCount} tracks found)",
                    color = Color.White,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    textAlign = TextAlign.Center
                )
            } else if (hasFolder) {
                Icon(Icons.Rounded.CheckCircle, contentDescription = null, tint = Color(0xFF00E676), modifier = Modifier.size(28.dp))
                Text(
                    text = "Folder Linked: ${localLibrary.folderName}",
                    color = Color.White,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Bold
                )
                Text(
                    text = "${localLibrary.tracks.size} audio track${if (localLibrary.tracks.size == 1) "" else "s"} ready in your Local Deck",
                    color = Color(0xFF00E676),
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold
                )
            } else {
                Text(
                    text = "Optional — you can also add or change your folder anytime in the Deck or Settings.",
                    color = Color.White.copy(alpha = 0.65f),
                    fontSize = 12.sp,
                    textAlign = TextAlign.Center
                )
            }

            OutlinedButton(
                onClick = onPickFolder,
                border = BorderStroke(1.dp, palette.vibrant),
                shape = CircleShape
            ) {
                Icon(Icons.Rounded.FolderOpen, contentDescription = null, tint = Color.White, modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(8.dp))
                Text(
                    text = if (hasFolder) "Change Music Folder" else "Choose Music Folder",
                    color = Color.White,
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.Bold
                )
            }
        }
    }
}
