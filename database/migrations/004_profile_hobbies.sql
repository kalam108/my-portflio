-- Run this ONLY if you already ran schema.sql before (Supabase → SQL Editor → paste → Run).
alter table public.profile add column if not exists hobbies text[] not null default '{}';
update public.profile set hobbies = '{"Yoga & Exercise","Study","Spiritual","Music: Flute / Guitar / Drum / Kartal / Harmonium","Listening: Songs / Bhajans / Satsang","Learning new things","Dance","Coding","Full-stack software development"}' where id = 1 and hobbies = '{}';
