import { createSlice, createAsyncThunk, createSelector, createAction } from '@reduxjs/toolkit';
import {
  PRESETS,
  INITIAL_DESTINATIONS,
  DEFAULT_CHECKLIST,
  INITIAL_ITINERARY,
  CURRENCY_RATES
} from '../data/travelData';
import { getCityWeatherForecast, getLiveExchangeRates } from '../services/apiClient';
import { computeBudgetMetrics } from '../utils/budgetCalculations';

export const hydrateFromDatabase = createAction('db/hydrateFromDatabase');

// =========================================================================
// SAFE STORAGE HELPERS
// =========================================================================
function readJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

// =========================================================================
// ASYNC THUNKS (REST APIs with Axios + Retry)
// =========================================================================
export const fetchLiveWeather = createAsyncThunk(
  'weather/fetchLiveWeather',
  async (cityName, { rejectWithValue }) => {
    try {
      return await getCityWeatherForecast(cityName);
    } catch (err) {
      return rejectWithValue(err.message || 'Failed to retrieve live weather forecast.');
    }
  }
);

export const fetchLiveRates = createAsyncThunk(
  'currency/fetchLiveRates',
  async (_, { rejectWithValue }) => {
    try {
      return await getLiveExchangeRates();
    } catch (err) {
      return rejectWithValue(err.message || 'Could not sync live exchange rates.');
    }
  }
);

// =========================================================================
// AUTH SLICE (Supports Sign In, Registration, Guest & Protected Routes)
// =========================================================================
const initialAuthUser =
  typeof window !== 'undefined'
    ? window.localStorage.getItem('gopocketUser') || window.sessionStorage.getItem('gopocketUser') || null
    : null;

const initialUsersDb = typeof window !== 'undefined' ? readJSON('gopocket_users_db', []) : [];

export const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: initialAuthUser,
    isAuthenticated: !!initialAuthUser,
    registeredUsers: initialUsersDb
  },
  reducers: {
    login: (state, action) => {
      const { user, remember } = action.payload;
      state.user = user;
      state.isAuthenticated = true;
      if (typeof window !== 'undefined') {
        if (remember) {
          window.localStorage.setItem('gopocketUser', user);
        } else {
          window.sessionStorage.setItem('gopocketUser', user);
        }
      }
    },
    registerUser: (state, action) => {
      const { name, email, password, remember } = action.payload;
      const exists = state.registeredUsers.some((u) => u.email.toLowerCase() === email.toLowerCase());
      if (!exists) {
        state.registeredUsers.push({ name, email, password });
        if (typeof window !== 'undefined') {
          writeJSON('gopocket_users_db', state.registeredUsers);
        }
      }
      state.user = name || email;
      state.isAuthenticated = true;
      if (typeof window !== 'undefined') {
        if (remember) {
          window.localStorage.setItem('gopocketUser', state.user);
        } else {
          window.sessionStorage.setItem('gopocketUser', state.user);
        }
      }
    },
    logout: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem('gopocketUser');
        window.sessionStorage.removeItem('gopocketUser');
      }
    }
  },
  extraReducers: (builder) => {
    builder.addCase(hydrateFromDatabase, (state, action) => {
      if (Array.isArray(action.payload?.users) && action.payload.users.length > 0) {
        state.registeredUsers = action.payload.users;
      }
    });
  }
});

// =========================================================================
// UI SLICE (Receipt / Boarding Pass Modal & Stable PNR)
// =========================================================================
export const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    isReceiptModalOpen: false,
    bookingPnr: `GP-${Math.floor(100000 + Math.random() * 900000)}`
  },
  reducers: {
    openReceiptModal: (state) => {
      state.isReceiptModalOpen = true;
    },
    closeReceiptModal: (state) => {
      state.isReceiptModalOpen = false;
    },
    regeneratePnr: (state) => {
      state.bookingPnr = `GP-${Math.floor(100000 + Math.random() * 900000)}`;
    }
  }
});

// =========================================================================
// TOAST SLICE
// =========================================================================
export const toastSlice = createSlice({
  name: 'toast',
  initialState: {
    toasts: []
  },
  reducers: {
    addToast: (state, action) => {
      state.toasts.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: action.payload.type || 'info',
        text: action.payload.text
      });
    },
    removeToast: (state, action) => {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    }
  }
});

