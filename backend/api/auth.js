// POST /api/auth?action=login|resend|verify|refresh|me|logout
//   login  { email, password }  → { step: "code", ticket, sentTo }  (6-digit code sent to the admin's email)
//   resend { ticket }           → sends the code again
//   verify { ticket, code }     → the session (only now is the admin logged in)
//   forgot { email }            → 6-digit code for a new password (same answer for every email)
//   forgot-resend { ticket }    → sends that code again
//   forgot-verify { ticket, code } → checks the code → { step: "newpw", ticket }
//   reset  { ticket, password } → new password saved + the session (ticket from forgot-verify)
// GET /api/auth?action=google   → redirect to "Sign in with Google" (Supabase → Google → /admin.html)
const authService = require("../services/auth.service");
const { getQuery, handler, httpError, readBody, send } = require("../utils/helpers");

module.exports = handler(async (req, res) => {
  const action = String(getQuery(req).action || "");
  if (req.method === "GET" && action === "google") {
    res.statusCode = 302;
    res.setHeader("Location", authService.googleUrl(req));
    res.setHeader("Cache-Control", "no-store");
    return res.end();
  }
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const b = await readBody(req);

  if (action === "login") return send(res, 200, await authService.login(b.email, b.password, req));
  if (action === "resend") return send(res, 200, await authService.resend(b.ticket));
  if (action === "verify") return send(res, 200, await authService.verifyCode(b.ticket, b.code, req));
  if (action === "forgot") return send(res, 200, await authService.forgotStart(b.email));
  if (action === "forgot-resend") return send(res, 200, await authService.forgotResend(b.ticket));
  if (action === "forgot-verify") return send(res, 200, await authService.forgotVerify(b.ticket, b.code, req));
  if (action === "reset") return send(res, 200, await authService.resetPassword(b.ticket, b.password));
  if (action === "refresh") return send(res, 200, await authService.refresh(b.refresh_token));
  if (action === "me") return send(res, 200, await authService.me(req));
  if (action === "logout") return send(res, 200, await authService.logout(req));

  throw httpError(400, "Unknown action.");
});

