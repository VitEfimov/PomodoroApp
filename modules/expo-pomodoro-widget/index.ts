import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

const NativeMod = (() => {
  if (Platform.OS === 'web') return null;
  try {
    return typeof requireOptionalNativeModule === 'function'
      ? requireOptionalNativeModule('ExpoPomodoroWidget')
      : null;
  } catch (e) {
    return null;
  }
})();

export function syncWidgetData(jsonPayload: string): boolean {
  if (!NativeMod || typeof NativeMod.syncWidgetData !== 'function') return false;
  try {
    return Boolean(NativeMod.syncWidgetData(jsonPayload));
  } catch (e) {
    return false;
  }
}

export function getPendingWidgetActions(): any[] {
  if (!NativeMod || typeof NativeMod.getPendingWidgetActions !== 'function') return [];
  try {
    const raw = NativeMod.getPendingWidgetActions();
    return typeof raw === 'string' ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function clearPendingWidgetActions(): boolean {
  if (!NativeMod || typeof NativeMod.clearPendingWidgetActions !== 'function') return false;
  try {
    return Boolean(NativeMod.clearPendingWidgetActions());
  } catch (e) {
    return false;
  }
}

export async function requestPinWidget(): Promise<boolean> {
  if (!NativeMod || typeof NativeMod.requestPinWidget !== 'function') return false;
  try {
    return Boolean(await NativeMod.requestPinWidget());
  } catch (e) {
    return false;
  }
}

export async function schedulePomodoroAlarm(
  sessionId: string,
  title: string,
  body: string,
  triggerTimeMillis: number,
  channelId: string
): Promise<boolean> {
  if (!NativeMod || typeof NativeMod.schedulePomodoroAlarm !== 'function') return false;
  try {
    return Boolean(await NativeMod.schedulePomodoroAlarm(sessionId, title, body, triggerTimeMillis, channelId));
  } catch (e) {
    return false;
  }
}

export async function cancelPomodoroAlarm(sessionId: string): Promise<boolean> {
  if (!NativeMod || typeof NativeMod.cancelPomodoroAlarm !== 'function') return false;
  try {
    return Boolean(await NativeMod.cancelPomodoroAlarm(sessionId));
  } catch (e) {
    return false;
  }
}
