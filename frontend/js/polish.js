import { state, saveState, $, $all, el, api, showToast, navigateTo } from "./app.js";

/* ═══════════════════════════════════════════════════════════════════
   COMMAND PALETTE — ⌘K / Ctrl+K fuzzy search
   ═══════════════════════════════════════════════════════════════════ */

const paletteRoutes = [
  { path: "/", label: "Home — Trip Setup", icon: "🏠" },
  { path: "/flights", label: "Search Flights", icon: "✈️" },
  { path: "/stays", label: "Find Hotels & Stays", icon: "🏨" },
  { path: "/explore", label: "Explore Attractions", icon: "🗺️" },
  { path: "/events", label: "Find Events", icon: "🎭" },
  { path: "/itinerary", label: "View Itinerary", icon: "📋" },
  { path: "/budget", label: "Budget Planner", icon: "💰" },
  { path: "/more", label: "More Tools", icon: "🧰" },
  { path: "/trips", label: "My Trips Manager", icon: "🗂️" },
  { path: "/stats", label: "Travel Stats Dashboard", icon: "📊" },
  { path: "/packing", label: "Smart Packing List", icon: "🧳" },
  { path: "/emergency", label: "Emergency Quick Access", icon: "🚨" },
  { path: "/timezone", label: "Timezone Clock", icon: "🕐" },
  { path: "/places", label: "Saved Places / Wishlist", icon: "📍" },
  { path: "/documents", label: "Document Vault", icon: "📄" },
  { path: "/calendar", label: "Calendar Export", icon: "📅" },
  { path: "/trip-map", label: "Interactive Trip Map", icon: "🗺️" },
  { path: "/photos", label: "Photo Journal", icon: "📷" },
  { path: "/print", label: "Print Itinerary", icon: "🖨️" },
  { path: "/currency", label: "Currency Converter", icon: "💱" },
  { path: "/checkin", label: "Airline Check-in", icon: "🎫" },
  { path: "/loyalty", label: "Loyalty Points Tracker", icon: "⭐" },
  { path: "/compare", label: "Trip Comparison", icon: "⚖️" },
  { path: "/weather-history", label: "Weather History", icon: "🌤️" },
  { path: "/crowds", label: "Crowd Levels", icon: "👥" },
  { path: "/travel-freq", label: "Travel Frequency Stats", icon: "📈" },
];

const paletteActions = [
  { action: "toggleTheme", label: "Toggle Dark/Light Theme", icon: "🎨" },
  { action: "toggleChat", label: "Open AI Travel Assistant", icon: "🤖" },
  { action: "toggleHighContrast", label: "Toggle High Contrast", icon: "♿" },
  { action: "exportTrip", label: "Export Trip as JSON", icon: "💾" },
];

let paletteEl = null;

function buildPalette() {
  if (paletteEl) return;
  paletteEl = el(`
    <div class="modal-backdrop" id="cmdPalette" role="dialog" aria-label="Command palette" style="z-index:10001;">
      <div class="modal-content" style="max-width:520px;transform:none;">
        <div class="modal-body" style="padding:0;">
          <div style="display:flex;align-items:center;border-bottom:1.5px solid var(--border);padding:var(--sp-4);gap:var(--sp-3);">
            <span style="color:var(--text-muted);font-size:14px;">🔍</span>
            <input class="input" id="paletteInput" placeholder="Type to search pages, tools, and actions..." style="border:none;background:transparent;padding:0;font-size:15px;" autocomplete="off" spellcheck="false" />
            <kbd style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);border:1px solid var(--border);border-radius:4px;padding:2px 6px;white-space:nowrap;">ESC</kbd>
          </div>
          <div id="paletteResults" style="max-height:320px;overflow-y:auto;padding:var(--sp-2);"></div>
        </div>
      </div>
    </div>
  `);
  document.body.appendChild(paletteEl);

  const input = paletteEl.querySelector("#paletteInput");
  const results = paletteEl.querySelector("#paletteResults");

  input.addEventListener("input", () => renderPaletteResults(input.value, results));
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const first = results.querySelector(".palette-item[data-path], .palette-item[data-action]");
      if (first) executePaletteItem(first);
    }
    if (e.key === "ArrowDown") { e.preventDefault(); focusNextPaletteItem(1); }
    if (e.key === "ArrowUp") { e.preventDefault(); focusNextPaletteItem(-1); }
  });

  paletteEl.addEventListener("click", (e) => {
    if (e.target === paletteEl) closePalette();
  });

  paletteEl.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closePalette();
  });
}

