// Shared helpers for the /api functions (runs only on the Vercel server).
// Keys come from Vercel → Settings → Environment Variables, never from code:
//   PORTFOLIO_SUPABASE_URL          https://xxxx.supabase.co
//   PORTFOLIO_SUPABASE_ANON_KEY     anon public key (used only for login)
//   PORTFOLIO_SERVICE_ROLE_KEY      service_role key (server only!)
//   RATE_LIMIT_SALT                 any long random text

const crypto = require("crypto");

function env(name) {
  const v = process.env[name];
  if (!v) throw httpError(500, `Server setting ${name} is missing. Add it in Vercel → Settings → Environment Variables.`);
  return v;
}

function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

function supabaseUrl() {
  return env("PORTFOLIO_SUPABASE_URL").replace(/\/+$/, "");
}

// Talk to the database as the backend (service_role).
async function db(path, { method = "GET", body, prefer, headers = {} } = {}) {
  const key = env("PORTFOLIO_SERVICE_ROLE_KEY");
  const res = await fetch(`${supabaseUrl()}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const msg = (data && (data.message || data.error_description || data.error)) || `Database error ${res.status}`;
    throw httpError(res.status === 409 ? 409 : res.status >= 500 ? 502 : 400, msg);
  }
  return data;
}

// Who is calling? Checks the login token with Supabase Auth.
async function getUser(req) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return null;
  const key = env("PORTFOLIO_SERVICE_ROLE_KEY");
  const res = await fetch(`${supabaseUrl()}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  return res.json();
}

// Only users listed in the "admins" table with role superadmin get through.
async function requireSuperadmin(req) {
  const user = await getUser(req);
  if (!user || !user.id) throw httpError(401, "Please log in again.");
  const rows = await db(`admins?select=role&user_id=eq.${encodeURIComponent(user.id)}`);
  if (!Array.isArray(rows) || !rows.length || rows[0].role !== "superadmin") {
    throw httpError(403, "This account is not a portfolio admin.");
  }
  return user;
}

async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { throw httpError(400, "Invalid JSON."); }
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { throw httpError(400, "Invalid JSON."); }
}

function send(res, status, data, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  res.end(JSON.stringify(data));
}

// Wraps a handler so every error becomes a clear JSON message (never hidden).
function handler(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      const status = err.status || 500;
      if (status >= 500) console.error(err);
      send(res, status, { error: err.message || "Something went wrong." });
    }
  };
}

// A one-way hash of the visitor's IP: enough to count requests, not to identify anyone.
function ipHash(req) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "").split(",")[0].trim();
  const salt = process.env.RATE_LIMIT_SALT || "kalam-portfolio";
  return crypto.createHash("sha256").update(salt + "|" + ip).digest("hex").slice(0, 32);
}

// Max `limit` rows from the same visitor in `minutes`.
async function checkRateLimit(table, hash, limit, minutes) {
  const since = new Date(Date.now() - minutes * 60 * 1000).toISOString();
  const rows = await db(`${table}?select=id&ip_hash=eq.${hash}&created_at=gte.${encodeURIComponent(since)}&limit=${limit}`);
  if (Array.isArray(rows) && rows.length >= limit) {
    throw httpError(429, "Too many messages from your connection. Please try again later, or email me directly.");
  }
}

// Spam checks shared by both public forms.
function checkSpam(body) {
  if (body.website_url) throw httpError(400, "Your message could not be sent."); // hidden honeypot field
  const started = Number(body.started_at || 0);
  if (started && Date.now() - started < 3000) throw httpError(400, "That was too fast. Please check the form and send again.");
}

function str(v, max) {
  return String(v == null ? "" : v).trim().slice(0, max);
}

// Sends a message to your Telegram (the Jarvis bot).
// Needs TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Vercel. If they are missing
// or Telegram is down, the form is still saved — we only log the problem.
async function notifyTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return false;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat, text: text.slice(0, 4000), disable_web_page_preview: true }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) console.error("Telegram said", res.status, await res.text().catch(() => ""));
    return res.ok;
  } catch (err) {
    console.error("Telegram not reachable:", err.message);
    return false;
  }
}

module.exports = {
  env, httpError, supabaseUrl, db, getUser, requireSuperadmin, readBody, send, handler,
  ipHash, checkRateLimit, checkSpam, str, notifyTelegram,
};
