-- Run this ONLY if you already ran schema.sql before (Supabase → SQL Editor → paste → Run).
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
