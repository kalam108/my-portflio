-- =====================================================================
-- 013: Course page details, student reviews and certificates
--   learn_courses.what_you_learn   → list shown as ✓ points on the course page
--   learn_courses.requirements     → "Before you start" list
--   learn_courses.certificate_on   → give a certificate when every lesson is done (ON by default)
--   learn_courses.certificate_title→ course name printed on the certificate (empty = course title)
--   course_reviews                 → one review (1–5 stars) per student per course; Admin can hide
--   certificates                   → one certificate per student per course, with a public check code
-- Safe to run again. Run after 008 and 011.
-- =====================================================================

-- needed by the triggers below (same as in 001; safe if it already exists)
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

alter table public.learn_courses add column if not exists what_you_learn text[] not null default '{}';
alter table public.learn_courses add column if not exists requirements text[] not null default '{}';
alter table public.learn_courses add column if not exists certificate_on boolean not null default true;
alter table public.learn_courses
  add column if not exists certificate_title text not null default '' check (char_length(certificate_title) <= 160);

create table if not exists public.course_reviews (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.learn_courses(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  body text not null default '' check (char_length(body) <= 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, student_id)
);
create index if not exists course_reviews_course_idx on public.course_reviews (course_id, hidden, created_at desc);

drop trigger if exists course_reviews_updated_at on public.course_reviews;
create trigger course_reviews_updated_at before update on public.course_reviews
  for each row execute function public.set_updated_at();

create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^KLC-[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  student_id uuid not null references public.students(id) on delete cascade,
  course_id uuid not null references public.learn_courses(id) on delete cascade,
  student_name text not null check (char_length(student_name) between 1 and 120),
  course_title text not null check (char_length(course_title) between 1 and 180),
  lessons int not null default 0 check (lessons >= 0),
  duration_sec int not null default 0 check (duration_sec >= 0),
  issued_at timestamptz not null default now(),
  unique (student_id, course_id)
);
create index if not exists certificates_course_idx on public.certificates (course_id, issued_at desc);

-- only the backend (service key) reads or writes these
alter table public.course_reviews enable row level security;
alter table public.certificates enable row level security;
grant select, insert, update, delete on public.course_reviews to service_role;
grant select, insert, update, delete on public.certificates to service_role;
