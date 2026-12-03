// =========================================
// Shared DOM, Sanitization & UI Utilities
// =========================================

export function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizeUrl(rawUrl, origin = typeof window !== "undefined" ? window.location.origin : "https://localhost") {
  if (!rawUrl || typeof rawUrl !== "string") {
    return "";
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || /^(javascript|vbscript|data):/i.test(trimmed)) {
    return "";
  }
  try {
    const parsed = new URL(trimmed, origin);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return trimmed;
    }
  } catch {
    return "";
  }
  return "";
}

export function safeAdminLink(u) {
  const s = String(u || "").trim();
  return /^https?:\/\//i.test(s) || /^images\/[a-z0-9._-]+$/i.test(s) ? s : "";
}

export function buildYoutubeEmbedUrl(rawUrl) {
  const safe = String(rawUrl || "").trim();
  if (!safe) {
    return "";
  }
  if (/^[a-zA-Z0-9_-]{11}$/.test(safe)) {
    return "https://www.youtube-nocookie.com/embed/" + safe + "?rel=0";
  }
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (
      host !== "youtube.com" &&
      host !== "m.youtube.com" &&
      host !== "youtu.be" &&
      host !== "youtube-nocookie.com"
    ) {
      return "";
    }
    const listId = parsed.searchParams.get("list");
    let videoId = "";
    if (host === "youtu.be") {
      videoId = parsed.pathname.replace(/^\//, "").split("/")[0];
    } else if (parsed.pathname.startsWith("/embed/") || parsed.pathname.startsWith("/shorts/")) {
      videoId = parsed.pathname.split("/")[2] || "";
    } else {
      videoId = parsed.searchParams.get("v") || "";
    }
    if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
      return "https://www.youtube-nocookie.com/embed/" + videoId + "?rel=0";
    }
    if (listId && /^[a-zA-Z0-9_-]{10,64}$/.test(listId)) {
      return "https://www.youtube-nocookie.com/embed/videoseries?list=" + encodeURIComponent(listId);
    }
  } catch {
    return "";
  }
  return "";
}

export function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) {
    return;
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3200);
}

export function createSvgIcon(pathMarkup, size = 18) {
  return (
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pathMarkup}</svg>`
  );
}

