// =========================================
// Kalam Portfolio — Admin Panel
// =========================================

import {
  adminApi,
  adoptGoogleLogin,
  getSession,
  loadSession,
  loginAdmin,
  logoutAdmin,
  forgotPassword,
  resendAdminCode,
  resendResetCode,
  resetPassword,
  verifyAdminCode,
  verifyResetCode
} from "./auth.js";
import { escapeHtml as esc, safeAdminLink as safeLink } from "./components/utils.js";
import { showStudy } from "./admin-study.js";
import { showMusic, stopPreview as stopMusicPreview } from "./admin-music.js";
import { showLegal } from "./admin-legal.js";
import { showPortalCourses, showPortalStudents } from "./admin-portal.js";

const $ = (sel, root) => (root || document).querySelector(sel);

let toastTimer;
function toast(msg, isError) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast show" + (isError ? " error" : "");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.className = "toast";
  }, isError ? 6000 : 2500);
}

function timeAgo(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return Math.floor(s / 60) + " min ago";
  if (s < 86400) return Math.floor(s / 3600) + " h ago";
  return new Date(iso).toLocaleDateString();
}

const MAX_BYTES = 5 * 1024 * 1024;
function resizeImage(file) {
  return new Promise((resolve) => {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return resolve(file);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      if (scale === 1 && file.size < 1024 * 1024) return resolve(file);
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(
        (blob) => {
          if (!blob) return resolve(file);
          const type = blob.type || "image/jpeg";
          resolve(new File([blob], "photo." + (type === "image/webp" ? "webp" : "jpg"), { type }));
        },
        "image/webp",
        0.85
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

async function api(path, method, body) {
  return adminApi(path, method, body, (msg) => logout(msg));
}

async function uploadFile(file, bucket) {
  const ready = await resizeImage(file);
  if (ready.size > MAX_BYTES) {
    throw new Error(`File is ${(ready.size / 1048576).toFixed(1)} MB. The limit is 5 MB.`);
  }
  const signed = await api("/api/upload?action=sign", "POST", { bucket, size: ready.size, type: ready.type });
  const put = await fetch(signed.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": ready.type },
    body: ready
  });
  if (!put.ok) throw new Error(`Upload failed (${put.status}). Please try again.`);
  const done = await api("/api/upload?action=verify", "POST", { bucket, path: signed.path });
  return done.url;
}

const CATEGORY = [
  ["web", "Web"],
  ["app", "App"],
  ["college", "College"],
  ["web college", "Web + College"],
  ["app college", "App + College"]
];

const HACK_TOPICS = [
  ["Open theme", "Open theme"],
  ["AI", "AI"],
  ["Education", "Education"],
  ["Agriculture", "Agriculture"],
  ["Health", "Health"],
  ["FinTech", "FinTech"],
  ["Smart City", "Smart City"],
  ["Environment", "Environment"],
  ["Tourism", "Tourism"],
  ["Social Good", "Social Good"]
];
const HACK_RESULTS = [
  ["participant", "⭐ Participant"],
  ["winner", "🏆 Winner"],
  ["runner_up", "🥈 Runner-up"],
  ["third", "🥉 3rd place"],
  ["top10", "🎖️ Top 10"]
];
const HACK_RESULT_NAME = Object.fromEntries(HACK_RESULTS);

const SECTIONS = {
  dashboard: { label: "Dashboard" },
  profile: {
    label: "Profile",
    single: true,
    fields: [
      { k: "name", label: "Full name", req: true, help: "Shown big on Home. The logo uses only the first word." },
      { k: "photo_url", label: "Photo", type: "file", bucket: "portfolio-images", help: "Shown round with the purple ring on Home. Leave empty to show your first letter." },
      { k: "cv_url", label: "CV (PDF)", type: "file", bucket: "certificates", pdf: true, help: "The “Download CV” button on Home shows only after you upload it. Remove your phone number or address from the PDF if you don't want them public." },
      { k: "roles", label: "Typing words on Home", type: "tags", help: "Separate with commas: Web Developer, BCA Student", wide: true },
      { k: "intro", label: "Short intro under your name", type: "textarea", wide: true },
      { k: "about", label: "About Me", type: "textarea", rows: 7, help: "Leave an empty line to start a new paragraph.", wide: true },
      { k: "course_label", label: "Course", help: "e.g. BCA, 3rd Semester" },
      { k: "location", label: "Location" },
      { k: "interest", label: "Interest" },
      { k: "languages", label: "Languages" },
      { k: "practicals_count", label: "Practicals done (number)", type: "number", max: 999 },
      { k: "tools", label: "Tools I Use", type: "tags", wide: true },
      { k: "other_skills", label: "Other Skills", type: "tags", help: "Skills outside computers. Separate with commas: Electrician: Level 1 / Level 2, Tailoring", wide: true },
      { k: "experience", label: "Work Experience", type: "tags", help: "Separate with commas: Lab Assistant: Part-time job, Office Support Staff", wide: true },
      { k: "hobbies", label: "Hobbies & Interests", type: "tags", help: "Separate with commas. Add details after a colon, use / inside: Music: Flute / Guitar / Harmonium, Dance, Coding", wide: true },
      { k: "email", label: "Email", group: "Contact & social links (empty = hidden on the website)" },
      { k: "phone", label: "Phone" },
      { k: "whatsapp", label: "WhatsApp number", help: "With country code, e.g. 97798XXXXXXXX" },
      { k: "facebook_url", label: "Facebook link" },
      { k: "linkedin_url", label: "LinkedIn link" },
      { k: "github_url", label: "GitHub link" },
      { k: "youtube_url", label: "YouTube channel link" }
    ]
  },
  skills: {
    label: "Skills",
    title: "name",
    addLabel: "Add skill",
    empty: { name: "", level: 50, published: true },
    fields: [
      { k: "name", label: "Skill name", req: true },
      { k: "level", label: "Level (0–100)", type: "number", max: 100, help: "Be honest — interviewers ask about it." },
      { k: "published", label: "Show on website", type: "check" }
    ]
  },
  education: {
    label: "Education",
    title: "title",
    addLabel: "Add education",
    empty: { title: "", detail: "", institution: "", note: "", years: "", published: true },
    fields: [
      { k: "title", label: "Class / degree", req: true, help: "e.g. BCA, +2, SEE" },
      { k: "years", label: "Years", help: "e.g. 2081 B.S. – Present" },
      { k: "detail", label: "Detail", help: "e.g. 3rd Semester" },
      { k: "institution", label: "School / college" },
      { k: "note", label: "Small grey line", wide: true },
      { k: "published", label: "Show on website", type: "check" }
    ]
  },
  courses: {
    label: "Courses",
    title: "title",
    addLabel: "Add course",
    empty: { title: "", provider: "", source: "online", status: "in_progress", progress: 0, note: "", certificate_url: "", youtube_url: "", published: true },
    fields: [
      { k: "title", label: "Course name", req: true },
      { k: "provider", label: "Where (college / website / channel)" },
      { k: "source", label: "Type", type: "select", options: [["college", "College"], ["online", "Online"], ["youtube", "YouTube"]] },
      { k: "status", label: "Status", type: "select", options: [["in_progress", "In Progress"], ["completed", "Completed"]] },
      { k: "progress", label: "Progress % (0–100)", type: "number", max: 100, help: "e.g. 20 of 50 videos watched = 40" },
      { k: "note", label: "Small note", help: "e.g. Basic level" },
      { k: "youtube_url", label: "YouTube link", help: "Adds a ▶ Watch button on the website" },
      { k: "certificate_url", label: "Certificate (photo or PDF)", type: "file", bucket: "certificates", help: "Hide any personal ID number before uploading." },
      { k: "published", label: "Show on website", type: "check" }
    ]
  },
  projects: {
    label: "Projects",
    title: "title",
    addLabel: "Add project",
    empty: { title: "", description: "", category: "web", icon: "💻", color: "#ede9fe", image_url: "", tech: [], link_url: "", link_label: "Live Demo →", featured: false, case_study_slug: "", published: true },
    fields: [
      { k: "title", label: "Title", req: true },
      { k: "category", label: "Category", type: "select", options: CATEGORY },
      { k: "description", label: "Short description", type: "textarea", wide: true },
      { k: "image_url", label: "Screenshot", type: "file", bucket: "portfolio-images", help: "Leave empty to show the icon on a coloured box." },
      { k: "icon", label: "Icon (emoji)" },
      { k: "color", label: "Box colour", type: "color" },
      { k: "tech", label: "Technologies", type: "tags", help: "React, Supabase" },
      { k: "link_url", label: "Live link", help: "https://…" },
      { k: "link_label", label: "Link text", help: "Write “Coming Soon” to grey it out" },
      { k: "case_study_slug", label: "Case study slug", help: "e.g. nanotech (from Case Studies)" },
      { k: "featured", label: "Show on Home page", type: "check" },
      { k: "published", label: "Show on website", type: "check" }
    ]
  },
  case_studies: {
    label: "Case Studies",
    title: "title",
    addLabel: "New case study",
    empty: { slug: "", title: "", tag: "Web", lead: "", client: "", site_type: "", built_with: "", live_url: "", cover_url: "", problem: "", features: "", challenges: "", before_url: "", after_url: "", result: "", published: false },
    fields: [
      { k: "title", label: "Title", req: true },
      { k: "slug", label: "Slug (page address)", req: true, help: "a–z, 0–9 and -, e.g. nanotech" },
      { k: "tag", label: "Tag", help: "e.g. Web" },
      { k: "lead", label: "One-line summary", type: "textarea", rows: 2, wide: true },
      { k: "client", label: "Client" },
      { k: "site_type", label: "Type of site" },
      { k: "built_with", label: "Built with" },
      { k: "live_url", label: "Live link" },
      { k: "cover_url", label: "Main screenshot", type: "file", bucket: "portfolio-images" },
      { k: "problem", label: "The problem", type: "textarea", wide: true },
      { k: "features", label: "What I built", type: "textarea", rows: 6, wide: true, help: "One per line → Title: explanation" },
      { k: "challenges", label: "Challenges", type: "textarea", wide: true, help: "Empty = section hidden" },
      { k: "before_url", label: "Before screenshot", type: "file", bucket: "portfolio-images" },
      { k: "after_url", label: "After screenshot", type: "file", bucket: "portfolio-images" },
      { k: "result", label: "Result", type: "textarea", wide: true, help: "Empty = section hidden" },
      { k: "published", label: "Published", type: "check" }
    ]
  },
  gallery: {
    label: "Gallery",
    title: "caption",
    addLabel: "Upload photos",
    empty: { image_url: "", caption: "", published: true },
    fields: [
      { k: "image_url", label: "Photo", type: "file", bucket: "portfolio-images", req: true },
      { k: "caption", label: "Caption" },
      { k: "published", label: "Show on website", type: "check" }
    ]
  },
  hackathons: {
    label: "Hackathons",
    title: "name",
    addLabel: "Add another hackathon",
    empty: { name: "", organizer: "", topic: "Open theme", problem: "", place: "", event_date: "", duration: "", team_name: "", team_size: 1, role: "", project_name: "", what_built: "", tools: [], result: "participant", prize: "", photos: [], certificate_url: "", github_url: "", demo_url: "", slides_url: "", video_url: "", published: true },
    fields: [
      { k: "name", label: "Hackathon name", req: true, group: "1 · About the hackathon" },
      { k: "organizer", label: "Organizer", help: "Who ran it — e.g. Purbanchal University IT Club" },
      { k: "topic", label: "Topic / Theme", type: "select", options: HACK_TOPICS },
      { k: "place", label: "Where", help: "City or college — or write Online" },
      { k: "event_date", label: "Date", type: "date" },
      { k: "duration", label: "How long", help: "e.g. 24 h, 36 h, 2 days" },
      { k: "problem", label: "Problem statement", type: "textarea", rows: 3, wide: true, help: "Which problem did you have to solve?" },
      { k: "team_name", label: "Team name", group: "2 · My team", help: "Write Solo if you were alone" },
      { k: "team_size", label: "Team size", type: "number", max: 20 },
      { k: "role", label: "My role", help: "e.g. Team Lead · Frontend · Presentation" },
      { k: "project_name", label: "Project name", group: "3 · What we built" },
      { k: "tools", label: "Tools & technology", type: "tags", help: "Separate with commas: Flutter, Firebase, Figma" },
      { k: "what_built", label: "What it does (2–3 lines)", type: "textarea", rows: 3, wide: true },
      { k: "result", label: "Result", type: "select", group: "4 · Result", options: HACK_RESULTS },
      { k: "prize", label: "Prize (optional)", help: "e.g. Rs 25,000 + internship interview" },
      { k: "photos", label: "Photos (up to 8)", type: "photos", bucket: "portfolio-images", wide: true, group: "5 · Photos, certificate & links", help: "The first photo is the cover. JPG, PNG or WebP · 5 MB each." },
      { k: "certificate_url", label: "Certificate (photo or PDF)", type: "file", bucket: "certificates", help: "Hide any ID number before uploading." },
      { k: "github_url", label: "GitHub link", help: "https://github.com/…" },
      { k: "demo_url", label: "Live demo link", help: "https://…" },
      { k: "slides_url", label: "Slides (PPT / Google Slides) link", help: "https://…" },
      { k: "video_url", label: "Demo video (YouTube) link", help: "https://youtu.be/…" },
      { k: "published", label: "Show on website", type: "check" }
    ]
  },
  music: { label: "Background music", custom: true },
  study: { label: "Study Notes", custom: true },
  students: { label: "Students", custom: true },
  video_courses: { label: "Video lessons", custom: true },
  legal: { label: "Legal & Help", custom: true },
  website_requests: { label: "Requests", inbox: true },
  messages: { label: "Messages", inbox: true }
};

const ORDER = ["dashboard", "profile", "music", "skills", "education", "courses", "projects", "case_studies", "gallery", "hackathons", "study", "students", "video_courses", "legal", "website_requests", "messages"];
let current = "dashboard";
let hackOn = true;
const counts = { newRequests: 0, unreadMessages: 0, portalPending: 0 };
let rows = [];
const listFilter = {};
let pollTimer;

const countFor = (key) =>
  key === "website_requests" ? counts.newRequests : key === "messages" ? counts.unreadMessages : key === "students" ? counts.portalPending : 0;

function renderNav() {
  $("#nav").innerHTML = ORDER.map((key) => {
    const n = countFor(key);
    return `<button type="button" data-go="${key}" class="${key === current ? "active" : ""}"${key === current ? ' aria-current="page"' : ""}>${esc(SECTIONS[key].label)}${n ? ` <span class="count">${n}</span>` : ""}</button>`;
  }).join("");
  $("#moreList").innerHTML = ORDER.map((key) => {
    const n = countFor(key);
    return `<button type="button" data-go="${key}">${esc(SECTIONS[key].label)}${n ? ` <span class="count">${n}</span>` : ' <span aria-hidden="true">›</span>'}</button>`;
  }).join("");
  document.querySelectorAll("#tabbar [data-go]").forEach((b) => b.classList.toggle("active", b.getAttribute("data-go") === current));
  const setCount = (el, n) => {
    el.hidden = !n;
    el.textContent = n > 99 ? "99+" : String(n);
  };
  setCount($("#tabReq"), counts.newRequests);
  setCount($("#tabMsg"), counts.unreadMessages);
  setCount($("#bellCount"), counts.newRequests + counts.unreadMessages + counts.portalPending);
}

function openSheet(id) {
  closeSheets();
  $("#sheetBackdrop").hidden = false;
  $(id).hidden = false;
  const first = $(id).querySelector("button");
  if (first) first.focus();
}

function closeSheets() {
  $("#sheetBackdrop").hidden = true;
  $("#addSheet").hidden = true;
  $("#moreSheet").hidden = true;
}

const content = () => $("#content");
function loading() {
  content().innerHTML = '<p class="muted">Loading…</p>';
  content().onclick = null;
  content().onchange = null;
}

function showError(err) {
  content().innerHTML = `<div class="card"><p class="form-error">${esc(err.message)}</p><button class="btn btn-ghost btn-sm" type="button" data-go="${current}">Try again</button></div>`;
}

function go(key, opts) {
  closeSheets();
  stopMusicPreview();
  current = key;
  try {
    history.replaceState(null, "", "#" + key);
  } catch {
    // ignore
  }
  $("#pageTitle").textContent = SECTIONS[key].label;
  renderNav();
  showSection(key, opts || {});
  window.scrollTo(0, 0);
}

async function refreshCounts() {
  try {
    const c = await api("/api/admin?table=summary");
    counts.newRequests = c.newRequests;
    counts.unreadMessages = c.unreadMessages;
    counts.portalPending = c.portalPending || 0;
    renderNav();
  } catch {
    // shown elsewhere
  }
}

async function showSection(key, opts) {
  const cfg = SECTIONS[key];
  loading();
  try {
    if (key === "dashboard") return await showDashboard();
    if (key === "study") return await showStudy({ api, content, toast, refreshCounts });
    if (key === "music") return await showMusic({ api, content, toast, uploadFile });
    if (key === "legal") return await showLegal({ api, content, toast });
    if (key === "students") return await showPortalStudents({ api, content, toast, refreshCounts, go });
    if (key === "video_courses") return await showPortalCourses({ api, content, toast });
    if (cfg.inbox) return await showInbox(key);
    if (cfg.single) return showForm(key, await api("/api/admin?table=" + key), true);
    if (key === "hackathons") {
      const prof = await api("/api/admin?table=profile").catch(() => ({}));
      hackOn = !(prof && prof.hackathons_enabled === false);
    }
    rows = await api("/api/admin?table=" + key);
    if (opts.add) return key === "gallery" ? showList(key) : showForm(key, Object.assign({}, cfg.empty), false);
    return showList(key);
  } catch (err) {
    if (err.status !== 401 && err.status !== 403) showError(err);
  }
}

const DEVICE = { phone: "📱 Phone", computer: "💻 Computer", tablet: "📲 Tablet", unknown: "Unknown" };
function secs(n) {
  n = Math.round(Number(n) || 0);
  if (n < 60) return n + " sec";
  return Math.floor(n / 60) + " min" + (n % 60 ? " " + (n % 60) + " sec" : "");
}

function bars(list, total, label) {
  if (!list || !list.length) return '<p class="muted" style="margin:0">Nothing yet.</p>';
  const max = Math.max.apply(null, list.map((x) => x.n)) || 1;
  return (
    '<ul class="act-bars">' +
    list
      .map((x) => {
        const name = label ? label(x.name) : x.name;
        return `<li><span class="act-name">${esc(name)}</span><span class="act-track"><span style="width:${Math.round((x.n / max) * 100)}%"></span></span><b>${total ? Math.round((x.n / total) * 100) + "%" : x.n}</b></li>`;
      })
      .join("") +
    "</ul>"
  );
}

function activityCard(a) {
  if (!a) {
    return '<section class="card"><h2 class="h2">Visitor activity</h2><p class="form-error" style="margin:0">Activity is not set up yet. Run supabase/update-5.sql.</p></section>';
  }
  const recent = (a.recent || [])
    .map((r) => {
      const place = [r.city, r.country].filter(Boolean).join(", ");
      const top = [DEVICE[r.device] || r.device || "", place, r.source ? "from " + r.source : "", r.seconds ? secs(r.seconds) : ""]
        .filter(Boolean)
        .join(" · ");
      return (
        `<li><div class="act-head"><b>${esc(top)}</b><span class="muted">${esc(timeAgo(r.created_at))}</span></div>` +
        (r.sections && r.sections.length ? `<p class="muted">Saw: ${esc(r.sections.join(", "))}</p>` : "") +
        (r.clicks && r.clicks.length ? `<p class="act-clicks">Clicked: ${esc(r.clicks.join(" → "))}</p>` : "") +
        "</li>"
      );
    })
    .join("");
  return (
    `<section class="card act"><div class="act-top"><h2 class="h2">Visitor activity</h2><span class="muted">Last 7 days · ${esc(a.visits)} visits · avg ${esc(secs(a.avg_seconds))}</span></div>` +
    '<div class="act-grid">' +
    `<div><h3>Phone or computer</h3>${bars(a.devices, a.visits, (n) => DEVICE[n] || n)}</div>` +
    `<div><h3>Came from</h3>${bars(a.sources, a.visits)}</div>` +
    `<div><h3>Places (approximate)</h3>${bars(a.places)}</div>` +
    `<div><h3>Sections they saw</h3>${bars(a.sections, a.visits)}</div>` +
    `<div class="act-wide"><h3>Most clicked</h3>${bars(a.clicks)}</div>` +
    "</div>" +
    `<h3>Recent visitors</h3>${recent ? `<ul class="act-recent">${recent}</ul>` : '<p class="muted" style="margin:0">No visits yet.</p>'}` +
    '<p class="muted act-note">Names, phone numbers and IP addresses are never saved. A visitor is only known by name if they send the Hire Me or Contact form.</p>' +
    "</section>"
  );
}

async function showDashboard() {
  const d = await api("/api/admin?table=summary&full=1");
  counts.newRequests = d.newRequests;
  counts.unreadMessages = d.unreadMessages;
  counts.portalPending = d.portalPending || 0;
  renderNav();
  const c = d.counts || {};
  const v = d.visitors;
  const session = getSession();
  const tile = (goTo, num, label, alert) =>
    `<button type="button" class="card tile${alert ? " alert" : ""}" data-go="${goTo}"><strong>${esc(num)}</strong>${esc(label)}</button>`;
  const lr = d.latestRequest;
  content().innerHTML =
    '<div class="stack">' +
    `<p class="muted" style="margin:0">Logged in as ${esc(session && session.email)}</p>` +
    '<div class="tiles">' +
    tile("website_requests", d.newRequests, d.newRequests === 1 ? "New website request" : "New website requests", d.newRequests > 0) +
    tile("messages", d.unreadMessages, d.unreadMessages === 1 ? "Unread message" : "Unread messages", d.unreadMessages > 0) +
    tile("courses", c.courses || 0, "Courses · " + (c.inProgress || 0) + " in progress") +
    tile("projects", c.projects || 0, "Projects · " + (c.onHome || 0) + " on Home") +
    "</div>" +
    '<section class="card"><h2 class="h2">Website visitors</h2>' +
    (v
      ? `<div class="visit-grid"><div><strong>${v.today_visitors}</strong><span>Visitors today</span></div><div><strong>${v.today_views}</strong><span>Page views today</span></div><div><strong>${v.week_visitors}</strong><span>Visitors, last 7 days</span></div><div><strong>${v.total_visitors}</strong><span>Visitors, all time</span></div></div>`
      : '<p class="form-error" style="margin:0">Visitor counting is not set up yet. Run supabase/update-1.sql.</p>') +
    "</section>" +
    activityCard(d.activity) +
    '<div class="grid-2">' +
    '<section class="card"><h2 class="h2">Still to do</h2>' +
    (d.todo && d.todo.length
      ? `<ul class="todo">${d.todo.map((t) => `<li><button type="button" data-go="${esc(t.go)}">${esc(t.text)}</button></li>`).join("")}</ul>`
      : '<p class="todo-done">✓ Everything is filled in.</p>') +
    "</section>" +
    '<div class="stack">' +
    '<section class="card"><h2 class="h2">Latest request</h2>' +
    (lr
      ? `<p style="margin:0"><b>${esc(lr.name)}${lr.business_name ? " · " + esc(lr.business_name) : ""}</b></p><p class="muted" style="margin:4px 0 8px">${esc([lr.website_type, lr.budget, timeAgo(lr.created_at)].filter(Boolean).join(" · "))}</p><a href="#website_requests" data-go="website_requests">Open Requests →</a>`
      : '<p class="muted" style="margin:0">No requests yet.</p>') +
    "</section>" +
    '<section class="card quick stack" style="gap:8px"><h2 class="h2" style="margin:0">Quick actions</h2>' +
    '<button type="button" data-go="profile">Edit profile</button>' +
    '<button type="button" data-go="courses">Update course progress</button>' +
    '<button type="button" data-go="gallery">Upload gallery photos</button>' +
    "</section></div></div></div>";
}

const moveBtns = (i) =>
  `<button type="button" class="icon-btn" data-move="${i}" data-dir="-1" aria-label="Move up"${i === 0 ? " disabled" : ""}>↑</button>` +
  `<button type="button" class="icon-btn" data-move="${i}" data-dir="1" aria-label="Move down"${i === rows.length - 1 ? " disabled" : ""}>↓</button>`;
const editDel = (i) =>
  `<button type="button" class="btn btn-ghost btn-sm grow" data-edit="${i}">Edit</button><button type="button" class="btn btn-danger btn-sm" data-del="${i}">Delete</button>`;
const hiddenTag = (r) => (r.published === false ? ' <span class="tag tag-grey">Hidden</span>' : "");
const bar = (p) => `<div class="bar-track"><div class="bar-fill" style="width:${Math.max(0, Math.min(100, +p || 0))}%"></div></div>`;

const CARDS = {
  skills: () =>
    '<section class="card" style="padding:4px 18px">' +
    rows
      .map(
        (r, i) =>
          `<div class="skill-row"><div class="grow"><div class="skill-head"><span>${esc(r.name)}${hiddenTag(r)}</span><span style="color:var(--main)">${r.level}%</span></div>${bar(r.level)}</div><div class="card-actions">${moveBtns(i)}${editDel(i)}</div></div>`
      )
      .join("") +
    "</section>",
  education: () =>
    '<div class="timeline">' +
    rows
      .map(
        (r, i) =>
          '<div class="card stack" style="gap:4px">' +
          (r.years ? `<span class="tag tag-purple">${esc(r.years)}</span>` : "") +
          `<b>${esc(r.title)}${r.detail ? ", " + esc(r.detail) : ""}</b>${hiddenTag(r)}` +
          (r.institution ? `<span>${esc(r.institution)}</span>` : "") +
          (r.note ? `<span class="muted">${esc(r.note)}</span>` : "") +
          `<div class="card-actions" style="margin-top:6px">${moveBtns(i)}${editDel(i)}</div></div>`
      )
      .join("") +
    "</div>",
  courses: () => {
    const f = listFilter.courses || "all";
    const types = { college: "College", online: "Online", youtube: "YouTube" };
    const done = rows.filter((r) => r.status === "completed").length;
    return (
      '<div class="pill-row">' +
      [
        ["all", "All " + rows.length],
        ["completed", "Completed " + done],
        ["in_progress", "In Progress " + (rows.length - done)]
      ]
        .map((p) => `<button type="button" class="pill${p[0] === f ? " on" : ""}" data-filter="${p[0]}">${p[1]}</button>`)
        .join("") +
      '</div><div class="grid-cards">' +
      rows
        .map((r, i) => {
          if (f !== "all" && r.status !== f) return "";
          const isDone = r.status === "completed";
          const pct = isDone ? 100 : r.progress;
          return (
            '<article class="card course-card">' +
            `<div class="row"><span class="tag tag-purple">${esc(types[r.source] || "Course")}</span><span class="tag ${isDone ? "tag-green" : "tag-orange"}">${isDone ? "Completed" : "In Progress"}</span></div>` +
            `<b>${esc(r.title)}</b>${hiddenTag(r)}` +
            `<span class="muted">${esc([r.provider, r.note].filter(Boolean).join(" · "))}</span>` +
            `<div class="progress-line">${bar(pct)}${pct}%</div>` +
            `<div class="small-lines"><span class="${r.youtube_url ? "ok" : "miss"}">${r.youtube_url ? "✓ YouTube link added" : "○ No YouTube link"}</span><span class="${r.certificate_url ? "ok" : "miss"}">${r.certificate_url ? "✓ Certificate added" : "○ No certificate yet"}</span></div>` +
            `<div class="card-actions">${moveBtns(i)}${editDel(i)}</div></article>`
          );
        })
        .join("") +
      "</div>"
    );
  },
  projects: () =>
    '<p class="muted" style="margin:0 0 12px">Home shows the first 2 projects with “Show on Home page” ticked.</p><div class="grid-cards">' +
    rows
      .map((r, i) => {
        const img = safeLink(r.image_url);
        return (
          `<article class="card proj-card"><div class="proj-thumb" style="background:${esc(/^#[0-9a-f]{6}$/i.test(r.color) ? r.color : "#ede9fe")}">` +
          (img ? `<img src="${esc(img)}" alt="">` : `<span aria-hidden="true">${esc(r.icon || "💻")}</span>`) +
          `</div><div class="proj-body"><b>${esc(r.title)}</b>` +
          `<div class="tags">${(r.tech || []).map((t) => `<span class="tag tag-purple">${esc(t)}</span>`).join("")}</div>` +
          `<div class="tags">${r.featured ? '<span class="tag tag-green">On Home</span>' : ""}${r.case_study_slug ? `<span class="tag tag-grey">Case study: ${esc(r.case_study_slug)}</span>` : ""}${hiddenTag(r)}</div>` +
          `<div class="card-actions">${moveBtns(i)}${editDel(i)}</div></div></article>`
        );
      })
      .join("") +
    "</div>",
  case_studies: () =>
    '<div class="grid-cards">' +
    rows
      .map((r, i) => {
        const item = (ok, text) => `<span class="${ok ? "ok" : "miss"}">${ok ? "✓ " : "○ "}${text}</span>`;
        return (
          `<article class="card stack" style="gap:8px"><div class="row" style="display:flex;justify-content:space-between;gap:8px"><b>${esc(r.title)}</b><span class="tag ${r.published ? "tag-green" : "tag-grey"}">${r.published ? "Published" : "Draft"}</span></div>` +
          `<span class="muted">case-study.html?slug=${esc(r.slug)}</span>` +
          `<div class="check-list">${item(r.problem, "The problem")}${item(r.features, "What I built")}${item(r.challenges, "Challenges")}${item(r.cover_url || r.before_url || r.after_url, "Screenshots")}${item(r.result, "Result")}</div>` +
          `<div class="card-actions">${editDel(i)}</div></article>`
        );
      })
      .join("") +
    "</div>",
  gallery: () =>
    '<label class="dropzone" id="dropzone"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="color:var(--main)"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><path d="M17 8l-5-5-5 5"></path><path d="M12 3v12"></path></svg>' +
    '<b>Drop photos here or choose files</b><span class="muted">JPG, PNG or WebP · max 5 MB · big photos are made 1600px</span>' +
    '<input type="file" id="galleryFiles" multiple accept="image/jpeg,image/png,image/webp" aria-label="Choose photos"></label>' +
    '<p class="muted" id="galleryStatus" role="status" style="margin:10px 0"></p>' +
    (rows.length
      ? '<div class="photo-grid">' +
      rows
        .map(
          (r, i) =>
            `<article class="card photo"><img src="${esc(safeLink(r.image_url))}" alt="${esc(r.caption || "Gallery photo")}" loading="lazy"><div class="proj-body"><span>${esc(r.caption || "No caption")}${hiddenTag(r)}</span><div class="card-actions">${moveBtns(i)}${editDel(i)}</div></div></article>`
        )
        .join("") +
      "</div>"
      : '<div class="photo-grid"><div class="photo-empty">Empty</div><div class="photo-empty">Empty</div><div class="photo-empty">Empty</div><div class="photo-empty">Empty</div></div>'),
  hackathons: () =>
    '<div class="grid-cards">' +
    rows
      .map((r, i) => {
        const cover = safeLink((r.photos || [])[0]);
        return (
          `<article class="card proj-card"><div class="proj-thumb" style="background:#ede9fe">` +
          (cover ? `<img src="${esc(cover)}" alt="">` : '<span aria-hidden="true">🏆</span>') +
          `</div><div class="proj-body"><b>${esc(r.name)}</b>` +
          `<span class="muted">${esc(r.topic || "")}${r.event_date ? " · " + esc(r.event_date) : ""}${r.place ? " · " + esc(r.place) : ""}</span>` +
          `<div class="tags"><span class="tag tag-purple">${esc(HACK_RESULT_NAME[r.result] || "⭐ Participant")}</span>${(r.photos || []).length ? `<span class="tag tag-grey">📷 ${(r.photos || []).length}</span>` : ""}${hiddenTag(r)}</div>` +
          `<div class="card-actions">${moveBtns(i)}${editDel(i)}</div></div></article>`
        );
      })
      .join("") +
    "</div>"
};

function bindGalleryUpload() {
  const zone = $("#dropzone");
  const input = $("#galleryFiles");
  const status = $("#galleryStatus");
  async function handle(files) {
    files = Array.prototype.slice.call(files || []);
    if (!files.length) return;
    let nextSort = (rows.length ? Math.max.apply(null, rows.map((r) => r.sort || 0)) : 0) + 1;
    let ok = 0;
    const failed = [];
    for (let i = 0; i < files.length; i++) {
      status.textContent = `Uploading ${i + 1} of ${files.length}…`;
      try {
        const url = await uploadFile(files[i], "portfolio-images");
        await api("/api/admin?table=gallery", "POST", { image_url: url, caption: "", published: true, sort: nextSort++ });
        ok++;
      } catch (err) {
        failed.push(files[i].name + ": " + err.message);
      }
    }
    toast(ok + " photo" + (ok === 1 ? "" : "s") + " added", !!failed.length && !ok);
    await showSection("gallery", {});
    if (failed.length) $("#galleryStatus").textContent = "Not added — " + failed.join(" | ");
  }
  input.addEventListener("change", () => handle(input.files));
  ["dragenter", "dragover"].forEach((ev) => zone.addEventListener(ev, (e) => { e.preventDefault(); zone.classList.add("drag"); }));
  ["dragleave", "drop"].forEach((ev) => zone.addEventListener(ev, () => zone.classList.remove("drag")));
  zone.addEventListener("drop", (e) => {
    e.preventDefault();
    handle(e.dataTransfer.files);
  });
}

function showList(key) {
  const cfg = SECTIONS[key];
  const head = key === "gallery" ? "" : `<div class="bar"><span class="muted">${rows.length} item${rows.length === 1 ? "" : "s"}</span><button type="button" class="btn" id="addBtn">+ ${esc(cfg.addLabel)}</button></div>`;
  const body = !rows.length && key !== "gallery" ? `<div class="card empty">Nothing here yet. Press “+ ${esc(cfg.addLabel)}”.</div>` : CARDS[key]();
  // Hackathons: one switch to show / hide the whole section on Home
  const hackSwitch =
    key === "hackathons"
      ? `<div class="card study-switch-row" style="margin-bottom:12px"><div><b>Show Hackathons on my site</b><p class="muted" style="margin:4px 0 0">${
          hackOn ? "ON — the section shows on the home page." : "OFF — the section is hidden on the home page."
        }</p></div><label class="toggle"><input type="checkbox" id="hackOn"${hackOn ? " checked" : ""}><span aria-hidden="true"></span><span class="sr-only">Show Hackathons on my site</span></label></div>`
      : "";
  content().innerHTML = hackSwitch + head + body;
  if ($("#hackOn")) {
    $("#hackOn").onchange = async (e) => {
      try {
        await api("/api/admin?table=profile", "PATCH", { hackathons_enabled: e.target.checked });
        hackOn = e.target.checked;
        toast(hackOn ? "Hackathons are ON" : "Hackathons are hidden");
        showList(key);
      } catch (err) {
        e.target.checked = !e.target.checked;
        toast(/hackathons_enabled/i.test(err.message) ? "Run database/migrations/012_hackathons.sql in Supabase first." : err.message, true);
      }
    };
  }

  if ($("#addBtn")) $("#addBtn").onclick = () => showForm(key, Object.assign({}, cfg.empty), false);
  if (key === "gallery") bindGalleryUpload();

  content().onclick = async (e) => {
    const ed = e.target.closest("[data-edit]");
    const del = e.target.closest("[data-del]");
    const mv = e.target.closest("[data-move]");
    const fl = e.target.closest("[data-filter]");
    if (fl) {
      listFilter[key] = fl.dataset.filter;
      return showList(key);
    }
    if (ed) return showForm(key, Object.assign({}, rows[+ed.dataset.edit]), false);
    if (del) {
      const r = rows[+del.dataset.del];
      if (!confirm("Delete “" + (r[cfg.title] || "this item") + "”?")) return;
      try {
        await api("/api/admin?table=" + key + "&id=" + r.id, "DELETE");
        toast("Deleted");
        showSection(key, {});
      } catch (err) {
        toast(err.message, true);
      }
    }
    if (mv) {
      const i = +mv.dataset.move;
      const j = i + Number(mv.dataset.dir);
      if (j < 0 || j >= rows.length) return;
      const list = rows.slice();
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
      try {
        for (let n = 0; n < list.length; n++) {
          if (list[n].sort !== n + 1) await api("/api/admin?table=" + key + "&id=" + list[n].id, "PATCH", { sort: n + 1 });
        }
        showSection(key, {});
      } catch (err) {
        toast(err.message, true);
      }
    }
  };
}

function photoThumb(id, u, n) {
  return `<span class="photo-thumb"><img src="${esc(u)}" alt="">${n === 0 ? '<b class="photo-cover">Cover</b>' : ""}<button type="button" class="photo-x" data-photo-del="${id}" data-n="${n}" aria-label="Remove photo">✕</button></span>`;
}

function fieldHtml(f, v) {
  const id = "f_" + f.k;
  const help = f.help ? `<small>${esc(f.help)}</small>` : "";
  const label = esc(f.label) + (f.req ? " *" : "");
  const wide = f.wide || f.type === "textarea" ? " wide" : "";
  const group = f.group ? `<h3 class="wide" style="margin:10px 0 0;font-size:16px">${esc(f.group)}</h3>` : "";
  if (f.type === "check") {
    return `${group}<label class="check${wide}"><input type="checkbox" id="${id}"${v ? " checked" : ""}> ${label}</label>`;
  }
  let input;
  if (f.type === "textarea") input = `<textarea id="${id}" rows="${f.rows || 4}">${esc(v)}</textarea>`;
  else if (f.type === "number") input = `<input type="number" id="${id}" min="0" max="${f.max || 100}" value="${esc(v == null ? 0 : v)}">`;
  else if (f.type === "select") input = `<select id="${id}">${f.options.map((o) => `<option value="${esc(o[0])}"${o[0] === v ? " selected" : ""}>${esc(o[1])}</option>`).join("")}</select>`;
  else if (f.type === "tags") input = `<input type="text" id="${id}" value="${esc(Array.isArray(v) ? v.join(", ") : v || "")}">`;
  else if (f.type === "date") input = `<input type="date" id="${id}" value="${esc(v ? String(v).slice(0, 10) : "")}">`;
  else if (f.type === "photos") {
    const list = (Array.isArray(v) ? v : []).map(safeLink).filter(Boolean);
    input =
      `<span class="photos-box" data-photos="${id}"><input type="hidden" id="${id}" value="${esc(JSON.stringify(list))}">` +
      `<span class="photos-list">${list.map((u, n) => photoThumb(id, u, n)).join("")}</span>` +
      `<label class="photos-add"${list.length >= 8 ? " hidden" : ""}>+ Photos<input type="file" multiple accept="image/jpeg,image/png,image/webp" data-photos-for="${id}" data-bucket="${f.bucket}"></label>` +
      `<span class="muted" data-status="${id}"></span></span>`;
  } else if (f.type === "color") input = `<input type="color" class="color" id="${id}" value="${esc(/^#[0-9a-f]{6}$/i.test(v) ? v : "#ede9fe")}">`;
  else if (f.type === "file") {
    const link = safeLink(v);
    const preview = link ? (/\.pdf($|\?)/i.test(link) ? `<a href="${esc(link)}" target="_blank" rel="noopener">PDF ↗</a>` : `<span class="file-preview"><img src="${esc(link)}" alt=""></span>`) : "";
    input =
      `<span class="file-box" data-file="${f.k}"><input type="hidden" id="${id}" value="${esc(link)}">${preview}` +
      `<input type="file" accept="${f.pdf ? "application/pdf" : f.bucket === "certificates" ? "image/jpeg,image/png,image/webp,application/pdf" : "image/jpeg,image/png,image/webp"}" data-bucket="${f.bucket}" data-for="${id}">` +
      (link ? `<button type="button" class="btn btn-ghost btn-sm" data-clear="${id}">Remove</button>` : "") +
      `<span class="muted" data-status="${id}"></span></span>`;
  } else {
    input = `<input type="text" id="${id}" value="${esc(v)}">`;
  }
  return `${group}<label class="${wide.trim()}">${label}${input}${help}</label>`;
}

function showForm(key, row, single) {
  const cfg = SECTIONS[key];
  let uploading = 0;
  content().onclick = null;
  content().innerHTML =
    `<form class="card form" id="editForm" novalidate>${single ? "" : `<h2 style="margin:0;font-size:18px">${row.id ? "Edit" : esc(cfg.addLabel)}</h2>`}` +
    `<div class="form-grid">${cfg.fields.map((f) => fieldHtml(f, row[f.k])).join("")}</div>` +
    '<p class="form-error" id="formError" role="alert"></p>' +
    `<div class="form-actions">${single ? "" : '<button type="button" class="btn btn-ghost" id="cancelBtn">Cancel</button>'}<button type="submit" class="btn" id="saveBtn">Save</button></div></form>`;

  const form = $("#editForm");
  if ($("#cancelBtn")) $("#cancelBtn").onclick = () => showSection(key, {});

  const redrawPhotos = (id) => {
    const hidden = $("#" + id);
    const list = JSON.parse(hidden.value || "[]");
    const box = hidden.closest(".photos-box");
    box.querySelector(".photos-list").innerHTML = list.map((u, n) => photoThumb(id, u, n)).join("");
    box.querySelector(".photos-add").hidden = list.length >= 8;
  };

  form.addEventListener("change", async (e) => {
    const input = e.target;
    // several photos at once (Hackathons)
    if (input.dataset && input.dataset.photosFor && input.files && input.files.length) {
      const id = input.dataset.photosFor;
      const hidden = $("#" + id);
      const status = $(`[data-status="${id}"]`);
      const files = Array.from(input.files);
      uploading++;
      $("#saveBtn").disabled = true;
      let done = 0;
      for (const file of files) {
        const list = JSON.parse(hidden.value || "[]");
        if (list.length >= 8) {
          $("#formError").textContent = "Only 8 photos — remove one to add another.";
          break;
        }
        status.textContent = `Uploading ${done + 1} of ${files.length}…`;
        try {
          const u = await uploadFile(file, input.dataset.bucket);
          list.push(u);
          hidden.value = JSON.stringify(list);
          redrawPhotos(id);
          done++;
        } catch (err) {
          $("#formError").textContent = file.name + ": " + err.message;
        }
      }
      status.textContent = done ? `Uploaded ${done} ✓` : "";
      input.value = "";
      uploading--;
      if (!uploading) $("#saveBtn").disabled = false;
      return;
    }
    if (input.type !== "file" || !input.files || !input.files[0]) return;
    const target = $("#" + input.dataset.for);
    const status = $(`[data-status="${input.dataset.for}"]`);
    uploading++;
    $("#saveBtn").disabled = true;
    status.textContent = "Uploading…";
    try {
      const uploadedUrl = await uploadFile(input.files[0], input.dataset.bucket);
      target.value = uploadedUrl;
      const box = input.closest(".file-box");
      if (box) {
        const prev = box.querySelector(".file-preview, img, a");
        if (prev) prev.remove();
        const node = /\.pdf($|\?)/i.test(uploadedUrl)
          ? `<a href="${esc(uploadedUrl)}" target="_blank" rel="noopener">PDF ↗</a>`
          : `<span class="file-preview"><img src="${esc(uploadedUrl)}" alt=""></span>`;
        target.insertAdjacentHTML("afterend", node);
      }
      status.textContent = "Uploaded ✓";
    } catch (err) {
      status.textContent = "";
      $("#formError").textContent = err.message;
      input.value = "";
    }
    uploading--;
    if (!uploading) $("#saveBtn").disabled = false;
  });

  form.addEventListener("click", (e) => {
    const px = e.target.closest("[data-photo-del]");
    if (px) {
      const hidden = $("#" + px.dataset.photoDel);
      const list = JSON.parse(hidden.value || "[]");
      list.splice(Number(px.dataset.n), 1);
      hidden.value = JSON.stringify(list);
      redrawPhotos(px.dataset.photoDel);
      return;
    }
    const c = e.target.closest("[data-clear]");
    if (!c) return;
    $("#" + c.dataset.clear).value = "";
    const box = c.closest(".file-box");
    const img = box.querySelector(".file-preview, img, a");
    if (img) img.remove();
    c.remove();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const body = {};
    for (const f of cfg.fields) {
      const el = $("#f_" + f.k);
      const v =
        f.type === "check"
          ? el.checked
          : f.type === "number"
            ? Number(el.value)
            : f.type === "tags"
              ? el.value.split(",").map((s) => s.trim()).filter(Boolean)
              : f.type === "photos"
                ? JSON.parse(el.value || "[]")
                : el.value.trim();
      if (f.req && (v === "" || (Array.isArray(v) && !v.length))) {
        $("#formError").textContent = `“${f.label}” is required.`;
        if (el.focus) el.focus();
        return;
      }
      body[f.k] = v;
    }
    if (!single && !row.id) body.sort = (rows.length ? Math.max.apply(null, rows.map((r) => r.sort || 0)) : 0) + 1;
    $("#saveBtn").disabled = true;
    $("#formError").textContent = "";
    try {
      if (single) await api("/api/admin?table=" + key, "PATCH", body);
      else if (row.id) await api("/api/admin?table=" + key + "&id=" + row.id, "PATCH", body);
      else await api("/api/admin?table=" + key, "POST", body);
      toast("Saved ✓");
      if (!single) showSection(key, {});
      else $("#saveBtn").disabled = false;
    } catch (err) {
      $("#formError").textContent = err.message;
      $("#saveBtn").disabled = false;
    }
  });
}

const STATUS = [
  ["new", "New"],
  ["contacted", "Contacted"],
  ["done", "Done"],
  ["rejected", "Rejected"]
];

async function showInbox(key) {
  let data = await api("/api/admin?table=" + key);
  let html = "";
  if (key === "website_requests") {
    const f = listFilter.website_requests || "new";
    const n = (s) => data.filter((r) => r.status === s).length;
    html +=
      '<div class="pill-row">' +
      STATUS.concat([["all", "All"]])
        .map((s) => {
          const c = s[0] === "all" ? data.length : n(s[0]);
          return `<button type="button" class="pill${s[0] === f ? " on" : ""}" data-filter="${s[0]}">${s[1]}${c ? " " + c : ""}</button>`;
        })
        .join("") +
      "</div>";
    data = data.filter((r) => f === "all" || r.status === f);
  }
  if (!data.length) {
    html += `<div class="card empty">${key === "messages" ? "No messages yet." : "No requests here."}</div>`;
  } else {
    html +=
      '<ul class="list">' +
      data
        .map((r) => {
          const when = timeAgo(r.created_at);
          if (key === "messages") {
            return (
              `<li class="card inbox-item${r.is_read ? "" : " new"}">` +
              `<div class="bar" style="margin:0"><b>${esc(r.subject)}</b><span class="tag ${r.is_read ? "tag-grey" : "tag-purple"}">${r.is_read ? "Read" : "Unread"}</span></div>` +
              `<p class="muted">${esc(r.name)} · ${esc(r.email)} · ${esc(when)}</p><p class="pre">${esc(r.message)}</p>` +
              `<div class="card-actions"><a class="btn btn-sm" href="mailto:${esc(r.email)}?subject=${encodeURIComponent("Re: " + r.subject)}">Reply by email</a>` +
              `<button type="button" class="btn btn-ghost btn-sm" data-read="${r.id}" data-val="${!r.is_read}">${r.is_read ? "Mark unread" : "Mark read"}</button>` +
              `<button type="button" class="btn btn-danger btn-sm" data-remove="${r.id}">Delete</button></div></li>`
            );
          }
          const digits = String(r.phone).replace(/\D/g, "");
          const wa = digits.length === 10 ? "977" + digits : digits;
          return (
            `<li class="card inbox-item${r.status === "new" ? " new" : ""}">` +
            `<div class="bar" style="margin:0"><div><b>${esc(r.name)}</b>${r.business_name ? `<br><span class="muted">${esc(r.business_name)}</span>` : ""}</div><span class="muted">${esc(when)}</span></div>` +
            `<div class="info-grid"><div><span>Website type</span><b>${esc(r.website_type)}</b></div><div><span>Budget</span><b>${esc(r.budget || "—")}</b></div><div><span>Needed</span><b>${esc(r.deadline || "—")}</b></div><div><span>Domain</span><b>${esc(r.has_domain || "—")}</b></div></div>` +
            (r.features && r.features.length ? `<div class="tags">${r.features.map((x) => `<span class="tag tag-purple">${esc(x)}</span>`).join("")}</div>` : "") +
            `<p class="pre">${esc(r.details)}</p>` +
            `<div class="bar" style="margin:0"><span class="card-actions"><a class="btn btn-sm btn-wa" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">WhatsApp ${esc(r.phone)}</a>${r.email ? `<a class="btn btn-ghost btn-sm" href="mailto:${esc(r.email)}">Email</a>` : ""}</span>` +
            `<span class="card-actions"><select aria-label="Status" data-status-id="${r.id}" style="width:auto;min-height:38px">${STATUS.map((s) => `<option value="${s[0]}"${s[0] === r.status ? " selected" : ""}>${s[1]}</option>`).join("")}</select><button type="button" class="btn btn-danger btn-sm" data-remove="${r.id}">Delete</button></span></div></li>`
          );
        })
        .join("") +
      "</ul>";
  }
  content().innerHTML = html;

  content().onclick = async (e) => {
    const fl = e.target.closest("[data-filter]");
    const rd = e.target.closest("[data-read]");
    const rm = e.target.closest("[data-remove]");
    try {
      if (fl) {
        listFilter[key] = fl.dataset.filter;
        return showSection(key, {});
      }
      if (rd) {
        await api("/api/admin?table=messages&id=" + rd.dataset.read, "PATCH", { is_read: rd.dataset.val === "true" });
      } else if (rm) {
        if (!confirm("Delete this?")) return;
        await api("/api/admin?table=" + key + "&id=" + rm.dataset.remove, "DELETE");
      } else {
        return;
      }
      await refreshCounts();
      showSection(key, {});
    } catch (err) {
      toast(err.message, true);
    }
  };

  content().onchange = async (e) => {
    const sel = e.target.closest("[data-status-id]");
    if (!sel) return;
    try {
      await api("/api/admin?table=website_requests&id=" + sel.dataset.statusId, "PATCH", { status: sel.value });
      toast("Status saved");
      await refreshCounts();
      showSection(key, {});
    } catch (err) {
      toast(err.message, true);
    }
  };
}

function showLogin(message) {
  $("#appView").hidden = true;
  $("#loginView").hidden = false;
  ["#codeForm", "#forgotForm", "#resetCodeForm", "#resetForm"].forEach((sel) => ($(sel).hidden = true));
  $("#loginForm").hidden = false;
  $("#loginError").textContent = message || "";
  clearInterval(pollTimer);
}

function showApp() {
  $("#loginView").hidden = true;
  $("#appView").hidden = false;
  // show who is logged in, next to the Log out buttons (left menu + mobile "More")
  const who = (getSession() && getSession().email) || "";
  document.querySelectorAll("[data-admin-email]").forEach((el) => {
    el.textContent = who;
    el.title = who;
  });
  document.querySelectorAll("[data-admin-initial]").forEach((el) => {
    el.textContent = (who.trim()[0] || "A").toUpperCase();
  });
  const start = (location.hash || "").slice(1);
  go(SECTIONS[start] ? start : "dashboard");
  if (current !== "dashboard") refreshCounts();
  clearInterval(pollTimer);
  pollTimer = setInterval(refreshCounts, 60000);
}

async function logout(message) {
  await logoutAdmin();
  closeSheets();
  showLogin(message);
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-go]");
  if (b) {
    e.preventDefault();
    go(b.getAttribute("data-go"), b.hasAttribute("data-add") ? { add: true } : {});
  }
});

$("#addGrid").innerHTML = ["courses", "projects", "gallery", "skills", "education", "case_studies"]
  .map((k) => `<button type="button" data-go="${k}" data-add>${esc(SECTIONS[k].addLabel)}</button>`)
  .join("");
$("#plusBtn").onclick = () => openSheet("#addSheet");
$("#moreBtn").onclick = () => openSheet("#moreSheet");
$("#sheetBackdrop").onclick = closeSheets;
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeSheets();
});

