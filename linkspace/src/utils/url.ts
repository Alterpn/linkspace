import { z } from 'zod';

const SAFE_PROTOCOLS = new Set(['http:', 'https:']);

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.includes('://')
      ? trimmed
      : `https://${trimmed}`;

  const parsed = new URL(withProtocol);
  if (!SAFE_PROTOCOLS.has(parsed.protocol)) {
    throw new Error('Only http:// and https:// URLs are allowed.');
  }
  parsed.hash = parsed.hash; // preserve anchor if present
  // Normalize trailing slash for root paths only
  const href = parsed.toString();
  return parsed.pathname === '/' && !parsed.search && !parsed.hash
    ? href.replace(/\/$/, '')
    : href;
}

export function isValidSafeUrl(raw: string): boolean {
  try {
    normalizeUrl(raw);
    return true;
  } catch {
    return false;
  }
}

export function extractDomain(raw: string): string {
  try {
    const parsed = new URL(normalizeUrl(raw));
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return '';
  }
}

export function getFaviconFallback(domain: string): string {
  if (!domain) return '';
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
}

export const bookmarkSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  url: z
    .string()
    .trim()
    .min(1, 'URL is required')
    .refine(isValidSafeUrl, 'Enter a valid http:// or https:// URL'),
  description: z.string().trim().max(1000).default(''),
  collectionId: z.string().min(1, 'Collection is required'),
  tags: z.array(z.string().trim().min(1)).default([]),
  favicon: z.string().trim().default(''),
  thumbnail: z.string().trim().default(''),
  isFavorite: z.boolean().default(false),
  isArchived: z.boolean().default(false),
});

export function openExternalUrl(raw: string): boolean {
  try {
    const safeUrl = normalizeUrl(raw);
    const a = document.createElement('a');
    a.href = safeUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  } catch {
    return false;
  }
}
