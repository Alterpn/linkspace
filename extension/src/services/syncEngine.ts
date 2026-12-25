import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { Bookmark } from '../../../src/types';
import {
  getBookmarks,
  getPreferences,
  getSyncQueue,
  saveBookmarks,
  savePreferences,
  saveSyncQueue,
} from '../storage/chromeStorage';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  const prefs = await getPreferences();
  const url = prefs.supabaseUrl.trim();
  const key = prefs.supabaseAnonKey.trim();
  if (!url.startsWith('https://') || !key || url.includes('your-project-id')) {
    return null;
  }
  const composite = `${url}|${key}`;
  if (!cachedClient || cachedKey !== composite) {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storage: {
          getItem: async (k: string) => {
            const res = await chrome.storage.local.get(k);
            return (res[k] as string) ?? null;
          },
          setItem: async (k: string, v: string) => {
            await chrome.storage.local.set({ [k]: v });
          },
          removeItem: async (k: string) => {
            await chrome.storage.local.remove(k);
          },
        },
      },
    });
    cachedKey = composite;
  }
  return cachedClient;
}

export async function getCurrentUser(): Promise<User | null> {
  const client = await getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ?? null;
}

export async function signInWithEmail(email: string, password: string): Promise<{ user: User | null; error: string | null }> {
  const client = await getSupabaseClient();
  if (!client) return { user: null, error: 'Supabase is not configured. Add URL & Anon Key in Options.' };
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  return { user: data.user ?? null, error: error?.message ?? null };
}

export async function signOutUser(): Promise<void> {
  const client = await getSupabaseClient();
  if (client) await client.auth.signOut();
}

export interface SyncResult {
  status: 'synced' | 'offline' | 'unconfigured' | 'unauthenticated' | 'error';
  pushed: number;
  pulled: number;
  failed: number;
  message?: string;
}

export async function syncNow(): Promise<SyncResult> {
  if (!navigator.onLine) {
    return { status: 'offline', pushed: 0, pulled: 0, failed: 0, message: 'Offline — changes queued locally' };
  }
  const client = await getSupabaseClient();
  if (!client) {
    return { status: 'unconfigured', pushed: 0, pulled: 0, failed: 0, message: 'Local-only mode (Supabase not configured)' };
  }
  const user = await getCurrentUser();
  if (!user) {
    return { status: 'unauthenticated', pushed: 0, pulled: 0, failed: 0, message: 'Sign in to sync with cloud' };
  }

  let pushed = 0;
  let failed = 0;
  const queue = await getSyncQueue();
  const remaining = [];

  for (const item of queue) {
    try {
      const table =
        item.entityType === 'bookmark'
          ? 'bookmarks'
          : item.entityType === 'collection'
            ? 'collections'
            : 'user_preferences';

      if (item.operation === 'delete') {
        const { error } = await client.from(table).delete().eq('id', item.entityId).eq('user_id', user.id);
        if (error) throw error;
      } else {
        const payload = { ...(item.payload as Record<string, unknown>), user_id: user.id };
        const { error } = await client.from(table).upsert(payload, { onConflict: 'id' });
        if (error) throw error;
      }
      pushed++;
    } catch (err) {
      failed++;
      remaining.push({
        ...item,
        attempts: item.attempts + 1,
        lastError: err instanceof Error ? err.message : 'Sync failed',
      });
    }
  }
  await saveSyncQueue(remaining);

  // Pull remote bookmarks and merge by updatedAt (never overwrite newer local data)
  let pulled = 0;
  try {
    const { data: remoteBookmarks, error } = await client
      .from('bookmarks')
      .select('*')
      .eq('user_id', user.id);
    if (error) throw error;
    if (remoteBookmarks && Array.isArray(remoteBookmarks)) {
      const local = await getBookmarks();
      const map = new Map<string, Bookmark>(local.map((b) => [b.id, b]));
      for (const rb of remoteBookmarks as Bookmark[]) {
        const lb = map.get(rb.id);
        if (!lb || rb.updatedAt > lb.updatedAt) {
          map.set(rb.id, rb);
          pulled++;
        }
      }
      await saveBookmarks(Array.from(map.values()));
    }
  } catch (err) {
    return {
      status: 'error',
      pushed,
      pulled,
      failed: failed + 1,
      message: err instanceof Error ? err.message : 'Failed to pull remote bookmarks',
    };
  }

  await savePreferences({ lastSyncedAt: new Date().toISOString() });
  return { status: 'synced', pushed, pulled, failed };
}

export async function subscribeToExtensionRealtime(onRemoteChange: () => void): Promise<() => void> {
  const client = await getSupabaseClient();
  const user = await getCurrentUser();
  if (!client || !user) return () => {};

  const channel = client
    .channel(`ext-sync-${user.id}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'bookmarks', filter: `user_id=eq.${user.id}` },
      async () => {
        await syncNow();
        onRemoteChange();
      }
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'collections', filter: `user_id=eq.${user.id}` },
      async () => {
        await syncNow();
        onRemoteChange();
      }
    )
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}
