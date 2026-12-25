import React, { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  Bookmark as BookmarkIcon,
  Star,
  FolderKanban,
  Clock,
  BarChart3,
  Archive,
  Trash2,
  Settings as SettingsIcon,
  Plus,
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  Wifi,
  WifiOff,
  Cloud,
  ExternalLink,
  X,
  Download,
  Upload,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { db, initializeDatabase, DEFAULT_PREFERENCES } from './database/dexie';
import type { Bookmark, PageRoute, ThemePreset, UserPreferences } from './types';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { BookmarkModal } from './components/bookmarks/BookmarkModal';
import { BookmarkGrid } from './components/bookmarks/BookmarkGrid';
import { CommandPalette } from './components/ui/CommandPalette';
import { BackgroundLayer } from './components/background/BackgroundLayer';
import { BackgroundStudio } from './components/settings/BackgroundStudio';
import { CloudSyncPanel } from './components/settings/CloudSyncPanel';
import { WebSearchBar } from './components/search/WebSearchBar';
import { applyPreferencesToDOM, THEME_PRESETS } from './utils/themes';
import { createCollection, deleteCollection, recordBookmarkVisit } from './services/bookmarkService';
import { downloadBackup, restoreBackup, validateBackupPayload } from './services/backupService';
import {
  commitImportedRecords,
  downloadTextFile,
  exportBookmarksToCSV,
  exportBookmarksToHTML,
  exportBookmarksToJSON,
  parseImportFile,
} from './services/importExportService';
import { isSupabaseConfigured, supabase } from './services/supabaseClient';
import { performFullOrIncrementalSync, subscribeToRealtimeSync } from './services/syncService';
import type { User } from '@supabase/supabase-js';
import { openExternalUrl } from './utils/url';

const NAV_ITEMS: { id: PageRoute; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'all', label: 'All Bookmarks', icon: BookmarkIcon },
  { id: 'favorites', label: 'Favorites', icon: Star },
  { id: 'collections', label: 'Collections', icon: FolderKanban },
  { id: 'recent', label: 'Recent', icon: Clock },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'archived', label: 'Archived', icon: Archive },
  { id: 'trash', label: 'Trash', icon: Trash2 },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

