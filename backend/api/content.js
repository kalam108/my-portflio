// GET /api/content  →  everything the public website shows (published rows only).
const contentService = require("../services/content.service");
const { handler, send } = require("../utils/helpers");

module.exports = handler(async (req, res) => {
  if (req.method !== "GET") return send(res, 405, { error: "Method not allowed" });

  // /api/content?page=privacy → one legal page (Privacy, Terms, Refund, Content)
  const q = new URL(req.url, "http://x").searchParams;
  if (q.get("page")) {
    const page = await contentService.getLegalPage(q.get("page"));
    return send(res, 200, page, { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" });
  }
  const data = await contentService.getPublicContent();
  send(res, 200, data, {
    "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300"
  });
});

