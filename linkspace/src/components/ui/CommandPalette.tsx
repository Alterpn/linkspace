import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, ExternalLink, Star, Folder, X } from 'lucide-react';
import type { Bookmark, Collection } from '../../types';
import { openExternalUrl } from '../../utils/url';
import { recordBookmarkVisit } from '../../services/bookmarkService';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  bookmarks: Bookmark[];
  collections: Collection[];
}

export function CommandPalette({ open, onClose, bookmarks, collections }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const colMap = useMemo(() => new Map(collections.map((c) => [c.id, c.name])), [collections]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookmarks
      .filter((b) => !b.deletedAt && (!onlyFavorites || b.isFavorite))
      .filter((b) => {
        if (!q) return true;
        const colName = (colMap.get(b.collectionId) || '').toLowerCase();
        return (
          b.title.toLowerCase().includes(q) ||
          b.url.toLowerCase().includes(q) ||
          b.domain.toLowerCase().includes(q) ||
          b.description.toLowerCase().includes(q) ||
          b.tags.some((t) => t.toLowerCase().includes(q)) ||
          colName.includes(q)
        );
      })
      .slice(0, 12);
  }, [bookmarks, colMap, query, onlyFavorites]);

  const handleOpen = async (b: Bookmark) => {
    if (openExternalUrl(b.url)) {
      await recordBookmarkVisit(b.id);
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/65 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            className="relative w-full max-w-xl glass-panel-solid overflow-hidden shadow-2xl"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
              <Search className="w-4 h-4 text-[#94A3B8] shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search bookmarks, domains, tags, collections..."
                className="flex-1 bg-transparent text-sm text-[#F8FAFC] placeholder-[#94A3B8] focus:outline-none"
                autoFocus
              />
              {query && (
                <button
                  onClick={() => setQuery('')}
                  className="text-xs text-[#94A3B8] hover:text-white"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={() => setOnlyFavorites((v) => !v)}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition ${
                  onlyFavorites ? 'bg-[#F59E0B]/20 text-[#F59E0B]' : 'bg-white/5 text-[#94A3B8] hover:text-white'
                }`}
              >
                <Star className="w-3 h-3" />
                Favorites
              </button>
            </div>

            <div className="max-h-[360px] overflow-y-auto p-2">
              {results.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#94A3B8]">
                  No matching bookmarks found.
                </p>
              ) : (
                results.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => handleOpen(b)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/[0.06] text-left transition group"
                  >
                    <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center shrink-0 overflow-hidden">
                      {b.favicon ? (
                        <img src={b.favicon} alt="" className="w-4 h-4 object-contain" />
                      ) : (
                        <Folder className="w-4 h-4 text-[#94A3B8]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#F8FAFC] truncate">{b.title}</p>
                      <p className="text-xs text-[#94A3B8] truncate">
                        {b.domain} · {colMap.get(b.collectionId) || 'General'}
                      </p>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-[#94A3B8] opacity-0 group-hover:opacity-100 transition" />
                  </button>
                ))
              )}
            </div>
            <div className="px-4 py-2 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-[#94A3B8]">
              <span>Click to open & record visit</span>
              <span>ESC to close</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
