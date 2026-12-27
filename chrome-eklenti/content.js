/* Chester Download Manager - IDM tarzı video oynatıcı indirme düğmesi */
(() => {
  "use strict";
  if (window.__crowOverlayInit) return;
  window.__crowOverlayInit = true;

  let host = null;
  let btn = null;
  let closeBtn = null;
  let labelEl = null;
  let activeVideo = null;
  let hideTimer = null;
  let hoveringButton = false;
  const dismissedVideos = new WeakSet();

  function launchProtocol(url) {
    if (!url || !url.startsWith("chester://")) return;
    try {
      const a = document.createElement("a");
      a.href = url;
      a.style.display = "none";
      (document.body || document.documentElement).appendChild(a);
      a.click();
      setTimeout(() => a.remove(), 500);
    } catch { /* yoksay */ }
  }

  function sendDownloadMessage(src, attempt = 0) {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage({ type: "downloadActiveMedia", srcUrl: src }, (res) => {
          if (chrome.runtime.lastError) {
            if (attempt < 1) {
              setTimeout(() => sendDownloadMessage(src, attempt + 1).then(resolve), 250);
              return;
            }
            resolve({ ok: false, offline: true, launchUrl: "" });
            return;
          }
          resolve(res || { ok: false, offline: true, launchUrl: "" });
        });
      } catch {
        resolve({ ok: false, offline: true, launchUrl: "" });
      }
    });
  }

  function ensureButton() {
    if (host) return;
    host = document.createElement("div");
    host.style.cssText =
      "position:fixed;z-index:2147483647;display:none;pointer-events:auto;";
    const shadow = host.attachShadow({ mode: "closed" });
    shadow.innerHTML = `
      <style>
        .wrap {
          display:inline-flex;align-items:center;
          border:1px solid rgba(56,189,248,.5);border-radius:8px;
          background:rgba(10,14,24,.94);color:#f1f5f9;
          box-shadow:0 6px 18px rgba(0,0,0,.5);backdrop-filter:blur(6px);
          overflow:hidden;font:600 12px/1 "Segoe UI",system-ui,sans-serif;
        }
        button {
          display:inline-flex;align-items:center;gap:6px;border:0;margin:0;
          background:transparent;color:inherit;font:inherit;cursor:pointer;
          transition:background .12s;
        }
        .dl { padding:7px 10px 7px 11px; }
        .dl:hover { background:#2563eb; }
        .x {
          padding:7px 8px;border-left:1px solid rgba(255,255,255,.12);
          color:#94a3b8;font-size:13px;
        }
        .x:hover { background:rgba(248,113,113,.22);color:#fecaca; }
      </style>
      <div class="wrap">
        <button type="button" class="dl" title="Chester Download Manager ile indir">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 20h16"/></svg>
          <span>Chester ile indir</span>
        </button>
        <button type="button" class="x" title="Bu videoda gizle" aria-label="Gizle">×</button>
      </div>
    `;
    btn = shadow.querySelector(".dl");
    closeBtn = shadow.querySelector(".x");
    labelEl = btn.querySelector("span");

    host.addEventListener("mouseenter", () => {
      hoveringButton = true;
      if (hideTimer) clearTimeout(hideTimer);
    });
    host.addEventListener("mouseleave", () => {
      hoveringButton = false;
      scheduleHide();
    });

    closeBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (activeVideo) dismissedVideos.add(activeVideo);
      host.style.display = "none";
    });

    btn.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      const src = activeVideo && /^https?:/i.test(activeVideo.currentSrc || "")
        ? activeVideo.currentSrc
        : "";
      labelEl.textContent = "Açılıyor…";
      const res = await sendDownloadMessage(src);
      if (res && res.ok) {
        labelEl.textContent = "Chester'da açıldı ✓";
      } else if (res && res.offline && res.launchUrl) {
        launchProtocol(res.launchUrl);
        labelEl.textContent = "Chester başlatılıyor…";
      } else {
        labelEl.textContent = "Chester kapalı";
      }
      setTimeout(() => {
        if (labelEl) labelEl.textContent = "Chester ile indir";
      }, 2200);
    });

    (document.body || document.documentElement).appendChild(host);
  }

  function positionFor(video) {
    if (!host || !video) return;
    if (!video.isConnected || dismissedVideos.has(video)) {
      host.style.display = "none";
      return;
    }
    const rect = video.getBoundingClientRect();
    if (rect.width < 220 || rect.height < 130 || rect.bottom < 0 || rect.top > window.innerHeight) {
      host.style.display = "none";
      return;
    }
    const top = Math.max(8, rect.top + 10);
    const left = Math.max(8, Math.min(window.innerWidth - 180, rect.right - 172));
    host.style.top = `${Math.round(top)}px`;
    host.style.left = `${Math.round(left)}px`;
    host.style.display = "block";
  }

  function scheduleHide(delay = 2200) {
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      if (host && !hoveringButton) host.style.display = "none";
    }, delay);
  }

  function showFor(video) {
    if (!video || dismissedVideos.has(video)) return;
    const rect = video.getBoundingClientRect();
    if (rect.width < 220 || rect.height < 130) return;
    activeVideo = video;
    ensureButton();
    if (hideTimer) clearTimeout(hideTimer);
    positionFor(video);
  }

  document.addEventListener("mouseover", (e) => {
    const video = e.target && e.target.closest ? e.target.closest("video") : null;
    if (video) showFor(video);
  }, true);

  let lastMove = 0;
  document.addEventListener("mousemove", (e) => {
    const now = Date.now();
    if (now - lastMove < 180) return;
    lastMove = now;
    const videos = document.querySelectorAll("video");
    if (!videos.length) return;
    for (const v of videos) {
      if (dismissedVideos.has(v)) continue;
      const r = v.getBoundingClientRect();
      if (
        r.width >= 220 &&
        r.height >= 130 &&
        e.clientX >= r.left &&
        e.clientX <= r.right &&
        e.clientY >= r.top &&
        e.clientY <= r.bottom
      ) {
        showFor(v);
        scheduleHide(3200);
        return;
      }
    }
  }, { passive: true, capture: true });

  document.addEventListener("play", (e) => {
    if (e.target && e.target.tagName === "VIDEO") {
      showFor(e.target);
      scheduleHide(3500);
    }
  }, true);

  window.addEventListener("scroll", () => {
    if (host && host.style.display === "block" && activeVideo) positionFor(activeVideo);
  }, { passive: true });
})();
