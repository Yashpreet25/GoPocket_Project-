import axios from 'axios';

let pgSyncTimer = null;
let pendingPayload = {};

/**
 * Probes /api/health to detect whether a server-side PostgreSQL connector
 * (Vercel Postgres / Neon / Supabase / Local Postgres) is attached.
 */
export async function checkPostgresHealth() {
  if (typeof process !== 'undefined' && process.env?.JEST_WORKER_ID) {
    return { connected: false, engine: 'client-sqlite-fallback', reason: 'Test environment' };
  }
  try {
    const res = await axios.get('/api/health', { timeout: 3500 });
    if (res.data && typeof res.data.connected === 'boolean') {
      return res.data;
    }
    return { connected: false, engine: 'client-sqlite-fallback', reason: 'API route unavailable in static dev server' };
  } catch {
    return {
      connected: false,
      engine: 'client-sqlite-fallback',
      reason: 'Run with `vercel dev` or deploy to Vercel with POSTGRES_URL attached.'
    };
  }
}

/**
 * Fetches full relational snapshot from PostgreSQL (/api/sync).
 */
export async function fetchPostgresSnapshot() {
  const res = await axios.get('/api/sync', { timeout: 5000 });
  return res.data;
}

/**
 * Pushes snapshot delta to PostgreSQL (/api/sync) immediately.
 */
export async function pushPostgresSync(payload) {
  const res = await axios.post('/api/sync', payload, { timeout: 6000 });
  return res.data;
}

/**
 * Debounced background sync to PostgreSQL so rapid slider drags batch cleanly.
 */
export function schedulePostgresSync(partialPayload) {
  pendingPayload = { ...pendingPayload, ...partialPayload };
  if (pgSyncTimer) clearTimeout(pgSyncTimer);
  pgSyncTimer = setTimeout(async () => {
    const toSend = { ...pendingPayload };
    pendingPayload = {};
    try {
      await pushPostgresSync(toSend);
    } catch {
      // Local SQLite/IndexedDB still retains the mutation cleanly
    }
  }, 350);
}

/**
 * Executes a raw SQL query against live PostgreSQL (/api/sql).
 */
export async function executePostgresSql(sql) {
  const res = await axios.post('/api/sql', { sql }, { timeout: 6000 });
  return res.data;
}

/**
 * Executes a MongoDB query or aggregation pipeline against live MongoDB (/api/mongo).
 */
export async function executeMongoQuery(payload) {
  const res = await axios.post('/api/mongo', payload, { timeout: 6000 });
  return res.data;
}
