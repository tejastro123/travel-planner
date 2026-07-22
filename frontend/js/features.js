/* ═══════════════════════════════════════════════════════════════════
   FEATURES.JS — Calendar Export, Interactive Map, Photo Journal,
   Print View, Currency Converter
   ═══════════════════════════════════════════════════════════════════ */

import { state, saveState, $, el, api, showToast, money, daysBetween, escapeHtml, showSkeleton, setBoard, emptyRow, errorRow } from "./app.js";


/* ─────────────────────────────────────────────────────────────────────
   IndexedDB helper for photo journal (avoids bloating localStorage)
   ───────────────────────────────────────────────────────────────────── */
const PHOTO_DB_NAME = "getready-photos";
const PHOTO_STORE = "journal";
const PHOTO_DB_VERSION = 1;

/**
 * Open the IndexedDB photo journal database.
 * @returns {Promise<IDBDatabase>}
 */
function openPhotoDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(PHOTO_DB_NAME, PHOTO_DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(PHOTO_STORE)) {
        db.createObjectStore(PHOTO_STORE, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Store a photo record in IndexedDB.
 * @param {Object} photo - Photo record with id, day, dataUrl, caption, timestamp
 * @returns {Promise<void>}
 */
async function idbPut(photo) {
  const db = await openPhotoDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, "readwrite");
    tx.objectStore(PHOTO_STORE).put(photo);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Delete a photo record from IndexedDB by ID.
 * @param {string} id - Photo record ID
 * @returns {Promise<void>}
 */
async function idbDelete(id) {
  const db = await openPhotoDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, "readwrite");
    tx.objectStore(PHOTO_STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Retrieve all photo records from IndexedDB.
 * @returns {Promise<Array<Object>>}
 */
async function idbGetAll() {
  const db = await openPhotoDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(PHOTO_STORE, "readonly");
    const req = tx.objectStore(PHOTO_STORE).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Load all photos from IndexedDB, grouped by day.
 * @returns {Promise<Object<string, Array<Object>>>}
 */
async function loadPhotoJournalFromIDB() {
  try {
    const all = await idbGetAll();
    const grouped = {};
    all.forEach(p => {
      if (!grouped[p.day]) grouped[p.day] = [];
      grouped[p.day].push(p);
    });
    return grouped;
  } catch {
    return {};
  }
}


/* ─────────────────────────────────────────────────────────────────────
   1. CALENDAR EXPORT (.ics / Google Calendar)
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the calendar export page with ICS/Google/Outlook export options.
 * @param {Element} container - Page container element
 */
export function renderCalendarExport(container) {
  const itinerary = state.itinerary || {};
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);
  const hasItems = Object.values(itinerary).some(items => items.length > 0);

  container.innerHTML = `
    <div class="page-header">
      <h1>Calendar Export</h1>
      <p class="subtitle">Export your itinerary to any calendar app</p>
    </div>

    <div class="grid-2" style="margin-bottom:var(--sp-5);">
      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Export Options</h3>
        <div style="display:flex;flex-direction:column;gap:var(--sp-3);">
          <button class="btn btn-primary" id="exportICS" ${!hasItems ? 'disabled' : ''}>📅 Download .ics File</button>
          <button class="btn btn-ghost" id="exportGoogle" ${!hasItems ? 'disabled' : ''}>🔗 Open in Google Calendar</button>
          <button class="btn btn-ghost" id="exportOutlook" ${!hasItems ? 'disabled' : ''}>📧 Open in Outlook</button>
        </div>
        ${!hasItems ? '<p style="font-size:12px;color:var(--text-muted);margin-top:var(--sp-3);">Add items to your itinerary first</p>' : ''}
      </div>

      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Preview</h3>
        <div id="calendarPreview" style="max-height:300px;overflow-y:auto;"></div>
      </div>
    </div>

    <div class="groovy-card">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Calendar Feed</h3>
      <p style="font-family:var(--font-sans);font-size:13px;color:var(--text-secondary);margin-bottom:var(--sp-3);">
        Copy this URL to subscribe to your itinerary in any calendar app (auto-updates when you change your trip).
      </p>
      <div style="display:flex;gap:var(--sp-2);">
        <input class="input" id="calendarFeedUrl" readonly value="" style="flex:1;font-family:var(--font-mono);font-size:12px;" />
        <button class="btn btn-sm btn-ghost" id="copyFeedUrl">Copy</button>
      </div>
    </div>
  `;

  renderCalendarPreview(container);
  generateCalendarFeedUrl(container);

  container.querySelector("#exportICS")?.addEventListener("click", () => exportAsICS());
  container.querySelector("#exportGoogle")?.addEventListener("click", () => exportToGoogleCalendar());
  container.querySelector("#exportOutlook")?.addEventListener("click", () => exportToOutlook());
  container.querySelector("#copyFeedUrl")?.addEventListener("click", () => {
    const url = container.querySelector("#calendarFeedUrl")?.value;
    if (url) navigator.clipboard.writeText(url).then(() => showToast("URL copied!", "success"));
  });
}

/**
 * Render a preview of the calendar events in the specified container.
 * @param {Element} container - Page container element
 */
function renderCalendarPreview(container) {
  const preview = container.querySelector("#calendarPreview");
  if (!preview) return;

  const itinerary = state.itinerary || {};
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);

  if (!days.length || !Object.values(itinerary).some(i => i.length)) {
    preview.innerHTML = '<p style="font-size:13px;color:var(--text-muted);text-align:center;padding:var(--sp-4);">No events to preview</p>';
    return;
  }

  preview.innerHTML = "";
  days.forEach((date, idx) => {
    const items = itinerary[date] || [];
    if (!items.length) return;

    const dayEl = el(`<div style="margin-bottom:var(--sp-3);">
      <div style="font-family:var(--font-display);font-size:12px;color:var(--burnt-sienna-light);margin-bottom:4px;">Day ${idx + 1} — ${date}</div>
    </div>`);

    items.forEach(item => {
      const timeStr = item.timeSlot || "All Day";
      dayEl.appendChild(el(`<div style="padding:4px 8px;border-left:2px solid var(--border);margin-bottom:2px;font-family:var(--font-sans);font-size:12px;">
        <span style="color:var(--text-muted);">${timeStr}</span> — ${escapeHtml(item.title)}
        ${item.cost ? `<span style="color:var(--burnt-sienna-light);"> (${money(item.cost)})</span>` : ''}
      </div>`));
    });

    preview.appendChild(dayEl);
  });
}

/**
 * Generate a webcal feed URL for the current trip.
 * @param {Element} container - Page container element
 */
function generateCalendarFeedUrl(container) {
  const url = container.querySelector("#calendarFeedUrl");
  if (!url) return;
  // Generate a fake webcal URL (in production, this would be a real endpoint)
  const tripId = state.activeTripId || "current";
  url.value = `webcal://${window.location.host}/api/calendar/${tripId}.ics`;
}

/**
 * Generate the ICS calendar file content from the itinerary.
 * @returns {string} - ICS file content
 */
function generateICSContent() {
  const itinerary = state.itinerary || {};
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);
  const dest = state.trip.destName || "Trip";

  let ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//GetReady Trip Planner//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${dest} Itinerary`
  ];

  days.forEach((date, idx) => {
    const items = itinerary[date] || [];
    items.forEach(item => {
      const timeMap = { "Morning": "0900", "Afternoon": "1300", "Evening": "1800", "Night": "2100" };
      const time = timeMap[item.timeSlot] || "0900";
      const dtStart = date.replace(/-/g, "") + "T" + time + "00";
      const dtEnd = date.replace(/-/g, "") + "T" + String(parseInt(time) + 2).padStart(2, '0') + "0000";

      ics.push("BEGIN:VEVENT");
      ics.push(`DTSTART:${dtStart}`);
      ics.push(`DTEND:${dtEnd}`);
      ics.push(`SUMMARY:${item.title}`);
      ics.push(`DESCRIPTION:${item.tag || ''} | ${item.notes || ''} | Cost: ${money(item.cost || 0)}`);
      ics.push(`LOCATION:${dest}`);
      ics.push(`UID:${item.id || crypto.randomUUID()}@getreadytripplanner`);
      ics.push("END:VEVENT");
    });
  });

  ics.push("END:VCALENDAR");
  return ics.join("\r\n");
}

