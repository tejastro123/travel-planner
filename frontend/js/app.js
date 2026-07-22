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

import { loadAuth, isLoggedIn, currentUser, logout } from "./auth.js";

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
  baseFlightPrice: null,
  profile: {
    name: "", email: "", phone: "", dob: "", gender: "",
    travelers: [],
    addresses: [],
    loyalty: []
  },
  settings: {
    currency: "USD", distanceUnit: "km", tempUnit: "C", timezone: "", language: "en",
    defaultVibe: "relaxed", homeAirport: "",
    notifications: { email: { bookings: true, priceAlerts: true, tips: false, newsletter: false }, push: { priceDrops: true, gateChanges: false, delays: true, checkin: true }, sms: { urgent: true } },
    theme: "dark", highContrast: false, fontSize: "medium", compactMode: false
  }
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
  loadProfileSettings();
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
async function _syncTripsApi() {
  try {
    const token = localStorage.getItem("getready-auth-token");
    if (!token || !state.savedTrips?.length) return;
    for (const trip of state.savedTrips) {
      await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
        body: JSON.stringify({ id: trip.id, name: trip.name, trip_data: trip }),
      });
    }
  } catch(e) { console.warn("Trip sync failed:", e); }
}

export function saveState() {
  if (_saveTimer) clearTimeout(_saveTimer);
  _saveTimer = setTimeout(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    if (_captureSnapshot) _captureSnapshot();
    localStorage.setItem("getready-profile", JSON.stringify(state.profile));
    localStorage.setItem("getready-settings", JSON.stringify(state.settings));
    _syncTripsApi();
  }, 150);
}

export async function loadTripsFromApi() {
  const token = localStorage.getItem("getready-auth-token");
  if (!token) return;
  try {
    const r = await fetch("/api/trips", { headers: { "Authorization": `Bearer ${token}` } });
    if (!r.ok) return;
    const trips = await r.json();
    if (trips.length) {
      state.savedTrips = trips.map(t => t.trip_data);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch(e) { console.warn("Load trips failed:", e); }
}

function loadProfileSettings() {
  try {
    const p = localStorage.getItem("getready-profile");
    if (p) Object.assign(state.profile, JSON.parse(p));
    const s = localStorage.getItem("getready-settings");
    if (s) Object.assign(state.settings, JSON.parse(s));
  } catch(e) {}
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
 * Generate a UUID v4 string with a crypto.randomUUID() polyfill.
 * @returns {string} - UUID v4 string
 */
export function uid() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === "x" ? r : (r & 0x3 | 0x8)).toString(16);
  });
}
// Replace crypto.randomUUID() with uid() across page modules for browser compatibility.

export const sleep = (ms) => new Promise(r => setTimeout(r, ms));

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

/**
 * Format a number as currency with symbol.
 * @param {number} n - Amount
 * @param {string} [currency="USD"] - Currency code
 * @returns {string} - Formatted currency string
 */
export function money(n, currency = "USD") {
  if (n === null || n === undefined || isNaN(n)) return "\u2014";
  let val = n;
  if (currency !== "USD" && state.currencyRate) val = n * state.currencyRate;
  const symbols = { USD: "$", INR: "\u20b9", EUR: "\u20ac", SGD: "S$", GBP: "\u00a3", JPY: "\u00a5", AUD: "A$", CAD: "C$", CHF: "CHF ", THB: "\u0e3f", AED: "د.إ", IDR: "Rp", CNY: "\u00a5", KRW: "\u20a9", MXN: "MX$", NZD: "NZ$", SEK: "kr", ZAR: "R" };
  return (symbols[currency] || currency + " ") + Number(val).toLocaleString(undefined, { maximumFractionDigits: 0 });
}

/**
 * Generate an array of date strings between start and end (inclusive).
 * @param {string} start - Start date (YYYY-MM-DD)
 * @param {string} [end] - End date (YYYY-MM-DD)
 * @returns {string[]} - Array of date strings
 */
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

/**
 * Add days to a date string.
 * @param {string} dateStr - Base date (YYYY-MM-DD)
 * @param {number} n - Number of days to add
 * @returns {string} - New date string (YYYY-MM-DD)
 */
export function addDays(dateStr, n) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

/* ── Toast ── */
/**
 * Show a toast notification.
 * @param {string} message - Toast message
 * @param {string} [type="success"] - Toast type (success|error|info)
 */
