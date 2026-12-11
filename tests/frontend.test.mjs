// =========================================
// Frontend Utility, Manifest, SW & Path Integrity Tests
// =========================================

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);

import {
  buildYoutubeEmbedUrl,
  escapeHtml,
  safeAdminLink,
  sanitizeUrl
} from "../frontend/js/components/utils.js";
import { loadPortfolioContent } from "../frontend/js/api.js";
import { resolveStaticRoute } from "./dev-server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

test("Frontend XSS & URL sanitizers escape HTML and block unsafe protocols", () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
  assert.equal(sanitizeUrl("javascript:alert(1)"), "");
  assert.equal(sanitizeUrl("data:text/html,<svg onload=alert(1)>"), "");
  assert.equal(sanitizeUrl("/images/kalam.jpg", "https://kalam.dev"), "/images/kalam.jpg");
  assert.equal(sanitizeUrl("https://github.com/kalam108", "https://kalam.dev"), "https://github.com/kalam108");
  assert.equal(safeAdminLink("images/kalam.jpg"), "images/kalam.jpg");
  assert.equal(safeAdminLink("javascript:alert(1)"), "");
});

test("buildYoutubeEmbedUrl converts watch, short, embed, and playlist URLs to youtube-nocookie", () => {
  assert.equal(
    buildYoutubeEmbedUrl("https://www.youtube.com/watch?v=ERCMXc8x7mc"),
    "https://www.youtube-nocookie.com/embed/ERCMXc8x7mc?rel=0"
  );
  assert.equal(
    buildYoutubeEmbedUrl("https://youtu.be/ERCMXc8x7mc"),
    "https://www.youtube-nocookie.com/embed/ERCMXc8x7mc?rel=0"
  );
  assert.equal(buildYoutubeEmbedUrl("https://evil.example/watch?v=ERCMXc8x7mc"), "");
});

test("All manifest.json, sw.js, and HTML referenced routes resolve to existing files", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "frontend/public/manifest.json"), "utf8"));
  for (const icon of manifest.icons) {
    const file = resolveStaticRoute(icon.src);
    assert.ok(file && fs.existsSync(file), `Missing manifest icon: ${icon.src}`);
  }
  for (const shot of manifest.screenshots) {
    const file = resolveStaticRoute(shot.src);
    assert.ok(file && fs.existsSync(file), `Missing manifest screenshot: ${shot.src}`);
  }

  const swText = fs.readFileSync(path.join(ROOT, "frontend/sw.js"), "utf8");
  assert.ok(swText.includes('CACHE_VERSION = "v26"'), "Expected CACHE_VERSION to be v26 in sw.js");
  assert.ok(swText.includes('indexOf("learn") !== -1'), "Expected sw.js not to cache /learn* data calls");
  const appShellMatch = swText.match(/APP_SHELL\s*=\s*\[([\s\S]*?)\]/);
  assert.ok(appShellMatch, "APP_SHELL array missing in sw.js");
  const routes = [...appShellMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(routes.includes("/js/default-content.js"), "Missing /js/default-content.js in sw.js APP_SHELL");
  for (const route of routes) {
    const file = resolveStaticRoute(route);
    assert.ok(file && fs.existsSync(file), `Missing sw.js cached asset: ${route}`);
  }

  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
  assert.equal(vercel.builds, undefined, "Deprecated vercel.json builds should not be present");
  assert.equal(vercel.routes, undefined, "Legacy vercel.json routes should not be present");
  assert.equal(vercel.framework, null);
  assert.equal(vercel.outputDirectory, "frontend");
  assert.ok(
    vercel.redirects.some(
      (r) => r.source === "/images/kalam.png" && r.destination === "/images/kalam.jpg" && r.permanent === true
    )
  );
  assert.ok(vercel.rewrites.some((r) => r.source === "/" && r.destination === "/pages/index.html"));
  assert.ok(vercel.rewrites.some((r) => r.source === "/admin.html" && r.destination === "/pages/admin.html"));
  assert.ok(vercel.rewrites.some((r) => r.source === "/learn.html" && r.destination === "/pages/learn.html"));
  assert.ok(vercel.rewrites.some((r) => r.source === "/legal.html" && r.destination === "/pages/legal.html"));
  const lm = JSON.parse(fs.readFileSync(path.join(ROOT, "frontend/public/learn-manifest.json"), "utf8"));
  assert.ok(vercel.rewrites.some((r) => r.source === "/learn-manifest.json"));
  for (const icon of lm.icons) assert.ok(fs.existsSync(resolveStaticRoute(icon.src)), `Missing learn manifest icon: ${icon.src}`);
  assert.ok(vercel.rewrites.some((r) => r.source === "/images/:path*" && r.destination === "/public/images/:path*"));
  assert.ok(vercel.headers.some((h) => h.source === "/admin.html" && h.headers.some((x) => x.key === "X-Robots-Tag")));
  assert.ok(vercel.headers.some((h) => h.source === "/sw.js" && h.headers.some((x) => x.key === "Service-Worker-Allowed")));

  for (const fn of ["admin", "auth", "content", "learn", "message", "request", "study", "track", "upload", "visit"]) {
    const entryPath = path.join(ROOT, "api", fn + ".js");
    const targetPath = path.join(ROOT, "backend/api", fn + ".js");
    assert.ok(fs.existsSync(entryPath), `Missing root Vercel entrypoint: api/${fn}.js`);
    assert.equal(require(entryPath), require(targetPath));
  }

  const seedSql = fs.readFileSync(path.join(ROOT, "database/seeds/initial_content.sql"), "utf8");
  for (const tbl of ["skills", "education", "courses", "projects"]) {
    assert.ok(seedSql.includes(`where not exists (select 1 from public.${tbl})`), `Missing idempotent guard for ${tbl}`);
  }
  assert.ok(seedSql.includes("::text[]"), "Missing explicit ::text[] cast in initial_content.sql");
});

