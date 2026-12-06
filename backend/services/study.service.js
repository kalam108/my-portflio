// =========================================
// BCA Study Notes Service
// Semester-wise notes, final exam questions and lab reports, opened only with an
// access code that the admin approves for ONE semester.
// =========================================

const crypto = require("crypto");
const { db, storageRequest, supabaseUrl } = require("../config/supabase");
const { checkRateLimit } = require("../middleware/rate-limit");
const { uuid } = require("../middleware/validation");
const { httpError, notifyTelegram } = require("../utils/helpers");

const BUCKET = "study-notes";
const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];
// no 0/O, 1/I/L — easy to read out on WhatsApp
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const LINK_SECONDS = 300; // a file link works for 5 minutes
const MAX_WRONG_CODES = 10; // per connection, per 30 minutes
const EXPIRY_DAYS = [30, 180, 0]; // 0 = never

function makeCode() {
  let s = "";
  for (let i = 0; i < 8; i++) s += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return `KLM-${s.slice(0, 4)}-${s.slice(4)}`;
}

// "klm 7h3q-m2xa" → "KLM-7H3Q-M2XA"; anything else → ""
function normalizeCode(input) {
  const raw = String(input || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!/^KLM[A-Z0-9]{8}$/.test(raw)) return "";
  const body = raw.slice(3);
  if ([...body].some((ch) => !CODE_ALPHABET.includes(ch))) return "";
  return `KLM-${body.slice(0, 4)}-${body.slice(4)}`;
}

// only this hash is saved in the database, never the code itself
function hashCode(code) {
  const secret = process.env.STUDY_CODE_SECRET || process.env.RATE_LIMIT_SALT || "kalam-portfolio";
  return crypto.createHmac("sha256", secret).update(code).digest("hex");
}

// Admin → Study Notes → "Show Notes on website" switch
async function isEnabled() {
  const rows = await db("study_settings?select=enabled&id=eq.1");
  return Boolean(rows[0] && rows[0].enabled);
}

// watermark switch (Admin → Study Notes). ON unless Kalam turned it off; ON before migration 010 is run.
async function watermarkSetting() {
  const rows = await db("study_settings?select=watermark,watermark_text,watermark_qr&id=eq.1").catch(() => []);
  const r = rows[0] || {};
  return { on: r.watermark !== false, qr: r.watermark_qr !== false, text: String(r.watermark_text || "Kalam").trim().slice(0, 40) || "Kalam" };
}

async function requireEnabled() {
  if (!(await isEnabled())) throw httpError(403, "Notes are closed right now. Please check again later.");
}

async function getCatalog() {
  if (!(await isEnabled())) return { enabled: false, semesters: [] };
  const [subjects, files] = await Promise.all([
    db("study_subjects?select=id,semester,name&published=is.true&order=semester.asc,sort.asc,created_at.asc"),
    // file_path is NOT sent: the website only knows titles until a code opens them
    db(
      "study_files?select=id,semester,subject_id,kind,title,exam_year,unit,file_type&published=is.true&order=semester.asc,sort.asc,created_at.asc"
    )
  ]);
  return {
    enabled: true,
    semesters: SEMESTERS.map((n) => ({
      semester: n,
      subjects: subjects.filter((s) => s.semester === n).map((s) => ({ id: s.id, name: s.name })),
      files: files.filter((f) => f.semester === n).map((f) => ({
        id: f.id,
        subject_id: f.subject_id,
        kind: f.kind,
        title: f.title,
        exam_year: f.exam_year,
        unit: f.unit || null,
        file_type: f.file_type
      }))
    }))
  };
}

async function submitAccessRequest(row, hash) {
  await requireEnabled();
  await checkRateLimit("study_access", hash, 3, 60);
  await db("study_access", { method: "POST", body: { ...row, ip_hash: hash }, prefer: "return=minimal" });
  const lines = [
    `📚 Notes request — Semester ${row.semester}`,
    `${row.name}${row.college ? " · " + row.college : ""}`,
    `📞 ${row.contact}`
  ];
  if (row.note) lines.push("", row.note);
  lines.push("", "Approve it in Admin → Study Notes → Requests.");
  await notifyTelegram(lines.join("\n"));
  return { ok: true };
}

