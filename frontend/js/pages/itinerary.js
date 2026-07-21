import { state, saveState, $, $all, el, api, showToast, money, daysBetween, navigateTo, latestStays, latestActivities, latestEvents } from "../app.js";
import { undoItinerary, redoItinerary } from "../polish.js";

let activeDay = null;
let itinMap = null;
let itinMarkers = [];
let itinLine = null;

export async function init(container) {
  const days = ensureDays();

  container.innerHTML = `
    <div class="page-header">
      <h1>Itinerary</h1>
      <p class="subtitle">Drag to reorder, or use arrow keys to rearrange and Alt+Arrow to change time slots.</p>
    </div>
    <div style="display:flex;gap:10px;margin-bottom:var(--sp-5);">
      <button class="btn btn-primary" id="aiDraftBtn">AI Draft Plan</button>
      <div class="history-bar" style="margin-bottom:0;">
        <button id="undoBtn" title="Undo (Ctrl+Z)" aria-label="Undo itinerary change">↩</button>
        <button id="redoBtn" title="Redo (Ctrl+Shift+Z)" aria-label="Redo itinerary change">↪</button>
      </div>
    </div>
    <div class="layout-split">
      <div>
        <div class="itin-day-tabs" id="dayTabs"></div>
        <div id="itineraryBoard"></div>
      </div>
      <div class="map-container" id="itinMap"></div>
    </div>
    <div id="toastContainer" class="toast-container"></div>

    <div class="modal-backdrop" id="itinModal">
      <div class="modal-content glass">
        <div class="modal-header"><h2 id="itinModalTitle">Edit Stop</h2><p id="itinModalSub">Customize your plan entry</p></div>
        <div class="modal-body">
          <div style="margin-bottom:12px;"><label class="sub-label">Day</label><select class="input" id="itinModalDay"></select></div>
          <div style="margin-bottom:12px;"><label class="sub-label">Time Slot</label><select class="input" id="itinModalSlot">
            <option value="Morning">Morning</option><option value="Afternoon">Afternoon</option>
            <option value="Evening">Evening</option><option value="Night">Night</option>
          </select></div>
          <div style="display:flex;gap:12px;margin-bottom:12px;">
            <div style="flex:1;"><label class="sub-label">Cost</label><input class="input" type="number" id="itinModalCost" placeholder="0" /></div>
            <div style="flex:1;"><label class="sub-label">Duration (hrs)</label><input class="input" type="number" id="itinModalDur" placeholder="e.g. 2" step="0.5" /></div>
          </div>
          <div style="margin-bottom:16px;"><label class="sub-label">Notes</label><textarea class="input" id="itinModalNotes" rows="3" placeholder="Reservation ref, what to bring..."></textarea></div>
          <div style="display:flex;justify-content:flex-end;gap:10px;">
            <button class="btn btn-ghost" id="itinModalCancel">Cancel</button>
            <button class="btn btn-primary" id="itinModalSave">Save</button>
          </div>
        </div>
      </div>
    </div>
  `;

  if (!days.length) {
    document.getElementById("itineraryBoard").innerHTML = `<div class="empty-state"><p>Set trip dates on the home page to generate day tabs.</p></div>`;
    return;
  }

  if (!activeDay || !days.includes(activeDay)) activeDay = days[0];

  initMap();
  renderDayTabs();
  renderItinerary();

  document.getElementById("aiDraftBtn")?.addEventListener("click", runAIDraft);
  document.getElementById("itinModalCancel")?.addEventListener("click", closeModal);
  document.getElementById("itinModalSave")?.addEventListener("click", saveModal);

  document.getElementById("undoBtn")?.addEventListener("click", () => { undoItinerary(); renderItinerary(); });
  document.getElementById("redoBtn")?.addEventListener("click", () => { redoItinerary(); renderItinerary(); });

  return () => { if (itinMap) { itinMap.remove(); itinMap = null; } };
}

function ensureDays() {
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);
  days.forEach(d => { if (!state.itinerary[d]) state.itinerary[d] = []; });
  return days;
}

function initMap() {
  try {
    itinMap = L.map("itinMap").setView([1.352, 103.819], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap'
    }).addTo(itinMap);
  } catch(e) {}
}

function renderDayTabs() {
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);
  const tabs = document.getElementById("dayTabs");
  tabs.innerHTML = "";
  days.forEach((d, i) => {
    const tab = el(`<button class="itin-day-tab ${d === activeDay ? "active" : ""}">Day ${i + 1}<br><small>${d}</small></button>`);
    tab.addEventListener("click", () => { activeDay = d; renderDayTabs(); renderItinerary(); });
    tabs.appendChild(tab);
  });
}

