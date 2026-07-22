import { state, saveState, $, el, api, showToast, money, showSkeleton, setBoard, emptyRow, errorRow, navigateTo } from "../app.js";
import { generatePackingList } from "../helpers.js";
import { showTemplatePicker, getLocale, setLocale, t, locales } from "../polish.js";

let dirMap = null;
let dirMarkers = [];
let dirLine = null;

export async function init(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>More Tools</h1>
      <p class="subtitle">Directions, seasonality, packing, flight tracking, and local guides</p>
    </div>

    <div class="section" style="margin-bottom:var(--sp-6);">
      <h2 style="font-family:var(--font-display);font-size:20px;margin-bottom:var(--sp-4);color:var(--burnt-sienna-light);">Advanced Features</h2>
      <div class="grid-auto" id="advancedFeaturesGrid">
        <a class="feature-card" data-nav="/home/trips"><span class="feature-icon">🗂️</span><h3>My Trips</h3><p>Manage all your trips in one place</p></a>
        <a class="feature-card" data-nav="/home/stats"><span class="feature-icon">📊</span><h3>Travel Stats</h3><p>Your personal travel dashboard</p></a>
        <a class="feature-card" data-nav="/home/packing"><span class="feature-icon">🧳</span><h3>Smart Packing</h3><p>Weather-aware, activity-optimized lists</p></a>
        <a class="feature-card" data-nav="/home/emergency"><span class="feature-icon">🚨</span><h3>Emergency Info</h3><p>Quick access to essential contacts</p></a>
        <a class="feature-card" data-nav="/home/timezone"><span class="feature-icon">🕐</span><h3>Timezone Clock</h3><p>Live destination time & jet lag tips</p></a>
        <a class="feature-card" data-nav="/home/places"><span class="feature-icon">📍</span><h3>Saved Places</h3><p>Your travel wishlist & bookmarked spots</p></a>
        <a class="feature-card" data-nav="/home/documents"><span class="feature-icon">📄</span><h3>Document Vault</h3><p>Store boarding passes & confirmations</p></a>
        <a class="feature-card" data-nav="/home/calendar"><span class="feature-icon">📅</span><h3>Calendar Export</h3><p>Export itinerary to any calendar app</p></a>
        <a class="feature-card" data-nav="/home/trip-map"><span class="feature-icon">🗺️</span><h3>Trip Map</h3><p>Interactive map with all your places</p></a>
        <a class="feature-card" data-nav="/home/photos"><span class="feature-icon">📷</span><h3>Photo Journal</h3><p>Capture & organize trip memories</p></a>
        <a class="feature-card" data-nav="/home/print"><span class="feature-icon">🖨️</span><h3>Print Itinerary</h3><p>Clean printable view of your trip</p></a>
        <a class="feature-card" data-nav="/home/currency"><span class="feature-icon">💱</span><h3>Currency Converter</h3><p>Real-time exchange rates</p></a>
        <a class="feature-card" data-nav="/home/checkin"><span class="feature-icon">🎫</span><h3>Airline Check-in</h3><p>Quick links to airline check-in</p></a>
        <a class="feature-card" data-nav="/home/loyalty"><span class="feature-icon">⭐</span><h3>Loyalty Points</h3><p>Track miles & hotel points</p></a>
        <a class="feature-card" data-nav="/home/compare"><span class="feature-icon">⚖️</span><h3>Trip Comparison</h3><p>Compare two destinations</p></a>
        <a class="feature-card" data-nav="/home/weather-history"><span class="feature-icon">📊</span><h3>Weather History</h3><p>Past weather for packing</p></a>
        <a class="feature-card" data-nav="/home/crowds"><span class="feature-icon">👥</span><h3>Crowd Levels</h3><p>Best times to visit attractions</p></a>
        <a class="feature-card" data-nav="/home/travel-freq"><span class="feature-icon">📈</span><h3>Travel Stats</h3><p>Your travel frequency & patterns</p></a>
        <a class="feature-card" id="templateCard" style="cursor:pointer;"><span class="feature-icon">📋</span><h3>Trip Templates</h3><p>Weekend, Business & Family presets</p></a>
      </div>
    </div>

    <div class="more-grid">
      <div class="more-card" id="dirSection">
        <h3>Directions</h3>
        <div class="dir-form">
          <input class="input" id="dirStart" placeholder="Start address" />
          <input class="input" id="dirEnd" placeholder="End address" />
          <select class="input" id="dirMode" style="max-width:120px;">
            <option value="6">Best</option><option value="0">Driving</option>
            <option value="2">Walking</option><option value="1">Cycling</option>
            <option value="3">Transit</option>
          </select>
          <button class="btn btn-primary btn-sm" id="dirBtn">Route</button>
        </div>
        <div id="dirBoard"></div>
        <div id="dirMapEl" class="map-container" style="min-height:300px;margin-top:var(--sp-4);display:none;"></div>
      </div>

      <div class="more-card" id="trendSection">
        <h3>Best Time to Go</h3>
        <div style="display:flex;gap:8px;margin-bottom:var(--sp-4);">
          <input class="input" id="trendQuery" placeholder="e.g. Bali travel" style="flex:1;" />
          <button class="btn btn-primary btn-sm" id="trendBtn">Check</button>
        </div>
        <div id="trendBoard"></div>
      </div>

      <div class="more-card" id="trackerSection">
        <h3>Flight Tracker</h3>
        <div style="display:flex;gap:8px;margin-bottom:var(--sp-4);">
          <input class="input" id="trackerNum" placeholder="e.g. SQ 201" style="flex:1;text-transform:uppercase;" />
          <button class="btn btn-primary btn-sm" id="trackBtn">Track</button>
        </div>
        <div id="trackerBoard"></div>
      </div>

      <div class="more-card" id="packingSection">
        <h3>Packing Checklist</h3>
        <div style="display:flex;gap:8px;margin-bottom:var(--sp-4);">
          <input class="input" id="newPackItem" placeholder="Add item..." style="flex:1;" />
          <button class="btn btn-ghost btn-sm" id="addPackBtn">Add</button>
        </div>
        <div id="packingBoard"></div>
      </div>

      <div class="more-card" id="guideSection" style="grid-column: 1 / -1;">
        <h3>Local Guide & Etiquette</h3>
        <div id="guideBoard"></div>
      </div>
    </div>
    <div id="toastContainer" class="toast-container"></div>
  `;

  // Directions
  document.getElementById("dirBtn")?.addEventListener("click", getDirections);

  // Trends
  document.getElementById("trendBtn")?.addEventListener("click", checkTrends);
  document.getElementById("trendQuery").value = state.trip.destName ? `${state.trip.destName} travel` : "";

  // Tracker
  document.getElementById("trackBtn")?.addEventListener("click", trackFlight);

  // Packing
  document.getElementById("addPackBtn")?.addEventListener("click", addPackingItem);
  renderPacking();
  renderGuide();

  // Trip templates
  container.querySelector("#templateCard")?.addEventListener("click", (e) => {
    e.preventDefault();
    showTemplatePicker();
  });

  // Language picker
  const langBar = el(`<div style="margin-top:var(--sp-6);padding-top:var(--sp-5);border-top:1.5px solid var(--border);">
    <div style="display:flex;align-items:center;gap:var(--sp-4);flex-wrap:wrap;">
      <span style="font-family:var(--font-display);font-size:13px;color:var(--text-muted);">Language:</span>
      <div class="lang-picker">
        ${Object.keys(locales).map(code => {
          const label = { en: "EN", fr: "FR", es: "ES", hi: "HI", id: "ID", ja: "JA" }[code] || code.toUpperCase();
          return `<button class="lang-btn ${getLocale() === code ? 'active' : ''}" data-lang="${code}">${label}</button>`;
        }).join("")}
      </div>
    </div>
  </div>`);
  container.querySelector(".more-grid")?.after(langBar);

  langBar.querySelectorAll(".lang-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      setLocale(btn.dataset.lang);
      langBar.querySelectorAll(".lang-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      showToast(`Language changed to ${btn.textContent}`);
    });
  });

  // Advanced feature navigation
  container.querySelectorAll("[data-nav]").forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      navigateTo(link.dataset.nav);
    });
  });

  return () => { if (dirMap) { dirMap.remove(); dirMap = null; } };
}

async function getDirections() {
  const start = document.getElementById("dirStart")?.value.trim();
  const end = document.getElementById("dirEnd")?.value.trim();
  const mode = document.getElementById("dirMode")?.value;
  if (!start || !end) { setBoard("dirBoard", errorRow("Enter both start and end.")); return; }
  showSkeleton("dirBoard", 2);
  try {
    const data = await api("/api/directions", { start_addr: start, end_addr: end, travel_mode: mode });
    if (!data.length) { setBoard("dirBoard", emptyRow("No route found.")); return; }
    const board = el(`<div></div>`);
    data.forEach(r => {
      board.appendChild(el(`<div class="retro" style="margin-bottom:var(--sp-2);padding:var(--sp-3) var(--sp-4);">
        <div style="font-weight:600;">Route via ${r.via || "Direct"}</div>
        <div style="font-size:12px;color:var(--text-secondary);">${start} \u2192 ${end} (${r.travel_mode}) \u00b7 ${r.distance_text}</div>
        <div style="font-family:var(--font-mono);font-size:14px;color:var(--amber);margin-top:4px;">${r.duration_text}</div>
      </div>`));
    });
    setBoard("dirBoard", board);

    // Show route on map
    try {
      const [pStart, pEnd] = await Promise.all([
        api("/api/places", { q: start }),
        api("/api/places", { q: end })
      ]);
      const c1 = pStart.gps_coordinates || (pStart.place_results?.gps_coordinates);
      const c2 = pEnd.gps_coordinates || (pEnd.place_results?.gps_coordinates);
      if (c1 && c2) {
        const mapEl = document.getElementById("dirMapEl");
        mapEl.style.display = "block";
        if (!dirMap) {
          dirMap = L.map("dirMapEl").setView([c1.latitude, c1.longitude], 12);
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; OpenStreetMap' }).addTo(dirMap);
        }
        dirMarkers.forEach(m => dirMap.removeLayer(m));
        dirMarkers = [];
        if (dirLine) { dirMap.removeLayer(dirLine); dirLine = null; }
        const s = [c1.latitude, c1.longitude], e = [c2.latitude, c2.longitude];
        dirMarkers.push(
          L.marker(s).addTo(dirMap).bindPopup(`<strong>Start:</strong> ${start}`),
          L.marker(e).addTo(dirMap).bindPopup(`<strong>End:</strong> ${end}`)
        );
        dirLine = L.polyline([s, e], { color: '#f0a93a', weight: 3, dashArray: '6,8' }).addTo(dirMap);
        dirMap.fitBounds([s, e], { padding: [50, 50] });
      }
    } catch (geoErr) { console.warn("Geocoding failed:", geoErr); }
  } catch(e) { setBoard("dirBoard", errorRow(e.message)); }
}

async function checkTrends() {
  const q = document.getElementById("trendQuery")?.value.trim();
  if (!q) { setBoard("trendBoard", errorRow("Enter a destination.")); return; }
  showSkeleton("trendBoard", 1);
  try {
    const data = await api("/api/trends", { q });
    const points = data.interest_over_time?.timeline_data || [];
    if (!points.length) { setBoard("trendBoard", emptyRow("No trend data.")); return; }

    const monthly = {};
    points.forEach(p => {
      const label = (p.date || "").split(" ").slice(0, 2).join(" ");
      const month = label.split(" ")[0] || label;
      const val = p.values?.[0]?.extracted_value ?? p.values?.[0]?.value ?? 0;
      if (!monthly[month]) monthly[month] = [];
      monthly[month].push(Number(val) || 0);
    });
    const months = Object.keys(monthly);
    const avgs = months.map(m => monthly[m].reduce((a, b) => a + b, 0) / monthly[m].length);
    const max = Math.max(...avgs, 1);

    const chart = el(`<div class="trend-chart"></div>`);
    months.forEach((m, i) => {
      const h = Math.max((avgs[i] / max) * 130, 3);
      chart.appendChild(el(`<div class="trend-bar" style="height:${h}px"><span class="val">${Math.round(avgs[i])}</span><span class="label">${m}</span></div>`));
    });
    const wrap = el(`<div></div>`);
    wrap.appendChild(chart);
    wrap.appendChild(el(`<p style="font-size:12px;color:var(--text-muted);margin-top:28px;">Search-interest index for "${q}" over 12 months. Peaks indicate seasonality.</p>`));
    setBoard("trendBoard", wrap);
  } catch(e) { setBoard("trendBoard", errorRow(e.message)); }
}

async function trackFlight() {
  const num = document.getElementById("trackerNum")?.value.trim();
  if (!num) { showToast("Enter a flight number.", "error"); return; }
  showSkeleton("trackerBoard", 1);
  try {
    const res = await api("/api/flights/tracker", { flight_num: num });
    const cls = res.status === "On Time" ? "on-time" : res.status === "Delayed" ? "delayed" : res.status === "Landed" ? "landed" : "scheduled";
    setBoard("trackerBoard", el(`<div class="retro" style="padding:var(--sp-5);">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <h3 style="font-size:18px;">Flight ${res.flight}</h3>
        <span class="tracker-badge ${cls}">${res.status}</span>
      </div>
      <p style="font-size:13px;color:var(--text-secondary);">${res.info}</p>
    </div>`));
  } catch(e) { setBoard("trackerBoard", errorRow(e.message)); }
}

function renderPacking() {
  const board = document.getElementById("packingBoard");
  if (!board) return;

  if (!state.packingList?.length) {
    generatePackingList();
  }

  board.innerHTML = "";
  state.packingList.forEach(item => {
    const row = el(`<div class="packing-item ${item.checked ? "checked" : ""}" style="border:1px solid var(--border);margin-bottom:4px;">
      <label><input type="checkbox" ${item.checked ? "checked" : ""} /><span>${item.name}</span></label>
      <button class="remove-btn" style="font-size:12px;color:var(--red);">&times;</button>
    </div>`);
    row.querySelector("input").addEventListener("change", (e) => {
      item.checked = e.target.checked;
      row.classList.toggle("checked", item.checked);
      saveState();
    });
    row.querySelector(".remove-btn").addEventListener("click", () => {
      state.packingList = state.packingList.filter(p => p.id !== item.id);
      saveState(); renderPacking();
    });
    board.appendChild(row);
  });
}

function addPackingItem() {
  const input = document.getElementById("newPackItem");
  const val = input?.value.trim();
  if (!val) return;
  if (!state.packingList) state.packingList = [];
  state.packingList.push({ id: crypto.randomUUID(), name: val, checked: false });
  saveState(); renderPacking();
  input.value = "";
}

function renderGuide() {
  const board = document.getElementById("guideBoard");
  if (!board) return;
  const dest = (state.trip.destName || "").toLowerCase();

  const guides = {
    singapore: { power: "230V, 50Hz \u00b7 Type G", tipping: "Not expected (10% service charge added)", emergency: "999 (Police) / 995 (Medical)", tips: "No gum chewing. High litter fines. Keep left on escalators." },
    bali: { power: "230V, 50Hz \u00b7 Type C/F", tipping: "Not mandatory, 5-10% appreciated", emergency: "112 (General) / 110 (Police)", tips: "Dress modestly at temples. Drink bottled water only." },
    paris: { power: "230V, 50Hz \u00b7 Type C/E", tipping: "Service included, round up 5-10%", emergency: "112", tips: "Say Bonjour when entering shops. Validate metro tickets." },
    tokyo: { power: "100V, 50Hz \u00b7 Type A/B", tipping: "Never tip. It's considered impolite.", emergency: "110 (Police) / 119 (Fire)", tips: "No walking while eating. Stand left on escalators." },
  };

  const g = guides[dest] || { power: "Varies", tipping: "Usually 10% or round up", emergency: "112", tips: "Check local customs." };

  board.innerHTML = `<div class="guide-grid">
    <div class="guide-card"><h4>Power & Electricity</h4><p>${g.power}</p></div>
    <div class="guide-card"><h4>Tipping Custom</h4><p>${g.tipping}</p></div>
    <div class="guide-card"><h4>Emergency Contacts</h4><p>${g.emergency}</p></div>
    <div class="guide-card" style="grid-column:1/-1;"><h4>Cultural Etiquette</h4><p>${g.tips}</p></div>
  </div>`;
}
