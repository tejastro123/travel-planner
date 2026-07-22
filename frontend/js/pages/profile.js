import { state, saveState, $, el, showToast, uid, escapeHtml } from "../app.js";

export async function init(container) {
  container.innerHTML = `
    <div class="page-header">
      <h1>Profile</h1>
      <p class="subtitle">Your travel identity, saved travelers, addresses & loyalty programs</p>
    </div>
    <div class="profile-layout">
      <nav class="profile-tabs" role="tablist" aria-label="Profile sections">
        <button class="profile-tab active" role="tab" aria-selected="true" aria-controls="profilePanel" data-tab="personal">
          <span class="tab-icon">&#x1F464;</span> Personal Info
        </button>
        <button class="profile-tab" role="tab" aria-selected="false" aria-controls="profilePanel" data-tab="travelers">
          <span class="tab-icon">&#x1F9D1;&#x200D;&#x1F91D;&#x200D;&#x1F9D1;</span> Saved Travelers
        </button>
        <button class="profile-tab" role="tab" aria-selected="false" aria-controls="profilePanel" data-tab="addresses">
          <span class="tab-icon">&#x1F4CD;</span> Address Book
        </button>
        <button class="profile-tab" role="tab" aria-selected="false" aria-controls="profilePanel" data-tab="loyalty">
          <span class="tab-icon">&#x2B50;</span> Loyalty Programs
        </button>
      </nav>
      <div class="profile-content" id="profileContent" role="tabpanel" aria-live="polite"></div>
    </div>

    <div class="modal-backdrop" id="profileModal">
      <div class="modal-content">
        <div class="modal-header"><h2 id="profileModalTitle">Add</h2><p id="profileModalSub">Enter the details below</p></div>
        <div class="modal-body" id="profileModalBody"></div>
      </div>
    </div>

    <style>
      .profile-layout { display: flex; gap: var(--sp-6); align-items: flex-start; }
      .profile-tabs { display: flex; flex-direction: column; gap: var(--sp-1); min-width: 200px; flex-shrink: 0; position: sticky; top: 84px; padding: var(--sp-2); border-radius: var(--radius-lg); background: var(--bg-card); border: var(--card-border); }
      .profile-tab { display: flex; align-items: center; gap: var(--sp-3); padding: 12px 16px; border-radius: var(--radius); font-family: var(--font-sans); font-size: 13px; font-weight: 500; color: var(--text-secondary); text-align: left; transition: all var(--transition-fast); border: none; border-left: 3px solid transparent; background: transparent; cursor: pointer; }
      .profile-tab:hover { color: var(--text-primary); background: var(--bg-elevated); }
      .profile-tab.active { color: var(--burnt-sienna); border-left-color: var(--burnt-sienna); background: rgba(196,87,42,0.06); font-weight: 600; }
      .profile-tab .tab-icon { font-size: 16px; width: 24px; text-align: center; flex-shrink: 0; }
      .profile-content { flex: 1; min-width: 0; }
      .profile-avatar { width: 64px; height: 64px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-family: var(--font-display); font-size: 24px; color: white; flex-shrink: 0; }
      .verified-badge { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; color: var(--olive); font-weight: 600; }
      .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: var(--sp-4); }
      .traveler-card, .address-card, .loyalty-card { display: flex; justify-content: space-between; align-items: flex-start; padding: var(--sp-4); border-radius: var(--radius); border: 1px solid var(--border); background: var(--bg-card); transition: all var(--transition-fast); gap: var(--sp-3); }
      .traveler-card:hover, .address-card:hover, .loyalty-card:hover { border-color: var(--border-warm); }
      .traveler-card .card-body, .address-card .card-body, .loyalty-card .card-body { flex: 1; min-width: 0; }
      .traveler-card .card-name { font-family: var(--font-sans); font-size: 14px; font-weight: 600; margin-bottom: 4px; color: var(--text-primary); }
      .traveler-card .card-meta, .address-card .card-meta, .loyalty-card .card-meta { font-size: 12px; color: var(--text-secondary); line-height: 1.5; }
      .traveler-card .card-actions, .address-card .card-actions, .loyalty-card .card-actions { display: flex; gap: var(--sp-2); flex-shrink: 0; }
      .card-list { display: flex; flex-direction: column; gap: var(--sp-3); }
      .field-group { margin-bottom: var(--sp-4); }
      .field-group label { display: block; font-family: var(--font-script); font-size: 14px; color: var(--text-secondary); margin-bottom: var(--sp-1); }
      .field-group .input { margin-top: 0; }
      .profile-section-title { font-family: var(--font-display); font-size: 18px; color: var(--terracotta); margin-bottom: var(--sp-5); display: flex; align-items: center; gap: var(--sp-3); }
      .profile-section-title .count-badge { font-family: var(--font-sans); font-size: 12px; font-weight: 600; color: var(--text-muted); background: var(--bg-elevated); padding: 2px 10px; border-radius: var(--radius-pill); }
      .button-row { display: flex; gap: var(--sp-3); align-items: center; margin-top: var(--sp-5); }
      .form-grid .full-width { grid-column: 1 / -1; }
      @media (max-width: 768px) { .profile-layout { flex-direction: column; } .profile-tabs { flex-direction: row; overflow-x: auto; position: static; min-width: 0; padding: 0; border: none; gap: var(--sp-2); background: none; } .profile-tab { white-space: nowrap; padding: 8px 14px; border-left: none; border-bottom: 3px solid transparent; font-size: 12px; } .profile-tab.active { border-left-color: transparent; border-bottom-color: var(--burnt-sienna); } .form-grid { grid-template-columns: 1fr; } }
    </style>
  `;

  renderTab("personal");

  container.querySelectorAll(".profile-tab").forEach(tab => {
    tab.addEventListener("click", () => {
      container.querySelectorAll(".profile-tab").forEach(t => {
        t.classList.remove("active");
        t.setAttribute("aria-selected", "false");
      });
      tab.classList.add("active");
      tab.setAttribute("aria-selected", "true");
      renderTab(tab.dataset.tab);
    });
  });

  document.getElementById("profileModal")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });
}