async function tooManyWrongCodes(hash) {
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const rows = await db(
    `study_attempts?select=id&ip_hash=eq.${hash}&created_at=gte.${encodeURIComponent(since)}&limit=${MAX_WRONG_CODES}`
  );
  return Array.isArray(rows) && rows.length >= MAX_WRONG_CODES;
}

async function wrongCode(hash, message) {
  await db("study_attempts", { method: "POST", body: { ip_hash: hash }, prefer: "return=minimal" }).catch(() => {});
  throw httpError(403, message || "This code is not right. Check it and try again.");
}

// the browser makes a random id once and keeps it; only its hash is saved
function hashDevice(deviceId) {
  const id = String(deviceId || "");
  if (!/^[a-z0-9-]{16,64}$/i.test(id)) throw httpError(400, "Please reload the page and try again.");
  return hashCode("device:" + id.toLowerCase());
}

async function findAccess(code, deviceId, hash) {
  const device = hashDevice(deviceId);
  await requireEnabled();
  if (await tooManyWrongCodes(hash)) {
    throw httpError(429, "Too many wrong codes. Please wait 30 minutes and try again.");
  }
  const clean = normalizeCode(code);
  if (!clean) return wrongCode(hash, "A code looks like KLM-XXXX-XXXX.");
  const rows = await db(
    `study_access?select=id,name,semester,status,expires_at,use_count,device_hash&code_hash=eq.${hashCode(clean)}&limit=1`
  );
  const a = rows[0];
  if (!a || a.status !== "approved") return wrongCode(hash, "This code is not right, or it was turned off.");
  if (a.expires_at && new Date(a.expires_at).getTime() < Date.now()) {
    throw httpError(403, "This code has expired. Please ask again for a new one.");
  }
  // one code = one device: the first device keeps it
  if (a.device_hash && a.device_hash !== device) {
    throw httpError(403, "This code is already used on another phone or computer. Ask Kalam to reset it.");
  }
  if (!a.device_hash) {
    // only claim it if nobody claimed it a moment ago
    const claimed = await db(`study_access?id=eq.${a.id}&device_hash=eq.`, {
      method: "PATCH",
      body: { device_hash: device, device_at: new Date().toISOString() },
      prefer: "return=representation"
    });
    if (!claimed.length) {
      throw httpError(403, "This code is already used on another phone or computer. Ask Kalam to reset it.");
    }
  }
  return a;
}

async function markUsed(a) {
  await db(`study_access?id=eq.${a.id}`, {
    method: "PATCH",
    body: { last_used_at: new Date().toISOString(), use_count: (a.use_count || 0) + 1 },
    prefer: "return=minimal"
  }).catch(() => {});
}

async function unlock(code, deviceId, hash) {
  const a = await findAccess(code, deviceId, hash);
  await markUsed(a);
  return { semester: a.semester, name: a.name, expires_at: a.expires_at };
}

