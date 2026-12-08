// =========================================
// Backend Supabase Configuration & REST Clients
// =========================================
// Keys come ONLY from server environment variables:
//   PORTFOLIO_SUPABASE_URL         (or SUPABASE_URL)
//   PORTFOLIO_SUPABASE_ANON_KEY    (or SUPABASE_PUBLISHABLE_KEY / SUPABASE_ANON_KEY)
//   PORTFOLIO_SERVICE_ROLE_KEY     (or SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY)

const { httpError } = require("../utils/helpers");

function env(...names) {
  for (const name of names) {
    const v = process.env[name];
    if (v) return v;
  }
  throw httpError(
    500,
    `Server setting ${names[0]} (or ${names.slice(1).join(" / ")}) is missing. Add it in Vercel → Settings → Environment Variables.`
  );
}

// New Supabase keys (sb_secret_..., sb_publishable_...) are not JWTs: they must go ONLY in the
// "apikey" header. Old JWT keys (eyJ...) also go in "Authorization: Bearer".
function serverKeyHeaders(key) {
  return key.startsWith("sb_") ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` };
}

function supabaseUrl() {
  return env("PORTFOLIO_SUPABASE_URL", "SUPABASE_URL").replace(/\/+$/, "");
}

async function db(path, { method = "GET", body, prefer, headers = {} } = {}) {
  const key = env("PORTFOLIO_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY");
  const res = await fetch(`${supabaseUrl()}/rest/v1/${path}`, {
    method,
    headers: {
      ...serverKeyHeaders(key),
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
      ...headers
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const msg =
      (data && (data.message || data.error_description || data.error)) ||
      `Database error ${res.status}`;
    throw httpError(res.status === 409 ? 409 : res.status >= 500 ? 502 : 400, msg);
  }
  return data;
}

// Supabase Auth answers in a few shapes ({msg}, {error_description}, {message}, {error_code}) —
// and a timeout (e.g. a slow email server) can come back with no JSON at all.
// Turn every one of them into a clear sentence, so the student never sees just "Login failed."
const AUTH_CODES = {
  over_email_send_rate_limit: "Too many emails were sent just now. Please wait a few minutes and try again.",
  over_request_rate_limit: "Too many tries. Please wait a few minutes and try again.",
  email_address_not_authorized: "This email cannot get our emails yet (email server not set up). Please tell Kalam.",
  signup_disabled: "New sign ups are turned off right now. Please tell Kalam.",
  email_provider_disabled: "Email sign up is turned off right now. Please tell Kalam.",
  user_already_exists: "An account with this email already exists. Please log in.",
  email_exists: "An account with this email already exists. Please log in.",
  email_address_invalid: "Please use a real email address.",
  weak_password: "Password is too weak. Use 8+ letters with A, a, 1 and a symbol.",
  email_not_confirmed: "Please confirm your email first (check inbox and Spam).",
  otp_expired: "This code has expired. Ask for a new one.",
  invalid_credentials: "Wrong email or password."
};

function authErrorMessage(status, data) {
  const d = data && typeof data === "object" ? data : {};
  const code = String(d.error_code || (typeof d.code === "string" ? d.code : "") || d.error || "");
  if (AUTH_CODES[code]) return AUTH_CODES[code];
  const msg = d.msg || d.error_description || d.message || (typeof d.error === "string" && d.error.includes(" ") ? d.error : "");
  if (msg === "Invalid login credentials") return "Wrong email or password.";
  if (/error sending (confirmation|recovery|magic link)? ?e?mail/i.test(msg)) {
    return "Account could not be finished: the email could not be sent. Please tell Kalam (email server / SMTP setting).";
  }
  if (msg) return msg;
  if (status === 429) return AUTH_CODES.over_request_rate_limit;
  if (status === 502 || status === 503 || status === 504) {
    return "The email server took too long to answer. Please try again in a minute — if it keeps happening, tell Kalam (SMTP setting).";
  }
  return `Supabase Auth error ${status}. Please try again, or tell Kalam.`;
}

async function authRequest(path, body, token) {
  const anon = env("PORTFOLIO_SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY");
  const res = await fetch(`${supabaseUrl()}/auth/v1/${path}`, {
    method: "POST",
    headers: {
      apikey: anon,
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(body || {})
  });
  const text = await res.text().catch(() => "");
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }
  if (!res.ok) {
    // shows in Vercel → Logs (no email, password or key in it)
    console.error(`[auth] ${path.split("?")[0]} failed: status ${res.status}, code ${data.error_code || data.code || "-"}, ${String(data.msg || data.error_description || data.message || text || "").slice(0, 200)}`);
    throw httpError(res.status === 400 ? 401 : res.status, authErrorMessage(res.status, data));
  }
  return data;
}

async function fetchAuthUser(token) {
  if (!token) return null;
  const key = env("PORTFOLIO_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY");
  const res = await fetch(`${supabaseUrl()}/auth/v1/user`, {
    headers: { apikey: key, Authorization: `Bearer ${token}` }
  });
  if (!res.ok) return null;
  return res.json();
}

function storageRequest(path, opts = {}) {
  const key = env("PORTFOLIO_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY");
  return fetch(`${supabaseUrl()}/storage/v1/${path}`, {
    ...opts,
    headers: {
      ...serverKeyHeaders(key),
      ...(opts.headers || {})
    }
  });
}

module.exports = {
  authErrorMessage,
  env,
  serverKeyHeaders,
  supabaseUrl,
  db,
  authRequest,
  fetchAuthUser,
  storageRequest
};

