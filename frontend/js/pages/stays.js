import { state, saveState, $, el, api, showToast, money, showSkeleton, setBoard, emptyRow, errorRow, setLatestStays } from "../app.js";
import { addToItineraryPrompt } from "../helpers.js";

export async function init(container) {
  const t = state.trip;
  container.innerHTML = `
    <div class="page-header">
      <h1>Stays</h1>
      <p class="subtitle">Hotels and rentals in ${t.destName || "your destination"}${t.departDate ? " from " + t.departDate : ""}</p>
    </div>
    <div style="display:flex;gap:10px;margin-bottom:var(--sp-5);flex-wrap:wrap;">
      <select class="input" style="max-width:200px;" id="hotelSort">
        <option value="">Sort: relevance</option>
        <option value="3">Lowest price</option>
        <option value="8">Highest rating</option>
      </select>
      <button class="btn btn-ghost" id="refreshHotels">Refresh</button>
    </div>
    <div id="hotelsBoard" class="section"></div>
  `;

  if (!t.destName || !t.departDate) {
    setBoard("hotelsBoard", emptyRow("Set your destination and dates on the home page."));
    return;
  }

  await searchHotels();

  $("#hotelSort")?.addEventListener("change", searchHotels);
  $("#refreshHotels")?.addEventListener("click", searchHotels);
}

async function searchHotels() {
  const t = state.trip;
  showSkeleton("hotelsBoard", 4);
  try {
    const checkOut = t.returnDate || addDays(t.departDate, 1);
    const data = await api("/api/hotels", {
      q: t.destName,
      check_in_date: t.departDate,
      check_out_date: checkOut !== t.departDate ? checkOut : addDays(t.departDate, 1),
      adults: t.travelers,
      rating: $("#hotelSort")?.value === "8" ? "8" : undefined,
    });

    setLatestStays(data);

    if (!data.length) { setBoard("hotelsBoard", emptyRow("No stays found.")); return; }

    let sorted = data;
    if ($("#hotelSort")?.value === "3") sorted = [...data].sort((a, b) => (a.price_per_night || 1e9) - (b.price_per_night || 1e9));

    const board = el(`<div class="section"></div>`);
    sorted.slice(0, 10).forEach(p => board.appendChild(renderStay(p)));
    setBoard("hotelsBoard", board);
  } catch(e) { setBoard("hotelsBoard", errorRow(e.message)); }
}

function renderStay(p) {
  const card = el(`
    <div class="retro stay-card" style="margin-bottom:var(--sp-3);">
      <div class="stay-header">
        <div>
          <div class="stay-name">${p.name || "Unnamed"}</div>
          <div class="meta-sub">${p.type || ""} ${p.rating ? "\u2605 " + p.rating : ""} ${p.reviews_count ? "(" + p.reviews_count + " reviews)" : ""}</div>
        </div>
        <div class="price" style="color:var(--amber);">${money(p.price_per_night, state.currency)}<small>per night</small></div>
      </div>
      <div class="meta-tags">
        ${(p.amenities || []).slice(0, 4).map(a => `<span class="badge badge-teal">${a}</span>`).join("")}
        ${p.hotel_class ? `<span class="badge badge-amber">Class ${p.hotel_class}</span>` : ""}
      </div>
      <div style="display:flex;gap:8px;margin-top:var(--sp-3);">
        <button class="btn btn-sm btn-primary select-hotel">Select</button>
        <button class="btn btn-sm btn-ghost add-itin">+ Itinerary</button>
      </div>
    </div>
  `);

  card.querySelector(".select-hotel").addEventListener("click", () => {
    state.selectedHotel = { title: p.name, pricePerNight: p.price_per_night };
    saveState();
    showToast("Hotel selected!");
    card.querySelector(".select-hotel").textContent = "Selected";
  });

  card.querySelector(".add-itin").addEventListener("click", () => {
    addToItineraryPrompt("Stay", p.name, p.price_per_night, p.latitude, p.longitude);
  });

  return card;
}

function addDays(dateStr, n) {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
