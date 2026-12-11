// =========================================
// Kalam Portfolio - Frontend Entry Point
// =========================================

import { getVisitId, loadPortfolioContent, postJson, sendBeaconJson } from "./api.js";
import { escapeHtml } from "./components/utils.js";
import { initCaseStudyPopup, initModals, openCaseStudy } from "./components/modals.js";
import {
  renderCourses,
  renderEducation,
  renderGallery,
  renderHobbies,
  renderIconCards,
  renderProfile,
  renderProjects,
  renderSkills,
  SKILL_ICONS,
  WORK_ICONS
} from "./components/cards.js";
import { initMobileDrawer, initPWA, initScrollAndNav, initTheme } from "./components/navigation.js";
import { initNotes } from "./components/notes.js";
import { renderHackathons } from "./components/hackathons.js";
import { initMusic } from "./components/music.js";

const CONTENT = {
  profile: null,
  skills: [],
  education: [],
  courses: [],
  projects: [],
  caseStudies: [],
  gallery: [],
  hackathons: [],
  studyEnabled: false,
  learnEnabled: false,
  music: null,
  legal: []
};

const prefersReducedMotion =
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const SECTION_NAMES = {
  home: "Hero",
  projects: "Projects",
  skills: "Skills",
  about: "About",
  courses: "Courses",
  gallery: "Gallery",
  hackathons: "Hackathons",
  hire: "Hire Me form",
  contact: "Contact"
};

function clickLabel(el) {
  const text = (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim();
  if (el.id === "heroCv") return "Download CV";
  if (el.hasAttribute("data-case")) return "Case study: " + el.getAttribute("data-case");
  if (el.matches(".filter-btn")) {
    return (el.hasAttribute("data-project-filter") ? "Projects filter: " : "Courses filter: ") + text;
  }
  if (el.closest(".project-actions")) {
    const card = el.closest(".project");
    const title = card && card.querySelector("h3") ? card.querySelector("h3").textContent.trim() : "";
    return text.replace(/\s*→\s*$/, "") + (title ? " · " + title : "");
  }
  if (el.closest("#footerSocial, #contactItems")) return "Contact link: " + text;
  if (el.closest(".course-card")) return "Course: " + text;
  if (el.matches('button[type="submit"]')) {
    return el.closest("#hireForm") ? "Pressed Send: website request" : "Pressed Send: contact message";
  }
  if (el.id === "pwaInstallBtn" || el.id === "footerInstallBtn") return "Install app";
  if (el.getAttribute("href") === "#hire") return "Hire Me button";
  if (el.getAttribute("href") === "#projects" && el.closest(".hero")) return "View My Work";
  return "";
}

function trackActivity() {
  const queue = [];
  const seen = {};
  let clicks = 0;
  let activeMs = 0;
  let since = document.visibilityState === "visible" ? Date.now() : 0;

  const add = (k, n) => {
    if (n && queue.length < 60) queue.push({ k, n: String(n).slice(0, 60) });
  };

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          const id = en.target.id;
          if (en.isIntersecting && !seen[id]) {
            seen[id] = true;
            add("section", SECTION_NAMES[id] || id);
            io.unobserve(en.target);
          }
        });
      },
      { threshold: 0.35 }
    );
    Object.keys(SECTION_NAMES).forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
  }

  document.addEventListener(
    "click",
    (e) => {
      const el = e.target.closest && e.target.closest("a, button");
      if (!el || clicks >= 40) return;
      const label = clickLabel(el);
      if (label) {
        clicks++;
        add("click", label);
      }
    },
    true
  );

  function flush() {
    if (since) {
      activeMs += Date.now() - since;
      since = Date.now();
    }
    if (!queue.length && activeMs < 1000) return;
    sendBeaconJson("/api/track", {
      visit_id: getVisitId(),
      events: queue.splice(0, 30),
      seconds: Math.round(activeMs / 1000)
    });
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
    else since = Date.now();
  });
  window.addEventListener("pagehide", flush);
  setInterval(() => {
    if (queue.length >= 10) flush();
  }, 15000);
}

function trackVisit() {
  const params = new URLSearchParams(window.location.search);
  sendBeaconJson("/api/visit", {
    path: window.location.pathname || "/",
    visit_id: getVisitId(),
    ref: document.referrer || "",
    src: params.get("utm_source") || params.get("source") || ""
  });
  trackActivity();
}

