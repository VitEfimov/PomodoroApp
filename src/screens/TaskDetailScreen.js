import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { useTheme, hexToRgba } from '../styles/ThemeContext';
import {
  updateTask,
  deleteTask,
  restoreTask,
  toggleTaskComplete,
  addSubtask,
  toggleSubtask,
  deleteSubtask,
  TASK_DURATION_PRESETS,
} from '../features/taskSlice';
import { startTaskExecutionTimer } from '../features/pomodoroSlice';
import { formatDurationLabel } from '../utils/routineHelpers';
import { useToast } from '../components/ToastContext';

const PRIORITIES = [
  { id: 'none', label: 'None', color: '#64748B' },
  { id: 'low', label: 'Low', color: '#10B981' },
  { id: 'medium', label: 'Medium', color: '#D4AF37' },
  { id: 'high', label: 'High', color: '#EF4444' },
];

export default function TaskDetailScreen({ route, navigation }) {
  const { taskId } = route.params || {};
  const dispatch = useDispatch();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { showToast } = useToast();

  const task = useSelector((s) => (s.taskReducer?.tasks || []).find((tk) => tk.id === taskId));
  const boards = useSelector((s) => s.taskReducer?.boards || []);
  const routineBlocks = useSelector((s) => s.routineReducer?.blocks || []);

  const [title, setTitle] = useState(task?.title ? t(task.title) : '');
  const [durationMinutes, setDurationMinutes] = useState(String(task?.durationMinutes || 25));
  const [boardId, setBoardId] = useState(task?.boardId || boards[0]?.id || 'work');
  const [priority, setPriority] = useState(task?.priority || 'none');
  const [linkedRoutineId, setLinkedRoutineId] = useState(task?.linkedRoutineId || null);
  const [notes, setNotes] = useState(task?.notes ? t(task.notes) : '');
  const [newSubtask, setNewSubtask] = useState('');

  useEffect(() => {
    if (task) {
      setTitle(t(task.title));
      setDurationMinutes(String(task.durationMinutes || 25));
      setBoardId(task.boardId);
      setPriority(task.priority || 'none');
      setLinkedRoutineId(task.linkedRoutineId || null);
      setNotes(task.notes ? t(task.notes) : '');
    }
  }, [task?.id]);

  if (!task) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgMain }]}>
        <View style={{ padding: 24 }}>
          <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: '800' }}>{t('Task not found')}</Text>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 14 }}>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>← {t('Go Back')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const parsedDuration = Math.max(1, Math.min(480, parseInt(durationMinutes, 10) || 25));

  const persistEdits = () => {
    const trimmedTitle = title.trim();
    const resolvedTitle = trimmedTitle === t(task.title) ? task.title : (trimmedTitle || task.title);
    const resolvedNotes = notes === (task.notes ? t(task.notes) : '') ? (task.notes || '') : notes;
    dispatch(updateTask({
      id: task.id,
      title: resolvedTitle,
      durationMinutes: parsedDuration,
      boardId,
      priority,
      linkedRoutineId,
      notes: resolvedNotes,
    }));
  };

  const handleSaveAndBack = () => {
    persistEdits();
    showToast(t('Task saved'));
    navigation.goBack();
  };

  const handleStartExecutionTimer = (useTaskLength) => {
    persistEdits();
    dispatch(startTaskExecutionTimer({
      taskId: task.id,
      taskTitle: title.trim() || task.title,
      durationMinutes: parsedDuration,
      autoStart: true,
      useTaskLength,
    }));
    showToast(
      useTaskLength
        ? t('Started {{duration}} execution timer', { duration: formatDurationLabel(parsedDuration) })
        : t('Started Pomodoro cycle for task')
    );
    navigation.navigate('MainTabs', { screen: 'Focus' });
  };

  const handleAddSubtask = () => {
    if (!newSubtask.trim()) return;
    dispatch(addSubtask({ taskId: task.id, title: newSubtask.trim() }));
    setNewSubtask('');
  };

  const handleDelete = () => {
    const backup = { ...task };
    dispatch(deleteTask(task.id));
    navigation.goBack();
    showToast(t('Deleted "{{title}}"', { title: t(backup.title) }), {
      actionLabel: t('Undo'),
      onAction: () => dispatch(restoreTask(backup)),
    });
  };

  const progressPct = Math.min(100, Math.round(((task.actualFocusMinutes || 0) / parsedDuration) * 100));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgMain }]} edges={['top', 'bottom']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity accessibilityRole="button" onPress={handleSaveAndBack} style={styles.backBtn}>
          <Text style={{ color: colors.primary, fontSize: 15, fontWeight: '800' }}>← {t('Task Board')}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => dispatch(toggleTaskComplete(task.id))}
          style={[
            styles.completePill,
            { backgroundColor: task.completed ? '#10B981' : colors.surfaceContainer },
          ]}
        >
          <Text style={{ color: task.completed ? '#fff' : colors.textPrimary, fontSize: 12, fontWeight: '800' }}>
            {task.completed ? `✓ ${t('Completed')}` : t('Mark Done')}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Title Input */}
        <TextInput
          accessibilityLabel="Task title"
          style={[styles.titleInput, { color: colors.textPrimary, backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}
          value={title}
          onChangeText={setTitle}
          multiline
          placeholder={t('Task name...')}
          placeholderTextColor={colors.textSecondary}
        />

        {/* Execution Timer Hero Card */}
        <View style={[styles.timerHero, { backgroundColor: colors.bgCard, borderColor: colors.primary }]}>
          <View style={styles.heroHeader}>
            <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>{t('Estimated Duration')}</Text>
            <Text style={[styles.heroValue, { color: colors.primary }]}>
              {formatDurationLabel(parsedDuration)}
            </Text>
          </View>

          <View style={styles.durWrapRow}>
            {TASK_DURATION_PRESETS.map((mins) => {
              const active = parsedDuration === mins;
              return (
                <TouchableOpacity
                  key={mins}
                  onPress={() => setDurationMinutes(String(mins))}
                  style={[
                    styles.durPill,
                    {
                      backgroundColor: active ? colors.primary : colors.surfaceContainer,
                      borderColor: active ? colors.primary : colors.borderColor,
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.72}
                    style={{ color: active ? colors.onPrimary : colors.textPrimary, fontSize: 12, fontWeight: '800' }}
                  >
                    {formatDurationLabel(mins)}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.customDurRow}>
            <Text style={[styles.customDurLabel, { color: colors.textSecondary }]}>{t('Custom length (minutes):')}</Text>
            <TextInput
              accessibilityLabel={t('Custom length (minutes):')}
              style={[styles.customDurInput, { color: colors.textPrimary, backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}
              keyboardType="numeric"
              value={durationMinutes}
              onChangeText={setDurationMinutes}
              maxLength={3}
            />
          </View>

          {/* Focus Progress Logged */}
          <View style={{ marginTop: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
              <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
                {t('Logged focus: {{duration}} ({{count}} sessions)', { duration: formatDurationLabel(task.actualFocusMinutes || 0), count: task.pomodorosCompleted || 0 })}
              </Text>
              <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>{progressPct}%</Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.surfaceContainerHigh }]}>
              <View style={[styles.progressFill, { width: `${progressPct}%`, backgroundColor: colors.primary }]} />
            </View>
          </View>

          {/* Primary Action: Run Task Length as Execution Timer */}
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => handleStartExecutionTimer(true)}
            style={[styles.runPrimaryBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={{ color: colors.onPrimary, fontSize: 15, fontWeight: '800' }}>
              ▶ {t('Start Execution Timer')} ({formatDurationLabel(parsedDuration)})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => handleStartExecutionTimer(false)}
            style={[styles.runSecondaryBtn, { backgroundColor: colors.surfaceContainer }]}
          >
            <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: '700' }}>
              {t('Run Standard Pomodoro Intervals Instead')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Board Selector */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{t('Board')}</Text>
        <View style={styles.wrapRow}>
          {boards.map((b) => {
            const active = boardId === b.id;
            return (
              <TouchableOpacity
                key={b.id}
                onPress={() => setBoardId(b.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? b.color : colors.bgCard,
                    borderColor: active ? b.color : colors.borderColor,
                  },
                ]}
              >
                <Text style={{ color: active ? '#fff' : colors.textPrimary, fontSize: 13, fontWeight: '700' }}>
                  {t(b.name)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Priority */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{t('Priority')}</Text>
        <View style={styles.wrapRow}>
          {PRIORITIES.map((p) => {
            const active = priority === p.id;
            return (
              <TouchableOpacity
                key={p.id}
                onPress={() => setPriority(p.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? p.color : colors.bgCard,
                    borderColor: active ? p.color : colors.borderColor,
                  },
                ]}
              >
                <Text style={{ color: active ? '#fff' : colors.textPrimary, fontSize: 13, fontWeight: '700' }}>
                  {t(p.label)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Linked Daily Routine Block */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{t('Linked Routine Block')}</Text>
        <View style={styles.wrapRow}>
          <TouchableOpacity
            onPress={() => setLinkedRoutineId(null)}
            style={[
              styles.chip,
              {
                backgroundColor: !linkedRoutineId ? colors.primary : colors.bgCard,
                borderColor: !linkedRoutineId ? colors.primary : colors.borderColor,
              },
            ]}
          >
            <Text style={{ color: !linkedRoutineId ? colors.onPrimary : colors.textPrimary, fontSize: 12, fontWeight: '700' }}>
              {t('None')}
            </Text>
          </TouchableOpacity>
          {routineBlocks.map((rb) => {
            const active = linkedRoutineId === rb.id;
            return (
              <TouchableOpacity
                key={rb.id}
                onPress={() => setLinkedRoutineId(rb.id)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? rb.color : hexToRgba(rb.color, 0.14),
                    borderColor: rb.color,
                  },
                ]}
              >
                <Text style={{ color: active ? '#fff' : colors.textPrimary, fontSize: 12, fontWeight: '700' }}>
                  {rb.startTime} {t(rb.title)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Subtasks Checklist */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{t('Subtasks')}</Text>
        <View style={[styles.card, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
          {(task.subtasks || []).map((sub) => (
            <View key={sub.id} style={styles.subtaskRow}>
              <TouchableOpacity
                onPress={() => dispatch(toggleSubtask({ taskId: task.id, subtaskId: sub.id }))}
                style={[
                  styles.subCheck,
                  {
                    borderColor: sub.completed ? '#10B981' : colors.textSecondary,
                    backgroundColor: sub.completed ? '#10B981' : 'transparent',
                  },
                ]}
              >
                {sub.completed && <Text style={{ color: '#fff', fontSize: 11, fontWeight: '900' }}>✓</Text>}
              </TouchableOpacity>
              <Text
                style={{
                  flex: 1,
                  color: colors.textPrimary,
                  textDecorationLine: sub.completed ? 'line-through' : 'none',
                  fontSize: 14,
                  fontWeight: '600',
                }}
              >
                {t(sub.title)}
              </Text>
              <TouchableOpacity onPress={() => dispatch(deleteSubtask({ taskId: task.id, subtaskId: sub.id }))}>
                <Text style={{ color: colors.textSecondary, fontWeight: '700', paddingHorizontal: 6 }}>✕</Text>
              </TouchableOpacity>
            </View>
          ))}
          <View style={styles.addSubRow}>
            <TextInput
              accessibilityLabel={t('Add subtask...')}
              style={[styles.subInput, { color: colors.textPrimary }]}
              placeholder={t('Add subtask...')}
              placeholderTextColor={colors.textSecondary}
              value={newSubtask}
              onChangeText={setNewSubtask}
              onSubmitEditing={handleAddSubtask}
            />
            <TouchableOpacity onPress={handleAddSubtask} style={[styles.subAddBtn, { backgroundColor: colors.surfaceContainer }]}>
              <Text style={{ color: colors.primary, fontWeight: '800' }}>{t('+ Add')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Notes */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{t('Notes')}</Text>
        <TextInput
          accessibilityLabel={t('Notes')}
          style={[styles.notesInput, { color: colors.textPrimary, backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}
          multiline
          placeholder={t('Execution notes, acceptance criteria, or links...')}
          placeholderTextColor={colors.textSecondary}
          value={notes}
          onChangeText={setNotes}
        />

        {/* Save & Delete */}
        <TouchableOpacity
          accessibilityRole="button"
          onPress={handleSaveAndBack}
          style={[styles.saveBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={{ color: colors.onPrimary, fontSize: 15, fontWeight: '800' }}>{t('Save Changes')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          onPress={handleDelete}
          style={[styles.deleteBtn, { borderColor: colors.danger }]}
        >
          <Text style={{ color: colors.danger, fontSize: 14, fontWeight: '700' }}>{t('Delete Task')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: { paddingVertical: 6 },
  completePill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  scroll: {
    padding: 16,
    paddingBottom: 40,
  },
  titleInput: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 14,
  },
  timerHero: {
    borderRadius: 20,
    borderWidth: 1.5,
    padding: 16,
    marginBottom: 16,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroTitle: { fontSize: 15, fontWeight: '800' },
  heroValue: { fontSize: 20, fontWeight: '900' },
  durWrapRow: {
    flexDirection: 'row',
    gap: 5,
    marginVertical: 10,
  },
  durPill: {
    flexGrow: 1,
    flexShrink: 1,
    paddingHorizontal: 5,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customDurRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  customDurLabel: { fontSize: 13, fontWeight: '600' },
  customDurInput: {
    width: 74,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
  },
  progressTrack: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  runPrimaryBtn: {
    marginTop: 14,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  runSecondaryBtn: {
    marginTop: 8,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.3,
    marginTop: 12,
    marginBottom: 8,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexGrow: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
  },
  subtaskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 7,
    gap: 10,
  },
  subCheck: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 8,
  },
  subInput: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    paddingVertical: 6,
  },
  subAddBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  notesInput: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    minHeight: 96,
    textAlignVertical: 'top',
    fontSize: 14,
    fontWeight: '500',
  },
  saveBtn: {
    marginTop: 18,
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
