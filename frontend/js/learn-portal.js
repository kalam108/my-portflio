// =========================================
// Kalam. Learn — student portal pages:
// Nepali (BS) date, Help & Support + Suggestions, Terms & Policies, Payments & Receipts,
// Profile, My Courses filters, Certificates list, and the "Install app" banner.
// =========================================

import { escapeHtml as esc } from "./components/utils.js";

// ---------- Nepali date (Bikram Sambat) ----------
// Days in each BS month. Checked against real dates:
// 2080-01-01 = 14 Apr 2023 · 2081-01-01 = 13 Apr 2024 · 2082-01-01 = 14 Apr 2025 · 2083-08-25 = 11 Dec 2026.
// Add the next year here when it is known; outside this table the BS date is simply not shown.
const BS_START = { year: 2080, ad: Date.UTC(2023, 3, 14) };
const BS_MONTHS = {
  2080: [31, 32, 31, 32, 31, 30, 30, 30, 29, 29, 30, 30],
  2081: [31, 32, 31, 32, 31, 30, 30, 30, 29, 30, 29, 31],
  2082: [31, 31, 32, 31, 31, 31, 30, 29, 30, 29, 30, 30],
  2083: [31, 31, 32, 32, 31, 30, 30, 29, 30, 29, 30, 30]
};
const BS_NAMES = ["बैशाख", "जेठ", "असार", "साउन", "भदौ", "असोज", "कात्तिक", "मंसिर", "पुस", "माघ", "फागुन", "चैत"];
const NE_DIGITS = "०१२३४५६७८९";
const neNum = (n) => String(n).replace(/\d/g, (d) => NE_DIGITS[d]);

export function toBS(date = new Date()) {
  const d = new Date(date);
  // the calendar day in Nepal (UTC+5:45), whatever the phone's time zone is
  const np = new Date(d.getTime() + (5 * 60 + 45) * 60000);
  let days = Math.floor((Date.UTC(np.getUTCFullYear(), np.getUTCMonth(), np.getUTCDate()) - BS_START.ad) / 86400000);
  if (days < 0) return null;
  for (let y = BS_START.year; BS_MONTHS[y]; y++) {
    for (let m = 0; m < 12; m++) {
      const len = BS_MONTHS[y][m];
      if (days < len) return { year: y, month: m + 1, day: days + 1 };
      days -= len;
    }
  }
  return null;
}

export function bsText(date = new Date()) {
  const bs = toBS(date);
  return bs ? `${BS_NAMES[bs.month - 1]} ${neNum(bs.day)}, ${neNum(bs.year)}` : "";
}

export function dateChipHtml(svgIcon) {
  const now = new Date();
  const ad = now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kathmandu" });
  const bs = bsText(now);
  return `<span class="date-chip" title="Today in Nepal">${svgIcon}<span>${esc(ad)}</span>${bs ? `<span class="date-sep" aria-hidden="true">|</span><b lang="ne">${esc(bs)}</b>` : ""}</span>`;
}

const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");

function headCard(tag, title, sub, right = "") {
  return `<section class="card pg-head"><div><span class="tag">${tag}</span><h1>${esc(title)}</h1><p class="muted">${esc(sub)}</p></div>${right}</section>`;
}

