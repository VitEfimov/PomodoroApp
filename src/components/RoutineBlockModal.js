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
import { useSelector } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../styles/ThemeContext';
import {
  ROUTINE_COLORS,
  ROUTINE_BLOCK_TYPES,
  WEEKDAYS,
  parseTimeToMinutes,
  minutesToHHMM,
  formatDurationLabel,
} from '../utils/routineHelpers';

export default function RoutineBlockModal({ visible, initialBlock, onClose, onSave, onDelete }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const boards = useSelector((s) => s.taskReducer?.boards || []);

  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:30');
  const [color, setColor] = useState('#4F46E5');
  const [type, setType] = useState('focus');
  const [days, setDays] = useState([1, 2, 3, 4, 5]);
  const [linkedBoardId, setLinkedBoardId] = useState(null);
  const [notes, setNotes] = useState('');
  const [notifyAtStart, setNotifyAtStart] = useState(true);

  useEffect(() => {
    if (visible) {
      if (initialBlock) {
        setTitle(initialBlock.title ? t(initialBlock.title) : '');
        setStartTime(initialBlock.startTime || '09:00');
        setEndTime(initialBlock.endTime || '10:30');
        setColor(initialBlock.color || '#4F46E5');
        setType(initialBlock.type || 'focus');
        setDays(Array.isArray(initialBlock.days) ? initialBlock.days : []);
        setLinkedBoardId(initialBlock.linkedBoardId || null);
        setNotes(initialBlock.notes ? t(initialBlock.notes) : '');
        setNotifyAtStart(initialBlock.notifyAtStart !== false);
      } else {
        setTitle('');
        setStartTime('17:00');
        setEndTime('18:00');
        setColor('#4F46E5');
        setType('focus');
        setDays([1, 2, 3, 4, 5]);
        setLinkedBoardId(null);
        setNotes('');
        setNotifyAtStart(true);
      }
    }
  }, [visible, initialBlock]);

  const adjustTime = (which, deltaMinutes) => {
    const current = which === 'start' ? parseTimeToMinutes(startTime) : parseTimeToMinutes(endTime);
    const updated = minutesToHHMM(Math.max(0, Math.min(23 * 60 + 55, current + deltaMinutes)));
    if (which === 'start') {
      setStartTime(updated);
      if (parseTimeToMinutes(endTime) <= parseTimeToMinutes(updated)) {
        setEndTime(minutesToHHMM(parseTimeToMinutes(updated) + 30));
      }
    } else {
      setEndTime(updated);
    }
  };

  const toggleDay = (d) => {
    setDays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  };

  const durationMins = Math.max(0, parseTimeToMinutes(endTime) - parseTimeToMinutes(startTime));
  const isValidRange = durationMins > 0 && title.trim().length > 0;

  const handleSave = () => {
    if (!isValidRange) return;
    const trimmedTitle = title.trim();
    const resolvedTitle = initialBlock && trimmedTitle === t(initialBlock.title) ? initialBlock.title : trimmedTitle;
    const trimmedNotes = notes.trim();
    const resolvedNotes = initialBlock && trimmedNotes === (initialBlock.notes ? t(initialBlock.notes) : '') ? (initialBlock.notes || '') : trimmedNotes;
    onSave({
      id: initialBlock?.id,
      title: resolvedTitle,
      startTime,
      endTime,
      color,
      type,
      days,
      linkedBoardId,
      notes: resolvedNotes,
      notifyAtStart,
    });
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.bgCard, borderColor: colors.borderColor, paddingBottom: Math.max(insets.bottom, 16) + 6 }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {initialBlock ? t('Edit Block') : t('Add Block')}
            </Text>
            <TouchableOpacity accessibilityRole="button" onPress={onClose}>
              <Text style={[styles.closeText, { color: colors.textSecondary }]}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('Block Name')}</Text>
            <TextInput
              accessibilityLabel={t('Block Name')}
              style={[styles.input, { color: colors.textPrimary, backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}
              placeholder={t('e.g. Morning Brief, Break, Work with Tasks')}
              placeholderTextColor={colors.textSecondary}
              value={title}
              onChangeText={setTitle}
            />

            {/* Start / End Time Controls */}
            <View style={styles.timeRow}>
              <View style={[styles.timeCard, { backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}>
                <Text style={[styles.smallLabel, { color: colors.textSecondary }]}>{t('Start (HH:MM)')}</Text>
                <TextInput
                  accessibilityLabel="Start time"
                  style={[styles.timeInput, { color: colors.textPrimary }]}
                  value={startTime}
                  onChangeText={setStartTime}
                  placeholder="09:00"
                  maxLength={5}
                />
                <View style={styles.stepperRow}>
                  <TouchableOpacity onPress={() => adjustTime('start', -15)} style={[styles.stepBtn, { backgroundColor: colors.surfaceContainerHigh }]}>
                    <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>-15m</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => adjustTime('start', 15)} style={[styles.stepBtn, { backgroundColor: colors.surfaceContainerHigh }]}>
                    <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>+15m</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={[styles.timeCard, { backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}>
                <Text style={[styles.smallLabel, { color: colors.textSecondary }]}>{t('End (HH:MM)')}</Text>
                <TextInput
                  accessibilityLabel="End time"
                  style={[styles.timeInput, { color: colors.textPrimary }]}
                  value={endTime}
                  onChangeText={setEndTime}
                  placeholder="10:30"
                  maxLength={5}
                />
                <View style={styles.stepperRow}>
                  <TouchableOpacity onPress={() => adjustTime('end', -15)} style={[styles.stepBtn, { backgroundColor: colors.surfaceContainerHigh }]}>
                    <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>-15m</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => adjustTime('end', 15)} style={[styles.stepBtn, { backgroundColor: colors.surfaceContainerHigh }]}>
                    <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>+15m</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            <Text style={[styles.durationPreview, { color: durationMins > 0 ? color : colors.danger }]}>
              {durationMins > 0
                ? t('Block duration: {{duration}}', { duration: formatDurationLabel(durationMins) })
                : t('End time must be after start time')}
            </Text>

            {/* Block Type */}
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('Block Type')}</Text>
            <View style={styles.wrapRow}>
              {ROUTINE_BLOCK_TYPES.map((bt) => {
                const selected = type === bt.id;
                return (
                  <TouchableOpacity
                    key={bt.id}
                    accessibilityRole="button"
                    onPress={() => {
                      setType(bt.id);
                      if (!initialBlock) setColor(bt.defaultColor);
                    }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? color : colors.surfaceContainer,
                        borderColor: selected ? color : colors.borderColor,
                      },
                    ]}
                  >
                    <Text style={{ color: selected ? '#fff' : colors.textPrimary, fontSize: 13, fontWeight: '700' }}>
                      {t(bt.label)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Color Palette */}
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('Block Color')}</Text>
            <View style={styles.colorGrid}>
              {ROUTINE_COLORS.map((c) => {
                const selected = color.toLowerCase() === c.hex.toLowerCase();
                return (
                  <TouchableOpacity
                    key={c.hex}
                    accessibilityRole="button"
                    accessibilityLabel={c.name}
                    onPress={() => setColor(c.hex)}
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

            {/* Active Days */}
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              {t('Repeat Days (leave all unselected for Every Day)')}
            </Text>
            <View style={styles.daysRow}>
              {WEEKDAYS.map((wd) => {
                const selected = days.includes(wd.day);
                return (
                  <TouchableOpacity
                    key={wd.day}
                    accessibilityRole="button"
                    onPress={() => toggleDay(wd.day)}
                    style={[
                      styles.dayPill,
                      {
                        backgroundColor: selected ? color : colors.surfaceContainer,
                        borderColor: selected ? color : colors.borderColor,
                      },
                    ]}
                  >
                    <Text style={{ color: selected ? '#fff' : colors.textPrimary, fontSize: 12, fontWeight: '700' }}>
                      {t(wd.short)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Linked Board */}
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('Linked Task Board (Optional)')}</Text>
            <View style={styles.wrapRow}>
              <TouchableOpacity
                onPress={() => setLinkedBoardId(null)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: !linkedBoardId ? colors.primary : colors.surfaceContainer,
                    borderColor: !linkedBoardId ? colors.primary : colors.borderColor,
                  },
                ]}
              >
                <Text style={{ color: !linkedBoardId ? colors.onPrimary : colors.textPrimary, fontSize: 12, fontWeight: '700' }}>
                  {t('None')}
                </Text>
              </TouchableOpacity>
              {boards.map((b) => {
                const selected = linkedBoardId === b.id;
                return (
                  <TouchableOpacity
                    key={b.id}
                    onPress={() => setLinkedBoardId(b.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: selected ? b.color : colors.surfaceContainer,
                        borderColor: selected ? b.color : colors.borderColor,
                      },
                    ]}
                  >
                    <Text style={{ color: selected ? '#fff' : colors.textPrimary, fontSize: 12, fontWeight: '700' }}>
                      {t(b.name)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Notes */}
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{t('Notes')}</Text>
            <TextInput
              accessibilityLabel="Routine block notes"
              style={[styles.input, { height: 70, textAlignVertical: 'top', color: colors.textPrimary, backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}
              multiline
              placeholder={t('Optional checklist or goal for this time block...')}
              placeholderTextColor={colors.textSecondary}
              value={notes}
              onChangeText={setNotes}
            />

            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, { color: colors.textPrimary }]}>{t('Notify when block starts')}</Text>
              <Switch
                value={notifyAtStart}
                onValueChange={setNotifyAtStart}
                trackColor={{ true: color, false: colors.surfaceContainerHigh }}
              />
            </View>

            <TouchableOpacity
              accessibilityRole="button"
              disabled={!isValidRange}
              onPress={handleSave}
              style={[styles.saveBtn, { backgroundColor: isValidRange ? color : colors.surfaceContainerHigh }]}
            >
              <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>{t('Save Changes')}</Text>
            </TouchableOpacity>

            {initialBlock && onDelete && (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => onDelete(initialBlock.id)}
                style={[styles.deleteBtn, { borderColor: colors.danger }]}
              >
                <Text style={{ color: colors.danger, fontSize: 14, fontWeight: '700' }}>{t('Delete Block')}</Text>
              </TouchableOpacity>
            )}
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
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  closeText: {
    fontSize: 20,
    fontWeight: '700',
    padding: 4,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
    marginBottom: 6,
    marginTop: 10,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    fontWeight: '600',
  },
  timeRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  timeCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
  },
  smallLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  timeInput: {
    fontSize: 22,
    fontWeight: '800',
    marginVertical: 4,
    textAlign: 'center',
    width: '100%',
  },
  stepperRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  stepBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  durationPreview: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 8,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  colorDot: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  daysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  dayPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 14,
  },
  switchLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  saveBtn: {
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  deleteBtn: {
    marginTop: 10,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
});
