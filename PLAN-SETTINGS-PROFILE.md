# Settings & Profile — Implementation Plan

## Scope
Full-featured profile and settings panel with all standard travel-app features (MakeMyTrip, Expedia, Kayak, etc.)

---

## Page Architecture

### Routes
| Route | Page | Description |
|-------|------|-------------|
| `/profile` | Profile | Personal info, saved travelers, loyalty, address book |
| `/settings` | Settings | Preferences, notifications, security, account |

Both pages use a **tabbed layout** with a sidebar navigation and content panel.

---

## Profile Page (`/profile`)

### Tabs

**1. Personal Info**
- Avatar (initials-based, clickable for upload placeholder)
- Full Name, Email (verified badge), Phone Number (with country code)
- Date of Birth, Gender
- Save button with confirmation toast

**2. Saved Travelers**
- List of saved traveler profiles (name, DOB, passport, frequent flyer)
- Add Traveler form (modal)
- Edit / Delete each traveler
- Fields: First Name, Last Name, DOB, Gender, Nationality, Passport Number, Passport Expiry, Frequent Flyer (airline + number)
- Empty state: "No saved travelers yet"

**3. Address Book**
- List of saved addresses (Home, Work, Other)
- Add Address form (modal)
- Fields: Label, Street, City, State, ZIP, Country
- Edit / Delete

**4. Loyalty Programs**
- List of linked loyalty accounts (airlines, hotels)
- Add loyalty program form (modal)
- Fields: Program Name (dropdown: airline/hotel/other), Provider (text), Membership Number, Tier/Status
- Shows tier badge (Gold, Platinum, etc.)
- Empty state: "Link your first loyalty program"

---

## Settings Page (`/settings`)

### Tabs

**1. Preferences**
- Default Currency (dropdown: USD, EUR, INR, GBP, etc.)
- Distance Unit (km / miles)
- Temperature Unit (°C / °F)
- Timezone (auto-detect or manual select)
- Language (English, Spanish, French, etc.)
- Default Trip Vibe (relaxed, active, foodie, cultural)
- Default Home Airport (text input with autocomplete-style)

**2. Notifications**
- Email Notifications toggle: Booking confirmations, Price alerts, Travel tips, Newsletter
- Push Notifications toggle: Price drops, Gate changes, Flight delays, Check-in reminders
- SMS Notifications toggle: Only for urgent alerts (flight changes)
- Each toggle is a switch component showing enabled/disabled state

**3. Security**
- Change Password form (current password, new password, confirm new password)
- Recent login activity list (device, browser, location, time — placeholder data)
- Two-factor authentication toggle (placeholder flow)
- Active sessions list with "Revoke" button (placeholder)

**4. Account**
- Account type (Free / Pro) with upgrade CTA
- Storage used / total (placeholder)
- Export My Data button (placeholder — downloads JSON)
- Delete Account button with confirmation modal (danger zone red styling)
- Joined date, last active

**5. Appearance** (moved from current theme toggle)
- Theme: Dark / Light / System
- High Contrast mode toggle
- Font Size: Small / Medium / Large
- Compact Mode toggle (reduces spacing)

---

## Data Model (State)

```js
profile: {
  name, email, phone, dob, gender, avatar,
  travelers: [{ id, firstName, lastName, dob, gender, nationality, passportNo, passportExpiry, ffAirline, ffNumber }],
  addresses: [{ id, label, street, city, state, zip, country }],
  loyalty: [{ id, type, provider, number, tier }]
}

settings: {
  currency, distanceUnit, tempUnit, timezone, language, defaultVibe, homeAirport,
  notifications: { email: { bookings, priceAlerts, tips, newsletter }, push: { priceDrops, gateChanges, delays, checkin }, sms: { urgent } },
  theme, highContrast, fontSize, compactMode,
  security: { twoFactor: false }
}
```

All persisted to `localStorage` under `getready-profile-v1` and `getready-settings-v1` keys.

---

## UI Components to Build/Reuse

| Component | Source |
|-----------|--------|
| Tab sidebar | New CSS (vertical tab nav) |
| Toggle switch | New CSS (retro-styled switch) |
| Profile avatar | New CSS (initials + badge) |
| Traveler card | New CSS (compact, with badge/tag) |
| Loyalty tier badge | Reuse `.badge` variants |
| Modals (add traveler, address, loyalty) | Existing `.modal` system |
| Danger zone | New CSS (red border card) |
| Form sections | New CSS (section headers with dividers) |
| Dropdown select | Existing `.input` reused |

---

## Files to Create/Modify

| File | Action |
|------|--------|
| `frontend/js/pages/profile.js` | **Create** — profile page module with tabs |
| `frontend/js/pages/settings.js` | **Create** — settings page module with tabs |
| `frontend/css/pages.css` | **Append** — auth page CSS removed earlier, add settings/profile styles |
| `frontend/js/routes.js` or `app.js` | **Edit** — add `/profile` and `/settings` routes |
| `frontend/sw.js` | **Edit** — add to precache |
| `frontend/js/app.js` | **Edit** — add profile-settings state load/save |

---

## Implementation Order

1. Add profile/settings state management to `app.js` (load/save functions)
2. Create `profile.js` — 4 tabs: Personal Info, Travelers, Addresses, Loyalty
3. Create `settings.js` — 5 tabs: Preferences, Notifications, Security, Account, Appearance
4. Add CSS for tabs, switches, profile sections, danger zone
5. Register routes in app.js router
6. Add nav links to navbar (user menu dropdown)