// =========================================================================
// CURRENCY SLICE (With Live Exchange Rate API)
// =========================================================================
export const currencySlice = createSlice({
  name: 'currency',
  initialState: {
    selected: 'INR',
    rates: CURRENCY_RATES,
    rateStatus: 'idle', // 'idle' | 'loading' | 'succeeded' | 'failed'
    syncedAt: null,
    rateError: null
  },
  reducers: {
    setCurrency: (state, action) => {
      state.selected = action.payload;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLiveRates.pending, (state) => {
        state.rateStatus = 'loading';
        state.rateError = null;
      })
      .addCase(fetchLiveRates.fulfilled, (state, action) => {
        state.rateStatus = 'succeeded';
        state.rates = action.payload.rates;
        state.syncedAt = action.payload.syncedAt;
      })
      .addCase(fetchLiveRates.rejected, (state, action) => {
        state.rateStatus = 'failed';
        state.rateError = action.payload || 'Using offline fallback exchange rates.';
      })
      .addCase(hydrateFromDatabase, (state, action) => {
        if (action.payload?.selectedCurrency && CURRENCY_RATES[action.payload.selectedCurrency]) {
          state.selected = action.payload.selectedCurrency;
        }
      });
  }
});

// =========================================================================
// CUSTOM EXPENSES SLICE (Full CRUD)
// =========================================================================
const DEFAULT_CUSTOM_EXPENSES = [
  { id: 'ce-1', name: 'Visa & Entry Permits', costUSD: 80, icon: 'fa-passport' },
  { id: 'ce-2', name: 'Family Photography Session', costUSD: 60, icon: 'fa-camera' }
];

export const customExpenseSlice = createSlice({
  name: 'customExpenses',
  initialState: {
    items: typeof window !== 'undefined' ? readJSON('gopocket_custom_expenses', DEFAULT_CUSTOM_EXPENSES) : DEFAULT_CUSTOM_EXPENSES
  },
  reducers: {
    addCustomExpense: (state, action) => {
      state.items.push(action.payload);
      if (typeof window !== 'undefined') writeJSON('gopocket_custom_expenses', state.items);
    },
    updateCustomExpense: (state, action) => {
      const { id, name, costUSD } = action.payload;
      const found = state.items.find((i) => i.id === id);
      if (found) {
        found.name = name;
        found.costUSD = costUSD;
        if (typeof window !== 'undefined') writeJSON('gopocket_custom_expenses', state.items);
      }
    },
    removeCustomExpense: (state, action) => {
      state.items = state.items.filter((i) => i.id !== action.payload);
      if (typeof window !== 'undefined') writeJSON('gopocket_custom_expenses', state.items);
    },
    replaceAllExpenses: (state, action) => {
      state.items = action.payload;
      if (typeof window !== 'undefined') writeJSON('gopocket_custom_expenses', state.items);
    }
  },
  extraReducers: (builder) => {
    builder.addCase(hydrateFromDatabase, (state, action) => {
      if (Array.isArray(action.payload?.activeExpenses)) {
        state.items = action.payload.activeExpenses;
      }
    });
  }
});

// =========================================================================
// BUDGET SLICE
// =========================================================================
const savedActiveBudget =
  typeof window !== 'undefined' ? readJSON('gopocket_active_budget', null) : null;

export const budgetSlice = createSlice({
  name: 'budget',
  initialState: savedActiveBudget || {
    ...PRESETS.beach,
    activePreset: 'beach'
  },
  reducers: {
    updateField: (state, action) => {
      const { field, value } = action.payload;
      state[field] = value;
      if (typeof window !== 'undefined') writeJSON('gopocket_active_budget', state);
    },
    loadPreset: (state, action) => {
      const presetKey = action.payload;
      if (PRESETS[presetKey]) {
        const next = {
          ...PRESETS[presetKey],
          activePreset: presetKey
        };
        if (typeof window !== 'undefined') writeJSON('gopocket_active_budget', next);
        return next;
      }
    },
    loadTripSnapshot: (state, action) => {
      const next = { ...action.payload, activePreset: 'custom' };
      if (typeof window !== 'undefined') writeJSON('gopocket_active_budget', next);
      return next;
    },
    resetBudget: () => {
      const next = { ...PRESETS.beach, activePreset: 'beach' };
      if (typeof window !== 'undefined') writeJSON('gopocket_active_budget', next);
      return next;
    }
  },
  extraReducers: (builder) => {
    builder.addCase(hydrateFromDatabase, (state, action) => {
      if (action.payload?.activeBudget) {
        return { ...state, ...action.payload.activeBudget };
      }
    });
  }
});

// =========================================================================
// DESTINATIONS SLICE (Create, Read, Update, Delete, Search, Filter, Sort, Pagination)
// =========================================================================
const savedCustomDests =
  typeof window !== 'undefined' ? readJSON('gopocket_custom_dests', []) : [];

