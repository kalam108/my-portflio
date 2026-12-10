-- =========================================
-- 014 — Background music on the portfolio (Admin → Profile → Background music)
-- Safe to run more than once.
-- =========================================

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- switch, volume and how the list plays (one row: profile id = 1)
alter table public.profile add column if not exists music_enabled boolean not null default false;
alter table public.profile add column if not exists music_volume integer not null default 30;
alter table public.profile add column if not exists music_mode text not null default 'one';
alter table public.profile add column if not exists music_current uuid;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profile_music_volume_check') then
    alter table public.profile add constraint profile_music_volume_check check (music_volume between 0 and 100);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profile_music_mode_check') then
    alter table public.profile add constraint profile_music_mode_check check (music_mode in ('one', 'all', 'shuffle'));
  end if;
end $$;

-- the music list
create table if not exists public.site_music (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  file_url text not null check (char_length(file_url) <= 500),
  credit text not null default '' check (char_length(credit) <= 160),
  duration_sec integer not null default 0 check (duration_sec between 0 and 3600),
  size_bytes integer not null default 0 check (size_bytes between 0 and 10485760),
  sort integer not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists site_music_updated_at on public.site_music;
create trigger site_music_updated_at before update on public.site_music
  for each row execute function public.set_updated_at();

create index if not exists site_music_sort_idx on public.site_music (sort, created_at);

alter table public.site_music enable row level security;
revoke all on public.site_music from anon, authenticated;
grant select, insert, update, delete on public.site_music to service_role;

-- public storage folder for the mp3 files (5 MB each, mp3 only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('site-music', 'site-music', true, 5242880, array['audio/mpeg'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['audio/mpeg'];