/**
 * Download the itinerary as an ICS file.
 */
function exportAsICS() {
  const content = generateICSContent();
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${state.trip.destName || "trip"}-itinerary.ics`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("Calendar file downloaded!", "success");
}

/**
 * Open Google Calendar with trip event details.
 */
function exportToGoogleCalendar() {
  const itinerary = state.itinerary || {};
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);
  const dest = state.trip.destName || "Trip";

  // Create a single event for the trip (Google Calendar doesn't support bulk import via URL)
  const firstDay = days[0] || new Date().toISOString().slice(0, 10);
  const lastDay = days[days.length - 1] || firstDay;
  const startDate = firstDay.replace(/-/g, "");
  const endDate = lastDay.replace(/-/g, "");

  const details = [];
  days.forEach((date, idx) => {
    const items = itinerary[date] || [];
    if (items.length) {
      details.push(`Day ${idx + 1} (${date}):`);
      items.forEach(item => {
        details.push(`- ${item.timeSlot || 'All Day'}: ${item.title}${item.cost ? ' (' + money(item.cost) + ')' : ''}`);
      });
    }
  });

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${dest} Trip`,
    dates: `${startDate}/${endDate}`,
    details: details.join("\n"),
    location: dest
  });

  window.open(`https://calendar.google.com/calendar/render?${params.toString()}`, "_blank");
  showToast("Opening Google Calendar...", "info");
}

/**
 * Open Outlook Calendar with trip event details.
 */
function exportToOutlook() {
  const itinerary = state.itinerary || {};
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);
  const dest = state.trip.destName || "Trip";

  const firstDay = days[0] || new Date().toISOString().slice(0, 10);
  const lastDay = days[days.length - 1] || firstDay;

  const details = [];
  days.forEach((date, idx) => {
    const items = itinerary[date] || [];
    if (items.length) {
      details.push(`Day ${idx + 1} (${date}):`);
      items.forEach(item => {
        details.push(`- ${item.timeSlot || 'All Day'}: ${item.title}`);
      });
    }
  });

  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    subject: `${dest} Trip`,
    startdt: firstDay,
    enddt: lastDay,
    body: details.join("\n"),
    location: dest
  });

  window.open(`https://outlook.live.com/calendar/0/?${params.toString()}`, "_blank");
  showToast("Opening Outlook Calendar...", "info");
}


/* ─────────────────────────────────────────────────────────────────────
   2. INTERACTIVE TRIP MAP
   ───────────────────────────────────────────────────────────────────── */
let tripMap = null;
let tripMarkers = [];
let tripRouteLine = null;

/**
 * Render the interactive trip map with markers for itinerary and saved places.
 * @param {Element} container - Page container element
 * @returns {Function} - Cleanup function that removes the map
 */
