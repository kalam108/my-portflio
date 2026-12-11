// =========================================
// Local Dev Server (mirrors vercel.json routing)
// =========================================
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp"
};

function loadEnvFile() {
  const envPath = path.join(ROOT, ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

export function resolveStaticRoute(pathname) {
  if (pathname === "/") return path.join(ROOT, "frontend/pages/index.html");
  if (/^\/(index|projects|hire|case-study|case-study-nanotech|admin|learn|legal)\.html$/.test(pathname)) {
    return path.join(ROOT, "frontend/pages", pathname.slice(1));
  }
  if (/^\/(manifest\.json|learn-manifest\.json|robots\.txt|offline\.html)$/.test(pathname)) {
    return path.join(ROOT, "frontend/public", pathname.slice(1));
  }
  if (pathname === "/sw.js") return path.join(ROOT, "frontend/sw.js");
  if (pathname.startsWith("/images/")) return path.join(ROOT, "frontend/public/images", pathname.slice("/images/".length));
  if (pathname.startsWith("/icons/")) return path.join(ROOT, "frontend/public/icons", pathname.slice("/icons/".length));
  if (pathname.startsWith("/css/")) return path.join(ROOT, "frontend/css", pathname.slice("/css/".length));
  if (pathname.startsWith("/js/")) return path.join(ROOT, "frontend/js", pathname.slice("/js/".length));
  return null;
}

export function createAppServer({ mockHandlers = null } = {}) {
  loadEnvFile();

  return http.createServer(async (req, res) => {
    const u = new URL(req.url || "/", "http://127.0.0.1");
    const pathname = decodeURIComponent(u.pathname);

    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");

    const apiMatch = pathname.match(/^\/api\/(auth|admin|content|message|request|upload|visit|track|study|learn)$/);
    if (apiMatch) {
      const fnName = apiMatch[1];
      if (mockHandlers && mockHandlers[fnName]) {
        return mockHandlers[fnName](req, res);
      }
      const modPath = path.join(ROOT, "api", fnName + ".js");
      req.query = Object.fromEntries(u.searchParams.entries());
      const handler = require(modPath);
      return handler(req, res);
    }

    if (pathname === "/images/kalam.png") {
      res.statusCode = 308;
      res.setHeader("Location", "/images/kalam.jpg");
      res.end();
      return;
    }

    const filePath = resolveStaticRoute(pathname);
    const frontendRoot = path.join(ROOT, "frontend");
    if (!filePath || !path.resolve(filePath).startsWith(frontendRoot) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("Not found");
      return;
    }

    if (pathname === "/admin.html") {
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      res.setHeader("Cache-Control", "no-store");
    } else if (pathname === "/learn.html") {
      res.setHeader("Cache-Control", "no-store");
    } else if (pathname === "/sw.js") {
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Service-Worker-Allowed", "/");
    }

    const ext = path.extname(filePath).toLowerCase();
    res.statusCode = 200;
    res.setHeader("Content-Type", MIME[ext] || "application/octet-stream");
    fs.createReadStream(filePath).pipe(res);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 2002);
  const server = createAppServer();
  server.listen(port, "127.0.0.1", () => {
    console.log(`Kalam Portfolio local server running at http://127.0.0.1:${port}`);
  });
}

