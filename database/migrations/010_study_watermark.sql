-- =====================================================================
-- 010: Admin settings for the watermark on BCA notes
--   watermark      → ON / OFF (ON by default)
--   watermark_text → your own words at the end of the watermark (default "Kalam")
--   watermark_qr   → small faint QR mark that tells who opened the file (ON by default)
-- Safe to run again.
-- =====================================================================

alter table public.study_settings
  add column if not exists watermark boolean not null default true;

alter table public.study_settings
  add column if not exists watermark_text text not null default 'Kalam' check (char_length(watermark_text) <= 40);

-- small, faint QR mark on every page; scanning it shows "KN:<request id>", which Admin → Study Notes → Requests can look up
alter table public.study_settings
  add column if not exists watermark_qr boolean not null default true;
