// =========================================
// Admin → Student Portal ("Students" & "Video lessons")
// Manages student accounts, course/notes enrollment requests,
// payment proof review, courses, chapters, drag-sorted lessons, and settings.
// =========================================

import { escapeHtml as esc, sanitizeUrl } from "./components/utils.js";

const stView = { chip: "requests", filter: "waiting", grantFor: null, qrBusy: false };
const csView = { courseId: "", newCourse: false, editLessonId: "", newChapter: false, ytStatus: "", source: "", channelName: "", channelUrl: "", editFaqId: "" };

const MAX_COURSE_BYTES = 20 * 1024 * 1024;
const MAX_IMG_BYTES = 5 * 1024 * 1024;
const MEDIA_TYPES = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const IMG_TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

function fmtDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return String(iso).slice(0, 10);
  }
}

function fmtTime(sec) {
  sec = Math.max(0, Math.floor(Number(sec || 0)));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function parseDurationInput(raw) {
  const txt = String(raw || "").trim();
  if (!txt) return 0;
  if (/^\d+$/.test(txt)) return Number(txt);
  const parts = txt.split(":").map((x) => Number(x));
  if (parts.length === 2 && parts.every((n) => Number.isFinite(n) && n >= 0)) return parts[0] * 60 + parts[1];
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n) && n >= 0)) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

