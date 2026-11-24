package com.vibeamp.android.widget

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.glance.GlanceId
import androidx.glance.GlanceModifier
import androidx.glance.action.ActionParameters
import androidx.glance.action.actionParametersOf
import androidx.glance.action.actionStartActivity
import androidx.glance.action.clickable
import androidx.glance.appwidget.GlanceAppWidget
import androidx.glance.appwidget.GlanceAppWidgetReceiver
import androidx.glance.appwidget.action.ActionCallback
import androidx.glance.appwidget.action.actionRunCallback
import androidx.glance.appwidget.cornerRadius
import androidx.glance.appwidget.provideContent
import androidx.glance.appwidget.updateAll
import androidx.glance.background
import androidx.glance.layout.Alignment
import androidx.glance.layout.Column
import androidx.glance.layout.Row
import androidx.glance.layout.Spacer
import androidx.glance.layout.fillMaxSize
import androidx.glance.layout.fillMaxWidth
import androidx.glance.layout.padding
import androidx.glance.layout.width
import androidx.glance.text.FontWeight
import androidx.glance.text.Text
import androidx.glance.text.TextStyle
import androidx.glance.unit.ColorProvider
import com.vibeamp.android.MainActivity
import com.vibeamp.android.VibeAmpApp

/**
 * VibeAmp Obsidian Glass Home Screen Mini-Deck Widget (Jetpack Glance)
 * Displays live Track Title, Artist, Source App badge, and direct Prev / Play-Pause / Next buttons!
 */
class VibeGlanceWidget : GlanceAppWidget() {

    companion object {
        val KEY_CMD = ActionParameters.Key<String>("vibe_cmd")

        suspend fun refreshAll(context: Context) {
            VibeGlanceWidget().updateAll(context)
        }
    }

    override suspend fun provideGlance(context: Context, id: GlanceId) {
        val app = context.applicationContext as? VibeAmpApp
        val track = app?.mediaRepository?.trackInfo?.value
        val title = track?.title ?: "VibeAmp NEON"
        val artist = track?.artist ?: "Tap to open visualizer"
        val source = track?.sourceAppLabel ?: "VIBEAMP"
        val playing = track?.isPlaying == true

        provideContent {
            VibeMiniWidgetContent(title, artist, source, playing)
        }
    }

    @Composable
    private fun VibeMiniWidgetContent(title: String, artist: String, source: String, isPlaying: Boolean) {
        Row(
            modifier = GlanceModifier
                .fillMaxSize()
                .cornerRadius(20.dp)
                .background(Color(0xEE0D0D16))
                .clickable(actionStartActivity<MainActivity>())
                .padding(horizontal = 14.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = GlanceModifier.defaultWeight()) {
                Text(
                    text = source,
                    style = TextStyle(
                        color = ColorProvider(Color(0xFFFFAA00)),
                        fontSize = 9.sp,
                        fontWeight = FontWeight.Bold
                    ),
                    maxLines = 1
                )
                Text(
                    text = title,
                    style = TextStyle(
                        color = ColorProvider(Color.White),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Bold
                    ),
                    maxLines = 1
                )
                Text(
                    text = artist,
                    style = TextStyle(
                        color = ColorProvider(Color(0xB8F5F5F7)),
                        fontSize = 11.sp
                    ),
                    maxLines = 1
                )
            }

            Spacer(GlanceModifier.width(8.dp))

            Row(verticalAlignment = Alignment.CenterVertically) {
                WidgetControlButton("⏮", "previous")
                Spacer(GlanceModifier.width(6.dp))
                WidgetControlButton(if (isPlaying) "⏸" else "▶", "toggle", primary = true)
                Spacer(GlanceModifier.width(6.dp))
                WidgetControlButton("⏭", "next")
            }
        }
    }

    @Composable
    private fun WidgetControlButton(symbol: String, cmd: String, primary: Boolean = false) {
        Text(
            text = symbol,
            style = TextStyle(
                color = ColorProvider(if (primary) Color(0xFF07070B) else Color.White),
                fontSize = if (primary) 16.sp else 14.sp,
                fontWeight = FontWeight.Bold
            ),
            modifier = GlanceModifier
                .cornerRadius(16.dp)
                .background(if (primary) Color.White else Color(0x22FFFFFF))
                .clickable(
                    actionRunCallback<WidgetTransportCallback>(
                        actionParametersOf(KEY_CMD to cmd)
                    )
                )
                .padding(horizontal = if (primary) 12.dp else 9.dp, vertical = 6.dp)
        )
    }
}

class WidgetTransportCallback : ActionCallback {
    override suspend fun onAction(context: Context, glanceId: GlanceId, parameters: ActionParameters) {
        val app = context.applicationContext as? VibeAmpApp ?: return
        when (parameters[VibeGlanceWidget.KEY_CMD]) {
            "previous" -> app.mediaRepository.skipPrevious()
            "toggle" -> app.mediaRepository.togglePlayPause()
            "next" -> app.mediaRepository.skipNext()
        }
        VibeGlanceWidget.refreshAll(context)
    }
}

class VibeGlanceWidgetReceiver : GlanceAppWidgetReceiver() {
    override val glanceAppWidget: GlanceAppWidget = VibeGlanceWidget()
}
