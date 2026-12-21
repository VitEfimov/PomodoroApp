const { withAndroidManifest } = require('@expo/config-plugins');

module.exports = function withPomodoroWidget(config) {
  return withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application[0];
    if (!app.receiver) app.receiver = [];

    const ensureReceiver = (name, entry) => {
      if (!app.receiver.some((r) => r.$ && r.$['android:name'] === name)) {
        app.receiver.push(entry);
      }
    };

    ensureReceiver('expo.modules.pomodorowidget.PomodoroAlarmReceiver', {
      $: {
        'android:name': 'expo.modules.pomodorowidget.PomodoroAlarmReceiver',
        'android:exported': 'false',
      },
    });

    ensureReceiver('expo.modules.pomodorowidget.PomodoroWidgetActionReceiver', {
      $: {
        'android:name': 'expo.modules.pomodorowidget.PomodoroWidgetActionReceiver',
        'android:exported': 'false',
      },
    });

    ensureReceiver('expo.modules.pomodorowidget.PomodoroWidgetProvider', {
      $: {
        'android:name': 'expo.modules.pomodorowidget.PomodoroWidgetProvider',
        'android:exported': 'true',
        'android:label': 'Cadence — Focus & Routine',
      },
      'intent-filter': [
        {
          action: [{ $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } }],
        },
      ],
      'meta-data': [
        {
          $: {
            'android:name': 'android.appwidget.provider',
            'android:resource': '@xml/widget_pomodoro_info',
          },
        },
      ],
    });

    return cfg;
  });
};