export function showToast(message, type = "success") {
  const container = $("#toastContainer");
  if (!container) return;
  const toast = el(`<div class="toast ${type}">${message}</div>`);
  container.appendChild(toast);
  setTimeout(() => toast.classList.add("show"), 10);
  setTimeout(() => { toast.classList.remove("show"); setTimeout(() => toast.remove(), 300); }, 4000);
}

/* ── API ── */
/**
 * Make an API request.
 * @param {string} path - API endpoint path
 * @param {Object} [params={}] - Query parameters
 * @param {string} [method="GET"] - HTTP method
 * @param {*} [body=null] - Request body payload
 * @returns {Promise<*>} - Response data
 */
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
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, options);
      const data = await res.json().catch(() => ({}));
      if (res.ok) return data;
      if (res.status < 500) throw new Error(data.detail || `Request failed (${res.status})`);
      lastErr = new Error(data.detail || `Request failed (${res.status})`);
    } catch (err) {
      if (err.name === "AbortError") throw err;
      lastErr = err;
    }
    if (attempt < 2) {
      await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt)));
    }
  }
  throw lastErr;
}

/* ── Skeleton loader ── */
/**
 * Show skeleton loading placeholders in a container.
 * @param {string} containerId - Container element ID
 * @param {number} [count=3] - Number of skeleton items
 */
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

/**
 * Replace the content of a container element with a single node.
 * @param {string} id - Container element ID
 * @param {Element} node - DOM node to insert
 */
export function setBoard(id, node) {
  const board = document.getElementById(id);
  if (board) { board.innerHTML = ""; board.appendChild(node); }
}

/**
 * Create an empty state row element.
 * @param {string} msg - Message to display
 * @returns {Element}
 */
export function emptyRow(msg) { return el(`<div class="empty-state"><p>${msg}</p></div>`); }
/**
 * Create an error banner element.
 * @param {string} msg - Error message
 * @returns {Element}
 */
export function errorRow(msg) { return el(`<div class="error-banner">${msg}</div>`); }

/* ── Hamburger / Drawer ── */
/**
 * Initialize the hamburger navigation drawer with focus trapping.
 */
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
/**
 * Initialize the bottom navigation bar for mobile with more drawer.
 */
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
      <a class="bottom-more-item" data-route="/home/stays" href="/home/stays"><span class="icon">🏨</span><span>Stays</span></a>
      <a class="bottom-more-item" data-route="/home/explore" href="/home/explore"><span class="icon">🗺️</span><span>Explore</span></a>
      <a class="bottom-more-item" data-route="/home/events" href="/home/events"><span class="icon">🎉</span><span>Events</span></a>
      <a class="bottom-more-item" data-route="/home/more" href="/home/more"><span class="icon">🧰</span><span>More Tools</span></a>
      <a class="bottom-more-item" data-route="/home/trips" href="/home/trips"><span class="icon">📁</span><span>My Trips</span></a>
      <a class="bottom-more-item" data-route="/home/stats" href="/home/stats"><span class="icon">📊</span><span>Stats</span></a>
      <a class="bottom-more-item" data-route="/home/packing" href="/home/packing"><span class="icon">🧳</span><span>Packing</span></a>
      <a class="bottom-more-item" data-route="/home/currency" href="/home/currency"><span class="icon">💱</span><span>Currency</span></a>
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

/* ── User Menu ── */
function initUserMenu() {
  const userMenu = document.getElementById("userMenu");
  const authBtns = document.getElementById("authButtons");
  const userBtn = document.getElementById("userMenuBtn");
  const dropdown = document.getElementById("userDropdown");
  const nameEl = document.getElementById("dropdownUserInfo")?.querySelector(".dropdown-name");
  const emailEl = document.getElementById("dropdownUserInfo")?.querySelector(".dropdown-email");

  if (isLoggedIn()) {
    if (userMenu) userMenu.style.display = "block";
    if (authBtns) authBtns.style.display = "none";
    if (nameEl) nameEl.textContent = currentUser?.name || "User";
    if (emailEl) emailEl.textContent = currentUser?.email || "";
  } else {
    if (userMenu) userMenu.style.display = "none";
    if (authBtns) authBtns.style.display = "flex";
  }

  userBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    dropdown?.classList.toggle("active");
  });
  document.addEventListener("click", () => dropdown?.classList.remove("active"));

  document.getElementById("logoutBtn")?.addEventListener("click", logout);
}

