import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector, useStore } from 'react-redux';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import i18n, { SUPPORTED_LANGUAGES } from '../i18n';
import { useTheme } from '../styles/ThemeContext';
import {
  setSourceColor,
  setThemeMode,
  setTimeFormat,
  setHapticsEnabled,
  setLanguage,
  THEME_COLOR_PRESETS,
} from '../features/themeSlice';
import {
  updatePomodoroSettings,
  togglePomodoroSettings,
  computeFocusStats,
} from '../features/pomodoroSlice';
import { setRoutineAlertsEnabled } from '../features/routineSlice';
import { syncRoutineBlockNotifications } from '../utils/notifications';
import { SOUND_OPTIONS, playSoundFile } from '../utils/pomodoroManager';
import WidgetPreviewCard from '../components/WidgetPreviewCard';
import DropdownSelect from '../components/DropdownSelect';
import { useToast } from '../components/ToastContext';

export default function SettingsScreen() {
  const dispatch = useDispatch();
  const store = useStore();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { showToast } = useToast();

  const theme = useSelector((s) => s.themeReducer);
  const pomo = useSelector((s) => s.pomodoroReducer);
  const routine = useSelector((s) => s.routineReducer);
  const [openDropdown, setOpenDropdown] = useState(null); // 'workSound' | 'breakSound' | 'language' | null

  const stats = useMemo(() => computeFocusStats(pomo.history), [pomo.history]);
  const maxDayMins = Math.max(30, ...stats.last7Days.map((d) => d.minutes));

  const handleToggleRoutineAlerts = async (val) => {
    dispatch(setRoutineAlertsEnabled(val));
    await syncRoutineBlockNotifications(routine.blocks, val);
    showToast(val ? t('Routine block start alerts enabled') : t('Routine block alerts paused'));
  };

  const handleLanguageSwitch = (lang) => {
    dispatch(setLanguage(lang));
    i18n.changeLanguage(lang).catch(() => {});
  };

  const handleCopyBackup = async () => {
    try {
      const full = store.getState();
      const json = JSON.stringify({
        exportedAt: new Date().toISOString(),
        pomodoro: full.pomodoroReducer,
        routine: full.routineReducer,
        tasks: full.taskReducer,
        theme: full.themeReducer,
      }, null, 2);
      await Clipboard.setStringAsync(json);
      showToast(t('Backup JSON copied to clipboard'));
    } catch (e) {
      showToast(t('Unable to copy backup'));
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgMain }]} edges={['top']}>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{t('Settings')}</Text>

        {/* 7-Day Focus Analytics */}
        <View style={[styles.card, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{t('7-Day Focus Analytics')}</Text>
            <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '800' }}>
              {t('{{minutes}}m total · {{days}}d streak', { minutes: stats.totalFocusMinutes, days: stats.streakDays })}
            </Text>
          </View>
          <View style={styles.chartRow}>
            {stats.last7Days.map((day) => {
              const heightPct = Math.max(8, Math.round((day.minutes / maxDayMins) * 100));
              return (
                <View key={day.dateKey} style={styles.barCol}>
                  <Text style={[styles.barVal, { color: colors.textSecondary }]}>
                    {day.minutes > 0 ? `${day.minutes}` : ''}
                  </Text>
                  <View style={[styles.barTrack, { backgroundColor: colors.surfaceContainer }]}>
                    <View
                      style={[
                        styles.barFill,
                        {
                          height: `${heightPct}%`,
                          backgroundColor: day.minutes > 0 ? colors.primary : colors.surfaceContainerHigh,
                        },
                      ]}
                    />
                  </View>
                  <Text style={[styles.barDay, { color: colors.textSecondary }]}>{t(day.label)}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Home Screen Widget Preview & Pin */}
        <WidgetPreviewCard />

        {/* Pomodoro & Workflow Standards */}
        <View style={[styles.card, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{t('Pomodoro Settings')}</Text>
            <TouchableOpacity onPress={() => dispatch(togglePomodoroSettings(true))}>
              <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '800' }}>{t('Edit Durations →')}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.toggleRow}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>{t('Use Task Length as Timer')}</Text>
              <Text style={[styles.toggleSub, { color: colors.textSecondary }]}>
                {t("Run each task's configured duration directly in the execution timer")}
              </Text>
            </View>
            <Switch
              value={pomo.useTaskLengthAsTimer !== false}
              onValueChange={(v) => dispatch(updatePomodoroSettings({ useTaskLengthAsTimer: v }))}
              trackColor={{ true: colors.primary, false: colors.surfaceContainerHigh }}
            />
          </View>

          <View style={styles.toggleRow}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>{t('Auto-Start Breaks')}</Text>
              <Text style={[styles.toggleSub, { color: colors.textSecondary }]}>
                {t('Automatically start short or long break when focus ends')}
              </Text>
            </View>
            <Switch
              value={Boolean(pomo.autoStartBreaks)}
              onValueChange={(v) => dispatch(updatePomodoroSettings({ autoStartBreaks: v }))}
              trackColor={{ true: colors.primary, false: colors.surfaceContainerHigh }}
            />
          </View>

          <View style={styles.toggleRow}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>{t('Auto-Start Focus')}</Text>
              <Text style={[styles.toggleSub, { color: colors.textSecondary }]}>
                {t('Automatically resume focus session after break ends')}
              </Text>
            </View>
            <Switch
              value={Boolean(pomo.autoStartFocus)}
              onValueChange={(v) => dispatch(updatePomodoroSettings({ autoStartFocus: v }))}
              trackColor={{ true: colors.primary, false: colors.surfaceContainerHigh }}
            />
          </View>

          <View style={styles.toggleRow}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>{t('Keep Screen Awake')}</Text>
              <Text style={[styles.toggleSub, { color: colors.textSecondary }]}>
                {t('Prevent screen sleep while focus countdown is active')}
              </Text>
            </View>
            <Switch
              value={pomo.keepScreenAwake !== false}
              onValueChange={(v) => dispatch(updatePomodoroSettings({ keepScreenAwake: v }))}
              trackColor={{ true: colors.primary, false: colors.surfaceContainerHigh }}
            />
          </View>

          <View style={styles.toggleRow}>
            <View style={{ flex: 1, marginRight: 10 }}>
              <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>{t('Routine Start Alerts')}</Text>
              <Text style={[styles.toggleSub, { color: colors.textSecondary }]}>
                {t('Notify when scheduled colored daily routine blocks start')}
              </Text>
            </View>
            <Switch
              value={routine.alertsEnabled !== false}
              onValueChange={handleToggleRoutineAlerts}
              trackColor={{ true: colors.primary, false: colors.surfaceContainerHigh }}
            />
          </View>

          <View style={{ marginTop: 8 }}>
            <DropdownSelect
              label={t('Work Complete Sound')}
              value={pomo.workSound || 'bell.mp3'}
              options={SOUND_OPTIONS}
              isOpen={openDropdown === 'workSound'}
              onToggle={(next) => setOpenDropdown(next ? 'workSound' : null)}
              onSelect={(val) => {
                dispatch(updatePomodoroSettings({ workSound: val }));
                playSoundFile(val);
              }}
              onPreviewOption={(val) => playSoundFile(val)}
            />
            <DropdownSelect
              label={t('Break Complete Sound')}
              value={pomo.breakSound || 'chime.wav'}
              options={SOUND_OPTIONS}
              isOpen={openDropdown === 'breakSound'}
              onToggle={(next) => setOpenDropdown(next ? 'breakSound' : null)}
              onSelect={(val) => {
                dispatch(updatePomodoroSettings({ breakSound: val }));
                playSoundFile(val);
              }}
              onPreviewOption={(val) => playSoundFile(val)}
            />
          </View>
        </View>

        {/* Appearance & Preferences */}
        <View style={[styles.card, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary, marginBottom: 10 }]}>{t('Appearance')}</Text>
          <View style={styles.segmentRow}>
            {[
              { id: 'dark', label: t('Dark') },
              { id: 'light', label: t('Light') },
              { id: 'contrast', label: t('Contrast') },
              { id: 'system', label: t('System') },
            ].map((m) => {
              const active = theme.themeMode === m.id;
              return (
                <TouchableOpacity
                  key={m.id}
                  onPress={() => dispatch(setThemeMode(m.id))}
                  style={[
                    styles.segPill,
                    {
                      backgroundColor: active ? colors.primary : colors.surfaceContainer,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                    style={{ color: active ? colors.onPrimary : colors.textPrimary, fontSize: 12, fontWeight: '800' }}
                  >
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.colorGrid}>
            {THEME_COLOR_PRESETS.map((c) => {
              const selected = (theme.sourceColor || '').toLowerCase() === c.hex.toLowerCase();
              return (
                <TouchableOpacity
                  key={c.hex}
                  accessibilityLabel={c.name}
                  onPress={() => dispatch(setSourceColor(c.hex))}
                  style={[
                    styles.colorDot,
                    {
                      backgroundColor: c.hex,
                      borderWidth: selected ? 3 : 0,
                      borderColor: colors.textPrimary,
                    },
                  ]}
                />
              );
            })}
          </View>

          <View style={styles.toggleRow}>
            <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>{t('Time Format')}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {['12h', '24h'].map((fmt) => {
                const active = theme.timeFormat === fmt;
                return (
                  <TouchableOpacity
                    key={fmt}
                    onPress={() => dispatch(setTimeFormat(fmt))}
                    style={[
                      styles.smallPill,
                      { backgroundColor: active ? colors.primary : colors.surfaceContainer },
                    ]}
                  >
                    <Text style={{ color: active ? colors.onPrimary : colors.textPrimary, fontWeight: '800', fontSize: 12 }}>
                      {fmt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.languageSection}>
            <Text style={[styles.toggleTitle, { color: colors.textPrimary, marginBottom: 8 }]}>{t('Language')}</Text>
            <DropdownSelect
              value={theme.language}
              options={SUPPORTED_LANGUAGES.map((l) => ({ value: l.code, label: l.label }))}
              isOpen={openDropdown === 'language'}
              onToggle={(next) => setOpenDropdown(next ? 'language' : null)}
              onSelect={handleLanguageSwitch}
            />
          </View>

          <View style={styles.toggleRow}>
            <Text style={[styles.toggleTitle, { color: colors.textPrimary }]}>{t('Haptic Feedback')}</Text>
            <Switch
              value={theme.hapticsEnabled !== false}
              onValueChange={(v) => dispatch(setHapticsEnabled(v))}
              trackColor={{ true: colors.primary, false: colors.surfaceContainerHigh }}
            />
          </View>
        </View>

        {/* Backup & Export */}
        <View style={[styles.card, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
          <Text style={[styles.cardTitle, { color: colors.textPrimary }]}>{t('Backup & Restore')}</Text>
          <Text style={[styles.toggleSub, { color: colors.textSecondary, marginTop: 4, marginBottom: 12 }]}>
            {t('Export your routines, tasks, Pomodoro settings, and focus history as JSON.')}
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            onPress={handleCopyBackup}
            style={[styles.backupBtn, { backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}
          >
            <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '800' }}>{t('Copy Backup JSON')}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '800', marginBottom: 14 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: { fontSize: 17, fontWeight: '800' },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 112,
    marginTop: 6,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
  },
  barVal: { fontSize: 10, fontWeight: '700', marginBottom: 4 },
  barTrack: {
    width: 18,
    height: 70,
    borderRadius: 9,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 9,
  },
  barDay: { fontSize: 11, fontWeight: '700', marginTop: 6 },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  toggleTitle: { fontSize: 14, fontWeight: '700' },
  toggleSub: { fontSize: 12, marginTop: 2 },
  segmentRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 14,
  },
  segPill: {
    flex: 1,
    paddingHorizontal: 6,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  colorDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  smallPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  languageSection: {
    paddingVertical: 10,
  },
  languageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  backupBtn: {
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
});
