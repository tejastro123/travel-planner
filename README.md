# GetReady — Advanced AI-Powered Trip Planner

GetReady is a complete, feature-rich, high-performance travel assistant and trip planner. It manages flights, hotel stays, things to do, local events, point-to-point directions, active budgets, and smart packing lists. It is powered by **FastAPI**, **SQLite**, and **SerpApi's Google Travel engines**, integrated with a local **Ollama LLM** for interactive chat planning and automated itinerary generation.

---

## 🌟 Key Features

### 1. Smart Travel Services

* ✈️ **Flights & Stays Finder:** Look up flights (with IATA codes, cabin classes, traveler counts) and hotels (filtering by budget, ratings, and class) directly via Google Travel.
* 🗺️ **Explore & Local Events:** Discover local attractions, parks, restaurants, and upcoming events in your target destination.
* 🌤️ **Live Weather & Countdown Widget:** Interactive dashboard widget featuring live forecasts retrieved via SerpApi (google answer boxes) and offline fallback.
* 🎫 **Flight Status Tracker:** Query real-time flight status (e.g. `SQ 201`) to track schedules, delays, and arrival gates.
* 💱 **Currency Converter:** Seamless conversion supporting 35+ major world currencies. Uses `google_finance` first, falls back to public exchange APIs, and maintains July 2026 fallback rates.

### 2. Intelligent AI Assistants

* 🤖 **AI Travel Assistant (Chat):** Conversational travel planning via Ollama. Backed by tool-calling functionality allowing the assistant to:
  * Retrieve directions between destinations (`get_directions`).
  * Query live weather (`get_weather`).
  * Check flight status (`get_flight_status`).
  * Fuzzy-add or remove items from your itinerary (`add_to_itinerary` / `remove_from_itinerary`).
  * Perform local recommendation searches (`search_local`).
  * Translate common phrases (`translate_phrase`).
  * Calculate cost breakdowns (`calculate_budget`).
* 📋 **AI Itinerary Generator:** Generate highly curated, day-by-day itinerary drafts grouped by vibe and proximity (e.g. Adventure, Foodie, Relaxed). Automatically maps suggested stays, activities, and events into your schedule.

### 3. Rich Interactive Mapping

* 📍 **Interactive Trip Map:** A Leaflet.js-based mapping portal that plots your entire itinerary. Features bounding-box auto-fits, custom colored categories, and toggleable point-to-point route lines.

### 4. Travel Utilities & State Tools

* 🗂️ **Saved Trips & Sharing:** Save multiple trip drafts and generate shareable links (e.g. `/share/{id}`) powered by backend SQLite storage.
* 🔔 **Flight Price Alerts:** Create target price alerts. A background task runs every 30 minutes to check flight options and flag price drops.
* 📷 **IndexedDB Photo Journal:** Upload and group memories by day without bloating the browser's `localStorage`.
* 📄 **Document Vault & Smart Packing:** Upload PDFs/tickets, and check off context-aware items in the packing list.
* ⌨️ **Command Palette (⌘K / Ctrl+K):** A quick-navigation search overlay to jump between pages, toggle dark/light theme, activate high contrast, or call the AI assistant.
* 🔄 **Undo/Redo History:** Stack-based state manager to undo (`Ctrl+Z`) or redo (`Ctrl+Shift+Z` / `Ctrl+Y`) changes to the itinerary.

### 5. Accessibility & I18n

* ♿ **Full Accessibility Support:** Screen reader skip-links, ARIA landmarks, focus trapping inside modals, and a dedicated **High Contrast mode**.
* 🌐 **Multi-Language (I18n):** Instantly toggle user interfaces across **English (en)**, **French (fr)**, **Spanish (es)**, **Hindi (hi)**, **Indonesian (id)**, and **Japanese (ja)**.

---

## 🏗️ Architecture & Backend

GetReady is structured as a light SPA frontend served alongside a robust FastAPI gateway.

```mermaid
graph TD
    Client[Vanilla HTML/JS Frontend] -->|API Requests| FastAPI[FastAPI Backend Gateway]
    FastAPI -->|Check Cache / Save Data| SQLite[(SQLite DB - WAL Mode)]
    FastAPI -->|Prompt & Tools| Ollama[Ollama LLM - Mistral]
    FastAPI -->|Search API calls| SerpApi[SerpApi Google Engines]
```

### Backend Capabilities

