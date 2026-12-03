-- Run this ONLY if you already ran schema.sql before (Supabase → SQL Editor → paste → Run).
alter table public.visits add column if not exists visit_id text not null default '';
alter table public.visits add column if not exists device text not null default '';
alter table public.visits add column if not exists country text not null default '';
alter table public.visits add column if not exists city text not null default '';
alter table public.visits add column if not exists source text not null default '';
alter table public.visits add column if not exists seconds int not null default 0;
create index if not exists visits_visit_id on public.visits (visit_id);
create index if not exists visits_created on public.visits (created_at);

-- what a visit did: a section it scrolled to, or a button it clicked
create table if not exists public.visit_events (
  id bigint generated always as identity primary key,
  visit_id text not null,
  kind text not null check (kind in ('section', 'click')),
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now()
);
create index if not exists visit_events_visit on public.visit_events (visit_id);
create index if not exists visit_events_created on public.visit_events (created_at);
alter table public.visit_events enable row level security;   -- no public rules: backend only

create or replace function public.activity_stats()
returns json language sql stable security definer set search_path = public as $$
  with v as (select * from visits where created_at > now() - interval '7 days'),
       e as (select * from visit_events where created_at > now() - interval '7 days')
  select json_build_object(
    'visits', (select count(*) from v),
    'devices', (select coalesce(json_agg(x order by x.n desc), '[]') from
                 (select coalesce(nullif(device, ''), 'unknown') as name, count(*) as n from v group by 1) x),
    'sources', (select coalesce(json_agg(x order by x.n desc), '[]') from
                 (select coalesce(nullif(source, ''), 'Direct') as name, count(*) as n from v group by 1 order by 2 desc limit 6) x),
    'places', (select coalesce(json_agg(x order by x.n desc), '[]') from
                 (select concat_ws(', ', nullif(city, ''), nullif(country, '')) as name, count(*) as n from v
                  where city <> '' or country <> '' group by 1 order by 2 desc limit 6) x),
    'sections', (select coalesce(json_agg(x order by x.n desc), '[]') from
                 (select name, count(distinct visit_id) as n from e where kind = 'section' group by 1) x),
    'clicks', (select coalesce(json_agg(x order by x.n desc), '[]') from
                 (select name, count(*) as n from e where kind = 'click' group by 1 order by 2 desc limit 10) x),
    'avg_seconds', (select coalesce(round(avg(seconds)), 0) from v where seconds > 0),
    'recent', (select coalesce(json_agg(r order by r.created_at desc), '[]') from (
        select v.created_at, v.device, v.city, v.country, v.source, v.seconds,
          (select coalesce(json_agg(distinct name), '[]') from visit_events ev where ev.visit_id = v.visit_id and ev.kind = 'section') as sections,
          (select coalesce(json_agg(name), '[]') from (select name from visit_events ev where ev.visit_id = v.visit_id and ev.kind = 'click' order by ev.id limit 8) c) as clicks
        from v where v.visit_id <> '' order by v.created_at desc limit 12) r)
  );
$$;
revoke execute on function public.activity_stats() from public, anon, authenticated;

-- keep only 90 days of activity (called by the backend now and then)
create or replace function public.trim_activity()
returns void language sql security definer set search_path = public as $$
  delete from visit_events where created_at < now() - interval '90 days';
$$;
revoke execute on function public.trim_activity() from public, anon, authenticated;
