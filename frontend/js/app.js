/* ═══════════════════════════════════════════════════════════════════
   APP.JS — Router, State, Shared Logic
   Multi-page SPA with client-side routing
   ═══════════════════════════════════════════════════════════════════ */

/**
 * @typedef {Object} TripInfo
 * @property {string} fromCode - Origin airport code
 * @property {string} toCode - Destination airport code
 * @property {string} destName - Destination city name
 * @property {string} departDate - Departure date (YYYY-MM-DD)
 * @property {string} returnDate - Return date (YYYY-MM-DD)
 * @property {number} travelers - Number of travelers
 * @property {string} vibe - Trip vibe (relaxed, active, foodie, cultural)
 */

/**
 * @typedef {Object} AppState
 * @property {TripInfo} trip - Current trip configuration
 * @property {Object|null} selectedFlight - Selected flight details
 * @property {Object|null} selectedHotel - Selected hotel details
 * @property {Object<string, Array<Object>>} itinerary - Itinerary grouped by date key
 * @property {Array<Object>} savedTrips - Saved trips collection
 * @property {Array<Object>} packingList - Packing list items
 * @property {Array<Object>} friends - Friends list
 * @property {string} currency - Currency code
 * @property {number} currencyRate - Exchange rate relative to USD
 * @property {string} theme - Theme name (dark|light)
 * @property {number|null} baseFlightPrice - Base flight price used for fare tracking
 */

const STORAGE_KEY = "getready-trip-state-v3";

/** @type {AppState} */
export const state = {
  trip: { fromCode: "", toCode: "", destName: "", departDate: "", returnDate: "", travelers: 2, vibe: "relaxed" },
  selectedFlight: null,
  selectedHotel: null,
  itinerary: {},
  savedTrips: [],
  packingList: [],
  friends: [],
  currency: "USD",
  currencyRate: 1.0,
  theme: "dark",
  baseFlightPrice: null
};

/** @type {Array<Object>} */
export let latestStays = [];
/** @type {Array<Object>} */
export let latestActivities = [];
/** @type {Array<Object>} */
export let latestEvents = [];

/**
 * @param {Array<Object>} d - Latest stays data
 */
export function setLatestStays(d) { latestStays = d; }
/**
 * @param {Array<Object>} d - Latest activities data
 */
export function setLatestActivities(d) { latestActivities = d; }
/**
 * @param {Array<Object>} d - Latest events data
 */
export function setLatestEvents(d) { latestEvents = d; }

/* ── Persistence ── */
let _saveTimer = null;
/**
 * Load persisted state from localStorage.
 */
export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) Object.assign(state, JSON.parse(raw));
  } catch(e) {}
}

let _captureSnapshot = null;
/**
 * Register a snapshot capture function for undo/redo.
 * @param {Function} fn - Snapshot capture function
 */
export function setCaptureSnapshot(fn) { _captureSnapshot = fn; }

/**
 * Persist current state to localStorage with debounce.
 */
export function saveState() {
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = setTimeout(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (_captureSnapshot) _captureSnapshot();
  }, 150);
}

/* ── DOM helpers ── */
/**
 * Query a single DOM element.
 * @param {string} sel - CSS selector
 * @returns {Element|null}
 */
export const $ = (sel) => document.querySelector(sel);
/**
 * Query all matching DOM elements.
 * @param {string} sel - CSS selector
 * @returns {Element[]}
 */
export const $all = (sel) => Array.from(document.querySelectorAll(sel));

/**
 * Create a DOM element from an HTML string.
 * @param {string} html - HTML string
 * @returns {Element}
 */
