// =========================================
// Backend Shared Utilities
// =========================================

const crypto = require("crypto");

function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      throw httpError(400, "Invalid JSON.");
    }
  }
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw httpError(400, "Invalid JSON.");
  }
}

function getQuery(req) {
  if (req.query && Object.keys(req.query).length) return req.query;
  return Object.fromEntries(new URL(req.url, "http://localhost").searchParams);
}

function send(res, status, data, extraHeaders = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
  res.end(JSON.stringify(data));
}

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

function str(v, max) {
  return String(v == null ? "" : v).trim().slice(0, max);
}

function ipHash(req) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "")
    .split(",")[0]
    .trim();
  const salt = process.env.RATE_LIMIT_SALT || "kalam-portfolio";
  return crypto
    .createHash("sha256")
    .update(salt + "|" + ip)
    .digest("hex")
    .slice(0, 32);
}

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
      body: JSON.stringify({
        chat_id: chat,
        text: text.slice(0, 4000),
        disable_web_page_preview: true
      }),
      signal: ctrl.signal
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
  httpError,
  readBody,
  getQuery,
  send,
  handler,
  str,
  ipHash,
  notifyTelegram
};