function closeModal() {
  document.getElementById("profileModal")?.classList.remove("active");
}

function getInitials(name) {
  if (!name) return "?";
  return name.split(/\s+/).map(s => s[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
}

/* ── Personal Info ── */
function renderPersonalInfo() {
  const p = state.profile;
  const initials = getInitials(p.name);
  const genderOptions = ["Male", "Female", "Other", "Prefer not to say"];

  return `
    <div class="section">
      <div style="display:flex;align-items:center;gap:var(--sp-5);margin-bottom:var(--sp-6);">
        <div class="profile-avatar" style="background:linear-gradient(135deg,var(--burnt-sienna),var(--terracotta));" aria-label="${escapeHtml(p.name || "User")} avatar">${initials}</div>
        <div>
          <div style="font-family:var(--font-display);font-size:20px;">${escapeHtml(p.name || "Your Name")}</div>
          <div style="font-size:13px;color:var(--text-secondary);">${escapeHtml(p.email || "Add your email")}</div>
        </div>
      </div>

      <div class="section-divider" role="separator" style="margin:var(--sp-5) 0;"></div>

      <div class="form-grid">
        <div class="field-group">
          <label for="pfName">Full Name</label>
          <input class="input" id="pfName" type="text" value="${escapeHtml(p.name)}" placeholder="Your full name" aria-label="Full name" />
        </div>
        <div class="field-group">
          <label for="pfEmail">Email</label>
          <div style="display:flex;gap:var(--sp-2);align-items:center;">
            <input class="input" id="pfEmail" type="email" value="${escapeHtml(p.email)}" placeholder="email@example.com" readonly aria-label="Email address" />
            <span class="verified-badge">&#x2713; Verified</span>
          </div>
        </div>
        <div class="field-group">
          <label for="pfPhone">Phone</label>
          <input class="input" id="pfPhone" type="tel" value="${escapeHtml(p.phone)}" placeholder="+1 (555) 123-4567" aria-label="Phone number" />
        </div>
        <div class="field-group">
          <label for="pfDob">Date of Birth</label>
          <input class="input" id="pfDob" type="date" value="${escapeHtml(p.dob)}" aria-label="Date of birth" />
        </div>
        <div class="field-group">
          <label for="pfGender">Gender</label>
          <select class="input" id="pfGender" aria-label="Gender">
            <option value="">Select...</option>
            ${genderOptions.map(g => `<option value="${g}"${p.gender === g ? " selected" : ""}>${g}</option>`).join("")}
          </select>
        </div>
      </div>

      <div class="button-row">
        <button class="btn btn-primary" id="pfSave" aria-label="Save profile">Save Profile</button>
      </div>
    </div>
  `;
}

/* ── Saved Travelers ── */
function renderTravelers() {
  const travelers = state.profile.travelers || [];
  const count = travelers.length;

  return `
    <div class="section">
      <div class="profile-section-title">&#x1F9D1;&#x200D;&#x1F91D;&#x200D;&#x1F9D1; Saved Travelers <span class="count-badge">${count}</span></div>
      <div class="card-list" id="travelerList">
        ${count ? travelers.map(t => renderTravelerCard(t)).join("") : `<div class="empty-state"><p>No saved travelers yet</p></div>`}
      </div>
      <div class="button-row">
        <button class="btn btn-primary" id="addTravelerBtn" aria-label="Add traveler">+ Add Traveler</button>
      </div>
    </div>
  `;
}

function renderTravelerCard(t) {
  const passportMask = t.passportNo ? t.passportNo.slice(-4).padStart(t.passportNo.length, "\u2022") : "";
  return `
    <div class="traveler-card" data-id="${t.id}">
      <div class="card-body">
        <div class="card-name">${escapeHtml(t.firstName)} ${escapeHtml(t.lastName)}</div>
        <div class="card-meta">
          ${t.dob ? `<span>&#x1F4C5; ${t.dob}</span>` : ""}
          ${t.nationality ? `<span> &middot; ${escapeHtml(t.nationality)}</span>` : ""}
          ${passportMask ? `<span> &middot; Passport: ${escapeHtml(passportMask)}</span>` : ""}
          ${t.ffNumber ? `<span style="display:inline-block;margin-top:4px;"><span class="badge badge-teal">${escapeHtml(t.ffAirline || "FF")} ${escapeHtml(t.ffNumber)}</span></span>` : ""}
        </div>
      </div>
      <div class="card-actions">
        <button class="btn btn-ghost btn-sm edit-traveler" data-id="${t.id}" aria-label="Edit ${escapeHtml(t.firstName)}">Edit</button>
        <button class="btn btn-ghost btn-sm delete-traveler" data-id="${t.id}" aria-label="Delete ${escapeHtml(t.firstName)}">&times;</button>
      </div>
    </div>
  `;
}

function renderTravelerModal(edit) {
  const t = edit || { id: "", firstName: "", lastName: "", dob: "", gender: "", nationality: "", passportNo: "", passportExpiry: "", ffAirline: "", ffNumber: "" };
  const isEdit = !!edit;
  const genderOptions = ["Male", "Female", "Other", "Prefer not to say"];

  return `
    <div class="field-group">
      <label for="modalTravFirstName">First Name</label>
      <input class="input" id="modalTravFirstName" type="text" value="${escapeHtml(t.firstName)}" placeholder="First name" aria-label="First name" />
    </div>
    <div class="field-group">
      <label for="modalTravLastName">Last Name</label>
      <input class="input" id="modalTravLastName" type="text" value="${escapeHtml(t.lastName)}" placeholder="Last name" aria-label="Last name" />
    </div>
    <div class="form-grid">
      <div class="field-group">
        <label for="modalTravDob">Date of Birth</label>
        <input class="input" id="modalTravDob" type="date" value="${escapeHtml(t.dob)}" aria-label="Date of birth" />
      </div>
      <div class="field-group">
        <label for="modalTravGender">Gender</label>
        <select class="input" id="modalTravGender" aria-label="Gender">
          <option value="">Select...</option>
          ${genderOptions.map(g => `<option value="${g}"${t.gender === g ? " selected" : ""}>${g}</option>`).join("")}
        </select>
      </div>
    </div>
    <div class="field-group">
      <label for="modalTravNationality">Nationality</label>
      <input class="input" id="modalTravNationality" type="text" value="${escapeHtml(t.nationality)}" placeholder="e.g. American" aria-label="Nationality" />
    </div>
    <div class="form-grid">
      <div class="field-group">
        <label for="modalTravPassport">Passport Number</label>
        <input class="input" id="modalTravPassport" type="text" value="${escapeHtml(t.passportNo)}" placeholder="Passport number" aria-label="Passport number" />
      </div>
      <div class="field-group">
        <label for="modalTravPassExp">Passport Expiry</label>
        <input class="input" id="modalTravPassExp" type="date" value="${escapeHtml(t.passportExpiry)}" aria-label="Passport expiry date" />
      </div>
    </div>
    <div class="section-divider" role="separator" style="margin:var(--sp-4) 0;"></div>
    <div class="form-grid">
      <div class="field-group">
        <label for="modalTravFFAirline">Frequent Flyer Airline</label>
        <input class="input" id="modalTravFFAirline" type="text" value="${escapeHtml(t.ffAirline)}" placeholder="e.g. Delta" aria-label="Frequent flyer airline" />
      </div>
      <div class="field-group">
        <label for="modalTravFFNum">Frequent Flyer Number</label>
        <input class="input" id="modalTravFFNum" type="text" value="${escapeHtml(t.ffNumber)}" placeholder="Membership number" aria-label="Frequent flyer number" />
      </div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:var(--sp-3);margin-top:var(--sp-5);">
      <button class="btn btn-ghost" id="modalCancel" aria-label="Cancel">Cancel</button>
      <button class="btn btn-primary" id="modalSave" aria-label="${isEdit ? "Update" : "Save"} traveler">${isEdit ? "Update" : "Save"}</button>
    </div>
  `;
}

/* ── Address Book ── */
function renderAddresses() {
  const addresses = state.profile.addresses || [];
  const count = addresses.length;

  return `
    <div class="section">
      <div class="profile-section-title">&#x1F4CD; Address Book <span class="count-badge">${count}</span></div>
      <div class="card-list" id="addressList">
        ${count ? addresses.map(a => renderAddressCard(a)).join("") : `<div class="empty-state"><p>No saved addresses yet</p></div>`}
      </div>
      <div class="button-row">
        <button class="btn btn-primary" id="addAddressBtn" aria-label="Add address">+ Add Address</button>
      </div>
    </div>
  `;
}

function renderAddressCard(a) {
  const labelBadge = {
    Home: "badge-terracotta", Work: "badge-teal", Other: "badge-orange"
  }[a.label] || "badge-orange";

  return `
    <div class="address-card" data-id="${a.id}">
      <div class="card-body">
        <div class="card-name"><span class="badge ${labelBadge}" style="margin-right:var(--sp-2);">${escapeHtml(a.label || "Other")}</span></div>
        <div class="card-meta">
          ${escapeHtml(a.street)}${a.street ? "<br>" : ""}
          ${[a.city, a.state, a.zip].filter(Boolean).join(", ")}${(a.city || a.state || a.zip) ? "<br>" : ""}
          ${escapeHtml(a.country)}
        </div>
      </div>
      <div class="card-actions">
        <button class="btn btn-ghost btn-sm edit-address" data-id="${a.id}" aria-label="Edit address">Edit</button>
        <button class="btn btn-ghost btn-sm delete-address" data-id="${a.id}" aria-label="Delete address">&times;</button>
      </div>
    </div>
  `;
}

function renderAddressModal(edit) {
  const a = edit || { id: "", label: "Home", street: "", city: "", state: "", zip: "", country: "" };
  const isEdit = !!edit;
  const labelOptions = ["Home", "Work", "Other"];

  return `
    <div class="field-group">
      <label for="modalAddrLabel">Label</label>
      <select class="input" id="modalAddrLabel" aria-label="Address label">
        ${labelOptions.map(l => `<option value="${l}"${a.label === l ? " selected" : ""}>${l}</option>`).join("")}
      </select>
    </div>
    <div class="field-group">
      <label for="modalAddrStreet">Street</label>
      <input class="input" id="modalAddrStreet" type="text" value="${escapeHtml(a.street)}" placeholder="Street address" aria-label="Street" />
    </div>
    <div class="form-grid">
      <div class="field-group">
        <label for="modalAddrCity">City</label>
        <input class="input" id="modalAddrCity" type="text" value="${escapeHtml(a.city)}" placeholder="City" aria-label="City" />
      </div>
      <div class="field-group">
        <label for="modalAddrState">State</label>
        <input class="input" id="modalAddrState" type="text" value="${escapeHtml(a.state)}" placeholder="State / Province" aria-label="State" />
      </div>
    </div>
    <div class="form-grid">
      <div class="field-group">
        <label for="modalAddrZip">ZIP / Postal Code</label>
        <input class="input" id="modalAddrZip" type="text" value="${escapeHtml(a.zip)}" placeholder="ZIP code" aria-label="ZIP code" />
      </div>
      <div class="field-group">
        <label for="modalAddrCountry">Country</label>
        <input class="input" id="modalAddrCountry" type="text" value="${escapeHtml(a.country)}" placeholder="Country" aria-label="Country" />
      </div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:var(--sp-3);margin-top:var(--sp-5);">
      <button class="btn btn-ghost" id="modalCancel" aria-label="Cancel">Cancel</button>
      <button class="btn btn-primary" id="modalSave" aria-label="${isEdit ? "Update" : "Save"} address">${isEdit ? "Update" : "Save"}</button>
    </div>
  `;
}

/* ── Loyalty Programs ── */
function renderLoyalty() {
  const loyalty = state.profile.loyalty || [];
  const count = loyalty.length;

  return `
    <div class="section">
      <div class="profile-section-title">&#x2B50; Loyalty Programs <span class="count-badge">${count}</span></div>
      <div class="card-list" id="loyaltyList">
        ${count ? loyalty.map(l => renderLoyaltyCard(l)).join("") : `<div class="empty-state"><p>No loyalty programs yet</p></div>`}
      </div>
      <div class="button-row">
        <button class="btn btn-primary" id="addLoyaltyBtn" aria-label="Add loyalty program">+ Add Program</button>
      </div>
    </div>
  `;
}

function renderLoyaltyCard(l) {
  const typeBadge = l.type === "Airline" ? "badge-teal" : l.type === "Hotel" ? "badge-terracotta" : "badge-orange";
  const tierBadge = l.tier === "Gold" ? "badge-terracotta" : l.tier === "Platinum" ? "badge-teal" : l.tier === "Silver" ? "badge-orange" : "badge-green";

  return `
    <div class="loyalty-card" data-id="${l.id}">
      <div class="card-body">
        <div class="card-name">${escapeHtml(l.provider)}</div>
        <div class="card-meta">
          <span class="badge ${typeBadge}">${escapeHtml(l.type || "Other")}</span>
          <span style="margin-left:var(--sp-2);">#${escapeHtml(l.number)}</span>
          ${l.tier ? `<span class="badge ${tierBadge}" style="margin-left:var(--sp-2);">${escapeHtml(l.tier)}</span>` : ""}
        </div>
      </div>
      <div class="card-actions">
        <button class="btn btn-ghost btn-sm edit-loyalty" data-id="${l.id}" aria-label="Edit ${escapeHtml(l.provider)}">Edit</button>
        <button class="btn btn-ghost btn-sm delete-loyalty" data-id="${l.id}" aria-label="Delete ${escapeHtml(l.provider)}">&times;</button>
      </div>
    </div>
  `;
}

function renderLoyaltyModal(edit) {
  const l = edit || { id: "", type: "Airline", provider: "", number: "", tier: "" };
  const isEdit = !!edit;
  const typeOptions = ["Airline", "Hotel", "Other"];

  return `
    <div class="field-group">
      <label for="modalLoyType">Program Type</label>
      <select class="input" id="modalLoyType" aria-label="Program type">
        ${typeOptions.map(t => `<option value="${t}"${l.type === t ? " selected" : ""}>${t}</option>`).join("")}
      </select>
    </div>
    <div class="field-group">
      <label for="modalLoyProvider">Provider Name</label>
      <input class="input" id="modalLoyProvider" type="text" value="${escapeHtml(l.provider)}" placeholder="e.g. Delta, Marriott" aria-label="Provider name" />
    </div>
    <div class="form-grid">
      <div class="field-group">
        <label for="modalLoyNumber">Membership Number</label>
        <input class="input" id="modalLoyNumber" type="text" value="${escapeHtml(l.number)}" placeholder="Membership number" aria-label="Membership number" />
      </div>
      <div class="field-group">
        <label for="modalLoyTier">Tier / Status</label>
        <input class="input" id="modalLoyTier" type="text" value="${escapeHtml(l.tier)}" placeholder="e.g. Gold, Platinum" aria-label="Tier or status" />
      </div>
    </div>
    <div style="display:flex;justify-content:flex-end;gap:var(--sp-3);margin-top:var(--sp-5);">
      <button class="btn btn-ghost" id="modalCancel" aria-label="Cancel">Cancel</button>
      <button class="btn btn-primary" id="modalSave" aria-label="${isEdit ? "Update" : "Save"} program">${isEdit ? "Update" : "Save"}</button>
    </div>
  `;
}

/* ── Modal Helpers ── */
let modalContext = null;

function openModal(title, sub, bodyHtml, context) {
  modalContext = context;
  const modal = document.getElementById("profileModal");
  document.getElementById("profileModalTitle").textContent = title;
  document.getElementById("profileModalSub").textContent = sub;
  document.getElementById("profileModalBody").innerHTML = bodyHtml;
  modal.classList.add("active");

  document.getElementById("modalCancel")?.addEventListener("click", closeModal);
  document.getElementById("modalSave")?.addEventListener("click", () => {
    if (context.saveFn) context.saveFn();
  });

  const firstInput = modal.querySelector(".input");
  if (firstInput) setTimeout(() => firstInput.focus(), 100);
}

/* ── Event Binding (called after tab render) ── */
function bindPersonalEvents() {
  const btn = document.getElementById("pfSave");
  if (!btn) return;

  btn.addEventListener("click", () => {
    state.profile.name = document.getElementById("pfName")?.value?.trim() || "";
    state.profile.phone = document.getElementById("pfPhone")?.value?.trim() || "";
    state.profile.dob = document.getElementById("pfDob")?.value || "";
    state.profile.gender = document.getElementById("pfGender")?.value || "";
    saveState();
    renderTab("personal");
    showToast("Profile updated");
  });
}

function bindTravelerEvents() {
  document.getElementById("addTravelerBtn")?.addEventListener("click", () => {
    openModal("Add Traveler", "Enter traveler details", renderTravelerModal(false), {
      saveFn: () => {
        const val = (id) => document.getElementById(id)?.value?.trim() || "";
        const data = {
          id: uid(),
          firstName: val("modalTravFirstName"),
          lastName: val("modalTravLastName"),
          dob: val("modalTravDob"),
          gender: val("modalTravGender"),
          nationality: val("modalTravNationality"),
          passportNo: val("modalTravPassport"),
          passportExpiry: val("modalTravPassExp"),
          ffAirline: val("modalTravFFAirline"),
          ffNumber: val("modalTravFFNum")
        };
        if (!data.firstName || !data.lastName) { showToast("First and last name are required", "error"); return; }
        state.profile.travelers.push(data);
        saveState();
        closeModal();
        renderTab("travelers");
        showToast("Traveler added");
      }
    });
  });

  document.querySelectorAll(".edit-traveler").forEach(btn => {
    btn.addEventListener("click", () => {
      const t = state.profile.travelers.find(x => x.id === btn.dataset.id);
      if (!t) return;
      openModal("Edit Traveler", `${t.firstName} ${t.lastName}`, renderTravelerModal(t), {
        saveFn: () => {
          const val = (id) => document.getElementById(id)?.value?.trim() || "";
          Object.assign(t, {
            firstName: val("modalTravFirstName"),
            lastName: val("modalTravLastName"),
            dob: val("modalTravDob"),
            gender: val("modalTravGender"),
            nationality: val("modalTravNationality"),
            passportNo: val("modalTravPassport"),
            passportExpiry: val("modalTravPassExp"),
            ffAirline: val("modalTravFFAirline"),
            ffNumber: val("modalTravFFNum")
          });
          if (!t.firstName || !t.lastName) { showToast("First and last name are required", "error"); return; }
          saveState();
          closeModal();
          renderTab("travelers");
          showToast("Traveler updated");
        }
      });
    });
  });

  document.querySelectorAll(".delete-traveler").forEach(btn => {
    btn.addEventListener("click", () => {
      state.profile.travelers = state.profile.travelers.filter(x => x.id !== btn.dataset.id);
      saveState();
      renderTab("travelers");
      showToast("Traveler removed", "info");
    });
  });
}

function bindAddressEvents() {
  document.getElementById("addAddressBtn")?.addEventListener("click", () => {
    openModal("Add Address", "Enter address details", renderAddressModal(false), {
      saveFn: () => {
        const val = (id) => document.getElementById(id)?.value?.trim() || "";
        const data = {
          id: uid(),
          label: val("modalAddrLabel") || "Other",
          street: val("modalAddrStreet"),
          city: val("modalAddrCity"),
          state: val("modalAddrState"),
          zip: val("modalAddrZip"),
          country: val("modalAddrCountry")
        };
        if (!data.street) { showToast("Street address is required", "error"); return; }
        state.profile.addresses.push(data);
        saveState();
        closeModal();
        renderTab("addresses");
        showToast("Address added");
      }
    });
  });

  document.querySelectorAll(".edit-address").forEach(btn => {
    btn.addEventListener("click", () => {
      const a = state.profile.addresses.find(x => x.id === btn.dataset.id);
      if (!a) return;
      openModal("Edit Address", a.label || "Address", renderAddressModal(a), {
        saveFn: () => {
          const val = (id) => document.getElementById(id)?.value?.trim() || "";
          Object.assign(a, {
            label: val("modalAddrLabel") || "Other",
            street: val("modalAddrStreet"),
            city: val("modalAddrCity"),
            state: val("modalAddrState"),
            zip: val("modalAddrZip"),
            country: val("modalAddrCountry")
          });
          if (!a.street) { showToast("Street address is required", "error"); return; }
          saveState();
          closeModal();
          renderTab("addresses");
          showToast("Address updated");
        }
      });
    });
  });

  document.querySelectorAll(".delete-address").forEach(btn => {
    btn.addEventListener("click", () => {
      state.profile.addresses = state.profile.addresses.filter(x => x.id !== btn.dataset.id);
      saveState();
      renderTab("addresses");
      showToast("Address removed", "info");
    });
  });
}

function bindLoyaltyEvents() {
  document.getElementById("addLoyaltyBtn")?.addEventListener("click", () => {
    openModal("Add Loyalty Program", "Enter program details", renderLoyaltyModal(false), {
      saveFn: () => {
        const val = (id) => document.getElementById(id)?.value?.trim() || "";
        const data = {
          id: uid(),
          type: val("modalLoyType") || "Other",
          provider: val("modalLoyProvider"),
          number: val("modalLoyNumber"),
          tier: val("modalLoyTier")
        };
        if (!data.provider) { showToast("Provider name is required", "error"); return; }
        state.profile.loyalty.push(data);
        saveState();
        closeModal();
        renderTab("loyalty");
        showToast("Loyalty program added");
      }
    });
  });

  document.querySelectorAll(".edit-loyalty").forEach(btn => {
    btn.addEventListener("click", () => {
      const l = state.profile.loyalty.find(x => x.id === btn.dataset.id);
      if (!l) return;
      openModal("Edit Loyalty Program", l.provider, renderLoyaltyModal(l), {
        saveFn: () => {
          const val = (id) => document.getElementById(id)?.value?.trim() || "";
          Object.assign(l, {
            type: val("modalLoyType") || "Other",
            provider: val("modalLoyProvider"),
            number: val("modalLoyNumber"),
            tier: val("modalLoyTier")
          });
          if (!l.provider) { showToast("Provider name is required", "error"); return; }
          saveState();
          closeModal();
          renderTab("loyalty");
          showToast("Loyalty program updated");
        }
      });
    });
  });

  document.querySelectorAll(".delete-loyalty").forEach(btn => {
    btn.addEventListener("click", () => {
      state.profile.loyalty = state.profile.loyalty.filter(x => x.id !== btn.dataset.id);
      saveState();
      renderTab("loyalty");
      showToast("Loyalty program removed", "info");
    });
  });
}

/* ── Render + Bind orchestration ── */
function renderTab(name) {
  const content = document.getElementById("profileContent");
  const handlers = {
    personal: renderPersonalInfo,
    travelers: renderTravelers,
    addresses: renderAddresses,
    loyalty: renderLoyalty
  };
  const fn = handlers[name];
  if (fn) content.innerHTML = fn();

  setTimeout(() => {
    if (name === "personal") bindPersonalEvents();
    else if (name === "travelers") bindTravelerEvents();
    else if (name === "addresses") bindAddressEvents();
    else if (name === "loyalty") bindLoyaltyEvents();
  }, 0);
}
