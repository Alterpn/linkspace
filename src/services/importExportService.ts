import type { Bookmark, Collection } from '../types';
import { isValidSafeUrl, normalizeUrl } from '../utils/url';
import { createBookmark } from './bookmarkService';

export interface ParsedImportRecord {
  title: string;
  url: string;
  description: string;
  tags: string[];
  collectionName?: string;
  valid: boolean;
  error?: string;
}

export function exportBookmarksToJSON(bookmarks: Bookmark[], collections: Collection[]): string {
  return JSON.stringify(
    {
      app: 'LINKSPACE',
      version: 1,
      exportedAt: new Date().toISOString(),
      collections,
      bookmarks,
    },
    null,
    2
  );
}

export function exportBookmarksToCSV(bookmarks: Bookmark[], collections: Collection[]): string {
  const colMap = new Map(collections.map((c) => [c.id, c.name]));
  const escape = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const headers = ['Title', 'URL', 'Description', 'Domain', 'Collection', 'Tags', 'Favorite', 'Archived', 'OpenCount', 'CreatedAt'];
  const rows = bookmarks.map((b) =>
    [
      b.title,
      b.url,
      b.description,
      b.domain,
      colMap.get(b.collectionId) || 'General',
      b.tags.join(';'),
      b.isFavorite ? 'true' : 'false',
      b.isArchived ? 'true' : 'false',
      String(b.openCount),
      b.createdAt,
    ]
      .map(escape)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function exportBookmarksToHTML(bookmarks: Bookmark[], collections: Collection[]): string {
  const esc = (s: string) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const lines = [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    '<TITLE>LINKSPACE Bookmarks</TITLE>',
    '<H1>LINKSPACE Bookmarks</H1>',
    '<DL><p>',
  ];

  const grouped = new Map<string, Bookmark[]>();
  for (const b of bookmarks) {
    const colName = collections.find((c) => c.id === b.collectionId)?.name || 'General';
    if (!grouped.has(colName)) grouped.set(colName, []);
    grouped.get(colName)!.push(b);
  }

  for (const [colName, items] of grouped.entries()) {
    lines.push(`    <DT><H3>${esc(colName)}</H3>`);
    lines.push('    <DL><p>');
    for (const b of items) {
      const addDate = Math.floor(new Date(b.createdAt).getTime() / 1000);
      lines.push(`        <DT><A HREF="${esc(b.url)}" ADD_DATE="${addDate}">${esc(b.title)}</A>`);
      if (b.description) {
        lines.push(`        <DD>${esc(b.description)}`);
      }
    }
    lines.push('    </DL><p>');
  }

  lines.push('</DL><p>');
  return lines.join('\n');
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function parseImportFile(filename: string, content: string): ParsedImportRecord[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.json')) {
    const parsed = JSON.parse(content);
    const items: Record<string, unknown>[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.bookmarks)
        ? parsed.bookmarks
        : [];
    return items.map((item) => {
      const url = String(item.url || '').trim();
      const valid = isValidSafeUrl(url);
      return {
        title: String(item.title || url).trim(),
        url: valid ? normalizeUrl(url) : url,
        description: String(item.description || '').trim(),
        tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
        collectionName: item.collection ? String(item.collection) : undefined,
        valid,
        error: valid ? undefined : 'Invalid or unsafe URL',
      };
    });
  }

  if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    const doc = new DOMParser().parseFromString(content, 'text/html');
    const anchors = Array.from(doc.querySelectorAll('a[href]'));
    return anchors.map((a) => {
      const url = a.getAttribute('href') || '';
      const valid = isValidSafeUrl(url);
      return {
        title: (a.textContent || url).trim(),
        url: valid ? normalizeUrl(url) : url,
        description: '',
        tags: [],
        valid,
        error: valid ? undefined : 'Invalid or unsafe URL',
      };
    });
  }

  // CSV fallback
  const lines = content.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length === 0) return [];
  const dataLines = lines[0].toLowerCase().includes('url') ? lines.slice(1) : lines;
  return dataLines.map((line) => {
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
    const title = cols[0] || cols[1] || '';
    const url = cols[1] || cols[0] || '';
    const valid = isValidSafeUrl(url);
    return {
      title: title || url,
      url: valid ? normalizeUrl(url) : url,
      description: cols[2] || '',
      tags: cols[5] ? cols[5].split(';').filter(Boolean) : [],
      collectionName: cols[4] || undefined,
      valid,
      error: valid ? undefined : 'Invalid or unsafe URL',
    };
  });
}

export async function commitImportedRecords(
  records: ParsedImportRecord[],
  existingUrls: Set<string>,
  skipDuplicates: boolean,
  defaultCollectionId = 'col-general'
): Promise<{ imported: number; skipped: number; failed: number }> {
  let imported = 0;
  let skipped = 0;
  let failed = 0;

  for (const r of records) {
    if (!r.valid) {
      failed++;
      continue;
    }
    if (skipDuplicates && existingUrls.has(r.url.toLowerCase())) {
      skipped++;
      continue;
    }
    try {
      await createBookmark({
        title: r.title,
        url: r.url,
        description: r.description,
        tags: r.tags,
        collectionId: defaultCollectionId,
      });
      existingUrls.add(r.url.toLowerCase());
      imported++;
    } catch {
      failed++;
    }
  }
  return { imported, skipped, failed };
}
