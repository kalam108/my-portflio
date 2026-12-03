# Database Architecture

**Engine**: Supabase PostgreSQL + Supabase Auth + Supabase Storage + Row Level Security (RLS).  
All browser requests communicate exclusively with `/api/*` Vercel Serverless Functions. The `PORTFOLIO_SERVICE_ROLE_KEY` stays strictly in backend environment variables.

---

## 1. Execution Order

Run SQL files in Supabase SQL Editor in this exact sequence:

1. `database/migrations/001_initial_schema.sql` — Core tables (`admins`, `profile`, `skills`, `education`, `courses`, `projects`, `case_studies`, `gallery`, `website_requests`, `messages`), `set_updated_at()` triggers, indexes, and Storage buckets.
2. `database/migrations/002_visitor_stats_and_social_links.sql` — Adds `facebook_url` / `youtube_url` to `profile`, creates `visits` table and `visitor_stats()` RPC (`Asia/Kathmandu` timezone).
3. `database/migrations/003_profile_cv_and_link_labels.sql` — Adds `cv_url` to `profile` and normalizes default project link labels (`Visit Site →`).
4. `database/migrations/004_profile_hobbies.sql` — Adds `hobbies text[]` to `profile`.
5. `database/migrations/005_other_skills_and_experience.sql` — Adds `other_skills text[]` and `experience text[]` to `profile` and appends `Linux`/`Docker` tools.
6. `database/migrations/006_visitor_activity_tracking.sql` — Extends `visits` (`visit_id`, `device`, `country`, `city`, `source`, `seconds`), creates `visit_events`, `activity_stats()`, and `trim_activity()` (90-day retention).
7. `database/policies/rls_policies.sql` — Enables RLS across all tables, grants public `SELECT` only on `published = true` content tables, and revokes anonymous/authenticated execution of internal analytics RPC functions.
8. `database/seeds/initial_content.sql` — Idempotent seed content (profile photo defaults to `images/kalam.jpg`, skills, education, courses, projects, NanoTech case study).

---

## 2. Tables Overview

| Table | Purpose | Public Read (`anon`) | Admin Write Path |
|---|---|---|---|
| `admins` | Maps `auth.users(id)` to `role = 'superadmin'` | Denied (RLS, no policy) | Manual SQL grant |
| `profile` | Single-row (`id = 1`) bio, links, CV URL, tools, hobbies, experience, `practicals_count` | `published = true` | `/api/admin?table=profile` |
| `skills` | Technical skill bars (`0..100`) | `published = true` | `/api/admin?table=skills` |
| `education` | Academic timeline entries | `published = true` | `/api/admin?table=education` |
| `courses` | College/Online/YouTube courses & certificate URLs | `published = true` | `/api/admin?table=courses` |
| `projects` | Portfolio project cards & `featured` flags | `published = true` | `/api/admin?table=projects` |
| `case_studies` | Detailed project write-ups keyed by unique `slug` | `published = true` | `/api/admin?table=case_studies` |
| `gallery` | Auto-scrolling photo strip items | `published = true` | `/api/admin?table=gallery` |
| `website_requests` | "Need a Website?" inquiries + `ip_hash` + `status` | Denied (RLS, no policy) | `/api/request` (create) & `/api/admin` |
| `messages` | Contact form submissions + `ip_hash` + `is_read` | Denied (RLS, no policy) | `/api/message` (create) & `/api/admin` |
| `visits` | Privacy-safe daily/7-day visitor metrics (`ip_hash`, `visit_id`, `device`, geo, `source`, `seconds`) | Denied (RLS, no policy) | `/api/visit` & `/api/track` |
| `visit_events` | Section views and click labels per `visit_id` (`90`-day retention) | Denied (RLS, no policy) | `/api/track` & `trim_activity()` |

---

## 3. Storage Buckets

Configured in `database/migrations/001_initial_schema.sql`:

| Bucket | Public | Size Limit | Allowed MIME Types |
|---|---|---|---|
| `portfolio-images` | Yes | `5 MB` (`5242880` bytes) | `image/jpeg`, `image/png`, `image/webp` |
| `certificates` | Yes | `5 MB` (`5242880` bytes) | `image/jpeg`, `image/png`, `image/webp`, `application/pdf` |
| `backups` | No | `50 MB` (`52428800` bytes) | Unrestricted |

Uploads go through signed URLs (`POST /api/upload?action=sign`) followed by magic-byte verification (`POST /api/upload?action=verify`). Spoofed files are deleted immediately.

