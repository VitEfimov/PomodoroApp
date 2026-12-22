import React, { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import {
  startTimer,
  pauseTimer,
  resetTimer,
  tickTimer,
  completeCurrentSession,
  startTaskExecutionTimer,
} from '../features/pomodoroSlice';
import { recordTaskFocusTime } from '../features/taskSlice';
import {
  schedulePomodoroEndAlert,
  cancelPomodoroEndAlert,
  scheduleImmediateNotification,
} from './notifications';
import { pushWidgetSnapshot, consumeWidgetPendingActions } from './widgetSync';
import { playNativeAlertSound } from '../../modules/expo-pomodoro-widget';

export const SOUND_OPTIONS = [
  { label: 'Bell', value: 'bell.mp3' },
  { label: 'Bell Soft', value: 'bell01.mp3' },
  { label: 'Chime', value: 'chime.wav' },
  { label: 'Keys', value: 'keys.mp3' },
  { label: 'Zen Koto', value: 'koto_notification.mp3' },
  { label: 'Light Ping', value: 'light_ping.mp3' },
  { label: 'Low Piano', value: 'low_piano.mp3' },
  { label: 'Marimba', value: 'marinba.mp3' },
  { label: 'Notification', value: 'notification.wav' },
  { label: 'Bass Alarm', value: 'bass_alarm.mp3' },
  { label: 'Classic Alarm', value: 'alarm_02.mp3' },
  { label: 'Tick', value: 'tucktuck.mp3' },
  { label: 'Xylo', value: 'xylo.mp3' },
  { label: 'Default', value: 'default' },
  { label: 'Silent', value: 'none' },
];

export const SOUND_MAP = {
  'bell.mp3': require('../../assets/audio/bell.mp3'),
  'bell01.mp3': require('../../assets/audio/bell01.mp3'),
  'chime.wav': require('../../assets/audio/chime.wav'),
  'keys.mp3': require('../../assets/audio/keys.mp3'),
  'koto_notification.mp3': require('../../assets/audio/koto_notification.mp3'),
  'light_ping.mp3': require('../../assets/audio/light_ping.mp3'),
  'low_piano.mp3': require('../../assets/audio/low_piano.mp3'),
  'marinba.mp3': require('../../assets/audio/marinba.mp3'),
  'notification.wav': require('../../assets/audio/notification.wav'),
  'bass_alarm.mp3': require('../../assets/audio/bass_alarm.mp3'),
  'alarm_02.mp3': require('../../assets/audio/alarm_02.mp3'),
  'tucktuck.mp3': require('../../assets/audio/tucktuck.mp3'),
  'xylo.mp3': require('../../assets/audio/xylo.mp3'),
};

let audioModeInitialized = false;
let activePreviewSound = null;

async function ensureAudioMode() {
  if (audioModeInitialized || Platform.OS === 'web') return;
  try {
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: true,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
    audioModeInitialized = true;
  } catch (e) {}
}

export async function playSoundFile(soundKey, { isPreview = true } = {}) {
  if (!soundKey || soundKey === 'none') return;

  // On Android, route via native PomodoroAudioManager so alerts play cleanly over
  // Android Auto car speakers (USAGE_ASSISTANCE_NAVIGATION_GUIDANCE) when connected
  // to a car, and reliably duck background media on phone speakers.
  if (Platform.OS === 'android') {
    const playedNative = await playNativeAlertSound(soundKey, isPreview);
    if (playedNative) return;
  }

  try {
    await ensureAudioMode();
    if (activePreviewSound) {
      try {
        await activePreviewSound.stopAsync();
        await activePreviewSound.unloadAsync();
      } catch (e) {}
      activePreviewSound = null;
    }
    const mod = soundKey === 'default' ? SOUND_MAP['notification.wav'] : SOUND_MAP[soundKey];
    if (!mod) return;
    const { sound } = await Audio.Sound.createAsync(mod, { shouldPlay: true, volume: 1.0 });
    activePreviewSound = sound;
    sound.setOnPlaybackStatusUpdate((status) => {
      if (status?.didJustFinish) {
        sound.unloadAsync().catch(() => {});
        if (activePreviewSound === sound) activePreviewSound = null;
      }
    });
  } catch (e) {}
}

export async function triggerHaptic(type = 'light', enabled = true) {
  if (!enabled || Platform.OS === 'web') return;
  try {
    if (type === 'success') {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else if (type === 'medium') {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  } catch (e) {}
}

export async function startPomodoroSession(dispatch, pomodoro, hapticsEnabled = true) {
  if (!pomodoro) return;
  const timeInSec = typeof pomodoro.time === 'number' && pomodoro.time > 0
    ? pomodoro.time
    : (pomodoro.currentDuration || pomodoro.initialTime || 1500);
  const endTime = Date.now() + timeInSec * 1000;

  dispatch(startTimer({ targetEndTime: endTime, time: timeInSec }));
  triggerHaptic('medium', hapticsEnabled);

  const isBreak = pomodoro.mode !== 'focus';
  const soundKey = isBreak ? (pomodoro.breakSound || 'chime.wav') : (pomodoro.workSound || 'bell.mp3');
  const title = isBreak
    ? 'Break time is over!'
    : (pomodoro.activeTaskTitle ? `Finished: ${pomodoro.activeTaskTitle}` : 'Focus session complete!');
  const body = isBreak
    ? 'Ready for your next focus session.'
    : 'Great job! Take a well-earned break.';

  await schedulePomodoroEndAlert(title, body, endTime, soundKey, isBreak);
}

export async function pausePomodoroSession(dispatch, hapticsEnabled = true) {
  await cancelPomodoroEndAlert();
  dispatch(pauseTimer());
  triggerHaptic('light', hapticsEnabled);
}

export async function resetPomodoroSession(dispatch, hapticsEnabled = true) {
  await cancelPomodoroEndAlert();
  dispatch(resetTimer());
  triggerHaptic('light', hapticsEnabled);
}

export async function handlePomodoroPeriodEnd(dispatch, pomodoro, hapticsEnabled = true) {
  if (!pomodoro) return;
  const wasFocus = pomodoro.mode === 'focus';
  const finishedMinutes = Math.max(1, Math.round((pomodoro.currentDuration || pomodoro.initialTime || 1500) / 60));

  if (wasFocus && pomodoro.activeTaskId) {
    dispatch(recordTaskFocusTime({
      taskId: pomodoro.activeTaskId,
      minutes: finishedMinutes,
      incrementPomodoro: true,
    }));
  }

  dispatch(completeCurrentSession({ skipped: false }));
  await cancelPomodoroEndAlert();
  triggerHaptic('success', hapticsEnabled);

  const soundKey = wasFocus ? (pomodoro.workSound || 'bell.mp3') : (pomodoro.breakSound || 'chime.wav');
  const title = wasFocus
    ? (pomodoro.activeTaskTitle ? `Completed timer: ${pomodoro.activeTaskTitle}` : 'Focus session complete!')
    : 'Break time is over!';
  const body = wasFocus ? 'Time for a break.' : 'Time to focus again.';

  await scheduleImmediateNotification(title, body, soundKey !== 'default');
  await playSoundFile(soundKey, { isPreview: false });
}

export function PomodoroGlobalWatcher() {
  const dispatch = useDispatch();
  const store = useStore();
  const pomodoro = useSelector((s) => s.pomodoroReducer);
  const routine = useSelector((s) => s.routineReducer);
  const tasksState = useSelector((s) => s.taskReducer);
  const theme = useSelector((s) => s.themeReducer);

  const pomoRef = useRef(pomodoro);
  pomoRef.current = pomodoro;
  const hapticsRef = useRef(theme?.hapticsEnabled !== false);
  hapticsRef.current = theme?.hapticsEnabled !== false;
  const appStateRef = useRef(AppState.currentState);

  // Sync home screen widget whenever timer, routine, tasks, or theme changes
  useEffect(() => {
    pushWidgetSnapshot(store.getState());
  }, [
    pomodoro.mode,
    pomodoro.isActive,
    pomodoro.targetEndTime,
    pomodoro.activeTaskId,
    pomodoro.activeRoutineBlockId,
    pomodoro.history?.length,
    routine.blocks,
    tasksState.tasks,
    theme.themeMode,
    theme.sourceColor,
    theme.timeFormat,
    store,
  ]);

  // Keep native Android alarm synced for ALL active timers (including auto-started breaks/focus,
  // task-length timers, and routine block timers) so background & Android Auto sounds always fire.
  useEffect(() => {
    if (!pomodoro?.isActive || !pomodoro?.targetEndTime) return;
    if (pomodoro.targetEndTime <= Date.now()) return;

    const isBreak = pomodoro.mode !== 'focus';
    const soundKey = isBreak ? (pomodoro.breakSound || 'chime.wav') : (pomodoro.workSound || 'bell.mp3');
    const title = isBreak
      ? 'Break time is over!'
      : (pomodoro.activeTaskTitle ? `Finished: ${pomodoro.activeTaskTitle}` : 'Focus session complete!');
    const body = isBreak
      ? 'Ready for your next focus session.'
      : 'Great job! Take a well-earned break.';

    schedulePomodoroEndAlert(title, body, pomodoro.targetEndTime, soundKey, isBreak).catch(() => {});
  }, [
    pomodoro?.isActive,
    pomodoro?.targetEndTime,
    pomodoro?.mode,
    pomodoro?.workSound,
    pomodoro?.breakSound,
    pomodoro?.activeTaskTitle,
  ]);

  // Foreground countdown loop
  useEffect(() => {
    if (!pomodoro?.isActive || !pomodoro?.targetEndTime) return;

    const timerId = setInterval(() => {
      const current = pomoRef.current;
      if (!current?.isActive || !current?.targetEndTime) {
        clearInterval(timerId);
        return;
      }
      const remaining = Math.round((current.targetEndTime - Date.now()) / 1000);
      if (remaining <= 0) {
        clearInterval(timerId);
        handlePomodoroPeriodEnd(dispatch, current, hapticsRef.current);
      } else {
        dispatch(tickTimer(remaining));
      }
    }, 1000);

    return () => clearInterval(timerId);
  }, [pomodoro?.isActive, pomodoro?.targetEndTime, pomodoro?.mode, dispatch]);

  // Background/foreground resync + widget action consumption
  useEffect(() => {
    const syncOnForeground = () => {
      const current = pomoRef.current;
      if (current?.isActive && current?.targetEndTime) {
        const remaining = Math.round((current.targetEndTime - Date.now()) / 1000);
        if (remaining <= 0) {
          handlePomodoroPeriodEnd(dispatch, current, hapticsRef.current);
        } else {
          dispatch(tickTimer(remaining));
        }
      }
      consumeWidgetPendingActions({
        onToggleTimer: () => {
          const latest = store.getState().pomodoroReducer;
          if (latest.isActive) {
            pausePomodoroSession(dispatch, hapticsRef.current);
          } else {
            startPomodoroSession(dispatch, latest, hapticsRef.current);
          }
        },
        onResetTimer: () => {
          resetPomodoroSession(dispatch, hapticsRef.current);
        },
        onStartTask: (taskId) => {
          const task = (store.getState().taskReducer?.tasks || []).find((t) => t.id === taskId);
          if (task) {
            dispatch(startTaskExecutionTimer({
              taskId: task.id,
              taskTitle: task.title,
              durationMinutes: task.durationMinutes,
              autoStart: true,
            }));
          }
        },
      });
      pushWidgetSnapshot(store.getState());
    };

    syncOnForeground();
    const sub = AppState.addEventListener('change', (nextState) => {
      if (appStateRef.current.match(/inactive|background/) && nextState === 'active') {
        syncOnForeground();
      }
      appStateRef.current = nextState;
    });

    return () => sub.remove();
  }, [dispatch, store]);

  return null;
}
