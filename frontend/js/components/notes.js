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
let catalog = null;
let semester = 1;
const BOOK_ICON =
  '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path><path d="M9 7h7M9 11h5"></path>';

async function call() {
  const res = await fetch("/api/study", { headers: { Accept: "application/json" } });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new Error((data && data.error) || "Could not reach the server. Please try again.");
  }
  return data;
}

const root = () => document.getElementById("notesRoot");

function tabsHtml() {
  return (
    '<div class="notes-tabs" role="tablist" aria-label="Semester">' +
    catalog.semesters
      .map((s) => {
        const on = s.semester === semester;
        return (
          `<button type="button" role="tab" class="notes-tab${on ? " on" : ""}" data-sem="${s.semester}" aria-selected="${on}">` +
          `<span>Sem ${s.semester}</span><small>${s.files.length ? s.files.length + (s.files.length === 1 ? " file" : " files") : "—"}</small></button>`
        );
      })
      .join("") +
    "</div>"
  );
}

function filesHtml(sem) {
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
              '<span class="notes-lock" aria-label="Locked">🔒</span>' +
              "</li>"
            );
          })
          .join("")
      : '<li class="notes-empty">Nothing uploaded here yet.</li>';
    return `<div class="notes-group"><h4><span aria-hidden="true">${icon}</span> ${label} <span class="notes-count">${list.length}</span></h4><ul>${rows}</ul></div>`;
  }).join("");
}

function portalCardHtml() {
  return (
    '<div class="notes-lockbox">' +
    '<p class="notes-hint" style="margin-bottom:10px"><b>Log in to the Portal to open files</b> — request Semester ' +
    semester +
    ' once on your student account and read notes on your logged-in devices.</p>' +
    `<a class="btn" style="margin-bottom:12px" href="/learn.html?view=notes&sem=${semester}">Open Student Portal →</a>` +
    "</div>"
  );
}

function render() {
  if (!catalog) return;
  const sem = catalog.semesters.find((s) => s.semester === semester) || catalog.semesters[0];
  root().innerHTML =
    tabsHtml() +
    `<div class="notes-head"><h4>Semester ${semester}</h4><span class="notes-badge">🔒 Student account required</span></div>` +
    portalCardHtml() +
    filesHtml(sem);
}

async function load() {
  root().innerHTML = '<p class="notes-loading">Loading…</p>';
  try {
    catalog = await call();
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
  openModal(document.getElementById("notesModal"));
  if (catalog) render();
  else load();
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
    if (tab) {
      semester = Number(tab.dataset.sem);
      render();
    }
  });

  // a link like  /?notes=3  opens the popup at Semester 3
  const q = new URLSearchParams(window.location.search).get("notes");
  if (q !== null) openNotes(Number(q));
}

