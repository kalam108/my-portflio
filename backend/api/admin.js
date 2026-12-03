// /api/admin?table=…  (superadmin only)
const { requireSuperadmin } = require("../middleware/auth.middleware");
const contentService = require("../services/content.service");
const { getQuery, handler, readBody, send } = require("../utils/helpers");

module.exports = handler(async (req, res) => {
  await requireSuperadmin(req);
  const q = getQuery(req);
  const table = String(q.table || "");

  if (table === "summary" && req.method === "GET") {
    return send(res, 200, await contentService.getAdminSummary(Boolean(q.full)));
  }

  if (req.method === "GET") return send(res, 200, await contentService.listAdminTable(table));
  if (req.method === "POST") return send(res, 201, await contentService.createAdminRow(table, await readBody(req)));
  if (req.method === "PATCH") return send(res, 200, await contentService.updateAdminRow(table, q.id, await readBody(req)));
  if (req.method === "DELETE") return send(res, 200, await contentService.deleteAdminRow(table, q.id));

  return send(res, 405, { error: "Method not allowed" });
});

