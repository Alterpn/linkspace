import type { MetadataResult } from '../types';
import { extractDomain, getFaviconFallback, normalizeUrl } from '../utils/url';
import { isSupabaseConfigured } from './supabaseClient';

const DEFAULT_METADATA_ENDPOINT = (() => {
  const custom = import.meta.env.VITE_METADATA_ENDPOINT as string | undefined;
  if (custom) return custom;
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  if (isSupabaseConfigured && supabaseUrl) {
    return `${supabaseUrl.replace(/\/$/, '')}/functions/v1/fetch-metadata`;
  }
  return '';
})();

function buildFallbackMetadata(rawUrl: string, warning?: string): MetadataResult {
  const safeUrl = normalizeUrl(rawUrl);
  const domain = extractDomain(safeUrl);
  const prettyTitle = domain
    ? domain.split('.')[0].charAt(0).toUpperCase() + domain.split('.')[0].slice(1)
    : safeUrl;
  return {
    title: prettyTitle,
    description: '',
    favicon: getFaviconFallback(domain),
    thumbnail: '',
    domain,
    url: safeUrl,
    source: 'fallback',
    warning,
  };
}

export async function fetchWebsiteMetadata(rawUrl: string): Promise<MetadataResult> {
  const safeUrl = normalizeUrl(rawUrl);

  if (!DEFAULT_METADATA_ENDPOINT) {
    return buildFallbackMetadata(
      safeUrl,
      'Metadata Edge Function not configured. Using smart local fallback.'
    );
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(DEFAULT_METADATA_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: safeUrl }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Metadata service returned ${res.status}`);
    }

    const data = await res.json();
    const domain = data.domain || extractDomain(safeUrl);

    return {
      title: (data.title || '').trim() || domain || safeUrl,
      description: (data.description || '').trim(),
      favicon: (data.favicon || '').trim() || getFaviconFallback(domain),
      thumbnail: (data.thumbnail || '').trim(),
      domain,
      url: safeUrl,
      source: 'remote',
    };
  } catch (err) {
    const message =
      err instanceof DOMException && err.name === 'AbortError'
        ? 'Metadata request timed out. You can edit details manually.'
        : 'Metadata service unreachable. Using local fallback.';
    return buildFallbackMetadata(safeUrl, message);
  } finally {
    window.clearTimeout(timeout);
  }
}
