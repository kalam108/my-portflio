// =========================================
// Background music — soft flute behind the portfolio
// Admin → Profile → Background music turns it ON/OFF, picks the song, volume and repeat mode.
// No card or button for visitors. Browsers allow sound only after the visitor's first tap,
// click or key press, so the music starts then and fades in slowly.
// =========================================

const FIRST_ACTIONS = ["pointerdown", "keydown", "touchstart"];

function shuffled(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function initMusic(cfg) {
  const tracks = (cfg && Array.isArray(cfg.tracks) ? cfg.tracks : []).filter((t) => t && /^https:\/\//.test(t.url));
  if (!tracks.length || typeof Audio === "undefined") return null;

  const target = Math.max(0, Math.min(1, Number(cfg.volume ?? 30) / 100));
  const mode = cfg.mode === "all" || cfg.mode === "shuffle" ? cfg.mode : "one";
  let order = mode === "shuffle" ? [tracks[0], ...shuffled(tracks.slice(1))] : tracks;
  let index = 0;
  let audio = null;
  let started = false;
  let pausedByVideo = false;
  let fadeTimer = null;

  const fadeTo = (to, ms) => {
    clearInterval(fadeTimer);
    if (!audio) return;
    const from = audio.volume;
    const steps = Math.max(1, Math.round(ms / 80));
    let n = 0;
    fadeTimer = setInterval(() => {
      n++;
      audio.volume = Math.max(0, Math.min(1, from + ((to - from) * n) / steps));
      if (n >= steps) clearInterval(fadeTimer);
    }, 80);
  };

  const next = () => {
    index++;
    if (index >= order.length) {
      index = 0;
      if (mode === "shuffle") order = shuffled(tracks);
    }
    audio.src = order[index].url;
    audio.play().catch(() => {});
  };

  const listen = (on) => FIRST_ACTIONS.forEach((ev) => document[on ? "addEventListener" : "removeEventListener"](ev, start, { passive: true, capture: true }));

  function start() {
    if (started) return;
    started = true;
    listen(false);
    audio = new Audio(order[0].url);
    audio.preload = "auto";
    audio.loop = mode === "one" || order.length === 1;
    audio.volume = 0;
    audio.addEventListener("ended", next);
    audio
      .play()
      .then(() => fadeTo(target, 3000)) // soft start: 3 seconds
      .catch(() => {
        // the browser still said no → wait for the next tap
        started = false;
        audio = null;
        listen(true);
      });
  }

  listen(true);

  // quiet while the tab is hidden, back when the visitor returns
  document.addEventListener("visibilitychange", () => {
    if (!audio || !started) return;
    if (document.hidden) audio.pause();
    else if (!pausedByVideo) audio.play().catch(() => {});
  });

  // a course video opened → pause; closed → continue
  window.addEventListener("kalam:video", (e) => {
    if (!audio || !started) return;
    pausedByVideo = Boolean(e.detail && e.detail.open);
    if (pausedByVideo) audio.pause();
    else {
      audio.volume = 0;
      audio.play().then(() => fadeTo(target, 1500)).catch(() => {});
    }
  });

  return { start, get audio() { return audio; } };
}