function renderItinerary() {
  const board = document.getElementById("itineraryBoard");
  board.innerHTML = "";
  const items = state.itinerary[activeDay] || [];

  const slots = [
    { name: "Morning", icon: "\ud83c\udf05" },
    { name: "Afternoon", icon: "\u2600\ufe0f" },
    { name: "Evening", icon: "\ud83c\udf06" },
    { name: "Night", icon: "\ud83c\udf19" }
  ];

  slots.forEach(slot => {
    const section = el(`<div class="itin-timeslot">
      <div class="itin-timeslot-header">${slot.icon} ${slot.name} <span class="stamp">${slot.name}</span></div>
      <div class="slot-list" data-slot="${slot.name}"></div>
    </div>`);
    const list = section.querySelector(".slot-list");
    const slotItems = items.filter(it => (it.timeSlot || "Morning") === slot.name);

    if (!slotItems.length) {
      list.innerHTML = `<p style="font-size:11px;color:var(--text-muted);padding:8px 0;">Nothing planned yet</p>`;
    } else {
      slotItems.forEach(item => {
        const row = el(`
          <div class="itin-item retro-item" draggable="true" data-id="${item.id}">
            <div style="flex:1;">
              <span class="tag">${item.tag}</span><strong>${item.title}</strong>
              <div class="item-meta">
                ${item.cost ? `<span>${money(item.cost, state.currency)}</span>` : ""}
                ${item.duration ? `<span>${item.duration}h</span>` : ""}
              </div>
              ${item.notes ? `<div style="font-size:11px;color:var(--text-muted);font-style:italic;margin-top:4px;">${item.notes}</div>` : ""}
            </div>
            <div class="item-actions">
              <button class="edit-btn" title="Edit">&#9998;</button>
              <button class="remove-btn" title="Remove">&times;</button>
            </div>
          </div>
        `);
        addDrag(row, item.id);
        row.querySelector(".edit-btn").addEventListener("click", () => openEditModal(item));
        row.querySelector(".remove-btn").addEventListener("click", () => removeItem(item.id));
        list.appendChild(row);
      });
    }

    // Cross-slot drop: allow dropping items onto this slot container
    list.addEventListener("dragover", (e) => { e.preventDefault(); list.style.background = "rgba(240,169,58,0.04)"; });
    list.addEventListener("dragleave", () => { list.style.background = ""; });
    list.addEventListener("drop", (e) => {
      e.preventDefault();
      list.style.background = "";
      const srcId = e.dataTransfer.getData("text/plain");
      const items = state.itinerary[activeDay] || [];
      const srcItem = items.find(it => it.id === srcId);
      if (srcItem && srcItem.timeSlot !== slot.name) {
        srcItem.timeSlot = slot.name;
        saveState(); renderItinerary();
        showToast(`Moved to ${slot.name}`, "info");
      }
    });

    board.appendChild(section);
  });

  updateMapMarkers(items);
}

function addDrag(el, id) {
  el.setAttribute("draggable", "true");
  el.setAttribute("tabindex", "0");
  el.setAttribute("role", "listitem");
  el.setAttribute("aria-label", "Drag to reorder or use arrow keys");
  el.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/plain", id); e.stopPropagation(); });
  el.addEventListener("dragover", (e) => { e.preventDefault(); el.style.borderTopColor = "var(--amber)"; });
  el.addEventListener("dragleave", () => { el.style.borderTopColor = ""; });
  el.addEventListener("drop", (e) => {
    e.preventDefault(); el.style.borderTopColor = "";
    const srcId = e.dataTransfer.getData("text/plain");
    if (srcId === id) return;
    const items = state.itinerary[activeDay] || [];
    const si = items.findIndex(it => it.id === srcId);
    const ti = items.findIndex(it => it.id === id);
    if (si !== -1 && ti !== -1) {
      const [dragged] = items.splice(si, 1);
      dragged.timeSlot = items[ti]?.timeSlot || "Morning";
      items.splice(ti, 0, dragged);
      saveState(); renderItinerary();
    }
  });
  // Keyboard alternatives
  el.addEventListener("keydown", (e) => {
    const items = state.itinerary[activeDay] || [];
    const idx = items.findIndex(it => it.id === id);
    if (idx === -1) return;
    if (e.key === "ArrowUp" && !e.altKey) {
      e.preventDefault();
      if (idx > 0) { [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]]; saveState(); renderItinerary(); }
    } else if (e.key === "ArrowDown" && !e.altKey) {
      e.preventDefault();
      if (idx < items.length - 1) { [items[idx], items[idx + 1]] = [items[idx + 1], items[idx]]; saveState(); renderItinerary(); }
    } else if (e.key === "ArrowUp" && e.altKey) {
      e.preventDefault();
      const slotOrder = ["Morning", "Afternoon", "Evening", "Night"];
      const cur = items[idx].timeSlot || "Morning";
      const si = slotOrder.indexOf(cur);
      if (si > 0) { items[idx].timeSlot = slotOrder[si - 1]; saveState(); renderItinerary(); }
    } else if (e.key === "ArrowDown" && e.altKey) {
      e.preventDefault();
      const slotOrder = ["Morning", "Afternoon", "Evening", "Night"];
      const cur = items[idx].timeSlot || "Morning";
      const si = slotOrder.indexOf(cur);
      if (si < slotOrder.length - 1) { items[idx].timeSlot = slotOrder[si + 1]; saveState(); renderItinerary(); }
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      state.itinerary[activeDay] = items.filter(it => it.id !== id);
      saveState(); renderItinerary();
      showToast("Removed", "info");
    }
  });
}

