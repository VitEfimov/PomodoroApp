import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useKeepAwake } from 'expo-keep-awake';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme, hexToRgba } from '../styles/ThemeContext';
import {
  switchMode,
  addExtraMinutes,
  completeCurrentSession,
  clearActiveContext,
  togglePomodoroSettings,
  applyPomodoroPreset,
  startRoutineBlockTimer,
  computeFocusStats,
  POMODORO_PRESETS,
} from '../features/pomodoroSlice';
import { toggleTaskComplete } from '../features/taskSlice';
import {
  startPomodoroSession,
  pausePomodoroSession,
  resetPomodoroSession,
} from '../utils/pomodoroManager';
import {
  getActiveAndNextRoutineBlock,
  formatTimeDisplay,
  formatDurationLabel,
} from '../utils/routineHelpers';
import PomodoroSettingsModal from '../components/PomodoroSettingsModal';
import { useToast } from '../components/ToastContext';

const IconPlay = ({ color }) => (
  <Svg width="26" height="26" viewBox="0 0 24 24" fill={color}>
    <Path d="M6 4l15 8-15 8z" />
  </Svg>
);

const IconPause = ({ color }) => (
  <Svg width="26" height="26" viewBox="0 0 24 24" fill={color}>
    <Path d="M6 4h4v16H6zM14 4h4v16h-4z" />
  </Svg>
);

const IconReset = ({ color }) => (
  <Svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <Path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
    <Path d="M3 3v5h5" />
  </Svg>
);

const IconSkip = ({ color }) => (
  <Svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <Path d="M5 4l10 8-10 8V4z" />
    <Path d="M19 5v14" />
  </Svg>
);

function KeepAwakeGuard() {
  useKeepAwake();
  return null;
}

