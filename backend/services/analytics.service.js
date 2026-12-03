// =========================================
// Privacy-First Visitor Analytics Service
// =========================================

const { db } = require("../config/supabase");
const { validateTrackEvents } = require("../middleware/validation");
const { ipHash } = require("../utils/helpers");

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i;
const clean = (v, max) => String(v || "").replace(/[^\p{L}\p{N} .,'\-]/gu, "").trim().slice(0, max);

function detectDevice(ua) {
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return "phone";
  return "computer";
}

const SOURCES = [
  [/google\./, "Google"],
  [/bing\.|duckduckgo|yahoo\./, "Search"],
  [/facebook|fb\.|messenger/, "Facebook"],
  [/instagram/, "Instagram"],
  [/linkedin|lnkd\.in/, "LinkedIn"],
  [/whatsapp|wa\.me/, "WhatsApp"],
  [/youtube|youtu\.be/, "YouTube"],
  [/github/, "GitHub"],
  [/t\.co$|twitter|x\.com/, "X / Twitter"],
  [/tiktok/, "TikTok"]
];

const UTM_ALIASES = [
  [/^(google|google\.com)$/, "Google"],
  [/^(search|bing|duckduckgo|yahoo)$/, "Search"],
  [/^(facebook|fb|messenger)$/, "Facebook"],
  [/^(instagram|ig)$/, "Instagram"],
  [/^(linkedin|lnkd\.in)$/, "LinkedIn"],
  [/^(whatsapp|wa|wa\.me)$/, "WhatsApp"],
  [/^(youtube|yt|youtu\.be)$/, "YouTube"],
  [/^(github)$/, "GitHub"],
  [/^(twitter|x|t\.co|x\.com)$/, "X / Twitter"],
  [/^(tiktok)$/, "TikTok"]
];

function detectSource(ref, src, host) {
  const s = clean(src, 20).toLowerCase();
  if (s === "app") return "Installed app";
  if (s) {
    for (const [re, name] of UTM_ALIASES) {
      if (re.test(s)) return name;
    }
    for (const [re, name] of SOURCES) {
      if (re.test(s)) return name;
    }
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  let h = "";
  try {
    h = new URL(String(ref || "")).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "Direct";
  }
  if (!h || h === String(host || "").replace(/^www\./, "").toLowerCase()) return "Direct";
  for (const [re, name] of SOURCES) {
    if (re.test(h)) return name;
  }
  return h.slice(0, 40);
}

async function recordVisit(req, body) {
  const ua = String(req.headers["user-agent"] || "");
  if (BOT.test(ua)) return;
  const path = String(body.path || "/").replace(/[^a-z0-9\-_.\/]/gi, "").slice(0, 80) || "/";
  if (/admin/i.test(path)) return;
  const visitId = /^[a-z0-9-]{8,40}$/i.test(String(body.visit_id || "")) ? String(body.visit_id) : "";

  if (visitId) {
    const seen = await db(`visits?select=id&visit_id=eq.${visitId}&limit=1`);
    if (seen.length) return;
  }

  let city = "";
  try {
    city = decodeURIComponent(String(req.headers["x-vercel-ip-city"] || ""));
  } catch {
    city = "";
  }

  await db("visits", {
    method: "POST",
    prefer: "return=minimal",
    body: {
      path,
      ip_hash: ipHash(req),
      visit_id: visitId,
      device: detectDevice(ua),
      country: clean(req.headers["x-vercel-ip-country"], 2).toUpperCase(),
      city: clean(city, 60),
      source: detectSource(body.ref, body.src, req.headers.host)
    }
  });

  if (Math.random() < 0.02) {
    db("rpc/trim_activity", { method: "POST", body: {} }).catch(() => { });
  }
}

async function recordActivity(body) {
  const visitId = String(body.visit_id || "");
  if (!/^[a-z0-9-]{8,40}$/i.test(visitId)) return;

  const since = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
  const visit = await db(
    `visits?select=id,seconds&visit_id=eq.${visitId}&created_at=gte.${encodeURIComponent(since)}&limit=1`
  );
  if (!visit.length) return;

  const events = validateTrackEvents(body.events, visitId);
  if (events.length) {
    const saved = await db(`visit_events?select=id&visit_id=eq.${visitId}&limit=120`);
    const room = Math.max(0, 120 - saved.length);
    if (room) {
      await db("visit_events", {
        method: "POST",
        body: events.slice(0, room),
        prefer: "return=minimal"
      });
    }
  }

  const seconds = Math.max(0, Math.min(3600, Math.round(Number(body.seconds) || 0)));
  if (seconds > (visit[0].seconds || 0)) {
    await db(`visits?id=eq.${visit[0].id}`, {
      method: "PATCH",
      body: { seconds },
      prefer: "return=minimal"
    });
  }
}

module.exports = {
  detectDevice,
  detectSource,
  recordVisit,
  recordActivity
};

