// =========================================
// Hackathons & Achievements (home page section + details popup)
// Data comes from Admin → Hackathons. Nothing here is made up.
// =========================================

import { escapeHtml as esc, sanitizeUrl, buildYoutubeEmbedUrl } from "./utils.js";
import { openModal } from "./modals.js";

const RESULTS = {
  winner: { label: "🏆 Winner", cls: "hk-win" },
  runner_up: { label: "🥈 Runner-up", cls: "hk-second" },
  third: { label: "🥉 3rd place", cls: "hk-third" },
  top10: { label: "🎖️ Top 10", cls: "hk-top" },
  participant: { label: "⭐ Participant", cls: "hk-part" }
};
const TOPIC_EMOJI = {
  AI: "🤖",
  Education: "🎓",
  Agriculture: "🌾",
  Health: "🩺",
  FinTech: "💳",
  "Smart City": "🏙️",
  Environment: "🌱",
  Tourism: "🏔️",
  "Social Good": "🤝"
};

let list = [];
let topic = "all";

function result(h) {
  return RESULTS[h.result] || RESULTS.participant;
}

function fmtDate(d) {
  if (!d) return "";
  const t = new Date(String(d).slice(0, 10) + "T00:00:00");
  if (Number.isNaN(t.getTime())) return "";
  return t.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function badge(h) {
  const r = result(h);
  return `<span class="hk-badge ${r.cls}">${esc(r.label)}</span>`;
}

function toolChips(tools) {
  return (tools || []).map((t) => `<span class="hk-tool">${esc(t)}</span>`).join("");
}

function photosOf(h) {
  return (h.photos || []).map((u) => sanitizeUrl(u)).filter(Boolean);
}

function cardHtml(h, i) {
  const photos = photosOf(h);
  const cover = photos[0];
  const meta = [h.place ? "📍 " + h.place : "", h.event_date ? "📅 " + fmtDate(h.event_date) : ""].filter(Boolean).join(" · ");
  const team = [h.team_name ? "👥 " + h.team_name : "", h.role].filter(Boolean).join(" · ");
  return (
    `<button type="button" class="hk-card" data-hack="${i}" aria-label="Details: ${esc(h.name)}">` +
    `<span class="hk-cover">${cover ? `<img src="${esc(cover)}" alt="" loading="lazy">` : `<span class="hk-emoji" aria-hidden="true">${TOPIC_EMOJI[h.topic] || "🏁"}</span>`}` +
    `<span class="hk-cover-badge">${badge(h)}</span>` +
    (photos.length ? `<span class="hk-count">📷 ${photos.length} ${photos.length === 1 ? "photo" : "photos"}</span>` : "") +
    "</span>" +
    '<span class="hk-body">' +
    `<span class="hk-topic">${esc(h.topic || "Open theme")}${h.duration ? " · " + esc(h.duration) : ""}</span>` +
    `<b class="hk-name">${esc(h.name)}</b>` +
    (meta ? `<span class="hk-meta">${esc(meta)}</span>` : "") +
    (h.project_name || h.what_built
      ? `<span class="hk-what">${h.project_name ? `<b>${esc(h.project_name)}</b>${h.what_built ? " — " : ""}` : ""}${esc(h.what_built || "")}</span>`
      : "") +
    ((h.tools || []).length ? `<span class="hk-tools">${toolChips(h.tools)}</span>` : "") +
    `<span class="hk-foot"><span class="hk-team">${esc(team)}</span><span class="hk-more">Details →</span></span>` +
    "</span></button>"
  );
}

function statsHtml() {
  const wins = list.filter((h) => h.result === "winner").length;
  const podium = list.filter((h) => ["runner_up", "third"].includes(h.result)).length;
  const tools = new Set(list.flatMap((h) => (h.tools || []).map((t) => t.toLowerCase())));
  const box = (icon, n, label) => `<div class="hk-stat"><span aria-hidden="true">${icon}</span><div><b>${n}</b><small>${esc(label)}</small></div></div>`;
  return (
    box("🏁", list.length, list.length === 1 ? "Hackathon" : "Hackathons") +
    box("🏆", wins, wins === 1 ? "Win" : "Wins") +
    box("🥈", podium, "2nd / 3rd place") +
    box("🛠", tools.size, "Tools used")
  );
}

function render() {
  const grid = document.getElementById("hackGrid");
  const filter = document.getElementById("hackFilter");
  const stats = document.getElementById("hackStats");
  if (!grid) return;
  const topics = Array.from(new Set(list.map((h) => h.topic || "Open theme")));
  if (filter) {
    filter.hidden = topics.length < 2;
    filter.innerHTML = ["all"]
      .concat(topics)
      .map((t) => `<button type="button" class="filter-btn${t === topic ? " active" : ""}" data-hack-topic="${esc(t)}" aria-pressed="${t === topic}">${t === "all" ? "All" : esc(t)}</button>`)
      .join("");
  }
  if (stats) stats.innerHTML = statsHtml();
  grid.innerHTML = list
    .map((h, i) => ({ h, i }))
    .filter(({ h }) => topic === "all" || (h.topic || "Open theme") === topic)
    .map(({ h, i }) => cardHtml(h, i))
    .join("");
}

function linkBtn(href, label) {
  const u = sanitizeUrl(href || "");
  return u ? `<a class="btn btn-outline hk-link" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${label}</a>` : "";
}

export function openHackathon(h) {
  const modal = document.getElementById("hackModal");
  const root = document.getElementById("hackRoot");
  const title = document.getElementById("hackModalTitle");
  if (!modal || !root) return;
  if (title) title.textContent = h.name || "Hackathon";
  const photos = photosOf(h);
  const fact = (k, v) => (v ? `<div class="hk-fact"><span>${esc(k)}</span><b>${esc(v)}</b></div>` : "");
  const video = buildYoutubeEmbedUrl(h.video_url || "");
  root.innerHTML =
    `<div class="hk-detail-head"><span class="hk-topic">${esc(h.topic || "Open theme")}${h.duration ? " · " + esc(h.duration) : ""}</span>${badge(h)}</div>` +
    (photos.length
      ? `<div class="hk-photos hk-photos-${Math.min(photos.length, 4)}">${photos
          .map((u, n) => `<a href="${esc(u)}" target="_blank" rel="noopener" class="hk-photo${n === 0 ? " hk-photo-main" : ""}"><img src="${esc(u)}" alt="Photo ${n + 1} from ${esc(h.name)}" loading="lazy"></a>`)
          .join("")}</div>`
      : "") +
    (h.problem ? `<div class="hk-block"><h4>Problem statement</h4><p>${esc(h.problem)}</p></div>` : "") +
    (h.project_name || h.what_built
      ? `<div class="hk-block"><h4>What we built${h.project_name ? " — " + esc(h.project_name) : ""}</h4>${h.what_built ? `<p>${esc(h.what_built)}</p>` : ""}</div>`
      : "") +
    ((h.tools || []).length ? `<div class="hk-block"><h4>Tools &amp; technology</h4><div class="hk-tools">${toolChips(h.tools)}</div></div>` : "") +
    '<div class="hk-facts">' +
    fact("Organizer", h.organizer) +
    fact("Topic / Theme", h.topic) +
    fact("Where", h.place) +
    fact("When", [fmtDate(h.event_date), h.duration].filter(Boolean).join(" · ")) +
    fact("Team", h.team_name ? `${h.team_name}${h.team_size > 1 ? ` (${h.team_size} people)` : ""}` : "") +
    fact("My role", h.role) +
    fact("Result", result(h).label) +
    fact("Prize", h.prize) +
    "</div>" +
    (video ? `<div class="hk-video"><iframe src="${esc(video)}" title="Demo video" allow="encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>` : "") +
    `<div class="hk-links">${linkBtn(h.github_url, "GitHub ↗")}${linkBtn(h.demo_url, "🌐 Live demo")}${linkBtn(h.slides_url, "📊 Slides")}${
      video ? "" : linkBtn(h.video_url, "▶ Demo video")
    }${linkBtn(h.certificate_url, "📜 Certificate")}</div>`;
  openModal(modal);
}

export function renderHackathons(items) {
  list = Array.isArray(items) ? items.filter((h) => h && h.name) : [];
  const section = document.getElementById("hackathons");
  const show = list.length > 0;
  if (section) section.hidden = !show;
  document.querySelectorAll("[data-hack-link]").forEach((el) => (el.hidden = !show));
  if (!show) return;
  topic = "all";
  render();
  if (section && !section.dataset.bound) {
    section.dataset.bound = "1";
    section.addEventListener("click", (e) => {
      const t = e.target.closest("[data-hack-topic]");
      if (t) {
        topic = t.dataset.hackTopic;
        render();
        return;
      }
      const c = e.target.closest("[data-hack]");
      if (c && list[Number(c.dataset.hack)]) openHackathon(list[Number(c.dataset.hack)]);
    });
  }
}
