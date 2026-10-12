import * as Notifications from 'expo-notifications';

import { setSetting } from '@/db/user-repository';
import { createTestUserDb, testEnv } from '@/db/testing/test-user-db';

import { DEFAULT_REMINDERS } from './reminders';
import { applySavedReminders } from './reminders-native';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 5 },
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  setNotificationChannelAsync: jest.fn(async () => null),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setNotificationHandler: jest.fn(),
}));

describe('applySavedReminders', () => {
  it('cancels everything and schedules a daily notification per reminder on', async () => {
    const db = createTestUserDb();
    setSetting(db, testEnv(), 'reminders', {
      ...DEFAULT_REMINDERS,
      dinner: { on: true, time: '19:45' },
    });

    await applySavedReminders(db);

    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith('reminders', {
      name: 'Recordatorios',
      importance: 5,
    });
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith({
      identifier: 'reminder-dinner',
      content: { title: 'Cena', body: 'Registra tu cena.' },
      trigger: { type: 'daily', hour: 19, minute: 45, channelId: 'reminders' },
    });
  });
});
