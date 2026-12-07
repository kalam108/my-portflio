// =========================================
// Kalam. Learn — Student Portal SPA
// Catalog, Login/Signup/Google/3-step Forgot Password, Student LMS Dashboard,
// Enrollments (free & payment proof upload), BCA Notes by account, & Protected Player.
// =========================================

import { escapeHtml as esc, sanitizeUrl } from "./components/utils.js";

const SESSION_KEY = "kalam_student_session";
const DEVICE_KEY = "kalam_student_device";
const YT_HOST = "https://www.youtube-nocookie.com";

const ICONS = {
  overview: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"></path>',
  courses: '<polygon points="5 3 19 12 5 21 5 3"></polygon>',
  notes: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>',
  notifications: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path>',
  progress: '<path d="M3 3v18h18"></path><path d="M7 15l4-4 4 3 5-7"></path>',
  certificates: '<circle cx="12" cy="8" r="6"></circle><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"></path>',
  payments: '<rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="2" y1="10" x2="22" y2="10"></line>',
  settings: '<circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><path d="m16 17 5-5-5-5"></path><path d="M21 12H9"></path>',
  sun: '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"></path>'
};

const RULES = {
  len: (p) => p.length >= 8,
  upper: (p) => /[A-Z]/.test(p),
  lower: (p) => /[a-z]/.test(p),
  num: (p) => /[0-9]/.test(p),
  sym: (p) => /[^A-Za-z0-9]/.test(p)
};

const EYE_SVG =
  '<svg class="eye-open" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle></svg>' +
  '<svg class="eye-off" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.7 5.1A10.9 10.9 0 0 1 12 5c6.4 0 10 7 10 7a18.5 18.5 0 0 1-2.2 3.1"></path><path d="M6.6 6.6A18.4 18.4 0 0 0 2 12s3.6 7 10 7a10.6 10.6 0 0 0 5.4-1.5"></path><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path><path d="m2 2 20 20"></path></svg>';

const GOOGLE_SVG =
  '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.1 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';

const svg = (path, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

const state = {
  session: null,
  me: null,
  catalog: null,
  catalogTab: "courses",
  route: { view: "catalog", course: "", lesson: "", sem: 0 },
  courseData: null,
  lessonData: null,
  notesData: null,
  notifications: [],
  devices: [],
  authTab: "login",
  resetStep: "email", // email | code | newpw
  resetTicket: "",
  resetSentTo: "",
  askSem: 0
};

let ytPlayer = null;
let playerTimer = null;
let saveProgressTimer = null;
let wmTimer = null;
let resendTimer = null;
let activeLessonId = "";
let marked90 = false;

const appEl = () => document.getElementById("app");

function toast(msg, isError) {
  const t = document.getElementById("toast");
  if (!t) return;
  t.textContent = msg;
  t.className = "toast show" + (isError ? " error" : "");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => (t.className = "toast"), isError ? 5500 : 2800);
}

function isDark() {
  return document.body.classList.contains("dark");
}

function applyTheme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  document.body.classList.toggle("dark", dark);
  try {
    localStorage.setItem("theme", dark ? "dark" : "light");
  } catch {}
  document.querySelectorAll("[data-theme-toggle]").forEach((b) => {
    b.innerHTML = svg(dark ? ICONS.sun : ICONS.moon, 18);
    b.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  });
}

function getDeviceId() {
  try {
    let id = localStorage.getItem(DEVICE_KEY) || "";
    if (!/^[a-z0-9-]{16,64}$/i.test(id)) {
      id =
        window.crypto && crypto.randomUUID
          ? crypto.randomUUID()
          : "st" + Date.now().toString(36) + Math.random().toString(36).slice(2, 16);
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return "st-" + Math.random().toString(36).slice(2, 18) + Date.now().toString(36);
  }
}

function loadSession() {
  try {
    state.session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    state.session = null;
  }
  return state.session;
}

function saveSession(s) {
  state.session = s;
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  } catch {}
}

let refreshing = null;
async function freshToken(force = false) {
  if (!state.session) throw Object.assign(new Error("Please log in."), { status: 401 });
  const soon = Math.floor(Date.now() / 1000) + 60;
  if (!force && state.session.expires_at > soon) return state.session.access_token;
  if (!refreshing) {
    refreshing = rawCall("/api/learn?action=refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Device": getDeviceId() },
      body: JSON.stringify({ refresh_token: state.session.refresh_token })
    })
      .then((s) => {
        saveSession(Object.assign({}, state.session, s));
        return s.access_token;
      })
      .finally(() => (refreshing = null));
  }
  return refreshing;
}

async function rawCall(url, opts = {}) {
  const res = await fetch(url, opts);
  let data = null;
  try {
    data = await res.json();
  } catch {}
  if (!res.ok) {
    const err = new Error((data && data.error) || "Something went wrong.");
    err.status = res.status;
    throw err;
  }
  return data;
}

