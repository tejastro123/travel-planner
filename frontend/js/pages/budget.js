import { state, saveState, $, el, api, showToast, money, daysBetween } from "../app.js";

export async function init(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Budget</h1>
      <p class="subtitle">Track costs and split expenses with friends</p>
    </div>
    <div style="display:flex;gap:10px;margin-bottom:var(--sp-5);align-items:center;">
      <label class="sub-label" style="margin:0;">Convert to:</label>
      <select class="input" style="max-width:140px;" id="budgetCurrency">
        <option value="USD">USD ($)</option>
        <option value="INR">INR (\u20b9)</option>
        <option value="EUR">EUR (\u20ac)</option>
        <option value="SGD">SGD (S$)</option>
        <option value="GBP">GBP (\u00a3)</option>
        <option value="JPY">JPY (\u00a5)</option>
      </select>
    </div>
    <div id="budgetBoard"></div>

    <div class="splitter-section" style="margin-top:var(--sp-7);">
      <h2 style="font-family:var(--font-display);margin-bottom:var(--sp-4);">Group Expense Splitter</h2>
      <div style="display:flex;gap:10px;margin-bottom:var(--sp-4);flex-wrap:wrap;">
        <input class="input" id="friendName" placeholder="Friend's name" style="max-width:200px;" />
        <button class="btn btn-ghost" id="addFriendBtn">Add Friend</button>
        <div id="friendTags" style="display:flex;gap:8px;flex-wrap:wrap;"></div>
      </div>
      <div id="splitLedger"></div>
    </div>
    <div id="toastContainer" class="toast-container"></div>
  `;

  renderBudget();
  renderFriends();

  document.getElementById("budgetCurrency").value = state.currency;
  document.getElementById("budgetCurrency")?.addEventListener("change", handleCurrency);
  document.getElementById("addFriendBtn")?.addEventListener("click", addFriend);
}

function renderBudget() {
  const board = document.getElementById("budgetBoard");
  if (!board) return;
  const nights = state.trip.departDate && state.trip.returnDate
    ? Math.max(daysBetween(state.trip.departDate, state.trip.returnDate).length - 1, 1) : 1;
  const travelers = state.trip.travelers || 1;
  const flightTotal = state.selectedFlight ? state.selectedFlight.price * travelers : 0;
  const hotelTotal = state.selectedHotel ? state.selectedHotel.pricePerNight * nights : 0;
  let itinTotal = 0;
  Object.values(state.itinerary).forEach(items => items.forEach(it => { itinTotal += Number(it.cost) || 0; }));
  const total = flightTotal + hotelTotal + itinTotal;

  board.innerHTML = `
    <div class="budget-grid">
      <div class="retro budget-card"><div class="label">Flights</div><div class="value">${money(flightTotal, state.currency)}</div></div>
      <div class="retro budget-card"><div class="label">Stay (${nights} night${nights > 1 ? "s" : ""})</div><div class="value">${money(hotelTotal, state.currency)}</div></div>
      <div class="retro budget-card"><div class="label">Itinerary</div><div class="value">${money(itinTotal, state.currency)}</div></div>
      <div class="retro budget-card total"><div class="label">Trip Total</div><div class="value">${money(total, state.currency)}</div></div>
    </div>
    <div style="margin-top:var(--sp-4);">
      ${state.selectedFlight ? `<div class="budget-line"><span>Flight: ${state.selectedFlight.title}</span><span>${money(state.selectedFlight.price, state.currency)} \u00d7 ${travelers}</span></div>` : ""}
      ${state.selectedHotel ? `<div class="budget-line"><span>Stay: ${state.selectedHotel.title}</span><span>${money(state.selectedHotel.pricePerNight, state.currency)} \u00d7 ${nights}</span></div>` : ""}
      ${Object.entries(state.itinerary).flatMap(([day, items]) =>
        items.filter(it => it.cost).map(it => `<div class="budget-line"><span>${day} \u2014 ${it.title}</span><span>${money(it.cost, state.currency)}</span></div>`)
      ).join("")}
      ${!state.selectedFlight && !state.selectedHotel && itinTotal === 0 ? `<p class="empty-state" style="padding:20px 0;">Select a flight/stay and add itinerary costs to build your budget.</p>` : ""}
    </div>
  `;
}

async function handleCurrency() {
  const newCurr = document.getElementById("budgetCurrency").value;
  if (newCurr === state.currency) return;
  showToast(`Converting to ${newCurr}...`, "info");
  try {
    const data = await api("/api/currency/convert", { from_currency: "USD", to_currency: newCurr });
    state.currency = newCurr;
    state.currencyRate = data.rate;
    saveState();
    renderBudget();
    showToast(`1 USD = ${data.rate} ${newCurr}`);
  } catch(e) { showToast("Conversion failed", "error"); }
}

function renderFriends() {
  const tags = document.getElementById("friendTags");
  if (!tags) return;
  tags.innerHTML = "";
  (state.friends || []).forEach(name => {
    const tag = el(`<div class="friend-tag"><span>${name}</span><span class="remove">&times;</span></div>`);
    tag.querySelector(".remove").addEventListener("click", () => {
      state.friends = state.friends.filter(f => f !== name);
      saveState(); renderFriends(); renderSplit();
    });
    tags.appendChild(tag);
  });
  renderSplit();
}

function addFriend() {
  const input = document.getElementById("friendName");
  const name = input?.value.trim();
  if (!name) return;
  if (!state.friends) state.friends = [];
  if (!state.friends.includes(name)) {
    state.friends.push(name);
    saveState(); renderFriends();
  }
  input.value = "";
}

function renderSplit() {
  const ledger = document.getElementById("splitLedger");
  if (!ledger) return;
  if (!state.friends?.length) {
    ledger.innerHTML = `<p style="font-size:12px;color:var(--text-muted);">Add friends to start splitting.</p>`;
    return;
  }

  let total = 0;
  if (state.selectedFlight) total += state.selectedFlight.price;
  if (state.selectedHotel) total += state.selectedHotel.pricePerNight * 3;
  Object.values(state.itinerary).forEach(items => items.forEach(it => { total += it.cost || 0; }));

  const count = state.friends.length + 1;
  const share = total / count;

  ledger.innerHTML = `
    <div class="split-line"><span>Total Expenses</span><strong>${money(total, state.currency)}</strong></div>
    <div class="split-line"><span>Per person (${count} people)</span><strong>${money(share, state.currency)}</strong></div>
    <div style="margin-top:var(--sp-4);padding-top:var(--sp-3);border-top:1px solid var(--border);">
      <h4 style="font-family:var(--font-display);font-size:14px;margin-bottom:var(--sp-3);">Settlement Balances</h4>
      ${state.friends.map(f => `<div class="split-line owes"><span>${f} owes you</span><strong>${money(share, state.currency)}</strong></div>`).join("")}
    </div>
  `;
}
