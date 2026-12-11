// =========================================
// Kalam. Learn — Student Portal SPA
// Catalog, Login/Signup/Google/3-step Forgot Password, Student LMS Dashboard,
// Enrollments (free & payment proof upload), BCA Notes by account, & Protected Player.
// =========================================

import { escapeHtml as esc, sanitizeUrl } from "./components/utils.js";
import {
  starsHtml,
  timeAgo,
  reviewsCardHtml,
  certificateHtml,
  drawQrs,
  fitCertificates,
  verifyUrl,
  linkedInUrl,
  longDate,
  hoursText,
  setSeo,
  courseJsonLd
} from "./learn-extras.js";
import {
  dateChipHtml,
  myCoursesHtml,
  applyMyFilter,
  certificatesHtml as certListHtml,
  applyCertFilter,
  paymentsHtml,
  profileHtml,
  helpHtml,
  termsHtml,
  LEGAL_TABS,
  showInstallBanner
} from "./learn-portal.js";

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
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"></path>',
  help: '<circle cx="12" cy="12" r="9"></circle><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 17h.01"></path>',
  terms: '<path d="M14 3H6v18h12V7z"></path><path d="M14 3v4h4M9 12h6M9 16h6"></path>',
  profile: '<circle cx="12" cy="8" r="4"></circle><path d="M4 21a8 8 0 0 1 16 0"></path>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"></path><path d="M9 8h6M9 12h6"></path>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"></rect><path d="M3 10h18M8 3v4M16 3v4"></path>'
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
  route: { view: "catalog", course: "", lesson: "", sem: 0, code: "" },
  myFilter: "all", // My Courses chips
  myQuery: "",
  certQuery: "",
  receipt: null, // open receipt on Payments
  support: null, // Help & Support data
  legalSlug: "terms",
  legal: {},
  lpFilter: "all", // Learn page chips: all | free | paid | soon
  lpQuery: "",
  certData: null,
  verifyData: null,
  myCerts: null,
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

// email waiting for its sign up code (kept for a reload of the page)
function pendingEmail(v) {
  try {
    if (v === undefined) return sessionStorage.getItem("kalam_verify_email") || "";
    if (v) sessionStorage.setItem("kalam_verify_email", v);
    else sessionStorage.removeItem("kalam_verify_email");
  } catch {}
  return v || "";
}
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
  // learn.html?verify=KLC-XXXX-XXXX — public certificate check (from the QR)
  if (q.get("verify") !== null) return { view: "verify", course: "", lesson: "", sem: 0, code: q.get("verify") || "" };
  const view = q.get("view") || (state.session ? "overview" : "catalog");
  return {
    view,
    course: q.get("course") || "",
    lesson: q.get("lesson") || "",
    sem: Number(q.get("sem") || 0),
    code: ""
  };
}

