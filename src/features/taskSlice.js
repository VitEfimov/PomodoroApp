import AsyncStorage from '@react-native-async-storage/async-storage';
import { createSlice } from '@reduxjs/toolkit';

const STORAGE_KEY = 'pomodoro_app_tasks_v1';

export const TASK_DURATION_PRESETS = [15, 25, 30, 45, 60, 90, 120];

export const DEFAULT_BOARDS = [
  { id: 'work', name: 'Work', color: '#4F46E5' },
  { id: 'personal', name: 'Personal', color: '#10B981' },
  { id: 'study', name: 'Study', color: '#D4AF37' },
];

const createStarterTasks = () => [
  {
    id: 'task_1',
    title: 'Prepare Morning Brief notes',
    boardId: 'work',
    durationMinutes: 25,
    actualFocusMinutes: 0,
    pomodorosCompleted: 0,
    priority: 'high',
    notes: 'Outline top 3 deliverables and blockers before standup.',
    linkedRoutineId: 'rt_morning_brief',
    subtasks: [
      { id: 'sub_1', title: 'Review open pull requests', completed: false },
      { id: 'sub_2', title: 'Check calendar deadlines', completed: false },
    ],
    completed: false,
    completedAt: null,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'task_2',
    title: 'Complete core feature implementation',
    boardId: 'work',
    durationMinutes: 45,
    actualFocusMinutes: 0,
    pomodorosCompleted: 0,
    priority: 'high',
    notes: 'Use 45-minute task execution timer for uninterrupted coding.',
    linkedRoutineId: 'rt_work_tasks',
    subtasks: [],
    completed: false,
    completedAt: null,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'task_3',
    title: 'Reply to client messages & emails',
    boardId: 'work',
    durationMinutes: 15,
    actualFocusMinutes: 0,
    pomodorosCompleted: 0,
    priority: 'medium',
    notes: 'Batch all inbox responses in one focused 15m sprint.',
    linkedRoutineId: 'rt_wrap_up',
    subtasks: [],
    completed: false,
    completedAt: null,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'task_4',
    title: 'Read 20 pages of technical book',
    boardId: 'study',
    durationMinutes: 30,
    actualFocusMinutes: 0,
    pomodorosCompleted: 0,
    priority: 'low',
    notes: 'Take concise summary notes in the last 5 minutes.',
    linkedRoutineId: null,
    subtasks: [],
    completed: false,
    completedAt: null,
    createdAt: new Date().toISOString(),
  },
];

const createInitialState = () => ({
  boards: DEFAULT_BOARDS.map((b) => ({ ...b })),
  activeBoardId: 'all',
  tasks: createStarterTasks(),
});

const persist = (state) => {
  try {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  } catch (e) {}
};

