const DEFAULT_APP = "http://127.0.0.1:8765";
const MENU_ID = "chester-send";
const MEDIA_RE = /(\.m3u8|\.mpd|\.mp4|\.webm|\.mkv|\.mov|\.m4v)(\?|#|$)|[?&]mime=video(%2F|\/)/i;
const SKIP_RE = /(\.ts(\?|#|$)|\.m4s(\?|#|$)|init\.mp4|(?:^|[/_-])(seg|chunk|frag)[_-]?\d+|googlevideo\.com\/videoplayback|ytimg\.com|doubleclick\.net|googlesyndication\.com|googleadservices\.com|\/pagead\/)/i;
const MEDIA_CT_RE = /(mpegurl|dash\+xml|^video\/(mp4|webm|x-matroska|quicktime)|^audio\/(mpeg|mp4|aac|ogg|flac))/i;
const KNOWN_VIDEO_PAGE_RE = /^https?:\/\/(?:www\.|m\.|music\.|open\.|clips\.)?(?:youtube\.com\/(?:watch|shorts\/|live\/|playlist)|youtu\.be\/|instagram\.com\/(?:reel|reels|p|tv|stories)\/|tiktok\.com\/|x\.com\/.+\/status\/|twitter\.com\/.+\/status\/|vimeo\.com\/\d+|dailymotion\.com\/video\/|dai\.ly\/|facebook\.com\/(?:watch|reel|share\/v|.*\/videos\/)|fb\.watch\/|soundcloud\.com\/.+\/.+|twitch\.tv\/|kick\.com\/|rumble\.com\/|reddit\.com\/r\/.+\/comments\/|pinterest\.com\/pin\/|bilibili\.com\/video\/|streamable\.com\/)/i;

const tabMedia = new Map();
const tabLocks = new Map();
const requestMeta = new Map();
const interceptedIds = new Set();
let altBypassUntil = 0;

function runTabSerialized(tabId, fn) {
  const prev = tabLocks.get(tabId) || Promise.resolve();
  const next = prev.then(fn, fn);
  tabLocks.set(tabId, next);
  next.finally(() => {
    if (tabLocks.get(tabId) === next) tabLocks.delete(tabId);
  });
  return next;
}

function saveTabMediaSession(tabId) {
  if (!chrome.storage || !chrome.storage.session) return;
  const key = `media_${tabId}`;
  const list = tabMedia.get(tabId);
  if (list && list.length) {
    chrome.storage.session.set({ [key]: list }).catch(() => {});
  } else {
    chrome.storage.session.remove(key).catch(() => {});
  }
}

async function getTabMediaList(tabId) {
  const id = Number(tabId);
  if (!(id >= 0)) return [];
  const inMem = tabMedia.get(id);
  if (inMem && inMem.length) return inMem;
  if (chrome.storage && chrome.storage.session) {
    try {
      const key = `media_${id}`;
      const stored = await chrome.storage.session.get(key);
      if (Array.isArray(stored[key]) && stored[key].length) {
        tabMedia.set(id, stored[key]);
        return stored[key];
      }
    } catch { /* yoksay */ }
  }
  return [];
}

function mediaTag(url, contentType = "") {
  const low = String(url || "").toLowerCase();
  const ct = String(contentType || "").toLowerCase();
  if (low.includes(".m3u8") || ct.includes("mpegurl")) return "HLS";
  if (low.includes(".mpd") || ct.includes("dash+xml")) return "DASH";
  if (low.includes(".mp4") || low.includes(".m4v") || low.includes(".mov") || ct.includes("video/mp4")) return "MP4";
  if (low.includes(".webm") || ct.includes("video/webm")) return "WEBM";
  if (low.includes(".mkv") || ct.includes("matroska")) return "MKV";
  if (ct.startsWith("audio/")) return "SES";
  return "VIDEO";
}

function updateBadge(tabId) {
  if (tabId < 0) return;
  const list = tabMedia.get(tabId) || [];
  const text = list.length > 0 ? String(list.length) : "";
  chrome.action.setBadgeText({ tabId, text }).catch(() => {});
  if (text) {
    chrome.action.setBadgeBackgroundColor({ tabId, color: "#3b82f6" }).catch(() => {});
  }
}

function clearTabMedia(tabId) {
  if (tabId < 0) return;
  tabMedia.delete(tabId);
  saveTabMediaSession(tabId);
  updateBadge(tabId);
}

function pruneRequestMeta() {
  if (requestMeta.size < 250) return;
  const cutoff = Date.now() - 45000;
  for (const [key, val] of requestMeta.entries()) {
    if (val.ts < cutoff) requestMeta.delete(key);
  }
}

const YOUTUBE_PAGE_RE = /^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\b/i;

async function getCookieHeader(url) {
  if (YOUTUBE_PAGE_RE.test(String(url || ""))) return "";
  try {
    const cookies = await chrome.cookies.getAll({ url });
    if (!cookies || !cookies.length) return "";
    return cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  } catch {
    return "";
  }
}

function recordMedia(tabId, url, tag, meta = {}) {
  if (tabId < 0 || !url) return;
  if (!/^https?:\/\//i.test(url)) return;
  if (/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(url)) return;
  if (SKIP_RE.test(url)) return;

  runTabSerialized(tabId, async () => {
    const list = await getTabMediaList(tabId);
    const existing = list.find((item) => item.url === url);
    if (existing) {
      if (!existing.referer && meta.referer) existing.referer = meta.referer;
      if (!existing.origin && meta.origin) existing.origin = meta.origin;
      if (!existing.userAgent && meta.userAgent) existing.userAgent = meta.userAgent;
      if (!existing.cookie && meta.cookie) existing.cookie = meta.cookie;
      if (!existing.size && meta.size) existing.size = meta.size;
      saveTabMediaSession(tabId);
      return;
    }

    let tabTitle = "";
    let tabUrl = "";
    try {
      const tab = await chrome.tabs.get(tabId);
      tabTitle = (tab && tab.title) ? tab.title.trim() : "";
      tabUrl = (tab && tab.url) ? tab.url : "";
    } catch { /* sekme kapanmış olabilir */ }

    const entry = {
      url,
      tag,
      size: meta.size || 0,
      referer: meta.referer || meta.origin || tabUrl || "",
      origin: meta.origin || "",
      userAgent: meta.userAgent || "",
      cookie: meta.cookie || "",
      title: tabTitle,
      ts: Date.now(),
    };

    if (tag === "HLS" || tag === "DASH") {
      list.unshift(entry);
    } else {
      list.push(entry);
    }
    if (list.length > 20) list.length = 20;
    tabMedia.set(tabId, list);
    saveTabMediaSession(tabId);
    updateBadge(tabId);
  });
}

function buildProtocolUrl(url, referer = "", title = "") {
  const params = new URLSearchParams();
  if (url) params.set("url", url);
  if (referer) params.set("referer", referer);
  if (title) params.set("title", title.slice(0, 140));
  return `chester://download?${params.toString()}`;
}

async function reinjectAllTabs() {
  if (!chrome.scripting || !chrome.tabs) return;
  try {
    const tabs = await chrome.tabs.query({ url: ["http://*/*", "https://*/*"] });
    for (const tab of tabs) {
      if (!tab || !tab.id) continue;
      chrome.scripting.executeScript({
        target: { tabId: tab.id, allFrames: true },
        files: ["content.js"],
      }).catch(() => {});
    }
  } catch { /* yoksay */ }
}

function setupMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: "Chester ile indir",
      contexts: ["link", "video", "audio", "image"],
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  setupMenus();
  reinjectAllTabs();
});

chrome.runtime.onStartup.addListener(() => {
  setupMenus();
  reinjectAllTabs();
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID) return;
  const url = info.linkUrl || info.srcUrl;
  if (!url) return;
  const cookies = await getCookieHeader(url);
  await sendToApp({
    url,
    referer: info.pageUrl || (tab && tab.url) || "",
    cookies,
    title: (tab && tab.title) || "",
    source: "context_menu",
    open_modal: KNOWN_VIDEO_PAGE_RE.test(url),
  });
});

chrome.webRequest.onSendHeaders.addListener(
  (details) => {
    if (!details || details.tabId < 0) return;
    const headers = details.requestHeaders || [];
    let referer = "";
    let origin = "";
    let userAgent = "";
    let cookie = "";
    for (const h of headers) {
      const name = (h.name || "").toLowerCase();
      if (name === "referer") referer = h.value || "";
      else if (name === "origin") origin = h.value || "";
      else if (name === "user-agent") userAgent = h.value || "";
      else if (name === "cookie") cookie = h.value || "";
    }
    const meta = { referer, origin, userAgent, cookie, ts: Date.now() };
    requestMeta.set(details.requestId, meta);
    pruneRequestMeta();

    const url = details.url || "";
    if (MEDIA_RE.test(url) && !SKIP_RE.test(url)) {
      recordMedia(details.tabId, url, mediaTag(url), meta);
    }
  },
  { urls: ["<all_urls>"] },
  ["requestHeaders", "extraHeaders"]
);

chrome.webRequest.onHeadersReceived.addListener(
  (details) => {
    if (!details || details.tabId < 0) return;
    const url = details.url || "";
    if (!/^https?:\/\//i.test(url) || SKIP_RE.test(url)) return;
    const headers = details.responseHeaders || [];
    let contentType = "";
    let contentLength = 0;
    for (const h of headers) {
      const n = (h.name || "").toLowerCase();
      if (n === "content-type") contentType = h.value || "";
      else if (n === "content-length") contentLength = parseInt(h.value || "0", 10) || 0;
    }
    if (MEDIA_CT_RE.test(contentType)) {
      const meta = { ...(requestMeta.get(details.requestId) || {}), size: contentLength };
      recordMedia(details.tabId, url, mediaTag(url, contentType), meta);
    }
  },
  { urls: ["<all_urls>"] },
  ["responseHeaders"]
);

chrome.tabs.onRemoved.addListener((tabId) => {
  tabMedia.delete(tabId);
  saveTabMediaSession(tabId);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url) {
    clearTabMedia(tabId);
  }
});

if (chrome.webNavigation && chrome.webNavigation.onHistoryStateUpdated) {
  chrome.webNavigation.onHistoryStateUpdated.addListener((details) => {
    if (details && details.frameId === 0 && details.tabId >= 0) {
      clearTabMedia(details.tabId);
    }
  });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg) return false;
  if (msg.type === "altBypass") {
    altBypassUntil = Date.now() + 3500;
    sendResponse({ ok: true });
    return false;
  }
  if (msg.type === "getTabMedia") {
    getTabMediaList(msg.tabId).then((items) => sendResponse({ items }));
    return true;
  }
  if (msg.type === "downloadActiveMedia") {
    const tabId = sender && sender.tab ? sender.tab.id : -1;
    const tabUrl = (sender && sender.tab && sender.tab.url) || "";
    const tabTitle = (sender && sender.tab && sender.tab.title) || "";

    (async () => {
      let target = null;

      if (tabUrl && KNOWN_VIDEO_PAGE_RE.test(tabUrl)) {
        const cookies = await getCookieHeader(tabUrl);
        target = {
          url: tabUrl,
          referer: tabUrl,
          cookies,
          title: tabTitle,
          source: "overlay",
          open_modal: true,
        };
      }

      if (!target && msg.srcUrl && /^https?:\/\//i.test(msg.srcUrl) && !SKIP_RE.test(msg.srcUrl)) {
        const list = tabId >= 0 ? (await getTabMediaList(tabId)) : [];
        const matched = list.find((item) => item.url === msg.srcUrl);
        const cookies = (matched && matched.cookie) || (await getCookieHeader(msg.srcUrl));
        target = {
          url: msg.srcUrl,
          referer: (matched && matched.referer) || tabUrl,
          origin: (matched && matched.origin) || "",
          user_agent: (matched && matched.userAgent) || "",
          cookies,
          title: (matched && matched.title) || tabTitle,
          source: "overlay",
          open_modal: true,
        };
      }

      if (!target) {
        const list = tabId >= 0 ? (await getTabMediaList(tabId)) : [];
        if (list.length > 0) {
          const best = list[0];
          const cookies = best.cookie || (await getCookieHeader(best.url));
          target = {
            url: best.url,
            referer: best.referer || tabUrl,
            origin: best.origin || "",
            user_agent: best.userAgent || "",
            cookies,
            title: best.title || tabTitle,
            source: "overlay",
            open_modal: true,
          };
        }
      }

      if (!target && tabUrl && /^https?:\/\//i.test(tabUrl)) {
        const cookies = await getCookieHeader(tabUrl);
        target = {
          url: tabUrl,
          referer: tabUrl,
          cookies,
          title: tabTitle,
          source: "overlay",
          open_modal: true,
        };
      }

      if (!target) {
        sendResponse({ ok: false, offline: false });
        return;
      }

      const ok = await sendToApp(target);
      sendResponse({
        ok,
        offline: !ok,
        launchUrl: !ok ? buildProtocolUrl(target.url, target.referer, target.title) : "",
      });
    })();
    return true;
  }
  return false;
});

