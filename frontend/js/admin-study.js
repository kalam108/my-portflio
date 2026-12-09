// =========================================
// Admin → Study Notes
// On/off switch, files per semester (Notes / Final Exam Questions / Lab Reports),
// subjects, and access requests (approve → code for ONE semester, ONE device).
// =========================================

import { escapeHtml as esc } from "./components/utils.js";

const KINDS = [
  ["notes", "📘 Notes"],
  ["questions", "📝 Final Exam Questions"],
  ["lab", "🧪 Lab Reports"]
];
const EXPIRY = [
  [180, "6 months"],
  [30, "30 days"],
  [0, "No end date"]
];
const MAX_STUDY_BYTES = 20 * 1024 * 1024;
const TYPES = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

const view = { tab: "requests", sem: 1, reqFilter: "pending", editSubject: "" };
let lastCode = null; // shown once right after approving

function fmtDate(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return iso.slice(0, 10);
  }
}

function waLink(contact, text) {
  const digits = String(contact || "").replace(/\D/g, "");
  if (digits.length < 7) return "";
  const num = digits.length === 10 ? "977" + digits : digits;
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}

function codeMessage(r, code) {
  const site = window.location.origin;
  return (
    `Hi ${r.name}, your code for BCA Semester ${r.semester} notes, questions and lab reports:\n\n${code}\n\n` +
    `Open ${site}/?notes=${r.semester} → "I have a code".\nThe code works on one phone or computer only.`
  );
}