async function uploadToBucket(api, bucket, file, allowPdf = false) {
  const allowed = allowPdf ? MEDIA_TYPES : IMG_TYPES;
  const max = allowPdf ? MAX_COURSE_BYTES : MAX_IMG_BYTES;
  if (!allowed[file.type]) throw new Error(allowPdf ? "Only PDF, JPG, PNG or WebP files." : "Only JPG, PNG or WebP images.");
  if (file.size > max) throw new Error(`File too big. Limit is ${max / 1048576} MB.`);
  const signed = await api("/api/upload?action=sign", "POST", { bucket, size: file.size, type: file.type });
  const put = await fetch(signed.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  if (!put.ok) throw new Error("Upload failed. Please try again.");
  return api("/api/upload?action=verify", "POST", { bucket, path: signed.path });
}

// =========================================
// 1. Admin → Students (settings, requests, accounts)
// =========================================

function portalSwitchCard(settings) {
  const on = Boolean(settings && settings.enabled);
  const qr = sanitizeUrl((settings && settings.payment_qr_url) || "");
  return (
    `<div class="card study-switch${on ? " on" : ""}">` +
    `<div><b>🎓 Learn page on the website</b><p class="muted">${on
      ? "ON — visitors see the 🎓 Portal button on Home and can sign up or log in at /learn.html."
      : "OFF — Portal button is hidden and /learn.html shows Portal Closed."
    }</p></div>` +
    `<label class="toggle"><input type="checkbox" id="portalOn"${on ? " checked" : ""}><span aria-hidden="true"></span><span class="sr-only">Enable Student Portal</span></label></div>` +
    `<form class="card form" id="portalSettingsForm" style="margin-bottom:14px" novalidate><h2 style="margin:0;font-size:17px">Payment QR &amp; Device Limit</h2>` +
    '<div class="form-grid">' +
    `<label>Payment note<textarea id="psNote" rows="2" maxlength="500">${esc((settings && settings.payment_note) || "")}</textarea></label>` +
    `<label>Max devices per student<input type="number" id="psMaxDev" min="1" max="10" value="${Number((settings && settings.max_devices) || 2)}"></label>` +
    `<div class="wide"><label>Payment QR photo (eSewa / Khalti / Bank)<div class="file-box">${qr ? `<span class="file-preview"><img src="${esc(qr)}" alt="Payment QR"></span>` : ""
    }<input type="file" id="psQrFile" accept="image/jpeg,image/png,image/webp"><small>${qr ? "QR uploaded" : "Optional"}</small></div></label></div>` +
    '</div><div><button type="submit" class="btn btn-sm">Save settings</button></div></form>'
  );
}

function requestsListHtml(list) {
  const f = stView.filter;
  const groups = [
    ["waiting", "Waiting"],
    ["approved", "Approved"],
    ["closed", "Rejected / off"],
    ["all", "All"]
  ];
  const match = (r) =>
    f === "all" || (f === "closed" ? r.status === "rejected" || r.status === "off" : r.status === f);
  const count = (k) => list.filter((r) => (k === "all" ? true : k === "closed" ? r.status === "rejected" || r.status === "off" : r.status === k)).length;

  let html =
    '<p class="muted" style="margin:0 0 12px">Check the screenshot with your eSewa / bank app first. Approve opens it on their account at once — no code to send.</p>' +
    '<div class="pill-row">' +
    groups.map(([k, l]) => `<button type="button" class="pill${f === k ? " on" : ""}" data-pfilter="${k}">${l}${count(k) ? " " + count(k) : ""}</button>`).join("") +
    "</div>";

  const rows = list.filter(match);
  if (!rows.length) return html + '<div class="card empty">No portal requests here.</div>';
  return (
    html +
    '<ul class="list">' +
    rows
      .map((r) => {
        const statusTag =
          r.status === "waiting"
            ? '<span class="tag tag-orange">Waiting</span>'
            : r.status === "approved"
              ? '<span class="tag tag-green">Approved</span>'
              : `<span class="tag tag-grey">${r.status === "off" ? "Turned off" : "Rejected"}</span>`;
        const typeTag =
          r.item_type === "course"
            ? '<span class="tag tag-purple">🎬 Course</span>'
            : '<span class="tag tag-purple">📚 Notes</span>';
        const durSel = `<select aria-label="Access duration" data-pdur="${r.id}" style="width:auto;min-height:38px"><option value="180">6 months</option><option value="365">1 year</option><option value="0">No end date</option></select>`;
        let actions = "";
        if (r.status === "waiting") {
          actions = `${durSel}<button type="button" class="btn btn-sm btn-approve" data-papprove="${r.id}">✓ Approve</button><button type="button" class="btn btn-danger btn-sm" data-preject="${r.id}">Reject</button>`;
        } else if (r.status === "approved") {
          actions = `${durSel}<button type="button" class="btn btn-ghost btn-sm" data-papprove="${r.id}">Renew</button><button type="button" class="btn btn-danger btn-sm" data-pturnoff="${r.id}">Turn off</button>`;
        } else {
          actions = `${durSel}<button type="button" class="btn btn-ghost btn-sm" data-papprove="${r.id}">✓ Approve again</button>`;
        }
        return (
          `<li class="card inbox-item${r.status === "waiting" ? " new" : ""}">` +
          `<div class="bar" style="margin:0"><div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center"><b>${esc(r.student_name)}</b> ${statusTag} ${typeTag}</div><span class="muted">${esc(fmtDate(r.created_at))}</span></div>` +
          '<div class="info-grid">' +
          `<div><span>Wants</span><b>${esc(r.item_label)}</b></div>` +
          `<div><span>Price</span><b>${r.amount ? "Rs " + r.amount : "Free"}</b></div>` +
          `<div><span>Account</span><b>${esc(r.student_email)}</b></div>` +
          `<div><span>Student ID</span><b>${esc(r.student_code)}</b></div>` +
          (r.promo_code ? `<div><span>Promo</span><b>${esc(r.promo_code)}</b></div>` : "") +
          (r.expires_at ? `<div><span>Ends</span><b>${esc(fmtDate(r.expires_at))}</b></div>` : "") +
          "</div>" +
          (r.message ? `<p class="pre">${esc(r.message)}</p>` : "") +
          (r.payment_path
            ? `<div><button type="button" class="req-thumb" data-payshot="${esc(r.id)}"><img data-paythumb="${esc(r.id)}" alt="" hidden><span>🖼 View payment screenshot (click to zoom)</span></button></div>`
            : "") +
          `<div class="card-actions study-actions">${actions}</div></li>`
        );
      })
      .join("") +
    "</ul>"
  );
}

function studentsListHtml(students, courses) {
  if (!students.length) return '<div class="card empty">No students have signed up yet.</div>';
  const grantModal = stView.grantFor
    ? `<form class="card form" id="grantForm" style="margin-bottom:14px;border:2px solid var(--main)" novalidate>` +
    `<h3 style="margin:0">Open access for ${esc(stView.grantFor.full_name || stView.grantFor.email)}</h3>` +
    '<div class="form-grid">' +
    '<label>Give access to<select id="grType"><option value="course">Video course</option><option value="semester">BCA Notes semester</option></select></label>' +
    `<label id="grCourseWrap">Course<select id="grCourse">${(courses || []).map((c) => `<option value="${esc(c.id)}">${esc(c.title)}</option>`).join("")}</select></label>` +
    `<label id="grSemWrap" hidden>Semester<select id="grSem">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option value="${n}">Semester ${n}</option>`).join("")}</select></label>` +
    '<label>Duration<select id="grDays"><option value="180">6 months</option><option value="365">1 year</option><option value="0">No end date</option></select></label>' +
    '</div><div class="card-actions"><button type="submit" class="btn btn-sm">Open access</button><button type="button" class="btn btn-ghost btn-sm" id="grCancel">Cancel</button></div></form>'
    : "";

  return (
    grantModal +
    '<div class="card portal-table-wrap"><table class="portal-table"><thead><tr><th>Student</th><th>Has access to</th><th>Last seen</th><th>Devices</th><th>Actions</th></tr></thead><tbody>' +
    students
      .map(
        (s) =>
          `<tr><td><b>${esc(s.full_name || "—")}</b>${s.blocked ? ' <span class="tag tag-orange">Blocked</span>' : ""}<div class="muted">${esc(s.email)} · ${esc(s.student_code)}</div></td>` +
          `<td>${s.access_labels && s.access_labels.length ? s.access_labels.map((x) => `<span class="tag tag-green">${esc(x)}</span>`).join(" ") : '<span class="muted">None yet</span>'}</td>` +
          `<td>${esc(fmtDate(s.last_seen_at))}</td>` +
          `<td>${s.devices_count || 0}</td>` +
          `<td><div class="card-actions">` +
          `<button type="button" class="btn btn-ghost btn-sm" data-sgrant="${esc(s.id)}">Access</button>` +
          `<button type="button" class="btn btn-ghost btn-sm" data-slogdev="${esc(s.id)}">Log out devices</button>` +
          `<button type="button" class="btn btn-danger btn-sm" data-sblock="${esc(s.id)}" data-blocked="${s.blocked ? "1" : "0"}">${s.blocked ? "Unblock" : "Block"}</button>` +
          "</div></td></tr>"
      )
      .join("") +
    "</tbody></table></div>"
  );
}

export async function showPortalStudents(ctx) {
  const { api, content, toast, refreshCounts, go } = ctx;
  let settings, requests, students, courseData;
  try {
    [settings, requests, students, courseData] = await Promise.all([
      api("/api/admin?table=learn_settings"),
      api("/api/admin?portal=requests"),
      api("/api/admin?portal=students"),
      api("/api/admin?portal=courses")
    ]);
  } catch (err) {
    content().innerHTML = `<div class="card"><p class="form-error">${esc(err.message)}</p><p class="muted">Run <b>database/migrations/008_student_portal.sql</b> in Supabase → SQL Editor first.</p></div>`;
    return;
  }

  const waiting = requests.filter((r) => r.status === "waiting").length;
  content().innerHTML =
    portalSwitchCard(settings) +
    '<div class="pill-row">' +
    `<button type="button" class="pill${stView.chip === "requests" ? " on" : ""}" data-pchip="requests">Requests${waiting ? " " + waiting : ""}</button>` +
    `<button type="button" class="pill${stView.chip === "students" ? " on" : ""}" data-pchip="students">Students (${students.length})</button>` +
    '<button type="button" class="pill" data-pjump="video_courses">Video lessons</button>' +
    '<button type="button" class="pill" data-pjump="study">Notes files</button>' +
    "</div>" +
    (stView.chip === "requests" ? requestsListHtml(requests) : studentsListHtml(students, courseData.courses));

  if (stView.chip === "requests") {
    requests
      .filter((r) => r.payment_path && r.status === "waiting")
      .slice(0, 12)
      .forEach((r) => {
        api("/api/admin?portal=payment-link", "POST", { id: r.id })
          .then((res) => {
            const img = content().querySelector(`[data-paythumb="${r.id}"]`);
            if (img && res && res.url) {
              img.src = res.url;
              img.hidden = false;
            }
          })
          .catch(() => { });
      });
  }

  const again = () => showPortalStudents(ctx);

  content().onchange = async (e) => {
    if (e.target.id === "portalOn") {
      try {
        await api("/api/admin?table=learn_settings", "PATCH", { enabled: e.target.checked });
        toast(e.target.checked ? "Student Portal is ON" : "Student Portal is OFF");
        again();
      } catch (err) {
        toast(err.message, true);
        e.target.checked = !e.target.checked;
      }
    }
    if (e.target.id === "grType") {
      const isSem = e.target.value === "semester";
      document.getElementById("grCourseWrap").hidden = isSem;
      document.getElementById("grSemWrap").hidden = !isSem;
    }
  };

  const psf = document.getElementById("portalSettingsForm");
  if (psf) {
    psf.onsubmit = async (e) => {
      e.preventDefault();
      try {
        let qrUrl = settings.payment_qr_url || "";
        const file = document.getElementById("psQrFile").files[0];
        if (file) {
          const uploaded = await uploadToBucket(api, "portfolio-images", file, false);
          qrUrl = uploaded.url;
        }
        await api("/api/admin?table=learn_settings", "PATCH", {
          payment_note: document.getElementById("psNote").value.trim(),
          max_devices: Number(document.getElementById("psMaxDev").value || 2),
          payment_qr_url: qrUrl
        });
        toast("Portal settings saved ✓");
        again();
      } catch (err) {
        toast(err.message, true);
      }
    };
  }

  const grf = document.getElementById("grantForm");
  if (grf) {
    document.getElementById("grCancel").onclick = () => {
      stView.grantFor = null;
      again();
    };
    grf.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const type = document.getElementById("grType").value;
        await api("/api/admin?portal=grant-access", "POST", {
          student_id: stView.grantFor.id,
          item_type: type,
          course_id: type === "course" ? document.getElementById("grCourse").value : null,
          semester: type === "semester" ? Number(document.getElementById("grSem").value) : null,
          days: Number(document.getElementById("grDays").value)
        });
        stView.grantFor = null;
        toast("Access opened ✓");
        await refreshCounts();
        again();
      } catch (err) {
        toast(err.message, true);
      }
    };
  }

  content().onclick = async (e) => {
    const el = (sel) => e.target.closest(sel);
    try {
      if (el("[data-pchip]")) {
        stView.chip = el("[data-pchip]").dataset.pchip;
        return again();
      }
      if (el("[data-pfilter]")) {
        stView.filter = el("[data-pfilter]").dataset.pfilter;
        return again();
      }
      if (el("[data-pjump]")) {
        return go(el("[data-pjump]").dataset.pjump);
      }
      const ps = el("[data-payshot]");
      if (ps) {
        const win = window.open("", "_blank");
        const r = await api("/api/admin?portal=payment-link", "POST", { id: ps.dataset.payshot });
        if (win) win.location.href = r.url;
        return;
      }
      const ap = el("[data-papprove]");
      if (ap) {
        const id = ap.dataset.papprove;
        const sel = content().querySelector(`[data-pdur="${id}"]`);
        await api("/api/admin?portal=approve", "POST", { id, days: Number(sel ? sel.value : 180) });
        toast("Approved ✓");
        await refreshCounts();
        return again();
      }
      const rj = el("[data-preject]");
      if (rj) {
        const note = prompt("Optional reason for rejecting (shown to student):") || "";
        await api("/api/admin?portal=reject", "POST", { id: rj.dataset.preject, note });
        toast("Rejected");
        await refreshCounts();
        return again();
      }
      const to = el("[data-pturnoff]");
      if (to) {
        if (!confirm("Turn off access for this enrollment?")) return;
        await api("/api/admin?portal=turn-off", "POST", { id: to.dataset.pturnoff });
        toast("Access turned off");
        return again();
      }
      const gr = el("[data-sgrant]");
      if (gr) {
        stView.grantFor = students.find((s) => s.id === gr.dataset.sgrant) || null;
        return again();
      }
      const ld = el("[data-slogdev]");
      if (ld) {
        if (!confirm("Log out all devices for this student?")) return;
        await api("/api/admin?portal=logout-devices", "POST", { id: ld.dataset.slogdev });
        toast("Devices logged out ✓");
        return again();
      }
      const sb = el("[data-sblock]");
      if (sb) {
        const wasBlocked = sb.dataset.blocked === "1";
        await api("/api/admin?portal=" + (wasBlocked ? "unblock" : "block"), "POST", { id: sb.dataset.sblock });
        toast(wasBlocked ? "Student unblocked" : "Student blocked");
        return again();
      }
    } catch (err) {
      toast(err.message, true);
    }
  };
}

// =========================================
// 2. Admin → Video lessons (Courses, Chapters, Drag-Sorted Lessons)
// =========================================

export async function showPortalCourses(ctx) {
  const { api, content, toast } = ctx;
  let data;
  try {
    data = await api("/api/admin?portal=courses");
  } catch (err) {
    content().innerHTML = `<div class="card"><p class="form-error">${esc(err.message)}</p><p class="muted">Run <b>database/migrations/008_student_portal.sql</b> first.</p></div>`;
    return;
  }

  const courses = data.courses || [];
  // FAQ on the Learn page (needs migration 011 — before that, the box says so)
  let faqs = null;
  try {
    faqs = await api("/api/admin?portal=faqs");
  } catch {
    faqs = null;
  }
  // Reviews + certificates (need migration 013 — before that, the boxes say so)
  let reviews = null;
  let certs = null;
  try {
    [reviews, certs] = await Promise.all([api("/api/admin?portal=reviews"), api("/api/admin?portal=certificates")]);
  } catch {
    reviews = null;
    certs = null;
  }
  const has013 = reviews !== null;
  if (!csView.newCourse && !courses.some((c) => c.id === csView.courseId)) {
    csView.courseId = courses[0] ? courses[0].id : "";
  }
  const active = csView.newCourse ? null : courses.find((c) => c.id === csView.courseId) || null;
  const chapters = active ? (data.chapters || []).filter((ch) => ch.course_id === active.id) : [];
  const lessons = active ? (data.lessons || []).filter((l) => l.course_id === active.id) : [];
  const editingLesson = csView.editLessonId ? lessons.find((l) => l.id === csView.editLessonId) || null : null;

  const chips =
    '<div class="pill-row">' +
    courses.map((c) => `<button type="button" class="pill${!csView.newCourse && c.id === active?.id ? " on" : ""}" data-csel="${esc(c.id)}">${esc(c.title)}${c.published ? "" : " (hidden)"}</button>`).join("") +
    `<button type="button" class="pill${csView.newCourse ? " on" : ""}" id="newCourseBtn">+ New course</button></div>`;

  const courseForm =
    `<form class="card form" id="courseMetaForm" novalidate><div class="bar" style="margin:0"><h2 style="margin:0;font-size:18px">${active ? "Course details" : "New course"}</h2>` +
    (active ? `<span class="tag ${active.published ? "tag-green" : "tag-grey"}">${active.published ? "Published" : "Hidden"}</span>` : "") +
    '</div><div class="form-grid">' +
    `<label>Title *<input type="text" id="cmTitle" value="${esc(active ? active.title : "")}" maxlength="150" required></label>` +
    `<label>URL slug<input type="text" id="cmSlug" value="${esc(active ? active.slug : "")}" maxlength="80" placeholder="auto-generated if blank"></label>` +
    `<label>Price (Rs, 0 = Free)<input type="number" id="cmPrice" min="0" value="${active ? Number(active.price || 0) : 0}"></label>` +
    `<label>Access for<select id="cmDays"><option value="180"${!active || active.access_days === 180 ? " selected" : ""}>6 months (180 days)</option><option value="365"${active?.access_days === 365 ? " selected" : ""}>1 year (365 days)</option><option value="0"${active?.access_days === 0 ? " selected" : ""}>No end date</option></select></label>` +
    `<label class="wide">One line about the course (shows on the card)<input type="text" id="cmTag" value="${esc(active ? active.tagline || "" : "")}" maxlength="160" placeholder="e.g. Build and publish your own website step by step"></label>` +
    `<label>Old price (Rs, shows as cut — optional)<input type="number" id="cmOld" min="0" value="${active && active.old_price ? Number(active.old_price) : ""}" placeholder="e.g. 2500"></label>` +
    `<label>Batch starts on (optional)<input type="date" id="cmStart" value="${esc(active && active.starts_on ? String(active.starts_on).slice(0, 10) : "")}"></label>` +
    `<label class="wide">Description<textarea id="cmDesc" rows="3" maxlength="3000">${esc(active ? active.description : "")}</textarea></label>` +
    `<div class="wide"><label>Cover photo<div class="file-box">${sanitizeUrl(active?.cover_url) ? `<span class="file-preview"><img src="${esc(sanitizeUrl(active.cover_url))}" alt=""></span>` : ""
    }<input type="file" id="cmCover" accept="image/jpeg,image/png,image/webp"><small>Recommended 16:9 image</small></div></label></div>` +
    `<label class="check"><input type="checkbox" id="cmPub"${active?.published ? " checked" : ""}> Published (visible on portal)</label>` +
    '</div><div class="card-actions">' +
    '<button type="submit" class="btn btn-sm">Save</button>' +
    (active ? `<button type="button" class="btn btn-ghost btn-sm" id="togglePubCourse">${active.published ? "Hide course" : "Publish course"}</button><button type="button" class="btn btn-danger btn-sm" id="delCourseBtn">Delete course</button>` : "") +
    "</div></form>";

  const lines = (arr) => (Array.isArray(arr) ? arr.join("\n") : "");
  const pageForm = !active
    ? ""
    : !has013
      ? '<div class="card" style="margin-top:14px"><b>Course page details &amp; certificate</b><p class="muted" style="margin:4px 0 0">Run <b>database/migrations/013_learn_reviews_certificates.sql</b> in Supabase to add “What students will learn”, “Before you start”, reviews and certificates.</p></div>'
      : `<form class="card form" id="coursePageForm" style="margin-top:14px" novalidate><h2 style="margin:0;font-size:18px">Course page details — ${esc(active.title)}</h2>` +
        '<p class="muted" style="margin:0">One item per line. Empty boxes are simply not shown.</p><div class="form-grid">' +
        `<label>What students will learn<textarea id="cpLearn" rows="5" maxlength="3400" placeholder="Write HTML pages from zero&#10;Style pages with CSS">${esc(lines(active.what_you_learn))}</textarea></label>` +
        `<label>Before you start (requirements)<textarea id="cpReq" rows="5" maxlength="2000" placeholder="A laptop or phone with internet&#10;No coding needed">${esc(lines(active.requirements))}</textarea></label>` +
        `<label class="wide">Course name on the certificate (optional)<input type="text" id="cpCertTitle" maxlength="160" value="${esc(active.certificate_title || "")}" placeholder="${esc(active.title)}">` +
        "<small>Empty = the course title is used. Student name, lessons, hours and date are filled in by themselves.</small></label>" +
        `<label class="check wide cp-cert-switch"><input type="checkbox" id="cpCertOn"${active.certificate_on !== false ? " checked" : ""}> <span><b>🎓 Certificate when finished</b><small class="muted">Students who finish every lesson get a certificate with an ID and QR.</small></span></label>` +
        '</div><div class="card-actions"><button type="submit" class="btn btn-sm">Save</button></div></form>';

  const courseName = Object.fromEntries(courses.map((c) => [c.id, c.title]));
  const stars = (n) => `<span style="color:#d97706">${"★".repeat(n)}</span><span style="color:#d4d4dc">${"★".repeat(5 - n)}</span>`;
  const reviewSection = !has013
    ? ""
    : `<div class="card" style="margin-top:18px"><h2 style="margin:0 0 4px;font-size:18px">⭐ Reviews (${reviews.length})</h2>` +
      '<p class="muted" style="margin:0 0 6px">New reviews show at once. Hide anything rude or spam.</p>' +
      (reviews.length
        ? '<div class="rv-admin">' +
          reviews
            .map(
              (r) =>
                `<div class="rv-admin-row"><div class="grow"><b>${esc(r.name || r.email || "Student")}</b> <small class="muted">· ${esc(courseName[r.course_id] || "Course")} · ${esc(fmtDate(r.created_at))}</small><br>${stars(Number(r.stars))}` +
                `${r.body ? `<p>${esc(r.body)}</p>` : ""}</div><span class="card-actions">${r.hidden ? '<span class="tag tag-grey">Hidden</span>' : ""}` +
                `<button type="button" class="btn btn-ghost btn-sm" data-rvhide="${esc(r.id)}" data-hidden="${r.hidden ? 1 : 0}">${r.hidden ? "Show" : "Hide"}</button>` +
                `<button type="button" class="btn btn-danger btn-sm" data-rvdel="${esc(r.id)}">Delete</button></span></div>`
            )
            .join("") +
          "</div>"
        : '<p class="muted" style="margin:0">No reviews yet.</p>') +
      "</div>";
  const certSection = !has013
    ? ""
    : `<div class="card" style="margin-top:18px"><h2 style="margin:0 0 4px;font-size:18px">🎓 Certificates given (${certs.length})</h2>` +
      (certs.length
        ? '<div class="rv-admin">' +
          certs
            .map(
              (c) =>
                `<div class="rv-admin-row"><span class="grow"><b>${esc(c.student_name)}</b> · ${esc(c.course_title)}</span>` +
                `<a class="muted" href="/learn.html?verify=${encodeURIComponent(c.code)}" target="_blank" rel="noopener">${esc(c.code)}</a><span class="muted">${esc(fmtDate(c.issued_at))}</span></div>`
            )
            .join("") +
          "</div>"
        : '<p class="muted" style="margin:0">None yet — a certificate is made when a student finishes every lesson.</p>') +
      "</div>";

  let lessonSection = "";
  if (active) {
    const ytBanner =
      '<div class="portal-tip"><b>🔒 My video:</b> on YouTube set it to <b>Unlisted</b> (not Private — Private videos cannot play on a website). ' +
      "<b>🌐 Other channel:</b> paste their public video link — it plays for everyone, free, with their channel name.</div>";
    const src = csView.source || (editingLesson && editingLesson.source === "other" ? "other" : "own");
    const chName = csView.channelName || (editingLesson ? editingLesson.channel_name || "" : "");
    const chUrl = csView.channelUrl || (editingLesson ? editingLesson.channel_url || "" : "");
    const lessonForm =
      `<form class="card form" id="lessonForm" style="margin-top:14px" novalidate><h2 style="margin:0;font-size:18px">${editingLesson ? "Edit lesson" : "Add a lesson"}</h2>` +
      '<div class="form-grid">' +
      `<label>Chapter<div style="display:flex;gap:8px"><select id="lsChap"><option value="">— No chapter —</option>${chapters.map((ch) => `<option value="${esc(ch.id)}"${editingLesson?.chapter_id === ch.id ? " selected" : ""}>${esc(ch.title)}</option>`).join("")}</select><button type="button" class="btn btn-ghost btn-sm" id="addChapToggle">+ New chapter</button></div></label>` +
      `<label>Type<select id="lsKind"><option value="video"${!editingLesson || editingLesson.kind === "video" ? " selected" : ""}>🎬 YouTube video</option><option value="pdf"${editingLesson?.kind === "pdf" ? " selected" : ""}>📄 PDF / Assignment</option></select></label>` +
      `<label class="wide">Lesson title *<input type="text" id="lsTitle" value="${esc(editingLesson ? editingLesson.title : "")}" maxlength="180" required></label>` +
      `<div class="wide" id="lsSrcWrap"${editingLesson?.kind === "pdf" ? " hidden" : ""}><b class="ls-src-title">Whose video is this?</b><div class="ls-src">` +
      `<label class="ls-src-opt${src === "own" ? " on" : ""}"><input type="radio" name="lsSrc" value="own"${src === "own" ? " checked" : ""}><span><b>🔒 My video (private)</b><small>Unlisted on my YouTube. Our player + student email. Log in + course needed. Can be paid.</small></span></label>` +
      `<label class="ls-src-opt${src === "other" ? " on" : ""}"><input type="radio" name="lsSrc" value="other"${src === "other" ? " checked" : ""}><span><b>🌐 Other channel (public)</b><small>A public YouTube video by someone else. Anyone can watch without log in. Always Free, with their name and link.</small></span></label></div></div>` +
      `<div class="wide" id="lsChanWrap"${src === "other" && editingLesson?.kind !== "pdf" ? "" : " hidden"}><div class="form-grid" style="margin:0">` +
      `<label>Channel name (shown as credit) *<input type="text" id="lsChName" value="${esc(chName)}" maxlength="100" placeholder="e.g. Code with Tayari"></label>` +
      `<label>Channel link<input type="url" id="lsChUrl" value="${esc(chUrl)}" maxlength="300" placeholder="https://www.youtube.com/@..."></label></div>` +
      '<small class="muted">Tip: press “Check video” — the channel name and link fill in by themselves.</small></div>' +
      `<div class="wide" id="lsVideoWrap"${editingLesson?.kind === "pdf" ? " hidden" : ""}><label>YouTube link<div style="display:flex;gap:8px;flex-wrap:wrap"><input type="text" id="lsYt" value="${esc(editingLesson && editingLesson.youtube_id ? "https://youtu.be/" + editingLesson.youtube_id : "")}" placeholder="https://youtu.be/... or watch?v=..." style="flex:1;min-width:200px"><button type="button" class="btn btn-ghost btn-sm" id="checkYtBtn">Check video</button></div><small id="ytCheckMsg">${esc(csView.ytStatus)}</small></label></div>` +
      `<div class="wide" id="lsPdfWrap"${editingLesson?.kind === "pdf" ? "" : " hidden"}><label>PDF or Image (up to 20 MB)<input type="file" id="lsPdfFile" accept="application/pdf,image/jpeg,image/png,image/webp"><small>${editingLesson?.file_path ? "Current file: " + esc(editingLesson.file_path) : "Stored privately in course-files bucket"}</small></label></div>` +
      `<label>Duration (MM:SS or seconds)<input type="text" id="lsDur" value="${editingLesson ? esc(fmtTime(editingLesson.duration_sec)) : ""}" placeholder="e.g. 12:44"></label>` +
      `<label class="check" id="lsFreeWrap"${src === "other" ? " hidden" : ""}><input type="checkbox" id="lsFree"${editingLesson?.free_preview ? " checked" : ""}> Free preview (anyone logged in can watch)</label>` +
      '</div><div class="card-actions">' +
      `<button type="submit" class="btn btn-sm">${editingLesson ? "Save changes" : "Add lesson"}</button>` +
      (editingLesson ? '<button type="button" class="btn btn-ghost btn-sm" id="cancelEditLesson">Cancel</button>' : "") +
      "</div></form>";

    const chapCard = (chap, list) =>
      `<div class="card" style="margin-top:14px"><div class="bar" style="margin:0 0 10px"><h3 style="margin:0;font-size:16px">${esc(chap ? chap.title : "Other lessons")}</h3>` +
      (chap ? `<button type="button" class="btn btn-danger btn-sm" data-delchap="${esc(chap.id)}">Delete chapter</button>` : "") +
      `</div>` +
      (list.length
        ? `<ul class="study-files" data-draglist="${esc(chap ? chap.id : "none")}">` +
        list
          .map(
            (l) =>
              `<li class="drag-row" draggable="true" data-lid="${esc(l.id)}">` +
              '<span class="drag-handle" title="Drag to reorder">⋮⋮</span>' +
              `<span class="study-type">${l.kind === "pdf" ? "PDF" : "Video"}</span>` +
              `<span class="grow"><b>${esc(l.title)}</b><small class="muted">${l.kind === "pdf" ? "Private file" : l.source === "other" ? "YouTube · " + esc(l.channel_name || "other channel") : esc(fmtTime(l.duration_sec))}</small>` +
              (l.source === "other" && l.kind === "video"
                ? ' <span class="tag tag-blue">🌐 Public</span>'
                : l.free_preview
                  ? ' <span class="tag tag-green">Free</span>'
                  : ' <span class="tag tag-grey">🔒 Private</span>') +
              "</span>" +
              `<span class="card-actions">` +
              (l.kind === "pdf" ? `<button type="button" class="btn btn-ghost btn-sm" data-viewlpdf="${esc(l.id)}">View</button>` : "") +
              `<button type="button" class="btn btn-ghost btn-sm" data-editl="${esc(l.id)}">Edit</button>` +
              `<button type="button" class="btn btn-danger btn-sm" data-dell="${esc(l.id)}">Delete</button></span></li>`
          )
          .join("") +
        "</ul>"
        : '<p class="muted" style="margin:0">No lessons in this chapter yet.</p>') +
      "</div>";

    const unassigned = lessons.filter((l) => !l.chapter_id);
    lessonSection =
      `<div style="margin-top:14px">${ytBanner}${lessonForm}` +
      chapters.map((ch) => chapCard(ch, lessons.filter((l) => l.chapter_id === ch.id))).join("") +
      (unassigned.length ? chapCard(null, unassigned) : "") +
      "</div>";
  }

  const faqSection =
    '<div class="card" style="margin-top:18px"><h2 style="margin:0 0 4px;font-size:18px">❓ FAQ on the Learn page</h2>' +
    (faqs === null
      ? '<p class="muted" style="margin:0">Run <b>database/migrations/011_learn_public.sql</b> in Supabase to add questions here.</p></div>'
      : '<p class="muted" style="margin:0 0 10px">Shown at the bottom of the Learn page. Drag ⋮⋮ to change the order.</p>' +
        (faqs.length
          ? '<ul class="study-files" data-faqlist="1">' +
            faqs
              .map(
                (f) =>
                  `<li class="drag-row" draggable="true" data-fid="${esc(f.id)}"><span class="drag-handle" title="Drag to reorder">⋮⋮</span>` +
                  `<span class="grow"><b>${esc(f.question)}</b><small class="muted faq-ans">${esc(f.answer)}</small></span>` +
                  `<span class="card-actions"><button type="button" class="btn btn-ghost btn-sm" data-editfaq="${esc(f.id)}">Edit</button><button type="button" class="btn btn-danger btn-sm" data-delfaq="${esc(f.id)}">Delete</button></span></li>`
              )
              .join("") +
            "</ul>"
          : '<p class="muted">No questions yet.</p>') +
        (() => {
          const ef = csView.editFaqId ? faqs.find((f) => f.id === csView.editFaqId) : null;
          return (
            '<form class="form" id="faqForm" novalidate style="margin-top:12px"><div class="form-grid">' +
            `<label class="wide">Question *<input type="text" id="fqQ" maxlength="200" value="${esc(ef ? ef.question : "")}" placeholder="e.g. Do I need to log in to watch?"></label>` +
            `<label class="wide">Answer *<textarea id="fqA" rows="3" maxlength="1500" placeholder="Short, simple answer">${esc(ef ? ef.answer : "")}</textarea></label>` +
            '</div><div class="card-actions">' +
            `<button type="submit" class="btn btn-sm">${ef ? "Save question" : "+ Add question"}</button>` +
            (ef ? '<button type="button" class="btn btn-ghost btn-sm" id="cancelFaq">Cancel</button>' : "") +
            "</div></form>"
          );
        })() +
        "</div>");

  content().innerHTML = chips + courseForm + pageForm + lessonSection + faqSection + reviewSection + certSection;
  const again = () => showPortalCourses(ctx);

  const cmf = document.getElementById("courseMetaForm");
  cmf.onsubmit = async (e) => {
    e.preventDefault();
    try {
      let coverUrl = active ? active.cover_url : "";
      const file = document.getElementById("cmCover").files[0];
      if (file) {
        const up = await uploadToBucket(api, "portfolio-images", file, false);
        coverUrl = up.url;
      }
      const saved = await api("/api/admin?portal=save-course", "POST", {
        ...(active ? { id: active.id, sort: active.sort } : { sort: courses.length + 1 }),
        title: document.getElementById("cmTitle").value.trim(),
        slug: document.getElementById("cmSlug").value.trim(),
        description: document.getElementById("cmDesc").value.trim(),
        price: Number(document.getElementById("cmPrice").value || 0),
        tagline: document.getElementById("cmTag").value.trim(),
        old_price: Number(document.getElementById("cmOld").value || 0),
        starts_on: document.getElementById("cmStart").value || "",
        access_days: Number(document.getElementById("cmDays").value),
        published: document.getElementById("cmPub").checked,
        cover_url: coverUrl
      });
      csView.newCourse = false;
      csView.courseId = saved.id;
      toast("Course saved ✓");
      again();
    } catch (err) {
      toast(err.message, true);
    }
  };

  const cpf = document.getElementById("coursePageForm");
  if (cpf) {
    cpf.onsubmit = async (e) => {
      e.preventDefault();
      const toList = (id) => document.getElementById(id).value.split("\n").map((x) => x.trim()).filter(Boolean);
      try {
        await api("/api/admin?portal=save-course", "POST", {
          ...active,
          what_you_learn: toList("cpLearn"),
          requirements: toList("cpReq"),
          certificate_title: document.getElementById("cpCertTitle").value.trim(),
          certificate_on: document.getElementById("cpCertOn").checked
        });
        toast("Course page saved ✓");
        again();
      } catch (err) {
        toast(err.message, true);
      }
    };
  }

  const lf = document.getElementById("lessonForm");
  if (lf) {
    const srcNow = () => (document.querySelector('input[name="lsSrc"]:checked') || {}).value || "own";
    const showSrc = () => {
      const isPdf = document.getElementById("lsKind").value === "pdf";
      const other = !isPdf && srcNow() === "other";
      document.getElementById("lsSrcWrap").hidden = isPdf;
      document.getElementById("lsChanWrap").hidden = !other;
      document.getElementById("lsFreeWrap").hidden = other;
      document.querySelectorAll(".ls-src-opt").forEach((o) => o.classList.toggle("on", o.querySelector("input").checked));
    };
    document.querySelectorAll('input[name="lsSrc"]').forEach((r) => (r.onchange = showSrc));
    document.getElementById("lsKind").onchange = (e) => {
      const isPdf = e.target.value === "pdf";
      document.getElementById("lsVideoWrap").hidden = isPdf;
      document.getElementById("lsPdfWrap").hidden = !isPdf;
      showSrc();
    };
    document.getElementById("addChapToggle").onclick = async () => {
      const title = prompt("New chapter name (e.g. Module 1 — Basics):");
      if (!title || !title.trim()) return;
      try {
        await api("/api/admin?portal=save-chapter", "POST", { course_id: active.id, title: title.trim(), sort: chapters.length + 1 });
        toast("Chapter added ✓");
        again();
      } catch (err) {
        toast(err.message, true);
      }
    };
    document.getElementById("checkYtBtn").onclick = async () => {
      const msgEl = document.getElementById("ytCheckMsg");
      msgEl.textContent = "Checking YouTube…";
      try {
        const r = await api("/api/admin?portal=check-youtube", "POST", { url: document.getElementById("lsYt").value.trim() });
        csView.ytStatus = r.found ? `✓ Video found: ${r.title}${r.channel_name ? " · by " + r.channel_name : ""}` : r.error;
        msgEl.textContent = csView.ytStatus;
        // other channel: fill in the credit by itself (only empty boxes)
        if (r.found && srcNow() === "other") {
          const n = document.getElementById("lsChName");
          const u = document.getElementById("lsChUrl");
          if (n && !n.value.trim() && r.channel_name) n.value = r.channel_name;
          if (u && !u.value.trim() && r.channel_url) u.value = r.channel_url;
        }
        const t = document.getElementById("lsTitle");
        if (r.found && t && !t.value.trim() && r.title) t.value = r.title.slice(0, 180);
        msgEl.className = r.found ? "form-ok" : "form-error";
      } catch (err) {
        msgEl.textContent = err.message;
        msgEl.className = "form-error";
      }
    };
    lf.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const kind = document.getElementById("lsKind").value;
        let filePath = editingLesson ? editingLesson.file_path : "";
        if (kind === "pdf") {
          const f = document.getElementById("lsPdfFile").files[0];
          if (f) {
            const up = await uploadToBucket(api, "course-files", f, true);
            filePath = up.path;
          }
        }
        const source = kind === "video" ? srcNow() : "own";
        await api("/api/admin?portal=save-lesson", "POST", {
          ...(editingLesson ? { id: editingLesson.id, sort: editingLesson.sort } : { sort: lessons.length + 1 }),
          source,
          channel_name: source === "other" ? document.getElementById("lsChName").value.trim() : "",
          channel_url: source === "other" ? document.getElementById("lsChUrl").value.trim() : "",
          course_id: active.id,
          chapter_id: document.getElementById("lsChap").value || null,
          title: document.getElementById("lsTitle").value.trim(),
          kind,
          youtube_url: kind === "video" ? document.getElementById("lsYt").value.trim() : "",
          file_path: filePath,
          duration_sec: parseDurationInput(document.getElementById("lsDur").value),
          free_preview: source === "other" ? true : document.getElementById("lsFree").checked
        });
        csView.editLessonId = "";
        csView.ytStatus = "";
        csView.source = "";
        csView.channelName = "";
        csView.channelUrl = "";
        toast("Lesson saved ✓");
        again();
      } catch (err) {
        toast(err.message, true);
      }
    };
  }

  const fqf = document.getElementById("faqForm");
  if (fqf) {
    fqf.onsubmit = async (e) => {
      e.preventDefault();
      try {
        const ef = csView.editFaqId ? (faqs || []).find((f) => f.id === csView.editFaqId) : null;
        await api("/api/admin?portal=save-faq", "POST", {
          ...(ef ? { id: ef.id, sort: ef.sort, published: ef.published } : { sort: (faqs || []).length + 1 }),
          question: document.getElementById("fqQ").value.trim(),
          answer: document.getElementById("fqA").value.trim()
        });
        csView.editFaqId = "";
        toast("Question saved ✓");
        again();
      } catch (err) {
        toast(err.message, true);
      }
    };
  }
  const faqUl = content().querySelector("[data-faqlist]");
  if (faqUl) {
    let fDrag = "";
    faqUl.addEventListener("dragstart", (e) => {
      const li = e.target.closest("[data-fid]");
      if (li) fDrag = li.dataset.fid;
    });
    faqUl.addEventListener("dragover", (e) => {
      e.preventDefault();
      const target = e.target.closest("[data-fid]");
      if (!target || !fDrag || target.dataset.fid === fDrag) return;
      const dragged = faqUl.querySelector(`[data-fid="${fDrag}"]`);
      if (dragged) faqUl.insertBefore(dragged, target);
    });
    faqUl.addEventListener("drop", async () => {
      try {
        await api("/api/admin?portal=reorder", "POST", { table: "learn_faq", ids: Array.from(faqUl.querySelectorAll("[data-fid]")).map((x) => x.dataset.fid) });
        toast("Order saved ✓");
      } catch (err) {
        toast(err.message, true);
      }
    });
  }

  // Drag-and-drop lesson sorting within chapter lists
  let dragId = "";
  content().querySelectorAll("[data-draglist]").forEach((ul) => {
    if (ul.dataset.faqlist) return;
    ul.addEventListener("dragstart", (e) => {
      const li = e.target.closest("[data-lid]");
      if (li) dragId = li.dataset.lid;
    });
    ul.addEventListener("dragover", (e) => {
      e.preventDefault();
      const target = e.target.closest("[data-lid]");
      if (!target || !dragId || target.dataset.lid === dragId) return;
      const dragged = ul.querySelector(`[data-lid="${dragId}"]`);
      if (dragged) ul.insertBefore(dragged, target);
    });
    ul.addEventListener("drop", async () => {
      const ids = Array.from(ul.querySelectorAll("[data-lid]")).map((el) => el.dataset.lid);
      try {
        await api("/api/admin?portal=reorder", "POST", { table: "course_lessons", ids });
        toast("Order saved ✓");
      } catch (err) {
        toast(err.message, true);
      }
    });
  });

  content().onclick = async (e) => {
    const el = (sel) => e.target.closest(sel);
    try {
      if (el("[data-csel]")) {
        csView.newCourse = false;
        csView.editLessonId = "";
        csView.courseId = el("[data-csel]").dataset.csel;
        return again();
      }
      if (e.target.id === "newCourseBtn") {
        csView.newCourse = true;
        csView.editLessonId = "";
        return again();
      }
      if (e.target.id === "togglePubCourse" && active) {
        await api("/api/admin?portal=save-course", "POST", { ...active, published: !active.published });
        toast(active.published ? "Course hidden" : "Course published ✓");
        return again();
      }
      if (e.target.id === "delCourseBtn" && active) {
        if (!confirm(`Delete "${active.title}" and all its chapters and lessons?`)) return;
        await api("/api/admin?portal=delete-course", "POST", { id: active.id });
        csView.courseId = "";
        toast("Course deleted");
        return again();
      }
      if (e.target.id === "cancelEditLesson") {
        csView.editLessonId = "";
        return again();
      }
      if (el("[data-editl]")) {
        csView.editLessonId = el("[data-editl]").dataset.editl;
        csView.source = "";
        csView.channelName = "";
        csView.channelUrl = "";
        return again();
      }
      if (el("[data-rvhide]")) {
        const b = el("[data-rvhide]");
        await api("/api/admin?portal=review-hide", "POST", { id: b.dataset.rvhide, hidden: b.dataset.hidden !== "1" });
        toast(b.dataset.hidden === "1" ? "Review shown ✓" : "Review hidden");
        return again();
      }
      if (el("[data-rvdel]")) {
        if (!confirm("Delete this review?")) return;
        await api("/api/admin?portal=review-delete", "POST", { id: el("[data-rvdel]").dataset.rvdel });
        toast("Review deleted");
        return again();
      }
      if (el("[data-editfaq]")) {
        csView.editFaqId = el("[data-editfaq]").dataset.editfaq;
        return again();
      }
      if (e.target.id === "cancelFaq") {
        csView.editFaqId = "";
        return again();
      }
      if (el("[data-delfaq]")) {
        if (!confirm("Delete this question?")) return;
        await api("/api/admin?portal=delete-faq", "POST", { id: el("[data-delfaq]").dataset.delfaq });
        if (csView.editFaqId === el("[data-delfaq]").dataset.delfaq) csView.editFaqId = "";
        toast("Question deleted");
        return again();
      }
      if (el("[data-dell]")) {
        if (!confirm("Delete this lesson?")) return;
        await api("/api/admin?portal=delete-lesson", "POST", { id: el("[data-dell]").dataset.dell });
        toast("Lesson deleted");
        return again();
      }
      if (el("[data-delchap]")) {
        if (!confirm("Delete this chapter and its lessons?")) return;
        await api("/api/admin?portal=delete-chapter", "POST", { id: el("[data-delchap]").dataset.delchap });
        toast("Chapter deleted");
        return again();
      }
      if (el("[data-viewlpdf]")) {
        const win = window.open("", "_blank");
        const r = await api("/api/admin?portal=lesson-file-link", "POST", { id: el("[data-viewlpdf]").dataset.viewlpdf });
        if (win) win.location.href = r.url;
        return;
      }
    } catch (err) {
      toast(err.message, true);
    }
  };
}
