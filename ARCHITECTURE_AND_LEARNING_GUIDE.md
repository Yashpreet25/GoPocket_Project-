# GoPocket — Complete Architecture, SQL DBMS & Learning Guide

> **Course Alignment:** Front End Engineering-II (`25CSE0203`) — Chitkara University  
> **Stack:** React 18 &bull; Vite 6 &bull; React Router v6 &bull; Redux Toolkit &bull; Context API &bull; Axios &bull; Chart.js &bull; SQLite 3 (`sql.js` WASM) &bull; IndexedDB &bull; Jest &amp; React Testing Library &bull; Vercel

---

## 1. What GoPocket Does (Big Picture)

**GoPocket** is a full-featured **Smart Family Travel Budget Planner** Single-Page Application (SPA). Instead of being a static calculator, it combines:

1. **Real-Time Multi-Currency Financial Planning:** Adjust travelers, trip days, transport mode, hotel tier, daily meals, sightseeing, shopping, emergency cushion, and custom expenses while watching KPI cards, budget gauges, and 3 Chart.js charts recalculate live.
2. **Relational SQL Database in the Browser:** All workspace data, saved trips, custom expenses, destinations, itinerary days, packing checklists, and registered users live inside a real **SQLite 3** relational database (`sql.js` compiled to WebAssembly) persisted to **IndexedDB**.
3. **Live Third-Party REST APIs:** Queries **Open-Meteo** (Geocoding + 5-Day Forecast) and **Open Exchange Rate API** using `axios` with automatic exponential retry.
4. **Full Multi-Page SPA Architecture:** Code-split routes, nested routes, dynamic `:id` routes, protected routes, interactive SQL Studio, dual Dark/Light theming, boarding pass &amp; receipt modal, CSV/JSON/SQLite export, and print-ready slips.

---

## 2. Project Directory & File Map

