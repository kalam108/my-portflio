// =========================================
// Portfolio Section & Card Renderers
// =========================================

import { buildYoutubeEmbedUrl, createSvgIcon, escapeHtml, sanitizeUrl, showToast } from "./utils.js";
import { openCertificateModal, openGalleryModal, openVideoModal } from "./modals.js";

const HOBBY_ICONS = [
  [/listen|bhajan|kirtan|satsang|song/i, "🎧"],
  [/yoga|exercise|gym|fitness|workout/i, "🧘"],
  [/spirit|meditat|prayer|bhakti/i, "🙏"],
  [/music|sing|guitar|harmonium|flute|tabla|instrument/i, "🎵"],
  [/dance/i, "💃"],
  [/full.?stack|software|develop/i, "🚀"],
  [/cod|program/i, "💻"],
  [/study|read|book/i, "📚"],
  [/learn/i, "🌱"],
  [/travel/i, "✈️"],
  [/photo/i, "📷"],
  [/cricket|football|sport/i, "🏏"],
  [/cook/i, "🍳"],
  [/draw|paint|art/i, "🎨"]
];

export const SKILL_ICONS = [
  [/electric|wiring/i, "⚡"],
  [/\bac\b|fridge|refrigerat|cool/i, "❄️"],
  [/tailor|sew|stitch|cloth/i, "🧵"],
  [/plumb/i, "🔧"],
  [/drive|driving/i, "🚗"],
  [/comput|hardware|repair/i, "🖥️"],
  [/typing|office|excel|word/i, "⌨️"]
];

export const WORK_ICONS = [
  [/lab/i, "🔬"],
  [/office/i, "🗂️"],
  [/web|site|freelanc|develop/i, "🌐"],
  [/teach|tutor/i, "🧑‍🏫"],
  [/shop|sales|store/i, "🏪"]
];

function setText(sel, value) {
  document.querySelectorAll(sel).forEach((el) => {
    el.textContent = value || "";
  });
}

