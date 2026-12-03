// POST /api/track  {visit_id, events:[{k:"section"|"click", n:"projects"}], seconds}
// Sent by the browser when the visitor leaves or hides the page.
// Only for a visit that /api/visit saved in the last 12 hours; small and checked.
const { db, send, handler, readBody } = require("./_lib");

const NAME = /^[\p{L}\p{N} .,:·'&()\/\-→+]{1,60}$/u;

module.exports = handler(async (req, res) => {
  if (req.method !== "POST") return send(res, 405, { error: "Method not allowed" });
  const b = await readBody(req);
  const visitId = String(b.visit_id || "");
  if (!/^[a-z0-9-]{8,40}$/i.test(visitId)) return send(res, 204, {});
  const since = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
  const visit = await db(`visits?select=id,seconds&visit_id=eq.${visitId}&created_at=gte.${encodeURIComponent(since)}&limit=1`);
  if (!visit.length) return send(res, 204, {});

  const events = (Array.isArray(b.events) ? b.events : []).slice(0, 30)
    .map((e) => ({ kind: e && e.k === "click" ? "click" : e && e.k === "section" ? "section" : "", name: String((e && e.n) || "").trim().slice(0, 60) }))
    .filter((e) => e.kind && NAME.test(e.name))
    .map((e) => ({ visit_id: visitId, kind: e.kind, name: e.name }));
  if (events.length) {
    // at most 120 saved actions for one visit
    const saved = await db(`visit_events?select=id&visit_id=eq.${visitId}&limit=120`);
    const room = Math.max(0, 120 - saved.length);
    if (room) await db("visit_events", { method: "POST", body: events.slice(0, room), prefer: "return=minimal" });
  }

  const seconds = Math.max(0, Math.min(3600, Math.round(Number(b.seconds) || 0)));
  if (seconds > (visit[0].seconds || 0)) {
    await db(`visits?id=eq.${visit[0].id}`, { method: "PATCH", body: { seconds }, prefer: "return=minimal" });
  }
  send(res, 204, {});
});
