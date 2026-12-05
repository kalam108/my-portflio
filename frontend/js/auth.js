// =========================================
// Frontend Admin Authentication Helpers
// =========================================

import { rawApi } from "./api.js";

const SESSION_KEY = "kalam-admin-session";
let session = null;
let refreshing = null;

export function getSession() {
  return session;
}

export function loadSession() {
  try {
    session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  } catch {
    session = null;
  }
  return session;
}

export function saveSession(nextSession) {
  session = nextSession;
  try {
    if (nextSession) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export async function freshToken(force = false) {
  if (!session) {
    throw Object.assign(new Error("Please log in."), { status: 401 });
  }
  const soon = Math.floor(Date.now() / 1000) + 60;
  if (!force && session.expires_at > soon) {
    return session.access_token;
  }
  if (!refreshing) {
    refreshing = rawApi("/api/auth?action=refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: session.refresh_token })
    })
      .then((s) => {
        saveSession(Object.assign({}, session, s));
        return s.access_token;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

export async function adminApi(path, method = "GET", body, onUnauthorized, retried = false) {
  const token = await freshToken(false);
  try {
    return await rawApi(path, {
      method,
      headers: Object.assign(
        { Authorization: "Bearer " + token },
        body !== undefined ? { "Content-Type": "application/json" } : {}
      ),
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch (err) {
    if (err.status === 401 && !retried) {
      try {
        await freshToken(true);
      } catch {
        if (onUnauthorized) onUnauthorized("Your login expired. Please log in again.");
        throw err;
      }
      return adminApi(path, method, body, onUnauthorized, true);
    }
    if ((err.status === 401 || err.status === 403) && onUnauthorized) {
      onUnauthorized(err.message);
    }
    throw err;
  }
}

const postJson = (action, body) =>
  rawApi("/api/auth?action=" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

// step 1: email + password → a 6-digit code is emailed; returns { ticket, sentTo }
export async function loginAdmin(email, password) {
  return postJson("login", { email, password });
}

export async function resendAdminCode(ticket) {
  return postJson("resend", { ticket });
}

// step 2: the 6-digit code → real session
export async function verifyAdminCode(ticket, code) {
  const s = await postJson("verify", { ticket, code });
  saveSession(s);
  return s;
}

// forgot password: email → code (checked) → new password → saved and logged in
export async function forgotPassword(email) {
  return postJson("forgot", { email });
}

export async function resendResetCode(ticket) {
  return postJson("forgot-resend", { ticket });
}

// the code is checked first → returns a "new password" ticket
export async function verifyResetCode(ticket, code) {
  return postJson("forgot-verify", { ticket, code });
}

export async function resetPassword(ticket, password) {
  const s = await postJson("reset", { ticket, password });
  saveSession(s);
  return s;
}

// back from "Sign in with Google": /admin.html#access_token=…&refresh_token=…&expires_in=…
export async function adoptGoogleLogin(hash) {
  const p = new URLSearchParams(String(hash || "").replace(/^#/, ""));
  if (p.get("error_description")) {
    throw new Error(p.get("error_description").replace(/\+/g, " "));
  }
  const access = p.get("access_token");
  if (!access) return null;
  const candidate = {
    access_token: access,
    refresh_token: p.get("refresh_token") || "",
    expires_at: Math.floor(Date.now() / 1000) + Number(p.get("expires_in") || 3600)
  };
  try {
    // the server checks the admins table; a normal Google account is refused here
    const me = await rawApi("/api/auth?action=me", { method: "POST", headers: { Authorization: "Bearer " + access } });
    saveSession(Object.assign(candidate, { email: me.email }));
    return candidate;
  } catch (err) {
    await fetch("/api/auth?action=logout", { method: "POST", headers: { Authorization: "Bearer " + access } }).catch(() => {});
    throw err;
  }
}

export async function logoutAdmin() {
  const token = session && session.access_token;
  saveSession(null);
  if (token) {
    await fetch("/api/auth?action=logout", {
      method: "POST",
      headers: { Authorization: "Bearer " + token }
    }).catch(() => {});
  }
}

