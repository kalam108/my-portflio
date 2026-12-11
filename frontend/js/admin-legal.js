// =========================================
// Admin → Legal & Help
// Help & Support page settings, receipt header, and the Privacy / Terms / Refund / Content pages.
// =========================================

import { escapeHtml as esc } from "./components/utils.js";
import { legalBodyHtml } from "./learn-portal.js";

const ICON = { privacy: "🔒", terms: "📄", refund: "💸", content: "©️" };
const view = { edit: "" };
const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

export async function showLegal(ctx) {
  const { api, content, toast } = ctx;
  let prof;
  let pages;
  try {
    [prof, pages] = await Promise.all([api("/api/admin?table=profile"), api("/api/admin?table=site_pages")]);
  } catch (err) {
    content().innerHTML = `<div class="card"><b>⚖️ Legal &amp; Help</b><p class="muted" style="margin:6px 0 0">${
      /site_pages|relation|schema|column/i.test(err.message) ? "Run <b>database/migrations/015_portal_help_legal.sql</b> in Supabase first, then open this page again." : esc(err.message)
    }</p></div>`;
    return;
  }
  if (!("support_email" in prof)) {
    content().innerHTML = '<div class="card"><b>⚖️ Legal &amp; Help</b><p class="muted" style="margin:6px 0 0">Run <b>database/migrations/015_portal_help_legal.sql</b> in Supabase first.</p></div>';
    return;
  }

  const topics = (prof.help_topics || []).join("\n");
  const help =
    '<form class="card form" id="lgHelp" novalidate><h2 style="margin:0;font-size:18px">🎧 Help &amp; Support page</h2>' +
    '<p class="muted" style="margin:0">WhatsApp number comes from Profile. Students see these on “Help &amp; Support”.</p><div class="form-grid">' +
    `<label>Support email<input type="email" id="lhEmail" maxlength="150" value="${esc(prof.support_email || "")}" placeholder="${esc(prof.email || "help@example.com")}"></label>` +
    `<label>Reply time<input type="text" id="lhHours" maxlength="100" value="${esc(prof.support_hours || "")}" placeholder="Sun–Fri, 4 PM – 8 PM"></label>` +
    `<label class="wide">Help topics — one per line: emoji · title · short text<textarea id="lhTopics" rows="5" maxlength="1400" placeholder="📘 · Course doubt · Stuck on a lesson or code not working">${esc(topics)}</textarea>` +
    "<small>Empty = 4 ready topics (course doubt, payment, login, career). Max 8.</small></label></div>" +
    '<div class="card-actions"><button type="submit" class="btn btn-sm">Save</button></div></form>';

  const receipt =
    '<form class="card form" id="lgReceipt" novalidate><h2 style="margin:0;font-size:18px">🧾 Receipts</h2>' +
    '<p class="muted" style="margin:0">A receipt is made by itself when you approve a paid request. Number: KR-year-0001, KR-year-0002 …</p><div class="form-grid">' +
    `<label>Name on receipt<input type="text" id="lrName" maxlength="80" value="${esc(prof.receipt_name || "")}" placeholder="Kalam. Learn"></label>` +
    `<label>Address line<input type="text" id="lrAddr" maxlength="150" value="${esc(prof.receipt_address || "")}" placeholder="Itahari, Sunsari, Nepal"></label></div>` +
    '<div class="card-actions"><button type="submit" class="btn btn-sm">Save</button></div></form>';

  const row = (p) => {
    if (view.edit === p.id) {
      return (
        `<li class="lg-edit" data-pid="${p.id}"><div class="lg-edit-head"><b>✏️ ${esc(p.title)}</b><small class="muted">Write each part as “## Heading”, then its text. The date updates by itself.</small></div>` +
        `<label>Page title<input type="text" id="leTitle" maxlength="120" value="${esc(p.title)}"></label>` +
        `<div class="lg-edit-grid"><textarea id="leBody" rows="16" maxlength="20000" aria-label="Page text">${esc(p.body || "")}</textarea>` +
        `<div class="lg-preview" id="lePreview" aria-label="Preview"><small>PREVIEW</small>${legalBodyHtml(p.body)}</div></div>` +
        '<p class="form-error" id="leErr" role="alert"></p>' +
        '<div class="card-actions"><button type="button" class="btn btn-sm" data-lsave>Save</button><button type="button" class="btn btn-ghost btn-sm" data-lcancel>Cancel</button></div></li>'
      );
    }
    return (
      `<li class="lg-row"><span class="lg-ic" aria-hidden="true">${ICON[p.slug] || "📄"}</span><span class="grow"><b>${esc(p.title)}</b><small class="muted">Updated ${esc(fmt(p.updated_at))}</small></span>` +
      `<label class="lg-foot-sw"><small class="muted">In footer</small><span class="toggle"><input type="checkbox" data-lfoot="${p.id}"${p.in_footer ? " checked" : ""}><span aria-hidden="true"></span><span class="sr-only">Show ${esc(p.title)} in the footer</span></span></label>` +
      `<span class="card-actions"><button type="button" class="btn btn-ghost btn-sm" data-ledit="${p.id}">✏️ Edit</button><a class="btn btn-ghost btn-sm" href="/legal.html?p=${esc(p.slug)}" target="_blank" rel="noopener">View ↗</a></span></li>`
    );
  };
  const legal =
    '<div class="card"><h2 style="margin:0 0 4px;font-size:18px">📚 Legal pages</h2>' +
    '<p class="muted" style="margin:0 0 12px">These show at /legal.html, in the website footer and under “Terms &amp; Policies” in the student portal. The Contact page uses Profile and the Help settings above.</p>' +
    `<ul class="lg-list">${pages.map(row).join("")}</ul></div>`;

  const notes =
    '<div class="card"><b>💡 Suggestions</b><p class="muted" style="margin:4px 0 0">Student suggestions and Contact-page messages arrive in <b>Messages</b> (with a 💡 or “Contact page” subject).</p></div>' +
    '<div class="lg-warn">⚖️ These are simple starting texts, not legal advice. For a business, ask someone who knows Nepal’s Privacy Act 2075 to read them once.</div>';

  content().innerHTML = `<div class="lg-page">${help}${receipt}${legal}${notes}</div>`;
  const again = () => showLegal(ctx);
  const save = async (body, msg) => {
    try {
      await api("/api/admin?table=profile", "PATCH", body);
      toast(msg);
    } catch (err) {
      toast(err.message, true);
    }
  };

  document.getElementById("lgHelp").onsubmit = (e) => {
    e.preventDefault();
    save(
      {
        support_email: document.getElementById("lhEmail").value.trim(),
        support_hours: document.getElementById("lhHours").value.trim(),
        help_topics: document.getElementById("lhTopics").value.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 8)
      },
      "Help page saved ✓"
    );
  };
  document.getElementById("lgReceipt").onsubmit = (e) => {
    e.preventDefault();
    save({ receipt_name: document.getElementById("lrName").value.trim(), receipt_address: document.getElementById("lrAddr").value.trim() }, "Receipt details saved ✓");
  };

  const body = document.getElementById("leBody");
  if (body) {
    body.focus();
    body.oninput = () => {
      document.getElementById("lePreview").innerHTML = "<small>PREVIEW</small>" + legalBodyHtml(body.value);
    };
  }

  content().onchange = async (e) => {
    const sw = e.target.closest("[data-lfoot]");
    if (!sw) return;
    try {
      await api("/api/admin?table=site_pages&id=" + sw.dataset.lfoot, "PATCH", { in_footer: sw.checked });
      toast(sw.checked ? "Shown in the footer" : "Hidden from the footer");
    } catch (err) {
      sw.checked = !sw.checked;
      toast(err.message, true);
    }
  };
  content().onclick = async (e) => {
    const el = (s) => e.target.closest(s);
    if (el("[data-ledit]")) {
      view.edit = el("[data-ledit]").dataset.ledit;
      return again();
    }
    if (el("[data-lcancel]")) {
      view.edit = "";
      return again();
    }
    if (el("[data-lsave]")) {
      const err = document.getElementById("leErr");
      const title = document.getElementById("leTitle").value.trim();
      if (!title) return (err.textContent = "Write a page title.");
      el("[data-lsave]").disabled = true;
      try {
        await api("/api/admin?table=site_pages&id=" + view.edit, "PATCH", { title, body: document.getElementById("leBody").value });
        view.edit = "";
        toast("Page saved ✓ — the date is updated");
        return again();
      } catch (ex) {
        err.textContent = ex.message;
        el("[data-lsave]").disabled = false;
      }
    }
  };
}
