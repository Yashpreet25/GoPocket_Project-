import initSqlJs from 'sql.js';
import {
  DEFAULT_CHECKLIST,
  INITIAL_DESTINATIONS,
  INITIAL_ITINERARY,
  PRESETS
} from '../data/travelData';
import { SCHEMA_DDL } from './schemaSql';

const IDB_NAME = 'gopocket_sqlite_db';
const IDB_STORE = 'databases';
const IDB_KEY = 'main_sqlite_binary';
export const ACTIVE_WORKSPACE_TRIP_ID = 'ACTIVE_PLANNER';

let dbInstance = null;
let initPromise = null;
let persistTimer = null;

// =========================================================================
// INDEXEDDB BINARY PERSISTENCE HELPERS
// =========================================================================
function openIndexedDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      resolve(null);
      return;
    }
    const req = window.indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadBinaryFromIndexedDb() {
  try {
    const idb = await openIndexedDb();
    if (!idb) return null;
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function persistDatabaseToIndexedDb() {
  if (!dbInstance) return false;
  try {
    const idb = await openIndexedDb();
    if (!idb) return false;
    const binary = dbInstance.export();
    await new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(binary, IDB_KEY);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
    return true;
  } catch {
    return false;
  }
}

function schedulePersist() {
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistDatabaseToIndexedDb();
  }, 150);
}

// =========================================================================
// QUERY HELPERS
// =========================================================================
function queryRows(sql, params = []) {
  if (!dbInstance) return [];
  const stmt = dbInstance.prepare(sql);
  try {
    if (params.length > 0) stmt.bind(params);
    const rows = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
    return rows;
  } finally {
    stmt.free();
  }
}

function upsertActiveWorkspaceRow(budget) {
  if (!dbInstance) return;
  dbInstance.run(
    `INSERT OR REPLACE INTO saved_trips (
      id, user_email, trip_name, destination, adults, children, days,
      available_budget_usd, transport_type, hotel_category, food_daily_usd,
      sightseeing_usd, shopping_usd, emergency_usd, notes, is_active_workspace
    ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active Planner Workspace', 1)`,
    [
      ACTIVE_WORKSPACE_TRIP_ID,
      budget.tripName || 'My Family Trip',
      budget.destination || 'Goa, India',
      Math.max(1, Number(budget.adults) || 1),
      Math.max(0, Number(budget.children) || 0),
      Math.max(1, Number(budget.days) || 1),
      Math.max(0, Number(budget.availableBudget) || 0),
      ['car', 'bus', 'train', 'flight'].includes(budget.transportType) ? budget.transportType : 'flight',
      ['budget', 'midrange', 'luxury', 'resort'].includes(budget.hotelCategory) ? budget.hotelCategory : 'midrange',
      Math.max(0, Number(budget.foodDailyPerPerson) || 0),
      Math.max(0, Number(budget.sightseeing) || 0),
      Math.max(0, Number(budget.shopping) || 0),
      Math.max(0, Number(budget.emergency) || 0)
    ]
  );
}