export default function PomodoroScreen({ navigation }) {
  const dispatch = useDispatch();
  const { colors, isDark } = useTheme();
  const { t } = useTranslation();
  const { showToast } = useToast();

  const pomo = useSelector((s) => s.pomodoroReducer);
  const routineBlocks = useSelector((s) => s.routineReducer?.blocks || []);
  const tasks = useSelector((s) => s.taskReducer?.tasks || []);
  const themeState = useSelector((s) => s.themeReducer);

  const hapticsEnabled = themeState?.hapticsEnabled !== false;
  const timeFormat = themeState?.timeFormat || '12h';

  const stats = useMemo(() => computeFocusStats(pomo.history), [pomo.history]);
  const routineNow = useMemo(() => getActiveAndNextRoutineBlock(routineBlocks), [routineBlocks]);
  const activeTask = useMemo(
    () => (pomo.activeTaskId ? tasks.find((tk) => tk.id === pomo.activeTaskId) : null),
    [pomo.activeTaskId, tasks]
  );

  const isActive = Boolean(pomo.isActive);
  const mode = pomo.mode || 'focus';
  const time = typeof pomo.time === 'number' ? pomo.time : 1500;
  const totalDuration = Math.max(1, pomo.currentDuration || pomo.initialTime || 1500);

  const hours = Math.floor(time / 3600);
  const minutes = Math.floor((time % 3600) / 60);
  const seconds = time % 60;
  const formattedTime = hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  const progressPct = Math.max(0, Math.min(100, 100 - (time / totalDuration) * 100));
  const circumference = 2 * Math.PI * 45;
  const strokeDashoffset = circumference - (circumference * progressPct) / 100;

  const ringColor = pomo.activeRoutineColor
    ? pomo.activeRoutineColor
    : mode === 'focus'
    ? colors.primary
    : mode === 'shortBreak'
    ? '#10B981'
    : '#0284C7';

  const goalPct = Math.min(100, Math.round((stats.todayMinutes / Math.max(1, pomo.dailyFocusGoalMinutes || 120)) * 100));
  const cycleSize = Math.max(1, pomo.longBreakEvery || 4);

  const handleTogglePlay = () => {
    if (isActive) {
      pausePomodoroSession(dispatch, hapticsEnabled);
    } else {
      startPomodoroSession(dispatch, pomo, hapticsEnabled);
    }
  };

  const handleReset = () => {
    resetPomodoroSession(dispatch, hapticsEnabled);
  };

  const handleSkip = () => {
    pausePomodoroSession(dispatch, hapticsEnabled);
    dispatch(completeCurrentSession({ skipped: true }));
  };

  const handleSwitchMode = (target) => {
    if (target === mode) return;
    pausePomodoroSession(dispatch, hapticsEnabled);
    dispatch(switchMode(target));
  };

  const handleCompleteActiveTask = () => {
    if (!activeTask) return;
    pausePomodoroSession(dispatch, hapticsEnabled);
    dispatch(toggleTaskComplete(activeTask.id));
    dispatch(clearActiveContext());
    showToast(t('Completed "{{title}}"', { title: t(activeTask.title) }), {
      actionLabel: t('Undo'),
      onAction: () => dispatch(toggleTaskComplete(activeTask.id)),
    });
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgMain }]} edges={['top']}>
      {isActive && pomo.keepScreenAwake && <KeepAwakeGuard />}
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[styles.title, { color: colors.textPrimary }]}
            >
              {t('Pomodoro')}
            </Text>
            <Text numberOfLines={1} style={[styles.subtitle, { color: colors.textSecondary }]}>
              {t('Stay focused, master your day')}
            </Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => dispatch(togglePomodoroSettings(true))}
            style={[styles.iconPill, { backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}
          >
            <Text numberOfLines={1} style={{ color: colors.textPrimary, fontSize: 12, fontWeight: '700' }}>⚙ {t('Settings')}</Text>
          </TouchableOpacity>
        </View>

        {/* Live Daily Routine Banner */}
        {routineNow.activeBlock && (
          <View
            style={[
              styles.routineBanner,
              {
                backgroundColor: hexToRgba(routineNow.activeBlock.color, isDark ? 0.18 : 0.11),
                borderLeftColor: routineNow.activeBlock.color,
              },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.routineBannerTag, { color: routineNow.activeBlock.color }]}>
                {t('Now Active')} · {formatTimeDisplay(routineNow.activeBlock.startTime, timeFormat)} – {formatTimeDisplay(routineNow.activeBlock.endTime, timeFormat)}
              </Text>
              <Text style={[styles.routineBannerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                {t(routineNow.activeBlock.title)} ({t('{{minutes}}m left', { minutes: routineNow.activeRemainingMinutes })})
              </Text>
            </View>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                dispatch(startRoutineBlockTimer({
                  blockId: routineNow.activeBlock.id,
                  title: routineNow.activeBlock.title,
                  color: routineNow.activeBlock.color,
                  durationMinutes: routineNow.activeRemainingMinutes,
                  isBreak: routineNow.activeBlock.type === 'break',
                  autoStart: false,
                }));
                showToast(t('Loaded "{{title}}" ({{minutes}}m)', { title: t(routineNow.activeBlock.title), minutes: routineNow.activeRemainingMinutes }));
              }}
              style={[styles.miniCta, { backgroundColor: routineNow.activeBlock.color }]}
            >
              <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{t('Run in Timer')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Timer Card */}
        <View style={[styles.timerCard, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
          {/* Mode Switcher */}
          <View style={[styles.modeBar, { backgroundColor: colors.surfaceContainer }]}>
            {[
              { id: 'focus', label: t('Focus') },
              { id: 'shortBreak', label: t('Short Break') },
              { id: 'longBreak', label: t('Long Break') },
            ].map((item) => {
              const selected = mode === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => handleSwitchMode(item.id)}
                  style={[styles.modePill, selected && { backgroundColor: ringColor }]}
                >
                  <Text style={[styles.modePillText, { color: selected ? '#fff' : colors.textSecondary }]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Active Task / Routine Context Chip */}
          {(pomo.activeTaskTitle || pomo.activeRoutineTitle) && (
            <View style={[styles.contextChip, { backgroundColor: hexToRgba(ringColor, 0.14), borderColor: ringColor }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.contextKind, { color: ringColor }]}>
                  {pomo.activeTaskTitle
                    ? `${t('Task Timer')} · ${formatDurationLabel(Math.round(totalDuration / 60))}`
                    : `${t('Routine Block')} · ${formatDurationLabel(Math.round(totalDuration / 60))}`}
                </Text>
                <Text style={[styles.contextName, { color: colors.textPrimary }]} numberOfLines={1}>
                  {t(pomo.activeTaskTitle || pomo.activeRoutineTitle)}
                </Text>
              </View>
              {activeTask && !activeTask.completed && (
                <TouchableOpacity
                  accessibilityRole="button"
                  onPress={handleCompleteActiveTask}
                  style={[styles.doneBtn, { backgroundColor: '#10B981' }]}
                >
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>✓ {t('Done')}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => dispatch(clearActiveContext())}
                style={{ paddingLeft: 8 }}
              >
                <Text style={{ color: colors.textSecondary, fontWeight: '800', fontSize: 15 }}>✕</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* SVG Progress Ring */}
          <View style={styles.ringWrap}>
            <Svg viewBox="0 0 100 100" width={236} height={236}>
              <Circle cx="50" cy="50" r="45" stroke={colors.surfaceContainerHigh} strokeWidth="5.5" fill="none" />
              <Circle
                cx="50"
                cy="50"
                r="45"
                stroke={ringColor}
                strokeWidth="5.5"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                transform="rotate(-90 50 50)"
              />
            </Svg>
            <View style={styles.ringCenter}>
              <Text style={[styles.countdown, { color: colors.textPrimary }, hours > 0 && { fontSize: 42 }]}>
                {formattedTime}
              </Text>
              <Text style={[styles.modeCaption, { color: colors.textSecondary }]}>
                {mode === 'focus'
                  ? (pomo.activeTaskTitle ? t('Task Timer') : t('Focus session'))
                  : mode === 'shortBreak'
                  ? t('Short break')
                  : t('Long break')}
              </Text>
            </View>
          </View>

          {/* Controls */}
          <View style={styles.controlsRow}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Reset timer"
              onPress={handleReset}
              style={[styles.secondaryBtn, { backgroundColor: colors.surfaceContainer }]}
            >
              <IconReset color={colors.textPrimary} />
            </TouchableOpacity>

            <TouchableOpacity
              testID="play_pause_btn"
              accessibilityRole="button"
              accessibilityLabel={isActive ? 'Pause timer' : 'Start timer'}
              onPress={handleTogglePlay}
              style={[styles.primaryBtn, { backgroundColor: ringColor }]}
            >
              {isActive ? <IconPause color="#fff" /> : <IconPlay color="#fff" />}
            </TouchableOpacity>

            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Skip interval"
              onPress={handleSkip}
              style={[styles.secondaryBtn, { backgroundColor: colors.surfaceContainer }]}
            >
              <IconSkip color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          {/* Quick +5 min & Cycle Progress */}
          <View style={styles.quickActionRow}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => dispatch(addExtraMinutes(5))}
              style={[styles.smallPill, { backgroundColor: colors.surfaceContainer }]}
            >
              <Text style={{ color: colors.textPrimary, fontSize: 12, fontWeight: '700' }}>{t('+5 min')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => navigation.navigate('Tasks')}
              style={[styles.smallPill, { backgroundColor: colors.surfaceContainer }]}
            >
              <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>{t('Pick Task →')}</Text>
            </TouchableOpacity>
          </View>

          {/* Session Cycle Dots */}
          <View style={styles.dotsRow}>
            {[...Array(cycleSize)].map((_, idx) => {
              const filled = idx < (pomo.completedInCycle || 0);
              return (
                <View
                  key={idx}
                  style={[
                    styles.dot,
                    { backgroundColor: filled ? ringColor : colors.surfaceContainerHigh },
                  ]}
                />
              );
            })}
            <Text style={[styles.dotsCaption, { color: colors.textSecondary }]}>
              {t('{{done}}/{{total}} before long break', { done: pomo.completedInCycle || 0, total: cycleSize })}
            </Text>
          </View>
        </View>

        {/* Quick Presets */}
        <View style={styles.presetsGrid}>
          {POMODORO_PRESETS.map((pr) => {
            const active = !pomo.activeTaskDurationSec && pomo.initialTime === pr.focusMinutes * 60 && pomo.shortBreakDuration === pr.shortBreakMinutes * 60;
            return (
              <TouchableOpacity
                key={pr.id}
                accessibilityRole="button"
                onPress={() => {
                  pausePomodoroSession(dispatch, hapticsEnabled);
                  dispatch(applyPomodoroPreset(pr.id));
                }}
                style={[
                  styles.presetPill,
                  {
                    backgroundColor: active ? colors.primary : colors.bgCard,
                    borderColor: active ? colors.primary : colors.borderColor,
                  },
                ]}
              >
                <Text style={{ color: active ? colors.onPrimary : colors.textPrimary, fontSize: 13, fontWeight: '700', textAlign: 'center' }}>
                  {t(pr.label)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Daily Goal Progress Card */}
        <View style={[styles.statsCard, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
          <View style={styles.statsHeader}>
            <Text style={[styles.statsTitle, { color: colors.textPrimary }]}>{t('Daily Focus Goal')}</Text>
            <Text style={[styles.statsValue, { color: colors.primary }]}>
              {stats.todayMinutes} / {pomo.dailyFocusGoalMinutes || 120}m ({goalPct}%)
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: colors.surfaceContainerHigh }]}>
            <View style={[styles.progressFill, { width: `${goalPct}%`, backgroundColor: colors.primary }]} />
          </View>
          <View style={styles.statsMetaRow}>
            <Text style={[styles.statsMeta, { color: colors.textSecondary }]}>
              {t('Sessions today: {{count}}', { count: stats.todaySessions })}
            </Text>
            <Text style={[styles.statsMeta, { color: colors.textSecondary }]}>
              {t('Streak: {{days}}d', { days: stats.streakDays })}
            </Text>
          </View>
        </View>
      </ScrollView>

      <PomodoroSettingsModal />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 18, paddingBottom: 36 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  title: { fontSize: 24, fontWeight: '800' },
  subtitle: { fontSize: 12, marginTop: 1 },
  iconPill: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    flexShrink: 0,
  },
  routineBanner: {
    borderLeftWidth: 4,
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  routineBannerTag: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  routineBannerTitle: { fontSize: 14, fontWeight: '700', marginTop: 2 },
  miniCta: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  timerCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
  },
  modeBar: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 4,
    width: '100%',
    marginBottom: 14,
  },
  modePill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  modePillText: { fontSize: 12, fontWeight: '800' },
  contextChip: {
    width: '100%',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  contextKind: { fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  contextName: { fontSize: 14, fontWeight: '700', marginTop: 2 },
  doneBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginLeft: 8,
  },
  ringWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
  },
  ringCenter: {
    position: 'absolute',
    alignItems: 'center',
  },
  countdown: {
    fontSize: 54,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  modeCaption: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.4,
    marginTop: 4,
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
    marginTop: 14,
  },
  primaryBtn: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 6,
  },
  secondaryBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  smallPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 16,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  dotsCaption: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 6,
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  presetPill: {
    flexGrow: 1,
    minWidth: '47%',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  statsCard: {
    marginTop: 14,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  statsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statsTitle: { fontSize: 15, fontWeight: '800' },
  statsValue: { fontSize: 13, fontWeight: '800' },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  statsMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  statsMeta: { fontSize: 12, fontWeight: '600' },
});
