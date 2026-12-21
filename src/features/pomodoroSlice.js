import AsyncStorage from '@react-native-async-storage/async-storage';
import { createSlice } from '@reduxjs/toolkit';

const STORAGE_KEY = 'pomodoro_app_timer_v1';

export const getTodayKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const POMODORO_PRESETS = [
  { id: 'classic', label: 'Classic 25/5', focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15, longBreakEvery: 4 },
  { id: 'deep', label: 'Deep 50/10', focusMinutes: 50, shortBreakMinutes: 10, longBreakMinutes: 20, longBreakEvery: 3 },
  { id: 'sprint', label: 'Sprint 15/3', focusMinutes: 15, shortBreakMinutes: 3, longBreakMinutes: 10, longBreakEvery: 4 },
  { id: 'ultra', label: 'Flow 90/20', focusMinutes: 90, shortBreakMinutes: 20, longBreakMinutes: 30, longBreakEvery: 2 },
];

const createDefaultState = () => ({
  mode: 'focus', // 'focus' | 'shortBreak' | 'longBreak'
  time: 25 * 60,
  currentDuration: 25 * 60,
  initialTime: 25 * 60,
  shortBreakDuration: 5 * 60,
  longBreakDuration: 15 * 60,
  longBreakEvery: 4,
  completedInCycle: 0,
  isActive: false,
  targetEndTime: null,

  // Industry-standard workflow settings
  autoStartBreaks: false,
  autoStartFocus: false,
  useTaskLengthAsTimer: true,
  keepScreenAwake: true,
  tickSoundEnabled: false,
  workSound: 'bell.mp3',
  breakSound: 'chime.wav',
  dailyFocusGoalMinutes: 120,
  isSettingsOpen: false,

  // Linked Task or Daily Routine Block context
  activeTaskId: null,
  activeTaskTitle: null,
  activeTaskDurationSec: null,
  activeRoutineBlockId: null,
  activeRoutineTitle: null,
  activeRoutineColor: null,

  // Session log & stats (last 200 completed focus/break sessions)
  history: [],
});

const persist = (state) => {
  try {
    const { isSettingsOpen, ...clean } = state;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(clean)).catch(() => {});
  } catch (e) {}
};

export const getModeDuration = (state, mode = state.mode) => {
  if (mode === 'shortBreak') return Math.max(60, state.shortBreakDuration || 300);
  if (mode === 'longBreak') return Math.max(60, state.longBreakDuration || 900);
  if (state.useTaskLengthAsTimer && state.activeTaskDurationSec && state.activeTaskDurationSec > 0) {
    return state.activeTaskDurationSec;
  }
  return Math.max(60, state.initialTime || 1500);
};

export const computeFocusStats = (history = [], nowDate = new Date()) => {
  const todayKey = getTodayKey(nowDate);
  const focusSessions = (history || []).filter((h) => h && h.mode === 'focus');

  let todayMinutes = 0;
  let todaySessions = 0;
  const byDate = {};

  for (const s of focusSessions) {
    const dk = s.dateKey || todayKey;
    byDate[dk] = (byDate[dk] || 0) + (Number(s.durationMinutes) || 0);
    if (dk === todayKey) {
      todayMinutes += Number(s.durationMinutes) || 0;
      todaySessions += 1;
    }
  }

  // Compute current daily streak (consecutive days ending today or yesterday)
  let streakDays = 0;
  const cursor = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate());
  if (!byDate[getTodayKey(cursor)]) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (byDate[getTodayKey(cursor)] > 0) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Last 7 days array (oldest -> today)
  const last7Days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - i);
    const key = getTodayKey(d);
    const label = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
    last7Days.push({ dateKey: key, label, minutes: byDate[key] || 0 });
  }

  return {
    todayMinutes,
    todaySessions,
    streakDays,
    totalFocusMinutes: focusSessions.reduce((acc, s) => acc + (Number(s.durationMinutes) || 0), 0),
    last7Days,
  };
};

