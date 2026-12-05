// =========================================
// BCA Notes popup (header 📚 button)
// Semester 1–8 → Notes / Final Exam Questions / Lab Reports.
// Titles are visible to everyone; files open only with an access code
// that Kalam approves for ONE semester, on ONE device.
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

function filesHtml(sem, unlocked) {
  const subjectName = {};
  sem.subjects.forEach((s) => (subjectName[s.id] = s.name));
  return KINDS.map(([kind, icon, label]) => {
    const list = sem.files.filter((f) => f.kind === kind);
    const rows = list.length
      ? list
          .map((f) => {
            const meta = [subjectName[f.subject_id], f.exam_year].filter(Boolean).map(escapeHtml).join(" · ");
            const type = f.file_type === "pdf" ? "PDF" : "Photo";
            return (
              `<li class="notes-file"><span class="notes-type">${type}</span>` +
              `<span class="notes-file-text"><b>${escapeHtml(f.title)}</b>${meta ? `<small>${meta}</small>` : ""}</span>` +
              (unlocked
                ? `<button type="button" class="btn btn-sm notes-open" data-file="${escapeHtml(f.id)}">Open</button>`
                : '<span class="notes-lock" aria-label="Locked">🔒</span>') +
              "</li>"
            );
          })
          .join("")
      : '<li class="notes-empty">Nothing uploaded here yet.</li>';
    return `<div class="notes-group"><h4><span aria-hidden="true">${icon}</span> ${label} <span class="notes-count">${list.length}</span></h4><ul>${rows}</ul></div>`;
  }).join("");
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
    (unlocked ? "" : lockedHtml()) +
    filesHtml(sem, unlocked) +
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
  btn.disabled = true;
  btn.textContent = "Opening…";
  // open the tab now (inside the click) so phones do not block it
  const win = window.open("", "_blank");
  try {
    const r = await call("file", { code, id: btn.dataset.file, device: deviceId() });
    if (win) win.location.href = r.url;
    else window.location.href = r.url;
  } catch (err) {
    if (win) win.close();
    showToast(err.message);
    // code expired, turned off or taken by another device → forget it here
    if (err.status === 403) {
      saveCode(semester, "");
      render();
    }
  }
  btn.disabled = false;
  btn.textContent = "Open";
  busy = false;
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
    if (tab) {
      semester = Number(tab.dataset.sem);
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