async function api(action, method = "GET", body, auth = true, retried = false) {
  const url = "/api/learn?action=" + encodeURIComponent(action) + (method === "GET" && body ? "&" + new URLSearchParams(body).toString() : "");
  const headers = { "X-Device": getDeviceId() };
  if (auth && state.session) {
    headers.Authorization = "Bearer " + (await freshToken(false));
  }
  if (method !== "GET" && body !== undefined) headers["Content-Type"] = "application/json";
  try {
    return await rawCall(url, {
      method,
      headers,
      body: method !== "GET" && body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch (err) {
    if (auth && err.status === 401 && !retried && state.session) {
      try {
        await freshToken(true);
        return await api(action, method, body, auth, true);
      } catch (e2) {
        saveSession(null);
        state.me = null;
        toast(e2.message || "Please log in again.", true);
        go({ view: "login" }, true);
        throw e2;
      }
    }
    throw err;
  }
}

function fmtSecs(sec) {
  sec = Math.max(0, Math.floor(Number(sec || 0)));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function fmtTotal(sec) {
  sec = Math.max(0, Number(sec || 0));
  if (!sec) return "Self-paced";
  const h = Math.floor(sec / 3600);
  const m = Math.ceil((sec % 3600) / 60);
  return h ? `${h} hr ${m ? m + " min" : ""}`.trim() : `${m} min`;
}

function fmtDate(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return String(iso).slice(0, 10);
  }
}

function isEnrActive(e) {
  if (!e || e.status !== "approved") return false;
  return !e.expires_at || new Date(e.expires_at).getTime() > Date.now();
}

function enrollmentForCourse(courseId) {
  const list = (state.me && state.me.enrollments) || [];
  return list.find((e) => e.item_type === "course" && e.course_id === courseId) || null;
}

function enrollmentForSem(sem) {
  const list = (state.me && state.me.enrollments) || [];
  return list.find((e) => e.item_type === "semester" && e.semester === sem) || null;
}

function destroyPlayer() {
  clearInterval(playerTimer);
  clearInterval(saveProgressTimer);
  clearInterval(wmTimer);
  if (ytPlayer && ytPlayer.destroy) {
    try {
      ytPlayer.destroy();
    } catch {}
  }
  ytPlayer = null;
}

function readRouteFromUrl() {
  const q = new URLSearchParams(window.location.search);
  const view = q.get("view") || (state.session ? "overview" : "catalog");
  return {
    view,
    course: q.get("course") || "",
    lesson: q.get("lesson") || "",
    sem: Number(q.get("sem") || 0)
  };
}

function go(next, replace = false) {
  destroyPlayer();
  closeSheet();
  const r = Object.assign({ view: "catalog", course: "", lesson: "", sem: 0 }, next);
  state.route = r;
  const q = new URLSearchParams();
  if (r.view) q.set("view", r.view);
  if (r.course) q.set("course", r.course);
  if (r.lesson) q.set("lesson", r.lesson);
  if (r.sem) q.set("sem", String(r.sem));
  const url = `${window.location.pathname}?${q.toString()}`;
  try {
    if (replace) history.replaceState(r, "", url);
    else history.pushState(r, "", url);
  } catch {}
  renderView();
  window.scrollTo(0, 0);
}

// ---------- Shell & Renderers ----------

function publicHeaderHtml() {
  return (
    '<header class="pub-header"><div class="pub-header-inner">' +
    '<a class="brand-row" href="/learn.html?view=catalog"><img class="brand-avatar" src="/images/kalam.jpg" alt="Kalam"><span class="brand-name">Kalam<span>.</span> <small>Learn</small></span></a>' +
    '<div class="pub-actions">' +
    `<button type="button" class="icon-btn" data-theme-toggle aria-label="Toggle theme">${svg(isDark() ? ICONS.sun : ICONS.moon, 18)}</button>` +
    '<a class="btn btn-ghost btn-sm pub-web-btn" href="/index.html" aria-label="Website">' +
    `${svg('<path d="M14 4h6v6"></path><path d="M10 14 20 4"></path><path d="M20 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h5"></path>', 17)}<span class="hide-xs">Website</span></a>` +
    (state.session
      ? '<button type="button" class="btn btn-sm pub-login-btn" data-go="overview">Dashboard</button>'
      : state.route.view === "login" || state.route.view === "signup" || state.route.view === "forgot"
        ? "" // on the log in page itself, no second Log in button
        : '<button type="button" class="btn btn-ghost btn-sm" data-go="login">Log in</button><button type="button" class="btn btn-sm pub-login-btn" data-go="signup">Sign up</button>') +
    "</div></div></header>"
  );
}

// days until a course batch starts ("2026-12-10" → 3), or null
function daysUntil(dateStr) {
  if (!dateStr) return null;
  const d = new Date(String(dateStr).slice(0, 10) + "T00:00:00");
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - today.getTime()) / 86400000);
}

function startsLabel(c) {
  const n = daysUntil(c.starts_on);
  if (n === null || n < 0) return "";
  return n === 0 ? "Starts today" : n === 1 ? "Starts tomorrow" : `Starts in ${n} days`;
}

function priceHtml(c) {
  if (!Number(c.price)) return '<b class="lp-price lp-free">Free</b>';
  const old = Number(c.old_price || 0);
  return (
    `<b class="lp-price">Rs ${Number(c.price).toLocaleString("en-IN")}</b>` +
    (old > Number(c.price)
      ? `<span class="lp-old"><s>Rs ${old.toLocaleString("en-IN")}</s><span class="tag tag-green">${Math.round(((old - c.price) * 100) / old)}% off</span></span>`
      : "")
  );
}

function courseCardHtml(c) {
  const starts = startsLabel(c);
  const isNew = c.created_at && Date.now() - new Date(c.created_at).getTime() < 14 * 86400000;
  const badge = starts ? `⚡ ${starts}` : !Number(c.price) ? "Free" : isNew ? "New" : "";
  const badgeCls = starts ? "lp-badge-soon" : !Number(c.price) ? "lp-badge-free" : "lp-badge-new";
  return (
    `<button type="button" class="card lp-course" data-open-course="${esc(c.slug)}">` +
    `<span class="lp-cover">${sanitizeUrl(c.cover_url) ? `<img src="${esc(sanitizeUrl(c.cover_url))}" alt="" loading="lazy">` : "🎬"}` +
    (badge ? `<span class="lp-badge ${badgeCls}">${esc(badge)}</span>` : "") +
    "</span>" +
    `<span class="lp-course-body"><b class="lp-course-title">${esc(c.title)}</b>` +
    (c.tagline ? `<span class="muted lp-tagline">${esc(c.tagline)}</span>` : "") +
    `<span class="muted lp-meta">▶ ${c.lesson_count} ${c.lesson_count === 1 ? "lesson" : "lessons"}${c.total_duration_sec ? " · " + esc(fmtTotal(c.total_duration_sec)) : ""}${c.public_count ? ` · ${c.public_count} free` : ""}</span>` +
    `<span class="lp-course-foot"><span class="lp-price-box">${priceHtml(c)}</span><span class="lp-view">View →</span></span>` +
    "</span></button>"
  );
}

function sectionHead(tag, title, sub) {
  return `<div class="lp-head"><span class="lp-chip">${esc(tag)}</span><h2>${esc(title)}</h2>${sub ? `<p class="muted">${esc(sub)}</p>` : ""}</div>`;
}

// Learn page before log in (like a course website): courses with price, free videos, FAQ, WhatsApp
function catalogHtml() {
  const cat = state.catalog;
  if (!cat || !cat.enabled) {
    return (
      publicHeaderHtml() +
      '<main class="pub-wrap"><div class="card empty"><h2>Student Portal is closed right now</h2><p class="muted">Please check again later.</p><a class="btn" href="/index.html">Back to portfolio</a></div></main>'
    );
  }
  const courses = cat.courses || [];
  const st = cat.stats || {};
  const hasFree = courses.some((c) => c.public_count > 0);

  const hero =
    '<section class="lp-hero"><div class="lp-hero-text">' +
    '<span class="lp-chip">Simple lessons for BCA &amp; beginners</span>' +
    "<h1>Learn coding with Kalam — in easy words</h1>" +
    '<p class="muted">Short video lessons you can watch on phone or laptop. Free YouTube lessons are open to everyone; my own courses open after you log in.</p>' +
    '<div class="lp-hero-btns"><a class="btn" href="#lpCourses">Browse courses ↓</a>' +
    (hasFree ? '<a class="btn btn-ghost" href="#lpFree">▶ Watch free videos</a>' : '<button type="button" class="btn btn-ghost" data-go="signup">Create free account</button>') +
    '</div></div><div class="lp-hero-art" aria-hidden="true">🎓</div></section>';

  const statBox = (icon, n, label) => `<div class="lp-stat"><span aria-hidden="true">${icon}</span><div><b>${esc(String(n))}</b><small>${esc(label)}</small></div></div>`;
  const stats =
    '<section class="lp-stats">' +
    statBox("🎬", st.courses ?? courses.length, st.courses === 1 ? "Course" : "Courses") +
    statBox("▶", st.lessons ?? 0, "Video lessons") +
    statBox("⏱", st.total_duration_sec ? fmtTotal(st.total_duration_sec) : "—", "Of learning") +
    statBox("🆓", st.free_videos ?? 0, "Free videos") +
    "</section>";

  const soonList = courses.filter((c) => startsLabel(c)).sort((a, b) => daysUntil(a.starts_on) - daysUntil(b.starts_on));
  const soon = soonList.length
    ? '<section class="lp-section"><h2 class="lp-h2">New batch starting soon</h2><p class="muted lp-sub">Lessons open on this date — join now to get them first.</p><div class="lp-soon">' +
      soonList
        .map(
          (c) =>
            `<button type="button" class="card lp-soon-card" data-open-course="${esc(c.slug)}"><span class="lp-soon-tag">● ${esc(startsLabel(c))}</span>` +
            `<b>${esc(c.title)}</b><span class="muted">📅 Starts: <b>${esc(fmtDate(c.starts_on))}</b></span>${priceHtml(c)}</button>`
        )
        .join("") +
      "</div></section>"
    : "";

  const grid =
    '<section class="lp-section" id="lpCourses">' +
    sectionHead("Courses", "Pick a course and start today", "Price, lessons and start date are on every card. Open a card to see all lessons.") +
    (courses.length ? `<div class="lp-grid">${courses.map(courseCardHtml).join("")}</div>` : '<div class="card empty">No courses yet. Please check again soon.</div>') +
    "</section>";

  // BCA Notes live on the home page popup (access code, one semester, one device) — this card just leads there
  const nt = cat.notes || {};
  const notesCard = nt.enabled
    ? '<section class="lp-section" id="lpNotes"><div class="card lp-notes">' +
      '<span class="lp-notes-icon" aria-hidden="true">📚</span>' +
      '<div class="grow"><b class="lp-notes-title">BCA Notes, Final Exam Questions &amp; Lab Reports</b>' +
      '<p class="muted">Semester → Subject → Unit 1, 2, 3… Ask for an access code once — it opens your semester on your phone or laptop.</p>' +
      '<div class="lp-notes-sems">' +
      (nt.semesters || []).map((n) => `<a class="pill" href="/index.html?notes=${Number(n)}">Sem ${Number(n)}</a>`).join("") +
      "</div></div>" +
      '<a class="btn lp-notes-btn" href="/index.html?notes=0">📚 Open BCA Notes</a></div></section>'
    : "";

  const firstFree = courses.find((c) => c.public_count > 0);
  const free = firstFree
    ? `<section class="lp-section" id="lpFree"><button type="button" class="lp-free-strip" data-open-course="${esc(firstFree.slug)}">` +
      '<span class="lp-free-icon" aria-hidden="true">▶</span><span class="grow"><b>Free YouTube lessons — no login needed</b>' +
      '<small class="muted">Good videos from other YouTube teachers, always with their channel name and link.</small></span><span class="lp-free-go">Watch free →</span></button></section>'
    : "";

  const why = [
    ["Short, clear videos", "One topic per video, in simple Nepali / Hindi / English."],
    ["My own private videos", "My own lessons open only after you log in and join the course."],
    ["Watch anywhere", "Phone or laptop — your progress is saved on your account."],
    ["Track your progress", "Mark lessons done and see how much is left."],
    ["Free videos with credit", "Other teachers' YouTube videos show their name and link."],
    ["Ask on WhatsApp", "Stuck? Message me and I reply when I can."]
  ];
  const whyHtml =
    '<section class="lp-section">' +
    sectionHead("Why learn here", "What you get", "Everything a beginner needs, nothing extra.") +
    '<div class="lp-why">' +
    why.map(([t, d], i) => `<div class="card lp-why-card"><span class="lp-num">${String(i + 1).padStart(2, "0")}</span><div><b>${esc(t)}</b><p class="muted">${esc(d)}</p></div></div>`).join("") +
    "</div></section>";

  const faqs = cat.faq || [];
  const wa = cat.whatsapp ? `https://wa.me/${encodeURIComponent(cat.whatsapp)}` : "";
  const faqHtml =
    faqs.length || wa
      ? '<section class="lp-section lp-faq-wrap" id="lpFaq">' +
        (faqs.length
          ? sectionHead("FAQ", "Got questions?", "") +
            '<div class="lp-faq">' +
            faqs.map((f, i) => `<details class="card lp-faq-item"${i === 0 ? " open" : ""}><summary><b>${esc(f.question)}</b><span class="lp-plus" aria-hidden="true">+</span></summary><p class="muted">${esc(f.answer)}</p></details>`).join("") +
            "</div>"
          : "") +
        (wa
          ? `<div class="lp-wa"><p><b>Still confused? Ask me directly.</b></p><a class="btn lp-wa-btn" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">💬 Chat on WhatsApp</a></div>`
          : "") +
        "</section>"
      : "";

  const cta = state.session
    ? ""
    : '<section class="lp-section"><div class="card cta-card"><div><b>One free account for all courses</b><p class="muted" style="margin:2px 0 0">Log in to open my own videos, track progress and continue where you stopped.</p></div><button type="button" class="btn" data-go="signup">Log in / Sign up</button></div></section>';

  return (
    publicHeaderHtml() +
    '<main class="pub-wrap lp">' +
    hero +
    stats +
    soon +
    grid +
    notesCard +
    free +
    whyHtml +
    faqHtml +
    cta +
    "</main>" +
    '<footer class="lp-foot">© ' + new Date().getFullYear() + ' Kalam Kumar Chaudhary · <a href="/index.html">Portfolio</a></footer>'
  );
}

function passwordRulesHtml() {
  return (
    '<ul class="pw-rules" id="stPwRules" aria-live="polite">' +
    '<li data-rule="len">8 or more characters</li>' +
    '<li data-rule="upper">A capital letter (A–Z)</li>' +
    '<li data-rule="lower">A small letter (a–z)</li>' +
    '<li data-rule="num">A number (0–9)</li>' +
    '<li data-rule="sym">A symbol (@ # ! …)</li></ul>'
  );
}

function otpBoxesHtml(id) {
  return (
    `<div class="otp-group" id="${id}" role="group" aria-label="6-digit code">` +
    [0, 1, 2, 3, 4, 5]
      .map(
        (i) =>
          `<input type="text" class="otp-box" data-otp="${i}" inputmode="numeric" pattern="[0-9]*" maxlength="1" aria-label="Digit ${i + 1} of 6" autocomplete="${i === 0 ? "one-time-code" : "off"}">`
      )
      .join("") +
    "</div>"
  );
}

function authCardHtml() {
  const isForgot = state.route.view === "forgot";
  if (isForgot) {
    let body = "";
    if (state.resetStep === "email") {
      body =
        '<form id="stForgotForm" class="card auth-card" novalidate>' +
        '<div class="auth-head"><h1>Forgot password?</h1><p>Enter your student email to get a 6-digit code.</p></div>' +
        '<label>Email<input type="email" id="stForgotEmail" autocomplete="username" required></label>' +
        '<button type="submit" class="btn btn-block" id="stForgotBtn">Send code</button>' +
        '<p class="form-error" id="stForgotErr" role="alert"></p>' +
        '<button type="button" class="link-btn" data-go="login">← Back to log in</button></form>';
    } else if (state.resetStep === "code") {
      body =
        '<form id="stResetCodeForm" class="card auth-card" novalidate>' +
        `<div class="auth-head"><h1>Check your email</h1><p>Code sent to <b>${esc(state.resetSentTo)}</b> (valid 10 min).</p></div>` +
        otpBoxesHtml("stResetOtp") +
        '<button type="submit" class="btn btn-block" id="stResetCodeBtn">Verify code</button>' +
        '<p class="form-error" id="stResetCodeErr" role="alert"></p>' +
        '<div class="auth-row"><button type="button" class="link-btn" data-go="login">← Back</button><button type="button" class="link-btn" id="stResetResend" disabled>Send again (60)</button></div></form>';
    } else {
      body =
        '<form id="stResetForm" class="card auth-card" novalidate>' +
        '<div class="auth-head"><h1>New password</h1><p>Code verified ✓ Make a strong password.</p></div>' +
        `<label>New password<span class="pw-field"><input type="password" id="stNewPw" autocomplete="new-password" required><button type="button" class="pw-toggle" data-eye="stNewPw" aria-label="Show password">${EYE_SVG}</button></span></label>` +
        `<label>Confirm password<span class="pw-field"><input type="password" id="stNewPw2" autocomplete="new-password" required><button type="button" class="pw-toggle" data-eye="stNewPw2" aria-label="Show password">${EYE_SVG}</button></span><small class="pw-match" id="stResetMatch"></small></label>` +
        passwordRulesHtml() +
        '<button type="submit" class="btn btn-block" id="stResetBtn" disabled>Save new password</button>' +
        '<p class="form-error" id="stResetErr" role="alert"></p></form>';
    }
    return publicHeaderHtml() + `<main class="auth-wrap">${body}</main>`;
  }

  const isSignup = state.route.view === "signup" || state.authTab === "signup";
  const loginForm =
    '<form id="stLoginForm" class="stack" style="display:flex;flex-direction:column;gap:12px" novalidate>' +
    '<label>Email<input type="email" id="stEmail" autocomplete="username" required></label>' +
    `<label>Password<span class="pw-field"><input type="password" id="stPw" autocomplete="current-password" required><button type="button" class="pw-toggle" data-eye="stPw" aria-label="Show password">${EYE_SVG}</button></span></label>` +
    '<div class="auth-row"><button type="button" class="link-btn" id="stForgotOpen">Forgot password?</button></div>' +
    '<button type="submit" class="btn btn-block" id="stLoginBtn">Log in</button>' +
    '<p class="form-error" id="stAuthErr" role="alert"></p></form>';

  const signupForm =
    '<form id="stSignupForm" style="display:flex;flex-direction:column;gap:12px" novalidate>' +
    '<label>Full name *<input type="text" id="suName" autocomplete="name" maxlength="120" required></label>' +
    '<label>Email *<input type="email" id="suEmail" autocomplete="email" required></label>' +
    `<label>Password *<span class="pw-field"><input type="password" id="suPw" autocomplete="new-password" required><button type="button" class="pw-toggle" data-eye="suPw" aria-label="Show password">${EYE_SVG}</button></span></label>` +
    passwordRulesHtml() +
    '<label>Phone (optional)<input type="tel" id="suPhone" maxlength="30"></label>' +
    '<label>College (optional)<input type="text" id="suCollege" maxlength="150"></label>' +
    '<button type="submit" class="btn btn-block" id="stSignupBtn">Create student account</button>' +
    '<p class="form-error" id="stSignupErr" role="alert"></p>' +
    '<p class="form-ok" id="stSignupOk" role="status"></p></form>';

  return (
    publicHeaderHtml() +
    '<main class="auth-wrap"><div class="card auth-card">' +
    '<div class="auth-head"><h1>Welcome, student</h1><p>Log in or sign up to watch the video courses</p></div>' +
    `<div class="auth-tabs" role="tablist"><button type="button" role="tab" class="${!isSignup ? "on" : ""}" data-atab="login">Log in</button><button type="button" role="tab" class="${isSignup ? "on" : ""}" data-atab="signup">Sign up</button></div>` +
    `<a class="btn btn-ghost btn-block btn-google" href="/api/learn?action=google">${GOOGLE_SVG}Continue with Google</a>` +
    '<div class="auth-or" aria-hidden="true"><span>or</span></div>' +
    (isSignup ? signupForm : loginForm) +
    '<a class="link-btn" style="align-self:center" href="/index.html">← Back to website</a>' +
    "</div></main>"
  );
}

const NAV_ITEMS = [
  ["overview", "Overview", ICONS.overview],
  ["courses", "My Courses", ICONS.courses],
  ["notifications", "Notifications", ICONS.notifications],
  ["progress", "Progress", ICONS.progress],
  ["certificates", "Certificates", ICONS.certificates],
  ["payments", "Payments", ICONS.payments],
  ["settings", "Settings", ICONS.settings]
];

function dashboardShell(innerHtml) {
  const me = state.me || { student: {}, progressSummary: {}, notificationsUnread: 0 };
  const s = me.student || {};
  const name = s.full_name || s.email || "Student";
  const initial = (name.trim()[0] || "S").toUpperCase();
  const v = state.route.view;
  const navBtn = ([k, label, icon]) =>
    `<button type="button" data-go="${k}" class="${v === k ? "active" : ""}">${svg(icon, 18)}<span>${label}</span>${
      k === "notifications" && me.notificationsUnread ? `<span class="nav-count">${me.notificationsUnread}</span>` : ""
    }</button>`;

  return (
    '<div class="lms">' +
    '<aside class="lms-sidebar">' +
    '<a class="brand-row" href="/learn.html?view=overview"><img class="brand-avatar" src="/images/kalam.jpg" alt="Kalam"><span class="brand-name">Kalam<span>.</span> <small>Learn</small></span></a>' +
    `<nav class="lms-nav" aria-label="Student menu">${NAV_ITEMS.map(navBtn).join("")}</nav>` +
    `<button type="button" class="btn btn-danger btn-block" id="stLogout">${svg(ICONS.logout, 18)}Log out</button>` +
    "</aside>" +
    '<div class="lms-main">' +
    '<header class="lms-topbar">' +
    '<div class="lms-mobile-brand"><img class="brand-avatar" src="/images/kalam.jpg" alt="Kalam"><span class="brand-name">Kalam<span>.</span> <small>Learn</small></span></div>' +
    `<div class="student-id-bar"><span class="student-avatar" aria-hidden="true">${esc(initial)}</span><div class="student-meta"><strong>${esc(name.toUpperCase())}</strong><small>${esc(s.email || "")} · ${esc(s.student_code || "")}</small></div></div>` +
    '<div class="pub-actions">' +
    `<button type="button" class="icon-btn" data-theme-toggle aria-label="Toggle theme">${svg(isDark() ? ICONS.sun : ICONS.moon, 18)}</button>` +
    `<button type="button" class="icon-btn" data-go="notifications" aria-label="Notifications">${svg(ICONS.notifications, 18)}${me.notificationsUnread ? `<span class="badge-dot">${me.notificationsUnread}</span>` : ""}</button>` +
    '<a class="btn btn-ghost btn-sm" href="/index.html">↗ View website</a>' +
    "</div></header>" +
    `<main class="lms-content">${innerHtml}</main>` +
    "</div>" +
    '<nav class="lms-tabbar" aria-label="Student mobile navigation">' +
    `<button type="button" data-go="overview" class="${v === "overview" ? "active" : ""}">${svg(ICONS.overview, 20)}Overview</button>` +
    `<button type="button" data-go="courses" class="${v === "courses" ? "active" : ""}">${svg(ICONS.courses, 20)}Courses</button>` +
    `<button type="button" data-go="progress" class="${v === "progress" ? "active" : ""}">${svg(ICONS.progress, 20)}Progress</button>` +
    `<button type="button" data-go="payments" class="${v === "payments" ? "active" : ""}">${svg(ICONS.payments, 20)}Payments</button>` +
    `<button type="button" id="stMoreBtn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="1.5"></circle><circle cx="12" cy="12" r="1.5"></circle><circle cx="19" cy="12" r="1.5"></circle></svg>More</button>` +
    "</nav></div>"
  );
}

function overviewView() {
  const me = state.me;
  const sum = me.progressSummary || {};
  const cont = sum.continueLesson;
  const firstName = (me.student.full_name || "there").split(" ")[0];
  const shortcuts = [
    ["courses", "🎬 My Courses", "Browse and watch your courses"],
    ["notifications", "🔔 Notifications", "Approval updates from Kalam"],
    ["progress", "📈 Progress", "Track completed lessons"],
    ["certificates", "🏆 Certificates", "Earned course certificates"],
    ["settings", "⚙️ Settings", "Profile details & logged devices"]
  ];

  return (
    `<div class="card welcome-card"><div><h1 style="margin:0;font-size:24px">Welcome back, ${esc(firstName)}!</h1><p>Ready to continue learning today?</p></div>` +
    (cont
      ? `<button type="button" class="btn" data-watch-course="${esc(cont.course_slug)}" data-watch-lesson="${esc(cont.lesson_id)}">Continue lesson →</button>`
      : '<button type="button" class="btn" data-go="courses">Browse courses →</button>') +
    "</div>" +
    '<div class="stat-tiles">' +
    `<div class="card stat-box"><strong>${sum.enrolledCourses || 0}</strong><span>ENROLLED COURSES</span></div>` +
    `<div class="card stat-box"><strong>${sum.completedCourses || 0}</strong><span>COMPLETED COURSES</span></div>` +
    `<div class="card stat-box"><strong>${((state.catalog && state.catalog.courses) || []).length}</strong><span>COURSES AVAILABLE</span></div>` +
    `<div class="card stat-box"><strong>${sum.waitingCount || 0}</strong><span>WAITING FOR APPROVAL</span></div>` +
    "</div>" +
    (cont
      ? `<div class="card continue-card"><div class="continue-cover">${
          sanitizeUrl(cont.cover_url) ? `<img src="${esc(sanitizeUrl(cont.cover_url))}" alt="">` : "🎬"
        }</div><div><span class="tag">Continue learning</span><h2 style="margin:6px 0 4px;font-size:20px">${esc(cont.course_title)}</h2><p class="muted" style="margin:0">${esc(cont.lesson_title)} · ${cont.completed} of ${cont.total} (${cont.percent}%)</p><div class="bar-track"><div class="bar-fill" style="width:${cont.percent}%"></div></div><button type="button" class="btn btn-sm" data-watch-course="${esc(cont.course_slug)}" data-watch-lesson="${esc(cont.lesson_id)}">Continue →</button></div></div>`
      : "") +
    '<h2 style="margin:24px 0 12px;font-size:18px">All sections</h2><div class="sections-grid">' +
    shortcuts
      .map(
        ([k, t, desc]) =>
          `<button type="button" class="card section-shortcut" data-go="${k}"><div class="sc-icon">${svg(ICONS[k], 20)}</div><div style="flex:1"><b>${t}</b><div class="muted">${desc}</div></div><span>›</span></button>`
      )
      .join("") +
    "</div>"
  );
}

function myCoursesView() {
  const courses = (state.catalog && state.catalog.courses) || [];
  if (!courses.length) return '<div class="card empty">No courses yet.</div>';
  return (
    '<h1 style="margin:0 0 16px;font-size:24px">Courses</h1><div class="courses-grid">' +
    courses
      .map((c) => {
        const enr = enrollmentForCourse(c.id);
        const prog = (state.me && state.me.progressByCourse && state.me.progressByCourse[c.id]) || { total: c.lesson_count, completed: 0 };
        const pct = prog.total ? Math.round((prog.completed / prog.total) * 100) : 0;
        let pill = `<span class="tag${c.price ? "" : " tag-green"}">${c.price ? "Rs " + c.price : "Free"}</span>`;
        if (isEnrActive(enr)) pill = '<span class="tag tag-green">✓ Enrolled</span>';
        else if (enr && enr.status === "waiting") pill = '<span class="tag tag-orange">⏳ Waiting</span>';
        return (
          `<article class="card course-card"><div class="course-cover">${
            sanitizeUrl(c.cover_url) ? `<img src="${esc(sanitizeUrl(c.cover_url))}" alt="${esc(c.title)}">` : "🎬"
          }</div><div class="course-body"><h3>${esc(c.title)}</h3><p class="muted" style="margin:0">${c.lesson_count} lessons · ${esc(fmtTotal(c.total_duration_sec))}</p>` +
          (isEnrActive(enr) ? `<div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div><small class="muted">${prog.completed} / ${prog.total} done (${pct}%)</small>` : "") +
          `<div class="course-foot">${pill}<button type="button" class="btn btn-sm" data-open-course="${esc(c.slug)}">${isEnrActive(enr) ? "Continue →" : "Open →"}</button></div></div></article>`
        );
      })
      .join("") +
    "</div>"
  );
}

function notesView() {
  const sems = (state.catalog && state.catalog.semesters) || [];
  const tiles =
    '<h1 style="margin:0 0 14px;font-size:24px">BCA Study Notes</h1><div class="sem-grid">' +
    sems
      .map((s) => {
        const enr = enrollmentForSem(s.semester);
        const open = isEnrActive(enr);
        const wait = enr && enr.status === "waiting";
        const pill = open ? '<span class="tag tag-green">🔓 Open</span>' : wait ? '<span class="tag tag-orange">⏳ Waiting</span>' : '<span class="tag">Ask</span>';
        return `<button type="button" class="card sem-tile" data-pick-sem="${s.semester}"><h3>Semester ${s.semester}</h3>${pill}<span class="muted">${s.files_count || 0} files</span></button>`;
      })
      .join("") +
    "</div>";

  let detail = "";
  if (state.askSem) {
    detail =
      `<form class="card" id="semAskForm" style="margin-top:18px;display:flex;flex-direction:column;gap:12px" novalidate>` +
      `<h2 style="margin:0;font-size:19px">Ask for Semester ${state.askSem} access</h2>` +
      '<p class="muted" style="margin:0">Send your request. When Kalam approves it, files open directly on your account.</p>' +
      '<label>Message (optional)<input type="text" id="semAskMsg" maxlength="500" placeholder="e.g. I study BCA at …"></label>' +
      `<div style="display:flex;gap:10px;flex-wrap:wrap"><button type="submit" class="btn" id="semAskBtn">Send request</button><button type="button" class="btn btn-ghost" id="semAskCancel">Cancel</button></div></form>`;
  } else if (state.notesData) {
    const nd = state.notesData;
    const subMap = Object.fromEntries((nd.subjects || []).map((x) => [x.id, x.name]));
    const groups = [
      ["notes", "📘 Notes"],
      ["questions", "📝 Final Exam Questions"],
      ["lab", "🧪 Lab Reports"]
    ];
    detail =
      `<div style="margin-top:20px"><h2 style="margin:0 0 12px;font-size:20px">Semester ${nd.semester} — Open 🔓</h2>` +
      groups
        .map(([k, title]) => {
          const list = (nd.files || []).filter((f) => f.kind === k);
          return (
            `<div class="card" style="margin-bottom:14px"><h3 style="margin:0 0 10px;font-size:16px">${title} <span class="tag">${list.length}</span></h3>` +
            (list.length
              ? '<div style="display:flex;flex-direction:column;gap:8px">' +
                list
                  .map(
                    (f) =>
                      `<div class="notes-file"><span class="notes-type">${f.file_type === "pdf" ? "PDF" : "Photo"}</span>` +
                      `<div style="flex:1;min-width:0"><b>${esc(f.title)}</b><div class="muted">${esc([subMap[f.subject_id], f.exam_year].filter(Boolean).join(" · ") || "—")}</div></div>` +
                      `<button type="button" class="btn btn-sm" data-open-note="${esc(f.id)}">Open</button></div>`
                  )
                  .join("") +
                "</div>"
              : '<p class="muted" style="margin:0">Nothing uploaded yet.</p>') +
            "</div>"
          );
        })
        .join("") +
      "</div>";
  }
  return tiles + detail;
}

function notificationsView() {
  const list = state.notifications || [];
  return (
    '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:14px"><h1 style="margin:0;font-size:24px">Notifications</h1>' +
    (list.some((n) => !n.read) ? '<button type="button" class="btn btn-ghost btn-sm" id="markReadBtn">Mark all read</button>' : "") +
    "</div>" +
    (list.length
      ? '<div style="display:flex;flex-direction:column;gap:10px">' +
        list
          .map(
            (n) =>
              `<div class="card" style="${n.read ? "" : "border-color:var(--main)"}"><p style="margin:0"><b>${esc(n.text)}</b></p><small class="muted">${esc(fmtDate(n.created_at))}</small></div>`
          )
          .join("") +
        "</div>"
      : '<div class="card empty">No notifications yet.</div>')
  );
}

function progressView() {
  const courses = (state.catalog && state.catalog.courses) || [];
  const enrolled = courses.filter((c) => isEnrActive(enrollmentForCourse(c.id)));
  if (!enrolled.length) return '<div class="card empty">Enroll in a course to track your progress here.</div>';
  return (
    '<h1 style="margin:0 0 14px;font-size:24px">Your Progress</h1><div style="display:flex;flex-direction:column;gap:12px">' +
    enrolled
      .map((c) => {
        const p = (state.me.progressByCourse && state.me.progressByCourse[c.id]) || { completed: 0, total: c.lesson_count };
        const pct = p.total ? Math.round((p.completed / p.total) * 100) : 0;
        return `<div class="card"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><b>${esc(c.title)}</b><span class="tag">${pct}%</span></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div><p class="muted" style="margin:0">${p.completed} of ${p.total} lessons completed</p></div>`;
      })
      .join("") +
    "</div>"
  );
}

function certificatesView() {
  return '<h1 style="margin:0 0 14px;font-size:24px">Certificates</h1><div class="card empty">Finish a course to get a certificate.</div>';
}

function paymentsView() {
  const list = (state.me && state.me.enrollments) || [];
  const courses = Object.fromEntries(((state.catalog && state.catalog.courses) || []).map((c) => [c.id, c.title]));
  if (!list.length) return '<h1 style="margin:0 0 14px;font-size:24px">Payments & Requests</h1><div class="card empty">No requests or enrollments yet.</div>';
  return (
    '<h1 style="margin:0 0 14px;font-size:24px">Payments &amp; Requests</h1><div class="card table-wrap"><table class="data-table"><thead><tr><th>Item</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>' +
    list
      .map((e) => {
        const label = e.item_type === "course" ? courses[e.course_id] || "Course" : `BCA Semester ${e.semester}`;
        const pill =
          e.status === "approved"
            ? '<span class="tag tag-green">Approved</span>'
            : e.status === "waiting"
            ? '<span class="tag tag-orange">Waiting</span>'
            : `<span class="tag tag-grey">${esc(e.status)}</span>`;
        return `<tr><td><b>${esc(label)}</b>${e.admin_note ? `<div class="muted">${esc(e.admin_note)}</div>` : ""}</td><td>${e.amount ? "Rs " + e.amount : "Free"}</td><td>${pill}</td><td>${esc(fmtDate(e.created_at))}</td></tr>`;
      })
      .join("") +
    "</tbody></table></div>"
  );
}

function settingsView() {
  const s = state.me.student;
  const devs = state.devices || [];
  return (
    '<h1 style="margin:0 0 14px;font-size:24px">Settings</h1>' +
    '<form class="card" id="stProfileForm" style="display:flex;flex-direction:column;gap:12px;max-width:560px;margin-bottom:16px" novalidate>' +
    '<h2 style="margin:0;font-size:18px">Your details</h2>' +
    `<label>Full name *<input type="text" id="prName" value="${esc(s.full_name)}" maxlength="120" required></label>` +
    `<label>Phone<input type="tel" id="prPhone" value="${esc(s.phone || "")}" maxlength="30"></label>` +
    `<label>College<input type="text" id="prCollege" value="${esc(s.college || "")}" maxlength="150"></label>` +
    '<div><button type="submit" class="btn">Save details</button></div></form>' +
    '<div class="card" style="max-width:560px"><h2 style="margin:0 0 10px;font-size:18px">Logged-in devices</h2>' +
    `<p class="muted" style="margin:0 0 12px">Maximum allowed: ${state.me.maxDevices || 2}</p>` +
    '<div style="display:flex;flex-direction:column;gap:8px">' +
    devs
      .map(
        (d) =>
          `<div class="notes-file"><div style="flex:1;min-width:0"><b>${d.is_current ? "This device" : "Other device"}</b> <small class="muted">${esc((d.user_agent || "").slice(0, 60))}</small><div class="muted">Last used ${esc(fmtDate(d.last_seen_at))}</div></div>` +
          (!d.is_current ? `<button type="button" class="btn btn-danger btn-sm" data-dev-out="${esc(d.id)}">Log out device</button>` : '<span class="tag tag-green">Active</span>') +
          "</div>"
      )
      .join("") +
    "</div></div>"
  );
}

function courseDetailHtml() {
  const data = state.courseData;
  if (!data || !data.course) return '<div class="card empty">Loading course…</div>';
  const c = data.course;
  const enr = data.enrollment;
  const active = isEnrActive(enr);
  const doneSet = new Set((data.progress || []).filter((p) => p.completed_at).map((p) => p.lesson_id));
  const allLessons = [...(c.chapters || []).flatMap((ch) => ch.lessons || []), ...(c.unassigned_lessons || [])];
  const isOther = (l) => l.source === "other" && l.kind === "video";
  const allOther = allLessons.length > 0 && allLessons.every(isOther);
  const firstPreview = allLessons.find(isOther) || allLessons.find((l) => l.free_preview) || allLessons[0];

  const renderLessonRow = (l) => {
    const other = isOther(l);
    // other channels' videos: anyone; my free preview: anyone logged in; the rest: enrolled
    const canOpen = other || active || (l.free_preview && state.session);
    const icon = canOpen ? (doneSet.has(l.id) ? "✓" : "▶") : "🔒";
    const sub = l.kind === "pdf" ? "PDF / Resource" : other ? `YouTube · ${l.channel_name || "other channel"}` : fmtSecs(l.duration_sec);
    const tag = other
      ? '<span class="tag tag-blue">🌐 Public</span>'
      : !state.session
        ? '<span class="tag">🔒 Login</span>'
        : l.free_preview && !active
          ? '<span class="tag tag-green">Free preview</span>'
          : "";
    return (
      `<button type="button" class="lesson-row${canOpen ? "" : " locked"}" ${
        canOpen ? `data-watch-course="${esc(c.slug)}" data-watch-lesson="${esc(l.id)}"` : 'data-locked-msg="1"'
      }><span>${icon}</span><span class="grow"><b>${esc(l.title)}</b><div class="muted">${esc(sub)}</div></span>${tag}</button>`
    );
  };

  let enrollCard = "";
  if (allOther) {
    enrollCard =
      '<div class="card"><span class="tag tag-blue">🌐 Free · public</span><h3 style="margin:8px 0">Watch without log in</h3>' +
      '<p class="muted">These are public YouTube videos from other channels. Their channel name and link are under every video.</p>' +
      (firstPreview ? `<button type="button" class="btn btn-block" data-watch-course="${esc(c.slug)}" data-watch-lesson="${esc(firstPreview.id)}">▶ Start watching</button>` : "") +
      (state.session ? "" : '<p class="muted" style="margin:10px 0 0;font-size:13px">Log in only if you want your progress saved.</p>') +
      "</div>";
  } else if (!state.session) {
    enrollCard =
      `<div class="card"><div class="lp-price-box">${priceHtml(c)}</div>` +
      (startsLabel(c) ? `<p style="margin:8px 0 0"><span class="tag tag-orange">⚡ ${esc(startsLabel(c))}</span></p>` : "") +
      `<p class="muted">Log in or create a free account to join this course.${allLessons.some(isOther) ? " 🌐 Public lessons play without log in." : ""}</p>` +
      `<button type="button" class="btn btn-block" data-go="login">Log in / Sign up</button></div>`;
  } else if (active) {
    const next = allLessons.find((l) => !doneSet.has(l.id)) || allLessons[0];
    enrollCard =
      '<div class="card"><span class="tag tag-green">✓ Enrolled</span><h3 style="margin:8px 0">Your course is open</h3>' +
      (enr.expires_at ? `<p class="muted">Access until ${esc(fmtDate(enr.expires_at))}</p>` : '<p class="muted">Lifetime access</p>') +
      (next ? `<button type="button" class="btn btn-block" data-watch-course="${esc(c.slug)}" data-watch-lesson="${esc(next.id)}">Continue →</button>` : "") +
      "</div>";
  } else if (enr && enr.status === "waiting") {
    enrollCard =
      '<div class="card"><span class="tag tag-orange">⏳ Waiting for approval</span><h3 style="margin:8px 0">Request sent</h3><p class="muted">Kalam will check your payment screenshot and open the course on your account shortly.</p></div>';
  } else if (Number(c.price) === 0) {
    enrollCard =
      `<div class="card"><span class="tag tag-green">Free</span><h3 style="margin:8px 0">Full course access</h3><button type="button" class="btn btn-block" id="startFreeBtn" data-course-id="${esc(c.id)}">Start free</button></div>`;
  } else {
    const pay = data.payment || {};
    enrollCard =
      `<form class="card" id="paidEnrollForm" data-course-id="${esc(c.id)}" style="display:flex;flex-direction:column;gap:12px" novalidate>` +
      `<div><span class="tag">Rs ${c.price}</span><h3 style="margin:6px 0 4px">Pay &amp; send screenshot</h3></div>` +
      (sanitizeUrl(pay.qr_url) ? `<img src="${esc(sanitizeUrl(pay.qr_url))}" alt="Payment QR" style="max-width:220px;border-radius:12px;border:1px solid var(--border)">` : "") +
      `<p class="muted" style="margin:0">${esc(pay.note || "")}</p>` +
      '<label>Payment screenshot *<input type="file" id="payShot" accept="image/jpeg,image/png,image/webp" required></label>' +
      '<label>Promo code (optional)<input type="text" id="payPromo" maxlength="40"></label>' +
      '<p class="form-error" id="payErr" role="alert"></p>' +
      '<button type="submit" class="btn btn-block" id="payBtn">Send request</button></form>';
  }

  return (
    `<div style="margin-bottom:14px"><button type="button" class="btn btn-ghost btn-sm" data-go="${state.session ? "courses" : "catalog"}">← Back</button></div>` +
    '<div class="course-layout"><div>' +
    `<div class="preview-cover">${
      sanitizeUrl(c.cover_url) ? `<img src="${esc(sanitizeUrl(c.cover_url))}" alt="${esc(c.title)}">` : ""
    }${firstPreview ? `<button type="button" class="preview-btn" data-watch-course="${esc(c.slug)}" data-watch-lesson="${esc(firstPreview.id)}">▶ Play preview</button>` : ""}</div>` +
    `<div class="pill-row"><span class="tag">${c.lesson_count} lessons</span><span class="tag">${esc(fmtTotal(c.total_duration_sec))}</span></div>` +
    `<h1 style="margin:0 0 8px;font-size:26px">${esc(c.title)}</h1>` +
    (c.tagline ? `<p style="margin:0 0 8px;font-weight:600">${esc(c.tagline)}</p>` : "") +
    `<p class="muted" style="white-space:pre-line">${esc(c.description || "")}</p>` +
    (c.chapters || []).map((ch) => `<div class="card chapter-box"><h3>${esc(ch.title)}</h3><div class="lesson-list">${(ch.lessons || []).map(renderLessonRow).join("")}</div></div>`).join("") +
    (c.unassigned_lessons && c.unassigned_lessons.length ? `<div class="card chapter-box"><h3>Lessons</h3><div class="lesson-list">${c.unassigned_lessons.map(renderLessonRow).join("")}</div></div>` : "") +
    `</div><div>${enrollCard}</div></div>`
  );
}

function watchHtml() {
  const data = state.courseData;
  const les = state.lessonData;
  if (!data || !les) return '<div class="card empty">Loading lesson…</div>';
  const c = data.course;
  const allLessons = [...(c.chapters || []).flatMap((ch) => ch.lessons || []), ...(c.unassigned_lessons || [])];
  const idx = allLessons.findIndex((x) => x.id === les.id);
  const prev = idx > 0 ? allLessons[idx - 1] : null;
  const next = idx >= 0 && idx < allLessons.length - 1 ? allLessons[idx + 1] : null;
  const doneSet = new Set((data.progress || []).filter((p) => p.completed_at).map((p) => p.lesson_id));
  const enr = data.enrollment;
  const active = isEnrActive(enr);
  const completedCount = allLessons.filter((l) => doneSet.has(l.id)).length;
  const pct = allLessons.length ? Math.round((completedCount / allLessons.length) * 100) : 0;
  const student = (state.me && state.me.student) || {};
  const wm = `${student.email || ""} · ${student.student_code || ""}`;

  const otherBox =
    '<div class="player-wrap yt-public"><iframe class="player-frame" src="https://www.youtube-nocookie.com/embed/' +
    encodeURIComponent(les.youtube_id) +
    '?rel=0" title="' +
    esc(les.title) +
    '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>' +
    '<div class="card yt-credit"><span class="yt-credit-icon" aria-hidden="true">▶</span><div class="grow"><small class="muted">Video by</small><br><b>' +
    esc(les.channel_name || "YouTube channel") +
    '</b> <small class="muted">on YouTube</small></div>' +
    (sanitizeUrl(les.channel_url)
      ? `<a class="btn btn-ghost btn-sm yt-credit-btn" href="${esc(sanitizeUrl(les.channel_url))}" target="_blank" rel="noopener noreferrer">Open channel ↗</a>`
      : "") +
    `<a class="btn btn-ghost btn-sm" href="https://www.youtube.com/watch?v=${encodeURIComponent(les.youtube_id)}" target="_blank" rel="noopener noreferrer">Watch on YouTube ↗</a></div>` +
    '<p class="muted yt-note"><span class="tag tag-blue">🌐 Public</span> This free video belongs to its YouTube channel. All rights stay with the creator.</p>';

  const playerBox =
    les.source === "other"
      ? otherBox
      : les.kind === "pdf"
      ? `<div class="card"><h2>PDF / Assignment</h2><p class="muted">Opens a private 5-minute link in a new tab.</p><a class="btn" href="${esc(sanitizeUrl(les.file_url))}" target="_blank" rel="noopener">Open PDF →</a></div>`
      : '<div class="player-wrap" id="playerWrap" tabindex="0">' +
        '<div class="player-frame" id="ytMount"></div>' +
        '<div class="player-shield" id="playerShield" aria-label="Play or pause video"></div>' +
        '<div class="player-brand"><img src="/images/kalam.jpg" alt=""><div><strong>Learn with Kalam</strong><div>Kalam Kumar Chaudhary</div></div></div>' +
        `<div class="player-wm" id="playerWm" aria-hidden="true">${esc(wm)}</div>` +
        '<div class="player-controls" id="playerCtrls">' +
        '<input type="range" class="player-seek" id="pSeek" min="0" max="100" value="0" aria-label="Seek video">' +
        '<div class="player-bar"><div class="player-group">' +
        '<button type="button" class="p-btn" id="pBack10" title="Back 10 seconds">⟲10</button>' +
        '<button type="button" class="p-btn" id="pPlay" title="Play or pause">▶</button>' +
        '<button type="button" class="p-btn" id="pFwd10" title="Forward 10 seconds">⟳10</button>' +
        '<span class="p-time" id="pTime">00:00 / 00:00</span>' +
        '</div><div class="player-group">' +
        '<input type="range" class="p-vol" id="pVol" min="0" max="100" value="100" aria-label="Volume">' +
        '<select class="p-speed" id="pSpeed" aria-label="Playback speed"><option value="0.75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select>' +
        '<button type="button" class="p-btn" id="pFs" title="Fullscreen">⛶</button>' +
        "</div></div></div></div>";

  const chapterSidebar = (ch, list) =>
    `<div class="chapter-box"><h3>${esc(ch)}</h3><div class="lesson-list">` +
    list
      .map((l) => {
        const can = (l.source === "other" && l.kind === "video") || active || (l.free_preview && state.session);
        const icon = l.id === les.id ? "▶" : doneSet.has(l.id) ? "✓" : can ? "▷" : "🔒";
        return `<button type="button" class="lesson-row${l.id === les.id ? " active" : ""}${can ? "" : " locked"}" ${
          can ? `data-watch-course="${esc(c.slug)}" data-watch-lesson="${esc(l.id)}"` : 'data-locked-msg="1"'
        }><span>${icon}</span><span class="grow"><b>${esc(l.title)}</b><small class="muted"> ${esc(fmtSecs(l.duration_sec))}</small></span></button>`;
      })
      .join("") +
    "</div></div>";

  return (
    `<div style="margin-bottom:12px"><button type="button" class="btn btn-ghost btn-sm" data-open-course="${esc(c.slug)}">← Back to course</button></div>` +
    '<div class="watch-layout"><div>' +
    playerBox +
    '<div class="watch-actions">' +
    (prev ? `<button type="button" class="btn btn-ghost btn-sm" data-watch-course="${esc(c.slug)}" data-watch-lesson="${esc(prev.id)}">‹ Prev</button>` : "") +
    (next ? `<button type="button" class="btn btn-ghost btn-sm" data-watch-course="${esc(c.slug)}" data-watch-lesson="${esc(next.id)}">Next ›</button>` : "") +
    (state.session
      ? `<button type="button" class="btn btn-sm" id="markDoneBtn" data-done="${les.completed ? "1" : "0"}">${les.completed ? "✓ Completed" : "✓ Mark completed"}</button>`
      : '<button type="button" class="btn btn-sm" data-go="login">Log in to save progress</button>') +
    "</div>" +
    `<h1 style="margin:12px 0 4px;font-size:22px">${esc(les.title)}</h1><p class="muted" style="margin:0">${esc(c.title)}</p>` +
    "</div>" +
    '<div class="card">' +
    (state.session
      ? `<div style="display:flex;justify-content:space-between;align-items:center"><b>Your progress</b><span class="tag">${completedCount} of ${allLessons.length} · ${pct}%</span></div><div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>`
      : '<p class="muted" style="margin:0;font-size:13.5px">🌐 Public videos play for everyone. 🔒 My own videos open after you <a href="?view=login" data-go="login">log in</a>.</p>') +
    (c.chapters || []).map((ch) => chapterSidebar(ch.title, ch.lessons || [])).join("") +
    (c.unassigned_lessons && c.unassigned_lessons.length ? chapterSidebar("Lessons", c.unassigned_lessons) : "") +
    "</div></div>"
  );
}

// ---------- YouTube Protected Player Setup ----------

function loadYoutubeApi() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (loadYoutubeApi._p) return loadYoutubeApi._p;
  loadYoutubeApi._p = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prev) prev();
      resolve();
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(s);
  });
  return loadYoutubeApi._p;
}