// ---------- eye buttons: show / hide a password while typing ----------
function setEye(btn, input, show) {
  input.type = show ? "text" : "password";
  btn.setAttribute("aria-pressed", String(show));
  btn.setAttribute("aria-label", show ? "Hide password" : "Show password");
  btn.title = show ? "Hide password" : "Show password";
}
$("#pwToggle").onclick = () => {
  const input = $("#loginPassword");
  setEye($("#pwToggle"), input, input.type === "password");
  input.focus();
};
document.querySelectorAll("[data-eye]").forEach((btn) => {
  btn.onclick = () => {
    const input = document.getElementById(btn.dataset.eye);
    setEye(btn, input, input.type === "password");
    input.focus();
  };
});

// ---------- which login card is showing ----------
const LOGIN_CARDS = { password: "#loginForm", code: "#codeForm", forgot: "#forgotForm", resetCode: "#resetCodeForm", reset: "#resetForm" };
let resendTimer;

function showStep(step) {
  Object.entries(LOGIN_CARDS).forEach(([k, sel]) => ($(sel).hidden = k !== step));
  clearInterval(resendTimer);
  setTimeout(() => {
    if (step === "code") loginOtp.focus();
    if (step === "resetCode") resetOtp.focus();
    if (step === "reset") $("#newPassword").focus();
    if (step === "forgot") $("#forgotEmail").focus();
  }, 50);
}

