import { db } from '../database/dexie';
import type { SyncQueueItem } from '../types';
import { isSupabaseConfigured, supabase } from './supabaseClient';

export type SyncState = 'local' | 'synced' | 'syncing' | 'offline' | 'error';

export async function queueSync(
  entityType: SyncQueueItem['entityType'],
  entityId: string,
  operation: SyncQueueItem['operation'],
  payload: unknown
): Promise<void> {
  // Always track locally when Supabase is configured so offline changes sync later
  if (!isSupabaseConfigured) return;
  const item: SyncQueueItem = {
    id: crypto.randomUUID(),
    entityType,
    entityId,
    operation,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
    lastError: null,
  };
  await db.syncQueue.put(item);
}

export async function getPendingSyncCount(): Promise<number> {
  return db.syncQueue.count();
}

export async function processSyncQueue(userId: string): Promise<{ synced: number; failed: number }> {
  if (!isSupabaseConfigured || !supabase || !navigator.onLine) {
    return { synced: 0, failed: 0 };
  }

  const queue = await db.syncQueue.orderBy('createdAt').toArray();
  let synced = 0;
  let failed = 0;

  for (const item of queue) {
    try {
      const table =
        item.entityType === 'bookmark'
          ? 'bookmarks'
          : item.entityType === 'collection'
            ? 'collections'
            : 'user_preferences';

      if (item.operation === 'delete') {
        const { error } = await supabase
          .from(table)
          .delete()
          .eq('id', item.entityId)
          .eq('user_id', userId);
        if (error) throw error;
      } else {
        const record = { ...(item.payload as Record<string, unknown>), user_id: userId };
        const { error } = await supabase.from(table).upsert(record, { onConflict: 'id' });
        if (error) throw error;
      }
      await db.syncQueue.delete(item.id);
      synced++;
    } catch (err) {
      failed++;
      await db.syncQueue.update(item.id, {
        attempts: item.attempts + 1,
        lastError: err instanceof Error ? err.message : 'Sync failed',
      });
    }
  }
  return { synced, failed };
}
