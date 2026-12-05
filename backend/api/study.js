// /api/study — BCA notes, final exam questions & lab reports, semester-wise
//   GET                         → list of semesters, subjects and file titles (no file links)
//   POST ?action=request        → ask for one semester (form, spam-checked, rate-limited)
//   POST ?action=unlock         → { code, device } → which semester the code opens
//   POST ?action=file           → { code, id, device } → 5-minute link to one file of that semester
//   POST ?action=approve|reject|revoke|reset-device|admin-file   (superadmin only)
// One code = one device: "device" is a random id the browser keeps; the first one wins.
const { requireSuperadmin } = require("../middleware/auth.middleware");
const { validateStudyRequest } = require("../middleware/validation");
const studyService = require("../services/study.service");
const { getQuery, handler, httpError, ipHash, readBody, send } = require("../utils/helpers");

module.exports = handler(async (req, res) => {
  if (req.method === "GET") return send(res, 200, await studyService.getCatalog());
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });

  const action = String(getQuery(req).action || "");
  const b = await readBody(req);

  if (action === "request") {
    return send(res, 201, await studyService.submitAccessRequest(validateStudyRequest(b), ipHash(req)));
  }
  if (action === "unlock") return send(res, 200, await studyService.unlock(b.code, b.device, ipHash(req)));
  if (action === "file") return send(res, 200, await studyService.fileLink(b.code, b.id, b.device, ipHash(req)));

  if (["approve", "reject", "revoke", "reset-device", "admin-file"].includes(action)) {
    await requireSuperadmin(req);
    if (action === "approve") return send(res, 200, await studyService.approve(b.id, b.days));
    if (action === "reject") return send(res, 200, await studyService.reject(b.id));
    if (action === "revoke") return send(res, 200, await studyService.revoke(b.id));
    if (action === "reset-device") return send(res, 200, await studyService.resetDevice(b.id));
    return send(res, 200, await studyService.adminFileLink(b.id));
  }

  throw httpError(400, "Unknown action.");
});

