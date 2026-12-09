-- Append-only EverythingMoe Anime Streaming mirror & immutable comment archive
-- Comments are NEVER deleted on NothingMoe; if removed upstream, deleted_upstream flips to true.

create table if not exists public.em_anime_sites (
  slug text primary key,
  rank integer not null,
  name text not null,
  url text not null,
  domain text not null,
  icon_url text,
  is_new boolean not null default false,
  pros text[] not null default '{}',
  cons text[] not null default '{}',
  note text,
  alt_links jsonb not null default '[]'::jsonb,
  comment_count integer not null default 0,
  synced_at timestamptz not null default now()
);

create index if not exists em_anime_sites_rank_idx on public.em_anime_sites (rank asc);

create table if not exists public.em_comments (
  id uuid primary key default gen_random_uuid(),
  site_slug text not null,
  external_id text not null,
  parent_id text,
  username text not null default 'Anonymous',
  avatar_url text,
  message text not null,
  votes integer not null default 0,
  created_at timestamptz not null default now(),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  deleted_upstream boolean not null default false,
  unique (site_slug, external_id)
);

create index if not exists em_comments_site_created_idx
  on public.em_comments (site_slug, created_at desc);

alter table public.em_anime_sites enable row level security;
alter table public.em_comments enable row level security;

-- Public read-only access; writes happen via service-role sync only (no DELETE policy).
drop policy if exists "em_anime_sites_public_read" on public.em_anime_sites;
create policy "em_anime_sites_public_read"
  on public.em_anime_sites for select using (true);

drop policy if exists "em_comments_public_read" on public.em_comments;
create policy "em_comments_public_read"
  on public.em_comments for select using (true);

-- Track rank changes over time on EverythingMoe
alter table public.em_anime_sites
  add column if not exists prev_rank integer,
  add column if not exists rank_delta integer not null default 0;

create table if not exists public.em_rank_history (
  id uuid primary key default gen_random_uuid(),
  site_slug text not null,
  site_name text not null,
  old_rank integer,
  new_rank integer not null,
  delta integer not null default 0,
  event_type text not null default 'moved', -- 'moved' | 'added' | 'removed'
  recorded_at timestamptz not null default now()
);

create index if not exists em_rank_history_recorded_idx
  on public.em_rank_history (recorded_at desc);

alter table public.em_rank_history enable row level security;

drop policy if exists "em_rank_history_public_read" on public.em_rank_history;
create policy "em_rank_history_public_read"
  on public.em_rank_history for select using (true);