async function mountPlayer(les) {
  if (!les || les.kind !== "video" || !les.youtube_id) return;
  const wrap = document.getElementById("playerWrap");
  const mount = document.getElementById("ytMount");
  if (!wrap || !mount) return;
  activeLessonId = les.id;
  marked90 = Boolean(les.completed);

  // Honest comment: these layers stop casual downloads/clicking through to YouTube;
  // determined experts could still inspect media requests, and the watermark traces leaks.
  wrap.addEventListener("contextmenu", (e) => e.preventDefault());

  const moveWatermark = () => {
    const wm = document.getElementById("playerWm");
    if (!wm) return;
    wm.style.top = (12 + Math.floor(Math.random() * 66)) + "%";
    wm.style.left = (8 + Math.floor(Math.random() * 58)) + "%";
  };
  moveWatermark();
  wmTimer = setInterval(moveWatermark, 8000);

  await loadYoutubeApi();
  if (!document.getElementById("ytMount")) return;

  ytPlayer = new window.YT.Player("ytMount", {
    host: YT_HOST,
    videoId: les.youtube_id,
    playerVars: {
      controls: 0,
      disablekb: 1,
      modestbranding: 1,
      rel: 0,
      iv_load_policy: 3,
      playsinline: 1,
      fs: 0,
      origin: window.location.origin
    },
    events: {
      onReady: () => {
        if (les.position_sec > 5) {
          try {
            ytPlayer.seekTo(les.position_sec, true);
          } catch {}
        }
        updatePlayerUi();
      },
      onStateChange: (ev) => {
        const playBtn = document.getElementById("pPlay");
        if (playBtn) playBtn.textContent = ev.data === window.YT.PlayerState.PLAYING ? "❚❚" : "▶";
        if (ev.data === window.YT.PlayerState.ENDED) pushProgress(true);
      }
    }
  });

  const pushProgress = async (forceDone) => {
    if (!ytPlayer || !ytPlayer.getCurrentTime || !activeLessonId) return;
    const pos = Math.floor(ytPlayer.getCurrentTime() || 0);
    const dur = Math.floor((ytPlayer.getDuration && ytPlayer.getDuration()) || les.duration_sec || 0);
    const autoDone = forceDone || (dur > 0 && pos >= Math.floor(dur * 0.9) && !marked90);
    try {
      const r = await api("progress", "POST", {
        lesson_id: activeLessonId,
        position_sec: pos,
        ...(autoDone ? { completed: true } : {})
      });
      if (r.completed && !marked90) {
        marked90 = true;
        toast("Lesson marked completed ✓");
        const mb = document.getElementById("markDoneBtn");
        if (mb) {
          mb.dataset.done = "1";
          mb.textContent = "✓ Completed";
        }
      }
    } catch {}
  };

  const updatePlayerUi = () => {
    if (!ytPlayer || !ytPlayer.getCurrentTime) return;
    const cur = ytPlayer.getCurrentTime() || 0;
    const dur = (ytPlayer.getDuration && ytPlayer.getDuration()) || les.duration_sec || 0;
    const seek = document.getElementById("pSeek");
    const tm = document.getElementById("pTime");
    if (seek && dur > 0) seek.value = String(Math.round((cur / dur) * 100));
    if (tm) tm.textContent = `${fmtSecs(cur)} / ${fmtSecs(dur)}`;
    if (!marked90 && dur > 0 && cur >= dur * 0.9) pushProgress(true);
  };

  playerTimer = setInterval(updatePlayerUi, 1000);
  saveProgressTimer = setInterval(() => {
    if (ytPlayer && ytPlayer.getPlayerState && ytPlayer.getPlayerState() === window.YT.PlayerState.PLAYING) {
      pushProgress(false);
    }
  }, 15000);

  const togglePlay = () => {
    if (!ytPlayer || !ytPlayer.getPlayerState) return;
    if (ytPlayer.getPlayerState() === window.YT.PlayerState.PLAYING) {
      ytPlayer.pauseVideo();
      pushProgress(false);
    } else {
      ytPlayer.playVideo();
    }
  };
  document.getElementById("playerShield").onclick = togglePlay;
  document.getElementById("pPlay").onclick = togglePlay;
  document.getElementById("pBack10").onclick = () => ytPlayer?.seekTo(Math.max(0, (ytPlayer.getCurrentTime() || 0) - 10), true);
  document.getElementById("pFwd10").onclick = () => ytPlayer?.seekTo((ytPlayer.getCurrentTime() || 0) + 10, true);
  document.getElementById("pSeek").oninput = (e) => {
    const dur = (ytPlayer && ytPlayer.getDuration && ytPlayer.getDuration()) || les.duration_sec || 0;
    if (dur > 0) ytPlayer.seekTo((Number(e.target.value) / 100) * dur, true);
  };
  document.getElementById("pVol").oninput = (e) => ytPlayer?.setVolume(Number(e.target.value));
  document.getElementById("pSpeed").onchange = (e) => ytPlayer?.setPlaybackRate(Number(e.target.value));
  document.getElementById("pFs").onclick = () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else wrap.requestFullscreen?.().catch(() => {});
  };
  wrap.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      togglePlay();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      ytPlayer?.seekTo(Math.max(0, (ytPlayer.getCurrentTime() || 0) - 10), true);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      ytPlayer?.seekTo((ytPlayer.getCurrentTime() || 0) + 10, true);
    }
  });
}

