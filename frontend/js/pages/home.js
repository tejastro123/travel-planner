import { state, saveState, $, $all, el, api, showToast, money, daysBetween, navigateTo, loadState } from "../app.js";
import { checkVisaRequirements, saveCurrentTrip, shareCurrentTrip } from "../helpers.js";

export async function init(container) {
  loadState();

  const trip = state.trip;
  const hasTrip = !!(trip.destName && trip.departDate);
  const daysUntil = hasTrip ? daysBetween(new Date().toISOString().slice(0, 10), trip.departDate).length : 0;
  const itineraryCount = Object.values(state.itinerary || {}).flat().length;
  const totalBudget = Object.values(state.itinerary || {}).flat().reduce((s, i) => s + (i.cost || 0), 0);
  const packingChecked = (state.packingList || []).filter(p => p.checked).length;
  const packingTotal = (state.packingList || []).length;

  container.innerHTML = `
    <div class="hero-section">
      <h1><span class="gradient-accent">GetReady</span> Trip Planner</h1>
      <p class="tagline">Flights, stays, itineraries, and budgets. All backed by real-time travel data.</p>
      <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;">
        <button class="btn btn-primary btn-lg" id="homeSearchBtn">Plan a Trip</button>
        <button class="btn btn-ghost btn-lg" id="homeNewBtn">+ New Trip</button>
      </div>
    </div>

    <div class="visa-banner hidden" id="visaBanner"></div>

    ${hasTrip ? `
    <div class="stats-row" id="dashStats">
      <div class="stat-card highlight">
        <div class="stat-icon">📍</div>
        <div class="stat-content">
          <div class="stat-label">Destination</div>
          <div class="stat-value">${escapeHtml(trip.destName)}</div>
          <div class="stat-sub">${escapeHtml(trip.fromCode || '---')} → ${escapeHtml(trip.toCode || '---')}</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">📅</div>
        <div class="stat-content">
          <div class="stat-label">Departing</div>
          <div class="stat-value">${daysUntil > 0 ? daysUntil + ' days' : 'Today!'}</div>
          <div class="stat-sub">${formatDate(trip.departDate)}${trip.returnDate ? ' – ' + formatDate(trip.returnDate) : ''}</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">💰</div>
        <div class="stat-content">
          <div class="stat-label">Trip Cost</div>
          <div class="stat-value">${money(totalBudget + (state.selectedFlight?.price || 0) + (state.selectedHotel?.pricePerNight || 0) * Math.max(daysBetween(trip.departDate, trip.returnDate).length, 1))}</div>
          <div class="stat-sub">${itineraryCount} activities planned</div>
        </div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">📋</div>
        <div class="stat-content">
          <div class="stat-label">Progress</div>
          <div class="stat-value">${getCompletionPercent()}%</div>
          <div class="progress-bar"><div class="progress-fill" style="width:${getCompletionPercent()}%"></div></div>
          <div class="stat-sub">${getCompletionLabel()}</div>
        </div>
      </div>
    </div>
    ` : ''}

    <div class="glass" style="padding:var(--sp-5);margin-bottom:var(--sp-7);">
      <div class="trip-bar-glass" id="tripBar">
        <div class="field"><label>From</label><input class="input" id="fromCode" maxlength="3" placeholder="MAA" /></div>
        <div class="field"><label>To</label><input class="input" id="toCode" maxlength="3" placeholder="SIN" /></div>
        <div class="field"><label>Destination</label><input class="input" id="destName" placeholder="Singapore" /></div>
        <div class="field"><label>Depart</label><input class="input" type="date" id="departDate" /></div>
        <div class="field"><label>Return</label><input class="input" type="date" id="returnDate" /></div>
        <div class="field narrow"><label>Travelers</label><input class="input" type="number" id="travelers" min="1" value="2" /></div>
        <button class="btn btn-primary" id="searchBtn">Search Trip</button>
        <button class="btn btn-ghost" id="saveTripBtn" title="Save trip">Save</button>
        <button class="btn btn-ghost" id="shareTripBtn" title="Copy share link">Share</button>
      </div>
    </div>

    <div class="home-layout">
      <aside class="sidebar glass" id="homeSidebar">
        <div class="sidebar-section">
          <div class="sidebar-head"><h3>My Trips</h3><button class="btn btn-sm btn-ghost" id="sidebarNewBtn">+ New</button></div>
          <div id="savedTripsList"></div>
        </div>
        <div class="sidebar-section">
          <div class="sidebar-head"><h3>Quick Start</h3></div>
          <button class="template-btn" data-tpl="bali">Bali 5-Day Escape</button>
          <button class="template-btn" data-tpl="singapore">Singapore 3-Day City</button>
          <button class="template-btn" data-tpl="paris">Paris 4-Day Romance</button>
        </div>
        ${packingTotal > 0 ? `
        <div class="sidebar-section">
          <div class="sidebar-head"><h3>Packing</h3></div>
          <div style="padding:var(--sp-2) 0;">
            <div style="display:flex;justify-content:space-between;font-family:var(--font-sans);font-size:13px;margin-bottom:var(--sp-2);">
              <span style="color:var(--text-secondary);">${packingChecked}/${packingTotal} items</span>
              <span style="color:var(--terracotta);font-weight:600;">${Math.round(packingChecked/packingTotal*100)}%</span>
            </div>
            <div class="progress-bar"><div class="progress-fill green" style="width:${packingChecked/packingTotal*100}%"></div></div>
          </div>
        </div>
        ` : ''}
      </aside>

      <div>
        <h2 style="font-family:var(--font-display);margin-bottom:var(--sp-4);">Explore Features</h2>
        <div class="feature-grid">
          <a class="feature-card" data-nav="/home/flights"><span class="feature-icon">✈️</span><h3>Flights</h3><p>Search and compare flights with carbon tracking</p></a>
          <a class="feature-card" data-nav="/home/stays"><span class="feature-icon">🏨</span><h3>Stays</h3><p>Hotels and rentals sorted by price or rating</p></a>
          <a class="feature-card" data-nav="/home/explore"><span class="feature-icon">🗺️</span><h3>Explore</h3><p>Restaurants, museums, and activities on a map</p></a>
          <a class="feature-card" data-nav="/home/events"><span class="feature-icon">🎉</span><h3>Events</h3><p>Concerts, festivals, and local happenings</p></a>
          <a class="feature-card" data-nav="/home/itinerary"><span class="feature-icon">📋</span><h3>Itinerary</h3><p>Day-by-day planner with drag-and-drop</p></a>
          <a class="feature-card" data-nav="/home/budget"><span class="feature-icon">💰</span><h3>Budget</h3><p>Track costs and split expenses with friends</p></a>
          <a class="feature-card" data-nav="/home/more"><span class="feature-icon">🧰</span><h3>More Tools</h3><p>Directions, trends, packing, flight tracker</p></a>
        </div>
      </div>
    </div>

    <div class="modal-backdrop" id="onboardingModal">
      <div class="modal-content glass">
        <div class="modal-header"><h2>Welcome to GetReady</h2><p>Let's map out your next adventure</p></div>
        <div class="modal-body">
          <div class="onboarding-step active" data-step="1">
            <label class="onboard-label">Where would you like to go?</label>
            <input class="input" type="text" id="onboardDest" placeholder="e.g. Singapore, Bali, Paris" />
            <div class="onboarding-suggestions">
              <button class="suggest-btn" data-val="Singapore" data-from="MAA" data-to="SIN">Singapore</button>
              <button class="suggest-btn" data-val="Bali" data-from="MAA" data-to="DPS">Bali</button>
              <button class="suggest-btn" data-val="Paris" data-from="JFK" data-to="CDG">Paris</button>
              <button class="suggest-btn" data-val="Tokyo" data-from="LAX" data-to="HND">Tokyo</button>
            </div>
            <button class="btn btn-primary" style="width:100%;" id="onboardNext1">Next: Dates</button>
          </div>
          <div class="onboarding-step" data-step="2">
            <label class="onboard-label">When are you travelling?</label>
            <div style="display:flex;gap:12px;">
              <div style="flex:1;"><label class="sub-label">Depart</label><input class="input" type="date" id="onboardDepart" /></div>
              <div style="flex:1;"><label class="sub-label">Return</label><input class="input" type="date" id="onboardReturn" /></div>
            </div>
            <div style="display:flex;justify-content:space-between;margin-top:20px;">
              <button class="btn btn-ghost" id="onboardPrev2">Back</button>
              <button class="btn btn-primary" id="onboardNext2">Next: Vibe</button>
            </div>
          </div>
          <div class="onboarding-step" data-step="3">
            <label class="onboard-label">Choose your trip vibe</label>
            <div class="vibe-grid">
              <button class="vibe-card active" data-vibe="relaxed">Relaxed</button>
              <button class="vibe-card" data-vibe="active">Adventure</button>
              <button class="vibe-card" data-vibe="foodie">Foodie</button>
              <button class="vibe-card" data-vibe="cultural">Cultural</button>
            </div>
            <div><label class="sub-label">Travelers</label><input class="input" type="number" id="onboardTravelers" min="1" value="2" /></div>
            <div style="display:flex;justify-content:space-between;margin-top:20px;">
              <button class="btn btn-ghost" id="onboardPrev3">Back</button>
              <button class="btn btn-primary" id="onboardFinish">Create Trip</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div id="toastContainer" class="toast-container"></div>
  `;

  hydrateForm();
  checkVisaRequirements(state.trip.destName);
  renderSavedTrips();
  bindEvents();
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function getCompletionPercent() {
  let score = 0;
  if (state.trip.destName) score += 15;
  if (state.trip.departDate) score += 15;
  if (state.selectedFlight) score += 20;
  if (state.selectedHotel) score += 20;
  const itinCount = Object.values(state.itinerary || {}).flat().length;
  if (itinCount > 0) score += Math.min(30, itinCount * 5);
  return Math.min(100, score);
}

function getCompletionLabel() {
  const parts = [];
  if (!state.selectedFlight) parts.push('flight');
  if (!state.selectedHotel) parts.push('hotel');
  if (Object.values(state.itinerary || {}).flat().length === 0) parts.push('itinerary');
  if (parts.length === 0) return 'All set!';
  return 'Add: ' + parts.join(', ');
}

function hydrateForm() {
  const t = state.trip;
  const f = (id, val) => { const e = document.getElementById(id); if (e) e.value = val || ""; };
  f("fromCode", t.fromCode); f("toCode", t.toCode); f("destName", t.destName);
  f("departDate", t.departDate); f("returnDate", t.returnDate); f("travelers", t.travelers);
}

function readForm() {
  state.trip = {
    fromCode: ($("#fromCode")?.value || "").trim().toUpperCase(),
    toCode: ($("#toCode")?.value || "").trim().toUpperCase(),
    destName: ($("#destName")?.value || "").trim(),
    departDate: $("#departDate")?.value || "",
    returnDate: $("#returnDate")?.value || "",
    travelers: parseInt($("#travelers")?.value, 10) || 1,
    vibe: state.trip.vibe || "relaxed"
  };
  saveState();
  checkVisaRequirements(state.trip.destName);
}

function renderSavedTrips() {
  const list = $("#savedTripsList");
  if (!list) return;
  list.innerHTML = "";
  if (!state.savedTrips?.length) {
    list.innerHTML = `<p style="font-size:11px;color:var(--text-muted);font-style:italic;padding:8px 0;">No saved trips yet.</p>`;
    return;
  }
  state.savedTrips.forEach(s => {
    const row = el(`<div class="saved-trip-item"><span class="name">${s.name}</span><span class="del">&times;</span></div>`);
    row.addEventListener("click", (e) => {
      if (e.target.classList.contains("del")) {
        state.savedTrips = state.savedTrips.filter(t => t.id !== s.id);
        saveState(); renderSavedTrips(); return;
      }
      Object.assign(state.trip, s.trip);
      state.selectedFlight = s.selectedFlight;
      state.selectedHotel = s.selectedHotel;
      state.itinerary = s.itinerary || {};
      saveState(); hydrateForm(); navigateTo("/home/flights");
    });
    list.appendChild(row);
  });
}

function bindEvents() {
  const doSearch = () => { readForm(); navigateTo("/home/flights"); };
  $("#searchBtn")?.addEventListener("click", doSearch);
  $("#homeSearchBtn")?.addEventListener("click", doSearch);
  $("#homeNewBtn")?.addEventListener("click", () => { $("#onboardingModal")?.classList.add("active"); });
  $("#sidebarNewBtn")?.addEventListener("click", () => { $("#onboardingModal")?.classList.add("active"); });
  $("#saveTripBtn")?.addEventListener("click", () => { readForm(); saveCurrentTrip(); renderSavedTrips(); });
  $("#shareTripBtn")?.addEventListener("click", () => { readForm(); shareCurrentTrip(); });

  // Dest name change updates visa
  $("#destName")?.addEventListener("input", (e) => { checkVisaRequirements(e.target.value); });

  // Feature nav
  $all("[data-nav]").forEach(a => {
    a.addEventListener("click", (e) => { e.preventDefault(); readForm(); navigateTo(a.dataset.nav); });
  });

  // Templates
  $all("[data-tpl]").forEach(btn => {
    btn.addEventListener("click", () => { loadTemplate(btn.dataset.tpl); navigateTo("/home/flights"); });
  });

  // Onboarding
  let step = 1;
  const setStep = (n) => { step = n; $all(".onboarding-step").forEach(s => s.classList.toggle("active", parseInt(s.dataset.step) === n)); };

  $("#onboardNext1")?.addEventListener("click", () => {
    if (!($("#onboardDest")?.value.trim())) { showToast("Enter a destination.", "error"); return; }
    setStep(2);
  });
  $("#onboardPrev2")?.addEventListener("click", () => setStep(1));
  $("#onboardNext2")?.addEventListener("click", () => {
    if (!$("#onboardDepart")?.value) { showToast("Enter a departure date.", "error"); return; }
    setStep(3);
  });
  $("#onboardPrev3")?.addEventListener("click", () => setStep(2));

  $all(".suggest-btn").forEach(b => b.addEventListener("click", () => {
    $("#onboardDest").value = b.dataset.val;
    $("#fromCode").value = b.dataset.from;
    $("#toCode").value = b.dataset.to;
  }));
  $all(".vibe-card").forEach(c => c.addEventListener("click", () => {
    $all(".vibe-card").forEach(x => x.classList.remove("active"));
    c.classList.add("active");
  }));

  $("#onboardFinish")?.addEventListener("click", () => {
    state.trip.destName = ($("#onboardDest")?.value || "").trim();
    state.trip.departDate = $("#onboardDepart")?.value || "";
    state.trip.returnDate = $("#onboardReturn")?.value || "";
    state.trip.vibe = $(".vibe-card.active")?.dataset.vibe || "relaxed";
    state.trip.travelers = parseInt($("#onboardTravelers")?.value, 10) || 2;
    saveState(); hydrateForm();
    $("#onboardingModal")?.classList.remove("active");
    navigateTo("/home/flights");
  });
}

function loadTemplate(type) {
  const d = new Date(); d.setDate(d.getDate() + 30);
  const depart = d.toISOString().slice(0, 10);
  d.setDate(d.getDate() + 5);
  const ret = d.toISOString().slice(0, 10);

  const templates = {
    bali: {
      fromCode:"MAA", toCode:"DPS", destName:"Bali", departDate:depart, returnDate:ret, travelers:2, vibe:"relaxed",
      flight: { title: "MAA \u2192 DPS (Singapore Airlines)", price: 420 },
      hotel: { title: "Uluwatu Cliffside Villa", pricePerNight: 120 }
    },
    singapore: {
      fromCode:"MAA", toCode:"SIN", destName:"Singapore", departDate:depart, returnDate:ret, travelers:2, vibe:"cultural",
      flight: { title: "MAA \u2192 SIN (Air India)", price: 280 },
      hotel: { title: "Marina Bay Sands", pricePerNight: 350 }
    },
    paris: {
      fromCode:"JFK", toCode:"CDG", destName:"Paris", departDate:depart, returnDate:ret, travelers:2, vibe:"cultural",
      flight: { title: "JFK \u2192 CDG (Air France)", price: 620 },
      hotel: { title: "H\u00f4tel Le Bristol", pricePerNight: 400 }
    },
  };

  const tpl = templates[type] || templates.singapore;
  state.trip = { fromCode: tpl.fromCode, toCode: tpl.toCode, destName: tpl.destName, departDate: tpl.departDate, returnDate: tpl.returnDate, travelers: tpl.travelers, vibe: tpl.vibe };
  state.selectedFlight = tpl.flight;
  state.selectedHotel = tpl.hotel;

  // Pre-fill itinerary
  state.itinerary = {};
  const days = daysBetween(depart, ret);
  if (type === "bali" && days.length >= 3) {
    state.itinerary[days[0]] = [
      { id: crypto.randomUUID(), tag: "Stay", title: "Check-in at Uluwatu Cliffside Villa", cost: 120, timeSlot: "Afternoon", notes: "", duration: null, lat: -8.829, lng: 115.084 },
      { id: crypto.randomUUID(), tag: "Dining", title: "Sunset Seafood Dinner at Jimbaran", cost: 35, timeSlot: "Evening", notes: "", duration: null, lat: -8.775, lng: 115.168 }
    ];
    state.itinerary[days[1]] = [
      { id: crypto.randomUUID(), tag: "Explore", title: "Uluwatu Temple Sunset Walk", cost: 10, timeSlot: "Afternoon", notes: "", duration: null, lat: -8.829, lng: 115.084 },
      { id: crypto.randomUUID(), tag: "Explore", title: "Kecak Dance Show", cost: 15, timeSlot: "Evening", notes: "", duration: null, lat: -8.829, lng: 115.084 }
    ];
    state.itinerary[days[2]] = [
      { id: crypto.randomUUID(), tag: "Explore", title: "Tegallalang Rice Terraces", cost: 5, timeSlot: "Morning", notes: "", duration: null, lat: -8.433, lng: 115.278 },
      { id: crypto.randomUUID(), tag: "Explore", title: "Ubud Art Market Walk", cost: 0, timeSlot: "Afternoon", notes: "", duration: null, lat: -8.506, lng: 115.262 }
    ];
  } else if (type === "singapore" && days.length >= 3) {
    state.itinerary[days[0]] = [
      { id: crypto.randomUUID(), tag: "Stay", title: "Check-in at Marina Bay Sands", cost: 350, timeSlot: "Afternoon", notes: "", duration: null, lat: 1.282, lng: 103.860 },
      { id: crypto.randomUUID(), tag: "Explore", title: "Spectra Light & Water Show", cost: 0, timeSlot: "Evening", notes: "", duration: null, lat: 1.282, lng: 103.860 }
    ];
    state.itinerary[days[1]] = [
      { id: crypto.randomUUID(), tag: "Explore", title: "Gardens by the Bay Conservatories", cost: 28, timeSlot: "Morning", notes: "", duration: null, lat: 1.281, lng: 103.863 },
      { id: crypto.randomUUID(), tag: "Dining", title: "Chinatown Hawker Feast", cost: 12, timeSlot: "Afternoon", notes: "", duration: null, lat: 1.282, lng: 103.844 }
    ];
    state.itinerary[days[2]] = [
      { id: crypto.randomUUID(), tag: "Explore", title: "Universal Studios Singapore", cost: 82, timeSlot: "Morning", notes: "", duration: null, lat: 1.254, lng: 103.823 }
    ];
  } else if (type === "paris" && days.length >= 3) {
    state.itinerary[days[0]] = [
      { id: crypto.randomUUID(), tag: "Stay", title: "Check-in at H\u00f4tel Le Bristol", cost: 400, timeSlot: "Afternoon", notes: "", duration: null, lat: 48.872, lng: 2.316 },
      { id: crypto.randomUUID(), tag: "Explore", title: "Eiffel Tower Summit Access", cost: 26, timeSlot: "Evening", notes: "", duration: null, lat: 48.858, lng: 2.294 }
    ];
    state.itinerary[days[1]] = [
      { id: crypto.randomUUID(), tag: "Explore", title: "Louvre Museum Art Tour", cost: 20, timeSlot: "Morning", notes: "", duration: null, lat: 48.860, lng: 2.337 },
      { id: crypto.randomUUID(), tag: "Dining", title: "Seine River Dinner Cruise", cost: 85, timeSlot: "Evening", notes: "", duration: null, lat: 48.861, lng: 2.302 }
    ];
    state.itinerary[days[2]] = [
      { id: crypto.randomUUID(), tag: "Explore", title: "Notre Dame & Latin Quarter Walk", cost: 0, timeSlot: "Afternoon", notes: "", duration: null, lat: 48.853, lng: 2.349 }
    ];
  }

  saveState(); hydrateForm();
}
