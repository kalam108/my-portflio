-- =====================================================================
-- 008 · Student Portal (accounts, video courses, BCA notes by account,
--       payment proof uploads, progress & per-student device limit)
--
-- Note: Portfolio "Courses & Certificates" already uses public.courses (001),
-- so Student Portal video courses live in public.learn_courses to avoid clashes.
--
-- Safe to run more than once. Run after 001–007 (Supabase → SQL Editor → Run).
-- =====================================================================

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create table if not exists public.students (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default '' check (char_length(full_name) <= 120),
  phone text not null default '' check (char_length(phone) <= 30),
  college text not null default '' check (char_length(college) <= 150),
  student_code text not null unique check (student_code ~ '^ST-[A-Z2-9]{4}$'),
  blocked boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.learn_courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,80}$'),
  title text not null check (char_length(title) between 1 and 150),
  description text not null default '' check (char_length(description) <= 3000),
  cover_url text not null default '',
  price int not null default 0 check (price >= 0),
  access_days int not null default 180 check (access_days >= 0),
  published boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists learn_courses_sort_idx on public.learn_courses (published, sort, created_at);

create table if not exists public.course_chapters (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.learn_courses(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 150),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists course_chapters_course_idx on public.course_chapters (course_id, sort);

create table if not exists public.course_lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.learn_courses(id) on delete cascade,
  chapter_id uuid references public.course_chapters(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 180),
  kind text not null default 'video' check (kind in ('video', 'pdf')),
  youtube_id text not null default '' check (youtube_id = '' or char_length(youtube_id) = 11),
  file_path text not null default '',
  duration_sec int not null default 0 check (duration_sec >= 0),
  free_preview boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists course_lessons_course_idx on public.course_lessons (course_id, chapter_id, sort);

create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  item_type text not null check (item_type in ('course', 'semester')),
  course_id uuid references public.learn_courses(id) on delete cascade,
  semester smallint check (semester is null or semester between 1 and 8),
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'rejected', 'off')),
  payment_path text not null default '',
  amount int not null default 0 check (amount >= 0),
  promo_code text not null default '' check (char_length(promo_code) <= 40),
  message text not null default '' check (char_length(message) <= 500),
  admin_note text not null default '' check (char_length(admin_note) <= 500),
  approved_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (item_type = 'course' and course_id is not null and semester is null) or
    (item_type = 'semester' and semester is not null and course_id is null)
  )
);
-- Guarantee one row per (student, course) or (student, semester) even with NULLs
create unique index if not exists enrollments_student_item_uidx
  on public.enrollments (
    student_id,
    item_type,
    coalesce(course_id, '00000000-0000-0000-0000-000000000000'::uuid),
    coalesce(semester, 0)
  );
create index if not exists enrollments_status_idx on public.enrollments (status, created_at desc);

create table if not exists public.lesson_progress (
  student_id uuid not null references public.students(id) on delete cascade,
  lesson_id uuid not null references public.course_lessons(id) on delete cascade,
  completed_at timestamptz,
  position_sec int not null default 0 check (position_sec >= 0),
  updated_at timestamptz not null default now(),
  primary key (student_id, lesson_id)
);

create table if not exists public.student_devices (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  device_hash text not null,
  user_agent text not null default '' check (char_length(user_agent) <= 250),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (student_id, device_hash)
);
create index if not exists student_devices_student_idx on public.student_devices (student_id);

create table if not exists public.learn_settings (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default false,
  payment_qr_url text not null default '',
  payment_note text not null default 'eSewa / Khalti / bank. Write your email in the remark.',
  max_devices int not null default 2 check (max_devices between 1 and 10),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.learn_settings (id, enabled) values (1, false) on conflict (id) do nothing;

create table if not exists public.student_notifications (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 500),
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists student_notifications_student_idx on public.student_notifications (student_id, created_at desc);

-- Auth rate-limit log for /api/learn (10 tries / 15 min per IP)
create table if not exists public.portal_attempts (
  id bigint generated always as identity primary key,
  action text not null default '',
  ip_hash text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists portal_attempts_ip_time on public.portal_attempts (ip_hash, created_at);

do $$
declare t text;
begin
  foreach t in array array[
    'students', 'learn_courses', 'course_chapters', 'course_lessons',
    'enrollments', 'lesson_progress', 'learn_settings'
  ] loop
    execute format('drop trigger if exists %I_updated_at on public.%I', t, t);
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- No public policies at all: only the backend (service key) reads or writes these tables.
alter table public.students enable row level security;
alter table public.learn_courses enable row level security;
alter table public.course_chapters enable row level security;
alter table public.course_lessons enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.student_devices enable row level security;
alter table public.learn_settings enable row level security;
alter table public.student_notifications enable row level security;
alter table public.portal_attempts enable row level security;

-- Private storage buckets: payment receipts (5 MB images) and course lesson PDFs/files (20 MB)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('payments', 'payments', false, 5242880, array['image/jpeg','image/png','image/webp']),
  ('course-files', 'course-files', false, 20971520, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

