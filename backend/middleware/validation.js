// =========================================
// Validation, Anti-Spam & Upload Inspection Middleware
// =========================================

const { httpError, str } = require("../utils/helpers");

const T = (v) => String(v == null ? "" : v).trim();
const text = (max) => (v) => T(v).slice(0, max);
const int = (min, max) => (v) => Math.max(min, Math.min(max, Math.round(Number(v) || 0)));
const bool = (v) => v === true || v === "true" || v === 1;
const list = (maxItems, maxLen) => (v) =>
  (Array.isArray(v) ? v : String(v || "").split(","))
    .map((x) => T(x).slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
const oneOf = (...opts) => (v) => (opts.includes(v) ? v : opts[0]);

const url = (v) => {
  const s = T(v).slice(0, 500);
  if (s === "" || /^https?:\/\//i.test(s) || /^images\/[a-z0-9._-]+$/i.test(s)) {
    return s;
  }
  throw httpError(400, `Links must start with https:// (got “${s.slice(0, 40)}”).`);
};

const slug = (v) => {
  const s = T(v).toLowerCase();
  if (s && !/^[a-z0-9-]{2,60}$/.test(s)) {
    throw httpError(400, "Slug can only use a–z, 0–9 and - (2 to 60 letters).");
  }
  return s;
};

const uuid = (v) => {
  if (!/^[0-9a-f-]{36}$/i.test(String(v || ""))) {
    throw httpError(400, "Bad id.");
  }
  return v;
};

// a file inside the private "study-notes" bucket: 2026/12/<uuid>.pdf
function studyPath(v) {
  const s = T(v);
  if (!/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/.test(s)) {
    throw httpError(400, "Bad file path.");
  }
  return s;
}

const ADMIN_TABLES = {
  profile: {
    single: true,
    fields: {
      name: text(100),
      roles: list(8, 40),
      intro: text(300),
      about: text(3000),
      photo_url: url,
      course_label: text(100),
      location: text(100),
      interest: text(100),
      languages: text(100),
      email: text(150),
      phone: text(30),
      whatsapp: text(30),
      github_url: url,
      linkedin_url: url,
      facebook_url: url,
      youtube_url: url,
      cv_url: url,
      tools: list(20, 40),
      hobbies: list(12, 80),
      other_skills: list(12, 80),
      experience: list(12, 120),
      practicals_count: int(0, 999),
      // Admin → Hackathons switch (needs migration 012)
      hackathons_enabled: bool,
      // background music (migration 014)
      music_enabled: bool,
      music_volume: int(0, 100),
      music_mode: oneOf("one", "all", "shuffle"),
      music_current: (v) => (v ? uuid(v) : null),
      // Help page + receipt header (migration 015)
      support_email: (v) => {
        const s = T(v).slice(0, 150);
        if (s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw httpError(400, "Support email does not look right.");
        return s;
      },
      support_hours: text(100),
      help_topics: list(8, 160),
      receipt_name: text(80),
      receipt_address: text(150)
    }
  },
  // Privacy / Terms / Refund / Content (migration 015) — the 4 rows are made by the migration
  site_pages: {
    noCreate: true,
    noDelete: true,
    fields: {
      title: text(120),
      body: (v) => String(v == null ? "" : v).replace(/\r\n/g, "\n").slice(0, 20000),
      in_footer: bool,
      sort: int(0, 99)
    },
    required: ["title"]
  },
  site_music: {
    fields: {
      title: text(100),
      file_url: (v) => {
        const s = url(v);
        if (s && !/\/storage\/v1\/object\/public\/site-music\/[\w/-]+\.mp3$/i.test(s)) throw httpError(400, "Upload the mp3 here first.");
        return s;
      },
      credit: text(160),
      duration_sec: int(0, 3600),
      size_bytes: int(0, 10485760),
      sort: int(0, 9999),
      published: bool
    },
    required: ["title", "file_url"]
  },
  skills: {
    fields: { name: text(60), level: int(0, 100), sort: int(0, 9999), published: bool },
    required: ["name"]
  },
  education: {
    fields: {
      title: text(100),
      detail: text(100),
      institution: text(150),
      note: text(200),
      years: text(60),
      sort: int(0, 9999),
      published: bool
    },
    required: ["title"]
  },
  courses: {
    fields: {
      title: text(120),
      provider: text(120),
      source: oneOf("online", "college", "youtube"),
      status: oneOf("in_progress", "completed"),
      progress: int(0, 100),
      note: text(100),
      certificate_url: url,
      youtube_url: url,
      sort: int(0, 9999),
      published: bool
    },
    required: ["title"]
  },
  projects: {
    fields: {
      title: text(120),
      description: text(600),
      category: text(60),
      icon: text(8),
      color: (v) => (/^#[0-9a-f]{6}$/i.test(T(v)) ? T(v) : "#ede9fe"),
      image_url: url,
      tech: list(12, 30),
      link_url: url,
      link_label: text(40),
      featured: bool,
      case_study_slug: slug,
      sort: int(0, 9999),
      published: bool
    },
    required: ["title"]
  },
  case_studies: {
    fields: {
      slug,
      title: text(120),
      tag: text(40),
      lead: text(400),
      client: text(120),
      site_type: text(120),
      built_with: text(200),
      live_url: url,
      cover_url: url,
      problem: text(3000),
      features: text(3000),
      challenges: text(3000),
      before_url: url,
      after_url: url,
      result: text(3000),
      sort: int(0, 9999),
      published: bool
    },
    required: ["slug", "title"]
  },
  gallery: {
    fields: { image_url: url, caption: text(150), sort: int(0, 9999), published: bool },
    required: ["image_url"]
  },
  // ---------- Hackathons & Achievements (needs migration 012) ----------
  hackathons: {
    fields: {
      name: text(150),
      organizer: text(150),
      topic: (v) => text(60)(v) || "Open theme",
      problem: text(1500),
      place: text(120),
      event_date: (v) => {
        const s = T(v);
        if (!s) return null;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw httpError(400, "Date must look like 2026-11-14.");
        return s;
      },
      duration: text(30),
      team_name: text(100),
      team_size: int(1, 20),
      role: text(100),
      project_name: text(120),
      what_built: text(1500),
      tools: list(20, 40),
      result: oneOf("participant", "winner", "runner_up", "third", "top10"),
      prize: text(150),
      // up to 8 photo links; each must be a normal https:// link
      photos: (v) => (Array.isArray(v) ? v : []).slice(0, 8).map(url).filter(Boolean),
      certificate_url: url,
      github_url: url,
      demo_url: url,
      slides_url: url,
      video_url: url,
      sort: int(0, 9999),
      published: bool
    },
    required: ["name"],
    order: "sort.asc,event_date.desc.nullslast,created_at.desc"
  },
  website_requests: {
    fields: { status: oneOf("new", "contacted", "done", "rejected") },
    noCreate: true,
    order: "created_at.desc"
  },
  messages: {
    fields: { is_read: bool },
    noCreate: true,
    order: "created_at.desc"
  },
  // ---------- BCA study notes (semester-wise) ----------
  study_subjects: {
    fields: { semester: int(1, 8), name: text(100), sort: int(0, 9999), published: bool },
    required: ["semester", "name"],
    order: "semester.asc,sort.asc,created_at.asc"
  },
  study_files: {
    fields: {
      semester: int(1, 8),
      subject_id: (v) => (v ? uuid(v) : null),
      kind: oneOf("notes", "questions", "lab"),
      title: text(150),
      exam_year: text(20),
      // Unit 1–20; empty = not for one unit (full syllabus, question paper…)
      unit: (v) => (v === null || v === undefined || v === "" ? null : int(1, 20)(v)),
      file_path: studyPath,
      file_type: oneOf("pdf", "jpg", "png", "webp"),
      sort: int(0, 9999),
      published: bool
    },
    required: ["semester", "title", "file_path"],
    order: "semester.asc,kind.asc,sort.asc,created_at.asc"
  },
  study_settings: {
    single: true,
    // watermark: name + code over every page of Notes / Questions (needs migration 010)
    fields: { enabled: bool, watermark: bool, watermark_text: text(40), watermark_qr: bool }
  },
  study_access: {
    // approve / reject / revoke go through /api/study (they make or clear the code)
    fields: {},
    noCreate: true,
    order: "created_at.desc",
    select:
      "id,name,college,contact,semester,note,status,code_last4,expires_at,approved_at,last_used_at,use_count,device_at,created_at"
  },
  // ---------- Student Portal settings ----------
  learn_settings: {
    single: true,
    fields: {
      enabled: bool,
      payment_qr_url: url,
      payment_note: text(500),
      max_devices: int(1, 10)
    }
  }
};

function cleanAdminFields(cfg, body, isCreate) {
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

function checkSpam(body) {
  if (body.website_url) {
    throw httpError(400, "Your message could not be sent.");
  }
  const started = Number(body.started_at || 0);
  if (started && Date.now() - started < 3000) {
    throw httpError(400, "That was too fast. Please check the form and send again.");
  }
}

function validateMessageInput(b) {
  checkSpam(b);
  const row = {
    name: str(b.name, 100),
    email: str(b.email, 150),
    subject: str(b.subject, 200),
    message: str(b.message, 3000)
  };
  if (row.name.length < 2) throw httpError(400, "Please enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) throw httpError(400, "Please enter a valid email.");
  if (!row.subject) throw httpError(400, "Please enter a subject.");
  if (row.message.length < 10) throw httpError(400, "Message must be at least 10 characters.");
  return row;
}

// "Request access" form for one semester of BCA notes
function validateStudyRequest(b) {
  checkSpam(b);
  const row = {
    name: str(b.name, 100),
    college: str(b.college, 150),
    contact: str(b.contact, 150),
    semester: Number(b.semester),
    note: str(b.note, 500)
  };
  if (row.name.length < 2) throw httpError(400, "Please enter your name.");
  const isPhone = /^[0-9+\-\s()]{7,20}$/.test(row.contact);
  const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.contact);
  if (!isPhone && !isEmail) throw httpError(400, "Please enter your WhatsApp number or email.");
  if (!Number.isInteger(row.semester) || row.semester < 1 || row.semester > 8) {
    throw httpError(400, "Please choose a semester (1 to 8).");
  }
  return row;
}

function validateRequestInput(b) {
  checkSpam(b);
  const row = {
    name: str(b.name, 100),
    phone: str(b.phone, 20),
    email: str(b.email, 150),
    business_name: str(b.business_name, 150),
    website_type: str(b.website_type, 60),
    has_domain: str(b.has_domain, 20),
    budget: str(b.budget, 60),
    deadline: str(b.deadline, 60),
    features: (Array.isArray(b.features) ? b.features : [])
      .slice(0, 20)
      .map((f) => str(f, 60))
      .filter(Boolean),
    details: str(b.details, 3000)
  };
  if (row.name.length < 2) throw httpError(400, "Please enter your name.");
  if (!/^[0-9+\-\s()]{7,20}$/.test(row.phone)) throw httpError(400, "Please enter a valid phone / WhatsApp number.");
  if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) throw httpError(400, "Please enter a valid email.");
  if (!row.website_type) throw httpError(400, "Please choose the type of website.");
  if (row.details.length < 10) {
    throw httpError(400, "Please tell me a little more about your idea (at least 10 characters).");
  }
  return row;
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const BUCKETS = {
  "portfolio-images": ["jpeg", "png", "webp"],
  certificates: ["jpeg", "png", "webp", "pdf"],
  "study-notes": ["jpeg", "png", "webp", "pdf"],
  "course-files": ["jpeg", "png", "webp", "pdf"],
  payments: ["jpeg", "png", "webp"],
  "site-music": ["mp3"]
};
// study notes and course PDFs: 20 MB; everything else 5 MB
const BUCKET_MAX = { "study-notes": 20 * 1024 * 1024, "course-files": 20 * 1024 * 1024 };
const PRIVATE_BUCKETS = ["study-notes", "course-files", "payments"];
function maxBytesFor(bucket) {
  return BUCKET_MAX[bucket] || MAX_UPLOAD_BYTES;
}
const EXT = { jpeg: "jpg", png: "png", webp: "webp", pdf: "pdf", mp3: "mp3" };
const MIME_MAP = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3"
};

function checkBucket(bucket) {
  if (!BUCKETS[bucket]) throw httpError(400, "Unknown upload folder.");
  return BUCKETS[bucket];
}

function sniffFileBytes(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.length >= 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "png";
  }
  if (buf.length >= 12 && buf.slice(0, 4).toString("latin1") === "RIFF" && buf.slice(8, 12).toString("latin1") === "WEBP") {
    return "webp";
  }
  if (buf.length >= 5 && buf.slice(0, 5).toString("latin1") === "%PDF-") return "pdf";
  // mp3: an ID3 tag, or an MPEG audio frame (11 sync bits, layer III)
  if (buf.length >= 3 && buf.slice(0, 3).toString("latin1") === "ID3") return "mp3";
  if (buf.length >= 2 && buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0 && (buf[1] & 0x06) === 0x02) return "mp3";
  return "";
}

const EVENT_NAME_RE = /^[\p{L}\p{N} .,:·'&()\/\-→+]{1,60}$/u;
function validateTrackEvents(rawEvents, visitId) {
  return (Array.isArray(rawEvents) ? rawEvents : [])
    .slice(0, 30)
    .map((e) => ({
      kind: e && e.k === "click" ? "click" : e && e.k === "section" ? "section" : "",
      name: String((e && e.n) || "").trim().slice(0, 60)
    }))
    .filter((e) => e.kind && EVENT_NAME_RE.test(e.name))
    .map((e) => ({ visit_id: visitId, kind: e.kind, name: e.name }));
}

module.exports = {
  ADMIN_TABLES,
  MAX_UPLOAD_BYTES,
  EXT,
  MIME_MAP,
  uuid,
  cleanAdminFields,
  checkSpam,
  validateMessageInput,
  validateRequestInput,
  validateStudyRequest,
  checkBucket,
  maxBytesFor,
  PRIVATE_BUCKETS,
  sniffFileBytes,
  validateTrackEvents
};

