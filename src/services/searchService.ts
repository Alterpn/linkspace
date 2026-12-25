import { db } from '../database/dexie';
import type { SearchEngineId } from '../types';

export interface SearchEngineConfig {
  id: SearchEngineId;
  name: string;
  baseUrl: string;
  color: string;
}

export const SEARCH_ENGINES: SearchEngineConfig[] = [
  { id: 'google', name: 'Google', baseUrl: 'https://www.google.com/search?q=', color: '#4285F4' },
  { id: 'bing', name: 'Bing', baseUrl: 'https://www.bing.com/search?q=', color: '#008373' },
  { id: 'duckduckgo', name: 'DuckDuckGo', baseUrl: 'https://duckduckgo.com/?q=', color: '#DE5833' },
  { id: 'brave', name: 'Brave', baseUrl: 'https://search.brave.com/search?q=', color: '#FB542B' },
  { id: 'wikipedia', name: 'Wikipedia', baseUrl: 'https://en.wikipedia.org/w/index.php?search=', color: '#E2E8F0' },
  { id: 'youtube', name: 'YouTube', baseUrl: 'https://www.youtube.com/results?search_query=', color: '#FF0000' },
];

export const QUICK_SUGGESTIONS = [
  'React 19 documentation',
  'TypeScript handbook',
  'Tailwind CSS gradients',
  'Vite configuration',
];

export function getSearchEngine(id?: SearchEngineId): SearchEngineConfig {
  return SEARCH_ENGINES.find((e) => e.id === id) || SEARCH_ENGINES[0];
}

export function buildSearchUrl(engineId: SearchEngineId, query: string): string {
  const engine = getSearchEngine(engineId);
  return `${engine.baseUrl}${encodeURIComponent(query.trim())}`;
}

export function executeWebSearch(engineId: SearchEngineId, query: string): string | null {
  const trimmed = query.trim();
  if (!trimmed) return null;
  const url = buildSearchUrl(engineId, trimmed);
  window.open(url, '_blank', 'noopener,noreferrer');
  return url;
}

export async function saveSearchHistory(query: string, engine: SearchEngineId): Promise<void> {
  const trimmed = query.trim();
  if (!trimmed) return;
  const existing = await db.searchHistory.where('query').equalsIgnoreCase(trimmed).first();
  const now = new Date().toISOString();
  if (existing) {
    await db.searchHistory.update(existing.id, { searchedAt: now, engine });
  } else {
    await db.searchHistory.put({
      id: crypto.randomUUID(),
      query: trimmed,
      engine,
      searchedAt: now,
    });
  }
}

export async function clearSearchHistory(): Promise<void> {
  await db.searchHistory.clear();
}
