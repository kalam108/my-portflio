-- =========================================
-- Kalam Portfolio - Seed Data for Supabase
-- =========================================
-- Run after backend/supabase-schema.sql to populate initial rows
-- matching js/data.js.

insert into public.skills (name, level, display_order) values
  ('HTML5', 85, 1),
  ('CSS3', 75, 2),
  ('JavaScript', 65, 3),
  ('React', 45, 4),
  ('Next.js', 40, 5),
  ('Supabase', 40, 6),
  ('Flutter / Dart', 30, 7);

insert into public.projects (
  title, description, categories, tech, emoji, bg_class, image_url, alt,
  is_featured, live_url, live_label, coming_soon, case_study_url, display_order
) values
  (
    'NanoTech E-commerce',
    'An online store for NanoTech, a hardware shop in Itahari. Customers browse products, add them to a cart, and send the list on WhatsApp to ask the price. It has an admin panel for products and stock.',
    array['web'],
    array['React', 'Supabase', 'WhatsApp'],
    '🛒',
    'img1',
    '',
    'NanoTech E-commerce hardware store preview',
    true,
    '',
    'Live Demo →',
    false,
    'case-study-nanotech.html',
    1
  ),
  (
    'Visit Nepal',
    'A tourism website (BCA mini project) with destinations, category filter, search, a photo gallery popup, and a travel enquiry form with validation.',
    array['web', 'college'],
    array['HTML', 'CSS', 'JavaScript'],
    '🏔️',
    'img2',
    '',
    'Visit Nepal tourism mini project preview',
    true,
    '',
    'Live Demo →',
    false,
    '',
    2
  ),
  (
    'Web Tech Practicals',
    '20 lab practicals: forms, tables, CSS box model, navigation menu, JavaScript loops, functions, arrays, DOM and form validation.',
    array['college'],
    array['HTML', 'CSS', 'JavaScript'],
    '🧪',
    'img3',
    '',
    'Web Technology college lab practicals preview',
    false,
    'https://github.com/kalam108',
    'View Code →',
    false,
    '',
    3
  ),
  (
    'Flutter Practice Apps',
    'Small mobile apps I am building while learning Flutter and Dart, like a counter, a to-do list and a calculator.',
    array['app'],
    array['Flutter', 'Dart'],
    '📱',
    'img4',
    '',
    'Flutter Practice Apps preview',
    false,
    '',
    'Coming Soon',
    true,
    '',
    4
  );

insert into public.courses (
  name, provider, type, status, progress, note, certificate_url, youtube_url, display_order
) values
  (
    'Python Programming',
    'Sushma Godawari College',
    'College',
    'completed',
    100,
    'Basic level',
    '',
    '',
    1
  ),
  (
    'C Programming',
    'Code IT (codeit.com.np)',
    'Online',
    'completed',
    100,
    '',
    '',
    '',
    2
  ),
  (
    'Python Programming',
    'Apna College (YouTube)',
    'YouTube',
    'in-progress',
    45,
    '',
    '',
    'https://www.youtube.com/watch?v=ERCMXc8x7mc',
    3
  );

insert into public.gallery (title, caption, category, image_url, alt, display_order) values
  ('NanoTech Store Build', 'Hardware catalog & WhatsApp checkout flow', 'Project', '', 'NanoTech store build preview', 1),
  ('BCA Lab Practicals', 'Web Technology & C programming exercises at college', 'College', '', 'BCA lab practicals preview', 2),
  ('Visit Nepal UI', 'Destination cards and interactive gallery popup', 'Web Design', '', 'Visit Nepal UI preview', 3),
  ('Flutter Practice', 'Learning mobile layouts and state with Dart', 'Mobile App', '', 'Flutter practice preview', 4),
  ('Itahari Workspace', 'Building websites and web apps in VS Code', 'Workspace', '', 'Itahari coding workspace preview', 5),
  ('College Workshop', 'Sushma Godawari College coding sessions', 'Campus', '', 'College workshop preview', 6);

