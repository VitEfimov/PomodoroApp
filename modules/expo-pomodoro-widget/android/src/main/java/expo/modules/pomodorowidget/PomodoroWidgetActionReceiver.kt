package expo.modules.pomodorowidget

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import org.json.JSONObject

class PomodoroWidgetActionReceiver : BroadcastReceiver() {

    companion object {
        const val ACTION_TOGGLE_TIMER = "expo.modules.pomodorowidget.ACTION_TOGGLE_TIMER"
        const val ACTION_RESET_TIMER = "expo.modules.pomodorowidget.ACTION_RESET_TIMER"
    }

    override fun onReceive(context: Context, intent: Intent) {
        val snapshot = PomodoroWidgetDataStore.getSnapshot(context)
        val timer = snapshot.optJSONObject("timer") ?: JSONObject()

        when (intent.action) {
            ACTION_TOGGLE_TIMER -> {
                val wasActive = timer.optBoolean("isActive", false)
                val now = System.currentTimeMillis()
                if (wasActive) {
                    val targetEnd = timer.optLong("targetEndTime", 0L)
                    val remainingSec = if (targetEnd > now) ((targetEnd - now) / 1000L).toInt() else timer.optInt("remainingSec", 1500)
                    timer.put("isActive", false)
                    timer.put("remainingSec", remainingSec.coerceAtLeast(0))
                    timer.put("targetEndTime", 0L)
                } else {
                    val remSec = timer.optInt("remainingSec", 1500).coerceAtLeast(60)
                    timer.put("isActive", true)
                    timer.put("targetEndTime", now + remSec * 1000L)
                }
                snapshot.put("timer", timer)
                PomodoroWidgetDataStore.enqueueAction(context, JSONObject().put("type", "TOGGLE_TIMER"))
                PomodoroWidgetDataStore.saveSnapshot(context, snapshot.toString())
            }

            ACTION_RESET_TIMER -> {
                val totalSec = timer.optInt("totalSec", 1500).coerceAtLeast(60)
                timer.put("isActive", false)
                timer.put("remainingSec", totalSec)
                timer.put("targetEndTime", 0L)
                snapshot.put("timer", timer)
                PomodoroWidgetDataStore.enqueueAction(context, JSONObject().put("type", "RESET_TIMER"))
                PomodoroWidgetDataStore.saveSnapshot(context, snapshot.toString())
            }
        }
    }
}
