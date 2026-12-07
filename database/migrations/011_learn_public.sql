-- =====================================================================
-- 011: Public Learn page (before log in) + videos from other channels
--   course_lessons.source        → 'own' (my private Unlisted video, login + course needed)
--                                  'other' (someone else's PUBLIC YouTube video: anyone can watch, always free)
--   course_lessons.channel_name  → credit shown under an 'other' video
--   course_lessons.channel_url   → link to that YouTube channel
--   learn_courses.tagline        → one line on the course card
--   learn_courses.old_price      → shown as a cut price (optional)
--   learn_courses.starts_on      → "Starts in 3 days" badge (optional)
--   learn_faq                    → questions & answers on the Learn page (edit in Admin)
-- Safe to run again. Run after 008.
-- =====================================================================

alter table public.course_lessons
  add column if not exists source text not null default 'own';
alter table public.course_lessons drop constraint if exists course_lessons_source_check;
alter table public.course_lessons add constraint course_lessons_source_check check (source in ('own', 'other'));
alter table public.course_lessons
  add column if not exists channel_name text not null default '' check (char_length(channel_name) <= 100);
alter table public.course_lessons
  add column if not exists channel_url text not null default '' check (char_length(channel_url) <= 300);

alter table public.learn_courses
  add column if not exists tagline text not null default '' check (char_length(tagline) <= 160);
alter table public.learn_courses
  add column if not exists old_price int not null default 0 check (old_price >= 0);
alter table public.learn_courses
  add column if not exists starts_on date;

create table if not exists public.learn_faq (
  id uuid primary key default gen_random_uuid(),
  question text not null check (char_length(question) between 1 and 200),
  answer text not null check (char_length(answer) between 1 and 1500),
  sort int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists learn_faq_sort_idx on public.learn_faq (published, sort, created_at);

-- needed by the trigger below (same as in 001; safe if it already exists)
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists learn_faq_updated_at on public.learn_faq;
create trigger learn_faq_updated_at before update on public.learn_faq
  for each row execute function public.set_updated_at();

-- only the backend (service key) reads or writes it
alter table public.learn_faq enable row level security;
grant select, insert, update, delete on public.learn_faq to service_role;