/* ── Theme ── */
/**
 * Initialize the theme toggle button and apply saved theme preference.
 */
export function initTheme() {
  const btn = $("#themeToggle");
  if (!btn) return;
  const applyTheme = (theme) => {
    const isLight = theme === "light";
    document.body.classList.toggle("light-theme", isLight);
    document.body.classList.toggle("dark-theme", !isLight);
    document.documentElement.classList.toggle("light-theme", isLight);
    document.documentElement.classList.toggle("dark-theme", !isLight);
    const hc = state.settings?.highContrast;
    document.body.classList.toggle("high-contrast", !!hc);
    document.documentElement.classList.toggle("high-contrast", !!hc);
  };
  applyTheme(state.theme || "dark");
  btn.addEventListener("click", () => {
    const isLight = document.body.classList.contains("light-theme");
    state.theme = isLight ? "dark" : "light";
    applyTheme(state.theme);
    saveState();
  });
}

/* ── Health check ── */
/**
 * Check API health and update the status indicator dot.
 * @returns {Promise<void>}
 */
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
  "/home": () => import("./pages/home.js"),
  "/home/profile": () => import("./pages/profile.js"),
  "/home/settings": () => import("./pages/settings.js"),
  "/home/flights": () => import("./pages/flights.js"),
  "/home/stays": () => import("./pages/stays.js"),
  "/home/explore": () => import("./pages/explore.js"),
  "/home/events": () => import("./pages/events.js"),
  "/home/itinerary": () => import("./pages/itinerary.js"),
  "/home/budget": () => import("./pages/budget.js"),
  "/home/more": () => import("./pages/more.js"),
  "/home/trips": () => import("./pages/trips.js"),
  "/home/stats": () => import("./pages/stats.js"),
  "/home/packing": () => import("./pages/smart-packing.js"),
  "/home/emergency": () => import("./pages/emergency.js"),
  "/home/timezone": () => import("./pages/timezone.js"),
  "/home/places": () => import("./pages/saved-places.js"),
  "/home/documents": () => import("./pages/documents.js"),
  "/home/calendar": () => import("./pages/calendar-export.js"),
  "/home/trip-map": () => import("./pages/trip-map.js"),
  "/home/photos": () => import("./pages/photo-journal.js"),
  "/home/print": () => import("./pages/print-itinerary.js"),
  "/home/currency": () => import("./pages/currency.js"),
  "/home/checkin": () => import("./pages/checkin.js"),
  "/home/loyalty": () => import("./pages/loyalty.js"),
  "/home/compare": () => import("./pages/compare.js"),
  "/home/weather-history": () => import("./pages/weather-history.js"),
  "/home/crowds": () => import("./pages/crowds.js"),
  "/home/travel-freq": () => import("./pages/travel-freq.js"),
  "/login": () => import("./pages/login.js"),
  "/register": () => import("./pages/register.js"),
  "/forgot-password": () => import("./pages/forgot-password.js"),
  "/404": () => import("./pages/not-found.js"),
};

let currentCleanup = null;

/* ── Cached nav DOM refs (queried once, toggled in-place) ── */
let _navLinks = null;
let _drawerLinks = null;
let _bottomNavItems = null;

/**
 * Cache navigation DOM references for performance.
 */
function cacheNavRefs() {
  _navLinks = $all(".nav-link");
  _drawerLinks = $all(".nav-drawer-link");
  _bottomNavItems = $all(".bottom-nav-item[data-route]");
}

/**
 * Navigate to a route, loading the corresponding page module dynamically.
 * @param {string} path - Route path
 * @returns {Promise<void>}
 */