// ---------- Events & Controllers ----------

function wireOtp(group, onDone) {
  if (!group) return { value: () => "" };
  const boxes = () => Array.from(group.querySelectorAll(".otp-box"));
  const value = () => boxes().map((b) => b.value).join("");
  const fill = (from, digits) => {
    const all = boxes();
    let i = from;
    for (const d of digits) {
      if (i >= all.length) break;
      all[i++].value = d;
    }
    all[Math.min(i, all.length - 1)].focus();
    if (value().length === 6 && onDone) onDone();
  };
  group.addEventListener("input", (e) => {
    const box = e.target.closest(".otp-box");
    if (!box) return;
    const digits = box.value.replace(/\D/g, "");
    box.value = "";
    if (digits) fill(Number(box.dataset.otp), digits);
  });
  group.addEventListener("keydown", (e) => {
    const box = e.target.closest(".otp-box");
    if (!box) return;
    const i = Number(box.dataset.otp);
    const all = boxes();
    if (e.key === "Backspace" && !box.value && i > 0) {
      e.preventDefault();
      all[i - 1].value = "";
      all[i - 1].focus();
    }
  });
  group.addEventListener("paste", (e) => {
    const digits = ((e.clipboardData || window.clipboardData).getData("text") || "").replace(/\D/g, "");
    if (!digits) return;
    e.preventDefault();
    fill(0, digits.slice(0, 6));
  });
  return { value };
}

