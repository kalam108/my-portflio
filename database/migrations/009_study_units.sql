-- =====================================================================
-- 009: Unit number for BCA notes files (Unit 1, Unit 2, …)
-- Safe to run again. Empty unit = file is not for one unit (e.g. full syllabus, old question paper).
-- =====================================================================

alter table public.study_files
  add column if not exists unit smallint check (unit between 1 and 20);

create index if not exists study_files_unit_idx on public.study_files (semester, subject_id, unit);
