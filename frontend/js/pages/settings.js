import { state, saveState, $, el, showToast, uid } from "../app.js";

const CURRENCIES = ["USD","EUR","INR","GBP","JPY","AUD","CAD","SGD","CHF","THB","AED","CNY","KRW","MXN","NZD","SEK","ZAR","IDR"];
const LANGUAGES = ["en","es","fr","de","it","pt","ja","zh","hi"];
const LANG_LABELS = { en:"English", es:"Spanish", fr:"French", de:"German", it:"Italian", pt:"Portuguese", ja:"Japanese", zh:"Chinese", hi:"Hindi" };
const VIBES = ["relaxed","active","foodie","cultural","adventure","luxury"];

const TABS = [
  { id:"preferences", icon:"\u2699\uFE0F", label:"Preferences" },
  { id:"notifications", icon:"\uD83D\uDD14", label:"Notifications" },
  { id:"security", icon:"\uD83D\uDD12", label:"Security" },
  { id:"account", icon:"\uD83D\uDC64", label:"Account" },
  { id:"appearance", icon:"\uD83C\uDFA8", label:"Appearance" }
];

let currentTab = "preferences";
let deleteModalActive = false;

export async function init(container) {
  const styleId = "settings-styles";
  if (!document.getElementById(styleId)) {
    const sheet = document.createElement("style");
    sheet.id = styleId;
    sheet.textContent = `
      .settings-layout { display:grid; grid-template-columns:200px 1fr; gap:var(--sp-6); align-items:start; }
      .settings-nav { display:flex; flex-direction:column; gap:4px; padding:var(--sp-4); background:var(--bg-card); border-radius:var(--radius-lg); box-shadow:var(--shadow-warm); position:sticky; top:84px; }
      .settings-tab { display:flex; align-items:center; gap:var(--sp-3); padding:12px 16px; border-radius:var(--radius); font-family:var(--font-sans); font-size:13px; font-weight:500; color:var(--text-secondary); cursor:pointer; transition:all var(--transition-fast); border:none; background:none; text-align:left; width:100%; }
      .settings-tab:hover { background:var(--bg-elevated); color:var(--text-primary); }
      .settings-tab[aria-selected="true"] { background:var(--bg-elevated); color:var(--burnt-sienna); border-left:3px solid var(--burnt-sienna); font-weight:600; }
      .settings-tab .tab-icon { font-size:16px; width:24px; text-align:center; }
      .settings-content { min-height:400px; }
      .settings-card { background:var(--bg-card); border-radius:var(--radius-lg); padding:var(--sp-5); box-shadow:var(--shadow-warm); margin-bottom:var(--sp-5); }
      .settings-card h3 { font-family:var(--font-display); font-size:16px; color:var(--text-primary); margin-bottom:var(--sp-3); display:flex; align-items:center; gap:var(--sp-2); }
      .settings-card.danger { border:1.5px solid var(--rust); background:rgba(139,69,19,0.06); }
      .settings-card.danger h3 { color:var(--rust); }
      .toggle-row { display:flex; justify-content:space-between; align-items:center; padding:10px 0; }
      .toggle-row + .toggle-row { border-top:1px solid var(--border); }
      .toggle-row span { font-family:var(--font-sans); font-size:14px; color:var(--text-primary); }
      .toggle-switch { width:44px; height:24px; border-radius:12px; background:var(--bg-elevated); cursor:pointer; transition:background var(--transition-fast); position:relative; flex-shrink:0; }
      .toggle-switch.active { background:var(--olive); }
      .toggle-knob { width:20px; height:20px; border-radius:50%; background:white; position:absolute; top:2px; left:2px; transition:transform var(--transition-fast); box-shadow:0 1px 3px rgba(0,0,0,0.2); }
      .toggle-switch.active .toggle-knob { transform:translateX(20px); }
      .field-group { margin-bottom:var(--sp-4); }
      .field-group label { display:block; font-family:var(--font-mono); font-size:10px; text-transform:uppercase; letter-spacing:0.08em; color:var(--text-muted); margin-bottom:var(--sp-1); }
      .theme-selector { display:grid; grid-template-columns:1fr 1fr 1fr; gap:var(--sp-3); }
      .theme-card { padding:var(--sp-4); border-radius:var(--radius); border:1.5px solid var(--border-strong); text-align:center; cursor:pointer; transition:all var(--transition-fast); background:var(--bg-card); }
      .theme-card:hover { border-color:var(--terracotta); }
      .theme-card.active { border-color:var(--burnt-sienna); background:var(--bg-elevated); }
      .theme-card .preview { width:100%; height:40px; border-radius:var(--radius-sm); margin-bottom:var(--sp-2); border:1px solid var(--border); }
      .theme-card .preview.dark-preview { background:#2E2620; }
      .theme-card .preview.light-preview { background:#FAF5EC; }
      .theme-card .preview.system-preview { background:linear-gradient(135deg,#2E2620 50%,#FAF5EC 50%); }
      .theme-card span { font-family:var(--font-sans); font-size:12px; font-weight:500; color:var(--text-secondary); }
      .font-selector { display:flex; gap:var(--sp-2); }
      .font-btn { flex:1; padding:10px; border-radius:var(--radius); border:1.5px solid var(--border-strong); text-align:center; cursor:pointer; transition:all var(--transition-fast); background:var(--bg-card); font-family:var(--font-sans); font-size:13px; font-weight:500; color:var(--text-secondary); }
      .font-btn:hover { border-color:var(--terracotta); }
      .font-btn.active { border-color:var(--burnt-sienna); background:var(--bg-elevated); color:var(--burnt-sienna); }
      .session-card { display:flex; justify-content:space-between; align-items:center; padding:var(--sp-3) 0; }
      .session-card + .session-card { border-top:1px solid var(--border); }
      .session-info { display:flex; align-items:center; gap:var(--sp-3); }
      .session-info .device-icon { font-size:20px; }
      .session-info .details { font-size:13px; }
      .session-info .details .name { font-weight:600; color:var(--text-primary); }
      .session-info .details .meta { color:var(--text-muted); font-size:12px; }
      .activity-item { display:flex; align-items:center; gap:var(--sp-3); padding:var(--sp-3) 0; border-bottom:1px solid var(--border); }
      .activity-item:last-child { border-bottom:none; }
      .account-plan { text-align:center; padding:var(--sp-5); }
      .account-plan .plan-name { font-family:var(--font-display); font-size:24px; color:var(--text-primary); margin-bottom:var(--sp-2); }
      .account-plan .plan-desc { font-family:var(--font-sans); font-size:13px; color:var(--text-secondary); margin-bottom:var(--sp-4); }
      .storage-info { display:flex; justify-content:space-between; font-size:13px; color:var(--text-secondary); margin-bottom:var(--sp-2); }
      .password-section { max-width:360px; }
      .danger-text { font-size:13px; color:var(--text-secondary); margin-bottom:var(--sp-4); line-height:1.5; }
      @media (max-width:768px) {
        .settings-layout { grid-template-columns:1fr; }
        .settings-nav { position:static; flex-direction:row; overflow-x:auto; padding:var(--sp-3); gap:2px; }
        .settings-tab { white-space:nowrap; font-size:12px; padding:10px 14px; }
        .settings-tab[aria-selected="true"] { border-left:none; border-bottom:3px solid var(--burnt-sienna); }
        .settings-tab .tab-label { display:none; }
        .theme-selector { grid-template-columns:1fr 1fr; }
        .font-selector { flex-direction:column; }
      }
    `;
    document.head.appendChild(sheet);
  }

  container.innerHTML = `
    <div class="page-header">
      <h1>Settings</h1>
      <p class="subtitle">Customize your travel experience</p>
    </div>
    <div class="settings-layout">
      <nav class="settings-nav" role="tablist" aria-label="Settings tabs">
        ${TABS.map(t => `
          <button class="settings-tab" role="tab" aria-selected="${t.id === currentTab}" aria-controls="settings-panel" data-tab="${t.id}" tabindex="${t.id === currentTab ? "0" : "-1"}">
            <span class="tab-icon" aria-hidden="true">${t.icon}</span>
            <span class="tab-label">${t.label}</span>
          </button>
        `).join("")}
      </nav>
      <div class="settings-content" id="settings-panel" role="tabpanel">
        ${renderTab(currentTab)}
      </div>
    </div>
  `;

  container.querySelectorAll(".settings-tab").forEach(btn => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab, container));
  });

  container.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const tabs = container.querySelectorAll(".settings-tab");
      const idx = Array.from(tabs).findIndex(t => t.dataset.tab === currentTab);
      const next = e.key === "ArrowDown" ? (idx + 1) % tabs.length : (idx - 1 + tabs.length) % tabs.length;
      tabs[next].focus();
      tabs[next].click();
      e.preventDefault();
    }
  });

  attachTabListeners(container);

  return () => { deleteModalActive = false; };
}