```text
project fee/
├── database/
│   └── schema.sql                  # Standalone SQLite 3 DDL schema (tables, FKs, indexes, view)
├── public/
│   ├── images/                     # 16 normalized lowercase destination photos
│   └── sql-wasm.wasm               # SQLite 3 WebAssembly binary served over HTTP
├── src/
│   ├── components/
│   │   ├── ui/ReusableUI.jsx       # Reusable Modal, FormField, Tabs, Dropdown, GlassCard
│   │   ├── AuthModal.jsx           # Sign In / Create Account validation + password strength + Guest
│   │   ├── BudgetCharts.jsx        # Memoized Chart.js Doughnut, Bar & Line charts (theme-aware)
│   │   ├── ErrorBoundary.jsx       # React Error Boundary fallback UI
│   │   ├── FloatingControls.jsx    # Bottom-right Prev/Next stepper dock + Scroll-to-Top
│   │   ├── Footer.jsx              # Live SQLite + IndexedDB connection status footer
│   │   ├── Header.jsx              # Sticky nav, mobile drawer, currency/FX sync, theme toggle
│   │   ├── HeroBanner.jsx          # Horizontal scrollable quick-load trip presets
│   │   ├── ProtectedRoute.jsx      # Route guard for authenticated workspaces
│   │   ├── ToastContainer.jsx      # Auto-dismissing status notifications (aria-live)
│   │   └── TouristReceiptModal.jsx # Boarding pass, visa rules, itemized receipt & CSV export
│   ├── context/
│   │   └── UIOverlayContext.jsx    # Context API: Auth modal, compact KPI toggle, Dark/Light theme
│   ├── data/
│   │   └── travelData.js           # Presets, currency rates, 20 destinations, default checklist/itinerary
│   ├── db/
│   │   ├── schemaSql.js            # Runtime DDL & sample analytical SQL queries
│   │   └── sqlDbService.js         # SQLite WASM init, IndexedDB binary persistence, CRUD & SQL runner
│   ├── hooks/
│   │   └── useTravelHooks.js       # Custom hooks: useDebounce, useLocalStorage
│   ├── pages/
│   │   ├── PlannerPage.jsx         # Core budget planner + custom expenses CRUD + charts + tips
│   │   ├── SplitBillPage.jsx       # Weighted adult/child/room/payer split calculator
│   │   ├── DestinationsLayout.jsx  # Nested route wrapper (<Outlet />)
│   │   ├── DestinationsPage.jsx    # Debounced search, filter, sort, pagination & custom dest CRUD
│   │   ├── DestinationDetailPage.jsx # Dynamic /destinations/:id page with visa & saving tips
│   │   ├── SavedTripsPage.jsx      # Protected Saved Trips CRUD + JSON Export/Import
│   │   ├── ItineraryPage.jsx       # Protected Day-wise CRUD + Live Open-Meteo 5-Day Weather
│   │   ├── ChecklistPage.jsx       # Protected Packing Checklist CRUD + progress tracker
│   │   ├── DatabasePage.jsx        # Relational DBMS & Interactive SQL Studio (/database)
│   │   └── NotFoundPage.jsx        # 404 catch-all page
│   ├── services/
│   │   └── apiClient.js            # Axios client, requestWithRetry, weather & FX API fetchers
│   ├── store/
│   │   ├── slices.js               # 12 Redux Toolkit slices, async thunks & memoized selectors
│   │   └── index.js                # configureStore + sqlitePersistenceMiddleware
│   ├── styles/
│   │   └── main.css                # Dual Dark/Light theme CSS custom properties & @media print
│   ├── tests/
│   │   ├── __mocks__/              # fileMock.js & envMock.js for Jest
│   │   ├── setupTests.js           # jest-dom, Canvas/Chart.js & confetti test setup
│   │   ├── budgetCalculations.test.js
│   │   ├── hooksAndServices.test.jsx
│   │   ├── sqlDb.test.js
│   │   └── appIntegration.test.jsx
│   ├── utils/
│   │   ├── budgetCalculations.js   # Pure financial, currency, WMO weather & CSV functions
│   │   └── env.js                  # Vite import.meta.env reader
│   ├── App.jsx                     # BrowserRouter, lazy routes, ErrorBoundary, SQLite hydration
│   └── main.jsx                    # React 18 StrictMode entry point
├── .env / .env.example             # Vite environment configuration
├── babel.config.cjs                # Babel presets for Jest JSX/ESM compilation
├── jest.config.cjs                 # Jest jsdom & sql-asm.js mapping config
├── package.json                    # Dependencies and scripts
├── vercel.json                     # Vercel build config & SPA rewrite rules
└── vite.config.js                  # Vite bundler & manual chunk splitting
```

---

## 3. System Architecture (How Everything Connects)

```mermaid
flowchart TD
    UI["React 18 UI Pages & Components"] -->|"Read state (useSelector)"| Store["Redux Toolkit Store (12 Slices)"]
    UI -->|"Dispatch actions"| Store
    UI -->|"Theme & Modal state"| Ctx["Context API (UIOverlayContext)"]
    UI -->|"Route navigation"| Router["React Router v6 (Lazy + Suspense + ErrorBoundary)"]

    Store -->|"Actions intercepted"| MW["sqlitePersistenceMiddleware"]
    MW -->|"Prepared SQL writes"| SQLite["SQLite 3 Engine (sql.js WASM)"]
    SQLite -->|"Export Uint8Array binary"| IDB["Browser IndexedDB (gopocket_sqlite_db)"]
    IDB -->|"Hydrate on app boot"| SQLite
    SQLite -->|"hydrateFromDatabase"| Store

    Store -->|"createAsyncThunk"| API["Axios Service (requestWithRetry)"]
    API -->|"Geocoding & 5-day forecast"| Meteo["Open-Meteo REST API"]
    API -->|"USD FX rates"| FX["Open Exchange Rate API"]
```

