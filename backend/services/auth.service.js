// =========================================
// Authentication Service
// Admin login has TWO steps:
//   1. email + password  → Supabase emails a 6-digit code; the browser gets a short "ticket" (no session yet)
//   2. ticket + 6-digit code → the real session
// So a stolen password alone can never open Admin.
// Forgot password: email → 6-digit code (verified) → new password + confirm (with rules) → saved, logged in.
// =========================================

const crypto = require("crypto");
const { authRequest, env, supabaseUrl } = require("../config/supabase");
const { requireSuperadmin } = require("../middleware/auth.middleware");
const { httpError } = require("../utils/helpers");

const TICKET_MINUTES = 10;

function formatSession(data) {
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600),
    email: data.user && data.user.email
  };
}

// the ticket proves "password was right a moment ago"; signed with a server-only secret
function ticketSecret() {
  return (
    process.env.LOGIN_CODE_SECRET ||
    env("PORTFOLIO_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY") ||
    process.env.RATE_LIMIT_SALT ||
    ""
  );
}

function sign(payload) {
  return crypto.createHmac("sha256", "login-ticket:" + ticketSecret()).update(payload).digest("base64url");
}

// purpose: "login" (after the password) or "reset" (forgot password) — one cannot be used for the other
function makeTicket(email, purpose = "login") {
  const payload = Buffer.from(
    JSON.stringify({ e: email, p: purpose, x: Date.now() + TICKET_MINUTES * 60 * 1000, n: crypto.randomBytes(8).toString("hex") })
  ).toString("base64url");
  return payload + "." + sign(payload);
}

function readTicket(ticket, purpose = "login") {
  const [payload, sig] = String(ticket || "").split(".");
  const expected = payload ? sign(payload) : "";
  const ok =
    payload &&
    sig &&
    sig.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) throw httpError(401, "Please log in again.");
  let data;
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    throw httpError(401, "Please log in again.");
  }
  if (!data.e || !data.x || (data.p || "login") !== purpose) throw httpError(401, "Please log in again.");
  if (Date.now() > data.x) {
    throw httpError(401, "The code time ran out. Please log in again.");
  }
  return data.e;
}

// "kalamchy88@gmail.com" → "ka••••••88@gmail.com"
function maskEmail(email) {
  const [name, domain] = String(email).split("@");
  if (!domain) return email;
  const keep = name.length > 4 ? name.slice(0, 2) + "•".repeat(name.length - 4) + name.slice(-2) : name[0] + "•••";
  return keep + "@" + domain;
}

async function sendCode(email) {
  // create_user:false → never makes a new account; the email template must contain {{ .Token }}
  await authRequest("otp", { email, create_user: false });
}

// step 1: email + password
async function login(email, password, req) {
  if (!email || !password) {
    throw httpError(400, "Enter your email and password.");
  }
  const cleanEmail = String(email).trim().toLowerCase();
  const data = await authRequest("token?grant_type=password", {
    email: cleanEmail,
    password: String(password)
  });
  req.headers.authorization = `Bearer ${data.access_token}`;
  await requireSuperadmin(req);
  // the password session is not used: close it at once (this device only)
  await authRequest("logout?scope=local", {}, data.access_token).catch(() => {});
  await sendCode(cleanEmail);
  return { step: "code", ticket: makeTicket(cleanEmail), sentTo: maskEmail(cleanEmail), minutes: TICKET_MINUTES };
}

// step 1b: "Send the code again"
async function resend(ticket) {
  const email = readTicket(ticket);
  await sendCode(email);
  return { ok: true, sentTo: maskEmail(email) };
}

// step 2: the 6-digit code from Gmail
async function verifyCode(ticket, code, req) {
  const email = readTicket(ticket);
  const token = String(code || "").replace(/\D/g, "");
  if (!/^\d{6,10}$/.test(token)) throw httpError(400, "Type the 6-digit code from your email.");
  let data;
  try {
    data = await authRequest("verify", { type: "email", email, token });
  } catch (err) {
    throw httpError(401, "This code is wrong or too old. Check the newest email, or press “Send again”.");
  }
  req.headers.authorization = `Bearer ${data.access_token}`;
  await requireSuperadmin(req);
  return formatSession(data);
}

// "Sign in with Google": send the browser to Supabase → Google → back to /admin.html or /learn.html
// Google's own 2-Step Verification protects this way in; admin/student tables are checked after.
function googleUrl(req, page = "/admin.html") {
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) throw httpError(400, "Bad host.");
  const proto = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host) ? "http" : "https";
  const target = page === "/learn.html" ? "/learn.html" : "/admin.html";
  const back = `${proto}://${host}${target}`;
  return `${supabaseUrl()}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(back)}`;
}