// ---------- My Courses: chips + search ----------
export function myCoursesHtml(ctx) {
  const { courses, enrollmentFor, progressFor, isActive, sanitizeUrl, fmtTotal, filter, query } = ctx;
  const mine = courses
    .map((c) => {
      const enr = enrollmentFor(c.id);
      if (!enr || (enr.status !== "waiting" && !isActive(enr))) return null;
      const prog = progressFor(c) || { total: c.lesson_count, completed: 0 };
      const pct = prog.total ? Math.round((prog.completed / prog.total) * 100) : 0;
      const kind = enr.status === "waiting" ? "waiting" : prog.total && prog.completed >= prog.total ? "completed" : "progress";
      return { c, prog, pct, kind };
    })
    .filter(Boolean);
  const count = (k) => mine.filter((x) => k === "all" || x.kind === k).length;
  const chips = [
    ["all", "All"],
    ["progress", "In progress"],
    ["completed", "Completed"],
    ["waiting", "Waiting"]
  ]
    .map(([k, t]) => `<button type="button" class="lp-fchip${filter === k ? " on" : ""}" data-myf="${k}" aria-pressed="${filter === k}">${t} (${count(k)})</button>`)
    .join("");
  const card = ({ c, prog, pct, kind }) => {
    const tag = kind === "completed" ? '<span class="tag tag-green">✓ Completed</span>' : kind === "waiting" ? '<span class="tag tag-orange">⏳ Waiting</span>' : '<span class="tag">Enrolled</span>';
    const foot =
      kind === "completed"
        ? `<button type="button" class="btn btn-sm btn-block mc-cert" data-go-cert="${esc(c.slug)}">🎓 Certificate</button>`
        : kind === "waiting"
          ? '<span class="mc-wait">Kalam is checking your payment</span>'
          : `<button type="button" class="btn btn-sm btn-block" data-open-course="${esc(c.slug)}">Continue →</button>`;
    const cover = sanitizeUrl(c.cover_url);
    return (
      `<article class="card mc-card" data-find="${esc(`${c.title} ${c.tagline || ""}`.toLowerCase())}" data-kind="${kind}">` +
      `<button type="button" class="mc-cover" data-open-course="${esc(c.slug)}" aria-label="${esc(c.title)}">${cover ? `<img src="${esc(cover)}" alt="" loading="lazy">` : "<span aria-hidden=\"true\">🎬</span>"}${tag}</button>` +
      `<div class="mc-body"><b>${esc(c.title)}</b><small class="muted">${kind === "waiting" ? "Payment is being checked" : `${prog.completed} / ${prog.total} lessons${c.total_duration_sec ? " · " + esc(fmtTotal(c.total_duration_sec)) : ""}`}</small>` +
      (kind === "waiting" ? "" : `<div class="bar-track"><div class="bar-fill${kind === "completed" ? " done" : ""}" style="width:${pct}%"></div></div>`) +
      `<div class="mc-foot">${foot}</div></div></article>`
    );
  };
  return (
    headCard("My learning", "My Courses", "Continue your courses, see what is waiting, and get certificates.", '<button type="button" class="btn" data-go="catalog">+ Browse courses</button>') +
    `<div class="pg-tools"><div class="lp-chips" role="group" aria-label="Filter my courses">${chips}</div>` +
    `<label class="lp-search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg><input type="search" id="mySearch" placeholder="Search my courses…" aria-label="Search my courses" value="${esc(query)}" autocomplete="off"></label></div>` +
    (mine.length
      ? `<div class="mc-grid" id="mcGrid">${mine.map(card).join("")}</div><div class="card empty" id="mcNone" hidden>No course matches.</div>`
      : '<div class="card empty">You have not joined a course yet. <button type="button" class="link-btn" data-go="catalog">Browse courses →</button></div>')
  );
}

