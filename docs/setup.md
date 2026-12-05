# Setup & Deployment Guide

This guide covers setting up **Kalam Portfolio** locally, configuring Supabase PostgreSQL + Storage, running automated tests, and deploying to Vercel.

---

## 1. Prerequisites

- **Node.js** `>= 18` (tested on Node `24.18.1` with zero external npm dependencies)
- **Supabase** account and dedicated project
- **Vercel** account (or `vercel` CLI for `vercel dev` / production deployment)
- Optional for full browser E2E testing: Microsoft Edge or Google Chrome installed locally

---

## 2. Environment Variables

Copy `.env.example` to `.env` (never commit `.env` to Git):

```bash
cp .env.example .env
```

| Variable | Required | Exposure | Description |
|---|---|---|---|
| `PORTFOLIO_SUPABASE_URL` | Yes | Server only | Supabase Project URL (`https://<id>.supabase.co`); also accepts `SUPABASE_URL` |
| `PORTFOLIO_SUPABASE_ANON_KEY` | Yes | Server only | Supabase `anon` or publishable (`sb_publishable_...`) key; also accepts `SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_ANON_KEY` |
| `PORTFOLIO_SERVICE_ROLE_KEY` | Yes | Server only | Supabase `service_role` or secret (`sb_secret_...`) key; also accepts `SUPABASE_SECRET_KEY`; **never** expose in `frontend/` or Git |
| `RATE_LIMIT_SALT` | Recommended | Server only | Random secret string used by `ipHash()` for HMAC/SHA-256 visitor & rate-limit hashing (defaults to `"kalam-portfolio"` if unset) |
| `STUDY_CODE_SECRET` | Optional | Server only | Secret used to hash BCA-notes access codes (falls back to `RATE_LIMIT_SALT`). Changing it turns off every code already sent |
| `TELEGRAM_BOT_TOKEN` | Optional | Server only | Bot token for instant message & website-request alerts |
| `TELEGRAM_CHAT_ID` | Optional | Server only | Destination Telegram chat ID |

---

## 3. Supabase Database & Storage Setup

1. Create a new project in Supabase.
2. Open **SQL Editor** and run the scripts in exact order:
   1. `database/migrations/001_initial_schema.sql`
   2. `database/migrations/002_visitor_stats_and_social_links.sql`
   3. `database/migrations/003_profile_cv_and_link_labels.sql`
   4. `database/migrations/004_profile_hobbies.sql`
   5. `database/migrations/005_other_skills_and_experience.sql`
   6. `database/migrations/006_visitor_activity_tracking.sql`
   7. `database/migrations/007_study_notes.sql` (BCA notes, questions & lab reports; private `study-notes` bucket)
   8. `database/migrations/008_student_portal.sql` (Student Portal accounts, `learn_courses`, chapters/lessons, enrollments, devices; private `payments` & `course-files` buckets)
   9. `database/policies/rls_policies.sql`
   10. `database/seeds/initial_content.sql` (seed content; sets initial profile photo to `images/kalam.jpg`)
3. Open **Authentication → Sign In / Providers** → Enable **Allow new users to sign up** ON and **Confirm email** ON (so students can register; admin stays restricted by `public.admins`), plus configure Google OAuth Redirect URLs (`https://<domain>/learn.html`, `https://<domain>/admin.html`, `http://localhost:2002/learn.html`, `http://localhost:2002/admin.html`).
5. Grant superadmin access in **SQL Editor** (replace `YOUR-LOGIN-EMAIL`):

   ```sql
   insert into public.admins (user_id, role)
   select id, 'superadmin'
   from auth.users
   where email = 'YOUR-LOGIN-EMAIL'
   on conflict (user_id) do nothing;
   ```

See [database.md](database.md) for table, storage bucket, and RLS details.

### BCA Study Notes (after migration 007)

1. Admin → **Study Notes** → **Subjects**: add the subjects of each semester.
2. **Files**: choose a semester, type (Notes / Final Exam Questions / Lab Reports), subject, title, then upload a PDF or photo (up to 20 MB). Files go to the **private** `study-notes` bucket.
3. Switch **“Notes button on the website”** ON. The 📚 button appears next to dark mode.
4. A visitor asks for one semester → Telegram message + Admin badge. **Approve** → choose 6 months / 30 days / no end date → a code like `KLM-7H3Q-M2XA` is shown **once** with Copy / WhatsApp buttons.
5. The code opens only that semester, on the first phone or computer that uses it. **Reset device** lets it move to a new phone; **Turn off code** stops it at once.

---

## 4. Running Locally

Because `frontend/js/` uses native ES modules (`<script type="module">`) and the backend serves `/api/*`, serve the project over HTTP rather than `file://`.

### Option A: Built-in Zero-Dependency Local Server (Port `2002`)

Mirrors `vercel.json` routing for both static assets (`frontend/**`) and serverless handlers (`backend/api/*.js`):

```bash
npm run dev
```

Open:
- Public site: `http://127.0.0.1:2002/`
- Admin panel: `http://127.0.0.1:2002/admin.html`

Override the port with `PORT=3000 npm run dev`.

### Option B: Vercel CLI

```bash
npm i -g vercel
npm run dev:vercel
```

---

## 5. Running Tests & Verification

```bash
# Syntax check every .js and .mjs file in the workspace
npm run check:syntax

# Run all automated tests
npm test
```

---

## 6. Deploying to Vercel

1. Push the repository to a private GitHub repository (`git status` should never include `.env`).
2. Import the repository in **Vercel** (`Framework Preset: Other`, no build command).
   - `vercel.json` sets `outputDirectory: "frontend"` with modern `rewrites`, `redirects`, and `headers` rules (no deprecated `builds` or `routes`), while root `api/*.js` entrypoints expose `backend/api/*.js` as zero-config Vercel Serverless Functions and enforce global security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`).
3. Add the environment variables from Section 2 under **Settings → Environment Variables** (Production & Preview).
4. Trigger a redeploy so functions pick up the variables.

> **PWA Cache Refresh:** Whenever you update cached static files in `frontend/`, bump `CACHE_VERSION` inside `frontend/sw.js` (currently `"v25"`).

