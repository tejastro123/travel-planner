/* ═══════════════════════════════════════════════════════════════════
   FEATURES-MEDIUM.JS — Airline Check-in, Loyalty Points, Trip
   Comparison, Weather History, Crowd Levels, Travel Frequency
   ═══════════════════════════════════════════════════════════════════ */

import { state, saveState, $, el, api, showToast, money, daysBetween } from "./app.js";


/* ─────────────────────────────────────────────────────────────────────
   1. AIRLINE CHECK-IN LINKS
   ───────────────────────────────────────────────────────────────────── */
const AIRLINE_CHECKIN = {
  "SQ": { name: "Singapore Airlines", url: "https://www.singaporeair.com/en_UK/plan-and-book/check-in-online/", color: "#1A3260" },
  "AI": { name: "Air India", url: "https://www.airindia.com/in/en/manage/check-in.html", color: "#E31937" },
  "GA": { name: "Garuda Indonesia", url: "https://www.garuda-indonesia.com/en/online-check-in", color: "#006CB7" },
  "QF": { name: "Qantas", url: "https://www.qantas.com/au/en/book-a-trip/check-in.html", color: "#E0001A" },
  "BA": { name: "British Airways", url: "https://www.britishairways.com/travel/checkin/public/en_gb", color: "#075AAA" },
  "LH": { name: "Lufthansa", url: "https://www.lufthansa.com/de/en/check-in", color: "#05164D" },
  "AF": { name: "Air France", url: "https://www.airfrance.com/check-in", color: "#002157" },
  "EK": { name: "Emirates", url: "https://www.emirates.com/english/manage/check-in/", color: "#D71921" },
  "CX": { name: "Cathay Pacific", url: "https://www.cathaypacific.com/cx/en_HK/check-in.html", color: "#006564" },
  "NH": { name: "ANA", url: "https://www.ana.co.jp/en/us/check-in/", color: "#003882" },
  "JL": { name: "Japan Airlines", url: "https://www.jal.co.jp/en/checkin/", color: "#C8102E" },
  "MH": { name: "Malaysia Airlines", url: "https://www.malaysiaairlines.com/fly/check-in.html", color: "#C50025" },
  "TG": { name: "Thai Airways", url: "https://www.thaiairways.com/en/check-in.page", color: "#6B2D8B" },
  "KE": { name: "Korean Air", url: "https://www.koreanair.com/check-in", color: "#003DA5" },
  "AA": { name: "American Airlines", url: "https://www.aa.com/homePage.do", color: "#0078D2" },
  "UA": { name: "United Airlines", url: "https://www.united.com/en-us/checkin", color: "#002244" },
  "DL": { name: "Delta Air Lines", url: "https://www.delta.com/check-in", color: "#003366" },
  "WN": { name: "Southwest Airlines", url: "https://www.southwest.com/check-in", color: "#304CB2" },
  "FL": { name: "Flair Airlines", url: "https://www.flyflair.com/check-in", color: "#FF6600" },
  "W6": { name: "Wizz Air", url: "https://wizzair.com/en-gb/check-in", color: "#C8102E" },
  "FR": { name: "Ryanair", url: "https://www.ryanair.com/gb/en/check-in", color: "#073590" },
  "U2": { name: "easyJet", url: "https://www.easyjet.com/en/checkin", color: "#FF6600" },
};

/**
 * Render the airline check-in links page with search and airline detection.
 * @param {Element} container - Page container element
 */
export function renderCheckinLinks(container) {
  const dest = (state.trip.destName || "").toLowerCase();
  const fromCode = (state.trip.fromCode || "").toUpperCase();
  const toCode = (state.trip.toCode || "").toUpperCase();

  // Detect airline from flight info
  const flightInfo = state.selectedFlight;
  let detectedAirline = null;

  if (flightInfo?.title) {
    const title = flightInfo.title.toUpperCase();
    for (const [code, info] of Object.entries(AIRLINE_CHECKIN)) {
      if (title.includes(info.name.toUpperCase()) || title.includes(code)) {
        detectedAirline = { code, ...info };
        break;
      }
    }
  }

  // Get all airlines
  const allAirlines = Object.entries(AIRLINE_CHECKIN).map(([code, info]) => ({ code, ...info }));

  container.innerHTML = `
    <div class="page-header">
      <h1>Airline Check-in</h1>
      <p class="subtitle">Quick links to airline check-in pages</p>
    </div>

    ${detectedAirline ? `
      <div class="groovy-card" style="margin-bottom:var(--sp-5);border-color:${detectedAirline.color};">
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div>
            <div style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);margin-bottom:4px;">Your Airline</div>
            <div style="font-family:var(--font-display);font-size:20px;color:var(--text-primary);">${detectedAirline.name}</div>
            <div style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted);margin-top:4px;">${fromCode} → ${toCode}</div>
          </div>
          <a href="${detectedAirline.url}" target="_blank" rel="noopener" class="btn btn-primary" style="text-decoration:none;background:${detectedAirline.color};border-color:${detectedAirline.color};">
            Check In Now →
          </a>
        </div>
      </div>
    ` : ''}

    <div class="groovy-card" style="margin-bottom:var(--sp-5);">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Popular Airlines</h3>
      <div style="display:flex;gap:var(--sp-2);flex-wrap:wrap;margin-bottom:var(--sp-4);">
        <input class="input" id="airlineSearch" placeholder="Search airlines..." style="flex:1;min-width:200px;" />
      </div>
      <div id="airlineList" class="grid-3"></div>
    </div>

    <div class="groovy-card">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Check-in Tips</h3>
      <div style="font-family:var(--font-sans);font-size:13px;color:var(--text-secondary);line-height:1.6;">
        <div>✈️ Most airlines open check-in 24-48 hours before departure</div>
        <div>📱 Have your booking reference and passport ready</div>
        <div>💺 Online check-in lets you select or change seats</div>
        <div>🧳 Some airlines charge extra for bag drop at the airport</div>
        <div>⏰ Check-in closes 1-2 hours before departure for most airlines</div>
      </div>
    </div>
  `;

  renderAirlineList(container, allAirlines);

  container.querySelector("#airlineSearch")?.addEventListener("input", (e) => {
    const query = e.target.value.toLowerCase();
    const filtered = allAirlines.filter(a =>
      a.name.toLowerCase().includes(query) || a.code.toLowerCase().includes(query)
    );
    renderAirlineList(container, filtered);
  });
}

