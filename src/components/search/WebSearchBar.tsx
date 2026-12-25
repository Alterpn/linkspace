import React, { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Search, X, ChevronDown, Clock, Trash2, Sparkles, Check, ArrowUpRight } from 'lucide-react';
import { db } from '../../database/dexie';
import type { SearchEngineId } from '../../types';
import {
  SEARCH_ENGINES,
  QUICK_SUGGESTIONS,
  getSearchEngine,
  executeWebSearch,
  saveSearchHistory,
  clearSearchHistory,
} from '../../services/searchService';

interface WebSearchBarProps {
  defaultEngine?: SearchEngineId;
  onChangeDefaultEngine: (engine: SearchEngineId) => Promise<void>;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

const EngineIcon: React.FC<{ id: SearchEngineId; className?: string }> = ({ id, className = 'w-4 h-4' }) => {
  switch (id) {
    case 'google':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <path d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-1 2.3-2.1 3v2.5h3.4c2-1.8 3-4.5 3-7.3z" fill="#4285F4" />
          <path d="M12 22c2.7 0 5-.9 6.6-2.4l-3.4-2.5c-.9.6-2 .9-3.2.9-2.5 0-4.6-1.7-5.3-4H3.2v2.6C4.9 19.9 8.2 22 12 22z" fill="#34A853" />
          <path d="M6.7 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.2C2.4 8.8 2 10.4 2 12s.4 3.2 1.2 4.6L6.7 14z" fill="#FBBC05" />
          <path d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9C16.9 2.9 14.7 2 12 2 8.2 2 4.9 4.1 3.2 7.4L6.7 10c.7-2.3 2.8-4 5.3-4z" fill="#EA4335" />
        </svg>
      );
    case 'bing':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="#008373">
          <path d="M5 3v15.5l4.2 2.5 9.8-5.6V10l-7.2-2.6 2.1 5.2 3.1 1.4-7.8 4.4V5.2L5 3z" />
        </svg>
      );
    case 'duckduckgo':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <circle cx="12" cy="12" r="10" fill="#DE5833" />
          <circle cx="12" cy="11" r="4.5" fill="#fff" />
          <path d="M10 13.5c1.5 1 3.5 1 5 0" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'brave':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="#FB542B">
          <path d="M12 2L4 5.5v6.2c0 5 3.4 9.5 8 10.8 4.6-1.3 8-5.8 8-10.8V5.5L12 2zm0 4.2l4.2 2.2-1.1 5.6-3.1 2.2-3.1-2.2-1.1-5.6L12 6.2z" />
        </svg>
      );
    case 'wikipedia':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor">
          <text x="4" y="18" fontSize="15" fontWeight="bold" fontFamily="serif">W</text>
        </svg>
      );
    case 'youtube':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none">
          <rect x="2" y="5" width="20" height="14" rx="4" fill="#FF0000" />
          <path d="M10 9l5.5 3-5.5 3V9z" fill="#fff" />
        </svg>
      );
  }
};

export const WebSearchBar: React.FC<WebSearchBarProps> = ({
  defaultEngine = 'google',
  onChangeDefaultEngine,
  inputRef: externalRef,
}) => {
  const internalRef = useRef<HTMLInputElement>(null);
  const inputRef = externalRef || internalRef;
  const containerRef = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useState('');
  const [selectedEngine, setSelectedEngine] = useState<SearchEngineId>(defaultEngine);
  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [focused, setFocused] = useState(false);

  const history = useLiveQuery(
    () => db.searchHistory.orderBy('searchedAt').reverse().limit(6).toArray(),
    []
  ) || [];

  useEffect(() => {
    setSelectedEngine(defaultEngine);
  }, [defaultEngine]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setEngineMenuOpen(false);
        setSuggestionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentEngine = getSearchEngine(selectedEngine);

  const handleSearch = async (searchQuery?: string) => {
    const q = (searchQuery ?? query).trim();
    if (!q) return;
    executeWebSearch(selectedEngine, q);
    await saveSearchHistory(q, selectedEngine);
    setSuggestionsOpen(false);
  };

  const handleSelectEngine = async (id: SearchEngineId) => {
    setSelectedEngine(id);
    setEngineMenuOpen(false);
    await onChangeDefaultEngine(id);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSearch();
    } else if (e.key === 'Escape') {
      setSuggestionsOpen(false);
      setEngineMenuOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <div ref={containerRef} className="relative z-20 w-full">
      <div
        className={`glass-panel flex items-center gap-2 px-3 py-2.5 rounded-2xl transition-all duration-200 ${
          focused
            ? 'ring-2 ring-indigo-500/40 border-indigo-400/50 bg-white/[0.07]'
            : 'hover:bg-white/[0.06] border-white/10'
        }`}
      >
        {/* Search Engine Selector */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setEngineMenuOpen((v) => !v);
              setSuggestionsOpen(false);
            }}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-white transition"
            title="Select search engine"
          >
            <EngineIcon id={currentEngine.id} className="w-4 h-4" />
            <span className="hidden sm:inline">{currentEngine.name}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>

          {engineMenuOpen && (
            <div className="absolute left-0 top-full mt-2 w-52 glass-panel-solid p-1.5 rounded-xl border border-white/15 shadow-2xl z-30">
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Search Engine (Default)
              </div>
              {SEARCH_ENGINES.map((engine) => {
                const active = engine.id === selectedEngine;
                return (
                  <button
                    key={engine.id}
                    type="button"
                    onClick={() => handleSelectEngine(engine.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition ${
                      active ? 'bg-indigo-500/20 text-white' : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <EngineIcon id={engine.id} className="w-4 h-4" />
                      {engine.name}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 text-indigo-400" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Search Input */}
        <div className="flex-1 flex items-center gap-2.5 min-w-0">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => {
              setFocused(true);
              setSuggestionsOpen(true);
            }}
            onBlur={() => setFocused(false)}
            onKeyDown={handleKeyDown}
            placeholder="Search the web..."
            className="w-full bg-transparent border-none outline-none text-sm text-white placeholder:text-slate-400"
          />
        </div>

        {/* Clear Button */}
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
            title="Clear search"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {/* Shortcut Indicator */}
        <kbd className="hidden md:inline-flex items-center px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[11px] font-mono text-slate-400">
          /
        </kbd>

        {/* Search Submit Button */}
        <button
          type="button"
          onClick={() => handleSearch()}
          className="glass-btn-primary px-3.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 shrink-0"
        >
          <span>Search</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Recent Searches & Quick Suggestions Dropdown */}
      {suggestionsOpen && (history.length > 0 || QUICK_SUGGESTIONS.length > 0) && (
        <div className="absolute left-0 right-0 top-full mt-2 glass-panel-solid p-3 rounded-2xl border border-white/15 shadow-2xl z-30 space-y-3">
          {history.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-2 mb-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3 h-3" />
                  Recent Searches
                </span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => clearSearchHistory()}
                  className="text-[11px] text-rose-400 hover:text-rose-300 flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  Clear history
                </button>
              </div>
              <div className="space-y-0.5">
                {history.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setQuery(item.query);
                      handleSearch(item.query);
                    }}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-slate-200 hover:bg-white/10 transition text-left"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{item.query}</span>
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="px-2 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" />
              Quick Suggestions
            </div>
            <div className="flex flex-wrap gap-1.5 px-1">
              {QUICK_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setQuery(s);
                    handleSearch(s);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 transition"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
