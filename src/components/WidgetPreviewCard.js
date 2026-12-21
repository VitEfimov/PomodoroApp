import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { useSelector, useStore } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { useTheme, hexToRgba } from '../styles/ThemeContext';
import { buildPomodoroWidgetSnapshot, pinPomodoroHomeWidget } from '../utils/widgetSync';
import { useToast } from './ToastContext';

function formatMMSS(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function WidgetPreviewCard() {
  const { colors, isDark } = useTheme();
  const { t } = useTranslation();
  const { showToast } = useToast();
  const store = useStore();
  // Subscribe to relevant slices so preview updates live
  useSelector((s) => s.pomodoroReducer.time);
  useSelector((s) => s.pomodoroReducer.isActive);
  useSelector((s) => s.routineReducer.blocks);
  useSelector((s) => s.taskReducer.tasks);

  const snapshot = buildPomodoroWidgetSnapshot(store.getState());
  const blockColor = snapshot.routine?.color || colors.primary;

  const handlePin = async () => {
    if (Platform.OS !== 'android') {
      showToast(t('Android Home Screen Widget pinning is available on Android devices.'));
      return;
    }
    const ok = await pinPomodoroHomeWidget();
    showToast(ok ? t('Widget pin request sent to launcher!') : t('Add Cadence from your Android Widgets tray.'));
  };

  return (
    <View style={[styles.wrapper, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
      <Text style={[styles.heading, { color: colors.textPrimary }]}>{t('Home Screen Widget')}</Text>
      <Text style={[styles.sub, { color: colors.textSecondary }]}>
        {t('Live preview of your 4×2 Pomodoro + Daily Routine widget')}
      </Text>

      {/* Mock Android 4x2 Widget Preview */}
      <View
        style={[
          styles.widgetMock,
          {
            backgroundColor: isDark ? '#14141E' : '#FFFFFF',
            borderColor: isDark ? '#2B2B3F' : '#CBD5E1',
          },
        ]}
      >
        <View style={styles.widgetTop}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.widgetMode, { color: colors.primary }]}>
              {snapshot.timer.mode === 'focus' ? t('Focus Timer') : t('Break')}
              {snapshot.timer.isActive ? ` · ${t('Running')}` : ` · ${t('Ready')}`}
            </Text>
            <Text style={[styles.widgetTime, { color: colors.textPrimary }]}>
              {formatMMSS(snapshot.timer.remainingSec)}
            </Text>
            {snapshot.timer.activeLabel && (
              <Text style={[styles.widgetActiveLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                {t(snapshot.timer.activeLabel)}
              </Text>
            )}
          </View>
          <View style={styles.widgetControls}>
            <View style={[styles.widgetPlayBtn, { backgroundColor: colors.primary }]}>
              <Text style={{ color: colors.onPrimary, fontSize: 14, fontWeight: '800' }}>
                {snapshot.timer.isActive ? '❚❚' : '▶'}
              </Text>
            </View>
            <View style={[styles.widgetResetBtn, { backgroundColor: colors.surfaceContainer }]}>
              <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: '700' }}>↺</Text>
            </View>
          </View>
        </View>

        {snapshot.routine && (
          <View
            style={[
              styles.routineStrip,
              {
                backgroundColor: hexToRgba(blockColor, isDark ? 0.18 : 0.12),
                borderLeftColor: blockColor,
              },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.routineTag, { color: blockColor }]}>
                {snapshot.routine.status === 'active' ? t('Now') : t('Next')} · {snapshot.routine.timeRange}
              </Text>
              <Text style={[styles.routineTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                {t(snapshot.routine.title)}
              </Text>
            </View>
            <Text style={[styles.routineDur, { color: blockColor }]}>{snapshot.routine.remainingMinutes}m</Text>
          </View>
        )}

        <View style={styles.widgetFooter}>
          <Text style={[styles.footerText, { color: colors.textSecondary }]} numberOfLines={1}>
            {snapshot.nextTask
              ? t('Next Task: {{title}} ({{minutes}}m)', { title: t(snapshot.nextTask.title), minutes: snapshot.nextTask.durationMinutes })
              : t('All tasks complete')}
          </Text>
          <Text style={[styles.footerStats, { color: colors.primary }]}>
            {snapshot.stats.todayMinutes}/{snapshot.stats.dailyGoalMinutes}m
          </Text>
        </View>
      </View>

      <TouchableOpacity
        accessibilityRole="button"
        onPress={handlePin}
        style={[styles.pinBtn, { backgroundColor: colors.primary }]}
      >
        <Text style={{ color: colors.onPrimary, fontSize: 14, fontWeight: '800' }}>
          {t('Pin Widget to Home Screen')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  heading: {
    fontSize: 17,
    fontWeight: '800',
  },
  sub: {
    fontSize: 12,
    marginTop: 2,
    marginBottom: 12,
  },
  widgetMock: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
  },
  widgetTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  widgetMode: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  widgetTime: {
    fontSize: 32,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  widgetActiveLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  widgetControls: {
    flexDirection: 'row',
    gap: 8,
  },
  widgetPlayBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  widgetResetBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routineStrip: {
    marginTop: 10,
    borderLeftWidth: 4,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  routineTag: {
    fontSize: 10,
    fontWeight: '800',
  },
  routineTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 1,
  },
  routineDur: {
    fontSize: 12,
    fontWeight: '800',
    marginLeft: 8,
  },
  widgetFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  footerText: {
    fontSize: 11,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  footerStats: {
    fontSize: 11,
    fontWeight: '800',
  },
  pinBtn: {
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
});
