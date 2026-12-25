import type {
  Bookmark,
  Collection,
  SearchEngineId,
  SearchHistoryItem,
  SyncQueueItem,
  ThemePreset,
} from '../../../src/types';

export interface ExtensionPreferences {
  defaultSearchEngine: SearchEngineId;
  theme: ThemePreset;
  backgroundMode: 'default' | 'upload' | 'preset' | 'solid' | 'gradient';
  backgroundPresetId: string;
  backgroundDataUrl: string; // Optimized/resized base64 data URL (never blob: URL)
  backgroundSolidColor: string;
  backgroundGradient: string;
  backgroundBrightness: number;
  backgroundBlur: number;
  overlayOpacity: number;
  glassOpacity: number;
  showClock: boolean;
  showDate: boolean;
  bookmarkLayout: 'grid' | 'compact';
  dashboardUrl: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  lastSyncedAt: string | null;
}

export const DEFAULT_EXT_PREFERENCES: ExtensionPreferences = {
  defaultSearchEngine: 'google',
  theme: 'midnight',
  backgroundMode: 'default',
  backgroundPresetId: 'midnight-space',
  backgroundDataUrl: '',
  backgroundSolidColor: '#080B14',
  backgroundGradient: 'linear-gradient(135deg, #080B14 0%, #1e1b4b 50%, #0f172a 100%)',
  backgroundBrightness: 1,
  backgroundBlur: 0,
  overlayOpacity: 0.35,
  glassOpacity: 0.05,
  showClock: true,
  showDate: true,
  bookmarkLayout: 'grid',
  dashboardUrl: 'https://alterpn.github.io/linkspace/',
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
  lastSyncedAt: null,
};

export const DEFAULT_EXT_COLLECTIONS: Collection[] = [
  { id: 'col-general', userId: 'local-user', name: 'General', description: 'Everyday websites', icon: 'Globe', color: '#6366F1', sortOrder: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), deletedAt: null },
  { id: 'col-work', userId: 'local-user', name: 'Work', description: 'Productivity & tools', icon: 'Briefcase', color: '#38BDF8', sortOrder: 1, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), deletedAt: null },
  { id: 'col-education', userId: 'local-user', name: 'Education', description: 'Docs & research', icon: 'GraduationCap', color: '#22C55E', sortOrder: 2, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), deletedAt: null },
  { id: 'col-entertainment', userId: 'local-user', name: 'Entertainment', description: 'Media & leisure', icon: 'PlayCircle', color: '#F59E0B', sortOrder: 3, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), deletedAt: null },
  { id: 'col-technology', userId: 'local-user', name: 'Technology', description: 'Repos & tech', icon: 'Cpu', color: '#A78BFA', sortOrder: 4, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), deletedAt: null },
];

const KEYS = {
  BOOKMARKS: 'linkspace_bookmarks',
  COLLECTIONS: 'linkspace_collections',
  PREFERENCES: 'linkspace_ext_preferences',
  SEARCH_HISTORY: 'linkspace_search_history',
  SYNC_QUEUE: 'linkspace_sync_queue',
  PENDING_CONTEXT_ACTION: 'linkspace_pending_context_action',
} as const;

export function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    return u.href.replace(/\/+$/, '').toLowerCase();
  } catch {
    return raw.trim().toLowerCase();
  }
}

export async function getBookmarks(): Promise<Bookmark[]> {
  const res = await chrome.storage.local.get(KEYS.BOOKMARKS);
  return (res[KEYS.BOOKMARKS] as Bookmark[] | undefined) || [];
}

export async function saveBookmarks(bookmarks: Bookmark[]): Promise<void> {
  await chrome.storage.local.set({ [KEYS.BOOKMARKS]: bookmarks });
}

export async function getCollections(): Promise<Collection[]> {
  const res = await chrome.storage.local.get(KEYS.COLLECTIONS);
  const cols = res[KEYS.COLLECTIONS] as Collection[] | undefined;
  if (!cols || cols.length === 0) {
    await chrome.storage.local.set({ [KEYS.COLLECTIONS]: DEFAULT_EXT_COLLECTIONS });
    return DEFAULT_EXT_COLLECTIONS;
  }
  return cols;
}

export async function getPreferences(): Promise<ExtensionPreferences> {
  const res = await chrome.storage.local.get(KEYS.PREFERENCES);
  const stored = res[KEYS.PREFERENCES] as Partial<ExtensionPreferences> | undefined;
  return { ...DEFAULT_EXT_PREFERENCES, ...stored };
}

export async function savePreferences(patch: Partial<ExtensionPreferences>): Promise<ExtensionPreferences> {
  const current = await getPreferences();
  const next = { ...current, ...patch };
  await chrome.storage.local.set({ [KEYS.PREFERENCES]: next });
  return next;
}

export async function getSearchHistory(): Promise<SearchHistoryItem[]> {
  const res = await chrome.storage.local.get(KEYS.SEARCH_HISTORY);
  return (res[KEYS.SEARCH_HISTORY] as SearchHistoryItem[] | undefined) || [];
}