function startResendWait(btn, seconds) {
  let left = seconds;
  clearInterval(resendTimer);
  btn.disabled = true;
  btn.textContent = `Send again (${left})`;
  resendTimer = setInterval(() => {
    left--;
    if (left <= 0) {
      clearInterval(resendTimer);
      btn.disabled = false;
      btn.textContent = "Send again";
    } else {
      btn.textContent = `Send again (${left})`;
    }
  }, 1000);
}

// ---------- 6 code boxes (used by "Check your email" and "New password") ----------
// typing a digit → next box; Backspace on an empty box → back; paste → fills all 6
function makeOtp(group, onComplete) {
  const boxes = () => Array.from(group.querySelectorAll(".otp-box"));
  const value = () => boxes().map((b) => b.value).join("");
  const mark = () => boxes().forEach((b) => b.classList.toggle("filled", Boolean(b.value)));
  function fill(from, digits) {
    const all = boxes();
    let i = from;
    for (const d of digits) {
      if (i >= all.length) break;
      all[i].value = d;
      i++;
    }
    mark();
    all[Math.min(i, all.length - 1)].focus();
    if (value().length === 6 && onComplete) onComplete();
  }
  group.addEventListener("input", (e) => {
    const box = e.target.closest(".otp-box");
    if (!box) return;
    const digits = box.value.replace(/\D/g, "");
    box.value = "";
    if (digits) fill(Number(box.dataset.otp), digits);
    else mark();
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
      mark();
    } else if (e.key === "ArrowLeft" && i > 0) {
      all[i - 1].focus();
    } else if (e.key === "ArrowRight" && i < all.length - 1) {
      all[i + 1].focus();
    }
  });
  group.addEventListener("paste", (e) => {
    const box = e.target.closest(".otp-box");
    const text = (e.clipboardData || window.clipboardData).getData("text") || "";
    const digits = text.replace(/\D/g, "");
    if (!box || !digits) return;
    e.preventDefault();
    fill(digits.length >= 6 ? 0 : Number(box.dataset.otp), digits.slice(0, 6));
  });
  group.addEventListener("focusin", (e) => {
    if (e.target.classList.contains("otp-box")) e.target.select();
  });
  return {
    value,
    clear() {
      boxes().forEach((b) => (b.value = ""));
      mark();
    },
    focus() {
      boxes()[0].focus();
    }
  };
}