const taskSlice = createSlice({
  name: 'tasks',
  initialState: createInitialState(),
  reducers: {
    hydrateTaskState: (state, action) => {
      if (!action.payload || typeof action.payload !== 'object') return state;
      return {
        boards: Array.isArray(action.payload.boards) && action.payload.boards.length > 0
          ? action.payload.boards
          : state.boards,
        activeBoardId: action.payload.activeBoardId || 'all',
        tasks: Array.isArray(action.payload.tasks) ? action.payload.tasks : state.tasks,
      };
    },

    setActiveBoard: (state, action) => {
      state.activeBoardId = action.payload || 'all';
      persist(state);
    },

    addBoard: (state, action) => {
      const { name, color } = action.payload || {};
      if (!name || !name.trim()) return;
      const newBoard = {
        id: `board_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        name: name.trim(),
        color: color || '#4F46E5',
      };
      state.boards.push(newBoard);
      state.activeBoardId = newBoard.id;
      persist(state);
    },

    deleteBoard: (state, action) => {
      const boardId = action.payload;
      if (state.boards.length <= 1) return;
      state.boards = state.boards.filter((b) => b.id !== boardId);
      const fallbackId = state.boards[0].id;
      state.tasks = state.tasks.map((t) => (t.boardId === boardId ? { ...t, boardId: fallbackId } : t));
      if (state.activeBoardId === boardId) state.activeBoardId = 'all';
      persist(state);
    },

    addTask: (state, action) => {
      const p = action.payload || {};
      if (!p.title || !p.title.trim()) return;
      const fallbackBoard = state.activeBoardId !== 'all'
        ? state.activeBoardId
        : (state.boards[0]?.id || 'work');
      const task = {
        id: p.id || `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: p.title.trim(),
        boardId: p.boardId || fallbackBoard,
        durationMinutes: Math.max(1, Math.min(480, Math.round(Number(p.durationMinutes) || 25))),
        actualFocusMinutes: 0,
        pomodorosCompleted: 0,
        priority: p.priority || 'none',
        notes: p.notes || '',
        linkedRoutineId: p.linkedRoutineId || null,
        subtasks: Array.isArray(p.subtasks) ? p.subtasks : [],
        completed: false,
        completedAt: null,
        createdAt: new Date().toISOString(),
      };
      state.tasks.unshift(task);
      persist(state);
    },

    updateTask: (state, action) => {
      const p = action.payload || {};
      if (!p.id) return;
      const idx = state.tasks.findIndex((t) => t.id === p.id);
      if (idx === -1) return;
      const next = { ...state.tasks[idx], ...p };
      if (p.durationMinutes !== undefined) {
        next.durationMinutes = Math.max(1, Math.min(480, Math.round(Number(p.durationMinutes) || 25)));
      }
      state.tasks[idx] = next;
      persist(state);
    },

    deleteTask: (state, action) => {
      state.tasks = state.tasks.filter((t) => t.id !== action.payload);
      persist(state);
    },

    restoreTask: (state, action) => {
      const task = action.payload;
      if (!task || !task.id) return;
      if (!state.tasks.some((t) => t.id === task.id)) {
        state.tasks.unshift(task);
        persist(state);
      }
    },

    toggleTaskComplete: (state, action) => {
      const task = state.tasks.find((t) => t.id === action.payload);
      if (!task) return;
      task.completed = !task.completed;
      task.completedAt = task.completed ? new Date().toISOString() : null;
      persist(state);
    },

    recordTaskFocusTime: (state, action) => {
      const { taskId, minutes = 25, incrementPomodoro = true } = action.payload || {};
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      task.actualFocusMinutes = (task.actualFocusMinutes || 0) + Math.max(1, Math.round(minutes));
      if (incrementPomodoro) {
        task.pomodorosCompleted = (task.pomodorosCompleted || 0) + 1;
      }
      persist(state);
    },

    addSubtask: (state, action) => {
      const { taskId, title } = action.payload || {};
      if (!title || !title.trim()) return;
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      if (!Array.isArray(task.subtasks)) task.subtasks = [];
      task.subtasks.push({
        id: `sub_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        title: title.trim(),
        completed: false,
      });
      persist(state);
    },

    toggleSubtask: (state, action) => {
      const { taskId, subtaskId } = action.payload || {};
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || !Array.isArray(task.subtasks)) return;
      const sub = task.subtasks.find((s) => s.id === subtaskId);
      if (sub) {
        sub.completed = !sub.completed;
        persist(state);
      }
    },

    deleteSubtask: (state, action) => {
      const { taskId, subtaskId } = action.payload || {};
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || !Array.isArray(task.subtasks)) return;
      task.subtasks = task.subtasks.filter((s) => s.id !== subtaskId);
      persist(state);
    },
  },
});

export const TASK_STORAGE_KEY = STORAGE_KEY;
export const {
  hydrateTaskState,
  setActiveBoard,
  addBoard,
  deleteBoard,
  addTask,
  updateTask,
  deleteTask,
  restoreTask,
  toggleTaskComplete,
  recordTaskFocusTime,
  addSubtask,
  toggleSubtask,
  deleteSubtask,
} = taskSlice.actions;

export default taskSlice.reducer;
