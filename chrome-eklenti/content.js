/* Chester Download Manager v2.0 - IDM tarzı video oynatıcı indirme düğmesi */
(() => {
  "use strict";

  // Önceki eklenti sürümünden kalan eski/yetim düğmeleri temizle (F5 gerekmeden yenilensin!)
  document.querySelectorAll('[data-chester-overlay="1"]').forEach((el) => el.remove());
  // Eski (v1.5) işaretsiz shadow host'ları temizle
  if (window.__chesterCleanup && typeof window.__chesterCleanup === "function") {
    try { window.__chesterCleanup(); } catch { /* yoksay */ }
  }

  const INSTANCE_ID = `ch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  window.__chesterOverlayInstance = INSTANCE_ID;
  window.__crowOverlayInit = true;

  let host = null;
  let btn = null;
  let closeBtn = null;
  let labelEl = null;
  let activeVideo = null;
  let hideTimer = null;
  let hoveringButton = false;
  let busy = false;
  const dismissedVideos = new WeakSet();

  function isCurrentInstance() {
    return window.__chesterOverlayInstance === INSTANCE_ID;
  }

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

  function fallbackProtocolUrl() {
    const params = new URLSearchParams();
    params.set("url", window.location.href);
    if (document.title) params.set("title", document.title.slice(0, 140));
    return `chester://download?${params.toString()}`;
  }

  function sendDownloadMessage(src, attempt = 0) {
    return new Promise((resolve) => {
      let settled = false;
      const done = (val) => {
        if (settled) return;
        settled = true;
        clearTimeout(hardTimer);
        resolve(val);
      };
      // Asla "Gönderiliyor..." durumunda takılı kalmasın (maksimum 3.5 sn)
      const hardTimer = setTimeout(() => {
        done({ ok: false, offline: true, launchUrl: fallbackProtocolUrl() });
      }, 3500);

      try {
        if (!chrome || !chrome.runtime || !chrome.runtime.id) {
          done({ ok: false, offline: true, launchUrl: fallbackProtocolUrl() });
          return;
        }
        chrome.runtime.sendMessage({ type: "downloadActiveMedia", srcUrl: src }, (res) => {
          if (chrome.runtime.lastError) {
            if (attempt < 1) {
              setTimeout(() => {
                clearTimeout(hardTimer);
                if (!settled) {
                  settled = true;
                  sendDownloadMessage(src, attempt + 1).then(resolve);
                }
              }, 220);
              return;
            }
            done({ ok: false, offline: true, launchUrl: fallbackProtocolUrl() });
            return;
          }
          done(res || { ok: false, offline: true, launchUrl: fallbackProtocolUrl() });
        });
      } catch {
        done({ ok: false, offline: true, launchUrl: fallbackProtocolUrl() });
      }
    });
  }

  function ensureButton() {
    if (host && host.isConnected) return;
    host = document.createElement("div");
    host.dataset.chesterOverlay = "1";
    host.style.cssText =
      "position:fixed;z-index:2147483647;display:none;pointer-events:auto;";
    const shadow = host.attachShadow({ mode: "closed" });
    shadow.innerHTML = `
      <style>
        .wrap {
          display:inline-flex;align-items:center;
          border:1px solid rgba(59,130,246,.6);border-radius:9px;
          background:rgba(10,14,24,.94);color:#f1f5f9;
          box-shadow:0 8px 22px rgba(0,0,0,.52);backdrop-filter:blur(8px);
          overflow:hidden;font:600 12px/1 "Segoe UI",system-ui,sans-serif;
        }
        button {
          display:inline-flex;align-items:center;gap:6px;border:0;margin:0;
          background:transparent;color:inherit;font:inherit;cursor:pointer;
          transition:background .12s;
        }
        .dl { padding:7px 11px; }
        .dl:hover { background:#2563eb; }
        .x {
          padding:7px 8px;border-left:1px solid rgba(255,255,255,.14);
          color:#94a3b8;font-size:13px;
        }
        .x:hover { background:rgba(248,113,113,.24);color:#fecaca; }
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
      if (busy) return;
      busy = true;
      const src = activeVideo && /^https?:/i.test(activeVideo.currentSrc || "")
        ? activeVideo.currentSrc
        : "";
      labelEl.textContent = "Açılıyor…";
      try {
        const res = await sendDownloadMessage(src);
        if (res && res.ok) {
          labelEl.textContent = "Chester'da açıldı ✓";
        } else if (res && res.launchUrl) {
          launchProtocol(res.launchUrl);
          labelEl.textContent = "Chester başlatılıyor…";
        } else {
          labelEl.textContent = "Chester kapalı";
        }
      } finally {
        setTimeout(() => {
          busy = false;
          if (labelEl) labelEl.textContent = "Chester ile indir";
        }, 2000);
      }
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
      if (host && !hoveringButton && !busy) host.style.display = "none";
    }, delay);
  }

  function showFor(video) {
    if (!isCurrentInstance() || !video || dismissedVideos.has(video)) return;
    const rect = video.getBoundingClientRect();
    if (rect.width < 220 || rect.height < 130) return;
    activeVideo = video;
    ensureButton();
    if (hideTimer) clearTimeout(hideTimer);
    positionFor(video);
  }

  const onMouseDown = (e) => {
    if (!isCurrentInstance()) return;
    if (e.altKey) {
      try {
        if (chrome && chrome.runtime && chrome.runtime.id) {
          chrome.runtime.sendMessage({ type: "altBypass" }, () => { void chrome.runtime.lastError; });
        }
      } catch { /* yoksay */ }
    }
  };

  const onMouseOver = (e) => {
    if (!isCurrentInstance()) return;
    const video = e.target && e.target.closest ? e.target.closest("video") : null;
    if (video) showFor(video);
  };

  let lastMove = 0;
  const onMouseMove = (e) => {
    if (!isCurrentInstance()) return;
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
  };

  const onPlay = (e) => {
    if (!isCurrentInstance()) return;
    if (e.target && e.target.tagName === "VIDEO") {
      showFor(e.target);
      scheduleHide(3500);
    }
  };

  const onScroll = () => {
    if (!isCurrentInstance()) return;
    if (host && host.style.display === "block" && activeVideo) positionFor(activeVideo);
  };

  document.addEventListener("mousedown", onMouseDown, true);
  document.addEventListener("mouseover", onMouseOver, true);
  document.addEventListener("mousemove", onMouseMove, { passive: true, capture: true });
  document.addEventListener("play", onPlay, true);
  window.addEventListener("scroll", onScroll, { passive: true });

  window.__chesterCleanup = () => {
    document.removeEventListener("mousedown", onMouseDown, true);
    document.removeEventListener("mouseover", onMouseOver, true);
    document.removeEventListener("mousemove", onMouseMove, { capture: true });
    document.removeEventListener("play", onPlay, true);
    window.removeEventListener("scroll", onScroll);
    if (host) host.remove();
  };
})();
