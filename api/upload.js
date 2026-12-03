// POST /api/upload?action=sign    body {bucket, name, size, type}  → one-time upload link
// POST /api/upload?action=verify  body {bucket, path}              → checks the real bytes
// Superadmin only. Allowed: JPEG, PNG, WebP (and PDF for certificates), max 5 MB.
// The file type is judged by the bytes inside the file, not by its name.
const crypto = require("crypto");
const { env, supabaseUrl, send, handler, readBody, httpError, requireSuperadmin } = require("./_lib");

const MAX = 5 * 1024 * 1024;
const BUCKETS = {
  "portfolio-images": ["jpeg", "png", "webp"],
  certificates: ["jpeg", "png", "webp", "pdf"],
};
const EXT = { jpeg: "jpg", png: "png", webp: "webp", pdf: "pdf" };

function sniff(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.length >= 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length >= 12 && buf.slice(0, 4).toString("latin1") === "RIFF" && buf.slice(8, 12).toString("latin1") === "WEBP") return "webp";
  if (buf.length >= 5 && buf.slice(0, 5).toString("latin1") === "%PDF-") return "pdf";
  return "";
}

function storage(path, opts = {}) {
  const key = env("PORTFOLIO_SERVICE_ROLE_KEY");
  return fetch(`${supabaseUrl()}/storage/v1/${path}`, {
    ...opts,
    headers: { apikey: key, Authorization: `Bearer ${key}`, ...(opts.headers || {}) },
  });
}

function checkBucket(bucket) {
  if (!BUCKETS[bucket]) throw httpError(400, "Unknown upload folder.");
  return BUCKETS[bucket];
}

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  await requireSuperadmin(req);
  const action = String(req.query?.action || new URL(req.url, "http://x").searchParams.get("action") || "");
  const b = await readBody(req);
  const allowed = checkBucket(String(b.bucket || ""));

  if (action === "sign") {
    const size = Number(b.size || 0);
    if (!size || size > MAX) throw httpError(400, `File is ${(size / 1048576).toFixed(1)} MB. The limit is 5 MB.`);
    const kind = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" }[b.type];
    if (!kind || !allowed.includes(kind)) {
      throw httpError(400, allowed.includes("pdf") ? "Only JPG, PNG, WebP or PDF files." : "Only JPG, PNG or WebP photos.");
    }
    const now = new Date();
    const path = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.${EXT[kind]}`;
    const r = await storage(`object/upload/sign/${b.bucket}/${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const data = await r.json().catch(() => ({}));
    if (!r.ok || !data.url) throw httpError(502, data.message || data.error || "Could not prepare the upload.");
    return send(res, 200, { path, uploadUrl: `${supabaseUrl()}/storage/v1${data.url}` });
  }

  if (action === "verify") {
    const path = String(b.path || "");
    if (!/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/.test(path)) throw httpError(400, "Bad file path.");
    const r = await storage(`object/${b.bucket}/${path}`);
    if (!r.ok) throw httpError(400, "The upload did not arrive. Please try again.");
    const buf = Buffer.from(await r.arrayBuffer());
    const kind = sniff(buf);
    const ok = buf.length <= MAX && kind && allowed.includes(kind) && path.endsWith("." + EXT[kind]);
    if (!ok) {
      await storage(`object/${b.bucket}/${path}`, { method: "DELETE" }).catch(() => {});
      throw httpError(400, buf.length > MAX ? "File is larger than 5 MB." : "This file is not a real JPG, PNG, WebP or PDF, so it was removed.");
    }
    return send(res, 200, { url: `${supabaseUrl()}/storage/v1/object/public/${b.bucket}/${path}` });
  }

  throw httpError(400, "Unknown action.");
});
