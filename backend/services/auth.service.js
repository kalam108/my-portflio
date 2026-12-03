// =========================================
// Authentication Service
// =========================================

const { authRequest } = require("../config/supabase");
const { requireSuperadmin } = require("../middleware/auth.middleware");
const { httpError } = require("../utils/helpers");

function formatSession(data) {
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600),
    email: data.user && data.user.email
  };
}

async function login(email, password, req) {
  if (!email || !password) {
    throw httpError(400, "Enter your email and password.");
  }
  const data = await authRequest("token?grant_type=password", {
    email: String(email).trim(),
    password: String(password)
  });
  req.headers.authorization = `Bearer ${data.access_token}`;
  await requireSuperadmin(req);
  return formatSession(data);
}

async function refresh(refreshToken) {
  if (!refreshToken) {
    throw httpError(401, "Please log in again.");
  }
  const data = await authRequest("token?grant_type=refresh_token", {
    refresh_token: String(refreshToken)
  });
  return formatSession(data);
}

async function me(req) {
  const user = await requireSuperadmin(req);
  return { email: user.email };
}

async function logout(req) {
  const token = (req.headers.authorization || "").replace(/^Bearer /, "");
  if (token) {
    await authRequest("logout", {}, token).catch(() => { });
  }
  return { ok: true };
}

module.exports = {
  login,
  refresh,
  me,
  logout
};

