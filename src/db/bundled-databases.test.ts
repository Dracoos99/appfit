import { importDatabaseFromAssetAsync, openDatabaseAsync } from 'expo-sqlite';

import { needsCopy, openBundledDatabase, type BundledDatabase } from './bundled-databases';

jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(),
  importDatabaseFromAssetAsync: jest.fn(),
}));

const openMock = jest.mocked(openDatabaseAsync);
const importMock = jest.mocked(importDatabaseFromAssetAsync);

const CATALOG: BundledDatabase = {
  name: 'catalog.db',
  assetId: 42,
  version: 'v2',
  versionKey: 'catalog_version',
};

function fakeDb(readVersion: () => Promise<{ value: string } | null>) {
  return {
    getFirstAsync: jest.fn(readVersion),
    closeAsync: jest.fn().mockResolvedValue(undefined),
    execAsync: jest.fn().mockResolvedValue(undefined),
  };
}

beforeEach(() => {
  jest.resetAllMocks();
});

describe('needsCopy', () => {
  it('copies when nothing is installed', () => {
    expect(needsCopy(null, 'v2')).toBe(true);
  });

  it('copies when the installed version differs', () => {
    expect(needsCopy('v1', 'v2')).toBe(true);
  });

  it('keeps the installed file when the versions match', () => {
    expect(needsCopy('v2', 'v2')).toBe(false);
  });
});

describe('openBundledDatabase', () => {
  it('opens the installed file read-only when its version matches', async () => {
    const probe = fakeDb(async () => ({ value: 'v2' }));
    const db = fakeDb(async () => null);
    openMock.mockResolvedValueOnce(probe as never).mockResolvedValueOnce(db as never);

    const opened = await openBundledDatabase(CATALOG);

    expect(probe.getFirstAsync).toHaveBeenCalledWith('SELECT value FROM meta WHERE key = ?', [
      'catalog_version',
    ]);
    expect(probe.closeAsync).toHaveBeenCalled();
    expect(importMock).not.toHaveBeenCalled();
    expect(db.execAsync).toHaveBeenCalledWith('PRAGMA query_only = ON');
    expect(opened).toBe(db);
  });

  it('copies the bundled file over an older version', async () => {
    const probe = fakeDb(async () => ({ value: 'v1' }));
    openMock
      .mockResolvedValueOnce(probe as never)
      .mockResolvedValueOnce(fakeDb(async () => null) as never);

    await openBundledDatabase(CATALOG);

    expect(probe.closeAsync).toHaveBeenCalled();
    expect(importMock).toHaveBeenCalledWith('catalog.db', { assetId: 42, forceOverwrite: true });
  });

  it('copies when the installed file has no meta table (new or empty file)', async () => {
    const probe = fakeDb(async () => {
      throw new Error('no such table: meta');
    });
    openMock
      .mockResolvedValueOnce(probe as never)
      .mockResolvedValueOnce(fakeDb(async () => null) as never);

    await openBundledDatabase(CATALOG);

    expect(probe.closeAsync).toHaveBeenCalled();
    expect(importMock).toHaveBeenCalledWith('catalog.db', { assetId: 42, forceOverwrite: true });
  });
});
