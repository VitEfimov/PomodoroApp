import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  FlatList,
  ScrollView,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { useTheme, hexToRgba } from '../styles/ThemeContext';
import {
  setActiveBoard,
  addBoard,
  addTask,
  toggleTaskComplete,
  TASK_DURATION_PRESETS,
} from '../features/taskSlice';
import { startTaskExecutionTimer } from '../features/pomodoroSlice';
import { formatDurationLabel, ROUTINE_COLORS } from '../utils/routineHelpers';
import { useToast } from '../components/ToastContext';

const PRIORITY_COLORS = {
  high: '#EF4444',
  medium: '#D4AF37',
  low: '#10B981',
  none: null,
};

export default function TaskBoardScreen({ navigation }) {
  const dispatch = useDispatch();
  const { colors, isDark } = useTheme();
  const { t } = useTranslation();
  const { showToast } = useToast();

  const { boards, activeBoardId, tasks } = useSelector((s) => s.taskReducer);
  const useTaskLengthAsTimer = useSelector((s) => s.pomodoroReducer?.useTaskLengthAsTimer !== false);

  const [quickTitle, setQuickTitle] = useState('');
  const [quickDuration, setQuickDuration] = useState(25);
  const [showCompleted, setShowCompleted] = useState(false);

  const [boardModalOpen, setBoardModalOpen] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');
  const [newBoardColor, setNewBoardColor] = useState('#4F46E5');

  const boardMap = useMemo(() => {
    const map = {};
    boards.forEach((b) => { map[b.id] = b; });
    return map;
  }, [boards]);

  const filteredTasks = useMemo(() => {
    const byBoard = activeBoardId === 'all'
      ? tasks
      : tasks.filter((tk) => tk.boardId === activeBoardId);
    const active = byBoard.filter((tk) => !tk.completed);
    const done = byBoard.filter((tk) => tk.completed);
    return { active, done };
  }, [tasks, activeBoardId]);

  const handleQuickAdd = () => {
    const trimmed = quickTitle.trim();
    if (!trimmed) return;
    dispatch(addTask({
      title: trimmed,
      durationMinutes: quickDuration,
      boardId: activeBoardId !== 'all' ? activeBoardId : (boards[0]?.id || 'work'),
    }));
    setQuickTitle('');
    showToast(t('Added "{{title}}" ({{duration}})', { title: trimmed, duration: formatDurationLabel(quickDuration) }));
  };

  const handleRunTaskTimer = (task) => {
    dispatch(startTaskExecutionTimer({
      taskId: task.id,
      taskTitle: task.title,
      durationMinutes: task.durationMinutes,
      autoStart: true,
      useTaskLength: useTaskLengthAsTimer,
    }));
    showToast(
      useTaskLengthAsTimer
        ? t('Running "{{title}}" ({{duration}})', { title: t(task.title), duration: formatDurationLabel(task.durationMinutes) })
        : t('Running Pomodoro for "{{title}}"', { title: t(task.title) })
    );
    navigation.navigate('Focus');
  };

  const handleToggleDone = (task) => {
    dispatch(toggleTaskComplete(task.id));
    if (!task.completed) {
      showToast(t('Completed "{{title}}"', { title: t(task.title) }), {
        actionLabel: t('Undo'),
        onAction: () => dispatch(toggleTaskComplete(task.id)),
      });
    }
  };

  const handleCreateBoard = () => {
    if (!newBoardName.trim()) return;
    dispatch(addBoard({ name: newBoardName.trim(), color: newBoardColor }));
    setNewBoardName('');
    setBoardModalOpen(false);
  };

  const renderTaskRow = ({ item }) => {
    const board = boardMap[item.boardId] || boards[0];
    const prioColor = PRIORITY_COLORS[item.priority] || null;
    const stripeColor = prioColor || board?.color || colors.primary;
    const subDone = (item.subtasks || []).filter((s) => s.completed).length;
    const subTotal = (item.subtasks || []).length;

    return (
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => navigation.navigate('TaskDetail', { taskId: item.id })}
        activeOpacity={0.85}
        style={[
          styles.taskRow,
          {
            backgroundColor: prioColor
              ? hexToRgba(prioColor, isDark ? 0.14 : 0.08)
              : colors.bgCard,
            borderColor: colors.borderColor,
            borderLeftColor: stripeColor,
            opacity: item.completed ? 0.6 : 1,
          },
        ]}
      >
        <TouchableOpacity
          accessibilityRole="checkbox"
          accessibilityState={{ checked: Boolean(item.completed) }}
          onPress={() => handleToggleDone(item)}
          style={[
            styles.checkbox,
            {
              borderColor: item.completed ? '#10B981' : (prioColor || colors.textSecondary),
              backgroundColor: item.completed ? '#10B981' : 'transparent',
            },
          ]}
        >
          {item.completed && <Text style={{ color: '#fff', fontSize: 12, fontWeight: '900' }}>✓</Text>}
        </TouchableOpacity>

        <View style={{ flex: 1 }}>
          <Text
            style={[
              styles.taskTitle,
              {
                color: colors.textPrimary,
                textDecorationLine: item.completed ? 'line-through' : 'none',
              },
            ]}
            numberOfLines={2}
          >
            {t(item.title)}
          </Text>
          <View style={styles.taskMetaRow}>
            {board && (
              <View style={[styles.boardBadge, { backgroundColor: hexToRgba(board.color, 0.18) }]}>
                <Text style={[styles.boardBadgeText, { color: board.color }]}>{t(board.name)}</Text>
              </View>
            )}
            <View style={[styles.durBadge, { backgroundColor: colors.surfaceContainer }]}>
              <Text style={[styles.durBadgeText, { color: colors.textPrimary }]}>
                ⏱ {formatDurationLabel(item.durationMinutes)}
              </Text>
            </View>
            {item.actualFocusMinutes > 0 && (
              <Text style={[styles.loggedText, { color: colors.textSecondary }]}>
                {t('Logged {{duration}}', { duration: formatDurationLabel(item.actualFocusMinutes) })}
              </Text>
            )}
            {subTotal > 0 && (
              <Text style={[styles.loggedText, { color: colors.textSecondary }]}>
                ☑ {subDone}/{subTotal}
              </Text>
            )}
          </View>
        </View>

        {!item.completed && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Start ${item.durationMinutes} minute timer for ${item.title}`}
            onPress={() => handleRunTaskTimer(item)}
            style={[styles.playBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={{ color: colors.onPrimary, fontSize: 12, fontWeight: '800' }}>▶</Text>
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    );
  };

  const listHeader = (
    <View>
      {/* Board Filter Chips — adaptive full-width row(s) */}
      <View style={[styles.boardChipsWrap, boards.length <= 3 && styles.boardChipsSingleRow]}>
        <TouchableOpacity
          onPress={() => dispatch(setActiveBoard('all'))}
          style={[
            styles.boardChip,
            {
              backgroundColor: activeBoardId === 'all' ? colors.primary : colors.bgCard,
              borderColor: activeBoardId === 'all' ? colors.primary : colors.borderColor,
            },
          ]}
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            style={{ color: activeBoardId === 'all' ? colors.onPrimary : colors.textPrimary, fontSize: 11, fontWeight: '700' }}
          >
            {t('All')} ({tasks.filter((tk) => !tk.completed).length})
          </Text>
        </TouchableOpacity>

        {boards.map((b) => {
          const active = activeBoardId === b.id;
          const count = tasks.filter((tk) => tk.boardId === b.id && !tk.completed).length;
          return (
            <TouchableOpacity
              key={b.id}
              onPress={() => dispatch(setActiveBoard(b.id))}
              style={[
                styles.boardChip,
                {
                  backgroundColor: active ? b.color : colors.bgCard,
                  borderColor: active ? b.color : colors.borderColor,
                },
              ]}
            >
              <View style={[styles.colorDotSmall, { backgroundColor: active ? '#fff' : b.color }]} />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={{ color: active ? '#fff' : colors.textPrimary, fontSize: 11, fontWeight: '700', flexShrink: 1 }}
              >
                {t(b.name)} ({count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Quick Inline Add with Task Length Picker */}
      <View style={[styles.quickAddCard, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
        <View style={styles.quickInputRow}>
          <TextInput
            accessibilityLabel={t('Add task...')}
            style={[styles.quickInput, { color: colors.textPrimary }]}
            placeholder={t('Add task...')}
            placeholderTextColor={colors.textSecondary}
            value={quickTitle}
            onChangeText={setQuickTitle}
            onSubmitEditing={handleQuickAdd}
            returnKeyType="done"
          />
          <TouchableOpacity
            accessibilityRole="button"
            onPress={handleQuickAdd}
            style={[styles.addConfirmBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={{ color: colors.onPrimary, fontSize: 16, fontWeight: '900' }}>+</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.durChipsRow}>
          {TASK_DURATION_PRESETS.map((mins) => {
            const selected = quickDuration === mins;
            return (
              <TouchableOpacity
                key={mins}
                onPress={() => setQuickDuration(mins)}
                style={[
                  styles.durChip,
                  {
                    backgroundColor: selected ? colors.primaryLight : colors.surfaceContainer,
                    borderColor: selected ? colors.primary : 'transparent',
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.72}
                  style={{ color: selected ? colors.primary : colors.textSecondary, fontSize: 11, fontWeight: '800' }}
                >
                  {formatDurationLabel(mins)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.bgMain }]} edges={['top']}>
      {/* Compact single-row pinned top bar */}
      <View style={styles.header}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={[styles.title, { color: colors.textPrimary }]}
        >
          {t('Task Board')}
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => setBoardModalOpen(true)}
          style={[styles.newBoardBtn, { backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}
        >
          <Text numberOfLines={1} style={{ color: colors.textPrimary, fontSize: 12, fontWeight: '800' }}>{t('+ Board')}</Text>
        </TouchableOpacity>
      </View>

      {/* Task List (with scrollable boards + quick add header) */}
      <FlatList
        data={filteredTasks.active}
        keyExtractor={(item) => item.id}
        renderItem={renderTaskRow}
        ListHeaderComponent={listHeader}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={[styles.emptyBox, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
            <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>{t('No active tasks')}</Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              {t('Add a task above with its estimated length and tap ▶ to run it as your focus timer.')}
            </Text>
          </View>
        }
        ListFooterComponent={
          filteredTasks.done.length > 0 ? (
            <View style={{ marginTop: 12 }}>
              <TouchableOpacity
                onPress={() => setShowCompleted((v) => !v)}
                style={styles.completedToggle}
              >
                <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '800' }}>
                  {showCompleted ? '▾' : '▸'} {t('Completed')} ({filteredTasks.done.length})
                </Text>
              </TouchableOpacity>
              {showCompleted && filteredTasks.done.map((doneItem) => (
                <View key={doneItem.id}>{renderTaskRow({ item: doneItem })}</View>
              ))}
            </View>
          ) : null
        }
      />

      {/* Create Board Modal */}
      <Modal visible={boardModalOpen} transparent animationType="fade" onRequestClose={() => setBoardModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalBox, { backgroundColor: colors.bgCard, borderColor: colors.borderColor }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>{t('Create Board')}</Text>
            <TextInput
              accessibilityLabel={t('Create Board')}
              style={[styles.modalInput, { color: colors.textPrimary, backgroundColor: colors.surfaceContainer, borderColor: colors.borderColor }]}
              placeholder={t('Board name (e.g. Deep Work, Side Project)')}
              placeholderTextColor={colors.textSecondary}
              value={newBoardName}
              onChangeText={setNewBoardName}
            />
            <View style={styles.colorRow}>
              {ROUTINE_COLORS.slice(0, 8).map((c) => (
                <TouchableOpacity
                  key={c.hex}
                  onPress={() => setNewBoardColor(c.hex)}
                  style={[
                    styles.colorSwatch,
                    {
                      backgroundColor: c.hex,
                      borderWidth: newBoardColor === c.hex ? 3 : 0,
                      borderColor: colors.textPrimary,
                    },
                  ]}
                />
              ))}
            </View>
            <View style={styles.modalBtns}>
              <TouchableOpacity onPress={() => setBoardModalOpen(false)} style={[styles.modalBtn, { backgroundColor: colors.surfaceContainer }]}>
                <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{t('Cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleCreateBoard} style={[styles.modalBtn, { backgroundColor: colors.primary }]}>
                <Text style={{ color: colors.onPrimary, fontWeight: '800' }}>{t('Create')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
  },
  title: { fontSize: 22, fontWeight: '800', flex: 1 },
  newBoardBtn: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    flexShrink: 0,
  },
  boardChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  boardChipsSingleRow: {
    flexWrap: 'nowrap',
  },
  boardChip: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
  },
  colorDotSmall: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 4,
    flexShrink: 0,
  },
  quickAddCard: {
    marginBottom: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
  },
  quickInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quickInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    paddingVertical: 6,
  },
  addConfirmBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  durChipsRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 8,
  },
  durChip: {
    flexGrow: 1,
    flexShrink: 1,
    paddingHorizontal: 5,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1,
    borderLeftWidth: 5,
    padding: 13,
    marginBottom: 10,
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  taskMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6,
  },
  boardBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  boardBadgeText: { fontSize: 10, fontWeight: '800' },
  durBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  durBadgeText: { fontSize: 11, fontWeight: '800' },
  loggedText: { fontSize: 11, fontWeight: '600' },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedToggle: {
    paddingVertical: 10,
  },
  emptyBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    marginTop: 12,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800' },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 6 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalBox: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 12 },
  modalInput: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginVertical: 14,
  },
  colorSwatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  modalBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
});
