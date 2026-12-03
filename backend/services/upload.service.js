// =========================================
// File Upload Service (Signed URL + Magic-Byte Check)
// =========================================

const crypto = require("crypto");
const { storageRequest, supabaseUrl } = require("../config/supabase");
const {
  EXT,
  MAX_UPLOAD_BYTES,
  MIME_MAP,
  checkBucket,
  sniffFileBytes
} = require("../middleware/validation");
const { httpError } = require("../utils/helpers");

async function signUpload(bucket, size, type) {
  const allowed = checkBucket(String(bucket || ""));
  const bytes = Number(size || 0);
  if (!bytes || bytes > MAX_UPLOAD_BYTES) {
    throw httpError(400, `File is ${(bytes / 1048576).toFixed(1)} MB. The limit is 5 MB.`);
  }
  const kind = MIME_MAP[type];
  if (!kind || !allowed.includes(kind)) {
    throw httpError(
      400,
      allowed.includes("pdf") ? "Only JPG, PNG, WebP or PDF files." : "Only JPG, PNG or WebP photos."
    );
  }
  const now = new Date();
  const path = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${crypto.randomUUID()}.${EXT[kind]}`;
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

async function verifyUpload(bucket, path) {
  const allowed = checkBucket(String(bucket || ""));
  const safePath = String(path || "");
  if (!/^\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/.test(safePath)) {
    throw httpError(400, "Bad file path.");
  }
  const r = await storageRequest(`object/${bucket}/${safePath}`);
  if (!r.ok) {
    throw httpError(400, "The upload did not arrive. Please try again.");
  }
  const buf = Buffer.from(await r.arrayBuffer());
  const kind = sniffFileBytes(buf);
  const ok =
    buf.length <= MAX_UPLOAD_BYTES && kind && allowed.includes(kind) && safePath.endsWith("." + EXT[kind]);
  if (!ok) {
    await storageRequest(`object/${bucket}/${safePath}`, { method: "DELETE" }).catch(() => {});
    throw httpError(
      400,
      buf.length > MAX_UPLOAD_BYTES
        ? "File is larger than 5 MB."
        : "This file is not a real JPG, PNG, WebP or PDF, so it was removed."
    );
  }
  return { url: `${supabaseUrl()}/storage/v1/object/public/${bucket}/${safePath}` };
}

module.exports = {
  signUpload,
  verifyUpload
};

