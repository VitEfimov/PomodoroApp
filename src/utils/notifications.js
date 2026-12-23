import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import {
  schedulePomodoroAlarm as scheduleNativePomodoroAlarm,
  cancelPomodoroAlarm as cancelNativePomodoroAlarm,
} from '../../modules/expo-pomodoro-widget';
import { parseTimeToMinutes } from './routineHelpers';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export function getAndroidSoundName(soundKey = 'default') {
  if (!soundKey || soundKey === 'none') return null;
  if (soundKey === 'default') return 'default';
  return String(soundKey).replace(/\.(mp3|wav|ogg)$/i, '').toLowerCase();
}

export async function initializeNotifications() {
  if (Platform.OS === 'web') return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    const needsCarPlayUpgrade =
      Platform.OS === 'ios' &&
      status === 'granted' &&
      existing?.ios?.allowsDisplayInCarPlay === false;
    if (status !== 'granted' || needsCarPlayUpgrade) {
      const requested = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
          allowDisplayInCarPlay: true,
        },
      });
      status = requested.status;
    }
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('pomodoro_alerts_v2', {
        name: 'Pomodoro Timer Alerts',
        importance: Notifications.AndroidImportance.MAX,
        sound: 'default',
        enableVibrate: true,
      });
      await Notifications.setNotificationChannelAsync('routine_blocks_v1', {
        name: 'Daily Routine Blocks',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
        enableVibrate: true,
      });
    }
    return status === 'granted';
  } catch (e) {
    return false;
  }
}

export async function configurePomodoroChannel(soundKey = 'default', isBreak = false) {
  if (Platform.OS !== 'android') return 'pomodoro_alerts_v2';
  const resolvedSound = getAndroidSoundName(soundKey);
  const safeName = String(resolvedSound || 'silent').replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();
  const channelId = `pomodoro_${isBreak ? 'break' : 'work'}_${safeName}_v2`;
  try {
    await Notifications.setNotificationChannelAsync(channelId, {
      name: isBreak ? 'Pomodoro Break Complete' : 'Pomodoro Focus Complete',
      importance: Notifications.AndroidImportance.MAX,
      sound: resolvedSound,
      enableVibrate: true,
    });
  } catch (e) {}
  return channelId;
}

export async function schedulePomodoroEndAlert(title, body, triggerAtMs, soundKey = 'default', isBreak = false) {
  if (Platform.OS === 'web') return;
  const channelId = await configurePomodoroChannel(soundKey, isBreak);
  if (Platform.OS === 'android') {
    const nativeOk = await scheduleNativePomodoroAlarm('current', title, body, triggerAtMs, channelId, soundKey || 'default');
    if (nativeOk) return;
  }
  try {
    await Notifications.cancelScheduledNotificationAsync('pomodoro_current').catch(() => {});
    const seconds = Math.max(1, Math.round((triggerAtMs - Date.now()) / 1000));
    const resolvedSound = Platform.OS === 'android'
      ? getAndroidSoundName(soundKey)
      : (soundKey === 'none' ? null : (soundKey === 'default' ? 'default' : soundKey));
    await Notifications.scheduleNotificationAsync({
      identifier: 'pomodoro_current',
      content: {
        title,
        body,
        sound: resolvedSound,
        interruptionLevel: 'timeSensitive',
      },
      trigger: { seconds, channelId },
    });
  } catch (e) {}
}

export async function cancelPomodoroEndAlert() {
  if (Platform.OS === 'web') return;
  try {
    await cancelNativePomodoroAlarm('current');
  } catch (e) {}
  try {
    await Notifications.cancelScheduledNotificationAsync('pomodoro_current');
  } catch (e) {}
}

export async function scheduleImmediateNotification(title, body, silent = false) {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: silent ? null : 'default',
      },
      trigger: null,
    });
  } catch (e) {}
}

/**
 * Schedules today's upcoming routine block start reminders (for blocks with notifyAtStart: true).
 */
export async function syncRoutineBlockNotifications(blocks = [], alertsEnabled = true) {
  if (Platform.OS === 'web') return 0;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of scheduled) {
      if (String(item.identifier || '').startsWith('routine_block_')) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier).catch(() => {});
      }
    }
    if (!alertsEnabled) return 0;

    const now = new Date();
    const todayDay = now.getDay();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    let count = 0;

    for (const block of blocks) {
      if (!block || !block.notifyAtStart) continue;
      if (Array.isArray(block.days) && block.days.length > 0 && !block.days.includes(todayDay)) continue;
      const startMins = parseTimeToMinutes(block.startTime);
      if (startMins <= nowMinutes) continue;

      const triggerDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        Math.floor(startMins / 60),
        startMins % 60,
        0
      );

      await Notifications.scheduleNotificationAsync({
        identifier: `routine_block_${block.id}`,
        content: {
          title: `Routine: ${block.title}`,
          body: `${block.startTime} – ${block.endTime} · Tap to start your block timer`,
          sound: 'default',
          interruptionLevel: 'active',
          data: { routineBlockId: block.id },
        },
        trigger: { date: triggerDate, channelId: 'routine_blocks_v1' },
      });
      count += 1;
    }
    return count;
  } catch (e) {
    return 0;
  }
}
