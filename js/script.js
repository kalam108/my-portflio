// =========================================
// Kalam Portfolio - Client Script
// =========================================

(function () {
  "use strict";

  // Everything shown on the site comes from the database through /api/content.
  // There is no mock data: until it loads (or if it fails) lists are simply empty.
  var TYPING_WORDS = [];
  var CONTENT = {
    profile: null,
    skills: [],
    education: [],
    courses: [],
    projects: [],
    caseStudies: [],
    gallery: []
  };

  var prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- Utility & Security Helpers ----------
  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") {
      return "";
    }
    var trimmed = rawUrl.trim();
    if (!trimmed) {
      return "";
    }
    if (/^(javascript|vbscript|data):/i.test(trimmed)) {
      return "";
    }
    try {
      var parsed = new URL(trimmed, window.location.origin);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return trimmed;
      }
    } catch (e) {
      return "";
    }
    return "";
  }

  function buildYoutubeEmbedUrl(rawUrl) {
    var safe = String(rawUrl || "").trim();
    if (!safe) {
      return "";
    }
    if (/^[a-zA-Z0-9_-]{11}$/.test(safe)) {
      return "https://www.youtube-nocookie.com/embed/" + safe + "?rel=0";
    }
    try {
      var parsed = new URL(safe);
      var host = parsed.hostname.replace(/^www\./, "").toLowerCase();
      if (
        host !== "youtube.com" &&
        host !== "m.youtube.com" &&
        host !== "youtu.be" &&
        host !== "youtube-nocookie.com"
      ) {
        return "";
      }
      var listId = parsed.searchParams.get("list");
      var videoId = "";
      if (host === "youtu.be") {
        videoId = parsed.pathname.replace(/^\//, "").split("/")[0];
      } else if (parsed.pathname.startsWith("/embed/")) {
        videoId = parsed.pathname.split("/")[2] || "";
      } else if (parsed.pathname.startsWith("/shorts/")) {
        videoId = parsed.pathname.split("/")[2] || "";
      } else {
        videoId = parsed.searchParams.get("v") || "";
      }
      if (videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        return "https://www.youtube-nocookie.com/embed/" + videoId + "?rel=0";
      }
      if (listId && /^[a-zA-Z0-9_-]{10,64}$/.test(listId)) {
        return (
          "https://www.youtube-nocookie.com/embed/videoseries?list=" +
          encodeURIComponent(listId)
        );
      }
    } catch (e) {
      return "";
    }
    return "";
  }

  function showToast(message) {
    var toast = document.getElementById("toast");
    if (!toast) {
      return;
    }
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(function () {
      toast.classList.remove("show");
    }, 3200);
  }

  function createSvgIcon(pathMarkup, size) {
    var s = size || 18;
    return (
      '<svg width="' +
      s +
      '" height="' +
      s +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      pathMarkup +
      "</svg>"
    );
  }

  // ---------- Data from our own backend (/api) ----------
  // No database keys in the browser: the server reads the database for us.
  async function loadContent() {
    try {
      var controller = "AbortController" in window ? new AbortController() : null;
      var timer = setTimeout(function () { if (controller) controller.abort(); }, 8000);
      var res = await fetch("/api/content", {
        headers: { Accept: "application/json" },
        signal: controller ? controller.signal : undefined
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error("status " + res.status);
      var data = await res.json();
      Object.keys(CONTENT).forEach(function (k) {
        if (data[k] !== undefined && data[k] !== null) CONTENT[k] = data[k];
      });
      // keep a copy on this phone so the installed app still shows everything offline
      try { localStorage.setItem("contentCopy", JSON.stringify(data)); } catch (err) {}
      return true;
    } catch (e) {
      console.warn("Portfolio content could not be loaded:", e.message);
      var saved = null;
      try { saved = JSON.parse(localStorage.getItem("contentCopy") || "null"); } catch (err) {}
      if (saved && typeof saved === "object") {
        Object.keys(CONTENT).forEach(function (k) {
          if (saved[k] !== undefined && saved[k] !== null) CONTENT[k] = saved[k];
        });
        setTimeout(function () { showToast("You are offline — showing the last saved version."); }, 600);
        return true;
      }
      return false;
    }
  }

  // Sends a form to /api/... and returns { ok } or { ok:false, error:"real reason" }
  async function postJson(path, payload) {
    try {
      var res = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      var data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      if (!res.ok) {
        return { ok: false, error: (data && data.error) || "The server answered with error " + res.status + "." };
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, error: "Could not reach the server. Check your internet connection." };
    }
  }

  function profileEmail() {
    return (CONTENT.profile && CONTENT.profile.email) || "";
  }

  // ---------- Profile (name, intro, about, contact) ----------
  function setText(sel, value) {
    document.querySelectorAll(sel).forEach(function (el) { el.textContent = value || ""; });
  }

  function renderProfile(p) {
    p = p || {};
    if (p.name) setText('[data-p="brand"]', String(p.name).trim().split(/\s+/)[0]);
    var cv = document.getElementById("heroCv");
    if (cv) {
      var cvUrl = sanitizeUrl(p.cv_url);
      cv.hidden = !cvUrl;
      if (cvUrl) cv.href = cvUrl;
    }
    setText('[data-p="name"]', p.name);
    setText('[data-p="intro"]', p.intro);
    setText('[data-p="course_label"]', p.course_label);
    setText('[data-p="location"]', p.location);
    setText('[data-p="interest"]', p.interest);
    setText('[data-p="languages"]', p.languages);
    document.querySelectorAll('[data-p-row]').forEach(function (row) {
      row.hidden = !p[row.getAttribute("data-p-row")];
    });

    var about = document.querySelector('[data-p="about"]');
    if (about) {
      about.innerHTML = String(p.about || "")
        .split(/\n\s*\n/)
        .filter(function (para) { return para.trim(); })
        .map(function (para) { return "<p>" + escapeHtml(para.trim()) + "</p>"; })
        .join("");
    }

    // Photo, or default local profile photo images/kalam.png
    document.querySelectorAll('[data-p="photo"]').forEach(function (box) {
      var url = sanitizeUrl(p.photo_url) || "images/kalam.png";
      box.innerHTML = url
        ? '<img src="' + escapeHtml(url) + '" alt="' + escapeHtml(p.name || "Kalam Kumar Chaudhary") + '">'
        : escapeHtml(String(p.name || "").trim().charAt(0).toUpperCase());
      box.classList.toggle("has-photo", !!url);
      box.setAttribute("aria-label", p.name ? p.name + " photo" : "Kalam Kumar Chaudhary photo");
    });

    // Typing words on Home
    if (Array.isArray(p.roles) && p.roles.length) {
      TYPING_WORDS = p.roles.slice(0, 8);
    }

    // Counters: practicals from profile, projects and technologies counted from the lists
    var setTarget = function (key, n) {
      var el = document.querySelector('[data-count="' + key + '"]');
      if (el) {
        el.setAttribute("data-target", String(n || 0));
        el.closest(".stat").hidden = !n;
      }
    };
    setTarget("practicals", p.practicals_count);
    setTarget("projects", CONTENT.projects.length);
    setTarget("skills", CONTENT.skills.length);

    // Contact list (icons are also used by the footer)
    var list = document.getElementById("contactItems");
    var icons = {
        location: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle>',
        email: '<rect x="2" y="4" width="20" height="16" rx="2"></rect><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"></path>',
        phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"></path>',
        whatsapp: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"></path>',
        github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"></path><path d="M9 18c-4.51 2-5-2-7-2"></path>',
        linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"></path><rect x="2" y="9" width="4" height="12"></rect><circle cx="4" cy="4" r="2"></circle>'
      };
    if (list) {
      var items = [];
      var add = function (icon, inner) {
        items.push('<div class="contact-item"><span class="contact-icon" aria-hidden="true">' + createSvgIcon(icons[icon], 20) + "</span>" + inner + "</div>");
      };
      var shortUrl = function (u) { return u.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, ""); };
      if (p.location) add("location", "<span>" + escapeHtml(p.location) + "</span>");
      if (p.email) add("email", '<a href="mailto:' + escapeHtml(p.email) + '">' + escapeHtml(p.email) + "</a>");
      if (p.phone) add("phone", '<a href="tel:' + escapeHtml(p.phone.replace(/[^0-9+]/g, "")) + '">' + escapeHtml(p.phone) + "</a>");
      if (p.whatsapp) add("whatsapp", '<a href="https://wa.me/' + escapeHtml(p.whatsapp.replace(/\D/g, "")) + '" target="_blank" rel="noopener noreferrer">WhatsApp</a>');
      var gh = sanitizeUrl(p.github_url), li = sanitizeUrl(p.linkedin_url);
      if (gh) add("github", '<a href="' + escapeHtml(gh) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(shortUrl(gh)) + "</a>");
      if (li) add("linkedin", '<a href="' + escapeHtml(li) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(shortUrl(li)) + "</a>");
      list.innerHTML = items.join("");
    }

    // Footer social icons (only the links you filled in Admin → Profile)
    var social = document.getElementById("footerSocial");
    if (social) {
      var S = {
        facebook: '<path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path>',
        whatsapp: icons.whatsapp,
        linkedin: icons.linkedin,
        github: icons.github,
        youtube: '<path d="M22.5 6.4a2.8 2.8 0 0 0-2-2C18.9 4 12 4 12 4s-6.9 0-8.5.4a2.8 2.8 0 0 0-2 2A29 29 0 0 0 1 12a29 29 0 0 0 .5 5.6 2.8 2.8 0 0 0 2 2C5.1 20 12 20 12 20s6.9 0 8.5-.4a2.8 2.8 0 0 0 2-2A29 29 0 0 0 23 12a29 29 0 0 0-.5-5.6z"></path><path d="m10 15 5-3-5-3z"></path>',
        email: icons.email
      };
      var links = [
        ["facebook", "Facebook", sanitizeUrl(p.facebook_url)],
        ["whatsapp", "WhatsApp", p.whatsapp ? "https://wa.me/" + String(p.whatsapp).replace(/\D/g, "") : ""],
        ["linkedin", "LinkedIn", sanitizeUrl(p.linkedin_url)],
        ["github", "GitHub", sanitizeUrl(p.github_url)],
        ["youtube", "YouTube", sanitizeUrl(p.youtube_url)],
        ["email", "Email", p.email ? "mailto:" + p.email : ""]
      ].filter(function (l) { return l[2]; });
      social.innerHTML = links.map(function (l) {
        var external = l[0] !== "email";
        return '<a href="' + escapeHtml(l[2]) + '" aria-label="' + l[1] + '" title="' + l[1] + '"' +
          (external ? ' target="_blank" rel="noopener noreferrer"' : "") + ">" + createSvgIcon(S[l[0]], 20) + "</a>";
      }).join("");
      var col = social.closest(".footer-col");
      if (col) col.hidden = !links.length;
    }
  }

  // Count this page view for the Admin Dashboard (no cookies; the server keeps only a hash)
  // ---------- Visit counting + activity (no cookies, no names) ----------
  // A random id for this tab, so a reload is not counted twice. Shown only as numbers in Admin.
  function visitId() {
    var id = "";
    try { id = sessionStorage.getItem("visitId") || ""; } catch (e) {}
    if (!/^[a-z0-9-]{8,40}$/i.test(id)) {
      id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      try { sessionStorage.setItem("visitId", id); } catch (e) {}
    }
    return id;
  }
  function beacon(url, data) {
    try {
      var body = JSON.stringify(data);
      if (navigator.sendBeacon && navigator.sendBeacon(url, new Blob([body], { type: "application/json" }))) return;
      fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: body, keepalive: true }).catch(function () {});
    } catch (e) { /* counting is optional */ }
  }
  function trackVisit() {
    var params = new URLSearchParams(window.location.search);
    beacon("/api/visit", {
      path: window.location.pathname || "/",
      visit_id: visitId(),
      ref: document.referrer || "",
      src: params.get("utm_source") || params.get("source") || ""
    });
    trackActivity();
  }

  // Which sections were seen, which buttons were clicked, and time spent — sent when the visitor leaves.
  var SECTION_NAMES = { home: "Hero", projects: "Projects", skills: "Skills", about: "About", courses: "Courses", gallery: "Gallery", hire: "Hire Me form", contact: "Contact" };
  function trackActivity() {
    var queue = [], seen = {}, clicks = 0;
    var activeMs = 0, since = document.visibilityState === "visible" ? Date.now() : 0;
    function add(k, n) { if (n && queue.length < 60) queue.push({ k: k, n: String(n).slice(0, 60) }); }

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var id = en.target.id;
          if (en.isIntersecting && !seen[id]) { seen[id] = true; add("section", SECTION_NAMES[id] || id); io.unobserve(en.target); }
        });
      }, { threshold: 0.35 });
      Object.keys(SECTION_NAMES).forEach(function (id) { var el = document.getElementById(id); if (el) io.observe(el); });
    }

    document.addEventListener("click", function (e) {
      var el = e.target.closest && e.target.closest("a, button");
      if (!el || clicks >= 40) return;
      var label = clickLabel(el);
      if (label) { clicks++; add("click", label); }
    }, true);

    function flush() {
      if (since) { activeMs += Date.now() - since; since = Date.now(); }
      if (!queue.length && activeMs < 1000) return;
      beacon("/api/track", { visit_id: visitId(), events: queue.splice(0, 30), seconds: Math.round(activeMs / 1000) });
    }
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") flush();
      else since = Date.now();
    });
    window.addEventListener("pagehide", flush);
    setInterval(function () { if (queue.length >= 10) flush(); }, 15000);
  }

  // A short name for the buttons worth knowing about; everything else is not recorded.
  function clickLabel(el) {
    var text = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim();
    if (el.id === "heroCv") return "Download CV";
    if (el.hasAttribute("data-case")) return "Case study: " + el.getAttribute("data-case");
    if (el.matches(".filter-btn")) return (el.hasAttribute("data-project-filter") ? "Projects filter: " : "Courses filter: ") + text;
    if (el.closest(".project-actions")) {
      var card = el.closest(".project");
      var title = card && card.querySelector("h3") ? card.querySelector("h3").textContent.trim() : "";
      return text.replace(/\s*→\s*$/, "") + (title ? " · " + title : "");
    }
    if (el.closest("#footerSocial, #contactItems")) return "Contact link: " + text;
    if (el.closest(".course-card")) return "Course: " + text;
    if (el.matches('button[type="submit"]')) return el.closest("#hireForm") ? "Pressed Send: website request" : "Pressed Send: contact message";
    if (el.id === "pwaInstallBtn" || el.id === "footerInstallBtn") return "Install app";
    if (el.getAttribute("href") === "#hire") return "Hire Me button";
    if (el.getAttribute("href") === "#projects" && el.closest(".hero")) return "View My Work";
    return "";
  }

  // ---------- Education timeline ----------
  function renderEducation(list) {
    var box = document.getElementById("educationList");
    if (!box) return;
    var section = document.getElementById("education");
    if (section) section.hidden = !list.length;
    box.innerHTML = list.map(function (e) {
      return '<div class="timeline-item">' +
        (e.years ? '<span class="year">' + escapeHtml(e.years) + "</span>" : "") +
        "<h3>" + escapeHtml(e.title) + (e.detail ? ", " + escapeHtml(e.detail) : "") + "</h3>" +
        (e.institution ? "<p>" + escapeHtml(e.institution) + "</p>" : "") +
        (e.note ? "<p>" + escapeHtml(e.note) + "</p>" : "") +
        "</div>";
    }).join("");
  }

  // ---------- Hobbies & Interests ----------
  var HOBBY_ICONS = [
    [/listen|bhajan|kirtan|satsang|song/i, "🎧"], [/yoga|exercise|gym|fitness|workout/i, "🧘"], [/spirit|meditat|prayer|bhakti/i, "🙏"],
    [/music|sing|guitar|harmonium|flute|tabla|instrument/i, "🎵"], [/dance/i, "💃"],
    [/full.?stack|software|develop/i, "🚀"], [/cod|program/i, "💻"],
    [/study|read|book/i, "📚"], [/learn/i, "🌱"], [/travel/i, "✈️"], [/photo/i, "📷"],
    [/cricket|football|sport/i, "🏏"], [/cook/i, "🍳"], [/draw|paint|art/i, "🎨"]
  ];
  var SKILL_ICONS = [
    [/electric|wiring/i, "⚡"], [/\bac\b|fridge|refrigerat|cool/i, "❄️"], [/tailor|sew|stitch|cloth/i, "🧵"],
    [/plumb/i, "🔧"], [/drive|driving/i, "🚗"], [/comput|hardware|repair/i, "🖥️"], [/typing|office|excel|word/i, "⌨️"]
  ];
  var WORK_ICONS = [[/lab/i, "🔬"], [/office/i, "🗂️"], [/web|site|freelanc|develop/i, "🌐"], [/teach|tutor/i, "🧑‍🏫"], [/shop|sales|store/i, "🏪"]];
  function renderHobbies(list) { renderIconCards("hobbies", "hobbyGrid", list, HOBBY_ICONS, "✨"); }
  // cards with an icon; "Title: detail / detail" shows the detail on a small second line
  function renderIconCards(boxId, gridId, list, icons, fallback) {
    var box = document.getElementById(boxId);
    var grid = document.getElementById(gridId);
    if (!box || !grid) return;
    var items = (Array.isArray(list) ? list : []).filter(function (h) { return String(h || "").trim(); });
    box.hidden = !items.length;
    grid.innerHTML = items.map(function (h) {
      var icon = fallback;
      for (var i = 0; i < icons.length; i++) {
        if (icons[i][0].test(h)) { icon = icons[i][1]; break; }
      }
      // "Music: Flute / Guitar" → title + small detail line
      var cut = h.indexOf(":");
      var title = cut > 0 ? h.slice(0, cut).trim() : h;
      var detail = cut > 0 ? h.slice(cut + 1).trim().replace(/\s*\/\s*/g, " · ") : "";
      return '<div class="hobby-card"><span class="hobby-icon" aria-hidden="true">' + icon + "</span><span>" + escapeHtml(title) + "</span>" +
        (detail ? '<span class="hobby-detail">' + escapeHtml(detail) + "</span>" : "") + "</div>";
    }).join("");
  }

  // ---------- Case study popup (index.html?case=nanotech opens it directly) ----------
  function openCaseStudy(slug) {
    var root = document.getElementById("caseStudyRoot");
    var modal = document.getElementById("caseModal");
    if (!root || !modal) return;
    var cs = CONTENT.caseStudies.filter(function (c) { return c.slug === slug; })[0];
    var titleEl = document.getElementById("caseModalTitle");
    if (!cs) {
      if (titleEl) titleEl.textContent = "Case study";
      root.innerHTML = '<p class="page-lead">This case study is not published yet.</p>';
      openModal(modal);
      return;
    }
    if (titleEl) titleEl.textContent = "Case Study" + (cs.tag ? " · " + cs.tag : "");
    // the link in the address bar can be shared and opens this popup
    try { history.replaceState(null, "", "?case=" + encodeURIComponent(cs.slug) + location.hash); } catch (e) {}
    var shot = function (url, label) {
      var u = sanitizeUrl(url);
      return u
        ? '<img src="' + escapeHtml(u) + '" alt="' + escapeHtml(label) + '" loading="lazy">'
        : '<div class="ba-placeholder">' + createSvgIcon('<rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="M21 15l-5-5L5 21"></path>', 36) + "<strong>Screenshot coming soon</strong></div>";
    };
    var info = [["Client", cs.client], ["Type", cs.site_type], ["Built with", cs.built_with]]
      .filter(function (x) { return x[1]; })
      .map(function (x) { return '<div class="case-info-card"><span>' + x[0] + "</span><strong>" + escapeHtml(x[1]) + "</strong></div>"; });
    var live = sanitizeUrl(cs.live_url);
    info.push('<div class="case-info-card"><span>Live site</span>' + (live
      ? '<a class="link" href="' + escapeHtml(live) + '" target="_blank" rel="noopener noreferrer">Visit site →</a>'
      : "<strong>Coming soon</strong>") + "</div>");

    var features = String(cs.features || "").split("\n").map(function (line) { return line.trim(); }).filter(Boolean);
    var section = function (title, body) {
      return body ? '<section class="case-section"><h2>' + title + "</h2>" + body + "</section>" : "";
    };
    var para = function (t) {
      return t ? '<div class="case-card">' + String(t).split(/\n\s*\n/).map(function (x) { return "<p>" + escapeHtml(x.trim()) + "</p>"; }).join("") + "</div>" : "";
    };

    root.innerHTML =
      '<div class="case-head">' +
      '<h2 class="case-title">' + escapeHtml(cs.title) + "</h2>" +
      (cs.lead ? '<p class="page-lead">' + escapeHtml(cs.lead) + "</p>" : "") + "</div>" +
      '<div class="case-info-row">' + info.join("") + "</div>" +
      (sanitizeUrl(cs.cover_url) ? '<div class="screenshot-frame case-cover"><img src="' + escapeHtml(sanitizeUrl(cs.cover_url)) + '" alt="' + escapeHtml(cs.title) + ' screenshot"></div>' : "") +
      section("The Problem", para(cs.problem)) +
      section("What I Built", features.length ? '<div class="built-grid">' + features.map(function (f) {
        var i = f.indexOf(":");
        var t = i > 0 ? f.slice(0, i) : f, d = i > 0 ? f.slice(i + 1) : "";
        return '<article class="built-card"><h3>' + escapeHtml(t.trim()) + "</h3>" + (d.trim() ? "<p>" + escapeHtml(d.trim()) + "</p>" : "") + "</article>";
      }).join("") + "</div>" : "") +
      section("Challenges", para(cs.challenges)) +
      section("Before and After", (cs.before_url || cs.after_url) ? '<div class="before-after-grid">' +
        '<div class="ba-box"><span class="ba-tag">Before</span>' + shot(cs.before_url, "Before") + "</div>" +
        '<div class="ba-box"><span class="ba-tag after">After</span>' + shot(cs.after_url, "After") + "</div></div>" : "") +
      section("Result", para(cs.result)) +
      '<div class="cta-strip"><div><h2>Want a website like this?</h2><p>Tell me about your business and I will contact you.</p></div>' +
      '<a href="#hire" class="btn btn-white" data-close-case>Hire Me →</a></div>';
    root.scrollTop = 0;
    openModal(modal);
  }

  function initCaseStudyPopup() {
    document.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest("[data-case]");
      if (btn) {
        e.preventDefault();
        openCaseStudy(btn.getAttribute("data-case"));
        return;
      }
      if (e.target.closest && e.target.closest("[data-close-case]")) {
        e.preventDefault();
        closeModal(document.getElementById("caseModal"));
        var hire = document.getElementById("hire");
        if (hire) {
          hire.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth" });
          try { history.replaceState(null, "", location.pathname + "#hire"); } catch (err) {}
        }
      }
    });
    // closing the popup removes ?case= from the address bar
    var modal = document.getElementById("caseModal");
    if (modal) {
      new MutationObserver(function () {
        if (!modal.classList.contains("open") && /[?&]case=/.test(location.search)) {
          try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
        }
      }).observe(modal, { attributes: true, attributeFilter: ["class"] });
    }
  }

  // ---------- Theme (Dark / Light) ----------
  function initTheme() {
    var themeBtn = document.getElementById("themeBtn");
    var sunIcon = createSvgIcon(
      '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>',
      20
    );
    var moonIcon = createSvgIcon(
      '<path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"></path>',
      20
    );

    function applyTheme(isDark) {
      document.documentElement.classList.toggle("dark", isDark);
      document.body.classList.toggle("dark", isDark);
      if (themeBtn) {
        themeBtn.innerHTML = isDark ? sunIcon : moonIcon;
        themeBtn.setAttribute(
          "aria-label",
          isDark ? "Switch to light mode" : "Switch to dark mode"
        );
        themeBtn.setAttribute("aria-pressed", String(isDark));
      }
    }

    var savedDark = localStorage.getItem("theme") === "dark";
    applyTheme(savedDark);

    if (themeBtn) {
      themeBtn.addEventListener("click", function () {
        var nextDark = !document.body.classList.contains("dark");
        localStorage.setItem("theme", nextDark ? "dark" : "light");
        applyTheme(nextDark);
      });
    }
  }

  // ---------- Mobile Drawer Menu (Home page) ----------
  function initMobileDrawer() {
    var menuBtn = document.getElementById("menuBtn");
    var drawer = document.getElementById("mobileDrawer");
    if (!menuBtn || !drawer) {
      return;
    }

    function setOpen(open) {
      drawer.classList.toggle("open", open);
      menuBtn.setAttribute("aria-expanded", String(open));
      menuBtn.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    }

    menuBtn.addEventListener("click", function () {
      setOpen(!drawer.classList.contains("open"));
    });

    drawer.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        setOpen(false);
      });
    });

    document.addEventListener("click", function (e) {
      if (
        drawer.classList.contains("open") &&
        !drawer.contains(e.target) &&
        !menuBtn.contains(e.target)
      ) {
        setOpen(false);
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && drawer.classList.contains("open")) {
        setOpen(false);
        menuBtn.focus();
      }
    });
  }

  // ---------- Typing Effect ----------
  function initTyping() {
    var typingSpan = document.getElementById("typing");
    if (!typingSpan) {
      return;
    }
    var words = TYPING_WORDS; // from profile.roles in the database
    var line = typingSpan.closest("h2");
    if (line) line.hidden = !words.length;
    if (!words.length) {
      return;
    }
    if (prefersReducedMotion) {
      typingSpan.textContent = words[0];
      return;
    }

    var wordIndex = 0;
    var charIndex = 0;
    var deleting = false;

    function tick() {
      var word = words[wordIndex];
      charIndex += deleting ? -1 : 1;
      typingSpan.textContent = word.substring(0, charIndex);

      var speed = deleting ? 55 : 110;
      if (!deleting && charIndex === word.length) {
        speed = 1500;
        deleting = true;
      } else if (deleting && charIndex === 0) {
        deleting = false;
        wordIndex = (wordIndex + 1) % words.length;
        speed = 380;
      }
      setTimeout(tick, speed);
    }
    tick();
  }

  // ---------- Modals ----------
  var activeModal = null;
  var lastFocusedEl = null;

  function openModal(modal) {
    if (!modal) {
      return;
    }
    lastFocusedEl = document.activeElement;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    activeModal = modal;
    var closeBtn = modal.querySelector(".modal-close");
    if (closeBtn) {
      closeBtn.focus();
    }
  }

  function closeModal(modal) {
    if (!modal) {
      return;
    }
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    var iframe = modal.querySelector("iframe");
    if (iframe) {
      iframe.src = "";
    }
    activeModal = null;
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  function initModals() {
    document.querySelectorAll(".modal").forEach(function (modal) {
      modal.addEventListener("click", function (e) {
        if (e.target === modal) {
          closeModal(modal);
        }
      });
      var closeBtn = modal.querySelector(".modal-close");
      if (closeBtn) {
        closeBtn.addEventListener("click", function () {
          closeModal(modal);
        });
      }
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && activeModal) {
        closeModal(activeModal);
      }
    });
  }

  function openVideoModal(title, youtubeUrl) {
    var embedUrl = buildYoutubeEmbedUrl(youtubeUrl);
    if (!embedUrl) {
      showToast("Invalid or missing YouTube link.");
      return;
    }
    var modal = document.getElementById("videoModal");
    var titleEl = document.getElementById("videoModalTitle");
    var iframe = document.getElementById("videoIframe");
    if (!modal || !iframe) {
      return;
    }
    if (titleEl) {
      titleEl.textContent = title || "Course Video";
    }
    iframe.src = embedUrl;
    openModal(modal);
  }

  function openGalleryModal(item) {
    var modal = document.getElementById("galleryModal");
    var titleEl = document.getElementById("galleryModalTitle");
    var wrapEl = document.getElementById("galleryModalMedia");
    var captionEl = document.getElementById("galleryModalCaption");
    if (!modal || !wrapEl) {
      return;
    }
    if (titleEl) {
      titleEl.textContent = item.title || "Gallery Photo";
    }
    if (captionEl) {
      captionEl.textContent = item.caption || "";
    }
    var safeImg = sanitizeUrl(item.image || item.image_url || "");
    if (safeImg) {
      wrapEl.innerHTML =
        '<img src="' +
        escapeHtml(safeImg) +
        '" alt="' +
        escapeHtml(item.alt || item.title || "Gallery photo") +
        '">';
    } else {
      wrapEl.innerHTML =
        createSvgIcon(
          '<rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="M21 15l-5-5L5 21"></path>',
          48
        ) +
        '<strong class="gallery-placeholder-label">Photo coming soon</strong>' +
        "<p>" +
        escapeHtml(item.title || "Project snapshot") +
        "</p>";
    }
    openModal(modal);
  }

  function openCertificateModal(course) {
    var certUrl = sanitizeUrl(course.certificateUrl || course.certificate_url || "");
    if (!certUrl) {
      return;
    }
    if (/\.pdf(\?|$)/i.test(certUrl)) {
      window.open(certUrl, "_blank", "noopener,noreferrer");
      return;
    }
    var modal = document.getElementById("galleryModal");
    var titleEl = document.getElementById("galleryModalTitle");
    var wrapEl = document.getElementById("galleryModalMedia");
    var captionEl = document.getElementById("galleryModalCaption");
    if (!modal || !wrapEl) {
      window.open(certUrl, "_blank", "noopener,noreferrer");
      return;
    }
    if (titleEl) {
      titleEl.textContent = (course.name || "Course") + " Certificate";
    }
    if (captionEl) {
      captionEl.textContent = course.provider || "";
    }
    wrapEl.innerHTML =
      '<img src="' +
      escapeHtml(certUrl) +
      '" alt="' +
      escapeHtml((course.name || "Course") + " certificate") +
      '">';
    openModal(modal);
  }

  // ---------- Renderers ----------
  function renderSkills(skills, tools) {
    var skillsGrid = document.getElementById("skillsGrid");
    if (skillsGrid) {
      skillsGrid.innerHTML = skills
        .map(function (item) {
          var name = escapeHtml(item.name || "");
          var pct = Math.max(0, Math.min(100, Number(item.level ?? item.percent ?? item.percentage ?? 0)));
          return (
            '<div class="skill">' +
            '<div class="skill-info"><span>' +
            name +
            "</span><span>" +
            pct +
            "%</span></div>" +
            '<div class="bar" role="progressbar" aria-valuenow="' +
            pct +
            '" aria-valuemin="0" aria-valuemax="100" aria-label="' +
            name +
            ' proficiency">' +
            '<div class="fill" data-width="' +
            pct +
            '"></div>' +
            "</div>" +
            "</div>"
          );
        })
        .join("");
    }

    var toolsList = document.getElementById("toolsList");
    if (toolsList && Array.isArray(tools)) {
      toolsList.innerHTML = tools
        .map(function (tool) {
          return "<span>" + escapeHtml(tool) + "</span>";
        })
        .join("");
    }
  }

  function normalizeProject(raw) {
    var cats = raw.categories || raw.category || [];
    if (typeof cats === "string") {
      cats = cats
        .split(/[\s,]+/)
        .map(function (c) {
          return c.trim().toLowerCase();
        })
        .filter(Boolean);
    }
    var tech = raw.tech || raw.technologies || [];
    if (typeof tech === "string") {
      tech = tech
        .split(",")
        .map(function (t) {
          return t.trim();
        })
        .filter(Boolean);
    }
    // Field names from js/data.js (camelCase) and from the Super Admin
    // database (snake_case: icon, color, link_url, link_label...) both work.
    var liveLabel = raw.liveLabel || raw.live_label || raw.link_label || "Visit Site →";
    if (/^live demo/i.test(liveLabel)) liveLabel = "Visit Site →";
    var color = String(raw.color || "").trim();
    return {
      id: raw.id || "",
      title: raw.title || "",
      description: raw.description || "",
      categories: cats,
      tech: tech,
      emoji: raw.emoji || raw.icon || "💻",
      bgClass: raw.bgClass || raw.bg_class || "img1",
      bgColor: /^#[0-9a-f]{3,8}$/i.test(color) ? color : "",
      image: raw.image || raw.image_url || "",
      alt: raw.alt || raw.title || "Project preview",
      featured: raw.featured !== undefined ? Boolean(raw.featured) : Boolean(raw.is_featured),
      liveUrl: raw.liveUrl || raw.live_url || raw.link_url || "",
      liveLabel: liveLabel,
      comingSoon: Boolean(raw.comingSoon || raw.coming_soon) || /coming soon/i.test(liveLabel),
      caseSlug: /^[a-z0-9-]{2,60}$/.test(raw.case_study_slug || "") ? raw.case_study_slug : ""
    };
  }

  function buildProjectCardHtml(project, isProjectsPage) {
    var safeImg = sanitizeUrl(project.image);
    var safeLive = sanitizeUrl(project.liveUrl);
    var bgClass = /^img[1-4]$/.test(project.bgClass) ? project.bgClass : "img1";

    var mediaHtml = safeImg
      ? '<div class="project-img"><img src="' +
        escapeHtml(safeImg) +
        '" alt="' +
        escapeHtml(project.alt) +
        '"></div>'
      : '<div class="project-img ' +
        bgClass +
        '"' +
        (project.bgColor ? ' style="background-color:' + project.bgColor + '"' : "") +
        ' aria-hidden="true"><span class="project-emoji">' +
        escapeHtml(project.emoji) +
        "</span></div>";

    var techHtml = project.tech
      .map(function (t) {
        return "<span>" + escapeHtml(t) + "</span>";
      })
      .join("");

    var primaryLinkHtml = "";
    if (project.comingSoon) {
      primaryLinkHtml = '<span class="link link-muted">Coming Soon</span>';
    } else if (safeLive) {
      primaryLinkHtml =
        '<a href="' +
        escapeHtml(safeLive) +
        '" target="_blank" rel="noopener noreferrer" class="link">' +
        escapeHtml(project.liveLabel) +
        "</a>";
    } else {
      primaryLinkHtml =
        '<button type="button" class="link" data-demo-pending="' +
        escapeHtml(project.title) +
        '">' +
        escapeHtml(project.liveLabel) +
        "</button>";
    }

    // The case study opens in a popup on the same page
    var secondaryHtml = project.caseSlug
      ? '<button type="button" class="btn btn-sm" data-case="' + escapeHtml(project.caseSlug) + '">Read Case Study →</button>'
      : "";

    return (
      '<article class="project" data-category="' +
      escapeHtml(project.categories.join(" ")) +
      '">' +
      mediaHtml +
      '<div class="project-body">' +
      "<h3>" +
      escapeHtml(project.title) +
      "</h3>" +
      "<p>" +
      escapeHtml(project.description) +
      "</p>" +
      '<div class="tech">' +
      techHtml +
      "</div>" +
      '<div class="project-actions">' +
      primaryLinkHtml +
      secondaryHtml +
      "</div>" +
      "</div>" +
      "</article>"
    );
  }

  function bindPendingDemoButtons(container) {
    if (!container) {
      return;
    }
    container.querySelectorAll("[data-demo-pending]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var name = btn.getAttribute("data-demo-pending") || "This project";
        showToast(name + ": the website link is coming soon.");
      });
    });
  }

  function renderProjects(projects) {
    var list = projects.map(normalizeProject);

    var featuredGrid = document.getElementById("featuredProjectsGrid");
    if (featuredGrid) {
      var featured = list.filter(function (p) {
        return p.featured;
      });
      if (featured.length === 0) {
        featured = list;
      }
      featured = featured.slice(0, 2);
      featuredGrid.innerHTML = featured
        .map(function (p) {
          return buildProjectCardHtml(p, false);
        })
        .join("");
      bindPendingDemoButtons(featuredGrid);
    }

    var allGrid = document.getElementById("allProjectsGrid");
    if (allGrid) {
      allGrid.innerHTML = list
        .map(function (p) {
          return buildProjectCardHtml(p, true);
        })
        .join("");
      bindPendingDemoButtons(allGrid);
      initProjectFilter();
    }

    var caseLive = document.getElementById("caseLiveSite");
    if (caseLive) {
      var nano = list.find(function (p) {
        return p.id === "nanotech" || /nanotech/i.test(p.title);
      });
      var liveUrl = nano ? sanitizeUrl(nano.liveUrl) : "";
      if (liveUrl) {
        caseLive.innerHTML =
          '<a href="' +
          escapeHtml(liveUrl) +
          '" target="_blank" rel="noopener noreferrer">Visit Live Site →</a>';
      } else {
        caseLive.innerHTML =
          '<button type="button" class="link" data-demo-pending="NanoTech E-commerce">Live link coming soon →</button>';
        bindPendingDemoButtons(caseLive);
      }
    }
  }

  function initProjectFilter() {
    var buttons = document.querySelectorAll("[data-project-filter]");
    var cards = document.querySelectorAll("#allProjectsGrid .project");
    if (!buttons.length || !cards.length) {
      return;
    }

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        buttons.forEach(function (b) {
          b.classList.remove("active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-pressed", "true");

        var filter = btn.getAttribute("data-project-filter");
        cards.forEach(function (card) {
          var cats = (card.getAttribute("data-category") || "").split(/\s+/);
          var match = filter === "all" || cats.indexOf(filter) !== -1;
          card.style.display = match ? "flex" : "none";
        });
      });
    });
  }

  function normalizeCourse(raw) {
    var status = String(raw.status || "in-progress")
      .toLowerCase()
      .replace(/\s+/g, "-");
    // Super Admin saves the type as "source": college / online / youtube
    var sourceNames = { college: "College", online: "Online", youtube: "YouTube" };
    var type = raw.type || sourceNames[String(raw.source || "").toLowerCase()] || "Online";
    return {
      id: raw.id || "",
      name: raw.name || raw.title || "",
      provider: raw.provider || "",
      type: type,
      status: status === "completed" ? "completed" : "in-progress",
      progress: Math.max(0, Math.min(100, Number(raw.progress ?? 0))),
      note: raw.note || "",
      certificateUrl: raw.certificateUrl || raw.certificate_url || "",
      youtubeUrl: raw.youtubeUrl || raw.youtube_url || ""
    };
  }

  function renderCourses(courses) {
    var grid = document.getElementById("coursesGrid");
    if (!grid) {
      return;
    }
    var normalized = courses.map(normalizeCourse);

    grid.innerHTML = normalized
      .map(function (c, idx) {
        var isDone = c.status === "completed";
        var statusLabel = isDone ? "Completed" : "In Progress";
        var statusClass = isDone ? "status-completed" : "status-progress";
        var safeCert = sanitizeUrl(c.certificateUrl);
        var embedUrl = buildYoutubeEmbedUrl(c.youtubeUrl);

        var noteHtml = c.note
          ? '<span class="course-note">' + escapeHtml(c.note) + "</span>"
          : "";

        var certBtnHtml = safeCert
          ? '<button type="button" class="cert-btn" data-cert-index="' +
            idx +
            '">View Certificate</button>'
          : '<button type="button" class="cert-btn cert-soon" disabled>Certificate coming soon</button>';

        var watchBtnHtml = embedUrl
          ? '<button type="button" class="watch-btn" data-watch-index="' +
            idx +
            '">' +
            createSvgIcon('<polygon points="5 3 19 12 5 21 5 3"></polygon>', 15) +
            "<span>Watch</span></button>"
          : "";

        return (
          '<article class="course-card" data-course-status="' +
          escapeHtml(c.status) +
          '">' +
          '<div class="course-meta">' +
          '<span class="type-tag">' +
          escapeHtml(c.type) +
          "</span>" +
          '<span class="status-badge ' +
          statusClass +
          '">' +
          statusLabel +
          "</span>" +
          "</div>" +
          "<div>" +
          "<h3>" +
          escapeHtml(c.name) +
          "</h3>" +
          '<p class="course-provider">' +
          escapeHtml(c.provider) +
          "</p>" +
          noteHtml +
          "</div>" +
          '<div class="course-progress-wrap">' +
          '<div class="course-progress-head"><span>Progress</span><span>' +
          c.progress +
          "%</span></div>" +
          '<div class="course-bar"><div class="course-fill ' +
          (isDone ? "done" : "") +
          '" style="width: ' +
          c.progress +
          '%"></div></div>' +
          "</div>" +
          '<div class="course-actions">' +
          certBtnHtml +
          watchBtnHtml +
          "</div>" +
          "</article>"
        );
      })
      .join("");

    grid.querySelectorAll("[data-watch-index]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var course = normalized[Number(btn.getAttribute("data-watch-index"))];
        if (course) {
          openVideoModal(course.name + " — " + course.provider, course.youtubeUrl);
        }
      });
    });

    grid.querySelectorAll("[data-cert-index]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var course = normalized[Number(btn.getAttribute("data-cert-index"))];
        if (course) {
          openCertificateModal(course);
        }
      });
    });

    initCourseFilter();
  }

  function initCourseFilter() {
    var buttons = document.querySelectorAll("[data-course-filter]");
    var cards = document.querySelectorAll("#coursesGrid .course-card");
    if (!buttons.length || !cards.length) {
      return;
    }

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        buttons.forEach(function (b) {
          b.classList.remove("active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-pressed", "true");

        var filter = btn.getAttribute("data-course-filter");
        cards.forEach(function (card) {
          var status = card.getAttribute("data-course-status");
          var match = filter === "all" || status === filter;
          card.style.display = match ? "flex" : "none";
        });
      });
    });
  }

  function renderGallery(items) {
    var track = document.getElementById("galleryTrack");
    if (!track) {
      return;
    }

    var placeholderIcon = createSvgIcon(
      '<rect x="3" y="3" width="18" height="18" rx="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><path d="M21 15l-5-5L5 21"></path>',
      34
    );

    // Super Admin saves only image_url + caption, so the caption becomes the title.
    items = (Array.isArray(items) ? items : []).map(function (item) {
      return {
        title: item.title || item.caption || "Photo",
        caption: item.title ? item.caption || "" : "",
        category: item.category || "Photo",
        image: item.image || item.image_url || "",
        alt: item.alt || item.title || item.caption || "Gallery photo"
      };
    });

    // No photos yet: show empty frames so the sliding strip still looks right.
    if (items.length === 0) {
      for (var i = 0; i < 6; i++) {
        items.push({ title: "Photo coming soon", caption: "", category: "Gallery", image: "", alt: "" });
      }
    }

    function buildSetHtml(isClone) {
      var cards = items
        .map(function (item, idx) {
          var safeImg = sanitizeUrl(item.image || item.image_url || "");
          var thumbHtml = safeImg
            ? '<img src="' +
              escapeHtml(safeImg) +
              '" alt="' +
              escapeHtml(item.alt || item.title || "Portfolio gallery image") +
              '" loading="lazy">'
            : placeholderIcon +
              '<span class="gallery-placeholder-label">Photo coming soon</span>';

          return (
            '<button type="button" class="gallery-card" data-gallery-index="' +
            idx +
            '"' +
            (isClone ? ' tabindex="-1"' : "") +
            ' aria-label="View ' +
            escapeHtml(item.title || "gallery photo") +
            '">' +
            '<div class="gallery-thumb">' +
            thumbHtml +
            "</div>" +
            '<div class="gallery-card-body">' +
            "<h3>" +
            escapeHtml(item.title || "Photo") +
            "</h3>" +
            "<p>" +
            escapeHtml(item.category || "Highlight") +
            "</p>" +
            "</div>" +
            "</button>"
          );
        })
        .join("");

      return (
        '<div class="gallery-set' +
        (isClone ? " gallery-set--clone" : "") +
        '"' +
        (isClone ? ' aria-hidden="true"' : "") +
        ">" +
        cards +
        "</div>"
      );
    }

    track.innerHTML = buildSetHtml(false) + buildSetHtml(true);

    track.querySelectorAll("[data-gallery-index]").forEach(function (card) {
      card.addEventListener("click", function () {
        var idx = Number(card.getAttribute("data-gallery-index"));
        if (items[idx]) {
          openGalleryModal(items[idx]);
        }
      });
    });
  }

  // ---------- Scroll Effects (Skills, Counters, Nav, TopBtn) ----------
  var skillsAnimated = false;
  var countersAnimated = false;

  function isElementVisible(el) {
    if (!el) {
      return false;
    }
    var rect = el.getBoundingClientRect();
    return rect.top < window.innerHeight - 60 && rect.bottom > 0;
  }

  function runSkillAnimation() {
    var fills = document.querySelectorAll(".fill");
    fills.forEach(function (fill) {
      fill.style.width = (fill.getAttribute("data-width") || "0") + "%";
    });
  }

  function runCounterAnimation() {
    var counters = document.querySelectorAll(".counter");
    counters.forEach(function (counter) {
      var target = Number(counter.getAttribute("data-target") || 0);
      if (prefersReducedMotion || target <= 0) {
        counter.textContent = target + "+";
        return;
      }
      var count = 0;
      var step = Math.max(1, Math.ceil(target / 20));
      var timer = setInterval(function () {
        count = Math.min(target, count + step);
        counter.textContent = count + (count >= target ? "+" : "");
        if (count >= target) {
          clearInterval(timer);
        }
      }, 45);
    });
  }

  function initScrollAndNav() {
    var topBtn = document.getElementById("topBtn");
    if (topBtn) {
      topBtn.addEventListener("click", function () {
        window.scrollTo({
          top: 0,
          behavior: prefersReducedMotion ? "auto" : "smooth"
        });
      });
    }

    var isHome = document.body.classList.contains("page-home");
    var sections = isHome ? document.querySelectorAll("main section[id]") : [];
    var desktopLinks = document.querySelectorAll(".desktop-nav .nav-link");
    var bottomLinks = document.querySelectorAll(".bottom-nav .bnav-item");

    function updateActiveNav() {
      if (!isHome || !sections.length) {
        return;
      }
      var current = "home";
      sections.forEach(function (sec) {
        if (window.scrollY >= sec.offsetTop - 140) {
          current = sec.getAttribute("id");
        }
      });

      desktopLinks.forEach(function (link) {
        var href = link.getAttribute("href") || "";
        var match =
          href === "#" + current || href === "index.html#" + current;
        link.classList.toggle("active", match);
      });

      bottomLinks.forEach(function (link) {
        var bSection = link.getAttribute("data-bnav-section");
        if (!bSection) {
          return;
        }
        var others = ["projects", "hire", "courses", "contact"];
        if (bSection === "home") {
          link.classList.toggle("active", others.indexOf(current) === -1);
        } else {
          link.classList.toggle("active", current === bSection);
        }
      });
    }

    function onScroll() {
      var skillsEl = document.getElementById("skills");
      if (!skillsAnimated && (prefersReducedMotion || isElementVisible(skillsEl))) {
        runSkillAnimation();
        skillsAnimated = true;
      }
      var statsEl = document.querySelector(".stats");
      if (!countersAnimated && (prefersReducedMotion || isElementVisible(statsEl))) {
        runCounterAnimation();
        countersAnimated = true;
      }
      if (topBtn) {
        topBtn.classList.toggle("visible", window.scrollY > 360);
      }
      updateActiveNav();
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    return { triggerVisibleCheck: onScroll };
  }

  // ---------- Forms (Contact & Hire) ----------
  function buildMailtoHref(subject, bodyLines) {
    var email = profileEmail();
    if (!email) {
      return "";
    }
    return (
      "mailto:" +
      encodeURIComponent(email) +
      "?subject=" +
      encodeURIComponent(subject) +
      "&body=" +
      encodeURIComponent(bodyLines.join("\n"))
    );
  }

  function showFormStatus(el, type, message, mailtoUrl) {
    if (!el) {
      return;
    }
    el.className = "form-status show " + (type === "error" ? "error-box" : "success");
    var html = "<p>" + escapeHtml(message) + "</p>";
    if (mailtoUrl) {
      html +=
        '<a href="' +
        escapeHtml(mailtoUrl) +
        '">Send by email instead (' +
        escapeHtml(profileEmail()) +
        ") →</a>";
    }
    el.innerHTML = html;
  }

  function initContactForm() {
    var form = document.getElementById("contactForm");
    if (!form) {
      return;
    }
    var statusEl = document.getElementById("contactStatus");
    var submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      var nameEl = document.getElementById("name");
      var emailEl = document.getElementById("email");
      var subjectEl = document.getElementById("subject");
      var messageEl = document.getElementById("message");

      var name = nameEl.value.trim();
      var email = emailEl.value.trim();
      var subject = subjectEl.value.trim();
      var message = messageEl.value.trim();

      form.querySelectorAll(".error").forEach(function (err) {
        err.textContent = "";
      });
      if (statusEl) {
        statusEl.className = "form-status";
        statusEl.innerHTML = "";
      }

      var firstInvalid = null;
      if (name.length < 3) {
        document.getElementById("nameErr").textContent =
          "Please enter at least 3 characters for your name.";
        firstInvalid = firstInvalid || nameEl;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        document.getElementById("emailErr").textContent =
          "Please enter a valid email address.";
        firstInvalid = firstInvalid || emailEl;
      }
      if (!subject) {
        document.getElementById("subjectErr").textContent =
          "Please enter a subject.";
        firstInvalid = firstInvalid || subjectEl;
      }
      if (message.length < 10) {
        document.getElementById("messageErr").textContent =
          "Message must be at least 10 characters.";
        firstInvalid = firstInvalid || messageEl;
      }

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      var mailtoUrl = buildMailtoHref("[Portfolio Contact] " + subject, [
        "Name: " + name,
        "Email: " + email,
        "Subject: " + subject,
        "",
        "Message:",
        message
      ]);

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Sending...";
      }
      var result = await postJson("/api/message", {
        name: name,
        email: email,
        subject: subject,
        message: message,
        website_url: (form.querySelector('[name="website_url"]') || {}).value || "",
        started_at: formStartedAt(form)
      });
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Send Message";
      }
      if (result.ok) {
        showFormStatus(statusEl, "success", "Thank you, " + name + "! Your message has been sent.", "");
        form.reset();
      } else {
        // Show the real reason, never hide it
        showFormStatus(statusEl, "error", "Not sent: " + result.error, mailtoUrl);
      }
    });
  }

  // When did the visitor start filling the form? (bots fill forms instantly)
  function formStartedAt(form) {
    if (!form.dataset.startedAt) {
      form.dataset.startedAt = String(Date.now());
    }
    return Number(form.dataset.startedAt);
  }
  function watchFormStart(form) {
    if (form) {
      form.addEventListener("focusin", function () { formStartedAt(form); }, { once: true });
    }
  }

  function initHireForm() {
    var form = document.getElementById("hireForm");
    if (!form) {
      return;
    }
    var statusEl = document.getElementById("hireStatus");
    var submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener("submit", async function (e) {
      e.preventDefault();

      var nameEl = document.getElementById("hireName");
      var phoneEl = document.getElementById("hirePhone");
      var emailEl = document.getElementById("hireEmail");
      var businessEl = document.getElementById("hireBusiness");
      var typeEl = document.getElementById("hireType");
      var budgetEl = document.getElementById("hireBudget");
      var timelineEl = document.getElementById("hireTimeline");
      var ideaEl = document.getElementById("hireIdea");

      var name = nameEl.value.trim();
      var phone = phoneEl.value.trim();
      var email = emailEl.value.trim();
      var business = businessEl.value.trim();
      var websiteType = typeEl.value.trim();
      var budget = budgetEl.value.trim();
      var timeline = timelineEl.value.trim();
      var idea = ideaEl.value.trim();

      var domainRadio = form.querySelector('input[name="hasDomain"]:checked');
      var hasDomain = domainRadio ? domainRadio.value : "Not sure";

      var features = [];
      form.querySelectorAll('input[name="features"]:checked').forEach(function (cb) {
        features.push(cb.value);
      });

      form.querySelectorAll(".error").forEach(function (err) {
        err.textContent = "";
      });
      if (statusEl) {
        statusEl.className = "form-status";
        statusEl.innerHTML = "";
      }

      var firstInvalid = null;
      if (name.length < 2) {
        document.getElementById("hireNameErr").textContent =
          "Please enter your name (at least 2 characters).";
        firstInvalid = firstInvalid || nameEl;
      }

      var digits = phone.replace(/\D/g, "");
      if (digits.length < 7) {
        document.getElementById("hirePhoneErr").textContent =
          "Please enter a valid phone or WhatsApp number.";
        firstInvalid = firstInvalid || phoneEl;
      }

      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        document.getElementById("hireEmailErr").textContent =
          "Please enter a valid email address or leave this blank.";
        firstInvalid = firstInvalid || emailEl;
      }

      if (!websiteType) {
        document.getElementById("hireTypeErr").textContent =
          "Please choose the type of website you need.";
        firstInvalid = firstInvalid || typeEl;
      }

      if (idea.length < 10) {
        document.getElementById("hireIdeaErr").textContent =
          "Please share a few details about your idea (at least 10 characters).";
        firstInvalid = firstInvalid || ideaEl;
      }

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      var mailtoUrl = buildMailtoHref(
        "[Website Request] " + websiteType + " — " + (business || name),
        [
          "Name: " + name,
          "Phone / WhatsApp: " + phone,
          "Email: " + (email || "Not provided"),
          "Business Name: " + (business || "Not provided"),
          "Website Type: " + websiteType,
          "Have a Domain?: " + hasDomain,
          "Budget: " + (budget || "Not sure"),
          "When Needed: " + (timeline || "Not specified"),
          "Requested Features: " +
            (features.length ? features.join(", ") : "None selected"),
          "",
          "Idea Details:",
          idea
        ]
      );

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting...";
      }
      var result = await postJson("/api/request", {
        name: name,
        phone: phone,
        email: email,
        business_name: business,
        website_type: websiteType,
        has_domain: hasDomain,
        budget: budget,
        deadline: timeline,
        features: features,
        details: idea,
        website_url: (form.querySelector('[name="website_url"]') || {}).value || "",
        started_at: formStartedAt(form)
      });
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit Website Request →";
      }
      if (result.ok) {
        showFormStatus(
          statusEl,
          "success",
          "Thank you, " + name + "! Your website request has been received. I will contact you soon.",
          ""
        );
        form.reset();
      } else {
        showFormStatus(statusEl, "error", "Not sent: " + result.error, mailtoUrl);
      }
    });
  }

  // ---------- PWA Service Worker & Install Banner ----------
  function initPWA() {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("./sw.js").catch(function () {
          // Ignore registration error in restricted preview contexts.
        });
      });
      // A new version was installed while the page is open → offer a refresh
      var hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (hadController) showUpdateBar();
        hadController = true;
      });
    }
    function showUpdateBar() {
      if (document.getElementById("updateBar")) return;
      var bar = document.createElement("div");
      bar.id = "updateBar";
      bar.className = "update-bar";
      bar.setAttribute("role", "status");
      bar.innerHTML = '<span>A new version of this site is ready.</span><button type="button" class="btn btn-sm">Refresh</button>';
      bar.querySelector("button").addEventListener("click", function () { location.reload(); });
      document.body.appendChild(bar);
    }

    var banner = document.getElementById("pwaBanner");
    var installBtn = document.getElementById("pwaInstallBtn");
    var dismissBtn = document.getElementById("pwaDismissBtn");
    var footerBtn = document.getElementById("footerInstallBtn");
    var deferredPrompt = null;

    if (!banner || !installBtn || !dismissBtn) {
      return;
    }
    var dismissed = false;
    try { dismissed = localStorage.getItem("pwaDismissed") === "1"; } catch (e) {}
    var standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || window.navigator.standalone === true;

    // iPhone / iPad Safari has no install button: show how to add it by hand
    var ua = navigator.userAgent || "";
    var isIOS = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    if (isIOS && !standalone && !dismissed) {
      banner.querySelector(".pwa-banner-text").innerHTML =
        "<strong>Add Kalam. to your Home Screen</strong><span>Tap the Share button, then “Add to Home Screen”.</span>";
      installBtn.hidden = true;
      setTimeout(function () { banner.classList.add("show"); }, 2500);
    }

    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      deferredPrompt = e;
      if (footerBtn) footerBtn.hidden = false;
      if (!dismissed) {
        banner.classList.add("show");
      }
    });

    if (footerBtn) footerBtn.addEventListener("click", function () { installBtn.click(); });

    installBtn.addEventListener("click", async function () {
      if (!deferredPrompt) {
        return;
      }
      deferredPrompt.prompt();
      try {
        await deferredPrompt.userChoice;
      } catch (e) {
        // ignore
      }
      deferredPrompt = null;
      banner.classList.remove("show");
    });

    dismissBtn.addEventListener("click", function () {
      banner.classList.remove("show");
      localStorage.setItem("pwaDismissed", "1");
    });

    window.addEventListener("appinstalled", function () {
      banner.classList.remove("show");
      if (footerBtn) footerBtn.hidden = true;
      deferredPrompt = null;
      showToast("Kalam Portfolio installed!");
    });
  }

  // ---------- Boot ----------
  async function init() {
    var yearEl = document.getElementById("year");
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }

    initTheme();
    initMobileDrawer();
    initModals();
    initCaseStudyPopup();
    initContactForm();
    initHireForm();
    watchFormStart(document.getElementById("contactForm"));
    watchFormStart(document.getElementById("hireForm"));
    initPWA();

    // Load everything from the database (via /api/content), then draw it.
    var loaded = await loadContent();
    var p = CONTENT.profile || {};
    renderProfile(p);
    renderSkills(CONTENT.skills, p.tools || []);
    renderHobbies(p.hobbies || []);
    renderIconCards("otherSkills", "otherSkillsGrid", p.other_skills || [], SKILL_ICONS, "🛠️");
    renderIconCards("experience", "experienceGrid", p.experience || [], WORK_ICONS, "💼");
    renderProjects(CONTENT.projects);
    renderCourses(CONTENT.courses);
    renderGallery(CONTENT.gallery);
    renderEducation(CONTENT.education);
    // An empty list is fine: just hide that section
    [["skills", CONTENT.skills], ["projects", CONTENT.projects], ["courses", CONTENT.courses]].forEach(function (s) {
      var sec = document.getElementById(s[0]);
      if (sec) sec.hidden = !s[1].length;
    });
    var openSlug = new URLSearchParams(window.location.search).get("case");
    if (openSlug && loaded) openCaseStudy(openSlug);
    initTyping();
    document.body.classList.add("content-ready");
    if (loaded) trackVisit();

    var scrollCtrl = initScrollAndNav();
    scrollCtrl.triggerVisibleCheck();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