function renderPaletteResults(query, container) {
  const q = query.toLowerCase().trim();
  const all = [...paletteRoutes.map(r => ({ ...r, type: "route" })), ...paletteActions.map(a => ({ ...a, type: "action" }))];

  let filtered = all;
  if (q) {
    const tokens = q.split(/\s+/);
    filtered = all.filter(item => {
      const haystack = item.label.toLowerCase();
      return tokens.every(t => haystack.includes(t));
    });
  }

  if (!filtered.length) {
    container.innerHTML = `<div style="padding:var(--sp-6);text-align:center;color:var(--text-muted);font-size:13px;">No results for "${query}"</div>`;
    return;
  }

  container.innerHTML = filtered.map((item, i) => {
    const attr = item.type === "route" ? `data-path="${item.path}"` : `data-action="${item.action}"`;
    return `<div class="palette-item" ${attr} tabindex="-1" data-index="${i}" style="display:flex;align-items:center;gap:var(--sp-3);padding:var(--sp-2) var(--sp-3);border-radius:var(--radius-sm);cursor:pointer;">
      <span style="font-size:16px;width:24px;text-align:center;">${item.icon}</span>
      <span style="flex:1;font-size:14px;color:var(--text-primary);">${highlightMatch(item.label, q)}</span>
      ${item.type === "route" ? `<span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);">${item.path}</span>` : ""}
    </div>`;
  }).join("");

  container.querySelectorAll(".palette-item").forEach(el => {
    el.addEventListener("click", () => executePaletteItem(el));
    el.addEventListener("mouseenter", () => {
      container.querySelectorAll(".palette-item").forEach(e => e.style.background = "");
      el.style.background = "var(--bg-elevated)";
    });
  });
}

function highlightMatch(text, query) {
  if (!query) return text;
  const idx = text.toLowerCase().indexOf(query);
  if (idx === -1) return text;
  return text.slice(0, idx) + `<strong style="color:var(--burnt-sienna-light);">${text.slice(idx, idx + query.length)}</strong>` + text.slice(idx + query.length);
}

function focusNextPaletteItem(dir) {
  const items = $all("#paletteResults .palette-item");
  const current = document.activeElement;
  const idx = items.indexOf(current);
  const next = Math.max(0, Math.min(items.length - 1, idx + dir));
  items[next]?.focus();
}

function executePaletteItem(item) {
  closePalette();
  const path = item.dataset.path;
  if (path) { navigateTo(path); return; }
  const action = item.dataset.action;
  if (action === "toggleTheme") { $("#themeToggle")?.click(); showToast("Theme toggled"); }
  if (action === "toggleChat") {
    const fab = $(".chat-fab");
    if (fab) { fab.click(); } else { showToast("Chat not available", "error"); }
  }
  if (action === "toggleHighContrast") { toggleHighContrast(); }
  if (action === "exportTrip") { exportTripJSON(); }
}

function closePalette() {
  if (paletteEl) {
    paletteEl.classList.remove("active");
    setTimeout(() => { if (paletteEl) paletteEl.style.display = "none"; }, 250);
  }
}

function openPalette() {
  buildPalette();
  paletteEl.style.display = "flex";
  requestAnimationFrame(() => {
    paletteEl.classList.add("active");
    const input = paletteEl.querySelector("#paletteInput");
    input.value = "";
    input.focus();
    renderPaletteResults("", paletteEl.querySelector("#paletteResults"));
  });
}

/**
 * Register the keyboard shortcut (⌘K/Ctrl+K) to open the command palette.
 */
export function registerCommandPalette() {
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "k") {
      e.preventDefault();
      if (paletteEl && paletteEl.classList.contains("active")) {
        closePalette();
      } else {
        openPalette();
      }
    }
    if (e.key === "Escape") closePalette();
  });
}

/* ═══════════════════════════════════════════════════════════════════
   UNDO / REDO — Itinerary history stack
   ═══════════════════════════════════════════════════════════════════ */

const MAX_HISTORY = 50;
let undoStack = [];
let redoStack = [];
let undoEnabled = true;

/**
 * Capture a snapshot of the current itinerary for undo/redo.
 */
export function captureSnapshot() {
  if (!undoEnabled) return;
  const snapshot = JSON.stringify(state.itinerary);
  undoStack.push(snapshot);
  if (undoStack.length > MAX_HISTORY) undoStack.shift();
  redoStack = [];
  updateUndoUI();
}

/**
 * Undo the last itinerary change.
 * @returns {boolean} - Whether undo was performed
 */
export function undoItinerary() {
  if (!undoStack.length) { showToast("Nothing to undo", "info"); return; }
  const current = JSON.stringify(state.itinerary);
  redoStack.push(current);
  const prev = undoStack.pop();
  state.itinerary = JSON.parse(prev);
  saveState();
  showToast("Undone itinerary change");
  updateUndoUI();
  return true;
}

/**
 * Redo a previously undone itinerary change.
 * @returns {boolean} - Whether redo was performed
 */
export function redoItinerary() {
  if (!redoStack.length) { showToast("Nothing to redo", "info"); return; }
  const current = JSON.stringify(state.itinerary);
  undoStack.push(current);
  const next = redoStack.pop();
  state.itinerary = JSON.parse(next);
  saveState();
  showToast("Redone itinerary change");
  updateUndoUI();
  return true;
}

function updateUndoUI() {
  const undoBtn = $("#undoBtn");
  const redoBtn = $("#redoBtn");
  if (undoBtn) undoBtn.style.opacity = undoStack.length ? "1" : "0.3";
  if (redoBtn) redoBtn.style.opacity = redoStack.length ? "1" : "0.3";
}

/**
 * Register keyboard shortcuts for undo (Ctrl+Z) and redo (Ctrl+Shift+Z / Ctrl+Y).
 */
export function registerUndoRedo() {
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) {
      e.preventDefault();
      undoItinerary();
    }
    if ((e.metaKey || e.ctrlKey) && e.key === "z" && e.shiftKey) {
      e.preventDefault();
      redoItinerary();
    }
    if ((e.metaKey || e.ctrlKey) && e.key === "y") {
      e.preventDefault();
      redoItinerary();
    }
  });
}

/* ═══════════════════════════════════════════════════════════════════
   I18N — Multi-language framework (EN, FR, ES, HI, ID, JA)
   ═══════════════════════════════════════════════════════════════════ */

const locales = {
  en: {
    nav_home: "Home", nav_flights: "Flights", nav_stays: "Stays",
    nav_explore: "Explore", nav_events: "Events", nav_itinerary: "Itinerary",
    nav_budget: "Budget", nav_more: "More",
    search_flights: "Search Flights", search_dest: "Destination",
    depart: "Depart", return_label: "Return", travelers: "Travelers",
    vibe: "Vibe", budget_label: "Budget", currency: "Currency",
    add_to_itinerary: "Add to Itinerary", save_trip: "Save Trip",
    share: "Share", track_fares: "Track Fares",
    no_results: "No results found.", loading: "Loading...",
    error: "Something went wrong.", success: "Success!",
    ai_assistant: "AI Travel Assistant",
    type_message: "Type a message...",
    dark_mode: "Dark Mode", light_mode: "Light Mode",
    settings: "Settings", language: "Language",
  },
  fr: {
    nav_home: "Accueil", nav_flights: "Vols", nav_stays: "Hébergements",
    nav_explore: "Explorer", nav_events: "Événements", nav_itinerary: "Itinéraire",
    nav_budget: "Budget", nav_more: "Plus",
    search_flights: "Chercher des vols", search_dest: "Destination",
    depart: "Départ", return_label: "Retour", travelers: "Voyageurs",
    vibe: "Ambiance", budget_label: "Budget", currency: "Monnaie",
    add_to_itinerary: "Ajouter à l'itinéraire", save_trip: "Sauvegarder",
    share: "Partager", track_fares: "Suivre les prix",
    no_results: "Aucun résultat.", loading: "Chargement...",
    error: "Une erreur est survenue.", success: "Succès !",
    ai_assistant: "Assistant de Voyage IA",
    type_message: "Tapez un message...",
    dark_mode: "Mode Sombre", light_mode: "Mode Clair",
    settings: "Paramètres", language: "Langue",
  },
  es: {
    nav_home: "Inicio", nav_flights: "Vuelos", nav_stays: "Estadías",
    nav_explore: "Explorar", nav_events: "Eventos", nav_itinerary: "Itinerario",
    nav_budget: "Presupuesto", nav_more: "Más",
    search_flights: "Buscar vuelos", search_dest: "Destino",
    depart: "Salida", return_label: "Regreso", travelers: "Viajeros",
    vibe: "Ambiente", budget_label: "Presupuesto", currency: "Moneda",
    add_to_itinerary: "Añadir al itinerario", save_trip: "Guardar",
    share: "Compartir", track_fares: "Seguir precios",
    no_results: "Sin resultados.", loading: "Cargando...",
    error: "Algo salió mal.", success: "¡Éxito!",
    ai_assistant: "Asistente de Viaje IA",
    type_message: "Escribe un mensaje...",
    dark_mode: "Modo Oscuro", light_mode: "Modo Claro",
    settings: "Ajustes", language: "Idioma",
  },
  hi: {
    nav_home: "होम", nav_flights: "उड़ानें", nav_stays: "ठहरने की जगह",
    nav_explore: "खोजें", nav_events: "कार्यक्रम", nav_itinerary: "यात्रा कार्यक्रम",
    nav_budget: "बजट", nav_more: "और",
    search_flights: "उड़ानें खोजें", search_dest: "गंतव्य",
    depart: "प्रस्थान", return_label: "वापसी", travelers: "यात्री",
    vibe: "माहौल", budget_label: "बजट", currency: "मुद्रा",
    add_to_itinerary: "यात्रा कार्यक्रम में जोड़ें", save_trip: "सहेजें",
    share: "साझा करें", track_fares: "कीमतों पर नज़र रखें",
    no_results: "कोई परिणाम नहीं।", loading: "लोड हो रहा है...",
    error: "कुछ गलत हो गया।", success: "सफल!",
    ai_assistant: "AI यात्रा सहायक",
    type_message: "संदेश लिखें...",
    dark_mode: "डार्क मोड", light_mode: "लाइट मोड",
    settings: "सेटिंग्स", language: "भाषा",
  },
  id: {
    nav_home: "Beranda", nav_flights: "Penerbangan", nav_stays: "Penginapan",
    nav_explore: "Jelajahi", nav_events: "Acara", nav_itinerary: "Rencana Perjalanan",
    nav_budget: "Anggaran", nav_more: "Lainnya",
    search_flights: "Cari penerbangan", search_dest: "Tujuan",
    depart: "Berangkat", return_label: "Kembali", travelers: "Pelancong",
    vibe: "Suasana", budget_label: "Anggaran", currency: "Mata Uang",
    add_to_itinerary: "Tambahkan ke rencana", save_trip: "Simpan",
    share: "Bagikan", track_fares: "Pantau harga",
    no_results: "Tidak ada hasil.", loading: "Memuat...",
    error: "Terjadi kesalahan.", success: "Berhasil!",
    ai_assistant: "Asisten Perjalanan AI",
    type_message: "Ketik pesan...",
    dark_mode: "Mode Gelap", light_mode: "Mode Terang",
    settings: "Pengaturan", language: "Bahasa",
  },
  ja: {
    nav_home: "ホーム", nav_flights: "フライト", nav_stays: "宿泊",
    nav_explore: "探索", nav_events: "イベント", nav_itinerary: "旅程",
    nav_budget: "予算", nav_more: "もっと",
    search_flights: "フライト検索", search_dest: "目的地",
    depart: "出発", return_label: "帰国", travelers: "旅行者",
    vibe: "雰囲気", budget_label: "予算", currency: "通貨",
    add_to_itinerary: "旅程に追加", save_trip: "保存",
    share: "共有", track_fares: "運賃追跡",
    no_results: "結果が見つかりません。", loading: "読み込み中...",
    error: "エラーが発生しました。", success: "成功！",
    ai_assistant: "AI旅行アシスタント",
    type_message: "メッセージを入力...",
    dark_mode: "ダークモード", light_mode: "ライトモード",
    settings: "設定", language: "言語",
  },
};

const FALLBACK_LOCALE = "en";
export { locales };
let currentLocale = FALLBACK_LOCALE;

/**
 * Detect user locale from localStorage or browser language.
 */
export function detectLocale() {
  const stored = localStorage.getItem("getready-locale");
  if (stored && locales[stored]) { currentLocale = stored; return; }
  const browser = (navigator.language || "").slice(0, 2);
  if (locales[browser]) currentLocale = browser;
}

/**
 * Set the active locale and persist preference.
 * @param {string} locale - Locale code (en|fr|es|hi|id|ja)
 */
export function setLocale(locale) {
  if (!locales[locale]) return;
  currentLocale = locale;
  localStorage.setItem("getready-locale", locale);
  applyLocale();
}

/**
 * Get the current active locale code.
 * @returns {string} - Current locale code
 */
export function getLocale() { return currentLocale; }

/**
 * Translate a key to the current locale.
 * @param {string} key - Translation key
 * @returns {string} - Translated string or key as fallback
 */
export function t(key) {
  return locales[currentLocale]?.[key] || locales[FALLBACK_LOCALE]?.[key] || key;
}

let localeWatchers = [];

/**
 * Register a callback invoked when the locale changes.
 * @param {Function} fn - Callback receiving the new locale code
 */
export function onLocaleChange(fn) {
  localeWatchers.push(fn);
}

function applyLocale() {
  localeWatchers.forEach(fn => fn(currentLocale));
  document.documentElement.lang = currentLocale;
  $all("[data-i18n]").forEach(el => {
    const key = el.dataset.i18n;
    el.textContent = t(key);
  });
  $all("[data-i18n-placeholder]").forEach(el => {
    el.placeholder = t(el.dataset.i18nPlaceholder);
  });
}

/* ═══════════════════════════════════════════════════════════════════
   ACCESSIBILITY — Skip link, high contrast, ARIA
   ═══════════════════════════════════════════════════════════════════ */

/**
 * Add a skip-to-main-content link for keyboard accessibility.
 */
export function addSkipLink() {
  if ($("#skipLink")) return;
  const skip = document.createElement("a");
  skip.id = "skipLink";
  skip.href = "#pageContent";
  skip.className = "skip-link";
  skip.textContent = "Skip to main content";
  document.body.prepend(skip);
}

/**
 * Add a floating high-contrast toggle button to the page.
 */
export function addHighContrastToggle() {
  if ($("#hcToggle")) return;
  const btn = document.createElement("button");
  btn.id = "hcToggle";
  btn.title = "Toggle high contrast mode";
  btn.setAttribute("aria-label", "Toggle high contrast mode");
  btn.innerHTML = "♿";
  btn.style.cssText = `
    position:fixed;bottom:24px;left:24px;z-index:9998;
    width:40px;height:40px;border-radius:50%;
    background:var(--bg-card);border:1.5px solid var(--border);
    font-size:18px;cursor:pointer;display:flex;align-items:center;justify-content:center;
    box-shadow:var(--shadow-sm);transition:all var(--transition-fast);
  `;
  btn.addEventListener("mouseenter", () => { btn.style.background = "var(--bg-elevated)"; });
  btn.addEventListener("mouseleave", () => { btn.style.background = "var(--bg-card)"; });
  btn.addEventListener("click", toggleHighContrast);
  document.body.appendChild(btn);
}

/**
 * Toggle high contrast mode on/off.
 */
export function toggleHighContrast() {
  const active = document.body.classList.toggle("high-contrast");
  localStorage.setItem("getready-high-contrast", active ? "true" : "");
  showToast(active ? "High contrast enabled" : "High contrast disabled");
}

/**
 * Load the high contrast preference from localStorage and apply it.
 */
export function loadHighContrastPref() {
  if (localStorage.getItem("getready-high-contrast") === "true") {
    document.body.classList.add("high-contrast");
  }
}

/**
 * Add focus trapping for modal dialogs to maintain keyboard accessibility.
 */
export function addFocusTraps() {
  document.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      const active = document.activeElement;
      if (active && active.closest(".modal-backdrop.active")) {
        const modal = active.closest(".modal-backdrop.active");
        const focusable = modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
  });
}

/* ═══════════════════════════════════════════════════════════════════
   TRIP TEMPLATES
   ═══════════════════════════════════════════════════════════════════ */

const tripTemplates = {
  weekend: {
    name: "Weekend Getaway",
    desc: "Quick 3-day escape — city break or beach",
    trip: { fromCode: "", toCode: "", destName: "Bali", departDate: "", returnDate: "", travelers: 2, vibe: "relaxed" },
    itinerary: {
      day1: [
        { tag: "explore", title: "Arrival & Beach Walk", cost: 0, timeSlot: "Afternoon", notes: "Check in, explore nearby beach" },
        { tag: "dining", title: "Sunset Dinner", cost: 40, timeSlot: "Evening", notes: "Local seafood restaurant" },
      ],
      day2: [
        { tag: "explore", title: "Temple Tour", cost: 15, timeSlot: "Morning", notes: "Visit 3 key temples" },
        { tag: "dining", title: "Street Food Lunch", cost: 10, timeSlot: "Afternoon", notes: "Try local specialties" },
        { tag: "explore", title: "Water Temple Visit", cost: 10, timeSlot: "Evening", notes: "Tirta Empul" },
      ],
      day3: [
        { tag: "explore", title: "Sunrise Hike", cost: 0, timeSlot: "Morning", notes: "Mount Batur trek" },
        { tag: "dining", title: "Farewell Brunch", cost: 25, timeSlot: "Afternoon", notes: "Last meal before departure" },
      ],
    },
  },
  business: {
    name: "Business Trip",
    desc: "5-day professional trip — meetings, networking, work-friendly",
    trip: { fromCode: "", toCode: "", destName: "Singapore", departDate: "", returnDate: "", travelers: 1, vibe: "active" },
    itinerary: {
      day1: [
        { tag: "stay", title: "Hotel Check-in", cost: 0, timeSlot: "Morning", notes: "Business district hotel" },
        { tag: "event", title: "Client Meeting", cost: 0, timeSlot: "Afternoon", notes: "Prepare presentation" },
        { tag: "dining", title: "Business Dinner", cost: 60, timeSlot: "Evening", notes: "Expensed dinner with team" },
      ],
      day2: [
        { tag: "event", title: "Conference Day 1", cost: 200, timeSlot: "Morning", notes: "Full-day industry conference" },
        { tag: "event", title: "Networking Mixer", cost: 0, timeSlot: "Evening", notes: "Connect with industry peers" },
      ],
      day3: [
        { tag: "event", title: "Conference Day 2", cost: 0, timeSlot: "Morning", notes: "Workshops & keynotes" },
        { tag: "explore", title: "Evening City Tour", cost: 30, timeSlot: "Evening", notes: "Marina Bay & Gardens" },
      ],
      day4: [
        { tag: "event", title: "Product Demo", cost: 0, timeSlot: "Morning", notes: "Live demo for prospects" },
        { tag: "dining", title: "Team Lunch", cost: 25, timeSlot: "Afternoon", notes: "Debrief with team" },
      ],
      day5: [
        { tag: "stay", title: "Check-out & Departure", cost: 0, timeSlot: "Morning", notes: "Airport transfer" },
      ],
    },
  },
  family: {
    name: "Family Vacation",
    desc: "7-day family trip — kid-friendly, mix of fun & culture",
    trip: { fromCode: "", toCode: "", destName: "Tokyo", departDate: "", returnDate: "", travelers: 4, vibe: "foodie" },
    itinerary: {
      day1: [
        { tag: "stay", title: "Hotel Check-in", cost: 0, timeSlot: "Afternoon", notes: "Family-friendly hotel near transport" },
        { tag: "explore", title: "Evening Walk in Shibuya", cost: 0, timeSlot: "Evening", notes: "See crossing & Hachiko" },
      ],
      day2: [
        { tag: "explore", title: "DisneySea Full Day", cost: 300, timeSlot: "Morning", notes: "Kids-friendly amusement park" },
      ],
      day3: [
        { tag: "explore", title: "Asakusa & Senso-ji", cost: 0, timeSlot: "Morning", notes: "Old Tokyo & temple" },
        { tag: "dining", title: "Ramen Lunch", cost: 30, timeSlot: "Afternoon", notes: "Kid-friendly ramen shop" },
        { tag: "explore", title: "Ueno Zoo & Park", cost: 20, timeSlot: "Afternoon", notes: "Pandas & playground" },
      ],
      day4: [
        { tag: "explore", title: "Ghibli Museum", cost: 80, timeSlot: "Morning", notes: "Book tickets in advance!" },
        { tag: "dining", title: "Themed Café Lunch", cost: 40, timeSlot: "Afternoon", notes: "Character café experience" },
      ],
      day5: [
        { tag: "explore", title: "TeamLab Borderless", cost: 100, timeSlot: "Morning", notes: "Interactive digital art" },
        { tag: "explore", title: "Odaiba Beach & Shopping", cost: 0, timeSlot: "Afternoon", notes: "Family mall & seaside" },
      ],
      day6: [
        { tag: "explore", title: "Tsukiji Outer Market", cost: 20, timeSlot: "Morning", notes: "Food sampling" },
        { tag: "dining", title: "Sushi Lunch", cost: 50, timeSlot: "Afternoon", notes: "Conveyor belt sushi" },
        { tag: "explore", title: "Harajuku Walk", cost: 0, timeSlot: "Evening", notes: "Takeshita Street treats" },
      ],
      day7: [
        { tag: "stay", title: "Check-out & Airport", cost: 0, timeSlot: "Morning", notes: "Departure" },
      ],
    },
  },
};

/**
 * Get the list of available trip templates.
 * @returns {Array<{id: string, name: string, desc: string, trip: Object, itinerary: Object}>}
 */
export function getTemplates() {
  return Object.entries(tripTemplates).map(([id, tpl]) => ({ id, ...tpl }));
}

/**
 * Apply a trip template to the current state.
 * @param {string} templateId - Template identifier (weekend|business|family)
 */
export function applyTemplate(templateId) {
  const tpl = tripTemplates[templateId];
  if (!tpl) { showToast("Template not found", "error"); return; }

  const today = new Date();
  const depart = new Date(today);
  depart.setDate(depart.getDate() + 14);
  const ret = new Date(depart);
  ret.setDate(ret.getDate() + (templateId === "weekend" ? 2 : templateId === "business" ? 4 : 6));

  const departStr = depart.toISOString().slice(0, 10);
  const returnStr = ret.toISOString().slice(0, 10);

  Object.assign(state.trip, { ...tpl.trip, departDate: departStr, returnDate: returnStr });
  state.selectedFlight = null;
  state.selectedHotel = null;

  state.itinerary = {};
  Object.entries(tpl.itinerary).forEach(([dayKey, items]) => {
    const dayIdx = dayKey.replace("day", "");
    const date = new Date(depart);
    date.setDate(date.getDate() + (parseInt(dayIdx) - 1));
    const dateStr = date.toISOString().slice(0, 10);
    state.itinerary[dateStr] = items.map(item => ({
      id: crypto.randomUUID(),
      ...item,
      cost: item.cost || 0,
      lat: item.lat || null,
      lng: item.lng || null,
    }));
  });

  saveState();
  showToast(`Applied "${tpl.name}" template! Edit dates in Trip Setup.`);
}

/**
 * Show the template picker modal dialog.
 */
export function showTemplatePicker() {
  const templates = getTemplates();
  const modal = el(`
    <div class="modal-backdrop active" id="templatePicker" role="dialog" aria-label="Choose a trip template">
      <div class="modal-content" style="max-width:520px;">
        <div class="modal-header"><h2>Trip Templates</h2><p>Start with a pre-built itinerary</p></div>
        <div class="modal-body">
          ${templates.map(t => `
            <div class="template-card" data-tpl="${t.id}" style="border:1.5px solid var(--border);border-radius:var(--radius);padding:var(--sp-4);margin-bottom:var(--sp-3);cursor:pointer;transition:all var(--transition-fast);">
              <div style="display:flex;align-items:center;gap:var(--sp-3);">
                <span style="font-size:28px;">${t.id === "weekend" ? "🌴" : t.id === "business" ? "💼" : "👨‍👩‍👧‍👦"}</span>
                <div style="flex:1;">
                  <h3 style="font-family:var(--font-display);font-size:16px;color:var(--burnt-sienna-light);">${t.name}</h3>
                  <p style="font-size:13px;color:var(--text-secondary);margin-top:2px;">${t.desc}</p>
                </div>
                <span style="font-size:12px;color:var(--text-muted);font-family:var(--font-mono);">${Object.keys(t.itinerary).length} days</span>
              </div>
            </div>
          `).join("")}
          <div style="display:flex;justify-content:flex-end;gap:var(--sp-2);margin-top:var(--sp-3);">
            <button class="btn btn-ghost btn-sm" id="tplCancel">Cancel</button>
          </div>
        </div>
      </div>
    </div>
  `);
  document.body.appendChild(modal);

  modal.querySelectorAll(".template-card").forEach(card => {
    card.addEventListener("mouseenter", () => { card.style.borderColor = "var(--burnt-sienna)"; card.style.background = "var(--bg-elevated)"; });
    card.addEventListener("mouseleave", () => { card.style.borderColor = ""; card.style.background = ""; });
    card.addEventListener("click", () => {
      applyTemplate(card.dataset.tpl);
      modal.remove();
    });
  });
  modal.querySelector("#tplCancel").addEventListener("click", () => modal.remove());
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.remove(); });
}

/* ═══════════════════════════════════════════════════════════════════
   DRAG-AND-DROP FILE UPLOAD for Document Vault
   ═══════════════════════════════════════════════════════════════════ */

/**
 * Enable drag-and-drop file upload on a drop zone element.
 * @param {Element} zone - Drop zone DOM element
 * @param {Function} onFile - Callback receiving each dropped File
 * @returns {Function} - Cleanup function to remove event listeners
 */
export function enableDragDrop(zone, onFile) {
  if (!zone) return;
  zone.setAttribute("aria-label", "Drop files here or click to upload");

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter = (e) => {
    handleDrag(e);
    zone.classList.add("drag-over");
  };

  const handleDragLeave = (e) => {
    handleDrag(e);
    zone.classList.remove("drag-over");
  };

  const handleDrop = (e) => {
    handleDrag(e);
    zone.classList.remove("drag-over");
    const files = Array.from(e.dataTransfer.files);
    files.forEach(file => onFile(file));
  };

  zone.addEventListener("dragenter", handleDragEnter);
  zone.addEventListener("dragover", handleDrag);
  zone.addEventListener("dragleave", handleDragLeave);
  zone.addEventListener("drop", handleDrop);

  return () => {
    zone.removeEventListener("dragenter", handleDragEnter);
    zone.removeEventListener("dragover", handleDrag);
    zone.removeEventListener("dragleave", handleDragLeave);
    zone.removeEventListener("drop", handleDrop);
  };
}

/* ═══════════════════════════════════════════════════════════════════
   EXPORT TRIP AS JSON
   ═══════════════════════════════════════════════════════════════════ */

function exportTripJSON() {
  if (!state.trip.destName) { showToast("No trip to export", "error"); return; }
  const blob = new Blob([JSON.stringify({ trip: state.trip, itinerary: state.itinerary, selectedFlight: state.selectedFlight, selectedHotel: state.selectedHotel }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `trip-${state.trip.destName.toLowerCase().replace(/\s+/g, "-")}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("Trip exported as JSON");
}

/* ═══════════════════════════════════════════════════════════════════
   INIT — Call from app.js
   ═══════════════════════════════════════════════════════════════════ */

/**
 * Initialize all polish/quality-of-life features: locale, i18n, a11y, command palette, undo/redo.
 */
export function initPolish() {
  detectLocale();
  loadHighContrastPref();
  addSkipLink();
  addHighContrastToggle();
  addFocusTraps();
  registerCommandPalette();
  registerUndoRedo();
}
