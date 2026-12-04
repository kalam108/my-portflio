// =========================================
// Backend Unit, Security & API Integration Tests
// =========================================

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { EventEmitter } = require("node:events");

const ROOT = path.resolve(__dirname, "..");

const {
  ADMIN_TABLES,
  checkSpam,
  cleanAdminFields,
  sniffFileBytes,
  uuid,
  validateMessageInput,
  validateRequestInput,
  validateTrackEvents
} = require("../backend/middleware/validation");
const { detectDevice, detectSource } = require("../backend/services/analytics.service");

function makeReq({ method = "GET", url = "/", headers = {}, body = undefined } = {}) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = headers;
  req.socket = { remoteAddress: "203.0.113.10" };
  if (body !== undefined) {
    req.body = body;
  }
  return req;
}

function makeRes() {
  const headers = {};
  let body = "";
  return {
    statusCode: 200,
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    getHeader(k) {
      return headers[k.toLowerCase()];
    },
    end(chunk = "") {
      body += chunk;
    },
    json() {
      return body ? JSON.parse(body) : null;
    },
    headers
  };
}

test("Validation rejects spam honeypot and too-fast submissions", () => {
  assert.throws(() => checkSpam({ website_url: "https://spam.example" }), /could not be sent/);
  assert.throws(() => checkSpam({ started_at: Date.now() - 500 }), /too fast/);
  assert.doesNotThrow(() => checkSpam({ started_at: Date.now() - 5000 }));
});

test("Message & request validators enforce required fields and bounds", () => {
  assert.throws(
    () => validateMessageInput({ name: "A", email: "bad", subject: "", message: "short", started_at: Date.now() - 5000 }),
    /name/
  );
  const validMsg = validateMessageInput({
    name: "Aarav",
    email: "aarav@example.com",
    subject: "Website Inquiry",
    message: "Hello Kalam, I need a website for my store.",
    started_at: Date.now() - 5000
  });
  assert.equal(validMsg.name, "Aarav");

  assert.throws(
    () =>
      validateRequestInput({
        name: "K",
        phone: "123",
        website_type: "",
        details: "short",
        started_at: Date.now() - 5000
      }),
    /name/
  );
  const validReq = validateRequestInput({
    name: "Sita",
    phone: "+977 9812345678",
    email: "sita@example.com",
    website_type: "E-commerce",
    features: ["WhatsApp button"],
    details: "I want an online hardware catalog for my shop.",
    started_at: Date.now() - 5000
  });
  assert.equal(validReq.website_type, "E-commerce");
  assert.deepEqual(validReq.features, ["WhatsApp button"]);
});

test("Admin field cleaning validates URLs, relative local images, slugs, and UUIDs", () => {
  assert.throws(() => cleanAdminFields(ADMIN_TABLES.profile, { github_url: "javascript:alert(1)" }, false), /https:\/\//);
  const profileClean = cleanAdminFields(
    ADMIN_TABLES.profile,
    { photo_url: "images/kalam.jpg", github_url: "https://github.com/kalam108" },
    false
  );
  assert.equal(profileClean.photo_url, "images/kalam.jpg");

  assert.throws(() => cleanAdminFields(ADMIN_TABLES.case_studies, { slug: "INVALID SLUG!" }, false), /Slug/);
  assert.throws(() => uuid("not-a-uuid"), /Bad id/);
  assert.equal(uuid("550e8400-e29b-41d4-a716-446655440000"), "550e8400-e29b-41d4-a716-446655440000");
});

test("File signature sniffing detects real images/PDF and rejects spoofed bytes", () => {
  assert.equal(sniffFileBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), "jpeg");
  assert.equal(sniffFileBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "png");
  assert.equal(sniffFileBytes(Buffer.from("RIFF1234WEBP")), "webp");
  assert.equal(sniffFileBytes(Buffer.from("%PDF-1.7")), "pdf");
  assert.equal(sniffFileBytes(Buffer.from("<script>alert(1)</script>")), "");
});