function switchTab(tabId, container) {
  currentTab = tabId;
  container.querySelectorAll(".settings-tab").forEach(btn => {
    const sel = btn.dataset.tab === tabId;
    btn.setAttribute("aria-selected", sel);
    btn.tabIndex = sel ? 0 : -1;
  });
  const panel = container.querySelector("#settings-panel");
  panel.innerHTML = renderTab(tabId);
  attachTabListeners(container);
}

function attachTabListeners(container) {
  const panel = container.querySelector("#settings-panel");
  if (!panel) return;

  switch (currentTab) {
    case "preferences":
      panel.querySelectorAll("select.input, input.input").forEach(el => {
        el.addEventListener("change", handlePrefChange);
      });
      break;

    case "notifications":
      panel.querySelectorAll(".toggle-switch").forEach(toggle => {
        toggle.addEventListener("click", handleNotifToggle);
        toggle.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle.click(); }
        });
      });
      break;

    case "security":
      panel.querySelector("#updatePasswordBtn")?.addEventListener("click", () => {
        showToast("Password updated", "success");
      });
      panel.querySelectorAll(".revoke-session").forEach(btn => {
        btn.addEventListener("click", () => showToast("Session revoked", "info"));
      });
      panel.querySelector("#twoFactorToggle")?.addEventListener("click", (e) => {
        showToast("2FA setup coming soon", "info");
      });
      break;

    case "account":
      panel.querySelector("#upgradeBtn")?.addEventListener("click", () => {
        showToast("Upgrade coming soon", "info");
      });
      panel.querySelector("#exportBtn")?.addEventListener("click", () => {
        showToast("Your data has been exported", "success");
      });
      panel.querySelector("#deleteAccountBtn")?.addEventListener("click", () => {
        if (!deleteModalActive) openDeleteModal();
      });
      break;

    case "appearance":
      panel.querySelectorAll(".theme-card").forEach(card => {
        card.addEventListener("click", () => {
          const val = card.dataset.theme;
          state.settings.theme = val;
          saveState();
          renderAppearance(panel);
          applyTheme(val);
          attachTabListeners(container);
        });
      });
      panel.querySelectorAll(".font-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          state.settings.fontSize = btn.dataset.size;
          saveState();
          renderAppearance(panel);
          attachTabListeners(container);
        });
      });
      panel.querySelectorAll(".toggle-switch").forEach(toggle => {
        toggle.addEventListener("click", handleAppearanceToggle);
        toggle.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle.click(); }
        });
      });
      break;
  }
}

