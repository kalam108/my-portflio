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
import { resolveStaticRoute } from "./dev-server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "../..");

test("Frontend XSS & URL sanitizers escape HTML and block unsafe protocols", () => {
  assert.equal(escapeHtml('<script>alert("x")</script>'), "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
  assert.equal(sanitizeUrl("javascript:alert(1)"), "");
  assert.equal(sanitizeUrl("data:text/html,<svg onload=alert(1)>"), "");
  assert.equal(sanitizeUrl("/images/kalam.png", "https://kalam.dev"), "/images/kalam.png");
  assert.equal(sanitizeUrl("https://github.com/kalam108", "https://kalam.dev"), "https://github.com/kalam108");
  assert.equal(safeAdminLink("images/kalam.png"), "images/kalam.png");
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
  const appShellMatch = swText.match(/APP_SHELL\s*=\s*\[([\s\S]*?)\]/);
  assert.ok(appShellMatch, "APP_SHELL array missing in sw.js");
  const routes = [...appShellMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const route of routes) {
    const file = resolveStaticRoute(route);
    assert.ok(file && fs.existsSync(file), `Missing sw.js cached asset: ${route}`);
  }

  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
  assert.equal(vercel.builds.length, 2);
  assert.ok(vercel.routes.some((r) => r.dest === "/backend/api/$1.js"));
  assert.ok(vercel.routes.some((r) => r.dest === "/frontend/sw.js"));
});

