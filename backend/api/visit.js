// POST /api/visit  →  counts one privacy-safe visit for the Dashboard.
const analyticsService = require("../services/analytics.service");
const { handler, readBody, send } = require("../utils/helpers");

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });

  await analyticsService.recordVisit(req, await readBody(req));
  send(res, 204, {});
});

