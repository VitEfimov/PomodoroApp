package expo.modules.pomodorowidget

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ExpoPomodoroWidgetModule : Module() {
    override fun definition() = ModuleDefinition {
        Name("ExpoPomodoroWidget")

        Function("syncWidgetData") { jsonPayload: String ->
            val context = appContext.reactContext ?: return@Function false
            PomodoroWidgetDataStore.saveSnapshot(context, jsonPayload)
            return@Function true
        }

        Function("getPendingWidgetActions") {
            val context = appContext.reactContext ?: return@Function "[]"
            return@Function PomodoroWidgetDataStore.getPendingActionsJson(context)
        }

        Function("clearPendingWidgetActions") {
            val context = appContext.reactContext ?: return@Function false
            PomodoroWidgetDataStore.clearPendingActions(context)
            return@Function true
        }

        Function("isCarConnected") {
            val context = appContext.reactContext ?: return@Function false
            return@Function CarUtils.isConnectedToCar(context)
        }

        AsyncFunction("playAlertSound") { soundName: String, isPreview: Boolean ->
            val context = appContext.reactContext ?: return@AsyncFunction false
            return@AsyncFunction PomodoroAudioManager.playAlertChime(context, soundName, isPreview)
        }

        AsyncFunction("requestPinWidget") {
            val context = appContext.currentActivity ?: appContext.reactContext ?: return@AsyncFunction false
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val mgr = AppWidgetManager.getInstance(context)
                if (mgr.isRequestPinAppWidgetSupported) {
                    val provider = ComponentName(context, PomodoroWidgetProvider::class.java)
                    return@AsyncFunction mgr.requestPinAppWidget(provider, null, null)
                }
            }
            return@AsyncFunction false
        }

        AsyncFunction("schedulePomodoroAlarm") { sessionId: String, title: String, body: String, triggerTimeMillis: Double, channelId: String, soundName: String ->
            val context = appContext.reactContext ?: return@AsyncFunction false
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return@AsyncFunction false
            val requestCode = ("pomodoro_$sessionId").hashCode()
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
            val triggerAt = triggerTimeMillis.toLong()
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
                    alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                } else {
                    alarmManager.setExact(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                }
                return@AsyncFunction true
            } catch (e: Exception) {
                return@AsyncFunction false
            }
        }

        AsyncFunction("cancelPomodoroAlarm") { sessionId: String ->
            val context = appContext.reactContext ?: return@AsyncFunction false
            val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return@AsyncFunction false
            val requestCode = ("pomodoro_$sessionId").hashCode()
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
            return@AsyncFunction true
        }
    }
}
