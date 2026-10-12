import type { Meal } from '@/db/diary-repository';

// Local daily reminders to log each meal and to weigh in (docs/04, phase 5). They are
// inexact (decision F5-2): Android may deliver them up to an hour late, never early, and
// expo-notifications schedules them again after a restart. Applying the settings cancels
// everything and schedules the list again, so the phone always matches what is saved.

export const REMINDER_KEYS = ['breakfast', 'lunch', 'snacks', 'dinner', 'weight'] as const;
export type ReminderKey = Meal | 'weight';
export type ReminderSetting = { on: boolean; /** 'HH:MM', local time. */ time: string };
export type Reminders = Record<ReminderKey, ReminderSetting>;

/** Every reminder starts off. */
export const DEFAULT_REMINDERS: Reminders = {
  breakfast: { on: false, time: '08:00' },
  lunch: { on: false, time: '13:00' },
  snacks: { on: false, time: '16:30' },
  dinner: { on: false, time: '19:30' },
  weight: { on: false, time: '07:30' },
};

export const REMINDER_CHANNEL = 'reminders';

export function parseTime(time: string): { hour: number; minute: number } | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  return match ? { hour: Number(match[1]), minute: Number(match[2]) } : null;
}

/** The saved JSON, with the defaults for whatever is missing or broken. */
export function normalizeReminders(value: unknown): Reminders {
  const saved = (value ?? {}) as Partial<Record<ReminderKey, Partial<ReminderSetting>>>;
  const reminders = { ...DEFAULT_REMINDERS };
  for (const key of REMINDER_KEYS) {
    const item = saved[key];
    if (
      item &&
      typeof item.on === 'boolean' &&
      typeof item.time === 'string' &&
      parseTime(item.time)
    ) {
      reminders[key] = { on: item.on, time: item.time };
    }
  }
  return reminders;
}

export type DailyReminder = {
  key: ReminderKey;
  hour: number;
  minute: number;
  title: string;
  body: string;
};

/** The notifications to schedule: one daily per reminder that is on. */
export function dailyReminders(
  reminders: Reminders,
  texts: (key: ReminderKey) => { title: string; body: string },
): DailyReminder[] {
  return REMINDER_KEYS.flatMap((key) => {
    const time = parseTime(reminders[key].time);
    return reminders[key].on && time ? [{ key, ...time, ...texts(key) }] : [];
  });
}

/** What the app needs from expo-notifications; reminders-native.ts gives the real one. */
export type NotificationsApi = {
  createChannel(): Promise<void>;
  cancelAll(): Promise<void>;
  scheduleDaily(reminder: DailyReminder): Promise<void>;
  hasPermission(): Promise<boolean>;
  requestPermission(): Promise<boolean>;
};

export async function applyReminders(list: DailyReminder[], api: NotificationsApi): Promise<void> {
  await api.cancelAll();
  if (list.length === 0) return;
  await api.createChannel();
  for (const reminder of list) await api.scheduleDaily(reminder);
}

/**
 * Asked when the first reminder is turned on. On Android 13 the permission prompt only
 * appears once a notification channel exists, so the channel is created first.
 */
export async function ensurePermission(api: NotificationsApi): Promise<boolean> {
  await api.createChannel();
  if (await api.hasPermission()) return true;
  return api.requestPermission();
}

/**
 * Applies a list that did not come from a switch (a restored backup): the permission is
 * asked first, and a refusal is reported so the screen can say so.
 */
export async function applyWithPermission(
  list: DailyReminder[],
  api: NotificationsApi,
): Promise<'scheduled' | 'denied' | 'none'> {
  if (list.length === 0) {
    await api.cancelAll();
    return 'none';
  }
  if (!(await ensurePermission(api))) {
    await api.cancelAll();
    return 'denied';
  }
  await applyReminders(list, api);
  return 'scheduled';
}
