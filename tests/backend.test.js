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


test("Study notes: code format, one semester only, one device only, wrong-code limit, admin-only approve", async () => {
  process.env.PORTFOLIO_SUPABASE_URL = "https://mock.supabase.co";
  process.env.PORTFOLIO_SERVICE_ROLE_KEY = "service-role-key";
  process.env.RATE_LIMIT_SALT = "test-salt";
  const study = require("../backend/services/study.service");
  const { validateStudyRequest } = require("../backend/middleware/validation");

  // codes: KLM-XXXX-XXXX, no confusing letters, typed loosely is fine
  const code = study.makeCode();
  assert.match(code, /^KLM-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
  assert.equal(study.normalizeCode(" klm " + code.slice(4).toLowerCase()), code);
  assert.equal(study.normalizeCode("KLM-0000-1111"), "");
  assert.equal(study.normalizeCode("hello"), "");
  assert.notEqual(study.hashCode(code), code);

  // request form
  assert.throws(() => validateStudyRequest({ name: "Ram", contact: "x", semester: 1, started_at: Date.now() - 5000 }), /WhatsApp number or email/);
  assert.throws(() => validateStudyRequest({ name: "Ram", contact: "9800000000", semester: 9, started_at: Date.now() - 5000 }), /semester/);
  assert.equal(validateStudyRequest({ name: "Ram", contact: "9800000000", semester: "3", started_at: Date.now() - 5000 }).semester, 3);

  // a tiny fake Supabase that remembers one approved code for Semester 3
  const access = { id: "11111111-1111-4111-8111-111111111111", name: "Ram", semester: 3, status: "approved", code_hash: study.hashCode(code), expires_at: null, use_count: 0, device_hash: "" };
  const files = {
    "33333333-3333-4333-8333-333333333333": { semester: 3, file_path: "2026/12/33333333-3333-4333-8333-333333333333.pdf", published: true },
    "55555555-5555-4555-8555-555555555555": { semester: 5, file_path: "2026/12/55555555-5555-4555-8555-555555555555.pdf", published: true }
  };
  const attempts = [];
  let catalogUrl = "";
  let notesOn = false;
  const origFetch = global.fetch;
  global.fetch = async (url, opts = {}) => {
    const u = decodeURIComponent(String(url));
    const m = opts.method || "GET";
    const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
    if (u.includes("/rest/v1/study_attempts")) {
      if (m === "POST") { attempts.push(1); return new Response(null, { status: 201 }); }
      return json(attempts.map((_, i) => ({ id: i })));
    }
    if (u.includes("/rest/v1/study_access")) {
      if (m === "GET") return json(u.includes("code_hash=eq." + access.code_hash) ? [access] : []);
      const body = JSON.parse(opts.body);
      if (u.includes("device_hash=eq.")) {
        if (access.device_hash) return json([]);
        Object.assign(access, body);
        return json([access]);
      }
      Object.assign(access, body);
      return json([access]);
    }
    if (u.includes("/rest/v1/study_files")) {
      if (u.includes("id=eq.")) {
        const id = u.match(/id=eq\.([0-9a-f-]{36})/)[1];
        return json(files[id] ? [files[id]] : []);
      }
      catalogUrl = u;
      return json([{ id: "f1", semester: 3, kind: "notes", title: "Unit 1", subject_id: null, exam_year: "", file_type: "pdf" }]);
    }
    if (u.includes("/rest/v1/study_subjects")) return json([{ id: "s1", semester: 3, name: "DSA" }]);
    if (u.includes("/rest/v1/study_settings")) return json([{ enabled: notesOn }]);
    if (u.includes("/storage/v1/object/sign/study-notes/")) return json({ signedURL: "/object/sign/study-notes/x.pdf?token=t" });
    return json([]);
  };
  try {
    const ip = "ip-test";
    const phoneA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const phoneB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

    // switched off in Admin → nothing listed, codes do not open anything
    assert.deepEqual(await study.getCatalog(), { enabled: false, semesters: [] });
    await assert.rejects(study.unlock(code, phoneA, ip), /closed right now/);
    notesOn = true;

    // the website list never contains file paths
    const cat = await study.getCatalog();
    assert.equal(cat.semesters.length, 8);
    assert.ok(!catalogUrl.includes("file_path"));
    assert.equal(cat.semesters[2].files[0].file_path, undefined);

    // first device unlocks Semester 3 and keeps the code
    const opened = await study.unlock(code, phoneA, ip);
    assert.equal(opened.semester, 3);
    assert.ok(access.device_hash);

    // a Semester 3 file opens (5-minute signed link), a Semester 5 file does not
    const link = await study.fileLink(code, "33333333-3333-4333-8333-333333333333", phoneA, ip);
    assert.match(link.url, /^https:\/\/mock\.supabase\.co\/storage\/v1\/object\/sign\/study-notes\//);
    await assert.rejects(study.fileLink(code, "55555555-5555-4555-8555-555555555555", phoneA, ip), /only Semester 3/);

    // the same code on another phone is refused
    await assert.rejects(study.unlock(code, phoneB, ip), /another phone or computer/);

    // admin resets the device → the new phone can take it
    await study.resetDevice(access.id);
    assert.equal((await study.unlock(code, phoneB, ip)).semester, 3);
    await assert.rejects(study.unlock(code, phoneA, ip), /another phone or computer/);

    // revoked code stops working at once
    await study.revoke(access.id);
    await assert.rejects(study.unlock(code, phoneB, ip), /not right|turned off/);

    // 10 wrong codes → wait 30 minutes
    while (attempts.length < 10) attempts.push(1);
    await assert.rejects(study.unlock("KLM-2222-3333", phoneA, ip), /Too many wrong codes/);

    // approve / reset / admin file links need a superadmin login
    const studyHandler = require("../backend/api/study");
    for (const action of ["approve", "reset-device", "revoke", "admin-file"]) {
      const r = makeRes();
      await studyHandler(makeReq({ method: "POST", url: "/api/study?action=" + action, body: { id: access.id, days: 30 } }), r);
      assert.equal(r.statusCode, 401, action);
    }
  } finally {
    global.fetch = origFetch;
  }
});

test("Admin login needs password AND the 6-digit email code; Google sign-in goes through Supabase", async () => {
  process.env.PORTFOLIO_SUPABASE_URL = "https://mock.supabase.co";
  process.env.PORTFOLIO_SUPABASE_ANON_KEY = "anon-key";
  process.env.PORTFOLIO_SERVICE_ROLE_KEY = "service-role-key";
  const auth = require("../backend/services/auth.service");
  const authHandler = require("../backend/api/auth");
  const calls = [];
  const origFetch = global.fetch;
  global.fetch = async (url, opts = {}) => {
    const u = String(url);
    calls.push(u);
    const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
    if (u.includes("/auth/v1/token?grant_type=password")) {
      const b = JSON.parse(opts.body);
      return b.password === "right-pass" ? json({ access_token: "pw-token", refresh_token: "r", expires_in: 3600, user: { email: b.email } }) : json({ error_description: "Invalid login credentials" }, 400);
    }
    if (u.includes("/auth/v1/user")) return json({ id: "u1", email: "kalam@example.com" });
    if (u.includes("/rest/v1/admins")) return json([{ role: "superadmin" }]);
    if (u.includes("/auth/v1/logout")) return new Response(null, { status: 204 });
    if (u.includes("/auth/v1/otp")) return json({});
    if (u.includes("/auth/v1/verify")) {
      const b = JSON.parse(opts.body);
      return b.token === "123456" ? json({ access_token: "real-token", refresh_token: "real-r", expires_in: 3600, user: { email: b.email } }) : json({ msg: "Token has expired or is invalid" }, 403);
    }
    return json([]);
  };
  try {
    // wrong password → no code is sent
    await assert.rejects(auth.login("kalam@example.com", "wrong", { headers: {} }), /Wrong email or password/);
    assert.ok(!calls.some((c) => c.includes("/auth/v1/otp")));

    // right password → NO session yet, only a ticket; the code is emailed
    const step1 = await auth.login("Kalam@Example.com", "right-pass", { headers: {} });
    assert.equal(step1.step, "code");
    assert.equal(step1.access_token, undefined);
    assert.ok(step1.ticket);
    assert.equal(step1.sentTo, "ka•am@example.com");
    assert.ok(calls.some((c) => c.includes("/auth/v1/otp")));
    assert.ok(calls.some((c) => c.includes("/auth/v1/logout?scope=local")), "password session is closed");

    // wrong code / changed ticket → refused
    await assert.rejects(auth.verifyCode(step1.ticket, "999999", { headers: {} }), /wrong or too old/);
    const [payload, sig] = step1.ticket.split(".");
    const forged = Buffer.from(JSON.stringify({ e: "someone@else.com", x: Date.now() + 60000, n: "x" })).toString("base64url") + "." + sig;
    await assert.rejects(auth.verifyCode(forged, "123456", { headers: {} }), /log in again/);
    await assert.rejects(auth.verifyCode(payload + ".bad", "123456", { headers: {} }), /log in again/);

    // right code → the real session
    const session = await auth.verifyCode(step1.ticket, "123 456", { headers: {} });
    assert.equal(session.access_token, "real-token");

    // GET /api/auth?action=google → redirect to Supabase's Google sign-in, back to /admin.html
    const res = makeRes();
    await authHandler(makeReq({ method: "GET", url: "/api/auth?action=google", headers: { host: "kalam.com.np" } }), res);
    assert.equal(res.statusCode, 302);
    assert.equal(
      res.getHeader("Location"),
      "https://mock.supabase.co/auth/v1/authorize?provider=google&redirect_to=" + encodeURIComponent("https://kalam.com.np/admin.html")
    );
  } finally {
    global.fetch = origFetch;
  }
});

test("Forgot password: code from email is required, new password must follow the rules", async () => {
  process.env.PORTFOLIO_SUPABASE_URL = "https://mock.supabase.co";
  process.env.PORTFOLIO_SUPABASE_ANON_KEY = "anon-key";
  process.env.PORTFOLIO_SERVICE_ROLE_KEY = "service-role-key";
  const auth = require("../backend/services/auth.service");
  let savedPassword = "";
  const origFetch = global.fetch;
  global.fetch = async (url, opts = {}) => {
    const u = String(url);
    const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
    if (u.includes("/auth/v1/otp")) return json({});
    if (u.includes("/auth/v1/verify")) {
      const b = JSON.parse(opts.body);
      return b.token === "246810" ? json({ access_token: "reset-token", refresh_token: "r", expires_in: 3600, user: { email: b.email } }) : json({ msg: "Token has expired or is invalid" }, 403);
    }
    if (u.includes("/auth/v1/user") && opts.method === "PUT") {
      savedPassword = JSON.parse(opts.body).password;
      return json({ id: "u1" });
    }
    if (u.includes("/auth/v1/user")) return json({ id: "u1", email: "kalam@example.com" });
    if (u.includes("/rest/v1/admins")) return json([{ role: "superadmin" }]);
    return json([]);
  };
  try {
    // same answer for any email (nobody can test which emails are admins)
    const start = await auth.forgotStart("Kalam@Example.com");
    assert.equal(start.step, "reset");
    assert.ok(start.ticket);

    // rules for the new password
    assert.throws(() => auth.checkNewPassword("short"), /8 or more/);
    assert.throws(() => auth.checkNewPassword("alllowercase1!"), /capital/);
    assert.throws(() => auth.checkNewPassword("NoNumber!!"), /number/);
    assert.throws(() => auth.checkNewPassword("NoSymbol123"), /symbol/);
    assert.equal(auth.checkNewPassword("Kalam@2026"), "Kalam@2026");

    // no code / wrong code → the New password page never opens, password NOT changed
    await assert.rejects(auth.forgotVerify(start.ticket, "", { headers: {} }), /6-digit code/);
    await assert.rejects(auth.forgotVerify(start.ticket, "111111", { headers: {} }), /wrong or too old/);
    assert.equal(savedPassword, "");

    // a login ticket cannot be used to reset, and a reset ticket cannot be used to log in
    await assert.rejects(auth.verifyCode(start.ticket, "246810", { headers: {} }), /log in again/);

    // without a verified code the password cannot be set (old ticket, made-up ticket)
    await assert.rejects(auth.resetPassword(start.ticket, "Kalam@2026"), /Forgot password/);
    await assert.rejects(auth.resetPassword("np.AAAA", "Kalam@2026"), /Forgot password/);
    assert.equal(savedPassword, "");

    // right code → New password page (no session yet); the ticket does not show the token
    const step2 = await auth.forgotVerify(start.ticket, "246810", { headers: {} });
    assert.equal(step2.step, "newpw");
    assert.equal(step2.access_token, undefined);
    assert.ok(!step2.ticket.includes("reset-token"));

    // weak password → refused; good password → saved and logged in
    await assert.rejects(auth.resetPassword(step2.ticket, "weak"), /8 or more/);
    assert.equal(savedPassword, "");
    const session = await auth.resetPassword(step2.ticket, "Kalam@2026");
    assert.equal(savedPassword, "Kalam@2026");
    assert.equal(session.access_token, "reset-token");
  } finally {
    global.fetch = origFetch;
  }
});

test("Student Portal: YouTube parser, lesson access, student blocked on admin, device limit & logout-devices, enroll rules, migration 008 idempotency", async () => {
  process.env.PORTFOLIO_SUPABASE_URL = "https://mock.supabase.co";
  process.env.PORTFOLIO_SUPABASE_ANON_KEY = "anon-key";
  process.env.PORTFOLIO_SERVICE_ROLE_KEY = "service-role-key";
  process.env.RATE_LIMIT_SALT = "test-salt";

  const fs = require("fs");
  const path = require("path");
  const learn = require("../backend/services/learn.service");
  const learnHandler = require("../backend/api/learn");
  const adminHandler = require("../backend/api/admin");

  // 1. YouTube link parser (4 link styles → same 11-char ID; bad links → error)
  assert.equal(learn.parseYoutubeId("https://youtu.be/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(learn.parseYoutubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30"), "dQw4w9WgXcQ");
  assert.equal(learn.parseYoutubeId("https://www.youtube.com/embed/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.equal(learn.parseYoutubeId("https://www.youtube.com/shorts/dQw4w9WgXcQ"), "dQw4w9WgXcQ");
  assert.throws(() => learn.parseYoutubeId("https://evil.example/watch?v=dQw4w9WgXcQ"), /YouTube/);
  assert.throws(() => learn.parseYoutubeId("not-a-url"), /YouTube/);

  // 2. Migration 008 idempotency checks (safe to run twice without error)
  const sql008 = fs.readFileSync(path.join(__dirname, "../database/migrations/008_student_portal.sql"), "utf8");
  for (const tbl of [
    "students", "learn_courses", "course_chapters", "course_lessons",
    "enrollments", "lesson_progress", "student_devices", "learn_settings", "student_notifications", "portal_attempts"
  ]) {
    assert.ok(sql008.includes(`create table if not exists public.${tbl}`), `Missing if not exists for ${tbl}`);
    assert.ok(sql008.includes(`alter table public.${tbl} enable row level security`), `Missing RLS for ${tbl}`);
  }
  assert.ok(sql008.includes("on conflict (id) do update"), "Buckets upsert must be idempotent");
  assert.ok(!sql008.includes("create table if not exists public.courses "), "Must use learn_courses to avoid colliding with 001 public.courses");

  // Mock Supabase for student auth, devices, enrollments, and lessons
  const studentId = "22222222-2222-4222-8222-222222222222";
  const freeCourseId = "aaaaaaaa-0000-4000-8000-000000000001";
  const paidCourseId = "aaaaaaaa-0000-4000-8000-000000000002";
  const previewLessonId = "bbbbbbbb-0000-4000-8000-000000000001";
  const paidLessonId = "bbbbbbbb-0000-4000-8000-000000000002";
  const otherLessonId = "bbbbbbbb-0000-4000-8000-000000000003";

  const courses = {
    [freeCourseId]: { id: freeCourseId, slug: "free-c", title: "Free Course", price: 0, access_days: 180, published: true },
    [paidCourseId]: { id: paidCourseId, slug: "paid-c", title: "Paid Course", price: 999, access_days: 180, published: true }
  };
  const lessons = {
    [previewLessonId]: { id: previewLessonId, course_id: paidCourseId, chapter_id: null, title: "Intro", kind: "video", youtube_id: "dQw4w9WgXcQ", file_path: "", duration_sec: 120, free_preview: true },
    [paidLessonId]: { id: paidLessonId, course_id: paidCourseId, chapter_id: null, title: "Full Lesson", kind: "video", youtube_id: "ERCMXc8x7mc", file_path: "", duration_sec: 600, free_preview: false },
    // someone else's public YouTube video inside the paid course
    [otherLessonId]: { id: otherLessonId, course_id: paidCourseId, chapter_id: null, title: "Python part 1", kind: "video", youtube_id: "kqtD5dpn9C8", file_path: "", duration_sec: 900, free_preview: false, source: "other", channel_name: "Some Channel", channel_url: "https://www.youtube.com/@somechannel" }
  };

  let enrollments = [];
  let devices = [];
  const dev1 = "device-one-1111111111111111";
  const dev2 = "device-two-2222222222222222";
  const dev3 = "device-three-33333333333333";

  const origFetch = global.fetch;
  global.fetch = async (url, opts = {}) => {
    const u = decodeURIComponent(String(url));
    const m = opts.method || "GET";
    const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s });

    if (u.includes("/auth/v1/token?grant_type=password")) {
      return json({ access_token: "student-jwt", refresh_token: "st-ref", expires_in: 3600, user: { id: studentId, email: "ram@example.com", user_metadata: { full_name: "Ram Tharu" } } });
    }
    if (u.includes("/auth/v1/user")) {
      const auth = opts.headers && (opts.headers.Authorization || opts.headers.authorization);
      if (auth === "Bearer student-jwt") return json({ id: studentId, email: "ram@example.com" });
      return json({ error: "unauthorized" }, 401);
    }
    if (u.includes("/rest/v1/admins")) return json([]); // NOT an admin!
    if (u.includes("/rest/v1/learn_settings")) return json([{ enabled: true, max_devices: 2, payment_qr_url: "", payment_note: "Pay" }]);
    if (u.includes("/rest/v1/students")) {
      if (m === "GET") return json([{ id: studentId, email: "ram@example.com", full_name: "Ram Tharu", phone: "", college: "", student_code: "ST-7K2M", blocked: false }]);
      return json([{ id: studentId }]);
    }
    if (u.includes("/rest/v1/student_devices")) {
      if (m === "DELETE") {
        devices = [];
        return json([]);
      }
      if (m === "POST") {
        const b = JSON.parse(opts.body);
        const row = { id: "dev-" + (devices.length + 1), ...b };
        devices.push(row);
        return json([row], 201);
      }
      if (u.includes("device_hash=eq.")) {
        const dh = u.match(/device_hash=eq\.([a-f0-9]+)/)[1];
        return json(devices.filter((d) => d.device_hash === dh));
      }
      return json(devices);
    }
    if (u.includes("/rest/v1/learn_courses")) {
      const idM = u.match(/id=eq\.([0-9a-f-]{36})/);
      if (idM) return json(courses[idM[1]] ? [courses[idM[1]]] : []);
      return json(Object.values(courses));
    }
    if (u.includes("/rest/v1/course_lessons")) {
      const idM = u.match(/id=eq\.([0-9a-f-]{36})/);
      if (idM) return json(lessons[idM[1]] ? [lessons[idM[1]]] : []);
      return json(Object.values(lessons));
    }
    if (u.includes("/rest/v1/enrollments")) {
      if (m === "POST") {
        const b = JSON.parse(opts.body);
        const row = { id: "44444444-4444-4444-8444-44444444444" + (enrollments.length + 1), ...b };
        enrollments.push(row);
        return json([row], 201);
      }
      if (m === "PATCH") {
        const b = JSON.parse(opts.body);
        Object.assign(enrollments[0], b);
        return json([enrollments[0]]);
      }
      const cidM = u.match(/course_id=eq\.([0-9a-f-]{36})/);
      if (cidM) return json(enrollments.filter((e) => e.course_id === cidM[1]));
      const semM = u.match(/semester=eq\.(\d+)/);
      if (semM) return json(enrollments.filter((e) => e.item_type === "semester" && e.semester === Number(semM[1])));
      return json(enrollments);
    }
    if (u.includes("/rest/v1/lesson_progress")) return json([]);
    if (u.includes("/rest/v1/portal_attempts")) return json([]);
    if (u.includes("/rest/v1/student_notifications")) return json([]);
    return json([]);
  };

  try {
    // 3. Device limit: 1 & 2 succeed; 3rd device refused
    await learn.login({ email: "ram@example.com", password: "pw", device: dev1 }, { headers: {} });
    await learn.login({ email: "ram@example.com", password: "pw", device: dev2 }, { headers: {} });
    await assert.rejects(
      learn.login({ email: "ram@example.com", password: "pw", device: dev3 }, { headers: {} }),
      /logged in on 2 devices/
    );

    // 4. Student token on an admin endpoint → 403
    const admRes = makeRes();
    await adminHandler(makeReq({ method: "GET", url: "/api/admin?portal=requests", headers: { authorization: "Bearer student-jwt" } }), admRes);
    assert.equal(admRes.statusCode, 403);

    // 5. Lesson authorization via /api/learn:
    // 5a) no login → 401
    const noLoginRes = makeRes();
    await learnHandler(makeReq({ method: "GET", url: `/api/learn?action=lesson&lesson_id=${previewLessonId}` }), noLoginRes);
    assert.equal(noLoginRes.statusCode, 401);

    // 5a-2) another channel's public video → 200 without log in, with channel credit
    const otherRes = makeRes();
    await learnHandler(makeReq({ method: "GET", url: `/api/learn?action=lesson&lesson_id=${otherLessonId}` }), otherRes);
    assert.equal(otherRes.statusCode, 200);
    assert.equal(otherRes.json().source, "other");
    assert.equal(otherRes.json().youtube_id, "kqtD5dpn9C8");
    assert.equal(otherRes.json().channel_name, "Some Channel");

    // 5a-3) my own paid lesson without log in → 401 (never the YouTube ID)
    const ownNoLogin = makeRes();
    await learnHandler(makeReq({ method: "GET", url: `/api/learn?action=lesson&lesson_id=${paidLessonId}` }), ownNoLogin);
    assert.equal(ownNoLogin.statusCode, 401);
    assert.ok(!JSON.stringify(ownNoLogin.json() || {}).includes("ERCMXc8x7mc"));

    // 5b) logged in, not enrolled: paid lesson → 403; free_preview → 200
    const lockedRes = makeRes();
    await learnHandler(makeReq({ method: "GET", url: `/api/learn?action=lesson&lesson_id=${paidLessonId}`, headers: { authorization: "Bearer student-jwt", "x-device": dev1 } }), lockedRes);
    assert.equal(lockedRes.statusCode, 403);

    const prevRes = makeRes();
    await learnHandler(makeReq({ method: "GET", url: `/api/learn?action=lesson&lesson_id=${previewLessonId}`, headers: { authorization: "Bearer student-jwt", "x-device": dev1 } }), prevRes);
    assert.equal(prevRes.statusCode, 200);
    assert.equal(prevRes.json().youtube_id, "dQw4w9WgXcQ");

    // 5c) approved → 200; expired → 403
    enrollments.push({ id: "enr-1", student_id: studentId, item_type: "course", course_id: paidCourseId, status: "approved", expires_at: new Date(Date.now() + 86400000).toISOString() });
    const okRes = makeRes();
    await learnHandler(makeReq({ method: "GET", url: `/api/learn?action=lesson&lesson_id=${paidLessonId}`, headers: { authorization: "Bearer student-jwt", "x-device": dev1 } }), okRes);
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.json().youtube_id, "ERCMXc8x7mc");

    enrollments[0].expires_at = new Date(Date.now() - 60000).toISOString();
    const expRes = makeRes();
    await learnHandler(makeReq({ method: "GET", url: `/api/learn?action=lesson&lesson_id=${paidLessonId}`, headers: { authorization: "Bearer student-jwt", "x-device": dev1 } }), expRes);
    assert.equal(expRes.statusCode, 403);

    // 6. Enroll rules: free course → approved at once; paid course without payment_path → 400; status 'off' cannot reopen
    enrollments = [];
    const freeRes = await learn.enroll({ id: studentId, email: "ram@example.com", full_name: "Ram Tharu" }, { course_id: freeCourseId });
    assert.equal(freeRes.autoApproved, true);
    assert.equal(freeRes.enrollment.status, "approved");

    enrollments[0].status = "off";
    await assert.rejects(
      learn.enroll({ id: studentId, email: "ram@example.com", full_name: "Ram Tharu" }, { course_id: freeCourseId }),
      (e) => e.status === 403 && /Kalam turned this off/.test(e.message)
    );
    enrollments.push({ id: "enr-sem", student_id: studentId, item_type: "semester", course_id: null, semester: 3, status: "off" });
    await assert.rejects(
      learn.enroll({ id: studentId, email: "ram@example.com", full_name: "Ram Tharu" }, { semester: 3 }),
      (e) => e.status === 403 && /Kalam turned this off/.test(e.message)
    );

    await assert.rejects(
      learn.enroll({ id: studentId, email: "ram@example.com", full_name: "Ram Tharu" }, { course_id: paidCourseId }),
      /payment screenshot/
    );

    // 7. After admin logout-devices, old device gets 401
    await learn.adminPortal("logout-devices", {}, { id: studentId });
    const afterOutRes = makeRes();
    await learnHandler(makeReq({ method: "GET", url: `/api/learn?action=lesson&lesson_id=${previewLessonId}`, headers: { authorization: "Bearer student-jwt", "x-device": dev1 } }), afterOutRes);
    assert.equal(afterOutRes.statusCode, 401);
  } finally {
    global.fetch = origFetch;
  }
});


test("BCA notes files keep a Unit number (1–20 or empty) and the catalog sends it", async () => {
  const { ADMIN_TABLES, cleanAdminFields } = require("../backend/middleware/validation");
  const base = { semester: 3, title: "Introduction", file_path: "2026/12/0b6f0c2e-4c1a-4f7e-9a3b-2f1d7c9e8a11.pdf", file_type: "pdf", kind: "notes" };
  const withUnit = cleanAdminFields(ADMIN_TABLES.study_files, { ...base, unit: "2" }, true);
  assert.equal(withUnit.unit, 2);
  assert.equal(cleanAdminFields(ADMIN_TABLES.study_files, { ...base, unit: "" }, true).unit, null);
  assert.equal(cleanAdminFields(ADMIN_TABLES.study_files, { ...base, unit: 99 }, true).unit, 20);

  process.env.PORTFOLIO_SUPABASE_URL = "https://mock.supabase.co";
  process.env.PORTFOLIO_SERVICE_ROLE_KEY = "service-role-key";
  const study = require("../backend/services/study.service");
  const origFetch = global.fetch;
  const asked = [];
  global.fetch = async (url) => {
    const u = String(url);
    asked.push(u);
    const json = (d) => new Response(JSON.stringify(d), { status: 200 });
    if (u.includes("study_settings")) return json([{ enabled: true }]);
    if (u.includes("study_subjects")) return json([{ id: "s1", semester: 3, name: "DSA" }]);
    if (u.includes("study_files")) return json([{ id: "f1", semester: 3, subject_id: "s1", kind: "notes", title: "Intro", exam_year: "", unit: 1, file_type: "pdf" }]);
    return json([]);
  };
  try {
    const cat = await study.getCatalog();
    const sem3 = cat.semesters.find((s) => s.semester === 3);
    assert.equal(sem3.files[0].unit, 1);
    assert.equal(sem3.files[0].file_path, undefined, "file paths never go to the website");
    assert.ok(asked.some((u) => u.includes("study_files?select=") && u.includes("unit")));
  } finally {
    global.fetch = origFetch;
  }
});

test("Hackathons: Admin fields are cleaned, and Home gets them only when switched on", async () => {
  const { ADMIN_TABLES, cleanAdminFields } = require("../backend/middleware/validation");
  const row = cleanAdminFields(
    ADMIN_TABLES.hackathons,
    { name: "Koshi Hack", topic: "", event_date: "2026-11-14", team_size: "99", tools: "Flutter, Firebase", result: "hacker", photos: ["https://x.supabase.co/a.jpg"] },
    true
  );
  assert.equal(row.topic, "Open theme");
  assert.equal(row.team_size, 20);
  assert.deepEqual(row.tools, ["Flutter", "Firebase"]);
  assert.equal(row.result, "participant");
  assert.deepEqual(row.photos, ["https://x.supabase.co/a.jpg"]);
  assert.throws(() => cleanAdminFields(ADMIN_TABLES.hackathons, { name: "X", photos: ["javascript:alert(1)"] }, true), /https:\/\//);
  assert.throws(() => cleanAdminFields(ADMIN_TABLES.hackathons, { name: "X", event_date: "14/11/2026" }, true), /Date/);
  assert.throws(() => cleanAdminFields(ADMIN_TABLES.hackathons, { organizer: "only" }, true), /name/);

  process.env.PORTFOLIO_SUPABASE_URL = "https://mock.supabase.co";
  process.env.PORTFOLIO_SERVICE_ROLE_KEY = "service-role-key";
  const content = require("../backend/services/content.service");
  const origFetch = global.fetch;
  let on = true;
  global.fetch = async (url) => {
    const u = String(url);
    const json = (d) => new Response(JSON.stringify(d), { status: 200 });
    if (u.includes("profile?select=hackathons_enabled")) return json([{ hackathons_enabled: on }]);
    if (u.includes("/hackathons?")) return json([{ id: "h1", name: "Koshi Hack", result: "winner", tools: [], photos: [] }]);
    if (u.includes("profile?")) return json([{ name: "Kalam" }]);
    return json([]);
  };
  try {
    assert.equal((await content.getPublicContent()).hackathons.length, 1);
    on = false;
    assert.equal((await content.getPublicContent()).hackathons.length, 0);
  } finally {
    global.fetch = origFetch;
  }
});

test("Learn reviews & certificates: only joined students review, certificate only after every lesson, public verify by ID", async () => {
  process.env.PORTFOLIO_SUPABASE_URL = "https://mock.supabase.co";
  process.env.PORTFOLIO_SUPABASE_ANON_KEY = "anon-key";
  process.env.PORTFOLIO_SERVICE_ROLE_KEY = "service-role-key";
  const learn = require("../backend/services/learn.service");
  const learnHandler = require("../backend/api/learn");

  const sql = fs.readFileSync(path.join(ROOT, "database/migrations/013_learn_reviews_certificates.sql"), "utf8");
  for (const t of ["course_reviews", "certificates"]) {
    assert.ok(sql.includes(`create table if not exists public.${t}`));
    assert.ok(sql.includes(`alter table public.${t} enable row level security`));
  }
  assert.ok(sql.includes("unique (course_id, student_id)"), "one review per student per course");

  const cid = "aaaaaaaa-0000-4000-8000-000000000009";
  const l1 = "bbbbbbbb-0000-4000-8000-000000000011";
  const l2 = "bbbbbbbb-0000-4000-8000-000000000012";
  const student = { id: "22222222-2222-4222-8222-222222222299", full_name: "Sita Rai", email: "sita@example.com" };
  let enrolled = false;
  let done = [l1];
  let certOn = true;
  const reviews = [];
  const certs = [];

  const origFetch = global.fetch;
  global.fetch = async (url, opts = {}) => {
    const u = decodeURIComponent(String(url));
    const m = opts.method || "GET";
    const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
    if (u.includes("/rest/v1/learn_settings")) return json([{ enabled: true, max_devices: 2 }]);
    if (u.includes("/rest/v1/enrollments")) return json(enrolled ? [{ status: "approved", expires_at: null }] : []);
    if (u.includes("/rest/v1/course_reviews")) {
      if (m === "POST") {
        reviews.push(JSON.parse(opts.body));
        return json([], 201);
      }
      if (m === "PATCH") {
        Object.assign(reviews[0], JSON.parse(opts.body));
        return json([]);
      }
      return json(reviews.map((r, i) => ({ id: "r" + i, ...r })));
    }
    if (u.includes("/rest/v1/learn_courses")) return json([{ id: cid, title: "Web Development", published: true, certificate_on: certOn, certificate_title: "" }]);
    if (u.includes("/rest/v1/course_lessons")) return json([{ id: l1, duration_sec: 1800 }, { id: l2, duration_sec: 1800 }]);
    if (u.includes("/rest/v1/lesson_progress")) return json(done.map((id) => ({ lesson_id: id, completed_at: "2026-12-01T00:00:00Z" })));
    if (u.includes("/rest/v1/certificates")) {
      if (m === "POST") {
        const row = { ...JSON.parse(opts.body), issued_at: "2026-12-08T00:00:00Z" };
        certs.push(row);
        return json([row], 201);
      }
      const codeM = u.match(/code=eq\.([A-Z0-9-]+)/);
      if (codeM) return json(certs.filter((c) => c.code === codeM[1]));
      return json(certs);
    }
    return json([]);
  };

  try {
    // review: not joined → refused; bad stars → refused; joined → saved once, then updated
    await assert.rejects(learn.saveReview(student, { course_id: cid, stars: 5, body: "Nice" }), /Only students who joined/);
    enrolled = true;
    await assert.rejects(learn.saveReview(student, { course_id: cid, stars: 9 }), /1 to 5 stars/);
    await learn.saveReview(student, { course_id: cid, stars: 4, body: "Good" });
    await learn.saveReview(student, { course_id: cid, stars: 5, body: "Very good" });
    assert.equal(reviews.length, 1);
    assert.equal(reviews[0].stars, 5);

    // certificate: 1 lesson left → refused; all done → KLC code with name, course, lessons, time
    await assert.rejects(learn.issueCertificate(student, { course_id: cid }), /1 lesson is left/);
    done = [l1, l2];
    const cert = await learn.issueCertificate(student, { course_id: cid });
    assert.match(cert.code, /^KLC-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    assert.equal(cert.student_name, "Sita Rai");
    assert.equal(cert.course_title, "Web Development");
    assert.equal(cert.lessons, 2);
    assert.equal(cert.duration_sec, 3600);
    // asking again gives the same certificate (no second one)
    const again = await learn.issueCertificate(student, { course_id: cid });
    assert.equal(again.code, cert.code);
    assert.equal(certs.length, 1);

    // public verify by ID, no login; bad / unknown IDs refused
    const vr = makeRes();
    await learnHandler(makeReq({ method: "GET", url: `/api/learn?action=verify&code=${cert.code.toLowerCase()}` }), vr);
    assert.equal(vr.statusCode, 200);
    assert.equal(vr.json().student_name, "Sita Rai");
    assert.equal(vr.json().valid, true);
    await assert.rejects(learn.verifyCertificate("hello"), /KLC-XXXX-XXXX/);
    await assert.rejects(learn.verifyCertificate("KLC-AAAA-BBBB"), /No certificate/);

    // switched off by Admin → no new certificate
    certs.length = 0;
    certOn = false;
    await assert.rejects(learn.issueCertificate(student, { course_id: cid }), /does not give a certificate/);
  } finally {
    global.fetch = origFetch;
  }
});

test("Supabase Auth errors become clear messages (never just 'Login failed.')", () => {
  const { authErrorMessage } = require("../backend/config/supabase");
  assert.match(authErrorMessage(429, { code: 429, error_code: "over_email_send_rate_limit", msg: "Email rate limit exceeded" }), /wait a few minutes/);
  assert.match(authErrorMessage(500, { code: 500, error_code: "unexpected_failure", msg: "Error sending confirmation email" }), /email could not be sent/);
  assert.match(authErrorMessage(504, {}), /took too long/);
  assert.match(authErrorMessage(400, { error: "invalid_grant", error_description: "Invalid login credentials" }), /Wrong email or password/);
  assert.match(authErrorMessage(422, { error_code: "signup_disabled", msg: "Signups not allowed for this instance" }), /sign ups are turned off/);
  assert.match(authErrorMessage(418, {}), /Supabase Auth error 418/);
  assert.doesNotMatch(authErrorMessage(500, {}), /^Login failed\.$/);
});

test("Sign up with a 6-digit email code, unconfirmed login sends a new code, dashboard numbers are real", async () => {
  process.env.PORTFOLIO_SUPABASE_URL = "https://mock.supabase.co";
  process.env.PORTFOLIO_SUPABASE_ANON_KEY = "anon-key";
  process.env.PORTFOLIO_SERVICE_ROLE_KEY = "service-role-key";
  const learn = require("../backend/services/learn.service");
  const uid = "33333333-3333-4333-8333-333333333301";
  const cid = "aaaaaaaa-0000-4000-8000-000000000021";
  const calls = [];
  const now = new Date().toISOString();
  const old = new Date(Date.now() - 20 * 86400000).toISOString();
  const origFetch = global.fetch;
  global.fetch = async (url, opts = {}) => {
    const u = decodeURIComponent(String(url));
    const m = opts.method || "GET";
    const body = opts.body ? JSON.parse(opts.body) : null;
    const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
    if (u.includes("/auth/v1/")) calls.push([u.split("/auth/v1/")[1], body]);
    if (u.endsWith("/auth/v1/signup")) return json({ id: uid, email: body.email, identities: [{}] }); // confirm email ON
    if (u.endsWith("/auth/v1/verify")) {
      if (body.token !== "123456") return json({ code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" }, 403);
      return json({ access_token: "at", refresh_token: "rt", expires_in: 3600, user: { id: uid, email: body.email, user_metadata: { full_name: "Sita Rai" } } });
    }
    if (u.endsWith("/auth/v1/resend")) return json({});
    if (u.includes("/auth/v1/token")) return json({ code: 400, error_code: "email_not_confirmed", msg: "Email not confirmed" }, 400);
    if (u.includes("/rest/v1/learn_settings")) return json([{ enabled: true, max_devices: 2 }]);
    if (u.includes("/rest/v1/portal_attempts")) return json([]);
    if (u.includes("/rest/v1/students")) return json([{ id: "st1", auth_user_id: uid, email: "sita@example.com", full_name: "Sita Rai", student_code: "ST-1" }]);
    if (u.includes("/rest/v1/student_devices")) return m === "GET" ? json([]) : json([{ id: "d1" }], 201);
    if (u.includes("/rest/v1/enrollments")) return json([{ item_type: "course", course_id: cid, status: "approved", expires_at: null }]);
    if (u.includes("/rest/v1/lesson_progress")) return json([{ lesson_id: "l1", completed_at: now }, { lesson_id: "l2", completed_at: old }]);
    if (u.includes("/rest/v1/learn_courses")) return json([{ id: cid, slug: "web", title: "Web", published: true }]);
    if (u.includes("/rest/v1/course_lessons")) return json([{ id: "l1", course_id: cid, title: "A", duration_sec: 600 }, { id: "l2", course_id: cid, title: "B", duration_sec: 900 }, { id: "l3", course_id: cid, title: "C", duration_sec: 300 }]);
    if (u.includes("/rest/v1/student_notifications")) return json(u.includes("select=id&") ? [{ id: "n1" }] : [{ id: "n1", text: "Approved", read: false, created_at: now }]);
    if (u.includes("/rest/v1/certificates")) return json([]);
    return json([]);
  };
  const req = { headers: { "x-forwarded-for": "1.2.3.4", "x-device": "device-1234567890abcdef" } };
  try {
    const r = await learn.signup({ full_name: "Sita Rai", email: "Sita@Example.com", password: "Strong#Pass1" }, req);
    assert.equal(r.confirmEmail, true);
    assert.equal(r.email, "sita@example.com");

    await assert.rejects(learn.signupVerify({ email: "sita@example.com", code: "12" }, req), /all 6 digits/);
    await assert.rejects(learn.signupVerify({ email: "sita@example.com", code: "999999" }, req), /wrong or has expired/);
    const s = await learn.signupVerify({ email: "sita@example.com", code: "123456", device: "device-1234567890abcdef" }, req);
    assert.equal(s.access_token, "at");
    assert.ok(calls.some(([p, b]) => p === "verify" && b.type === "signup" && b.token === "123456"));

    await learn.signupResend({ email: "sita@example.com" }, req);
    assert.ok(calls.some(([p, b]) => p === "resend" && b.type === "signup"));

    const lr = await learn.login({ email: "sita@example.com", password: "Strong#Pass1" }, req);
    assert.equal(lr.confirmEmail, true, "unconfirmed login opens the code screen");

    const me = await learn.buildMePayload({ id: "st1", email: "sita@example.com", full_name: "Sita Rai" }, "h", { max_devices: 2 });
    assert.equal(me.progressSummary.enrolledCourses, 1);
    assert.equal(me.progressSummary.lessonsDone, 2);
    assert.equal(me.progressSummary.secondsLearned, 1500);
    assert.equal(me.progressSummary.doneThisWeek, 1);
    assert.equal(me.myCourses[0].percent, 67);
    assert.equal(me.myCourses[0].next_lesson_id, "l3");
    assert.equal(me.latestNotifications.length, 1);
  } finally {
    global.fetch = origFetch;
  }
});

test("Learn catalog gives the 'Your teacher' box from the profile (sample cards are only in the browser)", async () => {
  process.env.PORTFOLIO_SUPABASE_URL = "https://mock.supabase.co";
  process.env.PORTFOLIO_SERVICE_ROLE_KEY = "service-role-key";
  const learn = require("../backend/services/learn.service");
  const origFetch = global.fetch;
  global.fetch = async (url) => {
    const u = decodeURIComponent(String(url));
    const json = (d) => new Response(JSON.stringify(d), { status: 200 });
    if (u.includes("/rest/v1/learn_settings")) return json([{ enabled: true, max_devices: 2 }]);
    if (u.includes("/rest/v1/profile")) return json([{ name: "Kalam Kumar Chaudhary", photo_url: "https://img.test/k.jpg", roles: ["Web Developer", "BCA Student"], about: "First paragraph.\n\nSecond paragraph.", whatsapp: "+977 9800000000" }]);
    return json([]);
  };
  try {
    const cat = await learn.getCatalog();
    assert.equal(cat.courses.length, 0, "no course → empty list (the page shows SAMPLE cards itself)");
    assert.equal(cat.teacher.name, "Kalam Kumar Chaudhary");
    assert.deepEqual(cat.teacher.roles, ["Web Developer", "BCA Student"]);
    assert.equal(cat.teacher.about, "First paragraph.");
    assert.equal(cat.whatsapp, "9779800000000");
  } finally {
    global.fetch = origFetch;
  }
});

test("Background music: mp3 upload check, Admin fields, and the site only gets music when switched ON", async () => {
  const v = require("../backend/middleware/validation");
  assert.equal(v.sniffFileBytes(Buffer.from("ID3\x04\x00\x00", "latin1")), "mp3");
  assert.equal(v.sniffFileBytes(Buffer.from([0xff, 0xfb, 0x90, 0x64])), "mp3");
  assert.equal(v.sniffFileBytes(Buffer.from("<html>")), "", "a fake mp3 is refused");
  assert.deepEqual(v.checkBucket("site-music"), ["mp3"]);
  const good = "https://mock.supabase.co/storage/v1/object/public/site-music/2026/12/aaaaaaaa-0000-4000-8000-000000000001.mp3";
  const row = v.cleanAdminFields(v.ADMIN_TABLES.site_music, { title: "Krishna flute", file_url: good, duration_sec: 102 }, true);
  assert.equal(row.title, "Krishna flute");
  assert.throws(() => v.cleanAdminFields(v.ADMIN_TABLES.site_music, { title: "x", file_url: "https://evil.test/a.mp3" }, true), /Upload the mp3/);
  const pr = v.cleanAdminFields(v.ADMIN_TABLES.profile, { music_enabled: true, music_volume: 250, music_mode: "loud" }, false);
  assert.equal(pr.music_volume, 100);
  assert.equal(pr.music_mode, "one");

  const sql = fs.readFileSync(path.join(ROOT, "database/migrations/014_site_music.sql"), "utf8");
  assert.ok(sql.includes("alter table public.site_music enable row level security"));
  assert.ok(sql.includes("'site-music'") && sql.includes("audio/mpeg"));

  process.env.PORTFOLIO_SUPABASE_URL = "https://mock.supabase.co";
  process.env.PORTFOLIO_SERVICE_ROLE_KEY = "service-role-key";
  const content = require("../backend/services/content.service");
  let enabled = false;
  const origFetch = global.fetch;
  global.fetch = async (url) => {
    const u = decodeURIComponent(String(url));
    const json = (d) => new Response(JSON.stringify(d), { status: 200 });
    if (u.includes("select=music_enabled")) return json([{ music_enabled: enabled, music_volume: 25, music_mode: "all", music_current: "t2" }]);
    if (u.includes("/rest/v1/site_music")) return json([{ id: "t1", title: "One", file_url: good }, { id: "t2", title: "Two", file_url: good.replace("01.mp3", "02.mp3") }]);
    if (u.includes("/rest/v1/profile?select=name")) return json([{ name: "Kalam" }]);
    return json([]);
  };
  try {
    let c = await content.getPublicContent();
    assert.equal(c.music, null, "OFF → no music on the site");
    enabled = true;
    c = await content.getPublicContent();
    assert.equal(c.music.volume, 25);
    assert.equal(c.music.mode, "all");
    assert.deepEqual(c.music.tracks.map((t) => t.title), ["Two", "One"], "the chosen song plays first");
  } finally {
    global.fetch = origFetch;
  }
});

test("Legal pages, Help & Support, suggestions and receipts (migration 015)", async () => {
  const sql = fs.readFileSync(path.join(ROOT, "database/migrations/015_portal_help_legal.sql"), "utf8");
  assert.ok(sql.includes("alter table public.site_pages enable row level security"));
  assert.ok(sql.includes("on conflict (slug) do nothing"), "admin edits are never overwritten");
  assert.ok(sql.includes("create trigger enrollments_receipt_no"));

  const v = require("../backend/middleware/validation");
  const page = v.cleanAdminFields(v.ADMIN_TABLES.site_pages, { title: "Privacy Policy", body: "## A\r\nText", in_footer: false, slug: "hack" }, false);
  assert.equal(page.body, "## A\nText");
  assert.equal(page.slug, undefined, "the slug cannot be changed from Admin");
  assert.throws(() => v.cleanAdminFields(v.ADMIN_TABLES.profile, { support_email: "not-an-email" }, false), /Support email/);
  assert.deepEqual(v.cleanAdminFields(v.ADMIN_TABLES.profile, { help_topics: ["📘 · A · b", "", "x"] }, false).help_topics, ["📘 · A · b", "x"]);

  process.env.PORTFOLIO_SUPABASE_URL = "https://mock.supabase.co";
  process.env.PORTFOLIO_SERVICE_ROLE_KEY = "service-role-key";
  const content = require("../backend/services/content.service");
  const learn = require("../backend/services/learn.service");
  const posted = [];
  const sid = "44444444-4444-4444-8444-444444444401";
  const eid = "55555555-5555-4555-8555-555555555501";
  const origFetch = global.fetch;
  global.fetch = async (url, opts = {}) => {
    const u = decodeURIComponent(String(url));
    const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
    if ((opts.method || "GET") === "POST") posted.push([u.split("/rest/v1/")[1], JSON.parse(opts.body)]);
    if (u.includes("/rest/v1/site_pages?select=slug,title,body")) return json(u.includes("slug=eq.privacy") ? [{ slug: "privacy", title: "Privacy Policy", body: "## What\nText", updated_at: "2026-12-11T00:00:00Z" }] : []);
    if (u.includes("/rest/v1/site_pages")) return json([{ slug: "privacy", title: "Privacy Policy" }, { slug: "terms", title: "Terms & Conditions" }]);
    if (u.includes("/rest/v1/profile")) return json([{ name: "Kalam", email: "k@x.com", whatsapp: "+977 98000-00000", support_hours: "Sun–Fri", help_topics: ["📘 · Course doubt · Stuck"], receipt_name: "Kalam. Learn" }]);
    if (u.includes("/rest/v1/portal_attempts")) return json([]);
    if (u.includes("/rest/v1/enrollments")) return json(u.includes(`student_id=eq.${sid}`) ? [{ id: eid, student_id: sid, status: "approved", amount: 999, promo_code: "WELCOME", receipt_no: "KR-2026-0009", item_type: "course", course_id: "aaaaaaaa-0000-4000-8000-000000000001", approved_at: "2026-12-02T00:00:00Z", expires_at: "2027-06-02T00:00:00Z" }] : []);
    if (u.includes("/rest/v1/learn_courses")) return json([{ title: "Web Development" }]);
    if (u.includes("/rest/v1/messages")) return json([], 201);
    return json([]);
  };
  const req = { headers: { "x-forwarded-for": "1.2.3.4" } };
  try {
    const pg = await content.getLegalPage("privacy");
    assert.equal(pg.page.title, "Privacy Policy");
    assert.equal(pg.contact.whatsapp, "9779800000000");
    await assert.rejects(content.getLegalPage("../etc"), /not found/);

    const sup = await learn.getSupport();
    assert.deepEqual(sup.topics[0], { icon: "📘", title: "Course doubt", text: "Stuck" });

    const student = { id: sid, email: "sita@example.com", full_name: "Sita Rai", student_code: "ST-4K9Q" };
    await assert.rejects(learn.sendSuggestion(student, { topic: "Videos", text: "short" }, req), /at least 10/);
    await learn.sendSuggestion(student, { topic: "Videos", text: "Please add React lessons" }, req);
    const msg = posted.find(([t]) => t === "messages");
    assert.match(msg[1].subject, /Suggestion — Videos \(ST-4K9Q\)/);

    const rc = await learn.getReceipt(student, eid);
    assert.equal(rc.receipt_no, "KR-2026-0009");
    assert.equal(rc.item, "Web Development");
    assert.equal(rc.access, "6 months");
    await assert.rejects(learn.getReceipt({ ...student, id: "44444444-4444-4444-8444-444444444499" }, eid), /No receipt/);
  } finally {
    global.fetch = origFetch;
  }
});
