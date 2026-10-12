import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { exportBackup, parseBackup, type ParsedBackup } from '@/db/backup';
import { allEntries } from '@/db/diary-repository';
import { localDate } from '@/db/time';
import type { UserDb } from '@/db/user-repository';

import { backupFileName, csvFileName, SAFETY_COPY_NAME } from './data-names';
import { diaryCsv, type CsvLabels } from './diary-csv';

// The files of "Datos" in Settings: written with the new File API of expo-file-system and
// handed to Android's share sheet (expo-sharing only takes file:// addresses).

function writeFile(file: File, content: string): File {
  file.create({ overwrite: true });
  file.write(content);
  return file;
}

/** "Guardar respaldo": a JSON file in the cache, shared to wherever the person chooses. */
export async function shareBackup(db: UserDb): Promise<void> {
  const now = new Date();
  const file = writeFile(
    new File(Paths.cache, backupFileName(localDate(now))),
    JSON.stringify(exportBackup(db, now)),
  );
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json' });
}

/** "Exportar diario (CSV)". */
export async function shareDiaryCsv(db: UserDb, labels: CsvLabels): Promise<void> {
  const file = writeFile(
    new File(Paths.cache, csvFileName(localDate(new Date()))),
    diaryCsv(allEntries(db), labels),
  );
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv' });
}

/** "Restaurar respaldo": the chosen file, read and checked; null when the person cancels. */
export async function pickBackup(): Promise<ParsedBackup | null> {
  // Any type: a .json received by chat or from Drive is not always labelled as JSON.
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled) return null;
  return parseBackup(await new File(picked.assets[0].uri).text());
}

/** The current data, kept in the app's documents before a restore replaces them. */
export function saveSafetyCopy(db: UserDb): void {
  writeFile(
    new File(Paths.document, SAFETY_COPY_NAME),
    JSON.stringify(exportBackup(db, new Date())),
  );
}

export function safetyCopy(): File | null {
  const file = new File(Paths.document, SAFETY_COPY_NAME);
  return file.exists ? file : null;
}

/** Shares the copy saved before the last restore. */
export async function shareSafetyCopy(): Promise<void> {
  const file = safetyCopy();
  if (file) await Sharing.shareAsync(file.uri, { mimeType: 'application/json' });
}