function wirePasswordRules(pwSel, matchSel, btnSel) {
  const pw = document.querySelector(pwSel);
  const pw2 = matchSel ? document.querySelector(matchSel) : null;
  if (!pw) return;
  const check = () => {
    let ok = true;
    document.querySelectorAll("#stPwRules [data-rule]").forEach((li) => {
      const done = RULES[li.dataset.rule](pw.value);
      li.classList.toggle("ok", done);
      ok = ok && done;
    });
    if (pw2) {
      const match = pw2.value.length > 0 && pw.value === pw2.value;
      const m = document.getElementById("stResetMatch");
      if (m) {
        m.textContent = pw2.value ? (match ? "✓ Both passwords match" : "Passwords do not match yet") : "";
        m.className = "pw-match" + (pw2.value ? (match ? " ok" : " no") : "");
      }
      ok = ok && match;
    }
    const btn = document.querySelector(btnSel);
    if (btn && pw2) btn.disabled = !ok;
  };
  pw.addEventListener("input", check);
  if (pw2) pw2.addEventListener("input", check);
}

function closeSheet() {
  document.getElementById("sheetBackdrop").hidden = true;
  document.getElementById("moreSheet").hidden = true;
}

function openSheet() {
  document.getElementById("sheetBackdrop").hidden = false;
  document.getElementById("moreSheet").hidden = false;
  document.getElementById("moreList").innerHTML = [
    ["notifications", "Notifications"],
    ["progress", "Progress"],
    ["certificates", "Certificates"],
    ["settings", "Settings"]
  ]
    .map(([k, l]) => `<button type="button" data-go="${k}">${l}<span>›</span></button>`)
    .join("");
}

