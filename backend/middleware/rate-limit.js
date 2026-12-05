// =========================================
// Rate Limiting Middleware
// =========================================

const { db } = require("../config/supabase");
const { httpError } = require("../utils/helpers");

async function checkRateLimit(table, hash, limit, minutes, message, extraFilter = "") {
  const since = new Date(Date.now() - minutes * 60 * 1000).toISOString();
  const rows = await db(
    `${table}?select=id&ip_hash=eq.${hash}&created_at=gte.${encodeURIComponent(since)}${extraFilter}&limit=${limit}`
  );
  if (Array.isArray(rows) && rows.length >= limit) {
    throw httpError(
      429,
      message || "Too many messages from your connection. Please try again later, or email me directly."
    );
  }
}

module.exports = {
  checkRateLimit
};