// ---------- log in: step 1 (password) → step 2 (6-digit email code) ----------
let loginTicket = "";
const loginOtp = makeOtp($("#loginOtp"), () => $("#codeForm").requestSubmit());

$("#loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("#loginBtn");
  btn.disabled = true;
  btn.textContent = "Checking…";
  $("#loginError").textContent = "";
  try {
    const r = await loginAdmin($("#loginEmail").value, $("#loginPassword").value);
    loginTicket = r.ticket;
    $("#loginPassword").value = "";
    setEye($("#pwToggle"), $("#loginPassword"), false); // hide the password again for the next login
    $("#codeSentTo").textContent = r.sentTo || "your email";
    loginOtp.clear();
    $("#codeError").textContent = "";
    showStep("code");
    startResendWait($("#codeResend"), 60);
  } catch (err) {
    $("#loginError").textContent = err.message;
  }
  btn.disabled = false;
  btn.textContent = "Log in";
});

$("#codeForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const code = loginOtp.value();
  if (code.length < 6) {
    $("#codeError").textContent = "Type the 6-digit code from your email.";
    return;
  }
  const btn = $("#codeBtn");
  btn.disabled = true;
  btn.textContent = "Checking…";
  $("#codeError").textContent = "";
  try {
    await verifyAdminCode(loginTicket, code);
    loginTicket = "";
    showStep("password");
    showApp();
  } catch (err) {
    $("#codeError").textContent = err.message;
    if (err.status === 401 && /log in again/i.test(err.message)) {
      showStep("password");
    } else {
      // wrong code: empty the boxes and start again from the first one
      loginOtp.clear();
      loginOtp.focus();
    }
  }
  btn.disabled = false;
  btn.textContent = "Verify & open Admin";
});