export function applyMyFilter(filter, query) {
  const words = String(query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  document.querySelectorAll("#mcGrid .mc-card").forEach((el) => {
    const ok = (filter === "all" || el.dataset.kind === filter) && words.every((w) => el.dataset.find.includes(w));
    el.hidden = !ok;
    if (ok) shown++;
  });
  const none = document.getElementById("mcNone");
  if (none) none.hidden = shown > 0;
}

// ---------- Certificates ----------
export function certificatesHtml(list, slugOf, verifyUrl, query) {
  const earned = `<span class="pg-count"><small class="muted">Earned</small><b>${list.length}</b></span>`;
  const head = headCard("🎓 Verified", "My Certificates", "Download as PDF, share on LinkedIn, or let anyone check the ID.", earned);
  if (!list.length) return head + '<div class="card empty">🎓 Finish every lesson of a course to get a certificate with your name, an ID and a QR code.</div>';
  const card = (x) =>
    `<article class="card ct-card" data-find="${esc(`${x.course_title} ${x.code}`.toLowerCase())}">` +
    `<div class="ct-card-top"><span aria-hidden="true">🎓</span><div class="grow"><small>VERIFIED CERTIFICATE</small><b>${esc(x.code)}</b></div><a class="ct-verify" href="${esc(verifyUrl(x.code))}" target="_blank" rel="noopener">✓ Verify</a></div>` +
    `<div class="ct-card-body"><b>${esc(x.course_title)}</b><dl><div><dt>Issued to</dt><dd>${esc(x.student_name)}</dd></div><div><dt>Completed</dt><dd>${esc(fmt(x.issued_at))}</dd></div></dl>` +
    '<div class="ct-card-btns">' +
    (slugOf[x.course_id] ? `<button type="button" class="btn btn-ghost btn-sm" data-go-cert="${esc(slugOf[x.course_id])}">⬇ PDF</button>` : `<a class="btn btn-ghost btn-sm" href="${esc(verifyUrl(x.code))}">⬇ Open</a>`) +
    `<button type="button" class="btn btn-sm" data-copy="${esc(verifyUrl(x.code))}">🔗 Share</button></div></div></article>`;
  return (
    head +
    `<div class="pg-tools"><span></span><label class="lp-search"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg><input type="search" id="ctSearch" placeholder="Search by course or ID (KLC-…)" aria-label="Search certificates" value="${esc(query)}" autocomplete="off"></label></div>` +
    `<div class="mc-grid" id="ctGrid">${list.map(card).join("")}</div><div class="card empty" id="ctNone" hidden>No certificate matches.</div>`
  );
}

export function applyCertFilter(query) {
  const words = String(query || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  document.querySelectorAll("#ctGrid .ct-card").forEach((el) => {
    el.hidden = !words.every((w) => el.dataset.find.includes(w));
    if (!el.hidden) shown++;
  });
  const none = document.getElementById("ctNone");
  if (none) none.hidden = shown > 0;
}

// ---------- Payments & Receipts ----------
export function paymentsHtml(list, courseTitle, receipt) {
  const head = headCard("🧾 Billing", "Payments & Receipts", "Your payments, their status, and receipts after Kalam approves them.");
  const rows = list.length
    ? list
        .map((e) => {
          const label = e.item_type === "course" ? courseTitle(e.course_id) : `BCA Semester ${e.semester} notes`;
          const st =
            e.status === "approved"
              ? e.amount
                ? '<span class="tag tag-green">✓ Approved</span>'
                : '<span class="tag tag-blue">Free</span>'
              : e.status === "waiting"
                ? '<span class="tag tag-orange">⏳ Checking</span>'
                : `<span class="tag tag-grey">${esc(e.status === "rejected" ? "Not approved" : e.status)}</span>`;
          const act = e.receipt_no
            ? `<button type="button" class="btn btn-ghost btn-sm" data-receipt="${esc(e.id)}">🧾 Receipt</button>`
            : `<small class="muted">${e.status === "waiting" ? "Receipt after approval" : e.amount ? "" : "No payment"}</small>`;
          return (
            `<div class="pay-row"><div class="grow"><b>${esc(label)}</b><small class="muted">${esc(fmt(e.created_at))}${e.receipt_no ? " · " + esc(e.receipt_no) : ""}</small>` +
            `${e.admin_note ? `<small class="muted">${esc(e.admin_note)}</small>` : ""}</div><b class="pay-amt">${e.amount ? "Rs " + Number(e.amount).toLocaleString("en-IN") : "Free"}</b>${st}${act}</div>`
          );
        })
        .join("")
    : '<p class="muted" style="margin:8px 0 0">No payments or requests yet.</p>';
  return head + `<section class="card"><b class="pg-h2">Your payments</b>${rows}</section>` + (receipt ? receiptHtml(receipt) : "");
}

export function receiptHtml(r) {
  const paidDate = r.approved_at || r.created_at;
  const bs = bsText(paidDate);
  return (
    '<section class="rc-wrap" id="receiptBox"><h2 class="pg-h2 no-print">Receipt</h2><div class="rc-paper">' +
    `<div class="rc-top"><div class="rc-brand"><img src="/images/kalam.jpg" alt=""><div><b>${esc(r.issuer.name)}</b><small>${esc(r.issuer.address)}${r.issuer.whatsapp ? " · WhatsApp " + esc(r.issuer.whatsapp) : ""}</small></div></div>` +
    `<div class="rc-no"><b>RECEIPT</b><small>No. ${esc(r.receipt_no)}</small></div></div>` +
    '<div class="rc-grid">' +
    `<div><small>Student</small><b>${esc(r.student.full_name || r.student.email)}</b>${r.student.code ? ` · ${esc(r.student.code)}` : ""}</div>` +
    `<div><small>Date</small><b>${esc(fmt(paidDate))}</b>${bs ? ` · <span lang="ne">${esc(bs)}</span>` : ""}</div>` +
    `<div><small>Email</small><b>${esc(r.student.email)}</b></div>` +
    `<div><small>Approved by</small><b>${esc(r.issuer.signed_by)}</b></div></div>` +
    `<div class="rc-line"><span>${esc(r.item)}<small>Access: ${esc(r.access)}</small></span><b>Rs ${Number(r.amount).toLocaleString("en-IN")}</b></div>` +
    (r.promo_code ? `<div class="rc-promo"><span>Promo code used</span><b>${esc(r.promo_code)}</b></div>` : "") +
    `<div class="rc-total"><b>Total paid</b><b>Rs ${Number(r.amount).toLocaleString("en-IN")}</b></div>` +
    '<div class="rc-foot"><small>This receipt was made by the website after the payment was approved.<br>Questions? Help &amp; Support.</small><span class="rc-stamp">PAID ✓</span></div>' +
    '</div><div class="rc-btns no-print"><button type="button" class="btn btn-sm" data-receipt-print>⬇ Download PDF</button><button type="button" class="btn btn-ghost btn-sm" data-receipt-close>✕ Close</button></div></section>'
  );
}

// ---------- Profile ----------
export function profileHtml(s, devCount, maxDevices) {
  const initial = ((s.full_name || s.email || "S").trim()[0] || "S").toUpperCase();
  const since = s.created_at ? new Date(s.created_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "";
  const sem = Number(s.semester) || "";
  return (
    `<section class="pf-hero"><span class="pf-av" aria-hidden="true">${esc(initial)}</span><div class="grow"><div class="pf-tags"><span>🎓 Student</span>${since ? `<span>Member since ${esc(since)}</span>` : ""}</div>` +
    `<b>${esc(s.full_name || "Student")}</b><small>${esc(s.email || "")}${s.phone ? " · " + esc(s.phone) : ""}</small></div></section>` +
    '<div class="pf-grid">' +
    '<form class="card pf-form" id="stProfileForm" novalidate><b class="pg-h2">Personal information</b><p class="muted">Your full name is printed on certificates and receipts.</p><div class="form-grid">' +
    `<label>Full name *<input type="text" id="prName" value="${esc(s.full_name || "")}" maxlength="120" required autocomplete="name"></label>` +
    `<label>Email<input type="email" value="${esc(s.email || "")}" disabled></label>` +
    `<label>Phone / WhatsApp<input type="tel" id="prPhone" value="${esc(s.phone || "")}" maxlength="30" placeholder="+977 98…" autocomplete="tel"></label>` +
    `<label>Address<input type="text" id="prAddress" value="${esc(s.address || "")}" maxlength="200" placeholder="e.g. Itahari-6, Sunsari" autocomplete="street-address"></label>` +
    `<label>College (optional)<input type="text" id="prCollege" value="${esc(s.college || "")}" maxlength="150" placeholder="e.g. Sushma Godawari College"></label>` +
    `<label>Semester (optional)<select id="prSem"><option value="">—</option>${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option value="${n}"${n === sem ? " selected" : ""}>${n}${["st", "nd", "rd"][n - 1] || "th"} semester</option>`).join("")}</select></label>` +
    '</div><p class="form-error" id="prErr" role="alert"></p><div><button type="submit" class="btn">💾 Save changes</button></div></form>' +
    '<div class="pf-side">' +
    `<div class="card"><b class="pg-h2">🔐 Password &amp; devices</b><p class="muted">Change your password or log out an old phone.</p><div class="pf-btns"><button type="button" class="btn btn-ghost btn-sm" data-pw-reset>Change password</button><button type="button" class="btn btn-ghost btn-sm" data-go="devices">My devices (${devCount}/${maxDevices})</button></div></div>` +
    '<div class="pf-tips"><b>🛡️ Stay safe</b><span>✓ Use 8+ letters with A, a, 1 and a symbol</span><span>✓ Never share your password or the email code</span><span>✓ Keep your WhatsApp number up to date</span></div>' +
    "</div></div>"
  );
}

// ---------- Help & Support + Suggestions ----------
const TOPIC_BG = ["#dbeafe", "#fef3c7", "#fee2e2", "#dcfce7", "#ede9fe", "#fce7f3", "#e0f2fe", "#f1f5f9"];
export function helpHtml(sup, student) {
  const wa = (text) => (sup.whatsapp ? `https://wa.me/${sup.whatsapp}?text=${encodeURIComponent(text)}` : "");
  const who = `${student.full_name || student.email} (${student.student_code || "student"})`;
  const topics = (sup.topics || [])
    .map((t, i) => {
      const link = wa(`Hi Kalam, I am ${who}. ${t.title}: `);
      return (
        `<article class="card hp-card"><div class="hp-in"><span class="hp-ic" style="background:${TOPIC_BG[i % TOPIC_BG.length]}" aria-hidden="true">${esc(t.icon)}</span><b>${esc(t.title)}</b><small class="muted">${esc(t.text)}</small></div>` +
        (link ? `<a class="hp-go" href="${esc(link)}" target="_blank" rel="noopener noreferrer">💬 Ask on WhatsApp <span aria-hidden="true">→</span></a>` : "") +
        "</article>"
      );
    })
    .join("");
  const contact =
    '<section class="card hp-contact"><span class="hp-big" aria-hidden="true">⏰</span><div class="grow"><b>Reply time</b>' +
    `<small class="muted">${esc(sup.hours || "Kalam replies after college and work.")} Urgent? WhatsApp is fastest.</small></div><span class="pf-btns">` +
    (sup.whatsapp ? `<a class="btn btn-sm hp-wa" href="${esc(wa(`Hi Kalam, I am ${who}.`))}" target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>` : "") +
    (sup.email ? `<a class="btn btn-ghost btn-sm" href="mailto:${esc(sup.email)}?subject=${encodeURIComponent("Kalam Learn help — " + (student.student_code || ""))}">✉️ Email</a>` : "") +
    "</span></section>";
  const sug =
    '<form class="card hp-sug" id="sugForm" novalidate><div class="hp-sug-l"><b class="pg-h2">💡 Suggestions</b><p class="muted">Tell Kalam what to add or improve. It goes straight to his messages.</p>' +
    [
      ["📚", "New course or topic", "e.g. React, Flutter, a BCA subject"],
      ["🎬", "Video lessons", "Speed, sound, length"],
      ["🖥️", "This portal", "Something hard to find or use"]
    ]
      .map(([e, t, d]) => `<div class="hp-idea"><span aria-hidden="true">${e}</span><span><b>${t}</b><small class="muted">${d}</small></span></div>`)
      .join("") +
    '</div><div class="hp-sug-r"><div class="lp-chips" role="radiogroup" aria-label="Topic">' +
    ["New course", "Videos", "Portal", "Other"].map((t, i) => `<button type="button" class="lp-fchip${i === 0 ? " on" : ""}" data-sugt="${t}" role="radio" aria-checked="${i === 0}">${t}</button>`).join("") +
    '</div><textarea id="sugText" rows="5" maxlength="1000" placeholder="Tell what we can improve or what you would love to see next…" aria-label="Your suggestion"></textarea>' +
    '<p class="form-error" id="sugErr" role="alert"></p><div class="hp-sug-foot"><small class="muted" id="sugCount">0 / 1000</small><button type="submit" class="btn btn-sm" id="sugBtn">Send suggestion</button></div></div></form>';
  return (
    headCard("🎧 Student support", "How can we help you?", sup.whatsapp ? "Pick a topic — WhatsApp opens with your question ready to send." : "Pick a topic, then message Kalam.") +
    (topics ? `<div class="hp-grid">${topics}</div>` : "") +
    contact +
    sug
  );
}

// ---------- Terms & Policies (inside the portal) ----------
// "## Heading" lines become headings; everything else is plain text (no HTML from the database)
export function legalBodyHtml(body) {
  const parts = String(body || "").replace(/\r\n/g, "\n").split(/\n(?=## )/);
  let n = 0;
  return parts
    .map((part) => {
      const lines = part.trim().split("\n");
      if (!lines[0]) return "";
      let h = "";
      if (lines[0].startsWith("## ")) {
        n++;
        h = `<h2>${n}. ${esc(lines.shift().slice(3).trim())}</h2>`;
      }
      const paras = lines
        .join("\n")
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`)
        .join("");
      return `<section class="lg-sec">${h}${paras}</section>`;
    })
    .join("");
}

export const LEGAL_TABS = [
  ["terms", "📄 Terms"],
  ["privacy", "🔒 Privacy"],
  ["refund", "💸 Refund"],
  ["content", "©️ Content"]
];

export function termsHtml(data, slug) {
  const page = data && data.page;
  const tabs = `<div class="lp-chips pg-tabs">${LEGAL_TABS.map(([k, t]) => `<button type="button" class="lp-fchip${k === slug ? " on" : ""}" data-legal="${k}">${t}</button>`).join("")}<a class="lp-fchip" href="/legal.html?p=contact">✉️ Contact</a></div>`;
  const updated = page && page.updated_at ? `<span class="date-chip">🗓 Updated ${esc(fmt(page.updated_at))}</span>` : "";
  const head = headCard("📄 Student agreement", "Terms & Policies", "Terms, privacy, refund and content rules for Kalam Learn students.", `<span class="pf-btns">${updated}<button type="button" class="btn btn-ghost btn-sm" data-go="help">🎧 Need help?</button></span>`);
  if (!page) return head + tabs + '<div class="card empty">This page is not ready yet.</div>';
  return head + tabs + `<article class="card lg-body"><h2 class="lg-title">${esc(page.title)}</h2>${legalBodyHtml(page.body)}<p class="lg-ask">Questions? <button type="button" class="link-btn" data-go="help">Help &amp; Support</button></p></article>`;
}

// ---------- "Install app" banner (Android/desktop Chrome; iPhone shows how) ----------
let deferredPrompt = null;
const DISMISS_KEY = "kalam_learn_install_dismissed";
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  showInstallBanner();
});
window.addEventListener("appinstalled", () => hideInstallBanner(false));

function dismissedRecently() {
  try {
    const t = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return t && Date.now() - t < 7 * 86400000;
  } catch {
    return false;
  }
}

export function showInstallBanner() {
  if (document.getElementById("installBanner") || dismissedRecently()) return;
  if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return;
  if (!document.querySelector(".lms")) return; // only inside the student portal
  const ua = navigator.userAgent || "";
  const ios = /iphone|ipad|ipod/i.test(ua) && /safari/i.test(ua) && !/crios|fxios/i.test(ua);
  if (!deferredPrompt && !ios) return;
  const el = document.createElement("div");
  el.id = "installBanner";
  el.className = "install-banner";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "Install Kalam Learn");
  el.innerHTML =
    '<img src="/icons/icon-192.png" alt=""><div class="grow"><b>Install Kalam Learn</b><small>' +
    (ios ? "Tap Share ⬆ → Add to Home Screen" : "Open your courses like an app") +
    "</small></div>" +
    (deferredPrompt ? '<button type="button" class="btn btn-sm" data-install>Install</button>' : "") +
    '<button type="button" class="icon-btn" data-install-close aria-label="Close">✕</button>';
  document.body.appendChild(el);
  el.addEventListener("click", async (ev) => {
    if (ev.target.closest("[data-install]") && deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice.catch(() => {});
      deferredPrompt = null;
      hideInstallBanner(false);
    } else if (ev.target.closest("[data-install-close]")) hideInstallBanner(true);
  });
}

function hideInstallBanner(remember) {
  const el = document.getElementById("installBanner");
  if (el) el.remove();
  if (remember) {
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
  }
}
