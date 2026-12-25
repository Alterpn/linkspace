import type { RealtimeChannel } from '@supabase/supabase-js';
import { db } from '../database/dexie';
import type { Bookmark, Collection, SyncQueueItem } from '../types';
import { isSupabaseConfigured, supabase } from './supabaseClient';

export type SyncState = 'local' | 'synced' | 'syncing' | 'offline' | 'pending' | 'auth_required' | 'error';

const DEVICE_ID_KEY = 'linkspace_device_id';
const SYNC_CURSOR_KEY = 'linkspace_sync_cursor';

export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export function getLastSyncCursor(): string | null {
  return localStorage.getItem(SYNC_CURSOR_KEY);
}

export function setLastSyncCursor(iso: string): void {
  localStorage.setItem(SYNC_CURSOR_KEY, iso);
}

export async function queueSync(
  entityType: SyncQueueItem['entityType'],
  entityId: string,
  operation: SyncQueueItem['operation'],
  payload: unknown
): Promise<void> {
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
  const deviceId = getDeviceId();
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
        const record = {
          ...(item.payload as Record<string, unknown>),
          user_id: userId,
          ...(table !== 'user_preferences' ? { device_id: deviceId } : {}),
        };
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

export async function performFullOrIncrementalSync(
  userId: string
): Promise<{ pushed: number; pulled: number; failed: number }> {
  if (!isSupabaseConfigured || !supabase || !navigator.onLine) {
    return { pushed: 0, pulled: 0, failed: 0 };
  }

  const { synced: pushed, failed } = await processSyncQueue(userId);
  const cursor = getLastSyncCursor();
  let pulled = 0;

  // Pull bookmarks (incremental if cursor exists)
  let bQuery = supabase.from('bookmarks').select('*').eq('user_id', userId);
  if (cursor) bQuery = bQuery.gte('updated_at', cursor);
  const { data: remoteBookmarks, error: bErr } = await bQuery;
  if (bErr) throw bErr;

  if (remoteBookmarks && remoteBookmarks.length > 0) {
    const localBookmarks = await db.bookmarks.toArray();
    const localMap = new Map(localBookmarks.map((b) => [b.id, b]));
    for (const rb of remoteBookmarks as Bookmark[]) {
      const lb = localMap.get(rb.id);
      if (!lb || (rb.updatedAt && lb.updatedAt && rb.updatedAt > lb.updatedAt)) {
        await db.bookmarks.put(rb);
        pulled++;
      }
    }
  }

  // Pull collections (incremental if cursor exists)
  let cQuery = supabase.from('collections').select('*').eq('user_id', userId);
  if (cursor) cQuery = cQuery.gte('updated_at', cursor);
  const { data: remoteCols, error: cErr } = await cQuery;
  if (cErr) throw cErr;

  if (remoteCols && remoteCols.length > 0) {
    const localCols = await db.collections.toArray();
    const colMap = new Map(localCols.map((c) => [c.id, c]));
    for (const rc of remoteCols as Collection[]) {
      const lc = colMap.get(rc.id);
      if (!lc || (rc.updatedAt && lc.updatedAt && rc.updatedAt > lc.updatedAt)) {
        await db.collections.put(rc);
        pulled++;
      }
    }
  }

  setLastSyncCursor(new Date().toISOString());
  return { pushed, pulled, failed };
}

export function subscribeToRealtimeSync(
  userId: string,
  onRemoteChange?: () => void
): () => void {
  if (!isSupabaseConfigured || !supabase) return () => {};

  const channel: RealtimeChannel = supabase
    .channel(`linkspace-sync-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'bookmarks', filter: `user_id=eq.${userId}` },
      async (payload) => {
        if (payload.eventType === 'DELETE' && payload.old?.id) {
          await db.bookmarks.delete(payload.old.id as string);
        } else if (payload.new) {
          await db.bookmarks.put(payload.new as Bookmark);
        }
        onRemoteChange?.();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'collections', filter: `user_id=eq.${userId}` },
      async (payload) => {
        if (payload.eventType === 'DELETE' && payload.old?.id) {
          await db.collections.delete(payload.old.id as string);
        } else if (payload.new) {
          await db.collections.put(payload.new as Collection);
        }
        onRemoteChange?.();
      }
    )
    .subscribe();

  return () => {
    supabase?.removeChannel(channel);
  };
}
