import { Platform } from 'react-native';
import {
  syncWidgetData,
  getPendingWidgetActions,
  clearPendingWidgetActions,
  requestPinWidget,
} from '../../modules/expo-pomodoro-widget';
import { computeFocusStats } from '../features/pomodoroSlice';
import {
  formatTimeDisplay,
  getActiveAndNextRoutineBlock,
  getBlockDurationMinutes,
} from './routineHelpers';

export function buildPomodoroWidgetSnapshot(state, nowDate = new Date()) {
  const pomo = state?.pomodoroReducer || {};
  const routine = state?.routineReducer || {};
  const tasksState = state?.taskReducer || {};
  const theme = state?.themeReducer || {};

  const stats = computeFocusStats(pomo.history || [], nowDate);
  const { activeBlock, activeRemainingMinutes, nextBlock } = getActiveAndNextRoutineBlock(
    routine.blocks || [],
    nowDate
  );

  const openTasks = (tasksState.tasks || []).filter((t) => t && !t.completed);
  const activeTask = pomo.activeTaskId
    ? openTasks.find((t) => t.id === pomo.activeTaskId) || openTasks[0] || null
    : openTasks[0] || null;

  const timeFormat = theme.timeFormat || '12h';
  const isDark = theme.themeMode !== 'light';

  return {
    updatedAt: nowDate.getTime(),
    isDark,
    accentColor: theme.sourceColor || '#4F46E5',
    timer: {
      mode: pomo.mode || 'focus',
      isActive: Boolean(pomo.isActive),
      remainingSec: typeof pomo.time === 'number' ? pomo.time : 1500,
      totalSec: typeof pomo.currentDuration === 'number' ? pomo.currentDuration : 1500,
      targetEndTime: pomo.targetEndTime || 0,
      activeLabel: pomo.activeTaskTitle || pomo.activeRoutineTitle || null,
      workSound: pomo.workSound || 'bell.mp3',
      breakSound: pomo.breakSound || 'chime.wav',
    },
    routine: activeBlock
      ? {
          status: 'active',
          id: activeBlock.id,
          title: activeBlock.title,
          color: activeBlock.color || '#4F46E5',
          timeRange: `${formatTimeDisplay(activeBlock.startTime, timeFormat)} – ${formatTimeDisplay(activeBlock.endTime, timeFormat)}`,
          remainingMinutes: activeRemainingMinutes,
          durationMinutes: getBlockDurationMinutes(activeBlock),
        }
      : nextBlock
      ? {
          status: 'next',
          id: nextBlock.id,
          title: nextBlock.title,
          color: nextBlock.color || '#4F46E5',
          timeRange: `${formatTimeDisplay(nextBlock.startTime, timeFormat)} – ${formatTimeDisplay(nextBlock.endTime, timeFormat)}`,
          remainingMinutes: getBlockDurationMinutes(nextBlock),
          durationMinutes: getBlockDurationMinutes(nextBlock),
        }
      : null,
    nextTask: activeTask
      ? {
          id: activeTask.id,
          title: activeTask.title,
          durationMinutes: activeTask.durationMinutes || 25,
          priority: activeTask.priority || 'none',
        }
      : null,
    stats: {
      todayMinutes: stats.todayMinutes,
      todaySessions: stats.todaySessions,
      dailyGoalMinutes: pomo.dailyFocusGoalMinutes || 120,
      streakDays: stats.streakDays,
    },
  };
}

export function pushWidgetSnapshot(state, nowDate = new Date()) {
  if (Platform.OS !== 'android') return false;
  try {
    const snapshot = buildPomodoroWidgetSnapshot(state, nowDate);
    return syncWidgetData(JSON.stringify(snapshot));
  } catch (e) {
    return false;
  }
}

export function consumeWidgetPendingActions(callbacks = {}) {
  if (Platform.OS !== 'android') return 0;
  try {
    const actions = getPendingWidgetActions();
    if (!Array.isArray(actions) || actions.length === 0) return 0;
    clearPendingWidgetActions();

    let processed = 0;
    for (const act of actions) {
      if (!act || !act.type) continue;
      if (act.type === 'TOGGLE_TIMER' && typeof callbacks.onToggleTimer === 'function') {
        callbacks.onToggleTimer();
        processed += 1;
      } else if (act.type === 'RESET_TIMER' && typeof callbacks.onResetTimer === 'function') {
        callbacks.onResetTimer();
        processed += 1;
      } else if (act.type === 'START_NEXT_TASK' && typeof callbacks.onStartTask === 'function') {
        callbacks.onStartTask(act.taskId);
        processed += 1;
      }
    }
    return processed;
  } catch (e) {
    return 0;
  }
}

export async function pinPomodoroHomeWidget() {
  if (Platform.OS !== 'android') return false;
  try {
    return await requestPinWidget();
  } catch (e) {
    return false;
  }
}
