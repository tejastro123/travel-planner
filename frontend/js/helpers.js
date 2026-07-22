/* ═══════════════════════════════════════════════════════════════════
   HELPERS.JS — Shared functions used across multiple pages
   ═══════════════════════════════════════════════════════════════════ */

import { state, saveState, $, el, api, showToast, money, daysBetween } from "./app.js";

/* ── Deep clone helper ── */
/**
 * Deep clone an object via JSON serialization.
 * @template T
 * @param {T} obj - Object to clone
 * @returns {T|null} - Deep cloned object or null
 */
export function jsonCopy(obj) {
  return obj ? JSON.parse(JSON.stringify(obj)) : null;
}

/* ── Visa requirements ── */
/**
 * Check and display visa requirements banner for a destination.
 * @param {string} dest - Destination name
 */
export function checkVisaRequirements(dest) {
  const banner = document.getElementById("visaBanner");
  if (!dest || !banner) { if (banner) banner.classList.add("hidden"); return; }
  const d = dest.toLowerCase();
  let note = "";
  if (d.includes("singapore")) note = "SG Arrival Card (SGAC) must be submitted online 3 days before entry. Visa-free for up to 30 days for many passport holders.";
  else if (d.includes("bali") || d.includes("indonesia")) note = "Visa on Arrival (VoA) required for tourism (~USD 35). Tourism tax (IDR 150k) also applies.";
  else if (d.includes("paris") || d.includes("france") || d.includes("europe")) note = "ETIAS authorization or Schengen Visa required. Up to 90 days in any 180-day period.";
  else if (d.includes("tokyo") || d.includes("japan")) note = "Visa-free 90 days for US, Canada, EU, UK, and Australia passport holders.";
  else if (d.includes("london") || d.includes("uk")) note = "Electronic Travel Authorisation (ETA) required for certain citizens. Visa-free up to 6 months for US/EU.";

  if (note) { banner.textContent = note; banner.classList.remove("hidden"); }
  else { banner.classList.add("hidden"); }
}

/* ── Add to itinerary (opens modal or adds directly) ── */
/**
 * Add an item directly to the itinerary on the first available day.
 * @param {string} tag - Item category tag
 * @param {string} title - Item title
 * @param {number} [cost=0] - Cost amount
 * @param {number|null} [lat=null] - Latitude coordinate
 * @param {number|null} [lng=null] - Longitude coordinate
 * @param {string} [timeSlot="Morning"] - Time slot (Morning|Afternoon|Evening|Night)
 * @returns {boolean} - Whether the item was added
 */
export function addToItinerary(tag, title, cost = 0, lat = null, lng = null, timeSlot = "Morning") {
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);
  if (!days.length) {
    showToast("Set trip dates first to add itinerary items.", "error");
    return false;
  }

  // Simple add to first available day in the given slot
  const targetDay = days[0];
  if (!state.itinerary[targetDay]) state.itinerary[targetDay] = [];

  state.itinerary[targetDay].push({
    id: crypto.randomUUID(),
    tag,
    title,
    cost: cost || 0,
    timeSlot,
    notes: "",
    duration: null,
    lat: lat ? parseFloat(lat) : null,
    lng: lng ? parseFloat(lng) : null
  });

  saveState();
  showToast(`Added "${title}" to ${targetDay} (${timeSlot})`);
  return true;
}

/* ── Add to itinerary with day/slot picker modal ── */
/**
 * Show a modal to add an itinerary item with day/slot/cost selection.
 * @param {string} tag - Item category tag
 * @param {string} title - Item title
 * @param {number} [cost=0] - Default cost amount
 * @param {number|null} [lat=null] - Latitude coordinate
 * @param {number|null} [lng=null] - Longitude coordinate
 */
export function addToItineraryPrompt(tag, title, cost = 0, lat = null, lng = null) {
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);
  if (!days.length) {
    showToast("Set trip dates first.", "error");
    return;
  }

  // Create a lightweight inline picker
  const picker = el(`
    <div class="modal-backdrop active" id="quickAddModal">
      <div class="modal-content glass" style="max-width:380px;">
        <div class="modal-header"><h2>Add to Itinerary</h2><p>${title}</p></div>
        <div class="modal-body">
          <div style="margin-bottom:12px;">
            <label class="sub-label">Day</label>
            <select class="input" id="quickAddDay"></select>
          </div>
          <div style="margin-bottom:12px;">
            <label class="sub-label">Time Slot</label>
            <select class="input" id="quickAddSlot">
              <option value="Morning">Morning</option>
              <option value="Afternoon">Afternoon</option>
              <option value="Evening">Evening</option>
              <option value="Night">Night</option>
            </select>
          </div>
          <div style="margin-bottom:16px;">
            <label class="sub-label">Cost ($)</label>
            <input class="input" type="number" id="quickAddCost" value="${cost || 0}" placeholder="0" />
          </div>
          <div style="display:flex;justify-content:flex-end;gap:10px;">
            <button class="btn btn-ghost" id="quickAddCancel">Cancel</button>
            <button class="btn btn-primary" id="quickAddSave">Add</button>
          </div>
        </div>
      </div>
    </div>
  `);

  const daySel = picker.querySelector("#quickAddDay");
  days.forEach((d, i) => {
    daySel.appendChild(el(`<option value="${d}">Day ${i + 1} (${d})</option>`));
  });

  document.body.appendChild(picker);

  picker.querySelector("#quickAddCancel").addEventListener("click", () => picker.remove());
  picker.addEventListener("click", (e) => { if (e.target === picker) picker.remove(); });

  picker.querySelector("#quickAddSave").addEventListener("click", () => {
    const day = daySel.value;
    const slot = picker.querySelector("#quickAddSlot").value;
    const c = parseFloat(picker.querySelector("#quickAddCost").value) || 0;

    if (!state.itinerary[day]) state.itinerary[day] = [];
    state.itinerary[day].push({
      id: crypto.randomUUID(),
      tag, title, cost: c, timeSlot: slot,
      notes: "", duration: null,
      lat: lat ? parseFloat(lat) : null,
      lng: lng ? parseFloat(lng) : null
    });
    saveState();
    picker.remove();
    showToast(`Added "${title}" to Day ${days.indexOf(day) + 1} (${slot})`);
  });
}

