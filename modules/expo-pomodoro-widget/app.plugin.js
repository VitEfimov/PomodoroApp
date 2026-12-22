const { withAndroidManifest } = require('@expo/config-plugins');

/**
 * Registers PomodoroAlarmReceiver in the main app manifest.
 * Home screen widget receivers (PomodoroWidgetProvider & PomodoroWidgetActionReceiver)
 * are declared in modules/expo-pomodoro-widget/android/src/main/AndroidManifest.xml
 * and merged automatically by Gradle without duplicating intent-filters.
 */
module.exports = function withPomodoroWidget(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application[0];
    if (!app.receiver) app.receiver = [];

    const hasAlarmReceiver = app.receiver.some(
      (r) => r.$ && r.$['android:name'] === 'expo.modules.pomodorowidget.PomodoroAlarmReceiver'
    );
    if (!hasAlarmReceiver) {
      app.receiver.push({
        $: {
          'android:name': 'expo.modules.pomodorowidget.PomodoroAlarmReceiver',
          'android:exported': 'false',
        },
      });
    }

    return cfg;
  });
};
