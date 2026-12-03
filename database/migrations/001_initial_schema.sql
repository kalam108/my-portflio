-- =====================================================================
-- 001: Initial Portfolio Schema, Triggers & Storage Buckets
-- =====================================================================

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'superadmin' check (role in ('superadmin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profile (
  id int primary key default 1 check (id = 1),
  name text not null default '',
  roles text[] not null default '{}',
  intro text not null default '',
  about text not null default '',
  photo_url text not null default '',
  course_label text not null default '',
  location text not null default '',
  interest text not null default '',
  languages text not null default '',
  email text not null default '',
  phone text not null default '',
  whatsapp text not null default '',
  github_url text not null default '',
  linkedin_url text not null default '',
  tools text[] not null default '{}',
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
  title text not null,
  detail text not null default '',
  institution text not null default '',
  note text not null default '',
  years text not null default '',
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
  category text not null default 'web',
  icon text not null default '💻',
  color text not null default '#ede9fe',
  image_url text not null default '',
  tech text[] not null default '{}',
  link_url text not null default '',
  link_label text not null default 'Visit Site →',
  featured boolean not null default false,
  case_study_slug text not null default '',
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
  features text not null default '',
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
  ip_hash text not null default '',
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

do $$
declare t text;
begin
  foreach t in array array['admins','profile','skills','education','courses','projects','case_studies','gallery','website_requests','messages'] loop
    execute format('drop trigger if exists %I_updated_at on public.%I', t, t);
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('portfolio-images', 'portfolio-images', true,  5242880, array['image/jpeg','image/png','image/webp']),
  ('certificates',     'certificates',     true,  5242880, array['image/jpeg','image/png','image/webp','application/pdf']),
  ('backups',          'backups',          false, 52428800, null)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