### Why This Architecture Works Well
- **Zero UI Lag with Real SQL Durability:** React reads synchronously from Redux in memory (`0ms` UI updates), while `sqlitePersistenceMiddleware` mirrors every mutation into SQLite and saves the `.sqlite` binary snapshot to IndexedDB asynchronously.
- **Separation of Concerns:** UI state (theme, modal open/close, compact KPI toggle) lives in **Context API**, domain/business data lives in **Redux Toolkit**, persistence lives in **SQLite + IndexedDB**, and external networking lives in **`apiClient.js`**.
- **Clean GitHub Primer UI System:** Uses crisp GitHub Dark (`#0d1117` / `#161b22`) and Light (`#ffffff` / `#f6f8fa`) surfaces, `1px` hairline borders (`#30363d` / `#d0d7de`), UnderlineNav active tab indicators, and monospace numeric/SQL badges.

---

## 3.5 UML & Object-Oriented Design Diagrams

### A. Object-Oriented Class Diagram (`classDiagram`)

Even though React favors functional components and hooks, the domain model and services follow strict **Object-Oriented Design (OOP)** principles (Encapsulation, Single Responsibility, Composition, Aggregation, Inheritance):

```mermaid
classDiagram
    class TravelerUser {
        +number id
        +string name
        +string email
        +string passwordHash
        +boolean isAuthenticated
        +login(credentials)
        +register(profile)
        +logout()
    }

    class TripBudget {
        +string id
        +string tripName
        +string destination
        +number adults
        +number children
        +number days
        +number availableBudgetUSD
        +string transportType
        +string hotelCategory
        +number foodDailyUSD
        +number sightseeingUSD
        +number shoppingUSD
        +number emergencyUSD
        +computeMetrics() BudgetMetrics
    }

    class CustomExpense {
        +string id
        +string tripId
        +string name
        +number costUSD
        +string icon
    }

    class Destination {
        +string id
        +string name
        +string country
        +string category
        +number avgCostPerPersonPerDay
        +number recommendedDays
        +number rating
        +string visaReq
        +string savingTip
        +matchesBudget(budget, people, days) boolean
    }

    class ItineraryDay {
        +number day
        +string title
        +string activity
        +WeatherSnapshot weather
        +updatePlan(title, activity)
    }

    class ChecklistItem {
        +string id
        +string category
        +string text
        +boolean done
        +toggle()
    }

    class BudgetCalculatorEngine {
        <<service>>
        +calculateTransportCost(type, people, days) number
        +computeBudgetMetrics(budget, expenses) BudgetMetrics
        +formatCurrency(usd, currency, rates) string
        +toDisplayAmount(usd, currency, rates) number
        +toUsdBaseline(display, currency, rates) number
        +exportTripToCSV(budget, metrics, expenses) void
    }

    class SqlDatabaseService {
        <<singleton>>
        -Database dbInstance
        +initSqlDatabase() Promise
        +readSnapshotFromSql() Snapshot
        +executeSqlConsole(sql) QueryResult
        +persistDatabaseToIndexedDb() Promise
        +exportSqliteBinary() Uint8Array
        +resetSqlDatabaseToSeed() Promise
    }

    class ApiClientService {
        <<service>>
        +requestWithRetry(fn, maxRetries, baseDelayMs) Promise
        +getCityWeatherForecast(cityName) Promise
        +getLiveExchangeRates() Promise
    }

    class ReactComponent {
        <<abstract>>
        +render() JSX
    }

    class ErrorBoundary {
        +boolean hasError
        +string errorMessage
        +getDerivedStateFromError(error) State
        +handleReset() void
    }

    ReactComponent <|-- ErrorBoundary : extends
    TravelerUser "1" o-- "0..*" TripBudget : owns
    TripBudget "1" *-- "0..*" CustomExpense : contains (CASCADE)
    TripBudget "1" *-- "1..*" ItineraryDay : schedules
    TripBudget "1" o-- "0..*" ChecklistItem : prepares
    TripBudget --> Destination : targets
    BudgetCalculatorEngine ..> TripBudget : computes
    SqlDatabaseService ..> TripBudget : persists
    SqlDatabaseService ..> Destination : persists
    ApiClientService ..> ItineraryDay : enriches weather
```