async function logoutStudent() {
  try {
    await api("logout", "POST", {}, true);
  } catch {}
  saveSession(null);
  state.me = null;
  state.notesData = null;
  go({ view: "catalog" }, true);
}

async function renderView() {
  const v = state.route.view;
  // Video courses are shown only after log in. BCA Notes are NOT in the portal:
  // they open with an access code from the 📚 button on the home page.
  if (v === "notes") return go({ view: "courses" }, true);
  if (v === "catalog") {
    // the public Learn page: courses with price, free videos, FAQ (also open for logged-in students)
    if (!state.catalog) state.catalog = await api("catalog", "GET", null, false).catch(() => ({ enabled: false }));
    appEl().innerHTML = catalogHtml();
  } else if (!state.session && (v === "course" || v === "watch")) {
    // before log in: course pages and other channels' public videos still open
    let body = "";
    try {
      if (!state.courseData || state.courseData.course.slug !== state.route.course) {
        state.courseData = await api("course", "GET", { slug: state.route.course }, false);
      }
      if (v === "watch") {
        state.lessonData = await api("lesson", "GET", { course: state.route.course, lesson_id: state.route.lesson }, false);
        body = watchHtml();
      } else {
        body = courseDetailHtml();
      }
    } catch (err) {
      if (err.status === 401) {
        toast("Log in to watch this lesson.");
        return go({ view: "login" }, true);
      }
      body = `<div class="card"><p class="form-error">${esc(err.message)}</p><button type="button" class="btn btn-sm" data-go="catalog">← All courses</button></div>`;
    }
    appEl().innerHTML = publicHeaderHtml() + `<main class="pub-wrap">${body}</main>`;
    if (v === "watch" && state.lessonData && state.lessonData.source !== "other") mountPlayer(state.lessonData);
  } else if (v === "login" || v === "signup" || v === "forgot") {
    appEl().innerHTML = authCardHtml();
  } else {
    if (!state.session) return go({ view: "login" }, true);
    if (!state.catalog) state.catalog = await api("catalog", "GET", null, false).catch(() => ({ enabled: true, courses: [], semesters: [] }));
    if (!state.me) state.me = await api("me", "GET", null, true);

    let body = "";
    if (v === "overview") body = overviewView();
    else if (v === "courses") body = myCoursesView();
    else if (v === "notes") {
      if (state.route.sem && isEnrActive(enrollmentForSem(state.route.sem))) {
        state.notesData = await api("notes", "GET", { semester: state.route.sem }, true);
      } else if (state.route.sem && !enrollmentForSem(state.route.sem)) {
        state.askSem = state.route.sem;
      }
      body = notesView();
    } else if (v === "notifications") {
      state.notifications = await api("notifications", "GET", null, true);
      body = notificationsView();
    } else if (v === "progress") body = progressView();
    else if (v === "certificates") body = certificatesView();
    else if (v === "payments") body = paymentsView();
    else if (v === "settings") {
      state.devices = await api("devices", "GET", null, true);
      body = settingsView();
    } else if (v === "course") {
      state.courseData = await api("course", "GET", { slug: state.route.course }, true);
      body = courseDetailHtml();
    } else if (v === "watch") {
      if (!state.courseData || state.courseData.course.slug !== state.route.course) {
        state.courseData = await api("course", "GET", { slug: state.route.course }, true);
      }
      try {
        state.lessonData = await api("lesson", "GET", { course: state.route.course, lesson_id: state.route.lesson }, true);
        body = watchHtml();
      } catch (err) {
        body = `<div class="card"><p class="form-error">${esc(err.message)}</p><button type="button" class="btn btn-sm" data-open-course="${esc(state.route.course)}">← Back to course</button></div>`;
      }
    } else {
      body = overviewView();
    }
    appEl().innerHTML = dashboardShell(body);
    if (v === "watch" && state.lessonData && state.lessonData.source !== "other") mountPlayer(state.lessonData);
  }
  bindInteractive();
}

