-- ============================================================================
-- GoPocket Smart Family Travel Budget Planner - Relational SQL Schema (SQLite 3)
-- Enforces Primary Keys, Foreign Keys (ON DELETE CASCADE), CHECK & UNIQUE constraints
-- ============================================================================

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS destinations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('Beach', 'Mountain', 'Cultural', 'Nature', 'Luxury')),
  badge TEXT,
  tagline TEXT,
  avg_cost_usd REAL NOT NULL CHECK(avg_cost_usd >= 0),
  recommended_days INTEGER NOT NULL DEFAULT 5 CHECK(recommended_days >= 1),
  rating REAL NOT NULL DEFAULT 4.5 CHECK(rating >= 0 AND rating <= 5),
  image_url TEXT,
  highlights_json TEXT,
  description TEXT,
  visa_req TEXT,
  saving_tip TEXT,
  is_custom INTEGER NOT NULL DEFAULT 0 CHECK(is_custom IN (0, 1))
);

CREATE TABLE IF NOT EXISTS saved_trips (
  id TEXT PRIMARY KEY,
  user_email TEXT,
  trip_name TEXT NOT NULL,
  destination TEXT NOT NULL,
  adults INTEGER NOT NULL CHECK(adults >= 1),
  children INTEGER NOT NULL DEFAULT 0 CHECK(children >= 0),
  days INTEGER NOT NULL CHECK(days >= 1),
  available_budget_usd REAL NOT NULL CHECK(available_budget_usd >= 0),
  transport_type TEXT NOT NULL CHECK(transport_type IN ('car', 'bus', 'train', 'flight')),
  hotel_category TEXT NOT NULL CHECK(hotel_category IN ('budget', 'midrange', 'luxury', 'resort')),
  food_daily_usd REAL NOT NULL DEFAULT 25 CHECK(food_daily_usd >= 0),
  sightseeing_usd REAL NOT NULL DEFAULT 0 CHECK(sightseeing_usd >= 0),
  shopping_usd REAL NOT NULL DEFAULT 0 CHECK(shopping_usd >= 0),
  emergency_usd REAL NOT NULL DEFAULT 0 CHECK(emergency_usd >= 0),
  notes TEXT,
  is_active_workspace INTEGER NOT NULL DEFAULT 0 CHECK(is_active_workspace IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS custom_expenses (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL,
  name TEXT NOT NULL,
  cost_usd REAL NOT NULL CHECK(cost_usd > 0),
  icon TEXT NOT NULL DEFAULT 'fa-tag',
  FOREIGN KEY (trip_id) REFERENCES saved_trips(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS itinerary_days (
  day_number INTEGER PRIMARY KEY CHECK(day_number >= 1),
  title TEXT NOT NULL,
  activity TEXT NOT NULL,
  weather_temp TEXT DEFAULT '28°C',
  weather_icon TEXT DEFAULT 'fa-sun',
  weather_cond TEXT DEFAULT 'Clear & Sunny'
);

CREATE TABLE IF NOT EXISTS checklist_items (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  item_text TEXT NOT NULL,
  is_done INTEGER NOT NULL DEFAULT 0 CHECK(is_done IN (0, 1))
);

CREATE TABLE IF NOT EXISTS app_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_destinations_category ON destinations(category);
CREATE INDEX IF NOT EXISTS idx_expenses_trip_id ON custom_expenses(trip_id);
CREATE INDEX IF NOT EXISTS idx_checklist_category ON checklist_items(category);

-- Analytical SQL View
CREATE VIEW IF NOT EXISTS v_trip_budget_summary AS
SELECT
  t.id,
  t.trip_name,
  t.destination,
  t.adults,
  t.children,
  t.days,
  t.available_budget_usd,
  t.transport_type,
  t.hotel_category,
  COUNT(e.id) AS extra_expense_count,
  COALESCE(SUM(e.cost_usd), 0) AS extra_expenses_usd
FROM saved_trips t
LEFT JOIN custom_expenses e ON t.id = e.trip_id
WHERE t.is_active_workspace = 0
GROUP BY t.id;