function handlePrefChange(e) {
  const field = e.target.dataset.field;
  if (!field) return;
  const dot = field.indexOf(".");
  if (dot > 0) {
    const [parent, child] = field.split(".");
    state.settings[parent][child] = e.target.value;
  } else {
    state.settings[field] = e.target.value;
  }
  saveState();
}

function handleNotifToggle(e) {
  const toggle = e.currentTarget;
  const section = toggle.dataset.section;
  const key = toggle.dataset.key;
  if (!section || !key) return;
  state.settings.notifications[section][key] = !state.settings.notifications[section][key];
  toggle.classList.toggle("active");
  toggle.setAttribute("aria-checked", state.settings.notifications[section][key]);
  saveState();
}

function handleAppearanceToggle(e) {
  const toggle = e.currentTarget;
  const key = toggle.dataset.key;
  if (!key) return;
  state.settings[key] = !state.settings[key];
  toggle.classList.toggle("active");
  toggle.setAttribute("aria-checked", state.settings[key]);
  saveState();
  if (key === "highContrast") {
    document.body.classList.toggle("high-contrast", state.settings.highContrast);
  }
  if (key === "compactMode") {
    document.body.classList.toggle("compact-mode", state.settings.compactMode);
  }
}

function applyTheme(val) {
  if (!val) return;
  document.body.classList.remove("light-theme", "dark-theme");
  if (val === "dark") {
    document.body.classList.add("dark-theme");
    state.theme = "dark";
  } else if (val === "light") {
    document.body.classList.add("light-theme");
    state.theme = "light";
  } else {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.body.classList.add(prefersDark ? "dark-theme" : "light-theme");
    state.theme = prefersDark ? "dark" : "light";
  }
  saveState();
}

