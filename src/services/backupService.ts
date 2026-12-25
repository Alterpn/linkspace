import { db } from '../database/dexie';
import type { BackupPayload } from '../types';
import { downloadTextFile } from './importExportService';

export async function createBackupPayload(): Promise<BackupPayload> {
  const [bookmarks, collections, visitEvents, preferences] = await Promise.all([
    db.bookmarks.toArray(),
    db.collections.toArray(),
    db.visitEvents.toArray(),
    db.preferences.get('default'),
  ]);
  return {
    app: 'LINKSPACE',
    version: 1,
    exportedAt: new Date().toISOString(),
    bookmarks,
    collections,
    visitEvents,
    preferences: preferences || null,
  };
}

export async function downloadBackup(): Promise<void> {
  const payload = await createBackupPayload();
  const date = new Date().toISOString().slice(0, 10);
  downloadTextFile(
    `linkspace-backup-${date}.json`,
    JSON.stringify(payload, null, 2),
    'application/json'
  );
}

export function validateBackupPayload(raw: string): { valid: boolean; payload?: BackupPayload; error?: string } {
  try {
    const data = JSON.parse(raw);
    if (data?.app !== 'LINKSPACE' || !Array.isArray(data.bookmarks) || !Array.isArray(data.collections)) {
      return { valid: false, error: 'File is not a valid LINKSPACE backup.' };
    }
    return { valid: true, payload: data as BackupPayload };
  } catch {
    return { valid: false, error: 'Invalid JSON file.' };
  }
}

export async function restoreBackup(
  payload: BackupPayload,
  mode: 'merge' | 'replace'
): Promise<{ bookmarksRestored: number; collectionsRestored: number }> {
  await db.transaction('rw', db.bookmarks, db.collections, db.visitEvents, db.preferences, async () => {
    if (mode === 'replace') {
      await db.bookmarks.clear();
      await db.collections.clear();
      await db.visitEvents.clear();
    }
    await db.collections.bulkPut(payload.collections);
    await db.bookmarks.bulkPut(payload.bookmarks);
    if (Array.isArray(payload.visitEvents)) {
      await db.visitEvents.bulkPut(payload.visitEvents);
    }
    if (payload.preferences) {
      await db.preferences.put({ ...payload.preferences, id: 'default' });
    }
  });
  return {
    bookmarksRestored: payload.bookmarks.length,
    collectionsRestored: payload.collections.length,
  };
}