function seedInitialData() {
  if (!dbInstance) return;

  // 1. Seed Active Workspace Row
  upsertActiveWorkspaceRow(PRESETS.beach);

  // 2. Seed Active Custom Expenses
  const defaultExtras = [
    { id: 'ce-1', name: 'Visa & Entry Permits', costUSD: 80, icon: 'fa-passport' },
    { id: 'ce-2', name: 'Family Photography Session', costUSD: 60, icon: 'fa-camera' }
  ];
  defaultExtras.forEach((ce) => {
    dbInstance.run(
      'INSERT OR IGNORE INTO custom_expenses (id, trip_id, name, cost_usd, icon) VALUES (?, ?, ?, ?, ?)',
      [ce.id, ACTIVE_WORKSPACE_TRIP_ID, ce.name, ce.costUSD, ce.icon]
    );
  });

  // 3. Seed Saved Trips & Linked Custom Expenses
  const seedTrips = [
    {
      id: 'trip-seed-1',
      notes: 'Summer family coastal vacation with kids',
      budget: PRESETS.beach,
      extras: [{ id: 'ce-seed-1', name: 'Water Sports Package', costUSD: 120, icon: 'fa-water' }]
    },
    {
      id: 'trip-seed-2',
      notes: 'Winter snow gondola & houseboat experience',
      budget: PRESETS.kashmir,
      extras: [{ id: 'ce-seed-2', name: 'Gulmarg Gondola Phase 2', costUSD: 95, icon: 'fa-cable-car' }]
    }
  ];
  seedTrips.forEach((t) => {
    const b = t.budget;
    dbInstance.run(
      `INSERT OR IGNORE INTO saved_trips (
        id, trip_name, destination, adults, children, days, available_budget_usd,
        transport_type, hotel_category, food_daily_usd, sightseeing_usd, shopping_usd,
        emergency_usd, notes, is_active_workspace
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        t.id,
        b.tripName,
        b.destination,
        b.adults,
        b.children,
        b.days,
        b.availableBudget,
        b.transportType,
        b.hotelCategory,
        b.foodDailyPerPerson,
        b.sightseeing,
        b.shopping,
        b.emergency,
        t.notes
      ]
    );
    t.extras.forEach((ex) => {
      dbInstance.run(
        'INSERT OR IGNORE INTO custom_expenses (id, trip_id, name, cost_usd, icon) VALUES (?, ?, ?, ?, ?)',
        [ex.id, t.id, ex.name, ex.costUSD, ex.icon]
      );
    });
  });

  // 4. Seed Destinations
  INITIAL_DESTINATIONS.forEach((d) => {
    dbInstance.run(
      `INSERT OR IGNORE INTO destinations (
        id, name, country, category, badge, tagline, avg_cost_usd, recommended_days,
        rating, image_url, highlights_json, description, visa_req, saving_tip, is_custom
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        d.id,
        d.name,
        d.country,
        d.category,
        d.badge,
        d.tagline,
        d.avgCostPerPersonPerDay,
        d.recommendedDays || 5,
        d.rating,
        d.image,
        JSON.stringify(d.highlights || []),
        d.description || '',
        d.visaReq || '',
        d.savingTip || ''
      ]
    );
  });

  // 5. Seed Itinerary Days
  INITIAL_ITINERARY.forEach((day) => {
    dbInstance.run(
      `INSERT OR IGNORE INTO itinerary_days (
        day_number, title, activity, weather_temp, weather_icon, weather_cond
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [day.day, day.title, day.activity, day.weather.temp, day.weather.icon, day.weather.cond]
    );
  });

  // 6. Seed Checklist Items
  DEFAULT_CHECKLIST.forEach((item) => {
    dbInstance.run(
      'INSERT OR IGNORE INTO checklist_items (id, category, item_text, is_done) VALUES (?, ?, ?, ?)',
      [item.id, item.category, item.text, item.done ? 1 : 0]
    );
  });
}

// =========================================================================
// INITIALIZATION
// =========================================================================
export async function initSqlDatabase() {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const isTestEnv = typeof process !== 'undefined' && Boolean(process.env?.JEST_WORKER_ID);
    const SQL = await initSqlJs(
      isTestEnv
        ? {}
        : {
            locateFile: () => '/sql-wasm.wasm'
          }
    );

    const savedBytes = isTestEnv ? null : await loadBinaryFromIndexedDb();
    if (savedBytes) {
      dbInstance = new SQL.Database(new Uint8Array(savedBytes));
      dbInstance.run(SCHEMA_DDL);
    } else {
      dbInstance = new SQL.Database();
      dbInstance.run(SCHEMA_DDL);
      seedInitialData();
      if (!isTestEnv) {
        await persistDatabaseToIndexedDb();
      }
    }

    return dbInstance;
  })();

  return initPromise;
}

export function getDbInstance() {
  return dbInstance;
}

// =========================================================================
// READ FULL RELATIONAL SNAPSHOT INTO REDUX
// =========================================================================
export function readSnapshotFromSql() {
  if (!dbInstance) return null;

  const activeRows = queryRows('SELECT * FROM saved_trips WHERE id = ? LIMIT 1', [ACTIVE_WORKSPACE_TRIP_ID]);
  const activeRow = activeRows[0];

  const activeBudget = activeRow
    ? {
        tripName: activeRow.trip_name,
        destination: activeRow.destination,
        adults: activeRow.adults,
        children: activeRow.children,
        days: activeRow.days,
        availableBudget: activeRow.available_budget_usd,
        transportType: activeRow.transport_type,
        hotelCategory: activeRow.hotel_category,
        foodDailyPerPerson: activeRow.food_daily_usd,
        sightseeing: activeRow.sightseeing_usd,
        shopping: activeRow.shopping_usd,
        emergency: activeRow.emergency_usd,
        activePreset: 'custom'
      }
    : null;

  const activeExpenses = queryRows(
    'SELECT id, name, cost_usd, icon FROM custom_expenses WHERE trip_id = ?',
    [ACTIVE_WORKSPACE_TRIP_ID]
  ).map((r) => ({
    id: r.id,
    name: r.name,
    costUSD: r.cost_usd,
    icon: r.icon || 'fa-tag'
  }));

  const destRows = queryRows('SELECT * FROM destinations ORDER BY is_custom DESC, rowid ASC');
  const destinations = destRows.map((d) => ({
    id: d.id,
    name: d.name,
    country: d.country,
    category: d.category,
    badge: d.badge,
    tagline: d.tagline,
    avgCostPerPersonPerDay: d.avg_cost_usd,
    recommendedDays: d.recommended_days,
    rating: d.rating,
    image: d.image_url,
    highlights: JSON.parse(d.highlights_json || '[]'),
    description: d.description,
    visaReq: d.visa_req,
    savingTip: d.saving_tip
  }));

  const itinerary = queryRows('SELECT * FROM itinerary_days ORDER BY day_number ASC').map((r) => ({
    day: r.day_number,
    title: r.title,
    activity: r.activity,
    weather: {
      temp: r.weather_temp || '28°C',
      icon: r.weather_icon || 'fa-sun',
      cond: r.weather_cond || 'Clear & Sunny'
    }
  }));

  const checklist = queryRows('SELECT * FROM checklist_items ORDER BY rowid ASC').map((r) => ({
    id: r.id,
    category: r.category,
    text: r.item_text,
    done: r.is_done === 1
  }));

  const tripRows = queryRows(
    'SELECT * FROM saved_trips WHERE is_active_workspace = 0 ORDER BY created_at DESC, rowid DESC'
  );
  const savedTrips = tripRows.map((t) => {
    const extras = queryRows('SELECT id, name, cost_usd, icon FROM custom_expenses WHERE trip_id = ?', [t.id]).map(
      (ex) => ({
        id: ex.id,
        name: ex.name,
        costUSD: ex.cost_usd,
        icon: ex.icon || 'fa-tag'
      })
    );
    return {
      id: t.id,
      createdAt: t.created_at,
      notes: t.notes || '',
      budget: {
        tripName: t.trip_name,
        destination: t.destination,
        adults: t.adults,
        children: t.children,
        days: t.days,
        availableBudget: t.available_budget_usd,
        transportType: t.transport_type,
        hotelCategory: t.hotel_category,
        foodDailyPerPerson: t.food_daily_usd,
        sightseeing: t.sightseeing_usd,
        shopping: t.shopping_usd,
        emergency: t.emergency_usd
      },
      customExpenses: extras
    };
  });

  const users = queryRows('SELECT name, email, password_hash AS password FROM users ORDER BY id ASC');

  const currencyRow = queryRows('SELECT setting_value FROM app_settings WHERE setting_key = ?', ['selected_currency'])[0];

  return {
    activeBudget,
    activeExpenses,
    destinations,
    itinerary,
    checklist,
    savedTrips,
    users,
    selectedCurrency: currencyRow?.setting_value || null
  };
}

// =========================================================================
// SYNC REDUX STATE MUTATIONS INTO SQLITE TABLES
// =========================================================================
export function syncActiveBudgetToSql(budget) {
  if (!dbInstance || !budget) return;
  upsertActiveWorkspaceRow(budget);
  schedulePersist();
}

export function syncActiveExpensesToSql(expenses) {
  if (!dbInstance) return;
  dbInstance.run('DELETE FROM custom_expenses WHERE trip_id = ?', [ACTIVE_WORKSPACE_TRIP_ID]);
  expenses.forEach((ce) => {
    dbInstance.run(
      'INSERT OR REPLACE INTO custom_expenses (id, trip_id, name, cost_usd, icon) VALUES (?, ?, ?, ?, ?)',
      [ce.id, ACTIVE_WORKSPACE_TRIP_ID, ce.name, Math.max(0.01, Number(ce.costUSD) || 1), ce.icon || 'fa-tag']
    );
  });
  schedulePersist();
}

export function syncDestinationsToSql(destinationsList) {
  if (!dbInstance) return;
  dbInstance.run('DELETE FROM destinations');
  destinationsList.forEach((d) => {
    dbInstance.run(
      `INSERT OR REPLACE INTO destinations (
        id, name, country, category, badge, tagline, avg_cost_usd, recommended_days,
        rating, image_url, highlights_json, description, visa_req, saving_tip, is_custom
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        d.id,
        d.name,
        d.country || 'Custom',
        ['Beach', 'Mountain', 'Cultural', 'Nature', 'Luxury'].includes(d.category) ? d.category : 'Beach',
        d.badge || '',
        d.tagline || '',
        Math.max(0, Number(d.avgCostPerPersonPerDay) || 0),
        Math.max(1, Number(d.recommendedDays) || 5),
        Math.min(5, Math.max(0, Number(d.rating) || 4.5)),
        d.image || '',
        JSON.stringify(d.highlights || []),
        d.description || '',
        d.visaReq || '',
        d.savingTip || '',
        d.id.startsWith('dest-custom-') ? 1 : 0
      ]
    );
  });
  schedulePersist();
}

