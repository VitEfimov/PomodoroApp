const { withAndroidManifest, withAppBuildGradle, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const automotiveAppDescXml = `<?xml version="1.0" encoding="utf-8"?>
<automotiveApp>
    <uses name="template"/>
    <uses name="notification"/>
</automotiveApp>
`;

function createCadenceCarServiceKotlin(packageName) {
  return `package ${packageName}

import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.os.Handler
import android.os.Looper
import androidx.car.app.CarAppService
import androidx.car.app.CarContext
import androidx.car.app.Screen
import androidx.car.app.Session
import androidx.car.app.model.Action
import androidx.car.app.model.ActionStrip
import androidx.car.app.model.CarColor
import androidx.car.app.model.Pane
import androidx.car.app.model.PaneTemplate
import androidx.car.app.model.Row
import androidx.car.app.model.Template
import androidx.car.app.validation.HostValidator
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import expo.modules.pomodorowidget.PomodoroWidgetActionReceiver
import expo.modules.pomodorowidget.PomodoroWidgetDataStore
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class CadenceCarService : CarAppService() {
    companion object {
        @Volatile
        @JvmField
        var isCarConnected: Boolean = false
    }

    override fun createHostValidator(): HostValidator {
        return HostValidator.ALLOW_ALL_HOSTS_VALIDATOR
    }

    override fun onCreateSession(): Session {
        isCarConnected = true
        val session = object : Session() {
            override fun onCreateScreen(intent: Intent): Screen {
                return CadenceCarScreen(carContext)
            }
        }
        session.lifecycle.addObserver(object : DefaultLifecycleObserver {
            override fun onCreate(owner: LifecycleOwner) {
                isCarConnected = true
            }

            override fun onDestroy(owner: LifecycleOwner) {
                isCarConnected = false
            }
        })
        return session
    }

    override fun onDestroy() {
        isCarConnected = false
        super.onDestroy()
    }
}

class CadenceCarScreen(carContext: CarContext) : Screen(carContext), DefaultLifecycleObserver {
    private val mainHandler = Handler(Looper.getMainLooper())
    private val prefs: SharedPreferences =
        carContext.getSharedPreferences("pomodoro_routine_widget_prefs", Context.MODE_PRIVATE)

    private val prefListener = SharedPreferences.OnSharedPreferenceChangeListener { _, _ ->
        mainHandler.post {
            try {
                invalidate()
            } catch (ignored: Exception) {}
        }
    }

    private val tickRunnable = object : Runnable {
        override fun run() {
            try {
                val snapshot = PomodoroWidgetDataStore.getSnapshot(carContext)
                val timer = snapshot.optJSONObject("timer")
                if (timer?.optBoolean("isActive", false) == true) {
                    invalidate()
                    mainHandler.postDelayed(this, 15000L)
                }
            } catch (ignored: Exception) {}
        }
    }

    init {
        lifecycle.addObserver(this)
    }

    override fun onStart(owner: LifecycleOwner) {
        prefs.registerOnSharedPreferenceChangeListener(prefListener)
        scheduleTickIfRunning()
    }

    override fun onStop(owner: LifecycleOwner) {
        mainHandler.removeCallbacks(tickRunnable)
        prefs.unregisterOnSharedPreferenceChangeListener(prefListener)
    }

    private fun scheduleTickIfRunning() {
        mainHandler.removeCallbacks(tickRunnable)
        val snapshot = PomodoroWidgetDataStore.getSnapshot(carContext)
        val isActive = snapshot.optJSONObject("timer")?.optBoolean("isActive", false) == true
        if (isActive) {
            mainHandler.postDelayed(tickRunnable, 15000L)
        }
    }

    private fun formatMMSS(totalSec: Int): String {
        val clamped = totalSec.coerceAtLeast(0)
        val mins = clamped / 60
        val secs = clamped % 60
        return String.format(Locale.US, "%02d:%02d", mins, secs)
    }

    private fun toggleTimerFromCar() {
        PomodoroWidgetActionReceiver.handleToggleTimer(carContext)
        scheduleTickIfRunning()
        invalidate()
    }

    private fun resetTimerFromCar() {
        PomodoroWidgetActionReceiver.handleResetTimer(carContext)
        mainHandler.removeCallbacks(tickRunnable)
        invalidate()
    }

    override fun onGetTemplate(): Template {
        val snapshot = PomodoroWidgetDataStore.getSnapshot(carContext)
        val timer = snapshot.optJSONObject("timer")
        val mode = timer?.optString("mode", "focus") ?: "focus"
        val isActive = timer?.optBoolean("isActive", false) ?: false
        val targetEndTime = timer?.optLong("targetEndTime", 0L) ?: 0L
        val storedRemaining = timer?.optInt("remainingSec", 1500) ?: 1500
        val activeLabel = timer?.optString("activeLabel", "") ?: ""

        val now = System.currentTimeMillis()
        val remainingSec = if (isActive && targetEndTime > now) {
            ((targetEndTime - now) / 1000L).toInt().coerceAtLeast(0)
        } else {
            storedRemaining.coerceAtLeast(0)
        }

        val modeName = when (mode) {
            "shortBreak" -> "Short Break"
            "longBreak" -> "Long Break"
            else -> "Focus Timer"
        }

        val timerRowBuilder = Row.Builder()
            .setTitle("$modeName · \${formatMMSS(remainingSec)}")

        if (isActive && targetEndTime > now) {
            val endStr = SimpleDateFormat("h:mm a", Locale.getDefault()).format(Date(targetEndTime))
            timerRowBuilder.addText("Running · Ends at $endStr")
        } else {
            timerRowBuilder.addText("Paused · Tap Start to begin")
        }

        if (activeLabel.isNotBlank()) {
            timerRowBuilder.addText(activeLabel)
        }

        val paneBuilder = Pane.Builder()
            .addRow(timerRowBuilder.build())

        // Row 2: Active or Next Daily Routine Block
        val routine = snapshot.optJSONObject("routine")
        if (routine != null) {
            val statusTag = if (routine.optString("status") == "active") "Now" else "Next"
            val blockTitle = routine.optString("title", "Daily Routine")
            val timeRange = routine.optString("timeRange", "")
            val remMin = routine.optInt("remainingMinutes", 0)
            paneBuilder.addRow(
                Row.Builder()
                    .setTitle("$statusTag: $blockTitle")
                    .addText("$timeRange · \${remMin}m")
                    .build()
            )
        }

        // Row 3: Next Task & Daily Goal Progress
        val nextTask = snapshot.optJSONObject("nextTask")
        val stats = snapshot.optJSONObject("stats")
        val todayMin = stats?.optInt("todayMinutes", 0) ?: 0
        val goalMin = stats?.optInt("dailyGoalMinutes", 120) ?: 120
        val taskTitle = if (nextTask != null) {
            "Next Task: \${nextTask.optString("title")} (\${nextTask.optInt("durationMinutes", 25)}m)"
        } else {
            "Daily Focus Goal"
        }
        paneBuilder.addRow(
            Row.Builder()
                .setTitle(taskTitle)
                .addText("Today: \${todayMin}/\${goalMin}m")
                .build()
        )

        // Primary Multimedia Actions: Start / Pause & Reset
        val toggleAction = Action.Builder()
            .setTitle(if (isActive) "Pause" else "Start")
            .setBackgroundColor(CarColor.PRIMARY)
            .setOnClickListener { toggleTimerFromCar() }
            .build()

        val resetAction = Action.Builder()
            .setTitle("Reset")
            .setOnClickListener { resetTimerFromCar() }
            .build()

        paneBuilder.addAction(toggleAction)
        paneBuilder.addAction(resetAction)

        // Top Navigation ActionStrip: quick Start/Pause & Reset access in header
        val headerStrip = ActionStrip.Builder()
            .addAction(
                Action.Builder()
                    .setTitle(if (isActive) "Pause" else "Start")
                    .setOnClickListener { toggleTimerFromCar() }
                    .build()
            )
            .addAction(
                Action.Builder()
                    .setTitle("Reset")
                    .setOnClickListener { resetTimerFromCar() }
                    .build()
            )
            .build()

        return PaneTemplate.Builder(paneBuilder.build())
            .setTitle("Cadence")
            .setHeaderAction(Action.APP_ICON)
            .setActionStrip(headerStrip)
            .build()
    }
}
`;
}

module.exports = function withAndroidAuto(config) {
  config = withAppBuildGradle(config, (cfg) => {
    const contents = cfg.modResults.contents;
    if (!contents.includes('androidx.car.app:app:')) {
      cfg.modResults.contents = contents.replace(
        /implementation\(["']com\.facebook\.react:react-android["']\)/,
        `implementation("com.facebook.react:react-android")\n\n    // Android Auto Car App Library\n    implementation("androidx.car.app:app:1.4.0")\n    implementation("androidx.car.app:app-projected:1.4.0")`
      );
    }
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const xmlDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res',
        'xml'
      );
      if (!fs.existsSync(xmlDir)) {
        fs.mkdirSync(xmlDir, { recursive: true });
      }
      fs.writeFileSync(path.join(xmlDir, 'automotive_app_desc.xml'), automotiveAppDescXml, 'utf8');

      const pkgName = cfg.android?.package || 'com.vitvalef.cadence';
      const targetPkgDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        ...pkgName.split('.')
      );
      if (!fs.existsSync(targetPkgDir)) {
        fs.mkdirSync(targetPkgDir, { recursive: true });
      }
      fs.writeFileSync(
        path.join(targetPkgDir, 'CadenceCarService.kt'),
        createCadenceCarServiceKotlin(pkgName),
        'utf8'
      );

      return cfg;
    },
  ]);

  return withAndroidManifest(config, async (cfg) => {
    const androidManifest = cfg.modResults;
    const application = androidManifest.manifest.application?.[0];

    if (application) {
      if (!application['meta-data']) {
        application['meta-data'] = [];
      }

      const ensureMetaData = (name, attrs) => {
        if (!application['meta-data'].some((item) => item.$?.['android:name'] === name)) {
          application['meta-data'].push({ $: { 'android:name': name, ...attrs } });
        }
      };

      ensureMetaData('com.google.android.gms.car.application', {
        'android:resource': '@xml/automotive_app_desc',
      });
      ensureMetaData('androidx.car.app.minCarApiLevel', {
        'android:value': '1',
      });

      if (!application.service) {
        application.service = [];
      }

      const hasCarService = application.service.some(
        (s) => s.$?.['android:name'] === '.CadenceCarService' || s.$?.['android:name'] === 'com.vitvalef.cadence.CadenceCarService'
      );

      if (!hasCarService) {
        application.service.push({
          $: {
            'android:name': '.CadenceCarService',
            'android:exported': 'true',
          },
          'intent-filter': [
            {
              action: [{ $: { 'android:name': 'androidx.car.app.CarAppService' } }],
              category: [{ $: { 'android:name': 'androidx.car.app.category.POI' } }],
            },
          ],
        });
      }

      // Ensure MainActivity does not carry CATEGORY_PROJECTION_DEF (avoids phone keyboard lockout while driving)
      const mainActivity = application.activity?.find(
        (act) => act.$?.['android:name'] === '.MainActivity'
      );
      if (mainActivity && Array.isArray(mainActivity['intent-filter'])) {
        const mainFilter = mainActivity['intent-filter'].find((filter) =>
          filter.action?.some((a) => a.$?.['android:name'] === 'android.intent.action.MAIN')
        );
        if (mainFilter && mainFilter.category) {
          mainFilter.category = mainFilter.category.filter(
            (c) => c.$?.['android:name'] !== 'com.google.android.gms.car.category.CATEGORY_PROJECTION_DEF'
          );
        }
      }
    }

    return cfg;
  });
};
