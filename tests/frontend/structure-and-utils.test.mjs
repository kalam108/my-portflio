// =========================================
// Frontend Utility, Manifest, SW & Path Integrity Tests
// =========================================

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildYoutubeEmbedUrl,
  escapeHtml,
  safeAdminLink,
  sanitizeUrl
} from "../../frontend/js/components/utils.js";
import { loadPortfolioContent } from "../../frontend/js/api.js";
import { resolveStaticRoute } from "./dev-server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");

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
  assert.ok(swText.includes('CACHE_VERSION = "v17"'), "Expected CACHE_VERSION to be v17 in sw.js");
  const appShellMatch = swText.match(/APP_SHELL\s*=\s*\[([\s\S]*?)\]/);
  assert.ok(appShellMatch, "APP_SHELL array missing in sw.js");
  const routes = [...appShellMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(routes.includes("/js/default-content.js"), "Missing /js/default-content.js in sw.js APP_SHELL");
  for (const route of routes) {
    const file = resolveStaticRoute(route);
    assert.ok(file && fs.existsSync(file), `Missing sw.js cached asset: ${route}`);
  }

  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
  assert.equal(vercel.builds.length, 2);
  assert.ok(vercel.routes.some((r) => r.dest === "/backend/api/$1.js"));
  assert.ok(vercel.routes.some((r) => r.dest === "/frontend/sw.js"));
  const pngIdx = vercel.routes.findIndex((r) => r.src === "/images/kalam\\.png" && r.status === 308);
  const imgIdx = vercel.routes.findIndex((r) => r.src === "/images/(.*)");
  assert.ok(pngIdx >= 0 && imgIdx > pngIdx, "308 /images/kalam.png redirect must appear before /images/(.*)");
  assert.equal(vercel.routes[pngIdx].headers.Location, "/images/kalam.jpg");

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

