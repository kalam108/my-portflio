// GET /api/content  →  everything the public website shows (published rows only).
const contentService = require("../services/content.service");
const { handler, send } = require("../utils/helpers");

module.exports = handler(async (req, res) => {
  if (req.method !== "GET") return send(res, 405, { error: "Method not allowed" });

  const data = await contentService.getPublicContent();
  send(res, 200, data, {
    "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300"
  });
});

