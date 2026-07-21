import { state, saveState, $, el, api, showToast, money, showSkeleton, setBoard, emptyRow, errorRow } from "../app.js";
import { trackFaresPrompt } from "../helpers.js";

export async function init(container) {
  const t = state.trip;
  container.innerHTML = `
    <div class="page-header">
      <h1>Flights</h1>
      <p class="subtitle">Search and compare flights from ${t.fromCode || "origin"} to ${t.toCode || "destination"}${t.departDate ? " on " + t.departDate : ""}</p>
    </div>
    <div style="display:flex;gap:10px;margin-bottom:var(--sp-5);flex-wrap:wrap;">
      <button class="btn btn-ghost" id="trackPriceBtn">Track Fares</button>
      <button class="btn btn-ghost" id="flexibleBtn">Flexible Dates (+-3 days)</button>
    </div>
    <div id="flexibleContainer" class="retro" style="display:none;padding:var(--sp-4);margin-bottom:var(--sp-5);"></div>
    <div id="flightsBoard" class="section"><div class="empty-state"><p>Searching for flights...</p></div></div>
  `;

  if (!t.fromCode || !t.toCode || !t.departDate) {
    setBoard("flightsBoard", emptyRow("Set your trip details on the home page first."));
    return;
  }

  await searchFlights();

  $("#trackPriceBtn")?.addEventListener("click", trackFares);
  $("#flexibleBtn")?.addEventListener("click", showFlexible);
}

async function searchFlights() {
  const t = state.trip;
  showSkeleton("flightsBoard", 4);
  try {
    const data = await api("/api/flights", {
      departure_id: t.fromCode,
      arrival_id: t.toCode,
      outbound_date: t.departDate,
      return_date: t.returnDate || undefined,
      adults: t.travelers,
    });
    if (!data.length) { setBoard("flightsBoard", emptyRow("No flights found.")); return; }
    state.baseFlightPrice = data[0]?.price;

    const board = el(`<div class="section"></div>`);
    data.slice(0, 10).forEach(f => board.appendChild(renderFlight(f)));
    setBoard("flightsBoard", board);
  } catch(e) { setBoard("flightsBoard", errorRow(e.message)); }
}

function renderFlight(f) {
  const legs = f.legs || [];
  const first = legs[0], last = legs[legs.length - 1];
  const hrs = Math.floor(f.duration_mins / 60), mins = f.duration_mins % 60;

  const card = el(`
    <div class="retro flight-card result-row" style="margin-bottom:var(--sp-3);">
      <div>
        <div class="meta-title">${first?.departure_airport_id || "?"} \u2192 ${last?.arrival_airport_id || "?"} &middot; ${f.airline}</div>
        <div class="meta-sub">${first?.departure_time || ""} \u2192 ${last?.arrival_time || ""} &middot; ${hrs}h ${mins}m</div>
        <div class="meta-tags">
          <span class="badge ${f.stops === 0 ? 'badge-teal' : 'badge-amber'}">${f.stops === 0 ? "Nonstop" : f.stops + " stop" + (f.stops > 1 ? "s" : "")}</span>
          <span class="badge badge-amber">${first?.travel_class || "Economy"}</span>
          ${f.carbon_emissions_kg ? `<span class="badge badge-teal">${Math.round(f.carbon_emissions_kg)}kg CO\u2082</span>` : ""}
        </div>
      </div>
      <div class="price" style="color:var(--amber);">${money(f.price, state.currency)}<small>per person</small></div>
      <div class="actions"><button class="btn btn-sm btn-primary select-flight">Select</button></div>
    </div>
  `);

  card.querySelector(".select-flight").addEventListener("click", () => {
    state.selectedFlight = { title: `${first?.departure_airport_id} \u2192 ${last?.arrival_airport_id} (${f.airline})`, price: f.price };
    saveState();
    showToast("Flight selected!");
    card.querySelector(".select-flight").textContent = "Selected";
  });

  return card;
}

function trackFares() {
  trackFaresPrompt();
}

function showFlexible() {
  const container = $("#flexibleContainer");
  if (!container) return;
  const basePrice = state.baseFlightPrice || 350;
  const base = new Date(state.trip.departDate + "T00:00:00");
  const factors = [-0.12, 0.05, -0.04, 0, -0.06, 0.15, -0.09];

  container.style.display = "block";
  container.innerHTML = `<h4 style="font-family:var(--font-mono);font-size:12px;color:var(--text-muted);margin-bottom:12px;">Flexible Date Matrix</h4>`;
  const grid = el(`<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px;"></div>`);

  for (let i = -3; i <= 3; i++) {
    const d = new Date(base); d.setDate(base.getDate() + i);
    const ds = d.toISOString().slice(0, 10);
    const price = Math.round(basePrice * (1 + factors[i + 3]));
    const cell = el(`<div class="retro" style="text-align:center;cursor:pointer;padding:10px 6px;">
      <div style="font-size:10px;color:var(--text-muted);">${ds.slice(5)}</div>
      <div style="font-family:var(--font-mono);font-size:13px;font-weight:700;color:var(--teal-bright);">${money(price, state.currency)}</div>
    </div>`);
    cell.addEventListener("click", () => {
      state.trip.departDate = ds;
      saveState();
      container.style.display = "none";
      searchFlights();
      showToast(`Switched to ${ds}`);
    });
    grid.appendChild(cell);
  }
  container.appendChild(grid);
}