function removeItem(id) {
  state.itinerary[activeDay] = (state.itinerary[activeDay] || []).filter(it => it.id !== id);
  saveState(); renderItinerary();
  showToast("Removed from itinerary", "info");
}

let editItem = null;
function openEditModal(item) {
  editItem = item;
  const modal = document.getElementById("itinModal");
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);
  const daySel = document.getElementById("itinModalDay");
  daySel.innerHTML = "";
  days.forEach((d, i) => { daySel.appendChild(el(`<option value="${d}">Day ${i + 1} (${d})</option>`)); });

  document.getElementById("itinModalTitle").textContent = "Edit Stop";
  document.getElementById("itinModalSub").textContent = item.title;
  daySel.value = activeDay;
  document.getElementById("itinModalSlot").value = item.timeSlot || "Morning";
  document.getElementById("itinModalCost").value = item.cost || "";
  document.getElementById("itinModalDur").value = item.duration || "";
  document.getElementById("itinModalNotes").value = item.notes || "";
  modal.classList.add("active");
}

function closeModal() { document.getElementById("itinModal")?.classList.remove("active"); editItem = null; }

function saveModal() {
  if (!editItem) return;
  const newDay = document.getElementById("itinModalDay").value;
  const data = {
    timeSlot: document.getElementById("itinModalSlot").value,
    cost: parseFloat(document.getElementById("itinModalCost").value) || 0,
    duration: parseFloat(document.getElementById("itinModalDur").value) || null,
    notes: document.getElementById("itinModalNotes").value.trim()
  };

  if (newDay !== activeDay) {
    state.itinerary[activeDay] = (state.itinerary[activeDay] || []).filter(it => it.id !== editItem.id);
    if (!state.itinerary[newDay]) state.itinerary[newDay] = [];
    state.itinerary[newDay].push({ ...editItem, ...data });
  } else {
    const target = (state.itinerary[activeDay] || []).find(it => it.id === editItem.id);
    if (target) Object.assign(target, data);
  }
  saveState(); closeModal(); renderItinerary();
  showToast("Stop updated");
}

function updateMapMarkers(items) {
  if (!itinMap) return;
  itinMarkers.forEach(m => itinMap.removeLayer(m));
  itinMarkers = [];
  if (itinLine) { itinMap.removeLayer(itinLine); itinLine = null; }
  const valid = items.filter(i => i.lat && i.lng);
  if (!valid.length) return;
  const latlngs = [];
  valid.forEach((item, idx) => {
    const pt = [item.lat, item.lng];
    latlngs.push(pt);
    const m = L.marker(pt).addTo(itinMap);
    m.bindPopup(`<strong>Stop ${idx + 1}: ${item.title}</strong><br><small>${item.tag}</small>`);
    itinMarkers.push(m);
  });
  if (latlngs.length) {
    itinMap.fitBounds(latlngs, { padding: [50, 50] });
    if (latlngs.length > 1) itinLine = L.polyline(latlngs, { color: '#f0a93a', weight: 3, dashArray: '6,8' }).addTo(itinMap);
  }
}

async function runAIDraft() {
  const days = daysBetween(state.trip.departDate, state.trip.returnDate);
  if (!days.length) { showToast("Set trip dates first.", "error"); return; }

  const btn = document.getElementById("aiDraftBtn");
  const old = btn.textContent;
  btn.textContent = "Drafting..."; btn.disabled = true;

  try {
    const data = await api("/api/ai/itinerary", {}, "POST", {
      destination: state.trip.destName || "Singapore",
      days, vibe: state.trip.vibe || "relaxed",
      activities: latestActivities || [],
      stays: latestStays || [],
      events: latestEvents || []
    });
    state.itinerary = {};
    data.days.forEach(day => {
      state.itinerary[day.date] = day.activities.map(act => ({
        id: crypto.randomUUID(), tag: act.tag, title: act.title,
        cost: act.cost, lat: null, lng: null, timeSlot: act.time_of_day || "Morning"
      }));
    });
    saveState(); renderDayTabs(); renderItinerary();
    showToast("AI itinerary generated!");
  } catch(e) { showToast("AI drafting failed: " + e.message, "error"); }
  finally { btn.textContent = old; btn.disabled = false; }
}