export function renderProfile(p, content) {
  p = p || {};
  if (p.name) setText('[data-p="brand"]', String(p.name).trim().split(/\s+/)[0]);
  const cv = document.getElementById("heroCv");
  if (cv) {
    const cvUrl = sanitizeUrl(p.cv_url);
    cv.hidden = !cvUrl;
    if (cvUrl) cv.href = cvUrl;
  }
  setText('[data-p="name"]', p.name);
  setText('[data-p="intro"]', p.intro);
  setText('[data-p="course_label"]', p.course_label);
  setText('[data-p="location"]', p.location);
  setText('[data-p="interest"]', p.interest);
  setText('[data-p="languages"]', p.languages);
  document.querySelectorAll("[data-p-row]").forEach((row) => {
    row.hidden = !p[row.getAttribute("data-p-row")];
  });

  const about = document.querySelector('[data-p="about"]');
  if (about) {
    about.innerHTML = String(p.about || "")
      .split(/\n\s*\n/)
      .filter((para) => para.trim())
      .map((para) => `<p>${escapeHtml(para.trim())}</p>`)
      .join("");
  }

  document.querySelectorAll('[data-p="photo"]').forEach((box) => {
    const url = sanitizeUrl(p.photo_url) || "/images/kalam.jpg";
    box.innerHTML = url
      ? `<img src="${escapeHtml(url)}" alt="${escapeHtml(p.name || "Kalam Kumar Chaudhary")}">`
      : escapeHtml(String(p.name || "").trim().charAt(0).toUpperCase());
    box.classList.toggle("has-photo", !!url);
    box.setAttribute("aria-label", p.name ? p.name + " photo" : "Kalam Kumar Chaudhary photo");
  });

  const setTarget = (key, n) => {
    const el = document.querySelector(`[data-count="${key}"]`);
    if (el) {
      el.setAttribute("data-target", String(n || 0));
      el.closest(".stat").hidden = !n;
    }
  };
  setTarget("practicals", p.practicals_count);
  setTarget("projects", content.projects.length);
  setTarget("skills", content.skills.length);

  const list = document.getElementById("contactItems");
  const icons = {
    location: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle>',
    email: '<rect x="2" y="4" width="20" height="16" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"></path>',
    whatsapp: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path>',
    github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"></path><path d="M9 18c-4.51 2-5-2-7-2"></path>',
    linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"></path><rect x="2" y="9" width="4" height="12"></rect><circle cx="4" cy="4" r="2"></circle>'
  };

  if (list) {
    const items = [];
    const add = (icon, inner) => {
      items.push(`<div class="contact-item"><span class="contact-icon" aria-hidden="true">${createSvgIcon(icons[icon], 20)}</span>${inner}</div>`);
    };
    const shortUrl = (u) => u.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
    if (p.location) add("location", `<span>${escapeHtml(p.location)}</span>`);
    if (p.email) add("email", `<a href="mailto:${escapeHtml(p.email)}">${escapeHtml(p.email)}</a>`);
    if (p.phone) add("phone", `<a href="tel:${escapeHtml(p.phone.replace(/[^0-9+]/g, ""))}">${escapeHtml(p.phone)}</a>`);
    if (p.whatsapp) add("whatsapp", `<a href="https://wa.me/${escapeHtml(p.whatsapp.replace(/\D/g, ""))}" target="_blank" rel="noopener noreferrer">WhatsApp</a>`);
    const gh = sanitizeUrl(p.github_url);
    const li = sanitizeUrl(p.linkedin_url);
    if (gh) add("github", `<a href="${escapeHtml(gh)}" target="_blank" rel="noopener noreferrer">${escapeHtml(shortUrl(gh))}</a>`);
    if (li) add("linkedin", `<a href="${escapeHtml(li)}" target="_blank" rel="noopener noreferrer">${escapeHtml(shortUrl(li))}</a>`);
    list.innerHTML = items.join("");
  }

  const social = document.getElementById("footerSocial");
  if (social) {
    const S = {
      facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path>',
      whatsapp: icons.whatsapp,
      linkedin: icons.linkedin,
      github: icons.github,
      youtube: '<path d="M22.5 6.4a2.8 2.8 0 0 0-2-2C18.9 4 12 4 12 4s-6.9 0-8.5.4a2.8 2.8 0 0 0-2 2A29 29 0 0 0 1 12a29 29 0 0 0 .5 5.6 2.8 2.8 0 0 0 2 2C5.1 20 12 20 12 20s6.9 0 8.5-.4a2.8 2.8 0 0 0 2-2A29 29 0 0 0 23 12a29 29 0 0 0-.5-5.6z"></path><path d="m10 15 5-3-5-3z"></path>',
      email: icons.email
    };
    const links = [
      ["facebook", "Facebook", sanitizeUrl(p.facebook_url)],
      ["whatsapp", "WhatsApp", p.whatsapp ? "https://wa.me/" + String(p.whatsapp).replace(/\D/g, "") : ""],
      ["linkedin", "LinkedIn", sanitizeUrl(p.linkedin_url)],
      ["github", "GitHub", sanitizeUrl(p.github_url)],
      ["youtube", "YouTube", sanitizeUrl(p.youtube_url)],
      ["email", "Email", p.email ? "mailto:" + p.email : ""]
    ].filter((l) => l[2]);

    const html = links
      .map((l) => {
        const external = l[0] !== "email";
        return `<a href="${escapeHtml(l[2])}" aria-label="${l[1]}" title="${l[1]}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${createSvgIcon(S[l[0]], 20)}</a>`;
      })
      .join("");
    social.innerHTML = html;
    const col = social.closest(".footer-col");
    if (col) col.hidden = !links.length;
    const heroSocial = document.getElementById("heroSocial");
    if (heroSocial) {
      heroSocial.innerHTML = html;
      heroSocial.hidden = !links.length;
    }
  }
  renderHeroStats(p, content);

  return Array.isArray(p.roles) && p.roles.length ? p.roles.slice(0, 8) : [];
}

// Small numbers under the Hero buttons, taken only from real data
function renderHeroStats(p, content) {
  const box = document.getElementById("heroStats");
  if (!box) return;
  let years = 0;
  (Array.isArray(p.experience) ? p.experience : []).forEach((line) => {
    const m = String(line).match(/(\d+)\s*\+?\s*years?/i);
    if (m) years = Math.max(years, Number(m[1]));
  });
  const items = [
    [years, years + "+", years === 1 ? "Year Work" : "Years Work"],
    [content.projects.length, String(content.projects.length), content.projects.length === 1 ? "Project" : "Projects"],
    [p.practicals_count, String(p.practicals_count), "Practicals"]
  ].filter((i) => Number(i[0]) > 0);
  box.innerHTML = items
    .map((i) => `<div class="hero-stat"><strong>${escapeHtml(i[1])}</strong><span>${escapeHtml(i[2])}</span></div>`)
    .join("");
  box.hidden = !items.length;
}

