-- =====================================================================
-- 007 · BCA Study Notes & Final Exam Questions (semester-wise, admin approval)
--
-- How it works:
--   * Admin uploads files (PDF / photo) per semester → "notes", "questions"
--     (final exam) or "lab" (lab reports, so new students see how one is written).
--   * Files live in the PRIVATE bucket "study-notes". The browser never gets
--     a public link; the backend gives a 5-minute signed link only to a valid code.
--   * A visitor asks for ONE semester (study_access, status = pending).
--   * Admin approves → backend makes a code like KLM-7H3Q-M2XA, stores only its
--     hash, and shows the code once so the admin can send it on WhatsApp.
--   * The code opens ONLY that semester, until it expires or is revoked.
--   * One code = one device: the first phone/computer that uses it keeps it.
--     Admin can press "Reset device" to move it to a new phone.
--
-- Safe to run more than once. Run after 001–006 (Supabase → SQL Editor → Run).
-- =====================================================================

      create or replace function public.set_updated_at()
      returns trigger language plpgsql as $$
      begin
        new.updated_at = now();
        return new;
      end $$;

create table if not exists public.study_subjects (
  id uuid primary key default gen_random_uuid(),
  semester smallint not null check (semester between 1 and 8),
  name text not null check (char_length(name) between 1 and 100),
  sort int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists study_subjects_sem on public.study_subjects (semester, sort);

create table if not exists public.study_files (
  id uuid primary key default gen_random_uuid(),
  semester smallint not null check (semester between 1 and 8),
  subject_id uuid references public.study_subjects (id) on delete set null,
  kind text not null default 'notes' check (kind in ('notes', 'questions', 'lab')),
  title text not null check (char_length(title) between 1 and 150),
  exam_year text not null default '' check (char_length(exam_year) <= 20),
  file_path text not null check (file_path ~ '^[0-9]{4}/[0-9]{2}/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$'),
  file_type text not null default 'pdf' check (file_type in ('pdf', 'jpg', 'png', 'webp')),
  sort int not null default 0,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists study_files_sem on public.study_files (semester, kind, sort);
-- three kinds per semester: notes, final exam questions, lab reports (safe to re-run)
alter table public.study_files drop constraint if exists study_files_kind_check;
alter table public.study_files add constraint study_files_kind_check check (kind in ('notes', 'questions', 'lab'));

create table if not exists public.study_access (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  college text not null default '' check (char_length(college) <= 150),
  contact text not null check (char_length(contact) between 5 and 150),
  semester smallint not null check (semester between 1 and 8),
  note text not null default '' check (char_length(note) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'revoked')),
  code_hash text not null default '',
  code_last4 text not null default '',
  expires_at timestamptz,
  approved_at timestamptz,
  last_used_at timestamptz,
  use_count int not null default 0,
  device_hash text not null default '',
  device_at timestamptz,
  ip_hash text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- one code = one device (added later: safe if the table already existed)
alter table public.study_access add column if not exists device_hash text not null default '';
alter table public.study_access add column if not exists device_at timestamptz;
create index if not exists study_access_ip_time on public.study_access (ip_hash, created_at);
create unique index if not exists study_access_code on public.study_access (code_hash) where code_hash <> '';

-- wrong codes typed on the website (to stop guessing); only the last 30 minutes are counted
create table if not exists public.study_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists study_attempts_ip_time on public.study_attempts (ip_hash, created_at);

-- on/off switch for the whole Notes feature (Admin → Study Notes). Starts OFF:
-- upload files first, then switch it on.
create table if not exists public.study_settings (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.study_settings (id, enabled) values (1, false) on conflict (id) do nothing;

do $$
declare t text;
begin
  foreach t in array array['study_subjects','study_files','study_access','study_settings'] loop
    execute format('drop trigger if exists %I_updated_at on public.%I', t, t);
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- No public rules at all: only the backend (service role) can read or write these.
alter table public.study_subjects enable row level security;
alter table public.study_files enable row level security;
alter table public.study_access enable row level security;
alter table public.study_attempts enable row level security;
alter table public.study_settings enable row level security;

-- PRIVATE bucket (public = false). PDFs up to 20 MB, photos too.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('study-notes', 'study-notes', false, 20971520, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