test("Analytics helpers detect device, referrer source, and valid track events", () => {
  assert.equal(detectDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"), "phone");
  assert.equal(detectDevice("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)"), "tablet");
  assert.equal(detectDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64)"), "computer");

  assert.equal(detectSource("", "app", "kalam.dev"), "Installed app");
  assert.equal(detectSource("", "linkedin", "kalam.dev"), "LinkedIn");
  assert.equal(detectSource("", "fb", "kalam.dev"), "Facebook");
  assert.equal(detectSource("", "instagram", "kalam.dev"), "Instagram");
  assert.equal(detectSource("", "whatsapp", "kalam.dev"), "WhatsApp");
  assert.equal(detectSource("", "youtube", "kalam.dev"), "YouTube");
  assert.equal(detectSource("", "github", "kalam.dev"), "GitHub");
  assert.equal(detectSource("", "newsletter", "kalam.dev"), "Newsletter");
  assert.equal(detectSource("https://www.google.com/search?q=kalam", "", "kalam.dev"), "Google");
  assert.equal(detectSource("https://kalam.dev/#projects", "", "kalam.dev"), "Direct");

  const ev = validateTrackEvents(
    [
      { k: "section", n: "Projects" },
      { k: "click", n: "<script>bad</script>" },
      { k: "invalid", n: "Hero" }
    ],
    "visit-12345678"
  );
  assert.equal(ev.length, 1);
  assert.deepEqual(ev[0], { visit_id: "visit-12345678", kind: "section", name: "Projects" });
});

test("Security scan: frontend contains zero service_role or backend secrets", () => {
  const frontendDir = path.join(ROOT, "frontend");
  const forbidden = ["PORTFOLIO_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "service_role", "sb_secret_", "TELEGRAM_BOT_TOKEN", "RATE_LIMIT_SALT"];

  function scan(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) scan(full);
      else if (/\.(html|js|css|json)$/i.test(entry.name)) {
        const text = fs.readFileSync(full, "utf8");
        for (const token of forbidden) {
          assert.equal(text.includes(token), false, `Forbidden secret token ${token} found in ${full}`);
        }
      }
    }
  }
  scan(frontendRoot());
  function frontendRoot() {
    return frontendDir;
  }
});

