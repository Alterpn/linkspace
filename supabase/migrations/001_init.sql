-- LINKSPACE Initial Schema & Row Level Security (RLS)

create extension if not exists "pgcrypto";

-- Collections
create table if not exists public.collections (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text not null default '',
  icon text not null default 'Folder',
  color text not null default '#6366F1',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Bookmarks
create table if not exists public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  url text not null,
  description text not null default '',
  domain text not null default '',
  favicon text not null default '',
  thumbnail text not null default '',
  collection_id text not null default 'col-general',
  tags text[] not null default '{}',
  is_favorite boolean not null default false,
  is_archived boolean not null default false,
  sort_order integer not null default 0,
  open_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_opened_at timestamptz,
  deleted_at timestamptz
);

-- User Preferences
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'midnight',
  accent_color text not null default '#6366F1',
  bg_primary text not null default '#080B14',
  bg_secondary text not null default '#0D1220',
  glass_transparency numeric not null default 0.045,
  border_radius integer not null default 16,
  view_mode text not null default 'grid',
  density text not null default 'comfortable',
  updated_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_bookmarks_user_id on public.bookmarks(user_id);
create index if not exists idx_bookmarks_collection_id on public.bookmarks(collection_id);
create index if not exists idx_bookmarks_updated_at on public.bookmarks(updated_at);
create index if not exists idx_collections_user_id on public.collections(user_id);

-- Row Level Security
alter table public.collections enable row level security;
alter table public.bookmarks enable row level security;
alter table public.user_preferences enable row level security;

create policy "Users manage own collections"
  on public.collections for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own bookmarks"
  on public.bookmarks for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users manage own preferences"
  on public.user_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
