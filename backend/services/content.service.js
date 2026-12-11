// =========================================
// Content, Forms & Admin CRUD Service
// =========================================

const { db, storageRequest } = require("../config/supabase");
const { checkRateLimit } = require("../middleware/rate-limit");
const {
  ADMIN_TABLES,
  cleanAdminFields,
  uuid
} = require("../middleware/validation");
const { httpError, notifyTelegram } = require("../utils/helpers");

const ORDER = "order=sort.asc,created_at.asc";

async function getPublicContent() {
  const [profile, skills, education, courses, projects, caseStudies, gallery, study, learn, hackathons, hackOn, music, legal] = await Promise.all([
    db(
      "profile?select=name,roles,intro,about,photo_url,course_label,location,interest,languages,email,phone,whatsapp,github_url,linkedin_url,facebook_url,youtube_url,cv_url,tools,hobbies,other_skills,experience,practicals_count&published=is.true&id=eq.1"
    ),
    db(`skills?select=id,name,level&published=is.true&${ORDER}`),
    db(`education?select=id,title,detail,institution,note,years&published=is.true&${ORDER}`),
    db(`courses?select=id,title,provider,source,status,progress,note,certificate_url,youtube_url&published=is.true&${ORDER}`),
    db(`projects?select=id,title,description,category,icon,color,image_url,tech,link_url,link_label,featured,case_study_slug&published=is.true&${ORDER}`),
    db(`case_studies?select=slug,title,tag,lead,client,site_type,built_with,live_url,cover_url,problem,features,challenges,before_url,after_url,result&published=is.true&${ORDER}`),
    db(`gallery?select=id,image_url,caption&published=is.true&${ORDER}`),
    // Notes button on/off (empty until migration 007 is run → button stays hidden)
    db("study_settings?select=enabled&id=eq.1").catch(() => []),
    // Student portal button on/off (empty until migration 008 is run → button stays hidden)
    db("learn_settings?select=enabled&id=eq.1").catch(() => []),
    // Hackathons section (empty until migration 012 is run → section stays hidden)
    db(
      "hackathons?select=id,name,organizer,topic,problem,place,event_date,duration,team_name,team_size,role,project_name,what_built,tools,result,prize,photos,certificate_url,github_url,demo_url,slides_url,video_url&published=is.true&order=sort.asc,event_date.desc.nullslast,created_at.desc"
    ).catch(() => []),
    db("profile?select=hackathons_enabled&id=eq.1").catch(() => []),
    getMusic(),
    // footer links to Privacy / Terms / Refund / Content (empty before migration 015)
    db("site_pages?select=slug,title&in_footer=is.true&order=sort.asc").catch(() => [])
  ]);

  const published = new Set(caseStudies.map((c) => c.slug));
  for (const p of projects) {
    if (!published.has(p.case_study_slug)) p.case_study_slug = "";
  }

  return {
    profile: profile[0] || null,
    skills,
    education,
    courses,
    projects,
    caseStudies,
    gallery,
    studyEnabled: Boolean(study[0] && study[0].enabled),
    learnEnabled: Boolean(learn[0] && learn[0].enabled),
    hackathons: hackOn[0] && hackOn[0].hackathons_enabled === false ? [] : hackathons,
    music,
    legal
  };
}

// one legal page for /legal.html?p=privacy
const LEGAL_SLUGS = ["privacy", "terms", "refund", "content"];
async function getLegalPage(slugRaw) {
  const slug = String(slugRaw || "").toLowerCase();
  if (!LEGAL_SLUGS.includes(slug)) throw httpError(404, "Page not found.");
  const [rows, all, prof] = await Promise.all([
    db(`site_pages?select=slug,title,body,updated_at&slug=eq.${slug}&limit=1`).catch(() => []),
    db("site_pages?select=slug,title&order=sort.asc").catch(() => []),
    db("profile?select=name,email,whatsapp,location,support_email,support_hours&id=eq.1").catch(() =>
      db("profile?select=name,email,whatsapp,location&id=eq.1").catch(() => [])
    )
  ]);
  if (!rows[0]) throw httpError(404, "This page is not ready yet.");
  const p = prof[0] || {};
  return {
    page: rows[0],
    pages: all,
    contact: {
      name: p.name || "Kalam Kumar Chaudhary",
      email: p.support_email || p.email || "",
      whatsapp: String(p.whatsapp || "").replace(/[^\d]/g, ""),
      hours: p.support_hours || "",
      location: p.location || ""
    }
  };
}