export function syncChecklistToSql(items) {
  if (!dbInstance) return;
  dbInstance.run('DELETE FROM checklist_items');
  items.forEach((item) => {
    dbInstance.run(
      'INSERT OR REPLACE INTO checklist_items (id, category, item_text, is_done) VALUES (?, ?, ?, ?)',
      [item.id, item.category, item.text, item.done ? 1 : 0]
    );
  });
  schedulePersist();
}

export function syncItineraryToSql(daysPlan) {
  if (!dbInstance) return;
  dbInstance.run('DELETE FROM itinerary_days');
  daysPlan.forEach((d) => {
    dbInstance.run(
      `INSERT OR REPLACE INTO itinerary_days (
        day_number, title, activity, weather_temp, weather_icon, weather_cond
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        d.day,
        d.title,
        d.activity,
        d.weather?.temp || '28°C',
        d.weather?.icon || 'fa-sun',
        d.weather?.cond || 'Clear & Sunny'
      ]
    );
  });
  schedulePersist();
}

export function syncSavedTripsToSql(trips) {
  if (!dbInstance) return;
  dbInstance.run('DELETE FROM saved_trips WHERE is_active_workspace = 0');
  trips.forEach((t) => {
    const b = t.budget;
    dbInstance.run(
      `INSERT OR REPLACE INTO saved_trips (
        id, trip_name, destination, adults, children, days, available_budget_usd,
        transport_type, hotel_category, food_daily_usd, sightseeing_usd, shopping_usd,
        emergency_usd, notes, is_active_workspace, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        t.id,
        b.tripName,
        b.destination,
        Math.max(1, Number(b.adults) || 1),
        Math.max(0, Number(b.children) || 0),
        Math.max(1, Number(b.days) || 1),
        Math.max(0, Number(b.availableBudget) || 0),
        b.transportType || 'flight',
        b.hotelCategory || 'midrange',
        Math.max(0, Number(b.foodDailyPerPerson) || 0),
        Math.max(0, Number(b.sightseeing) || 0),
        Math.max(0, Number(b.shopping) || 0),
        Math.max(0, Number(b.emergency) || 0),
        t.notes || '',
        t.createdAt || new Date().toISOString()
      ]
    );
    (t.customExpenses || []).forEach((ex, idx) => {
      const rawId = String(ex.id || idx);
      const expenseId = rawId.startsWith(`${t.id}-`) ? rawId : `${t.id}-${rawId}`;
      dbInstance.run(
        'INSERT OR REPLACE INTO custom_expenses (id, trip_id, name, cost_usd, icon) VALUES (?, ?, ?, ?, ?)',
        [expenseId, t.id, ex.name, Math.max(0.01, Number(ex.costUSD) || 1), ex.icon || 'fa-tag']
      );
    });
  });
  schedulePersist();
}