1. **WAL Mode SQLite DB:** Connects using WAL (Write-Ahead Logging) and high-concurrency busy timeouts (5000ms).
2. **Schema Migration Engine:** Idempotent database startup script that runs migrations automatically (e.g. v1 to v2 index optimizations for cache timeouts).
3. **Local API Cache & LRU Eviction:** Caches SerpApi search responses. Background eviction runs on startup to remove items older than 7 days, capping cache size at 5000 entries.
4. **Security Middleware:** Applies strict security policies including Content-Security-Policy (CSP), frame-ancestors blocks, HSTS, and referrer protections.
5. **Rate Limiter:** Powered by `slowapi` (30 requests/minute for SerpApi search routing; 60 requests/minute for utility tools).

---

## 📂 Project Directory Structure

```text
travel-planner/
├── backend/
│   ├── main.py                # FastAPI Application and endpoints
│   ├── serpapi_client.py      # HTTP Client wrapper for SerpApi query caching
│   ├── ai_service.py          # Ollama integration for itinerary drafting
│   ├── ai_chat_service.py     # Advanced conversational LLM with tool calling
│   ├── db.py                  # SQLite database, migrations, and caching layers
│   ├── normalizer.py          # Data sanitation for SerpApi engine responses
│   ├── schemas.py             # Pydantic schemas for request/response bodies
│   ├── requirements.txt       # Python dependencies
│   └── travel_planner.db      # SQLite database file
└── frontend/
    ├── index.html             # Main entry point (SPA Shell)
    ├── share.html             # Public viewer for shared trips
    ├── css/                   # Stylesheets (design-tokens, layouts, components)
    └── js/
        ├── app.js             # SPA Router and global state
        ├── chat.js            # Floating AI chat window client
        ├── features.js        # Maps, Calendar, Photo Journal, PDF views
        ├── polish.js          # Command palette, Undo/Redo, Accessibility, I18n
        └── helpers.js         # General DOM & time utilities
```

---

## 🚀 Setup & Installation

### 1. Setup SerpApi Key

Get a free SerpApi key (250 searches/month) at [https://serpapi.com](https://serpapi.com/manage-api-key).

### 2. Configure Environment

1. Navigate to the backend directory:

   ```bash
   cd backend
   ```

2. Copy the example environment template:

   ```bash
   cp .env.example .env
   ```

3. Open `.env` and fill in your SerpApi key:

   ```env
   SERPAPI_KEY=your_actual_serpapi_key_here
   OLLAMA_URL=http://localhost:11434
   OLLAMA_MODEL=mistral
   ```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. Run Ollama Local Model

Ensure [Ollama](https://ollama.com/) is installed and running locally:

```bash
ollama serve
ollama run mistral
```

### 5. Launch the Server

Start the FastAPI server:

```bash
uvicorn main:app --reload
```

Open **`http://localhost:8000`** in your browser. The connection status indicator in the top navbar shows a green dot once your SerpApi key is validated.

---

## 🔌 API Endpoints Reference

| Category | HTTP Method & Path | Description |
| :--- | :--- | :--- |
| **Search** | `GET /api/flights` | Query Google Flights options |
| | `GET /api/hotels` | Query hotel properties with rate ranges |
| | `GET /api/local` | Look up restaurants, sights, and landmarks |
| | `GET /api/events` | Query local venue events |
| | `GET /api/directions` | Point-to-point transit calculations |
| | `GET /api/places` | Perform custom place/map searches |
| **Utilities** | `GET /api/trends` | Chronological search volume for seasonality |
| | `GET /api/currency/convert` | Live and offline currency translation |
| | `GET /api/weather` | Current temperature, wind, and forecast |
| | `GET /api/flights/tracker` | Check flight path status |
| **AI** | `POST /api/ai/itinerary` | Generate day-by-day JSON itineraries |
| | `POST /api/ai/chat` | AI Travel Chat Assistant with active tools |
| **Trips** | `POST /api/trips/share` | Store trip structure and retrieve share ID |
| | `GET /api/trips/share/{id}` | Read shared trip configuration |
| | `POST /api/alerts` | Create active price threshold alert |
| **System** | `GET /api/health` | Service status checks |

---

## 📝 Usage Notes & Limits

* **SerpApi Search Credits:** Each tab-search action consumes credit allocations (e.g. one full "Search Trip" click triggers queries against Flights, Hotels, Local, and Events, consuming 4 credits). Caching mitigates credit loss.
* **Ollama Timeout:** Complex itinerary generations or multi-tool reasoning sequences run asynchronously. If Ollama takes over 180 seconds, the backend falls back to an offline procedural itinerary generator.
* **Flight Status inputs:** The flight tracker works best with standard airline formats (e.g., "UA 2408", "SQ 21").
