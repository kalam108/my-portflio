-- =========================================
-- Kalam Portfolio - Supabase Database Schema & RLS
-- =========================================
-- Run this in your Supabase SQL Editor to create all tables
-- and Row Level Security (RLS) policies used by js/script.js.

-- 1. Skills table (public read)
create table if not exists public.skills (
  id bigint generated always as identity primary key,
  name text not null,
  level integer not null check (level >= 0 and level <= 100),
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 2. Projects table (public read)
create table if not exists public.projects (
  id bigint generated always as identity primary key,
  title text not null,
  description text not null,
  categories text[] not null default '{}',
  tech text[] not null default '{}',
  emoji text not null default '💻',
  bg_class text not null default 'img1',
  image_url text not null default '',
  alt text not null default '',
  is_featured boolean not null default false,
  live_url text not null default '',
  live_label text not null default 'Live Demo →',
  coming_soon boolean not null default false,
  case_study_url text not null default '',
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Courses & Certificates table (public read)
create table if not exists public.courses (
  id bigint generated always as identity primary key,
  name text not null,
  provider text not null,
  type text not null default 'Online',
  status text not null default 'in-progress' check (status in ('completed', 'in-progress')),
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  note text not null default '',
  certificate_url text not null default '',
  youtube_url text not null default '',
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 4. Gallery table (public read)
create table if not exists public.gallery (
  id bigint generated always as identity primary key,
  title text not null,
  caption text not null default '',
  category text not null default 'Highlight',
  image_url text not null default '',
  alt text not null default '',
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 5. Website hire requests table (public insert only; private read)
create table if not exists public.website_requests (
  id bigint generated always as identity primary key,
  name text not null check (char_length(trim(name)) >= 2),
  phone text not null check (char_length(trim(phone)) >= 7),
  email text,
  business_name text,
  website_type text not null,
  has_domain text not null default 'Not sure',
  budget text,
  timeline text,
  features text[] not null default '{}',
  idea_details text not null check (char_length(trim(idea_details)) >= 10),
  created_at timestamptz not null default now()
);

-- 6. Contact form messages table (public insert only; private read)
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  name text not null check (char_length(trim(name)) >= 3),
  email text not null,
  subject text not null check (char_length(trim(subject)) >= 1),
  message text not null check (char_length(trim(message)) >= 10),
  created_at timestamptz not null default now()
);

-- =========================================
-- Row Level Security (RLS)
-- =========================================
alter table public.skills enable row level security;
alter table public.projects enable row level security;
alter table public.courses enable row level security;
alter table public.gallery enable row level security;
alter table public.website_requests enable row level security;
alter table public.messages enable row level security;

-- Public read access for portfolio content
drop policy if exists "Public read skills" on public.skills;
create policy "Public read skills"
  on public.skills for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read projects" on public.projects;
create policy "Public read projects"
  on public.projects for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read courses" on public.courses;
create policy "Public read courses"
  on public.courses for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read gallery" on public.gallery;
create policy "Public read gallery"
  on public.gallery for select
  to anon, authenticated
  using (true);

-- Insert-only policies for forms (no public SELECT so visitor data stays private)
drop policy if exists "Public submit website_requests" on public.website_requests;
create policy "Public submit website_requests"
  on public.website_requests for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Public submit messages" on public.messages;
create policy "Public submit messages"
  on public.messages for insert
  to anon, authenticated
  with check (true);

