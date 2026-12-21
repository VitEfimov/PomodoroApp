import AsyncStorage from '@react-native-async-storage/async-storage';
import { createSlice } from '@reduxjs/toolkit';

export const THEME_COLOR_PRESETS = [
  { name: 'Indigo', hex: '#4F46E5' },
  { name: 'Violet', hex: '#7C3AED' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Teal', hex: '#14B8A6' },
  { name: 'Sky Blue', hex: '#0284C7' },
  { name: 'Coral', hex: '#EF4444' },
  { name: 'Golden', hex: '#D4AF37' },
  { name: 'Brown', hex: '#8B5A2B' },
  { name: 'Orange', hex: '#F97316' },
  { name: 'Magenta', hex: '#DB2777' },
  { name: 'Lime', hex: '#65A30D' },
  { name: 'Monochrome', hex: '#52525B' },
];

export const SUPPORTED_LANGUAGE_CODES = [
  'en',
  'ru',
  'es',
  'zh',
  'ja',
  'hi',
  'fr',
  'de',
  'it',
  'ko',
];

const STORAGE_KEY = 'pomodoro_app_theme_v1';

const initialState = {
  sourceColor: '#4F46E5',
  themeMode: 'dark', // 'dark' | 'light' | 'contrast' | 'system'
  timeFormat: '12h', // '12h' | '24h'
  hapticsEnabled: true,
  language: 'en', // 'en' | 'ru' | 'es' | 'zh' | 'ja' | 'hi' | 'fr' | 'de' | 'it' | 'ko'
};

const persist = (state) => {
  try {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  } catch (e) {}
};

const themeSlice = createSlice({
  name: 'theme',
  initialState,
  reducers: {
    hydrateThemeState: (state, action) => {
      if (!action.payload || typeof action.payload !== 'object') return state;
      return { ...state, ...action.payload };
    },
    setSourceColor: (state, action) => {
      state.sourceColor = action.payload || '#4F46E5';
      persist(state);
    },
    setThemeMode: (state, action) => {
      state.themeMode = action.payload || 'dark';
      persist(state);
    },
    setTimeFormat: (state, action) => {
      state.timeFormat = action.payload === '24h' ? '24h' : '12h';
      persist(state);
    },
    setHapticsEnabled: (state, action) => {
      state.hapticsEnabled = Boolean(action.payload);
      persist(state);
    },
    setLanguage: (state, action) => {
      const code = typeof action.payload === 'string' ? action.payload.toLowerCase().split(/[-_]/)[0] : 'en';
      state.language = SUPPORTED_LANGUAGE_CODES.includes(code) ? code : 'en';
      persist(state);
    },
  },
});

export const THEME_STORAGE_KEY = STORAGE_KEY;
export const {
  hydrateThemeState,
  setSourceColor,
  setThemeMode,
  setTimeFormat,
  setHapticsEnabled,
  setLanguage,
} = themeSlice.actions;

export default themeSlice.reducer;
