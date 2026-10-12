import * as Notifications from 'expo-notifications';

import { getSetting, type UserDb } from '@/db/user-repository';
import i18n from '@/i18n';

import {
  applyReminders,
  applyWithPermission,
  dailyReminders,
  normalizeReminders,
  REMINDER_CHANNEL,
  type NotificationsApi,
} from './reminders';

/** expo-notifications behind the NotificationsApi of reminders.ts. */
export const notificationsApi: NotificationsApi = {
  async createChannel() {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL, {
      name: i18n.t('reminders.channel'),
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  },
  cancelAll: () => Notifications.cancelAllScheduledNotificationsAsync(),
  async scheduleDaily(reminder) {
    await Notifications.scheduleNotificationAsync({
      identifier: `reminder-${reminder.key}`,
      content: { title: reminder.title, body: reminder.body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: reminder.hour,
        minute: reminder.minute,
        channelId: REMINDER_CHANNEL,
      },
    });
  },
  hasPermission: async () => (await Notifications.getPermissionsAsync()).granted,
  requestPermission: async () => (await Notifications.requestPermissionsAsync()).granted,
};

function savedList(db: UserDb) {
  const reminders = normalizeReminders(getSetting(db, 'reminders'));
  return dailyReminders(reminders, (key) => ({
    title: i18n.t(`reminders.title_${key}`),
    body: i18n.t(`reminders.body_${key}`),
  }));
}

/** Schedules again what settings say, after a switch or a time changed in Settings. */
export async function applySavedReminders(db: UserDb): Promise<void> {
  await applyReminders(savedList(db), notificationsApi);
}

/** After a restore: asks for the permission when the backup brings reminders on. */
export function applyRestoredReminders(db: UserDb) {
  return applyWithPermission(savedList(db), notificationsApi);
}

/** Reminders show while the app is open too, as a normal notification. */
export function setReminderHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}
