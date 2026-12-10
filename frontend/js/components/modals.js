// =========================================
// Modal, Video, Gallery, Certificate & Case Study Popups
// =========================================

import { buildYoutubeEmbedUrl, createSvgIcon, escapeHtml, sanitizeUrl, showToast } from "./utils.js";

let activeModal = null;
let lastFocusedEl = null;

export function openModal(modal) {
  if (!modal) return;
  lastFocusedEl = document.activeElement;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  activeModal = modal;
  const closeBtn = modal.querySelector(".modal-close");
  if (closeBtn) closeBtn.focus();
}

export function closeModal(modal) {
  if (!modal) return;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  const iframe = modal.querySelector("iframe");
  if (iframe) {
    iframe.src = "";
    // a video closed → background music may continue
    window.dispatchEvent(new CustomEvent("kalam:video", { detail: { open: false } }));
  }
  activeModal = null;
  if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
    lastFocusedEl.focus();
  }
}

export function initModals() {
  document.querySelectorAll(".modal").forEach((modal) => {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal(modal);
    });
    const closeBtn = modal.querySelector(".modal-close");
    if (closeBtn) {
      closeBtn.addEventListener("click", () => closeModal(modal));
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeModal) {
      closeModal(activeModal);
    }
  });
}

export function openVideoModal(title, youtubeUrl) {
  const embedUrl = buildYoutubeEmbedUrl(youtubeUrl);
  if (!embedUrl) {
    showToast("Invalid or missing YouTube link.");
    return;
  }
  const modal = document.getElementById("videoModal");
  const titleEl = document.getElementById("videoModalTitle");
  const iframe = document.getElementById("videoIframe");
  if (!modal || !iframe) return;
  if (titleEl) titleEl.textContent = title || "Course Video";
  iframe.src = embedUrl;
  // a video is playing → background music pauses
  window.dispatchEvent(new CustomEvent("kalam:video", { detail: { open: true } }));
  openModal(modal);
}

export function openGalleryModal(item) {
  const modal = document.getElementById("galleryModal");
  const titleEl = document.getElementById("galleryModalTitle");
  const wrapEl = document.getElementById("galleryModalMedia");
  const captionEl = document.getElementById("galleryModalCaption");
  if (!modal || !wrapEl) return;
  if (titleEl) titleEl.textContent = item.title || "Gallery Photo";
  if (captionEl) captionEl.textContent = item.caption || "";
  const safeImg = sanitizeUrl(item.image || item.image_url || "");
  if (safeImg) {
    wrapEl.innerHTML = `<img src="${escapeHtml(safeImg)}" alt="${escapeHtml(item.alt || item.title || "Gallery photo")}">`;
  } else {
    wrapEl.innerHTML =
      createSvgIcon(
        '<rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="M21 15l-5-5L5 21"></path>',
        48
      ) +
      '<strong class="gallery-placeholder-label">Photo coming soon</strong>' +
      `<p>${escapeHtml(item.title || "Project snapshot")}</p>`;
  }
  openModal(modal);
}

export function openCertificateModal(course) {
  const certUrl = sanitizeUrl(course.certificateUrl || course.certificate_url || "");
  if (!certUrl) return;
  if (/\.pdf(\?|$)/i.test(certUrl)) {
    window.open(certUrl, "_blank", "noopener,noreferrer");
    return;
  }
  const modal = document.getElementById("galleryModal");
  const titleEl = document.getElementById("galleryModalTitle");
  const wrapEl = document.getElementById("galleryModalMedia");
  const captionEl = document.getElementById("galleryModalCaption");
  if (!modal || !wrapEl) {
    window.open(certUrl, "_blank", "noopener,noreferrer");
    return;
  }
  if (titleEl) titleEl.textContent = (course.name || "Course") + " Certificate";
  if (captionEl) captionEl.textContent = course.provider || "";
  wrapEl.innerHTML = `<img src="${escapeHtml(certUrl)}" alt="${escapeHtml((course.name || "Course") + " certificate")}">`;
  openModal(modal);
}