/* ── Save current trip to local vault ── */
/**
 * Save the current trip configuration to the saved trips list.
 */
export function saveCurrentTrip() {
  if (!state.trip.destName || !state.trip.departDate) {
    showToast("Configure a trip before saving.", "error");
    return;
  }
  const name = prompt("Name your trip:", `${state.trip.destName} Trip`);
  if (!name) return;

  const tripId = crypto.randomUUID();
  if (!state.savedTrips) state.savedTrips = [];
  state.savedTrips.push({
    id: tripId,
    name,
    trip: jsonCopy(state.trip),
    selectedFlight: jsonCopy(state.selectedFlight),
    selectedHotel: jsonCopy(state.selectedHotel),
    itinerary: jsonCopy(state.itinerary)
  });
  saveState();
  showToast("Trip saved!");
}

/* ── Share current trip ── */
/**
 * Create a shareable link for the current trip and copy to clipboard.
 * @returns {Promise<void>}
 */
export async function shareCurrentTrip() {
  if (!state.trip.destName || !state.trip.departDate) {
    showToast("Configure a trip before sharing.", "error");
    return;
  }
  showToast("Creating share link...", "info");
  try {
    const data = await api("/api/trips/share", {}, "POST", {
      name: `${state.trip.destName} Adventure`,
      trip_data: {
        trip: state.trip,
        selectedFlight: state.selectedFlight,
        selectedHotel: state.selectedHotel,
        itinerary: state.itinerary
      }
    });
    const url = `${window.location.origin}/share/${data.share_id}`;
    await navigator.clipboard.writeText(url);
    showToast("Share link copied to clipboard!");
  } catch (e) { showToast("Share failed: " + e.message, "error"); }
}

/* ── Track fare prompt ── */
/**
 * Prompt the user to set a fare price alert for the current route.
 * @returns {Promise<void>}
 */
export async function trackFaresPrompt() {
  const t = state.trip;
  if (!t.fromCode || !t.toCode || !t.departDate) {
    showToast("Search flights first.", "error");
    return;
  }
  const currentPrice = state.baseFlightPrice || 350;
  const email = prompt("Enter email for price alerts:", "traveler@example.com");
  if (!email) return;
  const targetStr = prompt(`Current lowest: $${currentPrice}. Target alert price ($):`, Math.round(currentPrice * 0.9));
  if (!targetStr) return;
  const target = parseFloat(targetStr);
  if (isNaN(target)) { showToast("Invalid price.", "error"); return; }

  try {
    await api("/api/alerts", {}, "POST", {
      from_code: t.fromCode, to_code: t.toCode,
      depart_date: t.departDate, return_date: t.returnDate || null,
      target_price: target, current_price: currentPrice, email
    });
    showToast(`Alert set! We'll email ${email} when price drops to $${target}.`);
  } catch (e) { showToast("Alert failed: " + e.message, "error"); }
}

/* ── Generate packing list ── */
/**
 * Generate a default packing list based on the current trip vibe.
 */
export function generatePackingList() {
  const defaults = {
    relaxed: ["Swimwear", "Sunscreen", "Sunglasses", "Sandals", "Beach Towel", "Light Shorts", "Hat"],
    active: ["Hiking Boots", "Water Bottle", "Backpack", "Rain Jacket", "Insect Repellent", "First Aid Kit", "Activewear"],
    foodie: ["Hand Sanitizer", "Tums/Antacid", "Comfortable walking shoes", "Reusable cutlery", "List of street food spots"],
    cultural: ["Modest clothing for temples", "Camera", "Notebook", "Walking shoes", "Local currency cash", "Adapter plug"]
  };
  const base = ["Passport", "Tickets", "Phone charger", "Toiletries", "Underwear", "Socks"];
  const list = [...base, ...(defaults[state.trip.vibe] || defaults.relaxed)];
  state.packingList = list.map(name => ({ id: crypto.randomUUID(), name, checked: false }));
  saveState();
}