/**
 * Render the filtered airline list.
 * @param {Element} container - Page container element
 * @param {Array<{code: string, name: string, url: string, color: string}>} airlines - Airline list
 */
function renderAirlineList(container, airlines) {
  const list = container.querySelector("#airlineList");
  if (!list) return;

  list.innerHTML = "";
  airlines.forEach(airline => {
    const card = el(`
      <a href="${airline.url}" target="_blank" rel="noopener" class="groovy-card" style="text-decoration:none;display:block;padding:var(--sp-4);border-left:3px solid ${airline.color};">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-family:var(--font-display);font-size:14px;color:var(--text-primary);">${airline.name}</div>
            <div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);margin-top:2px;">${airline.code}</div>
          </div>
          <div style="font-size:16px;color:var(--text-muted);">↗</div>
        </div>
      </a>
    `);
    list.appendChild(card);
  });
}


/* ─────────────────────────────────────────────────────────────────────
   2. LOYALTY POINTS TRACKER
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the loyalty points tracker page.
 * @param {Element} container - Page container element
 */
export function renderLoyaltyTracker(container) {
  if (!state.loyalty) state.loyalty = { programs: [] };
  const loyalty = state.loyalty;

  container.innerHTML = `
    <div class="page-header">
      <h1>Loyalty Points</h1>
      <p class="subtitle">Track your frequent flyer miles and hotel points</p>
    </div>

    <div style="display:flex;gap:var(--sp-3);margin-bottom:var(--sp-5);">
      <button class="btn btn-primary" id="addProgramBtn">+ Add Program</button>
    </div>

    <div id="loyaltyGrid" class="grid-auto"></div>

    <div class="groovy-card" style="margin-top:var(--sp-6);">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Points Summary</h3>
      <div id="pointsSummary"></div>
    </div>
  `;

  renderLoyaltyGrid(container);
  renderPointsSummary(container);

  container.querySelector("#addProgramBtn")?.addEventListener("click", () => showAddProgramModal(container));
}

/**
 * Show the modal dialog for adding a loyalty program.
 * @param {Element} container - Page container element
 */
function showAddProgramModal(container) {
  const modal = el(`
    <div class="modal-backdrop active" id="addLoyaltyModal">
      <div class="modal-content">
        <div class="modal-header"><h2>Add Loyalty Program</h2><p>Track your miles and points</p></div>
        <div class="modal-body">
          <div style="margin-bottom:12px;">
            <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Program Name</label>
            <input class="input" id="loyaltyName" placeholder="e.g. Singapore Airlines KrisFlyer" />
          </div>
          <div style="margin-bottom:12px;">
            <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Member ID</label>
            <input class="input" id="loyaltyId" placeholder="e.g. KF12345678" />
          </div>
          <div style="margin-bottom:12px;">
            <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Points / Miles</label>
            <input class="input" type="number" id="loyaltyPoints" placeholder="e.g. 45000" />
          </div>
          <div style="margin-bottom:12px;">
            <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Tier Status</label>
            <select class="input" id="loyaltyTier">
              <option value="">None</option>
              <option value="Blue">Blue</option>
              <option value="Silver">Silver</option>
              <option value="Gold">Gold</option>
              <option value="Platinum">Platinum</option>
              <option value="Diamond">Diamond</option>
              <option value="Elite">Elite</option>
            </select>
          </div>
          <div style="margin-bottom:12px;">
            <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Type</label>
            <select class="input" id="loyaltyType">
              <option value="airline">Airline</option>
              <option value="hotel">Hotel</option>
              <option value="credit">Credit Card</option>
              <option value="car">Car Rental</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:10px;">
            <button class="btn btn-ghost" id="loyaltyCancel">Cancel</button>
            <button class="btn btn-primary" id="loyaltySave">Save</button>
          </div>
        </div>
      </div>
    </div>
  `);

  document.body.appendChild(modal);

  modal.querySelector("#loyaltyCancel")?.addEventListener("click", () => modal.remove());
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.remove(); });

  modal.querySelector("#loyaltySave")?.addEventListener("click", () => {
    const name = modal.querySelector("#loyaltyName").value.trim();
    const memberId = modal.querySelector("#loyaltyId").value.trim();
    const points = parseInt(modal.querySelector("#loyaltyPoints").value) || 0;
    const tier = modal.querySelector("#loyaltyTier").value;
    const type = modal.querySelector("#loyaltyType").value;

    if (!name) { showToast("Enter program name.", "error"); return; }

    state.loyalty.programs.push({
      id: crypto.randomUUID(),
      name, memberId, points, tier, type,
      addedAt: new Date().toISOString()
    });

    saveState();
    modal.remove();
    renderLoyaltyGrid(container);
    renderPointsSummary(container);
    showToast("Loyalty program added!", "success");
  });
}

/**
 * Render the loyalty programs grid.
 * @param {Element} container - Page container element
 */
