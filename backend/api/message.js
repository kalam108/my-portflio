// POST /api/message  →  Contact form. Spam-checked and rate-limited.
const { validateMessageInput } = require("../middleware/validation");
const contentService = require("../services/content.service");
const { handler, ipHash, readBody, send } = require("../utils/helpers");

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });

  const row = validateMessageInput(await readBody(req));
  const result = await contentService.submitMessage(row, ipHash(req));
  send(res, 201, result);
});