/* ── Tab renderers ── */

function renderTab(tabId) {
  switch (tabId) {
    case "preferences": return renderPreferences();
    case "notifications": return renderNotifications();
    case "security": return renderSecurity();
    case "account": return renderAccount();
    case "appearance": return renderAppearance();
    default: return "";
  }
}

function renderPreferences() {
  const s = state.settings;
  return `
    <div class="settings-card">
      <h3>General Preferences</h3>
      <div class="field-group">
        <label for="pref-currency">Default Currency</label>
        <select class="input" id="pref-currency" data-field="currency">
          ${CURRENCIES.map(c => `<option value="${c}"${s.currency===c?" selected":""}>${c}</option>`).join("")}
        </select>
      </div>
      <div class="field-group">
        <label for="pref-distance">Distance Unit</label>
        <select class="input" id="pref-distance" data-field="distanceUnit">
          <option value="km"${s.distanceUnit==="km"?" selected":""}>Kilometers (km)</option>
          <option value="miles"${s.distanceUnit==="miles"?" selected":""}>Miles</option>
        </select>
      </div>
      <div class="field-group">
        <label for="pref-temp">Temperature Unit</label>
        <select class="input" id="pref-temp" data-field="tempUnit">
          <option value="C"${s.tempUnit==="C"?" selected":""}>\u00b0C</option>
          <option value="F"${s.tempUnit==="F"?" selected":""}>\u00b0F</option>
        </select>
      </div>
      <div class="field-group">
        <label for="pref-tz">Timezone</label>
        <input class="input" id="pref-tz" type="text" data-field="timezone" placeholder="Auto-detect" value="${s.timezone}" />
      </div>
      <div class="field-group">
        <label for="pref-lang">Language</label>
        <select class="input" id="pref-lang" data-field="language">
          ${LANGUAGES.map(l => `<option value="${l}"${s.language===l?" selected":""}>${LANG_LABELS[l]}</option>`).join("")}
        </select>
      </div>
      <div class="field-group">
        <label for="pref-vibe">Default Trip Vibe</label>
        <select class="input" id="pref-vibe" data-field="defaultVibe">
          ${VIBES.map(v => `<option value="${v}"${s.defaultVibe===v?" selected":""}>${v.charAt(0).toUpperCase()+v.slice(1)}</option>`).join("")}
        </select>
      </div>
      <div class="field-group">
        <label for="pref-airport">Home Airport</label>
        <input class="input" id="pref-airport" type="text" data-field="homeAirport" placeholder="e.g. JFK" value="${s.homeAirport}" />
      </div>
    </div>
  `;
}

