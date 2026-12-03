// POST /api/visit  {path, visit_id, ref, src}  →  counts one visit for the Dashboard.
// Saved: a random visit id made by the browser, phone/computer, rough city from Vercel,
// and where the visitor came from (Google, Facebook…). Never a name, never the real IP.
const { db, send, handler, readBody, ipHash } = require("./_lib");

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i;
const clean = (v, max) => String(v || "").replace(/[^\p{L}\p{N} .,'\-]/gu, "").trim().slice(0, max);

function device(ua) {
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return "phone";
  return "computer";
}
const SOURCES = [
  [/google\./, "Google"], [/bing\.|duckduckgo|yahoo\./, "Search"], [/facebook|fb\.|messenger/, "Facebook"],
  [/instagram/, "Instagram"], [/linkedin|lnkd\.in/, "LinkedIn"], [/whatsapp|wa\.me/, "WhatsApp"],
  [/youtube|youtu\.be/, "YouTube"], [/github/, "GitHub"], [/t\.co$|twitter|x\.com/, "X / Twitter"], [/tiktok/, "TikTok"],
];
function source(ref, src, host) {
  const s = clean(src, 20).toLowerCase();
  if (s === "app") return "Installed app";
  if (s) return s.charAt(0).toUpperCase() + s.slice(1);
  let h = "";
  try { h = new URL(String(ref || "")).hostname.replace(/^www\./, "").toLowerCase(); } catch (e) { return "Direct"; }
  if (!h || h === String(host || "").replace(/^www\./, "").toLowerCase()) return "Direct";
  for (const [re, name] of SOURCES) if (re.test(h)) return name;
  return h.slice(0, 40);
}

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const ua = String(req.headers["user-agent"] || "");
  if (BOT.test(ua)) return send(res, 204, {});
  const b = await readBody(req);
  const path = String(b.path || "/").replace(/[^a-z0-9\-_.\/]/gi, "").slice(0, 80) || "/";
  if (/admin/i.test(path)) return send(res, 204, {});
  const visitId = /^[a-z0-9-]{8,40}$/i.test(String(b.visit_id || "")) ? String(b.visit_id) : "";

  // the same visit (reload in the same tab) counts once
  if (visitId) {
    const seen = await db(`visits?select=id&visit_id=eq.${visitId}&limit=1`);
    if (seen.length) return send(res, 204, {});
  }
  let city = "";
  try { city = decodeURIComponent(String(req.headers["x-vercel-ip-city"] || "")); } catch (e) {}
  await db("visits", {
    method: "POST",
    prefer: "return=minimal",
    body: {
      path, ip_hash: ipHash(req), visit_id: visitId, device: device(ua),
      country: clean(req.headers["x-vercel-ip-country"], 2).toUpperCase(), city: clean(city, 60),
      source: source(b.ref, b.src, req.headers.host),
    },
  });
  // now and then, delete activity older than 90 days
  if (Math.random() < 0.02) db("rpc/trim_activity", { method: "POST", body: {} }).catch(() => {});
  send(res, 204, {});
});