$("#codeResend").onclick = async () => {
  $("#codeError").textContent = "";
  try {
    await resendAdminCode(loginTicket);
    startResendWait($("#codeResend"), 60);
    toast("A new code was sent");
  } catch (err) {
    $("#codeError").textContent = err.message;
  }
};

$("#codeBack").onclick = () => {
  loginTicket = "";
  showStep("password");
};

// ---------- forgot password: email → 6-digit code → new password + confirm ----------
let resetTicket = "";
const resetOtp = makeOtp($("#resetOtp"), () => $("#resetCodeForm").requestSubmit());

const RULES = {
  len: (p) => p.length >= 8,
  upper: (p) => /[A-Z]/.test(p),
  lower: (p) => /[a-z]/.test(p),
  num: (p) => /[0-9]/.test(p),
  sym: (p) => /[^A-Za-z0-9]/.test(p)
};

// tick each rule green while typing; "Save" works only when all are done and both passwords match
function checkReset() {
  const p = $("#newPassword").value;
  const p2 = $("#newPassword2").value;
  let ok = true;
  document.querySelectorAll("#pwRules [data-rule]").forEach((li) => {
    const done = RULES[li.dataset.rule](p);
    li.classList.toggle("ok", done);
    ok = ok && done;
  });
  const match = p2.length > 0 && p === p2;
  const m = $("#pwMatch");
  m.textContent = p2 ? (match ? "✓ Both passwords match" : "Passwords do not match yet") : "";
  m.className = "pw-match" + (p2 ? (match ? " ok" : " no") : "");
  $("#resetBtn").disabled = !(ok && match && Boolean(resetTicket));
}
["#newPassword", "#newPassword2"].forEach((id) => $(id).addEventListener("input", checkReset));

