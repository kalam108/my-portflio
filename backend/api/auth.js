// POST /api/auth?action=login|refresh|me|logout
const authService = require("../services/auth.service");
const { getQuery, handler, httpError, readBody, send } = require("../utils/helpers");

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const action = String(getQuery(req).action || "");
  const b = await readBody(req);

  if (action === "login") return send(res, 200, await authService.login(b.email, b.password, req));
  if (action === "refresh") return send(res, 200, await authService.refresh(b.refresh_token));
  if (action === "me") return send(res, 200, await authService.me(req));
  if (action === "logout") return send(res, 200, await authService.logout(req));

  throw httpError(400, "Unknown action.");
});