function renderLoyaltyGrid(container) {
  const grid = container.querySelector("#loyaltyGrid");
  if (!grid) return;

  const programs = state.loyalty.programs || [];
  grid.innerHTML = "";

  if (!programs.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;">
      <div class="icon">✈️</div>
      <p>No loyalty programs added yet. Start tracking your points!</p>
    </div>`;
    return;
  }

  const typeIcons = { airline: "✈️", hotel: "🏨", credit: "💳", car: "🚗", other: "🎁" };
  const tierColors = { Blue: "#3B82F6", Silver: "#9CA3AF", Gold: "#F59E0B", Platinum: "#8B5CF6", Diamond: "#06B6D4", Elite: "#10B981" };

  programs.forEach((prog, idx) => {
    const card = el(`
      <div class="groovy-card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:var(--sp-3);">
          <div>
            <div style="font-size:24px;margin-bottom:var(--sp-1);">${typeIcons[prog.type] || '🎁'}</div>
            <h4 style="font-family:var(--font-display);font-size:15px;color:var(--text-primary);">${prog.name}</h4>
            ${prog.memberId ? `<div style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);margin-top:2px;">${prog.memberId}</div>` : ''}
          </div>
          ${prog.tier ? `<span class="badge" style="background:${tierColors[prog.tier] || '#666'};color:white;border-color:${tierColors[prog.tier] || '#666'};">${prog.tier}</span>` : ''}
        </div>
        <div style="font-family:var(--font-display);font-size:28px;color:var(--burnt-sienna-light);margin:var(--sp-3) 0;">
          ${prog.points.toLocaleString()}
          <span style="font-size:12px;color:var(--text-muted);font-family:var(--font-sans);">${prog.type === 'airline' ? 'miles' : 'points'}</span>
        </div>
        <div style="display:flex;gap:var(--sp-2);">
          <button class="btn btn-sm btn-ghost edit-loyalty-btn" data-idx="${idx}">Edit</button>
          <button class="btn btn-sm btn-ghost delete-loyalty-btn" data-idx="${idx}" style="color:var(--rust);">Delete</button>
        </div>
      </div>
    `);

    card.querySelector(".delete-loyalty-btn")?.addEventListener("click", () => {
      if (confirm(`Delete ${prog.name}?`)) {
        state.loyalty.programs.splice(idx, 1);
        saveState();
        renderLoyaltyGrid(container);
        renderPointsSummary(container);
        showToast("Program removed.", "info");
      }
    });

    card.querySelector(".edit-loyalty-btn")?.addEventListener("click", () => {
      const newPoints = prompt("Update points/miles:", prog.points);
      if (newPoints !== null) {
        prog.points = parseInt(newPoints) || 0;
        saveState();
        renderLoyaltyGrid(container);
        renderPointsSummary(container);
      }
    });

    grid.appendChild(card);
  });
}

/**
 * Render the loyalty points summary breakdown.
 * @param {Element} container - Page container element
 */
function renderPointsSummary(container) {
  const summary = container.querySelector("#pointsSummary");
  if (!summary) return;

  const programs = state.loyalty.programs || [];
  if (!programs.length) {
    summary.innerHTML = '<p style="font-size:13px;color:var(--text-muted);">No programs to summarize</p>';
    return;
  }

  const totalMiles = programs.filter(p => p.type === 'airline').reduce((sum, p) => sum + p.points, 0);
  const totalHotel = programs.filter(p => p.type === 'hotel').reduce((sum, p) => sum + p.points, 0);
  const totalOther = programs.filter(p => !['airline', 'hotel'].includes(p.type)).reduce((sum, p) => sum + p.points, 0);

  summary.innerHTML = `
    <div class="grid-3" style="margin-top:var(--sp-3);">
      <div style="text-align:center;padding:var(--sp-4);background:var(--bg-secondary);border-radius:var(--radius);">
        <div style="font-size:24px;margin-bottom:var(--sp-2);">✈️</div>
        <div style="font-family:var(--font-display);font-size:20px;color:var(--burnt-sienna-light);">${totalMiles.toLocaleString()}</div>
        <div style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);">Total Miles</div>
      </div>
      <div style="text-align:center;padding:var(--sp-4);background:var(--bg-secondary);border-radius:var(--radius);">
        <div style="font-size:24px;margin-bottom:var(--sp-2);">🏨</div>
        <div style="font-family:var(--font-display);font-size:20px;color:var(--teal-light);">${totalHotel.toLocaleString()}</div>
        <div style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);">Hotel Points</div>
      </div>
      <div style="text-align:center;padding:var(--sp-4);background:var(--bg-secondary);border-radius:var(--radius);">
        <div style="font-size:24px;margin-bottom:var(--sp-2);">🎁</div>
        <div style="font-family:var(--font-display);font-size:20px;color:var(--olive-light);">${totalOther.toLocaleString()}</div>
        <div style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);">Other Points</div>
      </div>
    </div>
  `;
}


/* ─────────────────────────────────────────────────────────────────────
   3. TRIP COMPARISON
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the trip comparison page with side-by-side destination analysis.
 * @param {Element} container - Page container element
 */
export function renderTripComparison(container) {
  const trips = state.savedTrips || [];

  container.innerHTML = `
    <div class="page-header">
      <h1>Trip Comparison</h1>
      <p class="subtitle">Compare two destinations side by side</p>
    </div>

    <div class="grid-2" style="margin-bottom:var(--sp-5);">
      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Trip A</h3>
        <select class="input" id="compareA">
          <option value="">Select a trip...</option>
          ${trips.map((t, i) => `<option value="${i}">${t.name || t.trip?.destName || 'Trip ' + (i+1)}</option>`).join('')}
          <option value="custom_a">Custom Destination</option>
        </select>
        <input class="input" id="customDestA" placeholder="Or enter destination..." style="margin-top:var(--sp-2);display:none;" />
      </div>
      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--teal-light);">Trip B</h3>
        <select class="input" id="compareB">
          <option value="">Select a trip...</option>
          ${trips.map((t, i) => `<option value="${i}">${t.name || t.trip?.destName || 'Trip ' + (i+1)}</option>`).join('')}
          <option value="custom_b">Custom Destination</option>
        </select>
        <input class="input" id="customDestB" placeholder="Or enter destination..." style="margin-top:var(--sp-2);display:none;" />
      </div>
    </div>

    <div style="text-align:center;margin-bottom:var(--sp-5);">
      <button class="btn btn-primary" id="compareBtn">Compare Trips</button>
    </div>

    <div id="comparisonResult"></div>
  `;

  container.querySelector("#compareA")?.addEventListener("change", (e) => {
    container.querySelector("#customDestA").style.display = e.target.value === "custom_a" ? "block" : "none";
  });
  container.querySelector("#compareB")?.addEventListener("change", (e) => {
    container.querySelector("#customDestB").style.display = e.target.value === "custom_b" ? "block" : "none";
  });

  container.querySelector("#compareBtn")?.addEventListener("click", () => {
    performComparison(container, trips);
  });
}

/**
 * Perform the trip comparison and render results.
 * @param {Element} container - Page container element
 * @param {Array<Object>} trips - Saved trips list
 */
function performComparison(container, trips) {
  const result = container.querySelector("#comparisonResult");
  if (!result) return;

  const selectA = container.querySelector("#compareA")?.value;
  const selectB = container.querySelector("#compareB")?.value;
  const customA = container.querySelector("#customDestA")?.value.trim();
  const customB = container.querySelector("#customDestB")?.value.trim();

  let tripA, tripB;

  if (selectA === "custom_a") {
    tripA = { name: customA || "Destination A", trip: { destName: customA } };
  } else if (selectA !== "") {
    tripA = trips[parseInt(selectA)];
  }

  if (selectB === "custom_b") {
    tripB = { name: customB || "Destination B", trip: { destName: customB } };
  } else if (selectB !== "") {
    tripB = trips[parseInt(selectB)];
  }

  if (!tripA || !tripB) {
    result.innerHTML = '<div class="empty-state"><p>Select two trips or enter custom destinations to compare</p></div>';
    return;
  }

  const destA = (tripA.trip?.destName || "").toLowerCase();
  const destB = (tripB.trip?.destName || "").toLowerCase();

  // Compare metrics
  const metrics = getComparisonMetrics(destA, destB);

  result.innerHTML = `
    <div class="grid-2">
      <div class="groovy-card" style="border-top:3px solid var(--burnt-sienna);">
        <h3 style="font-family:var(--font-display);font-size:18px;text-align:center;margin-bottom:var(--sp-4);color:var(--burnt-sienna-light);">${tripA.name || destA || 'Trip A'}</h3>
        ${renderComparisonColumn(metrics, 'a')}
      </div>
      <div class="groovy-card" style="border-top:3px solid var(--teal-70s);">
        <h3 style="font-family:var(--font-display);font-size:18px;text-align:center;margin-bottom:var(--sp-4);color:var(--teal-light);">${tripB.name || destB || 'Trip B'}</h3>
        ${renderComparisonColumn(metrics, 'b')}
      </div>
    </div>

    <div class="groovy-card" style="margin-top:var(--sp-5);">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Verdict</h3>
      <div style="font-family:var(--font-sans);font-size:14px;color:var(--text-secondary);line-height:1.6;">
        ${generateVerdict(metrics)}
      </div>
    </div>
  `;
}

/**
 * Get comparison metrics for two destinations.
 * @param {string} destA - First destination (lowercase)
 * @param {string} destB - Second destination (lowercase)
 * @returns {Object} - Comparison data for both sides
 */
function getComparisonMetrics(destA, destB) {
  // Cost estimates (per day, moderate budget)
  const costs = {
    "singapore": { daily: 150, hotel: 120, food: 30, transport: 20, safety: 9, weather: "Tropical", bestTime: "Year-round", crowd: "High" },
    "bali": { daily: 80, hotel: 60, food: 15, transport: 10, safety: 7, weather: "Tropical", bestTime: "Apr-Oct", crowd: "Medium" },
    "paris": { daily: 180, hotel: 150, food: 40, transport: 25, safety: 8, weather: "Temperate", bestTime: "Apr-Jun, Sep-Nov", crowd: "High" },
    "tokyo": { daily: 160, hotel: 130, food: 35, transport: 20, safety: 10, weather: "Temperate", bestTime: "Mar-May, Oct-Nov", crowd: "Medium" },
    "london": { daily: 170, hotel: 140, food: 35, transport: 25, safety: 8, weather: "Oceanic", bestTime: "May-Sep", crowd: "High" },
    "new york": { daily: 200, hotel: 180, food: 40, transport: 30, safety: 7, weather: "Continental", bestTime: "Apr-Jun, Sep-Nov", crowd: "High" },
    "dubai": { daily: 140, hotel: 110, food: 30, transport: 20, safety: 9, weather: "Desert", bestTime: "Nov-Mar", crowd: "Medium" },
    "bangkok": { daily: 70, hotel: 50, food: 12, transport: 8, safety: 7, weather: "Tropical", bestTime: "Nov-Feb", crowd: "Medium" },
    "sydney": { daily: 150, hotel: 120, food: 35, transport: 20, safety: 9, weather: "Oceanic", bestTime: "Sep-Nov, Mar-May", crowd: "Medium" },
    "rome": { daily: 140, hotel: 110, food: 30, transport: 18, safety: 7, weather: "Mediterranean", bestTime: "Apr-Jun, Sep-Oct", crowd: "High" },
    "barcelona": { daily: 130, hotel: 100, food: 28, transport: 16, safety: 7, weather: "Mediterranean", bestTime: "May-Jun, Sep-Oct", crowd: "High" },
    "amsterdam": { daily: 150, hotel: 120, food: 32, transport: 18, safety: 8, weather: "Oceanic", bestTime: "Apr-May, Sep-Oct", crowd: "Medium" },
    "mumbai": { daily: 60, hotel: 45, food: 10, transport: 8, safety: 6, weather: "Tropical", bestTime: "Nov-Feb", crowd: "High" },
    "delhi": { daily: 55, hotel: 40, food: 10, transport: 7, safety: 6, weather: "Semi-arid", bestTime: "Oct-Mar", crowd: "High" },
  };

  const getMetrics = (dest) => {
    for (const [key, val] of Object.entries(costs)) {
      if (dest.includes(key)) return val;
    }
    return { daily: 100, hotel: 80, food: 25, transport: 15, safety: 7, weather: "Varies", bestTime: "Check forecast", crowd: "Varies" };
  };

  return { a: getMetrics(destA), b: getMetrics(destB), destA, destB };
}

/**
 * Render one side of the comparison table.
 * @param {Object} metrics - Full comparison metrics
 * @param {string} side - Side key ('a' or 'b')
 * @returns {string} - HTML string
 */
function renderComparisonColumn(metrics, side) {
  const m = metrics[side];
  return `
    <div style="font-family:var(--font-sans);font-size:13px;">
      <div class="budget-line"><span>Daily Cost</span><span style="font-weight:600;">${money(m.daily)}</span></div>
      <div class="budget-line"><span>Hotel/Night</span><span>${money(m.hotel)}</span></div>
      <div class="budget-line"><span>Food/Day</span><span>${money(m.food)}</span></div>
      <div class="budget-line"><span>Transport/Day</span><span>${money(m.transport)}</span></div>
      <div class="budget-line"><span>Safety</span><span>${m.safety}/10</span></div>
      <div class="budget-line"><span>Weather</span><span>${m.weather}</span></div>
      <div class="budget-line"><span>Best Time</span><span>${m.bestTime}</span></div>
      <div class="budget-line"><span>Crowd Level</span><span>${m.crowd}</span></div>
    </div>
  `;
}

/**
 * Generate a human-readable verdict comparing the two destinations.
 * @param {Object} metrics - Comparison metrics from getComparisonMetrics
 * @returns {string} - HTML verdict string
 */
function generateVerdict(metrics) {
  const { a, b, destA, destB } = metrics;
  const costDiff = Math.abs(a.daily - b.daily);
  const cheaper = a.daily < b.daily ? 'a' : 'b';
  const safer = a.safety > b.safety ? 'a' : b.safety > a.safety ? 'b' : null;

  let verdict = `<p>Comparing <strong>${destA || 'Trip A'}</strong> vs <strong>${destB || 'Trip B'}</strong>:</p><ul style="margin-top:8px;padding-left:20px;">`;

  if (costDiff > 10) {
    verdict += `<li><strong>${cheaper === 'a' ? destA : destB}</strong> is ${money(costDiff)} cheaper per day</li>`;
  } else {
    verdict += `<li>Both destinations have similar daily costs</li>`;
  }

  if (safer) {
    verdict += `<li><strong>${safer === 'a' ? destA : destB}</strong> has a higher safety rating</li>`;
  }

  if (a.weather !== b.weather) {
    verdict += `<li><strong>${destA}</strong> has ${a.weather.toLowerCase()} weather, while <strong>${destB}</strong> is ${b.weather.toLowerCase()}</li>`;
  }

  verdict += `<li>Both are great choices — it depends on what kind of trip you want!</li></ul>`;
  return verdict;
}


/* ─────────────────────────────────────────────────────────────────────
   4. WEATHER HISTORY
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the weather history page with month selector and chart.
 * @param {Element} container - Page container element
 */
export function renderWeatherHistory(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Weather History</h1>
      <p class="subtitle">Past weather data to help plan your packing</p>
    </div>

    <div class="groovy-card" style="margin-bottom:var(--sp-5);">
      <div style="display:flex;gap:var(--sp-3);align-items:flex-end;">
        <div style="flex:1;">
          <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Destination</label>
          <input class="input" id="weatherDest" value="${state.trip.destName || ''}" placeholder="e.g. Singapore" />
        </div>
        <div style="flex:1;">
          <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Month</label>
          <select class="input" id="weatherMonth">
            ${['January','February','March','April','May','June','July','August','September','October','November','December'].map((m, i) => {
              const currentMonth = new Date().getMonth();
              return `<option value="${i}" ${i === currentMonth ? 'selected' : ''}>${m}</option>`;
            }).join('')}
          </select>
        </div>
        <button class="btn btn-primary" id="weatherHistoryBtn">Search</button>
      </div>
    </div>

    <div id="weatherHistoryResult"></div>
  `;

  container.querySelector("#weatherHistoryBtn")?.addEventListener("click", () => {
    searchWeatherHistory(container);
  });

  // Auto-search if destination is set
  if (state.trip.destName) {
    searchWeatherHistory(container);
  }
}

