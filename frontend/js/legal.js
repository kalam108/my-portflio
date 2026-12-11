// =========================================
// /legal.html?p=privacy | terms | refund | content | contact
// Text comes from Admin → Legal & Help (no HTML is taken from the database).
// =========================================

import { escapeHtml as esc } from "./components/utils.js";
import { legalBodyHtml, bsText } from "./learn-portal.js";

const TABS = [
  ["privacy", "🔒 Privacy"],
  ["terms", "📄 Terms"],
  ["refund", "💸 Refund"],
  ["content", "©️ Content"],
  ["contact", "✉️ Contact"]
];
const app = document.getElementById("legalApp");
const slug = (() => {
  const p = new URLSearchParams(location.search).get("p") || "privacy";
  return TABS.some(([k]) => k === p) ? p : "privacy";
})();

function toast(msg, bad) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = "toast show" + (bad ? " error" : "");
  setTimeout(() => (t.className = "toast"), 3200);
}

const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

async function load(which) {
  const r = await fetch(`/api/content?page=${which}`);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || "This page is not ready yet.");
  return data;
}

function tabsHtml(pages) {
  const have = new Set((pages || []).map((p) => p.slug));
  return (
    '<nav class="lp-chips lg-tabs" aria-label="Policies">' +
    TABS.filter(([k]) => k === "contact" || have.has(k) || !pages)
      .map(([k, t]) => `<a class="lp-fchip${k === slug ? " on" : ""}" href="/legal.html?p=${k}"${k === slug ? ' aria-current="page"' : ""}>${t}</a>`)
      .join("") +
    "</nav>"
  );
}

function footerHtml(pages) {
  const links = TABS.filter(([k]) => k === "contact" || (pages || []).some((p) => p.slug === k))
    .map(([k, t]) => `<a href="/legal.html?p=${k}">${esc(t.split(" ").slice(1).join(" "))}</a>`)
    .join("");
  return `<span>© ${new Date().getFullYear()} Kalam Kumar Chaudhary</span>${links}`;
}

function pageHtml(data) {
  const p = data.page;
  const bs = bsText(p.updated_at);
  const heads = [];
  String(p.body || "").replace(/^## (.+)$/gm, (_, h) => heads.push(h.trim()));
  const toc = heads.length > 2 ? `<nav class="card lg-toc" aria-label="On this page"><small>ON THIS PAGE</small>${heads.map((h, i) => `<a href="#s${i + 1}">${i + 1}. ${esc(h)}</a>`).join("")}</nav>` : "";
  let body = legalBodyHtml(p.body);
  let n = 0;
  body = body.replace(/<section class="lg-sec"><h2>/g, () => `<section class="lg-sec" id="s${++n}"><h2>`);
  const wa = data.contact && data.contact.whatsapp;
  return (
    `<div class="lg-top"><span class="tag">Last updated: ${esc(fmt(p.updated_at))}${bs ? ` · <span lang="ne">${esc(bs)}</span>` : ""}</span><h1>${esc(p.title)}</h1></div>` +
    `<div class="lg-layout">${toc}<article class="card lg-body">${body}` +
    `<p class="lg-ask">Questions? <a href="/legal.html?p=contact">Contact us</a>${wa ? ` or WhatsApp <a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener noreferrer">+${esc(wa)}</a>` : ""}.</p></article></div>`
  );
}

function contactHtml(c) {
  const cards = [
    c.whatsapp ? ["💬", "WhatsApp", `+${c.whatsapp}`, c.hours ? `Fastest — ${c.hours}` : "Fastest way to reach us", `https://wa.me/${c.whatsapp}`] : null,
    c.email ? ["✉️", "Email", c.email, "Reply within 1–2 days", `mailto:${c.email}`] : null,
    c.location ? ["📍", "Address", c.location, "Online classes only — no office visits", ""] : null
  ].filter(Boolean);
  return (
    '<div class="lg-top"><h1>Contact us</h1><p class="muted">We are a small team — usually just Kalam. Pick the easiest way.</p></div>' +
    `<div class="lg-cards">${cards
      .map(([e, t, v, d, href]) => `<div class="card lg-cc"><span aria-hidden="true">${e}</span><small>${t.toUpperCase()}</small>${href ? `<a href="${esc(href)}"${href.startsWith("http") ? ' target="_blank" rel="noopener noreferrer"' : ""}><b>${esc(v)}</b></a>` : `<b>${esc(v)}</b>`}<small class="muted">${esc(d)}</small></div>`)
      .join("")}</div>` +
    '<form class="card lg-form" id="lgForm" novalidate><b class="pg-h2">Send a message</b><p class="muted">For complaints, data delete requests or business questions.</p>' +
    '<div class="form-grid"><label>Name *<input type="text" id="lgName" maxlength="100" autocomplete="name" required></label><label>Email *<input type="email" id="lgEmail" maxlength="150" autocomplete="email" required></label></div>' +
    '<div class="lg-topic"><span>Topic</span><div class="lp-chips" role="radiogroup" aria-label="Topic">' +
    ["Question", "Complaint", "Delete my data", "Business"].map((t, i) => `<button type="button" class="lp-fchip${i === 0 ? " on" : ""}" data-topic="${t}" role="radio" aria-checked="${i === 0}">${t}</button>`).join("") +
    '</div></div><label>Message *<textarea id="lgMsg" rows="5" maxlength="3000" required></textarea></label>' +
    '<input type="text" name="website_url" id="lgHp" tabindex="-1" autocomplete="off" class="hp-field" aria-hidden="true">' +
    '<p class="form-error" id="lgErr" role="alert"></p><div><button type="submit" class="btn" id="lgBtn">Send message</button></div></form>'
  );
}

async function main() {
  const started = Date.now();
  let data;
  try {
    // the contact page reads the contact details that come with the privacy page
    data = await load(slug === "contact" ? "privacy" : slug);
  } catch (err) {
    if (slug !== "contact") {
      app.innerHTML = tabsHtml(null) + `<div class="card empty">${esc(err.message)}</div>`;
      return;
    }
    data = { pages: null, contact: {} };
  }
  document.title = `${slug === "contact" ? "Contact" : data.page.title} | Kalam Kumar Chaudhary`;
  app.innerHTML = tabsHtml(data.pages) + (slug === "contact" ? contactHtml(data.contact || {}) : pageHtml(data));
  document.getElementById("legalFooter").innerHTML = footerHtml(data.pages);

  const form = document.getElementById("lgForm");
  if (!form) return;
  form.addEventListener("click", (e) => {
    const t = e.target.closest("[data-topic]");
    if (!t) return;
    form.querySelectorAll("[data-topic]").forEach((b) => {
      b.classList.toggle("on", b === t);
      b.setAttribute("aria-checked", String(b === t));
    });
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const err = document.getElementById("lgErr");
    const btn = document.getElementById("lgBtn");
    err.textContent = "";
    btn.disabled = true;
    try {
      const topic = (form.querySelector("[data-topic].on") || {}).dataset?.topic || "Question";
      const r = await fetch("/api/message", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: document.getElementById("lgName").value,
          email: document.getElementById("lgEmail").value,
          subject: `Contact page — ${topic}`,
          message: document.getElementById("lgMsg").value,
          website_url: document.getElementById("lgHp").value,
          started_at: started
        })
      });
      const out = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(out.error || "Message could not be sent.");
      form.reset();
      toast("Message sent ✓ Kalam will reply soon.");
    } catch (ex) {
      err.textContent = ex.message;
    } finally {
      btn.disabled = false;
    }
  };
}

main();