export function renderEducation(list) {
  const box = document.getElementById("educationList");
  if (!box) return;
  const section = document.getElementById("education");
  if (section) section.hidden = !list.length;
  box.innerHTML = list
    .map(
      (e) =>
        '<div class="timeline-item">' +
        (e.years ? `<span class="year">${escapeHtml(e.years)}</span>` : "") +
        `<h3>${escapeHtml(e.title)}${e.detail ? ", " + escapeHtml(e.detail) : ""}</h3>` +
        (e.institution ? `<p>${escapeHtml(e.institution)}</p>` : "") +
        (e.note ? `<p>${escapeHtml(e.note)}</p>` : "") +
        "</div>"
    )
    .join("");
}

export function renderIconCards(boxId, gridId, list, icons, fallback) {
  const box = document.getElementById(boxId);
  const grid = document.getElementById(gridId);
  if (!box || !grid) return;
  const items = (Array.isArray(list) ? list : []).filter((h) => String(h || "").trim());
  box.hidden = !items.length;
  grid.innerHTML = items
    .map((h) => {
      let icon = fallback;
      for (const [re, glyph] of icons) {
        if (re.test(h)) {
          icon = glyph;
          break;
        }
      }
      const cut = h.indexOf(":");
      const title = cut > 0 ? h.slice(0, cut).trim() : h;
      const detail = cut > 0 ? h.slice(cut + 1).trim().replace(/\s*\/\s*/g, " · ") : "";
      return `<div class="hobby-card"><span class="hobby-icon" aria-hidden="true">${icon}</span><span>${escapeHtml(title)}</span>${detail ? `<span class="hobby-detail">${escapeHtml(detail)}</span>` : ""}</div>`;
    })
    .join("");
}

export function renderHobbies(list) {
  renderIconCards("hobbies", "hobbyGrid", list, HOBBY_ICONS, "✨");
}

export function renderSkills(skills, tools) {
  const skillsGrid = document.getElementById("skillsGrid");
  if (skillsGrid) {
    skillsGrid.innerHTML = skills
      .map((item) => {
        const name = escapeHtml(item.name || "");
        const pct = Math.max(0, Math.min(100, Number(item.level ?? item.percent ?? item.percentage ?? 0)));
        return (
          '<div class="skill">' +
          `<div class="skill-info"><span>${name}</span><span>${pct}%</span></div>` +
          `<div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${name} proficiency">` +
          `<div class="fill" data-width="${pct}"></div>` +
          "</div></div>"
        );
      })
      .join("");
  }

  const toolsList = document.getElementById("toolsList");
  if (toolsList && Array.isArray(tools)) {
    toolsList.innerHTML = tools.map((tool) => `<span>${escapeHtml(tool)}</span>`).join("");
  }
}

function normalizeProject(raw) {
  let cats = raw.categories || raw.category || [];
  if (typeof cats === "string") {
    cats = cats.split(/[\s,]+/).map((c) => c.trim().toLowerCase()).filter(Boolean);
  }
  let tech = raw.tech || raw.technologies || [];
  if (typeof tech === "string") {
    tech = tech.split(",").map((t) => t.trim()).filter(Boolean);
  }
  let liveLabel = raw.liveLabel || raw.live_label || raw.link_label || "Visit Site →";
  if (/^live demo/i.test(liveLabel)) liveLabel = "Visit Site →";
  const color = String(raw.color || "").trim();
  return {
    id: raw.id || "",
    title: raw.title || "",
    description: raw.description || "",
    categories: cats,
    tech,
    emoji: raw.emoji || raw.icon || "💻",
    bgClass: raw.bgClass || raw.bg_class || "img1",
    bgColor: /^#[0-9a-f]{3,8}$/i.test(color) ? color : "",
    image: raw.image || raw.image_url || "",
    alt: raw.alt || raw.title || "Project preview",
    featured: raw.featured !== undefined ? Boolean(raw.featured) : Boolean(raw.is_featured),
    liveUrl: raw.liveUrl || raw.live_url || raw.link_url || "",
    liveLabel,
    comingSoon: Boolean(raw.comingSoon || raw.coming_soon) || /coming soon/i.test(liveLabel),
    caseSlug: /^[a-z0-9-]{2,60}$/.test(raw.case_study_slug || "") ? raw.case_study_slug : ""
  };
}