export const destinationsSlice = createSlice({
  name: 'destinations',
  initialState: {
    list: [...savedCustomDests, ...INITIAL_DESTINATIONS],
    filter: 'all',
    searchQuery: '',
    sortBy: 'featured',
    currentPage: 1,
    itemsPerPage: 6
  },
  reducers: {
    addDestination: (state, action) => {
      state.list.unshift(action.payload);
      const customOnly = state.list.filter((d) => d.id.startsWith('dest-custom-'));
      if (typeof window !== 'undefined') writeJSON('gopocket_custom_dests', customOnly);
    },
    updateDestination: (state, action) => {
      const idx = state.list.findIndex((d) => d.id === action.payload.id);
      if (idx !== -1) {
        state.list[idx] = { ...state.list[idx], ...action.payload };
        const customOnly = state.list.filter((d) => d.id.startsWith('dest-custom-'));
        if (typeof window !== 'undefined') writeJSON('gopocket_custom_dests', customOnly);
      }
    },
    deleteDestination: (state, action) => {
      state.list = state.list.filter((d) => d.id !== action.payload);
      const customOnly = state.list.filter((d) => d.id.startsWith('dest-custom-'));
      if (typeof window !== 'undefined') writeJSON('gopocket_custom_dests', customOnly);
    },
    setFilter: (state, action) => {
      state.filter = action.payload;
      state.currentPage = 1;
    },
    setSearchQuery: (state, action) => {
      state.searchQuery = action.payload;
      state.currentPage = 1;
    },
    setSortBy: (state, action) => {
      state.sortBy = action.payload;
    },
    setCurrentPage: (state, action) => {
      state.currentPage = action.payload;
    },
    resetFilters: (state) => {
      state.filter = 'all';
      state.searchQuery = '';
      state.sortBy = 'featured';
      state.currentPage = 1;
    }
  },
  extraReducers: (builder) => {
    builder.addCase(hydrateFromDatabase, (state, action) => {
      if (Array.isArray(action.payload?.destinations) && action.payload.destinations.length > 0) {
        state.list = action.payload.destinations;
      }
    });
  }
});

// =========================================================================
// CHECKLIST SLICE (CRUD)
// =========================================================================
const savedChecklist =
  typeof window !== 'undefined' ? readJSON('voyage_smart_checklist', null) : null;

export const checklistSlice = createSlice({
  name: 'checklist',
  initialState: {
    items: savedChecklist && savedChecklist.length > 0 ? savedChecklist : DEFAULT_CHECKLIST
  },
  reducers: {
    toggleItem: (state, action) => {
      const item = state.items.find((i) => i.id === action.payload);
      if (item) {
        item.done = !item.done;
        if (typeof window !== 'undefined') writeJSON('voyage_smart_checklist', state.items);
      }
    },
    addItem: (state, action) => {
      const payload = typeof action.payload === 'string'
        ? { text: action.payload, category: 'Custom Essentials' }
        : action.payload;
      state.items.push({
        id: `chk-custom-${Date.now()}`,
        category: payload.category || 'Custom Essentials',
        text: payload.text,
        done: false
      });
      if (typeof window !== 'undefined') writeJSON('voyage_smart_checklist', state.items);
    },
    updateItem: (state, action) => {
      const { id, text } = action.payload;
      const item = state.items.find((i) => i.id === id);
      if (item) {
        item.text = text;
        if (typeof window !== 'undefined') writeJSON('voyage_smart_checklist', state.items);
      }
    },
    deleteItem: (state, action) => {
      state.items = state.items.filter((i) => i.id !== action.payload);
      if (typeof window !== 'undefined') writeJSON('voyage_smart_checklist', state.items);
    },
    clearCompleted: (state) => {
      state.items = state.items.filter((i) => !i.done);
      if (typeof window !== 'undefined') writeJSON('voyage_smart_checklist', state.items);
    },
    resetChecklist: (state) => {
      state.items = DEFAULT_CHECKLIST;
      if (typeof window !== 'undefined') writeJSON('voyage_smart_checklist', state.items);
    }
  },
  extraReducers: (builder) => {
    builder.addCase(hydrateFromDatabase, (state, action) => {
      if (Array.isArray(action.payload?.checklist)) {
        state.items = action.payload.checklist;
      }
    });
  }
});

// =========================================================================
// ITINERARY SLICE (Day-wise CRUD + Sync with Trip Duration)
// =========================================================================
const savedItinerary =
  typeof window !== 'undefined' ? readJSON('gopocket_itinerary', null) : null;

