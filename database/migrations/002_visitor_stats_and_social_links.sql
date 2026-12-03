-- Run this ONLY if you already ran schema.sql before (Supabase → SQL Editor → paste → Run).
-- =====================================================================
alter table public.profile add column if not exists facebook_url text not null default '';
alter table public.profile add column if not exists youtube_url text not null default '';

-- One row per page view. Only a one-way hash of the visitor, never the real IP.
create table if not exists public.visits (
  id bigint generated always as identity primary key,
  day date not null default ((now() at time zone 'Asia/Kathmandu')::date),
  path text not null default '/',
  ip_hash text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists visits_day on public.visits (day);
create index if not exists visits_ip_time on public.visits (ip_hash, created_at);
alter table public.visits enable row level security;   -- no public rules: backend only

create or replace function public.visitor_stats()
returns json language sql stable security definer set search_path = public as $$
  with t as (select (now() at time zone 'Asia/Kathmandu')::date as today)
  select json_build_object(
    'today_visitors', (select count(distinct ip_hash) from visits, t where day = t.today),
    'today_views',    (select count(*) from visits, t where day = t.today),
    'week_visitors',  (select count(distinct ip_hash) from visits, t where day > t.today - 7),
    'total_visitors', (select count(distinct ip_hash) from visits),
    'total_views',    (select count(*) from visits)
  );
$$;
revoke execute on function public.visitor_stats() from public, anon, authenticated;
