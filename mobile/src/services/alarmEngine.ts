import { NativeModules, Platform } from 'react-native';

type MeadAlarmNative = {
  canScheduleExact(): Promise<boolean>;
  canPostNotifications(): Promise<boolean>;
  openExactAlarmSettings(): void;
  openNotificationSettings(): void;
  schedule(id: string, title: string, time: string, recurrence: string, timeZoneId: string): Promise<boolean>;
  cancel(id: string): Promise<boolean>;
  getPendingEvents(): Promise<NativeAlarmEvent[]>;
  acknowledgeEvent(eventKey: string): Promise<void>;
};

export type NativeAlarmEvent = {
  alarmId: string;
  occurrenceId: string;
  eventType: 'DISMISSED' | 'SNOOZED' | 'CONFIRMED';
  eventKey: string;
};

const native = NativeModules.MeadAlarm as MeadAlarmNative | undefined;

export function isNativeAlarmEngineAvailable(): boolean {
  return Platform.OS === 'android' && Boolean(native);
}

export async function canScheduleExactAlarm(): Promise<boolean> {
  if (Platform.OS !== 'android' || !native) return true;
  return native.canScheduleExact();
}

export async function canPostAlarmNotifications(): Promise<boolean> {
  if (!isNativeAlarmEngineAvailable() || !native) return true;
  return native.canPostNotifications();
}

export function openExactAlarmSettings(): void {
  if (Platform.OS === 'android' && native) native.openExactAlarmSettings();
}

export function openNotificationSettings(): void {
  if (isNativeAlarmEngineAvailable() && native) native.openNotificationSettings();
}

export function getAlarmSchedulingErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (message === 'NOTIFICATION_PERMISSION_REQUIRED') {
    openNotificationSettings();
    return 'اسمح بإشعارات ميعاد من إعدادات Android ثم أعد المحاولة.';
  }
  if (message === 'EXACT_ALARM_PERMISSION_REQUIRED') {
    openExactAlarmSettings();
    return 'اسمح بالمنبهات الدقيقة من إعدادات Android ثم أعد المحاولة.';
  }
  return message || 'تعذر إعداد الرنين على هذا الجهاز.';
}

export async function scheduleLocalAlarm(
  id: string,
  title: string,
  time: string,
  recurrence: string,
  timeZoneId = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo'
): Promise<void> {
  if (Platform.OS !== 'android' || !native) {
    throw new Error('محرك المنبه الأصلي متاح فقط في Android development build.');
  }
  if (!(await native.canPostNotifications())) {
    throw new Error('NOTIFICATION_PERMISSION_REQUIRED');
  }
  if (!(await native.canScheduleExact())) {
    throw new Error('EXACT_ALARM_PERMISSION_REQUIRED');
  }
  await native.schedule(id, title, time, recurrence, timeZoneId);
}

export async function cancelLocalAlarm(id: string): Promise<void> {
  if (Platform.OS !== 'android' || !native) return;
  await native.cancel(id);
}

export async function getPendingAlarmEvents(): Promise<NativeAlarmEvent[]> {
  if (!isNativeAlarmEngineAvailable() || !native) return [];
  return native.getPendingEvents();
}

export async function acknowledgeAlarmEvent(eventKey: string): Promise<void> {
  if (!isNativeAlarmEngineAvailable() || !native) return;
  await native.acknowledgeEvent(eventKey);
}
