// =========================================
// Student Portal Service (/api/learn & Admin Portal endpoints)
// Student accounts, video courses, chapters/lessons, BCA Notes by account,
// payment verification, progress tracking, and per-student device enforcement.
// =========================================

const crypto = require("crypto");
const { authRequest, db, fetchAuthUser, storageRequest, supabaseUrl } = require("../config/supabase");
const { checkRateLimit } = require("../middleware/rate-limit");
const { uuid } = require("../middleware/validation");
const { httpError, ipHash, notifyTelegram, str } = require("../utils/helpers");
const authService = require("./auth.service");
const uploadService = require("./upload.service");

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // all inside [A-Z2-9], no 0/O/1/I
const LINK_SECONDS = 300;
const APPROVAL_DAYS = [180, 365, 0];
const YT_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

function makeStudentCode() {
  let out = "ST-";
  for (let i = 0; i < 4; i++) out += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
  return out;
}

// Accept 11-char ID or any standard YouTube link (watch, youtu.be, embed, shorts)
function parseYoutubeId(input) {
  const raw = String(input || "").trim();
  if (!raw) throw httpError(400, "Enter a YouTube video link.");
  if (YT_ID_RE.test(raw)) return raw;
  let u;
  try {
    u = new URL(raw);
  } catch {
    throw httpError(400, "Enter a valid YouTube link.");
  }
  const host = u.hostname.replace(/^www\./, "").toLowerCase();
  if (!["youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com"].includes(host)) {
    throw httpError(400, "Only YouTube links are allowed.");
  }
  let id = "";
  if (host === "youtu.be") {
    id = u.pathname.replace(/^\//, "").split("/")[0] || "";
  } else if (u.pathname.startsWith("/embed/") || u.pathname.startsWith("/shorts/") || u.pathname.startsWith("/live/")) {
    id = u.pathname.split("/")[2] || "";
  } else {
    id = u.searchParams.get("v") || "";
  }
  if (!YT_ID_RE.test(id)) throw httpError(400, "Could not find a valid YouTube video ID in that link.");
  return id;
}

function hashDevice(deviceId) {
  const id = String(deviceId || "").trim();
  if (!/^[a-z0-9-]{16,64}$/i.test(id)) {
    throw httpError(400, "Please reload the page and try again.");
  }
  const secret = authService.ticketSecret() || "kalam-portfolio";
  return crypto.createHmac("sha256", "student-device:" + secret).update(id.toLowerCase()).digest("hex");
}

function isActiveEnrollment(row) {
  if (!row || row.status !== "approved") return false;
  if (!row.expires_at) return true;
  return new Date(row.expires_at).getTime() > Date.now();
}

async function getSettings() {
  const rows = await db("learn_settings?select=*&id=eq.1").catch(() => []);
  const row = Array.isArray(rows) ? rows[0] : null;
  return {
    enabled: Boolean(row && row.enabled),
    payment_qr_url: (row && row.payment_qr_url) || "",
    payment_note: (row && row.payment_note) || "eSewa / Khalti / bank. Write your email in the remark.",
    max_devices: Number((row && row.max_devices) || 2)
  };
}

async function requireEnabled() {
  const s = await getSettings();
  if (!s.enabled) throw httpError(403, "The student portal is closed right now.");
  return s;
}

async function signedObjectUrl(bucket, path, seconds = LINK_SECONDS) {
  const r = await storageRequest(`object/sign/${bucket}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: seconds })
  });
  const data = await r.json().catch(() => ({}));
  const signed = data.signedURL || data.signedUrl;
  if (!r.ok || !signed) throw httpError(502, "Could not open the file. Please try again.");
  return `${supabaseUrl()}/storage/v1${signed}`;
}

async function rateLimitPortal(req, action) {
  const h = ipHash(req);
  await checkRateLimit(
    "portal_attempts",
    h,
    10,
    15,
    "Too many attempts from your connection. Please wait 15 minutes and try again."
  );
  await db("portal_attempts", { method: "POST", body: { action, ip_hash: h }, prefer: "return=minimal" }).catch(() => { });
}

async function ensureStudent(user, meta = {}) {
  const existing = await db(`students?select=*&id=eq.${encodeURIComponent(user.id)}&limit=1`);
  if (Array.isArray(existing) && existing[0]) {
    if (existing[0].blocked) throw httpError(403, "Your account is blocked. Contact Kalam.");
    db(`students?id=eq.${encodeURIComponent(user.id)}`, {
      method: "PATCH",
      body: { last_seen_at: new Date().toISOString() },
      prefer: "return=minimal"
    }).catch(() => { });
    return existing[0];
  }
  const email = String(user.email || "").trim().toLowerCase();
  const fullName = str(meta.full_name || meta.name || email.split("@")[0] || "Student", 120);
  const phone = str(meta.phone, 30);
  const college = str(meta.college, 150);
  for (let i = 0; i < 4; i++) {
    try {
      const inserted = await db("students", {
        method: "POST",
        body: {
          id: user.id,
          email,
          full_name: fullName,
          phone,
          college,
          student_code: makeStudentCode(),
          last_seen_at: new Date().toISOString()
        },
        prefer: "return=representation"
      });
      if (inserted && inserted[0]) return inserted[0];
    } catch (err) {
      if (i === 3) throw err;
    }
  }
  throw httpError(500, "Could not create your student account.");
}

async function claimDevice(studentId, deviceRaw, req, maxDevices = 2) {
  const deviceHash = hashDevice(deviceRaw);
  const ua = str(req && req.headers ? req.headers["user-agent"] : "", 250);
  const existing = await db(`student_devices?select=id,device_hash&student_id=eq.${encodeURIComponent(studentId)}`);
  const list = Array.isArray(existing) ? existing : [];
  const match = list.find((d) => d.device_hash === deviceHash);
  const now = new Date().toISOString();
  if (match) {
    db(`student_devices?id=eq.${match.id}`, {
      method: "PATCH",
      body: { last_seen_at: now, ...(ua ? { user_agent: ua } : {}) },
      prefer: "return=minimal"
    }).catch(() => { });
    return match;
  }
  if (list.length >= maxDevices) {
    throw httpError(
      403,
      `You are logged in on ${maxDevices} devices. Log out on one, or ask Kalam to reset.`
    );
  }
  const rows = await db("student_devices", {
    method: "POST",
    body: { student_id: studentId, device_hash: deviceHash, user_agent: ua, last_seen_at: now },
    prefer: "return=representation"
  });
  return (rows && rows[0]) || { id: "", device_hash: deviceHash };
}

function bearerToken(req) {
  const auth = (req && req.headers && req.headers.authorization) || "";
  return auth.startsWith("Bearer ") ? auth.slice(7) : "";
}

async function requireStudent(req) {
  const token = bearerToken(req);
  if (!token) throw httpError(401, "Please log in again.");
  const user = await fetchAuthUser(token);
  if (!user || !user.id) throw httpError(401, "Please log in again.");

  const deviceHeader = req.headers && (req.headers["x-device"] || req.headers["X-Device"]);
  if (!deviceHeader || !/^[a-z0-9-]{16,64}$/i.test(String(deviceHeader).trim())) {
    throw httpError(401, "Please log in again.");
  }
  const deviceHash = hashDevice(deviceHeader);

  const [students, devices] = await Promise.all([
    db(`students?select=*&id=eq.${encodeURIComponent(user.id)}&limit=1`),
    db(`student_devices?select=id,device_hash&student_id=eq.${encodeURIComponent(user.id)}&device_hash=eq.${deviceHash}&limit=1`)
  ]);
  const student = Array.isArray(students) ? students[0] : null;
  if (!student) throw httpError(401, "Please log in again.");
  if (student.blocked) throw httpError(403, "Your account is blocked. Contact Kalam.");
  if (!Array.isArray(devices) || !devices.length) {
    throw httpError(401, "Your session ended on this device. Please log in again.");
  }

  const now = new Date().toISOString();
  db(`students?id=eq.${encodeURIComponent(user.id)}`, { method: "PATCH", body: { last_seen_at: now }, prefer: "return=minimal" }).catch(() => { });
  db(`student_devices?id=eq.${devices[0].id}`, { method: "PATCH", body: { last_seen_at: now }, prefer: "return=minimal" }).catch(() => { });
  return { user, student, deviceHash, deviceId: devices[0].id, token };
}

async function optionalStudent(req) {
  if (!bearerToken(req) || !req.headers["x-device"]) return null;
  try {
    return await requireStudent(req);
  } catch {
    return null;
  }
}

// ---------- Student auth ----------

async function signup(b, req) {
  await requireEnabled();
  await rateLimitPortal(req, "signup");
  const fullName = str(b.full_name, 120);
  const email = String(b.email || "").trim().toLowerCase();
  const phone = str(b.phone, 30);
  const college = str(b.college, 150);
  if (fullName.length < 2) throw httpError(400, "Please enter your full name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw httpError(400, "Please enter a valid email.");
  const password = authService.checkNewPassword(b.password);

  const data = await authRequest("signup", {
    email,
    password,
    data: { full_name: fullName, phone, college }
  });

  if (data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    throw httpError(400, "An account with this email already exists. Please log in.");
  }

  if (data && data.access_token && data.user) {
    const student = await ensureStudent(data.user, { full_name: fullName, phone, college });
    const device = b.device || (req.headers && req.headers["x-device"]);
    if (device) {
      const settings = await getSettings();
      await claimDevice(student.id, device, req, settings.max_devices);
    }
    return { ...authService.formatSession(data), student };
  }

  // email confirmation is ON in Supabase → the student types the 6-digit code from the email
  return { ok: true, confirmEmail: true, email, message: "We sent a 6-digit code to your email." };
}

function cleanEmail(v) {
  const email = String(v || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw httpError(400, "Please enter a valid email.");
  return email;
}

// Sign up step 2: the 6-digit code from the "Confirm signup" email → logged in
async function signupVerify(b, req) {
  const settings = await requireEnabled();
  await rateLimitPortal(req, "signup-verify");
  const email = cleanEmail(b.email);
  const code = String(b.code || "").replace(/\D/g, "");
  if (code.length < 6) throw httpError(400, "Type all 6 digits of the code.");
  let data;
  try {
    data = await authRequest("verify", { type: "signup", email, token: code });
  } catch (err) {
    if (err.status === 401 || err.status === 403) throw httpError(400, "This code is wrong or has expired. Check the newest email, or tap “Send again”.");
    throw err;
  }
  if (!data || !data.access_token || !data.user) throw httpError(400, "This code is wrong or has expired.");
  const student = await ensureStudent(data.user, data.user.user_metadata || {});
  const device = b.device || (req.headers && req.headers["x-device"]);
  await claimDevice(student.id, device, req, settings.max_devices);
  return { ...authService.formatSession(data), student };
}

async function signupResend(b, req) {
  await requireEnabled();
  await rateLimitPortal(req, "signup-resend");
  const email = cleanEmail(b.email);
  await authRequest("resend", { type: "signup", email });
  return { ok: true, email };
}

async function login(b, req) {
  const settings = await requireEnabled();
  await rateLimitPortal(req, "login");
  const email = String(b.email || "").trim().toLowerCase();
  const password = String(b.password || "");
  const device = b.device || (req.headers && req.headers["x-device"]);
  if (!email || !password) throw httpError(400, "Enter your email and password.");

  let data;
  try {
    data = await authRequest("token?grant_type=password", { email, password });
  } catch (err) {
    // signed up but never typed the code → send a fresh code and open the code screen
    if (/confirm your email/i.test(err.message)) {
      await authRequest("resend", { type: "signup", email }).catch(() => {});
      return { confirmEmail: true, email, message: "Your email is not confirmed yet. We sent a new 6-digit code." };
    }
    throw err;
  }
  if (!data || !data.user || !data.access_token) throw httpError(401, "Wrong email or password.");
  const student = await ensureStudent(data.user, data.user.user_metadata || {});
  await claimDevice(student.id, device, req, settings.max_devices);
  return { ...authService.formatSession(data), student };
}

function tokenIssuedSecondsAgo(token) {
  try {
    const parts = String(token || "").split(".");
    if (parts.length !== 3) return null;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return payload.iat ? Math.floor(Date.now() / 1000) - Number(payload.iat) : null;
  } catch {
    return null;
  }
}

// Complete Google OAuth return (/learn.html#access_token=…):
// validates fresh token with Supabase, creates student row on first login, claims device, returns dashboard state.
async function adoptOAuth(req) {
  const settings = await requireEnabled();
  const token = bearerToken(req);
  if (!token) throw httpError(401, "Please log in again.");
  const age = tokenIssuedSecondsAgo(token);
  if (age !== null && age > 300) {
    throw httpError(401, "Your Google sign-in timed out. Please sign in again.");
  }
  const user = await fetchAuthUser(token);
  if (!user || !user.id) throw httpError(401, "Google sign-in failed. Please try again.");
  const device = req.headers && req.headers["x-device"];
  const student = await ensureStudent(user, user.user_metadata || {});
  const dev = await claimDevice(student.id, device, req, settings.max_devices);
  return buildMePayload(student, dev.device_hash, settings);
}

async function refresh(refreshToken, req) {
  if (!refreshToken) throw httpError(401, "Please log in again.");
  const data = await authRequest("token?grant_type=refresh_token", { refresh_token: String(refreshToken) });
  if (data && data.user && data.user.id) {
    const rows = await db(`students?select=blocked&id=eq.${encodeURIComponent(data.user.id)}&limit=1`);
    if (rows && rows[0] && rows[0].blocked) throw httpError(403, "Your account is blocked. Contact Kalam.");
    const device = req && req.headers && req.headers["x-device"];
    if (device && /^[a-z0-9-]{16,64}$/i.test(String(device))) {
      const dh = hashDevice(device);
      const devs = await db(`student_devices?select=id&student_id=eq.${encodeURIComponent(data.user.id)}&device_hash=eq.${dh}&limit=1`);
      if (!Array.isArray(devs) || !devs.length) {
        throw httpError(401, "Your session ended on this device. Please log in again.");
      }
    }
  }
  return authService.formatSession(data);
}

async function logout(req) {
  const token = bearerToken(req);
  const device = req.headers && req.headers["x-device"];
  if (token) {
    const user = await fetchAuthUser(token).catch(() => null);
    if (user && user.id && device && /^[a-z0-9-]{16,64}$/i.test(String(device))) {
      const dh = hashDevice(device);
      await db(`student_devices?student_id=eq.${encodeURIComponent(user.id)}&device_hash=eq.${dh}`, { method: "DELETE" }).catch(() => { });
    }
    await authRequest("logout?scope=local", {}, token).catch(() => { });
  }
  return { ok: true };
}

async function forgotStart(email, req) {
  await requireEnabled();
  await rateLimitPortal(req, "forgot");
  return authService.forgotStart(email, { purpose: "student-reset" });
}

async function forgotResend(ticket) {
  await requireEnabled();
  return authService.forgotResend(ticket, { purpose: "student-reset" });
}

async function forgotVerify(ticket, code, req) {
  await requireEnabled();
  await rateLimitPortal(req, "forgot-verify");
  return authService.forgotVerify(ticket, code, req, { purpose: "student-reset", checkAdmin: false });
}

async function resetPassword(ticket, newPassword, req, device) {
  await requireEnabled();
  await rateLimitPortal(req, "reset");
  const session = await authService.resetPassword(ticket, newPassword, { purpose: "student-reset" });
  const dev = device || (req && req.headers && req.headers["x-device"]);
  if (session.access_token) {
    const user = await fetchAuthUser(session.access_token).catch(() => null);
    if (user && user.id) {
      const student = await ensureStudent(user, user.user_metadata || {});
      if (dev) {
        const settings = await getSettings();
        await claimDevice(student.id, dev, req, settings.max_devices);
      }
      return { ...session, student };
    }
  }
  return session;
}

// ---------- Student dashboard & data ----------

async function buildMePayload(student, deviceHash, settings) {
  const [enrollments, progressRows, courses, lessons, unread, latest, certs] = await Promise.all([
    db(`enrollments?select=*&student_id=eq.${encodeURIComponent(student.id)}&order=created_at.desc`),
    db(`lesson_progress?select=lesson_id,completed_at,position_sec,updated_at&student_id=eq.${encodeURIComponent(student.id)}`),
    db("learn_courses?select=id,slug,title,description,cover_url,price,access_days,published,sort&published=is.true&order=sort.asc,created_at.asc"),
    db("course_lessons?select=id,course_id,chapter_id,title,kind,duration_sec,free_preview,sort&order=sort.asc,created_at.asc"),
    db(`student_notifications?select=id&student_id=eq.${encodeURIComponent(student.id)}&read=is.false&limit=100`),
    db(`student_notifications?select=id,text,read,created_at&student_id=eq.${encodeURIComponent(student.id)}&order=created_at.desc&limit=3`).catch(() => []),
    db(`certificates?select=course_id,code&student_id=eq.${encodeURIComponent(student.id)}`).catch(() => []) // migration 013
  ]);

  const progressMap = {};
  for (const p of Array.isArray(progressRows) ? progressRows : []) progressMap[p.lesson_id] = p;
  const approvedCourseIds = new Set(
    (enrollments || []).filter((e) => e.item_type === "course" && isActiveEnrollment(e)).map((e) => e.course_id)
  );
  const enrolledCount = approvedCourseIds.size;
  const openSemesters = (enrollments || []).filter((e) => e.item_type === "semester" && isActiveEnrollment(e)).length;
  const waitingCount = (enrollments || []).filter((e) => e.status === "waiting").length;

  // real numbers for the dashboard: lessons done, time learned, this week
  const lessonById = {};
  for (const l of lessons || []) lessonById[l.id] = l;
  const doneRows = (progressRows || []).filter((p) => p.completed_at && lessonById[p.lesson_id]);
  const weekAgo = Date.now() - 7 * 86400000;
  const lessonsDone = doneRows.length;
  const secondsLearned = doneRows.reduce((a, p) => a + Number(lessonById[p.lesson_id].duration_sec || 0), 0);
  const doneThisWeek = doneRows.filter((p) => new Date(p.completed_at).getTime() >= weekAgo).length;
  const certByCourse = new Set((certs || []).map((c) => c.course_id));
  const myCourses = [];

  let completedCourses = 0;
  let continueLesson = null;
  const byCourse = {};
  for (const c of courses || []) {
    const cLessons = (lessons || []).filter((l) => l.course_id === c.id);
    const done = cLessons.filter((l) => progressMap[l.id] && progressMap[l.id].completed_at).length;
    byCourse[c.id] = { total: cLessons.length, completed: done };
    const enr = (enrollments || []).find((e) => e.item_type === "course" && e.course_id === c.id);
    if (enr && (enr.status === "waiting" || approvedCourseIds.has(c.id))) {
      const nextL = cLessons.find((l) => !progressMap[l.id] || !progressMap[l.id].completed_at) || cLessons[0];
      myCourses.push({
        id: c.id,
        slug: c.slug,
        title: c.title,
        cover_url: c.cover_url,
        status: approvedCourseIds.has(c.id) ? "active" : "waiting",
        total: cLessons.length,
        completed: done,
        percent: cLessons.length ? Math.round((done / cLessons.length) * 100) : 0,
        next_lesson_id: nextL ? nextL.id : null,
        certificate: certByCourse.has(c.id)
      });
    }
    if (approvedCourseIds.has(c.id)) {
      if (cLessons.length > 0 && done === cLessons.length) completedCourses++;
      if (!continueLesson && cLessons.length > 0) {
        const next = cLessons.find((l) => !progressMap[l.id] || !progressMap[l.id].completed_at) || cLessons[0];
        const pct = Math.round((done / cLessons.length) * 100);
        continueLesson = {
          course_id: c.id,
          course_slug: c.slug,
          course_title: c.title,
          cover_url: c.cover_url,
          lesson_id: next.id,
          lesson_title: next.title,
          completed: done,
          total: cLessons.length,
          percent: pct
        };
      }
    }
  }

  return {
    student: {
      id: student.id,
      email: student.email,
      full_name: student.full_name,
      phone: student.phone,
      college: student.college,
      student_code: student.student_code
    },
    enrollments: enrollments || [],
    progressList: progressRows || [],
    progressByCourse: byCourse,
    progressSummary: {
      enrolledCourses: enrolledCount,
      completedCourses,
      lessonsDone,
      secondsLearned,
      doneThisWeek,
      certificates: (certs || []).length,
      openSemesters,
      waitingCount,
      continueLesson
    },
    myCourses,
    latestNotifications: latest || [],
    notificationsUnread: Array.isArray(unread) ? unread.length : 0,
    maxDevices: settings ? settings.max_devices : 2,
    deviceHash
  };
}

async function getMe(req) {
  const s = await getSettings();
  const ctx = await requireStudent(req);
  return buildMePayload(ctx.student, ctx.deviceHash, s);
}

// ---------- Reviews & certificates (migration 013) ----------
function makeCertCode() {
  const part = () => Array.from({ length: 4 }, () => CODE_CHARS[crypto.randomInt(CODE_CHARS.length)]).join("");
  return `KLC-${part()}-${part()}`;
}

// "Sita Rai" → "Sita R." (reviews never show a full name or email)
function shortName(full) {
  const parts = String(full || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Student";
  return parts.length === 1 ? parts[0].slice(0, 30) : `${parts[0].slice(0, 30)} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

function ratingOf(reviews) {
  const list = reviews || [];
  const bars = [5, 4, 3, 2, 1].map((n) => list.filter((r) => Number(r.stars) === n).length);
  if (!list.length) return { avg: 0, count: 0, bars };
  const sum = list.reduce((a, r) => a + Number(r.stars || 0), 0);
  return { avg: Math.round((sum / list.length) * 10) / 10, count: list.length, bars };
}

// Columns added by migration 011. Before it is run, the page still works without them.
const COURSE_EXTRA = ",tagline,old_price,starts_on";
const LESSON_EXTRA = ",source,channel_name,channel_url";
async function dbTry(withExtra, withoutExtra) {
  try {
    return await db(withExtra);
  } catch {
    return typeof withoutExtra === "function" ? withoutExtra() : db(withoutExtra);
  }
}

// "other" = someone else's public YouTube video: anyone can watch it, it is never sold
function isOtherVideo(l) {
  return Boolean(l) && l.source === "other" && l.kind === "video";
}

// a course made only of other channels' videos is always Free
function coursePrice(course, lessons) {
  const ls = lessons || [];
  if (ls.length && ls.every(isOtherVideo)) return 0;
  return Math.max(0, Number(course.price || 0));
}

async function getCatalog() {
  const settings = await getSettings();
  if (!settings.enabled) {
    return { enabled: false, courses: [], semesters: [] };
  }
  const courseCols = "id,slug,title,description,cover_url,price,access_days,sort";
  const lessonCols = "id,course_id,chapter_id,title,kind,duration_sec,free_preview,sort";
  const [courses, chapters, lessons, subjects, files, faq, prof, legalPages, studyRows] = await Promise.all([
    dbTry(
      `learn_courses?select=${courseCols}${COURSE_EXTRA}&published=is.true&order=sort.asc,created_at.asc`,
      `learn_courses?select=${courseCols}&published=is.true&order=sort.asc,created_at.asc`
    ),
    db("course_chapters?select=id,course_id,title,sort&order=sort.asc,created_at.asc"),
    // NEVER select youtube_id or file_path in the public catalog
    dbTry(
      `course_lessons?select=${lessonCols}${LESSON_EXTRA}&order=sort.asc,created_at.asc`,
      `course_lessons?select=${lessonCols}&order=sort.asc,created_at.asc`
    ),
    db("study_subjects?select=id,semester,name&published=is.true&order=semester.asc,sort.asc").catch(() => []),
    db("study_files?select=id,semester&published=is.true").catch(() => []),
    db("learn_faq?select=id,question,answer&published=is.true&order=sort.asc,created_at.asc").catch(() => []),
    db("profile?select=whatsapp,phone,name,photo_url,roles,about&limit=1").catch(() => []),
    db("site_pages?select=slug,title&in_footer=is.true&order=sort.asc").catch(() => []),
    db("study_settings?select=enabled&id=eq.1").catch(() => [])
  ]);
  // star ratings (migration 013) and how many students joined — real numbers only
  const [allReviews, allEnr] = await Promise.all([
    db("course_reviews?select=course_id,stars&hidden=is.false").catch(() => []),
    db("enrollments?select=course_id&item_type=eq.course&status=eq.approved").catch(() => [])
  ]);

  const safeCourses = (courses || []).map((c) => {
    const ch = (chapters || []).filter((x) => x.course_id === c.id);
    const ls = (lessons || []).filter((x) => x.course_id === c.id);
    const totalDuration = ls.reduce((sum, x) => sum + Number(x.duration_sec || 0), 0);
    const price = coursePrice(c, ls);
    return {
      ...c,
      price,
      old_price: price && Number(c.old_price || 0) > price ? Number(c.old_price) : 0,
      tagline: c.tagline || "",
      starts_on: c.starts_on || null,
      public_count: ls.filter(isOtherVideo).length,
      rating: ratingOf((allReviews || []).filter((r) => r.course_id === c.id)),
      students: (allEnr || []).filter((e) => e.course_id === c.id).length,
      lesson_count: ls.length,
      total_duration_sec: totalDuration,
      chapters: ch.map((chap) => ({
        ...chap,
        lessons: ls.filter((l) => l.chapter_id === chap.id)
      })),
      unassigned_lessons: ls.filter((l) => !l.chapter_id)
    };
  });

  const semesters = SEMESTERS.map((n) => ({
    semester: n,
    subjects_count: (subjects || []).filter((s) => s.semester === n).length,
    files_count: (files || []).filter((f) => f.semester === n).length
  }));

  const courseIds = new Set(safeCourses.map((c) => c.id));
  const shown = (lessons || []).filter((l) => courseIds.has(l.course_id));
  const p = (prof && prof[0]) || {};
  const wa = String(p.whatsapp || p.phone || "").replace(/[^\d]/g, "").slice(0, 15);
  return {
    enabled: true,
    courses: safeCourses,
    semesters,
    // numbers for the boxes on the Learn page — counted from real courses, never made up
    stats: {
      courses: safeCourses.length,
      lessons: shown.length,
      total_duration_sec: shown.reduce((sum, x) => sum + Number(x.duration_sec || 0), 0),
      free_videos: shown.filter(isOtherVideo).length
    },
    faq: (faq || []).map((f) => ({ id: f.id, question: f.question, answer: f.answer })),
    // BCA Notes card: only when Notes are switched on in Admin and at least one file is there
    notes: {
      enabled: Boolean(studyRows && studyRows[0] && studyRows[0].enabled) && (files || []).length > 0,
      files: (files || []).length,
      semesters: semesters.filter((s) => s.files_count > 0).map((s) => s.semester)
    },
    whatsapp: wa.length >= 7 ? wa : "",
    legal: legalPages || [],
    // "Your teacher" box on the Learn page — from Admin → Profile
    teacher: {
      name: p.name || "Kalam Kumar Chaudhary",
      photo_url: p.photo_url || "",
      roles: Array.isArray(p.roles) ? p.roles.slice(0, 5) : [],
      about: String(p.about || "").split(/\n\s*\n/)[0].slice(0, 320)
    }
  };
}

async function getCourse(slug, req) {
  const settings = await requireEnabled();
  const clean = String(slug || "").trim();
  if (!clean) throw httpError(400, "Course not specified.");
  const col = /^[0-9a-f-]{36}$/i.test(clean) ? "id" : "slug";
  const cCols = "id,slug,title,description,cover_url,price,access_days,published,updated_at";
  const cWhere = `${col}=eq.${encodeURIComponent(clean)}&published=is.true&limit=1`;
  const rows = await dbTry(
    `learn_courses?select=${cCols}${COURSE_EXTRA},what_you_learn,requirements,certificate_on&${cWhere}`,
    () => dbTry(`learn_courses?select=${cCols}${COURSE_EXTRA}&${cWhere}`, `learn_courses?select=${cCols}&${cWhere}`)
  );
  const course = rows && rows[0];
  if (!course) throw httpError(404, "Course not found.");

  const [chapters, lessons] = await Promise.all([
    db(`course_chapters?select=id,course_id,title,sort&course_id=eq.${course.id}&order=sort.asc,created_at.asc`),
    // NO youtube_id or file_path returned here (channel name/link of an "other" video is public credit)
    dbTry(
      `course_lessons?select=id,course_id,chapter_id,title,kind,duration_sec,free_preview,sort${LESSON_EXTRA}&course_id=eq.${course.id}&order=sort.asc,created_at.asc`,
      `course_lessons?select=id,course_id,chapter_id,title,kind,duration_sec,free_preview,sort&course_id=eq.${course.id}&order=sort.asc,created_at.asc`
    )
  ]);

  let enrollment = null;
  let progress = [];
  const ctx = await optionalStudent(req);
  if (ctx) {
    const [enr, prog] = await Promise.all([
      db(`enrollments?select=*&student_id=eq.${encodeURIComponent(ctx.student.id)}&item_type=eq.course&course_id=eq.${course.id}&limit=1`),
      db(`lesson_progress?select=lesson_id,completed_at,position_sec&student_id=eq.${encodeURIComponent(ctx.student.id)}`)
    ]);
    enrollment = (enr && enr[0]) || null;
    const ids = new Set((lessons || []).map((l) => l.id));
    progress = (prog || []).filter((p) => ids.has(p.lesson_id));
  }

  // reviews, students, teacher, my review / certificate (migration 013 — empty before it is run)
  const [revRows, enrCount, prof, mine, myCert] = await Promise.all([
    db(`course_reviews?select=id,student_id,stars,body,created_at&course_id=eq.${course.id}&hidden=is.false&order=created_at.desc&limit=200`).catch(() => []),
    db(`enrollments?select=id&item_type=eq.course&status=eq.approved&course_id=eq.${course.id}`).catch(() => []),
    db("profile?select=name,photo_url,roles&limit=1").catch(() => []),
    ctx ? db(`course_reviews?select=stars,body,hidden&course_id=eq.${course.id}&student_id=eq.${encodeURIComponent(ctx.student.id)}&limit=1`).catch(() => []) : [],
    ctx ? db(`certificates?select=code,issued_at&course_id=eq.${course.id}&student_id=eq.${encodeURIComponent(ctx.student.id)}&limit=1`).catch(() => []) : []
  ]);
  const authorIds = Array.from(new Set((revRows || []).slice(0, 30).map((r) => r.student_id)));
  const authors = authorIds.length
    ? await db(`students?select=id,full_name&id=in.(${authorIds.map(encodeURIComponent).join(",")})`).catch(() => [])
    : [];
  const nameOf = new Map((authors || []).map((a) => [a.id, shortName(a.full_name)]));
  const p = (prof && prof[0]) || {};

  return {
    course: {
      ...course,
      price: coursePrice(course, lessons),
      old_price: coursePrice(course, lessons) && Number(course.old_price || 0) > coursePrice(course, lessons) ? Number(course.old_price) : 0,
      tagline: course.tagline || "",
      starts_on: course.starts_on || null,
      what_you_learn: Array.isArray(course.what_you_learn) ? course.what_you_learn : [],
      requirements: Array.isArray(course.requirements) ? course.requirements : [],
      certificate_on: course.certificate_on !== false && course.certificate_on !== undefined,
      rating: ratingOf(revRows),
      students: (enrCount || []).length,
      lesson_count: (lessons || []).length,
      total_duration_sec: (lessons || []).reduce((sum, x) => sum + Number(x.duration_sec || 0), 0),
      chapters: (chapters || []).map((ch) => ({
        ...ch,
        lessons: (lessons || []).filter((l) => l.chapter_id === ch.id)
      })),
      unassigned_lessons: (lessons || []).filter((l) => !l.chapter_id)
    },
    payment: {
      qr_url: settings.payment_qr_url,
      note: settings.payment_note
    },
    enrollment,
    progress,
    teacher: { name: p.name || "Kalam Kumar Chaudhary", photo_url: p.photo_url || "", roles: Array.isArray(p.roles) ? p.roles.slice(0, 3) : [] },
    reviews: (revRows || []).slice(0, 30).map((r) => ({ id: r.id, name: nameOf.get(r.student_id) || "Student", stars: r.stars, body: r.body, created_at: r.created_at })),
    my_review: mine && mine[0] ? { stars: mine[0].stars, body: mine[0].body, hidden: Boolean(mine[0].hidden) } : null,
    my_certificate: myCert && myCert[0] ? myCert[0] : null
  };
}

// ---------- Reviews ----------
async function saveReview(student, b) {
  await requireEnabled();
  const cid = uuid(b.course_id);
  const stars = Math.floor(Number(b.stars));
  if (!(stars >= 1 && stars <= 5)) throw httpError(400, "Choose 1 to 5 stars.");
  const body = str(b.body, 1000);
  const enr = await db(`enrollments?select=status,expires_at&student_id=eq.${encodeURIComponent(student.id)}&item_type=eq.course&course_id=eq.${cid}&limit=1`);
  if (!enr || !isActiveEnrollment(enr[0])) throw httpError(403, "Only students who joined this course can write a review.");
  const existing = await db(`course_reviews?select=id&course_id=eq.${cid}&student_id=eq.${encodeURIComponent(student.id)}&limit=1`);
  if (existing && existing[0]) {
    await db(`course_reviews?id=eq.${existing[0].id}`, { method: "PATCH", body: { stars, body }, prefer: "return=minimal" });
  } else {
    await db("course_reviews", { method: "POST", body: { course_id: cid, student_id: student.id, stars, body }, prefer: "return=minimal" });
  }
  return { ok: true };
}

// ---------- Certificates ----------
async function issueCertificate(student, b) {
  await requireEnabled();
  const cid = uuid(b.course_id);
  const old = await db(`certificates?select=*&student_id=eq.${encodeURIComponent(student.id)}&course_id=eq.${cid}&limit=1`);
  if (old && old[0]) return old[0];

  const cRows = await db(`learn_courses?select=id,title,published,certificate_on,certificate_title&id=eq.${cid}&limit=1`);
  const course = cRows && cRows[0];
  if (!course || !course.published) throw httpError(404, "Course not found.");
  if (course.certificate_on === false) throw httpError(403, "This course does not give a certificate.");

  const [lessons, prog, enr] = await Promise.all([
    db(`course_lessons?select=id,duration_sec&course_id=eq.${cid}`),
    db(`lesson_progress?select=lesson_id,completed_at&student_id=eq.${encodeURIComponent(student.id)}`),
    db(`enrollments?select=status,expires_at&student_id=eq.${encodeURIComponent(student.id)}&item_type=eq.course&course_id=eq.${cid}&limit=1`)
  ]);
  if (!enr || !isActiveEnrollment(enr[0])) throw httpError(403, "Join this course first.");
  if (!lessons || !lessons.length) throw httpError(400, "This course has no lessons yet.");
  const done = new Set((prog || []).filter((x) => x.completed_at).map((x) => x.lesson_id));
  const left = lessons.filter((l) => !done.has(l.id)).length;
  if (left) throw httpError(400, `Finish all lessons first — ${left} ${left === 1 ? "lesson is" : "lessons are"} left.`);

  const name = String(student.full_name || "").trim() || String(student.email || "").split("@")[0];
  const row = {
    student_id: student.id,
    course_id: cid,
    student_name: name.slice(0, 120),
    course_title: (String(course.certificate_title || "").trim() || course.title).slice(0, 180),
    lessons: lessons.length,
    duration_sec: lessons.reduce((a, l) => a + Number(l.duration_sec || 0), 0)
  };
  for (let i = 0; i < 5; i++) {
    try {
      const rows = await db("certificates", { method: "POST", body: { ...row, code: makeCertCode() }, prefer: "return=representation" });
      return rows[0];
    } catch (err) {
      if (i === 4) throw err; // very rare: same code twice — try a new one
    }
  }
  return null;
}

async function myCertificates(student) {
  return db(`certificates?select=code,course_id,course_title,student_name,lessons,duration_sec,issued_at&student_id=eq.${encodeURIComponent(student.id)}&order=issued_at.desc`).catch(() => []);
}

// public check: anyone with the code (QR) can see it is real
async function verifyCertificate(codeRaw) {
  const code = String(codeRaw || "").trim().toUpperCase();
  if (!/^KLC-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code)) throw httpError(400, "That does not look like a certificate ID (KLC-XXXX-XXXX).");
  const rows = await db(`certificates?select=code,student_name,course_title,lessons,duration_sec,issued_at&code=eq.${code}&limit=1`).catch(() => []);
  if (!rows || !rows[0]) throw httpError(404, "No certificate has this ID.");
  return { valid: true, ...rows[0] };
}

async function handlePaymentUpload(student, b) {
  await requireEnabled();
  if (b && b.path) {
    return uploadService.verifyUpload("payments", b.path, student.id);
  }
  return uploadService.signUpload("payments", b && b.size, b && b.type, student.id);
}

async function upsertEnrollment(filterQuery, insertBody, updateBody) {
  const existing = await db(`enrollments?select=*&${filterQuery}&limit=1`);
  if (Array.isArray(existing) && existing[0]) {
    const updated = await db(`enrollments?id=eq.${existing[0].id}`, {
      method: "PATCH",
      body: updateBody,
      prefer: "return=representation"
    });
    return updated[0];
  }
  const inserted = await db("enrollments", {
    method: "POST",
    body: insertBody,
    prefer: "return=representation"
  });
  return inserted[0];
}

async function enroll(student, b) {
  await requireEnabled();
  const promo = str(b.promo_code, 40).toUpperCase();
  const message = str(b.message, 500);

  if (b.course_id) {
    const courseId = uuid(b.course_id);
    const rows = await db(`learn_courses?select=id,slug,title,price,access_days,published&id=eq.${courseId}&published=is.true&limit=1`);
    const course = rows && rows[0];
    if (!course) throw httpError(404, "Course not found.");

    const existing = await db(
      `enrollments?select=*&student_id=eq.${encodeURIComponent(student.id)}&item_type=eq.course&course_id=eq.${courseId}&limit=1`
    );
    if (existing && existing[0]) {
      if (existing[0].status === "off") {
        throw httpError(403, "Kalam turned this off for your account. Contact Kalam.");
      }
      if (isActiveEnrollment(existing[0])) {
        return { ok: true, enrollment: existing[0], autoApproved: true };
      }
    }

    const filter = `student_id=eq.${encodeURIComponent(student.id)}&item_type=eq.course&course_id=eq.${courseId}`;
    if (Number(course.price) === 0) {
      const now = new Date();
      const expires = course.access_days ? new Date(now.getTime() + Number(course.access_days) * 86400000).toISOString() : null;
      const fields = {
        student_id: student.id,
        item_type: "course",
        course_id: courseId,
        semester: null,
        status: "approved",
        payment_path: "",
        amount: 0,
        promo_code: promo,
        message,
        admin_note: "",
        approved_at: now.toISOString(),
        expires_at: expires
      };
      const enrollment = await upsertEnrollment(filter, fields, fields);
      await db("student_notifications", {
        method: "POST",
        body: { student_id: student.id, text: `Course unlocked: ${course.title}` },
        prefer: "return=minimal"
      }).catch(() => { });
      return { ok: true, enrollment, autoApproved: true };
    }

    const paymentPath = String(b.payment_path || "").trim();
    const validPath = new RegExp(`^${student.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/[0-9a-f-]{36}\\.(jpg|png|webp)$`, "i").test(paymentPath);
    if (!validPath) {
      throw httpError(400, "Please upload your payment screenshot first.");
    }

    const fields = {
      student_id: student.id,
      item_type: "course",
      course_id: courseId,
      semester: null,
      status: "waiting",
      payment_path: paymentPath,
      amount: Number(course.price),
      promo_code: promo,
      message,
      admin_note: "",
      approved_at: null,
      expires_at: null
    };
    const enrollment = await upsertEnrollment(filter, fields, fields);
    await notifyTelegram(`New portal request: ${student.full_name || student.email} — ${course.title} (Rs ${course.price})`);
    return { ok: true, enrollment };
  }

  if (b.semester != null) {
    const sem = Number(b.semester);
    if (!Number.isInteger(sem) || sem < 1 || sem > 8) {
      throw httpError(400, "Choose a semester between 1 and 8.");
    }
    const filter = `student_id=eq.${encodeURIComponent(student.id)}&item_type=eq.semester&semester=eq.${sem}`;
    const existing = await db(`enrollments?select=*&${filter}&limit=1`);
    if (existing && existing[0]) {
      if (existing[0].status === "off") {
        throw httpError(403, "Kalam turned this off for your account. Contact Kalam.");
      }
      if (isActiveEnrollment(existing[0])) {
        return { ok: true, enrollment: existing[0], autoApproved: true };
      }
    }
    const fields = {
      student_id: student.id,
      item_type: "semester",
      course_id: null,
      semester: sem,
      status: "waiting",
      payment_path: "",
      amount: 0,
      promo_code: "",
      message,
      admin_note: "",
      approved_at: null,
      expires_at: null
    };
    const enrollment = await upsertEnrollment(filter, fields, fields);
    await notifyTelegram(`New portal request: ${student.full_name || student.email} — BCA Semester ${sem}`);
    return { ok: true, enrollment };
  }

  throw httpError(400, "Specify a course or semester.");
}

async function getLesson(student, courseKey, lessonId) {
  await requireEnabled();
  const lid = uuid(lessonId);
  const rows = await db(`course_lessons?select=*&id=eq.${lid}&limit=1`);
  const lesson = rows && rows[0];
  if (!lesson) throw httpError(404, "Lesson not found.");

  if (courseKey) {
    const clean = String(courseKey).trim();
    const col = /^[0-9a-f-]{36}$/i.test(clean) ? "id" : "slug";
    const cRows = await db(`learn_courses?select=id,published&${col}=eq.${encodeURIComponent(clean)}&limit=1`);
    if (!cRows || !cRows[0] || !cRows[0].published || cRows[0].id !== lesson.course_id) {
      throw httpError(404, "Lesson not found in this course.");
    }
  } else {
    const cRows = await db(`learn_courses?select=id,published&id=eq.${lesson.course_id}&limit=1`);
    if (!cRows || !cRows[0] || !cRows[0].published) throw httpError(404, "Course not available.");
  }

  // someone else's public YouTube video: anyone can watch it, no log in needed
  if (isOtherVideo(lesson)) {
    let prog = null;
    if (student) {
      const pr = await db(
        `lesson_progress?select=completed_at,position_sec&student_id=eq.${encodeURIComponent(student.id)}&lesson_id=eq.${lid}&limit=1`
      ).catch(() => []);
      prog = pr && pr[0];
    }
    return {
      id: lesson.id,
      course_id: lesson.course_id,
      chapter_id: lesson.chapter_id,
      title: lesson.title,
      kind: "video",
      source: "other",
      channel_name: lesson.channel_name || "",
      channel_url: lesson.channel_url || "",
      duration_sec: lesson.duration_sec,
      free_preview: true,
      position_sec: Number((prog && prog.position_sec) || 0),
      completed: Boolean(prog && prog.completed_at),
      youtube_id: lesson.youtube_id,
      file_url: ""
    };
  }

  // my own videos and files: log in first
  if (!student) throw httpError(401, "Log in to watch this lesson.");

  if (!lesson.free_preview) {
    const enrRows = await db(
      `enrollments?select=id,status,expires_at&student_id=eq.${encodeURIComponent(student.id)}&item_type=eq.course&course_id=eq.${lesson.course_id}&limit=1`
    );
    if (!enrRows || !isActiveEnrollment(enrRows[0])) {
      throw httpError(403, "Buy or ask for this course first.");
    }
  }

  const progRows = await db(
    `lesson_progress?select=completed_at,position_sec&student_id=eq.${encodeURIComponent(student.id)}&lesson_id=eq.${lid}&limit=1`
  );
  const prog = progRows && progRows[0];
  const out = {
    id: lesson.id,
    course_id: lesson.course_id,
    chapter_id: lesson.chapter_id,
    title: lesson.title,
    kind: lesson.kind,
    source: "own",
    duration_sec: lesson.duration_sec,
    free_preview: Boolean(lesson.free_preview),
    position_sec: Number((prog && prog.position_sec) || 0),
    completed: Boolean(prog && prog.completed_at),
    youtube_id: lesson.kind === "video" ? lesson.youtube_id : "",
    file_url: ""
  };
  if (lesson.kind === "pdf" && lesson.file_path) {
    out.file_url = await signedObjectUrl("course-files", lesson.file_path, LINK_SECONDS);
  }
  return out;
}

async function saveProgress(student, b) {
  await requireEnabled();
  const lid = uuid(b.lesson_id);
  const rows = await db(`course_lessons?select=id,course_id,duration_sec,free_preview&id=eq.${lid}&limit=1`);
  const lesson = rows && rows[0];
  if (!lesson) throw httpError(404, "Lesson not found.");

  if (!lesson.free_preview) {
    const enrRows = await db(
      `enrollments?select=id,status,expires_at&student_id=eq.${encodeURIComponent(student.id)}&item_type=eq.course&course_id=eq.${lesson.course_id}&limit=1`
    );
    if (!enrRows || !isActiveEnrollment(enrRows[0])) {
      throw httpError(403, "Buy or ask for this course first.");
    }
  }

  const pos = Math.max(0, Math.floor(Number(b.position_sec || 0)));
  const existing = await db(
    `lesson_progress?select=completed_at,position_sec&student_id=eq.${encodeURIComponent(student.id)}&lesson_id=eq.${lid}&limit=1`
  );
  const prev = existing && existing[0];
  const autoDone = Number(lesson.duration_sec) > 0 && pos >= Math.floor(Number(lesson.duration_sec) * 0.9);
  let completedAt = prev ? prev.completed_at : null;
  if (b.completed === true || autoDone) {
    completedAt = completedAt || new Date().toISOString();
  } else if (b.completed === false) {
    completedAt = null;
  }

  const body = { student_id: student.id, lesson_id: lid, position_sec: pos, completed_at: completedAt };
  if (prev) {
    await db(`lesson_progress?student_id=eq.${encodeURIComponent(student.id)}&lesson_id=eq.${lid}`, {
      method: "PATCH",
      body: { position_sec: pos, completed_at: completedAt },
      prefer: "return=minimal"
    });
  } else {
    await db("lesson_progress", { method: "POST", body, prefer: "return=minimal" });
  }
  return { ok: true, position_sec: pos, completed: Boolean(completedAt), completed_at: completedAt };
}

async function getNotesForSemester(student, semRaw) {
  await requireEnabled();
  const sem = Number(semRaw);
  if (!Number.isInteger(sem) || sem < 1 || sem > 8) throw httpError(400, "Choose a semester (1 to 8).");
  const enr = await db(
    `enrollments?select=id,status,expires_at&student_id=eq.${encodeURIComponent(student.id)}&item_type=eq.semester&semester=eq.${sem}&limit=1`
  );
  if (!enr || !isActiveEnrollment(enr[0])) {
    throw httpError(403, `Ask for access to Semester ${sem} first.`);
  }
  const [subjects, files] = await Promise.all([
    db(`study_subjects?select=id,semester,name&semester=eq.${sem}&published=is.true&order=sort.asc,created_at.asc`),
    db(`study_files?select=id,semester,subject_id,kind,title,exam_year,file_type&semester=eq.${sem}&published=is.true&order=sort.asc,created_at.asc`)
  ]);
  return { semester: sem, subjects: subjects || [], files: files || [] };
}

async function getNoteLink(student, fileId) {
  await requireEnabled();
  const fid = uuid(fileId);
  const files = await db(`study_files?select=id,semester,file_path,published&id=eq.${fid}&limit=1`);
  const f = files && files[0];
  if (!f || !f.published) throw httpError(404, "This file was removed.");

  const enr = await db(
    `enrollments?select=id,status,expires_at&student_id=eq.${encodeURIComponent(student.id)}&item_type=eq.semester&semester=eq.${f.semester}&limit=1`
  );
  if (!enr || !isActiveEnrollment(enr[0])) {
    throw httpError(403, `Your account does not have open access to Semester ${f.semester}.`);
  }
  return { url: await signedObjectUrl("study-notes", f.file_path, LINK_SECONDS), seconds: LINK_SECONDS };
}

async function getDevices(student, currentHash) {
  const rows = await db(`student_devices?select=id,device_hash,user_agent,created_at,last_seen_at&student_id=eq.${encodeURIComponent(student.id)}&order=last_seen_at.desc`);
  return (rows || []).map((d) => ({
    id: d.id,
    user_agent: d.user_agent,
    created_at: d.created_at,
    last_seen_at: d.last_seen_at,
    is_current: d.device_hash === currentHash
  }));
}

async function logoutDevice(student, deviceRowId) {
  await db(`student_devices?id=eq.${uuid(deviceRowId)}&student_id=eq.${encodeURIComponent(student.id)}`, { method: "DELETE" });
  return { ok: true };
}

async function updateProfile(student, b) {
  const fullName = str(b.full_name, 120);
  if (fullName.length < 2) throw httpError(400, "Please enter your full name.");
  const phone = str(b.phone, 30);
  if (phone && !/^[+\d][\d\s-]{6,29}$/.test(phone)) throw httpError(400, "Phone can only have numbers, spaces, - and +.");
  const college = str(b.college, 150);
  const body = { full_name: fullName, phone, college };
  // migration 015: address + semester (sent only by the new Profile page)
  if (b.address !== undefined) body.address = str(b.address, 200);
  if (b.semester !== undefined) {
    const sem = Number(b.semester);
    body.semester = Number.isInteger(sem) && sem >= 1 && sem <= 8 ? sem : null;
  }
  let rows;
  try {
    rows = await db(`students?id=eq.${encodeURIComponent(student.id)}`, { method: "PATCH", body, prefer: "return=representation" });
  } catch (err) {
    if (!("address" in body) && !("semester" in body)) throw err;
    delete body.address; // before 015 is run: save the old fields only
    delete body.semester;
    rows = await db(`students?id=eq.${encodeURIComponent(student.id)}`, { method: "PATCH", body, prefer: "return=representation" });
  }
  return { student: (rows && rows[0]) || student };
}

// ---------- Help page, suggestions, receipts (migration 015) ----------
async function getSupport() {
  const rows = await db("profile?select=whatsapp,email,support_email,support_hours,help_topics&id=eq.1").catch(() =>
    db("profile?select=whatsapp,email&id=eq.1").catch(() => [])
  );
  const p = rows[0] || {};
  const pages = await db("site_pages?select=slug,title,updated_at&order=sort.asc").catch(() => []);
  const topics = (Array.isArray(p.help_topics) && p.help_topics.length ? p.help_topics : [
    "📘 · Course doubt · Stuck on a lesson, code not working, or a question about the topic.",
    "💳 · Payment & access · Paid but not opened, promo code, or access ending.",
    "🔐 · Login & technical · Email code, password, device limit, or a video not playing.",
    "🧭 · Career & guidance · Which course next, BCA projects, or internship advice."
  ]).map((line) => {
    const [icon, title, text] = String(line).split("·").map((x) => x.trim());
    return text === undefined ? { icon: "💬", title: icon || "", text: title || "" } : { icon, title, text };
  }).filter((t) => t.title);
  return {
    whatsapp: String(p.whatsapp || "").replace(/[^\d]/g, ""),
    email: p.support_email || p.email || "",
    hours: p.support_hours || "",
    topics,
    pages
  };
}

const SUGGEST_TOPICS = ["New course", "Videos", "Portal", "Other"];
async function sendSuggestion(student, b, req) {
  await rateLimitPortal(req, "suggestion");
  const topic = SUGGEST_TOPICS.includes(b.topic) ? b.topic : "Other";
  const text = str(b.text, 1000);
  if (text.length < 10) throw httpError(400, "Write a little more (at least 10 letters).");
  const name = (str(student.full_name, 100) || String(student.email || "").split("@")[0] || "Student").padEnd(2, ".");
  const row = { name, email: str(student.email, 150), subject: `💡 Suggestion — ${topic} (${student.student_code || "student"})`, message: text };
  await db("messages", { method: "POST", body: { ...row, ip_hash: "" }, prefer: "return=minimal" });
  await notifyTelegram(`💡 New suggestion (${topic})\n${row.name} · ${row.email}\n\n${text}`);
  return { ok: true };
}

// one receipt: only the student's own approved, paid request
async function getReceipt(student, idRaw) {
  const id = uuid(idRaw);
  const rows = await db(`enrollments?select=*&id=eq.${id}&student_id=eq.${encodeURIComponent(student.id)}&limit=1`);
  const e = rows && rows[0];
  if (!e || e.status !== "approved" || !e.receipt_no) throw httpError(404, "No receipt for this payment yet.");
  let item = `BCA Semester ${e.semester} notes`;
  let access = "";
  if (e.item_type === "course" && e.course_id) {
    const c = await db(`learn_courses?select=title&id=eq.${e.course_id}&limit=1`).catch(() => []);
    item = (c && c[0] && c[0].title) || "Course";
  }
  if (e.expires_at && e.approved_at) {
    const days = Math.round((new Date(e.expires_at) - new Date(e.approved_at)) / 86400000);
    access = days >= 360 ? "1 year" : days >= 28 ? `${Math.round(days / 30)} months` : `${days} days`;
  } else access = "No end date";
  const prof = await db("profile?select=name,whatsapp,location,receipt_name,receipt_address&id=eq.1").catch(() => []);
  const p = prof[0] || {};
  return {
    receipt_no: e.receipt_no,
    approved_at: e.approved_at,
    created_at: e.created_at,
    item,
    access,
    amount: Number(e.amount) || 0,
    promo_code: e.promo_code || "",
    student: { full_name: student.full_name || "", email: student.email, phone: student.phone || "", code: student.student_code || "" },
    issuer: {
      name: p.receipt_name || "Kalam. Learn",
      address: p.receipt_address || p.location || "Itahari, Nepal",
      whatsapp: p.whatsapp || "",
      signed_by: p.name || "Kalam Kumar Chaudhary"
    }
  };
}

async function getNotifications(student) {
  return db(`student_notifications?select=*&student_id=eq.${encodeURIComponent(student.id)}&order=created_at.desc&limit=50`);
}

async function markNotificationsRead(student) {
  await db(`student_notifications?student_id=eq.${encodeURIComponent(student.id)}&read=is.false`, {
    method: "PATCH",
    body: { read: true },
    prefer: "return=minimal"
  });
  return { ok: true };
}

// ---------- Admin Portal Management (only after requireSuperadmin) ----------

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70) || "course-" + crypto.randomBytes(3).toString("hex");
}

