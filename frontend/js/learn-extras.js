// =========================================
// Kalam. Learn — extras: stars & reviews, certificate (with QR), verify link, SEO tags.
// Kept apart from learn.js so each file stays small.
// =========================================

import { escapeHtml as esc } from "./components/utils.js";

const QR_LIB = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js";

// ---------- Stars ----------
export function starsHtml(value, size = 15) {
  const full = Math.round(Number(value) || 0);
  return (
    `<span class="stars" style="font-size:${size}px" aria-label="${full} out of 5 stars">` +
    "★".repeat(full) +
    `<span class="stars-off">${"★".repeat(5 - full)}</span></span>`
  );
}

export function timeAgo(iso) {
  const t = new Date(iso).getTime();
  if (!t) return "";
  const days = Math.floor((Date.now() - t) / 86400000);
  if (days < 1) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} ${days < 14 ? "week" : "weeks"} ago`;
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// "Write a review" box — only for students who joined the course
export function reviewFormHtml(courseId, mine) {
  const n = mine ? Number(mine.stars) : 0;
  return (
    `<form class="rv-form" id="reviewForm" data-course-id="${esc(courseId)}" novalidate>` +
    `<b>${mine ? "Your review" : "How was the course?"}</b>` +
    (mine && mine.hidden ? '<p class="muted rv-hidden-note">Kalam has hidden this review. You can edit it.</p>' : "") +
    `<div class="rv-pick" role="radiogroup" aria-label="Stars">` +
    [1, 2, 3, 4, 5]
      .map((i) => `<button type="button" class="rv-star${i <= n ? " on" : ""}" data-star="${i}" role="radio" aria-checked="${i === n}" aria-label="${i} star${i > 1 ? "s" : ""}">★</button>`)
      .join("") +
    `</div><input type="hidden" id="rvStars" value="${n}">` +
    `<textarea id="rvBody" rows="3" maxlength="1000" placeholder="Write a few words for new students…">${esc(mine ? mine.body || "" : "")}</textarea>` +
    `<p class="form-error" id="rvErr" role="alert"></p>` +
    `<div><button type="submit" class="btn btn-sm">${mine ? "Update review" : "Post review"}</button></div></form>`
  );
}

export function reviewsCardHtml(c, data, canReview) {
  const r = c.rating || { avg: 0, count: 0, bars: [0, 0, 0, 0, 0] };
  const list = data.reviews || [];
  const bars = (r.bars || [0, 0, 0, 0, 0])
    .map((cnt, i) => {
      const w = r.count ? Math.round((cnt * 100) / r.count) : 0;
      return `<div class="rv-bar"><span>${5 - i}★</span><span class="rv-track"><span style="width:${w}%"></span></span><span class="muted">${cnt}</span></div>`;
    })
    .join("");
  const item = (x, i) =>
    `<div class="rv-item${i >= 5 ? " rv-more" : ""}"><div class="rv-top"><b>${esc(x.name)}</b><span class="muted">${esc(timeAgo(x.created_at))}</span></div>` +
    `${starsHtml(x.stars, 14)}${x.body ? `<p>${esc(x.body)}</p>` : ""}</div>`;
  return (
    '<section class="card cp-card" id="cpReviews"><h2>Student reviews</h2>' +
    (r.count
      ? `<div class="rv-sum"><div class="rv-avg"><b>${r.avg.toFixed(1)}</b>${starsHtml(r.avg, 18)}<span class="muted">${r.count} ${r.count === 1 ? "review" : "reviews"}</span></div><div class="rv-bars">${bars}</div></div>`
      : '<p class="muted" style="margin:0">No reviews yet.</p>') +
    (canReview
      ? reviewFormHtml(c.id, data.my_review)
      : '<div class="rv-note">✍️ Only students who joined this course can write a review.</div>') +
    `<div class="rv-list${list.length > 5 ? " rv-collapsed" : ""}">${list.map(item).join("")}</div>` +
    (list.length > 5 ? `<button type="button" class="btn btn-ghost btn-sm" data-rv-all>Show all ${list.length} reviews</button>` : "") +
    "</section>"
  );
}

// ---------- Certificate ----------
export function verifyUrl(code) {
  return `${window.location.origin}/learn.html?verify=${encodeURIComponent(code)}`;
}

export function hoursText(sec) {
  const s = Number(sec) || 0;
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (!h) return `${Math.max(1, m)} minutes`;
  return `${h} ${h === 1 ? "hour" : "hours"}${m ? ` ${m} min` : ""}`;
}

export function longDate(iso) {
  const d = new Date(iso || Date.now());
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

export function linkedInUrl(cert) {
  const d = new Date(cert.issued_at || Date.now());
  const q = new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name: cert.course_title,
    organizationName: "Kalam Learn",
    issueYear: String(d.getFullYear()),
    issueMonth: String(d.getMonth() + 1),
    certUrl: verifyUrl(cert.code),
    certId: cert.code
  });
  return `https://www.linkedin.com/profile/add?${q.toString()}`;
}

