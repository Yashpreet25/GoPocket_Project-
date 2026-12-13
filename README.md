# GoPocket — Smart Family Travel Budget Planner

**Course:** Front End Engineering-II (`25CSE0203`) — Chitkara University  
**Tech Stack:** React 18, Vite, React Router v6, Redux Toolkit, Context API, Axios (with retry), Chart.js, Jest & React Testing Library, Vercel-ready SPA.

## Implemented Features & Syllabus Coverage

- **HTML5, CSS3 & Accessibility (WCAG):** Semantic landmarks (`header`, `nav`, `main`, `aside`, `article`, `footer`), skip-to-content link, ARIA roles/labels, keyboard Escape-to-close modals, responsive Flexbox/Grid layout, and `@media print` receipt formatting.
- **ES6+ & Modular Architecture:** Split into modular ES modules (`src/components`, `src/pages`, `src/store`, `src/services`, `src/hooks`, `src/context`, `src/utils`, `src/data`).
- **React 18 & Hooks:** Controlled forms, `useState`, `useEffect`, `useRef`, `useMemo`, `useCallback`, `React.memo`, `React.lazy` & `Suspense` code splitting, plus custom hooks (`useDebounce`, `useLocalStorage`).
- **React Router v6:**
  - Core routes: `/` (Planner & Analytics Dashboard), `/split-bill` (Weighted Group Split-Bill Calculator)
  - Nested & Dynamic routes: `/destinations` (`Outlet`) & `/destinations/:id` (`useParams`)
  - Protected routes: `/trips` (Saved Trips CRUD), `/itinerary` (Live Weather + Day-wise Itinerary), `/checklist` (Packing Checklist)
  - 404 catch-all route (`*`)
- **State Architecture:** Redux Toolkit (`configureStore`, `createSlice`, `createAsyncThunk`, `createSelector`) + React Context API (`UIOverlayContext`).
- **UI Patterns & Validation:** Reusable `Modal`, `Tabs`, `Dropdown`, `FormField`, `GlassCard`, `ToastContainer`, Sign In / Create Account validation with password strength indicator, debounced search, category filters, sorting, and pagination.
- **REST APIs (Axios + Retry):**
  - **Open-Meteo Geocoding & Forecast API** (live current weather + 5-day daily forecast with loading/error/retry states)
  - **Open Exchange Rate API** (live multi-currency sync across INR, USD, EUR, GBP, AUD, AED)
- **Full CRUD Workflows:** Saved Trips Manager (plus JSON Import/Export & CSV export), Custom Destinations, Custom Extra Expenses, Day-by-Day Itinerary, and Packing Checklist.
- **Testing:** Unit, integration, and UI tests via Jest & React Testing Library (`npm test`).

## Scripts

```bash
npm install
npm run dev      # Start Vite development server
npm test         # Run Jest + React Testing Library test suite
npm run build    # Build production dist/ bundle for Vercel
```

## Deploying to Vercel

1. Push this project directory to GitHub/GitLab/Bitbucket (or run `npx vercel` directly in the project root).
2. `vercel.json` is pre-configured with Vite build settings and SPA fallback rewrites (`/(.*) -> /index.html`) so all React Router routes work seamlessly on refresh.
3. Optional environment variables (see `.env.example`):
   - `VITE_APP_NAME`
   - `VITE_WEATHER_API_BASE`
   - `VITE_GEOCODING_API_BASE`
   - `VITE_CURRENCY_API_BASE`
