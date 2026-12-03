// =========================================
// Frontend API Client (/api/*)
// =========================================

import { showToast } from "./components/utils.js";

export async function rawApi(path, opts) {
  const res = await fetch(path, opts);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = new Error(
      (data && data.error) || `Server error ${res.status}. Is the site running on Vercel (or \`vercel dev\`)?`
    );
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function loadPortfolioContent(contentState) {
  try {
    const controller = "AbortController" in window ? new AbortController() : null;
    const timer = setTimeout(() => {
      if (controller) controller.abort();
    }, 8000);
    const res = await fetch("/api/content", {
      headers: { Accept: "application/json" },
      signal: controller ? controller.signal : undefined
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error("status " + res.status);
    const data = await res.json();
    Object.keys(contentState).forEach((k) => {
      if (data[k] !== undefined && data[k] !== null) contentState[k] = data[k];
    });
    try {
      localStorage.setItem("contentCopy", JSON.stringify(data));
    } catch {
      // ignore storage quota issues
    }
    return true;
  } catch (e) {
    console.warn("Portfolio content could not be loaded:", e.message);
    let saved = null;
    try {
      saved = JSON.parse(localStorage.getItem("contentCopy") || "null");
    } catch {
      saved = null;
    }
    if (saved && typeof saved === "object") {
      Object.keys(contentState).forEach((k) => {
        if (saved[k] !== undefined && saved[k] !== null) contentState[k] = saved[k];
      });
      setTimeout(() => showToast("You are offline — showing the last saved version."), 600);
      return true;
    }
    return false;
  }
}

export async function postJson(path, payload) {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (!res.ok) {
      return {
        ok: false,
        error: (data && data.error) || "The server answered with error " + res.status + "."
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach the server. Check your internet connection." };
  }
}

export function getVisitId() {
  let id = "";
  try {
    id = sessionStorage.getItem("visitId") || "";
  } catch {
    id = "";
  }
  if (!/^[a-z0-9-]{8,40}$/i.test(id)) {
    id =
      window.crypto && crypto.randomUUID
        ? crypto.randomUUID()
        : "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    try {
      sessionStorage.setItem("visitId", id);
    } catch {
      // ignore
    }
  }
  return id;
}

export function sendBeaconJson(url, data) {
  try {
    const body = JSON.stringify(data);
    if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: "application/json" }))) {
      return;
    }
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true
    }).catch(() => {});
  } catch {
    // counting is optional
  }
}