export function syncUserRegisterToSql({ name, email, password }) {
  if (!dbInstance) return;
  dbInstance.run(
    'INSERT OR IGNORE INTO users (name, email, password_hash) VALUES (?, ?, ?)',
    [name, email, password]
  );
  schedulePersist();
}

export function syncCurrencySettingToSql(currencyCode) {
  if (!dbInstance) return;
  dbInstance.run(
    'INSERT OR REPLACE INTO app_settings (setting_key, setting_value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)',
    ['selected_currency', currencyCode]
  );
  schedulePersist();
}

// =========================================================================
// INTERACTIVE SQL CONSOLE & SCHEMA INTROSPECTION
// =========================================================================
export function executeSqlConsole(rawSql) {
  if (!dbInstance) {
    throw new Error('SQLite database is still initializing.');
  }
  const trimmed = (rawSql || '').trim();
  if (!trimmed) {
    throw new Error('Enter a SQL statement to execute.');
  }

  dbInstance.run('PRAGMA foreign_keys = ON;');
  const results = dbInstance.exec(trimmed);
  const rowsModified = dbInstance.getRowsModified();
  const upper = trimmed.toUpperCase();
  const isMutation =
    upper.includes('INSERT') ||
    upper.includes('UPDATE') ||
    upper.includes('DELETE') ||
    upper.includes('CREATE') ||
    upper.includes('DROP') ||
    upper.includes('ALTER');

  if (isMutation) {
    schedulePersist();
  }

  return {
    resultSets: results, // [{ columns: [...], values: [[...]] }]
    rowsModified,
    isMutation
  };
}