### B. End-to-End Runtime Sequence Diagram (`sequenceDiagram`)

Shows both **SQLite Persistence** (Redux Middleware -> WASM SQLite -> IndexedDB) and **Resilient REST API Fetching**:

```mermaid
sequenceDiagram
    actor User
    participant UI as "React UI (Planner / SQL Studio)"
    participant Redux as "Redux Store + Middleware"
    participant SQLite as "SqlDatabaseService (sql.js)"
    participant IDB as "Browser IndexedDB"
    participant API as "ApiClient (Axios + Retry)"
    participant Meteo as "Open-Meteo REST API"

    Note over UI,IDB: 1. App Startup & Hydration
    UI->>SQLite: initSqlDatabase()
    SQLite->>IDB: Load saved binary (.sqlite)
    IDB-->>SQLite: Uint8Array (or seed schema.sql)
    SQLite-->>UI: readSnapshotFromSql()
    UI->>Redux: dispatch(hydrateFromDatabase(snapshot))

    Note over User,IDB: 2. User Mutates Trip or Runs SQL
    User->>UI: Add Custom Expense / Save Trip
    UI->>Redux: dispatch(action)
    Redux->>SQLite: syncToSql(prepared statements)
    SQLite->>IDB: persistDatabaseToIndexedDb()

    Note over User,Meteo: 3. Live Weather Fetch with Retry
    User->>UI: Click "Sync Live Weather"
    UI->>Redux: dispatch(fetchLiveWeather(city))
    Redux->>API: getCityWeatherForecast(city)
    API->>Meteo: GET /geocoding + /forecast (retry up to 2x)
    Meteo-->>API: 200 OK JSON (current + 5-day daily)
    API-->>Redux: fulfilled payload
    Redux-->>UI: Render live cards & 5-day strip
```

### C. Application & Async State Lifecycle (`stateDiagram-v2`)

```mermaid
stateDiagram-v2
    [*] --> InitializingDB : App Mount
    InitializingDB --> Ready : SQLite Hydrated
    InitializingDB --> ErrorFallback : ErrorBoundary Caught

    state Ready {
        [*] --> PublicRoutes
        PublicRoutes --> AuthModal : Click Sign In or Protected Route
        AuthModal --> Authenticated : Sign In / Register / Guest
        Authenticated --> ProtectedWorkspaces : Unlock /trips, /itinerary, /checklist
    }

    state WeatherAsyncLifecycle {
        [*] --> Idle
        Idle --> Loading : Sync Live Weather
        Loading --> Succeeded : Open-Meteo 200 OK
        Loading --> Failed : Network / City Error (after retries)
        Failed --> Loading : Click Retry
    }
```

---

## 4. Relational DBMS & SQL Storage (Learning Deep-Dive)

### Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    users {
        INTEGER id PK
        TEXT name
        TEXT email UK
        TEXT password_hash
        TEXT created_at
    }
    saved_trips {
        TEXT id PK
        TEXT user_email
        TEXT trip_name
        TEXT destination
        INTEGER adults
        INTEGER children
        INTEGER days
        REAL available_budget_usd
        TEXT transport_type
        TEXT hotel_category
        REAL food_daily_usd
        REAL sightseeing_usd
        REAL shopping_usd
        REAL emergency_usd
        TEXT notes
        INTEGER is_active_workspace
        TEXT created_at
    }
    custom_expenses {
        TEXT id PK
        TEXT trip_id FK
        TEXT name
        REAL cost_usd
        TEXT icon
    }
    destinations {
        TEXT id PK
        TEXT name
        TEXT country
        TEXT category
        TEXT badge
        TEXT tagline
        REAL avg_cost_usd
        INTEGER recommended_days
        REAL rating
        TEXT image_url
        TEXT highlights_json
        TEXT description
        TEXT visa_req
        TEXT saving_tip
        INTEGER is_custom
    }
    itinerary_days {
        INTEGER day_number PK
        TEXT title
        TEXT activity
        TEXT weather_temp
        TEXT weather_icon
        TEXT weather_cond
    }
    checklist_items {
        TEXT id PK
        TEXT category
        TEXT item_text
        INTEGER is_done
    }
    app_settings {
        TEXT setting_key PK
        TEXT setting_value
        TEXT updated_at
    }

    saved_trips ||--o{ custom_expenses : "has extras (ON DELETE CASCADE)"
```

### Key DBMS Concepts Implemented
1. **Primary Keys (`PRIMARY KEY`) & Auto-Increment:** Every table uniquely identifies records (`id` or `day_number` or `setting_key`).
2. **Referential Integrity (`FOREIGN KEY ... ON DELETE CASCADE`):** `custom_expenses.trip_id` references `saved_trips(id)` with `PRAGMA foreign_keys = ON`. Deleting a saved trip automatically cascades and removes its child extra expenses.
3. **Domain Integrity (`CHECK` & `UNIQUE` Constraints):**
   - `destinations.category` restricts values to `('Beach', 'Mountain', 'Cultural', 'Nature', 'Luxury')`.
   - `saved_trips.adults >= 1`, `days >= 1`, `custom_expenses.cost_usd > 0`.
   - `users.email` enforces `UNIQUE`.
4. **Indexes (`CREATE INDEX`):** Indexed `destinations(category)`, `custom_expenses(trip_id)`, and `checklist_items(category)` for fast filtered queries.
5. **SQL View (`v_trip_budget_summary`):** Pre-joins `saved_trips` and `custom_expenses` using `LEFT JOIN` and `COALESCE(SUM(e.cost_usd), 0)` + `GROUP BY t.id`.
6. **Interactive SQL Studio (`/database`):** Lets you inspect table schemas (`PRAGMA table_info`), run live `SELECT`/`INSERT`/`UPDATE`/`DELETE` queries, export the `.sqlite` binary file, or reset to seed data. Any SQL mutation immediately re-hydrates Redux so the rest of the app updates live.

---

## 5. React, Routing & State Concepts (Course `25CSE0203` Mapping)

| Syllabus Module | Implementation in GoPocket |
| :--- | :--- |
| **HTML5 & Accessibility** | Semantic `<header>`, `<nav>`, `<main>`, `<aside>`, `<article>`, `<footer>`; skip-to-content link; `:focus-visible`; `aria-label`, `aria-live="polite"`, `role="dialog"`, `Escape`-key modal closing. |
| **CSS3 & Dual Theme** | Flexbox + CSS Grid responsive layouts; `[data-theme='dark']` and `[data-theme='light']` custom properties in `src/styles/main.css`; `@media print` stylesheet. |
| **ES6+ & Modules** | Strict modular ES imports/exports, destructuring, spread/rest, `async/await`, `Intl.NumberFormat`, `Blob` downloads. |
| **React Hooks & Optimization** | `useState`, `useEffect`, `useRef`, `useMemo`, `useCallback`, `React.memo` (`BudgetCharts`), `React.lazy` + `Suspense`, and custom hooks `useDebounce` &amp; `useLocalStorage`. |
| **React Router v6** | Core (`/`, `/split-bill`, `/database`), Nested (`DestinationsLayout` + `<Outlet />`), Dynamic (`/destinations/:id` via `useParams`), Protected (`ProtectedRoute` on `/trips`, `/itinerary`, `/checklist`), and 404 (`*`). |
| **State Architecture** | Redux Toolkit (`configureStore`, `createSlice`, `createAsyncThunk`, `createSelector`, custom middleware) + Context API (`UIOverlayContext`). |
| **Forms & UI Patterns** | Field-level validation + password strength meter (`AuthModal`), reusable `Modal`, `Tabs`, `Dropdown`, `FormField`, `ToastContainer`, debounced search, category filters, sorting, and pagination. |
| **REST APIs & CRUD** | `axios` with exponential backoff (`requestWithRetry`), Open-Meteo Geocoding + 5-day forecast, Open Exchange Rate API, plus full CRUD on Saved Trips, Custom Expenses, Destinations, Itinerary, and Checklist. |
| **Testing & Deployment** | Jest + React Testing Library (`npm test`), environment variables (`.env`), chunked Vite production build (`npm run build`), and `vercel.json` SPA routing. |

---

## 6. How REST APIs & Retry Work (`src/services/apiClient.js`)

When you click **Sync Live Weather** on `/itinerary` or the **FX Sync** icon in the header:
1. **`requestWithRetry(fn, maxRetries = 2, baseDelayMs = 450)`** wraps the `axios.get(...)` call. If a transient network error occurs, it waits `450ms`, then `900ms`, before failing.
2. **Weather Pipeline (`getCityWeatherForecast`):**
   - Calls `https://geocoding-api.open-meteo.com/v1/search` to convert city name &rarr; `{ latitude, longitude }`.
   - Calls `https://api.open-meteo.com/v1/forecast` with `current` and `daily` (`forecast_days: 5`) parameters.
   - Maps numeric WMO weather codes (`0`, `1–3`, `45–48`, `51–82`, `71–86`, `95+`) via `mapWmoWeather()` into readable weather descriptions and Font Awesome icons.
3. **Async State Lifecycle (`weatherSlice` &amp; `currencySlice`):**
   - `pending`: Shows loading spinner &amp; disables duplicate clicks.
   - `fulfilled`: Renders live temperature, humidity, wind speed, and 5-day forecast strip.
   - `rejected`: Displays a clear alert banner with a one-click **Retry** button.

---

## 7. Automated Testing & Verified Results

All automated checks were executed after the final code changes using **Jest + React Testing Library** and **Vite**:

### Test Suites (`npm.cmd run test:coverage -- --watchAll=false`)
- **Total Suites:** `4 passed, 4 total`
- **Total Tests:** `28 passed, 28 total` (`0` skipped, `0` failed)

| Test File | What Was Tested | Status |
| :--- | :--- | :--- |
| `src/tests/budgetCalculations.test.js` | Transport cost formulas, weighted adult/child/room splits, INR/USD currency round-trip conversion, WMO weather mapping | **PASS** |
| `src/tests/sqlDb.test.js` | SQLite 7-table schema &amp; `v_trip_budget_summary` view, `FOREIGN KEY` &amp; `CHECK` constraint rejection, `ON DELETE CASCADE`, and Redux `sqlitePersistenceMiddleware` sync across all 8 mutated slices | **PASS** |
| `src/tests/hooksAndServices.test.jsx` | `useDebounce` timing, `useLocalStorage` JSON resilience, `requestWithRetry` transient recovery &amp; exhaustion, Open-Meteo 5-day forecast mapping, Exchange Rate API normalization, and `weatherSlice`/`currencySlice` rejected thunks | **PASS** |
| `src/tests/appIntegration.test.jsx` | Full app inside `React.StrictMode`: Planner KPIs &amp; presets, debounced search + nested `/destinations/:id` routing, Split-Bill calculator, Protected route auth gate &amp; Guest unlock, Registration form validation, Tourist Pass modal, Live Weather failure + Retry recovery, Saved Trips CRUD, Dark/Light theme toggle, SQL Studio `/database` console, and 404 route | **PASS** |

### Code Coverage Summary (Direct Jest Output)
- **Overall:** `61.8%` Statements &bull; `52.86%` Branches &bull; `57.98%` Functions &bull; `63.16%` Lines
- **Core Logic &amp; Infrastructure Coverage:**
  - `src/store/index.js` (`sqlitePersistenceMiddleware`): `100%` Stmts / `100%` Funcs / `100%` Lines
  - `src/hooks/useTravelHooks.js`: `100%` Stmts / `100%` Funcs / `100%` Lines
  - `src/db/schemaSql.js`: `100%` across all metrics
  - `src/services/apiClient.js`: `97.56%` Stmts / `100%` Funcs / `97.36%` Lines
  - `src/context/UIOverlayContext.jsx`: `86.11%` Stmts / `93.75%` Lines
  - `src/App.jsx`: `89.18%` Stmts / `84.61%` Lines
  - `src/db/sqlDbService.js`: `72.03%` Stmts / `80.55%` Lines

### Production Build &amp; Preview Verification
- **`npm.cmd run build`:** Transformed `141` modules cleanly in `2.36s`, outputting code-split route chunks plus `vendor` and `charts` chunks into `dist/`.
- **Preview Smoke Test (`vite preview`):** Verified HTTP `200` responses for `/` (`HTML=200`), `/sql-wasm.wasm` (`WASM=200`, `688280B`), and `/images/kashmir.jpg` (`IMG=200`, `94775B`).

---

## 8. Anomalies Identified, Fixed & Known Notes

### Anomalies Caught &amp; Fixed During Integration &amp; Testing
1. **React 18 `StrictMode` Chart.js Crash (`ownerDocument` of `null`):**
   - *Cause:* Destroying Chart.js instances on simulated unmount without clearing `.current = null` caused the second mount to call `.update()` on a detached canvas.
   - *Fix:* Reset all chart refs to `null` on unmount and verify `chart.canvas === canvas` before updating in `BudgetCharts.jsx`.
2. **Broken Legacy CSS &amp; Case-Sensitive Image Paths:**
   - *Cause:* Original root `index.html` linked `styles.css` (file was `style.css`), and image names had spaces and uppercase letters (`Kashmir.jpg`, `Sydney aus.jpg`) which break on Linux/Vercel.
   - *Fix:* Migrated to Vite CSS module imports and normalized all 16 images in `public/images/` to lowercase hyphenated filenames.
3. **Currency Input vs Display Mismatch:**
   - *Cause:* Switching currency to INR updated display badges (`₹`) while numeric `<input>` boxes still bound raw USD values.
   - *Fix:* Added `toDisplayAmount()` and `toUsdBaseline()` conversion handlers in `PlannerPage.jsx`.
4. **Static 5-Day Weather Strip:**
   - *Cause:* Original Open-Meteo fetch requested `daily` parameters but rendered hardcoded weather cards.
   - *Fix:* Mapped Open-Meteo's 5-day `daily` response (`weather_code`, `temperature_2m_max/min`, `precipitation_probability_max`) directly into `ItineraryPage.jsx`.
5. **Saved Trip Expense ID Prefix Growth (`tripId-tripId-...`):**
   - *Cause:* `syncSavedTripsToSql()` unconditionally prefixed `${t.id}-` onto custom expense IDs during repeated saves/re-hydrations.
   - *Fix:* Guarded prefixing in `src/db/sqlDbService.js` (`rawId.startsWith(t.id + '-')`) so IDs remain idempotent.
6. **Duplicate Email Registration &amp; Duplicate JSON Trip Import IDs:**
   - *Cause:* Registering an existing email bypassed duplicate detection, and importing trips with colliding IDs could duplicate keys in Redux state.
   - *Fix:* Added duplicate-email validation in `AuthModal.jsx` and ID collision deduplication in `savedTripsSlice.importTrips`.

### Known Environmental / Non-Blocking Notes
- **`sql-asm.js` Console Warning in Jest Only:** Jest maps `sql.js` to `sql-asm.js` (pure JS) because `jsdom` does not serve `/sql-wasm.wasm` over HTTP; this emits a harmless `console.warn` during `npm test` only. Production and `vite dev` / `vite preview` use the fast WebAssembly `sql-wasm.wasm` binary with zero warnings.
- **External Network Dependency for Live APIs:** Open-Meteo (`api.open-meteo.com`) and Exchange Rate API (`open.er-api.com`) require internet access in the user's browser; offline/blocked calls fall back gracefully to cached FX rates and estimated weather cards with a manual **Retry** option.
- **Legacy Archive Folder:** `GoPocket_Separated_Files (2)/` remains untouched as a local backup and is excluded via `.gitignore` so it is not deployed to Vercel.

---

## 9. MongoDB & PostgreSQL Connectors — Manual Setup Guide

GoPocket supports a **Triple-Mode Database Architecture**:
1. **MongoDB (Primary when `MONGODB_URI` is set)** — via `api/_mongo.js`, `api/health.js`, `api/sync.js`, `api/trips.js`, and `api/mongo.js`.
2. **PostgreSQL (Secondary when `POSTGRES_URL` / `DATABASE_URL` is set)** — via `api/_db.js` and `api/sql.js`.
3. **Browser SQLite 3 WASM + IndexedDB (Always-On Local Cache & Fallback)** — via `src/db/sqlDbService.js`.

### How to Connect MongoDB Manually

#### A. Local MongoDB (Through Terminal — Already Wired via `.env.local`)
1. Check/Start the MongoDB service:
   ```powershell
   Get-Service -Name "*mongo*"
   # If stopped, run (as Administrator): net start MongoDB
   ```
2. Verify connection string in `.env.local` (never commit `.env.local`):
   ```env
   MONGODB_URI=mongodb://127.0.0.1:27017/gopocket
   MONGODB_DB=gopocket
   ```
3. Connect, create indexes, and seed collections via terminal:
   ```bash
   npm run db:mongo
   ```
4. Inspect documents directly in `mongosh`:
   ```bash
   mongosh mongodb://127.0.0.1:27017/gopocket
   # Inside mongosh:
   show collections
   db.saved_trips.find().pretty()
   db.destinations.countDocuments()
   ```
5. Start the app (`npm run dev`). Vite's built-in `/api/*` dev middleware connects directly to your local MongoDB on port `27017`.

#### B. MongoDB Atlas (Manual Cloud Setup for Vercel Deployment)
1. Create a free M0 cluster in **MongoDB Atlas** (`https://cloud.mongodb.com`).
2. Under **Security &rarr; Database Access**, create a database user (`username` + `password`).
3. Under **Security &rarr; Network Access**, add IP `0.0.0.0/0` (allows Vercel Serverless Functions to connect).
4. Under **Database &rarr; Connect &rarr; Drivers**, copy the URI:
   ```text
   mongodb+srv://<username>:<password>@<cluster>.mongodb.net/gopocket?retryWrites=true&w=majority
   ```
5. In **Vercel Dashboard &rarr; Project &rarr; Settings &rarr; Environment Variables**, add:
   - `MONGODB_URI` = your Atlas `mongodb+srv://...` connection string
   - `MONGODB_DB` = `gopocket`
6. Redeploy on Vercel (`git push` or `npx vercel --prod`). Open `/database` and click **Test DB Connection** to confirm **MONGODB CONNECTED**.

*(Optional Alternative — PostgreSQL Connector: attach Neon/Vercel Postgres or Supabase `DATABASE_URL` in Vercel Environment Variables when `MONGODB_URI` is not set; see `database/postgres-schema.sql`.)*

---

## 10. Deploying to Vercel

1. Push the project folder to GitHub (or run `npx vercel` directly from the project root).
2. Vercel automatically detects `vercel.json`:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **SPA Routing:** All deep routes (`/destinations/dest-kashmir`, `/database`, `/split-bill`, etc.) rewrite cleanly to `/index.html` while `/api/*` routes hit Serverless Functions.
3. Optional environment variables are documented in `.env.example`.
