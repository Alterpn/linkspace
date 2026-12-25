-- LINKSPACE Two-Way Synchronization Migration (Supabase Free Tier Compatible)
-- Safe, idempotent migration: preserves all existing tables and records.

-- 1. Extend existing bookmarks & collections with revision & device_id
alter table public.bookmarks
  add column if not exists revision integer not null default 1,
  add column if not exists device_id uuid;

alter table public.collections
  add column if not exists revision integer not null default 1,
  add column if not exists device_id uuid;

-- 2. Extend user_preferences for synced background & search engine settings
alter table public.user_preferences
  add column if not exists sidebar_color text not null default 'rgba(13, 18, 32, 0.78)',
  add column if not exists background_settings jsonb not null default '{}'::jsonb,
  add column if not exists search_engine text not null default 'google';

-- 3. Tags table
create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#6366F1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name)
);

-- 4. Bookmark Tags junction table
create table if not exists public.bookmark_tags (
  bookmark_id uuid not null references public.bookmarks(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (bookmark_id, tag_id)
);

-- 5. Sync Operations log (idempotent operation tracking)
create table if not exists public.sync_operations (
  operation_id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  device_id uuid not null,
  entity_type text not null,
  entity_id text not null,
  operation_type text not null,
  created_at timestamptz not null default now(),
  processed_at timestamptz default now()
);

-- 6. Indexes for incremental sync & performance
create index if not exists idx_bookmarks_user_updated on public.bookmarks(user_id, updated_at);
create index if not exists idx_collections_user_updated on public.collections(user_id, updated_at);
create index if not exists idx_tags_user_id on public.tags(user_id);
create index if not exists idx_sync_operations_user_created on public.sync_operations(user_id, created_at);

-- 7. Server-managed updated_at & revision trigger
create or replace function public.handle_sync_metadata()
returns trigger as $$
begin
  new.updated_at = now();
  if tg_op = 'UPDATE' then
    new.revision = coalesce(old.revision, 1) + 1;
  end if;
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_bookmarks_sync_meta on public.bookmarks;
create trigger trg_bookmarks_sync_meta
  before update on public.bookmarks
  for each row execute function public.handle_sync_metadata();

drop trigger if exists trg_collections_sync_meta on public.collections;
create trigger trg_collections_sync_meta
  before update on public.collections
  for each row execute function public.handle_sync_metadata();

-- 8. Row Level Security on new tables
alter table public.tags enable row level security;
alter table public.bookmark_tags enable row level security;
alter table public.sync_operations enable row level security;

drop policy if exists "Users manage own tags" on public.tags;
create policy "Users manage own tags"
  on public.tags for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own bookmark_tags" on public.bookmark_tags;
create policy "Users manage own bookmark_tags"
  on public.bookmark_tags for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users manage own sync_operations" on public.sync_operations;
create policy "Users manage own sync_operations"
  on public.sync_operations for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 9. Enable Supabase Realtime for two-way sync
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'bookmarks'
  ) then
    alter publication supabase_realtime add table public.bookmarks;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'collections'
  ) then
    alter publication supabase_realtime add table public.collections;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'user_preferences'
  ) then
    alter publication supabase_realtime add table public.user_preferences;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tags'
  ) then
    alter publication supabase_realtime add table public.tags;
  end if;
end $$;
