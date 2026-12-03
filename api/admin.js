// /api/admin?table=…  (superadmin only — checked on EVERY call, from the admins table)
//   GET                  list rows (published and hidden)
//   GET  ?table=summary  counts for the notification bell
//   POST                 add a row          body: { …fields }
//   PATCH  &id=…         change a row       body: { …fields }
//   DELETE &id=…         delete a row
// Only the fields listed below can ever be written.
const { db, send, handler, readBody, httpError, requireSuperadmin } = require("./_lib");

const T = (v) => String(v == null ? "" : v).trim();
const text = (max) => (v) => T(v).slice(0, max);
const int = (min, max) => (v) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
const bool = (v) => v === true || v === "true" || v === 1;
const list = (maxItems, maxLen) => (v) =>
  (Array.isArray(v) ? v : String(v || "").split(","))
    .map((x) => T(x).slice(0, maxLen)).filter(Boolean).slice(0, maxItems);
const oneOf = (...opts) => (v) => (opts.includes(v) ? v : opts[0]);
const url = (v) => {
  const s = T(v).slice(0, 500);
  return s === "" || /^https?:\/\//i.test(s) || /^images\/[a-z0-9._-]+$/i.test(s)
    ? s
    : (() => { throw httpError(400, `Links must start with https:// (got “${s.slice(0, 40)}”).`); })();
};
const slug = (v) => {
  const s = T(v).toLowerCase();
  if (s && !/^[a-z0-9-]{2,60}$/.test(s)) throw httpError(400, "Slug can only use a–z, 0–9 and - (2 to 60 letters).");
  return s;
};

