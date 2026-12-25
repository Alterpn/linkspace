import React, { useEffect, useState } from 'react';
import {
  Search,
  RefreshCw,
  Settings,
  Star,
  Clock,
  Globe,
  Trash2,
  ArrowUpRight,
  LayoutDashboard,
  User,
} from 'lucide-react';
import type { Bookmark, Collection, SearchEngineId, SearchHistoryItem } from '../../../src/types';
import { SEARCH_ENGINES, buildSearchUrl } from '../../../src/services/searchService';
import { PRESET_WALLPAPERS } from '../../../src/utils/wallpapers';
import {
  addSearchHistory,
  clearExtSearchHistory,
  DEFAULT_EXT_PREFERENCES,
  getBookmarks,
  getCollections,
  getPreferences,
  getSearchHistory,
  recordVisit,
  savePreferences,
  type ExtensionPreferences,
} from '../storage/chromeStorage';
import { getCurrentUser, syncNow } from '../services/syncEngine';

export const NewTab: React.FC = () => {
  const [prefs, setPrefs] = useState<ExtensionPreferences>(DEFAULT_EXT_PREFERENCES);
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [history, setHistory] = useState<SearchHistoryItem[]>([]);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [activeCol, setActiveCol] = useState<string>('all');
  const [syncing, setSyncing] = useState(false);
  const [now, setNow] = useState(new Date());

  const loadAll = async () => {
    const [p, b, c, h, u] = await Promise.all([
      getPreferences(),
      getBookmarks(),
      getCollections(),
      getSearchHistory(),
      getCurrentUser(),
    ]);
    setPrefs(p);
    setBookmarks(b.filter((item) => !item.deletedAt && !item.isArchived));
    setCollections(c.filter((col) => !col.deletedAt));
    setHistory(h);
    setUserEmail(u?.email ?? null);
  };

  useEffect(() => {
    loadAll();
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleSearch = async (qOverride?: string) => {
    const q = (qOverride ?? query).trim();
    if (!q) return;
    const nextHistory = await addSearchHistory(q, prefs.defaultSearchEngine);
    setHistory(nextHistory);
    setShowHistory(false);
    const url = buildSearchUrl(prefs.defaultSearchEngine, q);
    chrome.tabs.create({ url });
  };

  const handleSync = async () => {
    setSyncing(true);
    await syncNow();
    await loadAll();
    setSyncing(false);
  };

  const handleOpenBookmark = async (b: Bookmark) => {
    await recordVisit(b.id);
    chrome.tabs.create({ url: b.url });
  };

  const getBgStyle = (): React.CSSProperties => {
    const base: React.CSSProperties = {
      filter: `brightness(${prefs.backgroundBrightness}) blur(${prefs.backgroundBlur}px)`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
    if (prefs.backgroundMode === 'upload' && prefs.backgroundDataUrl) {
      return { ...base, backgroundImage: `url("${prefs.backgroundDataUrl}")` };
    }
    if (prefs.backgroundMode === 'preset') {
      const preset = PRESET_WALLPAPERS.find((p) => p.id === prefs.backgroundPresetId) || PRESET_WALLPAPERS[0];
      return { ...base, backgroundImage: preset.cssBackground };
    }
    if (prefs.backgroundMode === 'solid') {
      return { ...base, backgroundColor: prefs.backgroundSolidColor };
    }
    if (prefs.backgroundMode === 'gradient') {
      return { ...base, backgroundImage: prefs.backgroundGradient };
    }
    return {
      ...base,
      background:
        'radial-gradient(600px circle at 15% 15%, rgba(99, 102, 241, 0.18), transparent 60%), radial-gradient(500px circle at 85% 85%, rgba(56, 189, 248, 0.12), transparent 60%), #080B14',
    };
  };

  const favorites = bookmarks.filter((b) => b.isFavorite).slice(0, 8);
  const recent = bookmarks
    .filter((b) => activeCol === 'all' || b.collectionId === activeCol)
    .slice(0, 12);

  return (
    <div className="relative min-h-screen text-slate-100 overflow-x-hidden">
      {/* Background Layer */}
      <div className="fixed inset-0 z-0 pointer-events-none" style={getBgStyle()} />
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{ backgroundColor: `rgba(4, 7, 15, ${prefs.overlayOpacity})` }}
      />

      <div className="relative z-10 max-w-6xl mx-auto px-6 py-6 space-y-10">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {prefs.showClock && (
              <div className="text-3xl font-bold tracking-tight">
                {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </div>
            )}
            {prefs.showDate && (
              <div className="text-xs text-slate-300">
                {now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="glass-panel px-3 py-1.5 flex items-center gap-2 text-xs text-slate-300">
              <User className="w-3.5 h-3.5 text-indigo-400" />
              <span>{userEmail || 'Local Mode'}</span>
            </div>
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="glass-panel px-3 py-1.5 flex items-center gap-1.5 text-xs text-slate-200 hover:bg-white/10 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-indigo-400' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync'}</span>
            </button>
            <button
              type="button"
              onClick={() => chrome.tabs.create({ url: prefs.dashboardUrl })}
              className="glass-panel px-3 py-1.5 flex items-center gap-1.5 text-xs text-slate-200 hover:bg-white/10 transition"
            >
              <LayoutDashboard className="w-3.5 h-3.5 text-sky-400" />
              <span>Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => chrome.runtime.openOptionsPage()}
              className="glass-panel p-2 text-slate-200 hover:bg-white/10 transition"
              title="New Tab Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Center Search */}
        <section className="max-w-2xl mx-auto pt-4 relative">
          <div
            className="glass-panel p-2.5 flex items-center gap-2.5 shadow-2xl"
            style={{ background: `rgba(255, 255, 255, ${prefs.glassOpacity})` }}
          >
            <select
              value={prefs.defaultSearchEngine}
              onChange={async (e) => {
                const next = await savePreferences({ defaultSearchEngine: e.target.value as SearchEngineId });
                setPrefs(next);
              }}
              className="bg-white/10 border border-white/10 rounded-xl px-3 py-2 text-xs font-medium text-white outline-none"
            >
              {SEARCH_ENGINES.map((eng) => (
                <option key={eng.id} value={eng.id} className="bg-slate-900">
                  {eng.name}
                </option>
              ))}
            </select>
            <div className="flex-1 flex items-center gap-2 px-2">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onFocus={() => setShowHistory(true)}
                onBlur={() => setTimeout(() => setShowHistory(false), 180)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSearch();
                }}
                placeholder="Search the web..."
                className="w-full bg-transparent text-sm text-white placeholder:text-slate-400 outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => handleSearch()}
              className="glass-btn-primary px-4 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5"
            >
              <span>Search</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {showHistory && history.length > 0 && (
            <div className="absolute left-0 right-0 mt-2 glass-panel bg-slate-950/90 p-3 space-y-1.5 z-30">
              <div className="flex items-center justify-between px-2 text-[11px] text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3 h-3" /> Recent Searches
                </span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={async () => {
                    await clearExtSearchHistory();
                    setHistory([]);
                  }}
                  className="text-rose-400 hover:text-rose-300 flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Clear
                </button>
              </div>
              {history.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSearch(h.query)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-white/10 flex items-center justify-between"
                >
                  <span>{h.query}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-500" />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Favorites */}
        {favorites.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-amber-400" /> Favorites
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {favorites.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleOpenBookmark(b)}
                  className="glass-panel p-3 flex items-center gap-3 hover:bg-white/10 transition text-left"
                  style={{ background: `rgba(255, 255, 255, ${prefs.glassOpacity})` }}
                >
                  {b.favicon ? (
                    <img src={b.favicon} alt="" className="w-5 h-5 rounded shrink-0" />
                  ) : (
                    <Globe className="w-5 h-5 text-slate-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">{b.title}</p>
                    <p className="text-[10px] text-slate-400 truncate">{b.domain}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Recent & Collections */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Bookmarks
            </h2>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveCol('all')}
                className={`px-2.5 py-1 rounded-lg text-xs transition ${
                  activeCol === 'all' ? 'bg-indigo-500/30 text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                All
              </button>
              {collections.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCol(c.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs transition ${
                    activeCol === c.id ? 'bg-indigo-500/30 text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>

          {recent.length === 0 ? (
            <div className="glass-panel p-8 text-center text-xs text-slate-400">
              No bookmarks yet. Click the LINKSPACE extension icon to save your first page!
            </div>
          ) : (
            <div
              className={
                prefs.bookmarkLayout === 'compact'
                  ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5'
              }
            >
              {recent.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleOpenBookmark(b)}
                  className="glass-panel p-3.5 flex items-start gap-3 hover:bg-white/10 transition text-left"
                  style={{ background: `rgba(255, 255, 255, ${prefs.glassOpacity})` }}
                >
                  {b.favicon ? (
                    <img src={b.favicon} alt="" className="w-5 h-5 rounded mt-0.5 shrink-0" />
                  ) : (
                    <Globe className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-white truncate">{b.title}</p>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{b.domain || b.url}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
