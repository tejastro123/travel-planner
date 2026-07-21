import { state, $, el, api, showToast, showSkeleton, setBoard, emptyRow, errorRow, setLatestEvents } from "../app.js";
import { addToItineraryPrompt } from "../helpers.js";

export async function init(container) {
  const t = state.trip;
  container.innerHTML = `
    <div class="page-header">
      <h1>Events</h1>
      <p class="subtitle">Concerts, festivals, and happenings in ${t.destName || "your destination"}</p>
    </div>
    <div style="display:flex;gap:10px;margin-bottom:var(--sp-5);">
      <select class="input" style="max-width:180px;" id="eventsWindow">
        <option value="">Any date</option>
        <option value="date:today">Today</option>
        <option value="date:week">This week</option>
        <option value="date:weekend">This weekend</option>
        <option value="date:month">This month</option>
      </select>
      <button class="btn btn-primary" id="eventsBtn">Search</button>
    </div>
    <div id="eventsBoard" class="section"></div>
  `;

  if (!t.destName) {
    setBoard("eventsBoard", emptyRow("Enter a destination on the home page first."));
    return;
  }

  await searchEvents();

  $("#eventsBtn")?.addEventListener("click", searchEvents);
  $("#eventsWindow")?.addEventListener("change", searchEvents);
}

async function searchEvents() {
  const t = state.trip;
  showSkeleton("eventsBoard", 4);
  try {
    const data = await api("/api/events", {
      q: `Events in ${t.destName}`,
      htichips: $("#eventsWindow")?.value || undefined,
    });
    setLatestEvents(data);

    if (!data.length) { setBoard("eventsBoard", emptyRow("No events found.")); return; }

    const board = el(`<div class="section"></div>`);
    data.slice(0, 10).forEach(r => board.appendChild(renderEvent(r)));
    setBoard("eventsBoard", board);
  } catch(e) { setBoard("eventsBoard", errorRow(e.message)); }
}

function renderEvent(r) {
  const row = el(`
    <div class="retro result-row" style="margin-bottom:var(--sp-2);">
      <div>
        <div class="meta-title">${r.title || "Untitled"}</div>
        <div class="meta-sub">${r.date_string || ""} ${r.address ? "\u00b7 " + r.address : ""}</div>
        <div class="meta-tags">${r.venue_name ? `<span class="badge badge-rose">Venue: ${r.venue_name}</span>` : ""}</div>
      </div>
      <div class="price"></div>
      <div class="actions"><button class="btn btn-sm btn-ghost add-itin">+ Itinerary</button></div>
    </div>
  `);
  row.querySelector(".add-itin").addEventListener("click", () => {
    addToItineraryPrompt("Event", r.title, null, null, null);
  });
  return row;
}
