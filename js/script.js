// =========================================
// Kalam Portfolio - Client Script
// =========================================

(function () {
  "use strict";

  var CONFIG = window.PORTFOLIO_CONFIG || {
    supabaseUrl: "",
    supabaseAnonKey: "",
    contactEmail: "kalamchy88@gmail.com"
  };

  var DEFAULT_DATA = window.PORTFOLIO_DATA || {
    skills: [],
    tools: [],
    projects: [],
    courses: [],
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

  // ---------- Supabase Integration ----------
  function isServiceRoleKey(key) {
    if (!key || typeof key !== "string") {
      return false;
    }
    var parts = key.split(".");
    if (parts.length !== 3) {
      return false;
    }
    try {
      var payload = JSON.parse(atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")));
      return payload && payload.role === "service_role";
    } catch (e) {
      return false;
    }
  }

  function isSupabaseConnected() {
    var url = String(CONFIG.supabaseUrl || "").trim();
    var key = String(CONFIG.supabaseAnonKey || "").trim();
    if (!url || !key) {
      return false;
    }
    if (!/^https?:\/\//i.test(url)) {
      return false;
    }
    if (isServiceRoleKey(key)) {
      console.error("Refusing to use a Supabase service_role key in browser code.");
      return false;
    }
    return true;
  }

  function getSupabaseHeaders(extra) {
    var key = String(CONFIG.supabaseAnonKey || "").trim();
    var headers = {
      apikey: key,
      Authorization: "Bearer " + key
    };
    if (extra) {
      Object.keys(extra).forEach(function (k) {
        headers[k] = extra[k];
      });
    }
    return headers;
  }

  async function fetchSupabaseTable(tableName, fallbackItems) {
    if (!isSupabaseConnected()) {
      return fallbackItems;
    }
    var baseUrl = String(CONFIG.supabaseUrl).replace(/\/+$/, "");
    try {
      var res = await fetch(baseUrl + "/rest/v1/" + tableName + "?select=*", {
        headers: getSupabaseHeaders()
      });
      if (!res.ok) {
        return fallbackItems;
      }
      var rows = await res.json();
      if (!Array.isArray(rows) || rows.length === 0) {
        return fallbackItems;
      }
      rows.sort(function (a, b) {
        var orderA = Number(a.display_order ?? a.sort_order ?? a.id ?? 0);
        var orderB = Number(b.display_order ?? b.sort_order ?? b.id ?? 0);
        return orderA - orderB;
      });
      return rows;
    } catch (e) {
      return fallbackItems;
    }
  }

  async function insertSupabaseRow(tableName, payload) {
    var baseUrl = String(CONFIG.supabaseUrl).replace(/\/+$/, "");
    try {
      var res = await fetch(baseUrl + "/rest/v1/" + tableName, {
        method: "POST",
        headers: getSupabaseHeaders({
          "Content-Type": "application/json",
          Prefer: "return=minimal"
        }),
        body: JSON.stringify(payload)
      });
      if (!res.ok) {
        return { ok: false, status: res.status };
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e };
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
    var words = ["Web Developer", "BCA Student", "Flutter Learner", "Problem Solver"];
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
          var pct = Math.max(0, Math.min(100, Number(item.level ?? item.percentage ?? 0)));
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
    return {
      id: raw.id || "",
      title: raw.title || "",
      description: raw.description || "",
      categories: cats,
      tech: tech,
      emoji: raw.emoji || "💻",
      bgClass: raw.bgClass || raw.bg_class || "img1",
      image: raw.image || raw.image_url || "",
      alt: raw.alt || raw.title || "Project preview",
      featured: raw.featured !== undefined ? Boolean(raw.featured) : Boolean(raw.is_featured),
      liveUrl: raw.liveUrl || raw.live_url || "",
      liveLabel: raw.liveLabel || raw.live_label || "Live Demo →",
      comingSoon: Boolean(raw.comingSoon || raw.coming_soon),
      caseStudyUrl: raw.caseStudyUrl || raw.case_study_url || ""
    };
  }

  function buildProjectCardHtml(project, isProjectsPage) {
    var safeImg = sanitizeUrl(project.image);
    var safeLive = sanitizeUrl(project.liveUrl);
    var safeCase = sanitizeUrl(project.caseStudyUrl);
    var bgClass = /^img[1-4]$/.test(project.bgClass) ? project.bgClass : "img1";

    var mediaHtml = safeImg
      ? '<div class="project-img"><img src="' +
        escapeHtml(safeImg) +
        '" alt="' +
        escapeHtml(project.alt) +
        '"></div>'
      : '<div class="project-img ' +
        bgClass +
        '" aria-hidden="true">' +
        escapeHtml(project.emoji) +
        "</div>";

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

    var secondaryHtml = "";
    if (safeCase) {
      secondaryHtml =
        '<a href="' +
        escapeHtml(safeCase) +
        '" class="btn btn-sm">Read Case Study →</a>';
    } else if (isProjectsPage) {
      secondaryHtml =
        '<span class="case-soon-badge">Case study coming soon</span>';
    }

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
        showToast(name + " live URL is not set yet — update js/data.js.");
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
    return {
      id: raw.id || "",
      name: raw.name || raw.title || "",
      provider: raw.provider || "",
      type: raw.type || "Online",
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
        if (bSection === "home") {
          link.classList.toggle(
            "active",
            current !== "courses" && current !== "contact"
          );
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
    var email = CONFIG.contactEmail || "kalamchy88@gmail.com";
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
        '">Open Email App (' +
        escapeHtml(CONFIG.contactEmail || "kalamchy88@gmail.com") +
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

      if (isSupabaseConnected()) {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Sending...";
        }
        var result = await insertSupabaseRow("messages", {
          name: name,
          email: email,
          subject: subject,
          message: message
        });
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Send Message";
        }
        if (result.ok) {
          showFormStatus(
            statusEl,
            "success",
            "Thank you, " + name + "! Your message has been saved.",
            ""
          );
          form.reset();
        } else {
          showFormStatus(
            statusEl,
            "error",
            "Could not save online right now. You can send via email instead:",
            mailtoUrl
          );
        }
      } else {
        window.location.href = mailtoUrl;
        showFormStatus(
          statusEl,
          "success",
          "Opening your email app with your message details, " + name + "!",
          mailtoUrl
        );
        form.reset();
      }
    });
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

      if (isSupabaseConnected()) {
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Submitting...";
        }
        var result = await insertSupabaseRow("website_requests", {
          name: name,
          phone: phone,
          email: email || null,
          business_name: business || null,
          website_type: websiteType,
          has_domain: hasDomain,
          budget: budget || null,
          timeline: timeline || null,
          features: features,
          idea_details: idea
        });
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Submit Website Request →";
        }
        if (result.ok) {
          showFormStatus(
            statusEl,
            "success",
            "Thank you, " +
              name +
              "! Your website request has been received. I will contact you soon.",
            ""
          );
          form.reset();
        } else {
          showFormStatus(
            statusEl,
            "error",
            "Could not save online right now. You can send your request by email instead:",
            mailtoUrl
          );
        }
      } else {
        window.location.href = mailtoUrl;
        showFormStatus(
          statusEl,
          "success",
          "Opening your email app with your project request details, " + name + "!",
          mailtoUrl
        );
        form.reset();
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
    }

    var banner = document.getElementById("pwaBanner");
    var installBtn = document.getElementById("pwaInstallBtn");
    var dismissBtn = document.getElementById("pwaDismissBtn");
    var deferredPrompt = null;

    if (!banner || !installBtn || !dismissBtn) {
      return;
    }

    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      deferredPrompt = e;
      if (localStorage.getItem("pwaDismissed") !== "1") {
        banner.classList.add("show");
      }
    });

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
    initTyping();
    initModals();
    initContactForm();
    initHireForm();
    initPWA();

    // Render default data immediately so content appears with zero delay.
    renderSkills(DEFAULT_DATA.skills, DEFAULT_DATA.tools);
    renderProjects(DEFAULT_DATA.projects);
    renderCourses(DEFAULT_DATA.courses);
    renderGallery(DEFAULT_DATA.gallery);

    var scrollCtrl = initScrollAndNav();

    // If Supabase is configured, hydrate live tables safely.
    if (isSupabaseConnected()) {
      var results = await Promise.all([
        fetchSupabaseTable("skills", DEFAULT_DATA.skills),
        fetchSupabaseTable("projects", DEFAULT_DATA.projects),
        fetchSupabaseTable("courses", DEFAULT_DATA.courses),
        fetchSupabaseTable("gallery", DEFAULT_DATA.gallery)
      ]);

      renderSkills(results[0], DEFAULT_DATA.tools);
      renderProjects(results[1]);
      renderCourses(results[2]);
      renderGallery(results[3]);
      if (skillsAnimated) {
        runSkillAnimation();
      } else {
        scrollCtrl.triggerVisibleCheck();
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