// PCB-style lines + faint code: LEFT side only (Kalam asked for one side)
function circuitSvg() {
  const paths = [
    ["M0 70 H40 V110 H70", "#1e3a8a"], ["M0 130 H55 V160 H95", "#15803d"], ["M0 190 H30 V240 H80", "#1e3a8a"],
    ["M0 260 H60", "#15803d"], ["M0 300 H45 V340 H100", "#1e3a8a"], ["M0 380 H25 V420 H75", "#15803d"],
    ["M0 450 H65 V480 H90", "#1e3a8a"], ["M0 520 H35 V560 H85", "#15803d"]
  ];
  const ends = [[70, 110], [95, 160], [80, 240], [60, 260], [100, 340], [75, 420], [90, 480], [85, 560]];
  return (
    '<svg class="ct-circuit" viewBox="0 0 120 500" width="120" height="500" aria-hidden="true">' +
    paths.map(([d, c]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`).join("") +
    ends.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#fef9e1" stroke="${paths[i][1]}" stroke-width="2"/>`).join("") +
    [[14, 98], [20, 228], [10, 410]].map(([x, y]) => `<rect x="${x}" y="${y}" width="14" height="10" rx="2" fill="none" stroke="#b45309" stroke-width="1.5"/>`).join("") +
    "</svg>"
  );
}

// The certificate itself: a fixed 1000 × 707 sheet (A4 landscape), scaled to fit the screen
export function certificateHtml(cert) {
  const code = esc(cert.code);
  return (
    '<div class="ct-fit"><div class="ct-sheet" role="img" aria-label="Certificate of completion">' +
    '<div class="ct-b1"></div><div class="ct-b2"></div>' +
    '<span class="ct-c ct-tl"></span><span class="ct-c ct-tr"></span><span class="ct-c ct-bl"></span><span class="ct-c ct-br"></span>' +
    '<span class="ct-glow ct-glow-g"></span><span class="ct-glow ct-glow-b"></span>' +
    circuitSvg() +
    '<div class="ct-code" aria-hidden="true">&lt;html&gt;<br>&nbsp;&lt;body&gt;<br>&nbsp;&nbsp;&lt;h1/&gt;<br>&nbsp;&lt;/body&gt;<br>&lt;/html&gt;</div>' +
    '<div class="ct-main">' +
    '<div class="ct-logo"><span>K</span><b>Kalam<i>.</i> Learn</b></div>' +
    '<div class="ct-title">CERTIFICATE</div>' +
    '<div class="ct-sub"><span></span>OF COMPLETION<span></span></div>' +
    '<div class="ct-lead">This certificate is proudly presented to</div>' +
    `<div class="ct-name">${esc(cert.student_name)}</div>` +
    '<div class="ct-for">for successfully completing the online course</div>' +
    `<div class="ct-course">${esc(cert.course_title)}</div>` +
    `<div class="ct-meta">${Number(cert.lessons) || 0} lessons · ${esc(hoursText(cert.duration_sec))} · Completed on ${esc(longDate(cert.issued_at))}</div>` +
    "</div>" +
    '<div class="ct-foot">' +
    '<div class="ct-sign"><div class="ct-sig">Kalam</div><div class="ct-sig-line">Kalam Kumar Chaudhary</div><div class="ct-sig-role">Teacher · Kalam Learn</div></div>' +
    '<div class="ct-seal" aria-hidden="true"><span class="ct-rib ct-rib-b"></span><span class="ct-rib ct-rib-g"></span>' +
    '<span class="ct-medal"><span class="ct-medal-in"><span class="ct-medal-ring"><small>KALAM LEARN</small><b>★</b><small>CERTIFIED</small></span></span></span></div>' +
    '<div class="ct-idbox">' +
    `<div class="ct-id"><div>Certificate ID<br><b>${code}</b><br><span class="ct-scan">Scan QR to verify</span></div><span class="ct-qr" data-qr="${esc(verifyUrl(cert.code))}"></span></div>` +
    // no QR scanner? the same check, typed by hand
    `<div class="ct-link">${esc(verifyUrl(cert.code).replace(/^https?:\/\//, ""))}</div></div>` +
    "</div></div></div>"
  );
}

function loadScript(src) {
  return new Promise((ok, bad) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = ok;
    s.onerror = bad;
    document.head.appendChild(s);
  });
}