export function el(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

/**
 * Escape HTML entities in a string.
 * @param {*} str - Input value
 * @returns {string} - Escaped HTML string
 */
export function escapeHtml(str) {
  if (str == null) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export function money(n, currency = "USD") {
  if (n === null || n === undefined || isNaN(n)) return "\u2014";
  let val = n;
  if (currency !== "USD" && state.currencyRate) val = n * state.currencyRate;
  const symbols = { USD: "$", INR: "\u20b9", EUR: "\u20ac", SGD: "S$", GBP: "\u00a3", JPY: "\u00a5", AUD: "A$", CAD: "C$", CHF: "CHF ", THB: "\u0e3f", AED: "د.إ", IDR: "Rp", CNY: "\u00a5", KRW: "\u20a9", MXN: "MX$", NZD: "NZ$", SEK: "kr", ZAR: "R" };
  return (symbols[currency] || currency + " ") + Number(val).toLocaleString(undefined, { maximumFractionDigits: 0 });
}

export function daysBetween(start, end) {
  const out = [];
  if (!start) return out;
  const s = new Date(start + "T00:00:00");
  const e = end ? new Date(end + "T00:00:00") : s;
  for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

export function addDays(dateStr, n) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

/* ── Toast ── */
export function showToast(message, type = "success") {
  const container = $("#toastContainer");
  if (!container) return;
  const toast = el(`<div class="toast ${type}">${message}</div>`);
  container.appendChild(toast);
  setTimeout(() => toast.classList.add("show"), 10);
  setTimeout(() => { toast.classList.remove("show"); setTimeout(() => toast.remove(), 300); }, 4000);
}

/* ── API ── */
export async function api(path, params = {}, method = "GET", body = null) {
  const url = new URL(path, window.location.origin);
  if (method === "GET") {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, v);
    });
  }
  const options = { method };
  if (body) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(body);
  }
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || `Request failed (${res.status})`);
  return data;
}

/* ── Skeleton loader ── */
export function showSkeleton(containerId, count = 3) {
  const board = document.getElementById(containerId);
  if (!board) return;
  board.innerHTML = "";
  for (let i = 0; i < count; i++) {
    board.appendChild(el(`<div class="skeleton" style="height:80px;padding:16px;display:flex;flex-direction:column;gap:10px;">
      <div class="skeleton-line" style="width:60%;height:14px;"></div>
      <div class="skeleton-line" style="width:40%;height:12px;"></div>
      <div class="skeleton-line" style="width:25%;height:10px;"></div>
    </div>`));
  }
}

export function setBoard(id, node) {
  const board = document.getElementById(id);
  if (board) { board.innerHTML = ""; board.appendChild(node); }
}

export function emptyRow(msg) { return el(`<div class="empty-state"><p>${msg}</p></div>`); }
export function errorRow(msg) { return el(`<div class="error-banner">${msg}</div>`); }

/* ── Hamburger / Drawer ── */
export function initDrawer() {
  const hamburger = $("#hamburgerBtn");
  const drawer = $("#navDrawer");
  const backdrop = $("#drawerBackdrop");
  const closeBtn = $("#drawerClose");
  const panel = $("#drawerPanel");

  if (!hamburger || !drawer) return;

  const getFocusable = () => panel ? panel.querySelectorAll('a, button, input, [tabindex]:not([tabindex="-1"])') : [];

  const trapFocus = (e) => {
    if (e.key !== 'Tab' || !drawer.classList.contains('active')) return;
    const focusable = getFocusable();
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  const open = () => {
    drawer.classList.add("active");
    hamburger.classList.add("open");
    hamburger.setAttribute("aria-expanded", "true");
    hamburger.setAttribute("aria-label", "Close navigation menu");
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", trapFocus);
    closeBtn?.focus();
  };

  const close = () => {
    drawer.classList.remove("active");
    hamburger.classList.remove("open");
    hamburger.setAttribute("aria-expanded", "false");
    hamburger.setAttribute("aria-label", "Open navigation menu");
    document.body.style.overflow = "";
    document.removeEventListener("keydown", trapFocus);
    hamburger.focus();
  };

  hamburger.addEventListener("click", () => {
    if (drawer.classList.contains("active")) close();
    else open();
  });

  backdrop?.addEventListener("click", close);
  closeBtn?.addEventListener("click", close);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && drawer.classList.contains("active")) close();
  });

  // Close drawer on nav
  drawer.querySelectorAll(".nav-drawer-link").forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      close();
      navigateTo(link.dataset.route);
    });
  });

  // Close drawer when resizing to desktop
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (window.innerWidth > 768 && drawer.classList.contains("active")) close();
    }, 200);
  });
}