export function renderTripMap(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Trip Map</h1>
      <p class="subtitle">Visual overview of your entire itinerary</p>
    </div>

    <div style="display:flex;gap:var(--sp-3);margin-bottom:var(--sp-4);flex-wrap:wrap;">
      <button class="btn btn-sm btn-primary" id="mapFitBounds">Fit All Markers</button>
      <button class="btn btn-sm btn-ghost" id="mapToggleRoute">Toggle Route</button>
      <button class="btn btn-sm btn-ghost" id="mapToggleLabels">Toggle Labels</button>
      <div style="flex:1;"></div>
      <select class="input" id="mapFilter" style="max-width:160px;font-size:12px;">
        <option value="all">All Items</option>
        <option value="itinerary">Itinerary Only</option>
        <option value="places">Saved Places</option>
      </select>
    </div>

    <div id="tripMapEl" class="map-container" style="min-height:500px;"></div>

    <div class="grid-2" style="margin-top:var(--sp-4);">
      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:14px;margin-bottom:var(--sp-2);color:var(--burnt-sienna-light);">Itinerary Stops</h3>
        <div id="mapItineraryList" style="max-height:200px;overflow-y:auto;font-family:var(--font-sans);font-size:12px;"></div>
      </div>
      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:14px;margin-bottom:var(--sp-2);color:var(--burnt-sienna-light);">Saved Places</h3>
        <div id="mapPlacesList" style="max-height:200px;overflow-y:auto;font-family:var(--font-sans);font-size:12px;"></div>
      </div>
    </div>
  `;

  initTripMap(container);
  renderMapLists(container);

  container.querySelector("#mapFitBounds")?.addEventListener("click", () => fitAllMarkers());
  container.querySelector("#mapToggleRoute")?.addEventListener("click", () => toggleRoute());
  container.querySelector("#mapToggleLabels")?.addEventListener("click", () => toggleLabels());
  container.querySelector("#mapFilter")?.addEventListener("change", (e) => filterMapItems(e.target.value, container));

  return () => { if (tripMap) { tripMap.remove(); tripMap = null; } };
}

/**
 * Initialize the Leaflet map instance and add markers.
 * @param {Element} container - Page container element
 */
function initTripMap(container) {
  const mapEl = container.querySelector("#tripMapEl");
  if (!mapEl || tripMap) return;

  // Default to a nice world view, will be adjusted to fit markers
  tripMap = L.map(mapEl).setView([20, 0], 2);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18
  }).addTo(tripMap);

  addItineraryMarkers();
  addSavedPlaceMarkers();
  fitAllMarkers();
}

/**
 * Add circle markers for each itinerary item on the map.
 */
function addItineraryMarkers() {
  if (!tripMap) return;
  const itinerary = state.itinerary || {};
  const colorMap = { "Explore": "#6B8E23", "Dining": "#CC5500", "Stay": "#008080", "Event": "#E75480", "Transit": "#808000", "Activity": "#E1AD01" };

  Object.entries(itinerary).forEach(([date, items]) => {
    items.forEach(item => {
      let lat = item.lat;
      let lng = item.lng;

      // If no coordinates, try to geocode from title
      if (!lat || !lng) {
        // Use approximate coordinates based on destination
        const dest = (state.trip.destName || "").toLowerCase();
        const coords = getApproxCoords(dest);
        if (coords) { lat = coords.lat; lng = coords.lng; }
      }

      if (lat && lng) {
        const color = colorMap[item.tag] || "#CC5500";
        const marker = L.circleMarker([lat, lng], {
          radius: 8,
          fillColor: color,
          color: "#fff",
          weight: 2,
          opacity: 1,
          fillOpacity: 0.8
        }).addTo(tripMap);

        marker.bindPopup(`
          <div style="font-family:var(--font-sans);min-width:150px;">
            <div style="font-weight:600;margin-bottom:4px;">${escapeHtml(item.title)}</div>
            <div style="font-size:11px;color:var(--text-muted);">${date} · ${escapeHtml(item.timeSlot || 'All Day')}</div>
            <div style="font-size:11px;color:var(--text-muted);">${escapeHtml(item.tag || '')}</div>
            ${item.cost ? `<div style="font-size:12px;color:var(--terracotta);margin-top:4px;">${money(item.cost)}</div>` : ''}
          </div>
        `);

        marker.itemData = item;
        marker.itemDate = date;
        marker.itemType = "itinerary";
        tripMarkers.push(marker);
      }
    });
  });
}

/**
 * Add markers for each saved place on the map.
 */
function addSavedPlaceMarkers() {
  if (!tripMap) return;
  const places = state.savedPlaces || [];
  const catColors = { "Restaurants": "#CC5500", "Attractions": "#6B8E23", "Hotels": "#008080", "Shopping": "#E75480", "Nature": "#4E6B18", "Other": "#808000" };

  places.forEach(place => {
    if (place.lat && place.lng) {
      const color = catColors[place.category] || "#808000";
      const marker = L.marker([place.lat, place.lng], {
        icon: L.divIcon({
          className: 'custom-marker',
          html: `<div style="background:${color};width:24px;height:24px;border-radius:50%;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-size:12px;color:#fff;">📍</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        })
      }).addTo(tripMap);

      marker.bindPopup(`
        <div style="font-family:var(--font-sans);min-width:150px;">
          <div style="font-weight:600;margin-bottom:4px;">${escapeHtml(place.name)}</div>
          <div style="font-size:11px;color:var(--text-muted);">${escapeHtml(place.category || 'Other')}</div>
          ${place.rating ? `<div style="font-size:11px;color:var(--terracotta);">⭐ ${place.rating}</div>` : ''}
          ${place.notes ? `<div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${escapeHtml(place.notes)}</div>` : ''}
        </div>
      `);

      marker.itemData = place;
      marker.itemType = "place";
      tripMarkers.push(marker);
    }
  });
}

