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

export async function loginAdmin(email, password) {
  const s = await rawApi("/api/auth?action=login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password })
  });
  saveSession(s);
  return s;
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

