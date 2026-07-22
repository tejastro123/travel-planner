/* ═══════════════════════════════════════════════════════════════════
   ADVANCED FEATURES — Industry-Grade Travel Tools
   Multi-trip manager, travel stats, smart packing, emergency, timezone,
   saved places, document vault
   ═══════════════════════════════════════════════════════════════════ */

import { state, saveState, $, el, api, showToast, money, daysBetween } from "./app.js";
import { enableDragDrop } from "./polish.js";

/* ─────────────────────────────────────────────────────────────────────
   1. MULTI-TRIP MANAGER
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the multi-trip manager page with CRUD operations.
 * @param {Element} container - Page container element
 */
export function renderMultiTripManager(container) {
  const trips = state.savedTrips || [];
  const currentId = state.activeTripId || null;

  container.innerHTML = `
    <div class="page-header">
      <h1>My Trips</h1>
      <p class="subtitle">Manage all your trips in one place</p>
    </div>
    <div style="display:flex;justify-content:flex-end;margin-bottom:var(--sp-5);">
      <button class="btn btn-primary" id="newTripBtn">+ New Trip</button>
    </div>
    <div id="tripsGrid" class="grid-auto"></div>
  `;

  const grid = container.querySelector("#tripsGrid");
  if (!trips.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">
      <div class="icon">✈️</div>
      <p>No trips yet. Create your first trip to get started!</p>
    </div>`;
    return;
  }

  trips.forEach(trip => {
    const t = trip.trip || {};
    const isActive = trip.id === currentId;
    const days = daysBetween(t.departDate, t.returnDate);
    const itineraryCount = Object.values(trip.itinerary || {}).flat().length;
    const totalCost = Object.values(trip.itinerary || {}).flat().reduce((sum, item) => sum + (item.cost || 0), 0);

    const card = el(`
      <div class="groovy-card" style="cursor:pointer;${isActive ? 'border-color:var(--olive);' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:var(--sp-3);">
          <div>
            <h3 style="font-family:var(--font-display);font-size:18px;margin-bottom:4px;">${trip.name || t.destName || 'Unnamed Trip'}</h3>
            <div style="font-family:var(--font-sans);font-size:13px;color:var(--text-secondary);">
              ${t.fromCode ? t.fromCode + ' → ' : ''}${t.toCode || ''}
              ${t.departDate ? ' · ' + t.departDate : ''}
            </div>
          </div>
          ${isActive ? '<span class="badge badge-green">Active</span>' : ''}
        </div>
        <div style="display:flex;gap:var(--sp-4);margin:var(--sp-3) 0;font-family:var(--font-sans);font-size:12px;color:var(--text-muted);">
          <span>📅 ${days.length || '?'} days</span>
          <span>📋 ${itineraryCount} activities</span>
          <span>💰 ${money(totalCost)}</span>
        </div>
        <div style="display:flex;gap:var(--sp-2);margin-top:var(--sp-3);">
          <button class="btn btn-sm btn-primary load-trip-btn" data-id="${trip.id}">Load</button>
          <button class="btn btn-sm btn-ghost duplicate-trip-btn" data-id="${trip.id}">Duplicate</button>
          <button class="btn btn-sm btn-ghost delete-trip-btn" data-id="${trip.id}" style="color:var(--rust);">Delete</button>
        </div>
      </div>
    `);

    card.querySelector(".load-trip-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      loadTrip(trip.id);
    });
    card.querySelector(".duplicate-trip-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      duplicateTrip(trip.id);
    });
    card.querySelector(".delete-trip-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      deleteTrip(trip.id);
    });

    grid.appendChild(card);
  });

  container.querySelector("#newTripBtn")?.addEventListener("click", () => {
    createNewTrip();
  });
}

/**
 * Load a saved trip into the current state.
 * @param {string} tripId - Trip ID
 */
function loadTrip(tripId) {
  const trip = (state.savedTrips || []).find(t => t.id === tripId);
  if (!trip) return;

  state.activeTripId = tripId;
  Object.assign(state.trip, trip.trip);
  state.selectedFlight = trip.selectedFlight;
  state.selectedHotel = trip.selectedHotel;
  state.itinerary = trip.itinerary || {};
  state.packingList = trip.packingList || [];
  state.friends = trip.friends || [];
  saveState();
  showToast("Trip loaded!", "success");
}

/**
 * Create a new empty trip and save to state.
 */
function createNewTrip() {
  const name = prompt("Trip name:", "My Trip");
  if (!name) return;

  const tripId = crypto.randomUUID();
  if (!state.savedTrips) state.savedTrips = [];
  state.savedTrips.push({
    id: tripId,
    name,
    trip: { fromCode: "", toCode: "", destName: "", departDate: "", returnDate: "", travelers: 2, vibe: "relaxed" },
    selectedFlight: null,
    selectedHotel: null,
    itinerary: {},
    packingList: [],
    friends: [],
    createdAt: new Date().toISOString()
  });
  state.activeTripId = tripId;
  saveState();
  showToast("Trip created! Fill in the details on the home page.", "success");
}

/**
 * Duplicate a saved trip with a new ID.
 * @param {string} tripId - Trip ID to duplicate
 */
function duplicateTrip(tripId) {
  const trip = (state.savedTrips || []).find(t => t.id === tripId);
  if (!trip) return;

  const newId = crypto.randomUUID();
  state.savedTrips.push({
    ...JSON.parse(JSON.stringify(trip)),
    id: newId,
    name: trip.name + " (Copy)"
  });
  saveState();
  showToast("Trip duplicated!");
}

/**
 * Delete a saved trip after confirmation.
 * @param {string} tripId - Trip ID to delete
 */
function deleteTrip(tripId) {
  if (!confirm("Delete this trip? This cannot be undone.")) return;
  state.savedTrips = (state.savedTrips || []).filter(t => t.id !== tripId);
  if (state.activeTripId === tripId) state.activeTripId = null;
  saveState();
  showToast("Trip deleted.", "info");
}


/* ─────────────────────────────────────────────────────────────────────
   2. TRAVEL STATS DASHBOARD
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the travel stats dashboard with charts and metrics.
 * @param {Element} container - Page container element
 */
export function renderTravelStats(container) {
  const trips = state.savedTrips || [];
  const completedTrips = trips.filter(t => {
    const ret = t.trip?.returnDate;
    return ret && new Date(ret) < new Date();
  });

  const totalTrips = trips.length;
  const countries = new Set(trips.map(t => t.trip?.destName).filter(Boolean)).size;
  const totalSpend = trips.reduce((sum, t) => {
    return sum + Object.values(t.itinerary || {}).flat().reduce((s, i) => s + (i.cost || 0), 0);
  }, 0);
  const totalActivities = trips.reduce((sum, t) => {
    return sum + Object.values(t.itinerary || {}).flat().length;
  }, 0);
  const totalDays = trips.reduce((sum, t) => {
    const days = daysBetween(t.trip?.departDate, t.trip?.returnDate);
    return sum + days.length;
  }, 0);

  // Recent trips
  const recentTrips = [...trips].sort((a, b) => {
    const dateA = a.trip?.departDate || a.createdAt || "";
    const dateB = b.trip?.departDate || b.createdAt || "";
    return dateB.localeCompare(dateA);
  }).slice(0, 5);

  // Top destinations
  const destCounts = {};
  trips.forEach(t => {
    const dest = t.trip?.destName;
    if (dest) destCounts[dest] = (destCounts[dest] || 0) + 1;
  });
  const topDests = Object.entries(destCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

  container.innerHTML = `
    <div class="page-header">
      <h1>Travel Stats</h1>
      <p class="subtitle">Your personal travel dashboard</p>
    </div>

    <div class="grid-4" style="margin-bottom:var(--sp-7);">
      <div class="budget-card">
        <div class="label">Total Trips</div>
        <div class="value">${totalTrips}</div>
      </div>
      <div class="budget-card">
        <div class="label">Destinations</div>
        <div class="value">${countries}</div>
      </div>
      <div class="budget-card">
        <div class="label">Days Abroad</div>
        <div class="value">${totalDays}</div>
      </div>
      <div class="budget-card total">
        <div class="label">Total Spent</div>
        <div class="value">${money(totalSpend)}</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:18px;margin-bottom:var(--sp-4);color:var(--burnt-sienna-light);">Recent Trips</h3>
        <div id="recentTripsList"></div>
      </div>
      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:18px;margin-bottom:var(--sp-4);color:var(--burnt-sienna-light);">Top Destinations</h3>
        <div id="topDestsList"></div>
      </div>
    </div>

    <div class="groovy-card" style="margin-top:var(--sp-5);">
      <h3 style="font-family:var(--font-display);font-size:18px;margin-bottom:var(--sp-4);color:var(--burnt-sienna-light);">Spending by Trip</h3>
      <div id="spendingChart" class="trend-chart" style="height:160px;"></div>
    </div>
  `;

  // Render recent trips
  const recentList = container.querySelector("#recentTripsList");
  if (recentTrips.length) {
    recentTrips.forEach(t => {
      const item = el(`<div class="budget-line">
        <span>${t.name || t.trip?.destName || "Trip"}</span>
        <span style="color:var(--text-muted);font-size:12px;">${t.trip?.departDate || "—"}</span>
      </div>`);
      recentList.appendChild(item);
    });
  } else {
    recentList.innerHTML = '<p style="font-size:13px;color:var(--text-muted);text-align:center;padding:var(--sp-4);">No trips yet</p>';
  }

  // Render top destinations
  const topList = container.querySelector("#topDestsList");
  if (topDests.length) {
    topDests.forEach(([dest, count]) => {
      const item = el(`<div class="budget-line">
        <span>${dest}</span>
        <span style="color:var(--burnt-sienna-light);font-size:12px;">${count} trip${count > 1 ? 's' : ''}</span>
      </div>`);
      topList.appendChild(item);
    });
  } else {
    topList.innerHTML = '<p style="font-size:13px;color:var(--text-muted);text-align:center;padding:var(--sp-4);">No data yet</p>';
  }

  // Render spending chart
  const chart = container.querySelector("#spendingChart");
  if (trips.length) {
    const maxSpend = Math.max(...trips.map(t => {
      return Object.values(t.itinerary || {}).flat().reduce((s, i) => s + (i.cost || 0), 0);
    }), 1);

    trips.slice(0, 8).forEach(t => {
      const spend = Object.values(t.itinerary || {}).flat().reduce((s, i) => s + (i.cost || 0), 0);
      const h = Math.max((spend / maxSpend) * 120, 3);
      chart.appendChild(el(`<div class="trend-bar" style="height:${h}px;background:linear-gradient(180deg,var(--teal-70s),var(--olive));">
        <span class="val">${money(spend)}</span>
        <span class="label">${(t.name || t.trip?.destName || "").slice(0, 8)}</span>
      </div>`));
    });
  }
}


/* ─────────────────────────────────────────────────────────────────────
   3. SMART PACKING AI
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the smart packing page with AI-generated suggestions.
 * @param {Element} container - Page container element
 */
export function renderSmartPacking(container) {
  const dest = state.trip.destName || "";
  const vibe = state.trip.vibe || "relaxed";
  const days = daysBetween(state.trip.departDate, state.trip.returnDate).length || 3;

  const suggestions = generateSmartPacking(dest, vibe, days);

  container.innerHTML = `
    <div class="page-header">
      <h1>Smart Packing</h1>
      <p class="subtitle">Weather-aware, activity-optimized packing list</p>
    </div>

    <div class="grid-2" style="margin-bottom:var(--sp-5);">
      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Your Trip</h3>
        <div style="font-family:var(--font-sans);font-size:13px;color:var(--text-secondary);">
          <div>📍 ${dest || "Not set"}</div>
          <div>🗓️ ${days} days</div>
          <div>🎯 ${vibe.charAt(0).toUpperCase() + vibe.slice(1)} vibe</div>
        </div>
      </div>
      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Packing Progress</h3>
        <div style="display:flex;align-items:center;gap:var(--sp-3);">
          <div style="flex:1;height:8px;background:var(--bg-secondary);border-radius:4px;overflow:hidden;">
            <div id="packProgress" style="height:100%;background:var(--olive);width:0%;transition:width 0.3s;"></div>
          </div>
          <span id="packPercent" style="font-family:var(--font-mono);font-size:13px;color:var(--text-muted);">0%</span>
        </div>
        <div id="packCount" style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);margin-top:var(--sp-2);"></div>
      </div>
    </div>

    <div style="display:flex;gap:var(--sp-3);margin-bottom:var(--sp-5);flex-wrap:wrap;">
      <input class="input" id="smartPackInput" placeholder="Add custom item..." style="flex:1;min-width:200px;" />
      <button class="btn btn-primary" id="smartPackAddBtn">Add Item</button>
      <button class="btn btn-ghost" id="smartPackRegenerate">🔄 Regenerate</button>
    </div>

    <div id="smartPackGrid" class="grid-3"></div>
  `;

  const grid = container.querySelector("#smartPackGrid");
  const categories = {};

  suggestions.forEach(item => {
    const cat = item.category || "Other";
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(item);
  });

  Object.entries(categories).forEach(([cat, items]) => {
    const catCard = el(`<div class="groovy-card">
      <h4 style="font-family:var(--font-display);font-size:14px;color:var(--burnt-sienna-light);margin-bottom:var(--sp-3);">${cat}</h4>
      <div class="pack-items"></div>
    </div>`);

    const packItems = catCard.querySelector(".pack-items");
    items.forEach(item => {
      const row = el(`<div class="packing-item" style="border:1px solid var(--border);margin-bottom:4px;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;font-family:var(--font-sans);font-size:13px;">
          <input type="checkbox" ${item.packed ? 'checked' : ''} />
          <span>${item.name}</span>
          ${item.confidence ? `<span style="font-size:10px;color:var(--text-muted);">(${item.confidence}%)</span>` : ''}
        </label>
        <button class="remove-smart-item" style="font-size:12px;color:var(--rust);">&times;</button>
      </label></div>`);

      row.querySelector("input").addEventListener("change", (e) => {
        item.packed = e.target.checked;
        updatePackProgress(suggestions);
      });
      row.querySelector(".remove-smart-item").addEventListener("click", () => {
        const idx = suggestions.indexOf(item);
        if (idx > -1) suggestions.splice(idx, 1);
        renderSmartPacking(container);
      });

      packItems.appendChild(row);
    });

    grid.appendChild(catCard);
  });

  updatePackProgress(suggestions);

  container.querySelector("#smartPackAddBtn")?.addEventListener("click", () => {
    const input = container.querySelector("#smartPackInput");
    const val = input?.value.trim();
    if (!val) return;
    suggestions.push({ name: val, category: "Custom", packed: false, confidence: 100 });
    input.value = "";
    renderSmartPacking(container);
  });

  container.querySelector("#smartPackRegenerate")?.addEventListener("click", () => {
    renderSmartPacking(container);
    showToast("Packing list regenerated!", "info");
  });
}

/**
 * Generate smart packing suggestions based on destination, vibe, and trip length.
 * @param {string} dest - Destination name
 * @param {string} vibe - Trip vibe (relaxed|active|foodie|cultural)
 * @param {number} days - Number of trip days
 * @returns {Array<{name: string, category: string, packed: boolean, confidence: number}>}
 */
function generateSmartPacking(dest, vibe, days) {
  const base = [
    { name: "Passport", category: "Documents", confidence: 100 },
    { name: "Phone charger", category: "Electronics", confidence: 100 },
    { name: "Toiletries bag", category: "Toiletries", confidence: 100 },
    { name: "Underwear", category: "Clothing", confidence: 100 },
    { name: "Socks", category: "Clothing", confidence: 100 },
  ];

  const vibeItems = {
    relaxed: [
      { name: "Swimwear", category: "Clothing", confidence: 85 },
      { name: "Sunscreen SPF 50", category: "Toiletries", confidence: 90 },
      { name: "Sunglasses", category: "Accessories", confidence: 95 },
      { name: "Sandals", category: "Footwear", confidence: 80 },
      { name: "Light shorts", category: "Clothing", confidence: 75 },
      { name: "Hat", category: "Accessories", confidence: 70 },
    ],
    active: [
      { name: "Hiking boots", category: "Footwear", confidence: 90 },
      { name: "Water bottle", category: "Gear", confidence: 95 },
      { name: "Backpack", category: "Gear", confidence: 90 },
      { name: "Rain jacket", category: "Clothing", confidence: 85 },
      { name: "Insect repellent", category: "Toiletries", confidence: 80 },
      { name: "First aid kit", category: "Health", confidence: 85 },
    ],
    foodie: [
      { name: "Hand sanitizer", category: "Toiletries", confidence: 95 },
      { name: "Comfortable walking shoes", category: "Footwear", confidence: 90 },
      { name: "Reusable cutlery", category: "Gear", confidence: 60 },
      { name: "Antacids", category: "Health", confidence: 70 },
    ],
    cultural: [
      { name: "Modest clothing", category: "Clothing", confidence: 85 },
      { name: "Camera", category: "Electronics", confidence: 90 },
      { name: "Notebook", category: "Stationery", confidence: 65 },
      { name: "Walking shoes", category: "Footwear", confidence: 85 },
      { name: "Local currency cash", category: "Documents", confidence: 80 },
      { name: "Power adapter", category: "Electronics", confidence: 90 },
    ],
  };

  const destLower = (dest || "").toLowerCase();
  const destItems = [];
  if (destLower.includes("bali") || destLower.includes("indonesia")) {
    destItems.push({ name: "Sarong for temples", category: "Clothing", confidence: 80 });
    destItems.push({ name: "Water purification tablets", category: "Health", confidence: 60 });
  } else if (destLower.includes("europe") || destLower.includes("paris")) {
    destItems.push({ name: "EU power adapter", category: "Electronics", confidence: 90 });
    destItems.push({ name: "Comfortable sneakers", category: "Footwear", confidence: 85 });
  } else if (destLower.includes("japan") || destLower.includes("tokyo")) {
    destItems.push({ name: "Pocket Wi-Fi", category: "Electronics", confidence: 80 });
    destItems.push({ name: "Small towel", category: "Toiletries", confidence: 70 });
  } else if (destLower.includes("singapore")) {
    destItems.push({ name: "Light layers (AC)", category: "Clothing", confidence: 85 });
  }

  const allItems = [...base, ...(vibeItems[vibe] || vibeItems.relaxed), ...destItems];
  return allItems.map(item => ({ ...item, packed: false }));
}

/**
 * Update the packing progress bar and counters.
 * @param {Array<{name: string, packed: boolean}>} suggestions - Packing items list
 */
function updatePackProgress(suggestions) {
  const total = suggestions.length;
  const packed = suggestions.filter(i => i.packed).length;
  const percent = total ? Math.round((packed / total) * 100) : 0;

  const progress = document.getElementById("packProgress");
  const percentEl = document.getElementById("packPercent");
  const countEl = document.getElementById("packCount");

  if (progress) progress.style.width = percent + "%";
  if (percentEl) percentEl.textContent = percent + "%";
  if (countEl) countEl.textContent = `${packed} of ${total} items packed`;
}


/* ─────────────────────────────────────────────────────────────────────
   4. EMERGENCY QUICK ACCESS
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the emergency quick access page with local emergency contacts.
 * @param {Element} container - Page container element
 */
export function renderEmergencyPanel(container) {
  const dest = (state.trip.destName || "").toLowerCase();

  const emergencyData = {
    singapore: {
      police: "999", ambulance: "995", fire: "995",
      embassy: { us: "+65 6476 9100", uk: "+65 6424 4200", india: "+65 6471 7200" },
      hospitals: ["Singapore General Hospital", "Mount Elizabeth Hospital", "Changi General Hospital"],
      insurance: "Travel insurance recommended. Healthcare is world-class but expensive for non-residents.",
      tips: ["Save 999 in your phone", "Hospitals accept international insurance", "Pharmacies available at most malls"]
    },
    bali: {
      police: "110", ambulance: "118", fire: "113",
      embassy: { us: "+62 361 233 605", uk: "+62 361 241 118", australia: "+62 361 241 118" },
      hospitals: ["BIMC Hospital", "Siloam Hospital Bali", "Bali Med Hospital"],
      insurance: "Ensure your insurance covers adventure activities. Evacuation coverage recommended.",
      tips: ["Drink bottled water only", "Carry cash (ATMs available)", "Tourist police at major sites"]
    },
    paris: {
      police: "17", ambulance: "15", fire: "18", general: "112",
      embassy: { us: "+33 1 43 12 22 22", uk: "+33 1 44 51 31 00" },
      hospitals: ["Hôpital Américain", "Hôpital Européen Georges-Pompidou", "American Hospital of Paris"],
      insurance: "EHIC/GHIC covers EU citizens. Others should have comprehensive travel insurance.",
      tips: ["112 works across all EU", "Pharmacies (green cross) can help with minor issues", "Keep insurance card accessible"]
    },
    tokyo: {
      police: "110", ambulance: "119", fire: "119",
      embassy: { us: "+81 3 3224 5000", uk: "+81 3 5211 1111", australia: "+81 3 5232 4111" },
      hospitals: ["St. Luke's International Hospital", "Tokyo Adventist Hospital", "National Center for Global Health"],
      insurance: "Japan has excellent healthcare. Insurance strongly recommended as costs can be high.",
      tips: ["Ambulance is free but slow", "Convenience stores have first aid", "Carry hotel business card"]
    }
  };

  const data = emergencyData[dest] || {
    police: "112", ambulance: "112", fire: "112",
    embassy: {}, hospitals: [],
    insurance: "Check your travel insurance policy before departure.",
    tips: ["Save local emergency numbers", "Keep insurance card accessible", "Register with your embassy"]
  };

  container.innerHTML = `
    <div class="page-header">
      <h1>Emergency Info</h1>
      <p class="subtitle">Quick access to essential contacts for ${state.trip.destName || 'your destination'}</p>
    </div>

    <div class="grid-3" style="margin-bottom:var(--sp-5);">
      <div class="groovy-card" style="border-color:var(--rust);">
        <div style="font-family:var(--font-display);font-size:14px;color:var(--rust);margin-bottom:var(--sp-2);">🚨 POLICE</div>
        <div style="font-family:var(--font-mono);font-size:28px;font-weight:bold;">${data.police}</div>
      </div>
      <div class="groovy-card" style="border-color:var(--burnt-sienna);">
        <div style="font-family:var(--font-display);font-size:14px;color:var(--burnt-sienna);margin-bottom:var(--sp-2);">🚑 AMBULANCE</div>
        <div style="font-family:var(--font-mono);font-size:28px;font-weight:bold;">${data.ambulance}</div>
      </div>
      <div class="groovy-card" style="border-color:var(--mustard);">
        <div style="font-family:var(--font-display);font-size:14px;color:var(--mustard);margin-bottom:var(--sp-2);">🔥 FIRE</div>
        <div style="font-family:var(--font-mono);font-size:28px;font-weight:bold;">${data.fire}</div>
      </div>
    </div>

    <div class="grid-2">
      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Embassy Contacts</h3>
        ${Object.entries(data.embassy).map(([country, phone]) => `
          <div class="budget-line">
            <span style="text-transform:capitalize;">${country} Embassy</span>
            <a href="tel:${phone.replace(/[^0-9+]/g, '')}" style="color:var(--teal-light);font-family:var(--font-mono);font-size:13px;">${phone}</a>
          </div>
        `).join('') || '<p style="font-size:13px;color:var(--text-muted);">Check your country\'s embassy website</p>'}
      </div>

      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Hospitals</h3>
        ${data.hospitals.map(h => `
          <div class="budget-line" style="font-size:13px;">${h}</div>
        `).join('') || '<p style="font-size:13px;color:var(--text-muted);">Search for nearest hospital upon arrival</p>'}
      </div>
    </div>

    <div class="groovy-card" style="margin-top:var(--sp-5);">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Insurance & Safety Tips</h3>
      <p style="font-family:var(--font-sans);font-size:13px;color:var(--text-secondary);margin-bottom:var(--sp-3);">${data.insurance}</p>
      <div style="font-family:var(--font-sans);font-size:13px;color:var(--text-secondary);">
        ${data.tips.map(t => `<div style="margin-bottom:4px;">• ${t}</div>`).join('')}
      </div>
    </div>

    <div class="groovy-card" style="margin-top:var(--sp-5);">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Quick Actions</h3>
      <div style="display:flex;gap:var(--sp-3);flex-wrap:wrap;">
        <a href="tel:${data.police.replace(/[^0-9+]/g, '')}" class="btn btn-primary" style="text-decoration:none;">📞 Call Police</a>
        <a href="tel:${data.ambulance.replace(/[^0-9+]/g, '')}" class="btn btn-ghost" style="text-decoration:none;">🚑 Call Ambulance</a>
        <button class="btn btn-ghost" id="copyEmergencyBtn">📋 Copy All Contacts</button>
      </div>
    </div>
  `;

  container.querySelector("#copyEmergencyBtn")?.addEventListener("click", () => {
    const text = `Emergency Contacts for ${state.trip.destName}:\nPolice: ${data.police}\nAmbulance: ${data.ambulance}\nFire: ${data.fire}\nEmbassies: ${Object.entries(data.embassy).map(([c, p]) => `${c}: ${p}`).join(', ')}`;
    navigator.clipboard.writeText(text).then(() => showToast("Emergency contacts copied!", "success"));
  });
}


/* ─────────────────────────────────────────────────────────────────────
   5. TIMEZONE CLOCK
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the timezone clock page with live time display and jet lag tips.
 * @param {Element} container - Page container element
 * @returns {Function} - Cleanup function that clears the clock interval
 */
export function renderTimezoneClock(container) {
  const dest = state.trip.destName || "";
  const departDate = state.trip.departDate;

  // Common timezone offsets (hours from UTC)
  const timezones = {
    "singapore": 8, "bali": 8, "jakarta": 7, "tokyo": 9, "osaka": 9,
    "paris": 1, "london": 0, "amsterdam": 1, "berlin": 1, "rome": 1,
    "new york": -5, "los angeles": -8, "chicago": -6,
    "dubai": 4, "bangkok": 7, "hong kong": 8, "sydney": 11,
    "mumbai": 5.5, "delhi": 5.5, "chennai": 5.5,
    "cairo": 2, "istanbul": 3, "moscow": 3,
    "rio de janeiro": -3, "mexico city": -6,
  };

  let offset = 0;
  const destLower = dest.toLowerCase();
  for (const [key, val] of Object.entries(timezones)) {
    if (destLower.includes(key)) { offset = val; break; }
  }

  const now = new Date();
  const utcHours = now.getUTCHours();
  const utcMinutes = now.getUTCMinutes();
  const destHours = (utcHours + offset + 24) % 24;
  const destMinutes = utcMinutes;

  const localHours = now.getHours();
  const localMinutes = now.getMinutes();

  const diff = offset - (-now.getTimezoneOffset() / 60);
  const diffSign = diff >= 0 ? '+' : '';
  const diffHours = Math.floor(Math.abs(diff));
  const diffMinutes = Math.round((Math.abs(diff) - diffHours) * 60);

  // Jet lag tips
  const jetLagTips = [];
  if (Math.abs(diff) >= 5) {
    jetLagTips.push("Severe jet lag expected. Start adjusting sleep 2-3 days before.");
    jetLagTips.push("Stay hydrated during the flight.");
    jetLagTips.push("Avoid caffeine after 2pm local time.");
    jetLagTips.push("Get sunlight exposure upon arrival to reset your clock.");
  } else if (Math.abs(diff) >= 2) {
    jetLagTips.push("Moderate jet lag. Adjust sleep schedule gradually.");
    jetLagTips.push("Stay hydrated and avoid heavy meals on arrival.");
  } else {
    jetLagTips.push("Minimal time difference — you should adjust quickly!");
  }

  container.innerHTML = `
    <div class="page-header">
      <h1>Timezone Clock</h1>
      <p class="subtitle">Live time at ${dest || 'your destination'}</p>
    </div>

    <div class="grid-2" style="margin-bottom:var(--sp-5);">
      <div class="groovy-card" style="text-align:center;padding:var(--sp-7);">
        <div style="font-family:var(--font-script);font-size:16px;color:var(--burnt-sienna-light);margin-bottom:var(--sp-2);">Your Time</div>
        <div id="localClock" style="font-family:var(--font-display);font-size:56px;color:var(--text-primary);">
          ${String(localHours).padStart(2, '0')}:${String(localMinutes).padStart(2, '0')}
        </div>
        <div style="font-family:var(--font-sans);font-size:13px;color:var(--text-muted);">UTC${now.getTimezoneOffset() <= 0 ? '+' : ''}${-now.getTimezoneOffset() / 60}</div>
      </div>

      <div class="groovy-card" style="text-align:center;padding:var(--sp-7);border-color:var(--teal-70s);">
        <div style="font-family:var(--font-script);font-size:16px;color:var(--teal-light);margin-bottom:var(--sp-2);">${dest || 'Destination'} Time</div>
        <div id="destClock" style="font-family:var(--font-display);font-size:56px;color:var(--teal-light);">
          ${String(destHours).padStart(2, '0')}:${String(destMinutes).padStart(2, '0')}
        </div>
        <div style="font-family:var(--font-sans);font-size:13px;color:var(--text-muted);">UTC${diffSign}${offset}</div>
      </div>
    </div>

    <div class="groovy-card" style="margin-bottom:var(--sp-5);">
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <div>
          <div style="font-family:var(--font-display);font-size:14px;color:var(--burnt-sienna-light);">Time Difference</div>
          <div style="font-family:var(--font-mono);font-size:24px;margin-top:var(--sp-2);">${diffSign}${diffHours}h${diffMinutes ? ' ' + diffMinutes + 'm' : ''}</div>
        </div>
        ${departDate ? `
        <div style="text-align:right;">
          <div style="font-family:var(--font-display);font-size:14px;color:var(--burnt-sienna-light);">Trip Starts</div>
          <div style="font-family:var(--font-mono);font-size:16px;margin-top:var(--sp-2);">${departDate}</div>
        </div>
        ` : ''}
      </div>
    </div>

    <div class="groovy-card">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Jet Lag Tips</h3>
      <div style="font-family:var(--font-sans);font-size:13px;color:var(--text-secondary);">
        ${jetLagTips.map(t => `<div style="margin-bottom:6px;">✈️ ${t}</div>`).join('')}
      </div>
    </div>
  `;

  // Update clocks every second
  const interval = setInterval(() => {
    const now = new Date();
    const localH = now.getHours();
    const localM = now.getMinutes();
    const localS = now.getSeconds();
    const destH = (now.getUTCHours() + offset + 24) % 24;
    const destM = now.getUTCMinutes();
    const destS = now.getUTCSeconds();

    const localEl = document.getElementById("localClock");
    const destEl = document.getElementById("destClock");
    if (localEl) localEl.textContent = `${String(localH).padStart(2, '0')}:${String(localM).padStart(2, '0')}:${String(localS).padStart(2, '0')}`;
    if (destEl) destEl.textContent = `${String(destH).padStart(2, '0')}:${String(destM).padStart(2, '0')}:${String(destS).padStart(2, '0')}`;
  }, 1000);

  return () => clearInterval(interval);
}


/* ─────────────────────────────────────────────────────────────────────
   6. SAVED PLACES / WISHLIST
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the saved places / wishlist page with search and category filters.
 * @param {Element} container - Page container element
 */
export function renderSavedPlaces(container) {
  if (!state.savedPlaces) state.savedPlaces = [];

  const places = state.savedPlaces;
  const categories = ["All", "Restaurants", "Attractions", "Hotels", "Shopping", "Nature", "Other"];
  let currentCategory = "All";

  container.innerHTML = `
    <div class="page-header">
      <h1>Saved Places</h1>
      <p class="subtitle">Your travel wishlist and bookmarked spots</p>
    </div>

    <div style="display:flex;gap:var(--sp-3);margin-bottom:var(--sp-5);flex-wrap:wrap;align-items:center;">
      <input class="input" id="placeSearch" placeholder="Search saved places..." style="flex:1;min-width:200px;" />
      <select class="input" id="placeCategoryFilter" style="max-width:160px;">
        ${categories.map(c => `<option value="${c}">${c}</option>`).join('')}
      </select>
    </div>

    <div id="placesGrid" class="grid-auto"></div>
    <div id="addPlaceForm" style="display:none;" class="groovy-card" style="margin-top:var(--sp-5);"></div>
  `;

  const grid = container.querySelector("#placesGrid");

  function renderPlaces() {
    const filter = container.querySelector("#placeSearch")?.value.toLowerCase() || "";
    const catFilter = container.querySelector("#placeCategoryFilter")?.value || "All";

    let filtered = places;
    if (filter) filtered = filtered.filter(p => p.name.toLowerCase().includes(filter) || (p.notes || "").toLowerCase().includes(filter));
    if (catFilter !== "All") filtered = filtered.filter(p => p.category === catFilter);

    grid.innerHTML = "";
    if (!filtered.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">
        <div class="icon">📍</div>
        <p>No saved places yet. Start exploring and save places you love!</p>
      </div>`;
      return;
    }

    filtered.forEach((place, idx) => {
      const card = el(`
        <div class="groovy-card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:var(--sp-2);">
            <h4 style="font-family:var(--font-display);font-size:15px;color:var(--burnt-sienna-light);">${place.name}</h4>
            <span class="badge badge-orange">${place.category || 'Other'}</span>
          </div>
          ${place.rating ? `<div style="font-family:var(--font-sans);font-size:12px;color:var(--mustard);margin-bottom:var(--sp-1);">⭐ ${place.rating}</div>` : ''}
          ${place.notes ? `<div style="font-family:var(--font-sans);font-size:12px;color:var(--text-secondary);margin-bottom:var(--sp-2);">${place.notes}</div>` : ''}
          ${place.destination ? `<div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);">📍 ${place.destination}</div>` : ''}
          <div style="display:flex;gap:var(--sp-2);margin-top:var(--sp-3);">
            <button class="btn btn-sm btn-ghost edit-place-btn" data-idx="${idx}">Edit</button>
            <button class="btn btn-sm btn-ghost delete-place-btn" data-idx="${idx}" style="color:var(--rust);">Delete</button>
          </div>
        </div>
      `);

      card.querySelector(".delete-place-btn").addEventListener("click", () => {
        places.splice(idx, 1);
        saveState();
        renderPlaces();
        showToast("Place removed.", "info");
      });

      card.querySelector(".edit-place-btn").addEventListener("click", () => {
        const newNotes = prompt("Notes:", place.notes || "");
        if (newNotes !== null) {
          place.notes = newNotes;
          saveState();
          renderPlaces();
        }
      });

      grid.appendChild(card);
    });
  }

  container.querySelector("#placeSearch")?.addEventListener("input", renderPlaces);
  container.querySelector("#placeCategoryFilter")?.addEventListener("change", renderPlaces);
  renderPlaces();
}

/**
 * Add a place to the saved places list.
 * @param {string} name - Place name
 * @param {string} [category="Other"] - Place category
 * @param {number|null} [rating=null] - Rating value
 * @param {string} [notes=""] - Notes
 * @param {string} [destination=""] - Destination city
 */
export function addSavedPlace(name, category = "Other", rating = null, notes = "", destination = "") {
  if (!state.savedPlaces) state.savedPlaces = [];
  state.savedPlaces.push({ name, category, rating, notes, destination, addedAt: new Date().toISOString() });
  saveState();
  showToast(`Saved "${name}" to places!`, "success");
}


/* ─────────────────────────────────────────────────────────────────────
   7. DOCUMENT VAULT
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the document vault page with add, upload, and delete functionality.
 * @param {Element} container - Page container element
 */
export function renderDocumentVault(container) {
  if (!state.documents) state.documents = [];

  const docs = state.documents;

  container.innerHTML = `
    <div class="page-header">
      <h1>Document Vault</h1>
      <p class="subtitle">Store boarding passes, confirmations, and travel documents</p>
    </div>

    <div style="display:flex;gap:var(--sp-3);margin-bottom:var(--sp-5);">
      <button class="btn btn-primary" id="addDocBtn">+ Add Document</button>
    </div>

    <div class="drop-zone" id="docDropZone" role="button" tabindex="0" aria-label="Drop document files here" style="margin-bottom:var(--sp-5);">
      <div class="drop-icon">📁</div>
      <div class="drop-text">Drop boarding passes, receipts, or documents here</div>
      <div class="drop-hint">or click Add Document above</div>
    </div>

    <div id="docsGrid" class="grid-auto"></div>
  `;

  const grid = container.querySelector("#docsGrid");

  function renderDocs() {
    grid.innerHTML = "";
    if (!docs.length) {
      grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">
        <div class="icon">📄</div>
        <p>No documents yet. Add boarding passes, hotel confirmations, or visa copies.</p>
      </div>`;
      return;
    }

    const typeIcons = {
      boarding: "✈️", hotel: "🏨", visa: "📋", insurance: "🛡️",
      ticket: "🎫", booking: "📝", other: "📄"
    };

    docs.forEach((doc, idx) => {
      const card = el(`
        <div class="groovy-card">
          <div style="display:flex;align-items:center;gap:var(--sp-3);margin-bottom:var(--sp-3);">
            <span style="font-size:24px;">${typeIcons[doc.type] || '📄'}</span>
            <div>
              <h4 style="font-family:var(--font-display);font-size:15px;color:var(--text-primary);">${doc.name}</h4>
              <div style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);text-transform:capitalize;">${doc.type || 'Document'}</div>
            </div>
          </div>
          ${doc.confirmation ? `<div style="font-family:var(--font-mono);font-size:12px;color:var(--teal-light);margin-bottom:var(--sp-2);">Ref: ${doc.confirmation}</div>` : ''}
          ${doc.date ? `<div style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);margin-bottom:var(--sp-2);">📅 ${doc.date}</div>` : ''}
          ${doc.notes ? `<div style="font-family:var(--font-sans);font-size:12px;color:var(--text-secondary);">${doc.notes}</div>` : ''}
          <div style="display:flex;gap:var(--sp-2);margin-top:var(--sp-3);">
            ${doc.content ? `<button class="btn btn-sm btn-ghost copy-doc-btn" data-idx="${idx}">📋 Copy</button>` : ''}
            <button class="btn btn-sm btn-ghost delete-doc-btn" data-idx="${idx}" style="color:var(--rust);">Delete</button>
          </div>
        </div>
      `);

      card.querySelector(".delete-doc-btn").addEventListener("click", () => {
        if (confirm(`Delete "${doc.name}"?`)) {
          docs.splice(idx, 1);
          saveState();
          renderDocs();
          showToast("Document deleted.", "info");
        }
      });

      card.querySelector(".copy-doc-btn")?.addEventListener("click", () => {
        navigator.clipboard.writeText(doc.content || doc.name).then(() => showToast("Copied!", "success"));
      });

      grid.appendChild(card);
    });
  }

  container.querySelector("#addDocBtn")?.addEventListener("click", () => {
    const modal = el(`
      <div class="modal-backdrop active" id="addDocModal">
        <div class="modal-content">
          <div class="modal-header"><h2>Add Document</h2><p>Store travel documents safely</p></div>
          <div class="modal-body">
            <div style="margin-bottom:12px;">
              <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Document Name</label>
              <input class="input" id="docName" placeholder="e.g. Flight to Singapore" />
            </div>
            <div style="margin-bottom:12px;">
              <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Type</label>
              <select class="input" id="docType">
                <option value="boarding">Boarding Pass</option>
                <option value="hotel">Hotel Confirmation</option>
                <option value="visa">Visa</option>
                <option value="insurance">Insurance</option>
                <option value="ticket">Ticket</option>
                <option value="booking">Booking</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div style="margin-bottom:12px;">
              <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Confirmation #</label>
              <input class="input" id="docConfirmation" placeholder="e.g. ABC123" />
            </div>
            <div style="margin-bottom:12px;">
              <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Date</label>
              <input class="input" type="date" id="docDate" />
            </div>
            <div style="margin-bottom:12px;">
              <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Content / Notes</label>
              <textarea class="input" id="docContent" rows="3" placeholder="Paste confirmation email, booking details, or notes..."></textarea>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:10px;">
              <button class="btn btn-ghost" id="docCancel">Cancel</button>
              <button class="btn btn-primary" id="docSave">Save Document</button>
            </div>
          </div>
        </div>
      </div>
    `);

    document.body.appendChild(modal);

    modal.querySelector("#docCancel").addEventListener("click", () => modal.remove());
    modal.addEventListener("click", (e) => { if (e.target === modal) modal.remove(); });

    modal.querySelector("#docSave").addEventListener("click", () => {
      const name = modal.querySelector("#docName").value.trim();
      if (!name) { showToast("Enter a document name.", "error"); return; }

      docs.push({
        name,
        type: modal.querySelector("#docType").value,
        confirmation: modal.querySelector("#docConfirmation").value.trim(),
        date: modal.querySelector("#docDate").value,
        content: modal.querySelector("#docContent").value.trim(),
        addedAt: new Date().toISOString()
      });

      saveState();
      modal.remove();
      renderDocs();
      showToast("Document saved!", "success");
    });
  });

  // Drag-and-drop file upload
  const dropZone = container.querySelector("#docDropZone");
  if (dropZone) {
    enableDragDrop(dropZone, (file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target.result;
        const name = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ") || "Uploaded File";
        const maxLen = 5000;
        docs.push({
          name,
          type: "other",
          confirmation: "",
          date: new Date().toISOString().slice(0, 10),
          content: content.length > maxLen ? content.slice(0, maxLen) + "..." : content,
          addedAt: new Date().toISOString(),
          fileName: file.name,
          fileSize: file.size,
        });
        saveState();
        renderDocs();
        showToast(`Uploaded "${file.name}"`, "success");
      };
      reader.readAsText(file);
    });

    dropZone.addEventListener("click", () => {
      container.querySelector("#addDocBtn")?.click();
    });
  }

  renderDocs();
}