test("API handlers enforce auth/RBAC, rate-limits, and filter unpublished case study slugs", async () => {
  process.env.PORTFOLIO_SUPABASE_URL = "https://mock.supabase.co";
  process.env.PORTFOLIO_SUPABASE_ANON_KEY = "anon-key";
  process.env.PORTFOLIO_SERVICE_ROLE_KEY = "service-role-key";
  process.env.RATE_LIMIT_SALT = "test-salt";

  const origFetch = global.fetch;
  try {
    // 1. /api/content strips unpublished case_study_slug
    global.fetch = async (url) => {
      const u = String(url);
      if (u.includes("/rest/v1/profile")) return new Response(JSON.stringify([{ name: "Kalam" }]), { status: 200 });
      if (u.includes("/rest/v1/projects")) {
        return new Response(
          JSON.stringify([
            { title: "NanoTech", case_study_slug: "nanotech" },
            { title: "Draft", case_study_slug: "unpublished-slug" }
          ]),
          { status: 200 }
        );
      }
      if (u.includes("/rest/v1/case_studies")) return new Response(JSON.stringify([{ slug: "nanotech" }]), { status: 200 });
      return new Response(JSON.stringify([]), { status: 200 });
    };

    const contentHandler = require("../backend/api/content");
    const cReq = makeReq({ method: "GET" });
    const cRes = makeRes();
    await contentHandler(cReq, cRes);
    assert.equal(cRes.statusCode, 200);
    assert.equal(cRes.json().projects[0].case_study_slug, "nanotech");
    assert.equal(cRes.json().projects[1].case_study_slug, "");

    // 2. /api/admin rejects unauthenticated (401) and non-superadmin (403)
    const adminHandler = require("../backend/api/admin");
    const aUnauth = makeRes();
    await adminHandler(makeReq({ method: "GET", url: "/api/admin?table=skills" }), aUnauth);
    assert.equal(aUnauth.statusCode, 401);

    global.fetch = async (url) => {
      const u = String(url);
      if (u.includes("/auth/v1/user")) return new Response(JSON.stringify({ id: "u1", email: "user@example.com" }), { status: 200 });
      if (u.includes("/rest/v1/admins")) return new Response(JSON.stringify([]), { status: 200 });
      return new Response(JSON.stringify([]), { status: 200 });
    };
    const aForbidden = makeRes();
    await adminHandler(
      makeReq({ method: "GET", url: "/api/admin?table=skills", headers: { authorization: "Bearer tok" } }),
      aForbidden
    );
    assert.equal(aForbidden.statusCode, 403);

    // 3. /api/message enforces rate limit (429) when >= 5 recent messages exist
    const msgHandler = require("../backend/api/message");
    global.fetch = async (url) => {
      if (String(url).includes("/rest/v1/messages?select=id")) {
        return new Response(JSON.stringify([1, 2, 3, 4, 5].map((id) => ({ id }))), { status: 200 });
      }
      return new Response(null, { status: 201 });
    };
    const mRes = makeRes();
    await msgHandler(
      makeReq({
        method: "POST",
        body: {
          name: "Visitor",
          email: "v@example.com",
          subject: "Hi",
          message: "Testing rate limit handling here.",
          started_at: Date.now() - 5000
        }
      }),
      mRes
    );
    assert.equal(mRes.statusCode, 429);

    // 4. /api/upload deletes spoofed file on magic-byte mismatch
    let deletedCalled = false;
    const uploadHandler = require("../backend/api/upload");
    global.fetch = async (url, opts) => {
      const u = String(url);
      if (u.includes("/auth/v1/user")) return new Response(JSON.stringify({ id: "u1" }), { status: 200 });
      if (u.includes("/rest/v1/admins")) return new Response(JSON.stringify([{ role: "superadmin" }]), { status: 200 });
      if (u.includes("/storage/v1/object/portfolio-images/") && (!opts || opts.method !== "DELETE")) {
        return new Response(Buffer.from("not-a-real-png"), { status: 200 });
      }
      if (opts && opts.method === "DELETE") {
        deletedCalled = true;
        return new Response(null, { status: 200 });
      }
      return new Response(null, { status: 404 });
    };
    const upRes = makeRes();
    await uploadHandler(
      makeReq({
        method: "POST",
        url: "/api/upload?action=verify",
        headers: { authorization: "Bearer tok" },
        body: { bucket: "portfolio-images", path: "2026/12/550e8400-e29b-41d4-a716-446655440000.png" }
      }),
      upRes
    );
    assert.equal(upRes.statusCode, 400);
    assert.equal(deletedCalled, true);

    // 5. Fallback to SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY / SUPABASE_SECRET_KEY when PORTFOLIO_* is unset
    const { env, supabaseUrl } = require("../backend/config/supabase");
    delete process.env.PORTFOLIO_SUPABASE_URL;
    delete process.env.PORTFOLIO_SUPABASE_ANON_KEY;
    delete process.env.PORTFOLIO_SERVICE_ROLE_KEY;
    process.env.SUPABASE_URL = "https://alias.supabase.co/";
    process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
    process.env.SUPABASE_SECRET_KEY = "sb_secret_test";
    assert.equal(supabaseUrl(), "https://alias.supabase.co");
    assert.equal(env("PORTFOLIO_SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY"), "sb_publishable_test");
    assert.equal(env("PORTFOLIO_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY"), "sb_secret_test");

    // 6. New sb_ keys are not JWTs: only the apikey header, never Authorization: Bearer
    const { serverKeyHeaders } = require("../backend/config/supabase");
    assert.deepEqual(serverKeyHeaders("sb_secret_test"), { apikey: "sb_secret_test" });
    assert.deepEqual(serverKeyHeaders("eyJold.jwt.key"), { apikey: "eyJold.jwt.key", Authorization: "Bearer eyJold.jwt.key" });
  } finally {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_PUBLISHABLE_KEY;
    delete process.env.SUPABASE_SECRET_KEY;
    global.fetch = origFetch;
  }
});