export const itinerarySlice = createSlice({
  name: 'itinerary',
  initialState: {
    daysPlan: savedItinerary && savedItinerary.length > 0 ? savedItinerary : INITIAL_ITINERARY
  },
  reducers: {
    addDayPlan: (state, action) => {
      const nextDay = state.daysPlan.length > 0 ? Math.max(...state.daysPlan.map((d) => d.day)) + 1 : 1;
      state.daysPlan.push({
        day: nextDay,
        title: action.payload?.title || `Day ${nextDay} Explorer Activity`,
        activity: action.payload?.activity || 'Custom family excursion, scenic sightseeing, and dinner.',
        weather: { temp: '27°C', icon: 'fa-sun', cond: 'Sunny & Mild' }
      });
      if (typeof window !== 'undefined') writeJSON('gopocket_itinerary', state.daysPlan);
    },
    updateDayPlan: (state, action) => {
      const { day, title, activity } = action.payload;
      const found = state.daysPlan.find((d) => d.day === day);
      if (found) {
        found.title = title;
        found.activity = activity;
        if (typeof window !== 'undefined') writeJSON('gopocket_itinerary', state.daysPlan);
      }
    },
    deleteDayPlan: (state, action) => {
      state.daysPlan = state.daysPlan
        .filter((d) => d.day !== action.payload)
        .map((d, idx) => ({ ...d, day: idx + 1 }));
      if (typeof window !== 'undefined') writeJSON('gopocket_itinerary', state.daysPlan);
    },
    syncDaysWithDuration: (state, action) => {
      const targetDays = Math.max(1, Math.min(30, Number(action.payload) || 5));
      while (state.daysPlan.length < targetDays) {
        const nextDay = state.daysPlan.length + 1;
        state.daysPlan.push({
          day: nextDay,
          title: `Day ${nextDay} Local Exploration`,
          activity: 'Discover nearby family attractions, local markets, and evening dining.',
          weather: { temp: '27°C', icon: 'fa-cloud-sun', cond: 'Pleasant' }
        });
      }
      if (state.daysPlan.length > targetDays) {
        state.daysPlan = state.daysPlan.slice(0, targetDays);
      }
      if (typeof window !== 'undefined') writeJSON('gopocket_itinerary', state.daysPlan);
    }
  },
  extraReducers: (builder) => {
    builder.addCase(hydrateFromDatabase, (state, action) => {
      if (Array.isArray(action.payload?.itinerary) && action.payload.itinerary.length > 0) {
        state.daysPlan = action.payload.itinerary;
      }
    });
  }
});

// =========================================================================
// WEATHER SLICE
// =========================================================================
export const weatherSlice = createSlice({
  name: 'weather',
  initialState: {
    data: null,
    status: 'idle',
    error: null
  },
  reducers: {
    clearWeather: (state) => {
      state.data = null;
      state.status = 'idle';
      state.error = null;
    }
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLiveWeather.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchLiveWeather.fulfilled, (state, action) => {
        state.status = 'succeeded';
        state.data = action.payload;
        state.error = null;
      })
      .addCase(fetchLiveWeather.rejected, (state, action) => {
        state.status = 'failed';
        state.error = action.payload || 'Could not retrieve live forecast.';
      });
  }
});

// =========================================================================
// SAVED TRIPS SLICE (Full CRUD + JSON Import/Export)
// =========================================================================
const DEFAULT_SAVED_TRIPS = [
  {
    id: 'trip-seed-1',
    createdAt: '2026-06-15T10:00:00.000Z',
    notes: 'Summer family coastal vacation with kids',
    budget: { ...PRESETS.beach },
    customExpenses: [
      { id: 'ce-1', name: 'Water Sports Package', costUSD: 120, icon: 'fa-water' }
    ]
  },
  {
    id: 'trip-seed-2',
    createdAt: '2026-07-02T14:30:00.000Z',
    notes: 'Winter snow gondola & houseboat experience',
    budget: { ...PRESETS.kashmir },
    customExpenses: [
      { id: 'ce-2', name: 'Gulmarg Gondola Phase 2', costUSD: 95, icon: 'fa-cable-car' }
    ]
  }
];

const savedTripsInitial =
  typeof window !== 'undefined' ? readJSON('gopocket_saved_trips', DEFAULT_SAVED_TRIPS) : DEFAULT_SAVED_TRIPS;

