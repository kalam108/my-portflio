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
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.error_description || data.msg || data.message || "Login failed.";
    throw httpError(
      res.status === 400 ? 401 : res.status,
      msg === "Invalid login credentials" ? "Wrong email or password." : msg
    );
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
  env,
  serverKeyHeaders,
  supabaseUrl,
  db,
  authRequest,
  fetchAuthUser,
  storageRequest
};