function initTyping(words) {
  const typingSpan = document.getElementById("typing");
  if (!typingSpan) return;
  const line = typingSpan.closest("h2");
  if (line) line.hidden = !words.length;
  if (!words.length) return;
  if (prefersReducedMotion) {
    typingSpan.textContent = words[0];
    return;
  }

  let wordIndex = 0;
  let charIndex = 0;
  let deleting = false;

  function tick() {
    const word = words[wordIndex];
    charIndex += deleting ? -1 : 1;
    typingSpan.textContent = word.substring(0, charIndex);

    let speed = deleting ? 55 : 110;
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

function profileEmail() {
  return (CONTENT.profile && CONTENT.profile.email) || "";
}

function buildMailtoHref(subject, bodyLines) {
  const email = profileEmail();
  if (!email) return "";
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
  if (!el) return;
  el.className = "form-status show " + (type === "error" ? "error-box" : "success");
  let html = `<p>${escapeHtml(message)}</p>`;
  if (mailtoUrl) {
    html += `<a href="${escapeHtml(mailtoUrl)}">Send by email instead (${escapeHtml(profileEmail())}) →</a>`;
  }
  el.innerHTML = html;
}

function formStartedAt(form) {
  if (!form.dataset.startedAt) {
    form.dataset.startedAt = String(Date.now());
  }
  return Number(form.dataset.startedAt);
}

function watchFormStart(form) {
  if (form) {
    form.addEventListener("focusin", () => formStartedAt(form), { once: true });
  }
}

function initContactForm() {
  const form = document.getElementById("contactForm");
  if (!form) return;
  const statusEl = document.getElementById("contactStatus");
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nameEl = document.getElementById("name");
    const emailEl = document.getElementById("email");
    const subjectEl = document.getElementById("subject");
    const messageEl = document.getElementById("message");

    const name = nameEl.value.trim();
    const email = emailEl.value.trim();
    const subject = subjectEl.value.trim();
    const message = messageEl.value.trim();

    form.querySelectorAll(".error").forEach((err) => {
      err.textContent = "";
    });
    if (statusEl) {
      statusEl.className = "form-status";
      statusEl.innerHTML = "";
    }

    let firstInvalid = null;
    if (name.length < 3) {
      document.getElementById("nameErr").textContent = "Please enter at least 3 characters for your name.";
      firstInvalid = firstInvalid || nameEl;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      document.getElementById("emailErr").textContent = "Please enter a valid email address.";
      firstInvalid = firstInvalid || emailEl;
    }
    if (!subject) {
      document.getElementById("subjectErr").textContent = "Please enter a subject.";
      firstInvalid = firstInvalid || subjectEl;
    }
    if (message.length < 10) {
      document.getElementById("messageErr").textContent = "Message must be at least 10 characters.";
      firstInvalid = firstInvalid || messageEl;
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const mailtoUrl = buildMailtoHref("[Portfolio Contact] " + subject, [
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
    const result = await postJson("/api/message", {
      name,
      email,
      subject,
      message,
      website_url: (form.querySelector('[name="website_url"]') || {}).value || "",
      started_at: formStartedAt(form)
    });
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Send Message";
    }
    if (result.ok) {
      showFormStatus(statusEl, "success", `Thank you, ${name}! Your message has been sent.`, "");
      form.reset();
    } else {
      showFormStatus(statusEl, "error", "Not sent: " + result.error, mailtoUrl);
    }
  });
}

function initHireForm() {
  const form = document.getElementById("hireForm");
  if (!form) return;
  const statusEl = document.getElementById("hireStatus");
  const submitBtn = form.querySelector('button[type="submit"]');

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const nameEl = document.getElementById("hireName");
    const phoneEl = document.getElementById("hirePhone");
    const emailEl = document.getElementById("hireEmail");
    const businessEl = document.getElementById("hireBusiness");
    const typeEl = document.getElementById("hireType");
    const budgetEl = document.getElementById("hireBudget");
    const timelineEl = document.getElementById("hireTimeline");
    const ideaEl = document.getElementById("hireIdea");

    const name = nameEl.value.trim();
    const phone = phoneEl.value.trim();
    const email = emailEl.value.trim();
    const business = businessEl.value.trim();
    const websiteType = typeEl.value.trim();
    const budget = budgetEl.value.trim();
    const timeline = timelineEl.value.trim();
    const idea = ideaEl.value.trim();

    const domainRadio = form.querySelector('input[name="hasDomain"]:checked');
    const hasDomain = domainRadio ? domainRadio.value : "Not sure";
    const features = Array.from(form.querySelectorAll('input[name="features"]:checked')).map((cb) => cb.value);

    form.querySelectorAll(".error").forEach((err) => {
      err.textContent = "";
    });
    if (statusEl) {
      statusEl.className = "form-status";
      statusEl.innerHTML = "";
    }

    let firstInvalid = null;
    if (name.length < 2) {
      document.getElementById("hireNameErr").textContent = "Please enter your name (at least 2 characters).";
      firstInvalid = firstInvalid || nameEl;
    }
    if (phone.replace(/\D/g, "").length < 7) {
      document.getElementById("hirePhoneErr").textContent = "Please enter a valid phone or WhatsApp number.";
      firstInvalid = firstInvalid || phoneEl;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      document.getElementById("hireEmailErr").textContent = "Please enter a valid email address or leave this blank.";
      firstInvalid = firstInvalid || emailEl;
    }
    if (!websiteType) {
      document.getElementById("hireTypeErr").textContent = "Please choose the type of website you need.";
      firstInvalid = firstInvalid || typeEl;
    }
    if (idea.length < 10) {
      document.getElementById("hireIdeaErr").textContent = "Please share a few details about your idea (at least 10 characters).";
      firstInvalid = firstInvalid || ideaEl;
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const mailtoUrl = buildMailtoHref(`[Website Request] ${websiteType} — ${business || name}`, [
      "Name: " + name,
      "Phone / WhatsApp: " + phone,
      "Email: " + (email || "Not provided"),
      "Business Name: " + (business || "Not provided"),
      "Website Type: " + websiteType,
      "Have a Domain?: " + hasDomain,
      "Budget: " + (budget || "Not sure"),
      "When Needed: " + (timeline || "Not specified"),
      "Requested Features: " + (features.length ? features.join(", ") : "None selected"),
      "",
      "Idea Details:",
      idea
    ]);

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Submitting...";
    }
    const result = await postJson("/api/request", {
      name,
      phone,
      email,
      business_name: business,
      website_type: websiteType,
      has_domain: hasDomain,
      budget,
      deadline: timeline,
      features,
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
        `Thank you, ${name}! Your website request has been received. I will contact you soon.`,
        ""
      );
      form.reset();
    } else {
      showFormStatus(statusEl, "error", "Not sent: " + result.error, mailtoUrl);
    }
  });
}

