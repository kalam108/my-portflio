# Kalam Portfolio

Personal portfolio website for **Kalam** (BCA 3rd Semester student & web developer from Itahari, Nepal), built with plain HTML, CSS, JavaScript, PWA offline support, and optional Supabase backend integration.

## Project Structure (Frontend vs Backend)

### Frontend (Root — static hosting & GitHub Pages ready)
| Path | Role |
| --- | --- |
| `index.html` | Home page (Hero, About, Skills, Featured Projects, Courses & Certificates, Gallery, Education, Hire CTA, Contact) |
| `projects.html` | All projects page with `All`, `Web`, `App`, and `College` filters |
| `case-study-nanotech.html` | NanoTech E-commerce case study page |
| `hire.html` | "Need a Website?" project request form and 3-step workflow |
| `css/style.css` | Shared responsive styles, light/dark theme variables, desktop header, and mobile bottom navigation |
| `js/script.js` | Shared interactivity, modals, filters, validation, PWA registration, and Supabase REST / email fallback logic |
| `js/data.js` | Default skills, tools, projects, courses, and gallery fallback data |
| `js/config.js` | Supabase project URL, public `anon` key (empty by default), and fallback email address |
| `manifest.json` | Web App Manifest for installable PWA support |
| `sw.js` | Service Worker (`CACHE_VERSION = "v3"`) for offline caching |
| `images/` | PWA icons (`icon.svg`, `icon-192.png`, `icon-512.png`) and future screenshots |

### Backend (`backend/` — Supabase SQL & setup)
| Path | Role |
| --- | --- |
| `backend/supabase-schema.sql` | Creates `skills`, `projects`, `courses`, `gallery`, `website_requests`, and `messages` tables with RLS policies |
| `backend/seed.sql` | Initial rows matching `js/data.js` |
| `backend/README.md` | Step-by-step guide to connect Supabase |

## Run Locally

```bash
python -m http.server 2002
```

Then open `http://localhost:2002/index.html`.

## Connecting Supabase (Optional)

1. Follow [backend/README.md](backend/README.md) to run `backend/supabase-schema.sql` and `backend/seed.sql`.
2. Add your Supabase URL and public `anon` key in `js/config.js`.
3. Never place a `service_role` key in browser code. When disconnected, the site loads `js/data.js` and opens an email (`mailto:`) with submitted form details.
