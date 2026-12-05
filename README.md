# Kalam Portfolio + Super Admin

Personal portfolio website, PWA, privacy-first analytics engine, and standalone Super Admin dashboard for **Kalam Kumar Chaudhary** — organized into a clean frontend, backend, database, documentation, and test architecture.

---

## Architecture Overview

```text
kalam-portfolio/
├── api/                       # Zero-config Vercel Serverless entrypoints (forward to backend/api/)
├── frontend/                  # Static HTML, modular CSS, ES module JS, PWA assets
│   ├── pages/                 # index.html, admin.html, learn.html, projects.html, hire.html, case-study*.html
│   ├── css/                   # style.css (tokens/layout), responsive.css (breakpoints), admin.css, learn.css
│   ├── js/                    # main.js, admin.js, admin-portal.js, learn.js, api.js, auth.js, components/{cards,modals,navigation,notes,utils}.js
│   ├── public/                # images/ (incl. kalam.jpg), icons/, manifest.json, robots.txt, offline.html
│   └── sw.js                  # Service worker (CACHE_VERSION = v25)
├── backend/                   # Node.js Vercel Serverless Functions (@vercel/node)
│   ├── api/                   # Thin HTTP entry points (auth, admin, content, learn, message, request, study, upload, visit, track)
│   ├── services/              # Business logic (auth, content, learn, study, upload, analytics)
│   ├── middleware/            # RBAC (auth.middleware.js), rate-limit.js, validation.js
│   ├── config/                # Supabase REST/Auth/Storage client (supabase.js)
│   └── utils/                 # Shared helpers, IP hashing, Telegram alerts (helpers.js)
├── database/                  # Ordered PostgreSQL migrations, RLS policies, and seed data
│   ├── migrations/            # 001_initial_schema.sql … 008_student_portal.sql
│   ├── policies/              # rls_policies.sql
│   └── seeds/                 # initial_content.sql
├── docs/                      # Setup, API, and Database guides
├── tests/
│   ├── backend.test.js        # Server: login, spam, uploads, secrets
│   ├── frontend.test.mjs      # Files, links, content fallback
│   ├── browser.test.mjs       # Opens the site in Chrome, desktop + phone
│   └── dev-server.mjs         # Local server: npm run dev
├── .env.example
├── .gitignore
├── package.json
└── vercel.json
```

---

## Core Features Preserved

- **Public Portfolio (`frontend/pages/index.html`)**: Hero with typing roles and `images/kalam.jpg` profile photo, About info table & animated counters, Technical Skills bars & tools chips, Featured & All Projects (with filters), Courses & Certificates with `youtube-nocookie.com` video popup, Auto-scrolling Gallery carousel with lightbox & reduced-motion support, Education timeline, Hire Me website request form, Contact form, and dynamic footer social links.
- **PWA & Offline Support**: Install banner & Apple Home Screen hint, app shortcuts, Web App Manifest, and Service Worker (`frontend/sw.js` at `v25`, caching shell assets while never caching `/api/`, `admin`, or `learn`).
- **Super Admin Dashboard (`frontend/pages/admin.html`)**: Separate sidebar/mobile-bar portal with visitor & activity analytics, "Still to do" checklist, unread notifications, full CRUD for all sections, and signed upload + magic-byte inspection.
- **BCA Study Notes (📚 button)**: Semester 1–8 → Notes, Final Exam Questions and Lab Reports. Titles are public; files sit in a private bucket and open only via the Student Portal (`/learn.html?view=notes`) with an admin-approved semester request.
- **Student Portal (`frontend/pages/learn.html`, 🎓 Portal button)**: Student accounts (email + password, Google Sign-In, 3-step Forgot Password), free & screenshot-verified paid video courses (`learn_courses`), custom protected YouTube player with moving email/ID watermark, lesson progress/resume, BCA Notes access by account, and per-student device limit.
- **Zero Client Secrets**: The browser holds no Supabase keys; all calls route through `/api/*`, verified server-side against `public.admins` (`role = 'superadmin'`).

---

## Quick Start

1. **Configure Environment**: Copy `.env.example` to `.env` and fill in your Supabase keys (`PORTFOLIO_SUPABASE_URL`, `PORTFOLIO_SUPABASE_ANON_KEY`, `PORTFOLIO_SERVICE_ROLE_KEY`, `RATE_LIMIT_SALT`, plus optional Telegram variables).
2. **Initialize Database**: Run `database/migrations/001`–`006`, `database/policies/rls_policies.sql`, and `database/seeds/initial_content.sql` in Supabase SQL Editor.
3. **Run Locally (Port `2002`)**:
   ```bash
   npm run dev
   ```
   Open `http://127.0.0.1:2002/` (or `http://127.0.0.1:2002/admin.html`).
4. **Verify Syntax & Tests**:
   ```bash
   npm run check:syntax
   npm test
   ```

---

## Documentation

- [Setup & Deployment Guide](docs/setup.md)
- [API Documentation](docs/api-documentation.md)
- [Database Architecture & RLS](docs/database.md)
