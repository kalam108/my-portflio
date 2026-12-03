// POST /api/request  →  "Need a website?" form. Spam-checked and rate-limited.
const { validateRequestInput } = require("../middleware/validation");
const contentService = require("../services/content.service");
const { handler, ipHash, readBody, send } = require("../utils/helpers");

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });

  const row = validateRequestInput(await readBody(req));
  const result = await contentService.submitWebsiteRequest(row, ipHash(req));
  send(res, 201, result);
});