export async function navigateTo(path) {
  if (currentCleanup) { currentCleanup(); currentCleanup = null; }

  if (path.startsWith("/home") && !isLoggedIn()) {
    location.href = "/login";
    return;
  }

  history.pushState({}, "", path);
  renderNav(path);

  const content = $("#pageContent");
  content.className = "page-shell page-exit";
  content.innerHTML = `<div class="route-loading"><div class="route-spinner"></div></div>`;

  const loader = routes[path];
  if (!loader) {
    if (path === "/404") {
      await sleep(150);
      content.className = "page-shell page-enter";
      content.innerHTML = `
        <div class="empty-state" style="padding:120px 40px;">
          <div class="icon" style="font-size:64px;opacity:0.3;margin-bottom:24px;">🗺️</div>
          <h2 style="font-family:var(--font-display);font-size:32px;margin-bottom:8px;">Page Not Found</h2>
          <p style="font-family:var(--font-sans);font-size:15px;color:var(--text-muted);max-width:360px;margin:0 auto 32px;">This route doesn't exist. The map only shows places we know.</p>
          <button class="btn btn-primary" onclick="window.history.back()">← Go Back</button>
        </div>`;
      return;
    }
    navigateTo("/404");
    return;
  }
  try {
    const mod = await loader();
    await sleep(150);
    content.className = "page-shell page-enter";
    content.innerHTML = "";
    if (mod.init) {
      const cleanup = await mod.init(content);
      if (typeof cleanup === "function") currentCleanup = cleanup;
    }
    init3DTilt();
    initMagneticButtons();
  } catch(e) {
    console.error("Route load failed:", e);
    await sleep(150);
    content.className = "page-shell page-enter";
    content.innerHTML = `
      <div class="empty-state" style="padding:120px 40px;">
        <div class="icon" style="font-size:64px;opacity:0.3;margin-bottom:24px;">⚠️</div>
        <h2 style="font-family:var(--font-display);font-size:28px;margin-bottom:8px;">Something went wrong</h2>
        <p style="font-family:var(--font-sans);font-size:14px;color:var(--text-muted);max-width:360px;margin:0 auto 24px;">${e.message || 'Failed to load this page.'}</p>
        <button class="btn btn-primary" onclick="location.reload()">Try Again</button>
      </div>`;
  }
}

/**
 * Update the active state on all navigation link elements.
 * @param {string} path - Active route path
 */
function renderNav(path) {
  if (!_navLinks) cacheNavRefs();
  _navLinks?.forEach(link => {
    link.classList.toggle("active", link.dataset.route === path);
  });
  _drawerLinks?.forEach(link => {
    link.classList.toggle("active", link.dataset.route === path);
  });
  _bottomNavItems?.forEach(link => {
    const route = link.dataset.route;
    link.classList.toggle("active", route && path.startsWith(route));
  });
}

/* ── Weather widget ── */
/**
 * Fetch and display weather for the current destination.
 * @returns {Promise<void>}
 */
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
/**
 * Update the countdown widget showing time until trip departure.
 */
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
/**
 * Set up global handlers for uncaught errors and unhandled promise rejections.
 */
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
/**
 * Initialize the application: load state, set up UI components, register routes.
 * @returns {Promise<void>}
 */
export async function initApp() {
  initGlobalErrorHandlers();
  loadState();
  loadAuth();
  loadTripsFromApi();
  initTheme();
  initDrawer();
  initBottomNav();
  initUserMenu();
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
      navigateTo("/home");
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

  init3DTilt();
  initMagneticButtons();
  initKeyboardShortcuts();

  const initialPath = location.pathname;
  if (initialPath === "/" || initialPath === "/home") {
    navigateTo("/home");
  } else if (!routes[initialPath]) {
    navigateTo("/404");
  } else {
    navigateTo(initialPath);
  }
}

window.addEventListener("popstate", () => {
  navigateTo(location.pathname);
});

/* ═══════════════════════════════════════════════════════════════════
   3D TILT UTILITY — Adds perspective tilt on hover
   ═══════════════════════════════════════════════════════════════════ */
export function init3DTilt(selector = ".groovy-card-3d") {
  const cards = document.querySelectorAll(selector);
  cards.forEach(card => {
    const glow = card.querySelector(".groovy-card-glow") || (() => {
      const g = document.createElement("div");
      g.className = "groovy-card-glow";
      card.appendChild(g);
      return g;
    })();

    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      const rotX = (y - 0.5) * -8;
      const rotY = (x - 0.5) * 8;
      card.style.transform = `perspective(1000px) rotateX(${rotX}deg) rotateY(${rotY}deg) translateZ(20px) scale(1.02)`;
      if (glow) {
        glow.style.background = `radial-gradient(circle at ${x * 100}% ${y * 100}%, rgba(212,165,116,0.1), transparent 60%)`;
        glow.style.opacity = "1";
      }
    });

    card.addEventListener("mouseleave", () => {
      card.style.transform = "";
      if (glow) {
        glow.style.opacity = "0";
      }
    });
  });
}

