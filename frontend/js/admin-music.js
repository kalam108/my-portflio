// =========================================
// Admin → Background music
// ON/OFF, volume, how the list plays, and the music list (add / edit / delete / use / order).
// The site shows no music button — only Admin controls it.
// =========================================

import { escapeHtml as esc } from "./components/utils.js";

const MAX_MP3 = 5 * 1024 * 1024;
const view = { edit: "" };
let preview = null; // Audio used for ▶ test play here in Admin

export function stopPreview() {
  if (preview) {
    preview.pause();
    preview = null;
  }
  document.querySelectorAll("[data-mplay].on").forEach((b) => {
    b.classList.remove("on");
    b.textContent = "▶";
  });
}

function fmtLen(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// length of an mp3 before upload (for the list)
function readDuration(file) {
  return new Promise((resolve) => {
    const a = document.createElement("audio");
    const url = URL.createObjectURL(file);
    const done = (v) => {
      URL.revokeObjectURL(url);
      resolve(Math.round(v || 0));
    };
    a.preload = "metadata";
    a.onloadedmetadata = () => done(isFinite(a.duration) ? a.duration : 0);
    a.onerror = () => done(0);
    a.src = url;
    setTimeout(() => done(0), 6000);
  });
}

async function uploadMp3(file, uploadFile) {
  if (!/\.mp3$/i.test(file.name) && !/^audio\/(mpeg|mp3)$/.test(file.type)) throw new Error("Please choose an mp3 file.");
  if (file.size > MAX_MP3) throw new Error(`This mp3 is ${(file.size / 1048576).toFixed(1)} MB. The limit is 5 MB — use a shorter song.`);
  // always send as audio/mpeg (some phones call it audio/mp3)
  const clean = new File([file], "music.mp3", { type: "audio/mpeg" });
  const duration_sec = await readDuration(file);
  const url = await uploadFile(clean, "site-music");
  return { file_url: url, duration_sec, size_bytes: file.size };
}

export async function showMusic(ctx) {
  const { api, content, toast, uploadFile } = ctx;
  stopPreview();
  let prof;
  let list;
  try {
    [prof, list] = await Promise.all([api("/api/admin?table=profile"), api("/api/admin?table=site_music")]);
  } catch (err) {
    content().innerHTML =
      '<div class="card"><b>🪈 Background music</b><p class="muted" style="margin:6px 0 0">' +
      (/site_music|music_/i.test(err.message) || /relation|column|schema/i.test(err.message)
        ? "Run <b>database/migrations/014_site_music.sql</b> in Supabase first, then open this page again."
        : esc(err.message)) +
      "</p></div>";
    return;
  }
  if (!("music_enabled" in prof)) {
    content().innerHTML = '<div class="card"><b>🪈 Background music</b><p class="muted" style="margin:6px 0 0">Run <b>database/migrations/014_site_music.sql</b> in Supabase first.</p></div>';
    return;
  }

  const on = Boolean(prof.music_enabled);
  const vol = Number(prof.music_volume ?? 30);
  const mode = prof.music_mode || "one";
  const currentId = list.some((t) => t.id === prof.music_current) ? prof.music_current : list[0] ? list[0].id : "";

  const top =
    '<div class="card mu-card">' +
    '<div class="mu-head"><span class="mu-icon" aria-hidden="true">🪈</span><div class="grow"><b>Background music</b>' +
    `<p class="muted">${on ? (list.length ? "ON — soft music plays in the background of the portfolio." : "ON — add an mp3 below so something can play.") : "OFF — the portfolio is silent."}</p></div>` +
    `<label class="toggle"><input type="checkbox" id="muOn"${on ? " checked" : ""}><span aria-hidden="true"></span><span class="sr-only">Background music on the website</span></label></div>` +
    '<div class="mu-row">' +
    `<label class="mu-vol"><span>Volume — <b id="muVolTxt">${vol}%</b></span><input type="range" id="muVol" min="5" max="100" step="5" value="${vol}" aria-label="Volume"></label>` +
    '<div class="mu-modes" role="radiogroup" aria-label="How the list plays">' +
    [["one", "🔁 Repeat one"], ["all", "▶ Play all in order"], ["shuffle", "🔀 Shuffle"]]
      .map(([k, t]) => `<button type="button" class="pill${mode === k ? " on" : ""}" data-mmode="${k}" role="radio" aria-checked="${mode === k}">${t}</button>`)
      .join("") +
    "</div></div>" +
    '<p class="mu-note"><b>How it plays:</b> in the background only — visitors see no card or button. Browsers keep sound silent until the visitor’s first tap or click, then it fades in softly.</p>' +
    "</div>";

  const row = (t) => {
    if (view.edit === t.id) {
      return (
        `<li class="mu-item mu-edit" data-mid="${t.id}"><b class="mu-edit-h">✏️ Edit music</b>` +
        `<div class="form-grid"><label>Name<input type="text" id="meTitle" maxlength="100" value="${esc(t.title)}"></label>` +
        `<label>Credit (optional)<input type="text" id="meCredit" maxlength="160" value="${esc(t.credit || "")}"></label></div>` +
        '<label class="mu-replace">Replace mp3 (optional)<input type="file" id="meFile" accept="audio/mpeg,.mp3"></label>' +
        '<p class="form-error" id="meErr" role="alert"></p>' +
        '<div class="card-actions"><button type="button" class="btn btn-sm" data-msave>Save</button><button type="button" class="btn btn-ghost btn-sm" data-mcancel>Cancel</button></div></li>'
      );
    }
    const now = t.id === currentId;
    const kb = t.size_bytes ? ` · ${(t.size_bytes / 1048576).toFixed(1)} MB` : "";
    return (
      `<li class="mu-item drag-row${now ? " now" : ""}" draggable="true" data-mid="${t.id}"><span class="drag-handle" title="Drag to change the order">⋮⋮</span>` +
      `<button type="button" class="mu-play" data-mplay="${t.id}" aria-label="Listen to ${esc(t.title)}">▶</button>` +
      `<span class="grow"><b>${esc(t.title)}</b>${now ? ' <span class="tag tag-green">● Playing on site</span>' : ""}` +
      `<small class="muted">${fmtLen(t.duration_sec)}${kb}${t.credit ? " · " + esc(t.credit) : ""}</small></span>` +
      '<span class="card-actions">' +
      (now ? "" : `<button type="button" class="btn btn-ghost btn-sm" data-muse="${t.id}">Use this</button>`) +
      `<button type="button" class="btn btn-ghost btn-sm" data-medit="${t.id}">✏️ Edit</button>` +
      `<button type="button" class="btn btn-danger btn-sm" data-mdel="${t.id}">Delete</button></span></li>`
    );
  };
  const listHtml =
    `<div class="card mu-card"><div class="mu-list-head"><b>🎵 Music list (${list.length})</b>${list.length > 1 ? '<small class="muted">Drag ⋮⋮ to change the order</small>' : ""}</div>` +
    (list.length ? `<ul class="mu-list" id="muList">${list.map(row).join("")}</ul>` : '<p class="muted" style="margin:8px 0 0">No music yet. Add an mp3 below.</p>') +
    "</div>";

  const addHtml =
    '<form class="card mu-card" id="muAdd" novalidate><b>+ Add music</b>' +
    '<label class="mu-drop"><span aria-hidden="true">⬆️</span><span class="grow"><b id="muFileName">Choose an mp3 file</b><small class="muted">Max 5 MB · 1–3 minutes is best</small></span>' +
    '<span class="btn btn-ghost btn-sm">Choose file</span><input type="file" id="muFile" accept="audio/mpeg,.mp3"></label>' +
    '<div class="form-grid"><label>Name *<input type="text" id="muTitle" maxlength="100" placeholder="e.g. Krishna flute — evening"></label>' +
    '<label>Credit (optional)<input type="text" id="muCredit" maxlength="160" placeholder="e.g. Music: Pixabay · artist"></label></div>' +
    '<p class="muted" style="margin:0;font-size:13px">Use only music you made or copyright-free music.</p>' +
    '<p class="form-error" id="muErr" role="alert"></p>' +
    '<div><button type="submit" class="btn" id="muAddBtn">+ Add music</button></div></form>';

  content().innerHTML = `<div class="mu-page">${top}${listHtml}${addHtml}</div>`;
  const again = () => showMusic(ctx);
  const saveProfile = async (body, msg) => {
    try {
      await api("/api/admin?table=profile", "PATCH", body);
      if (msg) toast(msg);
    } catch (err) {
      toast(err.message, true);
    }
  };

  // ON / OFF
  document.getElementById("muOn").onchange = async (e) => {
    const body = { music_enabled: e.target.checked };
    if (e.target.checked && !prof.music_current && currentId) body.music_current = currentId;
    await saveProfile(body, e.target.checked ? "Music is ON 🎶" : "Music is OFF");
    again();
  };
  // volume (saved when the slider is let go)
  const volEl = document.getElementById("muVol");
  volEl.oninput = () => {
    document.getElementById("muVolTxt").textContent = volEl.value + "%";
    if (preview) preview.volume = Number(volEl.value) / 100;
  };
  volEl.onchange = () => saveProfile({ music_volume: Number(volEl.value) }, `Volume ${volEl.value}% saved`);

  content().onclick = async (e) => {
    const el = (sel) => e.target.closest(sel);
    try {
      if (el("[data-mmode]")) {
        const m = el("[data-mmode]").dataset.mmode;
        await saveProfile({ music_mode: m }, m === "one" ? "Repeat one song" : m === "all" ? "Play all in order" : "Shuffle");
        return again();
      }
      if (el("[data-mplay]")) {
        const b = el("[data-mplay]");
        const playing = b.classList.contains("on");
        stopPreview();
        if (playing) return;
        const t = list.find((x) => x.id === b.dataset.mplay);
        preview = new Audio(t.file_url);
        preview.volume = Number(volEl.value) / 100;
        preview.onended = stopPreview;
        b.classList.add("on");
        b.textContent = "❚❚";
        await preview.play().catch(() => stopPreview());
        return;
      }
      if (el("[data-muse]")) {
        await saveProfile({ music_current: el("[data-muse]").dataset.muse }, "This music plays on the site now ✓");
        return again();
      }
      if (el("[data-medit]")) {
        stopPreview();
        view.edit = el("[data-medit]").dataset.medit;
        return again();
      }
      if (el("[data-mcancel]")) {
        view.edit = "";
        return again();
      }
      if (el("[data-msave]")) {
        const err = document.getElementById("meErr");
        const title = document.getElementById("meTitle").value.trim();
        if (!title) return (err.textContent = "Write a name.");
        const body = { title, credit: document.getElementById("meCredit").value.trim() };
        const f = document.getElementById("meFile").files[0];
        el("[data-msave]").disabled = true;
        try {
          if (f) Object.assign(body, await uploadMp3(f, uploadFile));
          await api("/api/admin?table=site_music&id=" + view.edit, "PATCH", body);
          view.edit = "";
          toast("Music saved ✓");
          return again();
        } catch (ex) {
          err.textContent = ex.message;
          el("[data-msave]").disabled = false;
          return;
        }
      }
      if (el("[data-mdel]")) {
        const id = el("[data-mdel]").dataset.mdel;
        const t = list.find((x) => x.id === id);
        if (!confirm(`Delete “${t ? t.title : "this music"}”?`)) return;
        stopPreview();
        await api("/api/admin?table=site_music&id=" + id, "DELETE");
        if (prof.music_current === id) {
          const nextOne = list.find((x) => x.id !== id);
          await saveProfile({ music_current: nextOne ? nextOne.id : null });
        }
        toast("Music deleted");
        return again();
      }
    } catch (err) {
      toast(err.message, true);
    }
  };

  // drag ⋮⋮ to change the order
  const ul = document.getElementById("muList");
  if (ul) {
    let dragId = "";
    ul.addEventListener("dragstart", (e) => {
      const li = e.target.closest("[data-mid]");
      if (li) dragId = li.dataset.mid;
    });
    ul.addEventListener("dragover", (e) => {
      e.preventDefault();
      const target = e.target.closest("[data-mid]");
      if (!target || !dragId || target.dataset.mid === dragId) return;
      const dragged = ul.querySelector(`[data-mid="${dragId}"]`);
      if (dragged) ul.insertBefore(dragged, target);
    });
    ul.addEventListener("drop", async (e) => {
      e.preventDefault();
      if (!dragId) return;
      dragId = "";
      const ids = Array.from(ul.querySelectorAll("[data-mid]")).map((x) => x.dataset.mid);
      try {
        await Promise.all(ids.map((id, i) => api("/api/admin?table=site_music&id=" + id, "PATCH", { sort: i + 1 })));
        toast("Order saved ✓");
      } catch (err) {
        toast(err.message, true);
        again();
      }
    });
  }

  // + Add music
  const fileEl = document.getElementById("muFile");
  fileEl.onchange = () => {
    const f = fileEl.files[0];
    document.getElementById("muFileName").textContent = f ? f.name : "Choose an mp3 file";
    const t = document.getElementById("muTitle");
    if (f && !t.value) t.value = f.name.replace(/\.mp3$/i, "").replace(/[-_]+/g, " ").slice(0, 100);
  };
  document.getElementById("muAdd").onsubmit = async (e) => {
    e.preventDefault();
    const err = document.getElementById("muErr");
    const btn = document.getElementById("muAddBtn");
    err.textContent = "";
    const f = fileEl.files[0];
    const title = document.getElementById("muTitle").value.trim();
    if (!f) return (err.textContent = "Choose an mp3 file first.");
    if (!title) return (err.textContent = "Write a name.");
    btn.disabled = true;
    btn.textContent = "Uploading…";
    try {
      const up = await uploadMp3(f, uploadFile);
      const rowNew = await api("/api/admin?table=site_music", "POST", {
        title,
        credit: document.getElementById("muCredit").value.trim(),
        sort: list.length + 1,
        published: true,
        ...up
      });
      // the first song becomes the one that plays
      if (!list.length && rowNew && rowNew.id) await saveProfile({ music_current: rowNew.id });
      toast("Music added ✓");
      again();
    } catch (ex) {
      err.textContent = ex.message;
      btn.disabled = false;
      btn.textContent = "+ Add music";
    }
  };
}