function LinkspaceShell() {
  const { showToast } = useToast();
  const [route, setRoute] = useState<PageRoute>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBookmark, setEditingBookmark] = useState<Bookmark | null>(null);
  const [previewBookmark, setPreviewBookmark] = useState<Bookmark | null>(null);
  const [online, setOnline] = useState(navigator.onLine);
  const [newColName, setNewColName] = useState('');
  const [newColColor, setNewColColor] = useState('#6366F1');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const webSearchInputRef = useRef<HTMLInputElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const bookmarks = useLiveQuery(() => db.bookmarks.orderBy('sortOrder').toArray(), []) || [];
  const collections = useLiveQuery(() => db.collections.orderBy('sortOrder').toArray(), []) || [];
  const prefs = useLiveQuery(() => db.preferences.get('default'), []) || DEFAULT_PREFERENCES;
  const pendingSyncCount = useLiveQuery(() => db.syncQueue.count(), []) || 0;

  useEffect(() => {
    initializeDatabase();
  }, []);

  const handleSyncNow = async (targetUserId?: string) => {
    const uid = targetUserId || user?.id;
    if (!uid || !isSupabaseConfigured || !navigator.onLine) return;
    setSyncing(true);
    try {
      await performFullOrIncrementalSync(uid);
      setLastSyncedAt(new Date().toISOString());
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let unsubRealtime: (() => void) | null = null;

    supabase.auth.getUser().then(({ data }) => {
      const u = data.user ?? null;
      setUser(u);
      if (u) {
        handleSyncNow(u.id);
        unsubRealtime = subscribeToRealtimeSync(u.id, () => {
          setLastSyncedAt(new Date().toISOString());
        });
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      unsubRealtime?.();
      unsubRealtime = null;
      if (u) {
        handleSyncNow(u.id);
        unsubRealtime = subscribeToRealtimeSync(u.id, () => {
          setLastSyncedAt(new Date().toISOString());
        });
      }
    });

    return () => {
      unsubRealtime?.();
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    applyPreferencesToDOM(prefs);
  }, [prefs]);

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (mod && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setEditingBookmark(null);
        setModalOpen(true);
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setRoute('overview');
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      } else if (e.key === '/' && !inInput) {
        e.preventDefault();
        if (webSearchInputRef.current) {
          webSearchInputRef.current.focus();
        } else {
          setRoute('overview');
          setTimeout(() => webSearchInputRef.current?.focus(), 50);
        }
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setModalOpen(false);
        setPreviewBookmark(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeBookmarks = bookmarks.filter((b) => !b.deletedAt && !b.isArchived);
  const archivedBookmarks = bookmarks.filter((b) => !b.deletedAt && b.isArchived);
  const trashedBookmarks = bookmarks.filter((b) => Boolean(b.deletedAt));
  const favoriteBookmarks = activeBookmarks.filter((b) => b.isFavorite);
  const activeCollections = collections.filter((c) => !c.deletedAt);
  const totalVisits = bookmarks.reduce((sum, b) => sum + (b.openCount || 0), 0);

  const visibleBookmarks = (() => {
    switch (route) {
      case 'favorites':
        return favoriteBookmarks;
      case 'archived':
        return archivedBookmarks;
      case 'trash':
        return trashedBookmarks;
      case 'recent':
        return [...activeBookmarks].sort((a, b) =>
          (b.lastOpenedAt || b.createdAt).localeCompare(a.lastOpenedAt || a.createdAt)
        );
      case 'collections':
        return selectedCollectionId
          ? activeBookmarks.filter((b) => b.collectionId === selectedCollectionId)
          : activeBookmarks;
      default:
        return activeBookmarks;
    }
  })();

  const collectionChartData = activeCollections.map((c) => ({
    name: c.name,
    count: activeBookmarks.filter((b) => b.collectionId === c.id).length,
    color: c.color,
  }));

  const updatePreferences = async (patch: Partial<UserPreferences>) => {
    await db.preferences.put({
      ...prefs,
      ...patch,
      updatedAt: new Date().toISOString(),
    });
  };

  const updateThemePreset = async (preset: ThemePreset) => {
    const t = THEME_PRESETS[preset];
    await db.preferences.put({
      ...prefs,
      theme: preset,
      bgPrimary: t.bgPrimary,
      bgSecondary: t.bgSecondary,
      accentColor: t.accentColor,
      sidebarBg: t.sidebarBg,
      updatedAt: new Date().toISOString(),
    });
    showToast(`Theme set to ${t.label}`);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const records = parseImportFile(file.name, text);
      const existingUrls = new Set(activeBookmarks.map((b) => b.url.toLowerCase()));
      const result = await commitImportedRecords(records, existingUrls, true);
      showToast(`Imported ${result.imported}, skipped ${result.skipped}, failed ${result.failed}`);
    } catch {
      showToast('Failed to parse import file', 'error');
    }
    e.target.value = '';
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const check = validateBackupPayload(text);
      if (!check.valid || !check.payload) {
        showToast(check.error || 'Invalid backup file', 'error');
        return;
      }
      const res = await restoreBackup(check.payload, 'merge');
      showToast(`Restored ${res.bookmarksRestored} bookmarks & ${res.collectionsRestored} collections`);
    } catch {
      showToast('Backup restore failed', 'error');
    }
    e.target.value = '';
  };

  return (
    <div className="relative min-h-screen flex overflow-hidden">
      <BackgroundLayer config={prefs.backgroundStudio} />

      {/* Sidebar */}
      <aside
        className={`relative z-20 flex flex-col border-r border-white/[0.08] backdrop-blur-xl transition-all duration-300 shrink-0 ${
          sidebarOpen ? 'w-60' : 'w-[72px]'
        }`}
        style={{ background: 'var(--sidebar-bg)' }}
      >
        <div className="h-16 px-4 flex items-center justify-between border-b border-white/[0.06]">
          {sidebarOpen && (
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-[#6366F1]/20 border border-[#6366F1]/40 flex items-center justify-center text-[#818CF8] font-bold text-sm">
                L
              </div>
              <span className="font-semibold tracking-tight text-sm truncate">LINKSPACE</span>
            </div>
          )}
          <button
            onClick={() => setSidebarOpen((v) => !v)}
            className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition mx-auto"
            aria-label="Toggle sidebar"
          >
            {sidebarOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setRoute(item.id);
                  if (item.id !== 'collections') setSelectedCollectionId(null);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition ${
                  active
                    ? 'bg-white/[0.09] text-white font-medium border border-white/[0.08]'
                    : 'text-[#94A3B8] hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {sidebarOpen && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {sidebarOpen && (
          <div className="p-3 border-t border-white/[0.06] text-xs text-[#94A3B8] flex items-center gap-2">
            {online ? (
              <Wifi className="w-3.5 h-3.5 text-[#22C55E]" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-[#F59E0B]" />
            )}
            <span>{isSupabaseConfigured ? (online ? 'Cloud Ready' : 'Offline Mode') : 'Local-First Mode'}</span>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        <header className="h-16 px-5 sm:px-6 border-b border-white/[0.06] flex items-center justify-between gap-4 backdrop-blur-md bg-[#080B14]/40 shrink-0">
          <button
            onClick={() => setSearchOpen(true)}
            className="flex-1 max-w-md flex items-center gap-2.5 px-3.5 py-2 rounded-xl glass-input text-sm text-[#94A3B8] hover:text-white text-left"
          >
            <Search className="w-4 h-4 shrink-0" />
            <span className="flex-1 truncate">Search bookmarks...</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] rounded bg-white/10 text-[#CBD5E1]">
              Ctrl+K
            </kbd>
          </button>

          <div className="flex items-center gap-2.5">
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs bg-white/[0.04] border border-white/[0.08] text-[#94A3B8]">
              <Cloud className="w-3.5 h-3.5 text-[#38BDF8]" />
              {isSupabaseConfigured ? 'Supabase' : 'Local Only'}
            </span>
            <button
              onClick={() => {
                setEditingBookmark(null);
                setModalOpen(true);
              }}
              className="glass-btn-primary flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add Bookmark</span>
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-5 sm:p-6 lg:p-8">
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="max-w-7xl mx-auto space-y-6"
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC] capitalize">
                  {route === 'overview' ? 'Overview' : route.replace('-', ' ')}
                </h1>
                <p className="text-sm text-[#94A3B8] mt-1">
                  {route === 'overview'
                    ? new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
                    : `${visibleBookmarks.length} item${visibleBookmarks.length === 1 ? '' : 's'}`}
                </p>
              </div>
              {(route === 'all' || route === 'favorites' || route === 'recent' || route === 'collections') && (
                <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
                  {(['grid', 'list'] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => db.preferences.put({ ...prefs, viewMode: m, updatedAt: new Date().toISOString() })}
                      className={`px-3 py-1.5 rounded-lg text-xs capitalize transition ${
                        prefs.viewMode === m ? 'bg-white/10 text-white' : 'text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {route === 'overview' && (
              <>
                <WebSearchBar
                  defaultEngine={prefs.defaultSearchEngine}
                  onChangeDefaultEngine={(engine) => updatePreferences({ defaultSearchEngine: engine })}
                  inputRef={webSearchInputRef}
                />
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Bookmarks', value: activeBookmarks.length, color: '#6366F1' },
                    { label: 'Collections', value: activeCollections.length, color: '#38BDF8' },
                    { label: 'Favorites', value: favoriteBookmarks.length, color: '#F59E0B' },
                    { label: 'Total Visits', value: totalVisits, color: '#22C55E' },
                  ].map((stat) => (
                    <div key={stat.label} className="glass-panel p-5">
                      <p className="text-xs text-[#94A3B8]">{stat.label}</p>
                      <p className="text-3xl font-semibold mt-2 tabular-nums" style={{ color: stat.color }}>
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>

                {activeBookmarks.length === 0 ? (
                  <div className="glass-panel p-12 text-center">
                    <h2 className="text-lg font-semibold text-[#F8FAFC]">Your personal web hub is ready</h2>
                    <p className="text-sm text-[#94A3B8] mt-2 max-w-md mx-auto">
                      Save your first website with smart metadata extraction, organize with collections, and access everything offline or synced via Supabase.
                    </p>
                    <button
                      onClick={() => {
                        setEditingBookmark(null);
                        setModalOpen(true);
                      }}
                      className="glass-btn-primary mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium"
                    >
                      <Plus className="w-4 h-4" />
                      Add Your First Bookmark
                    </button>
                  </div>
                ) : (
                  <BookmarkGrid
                    bookmarks={activeBookmarks.slice(0, 6)}
                    collections={activeCollections}
                    viewMode={prefs.viewMode}
                    onEdit={(b) => {
                      setEditingBookmark(b);
                      setModalOpen(true);
                    }}
                    onPreview={setPreviewBookmark}
                  />
                )}
              </>
            )}

            {route === 'collections' && (
              <div className="space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newColName.trim()) return;
                    await createCollection({ name: newColName, color: newColColor });
                    setNewColName('');
                    showToast('Collection created');
                  }}
                  className="glass-panel p-4 flex flex-wrap items-center gap-3"
                >
                  <input
                    type="text"
                    value={newColName}
                    onChange={(e) => setNewColName(e.target.value)}
                    placeholder="New collection name..."
                    className="glass-input flex-1 min-w-[180px] rounded-xl px-3.5 py-2 text-sm"
                  />
                  <input
                    type="color"
                    value={newColColor}
                    onChange={(e) => setNewColColor(e.target.value)}
                    className="w-10 h-9 rounded-lg bg-transparent border border-white/10 cursor-pointer"
                  />
                  <button type="submit" className="glass-btn-primary px-4 py-2 rounded-xl text-sm font-medium">
                    Create
                  </button>
                </form>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeCollections.map((c) => {
                    const count = activeBookmarks.filter((b) => b.collectionId === c.id).length;
                    const selected = selectedCollectionId === c.id;
                    return (
                      <div
                        key={c.id}
                        onClick={() => setSelectedCollectionId(selected ? null : c.id)}
                        className={`glass-panel p-4 cursor-pointer transition ${
                          selected ? 'border-[#6366F1]' : 'hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: c.color }} />
                            <h3 className="font-medium text-sm">{c.name}</h3>
                          </div>
                          {c.id !== 'col-general' && (
                            <button
                              onClick={async (e) => {
                                e.stopPropagation();
                                await deleteCollection(c.id);
                                showToast('Collection removed');
                              }}
                              className="text-[#94A3B8] hover:text-[#EF4444] p-1"
                              aria-label="Delete collection"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-[#94A3B8] mt-1">{count} bookmark{count === 1 ? '' : 's'}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {(route === 'all' || route === 'favorites' || route === 'recent' || route === 'archived' || route === 'trash' || route === 'collections') && (
              visibleBookmarks.length === 0 ? (
                <div className="glass-panel p-10 text-center text-sm text-[#94A3B8]">
                  Nothing here yet.
                </div>
              ) : (
                <BookmarkGrid
                  bookmarks={visibleBookmarks}
                  collections={activeCollections}
                  viewMode={prefs.viewMode}
                  isTrash={route === 'trash'}
                  onEdit={(b) => {
                    setEditingBookmark(b);
                    setModalOpen(true);
                  }}
                  onPreview={setPreviewBookmark}
                />
              )
            )}

            {route === 'analytics' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="glass-panel p-5">
                  <h2 className="text-sm font-semibold mb-4">Bookmarks by Collection</h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={collectionChartData}>
                        <XAxis dataKey="name" stroke="#94A3B8" fontSize={12} />
                        <YAxis stroke="#94A3B8" fontSize={12} allowDecimals={false} />
                        <Tooltip
                          contentStyle={{ background: '#0D1220', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }}
                        />
                        <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                          {collectionChartData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="glass-panel p-5">
                  <h2 className="text-sm font-semibold mb-4">Distribution</h2>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={collectionChartData} dataKey="count" nameKey="name" innerRadius={55} outerRadius={85}>
                          {collectionChartData.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{ background: '#0D1220', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {route === 'settings' && (
              <div className="space-y-6">
                <CloudSyncPanel
                  user={user}
                  pendingCount={pendingSyncCount}
                  lastSyncedAt={lastSyncedAt}
                  syncing={syncing}
                  onSyncNow={() => handleSyncNow()}
                />
                <BackgroundStudio prefs={prefs} onUpdatePrefs={updatePreferences} />
                <section className="glass-panel p-5 space-y-4">
                  <h2 className="text-sm font-semibold">Theme Presets</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {(Object.keys(THEME_PRESETS) as ThemePreset[]).map((key) => {
                      const t = THEME_PRESETS[key];
                      const active = prefs.theme === key;
                      return (
                        <button
                          key={key}
                          onClick={() => updateThemePreset(key)}
                          className={`p-3 rounded-xl border text-left transition ${
                            active ? 'border-[#6366F1] bg-white/[0.08]' : 'border-white/[0.08] hover:bg-white/[0.04]'
                          }`}
                        >
                          <div className="h-8 rounded-lg mb-2" style={{ background: t.swatch }} />
                          <span className="text-xs font-medium">{t.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="glass-panel p-5 space-y-4">
                  <h2 className="text-sm font-semibold">Import, Export & Backup</h2>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      onClick={() =>
                        downloadTextFile('linkspace-bookmarks.json', exportBookmarksToJSON(activeBookmarks, activeCollections), 'application/json')
                      }
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs"
                    >
                      <Download className="w-3.5 h-3.5" /> Export JSON
                    </button>
                    <button
                      onClick={() =>
                        downloadTextFile('linkspace-bookmarks.csv', exportBookmarksToCSV(activeBookmarks, activeCollections), 'text/csv')
                      }
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs"
                    >
                      <Download className="w-3.5 h-3.5" /> Export CSV
                    </button>
                    <button
                      onClick={() =>
                        downloadTextFile('linkspace-bookmarks.html', exportBookmarksToHTML(activeBookmarks, activeCollections), 'text/html')
                      }
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs"
                    >
                      <Download className="w-3.5 h-3.5" /> Export HTML
                    </button>
                    <label className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs cursor-pointer">
                      <Upload className="w-3.5 h-3.5" /> Import JSON/CSV/HTML
                      <input type="file" accept=".json,.csv,.html,.htm" onChange={handleImport} className="hidden" />
                    </label>
                    <button
                      onClick={() => downloadBackup()}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#6366F1]/20 hover:bg-[#6366F1]/30 border border-[#6366F1]/40 text-xs text-[#C7D2FE]"
                    >
                      <Download className="w-3.5 h-3.5" /> Full Backup
                    </button>
                    <label className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs cursor-pointer">
                      <Upload className="w-3.5 h-3.5" /> Restore Backup
                      <input type="file" accept=".json" onChange={handleRestoreBackup} className="hidden" />
                    </label>
                  </div>
                </section>

                <section className="glass-panel p-5 space-y-2 text-xs text-[#94A3B8]">
                  <h2 className="text-sm font-semibold text-[#F8FAFC]">Cloud Sync Status</h2>
                  <p>
                    {isSupabaseConfigured
                      ? 'Supabase credentials detected. Account sync and Edge Function metadata fetching are enabled.'
                      : 'Running in Local-First mode (IndexedDB). Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env to enable cloud synchronization.'}
                  </p>
                </section>
              </div>
            )}
          </motion.div>
        </main>
      </div>

      {/* Preview Modal */}
      {previewBookmark && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-lg glass-panel-solid p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-lg font-semibold truncate">{previewBookmark.title}</h3>
                <p className="text-xs text-[#94A3B8] truncate">{previewBookmark.url}</p>
              </div>
              <button onClick={() => setPreviewBookmark(null)} className="p-1.5 rounded-lg hover:bg-white/10 text-[#94A3B8]">
                <X className="w-4 h-4" />
              </button>
            </div>
            {previewBookmark.thumbnail && (
              <img src={previewBookmark.thumbnail} alt="" className="w-full h-44 object-cover rounded-xl border border-white/10" />
            )}
            <p className="text-sm text-[#CBD5E1]">
              {previewBookmark.description || 'No description saved for this bookmark.'}
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={async () => {
                  if (openExternalUrl(previewBookmark.url)) {
                    await recordBookmarkVisit(previewBookmark.id);
                  }
                }}
                className="glass-btn-primary flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium"
              >
                <ExternalLink className="w-4 h-4" /> Open Website
              </button>
            </div>
          </div>
        </div>
      )}

      <BookmarkModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        collections={activeCollections}
        editing={editingBookmark}
      />
      <CommandPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        bookmarks={bookmarks}
        collections={activeCollections}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <LinkspaceShell />
    </ToastProvider>
  );
}
