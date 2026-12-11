-- =========================================
-- 015 — Student portal help & legal pages
--   • Privacy / Terms / Refund / Content pages (Admin → Legal & Help)
--   • Help page settings + receipt header (on the profile row)
--   • Student address + semester (Profile page)
--   • Automatic receipt numbers when a paid request is approved (KR-2026-0001)
-- Safe to run more than once.
-- =========================================

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- legal pages ----------
create table if not exists public.site_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug in ('privacy', 'terms', 'refund', 'content')),
  title text not null check (char_length(title) between 1 and 120),
  body text not null default '' check (char_length(body) <= 20000),
  in_footer boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists site_pages_updated_at on public.site_pages;
create trigger site_pages_updated_at before update on public.site_pages
  for each row execute function public.set_updated_at();

alter table public.site_pages enable row level security;
revoke all on public.site_pages from anon, authenticated;
grant select, insert, update, delete on public.site_pages to service_role;

-- starting texts (only added once — your edits are never overwritten)
insert into public.site_pages (slug, title, sort, body) values
('privacy', 'Privacy Policy', 1,
'## What we collect
Students: full name, email, phone/WhatsApp (optional), address and college (optional), payment screenshots, which lessons you finished, and the devices you log in from (max 2).
Visitors: page visits are counted without names — your IP address is turned into a scrambled code and never saved as it is.
Messages: what you write in the contact form, website requests and suggestions.

## Why we collect it
To open your courses, check payments, make certificates and receipts, stop account sharing, reply to your messages, and improve the website.

## Where it is kept
In our database on Supabase and the website on Vercel. Payment screenshots and notes are in private storage that only Kalam can open. Passwords are never seen by us — Supabase keeps them safely.

## Who sees it
Only Kalam (the admin). We never sell your data or give it to advertisers. When a new message or request arrives, Kalam gets a short alert on his own Telegram.

## Cookies and this browser
We keep your login and theme (light/dark) in this browser so you stay logged in. No advertising cookies.

## Your rights
You can see and change your profile any time. To delete your account and data, message us on WhatsApp or email — it is done within 7 days. Certificates already given stay valid so they can still be checked.

## Changes
If this policy changes, the date at the top changes.'),
('terms', 'Terms & Conditions', 2,
'## Payment
Pay the full course fee, then send the payment screenshot. Kalam checks it and opens the course, usually the same day.

## Refund
Fees are not refundable after the course is opened. Before it opens, you can ask to change to another course. See the Refund Policy.

## Course content
Videos and notes are only for your own learning. Sharing, downloading or re-uploading them is not allowed — the hidden mark on notes shows who shared them.

## Account and devices
One account is for one student. You can use up to 2 devices; Kalam can log out other devices.

## Certificates
A certificate is made when you finish every lesson. Your full name from Profile is printed on it.

## Respect
Be polite in messages and reviews. Rude or spam reviews are hidden.'),
('refund', 'Refund Policy', 3,
'## Before the course opens
If Kalam has not opened your course yet, you can cancel and get your money back, or change to another course.

## After the course opens
Fees are not refundable once the course is open on your account, because the videos and notes are already available to you.

## Paid twice by mistake
Send both screenshots on WhatsApp — the extra payment is returned within 7 days.

## Course cancelled by us
If a starting batch is cancelled, you get a full refund or a free move to another course.'),
('content', 'Content & Copyright', 4,
'## Only for you
Videos, notes and PDFs are for your own learning. Do not download, record, re-upload or sell them.

## Hidden marks
Notes carry a hidden QR mark with your account. If a copy is found online, we can see who shared it.

## What happens
Shared content: your account is closed without refund. Serious cases may be reported under Nepal''s Electronic Transactions Act and copyright law.

## Other people''s videos
Free YouTube lessons belong to their channels. We only show them with credit and a link to the channel.')
on conflict (slug) do nothing;

-- ---------- help page + receipt header (one profile row) ----------
alter table public.profile add column if not exists support_email text not null default '';
alter table public.profile add column if not exists support_hours text not null default '';
alter table public.profile add column if not exists help_topics text[] not null default '{}';
alter table public.profile add column if not exists receipt_name text not null default '';
alter table public.profile add column if not exists receipt_address text not null default '';

-- ---------- student profile ----------
alter table public.students add column if not exists address text not null default '';
alter table public.students add column if not exists semester smallint;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'students_address_len') then
    alter table public.students add constraint students_address_len check (char_length(address) <= 200);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'students_semester_range') then
    alter table public.students add constraint students_semester_range check (semester is null or semester between 1 and 8);
  end if;
end $$;

-- ---------- receipt numbers ----------
create sequence if not exists public.receipt_seq;
alter table public.enrollments add column if not exists receipt_no text;
create unique index if not exists enrollments_receipt_no_uidx on public.enrollments (receipt_no) where receipt_no is not null;

-- a paid request that becomes "approved" gets the next number, once
create or replace function public.set_receipt_no()
returns trigger language plpgsql as $$
begin
  if new.status = 'approved' and coalesce(new.amount, 0) > 0 and new.receipt_no is null then
    new.receipt_no := 'KR-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.receipt_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists enrollments_receipt_no on public.enrollments;
create trigger enrollments_receipt_no before insert or update on public.enrollments
  for each row execute function public.set_receipt_no();

grant usage, select on sequence public.receipt_seq to service_role;