async function uploadStudyFile(api, file) {
  const type = TYPES[file.type];
  if (!type) throw new Error("Only PDF, JPG, PNG or WebP files.");
  if (file.size > MAX_STUDY_BYTES) {
    throw new Error(`File is ${(file.size / 1048576).toFixed(1)} MB. The limit is 20 MB.`);
  }
  const signed = await api("/api/upload?action=sign", "POST", { bucket: "study-notes", size: file.size, type: file.type });
  const put = await fetch(signed.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
  if (!put.ok) throw new Error(`Upload failed (${put.status}). Please try again.`);
  return api("/api/upload?action=verify", "POST", { bucket: "study-notes", path: signed.path });
}

function watermarkCard(on, text, qrOn) {
  const t = text || "Kalam";
  return (
    `<div class="card study-wm${on ? " on" : ""}">` +
    '<div class="study-switch-row">' +
    `<div><b>💧 Watermark on notes</b><p class="muted">${
      on
        ? "ON — every page of Notes and Exam Questions shows the student's name + code, so a screenshot can be traced."
        : "OFF — pages open without the watermark. Right-click, save and print stay blocked."
    }</p></div>` +
    `<label class="toggle"><input type="checkbox" id="studyWm"${on ? " checked" : ""}><span aria-hidden="true"></span><span class="sr-only">Watermark on notes</span></label></div>` +
    '<form class="study-wm-form" id="studyWmForm" novalidate><label for="studyWmText">Your words at the end</label>' +
    `<div class="study-subject-row"><input type="text" id="studyWmText" maxlength="40" value="${esc(t)}" placeholder="e.g. Kalam · kalam.com.np"><button type="submit" class="btn">Save</button></div>` +
    `<p class="muted study-wm-preview">Preview: <b>Sita Rai · KLM-…WXYZ · ${esc(t)}</b></p></form>` +
    '<div class="study-switch-row study-qr-row">' +
    `<div><b>🔍 Hidden QR mark</b><p class="muted">${
      qrOn
        ? "ON — a small, faint QR sits in the corner of every page. Scan it from a shared screenshot, then paste what it says in “Who shared this?” (Requests tab)."
        : "OFF — no QR mark on the pages."
    }</p></div>` +
    `<label class="toggle"><input type="checkbox" id="studyQr"${qrOn ? " checked" : ""}><span aria-hidden="true"></span><span class="sr-only">Hidden QR mark</span></label></div></div>`
  );
}

function switchCard(on) {
  return (
    `<div class="card study-switch${on ? " on" : ""}">` +
    `<div><b>📚 Notes button on the website</b><p class="muted">${
      on
        ? "ON — visitors see the 📚 button next to dark mode and can ask for access."
        : "OFF — the button is hidden and no code opens anything. Upload files first, then switch it on."
    }</p></div>` +
    `<label class="toggle"><input type="checkbox" id="studyOn"${on ? " checked" : ""}><span aria-hidden="true"></span><span class="sr-only">Show Notes on website</span></label></div>`
  );
}

function tabsHtml(pending) {
  const t = (k, label) => `<button type="button" class="pill${view.tab === k ? " on" : ""}" data-stab="${k}">${label}</button>`;
  return `<div class="pill-row">${t("requests", "Requests" + (pending ? " " + pending : ""))}${t("files", "Files")}${t("subjects", "Subjects")}</div>`;
}

function semPills() {
  return (
    '<div class="pill-row study-sems">' +
    [1, 2, 3, 4, 5, 6, 7, 8]
      .map((n) => `<button type="button" class="pill${view.sem === n ? " on" : ""}" data-ssem="${n}">Sem ${n}</button>`)
      .join("") +
    "</div>"
  );
}

// "Who shared this?" — paste the text of the QR mark (KN:<request id>) from a shared screenshot
function whoSharedHtml(list) {
  const found = view.find ? list.find((r) => r.id === view.find) : null;
  return (
    '<form class="card study-who" id="whoForm" novalidate><b>🔍 Who shared this?</b>' +
    '<p class="muted">Scan the small QR in the corner of a shared screenshot with your phone camera, then paste what it says.</p>' +
    `<div class="study-subject-row"><input type="text" id="whoText" placeholder="KN:…" value="${esc(view.findText || "")}" aria-label="Text from the QR mark"><button type="submit" class="btn">Find</button></div>` +
    (view.findText
      ? found
        ? `<p class="study-who-hit">It was opened with the code of <b>${esc(found.name)}</b> · ${esc(found.contact)} · Semester ${found.semester} (code …${esc(found.code_last4 || "")}). You can turn that code off below.</p>`
        : '<p class="form-error" role="alert">No request matches this QR. Check that you copied all of it.</p>'
      : "") +
    "</form>"
  );
}

function requestsHtml(list) {
  if (view.find && list.some((r) => r.id === view.find)) {
    const one = list.filter((r) => r.id === view.find);
    return whoSharedHtml(list) + requestsListHtml(one, true);
  }
  return whoSharedHtml(list) + requestsListHtml(list, false);
}

function requestsListHtml(list, single) {
  const f = single ? "all" : view.reqFilter;
  const groups = [
    ["pending", "Waiting"],
    ["approved", "Approved"],
    ["closed", "Rejected / turned off"],
    ["all", "All"]
  ];
  const match = (r) =>
    f === "all" || (f === "closed" ? r.status === "rejected" || r.status === "revoked" : r.status === f);
  const count = (k) => list.filter((r) => (k === "all" ? true : k === "closed" ? r.status === "rejected" || r.status === "revoked" : r.status === k)).length;
  let html = single
    ? '<div class="pill-row"><button type="button" class="pill" data-clearfind="1">← Show all requests</button></div>'
    : '<div class="pill-row">' +
      groups.map(([k, l]) => `<button type="button" class="pill${f === k ? " on" : ""}" data-rfilter="${k}">${l}${count(k) ? " " + count(k) : ""}</button>`).join("") +
      "</div>";

  if (lastCode) {
    const wa = waLink(lastCode.contact, codeMessage(lastCode, lastCode.code));
    const mail = /@/.test(lastCode.contact)
      ? `mailto:${encodeURIComponent(lastCode.contact)}?subject=${encodeURIComponent("Your BCA notes code")}&body=${encodeURIComponent(codeMessage(lastCode, lastCode.code))}`
      : "";
    html +=
      `<div class="card study-code-card"><p class="muted">Code for <b>${esc(lastCode.name)}</b> · Semester ${lastCode.semester}${lastCode.expires_at ? " · until " + esc(fmtDate(lastCode.expires_at)) : " · no end date"}</p>` +
      `<div class="study-code">${esc(lastCode.code)}</div>` +
      '<p class="muted">Send it now — it is shown only this once. It opens one semester on one phone or computer.</p>' +
      `<div class="card-actions"><button type="button" class="btn btn-sm" data-copy="1">Copy code</button>` +
      (wa ? `<a class="btn btn-sm btn-wa" href="${esc(wa)}" target="_blank" rel="noopener">Send on WhatsApp</a>` : "") +
      (mail ? `<a class="btn btn-ghost btn-sm" href="${esc(mail)}">Send by email</a>` : "") +
      '<button type="button" class="btn btn-ghost btn-sm" data-hidecode="1">Done</button></div></div>';
  }

  const rows = list.filter(match);
  if (!rows.length) return html + '<div class="card empty">No requests here.</div>';
  return (
    html +
    '<ul class="list">' +
    rows
      .map((r) => {
        const tag =
          r.status === "pending"
            ? '<span class="tag tag-orange">Waiting</span>'
            : r.status === "approved"
            ? '<span class="tag tag-green">Approved</span>'
            : `<span class="tag tag-grey">${r.status === "revoked" ? "Turned off" : "Rejected"}</span>`;
        const expired = r.status === "approved" && r.expires_at && new Date(r.expires_at) < new Date();
        const info =
          `<div class="info-grid"><div><span>Semester</span><b>Semester ${r.semester}</b></div>` +
          `<div><span>Contact</span><b>${esc(r.contact)}</b></div>` +
          `<div><span>College</span><b>${esc(r.college || "—")}</b></div>` +
          (r.status === "approved"
            ? `<div><span>Code</span><b>…${esc(r.code_last4)}${expired ? " (expired)" : ""}</b></div>` +
              `<div><span>Ends</span><b>${r.expires_at ? esc(fmtDate(r.expires_at)) : "No end date"}</b></div>` +
              `<div><span>Device</span><b>${r.device_at ? "Linked " + esc(fmtDate(r.device_at)) : "Not used yet"}</b></div>`
            : "") +
          "</div>";
        const expirySel = `<select aria-label="Code works for" data-expiry="${r.id}" style="width:auto;min-height:38px">${EXPIRY.map(([d, l]) => `<option value="${d}">${l}</option>`).join("")}</select>`;
        let actions = "";
        if (r.status === "pending") {
          actions = `${expirySel}<button type="button" class="btn btn-sm" data-approve="${r.id}">Approve → make code</button><button type="button" class="btn btn-ghost btn-sm" data-reject="${r.id}">Reject</button>`;
        } else if (r.status === "approved") {
          actions =
            (r.device_at ? `<button type="button" class="btn btn-ghost btn-sm" data-reset="${r.id}" title="Use when the student got a new phone">Reset device</button>` : "") +
            `${expirySel}<button type="button" class="btn btn-ghost btn-sm" data-approve="${r.id}">New code</button>` +
            `<button type="button" class="btn btn-danger btn-sm" data-revoke="${r.id}">Turn off code</button>`;
        } else {
          actions = `${expirySel}<button type="button" class="btn btn-ghost btn-sm" data-approve="${r.id}">Approve again</button>`;
        }
        return (
          `<li class="card inbox-item${r.status === "pending" ? " new" : ""}">` +
          `<div class="bar" style="margin:0"><div><b>${esc(r.name)}</b> ${tag}</div><span class="muted">${esc(fmtDate(r.created_at))}</span></div>` +
          info +
          (r.note ? `<p class="pre">${esc(r.note)}</p>` : "") +
          `<div class="card-actions study-actions">${actions}<button type="button" class="btn btn-danger btn-sm" data-sdel="study_access" data-id="${r.id}">Delete</button></div></li>`
        );
      })
      .join("") +
    "</ul>"
  );
}

function filesHtml(files, subjects) {
  const subs = subjects.filter((s) => s.semester === view.sem);
  const subName = {};
  subjects.forEach((s) => (subName[s.id] = s.name));
  const form =
    `<form class="card form" id="studyUpload" novalidate><h2 style="margin:0;font-size:18px">Upload to Semester ${view.sem}</h2>` +
    '<div class="form-grid">' +
    `<label>Type<select id="suKind">${KINDS.map(([k, l]) => `<option value="${k}">${l}</option>`).join("")}</select></label>` +
    `<label>Subject<select id="suSubject"><option value="">— No subject —</option>${subs.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("")}</select>` +
    `<small>${subs.length ? "" : "Add subjects in the “Subjects” tab."}</small></label>` +
    `<label>Unit<select id="suUnit"><option value="">— Not one unit (syllabus, full paper…) —</option>${Array.from({ length: 20 }, (_, i) => `<option value="${i + 1}">Unit ${i + 1}</option>`).join("")}</select></label>` +
    '<label>Title *<input type="text" id="suTitle" maxlength="150" placeholder="e.g. Introduction to Data Structures"></label>' +
    '<label>Exam year<input type="text" id="suYear" maxlength="20" placeholder="e.g. 2081 (for questions)"></label>' +
    '<label class="wide">File (PDF or photo, up to 20 MB) *<input type="file" id="suFile" accept="application/pdf,image/jpeg,image/png,image/webp"><small>Files stay private. Visitors open them only with an approved code.</small></label>' +
    "</div>" +
    '<p class="form-error" id="suError" role="alert"></p>' +
    '<div class="form-actions"><button type="submit" class="btn" id="suBtn">Upload</button></div></form>';
  const mine = files.filter((f) => f.semester === view.sem);
  const groups = KINDS.map(([k, label]) => {
    const list = mine
      .filter((f) => f.kind === k)
      .sort((a, b) => String(subName[a.subject_id] || "~").localeCompare(String(subName[b.subject_id] || "~")) || (a.unit || 99) - (b.unit || 99));
    return (
      `<div class="card"><h3 style="margin:0 0 10px;font-size:16px">${label} <span class="tag tag-purple">${list.length}</span></h3>` +
      (list.length
        ? '<ul class="study-files">' +
          list
            .map(
              (f) =>
                `<li><span class="study-type">${f.file_type === "pdf" ? "PDF" : "Photo"}</span>` +
                `<span class="grow"><b>${f.unit ? `Unit ${Number(f.unit)} — ` : ""}${esc(f.title)}</b><small class="muted">${esc([subName[f.subject_id], f.exam_year].filter(Boolean).join(" · ") || "—")}${f.published ? "" : " · hidden"}</small></span>` +
                `<span class="card-actions"><button type="button" class="btn btn-ghost btn-sm" data-preview="${f.id}">View</button>` +
                `<button type="button" class="btn btn-ghost btn-sm" data-pub="${f.id}" data-val="${!f.published}">${f.published ? "Hide" : "Show"}</button>` +
                `<button type="button" class="btn btn-danger btn-sm" data-sdel="study_files" data-id="${f.id}">Delete</button></span></li>`
            )
            .join("") +
          "</ul>"
        : '<p class="muted" style="margin:0">Nothing yet.</p>') +
      "</div>"
    );
  }).join("");
  return semPills() + form + groups;
}

function subjectsHtml(subjects, files) {
  const list = subjects.filter((s) => s.semester === view.sem);
  const count = {};
  (files || []).forEach((f) => f.subject_id && (count[f.subject_id] = (count[f.subject_id] || 0) + 1));
  const row = (s) => {
    const n = count[s.id] || 0;
    if (view.editSubject === s.id) {
      // edit mode: fix the name in place
      return (
        `<li class="ss-edit" data-sid="${s.id}"><input type="text" id="ssEditName" maxlength="100" value="${esc(s.name)}" aria-label="Subject name">` +
        '<span class="card-actions"><button type="button" class="btn btn-sm" data-ssave>Save</button><button type="button" class="btn btn-ghost btn-sm" data-scancel>Cancel</button></span>' +
        '<small class="muted ss-note">The new name shows at once on the website — files stay under this subject.</small></li>'
      );
    }
    return (
      `<li class="drag-row" draggable="true" data-sid="${s.id}"><span class="drag-handle" title="Drag to change the order">⋮⋮</span>` +
      `<span class="grow"><b>${esc(s.name)}</b><small class="muted">${n} ${n === 1 ? "file" : "files"}</small></span>` +
      `<span class="card-actions"><button type="button" class="btn btn-ghost btn-sm" data-sedit="${s.id}">✏️ Edit</button>` +
      (n
        ? `<button type="button" class="btn btn-danger btn-sm" disabled title="Move or delete its ${n} files first">Delete</button>`
        : `<button type="button" class="btn btn-danger btn-sm" data-sdel="study_subjects" data-id="${s.id}">Delete</button>`) +
      "</span></li>"
    );
  };
  return (
    semPills() +
    `<form class="card form" id="studySubject" novalidate><h2 style="margin:0;font-size:18px">Semester ${view.sem} subjects</h2>` +
    '<p class="muted" style="margin:0">Tap ✏️ Edit to fix a name. Drag ⋮⋮ to change the order. A subject with files cannot be deleted until its files move.</p>' +
    (list.length
      ? `<ul class="study-files" id="ssList">${list.map(row).join("")}</ul>`
      : '<p class="muted" style="margin:0">No subjects yet. Most BCA semesters have 5 or 6.</p>') +
    '<div class="study-subject-row"><input type="text" id="ssName" maxlength="100" placeholder="e.g. Computer Graphics" aria-label="New subject"><button type="submit" class="btn">+ Add subject</button></div>' +
    '<p class="form-error" id="ssError" role="alert"></p>' +
    "</form>"
  );
}

export async function showStudy(ctx) {
  const { api, content, toast, refreshCounts } = ctx;
  let settings;
  try {
    settings = await api("/api/admin?table=study_settings");
  } catch (err) {
    content().innerHTML = `<div class="card"><p class="form-error">${esc(err.message)}</p><p class="muted">Run <b>database/migrations/007_study_notes.sql</b> in Supabase → SQL Editor first.</p></div>`;
    return;
  }
  const [access, files, subjects] = await Promise.all([
    view.tab === "requests" ? api("/api/admin?table=study_access") : Promise.resolve([]),
    view.tab !== "requests" ? api("/api/admin?table=study_files") : Promise.resolve([]),
    view.tab !== "requests" ? api("/api/admin?table=study_subjects") : Promise.resolve([])
  ]);
  const pendingList = view.tab === "requests" ? access.filter((r) => r.status === "pending").length : 0;

  content().innerHTML =
    switchCard(Boolean(settings && settings.enabled)) +
    watermarkCard(!(settings && settings.watermark === false), settings && settings.watermark_text, !(settings && settings.watermark_qr === false)) +
    tabsHtml(pendingList) +
    (view.tab === "requests" ? requestsHtml(access) : view.tab === "files" ? filesHtml(files, subjects) : subjectsHtml(subjects, files));

  const again = () => showStudy(ctx);

  content().onchange = async (e) => {
    if (e.target.id === "studyQr") {
      try {
        await api("/api/admin?table=study_settings", "PATCH", { watermark_qr: e.target.checked });
        toast(e.target.checked ? "QR mark is ON" : "QR mark is OFF");
        again();
      } catch (err) {
        toast(/watermark/i.test(err.message) ? "Run database/migrations/010_study_watermark.sql in Supabase first." : err.message, true);
        e.target.checked = !e.target.checked;
      }
      return;
    }
    if (e.target.id === "studyWm") {
      try {
        await api("/api/admin?table=study_settings", "PATCH", { watermark: e.target.checked });
        toast(e.target.checked ? "Watermark is ON" : "Watermark is OFF");
        again();
      } catch (err) {
        toast(/watermark/i.test(err.message) ? "Run database/migrations/010_study_watermark.sql in Supabase first." : err.message, true);
        e.target.checked = !e.target.checked;
      }
      return;
    }
    if (e.target.id !== "studyOn") return;
    try {
      await api("/api/admin?table=study_settings", "PATCH", { enabled: e.target.checked });
      toast(e.target.checked ? "Notes are ON on the website" : "Notes are OFF on the website");
      again();
    } catch (err) {
      toast(err.message, true);
      e.target.checked = !e.target.checked;
    }
  };

  const wmForm = document.getElementById("studyWmForm");
  if (wmForm) {
    const input = document.getElementById("studyWmText");
    input.addEventListener("input", () => {
      wmForm.querySelector(".study-wm-preview b").textContent = `Sita Rai · KLM-…WXYZ · ${input.value.trim() || "Kalam"}`;
    });
    wmForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await api("/api/admin?table=study_settings", "PATCH", { watermark_text: input.value.trim() || "Kalam" });
        toast("Watermark words saved");
        again();
      } catch (err) {
        toast(/watermark/i.test(err.message) ? "Run database/migrations/010_study_watermark.sql in Supabase first." : err.message, true);
      }
    });
  }

  content().onclick = async (e) => {
    const el = (sel) => e.target.closest(sel);
    try {
      if (el("[data-stab]")) {
        view.tab = el("[data-stab]").dataset.stab;
        return again();
      }
      if (el("[data-ssem]")) {
        view.sem = Number(el("[data-ssem]").dataset.ssem);
        view.editSubject = "";
        return again();
      }
      if (el("[data-sedit]")) {
        view.editSubject = el("[data-sedit]").dataset.sedit;
        again();
        return;
      }
      if (el("[data-scancel]")) {
        view.editSubject = "";
        return again();
      }
      if (el("[data-ssave]")) {
        const name = document.getElementById("ssEditName").value.trim();
        if (!name) return (document.getElementById("ssError").textContent = "Write the subject name.");
        await api("/api/admin?table=study_subjects&id=" + view.editSubject, "PATCH", { name });
        view.editSubject = "";
        toast("Subject name saved ✓");
        return again();
      }
      if (el("[data-rfilter]")) {
        view.reqFilter = el("[data-rfilter]").dataset.rfilter;
        return again();
      }
      if (el("[data-clearfind]")) {
        view.find = "";
        view.findText = "";
        return again();
      }
      if (el("[data-hidecode]")) {
        lastCode = null;
        return again();
      }
      if (el("[data-copy]")) {
        try {
          await navigator.clipboard.writeText(lastCode.code);
          toast("Code copied");
        } catch {
          toast("Select the code and copy it", true);
        }
        return;
      }
      const ap = el("[data-approve]");
      if (ap) {
        const id = ap.dataset.approve;
        const sel = content().querySelector(`[data-expiry="${id}"]`);
        ap.disabled = true;
        const r = await api("/api/study?action=approve", "POST", { id, days: Number(sel ? sel.value : 180) });
        lastCode = r;
        view.reqFilter = "approved";
        toast("Approved — send the code now");
        await refreshCounts();
        return again();
      }
      const rj = el("[data-reject]");
      if (rj) {
        await api("/api/study?action=reject", "POST", { id: rj.dataset.reject });
        toast("Rejected");
        await refreshCounts();
        return again();
      }
      const rv = el("[data-revoke]");
      if (rv) {
        if (!confirm("Turn off this code? It stops working at once.")) return;
        await api("/api/study?action=revoke", "POST", { id: rv.dataset.revoke });
        toast("Code turned off");
        return again();
      }
      const rs = el("[data-reset]");
      if (rs) {
        if (!confirm("Let this code be used on a new phone or computer? The old device stops working.")) return;
        await api("/api/study?action=reset-device", "POST", { id: rs.dataset.reset });
        toast("Device reset — the next device that uses the code keeps it");
        return again();
      }
      const pv = el("[data-preview]");
      if (pv) {
        const win = window.open("", "_blank");
        const r = await api("/api/study?action=admin-file", "POST", { id: pv.dataset.preview });
        if (win) win.location.href = r.url;
        return;
      }
      const pub = el("[data-pub]");
      if (pub) {
        await api("/api/admin?table=study_files&id=" + pub.dataset.pub, "PATCH", { published: pub.dataset.val === "true" });
        toast("Saved");
        return again();
      }
      const del = el("[data-sdel]");
      if (del) {
        if (!confirm("Delete this?")) return;
        await api(`/api/admin?table=${del.dataset.sdel}&id=${del.dataset.id}`, "DELETE");
        toast("Deleted");
        await refreshCounts();
        return again();
      }
    } catch (err) {
      toast(err.message, true);
      again();
    }
  };

  const who = document.getElementById("whoForm");
  if (who) {
    who.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = document.getElementById("whoText").value.trim();
      const m = text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
      view.findText = text;
      view.find = m ? m[0].toLowerCase() : "-";
      again();
    });
  }

  const up = document.getElementById("studyUpload");
  if (up) {
    up.addEventListener("submit", async (e) => {
      e.preventDefault();
      const errEl = document.getElementById("suError");
      const title = document.getElementById("suTitle").value.trim();
      const file = document.getElementById("suFile").files[0];
      errEl.textContent = "";
      if (!title) return (errEl.textContent = "Write a title.");
      if (!file) return (errEl.textContent = "Choose a PDF or photo.");
      const btn = document.getElementById("suBtn");
      btn.disabled = true;
      btn.textContent = "Uploading…";
      try {
        const done = await uploadStudyFile(api, file);
        await api("/api/admin?table=study_files", "POST", {
          semester: view.sem,
          kind: document.getElementById("suKind").value,
          subject_id: document.getElementById("suSubject").value || null,
          title,
          exam_year: document.getElementById("suYear").value.trim(),
          unit: document.getElementById("suUnit").value || null,
          file_path: done.path,
          file_type: done.type,
          published: true,
          sort: Date.now() % 100000
        });
        toast("Uploaded ✓");
        again();
      } catch (err) {
        errEl.textContent = err.message;
        btn.disabled = false;
        btn.textContent = "Upload";
      }
    });
  }

  // edit box: focus it, Enter = Save, Esc = Cancel
  const en = document.getElementById("ssEditName");
  if (en) {
    en.focus();
    en.select();
    en.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        content().querySelector("[data-ssave]").click();
      } else if (e.key === "Escape") {
        content().querySelector("[data-scancel]").click();
      }
    });
  }

  // drag ⋮⋮ to change the order of subjects
  const ssList = document.getElementById("ssList");
  if (ssList) {
    let dragId = "";
    ssList.addEventListener("dragstart", (e) => {
      const li = e.target.closest("[data-sid]");
      if (li) dragId = li.dataset.sid;
    });
    ssList.addEventListener("dragover", (e) => {
      e.preventDefault();
      const target = e.target.closest("[data-sid]");
      if (!target || !dragId || target.dataset.sid === dragId) return;
      const dragged = ssList.querySelector(`[data-sid="${dragId}"]`);
      if (dragged) ssList.insertBefore(dragged, target);
    });
    ssList.addEventListener("drop", async (e) => {
      e.preventDefault();
      if (!dragId) return;
      dragId = "";
      const ids = Array.from(ssList.querySelectorAll("[data-sid]")).map((x) => x.dataset.sid);
      try {
        await Promise.all(ids.map((id, i) => api("/api/admin?table=study_subjects&id=" + id, "PATCH", { sort: i + 1 })));
        toast("Order saved ✓");
      } catch (err) {
        toast(err.message, true);
        again();
      }
    });
  }

  const sf = document.getElementById("studySubject");
  if (sf) {
    sf.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("ssName").value.trim();
      if (!name) return (document.getElementById("ssError").textContent = "Write the subject name.");
      try {
        await api("/api/admin?table=study_subjects", "POST", { semester: view.sem, name, published: true, sort: 1000 + (document.querySelectorAll("#ssList [data-sid]").length || 0) });
        toast("Subject added");
        again();
      } catch (err) {
        document.getElementById("ssError").textContent = err.message;
      }
    });
  }
}