// Background music: only when Admin switched it ON and at least one mp3 is in the list.
// (null until migration 014 is run → the site stays silent)
async function getMusic() {
  try {
    const [setRows, tracks] = await Promise.all([
      db("profile?select=music_enabled,music_volume,music_mode,music_current&id=eq.1"),
      db("site_music?select=id,title,file_url&published=is.true&order=sort.asc,created_at.asc")
    ]);
    const st = setRows[0] || {};
    if (!st.music_enabled || !tracks.length) return null;
    const list = tracks.filter((t) => /^https:\/\//.test(t.file_url)).map((t) => ({ id: t.id, title: t.title, url: t.file_url }));
    if (!list.length) return null;
    const mode = ["one", "all", "shuffle"].includes(st.music_mode) ? st.music_mode : "one";
    const current = list.find((t) => t.id === st.music_current) || list[0];
    return {
      volume: Math.max(0, Math.min(100, Number(st.music_volume) || 30)),
      mode,
      // "one" = only the chosen song, on repeat; "all"/"shuffle" = the whole list, starting with the chosen one
      tracks: mode === "one" ? [current] : [current, ...list.filter((t) => t !== current)]
    };
  } catch {
    return null;
  }
}

async function getAdminSummary(full) {
  const [reqs, msgs, study, portalWait] = await Promise.all([
    db("website_requests?select=id&status=eq.new&limit=100"),
    db("messages?select=id&is_read=is.false&limit=100"),
    // empty until migration 007 / 008 are run
    db("study_access?select=id&status=eq.pending&limit=100").catch(() => []),
    db("enrollments?select=id&status=eq.waiting&limit=100").catch(() => [])
  ]);

  if (!full) {
    return {
      newRequests: reqs.length,
      unreadMessages: msgs.length,
      studyPending: study.length,
      portalPending: portalWait.length
    };
  }

  const [profile, courses, projects, gallery, cases, latest, visitors, activity] = await Promise.all([
    db("profile?select=photo_url,cv_url,facebook_url,linkedin_url,youtube_url,whatsapp&id=eq.1"),
    db("courses?select=title,provider,source,status,progress,youtube_url,certificate_url&order=sort.asc"),
    db("projects?select=featured,image_url,title"),
    db("gallery?select=id"),
    db("case_studies?select=title,challenges,result,cover_url&order=sort.asc"),
    db("website_requests?select=name,business_name,website_type,budget,created_at,status&order=created_at.desc&limit=1"),
    db("rpc/visitor_stats", { method: "POST", body: {} }).catch(() => null),
    db("rpc/activity_stats", { method: "POST", body: {} }).catch(() => null)
  ]);

  const todo = [];
  if (portalWait.length) {
    todo.push({ text: `${portalWait.length} student portal request${portalWait.length === 1 ? "" : "s"} waiting for approval`, go: "students" });
  }
  if (study.length) {
    todo.push({ text: `${study.length} notes request${study.length === 1 ? "" : "s"} waiting for your approval`, go: "study" });
  }
  const p = profile[0] || {};
  if (!p.photo_url) todo.push({ text: "Add your profile photo", go: "profile" });
  if (!p.cv_url) {
    todo.push({ text: "Upload your CV (PDF) — the Download CV button shows after that", go: "profile" });
  }
  for (const c of courses) {
    const name = `${c.title}, ${c.provider}`;
    if (c.source === "youtube" && !c.youtube_url) todo.push({ text: `Add the YouTube link — ${name}`, go: "courses" });
    if (c.status === "in_progress" && !c.progress) todo.push({ text: `Update progress — ${name}`, go: "courses" });
    if (c.status === "completed" && !c.certificate_url) todo.push({ text: `Upload certificate — ${name}`, go: "courses" });
  }
  for (const cs of cases) {
    if (!cs.challenges) todo.push({ text: `Write Challenges — ${cs.title} case study`, go: "case_studies" });
    if (!cs.result) todo.push({ text: `Write Result — ${cs.title} case study`, go: "case_studies" });
    if (!cs.cover_url) todo.push({ text: `Add screenshots — ${cs.title} case study`, go: "case_studies" });
  }
  if (!gallery.length) todo.push({ text: "Upload gallery photos", go: "gallery" });
  const noLinks = ["facebook_url", "linkedin_url", "youtube_url", "whatsapp"].filter((k) => !p[k]).length;
  if (noLinks) todo.push({ text: `Add your social links in Profile (${noLinks} empty)`, go: "profile" });

  return {
    newRequests: reqs.length,
    unreadMessages: msgs.length,
    studyPending: study.length,
    portalPending: portalWait.length,
    counts: {
      courses: courses.length,
      inProgress: courses.filter((c) => c.status === "in_progress").length,
      projects: projects.length,
      onHome: projects.filter((x) => x.featured).length,
      gallery: gallery.length
    },
    latestRequest: latest[0] || null,
    visitors,
    activity,
    todo
  };
}

function getTableConfig(table) {
  const cfg = ADMIN_TABLES[table];
  if (!cfg) throw httpError(400, "Unknown section.");
  return cfg;
}

async function listAdminTable(table) {
  const cfg = getTableConfig(table);
  if (cfg.single) {
    const rows = await db(`${table}?select=*&id=eq.1`);
    return rows[0] || {};
  }
  const order = cfg.order || "sort.asc,created_at.asc";
  return db(`${table}?select=${cfg.select || "*"}&order=${order}`);
}

async function createAdminRow(table, rawBody) {
  const cfg = getTableConfig(table);
  if (cfg.single) throw httpError(405, "Method not allowed");
  if (cfg.noCreate) throw httpError(405, "Not allowed.");
  const body = cleanAdminFields(cfg, rawBody, true);
  const rows = await db(table, { method: "POST", body, prefer: "return=representation" });
  return rows[0];
}

async function updateAdminRow(table, id, rawBody) {
  const cfg = getTableConfig(table);
  const body = cleanAdminFields(cfg, rawBody, false);
  if (cfg.single) {
    const rows = await db(`${table}?on_conflict=id`, {
      method: "POST",
      body: { id: 1, ...body },
      prefer: "resolution=merge-duplicates,return=representation"
    });
    return rows[0];
  }
  if (!Object.keys(body).length) throw httpError(400, "Nothing to save.");
  const rows = await db(`${table}?id=eq.${uuid(id)}`, {
    method: "PATCH",
    body,
    prefer: "return=representation"
  });
  if (!rows.length) throw httpError(404, "That item no longer exists.");
  return rows[0];
}

async function deleteAdminRow(table, id) {
  const cfg = getTableConfig(table);
  if (cfg.single) throw httpError(405, "Method not allowed");
  if (cfg.noDelete) throw httpError(405, "This page cannot be deleted — switch it off from the footer instead.");
  // a study file: also remove the PDF / photo from the private bucket
  let filePath = "";
  if (table === "study_files") {
    const found = await db(`study_files?select=file_path&id=eq.${uuid(id)}`);
    filePath = (found[0] && found[0].file_path) || "";
  }
  await db(`${table}?id=eq.${uuid(id)}`, { method: "DELETE" });
  if (filePath) {
    await storageRequest(`object/study-notes/${filePath}`, { method: "DELETE" }).catch(() => {});
  }
  return { ok: true };
}

async function submitMessage(row, hash) {
  await checkRateLimit("messages", hash, 5, 60);
  await db("messages", { method: "POST", body: { ...row, ip_hash: hash }, prefer: "return=minimal" });
  await notifyTelegram(`✉️ New message: ${row.subject}\n${row.name} · ${row.email}\n\n${row.message}`);
  return { ok: true };
}

async function submitWebsiteRequest(row, hash) {
  await checkRateLimit("website_requests", hash, 3, 60);
  await db("website_requests", { method: "POST", body: { ...row, ip_hash: hash }, prefer: "return=minimal" });

  const lines = [
    "🆕 New website request",
    `${row.name}${row.business_name ? " · " + row.business_name : ""}`,
    `📞 ${row.phone}${row.email ? "  ✉️ " + row.email : ""}`,
    `🌐 ${row.website_type}${row.budget ? " · " + row.budget : ""}${row.deadline ? " · " + row.deadline : ""}`
  ];
  if (row.features.length) lines.push(`✅ ${row.features.join(", ")}`);
  lines.push("", row.details);
  await notifyTelegram(lines.join("\n"));
  return { ok: true };
}

module.exports = {
  getPublicContent,
  getLegalPage,
  getAdminSummary,
  listAdminTable,
  createAdminRow,
  updateAdminRow,
  deleteAdminRow,
  submitMessage,
  submitWebsiteRequest
};

