import Dexie, { type Table } from 'dexie';
import type {
  Bookmark,
  Collection,
  VisitEvent,
  SearchHistoryItem,
  UserPreferences,
  SyncQueueItem,
  BackgroundAsset,
  BackgroundStudioConfig,
  GlassEffectsConfig,
} from '../types';

export const DEFAULT_USER_ID = 'local-user';

export const DEFAULT_BACKGROUND_STUDIO: BackgroundStudioConfig = {
  mode: 'default',
  imageUrl: '',
  presetId: 'midnight-space',
  solidColor: '#080B14',
  gradientValue: 'linear-gradient(135deg, #080B14 0%, #1e1b4b 50%, #0f172a 100%)',
  brightness: 1,
  blur: 0,
  overlayOpacity: 0.35,
  saturation: 1,
  scale: 1,
  position: 'center',
  size: 'cover',
  attachment: 'fixed',
};

export const DEFAULT_GLASS_EFFECTS: GlassEffectsConfig = {
  cardOpacity: 0.045,
  sidebarOpacity: 0.78,
  glassBlur: 16,
  borderOpacity: 0.09,
  shadowIntensity: 0.35,
};

export const DEFAULT_COLLECTIONS: Omit<Collection, 'createdAt' | 'updatedAt'>[] = [
  { id: 'col-general', userId: DEFAULT_USER_ID, name: 'General', description: 'Everyday websites and quick links', icon: 'Globe', color: '#6366F1', sortOrder: 0, deletedAt: null },
  { id: 'col-work', userId: DEFAULT_USER_ID, name: 'Work', description: 'Productivity, docs, and project tools', icon: 'Briefcase', color: '#38BDF8', sortOrder: 1, deletedAt: null },
  { id: 'col-education', userId: DEFAULT_USER_ID, name: 'Education', description: 'Courses, documentation, and research', icon: 'GraduationCap', color: '#22C55E', sortOrder: 2, deletedAt: null },
  { id: 'col-entertainment', userId: DEFAULT_USER_ID, name: 'Entertainment', description: 'Media, videos, and leisure', icon: 'PlayCircle', color: '#F59E0B', sortOrder: 3, deletedAt: null },
  { id: 'col-technology', userId: DEFAULT_USER_ID, name: 'Technology', description: 'Engineering blogs, repos, and news', icon: 'Cpu', color: '#A78BFA', sortOrder: 4, deletedAt: null },
];

export const DEFAULT_PREFERENCES: UserPreferences = {
  id: 'default',
  theme: 'midnight',
  accentColor: '#6366F1',
  sidebarBg: 'rgba(13, 18, 32, 0.78)',
  bgPrimary: '#080B14',
  bgSecondary: '#0D1220',
  glassTransparency: 0.045,
  borderRadius: 16,
  wallpaper: 'none',
  backgroundStudio: DEFAULT_BACKGROUND_STUDIO,
  glassEffects: DEFAULT_GLASS_EFFECTS,
  defaultSearchEngine: 'google',
  viewMode: 'grid',
  density: 'comfortable',
  defaultLandingPage: 'overview',
  sidebarCollapsed: false,
  updatedAt: new Date().toISOString(),
};

class LinkspaceDB extends Dexie {
  bookmarks!: Table<Bookmark, string>;
  collections!: Table<Collection, string>;
  visitEvents!: Table<VisitEvent, string>;
  searchHistory!: Table<SearchHistoryItem, string>;
  preferences!: Table<UserPreferences, string>;
  syncQueue!: Table<SyncQueueItem, string>;
  backgroundAssets!: Table<BackgroundAsset, string>;

  constructor() {
    super('linkspace_db');
    this.version(1).stores({
      bookmarks: 'id, userId, url, domain, collectionId, isFavorite, isArchived, sortOrder, createdAt, updatedAt, lastOpenedAt, deletedAt',
      collections: 'id, userId, name, sortOrder, updatedAt, deletedAt',
      visitEvents: 'id, bookmarkId, collectionId, visitedAt',
      searchHistory: 'id, query, searchedAt',
      preferences: 'id',
      syncQueue: 'id, entityType, entityId, operation, createdAt',
    });
    this.version(2).stores({
      bookmarks: 'id, userId, url, domain, collectionId, isFavorite, isArchived, sortOrder, createdAt, updatedAt, lastOpenedAt, deletedAt',
      collections: 'id, userId, name, sortOrder, updatedAt, deletedAt',
      visitEvents: 'id, bookmarkId, collectionId, visitedAt',
      searchHistory: 'id, query, searchedAt',
      preferences: 'id',
      syncQueue: 'id, entityType, entityId, operation, createdAt',
      backgroundAssets: 'id, updatedAt',
    });
  }
}

export const db = new LinkspaceDB();

export async function initializeDatabase(): Promise<void> {
  const existingCollections = await db.collections.count();
  if (existingCollections === 0) {
    const now = new Date().toISOString();
    await db.collections.bulkAdd(
      DEFAULT_COLLECTIONS.map((col) => ({
        ...col,
        createdAt: now,
        updatedAt: now,
      }))
    );
  }
  const existingPrefs = await db.preferences.get('default');
  if (!existingPrefs) {
    await db.preferences.put({ ...DEFAULT_PREFERENCES, updatedAt: new Date().toISOString() });
  }
}