/**
 * Search and display weather history for a destination and month.
 * @param {Element} container - Page container element
 */
function searchWeatherHistory(container) {
  const result = container.querySelector("#weatherHistoryResult");
  if (!result) return;

  const dest = container.querySelector("#weatherDest")?.value.trim() || state.trip.destName || "";
  const month = parseInt(container.querySelector("#weatherMonth")?.value) || new Date().getMonth();

  if (!dest) {
    result.innerHTML = '<div class="empty-state"><p>Enter a destination</p></div>';
    return;
  }

  // Historical weather data (approximate averages)
  const weatherData = getHistoricalWeather(dest.toLowerCase(), month);

  result.innerHTML = `
    <div class="groovy-card" style="margin-bottom:var(--sp-5);">
      <h3 style="font-family:var(--font-display);font-size:18px;margin-bottom:var(--sp-4);color:var(--burnt-sienna-light);">${dest} — ${['January','February','March','April','May','June','July','August','September','October','November','December'][month]}</h3>

      <div class="grid-4" style="margin-bottom:var(--sp-5);">
        <div class="budget-card">
          <div class="label">Avg High</div>
          <div class="value">${weatherData.high}°C</div>
        </div>
        <div class="budget-card">
          <div class="label">Avg Low</div>
          <div class="value">${weatherData.low}°C</div>
        </div>
        <div class="budget-card">
          <div class="label">Rainfall</div>
          <div class="value">${weatherData.rainfall}mm</div>
        </div>
        <div class="budget-card">
          <div class="label">Humidity</div>
          <div class="value">${weatherData.humidity}%</div>
        </div>
      </div>

      <div style="font-family:var(--font-sans);font-size:13px;color:var(--text-secondary);line-height:1.6;">
        <h4 style="font-family:var(--font-display);font-size:14px;margin-bottom:var(--sp-2);">Packing Suggestions</h4>
        <div>${weatherData.packingTips.map(t => `<div>• ${t}</div>`).join('')}</div>
      </div>
    </div>

    <div class="groovy-card">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Monthly Overview</h3>
      <div class="trend-chart" style="height:160px;" id="weatherChart"></div>
    </div>
  `;

  // Render monthly chart
  const chart = result.querySelector("#weatherChart");
  if (chart) {
    const months = ['J','F','M','A','M','J','J','A','S','O','N','D'];
    months.forEach((m, i) => {
      const data = getHistoricalWeather(dest.toLowerCase(), i);
      const h = Math.max(((data.high - 15) / 25) * 120, 10);
      chart.appendChild(el(`<div class="trend-bar" style="height:${h}px;${i === month ? 'background:var(--burnt-sienna);' : ''}">
        <span class="val">${data.high}°</span>
        <span class="label">${m}</span>
      </div>`));
    });
  }
}

