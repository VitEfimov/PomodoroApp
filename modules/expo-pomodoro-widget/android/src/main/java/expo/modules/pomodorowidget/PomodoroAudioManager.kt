package expo.modules.pomodorowidget

import android.app.UiModeManager
import android.content.Context
import android.content.res.Configuration
import android.media.AudioAttributes
import android.media.AudioDeviceInfo
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper

object CarUtils {
    fun isConnectedToCar(context: Context): Boolean {
        // 1. Check CadenceCarService active session flag
        val candidateClasses = listOf(
            "${context.packageName}.CadenceCarService",
            "com.vitvalef.cadence.CadenceCarService"
        )
        for (className in candidateClasses) {
            try {
                val clazz = Class.forName(className)
                val field = clazz.getDeclaredField("isCarConnected")
                field.isAccessible = true
                if (field.getBoolean(null)) {
                    return true
                }
            } catch (ignored: Throwable) {}
        }

        // 2. Standard Android Car Mode / Android Auto projection
        try {
            val uiModeManager = context.getSystemService(Context.UI_MODE_SERVICE) as? UiModeManager
            if (uiModeManager?.currentModeType == Configuration.UI_MODE_TYPE_CAR) {
                return true
            }
        } catch (ignored: Throwable) {}

        // 3. Check USB / Bluetooth car audio projection devices on Android M+
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
                val devices = audioManager?.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
                if (devices != null) {
                    for (device in devices) {
                        val name = (device.productName ?: "").toString().lowercase()
                        if (device.type == AudioDeviceInfo.TYPE_BUS ||
                            name.contains("android auto") ||
                            name.contains("car")
                        ) {
                            return true
                        }
                    }
                }
            } catch (ignored: Throwable) {}
        }

        return false
    }
}

object PomodoroAudioManager {
    private var focusRequest: AudioFocusRequest? = null
    private var chimePlayer: MediaPlayer? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private var releaseRunnable: Runnable? = null
    private var duckReleaseRunnable: Runnable? = null

    /**
     * Route audio over Android Auto car speakers (USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
     * when connected to Android Auto / Car Mode so timer alerts are clearly heard over car
     * speakers while music ducks cleanly. On phone, use USAGE_ALARM / USAGE_NOTIFICATION.
     */
    fun resolveAudioUsage(context: Context, isPreview: Boolean = false): Int {
        if (CarUtils.isConnectedToCar(context)) {
            return AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE
        }
        return if (isPreview) AudioAttributes.USAGE_NOTIFICATION else AudioAttributes.USAGE_ALARM
    }

    fun getSoundUri(context: Context, soundName: String?): Uri? {
        if (soundName == "none") return null
        if (!soundName.isNullOrBlank() && soundName != "default") {
            val cleanName = soundName
                .substringBeforeLast('.')
                .lowercase()
                .replace(Regex("[^a-z0-9_]"), "_")
            val resId = context.resources.getIdentifier(cleanName, "raw", context.packageName)
            if (resId != 0) {
                return Uri.parse("android.resource://${context.packageName}/$resId")
            }
        }
        return RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
            ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE)
    }

    @Synchronized
    fun playAlertChime(context: Context, soundName: String?, isPreview: Boolean = false): Boolean {
        if (soundName == "none") return true
        val appCtx = context.applicationContext ?: context
        val uri = getSoundUri(appCtx, soundName) ?: return false

        duckReleaseRunnable?.let { mainHandler.removeCallbacks(it) }
        duckReleaseRunnable = null
        stopAlertChime(appCtx, retainFocus = true)

        val usage = resolveAudioUsage(appCtx, isPreview)
        requestTransientFocus(appCtx, usage)

        return try {
            val player = MediaPlayer().apply {
                setDataSource(appCtx, uri)
                setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(usage)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                        .build()
                )
                isLooping = false
                setOnCompletionListener {
                    stopAlertChime(appCtx, retainFocus = false)
                }
                setOnErrorListener { _, _, _ ->
                    stopAlertChime(appCtx, retainFocus = false)
                    true
                }
                prepare()
                start()
            }
            chimePlayer = player
            val safetyRelease = Runnable {
                stopAlertChime(appCtx, retainFocus = false)
            }
            releaseRunnable = safetyRelease
            mainHandler.postDelayed(safetyRelease, 6000L)
            true
        } catch (e: Exception) {
            e.printStackTrace()
            stopAlertChime(appCtx, retainFocus = false)
            false
        }
    }

    @Synchronized
    fun stopAlertChime(context: Context, retainFocus: Boolean = false) {
        releaseRunnable?.let { mainHandler.removeCallbacks(it) }
        releaseRunnable = null
        try {
            chimePlayer?.let {
                if (it.isPlaying) {
                    it.stop()
                }
                it.reset()
                it.release()
            }
        } catch (e: Exception) {
            e.printStackTrace()
        } finally {
            chimePlayer = null
        }
        if (!retainFocus) {
            abandonFocus(context)
        }
    }

    fun duckAudioTemporarily(context: Context, durationMs: Long = 3500L) {
        val appCtx = context.applicationContext ?: context
        duckReleaseRunnable?.let { mainHandler.removeCallbacks(it) }
        requestTransientFocus(appCtx, resolveAudioUsage(appCtx, isPreview = false))
        val runnable = Runnable {
            if (chimePlayer == null) {
                abandonFocus(appCtx)
            }
        }
        duckReleaseRunnable = runnable
        mainHandler.postDelayed(runnable, durationMs)
    }

    private fun requestTransientFocus(context: Context, usage: Int) {
        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val request = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                    .setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(usage)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build()
                    )
                    .setAcceptsDelayedFocusGain(false)
                    .setWillPauseWhenDucked(false)
                    .build()
                focusRequest = request
                audioManager.requestAudioFocus(request)
            } else {
                @Suppress("DEPRECATION")
                audioManager.requestAudioFocus(
                    null,
                    AudioManager.STREAM_ALARM,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
                )
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private fun abandonFocus(context: Context) {
        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                focusRequest?.let {
                    audioManager.abandonAudioFocusRequest(it)
                }
                focusRequest = null
            } else {
                @Suppress("DEPRECATION")
                audioManager.abandonAudioFocus(null)
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}
