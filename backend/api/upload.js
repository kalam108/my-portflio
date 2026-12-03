// POST /api/upload?action=sign|verify (superadmin only)
const { requireSuperadmin } = require("../middleware/auth.middleware");
const uploadService = require("../services/upload.service");
const { getQuery, handler, httpError, readBody, send } = require("../utils/helpers");

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  await requireSuperadmin(req);

  const action = String(getQuery(req).action || "");
  const b = await readBody(req);

  if (action === "sign") return send(res, 200, await uploadService.signUpload(b.bucket, b.size, b.type));
  if (action === "verify") return send(res, 200, await uploadService.verifyUpload(b.bucket, b.path));

  throw httpError(400, "Unknown action.");
});

