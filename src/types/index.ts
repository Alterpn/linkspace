export type PageRoute =
  | 'overview'
  | 'all'
  | 'favorites'
  | 'collections'
  | 'recent'
  | 'analytics'
  | 'archived'
  | 'trash'
  | 'settings';

export type ThemePreset = 'midnight' | 'aurora' | 'ocean' | 'violet' | 'graphite';

export type ViewMode = 'grid' | 'list';
export type DensityMode = 'comfortable' | 'compact';

export interface Bookmark {
  id: string;
  userId: string;
  title: string;
  url: string;
  description: string;
  domain: string;
  favicon: string;
  thumbnail: string;
  collectionId: string;
  tags: string[];
  isFavorite: boolean;
  isArchived: boolean;
  sortOrder: number;
  openCount: number;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string | null;
  deletedAt: string | null;
}

export interface Collection {
  id: string;
  userId: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface VisitEvent {
  id: string;
  bookmarkId: string;
  collectionId: string;
  visitedAt: string;
}

export interface SearchHistoryItem {
  id: string;
  query: string;
  engine?: SearchEngineId;
  searchedAt: string;
}

export type BackgroundMode = 'default' | 'upload' | 'url' | 'preset' | 'solid' | 'gradient';
export type BackgroundPosition = 'center' | 'top' | 'bottom' | 'left' | 'right';
export type BackgroundSize = 'cover' | 'contain';
export type BackgroundAttachment = 'fixed' | 'scroll';
export type SearchEngineId = 'google' | 'bing' | 'duckduckgo' | 'brave' | 'wikipedia' | 'youtube';

export interface BackgroundStudioConfig {
  mode: BackgroundMode;
  imageUrl: string;
  presetId: string;
  solidColor: string;
  gradientValue: string;
  brightness: number; // 0.2 - 1.8
  blur: number; // 0 - 24
  overlayOpacity: number; // 0 - 0.9
  saturation: number; // 0 - 2
  scale: number; // 1 - 1.5
  position: BackgroundPosition;
  size: BackgroundSize;
  attachment: BackgroundAttachment;
}

export interface GlassEffectsConfig {
  cardOpacity: number; // 0.02 - 0.25
  sidebarOpacity: number; // 0.4 - 0.95
  glassBlur: number; // 0 - 32
  borderOpacity: number; // 0.04 - 0.3
  shadowIntensity: number; // 0 - 1
}

export interface BackgroundAsset {
  id: string;
  blob: Blob;
  mimeType: string;
  fileName: string;
  size: number;
  updatedAt: string;
}

export interface UserPreferences {
  id: string;
  theme: ThemePreset;
  accentColor: string;
  sidebarBg: string;
  bgPrimary: string;
  bgSecondary: string;
  glassTransparency: number; // 0.02 - 0.14
  borderRadius: number; // 8 - 24
  wallpaper: string; // 'none' | 'aurora' | 'mesh' | 'dots' | custom CSS URL
  backgroundStudio?: BackgroundStudioConfig;
  glassEffects?: GlassEffectsConfig;
  defaultSearchEngine?: SearchEngineId;
  viewMode: ViewMode;
  density: DensityMode;
  defaultLandingPage: PageRoute;
  sidebarCollapsed: boolean;
  updatedAt: string;
}

export interface SyncQueueItem {
  id: string;
  entityType: 'bookmark' | 'collection' | 'preference';
  entityId: string;
  operation: 'upsert' | 'delete';
  payload: unknown;
  createdAt: string;
  attempts: number;
  lastError: string | null;
}

export interface MetadataResult {
  title: string;
  description: string;
  favicon: string;
  thumbnail: string;
  domain: string;
  url: string;
  source: 'remote' | 'fallback';
  warning?: string;
}

export interface BackupPayload {
  app: 'LINKSPACE';
  version: number;
  exportedAt: string;
  bookmarks: Bookmark[];
  collections: Collection[];
  visitEvents: VisitEvent[];
  preferences: UserPreferences | null;
}
