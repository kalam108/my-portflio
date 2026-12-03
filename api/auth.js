// POST /api/auth?action=login|refresh|me|logout
// The browser never gets a Supabase client: it sends email/password here,
// gets back a token, and sends that token with every admin request.
const { env, supabaseUrl, send, handler, readBody, httpError, requireSuperadmin } = require("./_lib");

async function authCall(path, body, token) {
  const anon = env("PORTFOLIO_SUPABASE_ANON_KEY");
  const res = await fetch(`${supabaseUrl()}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: anon, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.error_description || data.msg || data.message || "Login failed.";
    throw httpError(res.status === 400 ? 401 : res.status, msg === "Invalid login credentials" ? "Wrong email or password." : msg);
  }
  return data;
}

function session(data) {
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600),
    email: data.user && data.user.email,
  };
}

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const action = String(req.query?.action || new URL(req.url, "http://x").searchParams.get("action") || "");
  const b = await readBody(req);

  if (action === "login") {
    if (!b.email || !b.password) throw httpError(400, "Enter your email and password.");
    const data = await authCall("token?grant_type=password", { email: String(b.email).trim(), password: String(b.password) });
    // Make sure this person is a superadmin before handing out a session
    req.headers.authorization = `Bearer ${data.access_token}`;
    await requireSuperadmin(req);
    return send(res, 200, session(data));
  }

  if (action === "refresh") {
    if (!b.refresh_token) throw httpError(401, "Please log in again.");
    const data = await authCall("token?grant_type=refresh_token", { refresh_token: String(b.refresh_token) });
    return send(res, 200, session(data));
  }

  if (action === "me") {
    const user = await requireSuperadmin(req);
    return send(res, 200, { email: user.email });
  }

  if (action === "logout") {
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    if (token) await authCall("logout", {}, token).catch(() => {});
    return send(res, 200, { ok: true });
  }

  throw httpError(400, "Unknown action.");
});
