import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Switch,
  ScrollView,
  Modal,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../styles/ThemeContext';
import {
  togglePomodoroSettings,
  updatePomodoroSettings,
} from '../features/pomodoroSlice';
import { SOUND_OPTIONS, playSoundFile } from '../utils/pomodoroManager';

export default function PomodoroSettingsModal() {
  const dispatch = useDispatch();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const pomo = useSelector((s) => s.pomodoroReducer);

  const [focusMin, setFocusMin] = useState('25');
  const [shortBreakMin, setShortBreakMin] = useState('5');
  const [longBreakMin, setLongBreakMin] = useState('15');
  const [longBreakEvery, setLongBreakEvery] = useState('4');
  const [dailyGoalMin, setDailyGoalMin] = useState('120');
  const [autoStartBreaks, setAutoStartBreaks] = useState(false);
  const [autoStartFocus, setAutoStartFocus] = useState(false);
  const [useTaskLengthAsTimer, setUseTaskLengthAsTimer] = useState(true);
  const [keepScreenAwake, setKeepScreenAwake] = useState(true);
  const [workSound, setWorkSound] = useState('bell.mp3');
  const [breakSound, setBreakSound] = useState('chime.wav');

  useEffect(() => {
    if (pomo.isSettingsOpen) {
      setFocusMin(String(Math.round((pomo.initialTime || 1500) / 60)));
      setShortBreakMin(String(Math.round((pomo.shortBreakDuration || 300) / 60)));
      setLongBreakMin(String(Math.round((pomo.longBreakDuration || 900) / 60)));
      setLongBreakEvery(String(pomo.longBreakEvery || 4));
      setDailyGoalMin(String(pomo.dailyFocusGoalMinutes || 120));
      setAutoStartBreaks(Boolean(pomo.autoStartBreaks));
      setAutoStartFocus(Boolean(pomo.autoStartFocus));
      setUseTaskLengthAsTimer(pomo.useTaskLengthAsTimer !== false);
      setKeepScreenAwake(pomo.keepScreenAwake !== false);
      setWorkSound(pomo.workSound || 'bell.mp3');
      setBreakSound(pomo.breakSound || 'chime.wav');
    }
  }, [pomo.isSettingsOpen]);

  const parseIntSafe = (val, fallback, min = 1, max = 360) => {
    const n = parseInt(String(val || ''), 10);
    if (Number.isNaN(n)) return fallback;
    return Math.max(min, Math.min(max, n));
  };

  const handleSave = () => {
    dispatch(updatePomodoroSettings({
      workTime: parseIntSafe(focusMin, 25, 1, 180) * 60,
      shortBreakDuration: parseIntSafe(shortBreakMin, 5, 1, 60) * 60,
      longBreakDuration: parseIntSafe(longBreakMin, 15, 1, 90) * 60,
      longBreakEvery: parseIntSafe(longBreakEvery, 4, 1, 10),
      dailyFocusGoalMinutes: parseIntSafe(dailyGoalMin, 120, 15, 720),
      autoStartBreaks,
      autoStartFocus,
      useTaskLengthAsTimer,
      keepScreenAwake,
      workSound,
      breakSound,
    }));
    dispatch(togglePomodoroSettings(false));
  };

  const close = () => dispatch(togglePomodoroSettings(false));

  return (
    <Modal
      visible={Boolean(pomo.isSettingsOpen)}
      animationType="slide"
      transparent
      onRequestClose={close}
    >
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.bgCard, borderColor: colors.borderColor, paddingBottom: Math.max(insets.bottom, 16) + 6 }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>{t('Pomodoro Settings')}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={close} style={styles.closeBtn}>
              <Text style={[styles.closeText, { color: colors.textSecondary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>{t('Focus Duration (min)')}</Text>
              <TextInput
                accessibilityLabel={t('Focus Duration (min)')}
                style={[styles.numInput, { color: colors.textPrimary, backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}
                keyboardType="numeric"
                value={focusMin}
                onChangeText={setFocusMin}
                maxLength={3}
              />
            </View>

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>{t('Short Break (min)')}</Text>
              <TextInput
                accessibilityLabel={t('Short Break (min)')}
                style={[styles.numInput, { color: colors.textPrimary, backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}
                keyboardType="numeric"
                value={shortBreakMin}
                onChangeText={setShortBreakMin}
                maxLength={2}
              />
            </View>

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>{t('Long Break (min)')}</Text>
              <TextInput
                accessibilityLabel={t('Long Break (min)')}
                style={[styles.numInput, { color: colors.textPrimary, backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}
                keyboardType="numeric"
                value={longBreakMin}
                onChangeText={setLongBreakMin}
                maxLength={2}
              />
            </View>

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>{t('Long Break Every')}</Text>
              <TextInput
                accessibilityLabel={t('Long Break Every')}
                style={[styles.numInput, { color: colors.textPrimary, backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}
                keyboardType="numeric"
                value={longBreakEvery}
                onChangeText={setLongBreakEvery}
                maxLength={2}
              />
            </View>

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>{t('Daily Focus Goal (min)')}</Text>
              <TextInput
                accessibilityLabel={t('Daily Focus Goal (min)')}
                style={[styles.numInput, { color: colors.textPrimary, backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}
                keyboardType="numeric"
                value={dailyGoalMin}
                onChangeText={setDailyGoalMin}
                maxLength={3}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.borderColor }]} />

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>{t('Use Task Length as Timer')}</Text>
              <Switch
                value={useTaskLengthAsTimer}
                onValueChange={setUseTaskLengthAsTimer}
                trackColor={{ true: colors.primary, false: colors.surfaceContainerHigh }}
              />
            </View>

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>{t('Auto-Start Breaks')}</Text>
              <Switch
                value={autoStartBreaks}
                onValueChange={setAutoStartBreaks}
                trackColor={{ true: colors.primary, false: colors.surfaceContainerHigh }}
              />
            </View>

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>{t('Auto-Start Focus')}</Text>
              <Switch
                value={autoStartFocus}
                onValueChange={setAutoStartFocus}
                trackColor={{ true: colors.primary, false: colors.surfaceContainerHigh }}
              />
            </View>

            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.textPrimary }]}>{t('Keep Screen Awake')}</Text>
              <Switch
                value={keepScreenAwake}
                onValueChange={setKeepScreenAwake}
                trackColor={{ true: colors.primary, false: colors.surfaceContainerHigh }}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.borderColor }]} />

            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{t('Work Complete Sound')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              {SOUND_OPTIONS.map((opt) => {
                const selected = workSound === opt.value;
                return (
                  <TouchableOpacity
                    key={`work_${opt.value}`}
                    accessibilityRole="button"
                    onPress={() => {
                      setWorkSound(opt.value);
                      playSoundFile(opt.value);
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? colors.primary : colors.surfaceContainer,
                        borderColor: selected ? colors.primary : colors.borderColor,
                      },
                    ]}
                  >
                    <Text style={{ color: selected ? colors.onPrimary : colors.textPrimary, fontSize: 12, fontWeight: '600' }}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{t('Break Complete Sound')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
              {SOUND_OPTIONS.map((opt) => {
                const selected = breakSound === opt.value;
                return (
                  <TouchableOpacity
                    key={`brk_${opt.value}`}
                    accessibilityRole="button"
                    onPress={() => {
                      setBreakSound(opt.value);
                      playSoundFile(opt.value);
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? colors.primary : colors.surfaceContainer,
                        borderColor: selected ? colors.primary : colors.borderColor,
                      },
                    ]}
                  >
                    <Text style={{ color: selected ? colors.onPrimary : colors.textPrimary, fontSize: 12, fontWeight: '600' }}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              accessibilityRole="button"
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
              onPress={handleSave}
            >
              <Text style={[styles.saveBtnText, { color: colors.onPrimary }]}>{t('Save Changes')}</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    padding: 20,
    maxHeight: '86%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 6,
  },
  closeText: {
    fontSize: 20,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
    marginRight: 10,
  },
  numInput: {
    width: 72,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
  },
  divider: {
    height: 1,
    marginVertical: 12,
    opacity: 0.4,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
    marginBottom: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    marginRight: 8,
  },
  saveBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: '800',
  },
});
