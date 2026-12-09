// =========================================
// End-to-End Browser Verification (1440px Desktop & 390px Mobile)
// =========================================

import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

import { createAppServer } from "./dev-server.mjs";

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser"
].filter(Boolean);
const BROWSER_EXE = BROWSER_CANDIDATES.find((p) => fs.existsSync(p)) || "";

const MOCK_DB = {
  profile: {
    name: "Kalam Kumar Chaudhary",
    roles: ["Web Developer", "BCA Student", "Flutter Learner", "Software Developer"],
    intro: "A BCA student from Itahari, Nepal, who loves building practical websites and is learning to make mobile apps with Flutter.",
    about: "I am Kalam, a Bachelor of Computer Application (BCA) 3rd Semester student.",
    photo_url: "images/kalam.jpg",
    course_label: "BCA, 3rd Semester",
    location: "Itahari, Nepal",
    interest: "Web & App Development",
    languages: "Nepali, Tharu, English",
    email: "kalamchy88@gmail.com",
    github_url: "https://github.com/kalam108",
    tools: ["VS Code", "Git & GitHub", "Chrome DevTools", "Antigravity", "Figma", "Android Studio"],
    hobbies: ["Coding", "Music: Flute / Guitar"],
    other_skills: ["Electrician: Level 1 / Level 2"],
    experience: ["Chemistry Lab Assistant: Sushma Godawari College / 3 years"],
    practicals_count: 20
  },
  skills: [
    { name: "HTML5", level: 85 },
    { name: "CSS3", level: 75 },
    { name: "JavaScript", level: 65 },
    { name: "React", level: 45 },
    { name: "Next.js", level: 40 },
    { name: "Supabase", level: 40 },
    { name: "Flutter / Dart", level: 30 }
  ],
  education: [
    { title: "BCA", detail: "3rd Semester", institution: "Sushma Godawari College, Itahari", note: "Rajarshi Janak University", years: "2081 B.S. – Present" }
  ],
  courses: [
    { title: "Python Programming", provider: "Sushma Godawari College", source: "college", status: "completed", progress: 100, note: "Basic level", certificate_url: "", youtube_url: "" },
    { title: "Python Programming", provider: "Apna College (YouTube)", source: "youtube", status: "in_progress", progress: 45, note: "", certificate_url: "", youtube_url: "https://www.youtube.com/watch?v=ERCMXc8x7mc" }
  ],
  projects: [
    { title: "NanoTech E-commerce", description: "Online hardware store in Itahari.", category: "web", icon: "🛒", color: "#fde68a", image_url: "", tech: ["React", "Supabase"], link_url: "", link_label: "Visit Site →", featured: true, case_study_slug: "nanotech" },
    { title: "Flutter Practice Apps", description: "Mobile learning apps.", category: "app", icon: "📱", color: "#fbcfe8", image_url: "", tech: ["Flutter", "Dart"], link_url: "", link_label: "Coming Soon", featured: false, case_study_slug: "" }
  ],
  caseStudies: [
    { slug: "nanotech", title: "NanoTech E-commerce", tag: "Web", lead: "Hardware catalog with WhatsApp cart.", client: "NanoTech", site_type: "Hardware e-commerce", built_with: "React, Supabase, Vercel", live_url: "", cover_url: "", problem: "Daily price changes.", features: "Cart to WhatsApp: Send list on WhatsApp.", challenges: "", before_url: "", after_url: "", result: "" }
  ],
  gallery: []
};

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.events = [];
  }
  connect() {
    return new Promise((resolve, reject) => {
      const rejectPending = () => {
        for (const { reject: rej } of this.pending.values()) rej(new Error("CDP connection closed"));
        this.pending.clear();
      };
      this.ws.addEventListener("open", resolve);
      this.ws.addEventListener("error", (err) => { rejectPending(); reject(err); });
      this.ws.addEventListener("close", rejectPending);
      this.ws.addEventListener("message", (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve: res, reject: rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          msg.error ? rej(new Error(msg.error.message)) : res(msg.result);
        } else if (msg.method) {
          this.events.push(msg);
        }
      });
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    this.ws.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }));
  }
  async evalExpr(expression) {
    const res = await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (res.exceptionDetails) throw new Error(res.exceptionDetails.text);
    return res.result ? res.result.value : undefined;
  }
  close() {
    try { this.ws.close(); } catch { }
  }
}

