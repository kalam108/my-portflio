// =========================================
// BCA Notes popup (header 📚 button)
// Semester 1–8 → Notes / Final Exam Questions / Lab Reports.
// Titles are visible to everyone; files open only with an access code
// that Kalam approves for ONE semester, on ONE device.
// Notes + exam questions open inside the website (watermark, no save/print);
// lab reports can be downloaded.
// =========================================

import { openModal } from "./modals.js";
import { createSvgIcon, escapeHtml, showToast } from "./utils.js";

const KINDS = [
  ["notes", "📘", "Notes"],
  ["questions", "📝", "Final Exam Questions"],
  ["lab", "🧪", "Lab Reports"]
];
const BOOK_ICON =
  '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path><path d="M9 7h7M9 11h5"></path>';

let catalog = null;
let semester = 1;
let pane = "request"; // locked semester: "request" form or "code" box
let subject = ""; // "" = list of subjects, else the open subject id
let busy = false;

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") || fallback;
  } catch {
    return fallback;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // private window: the code works until the page closes
  }
}

// one random id per browser; the first device that uses a code keeps it
function deviceId() {
  let id = read("studyDevice", "");
  if (!/^[a-z0-9-]{16,64}$/i.test(id)) {
    id =
      window.crypto && crypto.randomUUID
        ? crypto.randomUUID()
        : "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 14);
    write("studyDevice", id);
  }
  return id;
}

const codes = () => read("studyCodes", {});
function saveCode(sem, code) {
  const all = codes();
  if (code) all[sem] = code;
  else delete all[sem];
  write("studyCodes", all);
}