/* ── Bottom Nav (mobile) ── */
export function initBottomNav() {
  const bottomNav = $("#bottomNav");
  const moreBtn = $("#bottomNavMore");
  if (!bottomNav || !moreBtn) return;

  // Create more drawer
  const backdrop = document.createElement("div");
  backdrop.className = "bottom-more-backdrop";
  backdrop.id = "bottomMoreBackdrop";
  document.body.appendChild(backdrop);

  const drawer = document.createElement("div");
  drawer.className = "bottom-more-drawer";
  drawer.id = "bottomMoreDrawer";
  drawer.innerHTML = `
    <div class="drawer-handle"></div>
    <div class="bottom-more-grid">
      <a class="bottom-more-item" data-route="/stays" href="/stays"><span class="icon">🏨</span><span>Stays</span></a>
      <a class="bottom-more-item" data-route="/explore" href="/explore"><span class="icon">🗺️</span><span>Explore</span></a>
      <a class="bottom-more-item" data-route="/events" href="/events"><span class="icon">🎉</span><span>Events</span></a>
      <a class="bottom-more-item" data-route="/more" href="/more"><span class="icon">🧰</span><span>More Tools</span></a>
      <a class="bottom-more-item" data-route="/trips" href="/trips"><span class="icon">📁</span><span>My Trips</span></a>
      <a class="bottom-more-item" data-route="/stats" href="/stats"><span class="icon">📊</span><span>Stats</span></a>
      <a class="bottom-more-item" data-route="/packing" href="/packing"><span class="icon">🧳</span><span>Packing</span></a>
      <a class="bottom-more-item" data-route="/currency" href="/currency"><span class="icon">💱</span><span>Currency</span></a>
    </div>
  `;
  document.body.appendChild(drawer);

  const openMore = () => {
    drawer.classList.add("active");
    backdrop.classList.add("active");
    document.body.style.overflow = "hidden";
  };

  const closeMore = () => {
    drawer.classList.remove("active");
    backdrop.classList.remove("active");
    document.body.style.overflow = "";
  };

  moreBtn.addEventListener("click", (e) => {
    e.preventDefault();
    if (drawer.classList.contains("active")) closeMore();
    else openMore();
  });

  backdrop.addEventListener("click", closeMore);

  // Nav item clicks
  bottomNav.querySelectorAll(".bottom-nav-item:not(.bottom-nav-more)").forEach(item => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      navigateTo(item.dataset.route);
    });
  });

  // More drawer item clicks
  drawer.querySelectorAll(".bottom-more-item").forEach(item => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      closeMore();
      navigateTo(item.dataset.route);
    });
  });

  // Close on resize to desktop
  let resizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (window.innerWidth > 768) closeMore();
    }, 200);
  });
}

/* ── Theme ── */
export function initTheme() {
  const btn = $("#themeToggle");
  if (!btn) return;
  if (state.theme === "light") {
    document.body.classList.add("light-theme");
  } else {
    document.body.classList.add("dark-theme");
  }
  btn.addEventListener("click", () => {
    const isLight = document.body.classList.toggle("light-theme");
    document.body.classList.toggle("dark-theme", !isLight);
    state.theme = isLight ? "light" : "dark";
    saveState();
  });
}

/* ── Health check ── */
export async function checkHealth() {
  const dot = $("#apiStatusDot");
  if (!dot) return;
  try {
    const data = await api("/api/health");
    dot.className = data.serpapi_key_configured ? "status-dot ok" : "status-dot bad";
  } catch { dot.className = "status-dot bad"; }
}

/* ── Router ── */
const routes = {
  "/": () => import("./pages/home.js"),
  "/flights": () => import("./pages/flights.js"),
  "/stays": () => import("./pages/stays.js"),
  "/explore": () => import("./pages/explore.js"),
  "/events": () => import("./pages/events.js"),
  "/itinerary": () => import("./pages/itinerary.js"),
  "/budget": () => import("./pages/budget.js"),
  "/more": () => import("./pages/more.js"),
  "/trips": () => import("./pages/trips.js"),
  "/stats": () => import("./pages/stats.js"),
  "/packing": () => import("./pages/smart-packing.js"),
  "/emergency": () => import("./pages/emergency.js"),
  "/timezone": () => import("./pages/timezone.js"),
  "/places": () => import("./pages/saved-places.js"),
  "/documents": () => import("./pages/documents.js"),
  "/calendar": () => import("./pages/calendar-export.js"),
  "/trip-map": () => import("./pages/trip-map.js"),
  "/photos": () => import("./pages/photo-journal.js"),
  "/print": () => import("./pages/print-itinerary.js"),
  "/currency": () => import("./pages/currency.js"),
  "/checkin": () => import("./pages/checkin.js"),
  "/loyalty": () => import("./pages/loyalty.js"),
  "/compare": () => import("./pages/compare.js"),
  "/weather-history": () => import("./pages/weather-history.js"),
  "/crowds": () => import("./pages/crowds.js"),
  "/travel-freq": () => import("./pages/travel-freq.js"),
};

let currentCleanup = null;

/* ── Cached nav DOM refs (queried once, toggled in-place) ── */
let _navLinks = null;
let _drawerLinks = null;
let _bottomNavItems = null;

