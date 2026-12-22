package expo.modules.pomodorowidget

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

class PomodoroAlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val title = intent.getStringExtra("title") ?: "Pomodoro complete"
        val body = intent.getStringExtra("body") ?: "Session finished!"
        val channelId = intent.getStringExtra("channelId") ?: "pomodoro_alerts_v2"
        val soundName = intent.getStringExtra("soundName") ?: "default"
        val requestCode = intent.getIntExtra("requestCode", 9001)

        val powerManager = context.getSystemService(Context.POWER_SERVICE) as? PowerManager
        try {
            @Suppress("DEPRECATION")
            val wakeLock = powerManager?.newWakeLock(
                PowerManager.FULL_WAKE_LOCK or PowerManager.ACQUIRE_CAUSES_WAKEUP or PowerManager.ON_AFTER_RELEASE,
                "Cadence::AlarmWakeLock"
            )
            wakeLock?.acquire(4000)
        } catch (e: Exception) {
            try {
                val partialLock = powerManager?.newWakeLock(
                    PowerManager.PARTIAL_WAKE_LOCK,
                    "Cadence::AlarmWakeLock"
                )
                partialLock?.acquire(4000)
            } catch (ignored: Exception) {}
        }

        var iconResId = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
        if (iconResId == 0) {
            iconResId = context.resources.getIdentifier("ic_launcher", "mipmap", context.packageName)
        }

        val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
        launchIntent?.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
        val pi = PendingIntent.getActivity(
            context,
            requestCode,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val toggleIntent = Intent(context, PomodoroWidgetActionReceiver::class.java).apply {
            action = PomodoroWidgetActionReceiver.ACTION_TOGGLE_TIMER
        }
        val togglePi = PendingIntent.getBroadcast(
            context,
            requestCode + 1,
            toggleIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val resetIntent = Intent(context, PomodoroWidgetActionReceiver::class.java).apply {
            action = PomodoroWidgetActionReceiver.ACTION_RESET_TIMER
        }
        val resetPi = PendingIntent.getBroadcast(
            context,
            requestCode + 2,
            resetIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification = NotificationCompat.Builder(context, channelId)
            .setSmallIcon(iconResId)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(pi)
            .addAction(0, "Start / Pause", togglePi)
            .addAction(0, "Reset", resetPi)
            .setAutoCancel(true)
            .build()

        // Route alert chime over Android Auto car speakers when connected to a car;
        // on phone speakers, duck background audio so the notification channel chime is clearly audible.
        if (soundName != "none") {
            if (CarUtils.isConnectedToCar(context)) {
                PomodoroAudioManager.playAlertChime(context, soundName, isPreview = false)
            } else {
                PomodoroAudioManager.duckAudioTemporarily(context, 4000L)
            }
        }

        try {
            NotificationManagerCompat.from(context).notify(requestCode, notification)
        } catch (e: SecurityException) {
            e.printStackTrace()
        }
    }
}
