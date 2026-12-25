# LINKSPACE — Your Personal Web Hub

A local-first personal bookmark manager built with **React**, **TypeScript**, **Vite**, **Tailwind CSS**, **Dexie.js (IndexedDB)**, **dnd-kit**, **Recharts**, **Framer Motion**, **Zod**, and optional **Supabase** cloud sync.

## Features Implemented
- **Local-First Storage (IndexedDB via Dexie.js)**: Instant offline bookmark management with UUID keys and timestamps.
- **Smart Bookmark CRUD**: Add, edit, soft-delete, restore, permanently delete, duplicate, archive, favorite, and visit tracking.
- **Collections**: Create/delete custom collections with color swatches (seeded with General, Work, Education, Entertainment, Technology).
- **Drag & Drop Reordering**: Powered by `@dnd-kit/core` and `@dnd-kit/sortable`, persisted to IndexedDB.
- **Global Search (`Ctrl+K` / `/`)**: Command-palette search across titles, URLs, domains, descriptions, tags, and collections.
- **Keyboard Shortcuts**: `Ctrl+K` search, `Ctrl+N` add bookmark, `Ctrl+D` dashboard, `Ctrl+Shift+B` toggle sidebar, `Esc` close modals.
- **Import / Export**: JSON, CSV, and Netscape HTML bookmark import (with duplicate detection) and export.
- **Backup & Restore**: Full JSON backup and restore (merge mode).
- **Analytics**: Real-data charts with Recharts (collection counts & distribution).
- **Theme Presets**: Midnight, Aurora, Ocean, Violet, and Graphite Dark Glassmorphism themes.
- **Cloud Ready**: Includes `supabase/migrations/001_init.sql` (with RLS) and SSRF-safe `supabase/functions/fetch-metadata/index.ts`.

## Installation & Development

```bash
cd linkspace
npm install
cp .env.example .env
npm run dev
```

## Production Build

```bash
npm run build
npm run preview
```

## Supabase Setup (Optional)

1. Create a project at https://supabase.com
2. Run `supabase/migrations/001_init.sql` in the SQL Editor.
3. Deploy the Edge Function:
   ```bash
   supabase functions deploy fetch-metadata
   ```
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env`.