/**
 * Get approximate coordinates for a known destination.
 * @param {string} dest - Destination name (lowercase)
 * @returns {{lat: number, lng: number}|null}
 */
function getApproxCoords(dest) {
  const coords = {
    "singapore": { lat: 1.3521, lng: 103.8198 },
    "bali": { lat: -8.3405, lng: 115.0920 },
    "paris": { lat: 48.8566, lng: 2.3522 },
    "tokyo": { lat: 35.6762, lng: 139.6503 },
    "london": { lat: 51.5074, lng: -0.1278 },
    "new york": { lat: 40.7128, lng: -74.0060 },
    "dubai": { lat: 25.2048, lng: 55.2708 },
    "bangkok": { lat: 13.7563, lng: 100.5018 },
    "sydney": { lat: -33.8688, lng: 151.2093 },
    "rome": { lat: 41.9028, lng: 12.4964 },
    "barcelona": { lat: 41.3851, lng: 2.1734 },
    "amsterdam": { lat: 52.3676, lng: 4.9041 },
    "mumbai": { lat: 19.0760, lng: 72.8777 },
    "delhi": { lat: 28.7041, lng: 77.1025 },
  };

  for (const [key, val] of Object.entries(coords)) {
    if (dest.includes(key)) return val;
  }
  return null;
}

/**
 * Zoom the map to fit all markers within view.
 */
function fitAllMarkers() {
  if (!tripMap || !tripMarkers.length) return;
  const group = L.featureGroup(tripMarkers);
  tripMap.fitBounds(group.getBounds().pad(0.1));
}

/**
 * Toggle the route line connecting all markers on the map.
 */
function toggleRoute() {
  if (!tripMap) return;

  if (tripRouteLine) {
    tripMap.removeLayer(tripRouteLine);
    tripRouteLine = null;
    return;
  }

  const coords = tripMarkers
    .filter(m => m.getLatLng)
    .map(m => {
      const ll = m.getLatLng();
      return [ll.lat, ll.lng];
    });

  if (coords.length >= 2) {
    tripRouteLine = L.polyline(coords, {
      color: '#CC5500',
      weight: 3,
      opacity: 0.7,
      dashArray: '8, 8'
    }).addTo(tripMap);
  }
}

/**
 * Toggle open/close all marker popups (labels).
 */
function toggleLabels() {
  tripMarkers.forEach(m => {
    if (m.getPopup() && m.isPopupOpen()) {
      m.closePopup();
    } else if (m.getPopup()) {
      m.openPopup();
    }
  });
}

/**
 * Filter map markers by type (all, itinerary, places).
 * @param {string} filter - Filter value (all|itinerary|places)
 * @param {Element} container - Page container element
 */
function filterMapItems(filter, container) {
  tripMarkers.forEach(m => {
    if (filter === "all") {
      tripMap.addLayer(m);
    } else if (filter === "itinerary" && m.itemType === "itinerary") {
      tripMap.addLayer(m);
    } else if (filter === "places" && m.itemType === "place") {
      tripMap.addLayer(m);
    } else {
      tripMap.removeLayer(m);
    }
  });
}

/**
 * Render the itinerary and saved places sidebar lists.
 * @param {Element} container - Page container element
 */
function renderMapLists(container) {
  const itineraryList = container.querySelector("#mapItineraryList");
  const placesList = container.querySelector("#mapPlacesList");

  const itinerary = state.itinerary || {};
  const places = state.savedPlaces || [];

  if (itineraryList) {
    itineraryList.innerHTML = "";
    const allItems = [];
    Object.entries(itinerary).forEach(([date, items]) => {
      items.forEach(item => allItems.push({ ...item, date }));
    });

    if (allItems.length) {
      allItems.forEach(item => {
        itineraryList.appendChild(el(`<div style="padding:4px 0;border-bottom:1px solid var(--border);">${escapeHtml(item.title)} <span style="color:var(--text-muted);">(${escapeHtml(item.date)})</span></div>`));
      });
    } else {
      itineraryList.innerHTML = '<p style="color:var(--text-muted);padding:8px 0;">No itinerary items</p>';
    }
  }

  if (placesList) {
    placesList.innerHTML = "";
    if (places.length) {
      places.forEach(p => {
        placesList.appendChild(el(`<div style="padding:4px 0;border-bottom:1px solid var(--border);">${escapeHtml(p.name)} <span style="color:var(--text-muted);">(${escapeHtml(p.category || 'Other')})</span></div>`));
      });
    } else {
      placesList.innerHTML = '<p style="color:var(--text-muted);padding:8px 0;">No saved places</p>';
    }
  }
}


/* ─────────────────────────────────────────────────────────────────────
   3. PHOTO JOURNAL
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the photo journal page with upload and grid display.
 * @param {Element} container - Page container element
 * @returns {Promise<void>}
 */
export async function renderPhotoJournal(container) {
  container.innerHTML = '<div style="text-align:center;padding:40px;color:var(--text-muted);">Loading photo journal...</div>';
  const photos = await loadPhotoJournalFromIDB();
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);

  container.innerHTML = `
    <div class="page-header">
      <h1>Photo Journal</h1>
      <p class="subtitle">Capture memories from your trip</p>
    </div>

    <div class="groovy-card" style="margin-bottom:var(--sp-5);">
      <div style="display:flex;gap:var(--sp-3);align-items:center;flex-wrap:wrap;">
        <input class="input" type="file" id="photoUpload" accept="image/*" multiple style="display:none;" />
        <button class="btn btn-primary" id="photoUploadBtn">📷 Add Photos</button>
        <select class="input" id="photoDaySelect" style="max-width:200px;">
          ${days.map((d, i) => `<option value="${d}">Day ${i + 1} — ${d}</option>`).join('')}
        </select>
        <input class="input" id="photoCaption" placeholder="Caption (optional)" style="flex:1;min-width:200px;" />
      </div>
    </div>

    <div id="photoJournalGrid" class="grid-auto"></div>
  `;

  renderPhotoGrid(container, photos);

  container.querySelector("#photoUploadBtn")?.addEventListener("click", () => {
    container.querySelector("#photoUpload")?.click();
  });

  container.querySelector("#photoUpload")?.addEventListener("change", (e) => {
    handlePhotoUpload(e, container);
  });
}

