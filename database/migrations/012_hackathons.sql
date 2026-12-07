-- =====================================================================
-- 012: Hackathons & Achievements (home page section + Admin → Hackathons)
--   One row = one hackathon. Add as many as you like from Admin.
--   profile.hackathons_enabled → show / hide the whole section on Home
-- Safe to run again.
-- =====================================================================

create table if not exists public.hackathons (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 150),
  organizer text not null default '' check (char_length(organizer) <= 150),
  topic text not null default 'Open theme' check (char_length(topic) <= 60),
  problem text not null default '' check (char_length(problem) <= 1500),
  place text not null default '' check (char_length(place) <= 120),
  event_date date,
  duration text not null default '' check (char_length(duration) <= 30),
  team_name text not null default '' check (char_length(team_name) <= 100),
  team_size smallint not null default 1 check (team_size between 1 and 20),
  role text not null default '' check (char_length(role) <= 100),
  project_name text not null default '' check (char_length(project_name) <= 120),
  what_built text not null default '' check (char_length(what_built) <= 1500),
  tools text[] not null default '{}',
  result text not null default 'participant' check (result in ('winner', 'runner_up', 'third', 'top10', 'participant')),
  prize text not null default '' check (char_length(prize) <= 150),
  photos text[] not null default '{}',
  certificate_url text not null default '' check (char_length(certificate_url) <= 500),
  github_url text not null default '' check (char_length(github_url) <= 500),
  demo_url text not null default '' check (char_length(demo_url) <= 500),
  slides_url text not null default '' check (char_length(slides_url) <= 500),
  video_url text not null default '' check (char_length(video_url) <= 500),
  sort int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hackathons_sort_idx on public.hackathons (published, sort, created_at);

-- needed by the trigger below (same as in 001; safe if it already exists)
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists hackathons_updated_at on public.hackathons;
create trigger hackathons_updated_at before update on public.hackathons
  for each row execute function public.set_updated_at();

-- only the backend (service key) reads or writes it
alter table public.hackathons enable row level security;
grant select, insert, update, delete on public.hackathons to service_role;

-- show / hide the whole section on Home (ON by default)
alter table public.profile
  add column if not exists hackathons_enabled boolean not null default true;