$("#forgotLink").onclick = () => {
  $("#forgotEmail").value = $("#loginEmail").value;
  $("#forgotError").textContent = "";
  showStep("forgot");
};
document.querySelectorAll("[data-back-login]").forEach((b) => {
  b.onclick = () => {
    resetTicket = "";
    showStep("password");
  };
});

$("#forgotForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = $("#forgotBtn");
  btn.disabled = true;
  btn.textContent = "Sending…";
  $("#forgotError").textContent = "";
  try {
    const r = await forgotPassword($("#forgotEmail").value);
    resetTicket = r.ticket;
    $("#resetSentTo").textContent = r.sentTo || "your email";
    resetOtp.clear();
    $("#resetCodeError").textContent = "";
    showStep("resetCode");
    startResendWait($("#resetResend"), 60);
  } catch (err) {
    $("#forgotError").textContent = err.message;
  }
  btn.disabled = false;
  btn.textContent = "Send code";
});

// step 2: check the code first; only a right code opens the New password page
$("#resetCodeForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const code = resetOtp.value();
  if (code.length < 6) {
    $("#resetCodeError").textContent = "Type the 6-digit code from your email.";
    return;
  }
  const btn = $("#resetCodeBtn");
  btn.disabled = true;
  btn.textContent = "Checking…";
  $("#resetCodeError").textContent = "";
  try {
    const r = await verifyResetCode(resetTicket, code);
    resetTicket = r.ticket;
    $("#newPassword").value = "";
    $("#newPassword2").value = "";
    $("#resetError").textContent = "";
    checkReset();
    showStep("reset");
  } catch (err) {
    $("#resetCodeError").textContent = err.message;
    if (err.status === 401 && /log in again/i.test(err.message)) showStep("forgot");
    else {
      resetOtp.clear();
      resetOtp.focus();
    }
  }
  btn.disabled = false;
  btn.textContent = "Verify code";
});

