package expo.modules.pomodorowidget

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONObject

class PomodoroWidgetActionReceiver : BroadcastReceiver() {

    companion object {
        const val ACTION_TOGGLE_TIMER = "expo.modules.pomodorowidget.ACTION_TOGGLE_TIMER"
        const val ACTION_RESET_TIMER = "expo.modules.pomodorowidget.ACTION_RESET_TIMER"

        fun scheduleCurrentAlarm(
            context: Context,
            title: String,
            body: String,
            triggerAtMs: Long,
            channelId: String,
            soundName: String
        ) {
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
            val requestCode = ("pomodoro_current").hashCode()
            val intent = Intent(context, PomodoroAlarmReceiver::class.java).apply {
                putExtra("title", title)
                putExtra("body", body)
                putExtra("channelId", channelId)
                putExtra("soundName", soundName)
                putExtra("requestCode", requestCode)
            }
            val pi = PendingIntent.getBroadcast(
                context,
                requestCode,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
                    alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
                } else {
                    alarmManager.setExact(AlarmManager.RTC_WAKEUP, triggerAtMs, pi)
                }
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }

        fun cancelCurrentAlarm(context: Context) {
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
            val requestCode = ("pomodoro_current").hashCode()
            val intent = Intent(context, PomodoroAlarmReceiver::class.java)
            val pi = PendingIntent.getBroadcast(
                context,
                requestCode,
                intent,
                PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
            )
            if (pi != null) {
                alarmManager.cancel(pi)
                pi.cancel()
            }
        }

        fun handleToggleTimer(context: Context) {
            val snapshot = PomodoroWidgetDataStore.getSnapshot(context)
            val timer = snapshot.optJSONObject("timer") ?: JSONObject()
            val wasActive = timer.optBoolean("isActive", false)
            val now = System.currentTimeMillis()
            if (wasActive) {
                val targetEnd = timer.optLong("targetEndTime", 0L)
                val remainingSec = if (targetEnd > now) ((targetEnd - now) / 1000L).toInt() else timer.optInt("remainingSec", 1500)
                timer.put("isActive", false)
                timer.put("remainingSec", remainingSec.coerceAtLeast(0))
                timer.put("targetEndTime", 0L)
                cancelCurrentAlarm(context)
            } else {
                val remSec = timer.optInt("remainingSec", 1500).coerceAtLeast(60)
                val targetEnd = now + remSec * 1000L
                timer.put("isActive", true)
                timer.put("targetEndTime", targetEnd)

                val mode = timer.optString("mode", "focus")
                val isBreak = mode != "focus"
                val soundName = if (isBreak) {
                    timer.optString("breakSound", "chime.wav")
                } else {
                    timer.optString("workSound", "bell.mp3")
                }
                val activeLabel = timer.optString("activeLabel", "")
                val title = if (isBreak) {
                    "Break time is over!"
                } else if (activeLabel.isNotBlank()) {
                    "Finished: $activeLabel"
                } else {
                    "Focus session complete!"
                }
                val body = if (isBreak) "Ready for your next focus session." else "Great job! Take a well-earned break."
                scheduleCurrentAlarm(context, title, body, targetEnd, "pomodoro_alerts_v2", soundName)
            }
            snapshot.put("timer", timer)
            PomodoroWidgetDataStore.enqueueAction(context, JSONObject().put("type", "TOGGLE_TIMER"))
            PomodoroWidgetDataStore.saveSnapshot(context, snapshot.toString())
        }

        fun handleResetTimer(context: Context) {
            val snapshot = PomodoroWidgetDataStore.getSnapshot(context)
            val timer = snapshot.optJSONObject("timer") ?: JSONObject()
            val totalSec = timer.optInt("totalSec", 1500).coerceAtLeast(60)
            timer.put("isActive", false)
            timer.put("remainingSec", totalSec)
            timer.put("targetEndTime", 0L)
            snapshot.put("timer", timer)
            cancelCurrentAlarm(context)
            PomodoroWidgetDataStore.enqueueAction(context, JSONObject().put("type", "RESET_TIMER"))
            PomodoroWidgetDataStore.saveSnapshot(context, snapshot.toString())
        }
    }

    override fun onReceive(context: Context, intent: Intent) {
        when (intent.action) {
            ACTION_TOGGLE_TIMER -> handleToggleTimer(context)
            ACTION_RESET_TIMER -> handleResetTimer(context)
        }
    }
}
