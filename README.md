# Kalam Portfolio + its own Admin

An admin panel completely separate from NanoTech: its own Supabase project, its own login,
its own panel at **/admin.html**. Works on desktop and mobile.

## How it is built (follows the plan)

| Part | What |
|---|---|
| Website | **one page**: `index.html` (Hero, Projects, Skills, About, Courses, Gallery, Hire Me, Contact). Case studies open in a popup: `index.html?case=nanotech`. Old links (`projects.html`, `hire.html`, `case-study.html?slug=…`) still work and jump to the right part. |
| Admin | `admin.html` + `js/admin.js` + `css/admin.css` (desktop sidebar, mobile bottom bar) |
| Backend | `api/` — Vercel functions. The **only** place that holds the service_role key |
| Database | `supabase/schema.sql` — tables, RLS, buckets, your starting content |

- The browser has **no Supabase client and no keys**. Website and admin talk only to `/api/...`.
- Admin = a row in the `admins` table with role `superadmin` (not an email written in code). Checked on every API call.
- Visitors can only read *published* content. Writing is only done by the backend.
- Forms: hidden spam trap, "too fast" check, max 3 requests / 5 messages per hour from one connection.
- New requests and unread messages show on the 🔔 bell (checks every minute), and a
  **Telegram message** is sent to your phone (Jarvis bot) the moment a form is sent.
- Dashboard → **Visitor activity** (last 7 days): phone or computer, where they came from (Google, Facebook…),
  rough city (from Vercel), which sections they scrolled to, which buttons they clicked, time spent, and a list of
  recent visitors. No names, no IP addresses, no cookies; activity older than 90 days is deleted.
- Dashboard: new requests, messages, **website visitors** (counted without cookies) and a
  **"Still to do"** list of empty things on the site (each item disappears once filled).
- Footer on every page: Facebook, WhatsApp, LinkedIn, GitHub, YouTube, Email — fill them in
  Admin → Profile; empty ones are hidden.
- Uploads: only JPG / PNG / WebP (+ PDF for certificates), max 5 MB, photos shrunk to 1600px before upload,
  and the server checks the real bytes of the file (a renamed file is deleted).
- No mock data. If a list is empty, that section is hidden. Real errors are shown, never hidden.
- The service worker never caches `/api` or the admin.

## Setup (one time)

**1. Supabase (new project, separate account)**
1. supabase.com → New project.
2. SQL Editor → paste all of `supabase/schema.sql` → Run.
   (Already ran an older schema.sql? Run `supabase/update-1.sql`, then `update-2.sql`, `update-3.sql`, `update-4.sql`, `update-5.sql`.)
3. Authentication → Users → **Add user** (your email + strong password).
4. Authentication → Sign In / Providers → turn **off** "Allow new users to sign up".
5. SQL Editor → find the commented block with `YOUR-LOGIN-EMAIL` in `schema.sql`, put your login email there and run only that block
   (this makes you superadmin).
6. Project Settings → API → copy **Project URL**, **anon public** key and **service_role** key.

**2. GitHub (private repo)** — push this folder. Never commit a `.env` file.

**3. Vercel** — New Project → import the repo (Framework: Other, no build command).
Settings → Environment Variables (Production + Preview):

```
PORTFOLIO_SUPABASE_URL        = https://xxxx.supabase.co
PORTFOLIO_SUPABASE_ANON_KEY   = (anon public key)
PORTFOLIO_SERVICE_ROLE_KEY    = (service_role key)   ← server only, never in any file
RATE_LIMIT_SALT               = (any long random text)
TELEGRAM_BOT_TOKEN            = (your Jarvis bot token)     ← optional
TELEGRAM_CHAT_ID              = (your chat id)              ← optional
```
Never paste the Telegram token or keys into chat, screenshots or code.
Redeploy after adding them. Then add your domain (and www).

**4. Log in** at `https://your-domain/admin.html` (there is also a small “Admin” link in the footer).

**Disconnect:** remove the four environment variables in Vercel (or delete your row in `admins`)
and redeploy — the admin and forms stop working, the database stays safe.

## Install as an app (Android / iPhone / computer)
- **Android (Chrome):** open the site → an “Install Kalam.” card appears (or ⋮ menu → *Install app*). It gets its own icon,
  opens full-screen without the browser bar, and long-pressing the icon shows shortcuts: Projects, Hire Me, Contact.
  If someone closed the card, a small “📲 Install app” button stays in the footer.
- **iPhone (Safari):** a hint shows *Share → Add to Home Screen*.
- **Offline:** the app keeps the last loaded content on the phone, so it still opens without internet
  (a page never opened before shows a small “You are offline” page).
- **Updates:** after you deploy, open phones show “A new version is ready — Refresh”.
- The install requires HTTPS (Vercel gives it automatically).

## Testing on your computer
The `/api` part needs Vercel's runner: `npm i -g vercel` then `vercel dev` in this folder
(with the same variables in a local `.env` file that is **not** committed).
Opening `index.html` directly will show empty sections, because there is no data without the API.

## Things to fill in Super Admin
- Courses → Apna College: your real progress % and video link.
- Case Studies → NanoTech: Challenges, Result, screenshots (empty parts stay hidden).
- Profile → Other Skills, Work Experience, Hobbies & Interests (comma lists), photo, CV (PDF — the “Download CV” button shows only after this); Gallery → real photos.

After changing site files, bump `CACHE_VERSION` in `sw.js` (v12 → v13) so phones get the update.
