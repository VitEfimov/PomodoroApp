import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider, useDispatch } from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import './src/i18n';
import i18n from './src/i18n';
import { store } from './src/app/store';
import { ThemeProvider, useTheme } from './src/styles/ThemeContext';
import { ToastProvider } from './src/components/ToastContext';
import { PomodoroGlobalWatcher } from './src/utils/pomodoroManager';
import { initializeNotifications, syncRoutineBlockNotifications } from './src/utils/notifications';
import { hydratePomodoroState, POMODORO_STORAGE_KEY } from './src/features/pomodoroSlice';
import { hydrateRoutineState, ROUTINE_STORAGE_KEY } from './src/features/routineSlice';
import { hydrateTaskState, TASK_STORAGE_KEY } from './src/features/taskSlice';
import { hydrateThemeState, setLanguage, THEME_STORAGE_KEY } from './src/features/themeSlice';
import AppNavigator from './src/navigation/AppNavigator';

function BootstrapApp() {
  const dispatch = useDispatch();
  const { isDark } = useTheme();

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const pairs = await AsyncStorage.multiGet([
          THEME_STORAGE_KEY,
          POMODORO_STORAGE_KEY,
          ROUTINE_STORAGE_KEY,
          TASK_STORAGE_KEY,
        ]);
        if (!mounted) return;
        const map = Object.fromEntries(pairs);

        if (map[THEME_STORAGE_KEY]) {
          const parsedTheme = JSON.parse(map[THEME_STORAGE_KEY]);
          dispatch(hydrateThemeState(parsedTheme));
          if (parsedTheme?.language) {
            i18n.changeLanguage(parsedTheme.language).catch(() => {});
          }
        } else if (i18n.language && i18n.language !== 'en') {
          dispatch(setLanguage(i18n.language));
        }
        if (map[POMODORO_STORAGE_KEY]) {
          dispatch(hydratePomodoroState(JSON.parse(map[POMODORO_STORAGE_KEY])));
        }
        if (map[ROUTINE_STORAGE_KEY]) {
          const parsedRoutine = JSON.parse(map[ROUTINE_STORAGE_KEY]);
          dispatch(hydrateRoutineState(parsedRoutine));
          syncRoutineBlockNotifications(parsedRoutine.blocks, parsedRoutine.alertsEnabled !== false).catch(() => {});
        }
        if (map[TASK_STORAGE_KEY]) {
          dispatch(hydrateTaskState(JSON.parse(map[TASK_STORAGE_KEY])));
        }
      } catch (e) {}

      await initializeNotifications();
    })();
    return () => { mounted = false; };
  }, [dispatch]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <PomodoroGlobalWatcher />
      <AppNavigator />
    </>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <Provider store={store}>
          <ThemeProvider>
            <ToastProvider>
              <BootstrapApp />
            </ToastProvider>
          </ThemeProvider>
        </Provider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
