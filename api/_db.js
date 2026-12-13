import pg from 'pg';

const { Pool } = pg;

export const ACTIVE_WORKSPACE_TRIP_ID = 'ACTIVE_PLANNER';

const PG_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS destinations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('Beach', 'Mountain', 'Cultural', 'Nature', 'Luxury')),
  badge TEXT,
  tagline TEXT,
  avg_cost_usd NUMERIC(10, 2) NOT NULL CHECK (avg_cost_usd >= 0),
  recommended_days INTEGER NOT NULL DEFAULT 5 CHECK (recommended_days >= 1),
  rating NUMERIC(3, 2) NOT NULL DEFAULT 4.5 CHECK (rating >= 0 AND rating <= 5),
  image_url TEXT,
  highlights_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT,
  visa_req TEXT,
  saving_tip TEXT,
  is_custom BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS saved_trips (
  id TEXT PRIMARY KEY,
  user_email TEXT,
  trip_name TEXT NOT NULL,
  destination TEXT NOT NULL,
  adults INTEGER NOT NULL CHECK (adults >= 1),
  children INTEGER NOT NULL DEFAULT 0 CHECK (children >= 0),
  days INTEGER NOT NULL CHECK (days >= 1),
  available_budget_usd NUMERIC(12, 2) NOT NULL CHECK (available_budget_usd >= 0),
  transport_type TEXT NOT NULL CHECK (transport_type IN ('car', 'bus', 'train', 'flight')),
  hotel_category TEXT NOT NULL CHECK (hotel_category IN ('budget', 'midrange', 'luxury', 'resort')),
  food_daily_usd NUMERIC(10, 2) NOT NULL DEFAULT 25 CHECK (food_daily_usd >= 0),
  sightseeing_usd NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (sightseeing_usd >= 0),
  shopping_usd NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (shopping_usd >= 0),
  emergency_usd NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (emergency_usd >= 0),
  notes TEXT,
  is_active_workspace BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS custom_expenses (
  id TEXT PRIMARY KEY,
  trip_id TEXT NOT NULL REFERENCES saved_trips(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  cost_usd NUMERIC(10, 2) NOT NULL CHECK (cost_usd > 0),
  icon TEXT NOT NULL DEFAULT 'fa-tag'
);

CREATE TABLE IF NOT EXISTS itinerary_days (
  day_number INTEGER PRIMARY KEY CHECK (day_number >= 1),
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
  is_done BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS app_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pg_destinations_category ON destinations(category);
CREATE INDEX IF NOT EXISTS idx_pg_expenses_trip_id ON custom_expenses(trip_id);
CREATE INDEX IF NOT EXISTS idx_pg_checklist_category ON checklist_items(category);

CREATE OR REPLACE VIEW v_trip_budget_summary AS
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
WHERE t.is_active_workspace = FALSE
GROUP BY t.id;
`;

export function getConnectionString() {
  return process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL || '';
}

export function getPgPool() {
  const connectionString = getConnectionString();
  if (!connectionString) return null;

  if (!globalThis.__gopocketPgPool) {
    const isLocal =
      connectionString.includes('localhost') ||
      connectionString.includes('127.0.0.1') ||
      process.env.PGSSLMODE === 'disable';

    globalThis.__gopocketPgPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 15000,
      connectionTimeoutMillis: 5000,
      ssl: isLocal ? false : { rejectUnauthorized: false }
    });
  }

  return globalThis.__gopocketPgPool;
}

export async function ensurePostgresReady() {
  const pool = getPgPool();
  if (!pool) return null;

  if (!globalThis.__gopocketPgSchemaReady) {
    await pool.query(PG_SCHEMA_SQL);
    globalThis.__gopocketPgSchemaReady = true;
  }

  return pool;
}