function renderNotifications() {
  const n = state.settings.notifications;
  return `
    <div class="settings-card">
      <h3>\u2709\uFE0F Email Notifications</h3>
      ${renderToggleRow("Booking confirmations", "email", "bookings", n.email.bookings)}
      ${renderToggleRow("Price alerts", "email", "priceAlerts", n.email.priceAlerts)}
      ${renderToggleRow("Travel tips", "email", "tips", n.email.tips)}
      ${renderToggleRow("Newsletter", "email", "newsletter", n.email.newsletter)}
    </div>
    <div class="settings-card">
      <h3>\uD83D\uDC4A Push Notifications</h3>
      ${renderToggleRow("Price drops", "push", "priceDrops", n.push.priceDrops)}
      ${renderToggleRow("Gate changes", "push", "gateChanges", n.push.gateChanges)}
      ${renderToggleRow("Flight delays", "push", "delays", n.push.delays)}
      ${renderToggleRow("Check-in reminders", "push", "checkin", n.push.checkin)}
    </div>
    <div class="settings-card">
      <h3>\uD83D\uDCF1 SMS Notifications</h3>
      ${renderToggleRow("Urgent alerts only", "sms", "urgent", n.sms.urgent)}
    </div>
  `;
}

function renderToggleRow(label, section, key, enabled) {
  return `
    <label class="toggle-row">
      <span>${label}</span>
      <div class="toggle-switch ${enabled ? "active" : ""}" role="switch" aria-checked="${enabled}" tabindex="0" data-section="${section}" data-key="${key}" aria-label="${label}">
        <div class="toggle-knob"></div>
      </div>
    </label>
  `;
}

function renderSecurity() {
  return `
    <div class="settings-card password-section">
      <h3>\uD83D\uDD11 Change Password</h3>
      <div class="field-group">
        <label for="sec-current">Current Password</label>
        <input class="input" id="sec-current" type="password" placeholder="Enter current password" aria-label="Current password" />
      </div>
      <div class="field-group">
        <label for="sec-new">New Password</label>
        <input class="input" id="sec-new" type="password" placeholder="Enter new password" aria-label="New password" />
      </div>
      <div class="field-group">
        <label for="sec-confirm">Confirm Password</label>
        <input class="input" id="sec-confirm" type="password" placeholder="Confirm new password" aria-label="Confirm new password" />
      </div>
      <button class="btn btn-primary" id="updatePasswordBtn">Update Password</button>
    </div>
    <div class="settings-card">
      <h3>\uD83D\uDCBB Recent Login Activity</h3>
      <div class="activity-item">
        <span class="device-icon" aria-hidden="true">\uD83D\uDCF1</span>
        <div class="details">
          <div class="name">Chrome on Windows</div>
          <div class="meta">New York, NY \u2022 2 hours ago</div>
        </div>
      </div>
      <div class="activity-item">
        <span class="device-icon" aria-hidden="true">\uD83D\uDCF1</span>
        <div class="details">
          <div class="name">Safari on iPhone</div>
          <div class="meta">Brooklyn, NY \u2022 3 days ago</div>
        </div>
      </div>
      <div class="activity-item">
        <span class="device-icon" aria-hidden="true">\uD83D\uDDB1\uFE0F</span>
        <div class="details">
          <div class="name">Firefox on macOS</div>
          <div class="meta">San Francisco, CA \u2022 1 week ago</div>
        </div>
      </div>
    </div>
    <div class="settings-card">
      <h3>\uD83D\uDD10 Two-Factor Authentication</h3>
      <label class="toggle-row">
        <span>Enable 2FA</span>
        <div class="toggle-switch" role="switch" aria-checked="false" tabindex="0" id="twoFactorToggle" aria-label="Enable two-factor authentication">
          <div class="toggle-knob"></div>
        </div>
      </label>
    </div>
    <div class="settings-card">
      <h3>\uD83C\uDF10 Active Sessions</h3>
      <div class="session-card">
        <div class="session-info">
          <span class="device-icon" aria-hidden="true">\uD83D\uDDB1\uFE0F</span>
          <div class="details">
            <div class="name">Chrome \u2014 Windows Desktop</div>
            <div class="meta">Current session</div>
          </div>
        </div>
        <button class="btn btn-ghost btn-sm revoke-session" aria-label="Revoke this session">Revoke</button>
      </div>
      <div class="session-card">
        <div class="session-info">
          <span class="device-icon" aria-hidden="true">\uD83D\uDCF1</span>
          <div class="details">
            <div class="name">GetReady App \u2014 iPhone 16</div>
            <div class="meta">Last active 2 days ago</div>
          </div>
        </div>
        <button class="btn btn-ghost btn-sm revoke-session" aria-label="Revoke this session">Revoke</button>
      </div>
    </div>
  `;
}

