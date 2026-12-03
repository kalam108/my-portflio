// POST /api/request  →  "Need a website?" form. Spam-checked and rate-limited.
const { db, send, handler, readBody, ipHash, checkRateLimit, checkSpam, str, httpError, notifyTelegram } = require("./_lib");

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const b = await readBody(req);
  checkSpam(b);

  const row = {
    name: str(b.name, 100),
    phone: str(b.phone, 20),
    email: str(b.email, 150),
    business_name: str(b.business_name, 150),
    website_type: str(b.website_type, 60),
    has_domain: str(b.has_domain, 20),
    budget: str(b.budget, 60),
    deadline: str(b.deadline, 60),
    features: (Array.isArray(b.features) ? b.features : []).slice(0, 20).map((f) => str(f, 60)).filter(Boolean),
    details: str(b.details, 3000),
  };

  if (row.name.length < 2) throw httpError(400, "Please enter your name.");
  if (!/^[0-9+\-\s()]{7,20}$/.test(row.phone)) throw httpError(400, "Please enter a valid phone / WhatsApp number.");
  if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) throw httpError(400, "Please enter a valid email.");
  if (!row.website_type) throw httpError(400, "Please choose the type of website.");
  if (row.details.length < 10) throw httpError(400, "Please tell me a little more about your idea (at least 10 characters).");

  const hash = ipHash(req);
  await checkRateLimit("website_requests", hash, 3, 60); // max 3 per hour
  await db("website_requests", { method: "POST", body: { ...row, ip_hash: hash }, prefer: "return=minimal" });

  // Ping your phone (saved first, so a Telegram problem never loses a request)
  const lines = [
    "🆕 New website request",
    `${row.name}${row.business_name ? " · " + row.business_name : ""}`,
    `📞 ${row.phone}${row.email ? "  ✉️ " + row.email : ""}`,
    `🌐 ${row.website_type}${row.budget ? " · " + row.budget : ""}${row.deadline ? " · " + row.deadline : ""}`,
  ];
  if (row.features.length) lines.push(`✅ ${row.features.join(", ")}`);
  lines.push("", row.details);
  await notifyTelegram(lines.join("\n"));

  send(res, 201, { ok: true });
});
