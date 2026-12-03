-- Run this ONLY if you already ran schema.sql before (Supabase → SQL Editor → paste → Run).
alter table public.profile add column if not exists cv_url text not null default '';
update public.profile set name = 'Kalam Kumar Chaudhary' where id = 1 and name = 'Kalam';
alter table public.projects alter column link_label set default 'Visit Site →';
update public.projects set link_label = 'Visit Site →' where link_label = 'Live Demo →';