async function init() {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  initTheme();
  initMobileDrawer();
  initModals();
  initCaseStudyPopup(() => CONTENT.caseStudies, prefersReducedMotion);
  initContactForm();
  initHireForm();
  watchFormStart(document.getElementById("contactForm"));
  watchFormStart(document.getElementById("hireForm"));
  initPWA();

  const loaded = await loadPortfolioContent(CONTENT);
  const p = CONTENT.profile || {};
  const typingWords = renderProfile(p, CONTENT);
  renderSkills(CONTENT.skills, p.tools || []);
  renderHobbies(p.hobbies || []);
  renderIconCards("otherSkills", "otherSkillsGrid", p.other_skills || [], SKILL_ICONS, "🛠️");
  renderIconCards("experience", "experienceGrid", p.experience || [], WORK_ICONS, "💼");
  renderProjects(CONTENT.projects);
  renderCourses(CONTENT.courses);
  renderGallery(CONTENT.gallery);
  renderEducation(CONTENT.education);
  // 🏆 Hackathons: hidden when empty or switched off in Admin → Hackathons
  renderHackathons(CONTENT.hackathons);

  [
    ["skills", CONTENT.skills],
    ["projects", CONTENT.projects],
    ["courses", CONTENT.courses]
  ].forEach(([id, items]) => {
    const sec = document.getElementById(id);
    if (sec) sec.hidden = !items.length;
  });

  // Policy links in the footer (Admin → Legal & Help)
  renderLegalLinks(CONTENT.legal);

  // 🪈 Background music: ON/OFF, song, volume and mode from Admin → Profile → Background music
  initMusic(CONTENT.music);

  // 📚 Notes button: on/off from Admin → Study Notes
  initNotes(Boolean(CONTENT.studyEnabled));

  // 🎓 Portal button: on/off from Admin → Students
  const portalBtn = document.getElementById("portalBtn");
  if (portalBtn) portalBtn.hidden = !CONTENT.learnEnabled;

  const openSlug = new URLSearchParams(window.location.search).get("case");
  if (openSlug && loaded) openCaseStudy(openSlug, CONTENT.caseStudies);

  initTyping(typingWords);
  document.body.classList.add("content-ready");
  if (loaded) trackVisit();

  const scrollCtrl = initScrollAndNav(prefersReducedMotion);
  scrollCtrl.triggerVisibleCheck();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}


// footer: Privacy Policy, Terms, Refund, Content + Contact
function renderLegalLinks(list) {
  const box = document.getElementById("footerLegal");
  if (!box || !Array.isArray(list) || !list.length) return;
  const links = list
    .filter((p) => p && /^[a-z]+$/.test(p.slug))
    .map((p) => {
      const a = document.createElement("a");
      a.href = `/legal.html?p=${p.slug}`;
      a.textContent = p.title;
      return a;
    });
  const contact = document.createElement("a");
  contact.href = "/legal.html?p=contact";
  contact.textContent = "Contact";
  box.append(...links, contact);
  box.hidden = false;
}