test("loadPortfolioContent falls back to contentCopy and then DEFAULT_CONTENT when API fails or returns empty profile", async () => {
  const prev = { window: globalThis.window, fetch: globalThis.fetch, localStorage: globalThis.localStorage, document: globalThis.document };
  const store = new Map();
  globalThis.window = globalThis;
  globalThis.document = { getElementById: () => null };
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  };

  try {
    // Case 1: /api/content returns 200 with empty profile and no cache -> DEFAULT_CONTENT
    globalThis.fetch = async () => ({ ok: true, json: async () => ({ profile: null, skills: [] }) });
    const state1 = { profile: null, skills: [], education: [], courses: [], projects: [], caseStudies: [], gallery: [] };
    assert.equal(await loadPortfolioContent(state1), true);
    assert.equal(state1.profile.name, "Kalam Kumar Chaudhary");
    assert.equal(state1.profile.photo_url, "images/kalam.jpg");
    assert.ok(state1.skills.length >= 7);
    assert.ok(state1.projects.length >= 4);

    // Case 2: /api/content fails and localStorage contentCopy has profile -> uses contentCopy
    store.set("contentCopy", JSON.stringify({ profile: { name: "Cached Kalam" }, skills: [{ name: "CSS3", level: 80 }] }));
    globalThis.fetch = async () => ({ ok: false, status: 500, json: async () => ({}) });
    const state2 = { profile: null, skills: [], education: [], courses: [], projects: [], caseStudies: [], gallery: [] };
    assert.equal(await loadPortfolioContent(state2), true);
    assert.equal(state2.profile.name, "Cached Kalam");
    assert.equal(state2.skills.length, 1);
    await new Promise((r) => setTimeout(r, 650));
  } finally {
    globalThis.window = prev.window;
    globalThis.fetch = prev.fetch;
    globalThis.localStorage = prev.localStorage;
    globalThis.document = prev.document;
  }
});