/**
 * Handle photo file upload and save to IndexedDB.
 * @param {Event} e - File input change event
 * @param {Element} container - Page container element
 */
function handlePhotoUpload(e, container) {
  const files = Array.from(e.target.files);
  if (!files.length) return;

  const day = container.querySelector("#photoDaySelect")?.value;
  const caption = container.querySelector("#photoCaption")?.value.trim() || "";

  if (!day) {
    showToast("Select a day first.", "error");
    return;
  }

  files.forEach(file => {
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const photo = {
        id: crypto.randomUUID(),
        day: day,
        dataUrl: ev.target.result,
        caption: caption || file.name,
        timestamp: new Date().toISOString()
      };
      await idbPut(photo);
      renderPhotoGrid(container);
      showToast("Photo added!", "success");
    };
    reader.readAsDataURL(file);
  });

  // Reset inputs
  e.target.value = "";
  const captionInput = container.querySelector("#photoCaption");
  if (captionInput) captionInput.value = "";
}

/**
 * Render the photo grid grouped by day.
 * @param {Element} container - Page container element
 * @param {Object<string, Array<Object>>} [photos] - Photos grouped by day
 * @returns {Promise<void>}
 */
async function renderPhotoGrid(container, photos) {
  const grid = container.querySelector("#photoJournalGrid");
  if (!grid) return;

  if (!photos) photos = await loadPhotoJournalFromIDB();
  grid.innerHTML = "";

  const allDays = Object.keys(photos).sort();
  if (!allDays.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">
      <div class="icon">📷</div>
      <p>No photos yet. Start capturing memories!</p>
    </div>`;
    return;
  }

  allDays.forEach(day => {
    const dayPhotos = photos[day] || [];
    if (!dayPhotos.length) return;

    const daySection = el(`<div style="margin-bottom:var(--sp-5);">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">${day}</h3>
      <div class="grid-4" id="photos-${day}"></div>
    </div>`);

    const photoGrid = daySection.querySelector(`#photos-${day}`);
    dayPhotos.forEach((photo, idx) => {
      const photoCard = el(`
        <div class="groovy-card" style="padding:var(--sp-2);cursor:pointer;">
          <img src="${photo.dataUrl}" alt="${escapeHtml(photo.caption)}" loading="lazy" style="width:100%;height:140px;object-fit:cover;border-radius:var(--radius-sm);margin-bottom:var(--sp-2);" />
          <div style="font-family:var(--font-sans);font-size:11px;color:var(--text-secondary);padding:0 var(--sp-1);">${escapeHtml(photo.caption)}</div>
          <button class="delete-photo-btn" style="position:absolute;top:8px;right:8px;background:rgba(0,0,0,0.6);border:none;color:white;width:24px;height:24px;border-radius:50%;cursor:pointer;font-size:12px;">×</button>
        </div>
      `);

      photoCard.style.position = "relative";
      photoCard.querySelector(".delete-photo-btn").addEventListener("click", async (e) => {
        e.stopPropagation();
        if (confirm("Delete this photo?")) {
          await idbDelete(photo.id);
          renderPhotoGrid(container);
          showToast("Photo deleted.", "info");
        }
      });

      photoGrid.appendChild(photoCard);
    });

    grid.appendChild(daySection);
  });
}


/* ─────────────────────────────────────────────────────────────────────
   4. PRINT-FRIENDLY ITINERARY
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the print-friendly itinerary page with preview and PDF options.
 * @param {Element} container - Page container element
 */