export function openCaseStudy(slug, caseStudies) {
  const root = document.getElementById("caseStudyRoot");
  const modal = document.getElementById("caseModal");
  if (!root || !modal) return;
  const cs = (caseStudies || []).find((c) => c.slug === slug);
  const titleEl = document.getElementById("caseModalTitle");
  if (!cs) {
    if (titleEl) titleEl.textContent = "Case study";
    root.innerHTML = '<p class="page-lead">This case study is not published yet.</p>';
    openModal(modal);
    return;
  }
  if (titleEl) titleEl.textContent = "Case Study" + (cs.tag ? " · " + cs.tag : "");
  try {
    history.replaceState(null, "", "?case=" + encodeURIComponent(cs.slug) + location.hash);
  } catch {
    // ignore history errors
  }

  const shot = (url, label) => {
    const u = sanitizeUrl(url);
    return u
      ? `<img src="${escapeHtml(u)}" alt="${escapeHtml(label)}" loading="lazy">`
      : '<div class="ba-placeholder">' +
          createSvgIcon('<rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="M21 15l-5-5L5 21"></path>', 36) +
          "<strong>Screenshot coming soon</strong></div>";
  };

  const info = [
    ["Client", cs.client],
    ["Type", cs.site_type],
    ["Built with", cs.built_with]
  ]
    .filter((x) => x[1])
    .map((x) => `<div class="case-info-card"><span>${x[0]}</span><strong>${escapeHtml(x[1])}</strong></div>`);

  const live = sanitizeUrl(cs.live_url);
  info.push(
    `<div class="case-info-card"><span>Live site</span>${
      live
        ? `<a class="link" href="${escapeHtml(live)}" target="_blank" rel="noopener noreferrer">Visit site →</a>`
        : "<strong>Coming soon</strong>"
    }</div>`
  );

  const features = String(cs.features || "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const section = (title, body) => (body ? `<section class="case-section"><h2>${title}</h2>${body}</section>` : "");
  const para = (t) =>
    t
      ? '<div class="case-card">' +
        String(t)
          .split(/\n\s*\n/)
          .map((x) => `<p>${escapeHtml(x.trim())}</p>`)
          .join("") +
        "</div>"
      : "";

  const safeCover = sanitizeUrl(cs.cover_url);
  root.innerHTML =
    `<div class="case-head"><h2 class="case-title">${escapeHtml(cs.title)}</h2>` +
    (cs.lead ? `<p class="page-lead">${escapeHtml(cs.lead)}</p>` : "") +
    "</div>" +
    `<div class="case-info-row">${info.join("")}</div>` +
    (safeCover
      ? `<div class="screenshot-frame case-cover"><img src="${escapeHtml(safeCover)}" alt="${escapeHtml(cs.title)} screenshot"></div>`
      : "") +
    section("The Problem", para(cs.problem)) +
    section(
      "What I Built",
      features.length
        ? '<div class="built-grid">' +
            features
              .map((f) => {
                const i = f.indexOf(":");
                const t = i > 0 ? f.slice(0, i) : f;
                const d = i > 0 ? f.slice(i + 1) : "";
                return `<article class="built-card"><h3>${escapeHtml(t.trim())}</h3>${d.trim() ? `<p>${escapeHtml(d.trim())}</p>` : ""}</article>`;
              })
              .join("") +
            "</div>"
        : ""
    ) +
    section("Challenges", para(cs.challenges)) +
    section(
      "Before and After",
      cs.before_url || cs.after_url
        ? `<div class="before-after-grid"><div class="ba-box"><span class="ba-tag">Before</span>${shot(cs.before_url, "Before")}</div><div class="ba-box"><span class="ba-tag after">After</span>${shot(cs.after_url, "After")}</div></div>`
        : ""
    ) +
    section("Result", para(cs.result)) +
    '<div class="cta-strip"><div><h2>Want a website like this?</h2><p>Tell me about your business and I will contact you.</p></div><a href="#hire" class="btn btn-white" data-close-case>Hire Me →</a></div>';

  root.scrollTop = 0;
  openModal(modal);
}

export function initCaseStudyPopup(getCaseStudies, prefersReducedMotion) {
  document.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest("[data-case]");
    if (btn) {
      e.preventDefault();
      openCaseStudy(btn.getAttribute("data-case"), getCaseStudies());
      return;
    }
    if (e.target.closest && e.target.closest("[data-close-case]")) {
      e.preventDefault();
      closeModal(document.getElementById("caseModal"));
      const hire = document.getElementById("hire");
      if (hire) {
        hire.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
        try {
          history.replaceState(null, "", location.pathname + "#hire");
        } catch {
          // ignore
        }
      }
    }
  });

  const modal = document.getElementById("caseModal");
  if (modal) {
    new MutationObserver(() => {
      if (!modal.classList.contains("open") && /[?&]case=/.test(location.search)) {
        try {
          history.replaceState(null, "", location.pathname + location.hash);
        } catch {
          // ignore
        }
      }
    }).observe(modal, { attributes: true, attributeFilter: ["class"] });
  }
}

