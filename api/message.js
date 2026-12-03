// POST /api/message  →  Contact form. Spam-checked and rate-limited.
const { db, send, handler, readBody, ipHash, checkRateLimit, checkSpam, str, httpError, notifyTelegram } = require("./_lib");

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const b = await readBody(req);
  checkSpam(b);

  const row = {
    name: str(b.name, 100),
    email: str(b.email, 150),
    subject: str(b.subject, 200),
    message: str(b.message, 3000),
  };
  if (row.name.length < 2) throw httpError(400, "Please enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) throw httpError(400, "Please enter a valid email.");
  if (!row.subject) throw httpError(400, "Please enter a subject.");
  if (row.message.length < 10) throw httpError(400, "Message must be at least 10 characters.");

  const hash = ipHash(req);
  await checkRateLimit("messages", hash, 5, 60); // max 5 per hour
  await db("messages", { method: "POST", body: { ...row, ip_hash: hash }, prefer: "return=minimal" });
  await notifyTelegram(`✉️ New message: ${row.subject}\n${row.name} · ${row.email}\n\n${row.message}`);

  send(res, 201, { ok: true });
});
