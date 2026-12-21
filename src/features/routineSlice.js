import AsyncStorage from '@react-native-async-storage/async-storage';
import { createSlice } from '@reduxjs/toolkit';
import { ROUTINE_TEMPLATES, sortRoutineBlocks } from '../utils/routineHelpers';

const STORAGE_KEY = 'pomodoro_app_routine_v1';

const createInitialState = () => ({
  activeTemplateId: 'standard',
  alertsEnabled: true,
  blocks: sortRoutineBlocks(ROUTINE_TEMPLATES.standard.blocks.map((b) => ({ ...b }))),
});

const persist = (state) => {
  try {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  } catch (e) {}
};

const routineSlice = createSlice({
  name: 'routine',
  initialState: createInitialState(),
  reducers: {
    hydrateRoutineState: (state, action) => {
      if (!action.payload || typeof action.payload !== 'object') return state;
      const blocks = Array.isArray(action.payload.blocks) && action.payload.blocks.length > 0
        ? sortRoutineBlocks(action.payload.blocks)
        : state.blocks;
      return {
        ...state,
        ...action.payload,
        blocks,
      };
    },

    addRoutineBlock: (state, action) => {
      const b = action.payload || {};
      const newBlock = {
        id: b.id || `rt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: (b.title || 'Routine Block').trim(),
        startTime: b.startTime || '09:00',
        endTime: b.endTime || '10:00',
        color: b.color || '#4F46E5',
        type: b.type || 'focus',
        days: Array.isArray(b.days) ? b.days : [],
        linkedBoardId: b.linkedBoardId || null,
        notes: b.notes || '',
        notifyAtStart: b.notifyAtStart !== false,
      };
      state.blocks = sortRoutineBlocks([...state.blocks, newBlock]);
      state.activeTemplateId = 'custom';
      persist(state);
    },

    updateRoutineBlock: (state, action) => {
      const updated = action.payload || {};
      if (!updated.id) return;
      state.blocks = sortRoutineBlocks(
        state.blocks.map((b) => (b.id === updated.id ? { ...b, ...updated } : b))
      );
      state.activeTemplateId = 'custom';
      persist(state);
    },

    deleteRoutineBlock: (state, action) => {
      const id = action.payload;
      state.blocks = state.blocks.filter((b) => b.id !== id);
      state.activeTemplateId = 'custom';
      persist(state);
    },

    duplicateRoutineBlock: (state, action) => {
      const source = state.blocks.find((b) => b.id === action.payload);
      if (!source) return;
      const copy = {
        ...source,
        id: `rt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: `${source.title} (Copy)`,
      };
      state.blocks = sortRoutineBlocks([...state.blocks, copy]);
      state.activeTemplateId = 'custom';
      persist(state);
    },

    applyRoutineTemplate: (state, action) => {
      const tpl = ROUTINE_TEMPLATES[action.payload];
      if (!tpl) return;
      state.activeTemplateId = tpl.id;
      state.blocks = sortRoutineBlocks(tpl.blocks.map((b) => ({ ...b })));
      persist(state);
    },

    setRoutineAlertsEnabled: (state, action) => {
      state.alertsEnabled = Boolean(action.payload);
      persist(state);
    },
  },
});

export const ROUTINE_STORAGE_KEY = STORAGE_KEY;
export const {
  hydrateRoutineState,
  addRoutineBlock,
  updateRoutineBlock,
  deleteRoutineBlock,
  duplicateRoutineBlock,
  applyRoutineTemplate,
  setRoutineAlertsEnabled,
} = routineSlice.actions;

export default routineSlice.reducer;