/**
 * Get historical weather data for a destination and month.
 * @param {string} dest - Destination name (lowercase)
 * @param {number} month - Month index (0-11)
 * @returns {{high: number, low: number, rainfall: number, humidity: number, packingTips: string[]}}
 */
function getHistoricalWeather(dest, month) {
  const weatherDB = {
    "singapore": { high: 31, low: 24, rainfall: 150, humidity: 84, packingTips: ["Light cotton clothing", "Umbrella or rain jacket", "Sunscreen SPF 50", "Comfortable sandals"] },
    "bali": { high: 30, low: 23, rainfall: 180, humidity: 80, packingTips: ["Light summer clothes", "Rain jacket", "Sarong for temples", "Insect repellent"] },
    "paris": { high: 19, low: 11, rainfall: 50, humidity: 72, packingTips: ["Layerable clothing", "Light jacket", "Comfortable walking shoes", "Umbrella"] },
    "tokyo": { high: 22, low: 14, rainfall: 140, humidity: 70, packingTips: ["Light layers", "Compact umbrella", "Comfortable shoes", "Small towel"] },
    "london": { high: 18, low: 11, rainfall: 60, humidity: 75, packingTips: ["Waterproof jacket", "Layers", "Umbrella essential", "Warm sweater"] },
    "new york": { high: 24, low: 16, rainfall: 100, humidity: 65, packingTips: ["Versatile layers", "Light jacket", "Comfortable walking shoes", "Sunscreen"] },
    "dubai": { high: 35, low: 25, rainfall: 10, humidity: 55, packingTips: ["Light loose clothing", "Sunscreen SPF 50", "Sunglasses", "Hat"] },
    "bangkok": { high: 33, low: 26, rainfall: 150, humidity: 75, packingTips: ["Very light clothing", "Rain jacket", "Modest clothing for temples", "Insect repellent"] },
    "sydney": { high: 22, low: 14, rainfall: 80, humidity: 65, packingTips: ["Sunscreen essential", "Light layers", "Swimwear", "Sunglasses"] },
    "rome": { high: 25, low: 15, rainfall: 60, humidity: 70, packingTips: ["Light summer clothes", "Comfortable shoes", "Sun hat", "Modest clothing for churches"] },
    "mumbai": { high: 32, low: 25, rainfall: 200, humidity: 80, packingTips: ["Light cotton clothes", "Rain gear essential", "Waterproof bag", "Insect repellent"] },
    "delhi": { high: 33, low: 24, rainfall: 180, humidity: 70, packingTips: ["Light breathable clothing", "Rain jacket", "Sunscreen", "Insect repellent"] },
  };

  for (const [key, val] of Object.entries(weatherDB)) {
    if (dest.includes(key)) {
      // Adjust for month (simplified seasonal variation)
      const seasonalAdjust = Math.sin((month - 3) * Math.PI / 6) * 5;
      return {
        high: Math.round(val.high + seasonalAdjust),
        low: Math.round(val.low + seasonalAdjust * 0.5),
        rainfall: Math.round(val.rainfall * (1 + Math.sin((month - 6) * Math.PI / 6) * 0.5)),
        humidity: val.humidity,
        packingTips: val.packingTips
      };
    }
  }

  return { high: 25, low: 18, rainfall: 80, humidity: 70, packingTips: ["Check local forecast", "Pack layers", "Bring rain gear", "Comfortable shoes"] };
}