/* ═══════════════════════════════════════════════════════════════════
   MAGNETIC BUTTON UTILITY — Button follows cursor when near
   ═══════════════════════════════════════════════════════════════════ */
export function initMagneticButtons(selector = ".btn-magnetic") {
  document.querySelectorAll(selector).forEach(btn => {
    btn.addEventListener("mousemove", (e) => {
      const rect = btn.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;
      btn.style.transform = `translate(${x * 0.15}px, ${y * 0.15}px)`;
    });

    btn.addEventListener("mouseleave", () => {
      btn.style.transform = "";
    });
  });
}

/* ═══════════════════════════════════════════════════════════════════
   CURSOR TRAIL UTILITY — Subtle dot following mouse
   ═══════════════════════════════════════════════════════════════════ */
export function initCursorTrail(container = document.body, count = 4) {
  const existing = container.querySelectorAll(".cursor-trail-dot");
  if (existing.length > 0) return;

  const dots = [];
  for (let i = 0; i < count; i++) {
    const dot = document.createElement("div");
    dot.className = "cursor-trail-dot";
    if (i > 0) dot.style.transitionDelay = `${i * 30}ms`;
    dot.style.opacity = `${0.15 - i * 0.03}`;
    container.appendChild(dot);
    dots.push(dot);
  }

  let mouseX = -100, mouseY = -100;
  let trail = Array(count).fill({ x: -100, y: -100 });

  document.addEventListener("mousemove", (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
  });

  function updateTrail() {
    trail[0] = { x: mouseX, y: mouseY };
    for (let i = 1; i < count; i++) {
      trail[i] = {
        x: trail[i - 1].x + (trail[i].x - trail[i - 1].x) * 0.5,
        y: trail[i - 1].y + (trail[i].y - trail[i - 1].y) * 0.5,
      };
    }
    for (let i = 0; i < count; i++) {
      dots[i].style.transform = `translate(${trail[i].x}px, ${trail[i].y}px)`;
    }
    requestAnimationFrame(updateTrail);
  }
  updateTrail();
}

export function initKeyboardShortcuts() {
  document.addEventListener("keydown", (e) => {
    if (e.key === "?" && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.isContentEditable) return;
      e.preventDefault();
      showShortcutsHelp();
    }
  });
}

let _shortcutsOverlay = null;

function showShortcutsHelp() {
  if (_shortcutsOverlay) { _shortcutsOverlay.remove(); _shortcutsOverlay = null; return; }
  const el = document.createElement("div");
  el.className = "shortcuts-overlay";
  el.innerHTML = `
    <div class="shortcuts-modal">
      <div class="shortcuts-header">
        <h2>Keyboard Shortcuts</h2>
        <button class="shortcuts-close" id="shortcutsClose">&times;</button>
      </div>
      <div class="shortcuts-body">
        <div class="shortcuts-group">
          <div class="shortcuts-title">Navigation</div>
          <div class="shortcuts-row"><kbd>⌘K</kbd><span>Command palette</span></div>
          <div class="shortcuts-row"><kbd>?</kbd><span>Toggle this help</span></div>
          <div class="shortcuts-row"><kbd>Esc</kbd><span>Close modals / palettes</span></div>
        </div>
        <div class="shortcuts-group">
          <div class="shortcuts-title">Undo / Redo</div>
          <div class="shortcuts-row"><kbd>⌘Z</kbd><span>Undo</span></div>
          <div class="shortcuts-row"><kbd>⌘⇧Z</kbd><span>Redo</span></div>
        </div>
        <div class="shortcuts-group">
          <div class="shortcuts-title">Tips</div>
          <p style="font-size:13px;color:var(--text-muted);line-height:1.5;">On Windows / Linux use <kbd>Ctrl</kbd> instead of <kbd>⌘</kbd>.</p>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(el);
  _shortcutsOverlay = el;
  el.addEventListener("click", (e) => { if (e.target === el) { el.remove(); _shortcutsOverlay = null; } });
  el.querySelector("#shortcutsClose").addEventListener("click", () => { el.remove(); _shortcutsOverlay = null; });
}
