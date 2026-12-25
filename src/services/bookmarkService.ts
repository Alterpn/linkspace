import { db, DEFAULT_USER_ID } from '../database/dexie';
import type { Bookmark, Collection } from '../types';
import { extractDomain, getFaviconFallback, normalizeUrl } from '../utils/url';
import { queueSync } from './syncService';

export async function findDuplicateBookmark(rawUrl: string, excludeId?: string): Promise<Bookmark | undefined> {
  try {
    const normalized = normalizeUrl(rawUrl).toLowerCase();
    const all = await db.bookmarks.filter((b) => !b.deletedAt && b.id !== excludeId).toArray();
    return all.find((b) => b.url.toLowerCase() === normalized);
  } catch {
    return undefined;
  }
}

export async function createBookmark(input: {
  title: string;
  url: string;
  description?: string;
  collectionId: string;
  tags?: string[];
  favicon?: string;
  thumbnail?: string;
  isFavorite?: boolean;
  isArchived?: boolean;
  userId?: string;
}): Promise<Bookmark> {
  const safeUrl = normalizeUrl(input.url);
  const domain = extractDomain(safeUrl);
  const now = new Date().toISOString();
  const count = await db.bookmarks.count();

  const bookmark: Bookmark = {
    id: crypto.randomUUID(),
    userId: input.userId || DEFAULT_USER_ID,
    title: input.title.trim() || domain || safeUrl,
    url: safeUrl,
    description: (input.description || '').trim(),
    domain,
    favicon: input.favicon?.trim() || getFaviconFallback(domain),
    thumbnail: input.thumbnail?.trim() || '',
    collectionId: input.collectionId || 'col-general',
    tags: Array.from(new Set((input.tags || []).map((t) => t.trim()).filter(Boolean))),
    isFavorite: Boolean(input.isFavorite),
    isArchived: Boolean(input.isArchived),
    sortOrder: count,
    openCount: 0,
    createdAt: now,
    updatedAt: now,
    lastOpenedAt: null,
    deletedAt: null,
  };

  await db.bookmarks.put(bookmark);
  await queueSync('bookmark', bookmark.id, 'upsert', bookmark);
  return bookmark;
}

export async function updateBookmark(
  id: string,
  patch: Partial<Omit<Bookmark, 'id' | 'createdAt'>>
): Promise<Bookmark | undefined> {
  const existing = await db.bookmarks.get(id);
  if (!existing) return undefined;

  const safeUrl = patch.url !== undefined ? normalizeUrl(patch.url) : existing.url;
  const domain = patch.url !== undefined ? extractDomain(safeUrl) : existing.domain;

  const updated: Bookmark = {
    ...existing,
    ...patch,
    url: safeUrl,
    domain,
    updatedAt: new Date().toISOString(),
  };
  await db.bookmarks.put(updated);
  await queueSync('bookmark', updated.id, 'upsert', updated);
  return updated;
}

export async function softDeleteBookmark(id: string): Promise<void> {
  await updateBookmark(id, { deletedAt: new Date().toISOString() });
}

export async function restoreBookmark(id: string): Promise<void> {
  await updateBookmark(id, { deletedAt: null });
}

export async function permanentlyDeleteBookmark(id: string): Promise<void> {
  await db.bookmarks.delete(id);
  await queueSync('bookmark', id, 'delete', { id });
}

export async function recordBookmarkVisit(id: string): Promise<void> {
  const existing = await db.bookmarks.get(id);
  if (!existing) return;
  const now = new Date().toISOString();
  const updated: Bookmark = {
    ...existing,
    openCount: existing.openCount + 1,
    lastOpenedAt: now,
    updatedAt: now,
  };
  await db.bookmarks.put(updated);
  await db.visitEvents.put({
    id: crypto.randomUUID(),
    bookmarkId: id,
    collectionId: existing.collectionId,
    visitedAt: now,
  });
  await queueSync('bookmark', updated.id, 'upsert', updated);
}

export async function duplicateBookmark(id: string): Promise<Bookmark | undefined> {
  const existing = await db.bookmarks.get(id);
  if (!existing) return undefined;
  return createBookmark({
    title: `${existing.title} (Copy)`,
    url: existing.url,
    description: existing.description,
    collectionId: existing.collectionId,
    tags: [...existing.tags],
    favicon: existing.favicon,
    thumbnail: existing.thumbnail,
    isFavorite: existing.isFavorite,
    isArchived: existing.isArchived,
    userId: existing.userId,
  });
}

export async function reorderBookmarks(orderedIds: string[]): Promise<void> {
  const now = new Date().toISOString();
  await db.transaction('rw', db.bookmarks, async () => {
    for (let i = 0; i < orderedIds.length; i++) {
      await db.bookmarks.update(orderedIds[i], { sortOrder: i, updatedAt: now });
    }
  });
}

export async function createCollection(input: {
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  userId?: string;
}): Promise<Collection> {
  const now = new Date().toISOString();
  const count = await db.collections.count();
  const collection: Collection = {
    id: crypto.randomUUID(),
    userId: input.userId || DEFAULT_USER_ID,
    name: input.name.trim(),
    description: (input.description || '').trim(),
    icon: input.icon || 'Folder',
    color: input.color || '#6366F1',
    sortOrder: count,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  await db.collections.put(collection);
  await queueSync('collection', collection.id, 'upsert', collection);
  return collection;
}

export async function updateCollection(
  id: string,
  patch: Partial<Omit<Collection, 'id' | 'createdAt'>>
): Promise<Collection | undefined> {
  const existing = await db.collections.get(id);
  if (!existing) return undefined;
  const updated: Collection = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  await db.collections.put(updated);
  await queueSync('collection', updated.id, 'upsert', updated);
  return updated;
}

export async function deleteCollection(id: string, fallbackCollectionId = 'col-general'): Promise<void> {
  const now = new Date().toISOString();
  const affected = await db.bookmarks.where('collectionId').equals(id).toArray();
  for (const b of affected) {
    if (b.collectionId !== fallbackCollectionId) {
      await updateBookmark(b.id, { collectionId: fallbackCollectionId });
    }
  }
  await db.collections.update(id, { deletedAt: now, updatedAt: now });
  await queueSync('collection', id, 'delete', { id });
}