export const savedTripsSlice = createSlice({
  name: 'savedTrips',
  initialState: {
    trips: savedTripsInitial
  },
  reducers: {
    saveTrip: (state, action) => {
      const { budget, customExpenses, notes } = action.payload;
      state.trips.unshift({
        id: `trip-${Date.now()}`,
        createdAt: new Date().toISOString(),
        notes: notes || '',
        budget: { ...budget },
        customExpenses: [...customExpenses]
      });
      if (typeof window !== 'undefined') writeJSON('gopocket_saved_trips', state.trips);
    },
    updateTrip: (state, action) => {
      const { id, tripName, notes } = action.payload;
      const found = state.trips.find((t) => t.id === id);
      if (found) {
        if (tripName !== undefined) found.budget.tripName = tripName;
        if (notes !== undefined) found.notes = notes;
        if (typeof window !== 'undefined') writeJSON('gopocket_saved_trips', state.trips);
      }
    },
    deleteTrip: (state, action) => {
      state.trips = state.trips.filter((t) => t.id !== action.payload);
      if (typeof window !== 'undefined') writeJSON('gopocket_saved_trips', state.trips);
    },
    importTrips: (state, action) => {
      if (Array.isArray(action.payload)) {
        const existingIds = new Set(state.trips.map((t) => t.id));
        const normalized = action.payload.map((t, idx) => ({
          ...t,
          id: existingIds.has(t.id) ? `${t.id}-imp-${Date.now()}-${idx}` : t.id
        }));
        state.trips = [...normalized, ...state.trips];
        if (typeof window !== 'undefined') writeJSON('gopocket_saved_trips', state.trips);
      }
    }
  },
  extraReducers: (builder) => {
    builder.addCase(hydrateFromDatabase, (state, action) => {
      if (Array.isArray(action.payload?.savedTrips)) {
        state.trips = action.payload.savedTrips;
      }
    });
  }
});

// =========================================================================
// DBMS STATUS SLICE
// =========================================================================
export const dbSlice = createSlice({
  name: 'db',
  initialState: {
    status: 'initializing', // 'initializing' | 'ready' | 'error'
    error: null,
    lastWriteAt: null,
    backendConnected: false,
    backendEngine: 'SQLite 3 WASM + IndexedDB',
    backendVersion: null,
    backendDbName: null,
    backendReason: null,
    backendTables: [],
    postgresConnected: false,
    postgresVersion: null,
    postgresReason: null,
    activeEngine: 'SQLite 3 WASM + IndexedDB'
  },
  reducers: {
    setDbReady: (state) => {
      state.status = 'ready';
      state.error = null;
      state.lastWriteAt = new Date().toLocaleTimeString();
    },
    setDbError: (state, action) => {
      state.status = 'error';
      state.error = action.payload;
    },
    markDbWrite: (state) => {
      state.lastWriteAt = new Date().toLocaleTimeString();
    },
    setBackendStatus: (state, action) => {
      const { connected, engine, version, dbName, tables, reason } = action.payload;
      state.backendConnected = Boolean(connected);
      state.backendEngine = connected ? engine || 'MongoDB' : 'SQLite 3 WASM + IndexedDB';
      state.backendVersion = version || null;
      state.backendDbName = dbName || null;
      state.backendReason = reason || null;
      state.backendTables = Array.isArray(tables) ? tables : [];
      state.postgresConnected = Boolean(connected && engine === 'PostgreSQL');
      state.postgresVersion = state.postgresConnected ? version || null : null;
      state.postgresReason = reason || null;
      state.activeEngine = connected ? `${engine} (Connected)` : 'SQLite 3 WASM + IndexedDB';
    },
    setPostgresStatus: (state, action) => {
      const { connected, engine, version, dbName, tables, reason } = action.payload;
      state.backendConnected = Boolean(connected);
      state.backendEngine = connected ? engine || 'PostgreSQL' : 'SQLite 3 WASM + IndexedDB';
      state.backendVersion = version || null;
      state.backendDbName = dbName || null;
      state.backendReason = reason || null;
      state.backendTables = Array.isArray(tables) ? tables : [];
      state.postgresConnected = Boolean(connected);
      state.postgresVersion = version || null;
      state.postgresReason = reason || null;
      state.activeEngine = connected ? `${engine || 'PostgreSQL'} (Connected)` : 'SQLite 3 WASM + IndexedDB';
    }
  },
  extraReducers: (builder) => {
    builder.addCase(hydrateFromDatabase, (state) => {
      state.status = 'ready';
      state.lastWriteAt = new Date().toLocaleTimeString();
    });
  }
});

// =========================================================================
// MEMOIZED SELECTORS
// =========================================================================
export const selectBudgetMetrics = createSelector(
  [(state) => state.budget, (state) => state.customExpenses.items],
  (budget, customExpenses) => computeBudgetMetrics(budget, customExpenses)
);