// draw every [data-qr] as a crisp SVG (the phone camera opens the verify page)
export async function drawQrs(root = document) {
  const boxes = root.querySelectorAll("[data-qr]");
  if (!boxes.length) return;
  try {
    if (!window.qrcode) await loadScript(QR_LIB);
  } catch {
    return; // no QR if the library cannot load — the ID is still printed
  }
  boxes.forEach((box) => {
    const qr = window.qrcode(0, "M");
    qr.addData(box.dataset.qr);
    qr.make();
    const n = qr.getModuleCount();
    let rects = "";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) if (qr.isDark(r, c)) rects += `M${c + 2} ${r + 2}h1v1h-1z`;
    }
    box.innerHTML = `<svg viewBox="0 0 ${n + 4} ${n + 4}" shape-rendering="crispEdges" aria-label="QR code to check this certificate"><rect width="100%" height="100%" fill="#fff"/><path d="${rects}" fill="#1e3a8a"/></svg>`;
  });
}

// keep the 1000px sheet the width of its box (phone or laptop)
export function fitCertificates() {
  document.querySelectorAll(".ct-fit").forEach((fit) => {
    const w = fit.clientWidth;
    if (!w) return;
    const s = Math.min(1, w / 1000);
    fit.style.height = `${Math.round(707 * s)}px`;
    fit.firstElementChild.style.transform = `scale(${s})`;
  });
}
window.addEventListener("resize", fitCertificates);
window.addEventListener("beforeprint", () => document.querySelectorAll(".ct-sheet").forEach((el) => (el.style.transform = "")));
window.addEventListener("afterprint", fitCertificates);

// ---------- SEO ----------
function metaTag(name) {
  let m = document.querySelector(`meta[name="${name}"]`);
  if (!m) {
    m = document.createElement("meta");
    m.setAttribute("name", name);
    document.head.appendChild(m);
  }
  return m;
}

export function setSeo({ title, description, jsonLd, noindex } = {}) {
  document.title = title || "Kalam. Learn — Simple coding courses";
  metaTag("description").setAttribute(
    "content",
    String(description || "Short, simple coding video lessons by Kalam Kumar Chaudhary — HTML, CSS, JavaScript, C and BCA notes.").slice(0, 160)
  );
  metaTag("robots").setAttribute("content", noindex ? "noindex" : "index,follow");
  let s = document.getElementById("seoJsonLd");
  if (!jsonLd) {
    if (s) s.remove();
    return;
  }
  if (!s) {
    s = document.createElement("script");
    s.type = "application/ld+json";
    s.id = "seoJsonLd";
    document.head.appendChild(s);
  }
  // "<" escaped so text can never close the script tag
  s.textContent = JSON.stringify(jsonLd).replace(/</g, "\\u003c");
}

export function courseJsonLd(c, url) {
  const ld = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: c.title,
    description: (c.tagline || c.description || c.title).slice(0, 300),
    url,
    inLanguage: ["ne", "hi", "en"],
    provider: { "@type": "Person", name: "Kalam Kumar Chaudhary", url: `${window.location.origin}/` },
    offers: {
      "@type": "Offer",
      category: Number(c.price) ? "Paid" : "Free",
      price: Number(c.price) || 0,
      priceCurrency: "NPR"
    },
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "Online", courseWorkload: `PT${Math.max(1, Math.round((c.total_duration_sec || 0) / 3600))}H` }
  };
  if (c.cover_url) ld.image = c.cover_url;
  if (c.rating && c.rating.count) ld.aggregateRating = { "@type": "AggregateRating", ratingValue: c.rating.avg, ratingCount: c.rating.count, bestRating: 5 };
  return ld;
}
