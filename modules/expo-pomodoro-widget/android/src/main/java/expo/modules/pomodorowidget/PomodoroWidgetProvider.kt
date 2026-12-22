package expo.modules.pomodorowidget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews

class PomodoroWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (widgetId in appWidgetIds) {
            try {
                updateWidget(context, appWidgetManager, widgetId)
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle
    ) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions)
        try {
            updateWidget(context, appWidgetManager, appWidgetId)
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    companion object {
        private fun immutableFlags(): Int {
            var flags = PendingIntent.FLAG_UPDATE_CURRENT
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                flags = flags or PendingIntent.FLAG_IMMUTABLE
            }
            return flags
        }

        private fun formatMMSS(totalSec: Int): String {
            val clamped = totalSec.coerceAtLeast(0)
            val mins = clamped / 60
            val secs = clamped % 60
            return String.format("%02d:%02d", mins, secs)
        }

        private fun safeParseColor(hex: String?, fallback: Int): Int {
            return try {
                if (hex.isNullOrBlank()) fallback else Color.parseColor(hex)
            } catch (e: Exception) {
                fallback
            }
        }

        fun updateWidget(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int) {
            val snapshot = PomodoroWidgetDataStore.getSnapshot(context)
            val isDark = snapshot.optBoolean("isDark", true)
            val accentColor = safeParseColor(snapshot.optString("accentColor", "#4F46E5"), Color.parseColor("#4F46E5"))

            val bgColor = if (isDark) Color.parseColor("#14141E") else Color.parseColor("#FFFFFF")
            val cardBgColor = if (isDark) Color.parseColor("#222234") else Color.parseColor("#F1F5F9")
            val resetBgColor = if (isDark) Color.parseColor("#262638") else Color.parseColor("#E2E8F0")
            val textPrimary = if (isDark) Color.parseColor("#F8FAFC") else Color.parseColor("#0F172A")
            val textSecondary = if (isDark) Color.parseColor("#94A3B8") else Color.parseColor("#475569")

            val views = RemoteViews(context.packageName, R.layout.widget_pomodoro_layout)

            // Tint shape ImageViews via setColorFilter (100% RemoteViews-safe across all Android launchers)
            views.setInt(R.id.widget_bg, "setColorFilter", bgColor)
            views.setInt(R.id.widget_play_pause_bg, "setColorFilter", accentColor)
            views.setInt(R.id.widget_reset_bg, "setColorFilter", resetBgColor)
            views.setInt(R.id.widget_routine_card_bg_img, "setColorFilter", cardBgColor)
            views.setTextColor(R.id.widget_reset_icon, textPrimary)

            val timer = snapshot.optJSONObject("timer")
            val mode = timer?.optString("mode", "focus") ?: "focus"
            val isActive = timer?.optBoolean("isActive", false) ?: false
            val remainingSec = timer?.optInt("remainingSec", 1500) ?: 1500
            val targetEndTime = timer?.optLong("targetEndTime", 0L) ?: 0L
            val activeLabel = timer?.optString("activeLabel", "") ?: ""

            val modeLabel = when (mode) {
                "shortBreak" -> "Short Break"
                "longBreak" -> "Long Break"
                else -> "Focus Timer"
            } + if (isActive) " · Running" else " · Ready"

            views.setTextViewText(R.id.widget_mode_label, modeLabel)
            views.setTextColor(R.id.widget_mode_label, accentColor)

            if (isActive && targetEndTime > System.currentTimeMillis() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                val baseElapsed = SystemClock.elapsedRealtime() + (targetEndTime - System.currentTimeMillis())
                views.setViewVisibility(R.id.widget_chronometer, View.VISIBLE)
                views.setViewVisibility(R.id.widget_timer_static, View.GONE)
                views.setChronometerCountDown(R.id.widget_chronometer, true)
                views.setChronometer(R.id.widget_chronometer, baseElapsed, null, true)
                views.setTextColor(R.id.widget_chronometer, textPrimary)
            } else {
                views.setViewVisibility(R.id.widget_chronometer, View.GONE)
                views.setViewVisibility(R.id.widget_timer_static, View.VISIBLE)
                views.setTextViewText(R.id.widget_timer_static, formatMMSS(remainingSec))
                views.setTextColor(R.id.widget_timer_static, textPrimary)
            }

            if (activeLabel.isNotBlank()) {
                views.setViewVisibility(R.id.widget_active_label, View.VISIBLE)
                views.setTextViewText(R.id.widget_active_label, activeLabel)
                views.setTextColor(R.id.widget_active_label, textSecondary)
            } else {
                views.setViewVisibility(R.id.widget_active_label, View.GONE)
            }

            // Play / Pause & Reset buttons
            views.setTextViewText(R.id.widget_play_pause_icon, if (isActive) "❚❚" else "▶")
            val toggleIntent = Intent(context, PomodoroWidgetActionReceiver::class.java).apply {
                action = PomodoroWidgetActionReceiver.ACTION_TOGGLE_TIMER
            }
            val togglePi = PendingIntent.getBroadcast(context, 101, toggleIntent, immutableFlags())
            views.setOnClickPendingIntent(R.id.widget_play_pause_btn, togglePi)

            val resetIntent = Intent(context, PomodoroWidgetActionReceiver::class.java).apply {
                action = PomodoroWidgetActionReceiver.ACTION_RESET_TIMER
            }
            val resetPi = PendingIntent.getBroadcast(context, 102, resetIntent, immutableFlags())
            views.setOnClickPendingIntent(R.id.widget_reset_btn, resetPi)

            // Colored Daily Routine Block Row
            val routine = snapshot.optJSONObject("routine")
            if (routine != null) {
                val blockColor = safeParseColor(routine.optString("color", "#4F46E5"), accentColor)
                val statusTag = if (routine.optString("status") == "active") "Now" else "Next"
                val timeRange = routine.optString("timeRange", "")
                val blockTitle = routine.optString("title", "Daily Routine")
                val remMin = routine.optInt("remainingMinutes", 0)

                views.setViewVisibility(R.id.widget_routine_container, View.VISIBLE)
                views.setInt(R.id.widget_routine_stripe, "setColorFilter", blockColor)
                views.setTextViewText(R.id.widget_routine_time, "$statusTag · $timeRange")
                views.setTextColor(R.id.widget_routine_time, blockColor)
                views.setTextViewText(R.id.widget_routine_title, blockTitle)
                views.setTextColor(R.id.widget_routine_title, textPrimary)
                views.setTextViewText(R.id.widget_routine_dur, "${remMin}m")
                views.setTextColor(R.id.widget_routine_dur, blockColor)
            } else {
                views.setViewVisibility(R.id.widget_routine_container, View.GONE)
            }

            // Next Task + Daily Stats Footer
            val nextTask = snapshot.optJSONObject("nextTask")
            val stats = snapshot.optJSONObject("stats")
            val todayMin = stats?.optInt("todayMinutes", 0) ?: 0
            val goalMin = stats?.optInt("dailyGoalMinutes", 120) ?: 120

            val taskSummary = if (nextTask != null) {
                "Next: ${nextTask.optString("title")} (${nextTask.optInt("durationMinutes", 25)}m)"
            } else {
                "Tap to plan tasks"
            }
            views.setTextViewText(R.id.widget_next_task, taskSummary)
            views.setTextColor(R.id.widget_next_task, textSecondary)
            views.setTextViewText(R.id.widget_stats_text, "${todayMin}/${goalMin}m")
            views.setTextColor(R.id.widget_stats_text, accentColor)

            // Tap root to open the app
            val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
            if (launchIntent != null) {
                val launchPi = PendingIntent.getActivity(context, 100, launchIntent, immutableFlags())
                views.setOnClickPendingIntent(R.id.widget_root, launchPi)
            }

            appWidgetManager.updateAppWidget(appWidgetId, views)
        }
    }
}
