// POST /api/track  →  records section views, clicks, and time spent for a valid visit.
const analyticsService = require("../services/analytics.service");
const { handler, readBody, send } = require("../utils/helpers");

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });

  await analyticsService.recordActivity(await readBody(req));
  send(res, 204, {});
});