export function getDatabaseMetrics() {
  if (!dbInstance) return { tables: [], sizeBytes: 0 };
  const tableNames = ['users', 'destinations', 'saved_trips', 'custom_expenses', 'itinerary_days', 'checklist_items', 'app_settings'];
  const tables = tableNames.map((tbl) => {
    try {
      const countRow = queryRows(`SELECT COUNT(*) AS cnt FROM ${tbl}`)[0];
      const cols = queryRows(`PRAGMA table_info('${tbl}')`);
      const fks = queryRows(`PRAGMA foreign_key_list('${tbl}')`);
      return {
        name: tbl,
        rowCount: countRow?.cnt ?? 0,
        columns: cols,
        foreignKeys: fks
      };
    } catch {
      return { name: tbl, rowCount: 0, columns: [], foreignKeys: [] };
    }
  });

  const binary = dbInstance.export();
  return {
    tables,
    sizeBytes: binary.byteLength
  };
}

export function exportSqliteBinary() {
  if (!dbInstance) return null;
  return dbInstance.export();
}

export async function resetSqlDatabaseToSeed() {
  if (!dbInstance) return;
  dbInstance.run('PRAGMA foreign_keys = OFF;');
  ['custom_expenses', 'saved_trips', 'destinations', 'itinerary_days', 'checklist_items', 'users', 'app_settings'].forEach(
    (tbl) => dbInstance.run(`DELETE FROM ${tbl};`)
  );
  dbInstance.run('PRAGMA foreign_keys = ON;');
  seedInitialData();
  await persistDatabaseToIndexedDb();
}
