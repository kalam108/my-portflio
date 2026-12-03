-- =====================================================================
-- Kalam Portfolio — database setup (separate Supabase project)
-- =====================================================================
-- Run ONCE in the NEW portfolio Supabase project (not NanoTech):
--   Supabase → SQL Editor → New query → paste everything → Run
--
-- How security works:
--   * Visitors never talk to the database directly. The website calls
--     /api/... on Vercel, and only that backend holds the service_role key.
--   * Row Level Security is ON for every table. The only public rule is
--     "read rows that are published". Nobody can write from a browser.
--   * Who is admin comes ONLY from the "admins" table (not from an email in code).
-- All column names are snake_case. The website/API maps them in one place.
-- =====================================================================

-- ---------- updated_at helper ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- admins (role comes from here) ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'superadmin' check (role in ('superadmin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------- profile (exactly one row, id = 1) ----------
create table if not exists public.profile (
  id int primary key default 1 check (id = 1),
  name text not null default '',
  roles text[] not null default '{}',          -- typing words on Home: Web Developer, BCA Student…
  intro text not null default '',              -- one line under the name
  about text not null default '',              -- About Me (empty line = new paragraph)
  photo_url text not null default '',
  course_label text not null default '',       -- e.g. BCA, 3rd Semester
  location text not null default '',
  interest text not null default '',
  languages text not null default '',
  email text not null default '',
  phone text not null default '',
  whatsapp text not null default '',
  github_url text not null default '',
  linkedin_url text not null default '',
  tools text[] not null default '{}',          -- "Tools I Use" chips
  practicals_count int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  level int not null default 50 check (level between 0 and 100),
  sort int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.education (
  id uuid primary key default gen_random_uuid(),
  title text not null,                          -- BCA, +2, SEE
  detail text not null default '',              -- e.g. 3rd Semester
  institution text not null default '',
  note text not null default '',                -- small grey line
  years text not null default '',               -- e.g. 2081 B.S. – Present
  sort int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  provider text not null default '',
  source text not null default 'online' check (source in ('college', 'online', 'youtube')),
  status text not null default 'in_progress' check (status in ('completed', 'in_progress')),
  progress int not null default 0 check (progress between 0 and 100),
  note text not null default '',
  certificate_url text not null default '',
  youtube_url text not null default '',
  sort int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  category text not null default 'web',         -- web / app / college (space separated)
  icon text not null default '💻',
  color text not null default '#ede9fe',
  image_url text not null default '',
  tech text[] not null default '{}',
  link_url text not null default '',
  link_label text not null default 'Visit Site →',
  featured boolean not null default false,      -- shown on Home
  case_study_slug text not null default '',     -- links "Read Case Study"
  sort int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.case_studies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  title text not null,
  tag text not null default 'Web',
  lead text not null default '',
  client text not null default '',
  site_type text not null default '',
  built_with text not null default '',
  live_url text not null default '',
  cover_url text not null default '',
  problem text not null default '',
  features text not null default '',            -- one per line:  Title: explanation
  challenges text not null default '',
  before_url text not null default '',
  after_url text not null default '',
  result text not null default '',
  sort int not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  image_url text not null,
  caption text not null default '',
  sort int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.website_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  phone text not null check (char_length(phone) between 7 and 20),
  email text not null default '' check (char_length(email) <= 150),
  business_name text not null default '' check (char_length(business_name) <= 150),
  website_type text not null check (char_length(website_type) <= 60),
  has_domain text not null default '' check (char_length(has_domain) <= 20),
  budget text not null default '' check (char_length(budget) <= 60),
  deadline text not null default '' check (char_length(deadline) <= 60),
  features text[] not null default '{}' check (cardinality(features) <= 20),
  details text not null check (char_length(details) between 10 and 3000),
  status text not null default 'new' check (status in ('new', 'contacted', 'done', 'rejected')),
  ip_hash text not null default '',             -- for rate limiting only (not the real IP)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  email text not null check (char_length(email) <= 150),
  subject text not null check (char_length(subject) <= 200),
  message text not null check (char_length(message) between 5 and 3000),
  is_read boolean not null default false,
  ip_hash text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists website_requests_ip_time on public.website_requests (ip_hash, created_at);
create index if not exists messages_ip_time on public.messages (ip_hash, created_at);

-- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['admins','profile','skills','education','courses','projects','case_studies','gallery','website_requests','messages'] loop
    execute format('drop trigger if exists %I_updated_at on public.%I', t, t);
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------- Row Level Security ----------
do $$
declare t text;
begin
  foreach t in array array['admins','profile','skills','education','courses','projects','case_studies','gallery','website_requests','messages'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Public may read ONLY published content. No insert/update/delete rules at all:
-- writing happens only through the backend (service_role).
drop policy if exists "read published" on public.profile;
drop policy if exists "read published" on public.skills;
drop policy if exists "read published" on public.education;
drop policy if exists "read published" on public.courses;
drop policy if exists "read published" on public.projects;
drop policy if exists "read published" on public.case_studies;
drop policy if exists "read published" on public.gallery;
create policy "read published" on public.profile      for select using (published);
create policy "read published" on public.skills       for select using (published);
create policy "read published" on public.education    for select using (published);
create policy "read published" on public.courses      for select using (published);
create policy "read published" on public.projects     for select using (published);
create policy "read published" on public.case_studies for select using (published);
create policy "read published" on public.gallery      for select using (published);
-- admins, website_requests, messages: no public rules = nobody but the backend.

-- ---------- Storage buckets (5 MB, only allowed file types) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('portfolio-images', 'portfolio-images', true,  5242880, array['image/jpeg','image/png','image/webp']),
  ('certificates',     'certificates',     true,  5242880, array['image/jpeg','image/png','image/webp','application/pdf']),
  ('backups',          'backups',          false, 52428800, null)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
-- No storage policies are added: public buckets can be viewed by link,
-- and uploads only work with a one-time signed link made by the backend.

-- ---------- Starting content (your real details; edit later in Super Admin) ----------
insert into public.profile (id, name, roles, intro, about, photo_url, course_label, location, interest, languages, email, github_url, tools, practicals_count)
values (1, 'Kalam Kumar Chaudhary',
  '{Web Developer,BCA Student,Flutter Learner}',
  'A BCA student from Itahari, Nepal, who loves building practical websites and is learning to make mobile apps with Flutter.',
  'I am Kalam, a Bachelor of Computer Application (BCA) 3rd Semester student. I enjoy turning ideas into real websites that people and local businesses can use every day. I started with HTML and CSS, learned JavaScript, and built an online store for NanoTech, a local hardware shop in Itahari.

Right now I am learning Flutter and Dart to build mobile apps while sharpening my React, Next.js, and Supabase skills. My goal is to become a reliable full-stack web and app developer.',
  'images/kalam.png', 'BCA, 3rd Semester', 'Itahari, Nepal', 'Web & App Development', 'Nepali, Tharu, Maithili, Hindi, English',
  'kalamchy88@gmail.com', 'https://github.com/kalam108',
  '{VS Code,Git & GitHub,Chrome DevTools,Antigravity,Figma,Android Studio}', 20)
on conflict (id) do nothing;

insert into public.skills (name, level, sort) values
  ('HTML5', 85, 1), ('CSS3', 75, 2), ('JavaScript', 65, 3), ('React', 45, 4),
  ('Next.js', 40, 5), ('Supabase', 40, 6), ('Flutter / Dart', 30, 7);

insert into public.education (title, detail, institution, note, years, sort) values
  ('BCA', '3rd Semester', 'Sushma Godawari College, Itahari', 'National College of Integrated Studies, Janakpur (Rajarshi Janak University)', '2081 B.S. – Present', 1),
  ('+2', '', 'Shree Sarada Secondary School', '', '2075 B.S.', 2),
  ('SEE', '', 'Divine Temple Eng. School', '', '2073 B.S.', 3);

insert into public.courses (title, provider, source, status, progress, note, sort) values
  ('Python Programming', 'Sushma Godawari College', 'college', 'completed', 100, 'Basic level', 1),
  ('C Programming', 'Code IT (codeit.com.np)', 'online', 'completed', 100, '', 2),
  -- set your real progress % and video link in Super Admin
  ('Python Programming', 'Apna College (YouTube)', 'youtube', 'in_progress', 0, '', 3);

insert into public.projects (title, description, category, icon, color, tech, link_url, link_label, featured, case_study_slug, sort) values
  ('NanoTech E-commerce', 'An online store for NanoTech, a hardware shop in Itahari. Customers browse products, add them to a cart, and send the list on WhatsApp to ask the price. It has an admin panel for products and stock.',
   'web', '🛒', '#fde68a', '{React,Supabase,WhatsApp}', '', 'Visit Site →', true, 'nanotech', 1),
  ('Visit Nepal', 'A tourism website (BCA mini project) with destinations, category filter, search, a photo gallery popup, and a travel enquiry form with validation.',
   'web college', '🏔️', '#bae6fd', '{HTML,CSS,JavaScript}', '', 'Visit Site →', true, '', 2),
  ('Web Tech Practicals', '20 lab practicals: forms, tables, CSS box model, navigation menu, JavaScript loops, functions, arrays, DOM and form validation.',
   'college', '🧪', '#bbf7d0', '{HTML,CSS,JavaScript}', 'https://github.com/kalam108', 'View Code →', false, '', 3),
  ('Flutter Practice Apps', 'Small mobile apps I am building while learning Flutter and Dart, like a counter, a to-do list and a calculator.',
   'app', '📱', '#fbcfe8', '{Flutter,Dart}', '', 'Coming Soon', false, '', 4);

-- Case study starts as published; Challenges and Result are empty until you write them
-- (empty sections are hidden on the page).
insert into public.case_studies (slug, title, tag, lead, client, site_type, built_with, problem, features, published, sort) values
  ('nanotech', 'NanoTech E-commerce', 'Web',
   'A price-enquiry hardware store built for a local shop in Itahari where customers send their cart directly on WhatsApp.',
   'NanoTech, Itahari', 'Hardware e-commerce', 'React, Supabase, Vercel',
   'NanoTech, a hardware shop in Itahari, wanted its products online. Prices change with the market, so the shop wanted customers to ask for the price directly instead of seeing it on the site.',
   'Products without prices: Customers browse products and details; the price is told directly.
Cart to WhatsApp: The cart sends the list of items on WhatsApp to ask for the price.
Admin panel: Add, edit and delete products with photos uploaded from the phone.
Stock tracking: Stock coming in, units sold and low-stock alerts.',
   true, 1)
on conflict (slug) do nothing;

-- =====================================================================
-- LAST STEP (after creating your login in Authentication → Users):
-- make that user the superadmin. Replace the email, then run only this:
--
--   insert into public.admins (user_id, role)
--   select id, 'superadmin' from auth.users where email = 'YOUR-LOGIN-EMAIL'
--   on conflict (user_id) do nothing;
-- =====================================================================

-- =====================================================================
-- UPDATE 1 — footer links, visitor counting
-- (safe to run again; also in supabase/update-1.sql)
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

-- =====================================================================
-- UPDATE 2 — one-page website: CV button, full name, "Visit Site" buttons
-- (safe to run again; also in supabase/update-2.sql)
-- =====================================================================
alter table public.profile add column if not exists cv_url text not null default '';
update public.profile set name = 'Kalam Kumar Chaudhary' where id = 1 and name = 'Kalam';
alter table public.projects alter column link_label set default 'Visit Site →';
update public.projects set link_label = 'Visit Site →' where link_label = 'Live Demo →';

-- =====================================================================
-- UPDATE 3 — "Hobbies & Interests" on Home (edit them in Admin → Profile)
-- (safe to run again; also in supabase/update-3.sql)
-- =====================================================================
alter table public.profile add column if not exists hobbies text[] not null default '{}';
update public.profile set hobbies = '{"Yoga & Exercise","Study","Spiritual","Music: Flute / Guitar / Drum / Kartal / Harmonium","Listening: Songs / Bhajans / Satsang","Learning new things","Dance","Coding","Full-stack software development"}' where id = 1 and hobbies = '{}';

-- =====================================================================
-- UPDATE 4 — "Other Skills" and "Work Experience" (edit in Admin → Profile)
-- (safe to run again; also in supabase/update-4.sql)
-- =====================================================================
alter table public.profile add column if not exists other_skills text[] not null default '{}';
alter table public.profile add column if not exists experience text[] not null default '{}';
update public.profile set other_skills = '{"Electrician: Level 1 / Level 2","AC & Fridge repair","Tailoring: Sewing clothes"}'
  where id = 1 and other_skills = '{}';
update public.profile set experience = '{"Chemistry Lab Assistant: Sushma Godawari College / Part-time / 3 years","Website Development: Freelance — NanoTech e-commerce","Office Support Staff: Sushma Godawari College / Exam section & Library / 3 years"}'
  where id = 1 and experience = '{}';
update public.profile set languages = 'Nepali, Tharu, Maithili, Hindi, English' where id = 1 and languages in ('', 'Nepali, Hindi, English');
-- add Linux and Docker to "Tools I Use" (only if missing)
update public.profile
  set tools = tools || coalesce((select array_agg(t) from unnest(array['Linux','Docker']) t where not t = any(tools)), '{}')
  where id = 1;

-- =====================================================================
-- UPDATE 5 — Visitor activity on the Dashboard: phone or computer, rough city,
-- where they came from, sections they scrolled to, buttons they clicked, time spent.
-- No names, no IP addresses, no cookies. Old activity is deleted after 90 days.
-- (safe to run again; also in supabase/update-5.sql)
-- =====================================================================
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
update public.profile set photo_url = 'images/kalam.png' where id = 1 and photo_url = '';