// ---------- forgot password ----------
// rules for a new password: 8+ letters, a capital, a small letter, a number and a symbol
function checkNewPassword(pw) {
  const p = String(pw || "");
  const missing = [];
  if (p.length < 8) missing.push("8 or more characters");
  if (!/[A-Z]/.test(p)) missing.push("a capital letter (A–Z)");
  if (!/[a-z]/.test(p)) missing.push("a small letter (a–z)");
  if (!/[0-9]/.test(p)) missing.push("a number (0–9)");
  if (!/[^A-Za-z0-9]/.test(p)) missing.push("a symbol like @ # !");
  if (p.length > 72) missing.push("at most 72 characters");
  if (missing.length) throw httpError(400, "The new password needs " + missing.join(", ") + ".");
  return p;
}

// step 1: email → a 6-digit code (always the same answer, so nobody can test registered emails)
async function forgotStart(email, { purpose = "reset" } = {}) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw httpError(400, "Enter your email.");
  await sendCode(cleanEmail).catch(() => {});
  return { step: "reset", ticket: makeTicket(cleanEmail, purpose), sentTo: maskEmail(cleanEmail), minutes: TICKET_MINUTES };
}

async function setPassword(accessToken, password) {
  const anon = env("PORTFOLIO_SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY");
  const res = await fetch(`${supabaseUrl()}/auth/v1/user`, {
    method: "PUT",
    headers: { apikey: anon, Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password })
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const msg = data.msg || data.message || data.error_description || "";
    throw httpError(400, /different from the old/i.test(msg) ? "Choose a password that is different from the old one." : msg || "Could not save the new password.");
  }
}

// step 2: the 6-digit code → checked now; the browser gets a sealed "new password" ticket (no session yet)
async function forgotVerify(ticket, code, req, { purpose = "reset", checkAdmin = true } = {}) {
  const email = readTicket(ticket, purpose);
  const token = String(code || "").replace(/\D/g, "");
  if (!/^\d{6,10}$/.test(token)) throw httpError(400, "Type the 6-digit code from your email.");
  let data;
  try {
    data = await authRequest("verify", { type: "email", email, token });
  } catch {
    throw httpError(401, "This code is wrong or too old. Check the newest email, or press “Send again”.");
  }
  if (checkAdmin) {
    req.headers.authorization = `Bearer ${data.access_token}`;
    await requireSuperadmin(req);
  }
  return {
    step: "newpw",
    ticket: seal({ e: email, a: data.access_token, r: data.refresh_token, s: data.expires_in, p: purpose }),
    minutes: TICKET_MINUTES
  };
}

// step 3: new password + confirm → saved, logged in (only with a ticket from a right code)
async function resetPassword(ticket, newPassword, { purpose = "reset" } = {}) {
  const t = unseal(ticket);
  if ((t.p || "reset") !== purpose) throw httpError(401, "Please start “Forgot password” again.");
  const password = checkNewPassword(newPassword);
  await setPassword(t.a, password);
  return formatSession({ access_token: t.a, refresh_token: t.r, expires_in: t.s, user: { email: t.e } });
}

// the "new password" ticket holds the Supabase tokens, locked (AES-256-GCM) with the server-only secret
function sealKey() {
  return crypto.createHash("sha256").update("reset-seal:" + ticketSecret()).digest();
}

function seal(obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", sealKey(), iv);
  const body = Buffer.concat([c.update(JSON.stringify({ ...obj, x: Date.now() + TICKET_MINUTES * 60 * 1000 }), "utf8"), c.final()]);
  return "np." + Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}

function unseal(ticket) {
  const raw = String(ticket || "");
  let data;
  try {
    if (!raw.startsWith("np.")) throw new Error("bad");
    const buf = Buffer.from(raw.slice(3), "base64url");
    const d = crypto.createDecipheriv("aes-256-gcm", sealKey(), buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    data = JSON.parse(Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8"));
  } catch {
    throw httpError(401, "Please start “Forgot password” again.");
  }
  if (!data.a || Date.now() > data.x) throw httpError(401, "Time ran out. Please start “Forgot password” again.");
  return data;
}

async function forgotResend(ticket, { purpose = "reset" } = {}) {
  const email = readTicket(ticket, purpose);
  await sendCode(email).catch(() => {});
  return { ok: true, sentTo: maskEmail(email) };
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
  formatSession,
  ticketSecret,
  login,
  resend,
  verifyCode,
  maskEmail,
  googleUrl,
  checkNewPassword,
  forgotStart,
  forgotResend,
  forgotVerify,
  resetPassword,
  refresh,
  me,
  logout
};
