import React, { useEffect, useState } from 'react';
import {
  Bookmark as BookmarkIcon,
  Star,
  FolderKanban,
  Clock,
  Settings,
  RefreshCw,
  Plus,
  ExternalLink,
  Copy,
  Trash2,
  Archive,
  Search,
  Globe,
  CheckCircle2,
  AlertTriangle,
  LayoutDashboard,
} from 'lucide-react';
import type { Bookmark, Collection, SearchEngineId } from '../../../src/types';
import { SEARCH_ENGINES, buildSearchUrl } from '../../../src/services/searchService';
import {
  deleteBookmarkSoft,
  findDuplicateBookmark,
  getBookmarks,
  getCollections,
  getPendingContextAction,
  getPreferences,
  recordVisit,
  savePreferences,
  setPendingContextAction,
  upsertBookmark,
  type ExtensionPreferences,
  DEFAULT_EXT_PREFERENCES,
} from '../storage/chromeStorage';
import { syncNow } from '../services/syncEngine';

type PopupTab = 'recent' | 'favorites' | 'collections' | 'visited';

export const Popup: React.FC = () => {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [prefs, setPrefs] = useState<ExtensionPreferences>(DEFAULT_EXT_PREFERENCES);
  const [tab, setTab] = useState<PopupTab>('recent');
  const [selectedCol, setSelectedCol] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  // Save Current Page form state
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [formId, setFormId] = useState<string | undefined>(undefined);
  const [formUrl, setFormUrl] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formFavicon, setFormFavicon] = useState('');
  const [formCollectionId, setFormCollectionId] = useState('col-general');
  const [formTags, setFormTags] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [duplicateFound, setDuplicateFound] = useState<Bookmark | null>(null);

  const notify = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2600);
  };

  const loadData = async () => {
    const [b, c, p] = await Promise.all([getBookmarks(), getCollections(), getPreferences()]);
    setBookmarks(b.filter((item) => !item.deletedAt && !item.isArchived));
    setCollections(c.filter((col) => !col.deletedAt));
    setPrefs(p);
  };

  useEffect(() => {
    loadData();
    // Check if opened via context menu
    getPendingContextAction().then(async (pending) => {
      if (pending) {
        await setPendingContextAction(null);
        await openSaveFormWith(pending.url, pending.title, '', pending.description || '');
      }
    });
  }, []);

  const openSaveFormWith = async (url: string, title: string, favicon = '', description = '') => {
    const dup = await findDuplicateBookmark(url);
    if (dup) {
      setDuplicateFound(dup);
      setFormId(dup.id);
      setFormUrl(dup.url);
      setFormTitle(dup.title);
      setFormFavicon(dup.favicon);
      setFormCollectionId(dup.collectionId);
      setFormTags(dup.tags.join(', '));
      setFormDesc(dup.description || description);
    } else {
      setDuplicateFound(null);
      setFormId(undefined);
      setFormUrl(url);
      setFormTitle(title);
      setFormFavicon(favicon);
      setFormCollectionId('col-general');
      setFormTags('');
      setFormDesc(description);
    }
    setShowSaveForm(true);
  };

  const handleSaveCurrentPage = async () => {
    try {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!activeTab?.url || activeTab.url.startsWith('chrome://')) {
        notify('Cannot bookmark internal browser pages', 'error');
        return;
      }
      await openSaveFormWith(activeTab.url, activeTab.title || activeTab.url, activeTab.favIconUrl || '');
    } catch {
      notify('Could not read active tab', 'error');
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formUrl.trim()) {
      notify('Valid URL is required', 'error');
      return;
    }
    try {
      const tags = formTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const { isNew } = await upsertBookmark({
        id: formId,
        title: formTitle.trim() || formUrl.trim(),
        url: formUrl.trim(),
        favicon: formFavicon,
        collectionId: formCollectionId,
        tags,
        description: formDesc.trim(),
      });
      await loadData();
      setShowSaveForm(false);
      notify(isNew ? 'Bookmark saved!' : 'Existing bookmark updated!');
    } catch {
      notify('Failed to save bookmark', 'error');
    }
  };

  const handleWebSearch = () => {
    const q = searchQuery.trim();
    if (!q) return;
    const url = buildSearchUrl(prefs.defaultSearchEngine, q);
    chrome.tabs.create({ url });
  };

  const handleSync = async () => {
    setSyncing(true);
    const res = await syncNow();
    setSyncing(false);
    await loadData();
    if (res.status === 'synced') {
      notify(`Synced (${res.pushed} pushed, ${res.pulled} pulled)`);
    } else {
      notify(res.message || 'Sync status: ' + res.status, res.status === 'error' ? 'error' : 'success');
    }
  };

  const handleOpenBookmark = async (b: Bookmark) => {
    await recordVisit(b.id);
    chrome.tabs.create({ url: b.url });
  };

  const handleToggleFavorite = async (b: Bookmark) => {
    await upsertBookmark({ ...b, isFavorite: !b.isFavorite });
    await loadData();
  };

  const handleArchive = async (b: Bookmark) => {
    await upsertBookmark({ ...b, isArchived: true });
    await loadData();
    notify('Bookmark archived');
  };

  const handleDelete = async (b: Bookmark) => {
    await deleteBookmarkSoft(b.id);
    await loadData();
    notify('Bookmark moved to trash');
  };

  const filteredBookmarks = bookmarks
    .filter((b) => {
      if (tab === 'favorites' && !b.isFavorite) return false;
      if (tab === 'collections' && selectedCol !== 'all' && b.collectionId !== selectedCol) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          b.title.toLowerCase().includes(q) ||
          b.url.toLowerCase().includes(q) ||
          b.tags.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (tab === 'visited') {
        return (b.lastOpenedAt || '').localeCompare(a.lastOpenedAt || '');
      }
      return b.createdAt.localeCompare(a.createdAt);
    })
    .slice(0, 25);

  return (
    <div className="min-h-[540px] bg-[#080B14] text-slate-100 p-3.5 space-y-3">
      {/* Header */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-sky-400 flex items-center justify-center font-bold text-xs text-white">
            L
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight leading-none">LINKSPACE</h1>
            <p className="text-[10px] text-slate-400">Personal Web Hub</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleSync}
            disabled={syncing}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition"
            title="Sync now"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin text-indigo-400' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => chrome.runtime.openOptionsPage()}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 transition"
            title="Extension Settings"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div
          className={`px-3 py-2 rounded-xl text-xs flex items-center gap-2 border ${
            toast.type === 'error'
              ? 'bg-rose-500/15 border-rose-500/30 text-rose-200'
              : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
          }`}
        >
          {toast.type === 'error' ? <AlertTriangle className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
          <span className="truncate">{toast.msg}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="glass-panel p-1.5 flex items-center gap-1.5">
        <select
          value={prefs.defaultSearchEngine}
          onChange={async (e) => {
            const next = await savePreferences({ defaultSearchEngine: e.target.value as SearchEngineId });
            setPrefs(next);
          }}
          className="bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-[11px] text-slate-200 outline-none"
          title="Search Engine"
        >
          {SEARCH_ENGINES.map((eng) => (
            <option key={eng.id} value={eng.id} className="bg-slate-900">
              {eng.name}
            </option>
          ))}
        </select>
        <div className="flex-1 flex items-center gap-1.5 px-1.5">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleWebSearch();
            }}
            placeholder="Filter bookmarks or Enter to search web..."
            className="w-full bg-transparent text-xs text-white placeholder:text-slate-400 outline-none"
          />
        </div>
        {searchQuery.trim() && (
          <button
            type="button"
            onClick={handleWebSearch}
            className="px-2 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 text-[11px] font-medium"
            title="Search web in new tab"
          >
            Web
          </button>
        )}
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleSaveCurrentPage}
          className="glass-btn-primary py-2 px-2 rounded-xl text-[11px] font-medium flex items-center justify-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          Save Page
        </button>
        <button
          type="button"
          onClick={() => chrome.tabs.create({ url: prefs.dashboardUrl })}
          className="py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium flex items-center justify-center gap-1"
        >
          <LayoutDashboard className="w-3.5 h-3.5 text-sky-400" />
          Dashboard
        </button>
        <button
          type="button"
          onClick={() => chrome.tabs.create({ url: chrome.runtime.getURL('newtab.html') })}
          className="py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-medium flex items-center justify-center gap-1"
        >
          <Globe className="w-3.5 h-3.5 text-indigo-400" />
          New Tab
        </button>
      </div>

      {/* Save Current Page Form */}
      {showSaveForm && (
        <form onSubmit={handleFormSubmit} className="glass-panel p-3 space-y-2.5 border-indigo-500/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-white">
              {duplicateFound ? 'Edit Existing Bookmark' : 'Save Current Page'}
            </span>
            <button
              type="button"
              onClick={() => setShowSaveForm(false)}
              className="text-[11px] text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>
          {duplicateFound && (
            <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-[11px] text-amber-200 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>URL already exists. Saving will update the existing record.</span>
            </div>
          )}
          <input
            type="text"
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            placeholder="Title"
            className="w-full px-2.5 py-1.5 rounded-lg glass-input text-xs"
            required
          />
          <input
            type="url"
            value={formUrl}
            onChange={(e) => setFormUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-2.5 py-1.5 rounded-lg glass-input text-xs"
            required
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={formCollectionId}
              onChange={(e) => setFormCollectionId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg glass-input text-xs"
            >
              {collections.map((c) => (
                <option key={c.id} value={c.id} className="bg-slate-900">
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={formTags}
              onChange={(e) => setFormTags(e.target.value)}
              placeholder="Tags (comma-separated)"
              className="px-2.5 py-1.5 rounded-lg glass-input text-xs"
            />
          </div>
          <textarea
            value={formDesc}
            onChange={(e) => setFormDesc(e.target.value)}
            placeholder="Description or note..."
            rows={2}
            className="w-full px-2.5 py-1.5 rounded-lg glass-input text-xs resize-none"
          />
          <button type="submit" className="w-full glass-btn-primary py-1.5 rounded-lg text-xs font-medium">
            {duplicateFound ? 'Update Bookmark' : 'Save Bookmark'}
          </button>
        </form>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-white/10 pb-1.5">
        {(
          [
            { id: 'recent', label: 'Recent', icon: BookmarkIcon },
            { id: 'favorites', label: 'Favorites', icon: Star },
            { id: 'collections', label: 'Collections', icon: FolderKanban },
            { id: 'visited', label: 'Visited', icon: Clock },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] transition ${
                active ? 'bg-indigo-500/20 text-white font-medium' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="w-3 h-3" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'collections' && (
        <select
          value={selectedCol}
          onChange={(e) => setSelectedCol(e.target.value)}
          className="w-full px-2.5 py-1.5 rounded-lg glass-input text-xs"
        >
          <option value="all" className="bg-slate-900">All Collections</option>
          {collections.map((c) => (
            <option key={c.id} value={c.id} className="bg-slate-900">
              {c.name}
            </option>
          ))}
        </select>
      )}

      {/* Bookmark List */}
      <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-0.5">
        {filteredBookmarks.length === 0 ? (
          <div className="text-center py-8 text-xs text-slate-400">
            No bookmarks found. Click <strong>Save Page</strong> to add one!
          </div>
        ) : (
          filteredBookmarks.map((b) => (
            <div
              key={b.id}
              className="glass-panel px-2.5 py-2 flex items-center justify-between gap-2 hover:bg-white/[0.07] transition group"
            >
              <button
                type="button"
                onClick={() => handleOpenBookmark(b)}
                className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
              >
                {b.favicon ? (
                  <img src={b.favicon} alt="" className="w-4 h-4 rounded shrink-0" />
                ) : (
                  <Globe className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white truncate">{b.title}</p>
                  <p className="text-[10px] text-slate-400 truncate">{b.domain || b.url}</p>
                </div>
              </button>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleFavorite(b)}
                  className={`p-1 rounded hover:bg-white/10 ${b.isFavorite ? 'text-amber-400' : 'text-slate-400'}`}
                  title="Favorite"
                >
                  <Star className="w-3.5 h-3.5" fill={b.isFavorite ? 'currentColor' : 'none'} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(b.url);
                    notify('URL copied');
                  }}
                  className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                  title="Copy URL"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenBookmark(b)}
                  className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                  title="Open"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleArchive(b)}
                  className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white"
                  title="Archive"
                >
                  <Archive className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(b)}
                  className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-rose-400"
                  title="Delete"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
