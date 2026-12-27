/* Chester Download Manager - arayüz mantığı */
(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const modalEl = $("#modal");
  const modalBody = $("#modalBody");
  const jobsEl = $("#jobs");
  const resultsEl = $("#results");
  const qInput = $("#q");
  const goBtn = $("#goBtn");
  const playerPanel = $("#playerPanel");
  const playerStage = $("#playerStage");
  const playerVideo = $("#playerVideo");
  const playerAudio = $("#playerAudio");
  const playerCover = $("#playerCover");
  const playerPoster = $("#playerPoster");
  const playerPlay = $("#playerPlay");
  const playerStatus = $("#playerStatus");
  const playerStatusText = $("#playerStatusText");
  const audioVisual = $("#audioVisual");
  const audioArt = $("#audioArt");
  const themeToggle = $("#themeToggle");
  const linkForm = $("#linkForm");
  const linkUrlInput = $("#linkUrl");
  const linkNameInput = $("#linkName");
  const linkSegmentsSelect = $("#linkSegments");
  const linkRefererInput = $("#linkReferer");
  const linkProbeBtn = $("#linkProbe");
  const linkStartBtn = $("#linkStart");
  const fileInfoEl = $("#fileInfo");

  let modal = null;
  let jobs = [];
  let lastJobsSignature = "";
  const seenStatus = new Map();
  let pollBusy = false;
  let searchSeq = 0;
  let currentView = "manager";
  let currentCategory = "all";
  let jobsQuery = "";
  let jobsSort = "newest";
  const speedHistory = new Array(24).fill(0);
  let pendingManagerUrl = "";
  let incomingContext = { url: "", referer: "", origin: "", user_agent: "", cookies: "", title: "" };
  let lastAutoName = "";
  let fileProbe = { url: "", info: null, seq: 0 };
  let updateInfo = null;
  let appFrozen = false;
  let lastStructureSignature = "";
  const incomingQueue = [];
  let incomingBusy = false;
  let appStatusCache = {
    download_dir: "",
    max_concurrent: 2,
    speed_limit_kbps: 0,
    clipboard_monitor: false,
    schedule_time: "",
    on_queue_done: "none",
  };
  let activeFileConfirm = null;
  let activeRefreshJobId = "";
  let currentClipboardUrl = "";

  const THEME_KEY = "chester-theme";
  const LANG_KEY = "chester-lang";
  let currentLang = (() => {
    try {
      return (localStorage.getItem(LANG_KEY) || localStorage.getItem("crow-lang")) === "en" ? "en" : "tr";
    } catch { return "tr"; }
  })();

  const I18N_EN = {
    cats: {
      all: "All",
      active: "Downloading",
      paused: "Paused",
      done: "Completed",
      video: "Video",
      audio: "Music",
      program: "Programs",
      archive: "Archives",
      document: "Documents",
      image: "Images",
      other: "Other",
    },
    strings: {
      brandSub: "Download Manager",
      groupDownloads: "Downloads",
      groupCategories: "Categories",
      groupTools: "Tools",
      catAll: "All",
      catActive: "Downloading",
      catPaused: "Paused",
      catDone: "Completed",
      catVideo: "Video",
      catAudio: "Music",
      catProgram: "Programs",
      catArchive: "Archives",
      catDocument: "Documents",
      catImage: "Images",
      catOther: "Other",
      toolVideo: "Video & Music",
      toolExtension: "Chrome Extension",
      speedLabel: "Current speed",
      speedLimitLabel: "Speed limit",
      unlimited: "Unlimited",
      folderBtn: "Folder",
      settingsBtn: "Settings",
      managerTitle: "Downloads",
      newDownloadBtn: "New download",
      batchBtn: "Batch",
      schedulerBtn: "Scheduler",
      clipboardBtn: "Clipboard",
      kpiActive: "Active downloads",
      kpiSpeed: "Live speed",
      kpiCompleted: "Completed",
      kpiFolder: "Save folder",
      downloadBtn: "Download",
      dismissBtn: "Dismiss",
      pasteBtn: "Paste",
      probeBtn: "Check",
      saveOptions: "Save options",
      saveAsLabel: "Save as (optional)",
      connectionsLabel: "Connections",
      folderLabel: "Folder (optional)",
      browseBtn: "Browse…",
      sortNewest: "Newest",
      sortOldest: "Oldest",
      sortName: "Name",
      sortSize: "Size",
      sortStatus: "Status",
      pauseAllBtn: "Pause all",
      resumeAllBtn: "Resume all",
      clearJobsBtn: "Clear finished",
      openFolderBtn: "Open folder",
      rightClickHint: "Tip: Double-click for details, right-click for menu",
      pasteLinkAction: "Paste link",
      searchVideoAction: "Search video",
      videoTitle: "Video & Music",
      videoSub: "Paste a link or search for any video or song.",
      searchBtn: "Search",
      step1Title: "Paste link",
      step1Desc: "Copy a video URL and paste it above, or send it in 1 click with the Chrome extension.",
      step2Title: "Preview & choose",
      step2Desc: "Watch in the built-in player (including HLS), and choose up to 8K video or MP3/FLAC.",
      step3Title: "Download",
      step3Desc: "Download in one click and track live speed & queue in Downloads.",
      previewHeading: "Preview",
      audioTab: "Audio",
      previewQuality: "Preview quality",
      downloadVideoBtn: "Download video",
      downloadMp3Btn: "Download as MP3",
      allDownloadOptions: "All download options",
      clearBtn: "Clear",
      noResultsTitle: "No results found",
      noResultsDesc: "Try a different search keyword or paste a direct link.",
      extSub: "Automatically takes over browser downloads like IDM and grabs page videos in one click.",
      extSetupTitle: "Installation",
      extStep1T: "Open extension folder",
      extStep1D: "The button below opens the bundled extension folder.",
      extStep2T: "Open chrome://extensions in Chrome",
      extStep2D: "Type this address in a new tab.",
      extStep3T: "Enable Developer Mode",
      extStep3D: "Turn on the Developer Mode toggle in the top right corner.",
      extStep4T: "Click “Load unpacked”",
      extStep4D: "Select the folder from step 1 and you are ready.",
      openExtFolderBtn: "Open extension folder",
      refreshStatusBtn: "Refresh status",
      extWhatTitle: "What does it do?",
      extFeat1: "Takes over Chrome downloads automatically with multi-connection acceleration.",
      extFeat2: "Shows a Download with Chester button on YouTube, Instagram, TikTok, X & HLS/MP4 videos.",
      extFeat3: "Hold Alt while clicking a link to temporarily bypass interception.",
      extFeat4: "Can automatically launch Chester via chester:// even when closed.",
      extNoteTitle: "Update note",
      extNoteDesc: "After updating Chester, click Reload once on chrome://extensions — open tabs upgrade automatically.",
      dropTitle: "Drop to download",
      dropSub: "Drop any URL or a .txt file containing URLs anywhere here.",
    },
    linkPlaceholder: "Paste a file or video link, or drop onto window (https://...)",
    jobsSearch: "Search downloads…",
    qPlaceholder: "Paste a link or search for a video / song",
  };

  const I18N_TR = {
    cats: {
      all: "Tümü",
      active: "İndiriliyor",
      paused: "Duraklatıldı",
      done: "Tamamlanan",
      video: "Video",
      audio: "Müzik",
      program: "Programlar",
      archive: "Arşivler",
      document: "Belgeler",
      image: "Görseller",
      other: "Diğer",
    },
    strings: {
      brandSub: "İndirme Yöneticisi",
      groupDownloads: "İndirmeler",
      groupCategories: "Kategoriler",
      groupTools: "Araçlar",
      catAll: "Tümü",
      catActive: "İndiriliyor",
      catPaused: "Duraklatıldı",
      catDone: "Tamamlanan",
      catVideo: "Video",
      catAudio: "Müzik",
      catProgram: "Programlar",
      catArchive: "Arşivler",
      catDocument: "Belgeler",
      catImage: "Görseller",
      catOther: "Diğer",
      toolVideo: "Video & Müzik",
      toolExtension: "Chrome Eklentisi",
      speedLabel: "Anlık hız",
      speedLimitLabel: "Hız sınırı",
      unlimited: "Sınırsız",
      folderBtn: "Klasör",
      settingsBtn: "Ayarlar",
      managerTitle: "İndirmeler",
      newDownloadBtn: "Yeni indirme",
      batchBtn: "Toplu indir",
      schedulerBtn: "Zamanlayıcı",
      clipboardBtn: "Pano izle",
      kpiActive: "Aktif indirme",
      kpiSpeed: "Anlık hız",
      kpiCompleted: "Tamamlanan",
      kpiFolder: "Kayıt klasörü",
      downloadBtn: "İndir",
      dismissBtn: "Yoksay",
      pasteBtn: "Yapıştır",
      probeBtn: "Kontrol et",
      saveOptions: "Kayıt seçenekleri",
      saveAsLabel: "Farklı kaydet (isteğe bağlı)",
      connectionsLabel: "Bağlantı sayısı",
      folderLabel: "Klasör (isteğe bağlı)",
      browseBtn: "Gözat…",
      sortNewest: "En yeni",
      sortOldest: "En eski",
      sortName: "Ada göre",
      sortSize: "Boyuta göre",
      sortStatus: "Duruma göre",
      pauseAllBtn: "Tümünü durdur",
      resumeAllBtn: "Tümünü sürdür",
      clearJobsBtn: "Tamamlananları temizle",
      openFolderBtn: "Klasörü aç",
      rightClickHint: "İpucu: Ayrıntılar için çift tıkla, menü için sağ tıkla",
      pasteLinkAction: "Bağlantı yapıştır",
      searchVideoAction: "Video ara",
      videoTitle: "Video & Müzik",
      videoSub: "Bağlantıyı yapıştır ya da aramak istediğin videoyu yaz.",
      searchBtn: "Ara",
      step1Title: "Bağlantıyı yapıştır",
      step1Desc: "Videoyu açtığın sitenin adresini kopyalayıp yukarıdaki alana yapıştır veya Chrome eklentisiyle tek tıkla gönder.",
      step2Title: "Önizle ve seç",
      step2Desc: "Videoyu yerleşik oynatıcıda (HLS dahil) izleyebilir, 8K'ya kadar çözünürlük veya MP3/FLAC seçebilirsin.",
      step3Title: "İndir",
      step3Desc: "Tek tıkla indir, çoklu kuyruğu ve hızı İndirmeler bölümünden anlık takip et.",
      previewHeading: "Önizleme",
      audioTab: "Ses",
      previewQuality: "Önizleme kalitesi",
      downloadVideoBtn: "Video indir",
      downloadMp3Btn: "MP3 olarak indir",
      allDownloadOptions: "Tüm indirme seçenekleri",
      clearBtn: "Temizle",
      noResultsTitle: "Sonuç bulunamadı",
      noResultsDesc: "Farklı bir kelimeyle aramayı dene ya da doğrudan bağlantı yapıştır.",
      extSub: "Tarayıcı indirmelerini IDM gibi otomatik devralır, sayfadaki videoları tek tıkla yakalar.",
      extSetupTitle: "Kurulum",
      extStep1T: "Eklenti klasörünü aç",
      extStep1D: "Aşağıdaki düğme, uygulamayla birlikte gelen güncel eklenti klasörünü açar.",
      extStep2T: "Chrome'da chrome://extensions adresini aç",
      extStep2D: "Yeni bir sekmede bu adresi yaz.",
      extStep3T: "Geliştirici modunu aç",
      extStep3D: "Sayfanın sağ üstündeki “Geliştirici modu” anahtarını etkinleştir.",
      extStep4T: "“Paketlenmemiş öğe yükle”ye bas",
      extStep4D: "Açılan pencerede 1. adımda açtığın klasörü seç. Hepsi bu kadar.",
      openExtFolderBtn: "Eklenti klasörünü aç",
      refreshStatusBtn: "Durumu yenile",
      extWhatTitle: "Neler yapar?",
      extFeat1: "Chrome indirmelerini IDM gibi otomatik olarak çok bağlantılı Chester motoruna aktarır.",
      extFeat2: "YouTube, Instagram, TikTok, X ve HLS/MP4 oynatıcıların üzerinde Chester ile indir düğmesi çıkarır.",
      extFeat3: "Alt tuşunu basılı tutarak geçici olarak tarayıcıyla normal indirebilirsin.",
      extFeat4: "Chester kapalıyken bile chester:// ile uygulamayı otomatik başlatır.",
      extNoteTitle: "Güncelleme notu",
      extNoteDesc: "Chester'ı güncelledikten sonra Chrome'da chrome://extensions sayfasından eklentideki Yenile düğmesine bir kez basman yeterli; açık sekmelerdeki düğmeler otomatik güncellenir.",
      dropTitle: "İndirmek için bırak",
      dropSub: "Doğrudan bağlantı veya URL içeren .txt dosyasını buraya bırakabilirsin.",
    },
    linkPlaceholder: "Dosya veya video bağlantısını yapıştır ya da pencereye sürükle (https://...)",
    jobsSearch: "İndirmelerde ara…",
    qPlaceholder: "Bağlantı yapıştır veya video / şarkı ara",
  };

  function tr(trText, enText) {
    return currentLang === "en" ? enText : trText;
  }

  function applyLanguage(lang, persist = true) {
    currentLang = lang === "en" ? "en" : "tr";
    document.documentElement.lang = currentLang;
    if (persist) {
      try { localStorage.setItem(LANG_KEY, currentLang); } catch { /* yoksay */ }
    }
    const dict = currentLang === "en" ? I18N_EN : I18N_TR;
    $$("[data-i18n]").forEach((el) => {
      const key = el.dataset.i18n;
      if (key && dict.strings[key]) el.textContent = dict.strings[key];
    });
    if (linkUrlInput) linkUrlInput.placeholder = dict.linkPlaceholder;
    if ($("#jobsSearch")) $("#jobsSearch").placeholder = dict.jobsSearch;
    if (qInput) qInput.placeholder = dict.qPlaceholder;
    updateCategoryUI();
    updateSidebarStats();
    updateQueueDoneBadge(appStatusCache.on_queue_done);
    updateScheduleBadge(appStatusCache.schedule_time);
    renderJobs(true);
  }

  async function pickFolderForInput(inputEl) {
    if (!inputEl) return;
    try {
      const data = await api("/api/pick-folder", { method: "POST" });
      if (data && data.path) inputEl.value = data.path;
    } catch (error) {
      toast(error.message, "err");
    }
  }
  const VIEW_ALIASES = {
    home: "manager",
    anasayfa: "manager",
    video: "video",
    media: "video",
    manager: "manager",
    yonetici: "manager",
    extension: "extension",
    eklenti: "extension",
  };
  const CATEGORY_LABELS = {
    all: "Tümü",
    active: "Aktif",
    done: "Tamamlanan",
    video: "Video",
    audio: "Müzik",
    program: "Programlar",
    archive: "Arşivler",
    document: "Belgeler",
    image: "Görseller",
    other: "Diğer",
  };
  const CATEGORY_SHORT = {
    video: "VID",
    audio: "SES",
    program: "APP",
    archive: "ZIP",
    document: "DOC",
    image: "IMG",
    other: "DOSYA",
  };
  const CATEGORY_ICONS = {
    video: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M10 9.2v5.6l4.8-2.8z"/></svg>`,
    audio: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>`,
    program: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.6"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.6"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.6"/></svg>`,
    archive: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 8v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8"/><rect x="2" y="3" width="20" height="5" rx="1"/><path d="M10 12h4"/></svg>`,
    document: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/></svg>`,
    image: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2.5"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/></svg>`,
    other: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M13 2v7h7"/></svg>`,
  };

  const player = {
    url: "",
    downloadUrl: "",
    info: null,
    mode: "video",
    quality: "",
    local: false,
    localSrc: "",
    started: false,
    loading: false,
    canPlay: false,
    progressiveTried: false,
    usingProgressive: false,
    requestSeq: 0,
    playSeq: 0,
  };

  /* ----------------------------- yardımcılar ----------------------------- */
  const STATUS_LABELS = {
    queued: "Sırada",
    starting: "Hazırlanıyor",
    downloading: "İndiriliyor",
    processing: "Dönüştürülüyor",
    cancelling: "İptal ediliyor",
    done: "Tamamlandı",
    error: "Hata",
    cancelled: "İptal edildi",
  };

  const ACTIVE_STATES = new Set(["queued", "starting", "downloading", "processing", "cancelling"]);

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[ch]));
  }

  function fmtDuration(seconds) {
    if (seconds === null || seconds === undefined || Number.isNaN(Number(seconds))) return "";
    const total = Math.round(Number(seconds));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
  }

  function fmtBytes(bytes) {
    const n = Number(bytes);
    if (!n || n <= 0) return "";
    const units = ["B", "KB", "MB", "GB", "TB"];
    let value = n;
    let i = 0;
    while (value >= 1024 && i < units.length - 1) {
      value /= 1024;
      i += 1;
    }
    return `${value.toFixed(value >= 10 || i === 0 ? 0 : 1)} ${units[i]}`;
  }

  function fmtSpeed(bytesPerSec) {
    return bytesPerSec ? `${fmtBytes(bytesPerSec)}/sn` : "";
  }

  function fmtEta(seconds) {
    if (seconds === null || seconds === undefined || seconds === "" || Number.isNaN(Number(seconds))) return "";
    const total = Math.round(Number(seconds));
    if (total <= 0) return "";
    if (total < 60) return `${total} sn`;
    return `${Math.floor(total / 60)} dk ${total % 60} sn`;
  }

  function videoLabel(height) {
    const h = Number(height);
    if (h >= 4320) return "8K";
    if (h >= 2160) return "4K";
    if (h >= 1440) return "2K";
    return `${h}p`;
  }

  function normalizeInput(value) {
    let text = String(value || "").trim();
    if (!text) return "";
    if (!/^https?:\/\//i.test(text) && /^[\w-]+(\.[\w-]+)+\//.test(text)) {
      text = "https://" + text;
    }
    if (/^spotify:(track|album|playlist|artist|episode|show):[\w]+$/i.test(text)) {
      const parts = text.split(":");
      text = `https://open.spotify.com/${parts[1]}/${parts[2]}`;
    }
    return text;
  }

  function isUrl(value) {
    return /^https?:\/\//i.test(normalizeInput(value));
  }

  function isMediaPageUrl(url) {
    const value = String(url || "");
    if (/(\.m3u8|\.mpd)(\?|#|$)/i.test(value)) return true;
    return /^https?:\/\/(?:www\.|m\.|music\.|open\.|clips\.)?(?:youtube\.com|youtu\.be|instagram\.com|tiktok\.com|x\.com|twitter\.com|vimeo\.com|dailymotion\.com|dai\.ly|facebook\.com|fb\.watch|soundcloud\.com|twitch\.tv|reddit\.com|redd\.it|pinterest\.com|pin\.it|kick\.com|rumble\.com|bilibili\.com|streamable\.com|loom\.com|ok\.ru|vk\.com|bandcamp\.com|mixcloud\.com|odysee\.com|ted\.com)\b/i.test(
      value
    );
  }

  function isHtmlContentType(contentType) {
    return String(contentType || "").toLowerCase().includes("text/html");
  }

  async function api(path, options = {}) {
    const response = await fetch(path, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    if (!response.ok) {
      throw new Error((data && data.error) || `Sunucu hatası (${response.status})`);
    }
    return data || {};
  }

  function toast(message, kind = "ok") {
    const el = document.createElement("div");
    el.className = `toast ${kind}`;
    el.textContent = message;
    $("#toasts").appendChild(el);
    window.setTimeout(() => {
      el.classList.add("out");
      window.setTimeout(() => el.remove(), 250);
    }, 4200);
  }

  function skeletons(count) {
    return Array.from({ length: count }, () => `
      <div class="skeleton">
        <div class="sk-thumb"></div>
        <div class="sk-line"></div>
        <div class="sk-line short"></div>
      </div>`).join("");
  }

  /* -------------------------------- tema --------------------------------- */
  function currentTheme() {
    return document.documentElement.dataset.theme === "light" ? "light" : "dark";
  }

  function applyTheme(theme, persist = true) {
    const next = theme === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    if (themeToggle) {
      themeToggle.setAttribute("aria-pressed", next === "light" ? "true" : "false");
      themeToggle.title = next === "light" ? "Koyu temaya geç" : "Açık temaya geç";
    }
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch { /* yoksay */ }
    }
  }

  /* ------------------------------- bölümler ------------------------------ */
  function parseRoute() {
    const raw = String(location.hash || "").replace(/^#\/?/, "");
    const [path, query] = raw.split("?");
    return {
      view: VIEW_ALIASES[(path || "").toLowerCase()] || "home",
      params: new URLSearchParams(query || ""),
    };
  }

  function applyView(name, { scroll = false, updateHash = true } = {}) {
    const target = VIEW_ALIASES[name] || "manager";
    currentView = target;

    $$("[data-view-panel]").forEach((panel) => {
      panel.hidden = panel.dataset.viewPanel !== target;
    });

    $$(".navlink").forEach((link) => {
      const active = link.dataset.view === target;
      link.classList.toggle("active", active);
      if (active) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
    updateCategoryUI();

    if (updateHash) {
      const hash = `#/${target}`;
      if (location.hash !== hash) history.pushState(null, "", hash);
    }

    if (target === "manager" && pendingManagerUrl) {
      const url = pendingManagerUrl;
      pendingManagerUrl = "";
      prefillManagerUrl(url);
    }
    if (target === "extension") loadExtensionStatus();
    if (scroll) window.scrollTo({ top: 0, behavior: "smooth" });
    return target;
  }

  function goView(name, { scroll = true } = {}) {
    return applyView(name, { scroll, updateHash: true });
  }

  /* ------------------------------- durum --------------------------------- */
  async function loadStatus() {
    const pill = $("#statusPill");
    const text = $("#statusText");
    try {
      const status = await api("/api/status");
      pill.classList.remove("err", "warn", "ok");
      if (status.ffmpeg) {
        pill.classList.add("ok");
        text.textContent = "Hazır";
        pill.title = "Video ve müzik dönüştürme hazır.";
      } else {
        pill.classList.add("warn");
        text.textContent = "Dönüştürücü eksik";
        pill.title = "Dönüştürücü bulunamadı. MP3 ve video birleştirme kullanılamaz.";
      }
      if (status.version && $("#versionBadge")) {
        $("#versionBadge").textContent = `v${status.version}`;
      }
      appStatusCache = {
        download_dir: status.download_dir || "",
        max_concurrent: Number(status.max_concurrent || 2),
        speed_limit_kbps: Number(status.speed_limit_kbps || 0),
        clipboard_monitor: Boolean(status.clipboard_monitor),
        schedule_time: status.schedule_time || "",
        on_queue_done: status.on_queue_done || "none",
      };
      if ($("#kpiFolderVal")) {
        const folderText = appStatusCache.download_dir || "";
        const shortFolder = folderText.split(/[\\/]/).filter(Boolean).slice(-2).join("\\") || folderText;
        $("#kpiFolderVal").textContent = shortFolder || "—";
        $("#kpiFolderVal").title = folderText;
      }
      if ($("#kpiMaxConc")) {
        $("#kpiMaxConc").textContent = tr(`maks. ${appStatusCache.max_concurrent}`, `max ${appStatusCache.max_concurrent}`);
      }
      if ($("#kpiLimitTag")) {
        $("#kpiLimitTag").textContent = appStatusCache.speed_limit_kbps > 0
          ? `${fmtBytes(appStatusCache.speed_limit_kbps * 1024)}/sn`
          : tr("sınırsız", "unlimited");
      }
      const clipBtn = $("#clipboardToggleBtn");
      if (clipBtn) {
        clipBtn.classList.toggle("is-active-toggle", appStatusCache.clipboard_monitor);
        clipBtn.setAttribute("aria-pressed", appStatusCache.clipboard_monitor ? "true" : "false");
      }
      if (status.language && status.language !== currentLang) {
        applyLanguage(status.language, true);
      }
      const speedSel = $("#speedLimitSelect");
      if (speedSel && typeof status.speed_limit_kbps === "number") {
        const val = String(status.speed_limit_kbps);
        if (Array.from(speedSel.options).some((o) => o.value === val)) {
          speedSel.value = val;
        }
      }
      updateQueueDoneBadge(appStatusCache.on_queue_done);
      updateScheduleBadge(appStatusCache.schedule_time);
      appFrozen = Boolean(status.frozen);
    } catch {
      pill.classList.remove("ok", "warn");
      pill.classList.add("err");
      text.textContent = "Bağlantı yok";
      pill.title = "Uygulamaya şu an ulaşılamıyor.";
    }
  }

  /* --------------------------- uygulama güncellemesi --------------------------- */
  function versionLabel(value) {
    const text = String(value || "").trim().replace(/^v/i, "");
    return text ? `v${text}` : "";
  }

  function renderUpdateBanner(info) {
    const banner = $("#updateBanner");
    const text = $("#updateBannerText");
    if (!banner || !text) return;
    if (info && info.has_update) {
      text.textContent = `Yeni sürüm: ${versionLabel(info.latest)}`;
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }
  }

  async function checkForAppUpdate(force = false) {
    const data = await api(`/api/update/check${force ? "?force=1" : ""}`);
    updateInfo = data;
    renderUpdateBanner(data);
    return data;
  }

  function updateSettingsSummary() {
    const result = $("#settingsUpdateResult");
    const button = $("#checkAppUpdate");
    if (!result || !updateInfo) return;
    if (updateInfo.error) {
      result.textContent = updateInfo.error;
      result.className = "hint-small err";
    } else if (updateInfo.has_update) {
      result.innerHTML = `Yeni sürüm mevcut: <b>${esc(versionLabel(updateInfo.latest))}</b> · <button type="button" class="linkbtn" data-open-url="${esc(updateInfo.url)}">İndirmeyi aç</button>`;
      result.className = "hint-small ok";
    } else {
      result.textContent = `Güncelsiniz (${versionLabel(updateInfo.current)}).`;
      result.className = "hint-small ok";
    }
    if (button) button.disabled = false;
  }

  async function checkUpdateFromSettings() {
    const result = $("#settingsUpdateResult");
    const button = $("#checkAppUpdate");
    if (result) {
      result.textContent = "Kontrol ediliyor…";
      result.className = "hint-small";
    }
    if (button) button.disabled = true;
    try {
      await checkForAppUpdate(true);
      if ($("#settingsUpdateResult")) {
        updateSettingsSummary();
      } else if (updateInfo && updateInfo.has_update) {
        toast(`Yeni sürüm mevcut: ${versionLabel(updateInfo.latest)}`, "ok");
      }
    } catch (error) {
      if (result) {
        result.textContent = error.message;
        result.className = "hint-small err";
      }
      if (button) button.disabled = false;
    }
  }

  function renderUpdateModal(info) {
    const hasUpdate = !!(info && info.has_update);
    const notes = hasUpdate && info.notes
      ? `<div class="update-notes">${esc(info.notes)}</div>`
      : "";
    const errorHtml = info && info.error
      ? `<div class="errorbox">${esc(info.error)}</div>`
      : "";
    const status = hasUpdate
      ? `<div class="update-callout">
           <span class="update-dot" aria-hidden="true"></span>
           <div>
             <strong>Yeni sürüm mevcut: ${esc(versionLabel(info.latest))}</strong>
             <p class="hint-small">Şu an kullandığın sürüm: ${esc(versionLabel(info.current))}</p>
           </div>
         </div>`
      : `<p class="hint-small ${info && info.latest ? "ok" : ""}">${info && info.latest ? `Uygulaman güncel (${esc(versionLabel(info.current))}).` : "Sürüm bilgisi alınamadı."}</p>`;
    const installButton = hasUpdate && info.download_url && String(info.download_url).toLowerCase().endsWith(".exe")
      ? `<button type="button" class="btn primary" id="installAppUpdate">${tr("Şimdi otomatik güncelle", "Auto-install update")}</button>`
      : "";
    const openButton = hasUpdate && info.url
      ? `<button type="button" class="btn ${installButton ? "ghost" : "primary"}" data-open-url="${esc(info.url)}">${tr("Sürüm sayfasını aç", "Open release page")}</button>`
      : "";
    modalBody.innerHTML = `
      <div class="update-dialog">
        <h3 id="modalTitle">${tr("Uygulama güncellemesi", "Application update")}</h3>
        <div class="update-versions">
          <span class="badge">${tr("Mevcut", "Current")}: ${esc(versionLabel(info && info.current))}</span>
          ${info && info.latest ? `<span class="badge">${tr("Son", "Latest")}: ${esc(versionLabel(info.latest))}</span>` : ""}
        </div>
        ${errorHtml}
        ${!errorHtml || (info && info.latest) ? status : ""}
        ${notes}
        <div class="modal-actions">
          ${installButton}
          ${openButton}
          <button type="button" class="btn ghost" id="updateRecheck">${tr("Yeniden kontrol et", "Check again")}</button>
        </div>
        <p class="hint-small muted">${tr("Güncellemeler GitHub deposundan kontrol edilir:", "Updates are checked from GitHub:")} ${esc((info && info.repo_url) || "GitHub")}</p>
      </div>`;
  }

  async function openUpdateModal(force = false) {
    modal = null;
    modalEl.hidden = false;
    document.body.classList.add("locked");
    modalBody.innerHTML = `<div class="modal-loading"><span class="spinner"></span><p>Güncellemeler kontrol ediliyor…</p></div>`;
    try {
      const info = await checkForAppUpdate(force);
      renderUpdateModal(info);
    } catch (error) {
      modalBody.innerHTML = `
        <div class="update-dialog">
          <h3 id="modalTitle">Uygulama güncellemesi</h3>
          <div class="errorbox">${esc(error.message)}</div>
          <div class="modal-actions">
            <button type="button" class="btn ghost" id="updateRecheck">Yeniden kontrol et</button>
          </div>
        </div>`;
    }
  }

  async function openUpdateUrl(url) {
    if (!url) return;
    try {
      await api("/api/open-url", { method: "POST", body: JSON.stringify({ url }) });
      toast("Bağlantı tarayıcıda açıldı.", "ok");
    } catch (error) {
      toast(error.message, "err");
    }
  }

  /* -------------------------------- arama -------------------------------- */
  function setGoLabel() {
    goBtn.querySelector(".btn-text").textContent = isUrl(qInput.value) ? "Önizle" : "Ara";
  }

  function setSearchBusy(busy) {
    goBtn.classList.toggle("is-loading", busy);
    goBtn.disabled = busy;
  }

  async function doSearch(rawQuery) {
    const query = String(rawQuery || "").trim();
    if (!query) return;

    goView("video", { scroll: false });
    const seq = ++searchSeq;
    const section = $("#resultsSection");
    section.hidden = false;
    $("#resultsTitle").textContent = `“${query}” için sonuçlar`;
    $("#resultsEmpty").hidden = true;
    resultsEl.innerHTML = skeletons(8);
    setSearchBusy(true);
    section.scrollIntoView({ behavior: "smooth", block: "start" });

    try {
      const data = await api(`/api/search?q=${encodeURIComponent(query)}`);
      if (seq !== searchSeq) return;
      renderResults(data.results || []);
    } catch (error) {
      if (seq !== searchSeq) return;
      resultsEl.innerHTML = `<div class="errorbox">${esc(error.message)}</div>`;
    } finally {
      if (seq === searchSeq) setSearchBusy(false);
    }
  }

  function renderResults(items) {
    if (!items.length) {
      resultsEl.innerHTML = "";
      $("#resultsEmpty").hidden = false;
      return;
    }
    $("#resultsEmpty").hidden = true;
    resultsEl.innerHTML = items.map((item) => {
      const thumb = item.thumbnail
        ? `<img loading="lazy" src="${esc(item.thumbnail)}" alt="">`
        : `<div class="noimg">♪</div>`;
      const duration = item.duration ? `<span class="dur">${fmtDuration(item.duration)}</span>` : "";
      const live = item.is_live ? `<span class="live-badge">CANLI</span>` : "";
      return `
        <article class="card" data-url="${esc(item.url)}" tabindex="0" role="listitem" aria-label="${esc(item.title)}">
          <div class="thumb">
            ${thumb}${live}${duration}
            <span class="play-badge" aria-hidden="true">
              <span><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.1v13.8c0 .8.9 1.3 1.6.9l10.7-6.9c.6-.4.6-1.4 0-1.8L9.6 4.2C8.9 3.8 8 4.3 8 5.1z"/></svg></span>
            </span>
          </div>
          <div class="body">
            <h3 title="${esc(item.title)}">${esc(item.title)}</h3>
            <p class="who">${esc(item.uploader || "Bilinmeyen kanal")}</p>
            <div class="actions">
              <button type="button" class="btn primary small" data-dl>İndir</button>
            </div>
          </div>
        </article>`;
    }).join("");
  }

  /* ------------------------------- oynatıcı ------------------------------ */
  function mediaEl() {
    return player.mode === "audio" ? playerAudio : playerVideo;
  }

  function otherMediaEl() {
    return player.mode === "audio" ? playerVideo : playerAudio;
  }

  function pickPreviewQuality(info) {
    const list = (info.preview_qualities || []).map(Number).filter((n) => Number.isFinite(n));
    if (!list.length) return "";
    if (list.includes(480)) return "480";
    const below = list.filter((h) => h <= 480);
    return String(below.length ? Math.max(...below) : Math.min(...list));
  }

  function renderPlayerQualities() {
    const field = $("#playerQualityField");
    const wrap = $("#playerQualities");
    const list = (player.info && player.info.preview_qualities) || [];
    if (player.local || player.mode === "audio" || !list.length) {
      field.hidden = true;
      wrap.innerHTML = "";
      return;
    }
    field.hidden = false;
    wrap.innerHTML = list.map((h) => `
      <button type="button" class="chip ${String(h) === player.quality ? "selected" : ""}"
              data-quality="${h}" aria-pressed="${String(h) === player.quality}">${videoLabel(h)}</button>`).join("");
  }

  function renderPlayerBadges() {
    const wrap = $("#playerBadges");
    if (!player.info) {
      wrap.innerHTML = "";
      return;
    }
    if (player.local) {
      wrap.innerHTML = `<span class="badge">Yerel dosya</span>`;
      return;
    }
    const badges = [];
    if (player.info.is_playlist) {
      badges.push(`<span class="badge">Oynatma listesi${player.info.count ? ` · ${esc(player.info.count)}` : ""}</span>`);
    }
    if (player.info.is_live) badges.push(`<span class="badge">Canlı yayın</span>`);
    if (player.info.has_audio === false) badges.push(`<span class="badge error">Ses yok</span>`);
    if (!player.local) badges.push(`<span class="badge">${player.mode === "audio" ? "Ses akışı" : "Önizleme: 60 sn"}</span>`);
    wrap.innerHTML = badges.join("");
  }

  function setPlayerActionsEnabled(enabled) {
    ["#playerDownloadVideo", "#playerDownloadAudio", "#playerAdvanced"].forEach((sel) => {
      const el = $(sel);
      if (el) el.disabled = !enabled;
    });
  }

  function setPlayerActionsVisible(visible) {
    ["#playerDownloadVideo", "#playerDownloadAudio", "#playerAdvanced"].forEach((sel) => {
      const el = $(sel);
      if (el) el.hidden = !visible;
    });
  }

  function updatePlayerModeUI() {
    $$("#playerModeSwitch button").forEach((btn) => {
      const active = btn.dataset.mode === player.mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    const audioMode = player.mode === "audio";
    audioVisual.hidden = !audioMode;
    playerVideo.hidden = audioMode;
    if (audioMode) {
      audioArt.src = playerPoster.src || "";
      audioArt.alt = player.info ? player.info.title || "" : "";
    }
    $("#playerModeSwitch").hidden = player.local;
  }

  function showCover(show, loading = false) {
    playerCover.hidden = !show;
    playerPlay.hidden = loading;
    playerPlay.disabled = loading || !player.canPlay;
    playerStatus.hidden = !loading;
  }

  function setPlayerMeta(text) {
    $("#playerMediaMeta").textContent = text || "";
  }

  function metaFromInfo(info) {
    const bits = [];
    if (info && info.uploader) bits.push(info.uploader);
    if (info && info.duration) bits.push(fmtDuration(info.duration));
    if (info && info.is_live) bits.push("Canlı");
    return bits.join(" · ");
  }

  function fillPlayerFromInfo() {
    const info = player.info || {};
    $("#playerMediaTitle").textContent = info.title || "Başlık yok";
    setPlayerMeta(metaFromInfo(info));
    if (info.thumbnail) {
      playerPoster.src = info.thumbnail;
      playerVideo.poster = info.thumbnail;
    } else {
      playerPoster.removeAttribute("src");
      playerVideo.removeAttribute("poster");
    }
    player.quality = pickPreviewQuality(info);
    renderPlayerQualities();
    renderPlayerBadges();
  }

  function resetPlayerPanel() {
    player.playSeq += 1;
    playerVideo.pause();
    playerAudio.pause();
    playerVideo.removeAttribute("src");
    playerAudio.removeAttribute("src");
    playerVideo.load();
    playerAudio.load();
    playerVideo.removeAttribute("poster");
    playerPoster.removeAttribute("src");
    audioArt.removeAttribute("src");
    player.started = false;
    player.loading = false;
    player.progressiveTried = false;
    player.usingProgressive = false;
    player.info = null;
    player.local = false;
    player.localSrc = "";
    player.url = "";
    player.downloadUrl = "";
    player.mode = "video";
    player.quality = "";
    $("#playerMediaTitle").textContent = "Bir video seç";
    setPlayerMeta("Bir video seçtiğinde burada oynatılır.");
    $("#playerQualities").innerHTML = "";
    $("#playerBadges").innerHTML = "";
    $("#playerQualityField").hidden = false;
    player.canPlay = false;
    showCover(true, false);
    setPlayerActionsEnabled(false);
    setPlayerActionsVisible(true);
    updatePlayerModeUI();
    $$(".card.active").forEach((card) => card.classList.remove("active"));
  }

  function closePlayer() {
    resetPlayerPanel();
    playerPanel.hidden = true;
  }

  function showPlayerLoading(text) {
    player.loading = true;
    showCover(true, true);
    playerStatusText.textContent = text || "Hazırlanıyor…";
  }

  function streamUrlFor() {
    if (player.local) return player.localSrc;
    const params = new URLSearchParams({ url: player.url, mode: "audio" });
    return `/api/stream?${params.toString()}`;
  }

  async function prepareVideoPreview(seq) {
    const quality = player.quality || pickPreviewQuality(player.info || {}) || "480";
    for (let attempt = 0; attempt < 600; attempt += 1) {
      const params = new URLSearchParams({ url: player.url, quality });
      const data = await api(`/api/preview?${params.toString()}`);
      if (seq !== player.playSeq) throw new Error("Önizleme iptal edildi.");
      if (data.status === "ready") return data.src;
      if (data.status === "error") throw new Error(data.error || "Önizleme hazırlanamadı.");
      playerStatusText.textContent = `Önizleme hazırlanıyor… %${Math.round(Number(data.percent) || 0)}`;
      await new Promise((resolve) => window.setTimeout(resolve, 700));
    }
    throw new Error("Önizleme zaman aşımına uğradı.");
  }

  async function startPlayback(resumeAt = 0) {
    if (!player.info && !player.local) return;
    const seq = ++player.playSeq;
    const media = mediaEl();
    const other = otherMediaEl();
    other.pause();
    other.removeAttribute("src");
    media.pause();

    let src = "";
    player.usingProgressive = false;
    if (player.local) {
      showPlayerLoading("Dosya açılıyor…");
      src = player.localSrc;
    } else if (player.mode === "audio") {
      showPlayerLoading("Ses akışı hazırlanıyor…");
      src = streamUrlFor();
    } else if (player.info && player.info.has_progressive && !player.progressiveTried) {
      player.progressiveTried = true;
      player.usingProgressive = true;
      showPlayerLoading("Anlık video akışı başlatılıyor…");
      const params = new URLSearchParams({
        url: player.url,
        mode: "video",
        quality: player.quality || pickPreviewQuality(player.info) || "720",
      });
      src = `/api/stream?${params.toString()}`;
    } else {
      showPlayerLoading("Önizleme hazırlanıyor…");
      try {
        src = await prepareVideoPreview(seq);
      } catch (error) {
        if (seq !== player.playSeq) return;
        player.loading = false;
        showCover(true, false);
        setPlayerMeta(error.message);
        toast(error.message, "err");
        return;
      }
    }

    if (seq !== player.playSeq) return;
    showPlayerLoading("Akış başlatılıyor…");
    player.started = true;
    media.src = src;
    media.load();
    if (resumeAt > 0) {
      media.addEventListener("loadedmetadata", () => {
        try { media.currentTime = resumeAt; } catch { /* yoksay */ }
      }, { once: true });
    }
    const playAttempt = media.play();
    if (playAttempt && typeof playAttempt.catch === "function") {
      playAttempt.catch(() => {
        if (seq !== player.playSeq) return;
        player.loading = false;
        showCover(true, false);
        setPlayerMeta("Oynatma başlatılamadı. Tekrar dene.");
      });
    }
  }

  function restartForSettingsChange() {
    if (!player.started) {
      renderPlayerQualities();
      return;
    }
    const media = mediaEl();
    const resume = media ? media.currentTime : 0;
    startPlayback(resume);
  }

  function currentPlayingMedia() {
    if (!player.started) return null;
    return mediaEl();
  }

  function markActiveCard(url) {
    $$(".card").forEach((card) => {
      card.classList.toggle("active", card.dataset.url === url);
    });
  }

  function prefetchPreview() {
    if (player.local || !player.info || player.info.is_live || player.mode !== "video") return;
    // Tek kullanımlık / hız sınırlı HLS/DASH film akışlarında arka planda ekstra istek açma.
    if (/(\.m3u8|\.mpd)(\?|#|$)/i.test(String(player.url || ""))) return;
    if (player.info.has_progressive) return;
    const quality = player.quality || pickPreviewQuality(player.info) || "480";
    const params = new URLSearchParams({ url: player.url, quality });
    api(`/api/preview?${params.toString()}`).catch(() => { /* oynatırken tekrar denenir */ });
  }

  function headersForUrl(url) {
    if (incomingContext && incomingContext.url === url) {
      return {
        referer: incomingContext.referer || "",
        origin: incomingContext.origin || "",
        user_agent: incomingContext.user_agent || "",
        cookies: incomingContext.cookies || "",
      };
    }
    return { referer: "", origin: "", user_agent: "", cookies: "" };
  }

  async function fetchMediaInfo(url) {
    const hdr = headersForUrl(url);
    if (hdr.referer || hdr.origin || hdr.user_agent || hdr.cookies) {
      return api("/api/info", {
        method: "POST",
        body: JSON.stringify({ url, ...hdr }),
      });
    }
    return api(`/api/info?url=${encodeURIComponent(url)}`);
  }

  async function openPlayer(rawUrl) {
    const url = normalizeInput(rawUrl);
    if (!url || !isUrl(url)) {
      toast("Geçerli bir bağlantı gir.", "warn");
      return;
    }

    goView("video", { scroll: false });
    resetPlayerPanel();
    playerPanel.hidden = false;
    player.url = url;
    player.downloadUrl = url;
    const seq = ++player.requestSeq;
    markActiveCard(url);

    $("#playerMediaTitle").textContent = "Yükleniyor…";
    setPlayerMeta("Bağlantı çözümleniyor…");
    showPlayerLoading("Önizleme hazırlanıyor…");
    playerPanel.scrollIntoView({ behavior: "smooth", block: "start" });

    try {
      const info = await fetchMediaInfo(url);
      if (seq !== player.requestSeq) return;
      if (incomingContext && incomingContext.url === url && incomingContext.title && (!info.title || info.title === "master" || info.title === "index")) {
        info.title = incomingContext.title;
      }
      player.info = info;

      if (info.is_playlist && info.first_url) {
        player.url = info.first_url;
      }
      fillPlayerFromInfo();
      player.canPlay = !info.is_live;
      setPlayerActionsEnabled(true);
      showCover(true, false);
      if (info.is_live) {
        setPlayerMeta("Canlı yayınlar önizlemede oynatılamaz · indirme seçeneklerini kullanabilirsin.");
      }
      updatePlayerModeUI();
      prefetchPreview();
    } catch (error) {
      if (seq !== player.requestSeq) return;
      player.loading = false;
      player.canPlay = false;
      showCover(true, false);
      $("#playerMediaTitle").textContent = "Önizleme açılamadı";
      setPlayerMeta(error.message);
      setPlayerActionsEnabled(false);
      toast(error.message, "err");
    }
  }

  function openLocalPlayer(job) {
    goView("video", { scroll: false });
    resetPlayerPanel();
    playerPanel.hidden = false;
    player.local = true;
    player.localSrc = `/api/jobs/${job.id}/file`;
    player.info = {
      title: job.title,
      uploader: "",
      duration: null,
      thumbnail: null,
      is_playlist: false,
      has_audio: true,
    };
    const audioFile = /\.(mp3|m4a|aac|wav|flac|ogg|opus|wma)$/i.test(String(job.filename || ""));
    player.mode = job.mode === "audio" || audioFile ? "audio" : "video";
    player.quality = "";

    $("#playerMediaTitle").textContent = job.title;
    const mode = job.mode === "audio"
      ? `${(job.audio_format || "mp3").toUpperCase()} ses dosyası`
      : job.mode === "file"
        ? "İndirilen dosya"
        : `${(job.container || "mp4").toUpperCase()} video dosyası`;
    setPlayerMeta(`İndirilen dosya · ${mode}`);
    $("#playerQualities").innerHTML = "";
    $("#playerQualityField").hidden = true;
    renderPlayerBadges();
    setPlayerActionsVisible(false);
    setPlayerActionsEnabled(false);
    updatePlayerModeUI();
    showPlayerLoading("Dosya açılıyor…");
    playerPanel.scrollIntoView({ behavior: "smooth", block: "start" });

    player.canPlay = true;
    player.started = true;
    const media = mediaEl();
    media.src = player.localSrc;
    media.load();
    const attempt = media.play();
    if (attempt && typeof attempt.catch === "function") {
      attempt.catch(() => {
        player.loading = false;
        showCover(true, false);
        setPlayerMeta("Dosya oynatılamadı.");
      });
    }
  }

  function handleMediaStart(event) {
    player.loading = false;
    showCover(false);
    playerStage.classList.remove("is-paused");
    if (!player.local && player.info) setPlayerMeta(metaFromInfo(player.info));
    if (event && event.target === playerAudio) {
      audioArt.src = playerPoster.src || "";
    }
  }

  function handleMediaStop() {
    playerStage.classList.add("is-paused");
  }

  function handlePreviewEnd() {
    playerStage.classList.add("is-paused");
    if (player.local) return;
    if (player.mode === "video") {
      setPlayerMeta("Önizleme klibi bitti (60 sn). Tamamı için “Video indir” düğmesini kullan.");
    }
  }

  function handleMediaError(event) {
    if (!player.started) return;
    if (!player.local && player.mode === "video" && player.usingProgressive) {
      player.usingProgressive = false;
      player.started = false;
      startPlayback(0);
      return;
    }
    player.loading = false;
    showCover(true, false);
    const target = event && event.target;
    let message = "Medya oynatılamadı. Bağlantıyı yeniden dene.";
    if (target && target.error && target.error.code === 4) {
      message = "Bu format tarayıcıda oynatılamıyor. İndirerek açabilirsin.";
    }
    setPlayerMeta(message);
    playerPlay.disabled = false;
    player.canPlay = true;
    toast(message, "err");
  }

  /* -------------------------------- modal -------------------------------- */
  function defaultVideoQuality(list) {
    const nums = (list || []).map(Number).filter((n) => Number.isFinite(n));
    if (nums.includes(1080)) return "1080";
    if (nums.length) return String(nums[0]);
    return "best";
  }

  function defaultAudioQuality(list) {
    const nums = (list || []).map(String);
    if (nums.includes("192")) return "192";
    return nums[0] || "192";
  }

  function openModal(url, presetTab = "video") {
    modal = {
      url: normalizeInput(url),
      info: null,
      tab: "video",
      presetTab,
      quality: "1080",
      container: "mp4",
      audioFormat: "mp3",
      playlist: false,
    };
    modalEl.hidden = false;
    document.body.classList.add("locked");
    modalBody.innerHTML = loadingHtml();
    loadInfo(modal.url);
  }

  function loadingHtml() {
    return `<div class="modal-loading"><span class="spinner"></span><p>Bilgiler alınıyor…</p></div>`;
  }

  async function loadInfo(url) {
    try {
      const info = await fetchMediaInfo(url);
      if (!modal) return;
      if (incomingContext && incomingContext.url === url && incomingContext.title && (!info.title || info.title === "master" || info.title === "index")) {
        info.title = incomingContext.title;
      }
      modal.info = info;
      modal.tab = modal.presetTab === "audio" ? "audio" : "video";
      modal.presetTab = null;
      modal.container = "mp4";
      modal.audioFormat = "mp3";
      modal.playlist = !!info.is_playlist;
      modal.quality = modal.tab === "audio"
        ? defaultAudioQuality(info.audio_bitrates || [])
        : defaultVideoQuality(info.video_qualities || []);
      renderModal();
    } catch (error) {
      if (!modal) return;
      modalBody.innerHTML = `
        <div class="errorbox">
          ${esc(error.message)}
          <div style="margin-top:14px">
            <button type="button" class="btn ghost small" id="retryInfo">Tekrar dene</button>
          </div>
        </div>`;
    }
  }

  function qualityChipsHtml(list, selected, isAudio) {
    const options = isAudio
      ? [{ value: "0", label: "En iyi" }].concat(
          list.map((value) => ({ value: String(value), label: `${value} kbps` }))
        )
      : [{ value: "best", label: "En iyi" }].concat(
          list.map((value) => ({ value: String(value), label: videoLabel(value) }))
        );

    return options.map((option) => `
      <button type="button" class="chip ${option.value === selected ? "selected" : ""}"
              data-quality="${esc(option.value)}">${esc(option.label)}</button>`).join("");
  }

  function renderModal() {
    if (!modal || !modal.info) return;
    const info = modal.info;
    const isAudio = modal.tab === "audio";
    const isLossless = isAudio && ["wav", "flac"].includes(modal.audioFormat);
    const qualities = isAudio ? info.audio_bitrates || [] : info.video_qualities || [];

    const thumb = info.thumbnail
      ? `<img class="modal-thumb" src="${esc(info.thumbnail)}" alt="">`
      : `<div class="modal-thumb"></div>`;

    const metaBits = [];
    if (info.uploader) metaBits.push(esc(info.uploader));
    if (info.duration) metaBits.push(fmtDuration(info.duration));
    if (info.is_live) metaBits.push("CANLI");

    const playlistNote = info.is_playlist
      ? `<div class="note">Oynatma listesi · ${info.count ? esc(info.count) + " video" : "tüm videolar"}</div>`
      : "";

    const noAudio = !info.is_playlist && info.has_audio === false;
    const noAudioNote = noAudio
      ? `<div class="note warn">Bu videoda ses parçası yok, yalnızca video olarak indirilebilir.</div>`
      : "";

    const audioFormats = [
      ["mp3", "MP3"],
      ["m4a", "M4A (AAC)"],
      ["opus", "OPUS"],
      ["wav", "WAV (kayıpsız)"],
      ["flac", "FLAC (kayıpsız)"],
    ];

    const containers = [
      ["mp4", "MP4"],
      ["mkv", "MKV"],
      ["webm", "WEBM"],
    ];

    const formatOptions = (isAudio ? audioFormats : containers).map(([value, label]) => {
      const current = isAudio ? modal.audioFormat : modal.container;
      return `<option value="${value}" ${value === current ? "selected" : ""}>${esc(label)}</option>`;
    }).join("");

    modalBody.innerHTML = `
      <div class="modal-head">
        ${thumb}
        <div>
          <h3 id="modalTitle">${esc(info.title || "Başlık yok")}</h3>
          <p class="muted">${metaBits.join(" · ")}</p>
        </div>
      </div>

      ${playlistNote}
      ${noAudioNote}

      <div class="tabs" role="tablist" aria-label="İndirme türü">
        <button type="button" role="tab" data-tab="video" aria-selected="${!isAudio}" class="${!isAudio ? "active" : ""}">Video</button>
        <button type="button" role="tab" data-tab="audio" aria-selected="${isAudio}" class="${isAudio ? "active" : ""}"
          ${noAudio ? 'disabled title="Bu videoda ses parçası yok"' : ""}>Müzik</button>
      </div>

      <div class="field" id="qualityField" ${isLossless ? "hidden" : ""}>
        <label>Kalite</label>
        <div class="chips">${qualityChipsHtml(qualities, modal.quality, isAudio)}</div>
      </div>

      <div class="field">
        <label>${isAudio ? "Ses formatı" : "Video formatı"}</label>
        <select id="fmtSelect">${formatOptions}</select>
      </div>

      <div class="field">
        <label>${currentLang === "en" ? "Save folder (optional)" : "Kayıt klasörü (isteğe bağlı)"}</label>
        <div class="dir-row">
          <input id="modalSaveDir" type="text" spellcheck="false"
                 placeholder="${currentLang === "en" ? "Uses default folder from Settings" : "Ayarlardaki varsayılan klasör kullanılır"}"
                 value="${esc(modal.saveDir || "")}">
          <button type="button" class="btn ghost small" id="modalPickDir">${currentLang === "en" ? "Browse…" : "Gözat…"}</button>
        </div>
      </div>

      ${info.is_playlist ? `
        <label class="check">
          <input type="checkbox" id="playlistChk" ${modal.playlist ? "checked" : ""}>
          Tüm listeyi indir${info.count ? ` (${esc(info.count)} video)` : ""}
        </label>` : ""}

      <div class="modal-actions">
        <button type="button" class="btn primary wide" id="startDl">İndirmeyi başlat</button>
      </div>`;
  }

  function closeModal() {
    modalEl.hidden = true;
    document.body.classList.remove("locked");
    modal = null;
    modalBody.innerHTML = "";
  }

  /* ------------------------------- ayarlar ------------------------------- */
  async function openSettings() {
    modal = null;
    modalEl.hidden = false;
    document.body.classList.add("locked");
    modalBody.innerHTML = loadingHtml();
    try {
      const settings = await api("/api/settings");
      renderSettings(settings);
    } catch (error) {
      modalBody.innerHTML = `<div class="errorbox">${esc(error.message)}</div>`;
    }
  }

  function renderSettings(settings) {
    const options = (settings.browsers || []).map((item) => `
      <option value="${esc(item.value)}" ${item.value === settings.cookies_from_browser ? "selected" : ""}>
        ${esc(item.label)}
      </option>`).join("");

    const activeNote = settings.active
      ? `<p class="hint-small ok">Giriş bilgileri şuradan alınıyor: ${esc(settings.active)}</p>`
      : `<p class="hint-small">Tarayıcı seçilmedi. Giriş isteyen siteler için tarayıcını seçebilirsin.</p>`;

    const autoClearChecked = settings.auto_clear_done ? "checked" : "";

    modalBody.innerHTML = `
      <div class="settings">
        <div class="modal-heading">
          <h3 id="modalTitle">Ayarlar</h3>
          <p class="muted">Chester'ın neyi nereye kaydedeceğini ve nasıl indireceğini seç.</p>
        </div>

        <section class="settings-section">
          <h4>Kayıt yeri</h4>
          <div class="field">
            <label>İndirmelerin kaydedileceği klasör</label>
            <div class="dir-row">
              <input id="setDownloadDir" type="text" spellcheck="false"
                     placeholder="${esc(settings.default_download_dir || "")}"
                     value="${esc(settings.download_dir || "")}">
              <button type="button" class="btn ghost small" id="pickSettingsDir">Gözat…</button>
              <button type="button" class="btn ghost small" id="resetSettingsDir">Varsayılan</button>
            </div>
            <p class="hint-small">Boş bırakılırsa varsayılan klasör kullanılır: <code>${esc(settings.default_download_dir || "")}</code></p>
          </div>
        </section>

        <section class="settings-section">
          <h4>İndirme kuralları</h4>
          <div class="settings-grid-2">
            <div class="field">
              <label>Aynı anda kaç dosya indirilsin?</label>
              <select id="setMaxConcurrent">
                ${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${Number(settings.max_concurrent || 2) === n ? "selected" : ""}>${n} dosya</option>`).join("")}
              </select>
            </div>
            <div class="field">
              <label>Hız sınırı <span class="muted">(KB/sn · 0 = sınırsız)</span></label>
              <input id="setSpeedLimit" type="number" min="0" step="128"
                     value="${esc(settings.speed_limit_kbps || 0)}">
            </div>
            <div class="field">
              <label>${tr("Tüm indirmeler bitince", "When all downloads finish")}</label>
              <select id="setOnQueueDone">
                <option value="none" ${(settings.on_queue_done || "none") === "none" ? "selected" : ""}>${tr("Hiçbir şey yapma", "Do nothing")}</option>
                <option value="quit" ${settings.on_queue_done === "quit" ? "selected" : ""}>${tr("Uygulamayı kapat", "Quit Chester")}</option>
                <option value="sleep" ${settings.on_queue_done === "sleep" ? "selected" : ""}>${tr("Bilgisayarı uyut", "Sleep computer")}</option>
                <option value="shutdown" ${settings.on_queue_done === "shutdown" ? "selected" : ""}>${tr("Bilgisayarı kapat", "Shut down computer")}</option>
              </select>
            </div>
            <div class="field">
              <label>${tr("Dil", "Language")}</label>
              <select id="setLanguage">
                <option value="tr" ${settings.language !== "en" ? "selected" : ""}>Türkçe</option>
                <option value="en" ${settings.language === "en" ? "selected" : ""}>English</option>
              </select>
            </div>
          </div>

          <label class="check">
            <input type="checkbox" id="autostartChk" ${settings.autostart ? "checked" : ""}>
            ${tr("Windows başladığında arka planda (sistem tepsisinde) otomatik başlat", "Launch automatically in system tray at Windows startup")}
          </label>

          <label class="check">
            <input type="checkbox" id="autoStartFilesChk" ${settings.auto_start_files ? "checked" : ""}>
            ${tr("Tarayıcı eklentisinden gelen dosya indirmelerini IDM gibi sormadan hemen başlat", "Auto-start browser downloads immediately like IDM (uncheck for confirmation dialog)")}
          </label>

          <label class="check">
            <input type="checkbox" id="clipboardMonitorChk" ${settings.clipboard_monitor ? "checked" : ""}>
            ${tr("Pano izleyici: kopyalanan dosya ve video bağlantılarını otomatik algıla", "Clipboard monitor: automatically detect copied file & video links")}
          </label>

          <label class="check">
            <input type="checkbox" id="autoCategorizeChk" ${settings.auto_categorize ? "checked" : ""}>
            ${tr("Dosyaları türüne göre alt klasörlere ayır (Video, Müzik, Programlar…)", "Organize files into category subfolders automatically")}
          </label>

          <label class="check">
            <input type="checkbox" id="autoClearChk" ${autoClearChecked}>
            ${tr("Biten indirmeleri bir süre sonra listeden kaldır", "Auto-clear completed downloads from the list")}
          </label>
        </section>

        <section class="settings-section">
          <h4>Giriş gerektiren siteler</h4>
          <div class="field">
            <label>Giriş bilgilerini al</label>
            <select id="setBrowser">${options}</select>
            ${activeNote}
            <p class="hint-small">
              Instagram, TikTok, YouTube gibi bazı siteler giriş yapmanı ister.
              Seçtiğin tarayıcıda o siteye giriş yapmış olman yeterli.
            </p>
          </div>

          <details class="settings-advanced">
            <summary>Gelişmiş: dışa aktarılmış çerez dosyası kullan</summary>
            <div class="field">
              <label>Çerez dosyasının tam yolu</label>
              <input id="setCookiesFile" type="text" spellcheck="false"
                     placeholder="C:\\Users\\Kullanici\\Downloads\\cookies.txt"
                     value="${esc(settings.cookies_file || "")}">
              <p class="hint-small">
                Bu alan doldurulursa tarayıcı seçimi yerine bu dosya kullanılır.
              </p>
            </div>
          </details>

          <div class="login-test-row">
            <button type="button" class="btn ghost small" id="testCookies">Girişi dene</button>
            <span class="hint-small muted" id="settingsResult"></span>
          </div>
        </section>

        <section class="settings-section">
          <h4>Uygulama</h4>
          <div class="update-box" id="settingsUpdateBox">
            <div class="update-box-head">
              <div>
                <strong>Uygulama güncellemesi</strong>
                <p class="hint-small">Mevcut sürüm: ${esc(versionLabel(settings.version))}</p>
              </div>
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button type="button" class="btn ghost small" id="updateBtn">${tr("yt-dlp'yi güncelle", "Update yt-dlp")}</button>
                <button type="button" class="btn ghost small" id="checkAppUpdate">${tr("Kontrol et", "Check")}</button>
              </div>
            </div>
            <p class="hint-small" id="settingsUpdateResult">Yeni sürüm olup olmadığını kontrol et.</p>
          </div>
        </section>

        <div class="modal-actions settings-actions">
          <button type="button" class="btn primary" id="saveSettings">Kaydet</button>
        </div>
      </div>`;
    updateSettingsSummary();
  }

  async function saveSettings(showToast = true) {
    const browser = $("#setBrowser") ? $("#setBrowser").value : "";
    const file = $("#setCookiesFile") ? $("#setCookiesFile").value.trim() : "";
    const autoClear = $("#autoClearChk") ? $("#autoClearChk").checked : false;
    const autoCategorize = $("#autoCategorizeChk") ? $("#autoCategorizeChk").checked : false;
    const autoStartFiles = $("#autoStartFilesChk") ? $("#autoStartFilesChk").checked : true;
    const clipboardMonitor = $("#clipboardMonitorChk") ? $("#clipboardMonitorChk").checked : false;
    const autostart = $("#autostartChk") ? $("#autostartChk").checked : undefined;
    const maxConcurrent = $("#setMaxConcurrent") ? Number($("#setMaxConcurrent").value) || 2 : 2;
    const speedLimitKbps = $("#setSpeedLimit") ? Math.max(0, Number($("#setSpeedLimit").value) || 0) : 0;
    const onQueueDone = $("#setOnQueueDone") ? $("#setOnQueueDone").value : "none";
    const downloadDir = $("#setDownloadDir") ? $("#setDownloadDir").value.trim() : "";
    const language = $("#setLanguage") ? $("#setLanguage").value : currentLang;
    const result = $("#settingsResult");
    try {
      const body = {
        cookies_from_browser: browser,
        cookies_file: file,
        auto_clear_done: autoClear,
        auto_categorize: autoCategorize,
        auto_start_files: autoStartFiles,
        clipboard_monitor: clipboardMonitor,
        max_concurrent: maxConcurrent,
        speed_limit_kbps: speedLimitKbps,
        on_queue_done: onQueueDone,
        download_dir: downloadDir,
        language,
      };
      if (autostart !== undefined) body.autostart = autostart;
      await api("/api/settings", {
        method: "POST",
        body: JSON.stringify(body),
      });
      applyLanguage(language, true);
      updateQueueDoneBadge(onQueueDone);
      if (result) {
        result.textContent = language === "en" ? "Saved." : "Kaydedildi.";
        result.className = "hint-small ok";
      }
      if (showToast) toast("Ayarlar kaydedildi.", "ok");
      loadStatus();
      return true;
    } catch (error) {
      if (result) {
        result.textContent = error.message;
        result.className = "hint-small err";
      } else {
        toast(error.message, "err");
      }
      return false;
    }
  }

  async function testCookies() {
    const result = $("#settingsResult");
    const browser = $("#setBrowser") ? $("#setBrowser").value : "";
    const file = $("#setCookiesFile") ? $("#setCookiesFile").value.trim() : "";
    if (result) {
      result.textContent = "Test ediliyor…";
      result.className = "hint-small";
    }
    try {
      const data = await api("/api/test-cookies", {
        method: "POST",
        body: JSON.stringify({ cookies_from_browser: browser, cookies_file: file }),
      });
      if (result) {
        result.textContent = `Çerezler okundu: ${data.count} adet` +
          (data.instagram ? ` (Instagram: ${data.instagram})` : ". Instagram çerezi bulunamadı.");
        result.className = "hint-small ok";
      }
    } catch (error) {
      if (result) {
        result.textContent = error.message;
        result.className = "hint-small err";
      }
    }
  }

  async function startDownload() {
    if (!modal || !modal.info) return;
    const info = modal.info;
    const button = $("#startDl");
    if (button) {
      button.disabled = true;
      button.textContent = "Başlatılıyor…";
    }

    const usePlaylist = !!(info.is_playlist && modal.playlist);
    const url = info.is_playlist && !usePlaylist ? info.first_url || modal.url : modal.url;

    try {
      const hdr = headersForUrl(url);
      await api("/api/download", {
        method: "POST",
        body: JSON.stringify({
          url,
          title: info.title,
          mode: modal.tab,
          quality: modal.quality,
          container: modal.container,
          audio_format: modal.audioFormat,
          playlist: usePlaylist,
          count: info.count,
          save_dir: $("#modalSaveDir") ? $("#modalSaveDir").value.trim() : (modal.saveDir || ""),
          referer: hdr.referer,
          origin: hdr.origin,
          user_agent: hdr.user_agent,
          cookies: hdr.cookies,
        }),
      });
      closeModal();
      toast("İndirme kuyruğa eklendi.", "ok");
      await refreshJobs();
    } catch (error) {
      toast(error.message, "err");
      if (button) {
        button.disabled = false;
        button.textContent = "İndirmeyi başlat";
      }
    }
  }

  /* ------------------------------ indirmeler ----------------------------- */
  function jobModeLabel(job) {
    if (job.mode === "file" || job.kind === "file") {
      const count = Number(job.connections) || 0;
      return count > 1 ? `Dosya · ${count} parça` : "Dosya";
    }
    if (job.mode === "audio") {
      const codec = (job.audio_format || "mp3").toUpperCase();
      const lossless = ["WAV", "FLAC"].includes(codec);
      const rate = job.quality && job.quality !== "0" && !lossless ? ` · ${job.quality} kbps` : "";
      return `${codec}${rate}`;
    }
    const container = (job.container || "mp4").toUpperCase();
    const quality = job.quality === "best" ? "en iyi" : job.quality ? `${job.quality}p` : "";
    return `${container}${quality ? ` · ${quality}` : ""}`;
  }

  function isPlayableJob(job) {
    if (job.mode !== "file" && job.kind !== "file") return true;
    return /\.(mp4|m4v|webm|mkv|mov|avi|mp3|m4a|aac|wav|flac|ogg|opus|wma)$/i
      .test(String(job.filename || ""));
  }

  function updateQueueDoneBadge(action) {
    const badge = $("#queueDoneBadge");
    if (!badge) return;
    if (action === "quit") {
      badge.textContent = tr("Bitince: Uygulamayı kapat", "When done: Quit app");
      badge.hidden = false;
    } else if (action === "sleep") {
      badge.textContent = tr("Bitince: Bilgisayarı uyut", "When done: Sleep PC");
      badge.hidden = false;
    } else if (action === "shutdown") {
      badge.textContent = tr("Bitince: Bilgisayarı kapat", "When done: Shut down PC");
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  }

  function updateScheduleBadge(schedTime) {
    const badge = $("#scheduleBadge");
    if (!badge) return;
    if (schedTime) {
      badge.textContent = tr(`Zamanlayıcı: ${schedTime}`, `Scheduled: ${schedTime}`);
      badge.hidden = false;
    } else {
      badge.hidden = true;
    }
  }

  function openNewDownloadModal() {
    modal = null;
    activeFileConfirm = null;
    modalEl.hidden = false;
    document.body.classList.add("locked");
    modalBody.innerHTML = `
      <div class="settings">
        <div class="modal-heading">
          <h3 id="modalTitle">${tr("Yeni indirme ekle", "Add new download")}</h3>
          <p class="muted">${tr("Dosya, video veya oynatma listesi bağlantısı yapıştır; Chester türünü otomatik algılar.", "Paste a file, video or playlist URL; Chester detects the type automatically.")}</p>
        </div>
        <div class="field">
          <label>${tr("Bağlantı (URL)", "Address (URL)")}</label>
          <div class="dir-row">
            <input id="newDlUrl" type="text" spellcheck="false" placeholder="https://...">
            <button type="button" class="btn ghost small" id="newDlPaste">${tr("Yapıştır", "Paste")}</button>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn primary wide" id="newDlContinue">${tr("Devam et", "Continue")}</button>
        </div>
      </div>`;
    window.setTimeout(() => { if ($("#newDlUrl")) $("#newDlUrl").focus(); }, 40);
  }

  async function openFileConfirmModal(item, preProbedInfo = null) {
    const url = normalizeInput(item.url || "");
    if (!isUrl(url)) return;
    modal = null;
    modalEl.hidden = false;
    document.body.classList.add("locked");
    activeFileConfirm = {
      url,
      referer: item.referer || "",
      origin: item.origin || "",
      user_agent: item.user_agent || "",
      cookies: item.cookies || "",
      info: preProbedInfo,
    };
    modalBody.innerHTML = `<div class="modal-loading"><span class="spinner"></span><p>${tr("Dosya bilgileri alınıyor…", "Checking file info…")}</p></div>`;
    let info = preProbedInfo;
    if (!info) {
      try {
        info = await api("/api/file-info", {
          method: "POST",
          body: JSON.stringify({
            url,
            referrer: activeFileConfirm.referer,
            origin: activeFileConfirm.origin,
            user_agent: activeFileConfirm.user_agent,
            cookies: activeFileConfirm.cookies,
          }),
        });
      } catch {
        openModal(url, "video");
        return;
      }
    }
    if (!activeFileConfirm || activeFileConfirm.url !== url) return;
    if (isHtmlContentType(info.content_type)) {
      openModal(url, "video");
      return;
    }
    activeFileConfirm.info = info;
    const fname = item.filename || info.filename || "dosya";
    const sizeText = info.size ? fmtBytes(info.size) : tr("Boyut bilinmiyor", "Unknown size");
    const resumableBadge = info.resumable
      ? `<span class="file-pill ok">${tr("Devam ettirilebilir", "Resumable")}</span>`
      : `<span class="file-pill warn">${tr("Tek akış", "Single stream")}</span>`;
    modalBody.innerHTML = `
      <div class="settings">
        <div class="modal-heading">
          <h3 id="modalTitle">${tr("Dosya İndirme Bilgisi", "Download File Info")}</h3>
          <p class="muted">${esc(url.slice(0, 90))}${url.length > 90 ? "…" : ""}</p>
        </div>
        <div class="idm-file-head">
          <div class="job-icon other" aria-hidden="true">${CATEGORY_ICONS.other}</div>
          <div style="min-width:0;flex:1">
            <div style="font-weight:650;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(fname)}</div>
            <div style="display:flex;gap:8px;align-items:center;margin-top:4px;font-size:12px;color:var(--muted)">
              <span>${esc(sizeText)}</span>
              ${resumableBadge}
            </div>
          </div>
        </div>
        <div class="field">
          <label>${tr("Dosya adı", "File name")}</label>
          <input id="idmFilename" type="text" spellcheck="false" value="${esc(fname)}">
        </div>
        <div class="batch-grid">
          <div class="field">
            <label>${tr("Bağlantı sayısı", "Connections")}</label>
            <select id="idmSegments">
              <option value="0" selected>${tr("Otomatik", "Auto")}</option>
              <option value="1">1</option>
              <option value="4">4</option>
              <option value="8">8</option>
              <option value="16">16</option>
              <option value="32">32</option>
            </select>
          </div>
          <div class="field">
            <label>${tr("Kayıt klasörü", "Save folder")}</label>
            <div class="dir-row">
              <input id="idmSaveDir" type="text" spellcheck="false" placeholder="${esc(appStatusCache.download_dir || "")}">
              <button type="button" class="btn ghost small" id="idmPickDir">${tr("Gözat…", "Browse…")}</button>
            </div>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn ghost" id="idmQueueLater">${tr("Sonra indir (Sıraya ekle)", "Download later")}</button>
          <button type="button" class="btn primary" id="idmStartNow">${tr("Şimdi indir", "Start download")}</button>
        </div>
      </div>`;
  }

  async function submitIdmFileConfirm(startPaused) {
    if (!activeFileConfirm) return;
    const filename = $("#idmFilename") ? $("#idmFilename").value.trim() : "";
    const segments = $("#idmSegments") ? Number($("#idmSegments").value) || 0 : 0;
    const saveDir = $("#idmSaveDir") ? $("#idmSaveDir").value.trim() : "";
    try {
      await api("/api/download", {
        method: "POST",
        body: JSON.stringify({
          mode: "file",
          url: activeFileConfirm.url,
          filename,
          segments,
          save_dir: saveDir,
          size: activeFileConfirm.info && activeFileConfirm.info.size,
          referrer: activeFileConfirm.referer,
          origin: activeFileConfirm.origin,
          user_agent: activeFileConfirm.user_agent,
          cookies: activeFileConfirm.cookies,
          start_paused: Boolean(startPaused),
        }),
      });
      activeFileConfirm = null;
      closeModal();
      goView("manager", { scroll: false });
      toast(startPaused
        ? tr("İndirme duraklatılmış olarak sıraya eklendi.", "Added to queue (paused).")
        : tr("İndirme başlatıldı.", "Download started."), "ok");
      await refreshJobs();
    } catch (error) {
      toast(error.message, "err");
    }
  }

  function openSchedulerModal() {
    modal = null;
    modalEl.hidden = false;
    document.body.classList.add("locked");
    modalBody.innerHTML = `
      <div class="settings">
        <div class="modal-heading">
          <h3 id="modalTitle">${tr("İndirme Zamanlayıcısı", "Download Scheduler")}</h3>
          <p class="muted">${tr("Duraklatılmış indirmelerin otomatik başlayacağı saati ve bitiş eylemini ayarla.", "Set a time to automatically start paused downloads and choose a completion action.")}</p>
        </div>
        <div class="settings-grid-2">
          <div class="field">
            <label>${tr("Başlangıç saati (boş = kapalı)", "Start time (blank = off)")}</label>
            <input id="schedTimeInput" type="time" value="${esc(appStatusCache.schedule_time || "")}" style="width:100%;height:36px;padding:0 10px;border:1px solid var(--line);border-radius:8px;background:var(--surface-2);color:var(--text);">
          </div>
          <div class="field">
            <label>${tr("Tüm indirmeler bitince", "When queue finishes")}</label>
            <select id="schedDoneAction">
              <option value="none" ${(appStatusCache.on_queue_done || "none") === "none" ? "selected" : ""}>${tr("Hiçbir şey yapma", "Do nothing")}</option>
              <option value="quit" ${appStatusCache.on_queue_done === "quit" ? "selected" : ""}>${tr("Uygulamayı kapat", "Quit Chester")}</option>
              <option value="sleep" ${appStatusCache.on_queue_done === "sleep" ? "selected" : ""}>${tr("Bilgisayarı uyut", "Sleep computer")}</option>
              <option value="shutdown" ${appStatusCache.on_queue_done === "shutdown" ? "selected" : ""}>${tr("Bilgisayarı kapat", "Shut down computer")}</option>
            </select>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn ghost" id="schedClearBtn">${tr("Zamanlayıcıyı temizle", "Clear schedule")}</button>
          <button type="button" class="btn primary" id="schedSaveBtn">${tr("Kaydet", "Save")}</button>
        </div>
      </div>`;
  }

  function openRefreshUrlModal(job) {
    if (!job) return;
    modal = null;
    activeRefreshJobId = job.id;
    modalEl.hidden = false;
    document.body.classList.add("locked");
    modalBody.innerHTML = `
      <div class="settings">
        <div class="modal-heading">
          <h3 id="modalTitle">${tr("İndirme Adresini Yenile", "Refresh Download Address")}</h3>
          <p class="muted">${tr("Süresi dolan bağlantıyı yeni linkle değiştir; mevcut .part dosyası kaldığı yerden devam eder.", "Replace an expired link with a fresh URL; existing partial progress will resume seamlessly.")}</p>
        </div>
        <div class="field">
          <label>${tr("Dosya", "File")}</label>
          <div class="hash-box">${esc(job.filename || job.title)}</div>
        </div>
        <div class="field">
          <label>${tr("Yeni indirme bağlantısı", "New download URL")}</label>
          <input id="refreshUrlInput" type="text" spellcheck="false" value="${esc(job.url || "")}" placeholder="https://...">
        </div>
        <div class="modal-actions">
          <button type="button" class="btn primary wide" id="refreshUrlSubmit">${tr("Adresi güncelle ve devam ettir", "Update address & resume")}</button>
        </div>
      </div>`;
    window.setTimeout(() => { if ($("#refreshUrlInput")) $("#refreshUrlInput").select(); }, 40);
  }

  function openJobDetailsModal(job) {
    if (!job) return;
    modal = null;
    modalEl.hidden = false;
    document.body.classList.add("locked");
    const createdStr = job.created ? new Date(job.created * 1000).toLocaleString(currentLang === "en" ? "en-US" : "tr-TR") : "—";
    const statusStr = STATUS_LABELS[job.status] || job.status;
    modalBody.innerHTML = `
      <div class="settings">
        <div class="modal-heading">
          <h3 id="modalTitle">${tr("İndirme Ayrıntıları", "Download Details")}</h3>
          <p class="muted">${esc(job.title)}</p>
        </div>
        <div class="detail-grid">
          <span class="detail-k">${tr("Durum", "Status")}</span><span class="detail-v">${esc(statusStr)} (%${Math.round(Number(job.percent) || 0)})</span>
          <span class="detail-k">${tr("Tür", "Type")}</span><span class="detail-v">${esc(jobModeLabel(job))}</span>
          <span class="detail-k">${tr("Boyut", "Size")}</span><span class="detail-v">${job.size ? fmtBytes(job.size) : "—"}</span>
          <span class="detail-k">${tr("Dosya", "File")}</span><span class="detail-v">${esc(job.filename || "—")}</span>
          <span class="detail-k">${tr("Klasör", "Folder")}</span><span class="detail-v">${esc(job.save_dir || appStatusCache.download_dir || "—")}</span>
          <span class="detail-k">${tr("Tarih", "Created")}</span><span class="detail-v">${esc(createdStr)}</span>
          <span class="detail-k">URL</span><span class="detail-v">${esc(job.url || "")}</span>
          ${job.error ? `<span class="detail-k">${tr("Hata", "Error")}</span><span class="detail-v" style="color:var(--err)">${esc(job.error)}</span>` : ""}
        </div>
        <div class="modal-actions">
          ${["cancelled", "error"].includes(job.status) ? `<button type="button" class="btn ghost" data-detail-refresh="${esc(job.id)}">${tr("Adresi yenile", "Refresh URL")}</button>` : ""}
          ${job.status === "done" ? `<button type="button" class="btn ghost" data-detail-checksum="${esc(job.id)}">SHA-256 / MD5</button>` : ""}
          <button type="button" class="btn primary" data-close>${tr("Kapat", "Close")}</button>
        </div>
      </div>`;
  }

  function updateSparkline(bytesPerSec) {
    speedHistory.push(Math.max(0, Number(bytesPerSec) || 0));
    if (speedHistory.length > 24) speedHistory.shift();
    const line = $("#speedSparkLine");
    const area = $("#speedSparkArea");
    if (!line || !area) return;
    const maxVal = Math.max(1024, ...speedHistory);
    const w = 180;
    const h = 26;
    const step = w / Math.max(1, speedHistory.length - 1);
    const pts = speedHistory.map((v, i) => {
      const x = (i * step).toFixed(1);
      const y = (h - 2 - (v / maxVal) * (h - 5)).toFixed(1);
      return `${x},${y}`;
    });
    line.setAttribute("points", pts.join(" "));
    area.setAttribute("points", `0,${h} ${pts.join(" ")} ${w},${h}`);
  }

  function openBatchModal() {
    modal = null;
    modalEl.hidden = false;
    document.body.classList.add("locked");
    modalBody.innerHTML = `
      <div class="settings">
        <div class="modal-heading">
          <h3 id="modalTitle">${currentLang === "en" ? "Batch download" : "Toplu indirme"}</h3>
          <p class="muted">${currentLang === "en"
            ? "Paste one link per line (up to 100) or load a .txt file."
            : "Her satıra bir bağlantı yapıştır (en fazla 100) veya bir .txt dosyası seç."}</p>
        </div>
        <div class="field">
          <label>Bağlantılar</label>
          <textarea id="batchUrls" class="batch-textarea" spellcheck="false"
                    placeholder="https://ornek.com/dosya1.zip&#10;https://ornek.com/dosya2.pdf"></textarea>
        </div>
        <div class="field">
          <input id="batchFile" type="file" accept=".txt,text/plain">
        </div>
        <div class="batch-grid">
          <div class="field">
            <label>Tür</label>
            <select id="batchMode">
              <option value="auto" selected>Otomatik algıla</option>
              <option value="file">Dosya</option>
              <option value="video">Video (MP4)</option>
              <option value="audio">Müzik (MP3)</option>
            </select>
          </div>
          <div class="field">
            <label>Bağlantı sayısı</label>
            <select id="batchSegments">
              <option value="0" selected>Otomatik</option>
              <option value="4">4 bağlantı</option>
              <option value="8">8 bağlantı</option>
              <option value="16">16 bağlantı</option>
              <option value="32">32 bağlantı</option>
            </select>
          </div>
        </div>
        <div class="field">
          <label>Kayıt klasörü <span class="muted">(isteğe bağlı)</span></label>
          <div class="dir-row">
            <input id="batchSaveDir" type="text" spellcheck="false" placeholder="Ayarlardaki klasör kullanılır">
            <button type="button" class="btn ghost small" id="batchPickDir">Gözat…</button>
          </div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn primary wide" id="batchSubmit">Tümünü indir</button>
        </div>
      </div>`;
  }

  async function submitBatchModal() {
    const text = $("#batchUrls") ? $("#batchUrls").value : "";
    const mode = $("#batchMode") ? $("#batchMode").value : "auto";
    const segments = $("#batchSegments") ? Number($("#batchSegments").value) || 0 : 0;
    const saveDir = $("#batchSaveDir") ? $("#batchSaveDir").value.trim() : "";
    const btn = $("#batchSubmit");
    const lines = text.split(/\r?\n/).map((s) => normalizeInput(s)).filter((s) => isUrl(s));
    if (!lines.length) {
      toast("Geçerli en az bir http(s) bağlantısı gir.", "warn");
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = "Ekleniyor…"; }
    try {
      const res = await api("/api/download/batch", {
        method: "POST",
        body: JSON.stringify({ urls: lines, mode, segments, save_dir: saveDir }),
      });
      closeModal();
      toast(`${res.count} indirme kuyruğa eklendi.`, "ok");
      goView("manager", { scroll: false });
      await refreshJobs();
    } catch (error) {
      toast(error.message, "err");
      if (btn) { btn.disabled = false; btn.textContent = "Tümünü indir"; }
    }
  }

  async function openChecksumModal(job) {
    modal = null;
    modalEl.hidden = false;
    document.body.classList.add("locked");
    modalBody.innerHTML = `<div class="settings"><h3 id="modalTitle">Dosya Doğrulama (SHA-256 / MD5)</h3><p class="muted">Hesaplanıyor…</p></div>`;
    try {
      const data = await api(`/api/jobs/${job.id}/checksum`);
      modalBody.innerHTML = `
        <div class="settings">
          <div class="modal-heading">
            <h3 id="modalTitle">Dosya doğrulama</h3>
            <p class="muted"><strong>${esc(data.filename)}</strong> · ${fmtBytes(data.size)}</p>
          </div>
          <div class="field">
            <div class="hash-row"><label>SHA-256</label><button type="button" class="linkbtn" data-copy-hash="${esc(data.sha256)}">Kopyala</button></div>
            <div class="hash-box" id="hashSha256">${esc(data.sha256)}</div>
          </div>
          <div class="field">
            <div class="hash-row"><label>MD5</label><button type="button" class="linkbtn" data-copy-hash="${esc(data.md5)}">Kopyala</button></div>
            <div class="hash-box" id="hashMd5">${esc(data.md5)}</div>
          </div>
          <div class="field">
            <label>Dosyanın bozulmadığını kontrol et</label>
            <input id="hashCompareInput" type="text" spellcheck="false" placeholder="Beklenen SHA-256 veya MD5 değerini yapıştır…">
            <p id="hashCompareResult" class="hint-small"></p>
          </div>
        </div>`;
    } catch (error) {
      modalBody.innerHTML = `<div class="errorbox">${esc(error.message)}</div>`;
    }
  }

  function jobCategory(job) {
    if (job.category) return job.category;
    if (job.mode === "audio") return "audio";
    if (job.mode === "video") return "video";
    return "other";
  }

  function matchesCategory(job, cat) {
    if (cat === "all") return true;
    if (cat === "active") return ACTIVE_STATES.has(job.status);
    if (cat === "paused") return job.status === "cancelled" || job.status === "error";
    if (cat === "done") return job.status === "done";
    return jobCategory(job) === cat;
  }

  function sortJobsList(list) {
    const out = list.slice();
    if (jobsSort === "oldest") {
      out.sort((a, b) => (a.created || 0) - (b.created || 0));
    } else if (jobsSort === "name") {
      out.sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""), "tr"));
    } else if (jobsSort === "size") {
      out.sort((a, b) => (Number(b.size) || 0) - (Number(a.size) || 0));
    } else if (jobsSort === "status") {
      const rank = { downloading: 0, starting: 1, processing: 2, queued: 3, cancelling: 4, error: 5, cancelled: 6, done: 7 };
      out.sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9));
    } else {
      out.sort((a, b) => (b.created || 0) - (a.created || 0));
    }
    return out;
  }

  function updateCategoryUI() {
    const isManager = currentView === "manager";
    $$("[data-cat]").forEach((btn) => {
      btn.classList.toggle("active", isManager && btn.dataset.cat === currentCategory);
    });
    const heading = $("#jobsHeading");
    if (heading) {
      const dict = currentLang === "en" ? I18N_EN.cats : I18N_TR.cats;
      const prefix = currentLang === "en" ? "Downloads" : "İndirmeler";
      heading.textContent = `${prefix} · ${dict[currentCategory] || CATEGORY_LABELS[currentCategory] || "Tümü"}`;
    }
  }

  function updateSidebarStats() {
    const counts = {
      all: jobs.length, active: 0, paused: 0, done: 0,
      video: 0, audio: 0, program: 0, archive: 0, document: 0, image: 0, other: 0,
    };
    let totalSpeed = 0;
    let totalDoneBytes = 0;
    for (const job of jobs) {
      if (ACTIVE_STATES.has(job.status)) {
        counts.active += 1;
        if (job.status === "downloading" && Number(job.speed) > 0) {
          totalSpeed += Number(job.speed);
        }
      }
      if (job.status === "cancelled" || job.status === "error") counts.paused += 1;
      if (job.status === "done") {
        counts.done += 1;
        totalDoneBytes += Number(job.size || job.downloaded || 0);
      }
      const cat = jobCategory(job);
      if (counts[cat] !== undefined) counts[cat] += 1;
      else counts.other += 1;
    }
    const map = {
      "#catCountAll": counts.all,
      "#catCountActive": counts.active,
      "#catCountPaused": counts.paused,
      "#catCountDone": counts.done,
      "#catCountVideo": counts.video,
      "#catCountAudio": counts.audio,
      "#catCountProgram": counts.program,
      "#catCountArchive": counts.archive,
      "#catCountDocument": counts.document,
      "#catCountImage": counts.image,
      "#catCountOther": counts.other,
    };
    for (const [sel, val] of Object.entries(map)) {
      const el = $(sel);
      if (el) el.textContent = String(val);
    }
    const speedText = totalSpeed > 0 ? fmtSpeed(totalSpeed) : "0 B/sn";
    if ($("#totalSpeed")) $("#totalSpeed").textContent = speedText;
    if ($("#kpiActiveVal")) $("#kpiActiveVal").textContent = String(counts.active);
    if ($("#kpiSpeedVal")) $("#kpiSpeedVal").textContent = speedText;
    if ($("#kpiDoneVal")) $("#kpiDoneVal").textContent = String(counts.done);
    if ($("#kpiDoneSize")) $("#kpiDoneSize").textContent = totalDoneBytes > 0 ? fmtBytes(totalDoneBytes) : "0 B";
    const summaryEl = $("#managerSummary");
    if (summaryEl) {
      if (currentLang === "en") {
        summaryEl.textContent = jobs.length
          ? `${jobs.length} downloads · ${counts.active ? `${counts.active} downloading` : "idle"}`
          : "Everything you download in one place";
      } else {
        summaryEl.textContent = jobs.length
          ? `${jobs.length} indirme · ${counts.active ? `${counts.active} indiriliyor` : "şu an aktif indirme yok"}`
          : "Tüm indirmelerin tek yerde";
      }
    }
    updateSparkline(totalSpeed);
  }

  function renderJobs(force = false) {
    updateSidebarStats();
    updateCategoryUI();

    const query = jobsQuery.trim().toLowerCase();
    const filtered = sortJobsList(jobs.filter((job) => {
      if (!matchesCategory(job, currentCategory)) return false;
      if (!query) return true;
      const hay = `${job.title || ""} ${job.filename || ""} ${job.url || ""}`.toLowerCase();
      return hay.includes(query);
    }));

    const countEl = $("#jobsCount");
    if (countEl) countEl.textContent = String(filtered.length);

    const signature = JSON.stringify([
      currentCategory,
      jobsSort,
      query,
      filtered.map((job) => [job.id, job.status, job.percent, job.speed, job.eta, job.error, job.index, job.filename, job.connections, job.segments_pct]),
    ]);
    if (!force && signature === lastJobsSignature) return;
    lastJobsSignature = signature;

    const structureSig = JSON.stringify([
      currentCategory,
      jobsSort,
      query,
      filtered.map((job) => [job.id, job.status, job.error, job.filename, job.title, job.category, job.connections, Boolean(job.segments_pct && job.segments_pct.length > 1)]),
    ]);

    const emptyEl = $("#jobsEmpty");
    if (emptyEl) {
      emptyEl.hidden = filtered.length > 0;
      const filteredOut = jobs.length > 0 && filtered.length === 0;
      const titleEl = $("#jobsEmptyTitle");
      const textEl = $("#jobsEmptyText");
      const emptyActions = emptyEl.querySelector(".empty-actions");
      if (filteredOut) {
        if (titleEl) titleEl.textContent = "Eşleşen indirme yok";
        if (textEl) textEl.textContent = "Arama kelimesini veya kategori filtresini değiştirmeyi dene.";
        if (emptyActions) emptyActions.hidden = true;
      } else {
        if (titleEl) titleEl.textContent = "Henüz indirme yok";
        if (textEl) textEl.textContent = "Yukarıdaki alana bir bağlantı yapıştır ya da video araması yap.";
        if (emptyActions) emptyActions.hidden = false;
      }
    }

    // Yalnızca ilerleme/hız/yüzde değiştiyse DOM'u yıkmadan yerinde güncelle (açık menüler kapanmasın!)
    if (!force && structureSig === lastStructureSignature && filtered.length > 0) {
      let patchedAll = true;
      for (const job of filtered) {
        const card = jobsEl.querySelector(`article.job[data-job-id="${CSS.escape(job.id)}"]`);
        if (!card) { patchedAll = false; break; }
        const percent = Math.max(0, Math.min(100, Number(job.percent) || 0));
        const bar = card.querySelector(".progress > i");
        if (bar) bar.style.width = `${percent}%`;
        const metaEl = card.querySelector(".job-meta");
        if (metaEl) {
          const meta = [`<span>${esc(jobModeLabel(job))}</span>`];
          if (job.status === "downloading" && job.speed) meta.push(`<span class="speed">${fmtSpeed(job.speed)}</span>`);
          if (job.status === "downloading" && job.eta) meta.push(`<span>${fmtEta(job.eta)} kaldı</span>`);
          if (job.size) meta.push(`<span>${fmtBytes(job.size)}</span>`);
          if (job.index && job.count) meta.push(`<span>${job.index}/${job.count}</span>`);
          meta.push(`<span class="pct">%${Math.round(percent)}</span>`);
          if (job.status === "done" && job.filename) {
            meta.push(`<span class="job-file" title="${esc(job.filename)}">${esc(job.filename)}</span>`);
          }
          metaEl.innerHTML = meta.join("");
        }
        const strip = card.querySelector(".seg-strip");
        if (strip && Array.isArray(job.segments_pct)) {
          const fills = strip.querySelectorAll(".seg-cell > i");
          if (fills.length === job.segments_pct.length) {
            job.segments_pct.forEach((p, idx) => {
              fills[idx].style.width = `${Math.max(0, Math.min(100, Number(p) || 0))}%`;
            });
          } else {
            strip.innerHTML = job.segments_pct
              .map((p) => `<span class="seg-cell"><i style="width:${Math.max(0, Math.min(100, Number(p) || 0))}%"></i></span>`)
              .join("");
          }
        }
      }
      if (patchedAll) return;
    }

    const openMenuJobIds = new Set(
      $$("details.more[open]", jobsEl)
        .map((d) => d.closest("article.job")?.dataset.jobId)
        .filter(Boolean)
    );
    lastStructureSignature = structureSig;

    jobsEl.innerHTML = filtered.map((job) => {
      const active = ACTIVE_STATES.has(job.status);
      const cat = jobCategory(job);
      const statusClass = ["done", "error", "cancelled", "processing"].includes(job.status)
        ? job.status
        : "";
      const percent = Math.max(0, Math.min(100, Number(job.percent) || 0));
      let statusLabel = STATUS_LABELS[job.status] || job.status;
      if (job.mode === "file" && job.status === "cancelled") statusLabel = "Durduruldu";
      if (job.mode === "file" && job.status === "cancelling") statusLabel = "Durduruluyor";
      const meta = [`<span>${esc(jobModeLabel(job))}</span>`];

      if (job.status === "downloading" && job.speed) meta.push(`<span class="speed">${fmtSpeed(job.speed)}</span>`);
      if (job.status === "downloading" && job.eta) meta.push(`<span>${fmtEta(job.eta)} kaldı</span>`);
      if (job.size) meta.push(`<span>${fmtBytes(job.size)}</span>`);
      if (job.index && job.count) meta.push(`<span>${job.index}/${job.count}</span>`);
      meta.push(`<span class="pct">%${Math.round(percent)}</span>`);
      if (job.status === "done" && job.filename) {
        meta.push(`<span class="job-file" title="${esc(job.filename)}">${esc(job.filename)}</span>`);
      }

      const segHtml = job.status === "downloading" && Array.isArray(job.segments_pct) && job.segments_pct.length > 1
        ? `<div class="seg-strip" title="${job.segments_pct.length} bağlantı parçası">${job.segments_pct
            .map((p) => `<span class="seg-cell"><i style="width:${Math.max(0, Math.min(100, Number(p) || 0))}%"></i></span>`)
            .join("")}</div>`
        : "";

      const actions = [];
      const more = [];
      const copyBtn = `<button type="button" class="plain-act" data-act="copy" data-id="${job.id}">Bağlantıyı kopyala</button>`;
      const removeBtn = `<button type="button" class="plain-act" data-act="remove" data-id="${job.id}">Listeden kaldır</button>`;
      const deleteBtn = (label) => `<button type="button" class="plain-act danger" data-act="delete-disk" data-id="${job.id}">${label}</button>`;

      if (active) {
        const cancelLabel = job.mode === "file" ? "Durdur" : "İptal";
        actions.push(`<button type="button" class="iconbtn danger" data-act="cancel" data-id="${job.id}">${cancelLabel}</button>`);
        more.push(copyBtn);
      } else if (job.status === "done") {
        if (isPlayableJob(job)) {
          actions.push(`<button type="button" class="iconbtn" data-act="play" data-id="${job.id}">Oynat</button>`);
        }
        actions.push(`<button type="button" class="iconbtn accent" data-act="open" data-id="${job.id}">Aç</button>`);
        more.push(`<button type="button" class="plain-act" data-act="reveal" data-id="${job.id}">Klasörde göster</button>`);
        more.push(copyBtn);
        more.push(`<button type="button" class="plain-act" data-act="checksum" data-id="${job.id}">Dosya doğrulama</button>`);
        more.push(removeBtn);
        more.push(deleteBtn("Diskten sil"));
      } else if (["cancelled", "error"].includes(job.status)) {
        actions.push(`<button type="button" class="iconbtn accent" data-act="resume" data-id="${job.id}">${tr("Devam ettir", "Resume")}</button>`);
        more.push(`<button type="button" class="plain-act" data-act="refresh-url" data-id="${job.id}">${tr("Adresi yenile (Devam et)", "Refresh URL & resume")}</button>`);
        more.push(`<button type="button" class="plain-act" data-act="details" data-id="${job.id}">${tr("Ayrıntılar", "Details")}</button>`);
        more.push(copyBtn);
        more.push(removeBtn);
        more.push(deleteBtn(tr("Kalan parçaları sil", "Delete partials")));
      } else {
        more.push(copyBtn);
        more.push(removeBtn);
      }

      const moreHtml = more.length
        ? `<details class="more"${openMenuJobIds.has(job.id) ? " open" : ""}>
             <summary class="iconbtn more-toggle" title="Diğer işlemler" aria-label="Diğer işlemler">
               <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>
             </summary>
             <div class="more-menu">${more.join("")}</div>
           </details>`
        : "";

      return `
        <article class="job ${statusClass}" data-job-id="${esc(job.id)}" role="listitem">
          <div class="job-icon ${esc(cat)}" aria-hidden="true">${CATEGORY_ICONS[cat] || CATEGORY_ICONS.other}</div>
          <div class="job-main">
            <div class="job-head">
              <div class="job-title" title="${esc(job.title)}">${esc(job.title)}</div>
              <div class="job-right"><span class="badge ${statusClass}">${statusLabel}</span></div>
            </div>
            <div class="progress"><i style="width:${percent}%"></i></div>
            ${segHtml}
            <div class="job-meta">${meta.join("")}</div>
            ${job.error ? `<div class="job-error">${esc(job.error)}</div>` : ""}
          </div>
          <div class="job-actions">${actions.join("")}${moreHtml}</div>
        </article>`;
    }).join("");
  }

  async function processIncomingQueue() {
    if (incomingBusy) return;
    incomingBusy = true;
    try {
      while (incomingQueue.length > 0) {
        const item = incomingQueue.shift();
        if (!item) continue;
        if (item.started_job_id) {
          toast(`Tarayıcı indirmesi başladı: ${item.title || item.url}`, "ok");
          if (currentView !== "manager") goView("manager", { scroll: false });
          continue;
        }
        if (item.url) {
          await prefillManagerUrl(item);
        }
      }
    } finally {
      incomingBusy = false;
    }
  }

  async function refreshJobs() {
    if (pollBusy) return;
    pollBusy = true;
    try {
      const data = await api("/api/jobs");
      const nextJobs = data.jobs || [];

      for (const job of nextJobs) {
        const previous = seenStatus.get(job.id);
        if (previous && previous !== job.status) {
          if (job.status === "done") toast(`Tamamlandı: ${job.title}`, "ok");
          if (job.status === "error") toast(job.error || `İndirilemedi: ${job.title}`, "err");
        }
        seenStatus.set(job.id, job.status);
      }

      jobs = nextJobs;
      renderJobs();
      const clipBanner = $("#clipboardBanner");
      const clipUrlEl = $("#clipboardBannerUrl");
      if (clipBanner && clipUrlEl) {
        const nextClip = String(data.clipboard_url || "").trim();
        if (nextClip) {
          currentClipboardUrl = nextClip;
          clipUrlEl.textContent = nextClip;
          clipUrlEl.title = nextClip;
          clipBanner.hidden = false;
        } else {
          currentClipboardUrl = "";
          clipBanner.hidden = true;
        }
      }
      if (Array.isArray(data.incoming) && data.incoming.length > 0) {
        for (const item of data.incoming) {
          if (item && (item.url || item.started_job_id)) incomingQueue.push(item);
        }
        processIncomingQueue();
      }
    } catch {
      /* sunucu geçici olarak yanıt vermiyor olabilir */
    } finally {
      pollBusy = false;
    }
  }

  async function pollLoop() {
    await refreshJobs();
    window.setTimeout(pollLoop, 1200);
  }

  /* --------------------------- dosya indirmeleri -------------------------- */
  function setLinkBusy(busy) {
    if (linkProbeBtn) linkProbeBtn.disabled = busy;
    if (linkStartBtn) linkStartBtn.disabled = busy;
    if (linkForm) linkForm.setAttribute("aria-busy", busy ? "true" : "false");
  }

  function renderFileInfo(info) {
    if (!fileInfoEl) return;
    const size = info.size ? fmtBytes(info.size) : "Boyut bilinmiyor";
    const type = String(info.content_type || "").split(";")[0].trim() || "Tür bilinmiyor";
    const range = info.resumable
      ? `<span class="file-pill ok">Kaldığı yerden devam eder</span>`
      : `<span class="file-pill warn">Baştan indirilir</span>`;
    fileInfoEl.innerHTML = `
      <div class="file-info-main">
        <strong title="${esc(info.filename)}">${esc(info.filename || "dosya")}</strong>
        ${range}
        <span class="file-meta">${esc(size)} · ${esc(type)}</span>
      </div>`;
    fileInfoEl.hidden = false;
  }

  async function probeFile({ silent = false, lock = true } = {}) {
    const url = normalizeInput(linkUrlInput ? linkUrlInput.value : "");
    if (!isUrl(url)) {
      if (!silent) toast("Geçerli bir dosya bağlantısı gir.", "warn");
      if (linkUrlInput) linkUrlInput.focus();
      return null;
    }

    const seq = ++fileProbe.seq;
    if (lock) setLinkBusy(true);
    if (fileInfoEl) {
      fileInfoEl.hidden = false;
      fileInfoEl.innerHTML = `<div class="file-info-main"><span class="spinner"></span><span class="file-meta">Bağlantı kontrol ediliyor…</span></div>`;
    }

    try {
      const referrer = linkRefererInput ? linkRefererInput.value.trim() : "";
      const hdr = headersForUrl(url);
      const effectiveRef = referrer || hdr.referer;
      let info;
      if (hdr.cookies || hdr.user_agent || hdr.origin) {
        info = await api("/api/file-info", {
          method: "POST",
          body: JSON.stringify({
            url,
            referrer: effectiveRef,
            origin: hdr.origin,
            user_agent: hdr.user_agent,
            cookies: hdr.cookies,
          }),
        });
      } else {
        const params = new URLSearchParams({ url });
        if (effectiveRef) params.set("referrer", effectiveRef);
        info = await api(`/api/file-info?${params.toString()}`);
      }
      if (seq !== fileProbe.seq) return null;
      fileProbe.url = url;
      fileProbe.info = info;
      renderFileInfo(info);
      if (linkNameInput && (!linkNameInput.value || linkNameInput.value === lastAutoName)) {
        linkNameInput.value = info.filename || "";
        lastAutoName = linkNameInput.value;
      }
      return info;
    } catch (error) {
      if (seq !== fileProbe.seq) return null;
      fileProbe.info = null;
      fileProbe.url = url;
      if (fileInfoEl) {
        fileInfoEl.hidden = false;
        fileInfoEl.innerHTML = `<div class="file-info-main"><span class="file-error">${esc(error.message)}</span></div>`;
      }
      if (!silent) toast(error.message, "err");
      return null;
    } finally {
      if (lock && seq === fileProbe.seq) setLinkBusy(false);
    }
  }

  async function startFileDownload(event) {
    if (event) event.preventDefault();
    const url = normalizeInput(linkUrlInput ? linkUrlInput.value : "");
    if (!isUrl(url)) {
      toast("Geçerli bir dosya bağlantısı gir.", "warn");
      if (linkUrlInput) linkUrlInput.focus();
      return;
    }

    if (isMediaPageUrl(url)) {
      if (linkUrlInput) linkUrlInput.value = "";
      openPlayer(url);
      return;
    }

    setLinkBusy(true);
    try {
      let info = fileProbe.info;
      if (!info || fileProbe.url !== url) {
        info = await probeFile({ silent: true, lock: false });
        if (!info) {
          toast("Doğrudan dosya alınamadı; video/medya olarak deneniyor…", "warn");
          openModal(url, "video");
          return;
        }
      }

      if (isHtmlContentType(info.content_type)) {
        toast("Sayfada video aranıyor…", "ok");
        openModal(url, "video");
        return;
      }

      const filename = linkNameInput ? linkNameInput.value.trim() : "";
      const segments = linkSegmentsSelect ? Math.max(0, Math.min(32, Number(linkSegmentsSelect.value) || 0)) : 0;
      const referrer = linkRefererInput ? linkRefererInput.value.trim() : "";
      const saveDir = $("#linkDir") ? $("#linkDir").value.trim() : "";
      const hdr = headersForUrl(url);

      await api("/api/download", {
        method: "POST",
        body: JSON.stringify({
          mode: "file",
          url,
          filename,
          segments,
          referrer: referrer || hdr.referer,
          origin: hdr.origin,
          user_agent: hdr.user_agent,
          cookies: hdr.cookies,
          save_dir: saveDir,
        }),
      });

      toast("Dosya kuyruğa eklendi.", "ok");
      fileProbe.seq += 1;
      fileProbe.url = "";
      fileProbe.info = null;
      lastAutoName = "";
      if (linkUrlInput) linkUrlInput.value = "";
      if (linkNameInput) linkNameInput.value = "";
      if (fileInfoEl) {
        fileInfoEl.hidden = true;
        fileInfoEl.innerHTML = "";
      }
      await refreshJobs();
      const queue = jobsEl.closest(".panel");
      if (queue) queue.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      toast(error.message, "err");
    } finally {
      setLinkBusy(false);
    }
  }

  async function prefillManagerUrl(input) {
    const item = typeof input === "string" ? { url: input } : (input || {});
    const url = normalizeInput(item.url || "");
    if (!isUrl(url)) return;
    incomingContext = {
      url,
      referer: item.referer || "",
      origin: item.origin || "",
      user_agent: item.user_agent || "",
      cookies: item.cookies || "",
      title: item.title || "",
    };
    if (linkRefererInput && item.referer) linkRefererInput.value = item.referer;
    if (linkNameInput && item.filename) linkNameInput.value = item.filename;
    if (isMediaPageUrl(url)) {
      if (item.open_modal) {
        openModal(url, "video");
      } else {
        openPlayer(url);
      }
      return;
    }
    if (currentView !== "manager") goView("manager", { scroll: false });
    if (linkUrlInput) linkUrlInput.value = url;
    const info = await probeFile({ silent: true });
    if (!info) {
      if (item.open_modal) {
        openModal(url, "video");
      }
      return;
    }
    if (isHtmlContentType(info.content_type)) {
      toast("Sayfada video aranıyor…", "ok");
      if (item.open_modal) {
        openModal(url, "video");
      } else {
        openPlayer(url);
      }
      return;
    }
    if (item.auto_start) {
      await startFileDownload();
    } else if (item.source === "browser_download" || item.open_modal) {
      await openFileConfirmModal(item, info);
    }
  }

  /* --------------------------- tarayıcı eklentisi -------------------------- */
  async function loadExtensionStatus() {
    const badge = $("#extBadge");
    const pathEl = $("#extPath");
    if (!badge) return;
    badge.className = "badge";
    badge.textContent = "Kontrol ediliyor…";
    try {
      const status = await api("/api/status");
      if (status.extension_exists) {
        badge.className = "badge ok";
        badge.textContent = "Hazır";
        if (pathEl) pathEl.textContent = `Eklenti klasörü: ${status.extension_path}`;
      } else {
        badge.className = "badge error";
        badge.textContent = "Bulunamadı";
        if (pathEl) pathEl.textContent = "chrome-eklenti klasörü bulunamadı. Proje dosyalarını kontrol et.";
      }
    } catch (error) {
      badge.className = "badge error";
      badge.textContent = "Sunucu kapalı";
      if (pathEl) pathEl.textContent = error.message;
    }
  }

  async function openExtensionFolder() {
    try {
      await api("/api/open-extension", { method: "POST" });
      toast("Eklenti klasörü açıldı. Chrome'da “Paketlenmemiş öğe yükle” ile seç.", "ok");
    } catch (error) {
      toast(error.message, "err");
    }
  }

  async function openDownloadFolder() {
    try {
      await api("/api/open-folder", { method: "POST" });
    } catch (error) {
      toast(error.message, "err");
    }
  }

  /* ------------------------------- olaylar ------------------------------- */
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-view]");
    if (!trigger) return;
    event.preventDefault();
    goView(trigger.dataset.view);
  });

  window.addEventListener("hashchange", () => {
    const route = parseRoute();
    const url = route.params.get("url");
    if (url) pendingManagerUrl = url;
    applyView(route.view, { scroll: true, updateHash: false });
    if (location.hash === "#ayarlar") openSettings();
  });

  window.addEventListener("popstate", () => {
    const route = parseRoute();
    applyView(route.view, { scroll: false, updateHash: false });
  });

  if (linkProbeBtn) linkProbeBtn.addEventListener("click", () => probeFile());
  const linkPasteBtn = $("#linkPasteBtn");
  if (linkPasteBtn) {
    linkPasteBtn.addEventListener("click", async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (text && text.trim() && linkUrlInput) {
          linkUrlInput.value = text.trim();
          linkUrlInput.focus();
        }
      } catch {
        if (linkUrlInput) linkUrlInput.focus();
        toast("Panoya erişilemedi. Ctrl+V ile yapıştırabilirsin.", "warn");
      }
    });
  }
  linkForm.addEventListener("submit", startFileDownload);
  linkUrlInput.addEventListener("input", () => {
    if (fileProbe.info && normalizeInput(linkUrlInput.value) !== fileProbe.url) {
      fileProbe.info = null;
      fileProbe.url = "";
      if (fileInfoEl) {
        fileInfoEl.hidden = true;
        fileInfoEl.innerHTML = "";
      }
    }
  });
  if (linkRefererInput) {
    linkRefererInput.addEventListener("change", () => {
      if (fileProbe.url) probeFile({ silent: true });
    });
  }

  const emptyFocusLink = $("#emptyFocusLink");
  if (emptyFocusLink) {
    emptyFocusLink.addEventListener("click", () => {
      if (linkUrlInput) {
        linkUrlInput.focus();
        linkUrlInput.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  }

  document.addEventListener("click", (event) => {
    $$("details.more[open]").forEach((menu) => {
      if (!menu.contains(event.target)) menu.open = false;
    });
  });

  $("#openExtension").addEventListener("click", openExtensionFolder);
  $("#extRefresh").addEventListener("click", loadExtensionStatus);
  const sidebarFolderBtn = $("#sidebarOpenFolder");
  if (sidebarFolderBtn) sidebarFolderBtn.addEventListener("click", openDownloadFolder);
  const linkPickDirBtn = $("#linkPickDir");
  if (linkPickDirBtn) linkPickDirBtn.addEventListener("click", () => pickFolderForInput($("#linkDir")));

  document.addEventListener("click", (event) => {
    const catBtn = event.target.closest("[data-cat]");
    if (!catBtn) return;
    event.preventDefault();
    currentCategory = catBtn.dataset.cat || "all";
    if (currentView !== "manager") goView("manager", { scroll: false });
    renderJobs(true);
  });

  const jobsSearchInput = $("#jobsSearch");
  if (jobsSearchInput) {
    jobsSearchInput.addEventListener("input", () => {
      jobsQuery = jobsSearchInput.value || "";
      renderJobs(true);
    });
  }

  $("#searchForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const value = normalizeInput(qInput.value);
    if (!value) return;
    qInput.value = value;
    if (isUrl(value)) {
      openPlayer(value);
    } else {
      doSearch(value);
    }
  });

  qInput.addEventListener("input", setGoLabel);

  $("#pasteBtn").addEventListener("click", async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        qInput.value = text.trim();
        setGoLabel();
        qInput.focus();
      }
    } catch {
      qInput.focus();
      toast("Panoya erişilemedi. Ctrl+V ile yapıştırabilirsin.", "warn");
    }
  });

  resultsEl.addEventListener("click", (event) => {
    const card = event.target.closest(".card");
    if (!card || !card.dataset.url) return;
    if (event.target.closest("[data-dl]")) {
      openModal(card.dataset.url, "video");
      return;
    }
    openPlayer(card.dataset.url);
  });

  resultsEl.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    const card = event.target.closest(".card");
    if (!card || event.target.closest("[data-dl]")) return;
    event.preventDefault();
    openPlayer(card.dataset.url);
  });

  $("#clearResults").addEventListener("click", () => {
    searchSeq += 1;
    $("#resultsSection").hidden = true;
    resultsEl.innerHTML = "";
    $("#resultsEmpty").hidden = true;
    setSearchBusy(false);
  });

  /* oynatıcı olayları */
  $("#playerClose").addEventListener("click", closePlayer);

  playerPlay.addEventListener("click", () => {
    if (!player.info && !player.local) {
      toast("Önce bir video seç.", "warn");
      return;
    }
    startPlayback();
  });

  $("#playerModeSwitch").addEventListener("click", (event) => {
    const button = event.target.closest("[data-mode]");
    if (!button || player.local) return;
    const mode = button.dataset.mode === "audio" ? "audio" : "video";
    if (mode === player.mode) return;
    const previous = currentPlayingMedia();
    const resume = previous ? previous.currentTime : 0;
    const wasStarted = player.started;
    playerVideo.pause();
    playerAudio.pause();
    player.mode = mode;
    player.started = false;
    setPlayerMeta(metaFromInfo(player.info || {}));
    updatePlayerModeUI();
    renderPlayerQualities();
    renderPlayerBadges();
    if (wasStarted) {
      startPlayback(resume);
    } else {
      showCover(true, false);
      prefetchPreview();
    }
  });

  $("#playerQualities").addEventListener("click", (event) => {
    const chip = event.target.closest("[data-quality]");
    if (!chip || !player.info) return;
    const quality = chip.dataset.quality;
    if (quality === player.quality) return;
    player.quality = quality;
    renderPlayerQualities();
    if (player.started) {
      restartForSettingsChange();
    } else {
      prefetchPreview();
    }
  });

  $("#playerDownloadVideo").addEventListener("click", () => {
    if (player.info) openModal(player.downloadUrl || player.url, "video");
  });

  $("#playerDownloadAudio").addEventListener("click", () => {
    if (player.info) openModal(player.downloadUrl || player.url, "audio");
  });

  $("#playerAdvanced").addEventListener("click", () => {
    if (player.info) openModal(player.downloadUrl || player.url, player.mode);
  });

  playerVideo.addEventListener("playing", handleMediaStart);
  playerAudio.addEventListener("playing", handleMediaStart);
  playerVideo.addEventListener("pause", handleMediaStop);
  playerAudio.addEventListener("pause", handleMediaStop);
  playerVideo.addEventListener("ended", handlePreviewEnd);
  playerAudio.addEventListener("ended", handlePreviewEnd);
  playerVideo.addEventListener("error", handleMediaError);
  playerAudio.addEventListener("error", handleMediaError);

  /* modal olayları */
  modalEl.addEventListener("click", (event) => {
    if (event.target.closest("[data-close]")) closeModal();
  });

  modalBody.addEventListener("click", async (event) => {
    if (event.target.closest("#pickSettingsDir")) {
      await pickFolderForInput($("#setDownloadDir"));
      return;
    }
    if (event.target.closest("#resetSettingsDir")) {
      if ($("#setDownloadDir")) $("#setDownloadDir").value = "";
      return;
    }
    if (event.target.closest("#modalPickDir")) {
      await pickFolderForInput($("#modalSaveDir"));
      return;
    }
    if (event.target.closest("#batchPickDir")) {
      await pickFolderForInput($("#batchSaveDir"));
      return;
    }
    if (event.target.closest("#batchSubmit")) {
      await submitBatchModal();
      return;
    }
    if (event.target.closest("#newDlPaste")) {
      try {
        const clipText = await navigator.clipboard.readText();
        if (clipText && $("#newDlUrl")) $("#newDlUrl").value = clipText.trim();
      } catch {
        toast(tr("Panoya erişilemedi.", "Could not read clipboard."), "warn");
      }
      return;
    }
    if (event.target.closest("#newDlContinue")) {
      const raw = $("#newDlUrl") ? normalizeInput($("#newDlUrl").value) : "";
      if (!isUrl(raw)) {
        toast(tr("Geçerli bir http(s) bağlantısı gir.", "Enter a valid http(s) URL."), "warn");
        return;
      }
      if (isMediaPageUrl(raw)) {
        openModal(raw, "video");
      } else {
        await openFileConfirmModal({ url: raw });
      }
      return;
    }
    if (event.target.closest("#idmPickDir")) {
      await pickFolderForInput($("#idmSaveDir"));
      return;
    }
    if (event.target.closest("#idmStartNow")) {
      await submitIdmFileConfirm(false);
      return;
    }
    if (event.target.closest("#idmQueueLater")) {
      await submitIdmFileConfirm(true);
      return;
    }
    if (event.target.closest("#schedSaveBtn")) {
      const st = $("#schedTimeInput") ? $("#schedTimeInput").value.trim() : "";
      const doneAct = $("#schedDoneAction") ? $("#schedDoneAction").value : "none";
      try {
        const res = await api("/api/schedule", {
          method: "POST",
          body: JSON.stringify({ schedule_time: st, on_queue_done: doneAct }),
        });
        appStatusCache.schedule_time = res.schedule_time || "";
        appStatusCache.on_queue_done = res.on_queue_done || "none";
        updateScheduleBadge(appStatusCache.schedule_time);
        updateQueueDoneBadge(appStatusCache.on_queue_done);
        closeModal();
        toast(tr("Zamanlayıcı kaydedildi.", "Scheduler saved."), "ok");
      } catch (error) {
        toast(error.message, "err");
      }
      return;
    }
    if (event.target.closest("#schedClearBtn")) {
      try {
        await api("/api/schedule", {
          method: "POST",
          body: JSON.stringify({ schedule_time: "", on_queue_done: "none" }),
        });
        appStatusCache.schedule_time = "";
        appStatusCache.on_queue_done = "none";
        updateScheduleBadge("");
        updateQueueDoneBadge("none");
        closeModal();
        toast(tr("Zamanlayıcı temizlendi.", "Schedule cleared."), "ok");
      } catch (error) {
        toast(error.message, "err");
      }
      return;
    }
    if (event.target.closest("#refreshUrlSubmit")) {
      const newUrl = $("#refreshUrlInput") ? normalizeInput($("#refreshUrlInput").value) : "";
      if (!isUrl(newUrl) || !activeRefreshJobId) {
        toast(tr("Geçerli bir http(s) bağlantısı gir.", "Enter a valid http(s) URL."), "warn");
        return;
      }
      try {
        await api(`/api/jobs/${activeRefreshJobId}/refresh-url`, {
          method: "POST",
          body: JSON.stringify({ url: newUrl, auto_resume: true }),
        });
        closeModal();
        toast(tr("Adres yenilendi, indirme kaldığı yerden devam ediyor.", "URL refreshed, resuming download."), "ok");
        await refreshJobs();
      } catch (error) {
        toast(error.message, "err");
      }
      return;
    }
    const detailRef = event.target.closest("[data-detail-refresh]");
    if (detailRef) {
      const j = jobs.find((x) => x.id === detailRef.dataset.detailRefresh);
      if (j) openRefreshUrlModal(j);
      return;
    }
    const detailChk = event.target.closest("[data-detail-checksum]");
    if (detailChk) {
      const j = jobs.find((x) => x.id === detailChk.dataset.detailChecksum);
      if (j) openChecksumModal(j);
      return;
    }
    const installBtn = event.target.closest("#installAppUpdate");
    if (installBtn) {
      installBtn.disabled = true;
      installBtn.textContent = tr("İndiriliyor ve kuruluyor…", "Downloading & installing…");
      try {
        await api("/api/update/install", { method: "POST" });
        toast(tr("Kurulum başlatıldı; Chester kapanıp güncellenecek.", "Installer started; Chester will close to update."), "ok");
      } catch (error) {
        toast(error.message, "err");
        installBtn.disabled = false;
        installBtn.textContent = tr("Şimdi otomatik güncelle", "Auto-install update");
      }
      return;
    }
    const copyHashBtn = event.target.closest("[data-copy-hash]");
    if (copyHashBtn) {
      try {
        await navigator.clipboard.writeText(copyHashBtn.dataset.copyHash || "");
        toast("Özet panoya kopyalandı.", "ok");
      } catch {
        toast("Panoya kopyalanamadı.", "warn");
      }
      return;
    }
    if (event.target.closest("#saveSettings")) {
      await saveSettings();
      return;
    }
    if (event.target.closest("#testCookies")) {
      await testCookies();
      return;
    }
    if (event.target.closest("#checkAppUpdate")) {
      await checkUpdateFromSettings();
      return;
    }
    const ytdlpBtn = event.target.closest("#updateBtn");
    if (ytdlpBtn) {
      const original = ytdlpBtn.textContent;
      ytdlpBtn.disabled = true;
      ytdlpBtn.textContent = "Güncelleniyor…";
      try {
        await api("/api/update", { method: "POST" });
        toast("Video motoru (yt-dlp) güncellendi. Uygulamayı yeniden başlat.", "ok");
      } catch (error) {
        toast(error.message, "err");
      } finally {
        ytdlpBtn.disabled = false;
        ytdlpBtn.textContent = original;
      }
      return;
    }
    if (event.target.closest("#updateRecheck")) {
      await openUpdateModal(true);
      return;
    }
    const openUrlBtn = event.target.closest("[data-open-url]");
    if (openUrlBtn) {
      await openUpdateUrl(openUrlBtn.dataset.openUrl);
      return;
    }
    if (!modal) return;

    const tabButton = event.target.closest("[data-tab]");
    if (tabButton && modal.info) {
      const tab = tabButton.dataset.tab;
      if (tab !== modal.tab) {
        modal.tab = tab;
        modal.quality = tab === "audio"
          ? defaultAudioQuality(modal.info.audio_bitrates || [])
          : defaultVideoQuality(modal.info.video_qualities || []);
        renderModal();
      }
      return;
    }

    const qualityButton = event.target.closest("[data-quality]");
    if (qualityButton && modal.info) {
      modal.quality = qualityButton.dataset.quality;
      renderModal();
      return;
    }

    if (event.target.closest("#startDl")) {
      startDownload();
      return;
    }

    if (event.target.closest("#retryInfo") && modal) {
      modalBody.innerHTML = loadingHtml();
      loadInfo(modal.url);
    }
  });

  modalBody.addEventListener("change", (event) => {
    if (event.target.id === "batchFile") {
      const f = event.target.files && event.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = () => {
        const box = $("#batchUrls");
        if (box) {
          const prev = box.value.trim();
          const added = String(reader.result || "").trim();
          box.value = prev ? `${prev}\n${added}` : added;
        }
      };
      reader.readAsText(f);
      return;
    }
    if (!modal || !modal.info) return;
    if (event.target.id === "fmtSelect") {
      if (modal.tab === "audio") {
        modal.audioFormat = event.target.value;
      } else {
        modal.container = event.target.value;
      }
      renderModal();
    } else if (event.target.id === "playlistChk") {
      modal.playlist = event.target.checked;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      hideContextMenu();
      if (!modalEl.hidden) {
        closeModal();
      } else if (!playerPanel.hidden) {
        closePlayer();
      }
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "n") {
      event.preventDefault();
      openNewDownloadModal();
      return;
    }
    if (event.key === "/" && document.activeElement !== qInput) {
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
      event.preventDefault();
      goView("video", { scroll: false });
      qInput.focus();
    }
  });

  modalBody.addEventListener("input", (event) => {
    if (event.target.id === "hashCompareInput") {
      const val = String(event.target.value || "").trim().toLowerCase();
      const resEl = $("#hashCompareResult");
      if (!resEl) return;
      if (!val) { resEl.textContent = ""; resEl.className = "hint-small"; return; }
      const sha = ($("#hashSha256") ? $("#hashSha256").textContent : "").trim().toLowerCase();
      const md5 = ($("#hashMd5") ? $("#hashMd5").textContent : "").trim().toLowerCase();
      if (val === sha || val === md5) {
        resEl.textContent = "Eşleşti.";
        resEl.className = "hint-small ok";
      } else {
        resEl.textContent = "Eşleşmedi.";
        resEl.className = "hint-small err";
      }
    }
  });

  /* indirme olayları */
  jobsEl.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-act]");
    if (!button) return;
    const id = button.dataset.id;
    const action = button.dataset.act;
    const job = jobs.find((item) => item.id === id);

    button.disabled = true;
    try {
      if (action === "cancel") {
        await api(`/api/jobs/${id}/cancel`, { method: "POST" });
        toast(job && job.mode === "file" ? "İndirme durduruluyor…" : "İndirme iptal ediliyor…", "warn");
      } else if (action === "resume") {
        await api(`/api/jobs/${id}/resume`, { method: "POST" });
        toast("İndirme kaldığı yerden devam ediyor.", "ok");
      } else if (action === "remove") {
        await api(`/api/jobs/${id}`, { method: "DELETE" });
        seenStatus.delete(id);
      } else if (action === "delete-disk") {
        const label = (job && (job.filename || job.title)) || "bu dosya";
        if (!window.confirm(`“${label}” diskten kalıcı olarak silinsin mi?`)) {
          button.disabled = false;
          return;
        }
        await api(`/api/jobs/${id}?delete_file=1`, { method: "DELETE" });
        seenStatus.delete(id);
        toast("Kayıt ve dosya diskten silindi.", "ok");
      } else if (action === "open") {
        await api(`/api/jobs/${id}/open`, { method: "POST" });
      } else if (action === "reveal") {
        await api(`/api/jobs/${id}/reveal`, { method: "POST" });
      } else if (action === "checksum") {
        if (job) await openChecksumModal(job);
        button.disabled = false;
        return;
      } else if (action === "refresh-url") {
        if (job) openRefreshUrlModal(job);
        button.disabled = false;
        return;
      } else if (action === "details") {
        if (job) openJobDetailsModal(job);
        button.disabled = false;
        return;
      } else if (action === "copy") {
        if (job && job.url) {
          try {
            await navigator.clipboard.writeText(job.url);
            toast("Bağlantı kopyalandı.", "ok");
          } catch {
            toast("Panoya kopyalanamadı.", "warn");
          }
        }
        button.disabled = false;
        return;
      } else if (action === "play") {
        if (job) openLocalPlayer(job);
        button.disabled = false;
        return;
      }
      await refreshJobs();
    } catch (error) {
      toast(error.message, "err");
      button.disabled = false;
    }
  });

  $("#clearJobs").addEventListener("click", async () => {
    try {
      await api("/api/jobs/clear", { method: "POST" });
      lastJobsSignature = "";
      await refreshJobs();
    } catch (error) {
      toast(error.message, "err");
    }
  });

  const jobsSortSelect = $("#jobsSort");
  if (jobsSortSelect) {
    jobsSortSelect.addEventListener("change", () => {
      jobsSort = jobsSortSelect.value || "newest";
      renderJobs(true);
    });
  }

  const pauseAllBtn = $("#pauseAllBtn");
  if (pauseAllBtn) {
    pauseAllBtn.addEventListener("click", async () => {
      try {
        const res = await api("/api/jobs/pause-all", { method: "POST" });
        toast(res.count ? `${res.count} indirme durduruluyor…` : "Aktif indirme yok.", res.count ? "warn" : "ok");
        await refreshJobs();
      } catch (error) {
        toast(error.message, "err");
      }
    });
  }

  const resumeAllBtn = $("#resumeAllBtn");
  if (resumeAllBtn) {
    resumeAllBtn.addEventListener("click", async () => {
      try {
        const res = await api("/api/jobs/resume-all", { method: "POST" });
        toast(res.count ? `${res.count} indirme devam ettiriliyor.` : "Devam ettirilecek indirme yok.", "ok");
        await refreshJobs();
      } catch (error) {
        toast(error.message, "err");
      }
    });
  }

  const openBatchBtn = $("#openBatchBtn");
  if (openBatchBtn) openBatchBtn.addEventListener("click", openBatchModal);

  const newDownloadBtn = $("#newDownloadBtn");
  if (newDownloadBtn) newDownloadBtn.addEventListener("click", openNewDownloadModal);

  const schedulerBtn = $("#schedulerBtn");
  if (schedulerBtn) schedulerBtn.addEventListener("click", openSchedulerModal);
  const scheduleBadge = $("#scheduleBadge");
  if (scheduleBadge) scheduleBadge.addEventListener("click", openSchedulerModal);
  const queueDoneBadge = $("#queueDoneBadge");
  if (queueDoneBadge) queueDoneBadge.addEventListener("click", openSchedulerModal);

  const kpiFolderCard = $("#kpiFolderCard");
  if (kpiFolderCard) kpiFolderCard.addEventListener("click", openDownloadFolder);

  const clipboardToggleBtn = $("#clipboardToggleBtn");
  if (clipboardToggleBtn) {
    clipboardToggleBtn.addEventListener("click", async () => {
      const next = !appStatusCache.clipboard_monitor;
      try {
        await api("/api/settings", {
          method: "POST",
          body: JSON.stringify({ clipboard_monitor: next }),
        });
        appStatusCache.clipboard_monitor = next;
        clipboardToggleBtn.classList.toggle("is-active-toggle", next);
        clipboardToggleBtn.setAttribute("aria-pressed", next ? "true" : "false");
        toast(next
          ? tr("Pano izleyici açıldı.", "Clipboard monitor enabled.")
          : tr("Pano izleyici kapatıldı.", "Clipboard monitor disabled."), "ok");
      } catch (error) {
        toast(error.message, "err");
      }
    });
  }

  const clipboardDownloadBtn = $("#clipboardDownloadBtn");
  if (clipboardDownloadBtn) {
    clipboardDownloadBtn.addEventListener("click", async () => {
      const u = currentClipboardUrl;
      await api("/api/clipboard/dismiss", { method: "POST" }).catch(() => {});
      if ($("#clipboardBanner")) $("#clipboardBanner").hidden = true;
      if (!u) return;
      if (isMediaPageUrl(u)) openModal(u, "video");
      else openFileConfirmModal({ url: u });
    });
  }

  const clipboardDismissBtn = $("#clipboardDismissBtn");
  if (clipboardDismissBtn) {
    clipboardDismissBtn.addEventListener("click", async () => {
      currentClipboardUrl = "";
      if ($("#clipboardBanner")) $("#clipboardBanner").hidden = true;
      await api("/api/clipboard/dismiss", { method: "POST" }).catch(() => {});
    });
  }

  /* Sağ tık bağlam menüsü (IDM tarzı) + Çift tık ayrıntılar */
  const ctxMenu = $("#contextMenu");
  function hideContextMenu() {
    if (ctxMenu) {
      ctxMenu.hidden = true;
      ctxMenu.innerHTML = "";
    }
  }

  document.addEventListener("click", (e) => {
    if (ctxMenu && !ctxMenu.hidden && !ctxMenu.contains(e.target)) hideContextMenu();
  });

  jobsEl.addEventListener("dblclick", (event) => {
    if (event.target.closest("button, details, summary")) return;
    const card = event.target.closest("article.job[data-job-id]");
    if (!card) return;
    const job = jobs.find((x) => x.id === card.dataset.jobId);
    if (job) openJobDetailsModal(job);
  });

  jobsEl.addEventListener("contextmenu", (event) => {
    const card = event.target.closest("article.job[data-job-id]");
    if (!card || !ctxMenu) return;
    const job = jobs.find((x) => x.id === card.dataset.jobId);
    if (!job) return;
    event.preventDefault();

    const active = ACTIVE_STATES.has(job.status);
    const items = [];
    if (active) {
      items.push(`<button type="button" class="plain-act danger" data-ctx="cancel">${tr("Durdur / İptal", "Pause / Cancel")}</button>`);
    } else if (job.status === "done") {
      items.push(`<button type="button" class="plain-act" data-ctx="open">${tr("Dosyayı aç", "Open file")}</button>`);
      if (isPlayableJob(job)) items.push(`<button type="button" class="plain-act" data-ctx="play">${tr("Yerleşik oynatıcıda aç", "Play in Chester")}</button>`);
      items.push(`<button type="button" class="plain-act" data-ctx="reveal">${tr("Klasörde göster", "Show in folder")}</button>`);
      items.push(`<button type="button" class="plain-act" data-ctx="checksum">${tr("Dosya doğrulama (SHA-256)", "Verify checksum (SHA-256)")}</button>`);
    } else {
      items.push(`<button type="button" class="plain-act" data-ctx="resume">${tr("Devam ettir", "Resume download")}</button>`);
      items.push(`<button type="button" class="plain-act" data-ctx="refresh-url">${tr("İndirme adresini yenile…", "Refresh download URL…")}</button>`);
    }
    items.push(`<div class="ctx-sep"></div>`);
    items.push(`<button type="button" class="plain-act" data-ctx="details">${tr("Ayrıntılar", "Details")}</button>`);
    items.push(`<button type="button" class="plain-act" data-ctx="copy">${tr("Bağlantıyı kopyala", "Copy link")}</button>`);
    if (!active) {
      items.push(`<div class="ctx-sep"></div>`);
      items.push(`<button type="button" class="plain-act" data-ctx="remove">${tr("Listeden kaldır", "Remove from list")}</button>`);
      items.push(`<button type="button" class="plain-act danger" data-ctx="delete-disk">${tr("Diskten kalıcı sil", "Delete from disk")}</button>`);
    }

    ctxMenu.innerHTML = items.join("");
    ctxMenu.dataset.jobId = job.id;
    ctxMenu.hidden = false;
    const x = Math.min(event.clientX, window.innerWidth - ctxMenu.offsetWidth - 10);
    const y = Math.min(event.clientY, window.innerHeight - ctxMenu.offsetHeight - 10);
    ctxMenu.style.left = `${Math.max(8, x)}px`;
    ctxMenu.style.top = `${Math.max(8, y)}px`;
  });

  if (ctxMenu) {
    ctxMenu.addEventListener("click", async (event) => {
      const btn = event.target.closest("[data-ctx]");
      if (!btn) return;
      const act = btn.dataset.ctx;
      const id = ctxMenu.dataset.jobId;
      const job = jobs.find((x) => x.id === id);
      hideContextMenu();
      if (!job) return;
      try {
        if (act === "cancel") await api(`/api/jobs/${id}/cancel`, { method: "POST" });
        else if (act === "resume") await api(`/api/jobs/${id}/resume`, { method: "POST" });
        else if (act === "open") await api(`/api/jobs/${id}/open`, { method: "POST" });
        else if (act === "reveal") await api(`/api/jobs/${id}/reveal`, { method: "POST" });
        else if (act === "play") { openLocalPlayer(job); return; }
        else if (act === "checksum") { await openChecksumModal(job); return; }
        else if (act === "refresh-url") { openRefreshUrlModal(job); return; }
        else if (act === "details") { openJobDetailsModal(job); return; }
        else if (act === "copy") {
          await navigator.clipboard.writeText(job.url || "").catch(() => {});
          toast(tr("Bağlantı kopyalandı.", "Link copied."), "ok");
          return;
        } else if (act === "remove") {
          await api(`/api/jobs/${id}`, { method: "DELETE" });
          seenStatus.delete(id);
        } else if (act === "delete-disk") {
          if (!window.confirm(tr(`“${job.filename || job.title}” diskten kalıcı olarak silinsin mi?`, `Permanently delete “${job.filename || job.title}” from disk?`))) return;
          await api(`/api/jobs/${id}?delete_file=1`, { method: "DELETE" });
          seenStatus.delete(id);
          toast(tr("Kayıt ve dosya diskten silindi.", "Record and file deleted."), "ok");
        }
        await refreshJobs();
      } catch (error) {
        toast(error.message, "err");
      }
    });
  }

  /* Sürükle-bırak (Drag & Drop URL veya .txt listesi) */
  const dropOverlay = $("#dropOverlay");
  let dragDepth = 0;
  window.addEventListener("dragenter", (e) => {
    e.preventDefault();
    dragDepth += 1;
    if (dropOverlay) dropOverlay.hidden = false;
  });
  window.addEventListener("dragover", (e) => {
    e.preventDefault();
  });
  window.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0 && dropOverlay) dropOverlay.hidden = true;
  });
  window.addEventListener("drop", async (e) => {
    e.preventDefault();
    dragDepth = 0;
    if (dropOverlay) dropOverlay.hidden = true;
    const files = e.dataTransfer && e.dataTransfer.files;
    if (files && files.length > 0 && /\.txt$/i.test(files[0].name || "")) {
      const text = await files[0].text();
      openBatchModal();
      if ($("#batchUrls")) $("#batchUrls").value = text.trim();
      return;
    }
    const raw = (e.dataTransfer && (e.dataTransfer.getData("text/uri-list") || e.dataTransfer.getData("text/plain"))) || "";
    const firstLine = raw.split(/\r?\n/).map((s) => normalizeInput(s)).find((s) => isUrl(s));
    if (firstLine) {
      if (isMediaPageUrl(firstLine)) openModal(firstLine, "video");
      else openFileConfirmModal({ url: firstLine });
    }
  });

  const speedLimitSelect = $("#speedLimitSelect");
  if (speedLimitSelect) {
    speedLimitSelect.addEventListener("change", async () => {
      const kbps = Math.max(0, Number(speedLimitSelect.value) || 0);
      try {
        await api("/api/speed-limit", {
          method: "POST",
          body: JSON.stringify({ kbps }),
        });
        toast(kbps > 0 ? `Hız sınırı: ${speedLimitSelect.options[speedLimitSelect.selectedIndex].text}` : "Hız sınırı kaldırıldı.", "ok");
      } catch (error) {
        toast(error.message, "err");
      }
    });
  }

  $("#openFolder").addEventListener("click", openDownloadFolder);

  const updateBtn = $("#updateBtn");
  if (updateBtn) {
    updateBtn.addEventListener("click", async (event) => {
      const button = event.currentTarget;
      const original = button.textContent;
      button.disabled = true;
      button.textContent = "Güncelleniyor…";
      try {
        await api("/api/update", { method: "POST" });
        toast("Video motoru güncellendi. Uygulamayı yeniden başlat.", "ok");
      } catch (error) {
        toast(error.message, "err");
      } finally {
        button.disabled = false;
        button.textContent = original;
      }
    });
  }

  themeToggle.addEventListener("click", () => {
    applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
  });

  /* ------------------------------- başlangıç ----------------------------- */
  applyTheme(currentTheme(), false);
  applyLanguage(currentLang, false);
  setGoLabel();
  setPlayerActionsEnabled(false);
  updatePlayerModeUI();

  const initialRoute = parseRoute();
  const initialUrl = initialRoute.params.get("url");
  if (initialUrl) pendingManagerUrl = initialUrl;
  applyView(initialRoute.view, { scroll: false, updateHash: false });

  loadStatus();
  checkForAppUpdate(false).catch(() => {});
  pollLoop();
  window.setInterval(loadStatus, 60000);

  const updateBanner = $("#updateBanner");
  if (updateBanner) updateBanner.addEventListener("click", () => openUpdateModal(false));
  $("#settingsBtn").addEventListener("click", openSettings);
  if (location.hash === "#ayarlar") openSettings();
})();