/* ─────────────────────────────────────────────────────────────────────
   5. CROWD LEVEL INSIGHTS
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the crowd levels page with attraction search.
 * @param {Element} container - Page container element
 */
export function renderCrowdInsights(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Crowd Levels</h1>
      <p class="subtitle">Best times to visit popular attractions</p>
    </div>

    <div class="groovy-card" style="margin-bottom:var(--sp-5);">
      <div style="display:flex;gap:var(--sp-3);align-items:flex-end;">
        <div style="flex:1;">
          <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Attraction</label>
          <input class="input" id="crowdAttraction" placeholder="e.g. Eiffel Tower" />
        </div>
        <div style="flex:1;">
          <label style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);display:block;margin-bottom:4px;">Date</label>
          <input class="input" type="date" id="crowdDate" value="${state.trip.departDate || ''}" />
        </div>
        <button class="btn btn-primary" id="crowdBtn">Check</button>
      </div>
    </div>

    <div id="crowdResult"></div>

    <div class="groovy-card" style="margin-top:var(--sp-5);">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">General Tips</h3>
      <div style="font-family:var(--font-sans);font-size:13px;color:var(--text-secondary);line-height:1.6;">
        <div>🌅 Visit popular attractions early morning (before 10 AM) or late afternoon (after 4 PM)</div>
        <div>📅 Weekdays are generally less crowded than weekends</div>
        <div>🎫 Book tickets online in advance to skip queues</div>
        <div>📱 Check real-time crowd levels on Google Maps before visiting</div>
        <div>🏖️ Off-season travel means fewer crowds and lower prices</div>
      </div>
    </div>
  `;

  container.querySelector("#crowdBtn")?.addEventListener("click", () => {
    searchCrowdLevels(container);
  });
}

/**
 * Search and display crowd level data for an attraction.
 * @param {Element} container - Page container element
 */
function searchCrowdLevels(container) {
  const result = container.querySelector("#crowdResult");
  if (!result) return;

  const attraction = container.querySelector("#crowdAttraction")?.value.trim() || "";
  const date = container.querySelector("#crowdDate")?.value || "";

  if (!attraction) {
    result.innerHTML = '<div class="empty-state"><p>Enter an attraction name</p></div>';
    return;
  }

  // Simulated crowd data
  const crowdData = getCrowdData(attraction, date);

  result.innerHTML = `
    <div class="groovy-card">
      <h3 style="font-family:var(--font-display);font-size:18px;margin-bottom:var(--sp-4);color:var(--burnt-sienna-light);">${attraction}</h3>

      <div class="grid-2" style="margin-bottom:var(--sp-4);">
        <div>
          <div style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);margin-bottom:var(--sp-2);">Expected Crowd Level</div>
          <div style="display:flex;align-items:center;gap:var(--sp-3);">
            <div style="flex:1;height:12px;background:var(--bg-secondary);border-radius:6px;overflow:hidden;">
              <div style="height:100%;width:${crowdData.level}%;background:${crowdData.level > 70 ? 'var(--rust)' : crowdData.level > 40 ? 'var(--mustard)' : 'var(--olive)'};border-radius:6px;"></div>
            </div>
            <span style="font-family:var(--font-display);font-size:14px;color:${crowdData.level > 70 ? 'var(--rust)' : crowdData.level > 40 ? 'var(--mustard)' : 'var(--olive-light)'};">${crowdData.level}%</span>
          </div>
          <div style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);margin-top:4px;">${crowdData.label}</div>
        </div>
        <div>
          <div style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);margin-bottom:var(--sp-2);">Best Time to Visit</div>
          <div style="font-family:var(--font-display);font-size:16px;color:var(--olive-light);">${crowdData.bestTime}</div>
        </div>
      </div>

      <div style="font-family:var(--font-sans);font-size:13px;color:var(--text-secondary);">
        <div>📊 <strong>Peak hours:</strong> ${crowdData.peakHours}</div>
        <div>🕐 <strong>Average wait:</strong> ${crowdData.waitTime}</div>
        <div>💡 <strong>Tip:</strong> ${crowdData.tip}</div>
      </div>

      <div style="margin-top:var(--sp-4);">
        <div style="font-family:var(--font-sans);font-size:12px;color:var(--text-muted);margin-bottom:var(--sp-2);">Hourly Crowd Pattern</div>
        <div style="display:flex;gap:4px;align-items:flex-end;height:60px;">
          ${crowdData.hourly.map((h, i) => `
            <div style="flex:1;height:${h}%;background:${h > 70 ? 'var(--rust)' : h > 40 ? 'var(--mustard)' : 'var(--olive)'};border-radius:2px 2px 0 0;" title="${6 + i}:00 — ${h}% crowded"></div>
          `).join('')}
        </div>
        <div style="display:flex;justify-content:space-between;font-family:var(--font-mono);font-size:9px;color:var(--text-muted);margin-top:4px;">
          <span>6AM</span><span>12PM</span><span>6PM</span><span>10PM</span>
        </div>
      </div>
    </div>
  `;
}

/**
 * Get simulated crowd data for an attraction on a given date.
 * @param {string} attraction - Attraction name
 * @param {string} date - Date string (YYYY-MM-DD)
 * @returns {{level: number, bestTime: string, peakHours: string, waitTime: string, tip: string, hourly: number[]}}
 */
function getCrowdData(attraction, date) {
  const lower = attraction.toLowerCase();
  const dateObj = date ? new Date(date) : new Date();
  const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;

  let baseData = {
    level: isWeekend ? 65 : 45,
    bestTime: "Early morning (before 10 AM)",
    peakHours: "11 AM - 3 PM",
    waitTime: "15-30 minutes",
    tip: "Book skip-the-line tickets to avoid queues",
    hourly: [20, 35, 55, 75, 85, 90, 80, 65, 50, 35, 25, 15]
  };

  if (lower.includes("eiffel") || lower.includes("tower")) {
    baseData.level = isWeekend ? 85 : 70;
    baseData.bestTime = "9:00 AM opening or after 7 PM";
    baseData.peakHours = "11 AM - 4 PM";
    baseData.waitTime = "45-90 minutes without skip-the-line";
    baseData.tip = "Sunset visit offers best experience — book sunset time slot";
  } else if (lower.includes("louvre") || lower.includes("museum")) {
    baseData.level = isWeekend ? 80 : 60;
    baseData.bestTime = "Wednesday or Friday evening";
    baseData.peakHours = "10 AM - 2 PM";
    baseData.waitTime = "30-60 minutes";
    baseData.tip = "Enter via Carousel du Louvre to avoid main queue";
  } else if (lower.includes("temple") || lower.includes("sagrada")) {
    baseData.level = isWeekend ? 75 : 55;
    baseData.bestTime = "First entry slot of the day";
    baseData.peakHours = "11 AM - 3 PM";
    baseData.waitTime = "20-40 minutes";
    baseData.tip = "Book online tickets — often sold out for same-day";
  } else if (lower.includes("universal") || lower.includes("disney") || lower.includes("studio")) {
    baseData.level = isWeekend ? 90 : 70;
    baseData.bestTime = "Arrive at park opening, stay until close";
    baseData.peakHours = "12 PM - 5 PM";
    baseData.waitTime = "60-120 minutes for popular rides";
    baseData.tip = "Use single rider lines for shorter waits";
  } else if (lower.includes("market") || lower.includes("night market")) {
    baseData.level = isWeekend ? 80 : 50;
    baseData.bestTime = "Early evening (6-7 PM)";
    baseData.peakHours = "7 PM - 10 PM";
    baseData.waitTime = "5-10 minutes";
    baseData.tip = "Bring cash — many vendors don't accept cards";
  }

  return baseData;
}


/* ─────────────────────────────────────────────────────────────────────
   6. TRAVEL FREQUENCY STATS
   ───────────────────────────────────────────────────────────────────── */
/**
 * Render the travel frequency stats page with charts and insights.
 * @param {Element} container - Page container element
 */
export function renderTravelFrequency(container) {
  const trips = state.savedTrips || [];
  const currentYear = new Date().getFullYear();

  // Calculate stats
  const thisYearTrips = trips.filter(t => {
    const depart = t.trip?.departDate;
    return depart && new Date(depart).getFullYear() === currentYear;
  });

  const totalTrips = trips.length;
  const totalDays = trips.reduce((sum, t) => {
    return sum + daysBetween(t.trip?.departDate, t.trip?.returnDate).length;
  }, 0);

  const countries = new Set(trips.map(t => t.trip?.destName).filter(Boolean)).size;

  const thisYearDays = thisYearTrips.reduce((sum, t) => {
    return sum + daysBetween(t.trip?.departDate, t.trip?.returnDate).length;
  }, 0);

  const totalSpend = trips.reduce((sum, t) => {
    return sum + Object.values(t.itinerary || {}).flat().reduce((s, i) => s + (i.cost || 0), 0);
  }, 0);

  // Monthly breakdown for current year
  const monthlyTrips = Array(12).fill(0);
  trips.forEach(t => {
    const depart = t.trip?.departDate;
    if (depart) {
      const d = new Date(depart);
      if (d.getFullYear() === currentYear) {
        monthlyTrips[d.getMonth()]++;
      }
    }
  });

  // Year breakdown
  const yearlyTrips = {};
  trips.forEach(t => {
    const year = t.trip?.departDate?.slice(0, 4) || "Unknown";
    yearlyTrips[year] = (yearlyTrips[year] || 0) + 1;
  });

  container.innerHTML = `
    <div class="page-header">
      <h1>Travel Frequency</h1>
      <p class="subtitle">Your travel stats and patterns</p>
    </div>

    <div class="grid-4" style="margin-bottom:var(--sp-6);">
      <div class="budget-card">
        <div class="label">Total Trips</div>
        <div class="value">${totalTrips}</div>
      </div>
      <div class="budget-card">
        <div class="label">Countries</div>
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

    <div class="grid-2" style="margin-bottom:var(--sp-5);">
      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">${currentYear} Stats</h3>
        <div class="budget-line"><span>Trips this year</span><span style="font-weight:600;">${thisYearTrips.length}</span></div>
        <div class="budget-line"><span>Days traveled</span><span>${thisYearDays}</span></div>
        <div class="budget-line"><span>Avg trip length</span><span>${thisYearTrips.length ? Math.round(thisYearDays / thisYearTrips.length) : 0} days</span></div>
        <div class="budget-line"><span>Monthly average</span><span>${(thisYearTrips.length / Math.max(new Date().getMonth() + 1, 1)).toFixed(1)} trips</span></div>
      </div>

      <div class="groovy-card">
        <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Travel Insights</h3>
        <div style="font-family:var(--font-sans);font-size:13px;color:var(--text-secondary);line-height:1.6;">
          ${getTravelInsights(trips, thisYearTrips)}
        </div>
      </div>
    </div>

    <div class="groovy-card" style="margin-bottom:var(--sp-5);">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">${currentYear} Monthly Activity</h3>
      <div class="trend-chart" style="height:120px;" id="monthlyChart"></div>
    </div>

    <div class="groovy-card">
      <h3 style="font-family:var(--font-display);font-size:16px;margin-bottom:var(--sp-3);color:var(--burnt-sienna-light);">Yearly History</h3>
      <div id="yearlyList"></div>
    </div>
  `;

  // Render monthly chart
  const chart = container.querySelector("#monthlyChart");
  if (chart) {
    const months = ['J','F','M','A','M','J','J','A','S','O','N','D'];
    const maxTrips = Math.max(...monthlyTrips, 1);
    months.forEach((m, i) => {
      const h = Math.max((monthlyTrips[i] / maxTrips) * 100, 5);
      chart.appendChild(el(`<div class="trend-bar" style="height:${h}px;">
        <span class="val">${monthlyTrips[i]}</span>
        <span class="label">${m}</span>
      </div>`));
    });
  }

  // Render yearly list
  const yearlyList = container.querySelector("#yearlyList");
  if (yearlyList) {
    const years = Object.entries(yearlyTrips).sort((a, b) => b[0].localeCompare(a[0]));
    if (years.length) {
      years.forEach(([year, count]) => {
        yearlyList.appendChild(el(`<div class="budget-line">
          <span>${year}</span>
          <span style="font-weight:600;">${count} trip${count > 1 ? 's' : ''}</span>
        </div>`));
      });
    } else {
      yearlyList.innerHTML = '<p style="font-size:13px;color:var(--text-muted);">No trip history yet</p>';
    }
  }
}

/**
 * Generate travel insights text based on trip history.
 * @param {Array<Object>} allTrips - All saved trips
 * @param {Array<Object>} thisYearTrips - Trips this year
 * @returns {string} - HTML insights string
 */
function getTravelInsights(allTrips, thisYearTrips) {
  if (!allTrips.length) {
    return '<div>📊 Start adding trips to see your travel insights!</div>';
  }

  const insights = [];

  // Travel frequency
  if (thisYearTrips.length >= 4) {
    insights.push('🔥 You\'re an avid traveler — 4+ trips this year!');
  } else if (thisYearTrips.length >= 2) {
    insights.push('✈️ You\'re on track for a great travel year!');
  } else if (thisYearTrips.length === 1) {
    insights.push('🌍 One trip down — time to plan the next adventure!');
  }

  // Average trip length
  const avgLength = allTrips.reduce((sum, t) => sum + daysBetween(t.trip?.departDate, t.trip?.returnDate).length, 0) / allTrips.length;
  if (avgLength <= 3) {
    insights.push('⚡ You prefer quick getaways and weekend trips');
  } else if (avgLength <= 7) {
    insights.push('📅 You typically take week-long vacations');
  } else {
    insights.push('🎒 You love extended travel and deep exploration');
  }

  // Repeat destinations
  const destCounts = {};
  allTrips.forEach(t => {
    const dest = t.trip?.destName;
    if (dest) destCounts[dest] = (destCounts[dest] || 0) + 1;
  });
  const repeats = Object.entries(destCounts).filter(([, c]) => c > 1);
  if (repeats.length) {
    insights.push(`❤️ You love visiting ${repeats[0][0]} — ${repeats[0][1]} times!`);
  }

  return insights.join('<div style="margin-top:8px;"></div>') || '<div>📊 Keep traveling to unlock more insights!</div>';
}
