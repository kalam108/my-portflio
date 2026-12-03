-- =====================================================================
-- Initial Portfolio Seed Content (idempotent)
-- =====================================================================

insert into public.profile (
  id, name, roles, intro, about, photo_url, course_label, location,
  interest, languages, email, github_url, tools, practicals_count
)
values (
  1,
  'Kalam Kumar Chaudhary',
  '{Web Developer,BCA Student,Flutter Learner}',
  'A BCA student from Itahari, Nepal, who loves building practical websites and is learning to make mobile apps with Flutter.',
  'I am Kalam, a Bachelor of Computer Application (BCA) 3rd Semester student. I enjoy turning ideas into real websites that people and local businesses can use every day. I started with HTML and CSS, learned JavaScript, and built an online store for NanoTech, a local hardware shop in Itahari.

Right now I am learning Flutter and Dart to build mobile apps while sharpening my React, Next.js, and Supabase skills. My goal is to become a reliable full-stack web and app developer.',
  'images/kalam.png',
  'BCA, 3rd Semester',
  'Itahari, Nepal',
  'Web & App Development',
  'Nepali, Tharu, Maithili, Hindi, English',
  'kalamchy88@gmail.com',
  'https://github.com/kalam108',
  '{VS Code,Git & GitHub,Chrome DevTools,Antigravity,Figma,Android Studio,Linux,Docker}',
  20
)
on conflict (id) do nothing;

update public.profile set photo_url = 'images/kalam.png' where id = 1 and photo_url = '';

insert into public.skills (name, level, sort) values
  ('HTML5', 85, 1),
  ('CSS3', 75, 2),
  ('JavaScript', 65, 3),
  ('React', 45, 4),
  ('Next.js', 40, 5),
  ('Supabase', 40, 6),
  ('Flutter / Dart', 30, 7);

insert into public.education (title, detail, institution, note, years, sort) values
  ('BCA', '3rd Semester', 'Sushma Godawari College, Itahari', 'National College of Integrated Studies, Janakpur (Rajarshi Janak University)', '2081 B.S. – Present', 1),
  ('+2', '', 'Shree Sarada Secondary School', '', '2075 B.S.', 2),
  ('SEE', '', 'Divine Temple Eng. School', '', '2073 B.S.', 3);

insert into public.courses (title, provider, source, status, progress, note, sort) values
  ('Python Programming', 'Sushma Godawari College', 'college', 'completed', 100, 'Basic level', 1),
  ('C Programming', 'Code IT (codeit.com.np)', 'online', 'completed', 100, '', 2),
  ('Python Programming', 'Apna College (YouTube)', 'youtube', 'in_progress', 0, '', 3);

insert into public.projects (title, description, category, icon, color, tech, link_url, link_label, featured, case_study_slug, sort) values
  ('NanoTech E-commerce', 'An online store for NanoTech, a hardware shop in Itahari. Customers browse products, add them to a cart, and send the list on WhatsApp to ask the price. It has an admin panel for products and stock.', 'web', '🛒', '#fde68a', '{React,Supabase,WhatsApp}', '', 'Visit Site →', true, 'nanotech', 1),
  ('Visit Nepal', 'A tourism website (BCA mini project) with destinations, category filter, search, a photo gallery popup, and a travel enquiry form with validation.', 'web college', '🏔️', '#bae6fd', '{HTML,CSS,JavaScript}', '', 'Visit Site →', true, '', 2),
  ('Web Tech Practicals', '20 lab practicals: forms, tables, CSS box model, navigation menu, JavaScript loops, functions, arrays, DOM and form validation.', 'college', '🧪', '#bbf7d0', '{HTML,CSS,JavaScript}', 'https://github.com/kalam108', 'View Code →', false, '', 3),
  ('Flutter Practice Apps', 'Small mobile apps I am building while learning Flutter and Dart, like a counter, a to-do list and a calculator.', 'app', '📱', '#fbcfe8', '{Flutter,Dart}', '', 'Coming Soon', false, '', 4);

insert into public.case_studies (slug, title, tag, lead, client, site_type, built_with, problem, features, published, sort) values
  (
    'nanotech',
    'NanoTech E-commerce',
    'Web',
    'A price-enquiry hardware store built for a local shop in Itahari where customers send their cart directly on WhatsApp.',
    'NanoTech, Itahari',
    'Hardware e-commerce',
    'React, Supabase, Vercel',
    'NanoTech, a hardware shop in Itahari, wanted its products online. Prices change with the market, so the shop wanted customers to ask for the price directly instead of seeing it on the site.',
    'Products without prices: Customers browse products and details; the price is told directly.
Cart to WhatsApp: The cart sends the list of items on WhatsApp to ask for the price.
Admin panel: Add, edit and delete products with photos uploaded from the phone.
Stock tracking: Stock coming in, units sold and low-stock alerts.',
    true,
    1
  )
on conflict (slug) do nothing;