function go(next, replace = false) {
  destroyPlayer();
  closeSheet();
  const r = Object.assign({ view: "catalog", course: "", lesson: "", sem: 0, code: "" }, next);
  state.route = r;
  const q = new URLSearchParams();
  if (r.view === "verify") q.set("verify", r.code || "");
  else if (r.view) q.set("view", r.view);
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
      : ["login", "signup", "forgot", "verify-email"].includes(state.route.view)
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
  const rt = c.rating || {};
  const find = `${c.title} ${c.tagline || ""} ${c.description || ""}`.toLowerCase();
  return (
    `<button type="button" class="card lp-course" data-open-course="${esc(c.slug)}" data-find="${esc(find)}" data-kind="${Number(c.price) ? "paid" : "free"}" data-soon="${starts ? 1 : 0}">` +
    `<span class="lp-cover">${sanitizeUrl(c.cover_url) ? `<img src="${esc(sanitizeUrl(c.cover_url))}" alt="" loading="lazy">` : "🎬"}` +
    (badge ? `<span class="lp-badge ${badgeCls}">${esc(badge)}</span>` : "") +
    "</span>" +
    `<span class="lp-course-body"><b class="lp-course-title">${esc(c.title)}</b>` +
    (c.tagline ? `<span class="muted lp-tagline">${esc(c.tagline)}</span>` : "") +
    (rt.count
      ? `<span class="lp-rate"><b>${Number(rt.avg).toFixed(1)}</b> ${starsHtml(rt.avg, 13)} <span class="muted">(${rt.count})</span>${c.students ? ` <span class="muted">· ${c.students} students</span>` : ""}</span>`
      : "") +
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
  // no real course published yet → show clearly-marked SAMPLE cards (they vanish when Admin publishes one)
  const demo = courses.length === 0;
  const waNum = cat.whatsapp ? String(cat.whatsapp).replace(/[^\d]/g, "") : "";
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
    (courses.length
      ? '<div class="lp-tools">' +
        `<label class="lp-search">${svg('<circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path>', 18)}` +
        `<input type="search" id="lpSearch" placeholder="Search courses — e.g. HTML, C, Python…" aria-label="Search courses" value="${esc(state.lpQuery)}" autocomplete="off"></label>` +
        '<div class="lp-chips" role="group" aria-label="Filter courses">' +
        [["all", "All"], ["free", "Free"], ["paid", "Paid"], ["soon", "Starting soon"]]
          .map(([k, t]) => `<button type="button" class="lp-fchip${state.lpFilter === k ? " on" : ""}" data-lpf="${k}" aria-pressed="${state.lpFilter === k}">${t}</button>`)
          .join("") +
        "</div></div>" +
        `<div class="lp-grid">${courses.map(courseCardHtml).join("")}</div>` +
        '<div class="card empty lp-none" id="lpNone" hidden>No course matches. Try another word or “All”.</div>'
      : '<div class="card empty">No courses yet. Please check again soon.</div>') +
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

  const banner = demo
    ? '<div class="lp-demo-bar" role="note">👀 <b>Preview:</b> sample courses show how this page will look. Real courses are coming soon.</div>'
    : "";
  const sampleCard = ([t, tl, emo, cls]) => {
    const notify = waNum
      ? `<a class="lp-notify" href="https://wa.me/${esc(waNum)}?text=${encodeURIComponent(`Hi Kalam, please tell me when the course "${t}" starts.`)}" target="_blank" rel="noopener noreferrer">💬 Notify me</a>`
      : '<button type="button" class="lp-notify" data-go="signup">💬 Notify me</button>';
    return (
      `<div class="card lp-course lp-sample"><span class="lp-cover lp-sample-cover ${cls}"><span aria-hidden="true">${emo}</span><span class="lp-sample-tag">SAMPLE</span></span>` +
      `<span class="lp-course-body"><b class="lp-course-title">${esc(t)}</b><span class="muted lp-tagline">${esc(tl)}</span>` +
      `<span class="lp-sample-foot"><b>Coming soon</b>${notify}</span></span></div>`
    );
  };
  const samples = [
    ["Web Development: HTML, CSS, JS", "Build and publish your own website step by step", "🌐", "s1"],
    ["C Programming for BCA", "Loops, arrays, pointers — with lab programs", "💻", "s2"],
    ["Data Structures (BCA 3rd sem)", "Stack, queue, tree, graph in simple words", "🧩", "s3"],
    ["Python for Beginners", "From print() to small projects", "🐍", "s4"]
  ];
  const demoGrid =
    '<section class="lp-section" id="lpCourses">' +
    sectionHead("Courses", "Courses coming soon", "These are samples. They hide by themselves when the first real course is published.") +
    `<div class="lp-grid">${samples.map(sampleCard).join("")}</div></section>`;

  const steps = [
    ["1", "🧱 HTML basics", "Pages, headings, links, images, forms"],
    ["2", "🎨 CSS & layouts", "Colors, Flexbox, Grid, phone-friendly pages"],
    ["3", "⚡ JavaScript", "Buttons, forms, small apps in the browser"],
    ["4", "🚀 Build & publish", "Your own portfolio website — live on the internet"]
  ];
  const pathHtml =
    '<section class="lp-section">' +
    sectionHead("Learning path", "From beginner to web developer", "Follow the steps in order. Each step becomes a course.") +
    `<ol class="lp-path">${steps.map(([n, t, d]) => `<li class="card"><span class="lp-path-n">${n}</span><div><b>${esc(t)}</b><p class="muted">${esc(d)}</p></div></li>`).join("")}</ol></section>`;

  const t = cat.teacher || {};
  const photo = sanitizeUrl(t.photo_url) || "/images/kalam.jpg";
  const teacherHtml =
    '<section class="lp-section"><div class="lp-teacher">' +
    `<img src="${esc(photo)}" alt="${esc(t.name || "Kalam")}" loading="lazy" decoding="async">` +
    `<div class="lp-teacher-text"><span class="lp-teacher-k">YOUR TEACHER</span><b class="lp-teacher-name">${esc(t.name || "Kalam Kumar Chaudhary")}</b>` +
    `<p>${esc(t.about || "I teach the way I wish someone had taught me — slowly, in simple words, with real practice.")}</p>` +
    ((t.roles || []).length ? `<div class="lp-teacher-chips">${t.roles.map((r) => `<span>${esc(r)}</span>`).join("")}</div>` : "") +
    '<div class="lp-teacher-btns"><a class="btn lp-teacher-main" href="/index.html">View portfolio ↗</a><a class="btn lp-teacher-ghost" href="/index.html#projects">My projects</a></div>' +
    "</div></div></section>";

  return (
    publicHeaderHtml() +
    banner +
    '<main class="pub-wrap lp">' +
    hero +
    (demo ? "" : stats) +
    soon +
    (demo ? demoGrid : grid) +
    pathHtml +
    teacherHtml +
    notesCard +
    free +
    whyHtml +
    faqHtml +
    "</main>" +
    '<footer class="lp-foot">© ' + new Date().getFullYear() + ' Kalam Kumar Chaudhary · <a href="/index.html">Portfolio</a>' +
    (cat.legal || []).map((p) => ` · <a href="/legal.html?p=${esc(p.slug)}">${esc(p.title)}</a>`).join("") +
    ((cat.legal || []).length ? ' · <a href="/legal.html?p=contact">Contact</a>' : "") +
    "</footer>"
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

// Sign up step 2 — type the 6-digit code from the email
function verifyEmailHtml() {
  const email = pendingEmail();
  const step = (n, t, cls) => `<span class="vf-step ${cls}"><span>${n}</span>${t}</span>`;
  return (
    publicHeaderHtml() +
    '<main class="auth-wrap"><form id="stVerifyForm" class="card auth-card vf-card" novalidate>' +
    `<div class="vf-steps">${step("✓", "Details", "done")}${step("2", "Verify email", "now")}${step("3", "Start learning", "")}</div>` +
    '<span class="vf-icon" aria-hidden="true">📧</span>' +
    `<div class="auth-head"><h1>Check your email</h1><p>We sent a 6-digit code to<br><b class="vf-mail">${esc(email)}</b></p></div>` +
    otpBoxesHtml("stVerifyOtp") +
    '<button type="submit" class="btn btn-block" id="stVerifyBtn">Verify &amp; start learning</button>' +
    '<p class="form-error" id="stVerifyErr" role="alert"></p>' +
    '<p class="vf-again">Didn’t get it? <button type="button" class="link-btn" id="stVerifyResend" disabled>Send again in 0:45</button></p>' +
    '<div class="vf-tip">📁 Not in inbox? Check <b>Spam</b> or <b>Promotions</b>. The code works for a short time — use the newest email.</div>' +
    '<button type="button" class="link-btn" style="align-self:center" data-go="signup">← Wrong email? Change it</button>' +
    "</form></main>"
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

// sidebar in two groups (like a real institute portal)
const NAV_GROUPS = [
  [
    "Learning",
    [
      ["overview", "Overview", ICONS.overview],
      ["courses", "My Courses", ICONS.courses],
      ["progress", "Progress", ICONS.progress],
      ["certificates", "Certificates", ICONS.certificates],
      ["notifications", "Notifications", ICONS.notifications]
    ]
  ],
  [
    "Account & Support",
    [
      ["payments", "Payments & Receipts", ICONS.receipt],
      ["profile", "Profile", ICONS.profile],
      ["help", "Help & Support", ICONS.help],
      ["terms", "Terms & Policies", ICONS.terms]
    ]
  ]
];
const NAV_ITEMS = NAV_GROUPS.flatMap(([, items]) => items);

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
    `<nav class="lms-nav" aria-label="Student menu">${NAV_GROUPS.map(([g, items]) => `<p class="nav-group">${esc(g)}</p>${items.map(navBtn).join("")}`).join("")}</nav>` +
    `<button type="button" class="btn btn-danger btn-block" id="stLogout">${svg(ICONS.logout, 18)}Log out</button>` +
    "</aside>" +
    '<div class="lms-main">' +
    '<header class="lms-topbar">' +
    '<div class="lms-mobile-brand"><img class="brand-avatar" src="/images/kalam.jpg" alt="Kalam"><span class="brand-name">Kalam<span>.</span> <small>Learn</small></span></div>' +
    `<div class="student-id-bar"><span class="student-avatar" aria-hidden="true">${esc(initial)}</span><div class="student-meta"><strong>${esc(name.toUpperCase())}</strong><small>${esc(s.email || "")} · ${esc(s.student_code || "")}</small></div></div>` +
    '<div class="pub-actions">' +
    dateChipHtml(svg(ICONS.calendar, 16)) +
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
    `<button type="button" data-go="help" class="${v === "help" ? "active" : ""}">${svg(ICONS.help, 20)}Help</button>` +
    `<button type="button" id="stMoreBtn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="1.5"></circle><circle cx="12" cy="12" r="1.5"></circle><circle cx="19" cy="12" r="1.5"></circle></svg>More</button>` +
    "</nav></div>"
  );
}

// Overview after log in — only real numbers from this student's account
function overviewView() {
  const me = state.me;
  const sum = me.progressSummary || {};
  const cont = sum.continueLesson;
  const cat = state.catalog || {};
  const firstName = (me.student.full_name || "there").split(" ")[0];
  const week = Number(sum.doneThisWeek || 0);
  const myCourses = me.myCourses || [];
  const cover = (url, cls) => (sanitizeUrl(url) ? `<img src="${esc(sanitizeUrl(url))}" alt="" loading="lazy" decoding="async">` : `<span aria-hidden="true">🎬</span>`);
  const bar = (pct, done) => `<div class="bar-track"><div class="bar-fill${done ? " done" : ""}" style="width:${pct}%"></div></div>`;

  const welcome =
    '<div class="card dsh-welcome"><div>' +
    `<h1>Welcome back, ${esc(firstName)}! 👋</h1>` +
    `<p class="muted">${
      week ? `You finished <b>${week} ${week === 1 ? "lesson" : "lessons"}</b> this week. Keep going!` : myCourses.length ? "Ready to continue learning today?" : "Pick your first course and start learning today."
    }</p></div>` +
    (cont
      ? `<button type="button" class="btn" data-watch-course="${esc(cont.course_slug)}" data-watch-lesson="${esc(cont.lesson_id)}">▶ Continue lesson</button>`
      : '<button type="button" class="btn" data-go="catalog">Browse courses →</button>') +
    "</div>";

  const contCard = cont
    ? `<div class="card continue-card"><button type="button" class="continue-cover" data-watch-course="${esc(cont.course_slug)}" data-watch-lesson="${esc(cont.lesson_id)}" aria-label="Play next lesson">${cover(cont.cover_url)}<span class="dsh-play" aria-hidden="true">▶</span></button>` +
      `<div><span class="tag">Continue learning</span><h2 style="margin:6px 0 4px;font-size:20px">${esc(cont.course_title)}</h2>` +
      `<p class="muted" style="margin:0">Next: <b style="color:var(--text)">${esc(cont.lesson_title)}</b></p>${bar(cont.percent)}` +
      `<p class="muted" style="margin:0;font-size:13px">${cont.completed} of ${cont.total} lessons done · ${cont.percent}%</p></div></div>`
    : "";

  const stats = [
    ["✅", sum.lessonsDone || 0, "Lessons done"],
    ["⏱", sum.secondsLearned ? fmtTotal(sum.secondsLearned) : "0 min", "Time learned"],
    ["🎬", sum.enrolledCourses || 0, sum.enrolledCourses === 1 ? "Course joined" : "Courses joined"],
    ["🎓", sum.certificates || 0, sum.certificates === 1 ? "Certificate" : "Certificates"]
  ];
  const statHtml = `<div class="dsh-stats">${stats.map(([i, n, t]) => `<div class="card dsh-stat"><span aria-hidden="true">${i}</span><div><b>${esc(n)}</b><small class="muted">${esc(t)}</small></div></div>`).join("")}</div>`;

  const courseRow = (c) => {
    let right;
    if (c.status === "waiting") right = '<span class="tag tag-orange">⏳ Waiting</span>';
    else if (c.total && c.completed >= c.total) right = `<button type="button" class="btn btn-sm dsh-cert" data-go-cert="${esc(c.slug)}">🎓 Certificate</button>`;
    else right = c.next_lesson_id ? `<button type="button" class="btn btn-ghost btn-sm" data-watch-course="${esc(c.slug)}" data-watch-lesson="${esc(c.next_lesson_id)}">Continue →</button>` : "";
    return (
      `<div class="dsh-course"><button type="button" class="dsh-thumb" data-open-course="${esc(c.slug)}" aria-label="${esc(c.title)}">${cover(c.cover_url)}</button>` +
      `<div class="grow"><b>${esc(c.title)}</b><small class="muted">${c.status === "waiting" ? "Payment is being checked" : `${c.completed} / ${c.total} lessons`}</small>` +
      (c.status === "waiting" ? "" : bar(c.percent, c.total && c.completed >= c.total)) +
      `</div>${right}</div>`
    );
  };
  const mine =
    '<div class="card dsh-box"><div class="dsh-head"><b>My courses</b><button type="button" class="link-btn" data-go="courses">See all</button></div>' +
    (myCourses.length ? myCourses.slice(0, 5).map(courseRow).join("") : '<p class="muted" style="margin:8px 0 0">You have not joined a course yet.</p>') +
    "</div>";

  const latest = me.latestNotifications || [];
  const updates =
    '<div class="card dsh-box"><div class="dsh-head"><b>Latest updates</b><button type="button" class="link-btn" data-go="notifications">See all</button></div>' +
    (latest.length
      ? latest.map((n) => `<div class="dsh-up${n.read ? "" : " new"}"><span aria-hidden="true">🔔</span><div><span>${esc(n.text)}</span><small class="muted">${esc(timeAgo(n.created_at))}</small></div></div>`).join("")
      : '<p class="muted" style="margin:8px 0 0">No updates yet. Approvals and new lessons show here.</p>') +
    "</div>";

  const notes =
    cat.notes && cat.notes.enabled
      ? '<div class="card dsh-notes"><span aria-hidden="true">📚</span><div class="grow"><b>BCA Notes</b><small class="muted">Notes, exam questions, lab reports</small></div><a class="btn btn-ghost btn-sm" href="/index.html?notes=0">Open</a></div>'
      : "";

  const joined = new Set(myCourses.map((c) => c.id));
  const like = (cat.courses || []).filter((c) => !joined.has(c.id)).slice(0, 3);
  const likeHtml = like.length
    ? '<div class="dsh-head dsh-like-head"><h2>Courses you may like</h2><button type="button" class="link-btn" data-go="catalog">All courses →</button></div>' +
      '<div class="dsh-like">' +
      like
        .map((c) => {
          const days = daysUntil(c.starts_on);
          const tag = days !== null && days > 0 ? `<span class="tag tag-orange">Starts in ${days} ${days === 1 ? "day" : "days"}</span>` : Number(c.price) ? `<span class="tag">Rs ${esc(Number(c.price).toLocaleString("en-IN"))}</span>` : '<span class="tag tag-blue">Free</span>';
          return (
            `<button type="button" class="card dsh-likec" data-open-course="${esc(c.slug)}"><span class="dsh-thumb">${cover(c.cover_url)}</span>` +
            `<span class="grow"><b>${esc(c.title)}</b><small class="muted">${c.lesson_count} lessons${c.total_duration_sec ? " · " + esc(fmtTotal(c.total_duration_sec)) : ""}</small></span>${tag}</button>`
          );
        })
        .join("") +
      "</div>"
    : "";

  const wa = cat.whatsapp ? `https://wa.me/${encodeURIComponent(String(cat.whatsapp).replace(/[^\d]/g, ""))}` : "";
  const help = wa
    ? `<div class="dsh-help"><span aria-hidden="true">💬</span><div class="grow"><b>Stuck on a lesson?</b><small class="muted">Message Kalam on WhatsApp — I reply when I can.</small></div><a class="btn btn-sm dsh-wa" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a></div>`
    : "";

  return (
    '<div class="dsh">' +
    welcome +
    contCard +
    statHtml +
    `<div class="dsh-two">${mine}<div class="dsh-col">${updates}${notes}</div></div>` +
    likeHtml +
    help +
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

// after the last lesson: the certificate + Download PDF / LinkedIn / share link + review box
function certificatePageHtml() {
  const cert = state.certData;
  const data = state.courseData || {};
  const c = data.course || {};
  return (
    `<div class="no-print" style="margin-bottom:14px"><button type="button" class="btn btn-ghost btn-sm" data-open-course="${esc(c.slug || "")}">← Back to course</button></div>` +
    '<div class="cert-page">' +
    '<div class="card cert-done no-print"><span aria-hidden="true">🎉</span><div><b>You finished the course!</b>' +
    `<p class="muted">All ${Number(cert.lessons) || 0} lessons are done. Your certificate is ready.</p></div></div>` +
    certificateHtml(cert) +
    '<div class="cert-acts no-print">' +
    '<button type="button" class="btn" data-cert-print>⬇ Download PDF</button>' +
    `<a class="btn btn-ghost" href="${esc(linkedInUrl(cert))}" target="_blank" rel="noopener noreferrer">in Add to LinkedIn</a>` +
    `<button type="button" class="btn btn-ghost" data-copy="${esc(verifyUrl(cert.code))}">🔗 Copy share link</button></div>` +
    '<div class="cert-two no-print">' +
    `<div class="card"><b>Anyone can check it is real</b><p class="muted" style="margin:4px 0 0">Scan the QR or open <b>learn.html?verify=${esc(cert.code)}</b> — it shows the name, course and date.</p></div>` +
    (c.id ? `<div class="card">${reviewsFormOnly(c, data)}</div>` : "") +
    "</div></div>"
  );
}

function reviewsFormOnly(c, data) {
  // same form as the course page; posting it refreshes the course reviews
  const html = reviewsCardHtml(c, { reviews: [], my_review: data.my_review }, true);
  const m = html.match(/<form[\s\S]*<\/form>/);
  return m ? m[0] : "";
}

// learn.html?verify=CODE — public page that says if a certificate is real
function verifyHtml() {
  const v = state.verifyData;
  const form =
    '<form class="card verify-form" id="verifyForm" novalidate><b>Check a certificate</b>' +
    `<div class="verify-row"><input type="text" id="verifyCode" placeholder="KLC-XXXX-XXXX" maxlength="13" value="${esc(state.route.code || "")}" aria-label="Certificate ID" autocomplete="off">` +
    '<button type="submit" class="btn">Check</button></div></form>';
  if (!v) return form;
  if (v.error) {
    return `<div class="card verify-bad"><b>✗ Not found</b><p class="muted">${esc(v.error)}</p></div>` + form;
  }
  return (
    '<div class="card verify-ok"><span aria-hidden="true">✓</span><div><b>This certificate is real</b>' +
    `<p class="muted">Given by Kalam Learn to <b>${esc(v.student_name)}</b> for <b>${esc(v.course_title)}</b> on ${esc(longDate(v.issued_at))} · ${Number(v.lessons) || 0} lessons · ${esc(hoursText(v.duration_sec))}.</p></div></div>` +
    certificateHtml(v) +
    form
  );
}

function settingsView() {
  const devs = state.devices || [];
  return (
    `<div style="margin-bottom:12px"><button type="button" class="btn btn-ghost btn-sm" data-go="profile">← Profile</button></div>` +
    `<h1 style="margin:0 0 14px;font-size:24px">My devices</h1>` +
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

  const allDone = allLessons.length > 0 && allLessons.every((l) => doneSet.has(l.id));
  const certBtn =
    state.session && active && c.certificate_on && allDone
      ? `<button type="button" class="btn btn-block cp-cert-btn" data-go-cert="${esc(c.slug)}">🎓 ${data.my_certificate ? "View your certificate" : "Get your certificate"}</button>`
      : "";

  let enrollCard = "";
  if (allOther) {
    enrollCard =
      '<span class="tag tag-blue">🌐 Free · public</span><h3 class="cp-buy-h">Watch without log in</h3>' +
      '<p class="muted">These are public YouTube videos from other channels. Their channel name and link are under every video.</p>' +
      (firstPreview ? `<button type="button" class="btn btn-block" data-watch-course="${esc(c.slug)}" data-watch-lesson="${esc(firstPreview.id)}">▶ Start watching</button>` : "") +
      (state.session ? "" : '<p class="muted" style="margin:10px 0 0;font-size:13px">Log in only if you want your progress saved.</p>');
  } else if (!state.session) {
    enrollCard =
      `<div class="lp-price-box cp-price">${priceHtml(c)}</div>` +
      (startsLabel(c) ? `<p class="cp-soon">⚡ Batch ${esc(startsLabel(c).toLowerCase())}</p>` : "") +
      `<p class="muted">Log in or create a free account to join this course.${allLessons.some(isOther) ? " 🌐 Public lessons play without log in." : ""}</p>` +
      `<button type="button" class="btn btn-block" data-go="signup">${Number(c.price) ? "Enroll now" : "Start free"}</button>` +
      '<button type="button" class="btn btn-ghost btn-block cp-login" data-go="login">I already have an account</button>';
  } else if (active) {
    const next = allLessons.find((l) => !doneSet.has(l.id)) || allLessons[0];
    const pct = allLessons.length ? Math.round((doneSet.size * 100) / allLessons.length) : 0;
    enrollCard =
      '<span class="tag tag-green">✓ Enrolled</span><h3 class="cp-buy-h">Your course is open</h3>' +
      `<div class="cp-prog"><span style="width:${pct}%"></span></div><p class="muted cp-prog-t">${Math.min(doneSet.size, allLessons.length)} of ${allLessons.length} lessons done</p>` +
      (enr.expires_at ? `<p class="muted">Access until ${esc(fmtDate(enr.expires_at))}</p>` : '<p class="muted">Lifetime access</p>') +
      certBtn +
      (next && !allDone ? `<button type="button" class="btn btn-block" data-watch-course="${esc(c.slug)}" data-watch-lesson="${esc(next.id)}">Continue →</button>` : "");
  } else if (enr && enr.status === "waiting") {
    enrollCard =
      '<span class="tag tag-orange">⏳ Waiting for approval</span><h3 class="cp-buy-h">Request sent</h3><p class="muted">Kalam will check your payment screenshot and open the course on your account shortly.</p>';
  } else if (Number(c.price) === 0) {
    enrollCard =
      `<div class="lp-price-box cp-price">${priceHtml(c)}</div><h3 class="cp-buy-h">Full course access</h3><button type="button" class="btn btn-block" id="startFreeBtn" data-course-id="${esc(c.id)}">Start free</button>`;
  } else {
    const pay = data.payment || {};
    enrollCard =
      `<div class="lp-price-box cp-price">${priceHtml(c)}</div>` +
      (startsLabel(c) ? `<p class="cp-soon">⚡ Batch ${esc(startsLabel(c).toLowerCase())}</p>` : "") +
      `<form id="paidEnrollForm" data-course-id="${esc(c.id)}" style="display:flex;flex-direction:column;gap:12px" novalidate>` +
      '<h3 class="cp-buy-h" style="margin:0">Pay &amp; send screenshot</h3>' +
      (sanitizeUrl(pay.qr_url) ? `<img src="${esc(sanitizeUrl(pay.qr_url))}" alt="Payment QR" loading="lazy" style="max-width:220px;border-radius:12px;border:1px solid var(--border)">` : "") +
      `<p class="muted" style="margin:0">${esc(pay.note || "")}</p>` +
      '<label>Payment screenshot *<input type="file" id="payShot" accept="image/jpeg,image/png,image/webp" required></label>' +
      '<label>Promo code (optional)<input type="text" id="payPromo" maxlength="40"></label>' +
      '<p class="form-error" id="payErr" role="alert"></p>' +
      '<button type="submit" class="btn btn-block" id="payBtn">Send request</button></form>';
  }

  const pdfs = allLessons.filter((l) => l.kind === "pdf").length;
  const vids = allLessons.length - pdfs;
  const includes = [
    `▶ ${vids} video ${vids === 1 ? "lesson" : "lessons"}${c.total_duration_sec ? " · " + fmtTotal(c.total_duration_sec) : ""}`,
    pdfs ? `📄 ${pdfs} PDF ${pdfs === 1 ? "note" : "notes"}` : "",
    "📱 Phone + laptop",
    allOther ? "" : Number(c.access_days) ? `⏳ Access for ${c.access_days >= 30 ? Math.round(c.access_days / 30) + " months" : c.access_days + " days"}` : "⏳ Lifetime access",
    c.certificate_on ? "🎓 Certificate when you finish" : ""
  ].filter(Boolean);

  const cover = sanitizeUrl(c.cover_url);
  const buy =
    '<div class="card cp-buy">' +
    `<div class="cp-cover">${cover ? `<img src="${esc(cover)}" alt="${esc(c.title)}" loading="lazy" decoding="async">` : '<span aria-hidden="true">🎬</span>'}` +
    (firstPreview ? `<button type="button" class="cp-play" data-watch-course="${esc(c.slug)}" data-watch-lesson="${esc(firstPreview.id)}">▶ Watch free preview</button>` : "") +
    "</div>" +
    `<div class="cp-buy-body">${enrollCard}<ul class="cp-inc">${includes.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div></div>`;

  const rt = c.rating || {};
  const t = data.teacher || {};
  const updated = c.updated_at ? new Date(c.updated_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "";
  const hero =
    '<section class="cp-hero"><div class="cp-hero-in">' +
    `<button type="button" class="cp-back" data-go="${state.session ? "courses" : "catalog"}">← All courses</button>` +
    `<h1>${esc(c.title)}</h1>` +
    (c.tagline ? `<p class="cp-tag">${esc(c.tagline)}</p>` : "") +
    '<div class="cp-meta">' +
    (rt.count ? `<a href="#cpReviews" class="cp-rate"><b>${Number(rt.avg).toFixed(1)}</b> ${starsHtml(rt.avg, 14)} <span>(${rt.count} ${rt.count === 1 ? "review" : "reviews"})</span></a>` : "") +
    (c.students ? `<span>👥 ${c.students} ${c.students === 1 ? "student" : "students"}</span>` : "") +
    `<span>▶ ${c.lesson_count} ${c.lesson_count === 1 ? "lesson" : "lessons"}${c.total_duration_sec ? " · " + esc(fmtTotal(c.total_duration_sec)) : ""}</span>` +
    (updated ? `<span>🗓 Updated ${esc(updated)}</span>` : "") +
    (c.certificate_on ? "<span>🎓 Certificate</span>" : "") +
    "</div>" +
    `<div class="cp-by">${sanitizeUrl(t.photo_url) ? `<img src="${esc(sanitizeUrl(t.photo_url))}" alt="" loading="lazy">` : ""}<span>By <b>${esc(t.name || "Kalam Kumar Chaudhary")}</b></span></div>` +
    "</div></section>";

  const learn = (c.what_you_learn || []).length
    ? `<section class="card cp-card"><h2>What you will learn</h2><div class="cp-learn">${c.what_you_learn.map((x) => `<span><b>✓</b>${esc(x)}</span>`).join("")}</div></section>`
    : "";
  const about = c.description ? `<section class="card cp-card"><h2>About this course</h2><p class="muted cp-desc">${esc(c.description)}</p></section>` : "";
  const chapterBox = (title, lessons, open) => {
    const secs = lessons.reduce((a, l) => a + Number(l.duration_sec || 0), 0);
    return (
      `<details class="cp-ch"${open ? " open" : ""}><summary><b>${esc(title)}</b><span class="muted">${lessons.length} ${lessons.length === 1 ? "lesson" : "lessons"}${secs ? " · " + esc(fmtTotal(secs)) : ""}</span></summary>` +
      `<div class="lesson-list">${lessons.map(renderLessonRow).join("")}</div></details>`
    );
  };
  const chs = [
    ...(c.chapters || []).map((ch, i) => chapterBox(ch.title, ch.lessons || [], i === 0)),
    ...(c.unassigned_lessons && c.unassigned_lessons.length ? [chapterBox("Lessons", c.unassigned_lessons, !(c.chapters || []).length)] : [])
  ];
  const content =
    '<section class="card cp-card"><div class="cp-row"><h2>Course content</h2>' +
    `<span class="muted">${(c.chapters || []).length ? `${c.chapters.length} ${c.chapters.length === 1 ? "chapter" : "chapters"} · ` : ""}${c.lesson_count} lessons${c.total_duration_sec ? " · " + esc(fmtTotal(c.total_duration_sec)) : ""}</span></div>` +
    `<div class="cp-chs">${chs.join("") || '<p class="muted">Lessons are coming soon.</p>'}</div></section>`;
  const req = (c.requirements || []).length
    ? `<section class="card cp-card"><h2>Before you start</h2><ul class="cp-req">${c.requirements.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>`
    : "";
  const teacher =
    '<section class="card cp-card"><h2>Your teacher</h2><div class="cp-teacher">' +
    (sanitizeUrl(t.photo_url) ? `<img src="${esc(sanitizeUrl(t.photo_url))}" alt="${esc(t.name || "Teacher")}" loading="lazy" decoding="async">` : "") +
    `<div><b>${esc(t.name || "Kalam Kumar Chaudhary")}</b>${(t.roles || []).length ? `<div class="muted">${esc(t.roles.join(" · "))}</div>` : ""}<a href="/index.html" class="cp-port">View portfolio ↗</a></div></div></section>`;
  const reviews = reviewsCardHtml(c, data, Boolean(state.session && active));

  return (
    '<div class="cp">' +
    hero +
    `<div class="cp-body"><aside class="cp-side">${buy}</aside><div class="cp-main">${learn}${about}${content}${req}${teacher}${reviews}</div></div>` +
    "</div>"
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
        api("course", "GET", { slug: state.route.course }, true)
          .then((d) => {
            state.courseData = d;
            offerCertificate();
          })
          .catch(() => {});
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
    ["certificates", "Certificates"],
    ["payments", "Payments & Receipts"],
    ["profile", "Profile"],
    ["devices", "My devices"],
    ["terms", "Terms & Policies"]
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

// per-course title, description and Course data for Google
function courseSeo() {
  const c = state.courseData && state.courseData.course;
  if (!c || state.route.view !== "course") return;
  const url = `${window.location.origin}/learn.html?view=course&course=${encodeURIComponent(c.slug)}`;
  setSeo({ title: `${c.title} | Kalam. Learn`, description: c.tagline || c.description || c.title, jsonLd: courseJsonLd(c, url) });
}

// Learn page search + chips: hide cards that do not match (no reload, the typing box keeps focus)
function applyLpFilter() {
  const words = state.lpQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  document.querySelectorAll(".lp-grid .lp-course").forEach((card) => {
    const f = state.lpFilter;
    const okChip = f === "all" || (f === "soon" ? card.dataset.soon === "1" : card.dataset.kind === f);
    const okWord = words.every((w) => (card.dataset.find || "").includes(w));
    card.hidden = !(okChip && okWord);
    if (!card.hidden) shown++;
  });
  const none = document.getElementById("lpNone");
  if (none) none.hidden = shown > 0 || !document.querySelector(".lp-grid .lp-course");
}

async function renderView() {
  const v = state.route.view;
  // Video courses are shown only after log in. BCA Notes are NOT in the portal:
  // they open with an access code from the 📚 button on the home page.
  if (v === "notes") return go({ view: "courses" }, true);
  setSeo({ noindex: v !== "catalog" && v !== "course" });
  if (v === "verify") {
    // public: anyone (an employer, a college) can check a certificate ID from its QR
    const code = String(state.route.code || "").trim().toUpperCase();
    state.verifyData = null;
    if (code) {
      try {
        state.verifyData = await api("verify", "GET", { code }, false);
      } catch (err) {
        state.verifyData = { error: err.message };
      }
    }
    setSeo({ title: "Check a certificate | Kalam. Learn", noindex: true });
    appEl().innerHTML = publicHeaderHtml() + `<main class="pub-wrap verify-wrap">${verifyHtml()}</main>`;
    fitCertificates();
    drawQrs();
    return bindInteractive();
  }
  if (v === "catalog") {
    // the public Learn page: courses with price, free videos, FAQ (also open for logged-in students)
    if (!state.catalog) state.catalog = await api("catalog", "GET", null, false).catch(() => ({ enabled: false }));
    setSeo({});
    appEl().innerHTML = catalogHtml();
    applyLpFilter();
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
    courseSeo();
    appEl().innerHTML = publicHeaderHtml() + `<main class="pub-wrap${v === "course" ? " pub-course" : ""}">${body}</main>`;
    if (v === "watch" && state.lessonData && state.lessonData.source !== "other") mountPlayer(state.lessonData);
  } else if (v === "verify-email") {
    if (!pendingEmail()) return go({ view: "signup" }, true);
    appEl().innerHTML = verifyEmailHtml();
  } else if (v === "login" || v === "signup" || v === "forgot") {
    appEl().innerHTML = authCardHtml();
  } else {
    if (!state.session) return go({ view: "login" }, true);
    if (!state.catalog) state.catalog = await api("catalog", "GET", null, false).catch(() => ({ enabled: true, courses: [], semesters: [] }));
    if (!state.me) state.me = await api("me", "GET", null, true);

    let body = "";
    if (v === "overview") body = overviewView();
    else if (v === "courses")
      body = myCoursesHtml({
        courses: (state.catalog && state.catalog.courses) || [],
        enrollmentFor: enrollmentForCourse,
        progressFor: (c) => (state.me.progressByCourse || {})[c.id],
        isActive: isEnrActive,
        sanitizeUrl,
        fmtTotal,
        filter: state.myFilter,
        query: state.myQuery
      });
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
    else if (v === "certificates") {
      state.myCerts = await api("certificates", "GET", null, true).catch(() => []);
      const slugOf = Object.fromEntries(((state.catalog && state.catalog.courses) || []).map((c) => [c.id, c.slug]));
      body = certListHtml(state.myCerts || [], slugOf, verifyUrl, state.certQuery);
    } else if (v === "certificate") {
      try {
        if (!state.courseData || state.courseData.course.slug !== state.route.course) {
          state.courseData = await api("course", "GET", { slug: state.route.course }, true);
        }
        state.certData = await api("certificate", "POST", { course_id: state.courseData.course.id }, true);
        body = certificatePageHtml();
      } catch (err) {
        body = `<div class="card"><p class="form-error">${esc(err.message)}</p><button type="button" class="btn btn-sm" data-open-course="${esc(state.route.course)}">← Back to course</button></div>`;
      }
    }
    else if (v === "payments") {
      const titles = Object.fromEntries(((state.catalog && state.catalog.courses) || []).map((c) => [c.id, c.title]));
      body = paymentsHtml(state.me.enrollments || [], (id) => titles[id] || "Course", state.receipt);
    } else if (v === "profile" || v === "settings") {
      state.devices = await api("devices", "GET", null, true).catch(() => []);
      body = profileHtml(state.me.student, (state.devices || []).length, state.me.maxDevices || 2);
    } else if (v === "devices") {
      state.devices = await api("devices", "GET", null, true);
      body = settingsView();
    } else if (v === "help") {
      if (!state.support) state.support = await api("support", "GET", null, false).catch(() => ({ topics: [] }));
      body = helpHtml(state.support, state.me.student);
    } else if (v === "terms") {
      const slug = LEGAL_TABS.some(([k]) => k === state.legalSlug) ? state.legalSlug : "terms";
      if (!state.legal[slug]) {
        state.legal[slug] = await fetch(`/api/content?page=${slug}`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
      }
      body = termsHtml(state.legal[slug], slug);
    } else if (v === "course") {
      state.courseData = await api("course", "GET", { slug: state.route.course }, true);
      courseSeo();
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
    if (v === "courses") applyMyFilter(state.myFilter, state.myQuery);
    if (v === "certificates") applyCertFilter(state.certQuery);
    if (v === "payments" && state.receipt) {
      const rb = document.getElementById("receiptBox");
      if (rb) rb.scrollIntoView({ block: "start" });
    }
    showInstallBanner();
    if (v === "certificate") {
      fitCertificates();
      drawQrs();
    }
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
        if (s && s.confirmEmail) {
          pendingEmail(s.email);
          toast(s.message || "Please confirm your email first.");
          return go({ view: "verify-email" });
        }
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
          pendingEmail(r.email || sf.querySelector("#suEmail").value.trim().toLowerCase());
          btn.disabled = false;
          return go({ view: "verify-email" });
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

  const svf = document.getElementById("stVerifyForm");
  if (svf) {
    const otp = wireOtp(document.getElementById("stVerifyOtp"), () => svf.requestSubmit());
    const resend = document.getElementById("stVerifyResend");
    const startWait = (secs) => {
      let left = secs;
      resend.disabled = true;
      clearInterval(resendTimer);
      const show = () => (resend.textContent = `Send again in 0:${String(left).padStart(2, "0")}`);
      show();
      resendTimer = setInterval(() => {
        left--;
        if (left <= 0) {
          clearInterval(resendTimer);
          resend.disabled = false;
          resend.textContent = "Send again";
        } else show();
      }, 1000);
    };
    startWait(45);
    resend.onclick = async () => {
      try {
        await api("signup-resend", "POST", { email: pendingEmail() }, false);
        toast("New code sent ✓");
        startWait(60);
      } catch (ex) {
        toast(ex.message, true);
      }
    };
    const first = svf.querySelector(".otp-box");
    if (first) first.focus();
    svf.onsubmit = async (e) => {
      e.preventDefault();
      const err = document.getElementById("stVerifyErr");
      const btn = document.getElementById("stVerifyBtn");
      err.textContent = "";
      if (otp.value().length < 6) {
        err.textContent = "Type all 6 digits.";
        return;
      }
      btn.disabled = true;
      try {
        const s = await api("signup-verify", "POST", { email: pendingEmail(), code: otp.value(), device: getDeviceId() }, false);
        pendingEmail(null);
        clearInterval(resendTimer);
        saveSession(s);
        state.me = null;
        toast("Email verified ✓ Welcome!");
        go({ view: "overview" }, true);
      } catch (ex) {
        err.textContent = ex.message;
        btn.disabled = false;
        // wrong code: empty the boxes so the next try is easy
        svf.querySelectorAll(".otp-box").forEach((x) => (x.value = ""));
        const f1 = svf.querySelector(".otp-box");
        if (f1) f1.focus();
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
        const err = prf.querySelector("#prErr");
        if (err) err.textContent = "";
        const r = await api("profile", "POST", {
          full_name: prf.querySelector("#prName").value,
          phone: prf.querySelector("#prPhone").value,
          college: prf.querySelector("#prCollege").value,
          address: prf.querySelector("#prAddress") ? prf.querySelector("#prAddress").value : undefined,
          semester: prf.querySelector("#prSem") ? prf.querySelector("#prSem").value : undefined
        }, true);
        state.me.student = r.student;
        toast("Details saved ✓");
        renderView();
      } catch (ex) {
        toast(ex.message, true);
      }
    };
  }

  const mys = document.getElementById("mySearch");
  if (mys) {
    mys.oninput = () => {
      state.myQuery = mys.value;
      applyMyFilter(state.myFilter, state.myQuery);
    };
  }
  const cts = document.getElementById("ctSearch");
  if (cts) {
    cts.oninput = () => {
      state.certQuery = cts.value;
      applyCertFilter(state.certQuery);
    };
  }
  const sug = document.getElementById("sugForm");
  if (sug) {
    const ta = sug.querySelector("#sugText");
    ta.oninput = () => (sug.querySelector("#sugCount").textContent = `${ta.value.length} / 1000`);
    sug.onsubmit = async (ev) => {
      ev.preventDefault();
      const err = sug.querySelector("#sugErr");
      const btn = sug.querySelector("#sugBtn");
      err.textContent = "";
      const topic = (sug.querySelector("[data-sugt].on") || {}).dataset?.sugt || "Other";
      if (ta.value.trim().length < 10) return (err.textContent = "Write a little more (at least 10 letters).");
      btn.disabled = true;
      try {
        await api("suggestion", "POST", { topic, text: ta.value.trim() }, true);
        ta.value = "";
        sug.querySelector("#sugCount").textContent = "0 / 1000";
        toast("Thank you! Kalam got your suggestion 💡");
      } catch (ex) {
        err.textContent = ex.message;
      } finally {
        btn.disabled = false;
      }
    };
  }

  const lps = document.getElementById("lpSearch");
  if (lps) {
    lps.oninput = () => {
      state.lpQuery = lps.value;
      applyLpFilter();
    };
  }

  const rvf = document.getElementById("reviewForm");
  if (rvf) {
    rvf.onsubmit = async (ev) => {
      ev.preventDefault();
      const err = rvf.querySelector("#rvErr");
      const stars = Number(rvf.querySelector("#rvStars").value);
      if (!stars) {
        err.textContent = "Tap 1 to 5 stars first.";
        return;
      }
      err.textContent = "";
      const btn = rvf.querySelector('button[type="submit"]');
      btn.disabled = true;
      try {
        await api("review", "POST", { course_id: rvf.dataset.courseId, stars, body: rvf.querySelector("#rvBody").value.trim() }, true);
        toast("Thank you! Your review is posted ✓");
        state.courseData = await api("course", "GET", { slug: state.route.course }, true);
        if (state.route.view === "course") renderView();
        else btn.textContent = "Update review";
      } catch (ex) {
        err.textContent = ex.message;
      } finally {
        btn.disabled = false;
      }
    };
  }

  const vf = document.getElementById("verifyForm");
  if (vf) {
    vf.onsubmit = (ev) => {
      ev.preventDefault();
      const code = vf.querySelector("#verifyCode").value.trim().toUpperCase();
      if (code) go({ view: "verify", code });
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
        offerCertificate();
      } catch (ex) {
        toast(ex.message, true);
      }
    };
  }
}

// last lesson done → show "Get your certificate" under the video
function offerCertificate() {
  const d = state.courseData;
  if (!d || !d.course || !d.course.certificate_on || state.route.view !== "watch") return;
  const c = d.course;
  const all = [...(c.chapters || []).flatMap((ch) => ch.lessons || []), ...(c.unassigned_lessons || [])];
  const done = new Set((d.progress || []).filter((p) => p.completed_at).map((p) => p.lesson_id));
  if (!all.length || !all.every((l) => done.has(l.id)) || document.getElementById("certOffer")) return;
  const box = document.createElement("div");
  box.className = "card cert-offer";
  box.id = "certOffer";
  box.innerHTML = `<span aria-hidden="true">🎓</span><div class="grow"><b>You finished every lesson!</b><p class="muted">Your certificate is ready.</p></div><button type="button" class="btn btn-sm" data-go-cert="${esc(c.slug)}">Get certificate</button>`;
  const host = document.getElementById("markDoneBtn");
  const anchor = host ? host.closest(".card") || host.parentElement : null;
  if (anchor && anchor.parentElement) anchor.parentElement.insertBefore(box, anchor.nextSibling);
  else (document.querySelector("main") || appEl()).prepend(box);
}

document.addEventListener("click", async (e) => {
  const myf = e.target.closest("[data-myf]");
  if (myf) {
    state.myFilter = myf.dataset.myf;
    document.querySelectorAll("[data-myf]").forEach((b) => {
      b.classList.toggle("on", b === myf);
      b.setAttribute("aria-pressed", String(b === myf));
    });
    return applyMyFilter(state.myFilter, state.myQuery);
  }
  const sugt = e.target.closest("[data-sugt]");
  if (sugt) {
    document.querySelectorAll("[data-sugt]").forEach((b) => {
      b.classList.toggle("on", b === sugt);
      b.setAttribute("aria-checked", String(b === sugt));
    });
    return;
  }
  const lgl = e.target.closest("[data-legal]");
  if (lgl) {
    state.legalSlug = lgl.dataset.legal;
    return renderView();
  }
  const rcp = e.target.closest("[data-receipt]");
  if (rcp) {
    rcp.disabled = true;
    try {
      state.receipt = await api("receipt", "GET", { id: rcp.dataset.receipt }, true);
      renderView();
    } catch (ex) {
      toast(ex.message, true);
      rcp.disabled = false;
    }
    return;
  }
  if (e.target.closest("[data-receipt-close]")) {
    state.receipt = null;
    return renderView();
  }
  if (e.target.closest("[data-receipt-print]")) {
    document.body.classList.add("print-receipt");
    window.print();
    setTimeout(() => document.body.classList.remove("print-receipt"), 500);
    return;
  }
  if (e.target.closest("[data-pw-reset]")) {
    const email = state.me && state.me.student && state.me.student.email;
    go({ view: "forgot" });
    // fill the email once the form is on screen
    let tries = 0;
    const fill = setInterval(() => {
      const f = document.getElementById("stForgotEmail");
      if ((f && email) || ++tries > 20) {
        clearInterval(fill);
        if (f && email) f.value = email;
      }
    }, 100);
    return;
  }
  const lpf = e.target.closest("[data-lpf]");
  if (lpf) {
    state.lpFilter = lpf.dataset.lpf;
    document.querySelectorAll("[data-lpf]").forEach((b) => {
      b.classList.toggle("on", b === lpf);
      b.setAttribute("aria-pressed", String(b === lpf));
    });
    return applyLpFilter();
  }
  const star = e.target.closest("[data-star]");
  if (star) {
    const form = star.closest("form");
    const n = Number(star.dataset.star);
    form.querySelector("#rvStars").value = String(n);
    form.querySelectorAll("[data-star]").forEach((b) => {
      b.classList.toggle("on", Number(b.dataset.star) <= n);
      b.setAttribute("aria-checked", String(Number(b.dataset.star) === n));
    });
    return;
  }
  if (e.target.closest("[data-rv-all]")) {
    document.querySelectorAll(".rv-list").forEach((l) => l.classList.remove("rv-collapsed"));
    return e.target.closest("[data-rv-all]").remove();
  }
  const goCert = e.target.closest("[data-go-cert]");
  if (goCert) return go({ view: "certificate", course: goCert.dataset.goCert });
  if (e.target.closest("[data-cert-print]")) return window.print();
  const copyBtn = e.target.closest("[data-copy]");
  if (copyBtn) {
    try {
      await navigator.clipboard.writeText(copyBtn.dataset.copy);
      toast("Link copied ✓");
    } catch {
      window.prompt("Copy this link:", copyBtn.dataset.copy);
    }
    return;
  }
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