function cacheNavRefs() {
  _navLinks = $all(".nav-link");
  _drawerLinks = $all(".nav-drawer-link");
  _bottomNavItems = $all(".bottom-nav-item[data-route]");
}

export async function navigateTo(path) {
  if (currentCleanup) { currentCleanup(); currentCleanup = null; }

  history.pushState({}, "", path);
  renderNav(path);

  const content = $("#pageContent");
  content.className = "page-shell page-enter";

  const loader = routes[path] || routes["/"];
  try {
    const mod = await loader();
    content.innerHTML = "";
    if (mod.init) {
      const cleanup = await mod.init(content);
      if (typeof cleanup === "function") currentCleanup = cleanup;
    }
  } catch(e) {
    console.error("Route load failed:", e);
    content.innerHTML = `<div class="empty-state"><div class="icon">⚠️</div><p>Failed to load page.</p></div>`;
  }
}

function renderNav(path) {
  if (!_navLinks) cacheNavRefs();
  _navLinks?.forEach(link => {
    link.classList.toggle("active", link.dataset.route === path);
  });
  _drawerLinks?.forEach(link => {
    link.classList.toggle("active", link.dataset.route === path);
  });
  _bottomNavItems?.forEach(link => {
    link.classList.toggle("active", link.dataset.route === path);
  });
}

/* ── Weather widget ── */
export async function fetchWeather() {
  const dest = state.trip.destName;
  const widget = document.getElementById("weatherWidget");
  if (!dest || !widget) { if (widget) widget.classList.add("hidden"); return; }
  try {
    const w = await api("/api/weather", { q: dest });
    widget.innerHTML = `${w.weather} | <span class="temp">${w.temp}${w.unit}</span>`;
    widget.classList.remove("hidden");
  } catch { widget.classList.add("hidden"); }
}

/* ── Countdown widget ── */
let countdownInterval = null;
export function updateCountdown() {
  const widget = document.getElementById("countdownWidget");
  if (!state.trip.departDate || !widget) { if (widget) widget.classList.add("hidden"); return; }
  if (countdownInterval) clearInterval(countdownInterval);
  const target = new Date(state.trip.departDate + "T00:00:00").getTime();
  const tick = () => {
    const diff = target - Date.now();
    if (diff <= 0) { widget.classList.add("hidden"); clearInterval(countdownInterval); return; }
    const d = Math.floor(diff / 864e5);
    const h = Math.floor((diff % 864e5) / 36e5);
    widget.innerHTML = `Starts in: <span class="countdown"><strong>${d}d ${h}h</strong></span>`;
    widget.classList.remove("hidden");
  };
  tick();
  countdownInterval = setInterval(tick, 60000);
}

/* ── Global error handler ── */
function initGlobalErrorHandlers() {
  window.onerror = function (message, source, lineno, colno, error) {
    console.error("[GlobalError]", message, `at ${source}:${lineno}:${colno}`, error);
    showToast("Something went wrong. Refresh if the issue persists.", "error");
    return false;
  };

  window.addEventListener("unhandledrejection", function (e) {
    console.error("[UnhandledRejection]", e.reason);
    showToast("An async operation failed. Check your connection.", "error");
  });
}

/* ── Init ── */
export async function initApp() {
  initGlobalErrorHandlers();
  loadState();
  initTheme();
  initDrawer();
  initBottomNav();
  checkHealth();
  fetchWeather();
  updateCountdown();

  // Initialize AI Chat Assistant (globally available)
  try {
    const chatModule = await import("./chat.js");
    chatModule.initChat(document.body);
  } catch (e) {
    console.warn("Chat module failed to load:", e);
  }

  $all(".nav-link").forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      navigateTo(link.dataset.route);
    });
  });

  // Brand link
  const brand = $(".navbar-brand");
  if (brand) {
    brand.addEventListener("click", (e) => {
      e.preventDefault();
      navigateTo("/");
    });
  }

  // Initialize polish features (command palette, undo/redo, i18n, accessibility, templates)
  try {
    const polishModule = await import("./polish.js");
    polishModule.initPolish();
    setCaptureSnapshot(polishModule.captureSnapshot);
  } catch (e) {
    console.warn("Polish module failed to load:", e);
  }

  // Initialize currency converter widget in header
  try {
    const featuresModule = await import("./features.js");
    if (featuresModule.initCurrencyConverter) {
      featuresModule.initCurrencyConverter();
    }
  } catch (e) {
    console.warn("Currency widget failed to load:", e);
  }

  navigateTo(location.pathname || "/");
}

window.addEventListener("popstate", () => {
  navigateTo(location.pathname);
});