function bindInteractive() {
  document.querySelectorAll("[data-theme-toggle]").forEach((b) => (b.onclick = () => applyTheme(!isDark())));
  document.querySelectorAll("[data-eye]").forEach((btn) => {
    btn.onclick = () => {
      const inp = document.getElementById(btn.dataset.eye);
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      btn.setAttribute("aria-pressed", String(show));
    };
  });
  const lo = document.getElementById("stLogout");
  if (lo) lo.onclick = logoutStudent;
  const mb = document.getElementById("stMoreBtn");
  if (mb) mb.onclick = openSheet;

  // Auth forms
  const lf = document.getElementById("stLoginForm");
  if (lf) {
    lf.onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById("stLoginBtn");
      const err = document.getElementById("stAuthErr");
      btn.disabled = true;
      err.textContent = "";
      try {
        const s = await api("login", "POST", { email: lf.querySelector("#stEmail").value, password: lf.querySelector("#stPw").value, device: getDeviceId() }, false);
        saveSession(s);
        state.me = null;
        go({ view: "overview" }, true);
      } catch (ex) {
        err.textContent = ex.message;
        btn.disabled = false;
      }
    };
    document.getElementById("stForgotOpen").onclick = () => {
      state.resetStep = "email";
      go({ view: "forgot" });
    };
  }

  const sf = document.getElementById("stSignupForm");
  if (sf) {
    wirePasswordRules("#suPw", null, "#stSignupBtn");
    sf.onsubmit = async (e) => {
      e.preventDefault();
      const btn = document.getElementById("stSignupBtn");
      const err = document.getElementById("stSignupErr");
      const okEl = document.getElementById("stSignupOk");
      btn.disabled = true;
      err.textContent = "";
      okEl.textContent = "";
      try {
        const r = await api("signup", "POST", {
          full_name: sf.querySelector("#suName").value,
          email: sf.querySelector("#suEmail").value,
          password: sf.querySelector("#suPw").value,
          phone: sf.querySelector("#suPhone").value,
          college: sf.querySelector("#suCollege").value,
          device: getDeviceId()
        }, false);
        if (r.confirmEmail) {
          okEl.textContent = r.message || "Check your email to confirm, then log in.";
        } else {
          saveSession(r);
          state.me = null;
          go({ view: "overview" }, true);
        }
      } catch (ex) {
        err.textContent = ex.message;
      }
      btn.disabled = false;
    };
  }

  const ff = document.getElementById("stForgotForm");
  if (ff) {
    ff.onsubmit = async (e) => {
      e.preventDefault();
      const err = document.getElementById("stForgotErr");
      err.textContent = "";
      try {
        const r = await api("forgot", "POST", { email: ff.querySelector("#stForgotEmail").value }, false);
        state.resetTicket = r.ticket;
        state.resetSentTo = r.sentTo;
        state.resetStep = "code";
        renderView();
      } catch (ex) {
        err.textContent = ex.message;
      }
    };
  }

  const rcf = document.getElementById("stResetCodeForm");
  if (rcf) {
    const otp = wireOtp(document.getElementById("stResetOtp"), () => rcf.requestSubmit());
    const resend = document.getElementById("stResetResend");
    let left = 60;
    clearInterval(resendTimer);
    resendTimer = setInterval(() => {
      left--;
      if (left <= 0) {
        clearInterval(resendTimer);
        resend.disabled = false;
        resend.textContent = "Send again";
      } else resend.textContent = `Send again (${left})`;
    }, 1000);
    resend.onclick = async () => {
      try {
        await api("forgot-resend", "POST", { ticket: state.resetTicket }, false);
        toast("Code sent again");
      } catch (ex) {
        toast(ex.message, true);
      }
    };
    rcf.onsubmit = async (e) => {
      e.preventDefault();
      const err = document.getElementById("stResetCodeErr");
      err.textContent = "";
      try {
        const r = await api("forgot-verify", "POST", { ticket: state.resetTicket, code: otp.value() }, false);
        state.resetTicket = r.ticket;
        state.resetStep = "newpw";
        renderView();
      } catch (ex) {
        err.textContent = ex.message;
      }
    };
  }

  const rf = document.getElementById("stResetForm");
  if (rf) {
    wirePasswordRules("#stNewPw", "#stNewPw2", "#stResetBtn");
    rf.onsubmit = async (e) => {
      e.preventDefault();
      const err = document.getElementById("stResetErr");
      err.textContent = "";
      try {
        const s = await api("reset", "POST", { ticket: state.resetTicket, password: rf.querySelector("#stNewPw").value, device: getDeviceId() }, false);
        saveSession(s);
        state.me = null;
        state.resetTicket = "";
        go({ view: "overview" }, true);
        toast("New password saved ✓");
      } catch (ex) {
        err.textContent = ex.message;
      }
    };
  }

  // Course enroll & payment upload
  const freeBtn = document.getElementById("startFreeBtn");
  if (freeBtn) {
    freeBtn.onclick = async () => {
      freeBtn.disabled = true;
      try {
        await api("enroll", "POST", { course_id: freeBtn.dataset.courseId }, true);
        state.me = await api("me", "GET", null, true);
        toast("Course unlocked ✓");
        renderView();
      } catch (ex) {
        toast(ex.message, true);
        freeBtn.disabled = false;
      }
    };
  }

  const pf = document.getElementById("paidEnrollForm");
  if (pf) {
    pf.onsubmit = async (e) => {
      e.preventDefault();
      const err = document.getElementById("payErr");
      const btn = document.getElementById("payBtn");
      const file = pf.querySelector("#payShot").files[0];
      err.textContent = "";
      if (!file) return (err.textContent = "Please choose your payment screenshot.");
      if (file.size > 5 * 1024 * 1024) return (err.textContent = "Screenshot must be under 5 MB.");
      btn.disabled = true;
      btn.textContent = "Uploading…";
      try {
        const signed = await api("upload-url", "POST", { size: file.size, type: file.type }, true);
        const put = await fetch(signed.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
        if (!put.ok) throw new Error("Upload failed. Please try again.");
        await api("upload-url", "POST", { path: signed.path }, true);
        await api("enroll", "POST", {
          course_id: pf.dataset.courseId,
          payment_path: signed.path,
          promo_code: pf.querySelector("#payPromo").value.trim()
        }, true);
        state.me = await api("me", "GET", null, true);
        toast("Request sent ✓");
        renderView();
      } catch (ex) {
        err.textContent = ex.message;
        btn.disabled = false;
        btn.textContent = "Send request";
      }
    };
  }

  // Notes ask form
  const naf = document.getElementById("semAskForm");
  if (naf) {
    document.getElementById("semAskCancel").onclick = () => {
      state.askSem = 0;
      renderView();
    };
    naf.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api("enroll", "POST", { semester: state.askSem, message: naf.querySelector("#semAskMsg").value.trim() }, true);
        state.askSem = 0;
        state.me = await api("me", "GET", null, true);
        toast("Request sent ✓");
        renderView();
      } catch (ex) {
        toast(ex.message, true);
      }
    };
  }

  const mrb = document.getElementById("markReadBtn");
  if (mrb) {
    mrb.onclick = async () => {
      await api("notifications-read", "POST", {}, true);
      state.me.notificationsUnread = 0;
      renderView();
    };
  }

  const prf = document.getElementById("stProfileForm");
  if (prf) {
    prf.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const r = await api("profile", "POST", {
          full_name: prf.querySelector("#prName").value,
          phone: prf.querySelector("#prPhone").value,
          college: prf.querySelector("#prCollege").value
        }, true);
        state.me.student = r.student;
        toast("Details saved ✓");
        renderView();
      } catch (ex) {
        toast(ex.message, true);
      }
    };
  }

  const mdb = document.getElementById("markDoneBtn");
  if (mdb && state.lessonData) {
    mdb.onclick = async () => {
      const nextDone = mdb.dataset.done !== "1";
      try {
        await api("progress", "POST", { lesson_id: state.lessonData.id, completed: nextDone }, true);
        state.lessonData.completed = nextDone;
        state.me = await api("me", "GET", null, true);
        state.courseData = await api("course", "GET", { slug: state.route.course }, true);
        mdb.dataset.done = nextDone ? "1" : "0";
        mdb.textContent = nextDone ? "✓ Completed" : "✓ Mark completed";
      } catch (ex) {
        toast(ex.message, true);
      }
    };
  }
}

