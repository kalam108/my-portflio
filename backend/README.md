# Backend Setup (Supabase)

This portfolio uses **Supabase** as its serverless backend. When Supabase credentials are empty in `../js/config.js`, the frontend automatically falls back to `../js/data.js` and opens the visitor's email client (`mailto:`) for form submissions.

## Files in `backend/`
- `supabase-schema.sql` — Creates the 6 PostgreSQL tables (`skills`, `projects`, `courses`, `gallery`, `website_requests`, `messages`) and enables Row Level Security (RLS).
- `seed.sql` — Inserts the default portfolio skills, projects, courses, and gallery items.

## Setup Steps
1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in the Supabase dashboard and run `supabase-schema.sql`.
3. Optionally run `seed.sql` to prefill your portfolio content.
4. Go to **Project Settings → API**, copy your **Project URL** and **`anon` public key**, and paste them into `../js/config.js`:
   ```js
   window.PORTFOLIO_CONFIG = {
     supabaseUrl: "https://your-project-id.supabase.co",
     supabaseAnonKey: "your-public-anon-key",
     contactEmail: "kalamchy88@gmail.com"
   };
   ```

> **Security Note:** Never place the `service_role` key in `js/config.js` or any browser file. The RLS policies in `supabase-schema.sql` allow public reads on portfolio tables and insert-only writes on `website_requests` and `messages` so visitor submissions stay private.