export function renderPrintItinerary(container) {
  const itinerary = state.itinerary || {};
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);

  container.innerHTML = `
    <div class="page-header">
      <h1>Print Itinerary</h1>
      <p class="subtitle">Clean, printable view of your trip</p>
    </div>

    <div style="display:flex;gap:var(--sp-3);margin-bottom:var(--sp-5);">
      <button class="btn btn-primary" id="printBtn">🖨️ Print / Save as PDF</button>
      <button class="btn btn-ghost" id="printPreviewBtn">👁️ Preview</button>
    </div>

    <div id="printContent" class="groovy-card" style="padding:var(--sp-6);"></div>
  `;

  renderPrintContent(container);

  container.querySelector("#printBtn")?.addEventListener("click", () => {
    window.print();
  });

  container.querySelector("#printPreviewBtn")?.addEventListener("click", () => {
    const content = container.querySelector("#printContent")?.innerHTML;
    const printWindow = window.open("", "_blank");
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>${state.trip.destName || 'Trip'} Itinerary</title>
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #333; max-width: 800px; margin: 0 auto; }
          h1 { color: #CC5500; border-bottom: 2px solid #CC5500; padding-bottom: 10px; }
          h2 { color: #6B8E23; margin-top: 30px; }
          .day-header { background: #f5f5f5; padding: 8px 12px; border-left: 4px solid #CC5500; margin: 20px 0 10px; font-weight: bold; }
          .item { padding: 6px 0 6px 16px; border-bottom: 1px dashed #ddd; }
          .item-time { color: #888; font-size: 12px; }
          .item-cost { color: #CC5500; font-weight: bold; }
          .item-tag { background: #f0f0f0; padding: 2px 6px; border-radius: 3px; font-size: 11px; margin-left: 8px; }
          .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #888; }
        </style>
      </head>
      <body>
        <h1>✈️ ${state.trip.destName || 'Trip'} Itinerary</h1>
        <p><strong>Dates:</strong> ${state.trip.departDate || 'TBD'} to ${state.trip.returnDate || 'TBD'}</p>
        <p><strong>Travelers:</strong> ${state.trip.travelers || 2}</p>
        ${content}
        <div class="footer">Generated by GetReady Trip Planner • ${new Date().toLocaleDateString()}</div>
      </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  });
}

/**
 * Render the printable itinerary content with budget summary.
 * @param {Element} container - Page container element
 */
function renderPrintContent(container) {
  const content = container.querySelector("#printContent");
  if (!content) return;

  const itinerary = state.itinerary || {};
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);

  if (!days.length) {
    content.innerHTML = '<p style="text-align:center;color:var(--text-muted);">Set trip dates to generate a printable itinerary</p>';
    return;
  }

  let html = `
    <div style="text-align:center;margin-bottom:var(--sp-6);">
      <h2 style="font-family:var(--font-display);font-size:28px;color:var(--burnt-sienna-light);margin-bottom:var(--sp-2);">${state.trip.destName || 'My Trip'}</h2>
      <div style="font-family:var(--font-sans);font-size:14px;color:var(--text-secondary);">
        ${state.trip.fromCode ? state.trip.fromCode + ' → ' : ''}${state.trip.toCode || ''} · 
        ${state.trip.departDate || 'TBD'} to ${state.trip.returnDate || 'TBD'} · 
        ${state.trip.travelers || 2} travelers
      </div>
      <div style="font-family:var(--font-script);font-size:16px;color:var(--text-muted);margin-top:var(--sp-2);">Vibe: ${state.trip.vibe || 'Relaxed'}</div>
    </div>
  `;

  days.forEach((date, idx) => {
    const items = itinerary[date] || [];
    html += `<div class="day-header">Day ${idx + 1} — ${date}</div>`;

    if (items.length) {
      const sorted = [...items].sort((a, b) => {
        const order = { "Morning": 0, "Afternoon": 1, "Evening": 2, "Night": 3 };
        return (order[a.timeSlot] || 0) - (order[b.timeSlot] || 0);
      });

      sorted.forEach(item => {
        html += `
          <div class="item">
            <span class="item-time">[${escapeHtml(item.timeSlot || 'All Day')}]</span>
            <strong>${escapeHtml(item.title)}</strong>
            <span class="item-tag">${escapeHtml(item.tag || 'Activity')}</span>
            ${item.cost ? `<span class="item-cost"> — ${money(item.cost)}</span>` : ''}
            ${item.notes ? `<div style="font-size:12px;color:var(--text-muted);margin-top:2px;">${escapeHtml(item.notes)}</div>` : ''}
          </div>
        `;
      });
    } else {
      html += '<div class="item" style="color:#999;font-style:italic;">No activities planned</div>';
    }
  });

  // Budget summary
  const totalCost = Object.values(itinerary).flat().reduce((sum, item) => sum + (item.cost || 0), 0);
  if (totalCost > 0) {
    html += `
      <div style="margin-top:var(--sp-6);padding:var(--sp-4);background:#f9f9f9;border-radius:8px;">
        <h3 style="font-family:var(--font-display);font-size:18px;margin-bottom:var(--sp-2);">Budget Summary</h3>
        <div style="font-family:var(--font-sans);font-size:14px;">
          Total Estimated Cost: <strong style="color:var(--terracotta);">${money(totalCost)}</strong>
          ${state.trip.travelers > 1 ? `<span style="color:var(--text-muted);"> (${money(totalCost / state.trip.travelers)} per person)</span>` : ''}
        </div>
      </div>
    `;
  }

  content.innerHTML = html;
}


/* ─────────────────────────────────────────────────────────────────────
   5. CURRENCY CONVERTER WIDGET
   ───────────────────────────────────────────────────────────────────── */
/**
 * Initialize the currency converter widget in the navbar.
 */
export function initCurrencyConverter() {
  // Add to header
  const actions = $(".navbar-actions");
  if (!actions || $("#currencyWidget")) return;

  const SYM = { USD: "$", INR: "₹", EUR: "€", GBP: "£", SGD: "S$", JPY: "¥", AUD: "A$", CAD: "C$", CHF: "CHF ", THB: "฿", AED: "د.إ", IDR: "Rp", CNY: "¥", KRW: "₩", MXN: "MX$", NZD: "NZ$", SEK: "kr", ZAR: "R" };
  function fmt(n, cur) {
    if (n == null || isNaN(n)) return "—";
    return (SYM[cur] || cur + " ") + Number(n).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  }

  const widget = el(`
    <div id="currencyWidget" style="display:flex;align-items:center;gap:6px;font-family:var(--font-sans);font-size:12px;">
      <input id="currencyInput" type="number" value="100" style="width:60px;padding:4px 6px;background:var(--bg-input);border:1px solid var(--border);border-radius:6px;font-size:11px;color:var(--text-primary);" />
      <select id="currencyFrom" style="padding:4px 6px;background:var(--bg-input);border:1px solid var(--border);border-radius:6px;font-size:11px;color:var(--text-primary);">
        <option value="USD">USD</option>
        <option value="INR">INR</option>
        <option value="EUR">EUR</option>
        <option value="GBP">GBP</option>
        <option value="SGD">SGD</option>
        <option value="JPY">JPY</option>
        <option value="AUD">AUD</option>
        <option value="CAD">CAD</option>
        <option value="CHF">CHF</option>
        <option value="THB">THB</option>
        <option value="AED">AED</option>
        <option value="CNY">CNY</option>
        <option value="KRW">KRW</option>
      </select>
      <span style="color:var(--text-muted);">→</span>
      <select id="currencyTo" style="padding:4px 6px;background:var(--bg-input);border:1px solid var(--border);border-radius:6px;font-size:11px;color:var(--text-primary);">
        <option value="USD">USD</option>
        <option value="INR" selected>INR</option>
        <option value="EUR">EUR</option>
        <option value="GBP">GBP</option>
        <option value="SGD">SGD</option>
        <option value="JPY">JPY</option>
        <option value="AUD">AUD</option>
        <option value="CAD">CAD</option>
        <option value="CHF">CHF</option>
        <option value="THB">THB</option>
        <option value="AED">AED</option>
        <option value="CNY">CNY</option>
        <option value="KRW">KRW</option>
      </select>
      <span id="currencyResult" style="font-weight:600;color:var(--terracotta);min-width:60px;">—</span>
    </div>
  `);

  // Insert before theme toggle
  const themeBtn = actions.querySelector("#themeToggle");
  if (themeBtn) {
    actions.insertBefore(widget, themeBtn);
  } else {
    actions.appendChild(widget);
  }

  // Bind events
  const input = widget.querySelector("#currencyInput");
  const from = widget.querySelector("#currencyFrom");
  const to = widget.querySelector("#currencyTo");
  const result = widget.querySelector("#currencyResult");

  const updateGlobalCurrency = async () => {
    const toCur = to?.value || "INR";
    if (toCur === "USD" || toCur === state.currency) return;
    try {
      const data = await api("/api/currency/convert", { from_currency: "USD", to_currency: toCur });
      state.currency = toCur;
      state.currencyRate = data.rate;
      saveState();
    } catch {}
  };

  const convert = async () => {
    const amount = parseFloat(input?.value) || 0;
    const fromCur = from?.value || "USD";
    const toCur = to?.value || "INR";

    if (fromCur === toCur) {
      result.textContent = fmt(amount, fromCur);
      return;
    }

    try {
      const data = await api("/api/currency/convert", { from_currency: fromCur, to_currency: toCur });
      const converted = amount * data.rate;
      result.textContent = fmt(converted, toCur);
    } catch (e) {
      result.textContent = "—";
    }
  };

  input?.addEventListener("input", convert);
  from?.addEventListener("change", () => { convert(); updateGlobalCurrency(); });
  to?.addEventListener("change", () => { convert(); updateGlobalCurrency(); });

  // Initial conversion
  convert();

  // Auto-detect destination currency
  detectDestinationCurrency();
}

/**
 * Auto-detect the destination currency based on trip destination and update the widget.
 * @returns {Promise<void>}
 */
async function detectDestinationCurrency() {
  const curResult = $("#currencyResult");
  if (curResult) curResult.textContent = "Loading...";
  const dest = (state.trip.destName || "").toLowerCase();
  const currencyMap = {
    "singapore": "SGD", "bali": "IDR", "indonesia": "IDR", "paris": "EUR", "france": "EUR",
    "tokyo": "JPY", "japan": "JPY", "london": "GBP", "uk": "GBP", "australia": "AUD",
    "canada": "CAD", "dubai": "AED", "thailand": "THB", "india": "INR"
  };

  for (const [key, currency] of Object.entries(currencyMap)) {
    if (dest.includes(key)) {
      const toSelect = $("#currencyTo");
      if (toSelect) {
        toSelect.value = currency;
        toSelect.dispatchEvent(new Event("change"));
      }
      break;
    }
  }
}

/**
 * Render the full currency converter page.
 * @param {Element} container - Page container element
 */
export function renderCurrencyPage(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Currency Converter</h1>
      <p class="subtitle">Real-time exchange rates for your trip</p>
    </div>

    <div class="groovy-card" style="max-width:500px;margin:0 auto var(--sp-6);">
      <div style="display:flex;gap:var(--sp-3);align-items:center;margin-bottom:var(--sp-4);">
        <div style="flex:1;">
          <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Amount</label>
          <input class="input" id="convertAmount" type="number" value="100" />
        </div>
        <div style="flex:1;">
          <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">From</label>
          <select class="input" id="convertFrom">
            <option value="USD">USD — US Dollar</option>
            <option value="INR">INR — Indian Rupee</option>
            <option value="EUR">EUR — Euro</option>
            <option value="GBP">GBP — British Pound</option>
            <option value="SGD">SGD — Singapore Dollar</option>
            <option value="JPY">JPY — Japanese Yen</option>
            <option value="AUD">AUD — Australian Dollar</option>
            <option value="CAD">CAD — Canadian Dollar</option>
            <option value="CHF">CHF — Swiss Franc</option>
            <option value="THB">THB — Thai Baht</option>
            <option value="AED">AED — UAE Dirham</option>
            <option value="IDR">IDR — Indonesian Rupiah</option>
            <option value="CNY">CNY — Chinese Yuan</option>
            <option value="KRW">KRW — South Korean Won</option>
            <option value="MXN">MXN — Mexican Peso</option>
            <option value="NZD">NZD — New Zealand Dollar</option>
            <option value="SEK">SEK — Swedish Krona</option>
            <option value="ZAR">ZAR — South African Rand</option>
          </select>
        </div>
      </div>
      <div style="text-align:center;margin:var(--sp-4) 0;">
        <button class="btn btn-ghost" id="swapCurrencies" style="font-size:20px;">⇅</button>
      </div>
      <div style="display:flex;gap:var(--sp-3);align-items:center;margin-bottom:var(--sp-4);">
        <div style="flex:1;">
          <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">To</label>
          <select class="input" id="convertTo">
            <option value="USD">USD — US Dollar</option>
            <option value="INR" selected>INR — Indian Rupee</option>
            <option value="EUR">EUR — Euro</option>
            <option value="GBP">GBP — British Pound</option>
            <option value="SGD">SGD — Singapore Dollar</option>
            <option value="JPY">JPY — Japanese Yen</option>
            <option value="AUD">AUD — Australian Dollar</option>
            <option value="CAD">CAD — Canadian Dollar</option>
            <option value="CHF">CHF — Swiss Franc</option>
            <option value="THB">THB — Thai Baht</option>
            <option value="AED">AED — UAE Dirham</option>
            <option value="IDR">IDR — Indonesian Rupiah</option>
            <option value="CNY">CNY — Chinese Yuan</option>
            <option value="KRW">KRW — South Korean Won</option>
            <option value="MXN">MXN — Mexican Peso</option>
            <option value="NZD">NZD — New Zealand Dollar</option>
            <option value="SEK">SEK — Swedish Krona</option>
            <option value="ZAR">ZAR — South African Rand</option>
          </select>
        </div>
      </div>
      <div style="text-align:center;padding:var(--sp-5);background:var(--bg-secondary);border-radius:var(--radius-lg);">
        <div style="font-family:var(--font-sans);font-size:13px;color:var(--text-muted);margin-bottom:var(--sp-2);">Converted Amount</div>
        <div id="convertResult" style="font-family:var(--font-display);font-size:36px;color:var(--burnt-sienna-light);">—</div>
        <div id="convertRate" style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted);margin-top:var(--sp-2);"></div>
      </div>
    </div>

    <div class="groovy-card">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Quick Reference</h3>
      <div id="quickRates" class="grid-4"></div>
    </div>
  `;

  const amountEl = container.querySelector("#convertAmount");
  const fromEl = container.querySelector("#convertFrom");
  const toEl = container.querySelector("#convertTo");
  const resultEl = container.querySelector("#convertResult");
  const rateEl = container.querySelector("#convertRate");

  const SYM = { USD: "$", INR: "₹", EUR: "€", GBP: "£", SGD: "S$", JPY: "¥", AUD: "A$", CAD: "C$", THB: "฿", AED: "د.إ", IDR: "Rp", CNY: "¥", KRW: "₩", MXN: "MX$", CHF: "CHF ", SEK: "kr", NZD: "NZ$", ZAR: "R" };
  function fmt(n, cur) {
    if (n == null || isNaN(n)) return "—";
    return (SYM[cur] || cur + " ") + Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  const convert = async () => {
    const amount = parseFloat(amountEl?.value) || 0;
    const from = fromEl?.value || "USD";
    const to = toEl?.value || "INR";

    if (from === to) {
      resultEl.textContent = fmt(amount, from);
      rateEl.textContent = "1:1 ratio";
      return;
    }

    try {
      const data = await api("/api/currency/convert", { from_currency: from, to_currency: to });
      const converted = amount * data.rate;
      resultEl.textContent = fmt(converted, to);
      rateEl.textContent = `1 ${from} = ${data.rate.toFixed(4)} ${to}`;
    } catch (e) {
      resultEl.textContent = "—";
      rateEl.textContent = "Rate unavailable";
    }
  };

  amountEl?.addEventListener("input", convert);
  fromEl?.addEventListener("change", convert);
  toEl?.addEventListener("change", convert);

  container.querySelector("#swapCurrencies")?.addEventListener("click", () => {
    const temp = fromEl.value;
    fromEl.value = toEl.value;
    toEl.value = temp;
    convert();
  });

  convert();

  // Quick reference rates
  renderQuickRates(container).catch(() => showToast("Failed to load quick rates.", "error"));
}

/**
 * Render quick reference exchange rate cards.
 * @param {Element} container - Page container element
 * @returns {Promise<void>}
 */
async function renderQuickRates(container) {
  const quickRates = container.querySelector("#quickRates");
  if (!quickRates) return;

  const pairs = [
    ["USD", "INR"], ["USD", "EUR"], ["USD", "GBP"], ["USD", "SGD"],
    ["USD", "JPY"], ["EUR", "GBP"], ["USD", "AUD"], ["USD", "CAD"],
    ["USD", "THB"], ["USD", "AED"], ["USD", "CHF"], ["USD", "CNY"]
  ];

  quickRates.innerHTML = pairs.map(() => `
    <div style="padding:var(--sp-3);background:var(--bg-secondary);border-radius:var(--radius);text-align:center;">
      <div style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted);">Loading...</div>
      <div class="skeleton-line" style="width:60%;height:16px;margin:4px auto 0;"></div>
    </div>
  `).join('');
  const results = await Promise.allSettled(
    pairs.map(([from, to]) =>
      api("/api/currency/convert", { from_currency: from, to_currency: to })
        .then(data => ({ from, to, rate: data.rate }))
    )
  );
  quickRates.innerHTML = "";
  results.forEach(r => {
    if (r.status === "fulfilled") {
      const { from, to, rate } = r.value;
      quickRates.appendChild(el(`
        <div style="padding:var(--sp-3);background:var(--bg-secondary);border-radius:var(--radius);text-align:center;">
          <div style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted);">${from} → ${to}</div>
          <div style="font-family:var(--font-display);font-size:16px;color:var(--terracotta);margin-top:4px;">${rate < 1 ? rate.toFixed(4) : rate.toFixed(2)}</div>
        </div>
      `));
    } else {
      const [from, to] = pairs[results.indexOf(r)];
      quickRates.appendChild(errorRow(`Rate unavailable for ${from} → ${to}`));
    }
  });
}