async function call(action, body) {
  const res = await fetch("/api/study" + (action ? "?action=" + action : ""), {
    method: action ? "POST" : "GET",
    headers: action ? { "Content-Type": "application/json" } : { Accept: "application/json" },
    body: action ? JSON.stringify(body) : undefined
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const err = new Error((data && data.error) || "Could not reach the server. Please try again.");
    err.status = res.status;
    throw err;
  }
  return data;
}

const root = () => document.getElementById("notesRoot");

function tabsHtml() {
  const mine = codes();
  return (
    '<div class="notes-tabs" role="tablist" aria-label="Semester">' +
    catalog.semesters
      .map((s) => {
        const on = s.semester === semester;
        const open = Boolean(mine[s.semester]);
        return (
          `<button type="button" role="tab" class="notes-tab${on ? " on" : ""}" data-sem="${s.semester}" aria-selected="${on}">` +
          `<span>Sem ${s.semester}</span><small>${open ? "🔓" : s.files.length ? s.files.length + (s.files.length === 1 ? " file" : " files") : "—"}</small></button>`
        );
      })
      .join("") +
    "</div>"
  );
}

// one file row: "Unit 1" badge (if set), title, exam year, then Open or 🔒
function fileRow(f, unlocked) {
  const type = f.file_type === "pdf" ? "PDF" : "Photo";
  return (
    `<li class="notes-file">${f.unit ? `<span class="notes-unit">Unit ${Number(f.unit)}</span>` : `<span class="notes-type">${type}</span>`}` +
    `<span class="notes-file-text"><b>${escapeHtml(f.title)}</b>${f.exam_year ? `<small>${escapeHtml(f.exam_year)}</small>` : ""}</span>` +
    (unlocked
      ? `<button type="button" class="btn btn-sm notes-open" data-file="${escapeHtml(f.id)}">${f.kind === "lab" ? "Download" : "Open"}</button>`
      : '<span class="notes-lock" aria-label="Locked">🔒</span>') +
    "</li>"
  );
}

// files with no subject (or a deleted subject) are shown under "Other"
function subjectsOf(sem) {
  const list = sem.subjects.map((x) => ({ id: x.id, name: x.name }));
  if (sem.files.some((f) => !sem.subjects.some((x) => x.id === f.subject_id))) list.push({ id: "_other", name: "Other" });
  return list;
}
function filesOfSubject(sem, id) {
  return sem.files.filter((f) => (id === "_other" ? !sem.subjects.some((x) => x.id === f.subject_id) : f.subject_id === id));
}

// step 1 after a semester: the list of subjects (tap one to see its files)
function subjectListHtml(sem) {
  const subs = subjectsOf(sem);
  if (!subs.length) return '<p class="notes-empty-box">Nothing uploaded for this semester yet.</p>';
  return (
    '<p class="notes-step">Choose a subject</p><div class="notes-subjects">' +
    subs
      .map((x) => {
        const files = filesOfSubject(sem, x.id);
        const count = (k) => files.filter((f) => f.kind === k).length;
        return (
          `<button type="button" class="notes-subject-card" data-subject="${escapeHtml(x.id)}">` +
          `<b>${escapeHtml(x.name)}</b>` +
          `<small>📘 ${count("notes")} · 📝 ${count("questions")} · 🧪 ${count("lab")}</small>` +
          '<span class="notes-subject-go" aria-hidden="true">›</span></button>'
        );
      })
      .join("") +
    "</div>"
  );
}

// step 2: one subject → Notes / Final Exam Questions / Lab Reports, files in unit order (Unit 1, Unit 2, …)
function subjectFilesHtml(sem, id, unlocked) {
  const sub = subjectsOf(sem).find((x) => x.id === id);
  const files = filesOfSubject(sem, id);
  const byUnit = (a, b) => (a.unit || 99) - (b.unit || 99);
  return (
    '<div class="notes-subject-bar"><button type="button" class="notes-back" data-subject="">← All subjects</button>' +
    `<h4>${escapeHtml(sub ? sub.name : "Subject")}</h4></div>` +
    KINDS.map(([kind, icon, label]) => {
      const list = files.filter((f) => f.kind === kind).sort(byUnit);
      const rows = list.length ? list.map((f) => fileRow(f, unlocked)).join("") : '<li class="notes-empty">Nothing uploaded here yet.</li>';
      return `<div class="notes-group"><h4><span aria-hidden="true">${icon}</span> ${label} <span class="notes-count">${list.length}</span></h4><ul>${rows}</ul></div>`;
    }).join("")
  );
}

function lockedHtml() {
  const started = Date.now();
  const req =
    `<form class="notes-form" id="notesRequestForm" novalidate>` +
    `<p class="notes-hint">Fill this in. When Kalam approves it, you get a code on WhatsApp or email. One code opens <b>Semester ${semester}</b> on <b>one phone or computer</b>.</p>` +
    '<div class="notes-grid">' +
    '<div class="form-group"><label for="nrName">Your name <span class="req">*</span></label><input class="form-control" id="nrName" autocomplete="name" maxlength="100" required></div>' +
    '<div class="form-group"><label for="nrContact">WhatsApp number or email <span class="req">*</span></label><input class="form-control" id="nrContact" autocomplete="tel" maxlength="150" required></div>' +
    '<div class="form-group"><label for="nrCollege">College</label><input class="form-control" id="nrCollege" maxlength="150"></div>' +
    `<div class="form-group"><label for="nrSem">Semester</label><select class="form-control" id="nrSem">${[1, 2, 3, 4, 5, 6, 7, 8]
      .map((n) => `<option value="${n}"${n === semester ? " selected" : ""}>Semester ${n}</option>`)
      .join("")}</select></div>` +
    "</div>" +
    '<div class="form-group"><label for="nrNote">Message (optional)</label><input class="form-control" id="nrNote" maxlength="500" placeholder="e.g. I study BCA at …"></div>' +
    '<input type="text" name="website_url" id="nrTrap" tabindex="-1" autocomplete="off" class="hp-field" aria-hidden="true">' +
    `<input type="hidden" id="nrStarted" value="${started}">` +
    '<p class="notes-msg" id="notesReqMsg" role="status"></p>' +
    '<button type="submit" class="btn" id="notesReqBtn">Send request</button></form>';
  const code =
    '<form class="notes-form" id="notesCodeForm" novalidate>' +
    '<p class="notes-hint">Got a code from Kalam? Type it here. It works on this device only.</p>' +
    '<div class="notes-code-row"><label class="sr-only" for="notesCode">Access code</label>' +
    '<input class="form-control notes-code-input" id="notesCode" placeholder="KLM-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20">' +
    '<button type="submit" class="btn" id="notesCodeBtn">Unlock</button></div>' +
    '<p class="notes-msg" id="notesCodeMsg" role="status"></p></form>';
  return (
    '<div class="notes-lockbox">' +
    `<div class="notes-switch" role="tablist"><button type="button" role="tab" data-pane="request" class="${pane === "request" ? "on" : ""}" aria-selected="${pane === "request"}">Ask for access</button>` +
    `<button type="button" role="tab" data-pane="code" class="${pane === "code" ? "on" : ""}" aria-selected="${pane === "code"}">I have a code</button></div>` +
    (pane === "request" ? req : code) +
    "</div>"
  );
}

function render() {
  if (!catalog) return;
  const sem = catalog.semesters.find((s) => s.semester === semester) || catalog.semesters[0];
  const unlocked = Boolean(codes()[semester]);
  root().innerHTML =
    tabsHtml() +
    `<div class="notes-head"><h4>Semester ${semester}</h4>` +
    (unlocked
      ? '<span class="notes-badge open">🔓 Open on this device</span>'
      : '<span class="notes-badge">🔒 Locked — ask for access</span>') +
    "</div>" +
    (unlocked || subject ? "" : lockedHtml()) +
    (subject && subjectsOf(sem).some((x) => x.id === subject) ? subjectFilesHtml(sem, subject, unlocked) : subjectListHtml(sem)) +
    (unlocked
      ? '<p class="notes-foot">Files open for 5 minutes at a time. <button type="button" class="notes-link" data-forget="1">Remove the code from this device</button></p>'
      : "");
}

async function load() {
  root().innerHTML = '<p class="notes-loading">Loading…</p>';
  try {
    catalog = await call("", null);
    if (!catalog.enabled) {
      root().innerHTML = '<p class="notes-loading">Notes are closed right now. Please check again later.</p>';
      catalog = null;
      return;
    }
    render();
  } catch (err) {
    root().innerHTML = `<p class="notes-loading">${escapeHtml(err.message)}</p>`;
  }
}

function openNotes(sem) {
  if (sem >= 1 && sem <= 8) semester = sem;
  else {
    const first = Object.keys(codes())[0];
    if (first) semester = Number(first);
  }
  openModal(document.getElementById("notesModal"));
  if (catalog) render();
  else load();
}

async function openFile(btn) {
  if (busy) return;
  busy = true;
  const code = codes()[semester];
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = label === "Download" ? "Preparing…" : "Opening…";
  try {
    const r = await call("file", { code, id: btn.dataset.file, device: deviceId() });
    if (r.mode === "download") {
      // lab reports: a normal download (the link ends after 5 minutes)
      const a = document.createElement("a");
      a.href = r.url;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    } else {
      await showViewer(r);
    }
  } catch (err) {
    showToast(err.message);
    // code expired, turned off or taken by another device → forget it here
    if (err.status === 403) {
      saveCode(semester, "");
      render();
    }
  }
  btn.disabled = false;
  btn.textContent = label;
  busy = false;
}

// ---------- in-site viewer for Notes / Exam questions ----------
// Reading happens inside the website: watermark with the student's name + code on every page,
// right-click / save / print blocked, and the page blurs when the student leaves the tab.
// Honest note: no website can fully stop screenshots or a photo from another phone —
// the watermark is what makes a shared copy traceable.
const PDFJS = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs";
const PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs";
const QR_LIB = "https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js";
const QR_ALPHA = 0.1; // faint: students hardly notice it, a phone camera / screenshot still reads it
let pdfjsLib = null;
let viewerEl = null;
let markUrl = ""; // picture of the small QR mark for the open file

function loadScript(src) {
  return new Promise((ok, bad) => {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = ok;
    s.onerror = bad;
    document.head.appendChild(s);
  });
}

// small QR that says "KN:<request id>". Kalam scans it from a shared screenshot to see who shared it.
async function makeMark(text) {
  if (!text) return "";
  try {
    if (!window.qrcode) await loadScript(QR_LIB);
    const qr = window.qrcode(0, "M");
    qr.addData(text);
    qr.make();
    const n = qr.getModuleCount();
    const cell = 3;
    const quiet = 4; // empty border the camera needs (stays transparent, the page is white)
    const size = (n + quiet * 2) * cell;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    ctx.fillStyle = `rgba(30, 20, 60, ${QR_ALPHA})`;
    for (let r = 0; r < n; r++) {
      for (let col = 0; col < n; col++) {
        if (qr.isDark(r, col)) ctx.fillRect((col + quiet) * cell, (r + quiet) * cell, cell, cell);
      }
    }
    return c.toDataURL("image/png");
  } catch {
    return ""; // no mark if the library cannot load — the text watermark still works
  }
}

// every page sits in a box with the QR mark in its bottom-right corner
function pageBox(el) {
  const box = document.createElement("div");
  box.className = "nv-pagebox";
  box.appendChild(el);
  if (markUrl) {
    const m = document.createElement("img");
    m.className = "nv-mark";
    m.src = markUrl;
    m.alt = "";
    m.draggable = false;
    box.appendChild(m);
  }
  return box;
}

function watermarkLayer(text) {
  const t = escapeHtml(text);
  // a few lines across the screen, each with the text 3 times — stays in place while the pages scroll
  let rows = "";
  for (let i = 0; i < 6; i++) rows += `<span>${t}&nbsp;&nbsp;&nbsp;&nbsp;${t}&nbsp;&nbsp;&nbsp;&nbsp;${t}</span>`;
  return `<div class="nv-wm" aria-hidden="true">${rows}</div>`;
}

function closeViewer() {
  if (!viewerEl) return;
  viewerEl.remove();
  viewerEl = null;
  document.body.classList.remove("nv-open");
  document.removeEventListener("keydown", blockKeys, true);
  window.removeEventListener("blur", blurOn);
  window.removeEventListener("focus", blurOff);
  document.removeEventListener("visibilitychange", onVisibility);
}
function blurOn() {
  if (viewerEl) viewerEl.classList.add("nv-blur");
}
function blurOff() {
  if (viewerEl) viewerEl.classList.remove("nv-blur");
}
function onVisibility() {
  if (document.hidden) blurOn();
}
function blockKeys(e) {
  const k = (e.key || "").toLowerCase();
  if (e.key === "Escape") return closeViewer();
  // Ctrl/⌘ + P (print), S (save), C (copy); PrintScreen
  if (((e.ctrlKey || e.metaKey) && ["p", "s", "c"].includes(k)) || k === "printscreen") {
    e.preventDefault();
    e.stopPropagation();
    if (k === "printscreen") blurOn();
    showToast("Saving and printing are turned off for notes.");
  }
}

async function renderPdf(url, pages) {
  if (!pdfjsLib) {
    pdfjsLib = await import(/* @vite-ignore */ PDFJS);
    pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  }
  const doc = await pdfjsLib.getDocument({ url }).promise;
  const width = Math.min(pages.clientWidth || 800, 900);
  for (let n = 1; n <= doc.numPages; n++) {
    if (!viewerEl) return; // closed while loading
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const scale = (width / base.width) * Math.min(window.devicePixelRatio || 1, 2);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    canvas.className = "nv-page";
    pages.appendChild(pageBox(canvas));
    const loading = pages.querySelector(".nv-loading");
    if (loading) loading.remove();
    await page.render({ canvasContext: canvas.getContext("2d"), canvas, viewport }).promise;
  }
}

async function showViewer(r) {
  closeViewer();
  viewerEl = document.createElement("div");
  viewerEl.className = "nv";
  viewerEl.setAttribute("role", "dialog");
  viewerEl.setAttribute("aria-modal", "true");
  viewerEl.setAttribute("aria-label", r.title || "Notes");
  viewerEl.innerHTML =
    '<div class="nv-bar"><b class="nv-title"></b><button type="button" class="nv-close" aria-label="Close">✕</button></div>' +
    '<div class="nv-body"><div class="nv-pages"><p class="nv-loading">Loading…</p></div>' +
    (r.watermark ? watermarkLayer(r.watermark) : "") + // Kalam can switch the watermark off in Admin
    "</div>" +
    `<p class="nv-note">${r.watermark ? "Only for your own study. Your name and code are on every page." : "Only for your own study."}</p>`;
  viewerEl.querySelector(".nv-title").textContent = r.title || "Notes";
  document.body.appendChild(viewerEl);
  document.body.classList.add("nv-open");
  viewerEl.querySelector(".nv-close").onclick = closeViewer;
  viewerEl.addEventListener("contextmenu", (e) => e.preventDefault());
  viewerEl.addEventListener("dragstart", (e) => e.preventDefault());
  document.addEventListener("keydown", blockKeys, true);
  window.addEventListener("blur", blurOn);
  window.addEventListener("focus", blurOff);
  document.addEventListener("visibilitychange", onVisibility);

  const pages = viewerEl.querySelector(".nv-pages");
  markUrl = await makeMark(r.mark);
  try {
    if (r.type === "pdf") {
      await renderPdf(r.url, pages);
    } else {
      const img = new Image();
      img.alt = "";
      img.className = "nv-page";
      img.draggable = false;
      await new Promise((ok, bad) => {
        img.onload = ok;
        img.onerror = bad;
        img.src = r.url;
      });
      if (viewerEl) pages.appendChild(pageBox(img));
    }
    const loading = pages.querySelector(".nv-loading");
    if (loading) loading.remove();
  } catch {
    if (viewerEl) pages.innerHTML = '<p class="nv-loading">Could not open this file. Please try again.</p>';
  }
}

async function sendRequest(form) {
  const msg = form.querySelector("#notesReqMsg");
  const val = (id) => form.querySelector(id).value.trim();
  const body = {
    name: val("#nrName"),
    contact: val("#nrContact"),
    college: val("#nrCollege"),
    semester: Number(val("#nrSem")),
    note: val("#nrNote"),
    website_url: val("#nrTrap"),
    started_at: Number(val("#nrStarted"))
  };
  msg.className = "notes-msg";
  if (body.name.length < 2) return (msg.textContent = "Please enter your name.");
  if (body.contact.length < 5) return (msg.textContent = "Please enter your WhatsApp number or email.");
  const btn = form.querySelector("#notesReqBtn");
  btn.disabled = true;
  btn.textContent = "Sending…";
  try {
    await call("request", body);
    form.innerHTML = `<p class="notes-msg ok">✓ Request sent for Semester ${body.semester}. Kalam will send your code on WhatsApp or email after approving it. Then press “I have a code”.</p>`;
  } catch (err) {
    msg.textContent = err.message;
    btn.disabled = false;
    btn.textContent = "Send request";
  }
}

async function unlock(form) {
  const msg = form.querySelector("#notesCodeMsg");
  const code = form.querySelector("#notesCode").value.trim();
  if (!code) return (msg.textContent = "Type the code first.");
  const btn = form.querySelector("#notesCodeBtn");
  btn.disabled = true;
  btn.textContent = "Checking…";
  try {
    const r = await call("unlock", { code, device: deviceId() });
    saveCode(r.semester, code.toUpperCase());
    semester = r.semester;
    subject = "";
    showToast(`Semester ${r.semester} is open on this device.`);
    render();
  } catch (err) {
    msg.textContent = err.message;
    btn.disabled = false;
    btn.textContent = "Unlock";
  }
}

export function initNotes(enabled) {
  const btn = document.getElementById("notesBtn");
  const modal = document.getElementById("notesModal");
  if (!btn || !modal) return;
  btn.hidden = !enabled;
  if (!enabled) return;
  btn.innerHTML = createSvgIcon(BOOK_ICON, 20);
  btn.addEventListener("click", () => openNotes(0));

  modal.addEventListener("click", (e) => {
    const tab = e.target.closest("[data-sem]");
    const sw = e.target.closest("[data-pane]");
    const open = e.target.closest("[data-file]");
    const forget = e.target.closest("[data-forget]");
    const subj = e.target.closest("[data-subject]");
    if (tab) {
      semester = Number(tab.dataset.sem);
      subject = "";
      render();
    } else if (subj) {
      subject = subj.dataset.subject;
      render();
    } else if (sw) {
      pane = sw.dataset.pane;
      render();
    } else if (open) {
      openFile(open);
    } else if (forget) {
      saveCode(semester, "");
      render();
    }
  });
  modal.addEventListener("submit", (e) => {
    e.preventDefault();
    if (e.target.id === "notesRequestForm") sendRequest(e.target);
    if (e.target.id === "notesCodeForm") unlock(e.target);
  });

  // a link like  /?notes=3  opens the popup at Semester 3 (handy to send on WhatsApp)
  const q = new URLSearchParams(window.location.search).get("notes");
  if (q !== null) openNotes(Number(q));
}

