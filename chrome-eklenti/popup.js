const DEFAULT_APP = "http://127.0.0.1:8765";
const $ = (selector) => document.querySelector(selector);

let appBase = DEFAULT_APP;
let activeBase = DEFAULT_APP;

function normalizeUrl(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  if (!/^https?:\/\//i.test(text) && /^[\w-]+(\.[\w-]+)+\//.test(text)) {
    return "https://" + text;
  }
  return text;
}

async function loadSettings() {
  const stored = await chrome.storage.sync.get({
    appUrl: DEFAULT_APP,
    autoIntercept: true,
  });
  appBase = String(stored.appUrl || DEFAULT_APP).replace(/\/+$/, "");
  activeBase = appBase;
  const toggle = $("#autoIntercept");
  if (toggle) toggle.checked = Boolean(stored.autoIntercept);
}

async function currentTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab || null;
  } catch {
    return null;
  }
}

async function getCookieHeader(url) {
  if (/^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\b/i.test(String(url || ""))) {
    return "";
  }
  try {
    const cookies = await chrome.cookies.getAll({ url });
    if (!cookies || !cookies.length) return "";
    return cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  } catch {
    return "";
  }
}

async function findRunningBase() {
  const candidates = [appBase];
  if (appBase === DEFAULT_APP) {
    candidates.push("http://127.0.0.1:8766", "http://127.0.0.1:8767", "http://127.0.0.1:8768");
  }
  for (const base of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 700);
    try {
      const response = await fetch(`${base}/api/status`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (response.ok) {
        const data = await response.json();
        activeBase = base;
        return { base, data };
      }
    } catch {
      /* devam */
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

function launchDesktopApp(targetUrl = "") {
  const proto = targetUrl
    ? `chester://download?url=${encodeURIComponent(targetUrl)}`
    : "chester://open";
  chrome.tabs.create({ url: proto, active: false }, (tab) => {
    if (tab && tab.id) {
      setTimeout(() => chrome.tabs.remove(tab.id).catch(() => {}), 1500);
    }
  });
}

async function openUrlInCrow(item) {
  const url = typeof item === "string" ? item : item.url;
  const cookies = (typeof item === "object" && item.cookie) || (await getCookieHeader(url));
  const payload = typeof item === "string"
    ? { url, cookies, source: "popup", open_modal: true }
    : {
        url: item.url,
        referer: item.referer || "",
        origin: item.origin || "",
        user_agent: item.userAgent || "",
        cookies,
        title: item.title || "",
        source: "media_picker",
        open_modal: true,
      };
  const status = $("#status");
  try {
    const res = await fetch(`${activeBase}/api/incoming`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      window.close();
      return;
    }
  } catch {
    /* sunucu kapalı */
  }
  launchDesktopApp(url);
  if (status) {
    status.className = "status warn";
    status.textContent = "Chester başlatılıyor…";
  }
}

async function loadDetectedMedia(tab) {
  const box = $("#detectedBox");
  const listEl = $("#detectedList");
  const countEl = $("#detectedCount");
  if (!box || !listEl || !countEl || !tab || !tab.id) return;
  try {
    const res = await chrome.runtime.sendMessage({ type: "getTabMedia", tabId: tab.id });
    const items = (res && res.items) || [];
    if (!items.length) {
      box.hidden = true;
      return;
    }
    countEl.textContent = String(items.length);
    listEl.innerHTML = "";
    for (const item of items) {
      const row = document.createElement("div");
      row.className = "detected-item";

      const tag = document.createElement("span");
      tag.className = "detected-tag";
      const sizeStr = item.size > 0 ? ` · ${(item.size / (1024 * 1024)).toFixed(1)} MB` : "";
      tag.textContent = (item.tag || "VIDEO") + sizeStr;

      const name = document.createElement("span");
      name.className = "detected-url";
      name.title = item.url;
      name.textContent = item.url.replace(/^https?:\/\//i, "");

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "detected-dl";
      btn.textContent = "İndir";
      btn.addEventListener("click", () => openUrlInCrow(item));

      row.append(tag, name, btn);
      listEl.appendChild(row);
    }
    box.hidden = false;
  } catch {
    box.hidden = true;
  }
}

async function checkApp() {
  const status = $("#status");
  const openBtn = $("#openApp");
  status.className = "status";
  status.textContent = "Uygulama kontrol ediliyor…";
  const found = await findRunningBase();
  if (found) {
    status.className = "status ok";
    status.textContent = found.data.ffmpeg
      ? `Bağlı · v${found.data.version || "2.0.0"}`
      : "Bağlı · FFmpeg bulunamadı";
    if (openBtn) openBtn.textContent = "Uygulamayı aç";
    return true;
  }
  status.className = "status warn";
  status.textContent = "Chester kapalı. “Chester'ı başlat” düğmesine basabilirsin.";
  if (openBtn) openBtn.textContent = "Chester'ı başlat";
  return false;
}

async function send() {
  const input = $("#url");
  const button = $("#send");
  const url = normalizeUrl(input.value);
  if (!/^https?:\/\//i.test(url)) {
    input.focus();
    input.classList.add("bad");
    const status = $("#status");
    status.className = "status warn";
    status.textContent = "Geçerli bir http(s) bağlantısı gir.";
    return;
  }

  button.disabled = true;
  button.textContent = "Gönderiliyor…";
  const tab = await currentTab();
  const cookies = await getCookieHeader(url);
  try {
    const res = await fetch(`${activeBase}/api/incoming`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url,
        referer: (tab && tab.url) || "",
        title: (tab && tab.title) || "",
        cookies,
        source: "popup",
        open_modal: true,
      }),
    });
    if (res.ok) {
      window.close();
      return;
    }
    throw new Error("Uygulama kapalı");
  } catch {
    launchDesktopApp(url);
    button.disabled = false;
    button.textContent = "İndirme yöneticisinde aç";
    const status = $("#status");
    status.className = "status warn";
    status.textContent = "Chester başlatılıyor… Birkaç saniye içinde açılır.";
  }
}

async function openApp() {
  const status = $("#status");
  try {
    const res = await fetch(`${activeBase}/api/focus`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    if (res.ok) {
      window.close();
      return;
    }
  } catch {
    /* sunucu kapalı */
  }
  launchDesktopApp();
  if (status) {
    status.className = "status warn";
    status.textContent = "Chester başlatılıyor…";
  }
  setTimeout(checkApp, 2200);
}

async function init() {
  await loadSettings();

  const tab = await currentTab();
  const url = tab && tab.url && /^https?:\/\//i.test(tab.url) ? tab.url : "";
  if (url) $("#url").value = url;
  await loadDetectedMedia(tab);

  $("#send").addEventListener("click", send);
  $("#openApp").addEventListener("click", openApp);
  $("#options").addEventListener("click", () => chrome.runtime.openOptionsPage());
  const toggle = $("#autoIntercept");
  if (toggle) {
    toggle.addEventListener("change", () => {
      chrome.storage.sync.set({ autoIntercept: toggle.checked });
    });
  }
  $("#url").addEventListener("input", (event) => {
    event.target.classList.remove("bad");
  });
  $("#url").addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) send();
  });

  await checkApp();
}

document.addEventListener("DOMContentLoaded", init);
