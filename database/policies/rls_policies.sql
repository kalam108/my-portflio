-- =====================================================================
-- Row Level Security (RLS) & Function Execution Policies
-- =====================================================================

do $$
declare t text;
begin
  foreach t in array array[
    'admins','profile','skills','education','courses',
    'projects','case_studies','gallery','website_requests','messages'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Public may read ONLY published portfolio content.
-- All writes and private inbox/analytics tables are restricted to the backend (service_role).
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

-- Lock down analytics tables & RPC functions if already created by migrations 002 / 006.
do $$
begin
  if to_regclass('public.visits') is not null then
    alter table public.visits enable row level security;
  end if;
  if to_regclass('public.visit_events') is not null then
    alter table public.visit_events enable row level security;
  end if;
  -- BCA study notes (migration 007): backend only, no public rules
  if to_regclass('public.study_subjects') is not null then
    alter table public.study_subjects enable row level security;
    alter table public.study_files enable row level security;
    alter table public.study_access enable row level security;
    alter table public.study_attempts enable row level security;
    alter table public.study_settings enable row level security;
  end if;
  -- Student portal (migration 008): backend only, no public rules
  if to_regclass('public.students') is not null then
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
  end if;
  if to_regprocedure('public.visitor_stats()') is not null then
    revoke execute on function public.visitor_stats() from public, anon, authenticated;
  end if;
  if to_regprocedure('public.activity_stats()') is not null then
    revoke execute on function public.activity_stats() from public, anon, authenticated;
  end if;
  if to_regprocedure('public.trim_activity()') is not null then
    revoke execute on function public.trim_activity() from public, anon, authenticated;
  end if;
end $$;

-- =====================================================================
-- Superadmin grant (run manually after creating user in Supabase Auth):
--   insert into public.admins (user_id, role)
--   select id, 'superadmin' from auth.users where email = 'YOUR-LOGIN-EMAIL'
--   on conflict (user_id) do nothing;
-- =====================================================================

