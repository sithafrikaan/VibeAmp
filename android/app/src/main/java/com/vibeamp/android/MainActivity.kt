package com.vibeamp.android

import android.Manifest
import android.app.PictureInPictureParams
import android.app.WallpaperManager
import android.content.ComponentName
import android.content.Intent
import android.content.res.Configuration
import android.os.Bundle
import android.provider.Settings
import android.util.Rational
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.graphics.Color
import com.vibeamp.android.ui.VibeAmpRootScreen
import com.vibeamp.android.ui.VibeViewModel
import com.vibeamp.android.wallpaper.VibeLiveWallpaperService

class MainActivity : ComponentActivity() {

    private val viewModel: VibeViewModel by viewModels()
    private val inPipState = mutableStateOf(false)

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        viewModel.refreshPermissions()
    }

    private val audioPickerLauncher = registerForActivityResult(
        ActivityResultContracts.OpenMultipleDocuments()
    ) { uris ->
        if (!uris.isNullOrEmpty()) {
            uris.forEach { uri ->
                try {
                    contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
                } catch (_: Exception) {
                }
            }
            viewModel.playLocalAudioUris(uris)
        }
    }

    private val folderPickerLauncher = registerForActivityResult(
        ActivityResultContracts.OpenDocumentTree()
    ) { treeUri ->
        if (treeUri != null) {
            try {
                contentResolver.takePersistableUriPermission(
                    treeUri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
                )
            } catch (_: Exception) {
            }
            viewModel.onMusicFolderPicked(treeUri)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            val ui by viewModel.ui.collectAsState()

            LaunchedEffect(ui.keepScreenOn) {
                if (ui.keepScreenOn) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                }
            }

            MaterialTheme(
                colorScheme = darkColorScheme(
                    background = Color(0xFF07070B),
                    surface = Color(0xFF0E0E16),
                    primary = Color(0xFFFF5E3A)
                )
            ) {
                VibeAmpRootScreen(
                    viewModel = viewModel,
                    isInPipMode = inPipState.value,
                    onRequestAudioPermission = {
                        permissionLauncher.launch(
                            arrayOf(Manifest.permission.RECORD_AUDIO)
                        )
                    },
                    onOpenNotificationAccess = {
                        try {
                            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
                        } catch (_: Exception) {
                            viewModel.showToast("Open Settings → Notification Access → VibeAmp")
                        }
                    },
                    onOpenLiveWallpaperPicker = {
                        try {
                            val intent = Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER).apply {
                                putExtra(
                                    WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                                    ComponentName(this@MainActivity, VibeLiveWallpaperService::class.java)
                                )
                            }
                            startActivity(intent)
                        } catch (_: Exception) {
                            try {
                                startActivity(Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER))
                            } catch (_: Exception) {
                                viewModel.showToast("Open Wallpaper settings to select VibeAmp")
                            }
                        }
                    },
                    onOpenDreamSettings = {
                        try {
                            startActivity(Intent(Settings.ACTION_DREAM_SETTINGS))
                        } catch (_: Exception) {
                            viewModel.showToast("Open Settings → Display → Screen saver → VibeAmp")
                        }
                    },
                    onPickLocalFiles = {
                        audioPickerLauncher.launch(arrayOf("audio/*"))
                    },
                    onPickMusicFolder = {
                        folderPickerLauncher.launch(null)
                    },
                    onEnterPipMode = {
                        try {
                            val params = PictureInPictureParams.Builder()
                                .setAspectRatio(Rational(16, 9))
                                .build()
                            enterPictureInPictureMode(params)
                        } catch (_: Exception) {
                            viewModel.showToast("Picture-in-Picture unavailable")
                        }
                    }
                )
            }
        }
    }

    override fun onResume() {
        super.onResume()
        viewModel.onResume()
    }

    override fun onPause() {
        super.onPause()
        if (!isInPictureInPictureMode) {
            viewModel.onPause()
        }
    }

    override fun onPictureInPictureModeChanged(isInPictureInPictureMode: Boolean, newConfig: Configuration) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
        inPipState.value = isInPictureInPictureMode
    }
}