function renderAccount() {
  return `
    <div class="settings-card">
      <h3>\uD83C\uDFC6 Account Plan</h3>
      <div class="account-plan">
        <div class="plan-name">Free Plan</div>
        <div class="plan-desc">Basic trip planning with essential tools. Upgrade to unlock premium features.</div>
        <button class="btn btn-primary btn-lg" id="upgradeBtn">Upgrade to Pro</button>
      </div>
    </div>
    <div class="settings-card">
      <h3>\uD83D\uDCC0 Storage</h3>
      <div class="storage-info">
        <span>2.4 MB used</span>
        <span>100 MB total</span>
      </div>
      <div class="progress-bar">
        <div class="progress-fill green" style="width:2.4%;" role="progressbar" aria-valuenow="2.4" aria-valuemin="0" aria-valuemax="100" aria-label="Storage usage"></div>
      </div>
    </div>
    <div class="settings-card">
      <h3>\uD83D\uDCE4 Export Data</h3>
      <p style="font-size:13px;color:var(--text-secondary);margin-bottom:var(--sp-3);">Download all your trips, itineraries, and preferences.</p>
      <button class="btn btn-ghost" id="exportBtn">Export My Data</button>
    </div>
    <div class="settings-card danger">
      <h3>\u26A0\uFE0F Danger Zone</h3>
      <p class="danger-text">Permanently delete your account and all data. This cannot be undone.</p>
      <button class="btn btn-ghost" id="deleteAccountBtn" style="border-color:var(--rust);color:var(--rust);">Delete Account</button>
    </div>
  `;
}