const TABLES = {
  profile: {
    single: true,
    fields: {
      name: text(100), roles: list(8, 40), intro: text(300), about: text(3000), photo_url: url,
      course_label: text(100), location: text(100), interest: text(100), languages: text(100),
      email: text(150), phone: text(30), whatsapp: text(30), github_url: url, linkedin_url: url,
      facebook_url: url, youtube_url: url, cv_url: url,
      tools: list(20, 40), hobbies: list(12, 80), other_skills: list(12, 80), experience: list(12, 120), practicals_count: int(0, 999),
    },
  },
  skills: { fields: { name: text(60), level: int(0, 100), sort: int(0, 9999), published: bool }, required: ["name"] },
  education: {
    fields: { title: text(100), detail: text(100), institution: text(150), note: text(200), years: text(60), sort: int(0, 9999), published: bool },
    required: ["title"],
  },
  courses: {
    fields: {
      title: text(120), provider: text(120), source: oneOf("online", "college", "youtube"),
      status: oneOf("in_progress", "completed"), progress: int(0, 100), note: text(100),
      certificate_url: url, youtube_url: url, sort: int(0, 9999), published: bool,
    },
    required: ["title"],
  },
  projects: {
    fields: {
      title: text(120), description: text(600), category: text(60), icon: text(8), color: (v) => (/^#[0-9a-f]{6}$/i.test(T(v)) ? T(v) : "#ede9fe"),
      image_url: url, tech: list(12, 30), link_url: url, link_label: text(40), featured: bool, case_study_slug: slug,
      sort: int(0, 9999), published: bool,
    },
    required: ["title"],
  },
  case_studies: {
    fields: {
      slug, title: text(120), tag: text(40), lead: text(400), client: text(120), site_type: text(120), built_with: text(200),
      live_url: url, cover_url: url, problem: text(3000), features: text(3000), challenges: text(3000),
      before_url: url, after_url: url, result: text(3000), sort: int(0, 9999), published: bool,
    },
    required: ["slug", "title"],
  },
  gallery: { fields: { image_url: url, caption: text(150), sort: int(0, 9999), published: bool }, required: ["image_url"] },
  website_requests: { fields: { status: oneOf("new", "contacted", "done", "rejected") }, noCreate: true, order: "created_at.desc" },
  messages: { fields: { is_read: bool }, noCreate: true, order: "created_at.desc" },
};

function clean(cfg, body, isCreate) {
  const out = {};
  for (const [k, fn] of Object.entries(cfg.fields)) {
    if (body[k] !== undefined) out[k] = fn(body[k]);
  }
  if (isCreate) {
    for (const r of cfg.required || []) {
      if (!out[r]) throw httpError(400, `“${r.replace(/_/g, " ")}” is required.`);
    }
  }
  return out;
}

const uuid = (v) => {
  if (!/^[0-9a-f-]{36}$/i.test(String(v || ""))) throw httpError(400, "Bad id.");
  return v;
};

module.exports = handler(async (req, res) => {
  await requireSuperadmin(req);
  const q = req.query && Object.keys(req.query).length ? req.query : Object.fromEntries(new URL(req.url, "http://x").searchParams);
  const table = String(q.table || "");

  if (table === "summary" && req.method === "GET") {
    const [reqs, msgs] = await Promise.all([
      db("website_requests?select=id&status=eq.new&limit=100"),
      db("messages?select=id&is_read=is.false&limit=100"),
    ]);
    // the bell only needs the two counts; the Dashboard asks for more with &full=1
    if (!q.full) return send(res, 200, { newRequests: reqs.length, unreadMessages: msgs.length });

    const [profile, courses, projects, gallery, cases, latest, visitors, activity] = await Promise.all([
      db("profile?select=photo_url,cv_url,facebook_url,linkedin_url,youtube_url,whatsapp&id=eq.1"),
      db("courses?select=title,provider,source,status,progress,youtube_url,certificate_url&order=sort.asc"),
      db("projects?select=featured,image_url,title"),
      db("gallery?select=id"),
      db("case_studies?select=title,challenges,result,cover_url&order=sort.asc"),
      db("website_requests?select=name,business_name,website_type,budget,created_at,status&order=created_at.desc&limit=1"),
      db("rpc/visitor_stats", { method: "POST", body: {} }).catch(() => null),
      db("rpc/activity_stats", { method: "POST", body: {} }).catch(() => null),
    ]);

    // "Still to do": things that are empty on the website. Each disappears once filled.
    const todo = [];
    const p = profile[0] || {};
    if (!p.photo_url) todo.push({ text: "Add your profile photo", go: "profile" });
    if (!p.cv_url) todo.push({ text: "Upload your CV (PDF) — the Download CV button shows after that", go: "profile" });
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

    return send(res, 200, {
      newRequests: reqs.length,
      unreadMessages: msgs.length,
      counts: {
        courses: courses.length,
        inProgress: courses.filter((c) => c.status === "in_progress").length,
        projects: projects.length,
        onHome: projects.filter((x) => x.featured).length,
        gallery: gallery.length,
      },
      latestRequest: latest[0] || null,
      visitors, // null if the visits table is not set up yet
      activity, // null until update-5.sql is run
      todo,
    });
  }

  const cfg = TABLES[table];
  if (!cfg) throw httpError(400, "Unknown section.");

  if (cfg.single) {
    if (req.method === "GET") {
      const rows = await db(`${table}?select=*&id=eq.1`);
      return send(res, 200, rows[0] || {});
    }
    if (req.method === "PATCH") {
      const body = clean(cfg, await readBody(req), false);
      const rows = await db(`${table}?on_conflict=id`, {
        method: "POST", body: { id: 1, ...body }, prefer: "resolution=merge-duplicates,return=representation",
      });
      return send(res, 200, rows[0]);
    }
    throw httpError(405, "Method not allowed");
  }

  if (req.method === "GET") {
    const order = cfg.order || "sort.asc,created_at.asc";
    return send(res, 200, await db(`${table}?select=*&order=${order}`));
  }
  if (req.method === "POST") {
    if (cfg.noCreate) throw httpError(405, "Not allowed.");
    const body = clean(cfg, await readBody(req), true);
    const rows = await db(table, { method: "POST", body, prefer: "return=representation" });
    return send(res, 201, rows[0]);
  }
  if (req.method === "PATCH") {
    const body = clean(cfg, await readBody(req), false);
    if (!Object.keys(body).length) throw httpError(400, "Nothing to save.");
    const rows = await db(`${table}?id=eq.${uuid(q.id)}`, { method: "PATCH", body, prefer: "return=representation" });
    if (!rows.length) throw httpError(404, "That item no longer exists.");
    return send(res, 200, rows[0]);
  }
  if (req.method === "DELETE") {
    await db(`${table}?id=eq.${uuid(q.id)}`, { method: "DELETE" });
    return send(res, 200, { ok: true });
  }
  throw httpError(405, "Method not allowed");
});