export async function addSearchHistory(query: string, engine: SearchEngineId): Promise<SearchHistoryItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return getSearchHistory();
  const list = await getSearchHistory();
  const filtered = list.filter((i) => i.query.toLowerCase() !== trimmed.toLowerCase());
  const next: SearchHistoryItem[] = [
    { id: crypto.randomUUID(), query: trimmed, engine, searchedAt: new Date().toISOString() },
    ...filtered,
  ].slice(0, 10);
  await chrome.storage.local.set({ [KEYS.SEARCH_HISTORY]: next });
  return next;
}

export async function clearExtSearchHistory(): Promise<void> {
  await chrome.storage.local.set({ [KEYS.SEARCH_HISTORY]: [] });
}

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  const res = await chrome.storage.local.get(KEYS.SYNC_QUEUE);
  return (res[KEYS.SYNC_QUEUE] as SyncQueueItem[] | undefined) || [];
}

export async function enqueueSync(
  entityType: SyncQueueItem['entityType'],
  entityId: string,
  operation: SyncQueueItem['operation'],
  payload: unknown
): Promise<void> {
  const queue = await getSyncQueue();
  queue.push({
    id: crypto.randomUUID(),
    entityType,
    entityId,
    operation,
    payload,
    createdAt: new Date().toISOString(),
    attempts: 0,
    lastError: null,
  });
  await chrome.storage.local.set({ [KEYS.SYNC_QUEUE]: queue });
}

export async function saveSyncQueue(queue: SyncQueueItem[]): Promise<void> {
  await chrome.storage.local.set({ [KEYS.SYNC_QUEUE]: queue });
}

export async function findDuplicateBookmark(url: string): Promise<Bookmark | undefined> {
  const bookmarks = await getBookmarks();
  const norm = normalizeUrl(url);
  return bookmarks.find((b) => !b.deletedAt && normalizeUrl(b.url) === norm);
}

export async function upsertBookmark(
  input: Partial<Bookmark> & { title: string; url: string }
): Promise<{ bookmark: Bookmark; isNew: boolean }> {
  const bookmarks = await getBookmarks();
  const now = new Date().toISOString();
  let domain = '';
  try {
    domain = new URL(input.url).hostname.replace(/^www\./, '');
  } catch {
    domain = '';
  }

  const existingIdx = input.id
    ? bookmarks.findIndex((b) => b.id === input.id)
    : bookmarks.findIndex((b) => !b.deletedAt && normalizeUrl(b.url) === normalizeUrl(input.url));

  if (existingIdx >= 0) {
    const updated: Bookmark = {
      ...bookmarks[existingIdx],
      ...input,
      domain: domain || bookmarks[existingIdx].domain,
      updatedAt: now,
    };
    bookmarks[existingIdx] = updated;
    await saveBookmarks(bookmarks);
    await enqueueSync('bookmark', updated.id, 'upsert', updated);
    return { bookmark: updated, isNew: false };
  }

  const created: Bookmark = {
    id: input.id || crypto.randomUUID(),
    userId: input.userId || 'local-user',
    title: input.title.trim() || domain || input.url,
    url: input.url.trim(),
    description: input.description || '',
    domain,
    favicon: input.favicon || (domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=64` : ''),
    thumbnail: input.thumbnail || '',
    collectionId: input.collectionId || 'col-general',
    tags: input.tags || [],
    isFavorite: Boolean(input.isFavorite),
    isArchived: Boolean(input.isArchived),
    sortOrder: bookmarks.length,
    openCount: 0,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: null,
    deletedAt: null,
  };
  bookmarks.unshift(created);
  await saveBookmarks(bookmarks);
  await enqueueSync('bookmark', created.id, 'upsert', created);
  return { bookmark: created, isNew: true };
}

export async function deleteBookmarkSoft(id: string): Promise<void> {
  const bookmarks = await getBookmarks();
  const idx = bookmarks.findIndex((b) => b.id === id);
  if (idx === -1) return;
  const now = new Date().toISOString();
  bookmarks[idx] = { ...bookmarks[idx], deletedAt: now, updatedAt: now };
  await saveBookmarks(bookmarks);
  await enqueueSync('bookmark', id, 'delete', { id, deletedAt: now });
}

export async function recordVisit(id: string): Promise<void> {
  const bookmarks = await getBookmarks();
  const idx = bookmarks.findIndex((b) => b.id === id);
  if (idx === -1) return;
  const now = new Date().toISOString();
  bookmarks[idx] = {
    ...bookmarks[idx],
    openCount: (bookmarks[idx].openCount || 0) + 1,
    lastOpenedAt: now,
    updatedAt: now,
  };
  await saveBookmarks(bookmarks);
  await enqueueSync('bookmark', id, 'upsert', bookmarks[idx]);
}

export async function setPendingContextAction(data: { url: string; title: string; description?: string } | null): Promise<void> {
  if (!data) {
    await chrome.storage.local.remove(KEYS.PENDING_CONTEXT_ACTION);
  } else {
    await chrome.storage.local.set({ [KEYS.PENDING_CONTEXT_ACTION]: data });
  }
}

export async function getPendingContextAction(): Promise<{ url: string; title: string; description?: string } | null> {
  const res = await chrome.storage.local.get(KEYS.PENDING_CONTEXT_ACTION);
  return (res[KEYS.PENDING_CONTEXT_ACTION] as { url: string; title: string; description?: string } | undefined) || null;
}