document.addEventListener("click", async (e) => {
  const ctab = e.target.closest("[data-ctab]");
  if (ctab) {
    state.catalogTab = ctab.dataset.ctab;
    return renderView();
  }
  const atab = e.target.closest("[data-atab]");
  if (atab) {
    state.authTab = atab.dataset.atab;
    state.route.view = atab.dataset.atab;
    return renderView();
  }
  const goBtn = e.target.closest("[data-go]");
  if (goBtn) {
    e.preventDefault();
    if (goBtn.dataset.go === "signup") state.authTab = "signup";
    if (goBtn.dataset.go === "login") state.authTab = "login";
    return go({ view: goBtn.dataset.go, sem: Number(goBtn.dataset.sem || 0) });
  }
  const openC = e.target.closest("[data-open-course]");
  if (openC) {
    return go({ view: "course", course: openC.dataset.openCourse });
  }
  const watchC = e.target.closest("[data-watch-course]");
  if (watchC) {
    // the server decides: other channels' public videos play without log in, my own videos ask to log in
    return go({ view: "watch", course: watchC.dataset.watchCourse, lesson: watchC.dataset.watchLesson });
  }
  if (e.target.closest("[data-locked-msg]")) {
    if (!state.session) {
      toast("Log in to watch my own videos.");
      return go({ view: "login" });
    }
    return toast("Buy or enroll in this course first.");
  }
  const semPick = e.target.closest("[data-pick-sem]");
  if (semPick) {
    const sem = Number(semPick.dataset.pickSem);
    const enr = enrollmentForSem(sem);
    if (isEnrActive(enr)) {
      state.askSem = 0;
      return go({ view: "notes", sem });
    }
    if (enr && enr.status === "waiting") {
      return toast(`Semester ${sem} request is already waiting for approval.`);
    }
    state.askSem = sem;
    state.notesData = null;
    return renderView();
  }
  const openNote = e.target.closest("[data-open-note]");
  if (openNote) {
    const win = window.open("", "_blank");
    try {
      const r = await api("note-link", "POST", { file_id: openNote.dataset.openNote }, true);
      if (win) win.location.href = r.url;
      else window.location.href = r.url;
    } catch (ex) {
      if (win) win.close();
      toast(ex.message, true);
    }
    return;
  }
  const devOut = e.target.closest("[data-dev-out]");
  if (devOut) {
    await api("device-logout", "POST", { id: devOut.dataset.devOut }, true);
    toast("Device logged out");
    return renderView();
  }
});

document.getElementById("sheetBackdrop").onclick = closeSheet;
document.getElementById("sheetLogout").onclick = logoutStudent;
window.addEventListener("popstate", () => {
  destroyPlayer();
  state.route = readRouteFromUrl();
  renderView();
});

async function boot() {
  applyTheme(localStorage.getItem("theme") === "dark");
  loadSession();

  // Google OAuth callback (#access_token=…)
  if (/(^|[#&])(access_token|error)=/.test(window.location.hash)) {
    const p = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    try {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch {}
    if (p.get("error_description")) {
      toast(p.get("error_description").replace(/\+/g, " "), true);
    } else if (p.get("access_token")) {
      const candidate = {
        access_token: p.get("access_token"),
        refresh_token: p.get("refresh_token") || "",
        expires_at: Math.floor(Date.now() / 1000) + Number(p.get("expires_in") || 3600)
      };
      try {
        const me = await rawCall("/api/learn?action=oauth", {
          method: "POST",
          headers: { Authorization: "Bearer " + candidate.access_token, "X-Device": getDeviceId() }
        });
        saveSession(Object.assign(candidate, { email: me.student.email }));
        state.me = me;
        go({ view: "overview" }, true);
        return;
      } catch (ex) {
        toast(ex.message || "Google login failed.", true);
      }
    }
  }

  state.route = readRouteFromUrl();
  renderView();
}

boot();
