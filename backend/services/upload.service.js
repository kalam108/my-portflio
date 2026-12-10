// =========================================
// File Upload Service (Signed URL + Magic-Byte Check)
// =========================================

const crypto = require("crypto");
const { storageRequest, supabaseUrl } = require("../config/supabase");
const {
  EXT,
  MIME_MAP,
  PRIVATE_BUCKETS,
  checkBucket,
  maxBytesFor,
  sniffFileBytes
} = require("../middleware/validation");
const { httpError } = require("../utils/helpers");

async function signUpload(bucket, size, type, folder = "") {
  const allowed = checkBucket(String(bucket || ""));
  const bytes = Number(size || 0);
  const max = maxBytesFor(bucket);
  if (!bytes || bytes > max) {
    throw httpError(400, `File is ${(bytes / 1048576).toFixed(1)} MB. The limit is ${max / 1048576} MB.`);
  }
  const kind = MIME_MAP[type];
  if (!kind || !allowed.includes(kind)) {
    throw httpError(
      400,
      allowed.includes("mp3") ? "Only mp3 music files." : allowed.includes("pdf") ? "Only JPG, PNG, WebP or PDF files." : "Only JPG, PNG or WebP photos."
    );
  }
  const now = new Date();
  const dir = folder && /^[0-9a-f-]{36}$/i.test(folder) ? folder : `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  const path = `${dir}/${crypto.randomUUID()}.${EXT[kind]}`;
  const r = await storageRequest(`object/upload/sign/${bucket}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}"
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.url) {
    throw httpError(502, data.message || data.error || "Could not prepare the upload.");
  }
  return { path, uploadUrl: `${supabaseUrl()}/storage/v1${data.url}` };
}

async function verifyUpload(bucket, path, expectedFolder = "") {
  const allowed = checkBucket(String(bucket || ""));
  const safePath = String(path || "");
  const validShape = expectedFolder
    ? new RegExp(`^${expectedFolder.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\/[0-9a-f-]{36}\\.(jpg|png|webp|pdf|mp3)$`, "i").test(safePath)
    : /^\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf|mp3)$/.test(safePath);
  if (!validShape) {
    throw httpError(400, "Bad file path.");
  }
  const r = await storageRequest(`object/${bucket}/${safePath}`);
  if (!r.ok) {
    throw httpError(400, "The upload did not arrive. Please try again.");
  }
  const buf = Buffer.from(await r.arrayBuffer());
  const kind = sniffFileBytes(buf);
  const max = maxBytesFor(bucket);
  const ok = buf.length <= max && kind && allowed.includes(kind) && safePath.endsWith("." + EXT[kind]);
  if (!ok) {
    await storageRequest(`object/${bucket}/${safePath}`, { method: "DELETE" }).catch(() => { });
    throw httpError(
      400,
      buf.length > max
        ? `File is larger than ${max / 1048576} MB.`
        : allowed.includes("mp3")
          ? "This file is not a real mp3, so it was removed."
          : "This file is not a real JPG, PNG, WebP or PDF, so it was removed."
    );
  }
  // private bucket (study notes): no public link — only the path; the backend signs a short link later
  if (PRIVATE_BUCKETS.includes(bucket)) return { path: safePath, type: EXT[kind] };
  return { url: `${supabaseUrl()}/storage/v1/object/public/${bucket}/${safePath}` };
}

module.exports = {
  signUpload,
  verifyUpload
};