const pomodoroSlice = createSlice({
  name: 'pomodoro',
  initialState: createDefaultState(),
  reducers: {
    hydratePomodoroState: (state, action) => {
      if (!action.payload || typeof action.payload !== 'object') return state;
      const next = { ...createDefaultState(), ...action.payload, isSettingsOpen: false };
      if (next.isActive && next.targetEndTime) {
        const remaining = Math.round((next.targetEndTime - Date.now()) / 1000);
        if (remaining > 0) {
          next.time = remaining;
        } else {
          // Expired while closed — gracefully settle into next mode
          next.isActive = false;
          next.targetEndTime = null;
          if (next.mode === 'focus') {
            const mins = Math.max(1, Math.round((next.currentDuration || next.initialTime) / 60));
            next.history = [
              {
                id: `sess_${Date.now()}`,
                dateKey: getTodayKey(),
                mode: 'focus',
                durationMinutes: mins,
                taskId: next.activeTaskId || null,
                taskTitle: next.activeTaskTitle || null,
                routineBlockId: next.activeRoutineBlockId || null,
                completedAt: new Date().toISOString(),
              },
              ...(next.history || []),
            ].slice(0, 200);
            next.completedInCycle = (next.completedInCycle || 0) + 1;
            const hitLongBreak = next.completedInCycle >= (next.longBreakEvery || 4);
            next.mode = hitLongBreak ? 'longBreak' : 'shortBreak';
            if (hitLongBreak) next.completedInCycle = 0;
          } else {
            next.mode = 'focus';
          }
          next.currentDuration = getModeDuration(next, next.mode);
          next.time = next.currentDuration;
        }
      } else {
        next.isActive = false;
        next.targetEndTime = null;
        if (!next.time || next.time <= 0) {
          next.currentDuration = getModeDuration(next, next.mode);
          next.time = next.currentDuration;
        }
      }
      persist(next);
      return next;
    },

    startTimer: (state, action) => {
      const payload = action.payload || {};
      if (typeof payload.time === 'number' && payload.time > 0) {
        state.time = payload.time;
      } else if (!state.time || state.time <= 0) {
        state.currentDuration = getModeDuration(state, state.mode);
        state.time = state.currentDuration;
      }
      state.isActive = true;
      state.targetEndTime = payload.targetEndTime || (Date.now() + state.time * 1000);
      persist(state);
    },

    pauseTimer: (state) => {
      if (state.isActive && state.targetEndTime) {
        state.time = Math.max(0, Math.round((state.targetEndTime - Date.now()) / 1000));
      }
      state.isActive = false;
      state.targetEndTime = null;
      persist(state);
    },

    resetTimer: (state) => {
      state.isActive = false;
      state.targetEndTime = null;
      state.currentDuration = getModeDuration(state, state.mode);
      state.time = state.currentDuration;
      persist(state);
    },

    tickTimer: (state, action) => {
      const remaining = typeof action.payload === 'number' ? action.payload : action.payload?.time;
      if (typeof remaining === 'number') {
        state.time = Math.max(0, remaining);
      }
    },

    addExtraMinutes: (state, action) => {
      const addSec = Math.max(60, (Number(action.payload) || 5) * 60);
      state.time = Math.max(0, (state.time || 0) + addSec);
      state.currentDuration = Math.max(state.currentDuration || 0, state.time);
      if (state.isActive && state.targetEndTime) {
        state.targetEndTime += addSec * 1000;
      }
      persist(state);
    },

    switchMode: (state, action) => {
      const targetMode = action.payload;
      if (!['focus', 'shortBreak', 'longBreak'].includes(targetMode)) return;
      state.isActive = false;
      state.targetEndTime = null;
      state.mode = targetMode;
      state.currentDuration = getModeDuration(state, targetMode);
      state.time = state.currentDuration;
      persist(state);
    },

    /**
     * Load a task into the Pomodoro timer.
     * When `useTaskLength` is true (or state.useTaskLengthAsTimer is true),
     * uses the task's configured duration length directly as the execution timer.
     */
    startTaskExecutionTimer: (state, action) => {
      const { taskId, taskTitle, durationMinutes, autoStart = false, useTaskLength } = action.payload || {};
      const shouldUseTaskLength = useTaskLength !== undefined ? Boolean(useTaskLength) : Boolean(state.useTaskLengthAsTimer);
      const customSec = durationMinutes && durationMinutes > 0 ? Math.round(durationMinutes * 60) : null;

      state.mode = 'focus';
      state.activeTaskId = taskId || null;
      state.activeTaskTitle = taskTitle || null;
      state.activeTaskDurationSec = shouldUseTaskLength && customSec ? customSec : null;
      state.activeRoutineBlockId = null;
      state.activeRoutineTitle = null;
      state.activeRoutineColor = null;

      const resolvedSec = (shouldUseTaskLength && customSec) ? customSec : (state.initialTime || 1500);
      state.currentDuration = resolvedSec;
      state.time = resolvedSec;
      state.isActive = Boolean(autoStart);
      state.targetEndTime = autoStart ? Date.now() + resolvedSec * 1000 : null;
      persist(state);
    },

    /**
     * Load a Daily Routine time block into the timer (e.g. Morning Brief 90m, Break 15m).
     */
    startRoutineBlockTimer: (state, action) => {
      const { blockId, title, color, durationMinutes, isBreak = false, autoStart = false } = action.payload || {};
      const resolvedSec = Math.max(60, Math.round((Number(durationMinutes) || 25) * 60));

      state.mode = isBreak ? 'shortBreak' : 'focus';
      state.activeRoutineBlockId = blockId || null;
      state.activeRoutineTitle = title || null;
      state.activeRoutineColor = color || null;
      state.activeTaskId = null;
      state.activeTaskTitle = null;
      state.activeTaskDurationSec = isBreak ? null : resolvedSec;

      state.currentDuration = resolvedSec;
      state.time = resolvedSec;
      state.isActive = Boolean(autoStart);
      state.targetEndTime = autoStart ? Date.now() + resolvedSec * 1000 : null;
      persist(state);
    },

    clearActiveContext: (state) => {
      state.activeTaskId = null;
      state.activeTaskTitle = null;
      state.activeTaskDurationSec = null;
      state.activeRoutineBlockId = null;
      state.activeRoutineTitle = null;
      state.activeRoutineColor = null;
      if (!state.isActive) {
        state.currentDuration = getModeDuration(state, state.mode);
        state.time = state.currentDuration;
      }
      persist(state);
    },

    completeCurrentSession: (state, action) => {
      const { skipped = false } = action.payload || {};
      const finishedMode = state.mode;
      const finishedDurationMin = Math.max(1, Math.round((state.currentDuration || state.initialTime || 1500) / 60));

      if (!skipped && finishedMode === 'focus') {
        state.history = [
          {
            id: `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            dateKey: getTodayKey(),
            mode: 'focus',
            durationMinutes: finishedDurationMin,
            taskId: state.activeTaskId || null,
            taskTitle: state.activeTaskTitle || null,
            routineBlockId: state.activeRoutineBlockId || null,
            completedAt: new Date().toISOString(),
          },
          ...(state.history || []),
        ].slice(0, 200);
        state.completedInCycle = (state.completedInCycle || 0) + 1;
      }

      let nextMode = 'focus';
      if (finishedMode === 'focus') {
        const cycleTarget = Math.max(1, state.longBreakEvery || 4);
        if (!skipped && state.completedInCycle >= cycleTarget) {
          nextMode = 'longBreak';
          state.completedInCycle = 0;
        } else {
          nextMode = 'shortBreak';
        }
      } else {
        nextMode = 'focus';
      }

      state.mode = nextMode;
      state.currentDuration = getModeDuration(state, nextMode);
      state.time = state.currentDuration;

      const shouldAutoStart = !skipped && (
        (nextMode === 'focus' && state.autoStartFocus) ||
        (nextMode !== 'focus' && state.autoStartBreaks)
      );
      state.isActive = shouldAutoStart;
      state.targetEndTime = shouldAutoStart ? Date.now() + state.time * 1000 : null;
      persist(state);
    },

    togglePomodoroSettings: (state, action) => {
      state.isSettingsOpen = Boolean(action.payload);
    },

    updatePomodoroSettings: (state, action) => {
      const p = action.payload || {};
      if (typeof p.workTime === 'number' && p.workTime >= 60) state.initialTime = p.workTime;
      if (typeof p.shortBreakDuration === 'number' && p.shortBreakDuration >= 60) state.shortBreakDuration = p.shortBreakDuration;
      if (typeof p.breakTime === 'number' && p.breakTime >= 60) state.shortBreakDuration = p.breakTime;
      if (typeof p.longBreakDuration === 'number' && p.longBreakDuration >= 60) state.longBreakDuration = p.longBreakDuration;
      if (typeof p.longBreakEvery === 'number' && p.longBreakEvery >= 1) state.longBreakEvery = Math.min(10, Math.round(p.longBreakEvery));
      if (typeof p.autoStartBreaks === 'boolean') state.autoStartBreaks = p.autoStartBreaks;
      if (typeof p.autoStartFocus === 'boolean') state.autoStartFocus = p.autoStartFocus;
      if (typeof p.useTaskLengthAsTimer === 'boolean') state.useTaskLengthAsTimer = p.useTaskLengthAsTimer;
      if (typeof p.keepScreenAwake === 'boolean') state.keepScreenAwake = p.keepScreenAwake;
      if (typeof p.tickSoundEnabled === 'boolean') state.tickSoundEnabled = p.tickSoundEnabled;
      if (typeof p.workSound === 'string') state.workSound = p.workSound;
      if (typeof p.breakSound === 'string') state.breakSound = p.breakSound;
      if (typeof p.dailyFocusGoalMinutes === 'number' && p.dailyFocusGoalMinutes >= 15) {
        state.dailyFocusGoalMinutes = Math.min(720, Math.round(p.dailyFocusGoalMinutes));
      }

      if (!state.isActive) {
        state.currentDuration = getModeDuration(state, state.mode);
        state.time = state.currentDuration;
      }
      persist(state);
    },

    applyPomodoroPreset: (state, action) => {
      const preset = POMODORO_PRESETS.find((pr) => pr.id === action.payload);
      if (!preset) return;
      state.initialTime = preset.focusMinutes * 60;
      state.shortBreakDuration = preset.shortBreakMinutes * 60;
      state.longBreakDuration = preset.longBreakMinutes * 60;
      state.longBreakEvery = preset.longBreakEvery;
      state.activeTaskDurationSec = null;
      state.isActive = false;
      state.targetEndTime = null;
      state.mode = 'focus';
      state.currentDuration = state.initialTime;
      state.time = state.initialTime;
      persist(state);
    },
  },
});

export const POMODORO_STORAGE_KEY = STORAGE_KEY;
export const {
  hydratePomodoroState,
  startTimer,
  pauseTimer,
  resetTimer,
  tickTimer,
  addExtraMinutes,
  switchMode,
  startTaskExecutionTimer,
  startRoutineBlockTimer,
  clearActiveContext,
  completeCurrentSession,
  togglePomodoroSettings,
  updatePomodoroSettings,
  applyPomodoroPreset,
} = pomodoroSlice.actions;

export default pomodoroSlice.reducer;