async function adminPortal(action, q, b) {
  if (action === "requests") {
    const [enrollments, students, courses] = await Promise.all([
      db("enrollments?select=*&order=created_at.desc"),
      db("students?select=id,email,full_name,student_code,phone,college"),
      db("learn_courses?select=id,title,price")
    ]);
    const stMap = Object.fromEntries((students || []).map((s) => [s.id, s]));
    const cMap = Object.fromEntries((courses || []).map((c) => [c.id, c]));
    return (enrollments || []).map((e) => {
      const st = stMap[e.student_id] || {};
      const c = e.course_id ? cMap[e.course_id] : null;
      return {
        ...e,
        student_name: st.full_name || st.email || "Student",
        student_email: st.email || "",
        student_code: st.student_code || "",
        item_label: e.item_type === "course" ? (c ? c.title : "Course") : `BCA Semester ${e.semester}`,
        course_price: c ? c.price : e.amount
      };
    });
  }

  if (action === "payment-link") {
    const id = uuid(b.id || q.id);
    const rows = await db(`enrollments?select=payment_path&id=eq.${id}&limit=1`);
    const p = rows && rows[0] && rows[0].payment_path;
    if (!p) throw httpError(404, "No payment screenshot for this request.");
    return { url: await signedObjectUrl("payments", p, LINK_SECONDS), seconds: LINK_SECONDS };
  }

  if (action === "approve") {
    const id = uuid(b.id);
    const days = Number(b.days ?? 180);
    if (!APPROVAL_DAYS.includes(days)) throw httpError(400, "Choose 6 months (180), 1 year (365) or no end date (0).");
    const now = new Date();
    const expires = days ? new Date(now.getTime() + days * 86400000).toISOString() : null;
    const rows = await db(`enrollments?id=eq.${id}`, {
      method: "PATCH",
      body: { status: "approved", approved_at: now.toISOString(), expires_at: expires, admin_note: "" },
      prefer: "return=representation"
    });
    const row = rows && rows[0];
    if (!row) throw httpError(404, "Request not found.");
    let label = `BCA Semester ${row.semester}`;
    if (row.item_type === "course" && row.course_id) {
      const c = await db(`learn_courses?select=title&id=eq.${row.course_id}&limit=1`);
      label = (c && c[0] && c[0].title) || "your course";
    }
    await db("student_notifications", {
      method: "POST",
      body: { student_id: row.student_id, text: `✓ Approved: ${label} is now open on your account.` },
      prefer: "return=minimal"
    }).catch(() => { });
    return row;
  }

  if (action === "reject" || action === "turn-off") {
    const id = uuid(b.id);
    const nextStatus = action === "reject" ? "rejected" : "off";
    const note = str(b.note, 500);
    const rows = await db(`enrollments?id=eq.${id}`, {
      method: "PATCH",
      body: { status: nextStatus, ...(note ? { admin_note: note } : {}) },
      prefer: "return=representation"
    });
    const row = rows && rows[0];
    if (!row) throw httpError(404, "Request not found.");
    let label = `BCA Semester ${row.semester}`;
    if (row.item_type === "course" && row.course_id) {
      const c = await db(`learn_courses?select=title&id=eq.${row.course_id}&limit=1`);
      label = (c && c[0] && c[0].title) || "your course";
    }
    const msg =
      action === "reject"
        ? `Request not approved for ${label}${note ? ": " + note : "."}`
        : `Access to ${label} was turned off.`;
    await db("student_notifications", {
      method: "POST",
      body: { student_id: row.student_id, text: msg },
      prefer: "return=minimal"
    }).catch(() => { });
    return row;
  }

  if (action === "students") {
    const [students, enrollments, devices, courses] = await Promise.all([
      db("students?select=*&order=created_at.desc"),
      db("enrollments?select=id,student_id,item_type,course_id,semester,status,expires_at"),
      db("student_devices?select=id,student_id"),
      db("learn_courses?select=id,title")
    ]);
    const cMap = Object.fromEntries((courses || []).map((c) => [c.id, c.title]));
    return (students || []).map((s) => {
      const myEnr = (enrollments || []).filter((e) => e.student_id === s.id);
      const active = myEnr
        .filter(isActiveEnrollment)
        .map((e) => (e.item_type === "course" ? cMap[e.course_id] || "Course" : `Sem ${e.semester}`));
      const devCount = (devices || []).filter((d) => d.student_id === s.id).length;
      return { ...s, access_labels: active, enrollments: myEnr, devices_count: devCount };
    });
  }

  if (action === "block" || action === "unblock") {
    const id = uuid(b.id);
    const blocked = action === "block";
    const rows = await db(`students?id=eq.${id}`, {
      method: "PATCH",
      body: { blocked },
      prefer: "return=representation"
    });
    if (!rows || !rows.length) throw httpError(404, "Student not found.");
    return rows[0];
  }

  if (action === "logout-devices") {
    const id = uuid(b.id);
    await db(`student_devices?student_id=eq.${id}`, { method: "DELETE" });
    return { ok: true };
  }

  if (action === "grant-access") {
    const studentId = uuid(b.student_id);
    const days = Number(b.days ?? 180);
    if (!APPROVAL_DAYS.includes(days)) throw httpError(400, "Bad duration.");
    const now = new Date();
    const expires = days ? new Date(now.getTime() + days * 86400000).toISOString() : null;
    if (b.item_type === "course") {
      const courseId = uuid(b.course_id);
      const fields = {
        student_id: studentId,
        item_type: "course",
        course_id: courseId,
        semester: null,
        status: "approved",
        approved_at: now.toISOString(),
        expires_at: expires
      };
      return upsertEnrollment(
        `student_id=eq.${studentId}&item_type=eq.course&course_id=eq.${courseId}`,
        fields,
        fields
      );
    }
    if (b.item_type === "semester") {
      const sem = Number(b.semester);
      if (!Number.isInteger(sem) || sem < 1 || sem > 8) throw httpError(400, "Bad semester.");
      const fields = {
        student_id: studentId,
        item_type: "semester",
        course_id: null,
        semester: sem,
        status: "approved",
        approved_at: now.toISOString(),
        expires_at: expires
      };
      return upsertEnrollment(
        `student_id=eq.${studentId}&item_type=eq.semester&semester=eq.${sem}`,
        fields,
        fields
      );
    }
    throw httpError(400, "Unknown item type.");
  }

  if (action === "courses") {
    const [courses, chapters, lessons] = await Promise.all([
      db("learn_courses?select=*&order=sort.asc,created_at.asc"),
      db("course_chapters?select=*&order=sort.asc,created_at.asc"),
      db("course_lessons?select=*&order=sort.asc,created_at.asc")
    ]);
    return { courses: courses || [], chapters: chapters || [], lessons: lessons || [] };
  }

  if (action === "save-course") {
    const title = str(b.title, 150);
    if (!title) throw httpError(400, "Course title is required.");
    const slug = slugify(b.slug || title);
    const fields = {
      slug,
      title,
      description: str(b.description, 3000),
      cover_url: str(b.cover_url, 500),
      price: Math.max(0, Math.floor(Number(b.price || 0))),
      access_days: Math.max(0, Math.floor(Number(b.access_days ?? 180))),
      published: Boolean(b.published),
      sort: Number.isFinite(Number(b.sort)) ? Math.floor(Number(b.sort)) : 0
    };
    // migration 013 fields (course page + certificate)
    if (b.what_you_learn !== undefined) fields.what_you_learn = (Array.isArray(b.what_you_learn) ? b.what_you_learn : []).map((x) => str(x, 160)).filter(Boolean).slice(0, 20);
    if (b.requirements !== undefined) fields.requirements = (Array.isArray(b.requirements) ? b.requirements : []).map((x) => str(x, 160)).filter(Boolean).slice(0, 12);
    if (b.certificate_on !== undefined) fields.certificate_on = Boolean(b.certificate_on);
    if (b.certificate_title !== undefined) fields.certificate_title = str(b.certificate_title, 160);
    // migration 011 fields (only sent by the new Admin form)
    if (b.tagline !== undefined) fields.tagline = str(b.tagline, 160);
    if (b.old_price !== undefined) fields.old_price = Math.max(0, Math.floor(Number(b.old_price || 0)));
    if (b.starts_on !== undefined) {
      const d = String(b.starts_on || "").trim();
      if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) throw httpError(400, "Start date must look like 2026-12-10.");
      fields.starts_on = d || null;
    }
    if (b.id) {
      const rows = await db(`learn_courses?id=eq.${uuid(b.id)}`, { method: "PATCH", body: fields, prefer: "return=representation" });
      if (!rows || !rows.length) throw httpError(404, "Course not found.");
      return rows[0];
    }
    const rows = await db("learn_courses", { method: "POST", body: fields, prefer: "return=representation" });
    return rows[0];
  }

  if (action === "delete-course") {
    const id = uuid(b.id || q.id);
    const files = await db(`course_lessons?select=file_path&course_id=eq.${id}&file_path=neq.`).catch(() => []);
    await db(`learn_courses?id=eq.${id}`, { method: "DELETE" });
    for (const f of files || []) {
      if (f.file_path) await storageRequest(`object/course-files/${f.file_path}`, { method: "DELETE" }).catch(() => { });
    }
    return { ok: true };
  }

  if (action === "save-chapter") {
    const title = str(b.title, 150);
    if (!title) throw httpError(400, "Chapter title is required.");
    const fields = {
      course_id: uuid(b.course_id),
      title,
      sort: Number.isFinite(Number(b.sort)) ? Math.floor(Number(b.sort)) : 0
    };
    if (b.id) {
      const rows = await db(`course_chapters?id=eq.${uuid(b.id)}`, { method: "PATCH", body: { title, sort: fields.sort }, prefer: "return=representation" });
      return rows[0];
    }
    const rows = await db("course_chapters", { method: "POST", body: fields, prefer: "return=representation" });
    return rows[0];
  }

  if (action === "delete-chapter") {
    const id = uuid(b.id || q.id);
    const files = await db(`course_lessons?select=file_path&chapter_id=eq.${id}&file_path=neq.`).catch(() => []);
    await db(`course_chapters?id=eq.${id}`, { method: "DELETE" });
    for (const f of files || []) {
      if (f.file_path) await storageRequest(`object/course-files/${f.file_path}`, { method: "DELETE" }).catch(() => { });
    }
    return { ok: true };
  }

  if (action === "save-lesson") {
    const title = str(b.title, 180);
    if (!title) throw httpError(400, "Lesson title is required.");
    const kind = b.kind === "pdf" ? "pdf" : "video";
    const source = b.source === "other" ? "other" : "own";
    if (source === "other" && kind !== "video") throw httpError(400, "Other channel lessons must be YouTube videos.");
    let channelName = "";
    let channelUrl = "";
    if (source === "other") {
      channelName = str(b.channel_name, 100);
      if (!channelName) throw httpError(400, "Write the channel name — it is shown as credit under the video.");
      channelUrl = str(b.channel_url, 300);
      if (channelUrl && !/^https:\/\/(www\.|m\.)?youtube\.com\/[^\s"'<>]+$/i.test(channelUrl)) {
        throw httpError(400, "Channel link must be a https://www.youtube.com/... link.");
      }
    }
    let youtubeId = "";
    let filePath = "";
    if (kind === "video") {
      youtubeId = parseYoutubeId(b.youtube_url || b.youtube_id);
    } else {
      filePath = str(b.file_path, 200);
      if (!/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/i.test(filePath)) {
        throw httpError(400, "Upload a valid PDF or image file.");
      }
    }
    const fields = {
      course_id: uuid(b.course_id),
      chapter_id: b.chapter_id ? uuid(b.chapter_id) : null,
      title,
      kind,
      youtube_id: youtubeId,
      file_path: filePath,
      duration_sec: Math.max(0, Math.floor(Number(b.duration_sec || 0))),
      // another channel's video is always free and public
      free_preview: source === "other" ? true : Boolean(b.free_preview),
      sort: Number.isFinite(Number(b.sort)) ? Math.floor(Number(b.sort)) : 0
    };
    if (b.source !== undefined) {
      fields.source = source;
      fields.channel_name = channelName;
      fields.channel_url = channelUrl;
    }
    if (b.id) {
      const rows = await db(`course_lessons?id=eq.${uuid(b.id)}`, { method: "PATCH", body: fields, prefer: "return=representation" });
      return rows[0];
    }
    const rows = await db("course_lessons", { method: "POST", body: fields, prefer: "return=representation" });
    return rows[0];
  }

  if (action === "delete-lesson") {
    const id = uuid(b.id || q.id);
    const found = await db(`course_lessons?select=file_path&id=eq.${id}`).catch(() => []);
    await db(`course_lessons?id=eq.${id}`, { method: "DELETE" });
    const fp = found && found[0] && found[0].file_path;
    if (fp) await storageRequest(`object/course-files/${fp}`, { method: "DELETE" }).catch(() => { });
    return { ok: true };
  }

  if (action === "reorder") {
    const table = ["course_lessons", "course_chapters", "learn_courses", "learn_faq"].includes(b.table) ? b.table : "";
    if (!table) throw httpError(400, "Bad table.");
    const ids = Array.isArray(b.ids) ? b.ids : [];
    for (let i = 0; i < ids.length; i++) {
      await db(`${table}?id=eq.${uuid(ids[i])}`, {
        method: "PATCH",
        body: { sort: i + 1 },
        prefer: "return=minimal"
      });
    }
    return { ok: true };
  }

  if (action === "lesson-file-link") {
    const id = uuid(b.id || q.id);
    const rows = await db(`course_lessons?select=file_path&id=eq.${id}&limit=1`);
    const p = rows && rows[0] && rows[0].file_path;
    if (!p) throw httpError(404, "No file on this lesson.");
    return { url: await signedObjectUrl("course-files", p, LINK_SECONDS), seconds: LINK_SECONDS };
  }

  if (action === "check-youtube") {
    const id = parseYoutubeId(b.url || q.url);
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent("https://www.youtube.com/watch?v=" + id)}&format=json`;
    try {
      const r = await fetch(url);
      if (!r.ok) {
        return { found: false, id, error: "Video not found — is it Private? Set it to Unlisted" };
      }
      const data = await r.json().catch(() => ({}));
      const authorUrl = String(data.author_url || "");
      return {
        found: true,
        id,
        title: data.title || "",
        channel_name: String(data.author_name || "").slice(0, 100),
        channel_url: /^https:\/\/(www\.)?youtube\.com\//i.test(authorUrl) ? authorUrl.slice(0, 300) : ""
      };
    } catch {
      return { found: false, id, error: "Video not found — is it Private? Set it to Unlisted" };
    }
  }

  // Reviews & certificates (needs migration 013)
  if (action === "reviews") {
    const rows = await db("course_reviews?select=id,course_id,student_id,stars,body,hidden,created_at&order=created_at.desc&limit=300");
    const ids = Array.from(new Set((rows || []).map((r) => r.student_id)));
    const studs = ids.length ? await db(`students?select=id,full_name,email&id=in.(${ids.map(encodeURIComponent).join(",")})`) : [];
    const by = new Map((studs || []).map((x) => [x.id, x]));
    return (rows || []).map((r) => ({ ...r, name: (by.get(r.student_id) || {}).full_name || "", email: (by.get(r.student_id) || {}).email || "" }));
  }
  if (action === "review-hide") {
    await db(`course_reviews?id=eq.${uuid(b.id)}`, { method: "PATCH", body: { hidden: Boolean(b.hidden) }, prefer: "return=minimal" });
    return { ok: true };
  }
  if (action === "review-delete") {
    await db(`course_reviews?id=eq.${uuid(b.id || q.id)}`, { method: "DELETE" });
    return { ok: true };
  }
  if (action === "certificates") {
    return db("certificates?select=code,course_id,student_name,course_title,issued_at&order=issued_at.desc&limit=300");
  }

  // FAQ on the Learn page (needs migration 011)
  if (action === "faqs") {
    return db("learn_faq?select=*&order=sort.asc,created_at.asc");
  }
  if (action === "save-faq") {
    const question = str(b.question, 200);
    const answer = str(b.answer, 1500);
    if (!question || !answer) throw httpError(400, "Write both the question and the answer.");
    const fields = {
      question,
      answer,
      published: b.published === undefined ? true : Boolean(b.published),
      sort: Number.isFinite(Number(b.sort)) ? Math.floor(Number(b.sort)) : 0
    };
    if (b.id) {
      const rows = await db(`learn_faq?id=eq.${uuid(b.id)}`, { method: "PATCH", body: fields, prefer: "return=representation" });
      if (!rows || !rows.length) throw httpError(404, "Question not found.");
      return rows[0];
    }
    const rows = await db("learn_faq", { method: "POST", body: fields, prefer: "return=representation" });
    return rows[0];
  }
  if (action === "delete-faq") {
    await db(`learn_faq?id=eq.${uuid(b.id || q.id)}`, { method: "DELETE" });
    return { ok: true };
  }

  throw httpError(400, "Unknown portal action.");
}

module.exports = {
  parseYoutubeId,
  hashDevice,
  requireStudent,
  optionalStudent,
  saveReview,
  issueCertificate,
  myCertificates,
  verifyCertificate,
  signup,
  signupVerify,
  buildMePayload,
  getSupport,
  sendSuggestion,
  getReceipt,
  signupResend,
  login,
  adoptOAuth,
  refresh,
  logout,
  forgotStart,
  forgotResend,
  forgotVerify,
  resetPassword,
  getMe,
  getCatalog,
  getCourse,
  handlePaymentUpload,
  enroll,
  getLesson,
  saveProgress,
  getNotesForSemester,
  getNoteLink,
  getDevices,
  logoutDevice,
  updateProfile,
  getNotifications,
  markNotificationsRead,
  adminPortal
};

