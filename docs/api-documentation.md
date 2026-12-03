# API Documentation

All backend handler logic lives in `backend/api/*.js` and is exposed at `/api/<name>` via zero-config root `api/*.js` entrypoints (alongside modern `outputDirectory`, `headers`, `redirects`, and `rewrites` in `vercel.json`).

- **Authentication**: Protected admin endpoints require `Authorization: Bearer <access_token>` belonging to a user present in `public.admins` with `role = 'superadmin'`.
- **Content-Type & Caching**: Responses return JSON with `Cache-Control: no-store` by default (except `GET /api/content`, which uses `public, s-maxage=60, stale-while-revalidate=300`).
- **Rate Limiting & Anti-Spam**: Public submission endpoints verify a honeypot (`website_url` must be empty), minimum form dwell time (`started_at` at least 3,000 ms ago), and IP-hash sliding windows stored in PostgreSQL.

---

## 1. `GET /api/content`

Returns all published portfolio data (`published = true`) for the public website.

- **Auth**: Public
- **Response (`200 OK`)**:

```json
{
  "profile": { "...": "..." },
  "skills": [],
  "education": [],
  "courses": [],
  "projects": [],
  "caseStudies": [],
  "gallery": []
}
```

Unpublished `case_study_slug` references on projects are automatically stripped to `""` so private case studies cannot be probed.

---

## 2. `POST /api/message`

Submits a public contact message from the Contact form.

- **Auth**: Public
- **Rate Limit**: Max `5` submissions per `60` minutes per IP hash
- **Request Body**:
  - `name` (string, required, `2..100` chars)
  - `email` (string, required, valid email format, max `150` chars)
  - `subject` (string, required, max `200` chars)
  - `message` (string, required, `10..3000` chars)
  - `website_url` (honeypot, must be empty)
  - `started_at` (epoch ms timestamp, optional spam timing check)
- **Responses**:
  - `201 Created`: `{ "ok": true }` (also dispatches optional Telegram alert)
  - `400 Bad Request`: Validation or spam-check error
  - `429 Too Many Requests`: Rate limit exceeded

---

## 3. `POST /api/request`

Submits a "Need a Website?" project inquiry from the Hire Me section.

- **Auth**: Public
- **Rate Limit**: Max `3` submissions per `60` minutes per IP hash
- **Request Body**:
  - `name` (string, required, `2..100` chars)
  - `phone` (string, required, `7..20` chars matching `/^[0-9+\-\s()]{7,20}$/`)
  - `website_type` (string, required, max `60` chars)
  - `details` (string, required, `10..3000` chars)
  - `email` (string, optional, valid email if non-empty, max `150` chars)
  - `business_name`, `has_domain`, `budget`, `deadline` (optional strings)
  - `features` (array of strings, max `20` items, `60` chars each)
  - `website_url` (honeypot) & `started_at` (spam timing check)
- **Responses**:
  - `201 Created`: `{ "ok": true }`
  - `400 Bad Request` / `429 Too Many Requests`

---

## 4. `POST /api/visit`

Records one privacy-preserving page visit (one-way hashed IP, zero cookies, skips bots and `/admin`).

- **Auth**: Public
- **Request Body**:
  - `path` (string, sanitized path, defaults to `"/"`)
  - `visit_id` (alphanumeric/hyphen ID `8..40` chars, deduplicates per visit)
  - `ref` (referrer URL, mapped to canonical source names like Google, GitHub, Facebook, Direct)
  - `src` (explicit source tag, e.g. `"app"` → `"Installed app"`)
- **Headers Read**: `User-Agent`, `X-Vercel-IP-City`, `X-Vercel-IP-Country`
- **Response**: `204 No Content`

---

## 5. `POST /api/track`

Appends engagement telemetry (`section` impressions, `click` actions, and active `seconds`) to an existing recent visit (within 12 hours).

- **Auth**: Public
- **Request Body**:
  - `visit_id` (string matching `/^[a-z0-9-]{8,40}$/i`)
  - `seconds` (number clamped `0..3600`, only updates upward)
  - `events` (array up to `30` objects `{ k: "section" | "click", n: "<label>" }`, capped at `120` stored events per visit)
- **Response**: `204 No Content`

---

## 6. `POST /api/auth?action=<action>`

Manages Super Admin authentication sessions against Supabase Auth + `public.admins` check.

| Query `action` | Auth | Request Body | Response (`200 OK`) |
|---|---|---|---|
| `login` | Public | `{ email, password }` | `{ access_token, refresh_token, expires_at, email }` |
| `refresh` | Public | `{ refresh_token }` | `{ access_token, refresh_token, expires_at, email }` |
| `me` | Superadmin Bearer | `{}` | `{ email }` |
| `logout` | Bearer optional | `{}` | `{ ok: true }` |

Non-superadmin accounts receive `403 Forbidden`; invalid tokens receive `401 Unauthorized`.

---

## 7. `GET / POST / PATCH / DELETE /api/admin?table=<table>`

Superadmin CRUD and dashboard summary endpoint (`requireSuperadmin` on every method).

### Supported `table` Values

- `summary` (`GET` only): Returns `{ newRequests, unreadMessages }`, or with `&full=1` adds `counts`, `latestRequest`, `visitors`, `activity`, and actionable `todo` items.
- `profile` (`GET`, `PATCH`; single row `id=1`)
- `skills` (`GET`, `POST`, `PATCH&id=<uuid>`, `DELETE&id=<uuid>`)
- `education` (`GET`, `POST`, `PATCH&id=<uuid>`, `DELETE&id=<uuid>`)
- `courses` (`GET`, `POST`, `PATCH&id=<uuid>`, `DELETE&id=<uuid>`)
- `projects` (`GET`, `POST`, `PATCH&id=<uuid>`, `DELETE&id=<uuid>`)
- `case_studies` (`GET`, `POST`, `PATCH&id=<uuid>`, `DELETE&id=<uuid>`)
- `gallery` (`GET`, `POST`, `PATCH&id=<uuid>`, `DELETE&id=<uuid>`)
- `website_requests` (`GET`, `PATCH&id=<uuid>` for `status`, `DELETE&id=<uuid>`; `POST` returns `405`)
- `messages` (`GET`, `PATCH&id=<uuid>` for `is_read`, `DELETE&id=<uuid>`; `POST` returns `405`)

URL fields (`photo_url`, `cv_url`, social links, project/course/case-study URLs) accept `https://...`, `http://...`, empty string `""`, or validated relative local images matching `images/<filename>`.

---

## 8. `POST /api/upload?action=sign|verify`

Two-step signed Storage upload with server-side magic-byte verification (Superadmin only).

| Query `action` | Body | Response (`200 OK`) | Notes |
|---|---|---|---|
| `sign` | `{ bucket, size, type }` | `{ path, uploadUrl }` | Max `5 MB`; `portfolio-images` allows JPG/PNG/WebP; `certificates` allows JPG/PNG/WebP/PDF |
| `verify` | `{ bucket, path }` | `{ url }` | Downloads uploaded object, verifies magic bytes (`JPEG`, `PNG`, `WEBP`, `%PDF-`) matching extension, deletes spoofed files and returns `400` |

