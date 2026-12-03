// =========================================
// Auth & RBAC Middleware
// =========================================

const { db, fetchAuthUser } = require("../config/supabase");
const { httpError } = require("../utils/helpers");

async function getUser(req) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return null;
  return fetchAuthUser(token);
}

async function requireSuperadmin(req) {
  const user = await getUser(req);
  if (!user || !user.id) {
    throw httpError(401, "Please log in again.");
  }
  const rows = await db(`admins?select=role&user_id=eq.${encodeURIComponent(user.id)}`);
  if (!Array.isArray(rows) || !rows.length || rows[0].role !== "superadmin") {
    throw httpError(403, "This account is not a portfolio admin.");
  }
  return user;
}

module.exports = {
  getUser,
  requireSuperadmin
};

