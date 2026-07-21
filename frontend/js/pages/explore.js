import { state, $, el, api, showToast, showSkeleton, setBoard, emptyRow, errorRow, setLatestActivities } from "../app.js";
import { addToItineraryPrompt } from "../helpers.js";

let exploreMap = null;
let markers = [];

export async function init(container) {
  const t = state.trip;
  container.innerHTML = `
    <div class="page-header">
      <h1>Explore</h1>
      <p class="subtitle">Restaurants, museums, and activities near ${t.destName || "your destination"}</p>
    </div>
    <div style="display:flex;gap:10px;margin-bottom:var(--sp-5);">
      <input class="input" id="exploreQuery" placeholder="restaurants / museums / hiking" style="max-width:300px;" />
      <button class="btn btn-primary" id="exploreBtn">Search</button>
    </div>
    <div class="explore-layout">
      <div id="exploreBoard" class="section"></div>
      <div class="map-container" id="exploreMapEl"></div>
    </div>
    <div id="toastContainer" class="toast-container"></div>
  `;

  if (!t.destName) {
    setBoard("exploreBoard", emptyRow("Enter a destination on the home page first."));
    return;
  }

  initMap();
  // Global handler for map popup itinerary buttons
  window._exploreAddItin = (title, lat, lng) => {
    addToItineraryPrompt("Explore", title, null, parseFloat(lat) || null, parseFloat(lng) || null);
  };
  await searchExplore("things to do");

  $("#exploreBtn")?.addEventListener("click", () => searchExplore());
  $("#exploreQuery")?.addEventListener("keydown", (e) => { if (e.key === "Enter") searchExplore(); });

  return () => { delete window._exploreAddItin; if (exploreMap) { exploreMap.remove(); exploreMap = null; } };
}

function initMap() {
  try {
    exploreMap = L.map("exploreMapEl").setView([1.352, 103.819], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap'
    }).addTo(exploreMap);
  } catch(e) { console.error("Map init failed:", e); }
}

async function searchExplore(defaultQuery) {
  const t = state.trip;
  const q = ($("#exploreQuery")?.value || "").trim() || defaultQuery || "things to do";
  const qInput = $("#exploreQuery");
  if (qInput) qInput.value = q;

  showSkeleton("exploreBoard", 4);
  try {
    const data = await api("/api/local", { q, location: t.destName });
    setLatestActivities(data);

    if (!data.length) { setBoard("exploreBoard", emptyRow("Nothing found.")); return; }

    const board = el(`<div class="section"></div>`);
    data.slice(0, 10).forEach(r => board.appendChild(renderExploreRow(r)));
    setBoard("exploreBoard", board);
    updateMarkers(data);
  } catch(e) { setBoard("exploreBoard", errorRow(e.message)); }
}

function renderExploreRow(r) {
  const row = el(`
    <div class="retro result-row" style="margin-bottom:var(--sp-2);cursor:default;">
      <div>
        <div class="meta-title">${r.title || "Unnamed"}</div>
        <div class="meta-sub">${r.type || ""} ${r.rating ? "\u2605 " + r.rating : ""} ${r.address ? "\u00b7 " + r.address : ""}</div>
        <div class="meta-tags">${r.hours ? `<span class="badge badge-teal">${r.hours}</span>` : ""}</div>
      </div>
      <div class="price" style="font-size:14px;color:var(--text-secondary);">${r.price_level || ""}</div>
      <div class="actions"><button class="btn btn-sm btn-ghost add-itin">+ Itinerary</button></div>
    </div>
  `);
  row.querySelector(".add-itin").addEventListener("click", () => {
    addToItineraryPrompt("Explore", r.title, null, r.latitude, r.longitude);
  });
  return row;
}

function updateMarkers(items) {
  if (!exploreMap) return;
  markers.forEach(m => exploreMap.removeLayer(m));
  markers = [];
  const valid = items.filter(r => r.latitude && r.longitude);
  if (!valid.length) return;
  const latlngs = [];
  valid.forEach(r => {
    const pt = [r.latitude, r.longitude];
    latlngs.push(pt);
    const m = L.marker(pt).addTo(exploreMap);
    m.bindPopup(`<strong>${r.title}</strong><br><small>${r.type || ""} ${r.rating ? "\u2605 " + r.rating : ""}</small><br><button class="btn btn-sm btn-primary" style="margin-top:6px;" onclick="window._exploreAddItin('${(r.title||"").replace(/'/g,"\\'")}','${r.latitude||""}','${r.longitude||""}')">+ Itinerary</button>`);
    markers.push(m);
  });
  if (latlngs.length) exploreMap.fitBounds(latlngs, { padding: [40, 40] });
}
