// /api/learn — Student Portal (accounts, courses, BCA Notes, progress & devices)
//   GET  ?action=google                      → 302 redirect to Google sign-in → /learn.html
//   GET  ?action=catalog                     → published courses & semester counts (no YouTube IDs or file paths)
//   GET  ?action=course&slug=...             → course syllabus (+ student enrollment if logged in)
//   POST ?action=signup|signup-verify|signup-resend|login|oauth|refresh|logout|forgot|forgot-resend|forgot-verify|reset
//   GET  ?action=me|notes|devices|notifications
//   POST ?action=upload-url|enroll|progress|note-link|device-logout|profile|notifications-read
//   GET/POST ?action=lesson                  → other channel video: anyone; my video / PDF: logged in AND (free_preview OR approved)
const authService = require("../services/auth.service");
const learnService = require("../services/learn.service");
const { getQuery, handler, httpError, readBody, send } = require("../utils/helpers");

module.exports = handler(async (req, res) => {
  const q = getQuery(req);
  const action = String(q.action || "catalog");

  if (req.method === "GET") {
    if (action === "google") {
      res.statusCode = 302;
      res.setHeader("Location", authService.googleUrl(req, "/learn.html"));
      res.setHeader("Cache-Control", "no-store");
      return res.end();
    }
    if (action === "catalog") return send(res, 200, await learnService.getCatalog());
    if (action === "course") return send(res, 200, await learnService.getCourse(q.slug || q.course, req));
    // Help & Support page: WhatsApp, email, reply time, topics, legal pages
    if (action === "support") return send(res, 200, await learnService.getSupport());
    if (action === "receipt") {
      const ctx = await learnService.requireStudent(req);
      return send(res, 200, await learnService.getReceipt(ctx.student, q.id));
    }
    // public: check a certificate ID (from its QR)
    if (action === "verify") return send(res, 200, await learnService.verifyCertificate(q.code));

    if (action === "me") return send(res, 200, await learnService.getMe(req));
    if (action === "lesson") {
      // other channels' public videos open without log in; my own videos still need log in (checked inside)
      const ctx = await learnService.optionalStudent(req);
      return send(res, 200, await learnService.getLesson(ctx ? ctx.student : null, q.course, q.lesson_id || q.id));
    }
    if (action === "notes") {
      const ctx = await learnService.requireStudent(req);
      return send(res, 200, await learnService.getNotesForSemester(ctx.student, q.semester));
    }
    if (action === "devices") {
      const ctx = await learnService.requireStudent(req);
      return send(res, 200, await learnService.getDevices(ctx.student, ctx.deviceHash));
    }
    if (action === "notifications") {
      const ctx = await learnService.requireStudent(req);
      return send(res, 200, await learnService.getNotifications(ctx.student));
    }
    if (action === "certificates") {
      const ctx = await learnService.requireStudent(req);
      return send(res, 200, await learnService.myCertificates(ctx.student));
    }
    throw httpError(400, "Unknown action.");
  }

  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const b = await readBody(req);

  if (action === "signup") return send(res, 201, await learnService.signup(b, req));
  if (action === "login") return send(res, 200, await learnService.login(b, req));
  if (action === "signup-verify") return send(res, 200, await learnService.signupVerify(b, req));
  if (action === "signup-resend") return send(res, 200, await learnService.signupResend(b, req));
  if (action === "oauth") return send(res, 200, await learnService.adoptOAuth(req));
  if (action === "refresh") return send(res, 200, await learnService.refresh(b.refresh_token, req));
  if (action === "logout") return send(res, 200, await learnService.logout(req));
  if (action === "forgot") return send(res, 200, await learnService.forgotStart(b.email, req));
  if (action === "forgot-resend") return send(res, 200, await learnService.forgotResend(b.ticket));
  if (action === "forgot-verify") return send(res, 200, await learnService.forgotVerify(b.ticket, b.code, req));
  if (action === "reset") return send(res, 200, await learnService.resetPassword(b.ticket, b.password, req, b.device));

  if (action === "me") return send(res, 200, await learnService.getMe(req));

  const ctx = await learnService.requireStudent(req);
  if (action === "upload-url") return send(res, 200, await learnService.handlePaymentUpload(ctx.student, b));
  if (action === "enroll") return send(res, 200, await learnService.enroll(ctx.student, b));
  if (action === "lesson") return send(res, 200, await learnService.getLesson(ctx.student, b.course || q.course, b.lesson_id || b.id));
  if (action === "progress") return send(res, 200, await learnService.saveProgress(ctx.student, b));
  if (action === "note-link") return send(res, 200, await learnService.getNoteLink(ctx.student, b.file_id || b.id));
  if (action === "device-logout") return send(res, 200, await learnService.logoutDevice(ctx.student, b.id));
  if (action === "profile") return send(res, 200, await learnService.updateProfile(ctx.student, b));
  if (action === "notifications-read") return send(res, 200, await learnService.markNotificationsRead(ctx.student));
  if (action === "review") return send(res, 200, await learnService.saveReview(ctx.student, b));
  if (action === "suggestion") return send(res, 200, await learnService.sendSuggestion(ctx.student, b, req));
  if (action === "certificate") return send(res, 200, await learnService.issueCertificate(ctx.student, b));

  throw httpError(400, "Unknown action.");
});