async function signedLink(path) {
  const r = await storageRequest(`object/sign/${BUCKET}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: LINK_SECONDS })
  });
  const data = await r.json().catch(() => ({}));
  const signed = data.signedURL || data.signedUrl;
  if (!r.ok || !signed) throw httpError(502, "Could not open the file. Please try again.");
  return `${supabaseUrl()}/storage/v1${signed}`;
}

async function getFileRow(id) {
  const rows = await db(`study_files?select=semester,kind,title,unit,file_type,file_path,published&id=eq.${uuid(id)}`);
  if (!rows[0]) throw httpError(404, "This file was removed.");
  return rows[0];
}

async function fileLink(code, id, deviceId, hash) {
  const a = await findAccess(code, deviceId, hash);
  const f = await getFileRow(id);
  if (!f.published || f.semester !== a.semester) {
    throw httpError(403, `Your code opens only Semester ${a.semester}.`);
  }
  const url = await signedLink(f.file_path);
  // Lab reports may be downloaded (students write their own anyway).
  // Notes and exam questions are only shown inside the website viewer, with a watermark.
  if (f.kind === "lab") {
    const name = `${(f.unit ? `Unit ${f.unit} ` : "") + (f.title || "lab-report")}`.replace(/[^\w\- ]+/g, "").trim().slice(0, 80) || "lab-report";
    return { url: `${url}&download=${encodeURIComponent(`${name}.${f.file_type || "pdf"}`)}`, seconds: LINK_SECONDS, mode: "download" };
  }
  const clean = normalizeCode(code) || "";
  const wm = await watermarkSetting();
  return {
    url,
    seconds: LINK_SECONDS,
    mode: "view",
    type: f.file_type === "pdf" ? "pdf" : "image",
    title: f.title || "",
    // shown over every page, so a screenshot or photo can be traced back to this code ("" = switched off in Admin)
    watermark: wm.on ? `${String(a.name || "Student").slice(0, 40)} · ${clean.slice(0, 4)}…${clean.slice(-4)} · ${wm.text}` : "",
    // hidden-ish QR mark: a phone camera reads "KN:<request id>" → Admin → Study Notes → "Who shared this?"
    mark: wm.qr ? `KN:${a.id}` : ""
  };
}

// ---------- admin ----------

async function adminFileLink(id) {
  const f = await getFileRow(id);
  return { url: await signedLink(f.file_path), seconds: LINK_SECONDS };
}

async function approve(id, days) {
  const d = Number(days);
  if (!EXPIRY_DAYS.includes(d)) throw httpError(400, "Choose 30 days, 6 months or no end date.");
  const expires = d ? new Date(Date.now() + d * 24 * 60 * 60 * 1000).toISOString() : null;
  // a clash is almost impossible (31^8 codes), but try again if it happens
  for (let i = 0; i < 3; i++) {
    const code = makeCode();
    try {
      const rows = await db(`study_access?id=eq.${uuid(id)}`, {
        method: "PATCH",
        body: {
          status: "approved",
          code_hash: hashCode(code),
          code_last4: code.slice(-4),
          expires_at: expires,
          approved_at: new Date().toISOString(),
          // a new code starts free: the first device that uses it keeps it
          device_hash: "",
          device_at: null
        },
        prefer: "return=representation"
      });
      if (!rows.length) throw httpError(404, "That request no longer exists.");
      // the code is shown to the admin only now; it is not saved anywhere
      return { code, expires_at: expires, semester: rows[0].semester, name: rows[0].name, contact: rows[0].contact };
    } catch (err) {
      if (err.status === 404 || i === 2) throw err;
    }
  }
  throw httpError(500, "Could not make a code. Please try again.");
}

async function setClosed(id, status) {
  const rows = await db(`study_access?id=eq.${uuid(id)}`, {
    method: "PATCH",
    // clearing the hash kills the old code for good
    body: { status, code_hash: "", code_last4: "", expires_at: null, device_hash: "", device_at: null },
    prefer: "return=representation"
  });
  if (!rows.length) throw httpError(404, "That request no longer exists.");
  return { ok: true };
}

// the student got a new phone: free the code so the next device can take it
async function resetDevice(id) {
  const rows = await db(`study_access?id=eq.${uuid(id)}&status=eq.approved`, {
    method: "PATCH",
    body: { device_hash: "", device_at: null },
    prefer: "return=representation"
  });
  if (!rows.length) throw httpError(404, "Only an approved code can be reset.");
  return { ok: true };
}

const reject = (id) => setClosed(id, "rejected");
const revoke = (id) => setClosed(id, "revoked");

module.exports = {
  SEMESTERS,
  EXPIRY_DAYS,
  makeCode,
  normalizeCode,
  hashCode,
  getCatalog,
  submitAccessRequest,
  unlock,
  fileLink,
  adminFileLink,
  approve,
  reject,
  revoke,
  resetDevice
};