async function getSettings() {
  const stored = await chrome.storage.sync.get({
    appUrl: DEFAULT_APP,
    autoIntercept: true,
    excludedDomains: "",
  });
  const excluded = String(stored.excludedDomains || "")
    .split(/[\r\n,]+/)
    .map((s) => s.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0])
    .filter(Boolean);
  return {
    appUrl: String(stored.appUrl || DEFAULT_APP).replace(/\/+$/, ""),
    autoIntercept: Boolean(stored.autoIntercept),
    excluded,
  };
}

function isExcludedUrl(url, excluded) {
  if (!excluded || !excluded.length) return false;
  try {
    const host = new URL(url).hostname.toLowerCase();
    return excluded.some((domain) => host === domain || host.endsWith("." + domain));
  } catch {
    return false;
  }
}

async function pingBase(base, timeoutMs = 800) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${base}/api/status`, {
      cache: "no-store",
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function resolveActiveBase(configuredBase) {
  if (await pingBase(configuredBase, 900)) return configuredBase;
  if (configuredBase === DEFAULT_APP) {
    for (const port of [8766, 8767, 8768]) {
      const candidate = `http://127.0.0.1:${port}`;
      if (await pingBase(candidate, 450)) return candidate;
    }
  }
  return null;
}

async function sendToApp(input) {
  const payload = typeof input === "string" ? { url: input } : (input || {});
  if (!payload.url) return false;
  const { appUrl } = await getSettings();
  const activeBase = await resolveActiveBase(appUrl);
  if (!activeBase) return false;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    const res = await fetch(`${activeBase}/api/incoming`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!res.ok) return false;
    const data = await res.json().catch(() => ({ ok: true }));
    return Boolean(data && data.ok !== false);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

function basenameOnly(path) {
  return String(path || "").replace(/\\/g, "/").split("/").pop() || "";
}

chrome.downloads.onCreated.addListener(async (item) => {
  try {
    if (!item || interceptedIds.has(item.id)) return;
    if (Date.now() < altBypassUntil) return;

    const { appUrl, autoIntercept, excluded } = await getSettings();
    if (!autoIntercept) return;

    const url = item.finalUrl || item.url || "";
    if (!/^https?:\/\//i.test(url)) return;
    if (/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/i.test(url)) return;
    if (isExcludedUrl(url, excluded)) return;
    if (String(item.mime || "").toLowerCase().includes("text/html")) return;
    if (KNOWN_VIDEO_PAGE_RE.test(url)) return;

    const activeBase = await resolveActiveBase(appUrl);
    if (!activeBase) return;

    interceptedIds.add(item.id);
    if (interceptedIds.size > 200) interceptedIds.clear();

    const cookies = await getCookieHeader(url);
    const ok = await sendToApp({
      url,
      referer: item.referrer || "",
      cookies,
      filename: basenameOnly(item.filename),
      source: "browser_download",
    });

    if (!ok) return;

    try {
      await chrome.downloads.cancel(item.id);
    } catch { /* yoksay */ }
    try {
      await chrome.downloads.erase({ id: item.id });
    } catch { /* yoksay */ }
  } catch {
    /* tarayıcı indirmeyi normal sürdürsün */
  }
});