function renderAppearance(panel) {
  const s = state.settings;
  const html = `
    <div class="settings-card">
      <h3>\uD83C\uDFA8 Theme</h3>
      <div class="theme-selector">
        <div class="theme-card${s.theme==="dark"?" active":""}" data-theme="dark" role="radio" aria-checked="${s.theme==="dark"}" tabindex="0" aria-label="Dark theme">
          <div class="preview dark-preview"></div>
          <span>Dark</span>
        </div>
        <div class="theme-card${s.theme==="light"?" active":""}" data-theme="light" role="radio" aria-checked="${s.theme==="light"}" tabindex="0" aria-label="Light theme">
          <div class="preview light-preview"></div>
          <span>Light</span>
        </div>
        <div class="theme-card${s.theme==="system"?" active":""}" data-theme="system" role="radio" aria-checked="${s.theme==="system"}" tabindex="0" aria-label="System theme">
          <div class="preview system-preview"></div>
          <span>System</span>
        </div>
      </div>
    </div>
    <div class="settings-card">
      <h3>\uD83D\uDDA5\uFE0F Display</h3>
      <label class="toggle-row">
        <span>High Contrast Mode</span>
        <div class="toggle-switch${s.highContrast?" active":""}" role="switch" aria-checked="${s.highContrast}" tabindex="0" data-key="highContrast" aria-label="Toggle high contrast mode">
          <div class="toggle-knob"></div>
        </div>
      </label>
      <div style="margin-top:var(--sp-3);">
        <div class="field-group">
          <label>Font Size</label>
          <div class="font-selector">
            <button class="font-btn${s.fontSize==="small"?" active":""}" data-size="small" role="radio" aria-checked="${s.fontSize==="small"}" aria-label="Small font size">Small</button>
            <button class="font-btn${s.fontSize==="medium"?" active":""}" data-size="medium" role="radio" aria-checked="${s.fontSize==="medium"}" aria-label="Medium font size">Medium</button>
            <button class="font-btn${s.fontSize==="large"?" active":""}" data-size="large" role="radio" aria-checked="${s.fontSize==="large"}" aria-label="Large font size">Large</button>
          </div>
        </div>
      </div>
      <label class="toggle-row">
        <span>Compact Mode</span>
        <div class="toggle-switch${s.compactMode?" active":""}" role="switch" aria-checked="${s.compactMode}" tabindex="0" data-key="compactMode" aria-label="Toggle compact mode">
          <div class="toggle-knob"></div>
        </div>
      </label>
    </div>
  `;
  if (panel) {
    panel.innerHTML = html;
    return;
  }
  return html;
}

/* ── Delete account modal ── */

function openDeleteModal() {
  deleteModalActive = true;
  const backdrop = el(`
    <div class="modal-backdrop active" id="deleteModalBackdrop" role="dialog" aria-modal="true" aria-label="Delete account confirmation">
      <div class="modal-content">
        <div class="modal-header">
          <h2>Delete Account</h2>
          <p>This action is permanent</p>
        </div>
        <div class="modal-body">
          <p style="font-size:14px;color:var(--text-secondary);margin-bottom:var(--sp-4);">Type <strong>DELETE</strong> below to confirm account deletion.</p>
          <input class="input" id="deleteConfirmInput" type="text" placeholder='Type "DELETE" to confirm' aria-label='Type DELETE to confirm' style="margin-bottom:var(--sp-4);" />
          <div style="display:flex;gap:var(--sp-2);justify-content:flex-end;">
            <button class="btn btn-ghost" id="deleteCancelBtn">Cancel</button>
            <button class="btn btn-ghost" id="deleteConfirmBtn" disabled style="border-color:var(--rust);color:var(--rust);opacity:0.5;">Delete</button>
          </div>
        </div>
      </div>
    </div>
  `);
  document.body.appendChild(backdrop);

  const input = backdrop.querySelector("#deleteConfirmInput");
  const confirmBtn = backdrop.querySelector("#deleteConfirmBtn");
  const cancelBtn = backdrop.querySelector("#deleteCancelBtn");

  input.addEventListener("input", () => {
    const match = input.value.trim() === "DELETE";
    confirmBtn.disabled = !match;
    confirmBtn.style.opacity = match ? "1" : "0.5";
  });

  confirmBtn.addEventListener("click", () => {
    if (input.value.trim() === "DELETE") {
      closeDeleteModal(backdrop);
      showToast("Account deleted", "success");
    }
  });

  cancelBtn.addEventListener("click", () => closeDeleteModal(backdrop));
  backdrop.addEventListener("click", (e) => {
    if (e.target === backdrop) closeDeleteModal(backdrop);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !confirmBtn.disabled) confirmBtn.click();
    if (e.key === "Escape") closeDeleteModal(backdrop);
  });

  setTimeout(() => input.focus(), 100);
}

function closeDeleteModal(backdrop) {
  deleteModalActive = false;
  backdrop.classList.remove("active");
  setTimeout(() => backdrop.remove(), 300);
}