// step 3: new password + confirm → saved, Admin opens
$("#resetForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  checkReset();
  if ($("#resetBtn").disabled) return;
  const btn = $("#resetBtn");
  btn.disabled = true;
  btn.textContent = "Saving…";
  $("#resetError").textContent = "";
  try {
    await resetPassword(resetTicket, $("#newPassword").value);
    resetTicket = "";
    $("#newPassword").value = "";
    $("#newPassword2").value = "";
    showStep("password");
    showApp();
    toast("New password saved ✓");
  } catch (err) {
    $("#resetError").textContent = err.message;
    if (err.status === 401) {
      resetTicket = "";
      showStep("forgot");
      $("#forgotError").textContent = err.message;
    }
    btn.textContent = "Save new password";
    checkReset();
    return;
  }
  btn.textContent = "Save new password";
});

$("#resetResend").onclick = async () => {
  $("#resetCodeError").textContent = "";
  try {
    await resendResetCode(resetTicket);
    startResendWait($("#resetResend"), 60);
    toast("A new code was sent");
  } catch (err) {
    $("#resetCodeError").textContent = err.message;
  }
};

$("#logoutBtn").onclick = () => logout("");
$("#logoutBtn2").onclick = () => logout("");
$("#bellBtn").onclick = () =>
  go(counts.portalPending ? "students" : counts.newRequests || !counts.unreadMessages ? "website_requests" : "messages");

function startWithSavedSession() {
  const existingSession = loadSession();
  if (!existingSession) {
    showLogin();
  } else {
    api("/api/auth?action=me", "POST", {})
      .then(showApp)
      .catch((err) => {
        if (err.status !== 401 && err.status !== 403) showLogin(err.message);
      });
  }
}

// back from "Sign in with Google"? (/admin.html#access_token=… or #error=…)
const backFromGoogle = /(^|[#&])(access_token|error)=/.test(location.hash);
if (backFromGoogle) {
  const hash = location.hash;
  try {
    history.replaceState(null, "", location.pathname); // never leave tokens in the address bar
  } catch {
    // ignore
  }
  adoptGoogleLogin(hash)
    .then((s) => (s ? showApp() : startWithSavedSession()))
    .catch((err) => showLogin(err.message || "Google sign-in failed."));
} else {
  startWithSavedSession();
}

