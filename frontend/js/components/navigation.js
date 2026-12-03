// =========================================
// Theme, Mobile Drawer, Scroll-Spy & PWA Install
// =========================================

import { createSvgIcon, showToast } from "./utils.js";

export function initTheme() {
  const themeBtn = document.getElementById("themeBtn");
  const sunIcon = createSvgIcon(
    '<circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path>',
    20
  );
  const moonIcon = createSvgIcon('<path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"></path>', 20);

  function applyTheme(isDark) {
    document.documentElement.classList.toggle("dark", isDark);
    document.body.classList.toggle("dark", isDark);
    if (themeBtn) {
      themeBtn.innerHTML = isDark ? sunIcon : moonIcon;
      themeBtn.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
      themeBtn.setAttribute("aria-pressed", String(isDark));
    }
  }

  applyTheme(localStorage.getItem("theme") === "dark");

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const nextDark = !document.body.classList.contains("dark");
      localStorage.setItem("theme", nextDark ? "dark" : "light");
      applyTheme(nextDark);
    });
  }
}

export function initMobileDrawer() {
  const menuBtn = document.getElementById("menuBtn");
  const drawer = document.getElementById("mobileDrawer");
  if (!menuBtn || !drawer) return;

  function setOpen(open) {
    drawer.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
  }

  menuBtn.addEventListener("click", () => setOpen(!drawer.classList.contains("open")));
  drawer.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setOpen(false)));

  document.addEventListener("click", (e) => {
    if (drawer.classList.contains("open") && !drawer.contains(e.target) && !menuBtn.contains(e.target)) {
      setOpen(false);
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drawer.classList.contains("open")) {
      setOpen(false);
      menuBtn.focus();
    }
  });
}

export function initScrollAndNav(prefersReducedMotion) {
  let skillsAnimated = false;
  let countersAnimated = false;

  const isElementVisible = (el) => {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return rect.top < window.innerHeight - 60 && rect.bottom > 0;
  };

  const runSkillAnimation = () => {
    document.querySelectorAll(".fill").forEach((fill) => {
      fill.style.width = (fill.getAttribute("data-width") || "0") + "%";
    });
  };

  const runCounterAnimation = () => {
    document.querySelectorAll(".counter").forEach((counter) => {
      const target = Number(counter.getAttribute("data-target") || 0);
      if (prefersReducedMotion || target <= 0) {
        counter.textContent = target + "+";
        return;
      }
      let count = 0;
      const step = Math.max(1, Math.ceil(target / 20));
      const timer = setInterval(() => {
        count = Math.min(target, count + step);
        counter.textContent = count + (count >= target ? "+" : "");
        if (count >= target) clearInterval(timer);
      }, 45);
    });
  };

  const topBtn = document.getElementById("topBtn");
  if (topBtn) {
    topBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
    });
  }

  const isHome = document.body.classList.contains("page-home");
  const sections = isHome ? document.querySelectorAll("main section[id]") : [];
  const desktopLinks = document.querySelectorAll(".desktop-nav .nav-link");
  const bottomLinks = document.querySelectorAll(".bottom-nav .bnav-item");

  function updateActiveNav() {
    if (!isHome || !sections.length) return;
    let current = "home";
    sections.forEach((sec) => {
      if (window.scrollY >= sec.offsetTop - 140) {
        current = sec.getAttribute("id");
      }
    });

    desktopLinks.forEach((link) => {
      const href = link.getAttribute("href") || "";
      link.classList.toggle("active", href === "#" + current || href === "/index.html#" + current);
    });

    bottomLinks.forEach((link) => {
      const bSection = link.getAttribute("data-bnav-section");
      if (!bSection) return;
      const others = ["projects", "hire", "courses", "contact"];
      link.classList.toggle("active", bSection === "home" ? others.indexOf(current) === -1 : current === bSection);
    });
  }

  function onScroll() {
    const skillsEl = document.getElementById("skills");
    if (!skillsAnimated && (prefersReducedMotion || isElementVisible(skillsEl))) {
      runSkillAnimation();
      skillsAnimated = true;
    }
    const statsEl = document.querySelector(".stats");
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

export function initPWA() {
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    });
    let hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (hadController) showUpdateBar();
      hadController = true;
    });
  }

  function showUpdateBar() {
    if (document.getElementById("updateBar")) return;
    const bar = document.createElement("div");
    bar.id = "updateBar";
    bar.className = "update-bar";
    bar.setAttribute("role", "status");
    bar.innerHTML = '<span>A new version of this site is ready.</span><button type="button" class="btn btn-sm">Refresh</button>';
    bar.querySelector("button").addEventListener("click", () => location.reload());
    document.body.appendChild(bar);
  }

  const banner = document.getElementById("pwaBanner");
  const installBtn = document.getElementById("pwaInstallBtn");
  const dismissBtn = document.getElementById("pwaDismissBtn");
  const footerBtn = document.getElementById("footerInstallBtn");
  let deferredPrompt = null;
  if (!banner || !installBtn || !dismissBtn) return;

  let dismissed = false;
  try {
    dismissed = localStorage.getItem("pwaDismissed") === "1";
  } catch {
    dismissed = false;
  }
  const standalone =
    (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
    window.navigator.standalone === true;

  const ua = navigator.userAgent || "";
  const isIOS = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  if (isIOS && !standalone && !dismissed) {
    banner.querySelector(".pwa-banner-text").innerHTML =
      "<strong>Add Kalam. to your Home Screen</strong><span>Tap the Share button, then “Add to Home Screen”.</span>";
    installBtn.hidden = true;
    setTimeout(() => banner.classList.add("show"), 2500);
  }

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (footerBtn) footerBtn.hidden = false;
    if (!dismissed) banner.classList.add("show");
  });

  if (footerBtn) footerBtn.addEventListener("click", () => installBtn.click());

  installBtn.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try {
      await deferredPrompt.userChoice;
    } catch {
      // ignore
    }
    deferredPrompt = null;
    banner.classList.remove("show");
  });

  dismissBtn.addEventListener("click", () => {
    banner.classList.remove("show");
    localStorage.setItem("pwaDismissed", "1");
  });

  window.addEventListener("appinstalled", () => {
    banner.classList.remove("show");
    if (footerBtn) footerBtn.hidden = true;
    deferredPrompt = null;
    showToast("Kalam Portfolio installed!");
  });
}