function buildProjectCardHtml(project) {
  const safeImg = sanitizeUrl(project.image);
  const safeLive = sanitizeUrl(project.liveUrl);
  const bgClass = /^img[1-4]$/.test(project.bgClass) ? project.bgClass : "img1";

  const mediaHtml = safeImg
    ? `<div class="project-img"><img src="${escapeHtml(safeImg)}" alt="${escapeHtml(project.alt)}"></div>`
    : `<div class="project-img ${bgClass}"${project.bgColor ? ` style="background-color:${project.bgColor}"` : ""} aria-hidden="true"><span class="project-emoji">${escapeHtml(project.emoji)}</span></div>`;

  const techHtml = project.tech.map((t) => `<span>${escapeHtml(t)}</span>`).join("");

  let primaryLinkHtml = "";
  if (project.comingSoon) {
    primaryLinkHtml = '<span class="link link-muted">Coming Soon</span>';
  } else if (safeLive) {
    primaryLinkHtml = `<a href="${escapeHtml(safeLive)}" target="_blank" rel="noopener noreferrer" class="link">${escapeHtml(project.liveLabel)}</a>`;
  } else {
    primaryLinkHtml = `<button type="button" class="link" data-demo-pending="${escapeHtml(project.title)}">${escapeHtml(project.liveLabel)}</button>`;
  }

  const secondaryHtml = project.caseSlug
    ? `<button type="button" class="btn btn-sm" data-case="${escapeHtml(project.caseSlug)}">Read Case Study →</button>`
    : "";

  return (
    `<article class="project" data-category="${escapeHtml(project.categories.join(" "))}">` +
    mediaHtml +
    '<div class="project-body">' +
    `<h3>${escapeHtml(project.title)}</h3>` +
    `<p>${escapeHtml(project.description)}</p>` +
    `<div class="tech">${techHtml}</div>` +
    `<div class="project-actions">${primaryLinkHtml}${secondaryHtml}</div>` +
    "</div></article>"
  );
}

function bindPendingDemoButtons(container) {
  if (!container) return;
  container.querySelectorAll("[data-demo-pending]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const name = btn.getAttribute("data-demo-pending") || "This project";
      showToast(name + ": the website link is coming soon.");
    });
  });
}

export function initProjectFilter() {
  const buttons = document.querySelectorAll("[data-project-filter]");
  const cards = document.querySelectorAll("#allProjectsGrid .project");
  if (!buttons.length || !cards.length) return;

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      buttons.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-pressed", "true");

      const filter = btn.getAttribute("data-project-filter");
      cards.forEach((card) => {
        const cats = (card.getAttribute("data-category") || "").split(/\s+/);
        const match = filter === "all" || cats.indexOf(filter) !== -1;
        card.style.display = match ? "flex" : "none";
      });
    });
  });
}

export function renderProjects(projects) {
  const list = projects.map(normalizeProject);
  const allGrid = document.getElementById("allProjectsGrid");
  if (allGrid) {
    allGrid.innerHTML = list.map((p) => buildProjectCardHtml(p)).join("");
    bindPendingDemoButtons(allGrid);
    initProjectFilter();
  }
}

function normalizeCourse(raw) {
  const status = String(raw.status || "in-progress").toLowerCase().replace(/\s+/g, "-");
  const sourceNames = { college: "College", online: "Online", youtube: "YouTube" };
  const type = raw.type || sourceNames[String(raw.source || "").toLowerCase()] || "Online";
  return {
    id: raw.id || "",
    name: raw.name || raw.title || "",
    provider: raw.provider || "",
    type,
    status: status === "completed" ? "completed" : "in-progress",
    progress: Math.max(0, Math.min(100, Number(raw.progress ?? 0))),
    note: raw.note || "",
    certificateUrl: raw.certificateUrl || raw.certificate_url || "",
    youtubeUrl: raw.youtubeUrl || raw.youtube_url || ""
  };
}

export function initCourseFilter() {
  const buttons = document.querySelectorAll("[data-course-filter]");
  const cards = document.querySelectorAll("#coursesGrid .course-card");
  if (!buttons.length || !cards.length) return;

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      buttons.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-pressed", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-pressed", "true");

      const filter = btn.getAttribute("data-course-filter");
      cards.forEach((card) => {
        const status = card.getAttribute("data-course-status");
        card.style.display = filter === "all" || status === filter ? "flex" : "none";
      });
    });
  });
}