async function waitForCDP(port) {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (r.ok) {
        const page = (await r.json()).find((t) => t.type === "page");
        if (page) return page.webSocketDebuggerUrl;
      }
    } catch { }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("Timed out waiting for CDP");
}

async function waitForLoad(cdp) {
  for (let i = 0; i < 40; i++) {
    if ((await cdp.evalExpr("document.readyState")) === "complete") {
      await new Promise((r) => setTimeout(r, 400));
      return;
    }
    await new Promise((r) => setTimeout(r, 120));
  }
}

test("Browser E2E: homepage, redirects, admin, PWA, dark mode, modals, forms, and responsive layouts", async (t) => {
  if (!fs.existsSync(BROWSER_EXE)) {
    t.skip("Edge/Chrome binary not found");
    return;
  }

  let messagePayloads = [];
  let requestPayloads = [];
  const server = createAppServer({
    mockHandlers: {
      content: (_req, res) => {
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(JSON.stringify(MOCK_DB));
      },
      visit: (_req, res) => { res.statusCode = 204; res.end(); },
      track: (_req, res) => { res.statusCode = 204; res.end(); },
      message: (req, res) => {
        let raw = "";
        req.on("data", (c) => (raw += c));
        req.on("end", () => {
          messagePayloads.push(JSON.parse(raw));
          res.statusCode = 201;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify({ ok: true }));
        });
      },
      request: (req, res) => {
        let raw = "";
        req.on("data", (c) => (raw += c));
        req.on("end", () => {
          requestPayloads.push(JSON.parse(raw));
          res.statusCode = 201;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify({ ok: true }));
        });
      },
      learn: (_req, res) => {
        res.statusCode = 200;
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.end(JSON.stringify({ enabled: true, courses: [], semesters: [{ semester: 1, subjects_count: 0, files_count: 0 }] }));
      }
    }
  });

  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const cdpPort = 9239;
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), "kalam-e2e-"));

  const proc = spawn(
    BROWSER_EXE,
    [
      "--headless=new",
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${profileDir}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-gpu",
      ...(process.platform === "linux" ? ["--no-sandbox"] : []),
      "about:blank"
    ],
    { stdio: "ignore" }
  );

  let cdp;
  try {
    const wsUrl = await waitForCDP(cdpPort);
    cdp = new CDPClient(wsUrl);
    await cdp.connect();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Network.enable");

    // 1. Desktop 1440x900 checks
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await cdp.send("Page.navigate", { url: `${baseUrl}/` });
    await waitForLoad(cdp);

    const desktop = await cdp.evalExpr(`
      (async () => {
        for (let i = 0; i < 60 && !document.body.classList.contains('content-ready'); i++) {
          await new Promise(r => setTimeout(r, 50));
        }
        const box = document.querySelector('.photo-circle.has-photo');
        const img = box ? box.querySelector('img') : null;
        const boxCs = box ? getComputedStyle(box) : null;
        const afterCs = box ? getComputedStyle(box, '::after') : null;
        const imgCs = img ? getComputedStyle(img) : null;
        const sw = ('serviceWorker' in navigator) ? Boolean(await navigator.serviceWorker.getRegistration()) : false;
        return {
          name: document.querySelector('h1[data-p="name"]')?.textContent,
          photoLoaded: img ? img.complete && img.naturalWidth > 0 : false,
          photoSrc: img ? new URL(img.src).pathname : '',
          heroWidth: boxCs ? boxCs.width : '',
          heroHeight: boxCs ? boxCs.height : '',
          heroBorder: boxCs ? boxCs.borderTopWidth : '',
          heroOverflow: boxCs ? boxCs.overflow : '',
          afterContent: afterCs ? afterCs.content : '',
          imgTransform: imgCs ? imgCs.transform : '',
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          heroStatsText: Array.from(document.querySelectorAll('#heroStats .hero-stat')).map(s => s.querySelector('strong')?.textContent + ' ' + s.querySelector('span')?.textContent),
          heroSocialLinks: document.querySelectorAll('#heroSocial a').length,
          projectsCount: document.querySelectorAll('#allProjectsGrid .project').length,
          coursesCount: document.querySelectorAll('#coursesGrid .course-card').length,
          skillsCount: document.querySelectorAll('#skillsGrid .skill').length,
          swRegistered: sw
        };
      })()
    `);

    assert.equal(desktop.name, "Kalam Kumar Chaudhary");
    assert.equal(desktop.photoLoaded, true);
    assert.equal(desktop.photoSrc, "/images/kalam.jpg");
    assert.equal(desktop.heroWidth, "320px");
    assert.equal(desktop.heroHeight, "320px");
    assert.equal(desktop.heroBorder, "4px");
    assert.equal(desktop.heroOverflow, "hidden");
    assert.ok(desktop.afterContent && desktop.afterContent !== "none");
    assert.ok(desktop.imgTransform && desktop.imgTransform !== "none");
    assert.equal(desktop.overflow, false);
    assert.deepEqual(desktop.heroStatsText, ["3+ Years Work", "2 Projects", "20 Practicals"]);
    assert.equal(desktop.heroSocialLinks, 2);
    assert.equal(desktop.projectsCount, 2);
    assert.equal(desktop.coursesCount, 2);
    assert.equal(desktop.skillsCount, 7);
    assert.equal(desktop.swRegistered, true);

    // Check 308 redirect from legacy /images/kalam.png -> /images/kalam.jpg
    const pngRedirect = await fetch(`${baseUrl}/images/kalam.png`, { redirect: "manual" });
    assert.equal(pngRedirect.status, 308);
    assert.equal(pngRedirect.headers.get("location"), "/images/kalam.jpg");

    // Test interactive modals, filters, dark mode, and form submissions
    const interactions = await cdp.evalExpr(`
      (async () => {
        document.querySelector('[data-project-filter="app"]').click();
        const appVisible = Array.from(document.querySelectorAll('#allProjectsGrid .project')).filter(c => getComputedStyle(c).display !== 'none').length;
        document.querySelector('[data-project-filter="all"]').click();

        document.querySelector('[data-course-filter="completed"]').click();
        const completedVisible = Array.from(document.querySelectorAll('#coursesGrid .course-card')).filter(c => getComputedStyle(c).display !== 'none').length;
        document.querySelector('[data-course-filter="all"]').click();

        document.querySelector('.watch-btn').click();
        const videoOpen = document.getElementById('videoModal').classList.contains('open');
        const videoSrc = document.getElementById('videoIframe').src;
        document.querySelector('#videoModal .modal-close').click();

        document.querySelector('[data-case="nanotech"]').click();
        const caseOpen = document.getElementById('caseModal').classList.contains('open');
        document.querySelector('#caseModal .modal-close').click();

        document.getElementById('themeBtn').click();
        const isDark = document.body.classList.contains('dark');
        document.getElementById('themeBtn').click();

        // Submit contact form
        document.getElementById('name').value = 'Test User';
        document.getElementById('email').value = 'test@example.com';
        document.getElementById('subject').value = 'Portfolio Check';
        document.getElementById('message').value = 'Testing end-to-end contact submission.';
        document.querySelector('#contactForm button[type="submit"]').click();
        const statusEl = document.getElementById('contactStatus');
        for (let i = 0; i < 60 && !statusEl.classList.contains('show'); i++) {
          await new Promise(r => setTimeout(r, 50));
        }
        const contactOk = statusEl.classList.contains('success');
        const contactText = statusEl.textContent.trim();

        return { appVisible, completedVisible, videoOpen, videoSrc, caseOpen, isDark, contactOk, contactText };
      })()
    `);

    assert.equal(interactions.appVisible, 1);
    assert.equal(interactions.completedVisible, 1);
    assert.equal(interactions.videoOpen, true);
    assert.equal(interactions.videoSrc, "https://www.youtube-nocookie.com/embed/ERCMXc8x7mc?rel=0");
    assert.equal(interactions.caseOpen, true);
    assert.equal(interactions.isDark, true);
    assert.equal(interactions.contactOk, true, "Unexpected contact status: " + interactions.contactText);
    assert.equal(messagePayloads.length, 1);

    // 2. Admin page & Student Portal page checks
    await cdp.send("Page.navigate", { url: `${baseUrl}/admin.html` });
    await waitForLoad(cdp);
    const adminVisible = await cdp.evalExpr("!document.getElementById('loginView').hidden && document.documentElement.scrollWidth <= window.innerWidth");
    assert.equal(adminVisible, true);

    await cdp.send("Page.navigate", { url: `${baseUrl}/learn.html` });
    await waitForLoad(cdp);
    const learnDesktopOk = await cdp.evalExpr("document.body.textContent.includes('Learn coding with Kalam') && document.documentElement.scrollWidth <= window.innerWidth");
    assert.equal(learnDesktopOk, true);

    // 3. Legacy redirect check
    await cdp.send("Page.navigate", { url: `${baseUrl}/case-study-nanotech.html` });
    await waitForLoad(cdp);
    const redirectedUrl = await cdp.evalExpr("location.pathname + location.search");
    assert.equal(redirectedUrl, "/index.html?case=nanotech");

    // 4. Mobile 390x844 check
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await cdp.send("Page.navigate", { url: `${baseUrl}/index.html` });
    await waitForLoad(cdp);
    const mobile = await cdp.evalExpr(`
      (async () => {
        for (let i = 0; i < 60 && !document.body.classList.contains('content-ready'); i++) {
          await new Promise(r => setTimeout(r, 50));
        }
        const bnav = document.querySelector('.bottom-nav');
        const box = document.querySelector('.photo-circle.has-photo');
        const cs = box ? getComputedStyle(box) : null;
        document.getElementById('themeBtn').click();
        const darkActive = document.body.classList.contains('dark');
        const darkOverflow = document.documentElement.scrollWidth > window.innerWidth;
        document.getElementById('themeBtn').click();
        return {
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          bottomNavVisible: getComputedStyle(bnav).display !== 'none',
          photoW: cs ? cs.width : '',
          photoH: cs ? cs.height : '',
          darkActive,
          darkOverflow
        };
      })()
    `);
    assert.equal(mobile.overflow, false);
    assert.equal(mobile.bottomNavVisible, true);
    assert.equal(mobile.photoW, "230px");
    assert.equal(mobile.photoH, "230px");
    assert.equal(mobile.darkActive, true);
    assert.equal(mobile.darkOverflow, false);

    // Verify /learn.html on mobile 390px + dark mode
    await cdp.send("Page.navigate", { url: `${baseUrl}/learn.html` });
    await waitForLoad(cdp);
    const learnMobile = await cdp.evalExpr(`
      (() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const btn = document.querySelector('[data-theme-toggle]');
        if (btn) btn.click();
        const darkOk = document.body.classList.contains('dark');
        const darkOverflow = document.documentElement.scrollWidth > window.innerWidth;
        if (btn) btn.click();
        return { overflow, darkOk, darkOverflow, hasTitle: document.body.textContent.includes('Learn coding with Kalam') };
      })()
    `);
    assert.equal(learnMobile.hasTitle, true);
    assert.equal(learnMobile.overflow, false);
    assert.equal(learnMobile.darkOk, true);
    assert.equal(learnMobile.darkOverflow, false);

    // Verify offline.html renders without errors
    await cdp.send("Page.navigate", { url: `${baseUrl}/offline.html` });
    await waitForLoad(cdp);
    const offlineOk = await cdp.evalExpr("document.querySelector('h1')?.textContent.includes('offline')");
    assert.equal(offlineOk, true);

    const badAssets = cdp.events.filter(
      (e) =>
        e.method === "Network.responseReceived" &&
        e.params.response.status >= 400 &&
        e.params.response.url.startsWith(baseUrl)
    );
    assert.equal(badAssets.length, 0, "Unexpected 4xx/5xx asset responses: " + JSON.stringify(badAssets));

    // 5. Fallback check with no DB connected and no localStorage cache
    const noDbServer = createAppServer({
      mockHandlers: {
        content: (_req, res) => {
          res.statusCode = 500;
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.end(JSON.stringify({ error: "Database unavailable" }));
        },
        visit: (_req, res) => { res.statusCode = 204; res.end(); },
        track: (_req, res) => { res.statusCode = 204; res.end(); }
      }
    });
    await new Promise((r) => noDbServer.listen(0, "127.0.0.1", r));
    const noDbPort = noDbServer.address().port;
    try {
      await cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
      await cdp.send("Page.navigate", { url: `http://127.0.0.1:${noDbPort}/` });
      await waitForLoad(cdp);
      const fallback = await cdp.evalExpr(`
        (async () => {
          for (let i = 0; i < 80 && !document.body.classList.contains('content-ready'); i++) {
            await new Promise(r => setTimeout(r, 75));
          }
          const img = document.querySelector('[data-p="photo"] img');
          return {
            name: document.querySelector('h1[data-p="name"]')?.textContent,
            photoLoaded: img ? img.complete && img.naturalWidth > 0 : false,
            heroStatsText: Array.from(document.querySelectorAll('#heroStats .hero-stat')).map(s => s.querySelector('strong')?.textContent + ' ' + s.querySelector('span')?.textContent),
            heroSocialLinks: document.querySelectorAll('#heroSocial a').length,
            skillsCount: document.querySelectorAll('#skillsGrid .skill').length,
            projectsCount: document.querySelectorAll('#allProjectsGrid .project').length,
            coursesCount: document.querySelectorAll('#coursesGrid .course-card').length,
            aboutLen: (document.querySelector('[data-p="about"]')?.textContent || '').length
          };
        })()
      `);
      assert.equal(fallback.name, "Kalam Kumar Chaudhary");
      assert.equal(fallback.photoLoaded, true);
      assert.deepEqual(fallback.heroStatsText, ["3+ Years Work", "4 Projects", "20 Practicals"]);
      assert.equal(fallback.heroSocialLinks, 2);
      assert.equal(fallback.skillsCount, 7);
      assert.equal(fallback.projectsCount, 4);
      assert.equal(fallback.coursesCount, 3);
      assert.ok(fallback.aboutLen > 50);
    } finally {
      noDbServer.closeAllConnections?.();
      noDbServer.close();
    }

    try { await Promise.race([cdp.send("Browser.close"), new Promise((r) => setTimeout(r, 500))]); } catch { }
  } finally {
    if (cdp) cdp.close();
    server.closeAllConnections?.();
    server.close();
    if (process.platform === "win32") {
      try { execFileSync("taskkill", ["/F", "/PID", String(proc.pid), "/T"], { stdio: "ignore" }); } catch { proc.kill(); }
    } else {
      proc.kill();
    }
    for (let i = 0; i < 12; i++) {
      try {
        fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 150));
      }
    }
  }
});

