import {
  applyReminders,
  applyWithPermission,
  DEFAULT_REMINDERS,
  dailyReminders,
  ensurePermission,
  normalizeReminders,
  parseTime,
  type NotificationsApi,
} from './reminders';

const texts = (key: string) => ({ title: `t-${key}`, body: `b-${key}` });

function fakeApi(granted: boolean, grantOnRequest = granted) {
  const calls: string[] = [];
  let permission = granted;
  const api: NotificationsApi = {
    createChannel: async () => void calls.push('channel'),
    cancelAll: async () => void calls.push('cancel'),
    scheduleDaily: async (r) => void calls.push(`schedule:${r.key}@${r.hour}:${r.minute}`),
    hasPermission: async () => {
      calls.push('has');
      return permission;
    },
    requestPermission: async () => {
      calls.push('request');
      permission = grantOnRequest;
      return permission;
    },
  };
  return { api, calls };
}

describe('parseTime', () => {
  it('reads HH:MM and rejects anything else', () => {
    expect(parseTime('07:05')).toEqual({ hour: 7, minute: 5 });
    expect(parseTime('23:59')).toEqual({ hour: 23, minute: 59 });
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime('7:5')).toBeNull();
  });
});

describe('normalizeReminders', () => {
  it('starts with every reminder off', () => {
    expect(Object.values(DEFAULT_REMINDERS).every((r) => !r.on)).toBe(true);
    expect(normalizeReminders(undefined)).toEqual(DEFAULT_REMINDERS);
  });

  it('keeps what was saved and fills what is missing or broken', () => {
    expect(
      normalizeReminders({ lunch: { on: true, time: '12:30' }, dinner: { on: true, time: 'x' } }),
    ).toEqual({
      ...DEFAULT_REMINDERS,
      lunch: { on: true, time: '12:30' },
    });
  });
});

describe('dailyReminders', () => {
  it('lists one daily notification per reminder that is on', () => {
    const reminders = {
      ...DEFAULT_REMINDERS,
      lunch: { on: true, time: '13:15' },
      weight: { on: true, time: '07:00' },
    };
    expect(dailyReminders(reminders, texts)).toEqual([
      { key: 'lunch', hour: 13, minute: 15, title: 't-lunch', body: 'b-lunch' },
      { key: 'weight', hour: 7, minute: 0, title: 't-weight', body: 'b-weight' },
    ]);
  });
});

describe('applyReminders', () => {
  it('cancels everything and schedules the list again on the reminders channel', async () => {
    const { api, calls } = fakeApi(true);
    await applyReminders([{ key: 'lunch', hour: 13, minute: 0, title: 't', body: 'b' }], api);
    expect(calls).toEqual(['cancel', 'channel', 'schedule:lunch@13:0']);
  });

  it('with nothing on, only cancels', async () => {
    const { api, calls } = fakeApi(true);
    await applyReminders([], api);
    expect(calls).toEqual(['cancel']);
  });
});

describe('ensurePermission', () => {
  it('creates the channel before asking, as Android 13 needs', async () => {
    const { api, calls } = fakeApi(false, true);
    expect(await ensurePermission(api)).toBe(true);
    expect(calls).toEqual(['channel', 'has', 'request']);
  });

  it('does not ask again when it is already granted, and reports a refusal', async () => {
    const granted = fakeApi(true);
    expect(await ensurePermission(granted.api)).toBe(true);
    expect(granted.calls).not.toContain('request');

    const refused = fakeApi(false, false);
    expect(await ensurePermission(refused.api)).toBe(false);
  });
});

describe('applyWithPermission', () => {
  const lunch = [{ key: 'lunch' as const, hour: 13, minute: 0, title: 't', body: 'b' }];

  it('asks for the permission before scheduling what a restored backup brings', async () => {
    const { api, calls } = fakeApi(false, true);
    expect(await applyWithPermission(lunch, api)).toBe('scheduled');
    expect(calls).toEqual([
      'channel',
      'has',
      'request',
      'cancel',
      'channel',
      'schedule:lunch@13:0',
    ]);
  });

  it('says when the permission was refused, and leaves nothing scheduled', async () => {
    const { api, calls } = fakeApi(false, false);
    expect(await applyWithPermission(lunch, api)).toBe('denied');
    expect(calls).toEqual(['channel', 'has', 'request', 'cancel']);
  });

  it('only cancels when every reminder is off', async () => {
    const { api, calls } = fakeApi(false);
    expect(await applyWithPermission([], api)).toBe('none');
    expect(calls).toEqual(['cancel']);
  });
});