export function renderCourses(courses) {
  const grid = document.getElementById("coursesGrid");
  if (!grid) return;
  const normalized = courses.map(normalizeCourse);

  grid.innerHTML = normalized
    .map((c, idx) => {
      const isDone = c.status === "completed";
      const statusLabel = isDone ? "Completed" : "In Progress";
      const statusClass = isDone ? "status-completed" : "status-progress";
      const safeCert = sanitizeUrl(c.certificateUrl);
      const embedUrl = buildYoutubeEmbedUrl(c.youtubeUrl);

      const certBtnHtml = safeCert
        ? `<button type="button" class="cert-btn" data-cert-index="${idx}">View Certificate</button>`
        : '<button type="button" class="cert-btn cert-soon" disabled>Certificate coming soon</button>';

      const watchBtnHtml = embedUrl
        ? `<button type="button" class="watch-btn" data-watch-index="${idx}">${createSvgIcon('<polygon points="5 3 19 12 5 21 5 3"></polygon>', 15)}<span>Watch</span></button>`
        : "";

      return (
        `<article class="course-card" data-course-status="${escapeHtml(c.status)}">` +
        `<div class="course-meta"><span class="type-tag">${escapeHtml(c.type)}</span><span class="status-badge ${statusClass}">${statusLabel}</span></div>` +
        `<div><h3>${escapeHtml(c.name)}</h3><p class="course-provider">${escapeHtml(c.provider)}</p>${c.note ? `<span class="course-note">${escapeHtml(c.note)}</span>` : ""}</div>` +
        `<div class="course-progress-wrap"><div class="course-progress-head"><span>Progress</span><span>${c.progress}%</span></div><div class="course-bar"><div class="course-fill ${isDone ? "done" : ""}" style="width: ${c.progress}%"></div></div></div>` +
        `<div class="course-actions">${certBtnHtml}${watchBtnHtml}</div>` +
        "</article>"
      );
    })
    .join("");

  grid.querySelectorAll("[data-watch-index]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const course = normalized[Number(btn.getAttribute("data-watch-index"))];
      if (course) openVideoModal(course.name + " — " + course.provider, course.youtubeUrl);
    });
  });

  grid.querySelectorAll("[data-cert-index]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const course = normalized[Number(btn.getAttribute("data-cert-index"))];
      if (course) openCertificateModal(course);
    });
  });

  initCourseFilter();
}

export function renderGallery(rawItems) {
  const track = document.getElementById("galleryTrack");
  if (!track) return;

  const placeholderIcon = createSvgIcon(
    '<rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="M21 15l-5-5L5 21"></path>',
    34
  );

  let items = (Array.isArray(rawItems) ? rawItems : []).map((item) => ({
    title: item.title || item.caption || "Photo",
    caption: item.title ? item.caption || "" : "",
    category: item.category || "Photo",
    image: item.image || item.image_url || "",
    alt: item.alt || item.title || item.caption || "Gallery photo"
  }));

  if (items.length === 0) {
    for (let i = 0; i < 6; i++) {
      items.push({ title: "Photo coming soon", caption: "", category: "Gallery", image: "", alt: "" });
    }
  }

  const buildSetHtml = (isClone) => {
    const cards = items
      .map((item, idx) => {
        const safeImg = sanitizeUrl(item.image || "");
        const thumbHtml = safeImg
          ? `<img src="${escapeHtml(safeImg)}" alt="${escapeHtml(item.alt || item.title || "Portfolio gallery image")}" loading="lazy">`
          : `${placeholderIcon}<span class="gallery-placeholder-label">Photo coming soon</span>`;

        return (
          `<button type="button" class="gallery-card" data-gallery-index="${idx}"${isClone ? ' tabindex="-1"' : ""} aria-label="View ${escapeHtml(item.title || "gallery photo")}">` +
          `<div class="gallery-thumb">${thumbHtml}</div>` +
          `<div class="gallery-card-body"><h3>${escapeHtml(item.title || "Photo")}</h3><p>${escapeHtml(item.category || "Highlight")}</p></div>` +
          "</button>"
        );
      })
      .join("");

    return `<div class="gallery-set${isClone ? " gallery-set--clone" : ""}"${isClone ? ' aria-hidden="true"' : ""}>${cards}</div>`;
  };

  track.innerHTML = buildSetHtml(false) + buildSetHtml(true);

  track.querySelectorAll("[data-gallery-index]").forEach((card) => {
    card.addEventListener("click", () => {
      const idx = Number(card.getAttribute("data-gallery-index"));
      if (items[idx]) openGalleryModal(items[idx]);
    });
  });
}

